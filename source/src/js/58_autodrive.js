
  /* ==========================================================
   * 9-3. 🧠 AI 자율주행 (스프라이트 블록)  — gi.py · dl.py · ar.py · 번호 설정을 블록으로
   *   노트북 브라우저가 ESP32-CAM(192.168.4.1)에서 사진을 받아
   *     ① 연결·번호 설정  ② 마우스로 운전  ③ 사진 저장(a~g 7구간)  ④ 학습(TensorFlow.js)  ⑤ 자율주행
   *   운전 명령: http://192.168.4.1/drive?l=60&r=25 → ESP32-CAM IO13 → 마퀸 P0
   *   마퀸(micro:bit) 쪽은 예제 "카메라 자율주행(노트북 명령)" 블록(📷 노트북 명령대로 바퀴 움직이기)
   *   사진·학습 방식은 가상 주행장(57_sim.js), 노트북 dl.py 와 같음 (data/a ~ data/g, 위 40% 자르고 64×32)
   * ========================================================== */
  const AD = (() => {
    const CLASSES = SIM.CLASSES; const ANGLES = SIM.ANGLES;
    const CLASS_NAME = { a: '왼쪽 끝', b: '왼쪽', c: '조금 왼쪽', d: '곧게', e: '조금 오른쪽', f: '오른쪽', g: '오른쪽 끝' };
    const CW = 320, CH = 240, IN_W = 64, IN_H = 32, CROP_TOP = 0.4, MAX_TRAIN = 1500, SMOOTH_N = 3;
    const S0 = {
      host: '192.168.4.1', want: 0, info: null, live: false, show: true, frame: null, frameNo: 0, lastOk: 0, err: '',
      data: [], counts: {}, model: null, acc: 0, valAcc: 0, preds: [], angle: 0, conf: 0, mode: 'stop', busy: false, msg: '', msgT: 0,
      lastCmd: '', lastCmdT: 0, loopOn: false,
    };
    CLASSES.forEach((c) => { S0.counts[c] = 0; });
    try { S0.host = localStorage.getItem('mcs.camHost') || S0.host; } catch (e) { /* 무시 */ }
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const cx = cv.getContext('2d');
    const say = (t) => { S0.msg = t; S0.msgT = performance.now(); };
    const url = (p) => 'http://' + S0.host + p;
    async function get(path, ms, asText) {
      const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms || 1500);
      try {
        const r = await fetch(url(path), { signal: ac.signal, cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return asText ? await r.text() : await r.blob();
      } finally { clearTimeout(tm); }
    }
    const angleToClass = SIM.angleToClass;
    function angleToSpeed(angle, base) {          // config.py 와 같은 제곱근 곡선
      angle = Math.max(-99, Math.min(99, angle));
      const t = angle / 99; const c = Math.sign(t) * Math.sqrt(Math.abs(t));
      const inner = Math.round(base * (1 - Math.abs(c)));
      return c > 0 ? [base, inner] : c < 0 ? [inner, base] : [base, base];
    }

    /* ---------- ① 연결 ---------- */
    async function frameLoop() {                  // 사진을 한 장씩 계속 받아 둠 (초당 10장 안팎)
      if (S0.loopOn) return;
      S0.loopOn = true;
      while (S0.live) {
        try {
          const b = await get('/capture?t=' + Date.now(), 2000);
          const bmp = await createImageBitmap(b);
          if (S0.frame && S0.frame.close) S0.frame.close();
          S0.frame = bmp; S0.frameNo++; S0.lastOk = performance.now(); S0.err = '';
        } catch (e) {
          S0.err = '카메라 사진을 못 받았어요. 노트북 와이파이가 MAQUEEN-' + String(S0.want || 1).padStart(2, '0') + ' 인지 확인하세요.';
          S0.frameNo++;
          await sleep(700);
        }
        await sleep(30);
      }
      S0.loopOn = false;
    }
    async function connect(no) {
      no = Math.max(1, Math.min(99, Math.round(RT.n(no)) || 1));
      S0.want = no; S0.live = true; S0.info = null;
      say('마퀸 ' + no + '번 카메라에 연결하는 중…');
      try {
        S0.info = JSON.parse(await get('/info', 2500, true));
        if (S0.info.no !== no) say('⚠ 지금 연결된 카메라는 ' + S0.info.no + '번(' + S0.info.ssid + ')이에요. 와이파이를 MAQUEEN-' + String(no).padStart(2, '0') + ' 으로 바꾸세요.');
        else say('마퀸 ' + no + '번 연결됨 (' + S0.info.cam + ')');
      } catch (e) {
        say('카메라 정보를 못 받았어요(예전 펌웨어이거나 와이파이 연결 전). 사진만 받아 볼게요.');
      }
      frameLoop();
      const end = performance.now() + 3000;                  // 첫 사진을 3초까지 기다림
      while (!S0.frame && performance.now() < end) await sleep(50);
    }
    async function setNo(n) {
      n = Math.round(RT.n(n));
      if (n < 1 || n > 99) { say('번호는 1~99 사이로 정하세요.'); return; }
      try {
        const r = await get('/setno?n=' + n, 2500, true);
        if (r.trim() !== 'OK') throw new Error(r);
        S0.live = false; S0.info = null;
        say('✅ ' + n + '번으로 바꿨어요. 카메라가 다시 켜지면 와이파이 MAQUEEN-' + String(n).padStart(2, '0') + ' 에 다시 연결하세요.');
      } catch (e) {
        say('번호를 못 바꿨어요. 카메라 펌웨어 v4 이상인지, 와이파이가 연결됐는지 확인하세요.');
      }
    }
    async function flip(kind, on) {
      try { await get('/control?var=' + kind + '&val=' + on, 2000, true); say('화면 ' + (kind === 'vflip' ? '위아래' : '좌우') + ' 뒤집기 ' + (on === '1' ? '켬' : '끔') + ' (카메라에 저장됨)'); }
      catch (e) { say('화면 뒤집기를 못 했어요. 카메라 연결을 확인하세요.'); }
    }

    /* ---------- ② 운전 ---------- */
    function wheels(l, r) {
      l = Math.max(-100, Math.min(100, Math.round(RT.n(l)))); r = Math.max(-100, Math.min(100, Math.round(RT.n(r))));
      const cmd = l + ',' + r; const now = performance.now();
      if (cmd === S0.lastCmd && now - S0.lastCmdT < 150) return;     // 같은 명령은 0.15초에 한 번만
      S0.lastCmd = cmd; S0.lastCmdT = now;
      fetch(url('/drive?l=' + l + '&r=' + r), { mode: 'no-cors', cache: 'no-store' }).catch(() => { /* 다음 명령에서 다시 */ });
    }
    function steer(angle, speed) {
      angle = Math.max(-99, Math.min(99, Math.round(RT.n(angle))));
      S0.angle = angle;
      const [l, r] = angleToSpeed(angle, Math.max(0, Math.min(100, RT.n(speed))));
      wheels(l, r);
    }
    function stop() { S0.lastCmd = ''; wheels(0, 0); }
    const mouseAngle = () => Math.max(-99, Math.min(99, Math.round(RT.mouse.x / 240 * 99)));

    /* ---------- ③ 데이터 수집 ---------- */
    function frameToCanvas() {
      if (!S0.frame) return false;
      cx.drawImage(S0.frame, 0, 0, CW, CH);
      return true;
    }
    async function save(angle) {
      if (!S0.live || !frameToCanvas()) { say('저장할 사진이 없어요. 먼저 카메라를 연결하세요.'); return; }
      if (performance.now() - S0.lastOk > 1500) return;              // 오래된 사진은 저장 안 함
      const cls = angleToClass(Math.max(-99, Math.min(99, RT.n(angle))));
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.85));
      if (!blob) return;
      S0.data.push({ cls, blob }); S0.counts[cls]++;
    }
    const count = (k) => (k === 'all' ? S0.data.length : S0.counts[k] || 0);
    function clearData() { S0.data = []; CLASSES.forEach((c) => { S0.counts[c] = 0; }); say('모은 사진을 모두 지웠어요.'); }
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    async function makeZip(files) {               // 압축 안 함(store) zip
      const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
      for (const f of files) {
        const name = enc.encode(f.name); const data = new Uint8Array(await f.blob.arrayBuffer()); const crc = crc32(data);
        const h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
        h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
        parts.push(h.buffer, name, data);
        const c = new DataView(new ArrayBuffer(46));
        c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
        c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
        central.push(c.buffer, name);
        off += 30 + name.length + data.length;
      }
      const csize = central.reduce((a, b) => a + b.byteLength, 0);
      const e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
      return new Blob([...parts, ...central, e.buffer], { type: 'application/zip' });
    }
    async function downloadData() {
      if (!S0.data.length) { say('받을 사진이 없어요.'); return; }
      say('압축 파일 만드는 중…');
      const no = String(S0.want || 1).padStart(2, '0');
      const files = S0.data.map((d, i) => ({ name: 'data/' + d.cls + '/mq' + no + '_' + String(i + 1).padStart(5, '0') + '.jpg', blob: d.blob }));
      download('maqueen' + no + '_data_' + stamp() + '.zip', await makeZip(files));
      say('zip을 받았어요 (data/a ~ data/g). 다음에 그대로 쓸 수 있어요.');
    }

    /* ---------- ④ 학습 (TensorFlow.js, 가상 주행장·dl.py 와 같은 방식) ---------- */
    async function toTensor(tf, src) {           // src: Blob 또는 지금 사진
      if (src instanceof Blob) { const bmp = await createImageBitmap(src); cx.drawImage(bmp, 0, 0, CW, CH); if (bmp.close) bmp.close(); }
      return tf.tidy(() => {
        const img = tf.browser.fromPixels(cv);
        const top = Math.round(CH * CROP_TOP);
        return tf.image.resizeBilinear(img.slice([top, 0, 0], [CH - top, CW, 3]), [IN_H, IN_W]).toFloat().div(255);
      });
    }
    async function train(g, epochs) {
      epochs = Math.max(1, Math.min(100, Math.round(RT.n(epochs)) || 10));
      if (S0.busy) return;
      if (S0.data.length < 50) { say('사진이 ' + S0.data.length + '장뿐이에요. 50장 이상(되도록 500장 이상) 모은 뒤 학습하세요.'); return; }
      S0.busy = true;
      if (S0.live) stop();
      try {
        say('학습 도구 불러오는 중…');
        const tf = await SIM.loadTF();
        try { await tf.setBackend('webgl'); } catch (e) { await tf.setBackend('cpu'); }
        await tf.ready();
        let use = S0.data;
        if (use.length > MAX_TRAIN) { const k = use.length / MAX_TRAIN; use = Array.from({ length: MAX_TRAIN }, (_, i) => S0.data[Math.floor(i * k)]); }
        const xs = []; const ys = [];
        for (let i = 0; i < use.length; i++) {
          const t = await toTensor(tf, use[i].blob); const ci = CLASSES.indexOf(use[i].cls);
          xs.push(t); ys.push(ci);
          xs.push(tf.tidy(() => t.reverse(1))); ys.push(6 - ci);           // 좌우 반전으로 2배 (dl.py 처럼)
          if (i % 50 === 0) { say('사진 준비 중… ' + i + '/' + use.length); await tf.nextFrame(); }
        }
        const X = tf.stack(xs); xs.forEach((t) => t.dispose());
        const Y = tf.oneHot(tf.tensor1d(ys, 'int32'), 7).toFloat();
        if (S0.model) S0.model.dispose();
        const m = tf.sequential();
        m.add(tf.layers.conv2d({ inputShape: [IN_H, IN_W, 3], filters: 12, kernelSize: 5, strides: 2, activation: 'relu', padding: 'same' }));
        m.add(tf.layers.conv2d({ filters: 16, kernelSize: 3, strides: 2, activation: 'relu', padding: 'same' }));
        m.add(tf.layers.conv2d({ filters: 24, kernelSize: 3, strides: 2, activation: 'relu', padding: 'same' }));
        m.add(tf.layers.flatten());
        m.add(tf.layers.dropout({ rate: 0.3 }));
        m.add(tf.layers.dense({ units: 48, activation: 'relu' }));
        m.add(tf.layers.dense({ units: 7, activation: 'softmax' }));
        m.compile({ optimizer: tf.train.adam(0.001), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });
        let last = {};
        await m.fit(X, Y, {
          epochs, batchSize: 32, shuffle: true, validationSplit: 0.15,
          callbacks: { onEpochEnd: async (ep, logs) => {
            last = logs;
            say('🧠 학습 중 ' + (ep + 1) + '/' + epochs + ' · 정확도 ' + Math.round((logs.acc || logs.accuracy) * 100) + '% · 검증 ' + Math.round((logs.val_acc || logs.val_accuracy) * 100) + '%');
            if (g !== RT.gen) m.stopTraining = true;                   // 🛑 누르면 학습 멈춤
            await tf.nextFrame();
          } },
        });
        X.dispose(); Y.dispose();
        S0.model = m; S0.preds = [];
        S0.acc = Math.round((last.acc || last.accuracy || 0) * 100);
        S0.valAcc = Math.round((last.val_acc || last.val_accuracy || 0) * 100);
        say('✅ 학습 끝! 검증 정확도 ' + S0.valAcc + '% (' + S0.data.length + '장)');
      } catch (e) {
        console.error(e); say('학습 실패: ' + e.message);
      } finally { S0.busy = false; }
    }
    async function model(op) {
      try {
        const tf = await SIM.loadTF();
        if (op === 'load') {
          S0.model = await tf.loadLayersModel('indexeddb://maqueen-ad-model'); S0.preds = [];
          say('저장해 둔 AI를 불러왔어요.');
          return;
        }
        if (!S0.model) { say('아직 학습한 AI가 없어요.'); return; }
        if (op === 'save') { await S0.model.save('indexeddb://maqueen-ad-model'); say('이 노트북(브라우저)에 AI를 저장했어요.'); }
        if (op === 'download') { await S0.model.save('downloads://maqueen_model'); say('AI 파일 2개(maqueen_model.json · .bin)를 받았어요.'); }
      } catch (e) { say(op === 'load' ? '저장해 둔 AI가 없어요. 먼저 학습 → 저장하세요.' : 'AI 저장 실패: ' + e.message); }
    }

    /* ---------- ⑤ 자율주행 ---------- */
    async function predict() {
      if (!S0.model || !S0.frame || !window.tf) return S0.angle;
      if (performance.now() - S0.lastOk > 1500) return S0.angle;
      const tf = window.tf;
      frameToCanvas();
      const x = await toTensor(tf, null);
      const p = tf.tidy(() => S0.model.predict(x.expandDims(0)).dataSync());
      x.dispose();
      let bi = 0; for (let i = 1; i < 7; i++) if (p[i] > p[bi]) bi = i;
      S0.conf = Math.round(p[bi] * 100);
      S0.preds.push(ANGLES[bi]); if (S0.preds.length > SMOOTH_N) S0.preds.shift();      // 최근 3번 평균 (ar.py 처럼)
      S0.angle = Math.round(S0.preds.reduce((a, b) => a + b, 0) / S0.preds.length);
      return S0.angle;
    }
    async function auto(speed) {
      if (!S0.model) { say('학습한 AI가 없어요. 먼저 학습하세요.'); stop(); return; }
      if (performance.now() - S0.lastOk > 1500) { stop(); return; }    // 사진이 끊기면 멈춤 (안전)
      steer(await predict(), speed);
    }
    function setMode(m) {
      S0.mode = m; S0.preds = [];
      if (m === 'stop') stop();
      say({ collect: '📸 데이터 수집 모드', auto: '🤖 자율주행 모드', stop: '■ 멈춤' }[m]);
    }
    function halt() { if (S0.mode !== 'stop' || S0.lastCmd) { S0.mode = 'stop'; if (S0.live) stop(); } }

    /* ---------- 무대에 카메라 화면 + 상태 그리기 ---------- */
    const sig = () => (S0.live || S0.msg ? [S0.frameNo, S0.data.length, S0.mode, S0.angle, S0.msgT, S0.show ? 1 : 0, S0.err ? 1 : 0, Math.floor(performance.now() / 1000)].join(',') : '');
    function draw(ctx, W, H) {
      const k = W / 480;
      if (S0.live && S0.show && S0.frame) ctx.drawImage(S0.frame, 0, 0, W, H);
      if (!S0.live && !S0.msg) return;
      ctx.save();
      ctx.font = 'bold ' + Math.round(13 * k) + 'px sans-serif'; ctx.textBaseline = 'top';
      const lines = [];
      if (S0.live) {
        lines.push('📷 ' + (S0.info ? S0.info.ssid : 'MAQUEEN-' + String(S0.want).padStart(2, '0')) + '   ' +
          { collect: '📸 수집', auto: '🤖 자율주행', stop: '■ 멈춤' }[S0.mode] + '   사진 ' + S0.data.length + '장' + (S0.model ? '   AI ✓ ' + S0.valAcc + '%' : ''));
      }
      if (S0.err && S0.live) lines.push('⚠ ' + S0.err);
      if (S0.msg && performance.now() - S0.msgT < 8000) lines.push(S0.msg);
      lines.forEach((t, i) => {
        const y = (6 + i * 20) * k; const w = ctx.measureText(t).width;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(4 * k, y - 2 * k, w + 10 * k, 19 * k);
        ctx.fillStyle = '#fff'; ctx.fillText(t, 9 * k, y);
      });
      if (S0.live && S0.mode !== 'stop') {                                   // 아래쪽 조향 막대 (-99 ~ 99)
        const bw = 300 * k, bx = (W - bw) / 2, by = H - 22 * k;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx, by, bw, 12 * k);
        for (let i = 1; i < 7; i++) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx + bw * i / 7, by, 1, 12 * k); }
        ctx.fillStyle = S0.mode === 'auto' ? '#2BD67B' : '#FFBF00';
        ctx.fillRect(bx + bw * (S0.angle + 99) / 198 - 4 * k, by - 3 * k, 8 * k, 18 * k);
      }
      ctx.restore();
    }
    return { S: S0, connect, setNo, flip, wheels, steer, stop, mouseAngle, save, count, clearData, downloadData, train, model, predict, auto,
      setMode, halt, sig, draw, CLASS_NAME, angleToSpeed };
  })();

  /* ---------- 블록 모양 ---------- */
  const AD_COL = '#7C4DBF';
  (function defineAdBlocks() {
    const L = [];
    const n = (name) => ({ type: 'input_value', name, check: 'Number' });
    const d = (name, options) => ({ type: 'field_dropdown', name, options });
    const add = (type, msg, args, kind, tip) => {
      const o = { type, message0: msg, args0: args || [], colour: AD_COL, tooltip: tip || '', inputsInline: true };
      if (kind === 's') { o.previousStatement = null; o.nextStatement = null; } else if (kind === 'n') o.output = 'Number'; else if (kind === 'b') o.output = 'Boolean';
      L.push(o);
    };
    const CLS = [['전체', 'all']].concat(SIM.CLASSES.map((c) => [c + ' (' + AD.CLASS_NAME[c] + ')', c]));
    add('ad_connect', '🚗 마퀸 %1 번 카메라 연결하기', [n('NO')], 's', '노트북 와이파이를 MAQUEEN-01 처럼 그 번호에 먼저 연결하세요. 연결되면 무대에 카메라 화면이 나옵니다.');
    add('ad_setno', '🔢 연결된 카메라의 마퀸 번호를 %1 번으로 바꾸기', [n('NO')], 's', '카메라에 저장되고 와이파이 이름이 MAQUEEN-번호 로 바뀝니다. (펌웨어 v4)');
    add('ad_show', '📷 무대에 카메라 화면 %1', [d('V', [['보이기', '1'], ['숨기기', '0']])], 's');
    add('ad_flip', '📷 카메라 화면 %1 뒤집기 %2', [d('K', [['위아래', 'vflip'], ['좌우', 'hmirror']]), d('V', [['켜기', '1'], ['끄기', '0']])], 's', '카메라에 저장됩니다.');
    add('ad_connected', '카메라가 연결되었는가?', [], 'b');
    add('ad_no', '연결된 마퀸 번호', [], 'n');
    add('ad_steer', '🕹 조향 %1 속도 %2 (으)로 달리기', [n('ANG'), n('SPD')], 's', '조향: 왼쪽 끝 -99 ~ 곧게 0 ~ 오른쪽 끝 99, 속도 0~100');
    add('ad_wheels', '바퀴 왼쪽 %1 오른쪽 %2 속도로 달리기', [n('L'), n('R')], 's', '-100 ~ 100');
    add('ad_stop', '🛑 마퀸 멈추기', [], 's');
    add('ad_mouse_angle', '🖱 마우스 조향값', [], 'n', '무대 왼쪽 끝 -99 ~ 가운데 0 ~ 오른쪽 끝 99');
    add('ad_mode_set', 'AI 모드를 %1 (으)로 바꾸기', [d('M', [['📸 데이터 수집', 'collect'], ['🤖 자율주행', 'auto'], ['■ 멈춤', 'stop']])], 's');
    add('ad_mode_is', 'AI 모드가 %1 인가?', [d('M', [['📸 데이터 수집', 'collect'], ['🤖 자율주행', 'auto'], ['■ 멈춤', 'stop']])], 'b');
    add('ad_save', '📸 지금 사진을 조향 %1 (으)로 저장하기', [n('ANG')], 's', '조향값에 따라 a(왼쪽 끝) ~ g(오른쪽 끝) 7칸 중 하나로 저장됩니다.');
    add('ad_count', '모은 사진 수 %1', [d('K', CLS)], 'n');
    add('ad_data', '모은 사진 %1', [d('OP', [['zip 파일로 받기', 'download'], ['모두 지우기', 'clear']])], 's');
    add('ad_train', '🧠 모은 사진으로 AI 학습하기 ( %1 번 반복)', [n('EP')], 's', '노트북에서 1~3분 걸립니다. 반복이 많을수록 오래 걸리고 더 잘 배웁니다.');
    add('ad_acc', 'AI 학습 정확도(%)', [], 'n', '처음 보는 사진으로 확인한 정확도(검증 정확도)');
    add('ad_trained', '학습한 AI가 있는가?', [], 'b');
    add('ad_model', '학습한 AI %1', [d('OP', [['이 노트북에 저장하기', 'save'], ['저장한 AI 불러오기', 'load'], ['파일로 받기', 'download']])], 's');
    add('ad_auto', '🤖 AI 판단대로 달리기 (속도 %1 )', [n('SPD')], 's', '지금 카메라 사진을 보고 조향을 골라 한 번 달립니다. 무한 반복 안에 넣으세요.');
    add('ad_predict', 'AI가 고른 조향값', [], 'n');
    add('ad_conf', 'AI 확신도(%)', [], 'n');
    Blockly.common.defineBlocksWithJsonArray(L);
  })();

  /* ---------- 블록 → 자바스크립트 (무대 실행기) ---------- */
  JS.forBlock['ad_connect'] = (b) => 'await RT.AD.connect(' + jv(b, 'NO', '1') + ');\n';
  JS.forBlock['ad_setno'] = (b) => 'await RT.AD.setNo(' + jv(b, 'NO', '1') + ');\n';
  JS.forBlock['ad_show'] = (b) => 'RT.AD.S.show = ' + (jf(b, 'V') === '1') + ';\n';
  JS.forBlock['ad_flip'] = (b) => 'await RT.AD.flip(' + jq(jf(b, 'K')) + ', ' + jq(jf(b, 'V')) + ');\n';
  JS.forBlock['ad_connected'] = () => ['(RT.AD.S.live && performance.now() - RT.AD.S.lastOk < 1500)', JO.LOGICAL_AND];
  JS.forBlock['ad_no'] = () => ['(RT.AD.S.info ? RT.AD.S.info.no : RT.AD.S.want)', JO.CONDITIONAL];
  JS.forBlock['ad_steer'] = (b) => 'RT.AD.steer(' + jv(b, 'ANG', '0') + ', ' + jv(b, 'SPD', '60') + ');\n';
  JS.forBlock['ad_wheels'] = (b) => 'RT.AD.wheels(' + jv(b, 'L', '0') + ', ' + jv(b, 'R', '0') + ');\n';
  JS.forBlock['ad_stop'] = () => 'RT.AD.stop();\n';
  JS.forBlock['ad_mouse_angle'] = () => ['RT.AD.mouseAngle()', JO.FUNCTION_CALL];
  JS.forBlock['ad_mode_set'] = (b) => 'RT.AD.setMode(' + jq(jf(b, 'M')) + ');\n';
  JS.forBlock['ad_mode_is'] = (b) => ['(RT.AD.S.mode === ' + jq(jf(b, 'M')) + ')', JO.EQUALITY];
  JS.forBlock['ad_save'] = (b) => 'await RT.AD.save(' + jv(b, 'ANG', '0') + ');\n';
  JS.forBlock['ad_count'] = (b) => ['RT.AD.count(' + jq(jf(b, 'K')) + ')', JO.FUNCTION_CALL];
  JS.forBlock['ad_data'] = (b) => (jf(b, 'OP') === 'clear' ? 'RT.AD.clearData();\n' : 'await RT.AD.downloadData();\n');
  JS.forBlock['ad_train'] = (b) => 'await RT.AD.train(g, ' + jv(b, 'EP', '10') + ');\n';
  JS.forBlock['ad_acc'] = () => ['RT.AD.S.valAcc', JO.MEMBER];
  JS.forBlock['ad_trained'] = () => ['!!RT.AD.S.model', JO.LOGICAL_NOT];
  JS.forBlock['ad_model'] = (b) => 'await RT.AD.model(' + jq(jf(b, 'OP')) + ');\n';
  JS.forBlock['ad_auto'] = (b) => 'await RT.AD.auto(' + jv(b, 'SPD', '50') + ');\n';
  JS.forBlock['ad_predict'] = () => ['(await RT.AD.predict())', JO.AWAIT || JO.ATOMIC];
  JS.forBlock['ad_conf'] = () => ['RT.AD.S.conf', JO.MEMBER];

  RT.AD = AD;                               // 블록 코드는 RT.AD.○○ 로 부름
  // 🛑 정지(또는 🚩 다시 시작)하면 마퀸도 멈춤
  const rtStopAllOrig = RT.stopAll;
  RT.stopAll = function () { rtStopAllOrig.call(RT); AD.halt(); };

  // 블록 메뉴 (스프라이트 확장 "AI 자율주행")
  function adCategory() {
    const N = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
    const B = (type, inputs, fields) => Object.assign({ kind: 'block', type }, inputs ? { inputs } : {}, fields ? { fields } : {});
    const label = (text) => ({ kind: 'label', text });
    return { kind: 'category', name: 'AI 자율주행', colour: AD_COL, contents: [
      label('① 연결 · 마퀸 번호'),
      B('ad_connect', { NO: N(1) }), B('ad_setno', { NO: N(2) }), B('ad_show'), B('ad_flip'), B('ad_connected'), B('ad_no'),
      label('② 운전 (gi.py)'),
      B('ad_steer', { ANG: { block: { type: 'ad_mouse_angle' } }, SPD: N(60) }), B('ad_mouse_angle'), B('ad_wheels', { L: N(60), R: N(60) }), B('ad_stop'),
      label('③ 데이터 수집'),
      B('ad_mode_set'), B('ad_mode_is'), B('ad_save', { ANG: { block: { type: 'ad_mouse_angle' } } }), B('ad_count'), B('ad_data'),
      label('④ 학습 (dl.py)'),
      B('ad_train', { EP: N(10) }), B('ad_acc'), B('ad_trained'), B('ad_model'),
      label('⑤ 자율주행 (ar.py)'),
      B('ad_auto', { SPD: N(50) }), B('ad_predict'), B('ad_conf'),
    ] };
  }

  // 예제: 블록만으로 수집 → 학습 → 자율주행 (마퀸 스프라이트에 넣음)
  function adSampleBlocks() {
    const N = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
    const T = (t) => ({ shadow: { type: 'sc_text', fields: { TEXT: t } } });
    const ch = (arr) => { for (let i = arr.length - 2; i >= 0; i--) arr[i].next = { block: arr[i + 1] }; return arr[0]; };
    const hat = (type, body, x, y, fields) => Object.assign({ type, x, y }, fields ? { fields } : {}, { inputs: { DO: { block: ch(body) } } });
    const mouse = { block: { type: 'ad_mouse_angle' } };
    const ifb = (m, body) => ({ type: 'sc_if', inputs: { COND: { block: { type: 'ad_mode_is', fields: { M: m } } }, DO: { block: ch(body) } } });
    return { blocks: { languageVersion: 0, blocks: [
      hat('sp_flag', [
        { type: 'ad_connect', inputs: { NO: N(1) } },
        { type: 'ad_show', fields: { V: '1' } },
        { type: 'ad_mode_set', fields: { M: 'stop' } },
        { type: 'sp_say_secs', inputs: { T: T('스페이스: 수집 시작/멈춤 · T: 학습 · A: 자율주행 · S: 멈춤'), S: N(4) } },
        { type: 'sc_forever', inputs: { DO: { block: ch([
          ifb('collect', [
            { type: 'ad_steer', inputs: { ANG: mouse, SPD: N(60) } },
            { type: 'ad_save', inputs: { ANG: { block: { type: 'ad_mouse_angle' } } } },
            { type: 'sc_wait_sec', inputs: { SEC: N(0.2) } },
          ]),
          ifb('auto', [{ type: 'ad_auto', inputs: { SPD: N(50) } }]),
        ]) } } },
      ], 30, 30),
      hat('sp_key', [{ type: 'sc_ifelse', inputs: {
        COND: { block: { type: 'ad_mode_is', fields: { M: 'collect' } } },
        DO: { block: ch([{ type: 'ad_mode_set', fields: { M: 'stop' } }]) },
        ELSE: { block: ch([{ type: 'ad_mode_set', fields: { M: 'collect' } }]) } } }], 560, 30, { K: ' ' }),
      hat('sp_key', [
        { type: 'ad_mode_set', fields: { M: 'stop' } },
        { type: 'ad_train', inputs: { EP: N(10) } },
        { type: 'ad_model', fields: { OP: 'save' } },
      ], 560, 190, { K: 't' }),
      hat('sp_key', [{ type: 'ad_mode_set', fields: { M: 'auto' } }], 560, 350, { K: 'a' }),
      hat('sp_key', [{ type: 'ad_mode_set', fields: { M: 'stop' } }], 560, 450, { K: 's' }),
      hat('sp_key', [{ type: 'ad_data', fields: { OP: 'download' } }], 560, 550, { K: 'd' }),
    ] } };
  }
