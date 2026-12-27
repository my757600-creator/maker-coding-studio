
  /* ==========================================================
   * 9-2. AI 얼굴 인식 · 손 인식
   *   노트북 브라우저에서 MediaPipe로 인식 → USB 시리얼로 micro:bit에 한 줄씩 보냄
   *     AI F 얼굴개수 x y 크기 웃음
   *     AI H 손개수 손모양 손가락개수 x y
   *   (인공지능 모델은 처음 시작할 때 인터넷에서 내려받습니다)
   * ========================================================== */
  // 웹사이트로 서비스할 때는 내 서버(lib/…)에 있는 파일을 먼저 쓰고, 없으면(파일 하나로 열었을 때 등) 인터넷 주소를 씀
  const MP_LOCAL = 'lib/mediapipe';
  const MP_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL_FACE_LOCAL = 'lib/models/face_landmarker.task';
  const MODEL_HAND_LOCAL = 'lib/models/gesture_recognizer.task';
  const MODEL_FACE = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  const MODEL_HAND = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
  // 노트북용(파일로 열기): 옆 lib 폴더의 js 꾸러미에서 AI 엔진·모델을 꺼내 씀 → 인터넷 없이 동작
  //   lib/mp_vision.js · mp_loader.js · mp_wasm.js (엔진),  lib/model_face.js · model_hand.js (모델, AI모델받기로 만듦)
  function loadScriptOnce(src) {
    return new Promise((res) => {
      const sc = document.createElement('script');
      sc.src = src; sc.onload = () => res(true); sc.onerror = () => { sc.remove(); res(false); };
      document.head.appendChild(sc);
    });
  }
  async function offlinePack(name, varName) {
    if (location.protocol !== 'file:') return null;
    if (window[varName] === undefined) await loadScriptOnce('lib/' + name + '.js');
    return window[varName] || null;
  }
  function blobUrl(data, type, isB64) {
    let body = data;
    if (isB64) { const bin = atob(data); body = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) body[i] = bin.charCodeAt(i); }
    return URL.createObjectURL(new Blob([body], { type }));
  }
  async function modelPath(pack, varName, localPath, url) {
    const off = await offlinePack(pack, varName);
    if (off) { const u = blobUrl(off, 'application/octet-stream', true); window[varName] = null; return u; }
    return (await localOk(localPath)) || url;
  }
  async function localOk(path) {
    if (!/^https?:/.test(location.protocol)) return null;
    try {
      const u = new URL(path, location.href).href;
      const r = await fetch(u, { method: 'HEAD', cache: 'no-store' });
      return r.ok ? u : null;
    } catch (e) { return null; }
  }
  const GMAP = { Closed_Fist: 'fist', Open_Palm: 'palm', Victory: 'victory', Thumb_Up: 'up', Thumb_Down: 'down', Pointing_Up: 'point', ILoveYou: 'love', None: 'none' };
  const GKO = { fist: '주먹', palm: '보', victory: '가위', up: '엄지 위', down: '엄지 아래', point: '검지 위', love: '사랑해', none: '없음' };
  const AI = {
    on: false, loading: false, V: null, files: null, face: null, hand: null, el: null, mirror: false, stream: null,
    raf: 0, lastT: -1, sendT: 0, sending: false,
    res: { fc: 0, fx: 0, fy: 0, fs: 0, sm: 0, hc: 0, hg: 'none', hf: 0, hx: 0, hy: 0 },
  };

  // 확장(얼굴·손)을 켜고 끌 때 🤖 AI 화면 버튼 보이기
  function aiExtChanged() {
    const on = (S.device === 'microbit' || S.device === 'maqueen') && !!(S.ext.face || S.ext.hand);
    $('viewAi').hidden = !on;
    if (!on) {
      if (AI.on) aiStop();
      if (!$('stageAi').hidden) showTools('code', true);
    } else if (AI.on && ((S.ext.face && !AI.face) || (S.ext.hand && !AI.hand))) {
      aiStop();
      $('aiEmpty').textContent = '확장이 바뀌었습니다. ▶ AI 시작을 다시 눌러 주세요.';
    }
  }

  async function aiCreate(cls, opts) {
    try {
      return await cls.createFromOptions(AI.files, Object.assign({}, opts, { baseOptions: Object.assign({}, opts.baseOptions, { delegate: 'GPU' }) }));
    } catch (e) {
      return cls.createFromOptions(AI.files, Object.assign({}, opts, { baseOptions: Object.assign({}, opts.baseOptions, { delegate: 'CPU' }) }));
    }
  }
  async function aiLoadModels() {
    if (!AI.V && await offlinePack('mp_vision', 'MP_VISION_MJS')) {
      AI.V = await import(blobUrl(window.MP_VISION_MJS, 'text/javascript'));
      const loader = await offlinePack('mp_loader', 'MP_LOADER_JS');
      const wasm = await offlinePack('mp_wasm', 'MP_WASM_B64');
      if (loader && wasm) {
        AI.files = { wasmLoaderPath: blobUrl(loader, 'text/javascript'), wasmBinaryPath: blobUrl(wasm, 'application/wasm', true) };
        window.MP_WASM_B64 = null;          // 메모리 비우기
      } else {
        AI.files = await AI.V.FilesetResolver.forVisionTasks(MP_URL + '/wasm');
      }
    }
    if (!AI.V) {
      const local = await localOk(MP_LOCAL + '/vision_bundle.mjs');
      const base = local ? local.replace(/\/vision_bundle\.mjs$/, '') : MP_URL;
      AI.V = await import(base + '/vision_bundle.mjs');
      AI.files = await AI.V.FilesetResolver.forVisionTasks(base + '/wasm');
    }
    if (S.ext.face && !AI.face) {
      const m = await modelPath('model_face', 'MP_MODEL_FACE_B64', MODEL_FACE_LOCAL, MODEL_FACE);
      AI.face = await aiCreate(AI.V.FaceLandmarker, { baseOptions: { modelAssetPath: m }, runningMode: 'VIDEO', numFaces: 3, outputFaceBlendshapes: true });
    }
    if (S.ext.hand && !AI.hand) {
      const m = await modelPath('model_hand', 'MP_MODEL_HAND_B64', MODEL_HAND_LOCAL, MODEL_HAND);
      AI.hand = await aiCreate(AI.V.GestureRecognizer, { baseOptions: { modelAssetPath: m }, runningMode: 'VIDEO', numHands: 1 });
    }
  }

  async function aiSourceStart() {
    const v = $('aiVideo');
    const img = $('aiImg');
    if ($('aiSrc').value === 'webcam') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('이 브라우저에서는 카메라를 쓸 수 없습니다');
      AI.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      v.srcObject = AI.stream;
      v.hidden = false; img.hidden = true;
      v.classList.add('mirror');
      await v.play();
      AI.el = v; AI.mirror = true;
    } else {
      if (CAM.on) camStop();
      img.crossOrigin = 'anonymous';
      img.src = 'http://' + camHost() + ':81/stream?ai=' + Date.now();
      img.hidden = false; v.hidden = true;
      AI.el = img; AI.mirror = false;
      const t0 = Date.now();
      while (!img.naturalWidth) {
        if (Date.now() - t0 > 7000) throw new Error('ESP32-CAM 영상을 받지 못했습니다 (노트북이 카메라 와이파이에 연결됐는지 확인)');
        await sleep(100);
      }
    }
  }
  function aiStopSource() {
    if (AI.stream) { AI.stream.getTracks().forEach((t) => t.stop()); AI.stream = null; }
    $('aiVideo').srcObject = null;
    $('aiImg').removeAttribute('src');
  }

  async function aiStart() {
    if (AI.loading || AI.on) return;
    AI.loading = true;
    $('aiToggle').disabled = true;
    $('aiEmpty').hidden = false;
    $('aiEmpty').textContent = '인공지능 모델을 내려받는 중… (인터넷 필요, 처음 한 번 10초쯤)';
    try {
      await aiLoadModels();
      $('aiEmpty').textContent = '카메라 켜는 중…';
      await aiSourceStart();
      $('aiEmpty').hidden = true;
      AI.on = true;
      AI.lastT = -1;
      $('aiToggle').textContent = '■ AI 멈춤';
      aiResize();
      aiLoop();
      status('AI 인식을 시작했습니다. 보드를 연결하고 🚩 실행하면 결과가 micro:bit로 갑니다.', 'ok');
    } catch (e) {
      console.error(e);
      aiStopSource();
      $('aiEmpty').textContent = 'AI를 시작하지 못했습니다: ' + (e && e.message ? e.message : e) + ' — 인터넷 연결과 카메라 권한을 확인하세요.';
    } finally {
      AI.loading = false;
      $('aiToggle').disabled = false;
    }
  }
  function aiStop() {
    AI.on = false;
    cancelAnimationFrame(AI.raf);
    aiStopSource();
    Object.assign(AI.res, { fc: 0, fx: 0, fy: 0, fs: 0, sm: 0, hc: 0, hg: 'none', hf: 0, hx: 0, hy: 0 });
    aiSendNow(true);
    const c = $('aiCanvas');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    $('aiToggle').textContent = '▶ AI 시작';
    $('aiEmpty').hidden = false;
    $('aiEmpty').textContent = '멈춤. ▶ AI 시작을 누르면 다시 인식합니다.';
    aiShowText();
  }
  $('aiToggle').addEventListener('click', () => (AI.on ? aiStop() : aiStart()));
  $('aiSrc').addEventListener('change', () => { if (AI.on) { aiStop(); aiStart(); } });

  // 펼친 손가락 개수 (손목에서 손끝까지가 마디까지보다 충분히 멀면 펼친 것)
  function aiFingers(lm) {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    let n = 0;
    [[8, 6], [12, 10], [16, 14], [20, 18]].forEach(([tip, pip]) => { if (d(lm[tip], lm[0]) > d(lm[pip], lm[0]) * 1.15) n++; });
    if (d(lm[4], lm[17]) > d(lm[2], lm[17]) * 1.15) n++;
    return n;
  }
  const clamp100 = (v) => Math.max(-100, Math.min(100, Math.round(v)));

  function aiProcess(fr, hr) {
    const R = AI.res;
    if (fr) {
      const faces = fr.faceLandmarks || [];
      R.fc = faces.length;
      if (faces.length) {
        let x0 = 1; let x1 = 0; let y0 = 1; let y1 = 0;
        faces[0].forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
        let cx = (x0 + x1) / 2;
        if (AI.mirror) cx = 1 - cx;
        R.fx = clamp100(cx * 200 - 100);
        R.fy = clamp100(100 - ((y0 + y1) / 2) * 200);
        R.fs = Math.max(0, Math.min(100, Math.round((x1 - x0) * 100)));
        const bs = fr.faceBlendshapes && fr.faceBlendshapes[0];
        if (bs && bs.categories) {
          const g = (n) => { const c = bs.categories.find((k) => k.categoryName === n); return c ? c.score : 0; };
          R.sm = Math.round(Math.min(1, (g('mouthSmileLeft') + g('mouthSmileRight')) / 2) * 100);
        }
      } else Object.assign(R, { fx: 0, fy: 0, fs: 0, sm: 0 });
    }
    if (hr) {
      const hands = hr.landmarks || [];
      R.hc = hands.length;
      if (hands.length) {
        const g = hr.gestures && hr.gestures[0] && hr.gestures[0][0];
        R.hg = g ? (GMAP[g.categoryName] || 'none') : 'none';
        const lm = hands[0];
        R.hf = aiFingers(lm);
        let cx = lm[9].x;
        if (AI.mirror) cx = 1 - cx;
        R.hx = clamp100(cx * 200 - 100);
        R.hy = clamp100(100 - lm[9].y * 200);
      } else Object.assign(R, { hg: 'none', hf: 0, hx: 0, hy: 0 });
    }
  }

  // 인식 결과를 영상 위에 그리기
  function aiResize() {
    const c = $('aiCanvas');
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(r.width * dpr));
    c.height = Math.max(1, Math.round(r.height * dpr));
  }
  function aiDraw(fr, hr) {
    const c = $('aiCanvas');
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const el = AI.el;
    const w = el.videoWidth || el.naturalWidth;
    const h = el.videoHeight || el.naturalHeight;
    if (!w || !h) return;
    const s = Math.min(c.width / w, c.height / h);
    const ox = (c.width - w * s) / 2;
    const oy = (c.height - h * s) / 2;
    const P = (p) => [ox + (AI.mirror ? 1 - p.x : p.x) * w * s, oy + p.y * h * s];
    const dpr = window.devicePixelRatio || 1;
    ctx.lineWidth = 3 * dpr;
    ctx.font = (14 * dpr) + 'px sans-serif';
    if (fr && fr.faceLandmarks) {
      fr.faceLandmarks.forEach((lm, i) => {
        let x0 = 1e9; let x1 = -1e9; let y0 = 1e9; let y1 = -1e9;
        lm.forEach((p) => { const [x, y] = P(p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
        ctx.strokeStyle = '#0FA3B1';
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        if (i === 0) {
          ctx.fillStyle = '#0FA3B1';
          ctx.fillText('얼굴  웃음 ' + AI.res.sm, x0, Math.max(14 * dpr, y0 - 6 * dpr));
        }
      });
    }
    if (hr && hr.landmarks) {
      hr.landmarks.forEach((lm) => {
        ctx.fillStyle = '#E8743B';
        lm.forEach((p) => { const [x, y] = P(p); ctx.beginPath(); ctx.arc(x, y, 3.5 * dpr, 0, Math.PI * 2); ctx.fill(); });
        const [x, y] = P(lm[0]);
        ctx.fillText(GKO[AI.res.hg] + ' · 손가락 ' + AI.res.hf, x - 30 * dpr, y + 22 * dpr);
      });
    }
  }
  function aiShowText() {
    const R = AI.res;
    let t = '';
    if (S.ext.face) t += '얼굴 ' + R.fc + '개 · x ' + R.fx + ' y ' + R.fy + ' · 크기 ' + R.fs + ' · 웃음 ' + R.sm;
    if (S.ext.hand) t += (t ? '  |  ' : '') + '손: ' + GKO[R.hg] + ' · 손가락 ' + R.hf + ' · x ' + R.hx + ' y ' + R.hy;
    const sending = $('aiSend').checked && S.port && S.progRunning;
    $('aiOut').textContent = (t || '얼굴: - · 손: -') + (AI.on ? (sending ? '  → micro:bit 전송 중' : '  (보드 연결 후 🚩 실행하면 전송)') : '');
  }
  // micro:bit로 보내기 (0.1초마다)
  function aiSendNow(force) {
    if (!$('aiSend').checked || !S.port || S.busy || !S.progRunning || AI.sending) return;
    const R = AI.res;
    let line = '';
    if (S.ext.face) line += 'AI F ' + R.fc + ' ' + R.fx + ' ' + R.fy + ' ' + R.fs + ' ' + R.sm + '\n';
    if (S.ext.hand) line += 'AI H ' + R.hc + ' ' + R.hg + ' ' + R.hf + ' ' + R.hx + ' ' + R.hy + '\n';
    if (!line) return;
    AI.sending = true;
    send(line).catch(() => { /* 다른 전송 중이면 다음에 */ }).finally(() => { AI.sending = false; });
    if (force) AI.sendT = performance.now();
  }

  function aiLoop() {
    if (!AI.on) return;
    AI.raf = requestAnimationFrame(aiLoop);
    const el = AI.el;
    const ready = el.tagName === 'VIDEO' ? el.readyState >= 2 : el.naturalWidth > 0;
    if (!ready) return;
    const now = performance.now();
    if (now - AI.lastT < 70) return;
    AI.lastT = now;
    let fr = null;
    let hr = null;
    try {
      if (AI.face && S.ext.face) fr = AI.face.detectForVideo(el, now);
      if (AI.hand && S.ext.hand) hr = AI.hand.recognizeForVideo(el, now);
    } catch (e) {
      console.error(e);
      $('aiOut').textContent = '인식 오류: ' + e.message;
      return;
    }
    aiProcess(fr, hr);
    aiDraw(fr, hr);
    aiShowText();
    if (now - AI.sendT >= 100) { AI.sendT = now; aiSendNow(); }
  }
  window.addEventListener('resize', aiResize);
