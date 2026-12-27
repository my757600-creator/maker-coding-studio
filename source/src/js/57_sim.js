
  /* ==========================================================
   * 5-4. 🛣 가상 주행장 (마퀸 + ESP32-CAM 시뮬레이터)
   *   - 가상 트랙 위의 마퀸을 마우스(또는 W·A·D 키)로 운전
   *   - 앞쪽 아래를 보는 가상 카메라 영상(320×240)을 0.2초마다 저장 → 데이터 수집
   *   - 저장 형식은 노트북용 dl.py 와 같음: data/a ~ data/g / *.jpg
   *   - 브라우저에서 바로 학습(TensorFlow.js) → 자율주행 → 주행 기록(바퀴 수 · 이탈 · 중심 거리)
   *   단위: cm, 초.  조향각 -99 ~ 99, 7구간 a~g (config.py 와 같음)
   * ========================================================== */
  const SIM = (() => {
    const CLASSES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const ANGLES = [-99, -66, -33, 0, 33, 66, 99];
    const BASE_SPEED = 60;          // 수동 주행 (gi.py 와 같음)
    const AUTO_BASE_SPEED = 50;     // 자율 주행 (ar.py 와 같음)
    const SAVE_INTERVAL = 0.2;      // 초당 5장
    const SMOOTH_N = 3;
    const CM_PER_SPEED = 0.3;       // 속도 60 → 초당 18cm
    const WHEEL_BASE = 8;           // 바퀴 사이 거리(cm)
    const WORLD_W = 300, WORLD_H = 220, PX = 4;     // 바닥 300×220cm, 1cm = 4픽셀
    const ROAD_W = 26, EDGE_W = 1.6;                // 도로 폭 26cm, 흰 테두리선
    const CAM = { w: 320, h: 240, height: 12, ahead: 3, pitch: 45, fov: 62 };   // ESP32-CAM: 높이 12cm, 45° 아래로
    const angleToClass = (a) => { let b = 0; ANGLES.forEach((v, i) => { if (Math.abs(a - v) < Math.abs(a - ANGLES[b])) b = i; }); return CLASSES[b]; };
    const classToAngle = (c) => ANGLES[CLASSES.indexOf(c)];
    // config.py angle_to_speed 와 같은 식 (제곱근 곡선)
    function angleToSpeed(angle, base) {
      angle = Math.max(-99, Math.min(99, angle));
      const t = angle / 99; const curve = Math.sign(t) * Math.sqrt(Math.abs(t));
      const inner = base * (1 - Math.abs(curve));
      if (curve > 0) return [base, inner];
      if (curve < 0) return [inner, base];
      return [base, base];
    }

    /* ---------- 트랙 ---------- */
    const TRACKS = {
      oval: { name: '연습 트랙 (타원)', pts: null },
      s: { name: 'S자 트랙', pts: [[45, 55], [150, 32], [255, 55], [272, 140], [222, 188], [160, 150], [100, 190], [32, 150]] },
      hard: { name: '어려운 트랙 (급커브)', pts: [[40, 40], [140, 40], [175, 95], [215, 40], [265, 50], [270, 125], [215, 185], [155, 160], [90, 190], [30, 140]] },
    };
    function stadium() {
      const pts = []; const r = 62; const cx1 = 95; const cx2 = 205; const cy = 110;
      for (let i = 0; i <= 60; i++) { const a = -Math.PI / 2 + Math.PI * i / 60; pts.push([cx2 + r * Math.cos(a), cy + r * Math.sin(a)]); }
      for (let i = 0; i <= 60; i++) { const a = Math.PI / 2 + Math.PI * i / 60; pts.push([cx1 + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return pts;
    }
    function catmull(pts, per) {
      const out = []; const n = pts.length;
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
        for (let k = 0; k < per; k++) {
          const t = k / per, t2 = t * t, t3 = t2 * t;
          out.push([0, 1].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
        }
      }
      return out;
    }
    function resample(raw, step) {        // 0.5cm 간격으로 다시 나누기
      const pts = []; let acc = 0; pts.push(raw[0]);
      for (let i = 1; i <= raw.length; i++) {
        const a = raw[i - 1], b = raw[i % raw.length];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let pos = step - acc;
        while (pos <= d) { const t = pos / d; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); pos += step; }
        acc = (acc + d) % step;
      }
      return pts;
    }

    const S0 = {
      open: false, track: 'oval', line: null, len: 0, tex: null, texData: null,
      car: { x: 0, y: 0, th: 0, idx: 0 }, steer: 0, gas: false, keepGo: false, keys: {},
      rec: false, saveT: 0, data: [], counts: {}, mode: 'manual',   // manual | auto
      model: null, preds: [], pending: [], latency: 0.15, autoT: 0,
      stats: { laps: 0, off: 0, devSum: 0, devN: 0, time: 0, prog: 0 }, trail: [], light: 1, lightVar: true,
      lut: null, frame: null, raf: 0, last: 0, busy: false,
    };
    CLASSES.forEach((c) => { S0.counts[c] = 0; });

    function buildTrack(key) {
      S0.track = key;
      if ($('simTrack') && $('simTrack').value !== key) $('simTrack').value = key;
      const def = TRACKS[key];
      const raw = def.pts ? catmull(def.pts, 80) : stadium();
      S0.line = resample(raw, 0.5);
      S0.len = S0.line.length * 0.5;
      // 바닥 그림 (1cm = 4픽셀)
      const cv = document.createElement('canvas'); cv.width = WORLD_W * PX; cv.height = WORLD_H * PX;
      const g = cv.getContext('2d');
      g.fillStyle = '#C9CCC4'; g.fillRect(0, 0, cv.width, cv.height);
      let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 9000; i++) {           // 바닥 무늬 (실제 교실 바닥처럼 얼룩)
        g.fillStyle = 'rgba(' + (rnd() > 0.5 ? '255,255,255' : '90,90,80') + ',' + (0.05 + rnd() * 0.08) + ')';
        g.fillRect(rnd() * cv.width, rnd() * cv.height, 2 + rnd() * 6, 2 + rnd() * 6);
      }
      const path = () => { g.beginPath(); S0.line.forEach((p, i) => (i ? g.lineTo(p[0] * PX, p[1] * PX) : g.moveTo(p[0] * PX, p[1] * PX))); g.closePath(); };
      g.lineJoin = 'round'; g.lineCap = 'round';
      path(); g.strokeStyle = '#F4F4F0'; g.lineWidth = ROAD_W * PX; g.stroke();
      path(); g.strokeStyle = '#3B3E42'; g.lineWidth = (ROAD_W - EDGE_W * 2) * PX; g.stroke();
      path(); g.strokeStyle = '#F2C230'; g.lineWidth = 1.0 * PX; g.setLineDash([6 * PX, 5 * PX]); g.stroke(); g.setLineDash([]);
      // 출발선
      const p0 = S0.line[0], p1 = S0.line[4]; const a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      g.save(); g.translate(p0[0] * PX, p0[1] * PX); g.rotate(a);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(j * 2 * PX, (-ROAD_W / 2 + EDGE_W + i * (ROAD_W - 2 * EDGE_W) / 6) * PX, 2 * PX, (ROAD_W - 2 * EDGE_W) / 6 * PX); }
      g.restore();
      S0.tex = cv; S0.texData = g.getImageData(0, 0, cv.width, cv.height).data;
      resetCar(0);
    }
    function resetCar(idx) {
      const L = S0.line; const n = L.length; const i = ((idx % n) + n) % n;
      const p = L[i], q = L[(i + 6) % n];
      Object.assign(S0.car, { x: p[0], y: p[1], th: Math.atan2(q[1] - p[1], q[0] - p[0]), idx: i });
      S0.preds = []; S0.pending = [];
    }
    function nearest(full) {            // 가장 가까운 중심선 점 (지난번 근처만 찾기)
      const L = S0.line; const n = L.length; const c = S0.car;
      let best = c.idx, bd = 1e9;
      const from = full ? 0 : -160, to = full ? n : 160;
      for (let k = from; k < to; k++) {
        const i = full ? k : ((c.idx + k) % n + n) % n;
        const d = (L[i][0] - c.x) ** 2 + (L[i][1] - c.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      const a = L[best], b = L[(best + 2) % n];
      const tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1;
      const side = ((c.x - a[0]) * ty - (c.y - a[1]) * tx) / tl;   // + : 진행 방향 오른쪽
      return { idx: best, dist: Math.sqrt(bd), side };
    }

    /* ---------- 가상 카메라 (원근 투영 표: 화면 점마다 바닥 위치) ---------- */
    function buildLut() {
      const { w, h, height, ahead } = CAM; const ph = CAM.pitch * Math.PI / 180;
      const f = (w / 2) / Math.tan(CAM.fov / 2 * Math.PI / 180);
      const fw = new Float32Array(w * h), lt = new Float32Array(w * h), ok = new Uint8Array(w * h), fog = new Float32Array(w * h);
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
        const x = (u - w / 2 + 0.5) / f, y = (v - h / 2 + 0.5) / f;
        const den = Math.sin(ph) + y * Math.cos(ph);
        const k = v * w + u;
        if (den <= 0.02) continue;
        const t = height / den;
        const F = ahead + t * (Math.cos(ph) - y * Math.sin(ph));
        if (F > 260) continue;
        fw[k] = F; lt[k] = t * x; ok[k] = 1;   // fw: 앞(cm), lt: 오른쪽(+, cm)
        fog[k] = Math.min(1, Math.max(0, (F - 60) / 200));
      }
      S0.lut = { fw, lt, ok, fog };
      S0.frame = new ImageData(w, h);
    }
    function renderCam(ctx) {
      const { w, h } = CAM; const { fw, lt, ok, fog } = S0.lut; const c = S0.car;
      const cs = Math.cos(c.th), sn = Math.sin(c.th);
      const D = S0.frame.data; const T = S0.texData; const TW = WORLD_W * PX, TH = WORLD_H * PX;
      const L = S0.light;
      for (let k = 0, n = w * h; k < n; k++) {
        const o = k * 4;
        if (!ok[k]) { const v = (k / w) | 0; const s = 150 + v * 0.3; D[o] = s * 0.92 * L; D[o + 1] = s * 0.95 * L; D[o + 2] = s * L; D[o + 3] = 255; continue; }
        // 오른쪽 벡터 = (-sin, cos) (화면 좌표: y 아래로)
        const wx = c.x + fw[k] * cs - lt[k] * sn, wy = c.y + fw[k] * sn + lt[k] * cs;
        let r = 120, g = 120, b = 115;
        const fx = wx * PX - 0.5, fy = wy * PX - 0.5; const px = Math.floor(fx), py = Math.floor(fy);
        if (px >= 0 && py >= 0 && px < TW - 1 && py < TH - 1) {          // 이웃 4픽셀을 섞어 부드럽게 (실제 카메라처럼)
          const ax = fx - px, ay = fy - py; const t0 = (py * TW + px) * 4, t1 = t0 + 4, t2 = t0 + TW * 4, t3 = t2 + 4;
          const w0 = (1 - ax) * (1 - ay), w1 = ax * (1 - ay), w2 = (1 - ax) * ay, w3 = ax * ay;
          r = T[t0] * w0 + T[t1] * w1 + T[t2] * w2 + T[t3] * w3;
          g = T[t0 + 1] * w0 + T[t1 + 1] * w1 + T[t2 + 1] * w2 + T[t3 + 1] * w3;
          b = T[t0 + 2] * w0 + T[t1 + 2] * w1 + T[t2 + 2] * w2 + T[t3 + 2] * w3;
        }
        const fg = fog[k];
        D[o] = (r * (1 - fg) + 175 * fg) * L; D[o + 1] = (g * (1 - fg) + 178 * fg) * L; D[o + 2] = (b * (1 - fg) + 182 * fg) * L; D[o + 3] = 255;
      }
      ctx.putImageData(S0.frame, 0, 0);
    }

    /* ---------- 한 걸음 움직이기 ---------- */
    function steerNow() {
      if (S0.mode === 'auto') return S0.autoAngle || 0;
      return S0.steer;
    }
    function step(dt) {
      const c = S0.car;
      const moving = S0.mode === 'auto' ? S0.autoGo : (S0.gas || S0.keepGo || S0.keys.w);
      if (moving) {
        const [l, r] = angleToSpeed(steerNow(), S0.mode === 'auto' ? AUTO_BASE_SPEED : BASE_SPEED);
        const vl = l * CM_PER_SPEED, vr = r * CM_PER_SPEED;
        const v = (vl + vr) / 2, w = (vl - vr) / WHEEL_BASE;     // 왼쪽이 빠르면 오른쪽으로 돎
        c.th += w * dt; c.x += v * Math.cos(c.th) * dt; c.y += v * Math.sin(c.th) * dt;
        S0.stats.time += dt;
      }
      const nr = nearest(false);
      const n = S0.line.length;
      let dIdx = nr.idx - c.idx; if (dIdx > n / 2) dIdx -= n; if (dIdx < -n / 2) dIdx += n;
      S0.stats.prog += dIdx;
      if (S0.stats.prog >= n) { S0.stats.prog -= n; S0.stats.laps++; }
      c.idx = nr.idx;
      if (moving) { S0.stats.devSum += nr.dist; S0.stats.devN++; }
      if (nr.dist > ROAD_W / 2) {                              // 도로 밖으로 나감 → 이탈 기록 후 가운데로 되돌리기
        S0.stats.off++;
        resetCar(nr.idx + 10);
        S0.flash = 0.6;
      }
      return moving;
    }

    /* ---------- 저장 (수집) ---------- */
    function captureJpeg() {
      return new Promise((res) => $('simCam').toBlob((b) => res(b), 'image/jpeg', 0.85));
    }
    async function maybeSave(dt, moving) {
      if (!S0.rec || !moving || S0.mode !== 'manual' || S0._skipSave) return;
      S0.saveT += dt;
      if (S0.saveT < SAVE_INTERVAL) return;
      S0.saveT -= SAVE_INTERVAL;
      const cls = angleToClass(S0.steer);
      const blob = await captureJpeg();
      S0.data.push({ cls, blob });
      S0.counts[cls]++;
      renderCounts();
    }

    /* ---------- 자율주행 (학습한 모델) ---------- */
    const IN_W = 64, IN_H = 32;             // 브라우저 학습용 작은 그림 (저사양 노트북도 1~2분 안에 학습)
    const MAX_TRAIN = 1500;                  // 학습에 쓰는 최대 사진 수 (많으면 고르게 골라 씀)
    function preprocessTensor(tf) {          // config.py preprocess: 위쪽 40% 자르고 줄이기
      return tf.tidy(() => {
        const img = tf.browser.fromPixels($('simCam'));
        const top = Math.round(CAM.h * 0.4);
        const crop = img.slice([top, 0, 0], [CAM.h - top, CAM.w, 3]);
        return tf.image.resizeBilinear(crop, [IN_H, IN_W]).toFloat().div(255);
      });
    }
    function autoDecide(dt) {
      if (S0.mode !== 'auto' || !S0.model || !window.tf) return;
      S0.autoT += dt;
      if (S0.autoT < 0.1) return;              // 초당 10번 판단
      S0.autoT = 0;
      const tf = window.tf;
      const x = preprocessTensor(tf).expandDims(0);
      const p = S0.model.predict(x);
      const arr = p.dataSync(); x.dispose(); p.dispose();
      let bi = 0; for (let i = 1; i < 7; i++) if (arr[i] > arr[bi]) bi = i;
      S0.preds.push(ANGLES[bi]); if (S0.preds.length > SMOOTH_N) S0.preds.shift();
      const ang = S0.preds.reduce((a, b) => a + b, 0) / S0.preds.length;
      S0.pending.push({ t: S0.stats.time + S0.latency, ang, cls: CLASSES[bi], conf: arr[bi] });
      S0.lastPred = { cls: CLASSES[bi], conf: arr[bi] };
    }
    function applyPending() {                  // 실제 차처럼 카메라→노트북→마퀸 지연 적용
      while (S0.pending.length && S0.pending[0].t <= S0.stats.time) { S0.autoAngle = S0.pending.shift().ang; }
    }

    /* ---------- 화면 ---------- */
    function drawMap() {
      const cv = $('simMap'); const g = cv.getContext('2d');
      const sc = cv.width / WORLD_W;
      g.drawImage(S0.tex, 0, 0, cv.width, cv.height);
      // 지나간 자리
      g.strokeStyle = 'rgba(76,151,255,.55)'; g.lineWidth = 2; g.beginPath();
      S0.trail.forEach((p, i) => (i ? g.lineTo(p[0] * sc, p[1] * sc) : g.moveTo(p[0] * sc, p[1] * sc))); g.stroke();
      const c = S0.car;
      g.save(); g.translate(c.x * sc, c.y * sc); g.rotate(c.th);
      // 카메라가 보는 곳
      g.fillStyle = 'rgba(255,214,10,.25)'; g.beginPath();
      g.moveTo(8 * sc, -4 * sc); g.lineTo(31 * sc, -20 * sc); g.lineTo(31 * sc, 20 * sc); g.lineTo(8 * sc, 4 * sc); g.fill();
      // 마퀸 (위에서 본 모양)
      g.fillStyle = '#222'; g.fillRect(-4 * sc, -5.5 * sc, 6 * sc, 2 * sc); g.fillRect(-4 * sc, 3.5 * sc, 6 * sc, 2 * sc);
      g.fillStyle = S0.mode === 'auto' ? '#06D6A0' : '#4C97FF'; g.strokeStyle = '#1B2430'; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect(-6 * sc, -4 * sc, 12 * sc, 8 * sc, 2 * sc); g.fill(); g.stroke();
      g.fillStyle = '#FFD60A'; g.fillRect(4 * sc, -2.5 * sc, 2 * sc, 5 * sc);
      g.restore();
      if (S0.flash > 0) { g.fillStyle = 'rgba(239,71,111,' + (S0.flash * 0.5) + ')'; g.fillRect(0, 0, cv.width, cv.height); }
    }
    function renderCounts() {
      const max = Math.max(1, ...CLASSES.map((c) => S0.counts[c]));
      $('simBars').innerHTML = CLASSES.map((c, i) => '<div class="sim-bar"><div class="sim-bar-fill" style="height:' + Math.round(S0.counts[c] / max * 100) + '%"></div>' +
        '<b>' + c + '</b><span>' + S0.counts[c] + '</span><i>' + ANGLES[i] + '</i></div>').join('');
      $('simTotal').textContent = S0.data.length + '장';
      $('simExport').disabled = !S0.data.length;
      $('simTrain').disabled = S0.data.length < 50 || S0.busy;
    }
    function renderPad() {
      const cls = angleToClass(steerNow());
      [...$('simPad').children].forEach((el) => el.classList.toggle('on', el.dataset.c === cls));
      $('simSteer').textContent = (S0.mode === 'auto' ? '🤖 ' : '') + '조향 ' + Math.round(steerNow()) + ' (' + cls + ')';
    }
    function renderStats() {
      const st = S0.stats;
      $('simStats').innerHTML =
        '<div><b>' + st.laps + '</b><span>바퀴</span></div>' +
        '<div><b>' + Math.round(st.prog / S0.line.length * 100) + '%</b><span>이번 바퀴</span></div>' +
        '<div class="' + (st.off ? 'bad' : '') + '"><b>' + st.off + '</b><span>이탈</span></div>' +
        '<div><b>' + (st.devN ? (st.devSum / st.devN).toFixed(1) : '0.0') + '</b><span>중심 거리(cm)</span></div>' +
        '<div><b>' + st.time.toFixed(0) + '</b><span>주행 시간(초)</span></div>';
    }
    function loop(t) {
      if (!S0.open) return;
      S0.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - (S0.last || t)) / 1000); S0.last = t;
      if (S0.keys.a || S0.keys.d) {       // 키보드: A·D 누르면 33씩 (gi.py와 같음)
        if (!S0.keyHeld) { S0.steer = Math.max(-99, Math.min(99, S0.steer + (S0.keys.a ? -33 : 33))); S0.keyHeld = true; }
      } else S0.keyHeld = false;
      if (S0.lightVar) S0.light = 0.9 + 0.1 * Math.sin(t / 2300) + 0.04 * Math.sin(t / 370);
      applyPending();
      const moving = step(dt);
      if (S0.flash > 0) S0.flash -= dt;
      const tr = S0.trail; if (!tr.length || Math.hypot(tr[tr.length - 1][0] - S0.car.x, tr[tr.length - 1][1] - S0.car.y) > 1.5) { tr.push([S0.car.x, S0.car.y]); if (tr.length > 600) tr.shift(); }
      renderCam($('simCam').getContext('2d'));
      autoDecide(dt);
      maybeSave(dt, moving);
      drawMap(); renderPad(); renderStats();
      $('simGo').classList.toggle('on', !!moving);
    }

    /* ---------- 데이터 받기 (zip: data/a/*.jpg … dl.py 그대로 사용) ---------- */
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    async function makeZip(files) {          // 압축 안 함(store) zip
      const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
      for (const f of files) {
        const name = enc.encode(f.name); const data = new Uint8Array(await f.blob.arrayBuffer()); const crc = crc32(data);
        const h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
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
    async function exportData() {
      if (!S0.data.length) return;
      $('simMsg').textContent = '압축 파일 만드는 중…';
      const files = S0.data.map((d, i) => ({ name: 'data/' + d.cls + '/sim_' + String(i + 1).padStart(5, '0') + '.jpg', blob: d.blob }));
      const zip = await makeZip(files);
      download('maqueen_sim_data_' + stamp() + '.zip', zip);
      $('simMsg').textContent = '받은 zip을 풀면 data/a ~ data/g 폴더가 나옵니다. 노트북 자율주행 폴더에 넣고 dl.py로 학습하세요.';
      return zip;
    }

    /* ---------- 브라우저에서 학습 (TensorFlow.js) ---------- */
    let tfLoading = null;
    function loadTF() {
      if (window.tf) return Promise.resolve(window.tf);
      if (!tfLoading) {
        const srcs = [window.TF_SRC, location.protocol === 'file:' ? 'lib/tf.min.js' : null, 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js'].filter(Boolean);
        tfLoading = (async () => {
          for (const s of srcs) {
            const ok = await new Promise((res) => { const sc = document.createElement('script'); sc.src = s; sc.onload = () => res(!!window.tf); sc.onerror = () => { sc.remove(); res(false); }; document.head.appendChild(sc); });
            if (ok) return window.tf;
          }
          tfLoading = null;
          throw new Error('학습 도구(TensorFlow.js)를 불러오지 못했습니다. 인터넷 연결을 확인하세요.');
        })();
      }
      return tfLoading;
    }
    async function blobToTensor(tf, blob) {
      const bmp = await createImageBitmap(blob);
      const cv = document.createElement('canvas'); cv.width = CAM.w; cv.height = CAM.h;
      cv.getContext('2d').drawImage(bmp, 0, 0);
      return tf.tidy(() => {
        const img = tf.browser.fromPixels(cv);
        const top = Math.round(CAM.h * 0.4);
        return tf.image.resizeBilinear(img.slice([top, 0, 0], [CAM.h - top, CAM.w, 3]), [IN_H, IN_W]).toFloat().div(255);
      });
    }
    async function train(opts) {
      if (S0.busy || S0.data.length < 50) return null;
      S0.busy = true; renderCounts();
      const msg = (t) => { $('simMsg').textContent = t; };
      try {
        msg('학습 도구 불러오는 중…');
        const tf = await loadTF();
        try { await tf.setBackend((opts && opts.backend) || 'webgl'); } catch (e) { await tf.setBackend('cpu'); }
        await tf.ready();
        msg('사진 준비 중… (' + S0.data.length + '장)');
        const xs = []; const ys = [];
        let use = S0.data;
        if (use.length > MAX_TRAIN) { const k = use.length / MAX_TRAIN; use = Array.from({ length: MAX_TRAIN }, (_, i) => S0.data[Math.floor(i * k)]); }
        for (let i = 0; i < use.length; i++) {
          const d = use[i]; const t = await blobToTensor(tf, d.blob); const ci = CLASSES.indexOf(d.cls);
          xs.push(t); ys.push(ci);
          xs.push(tf.tidy(() => t.reverse(1))); ys.push(6 - ci);          // 좌우 반전 (dl.py 처럼)
          if (i % 50 === 0) { msg('사진 준비 중… ' + i + '/' + use.length); await tf.nextFrame(); }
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
        const epochs = (opts && opts.epochs) || 10;
        let last = {};
        await m.fit(X, Y, {
          epochs, batchSize: 32, shuffle: true, validationSplit: 0.15,
          callbacks: { onEpochEnd: async (ep, logs) => { last = logs; msg('학습 중 ' + (ep + 1) + '/' + epochs + ' · 정확도 ' + Math.round((logs.acc || logs.accuracy) * 100) + '% · 검증 ' + Math.round((logs.val_acc || logs.val_accuracy) * 100) + '%'); await tf.nextFrame(); } },
        });
        X.dispose(); Y.dispose();
        S0.model = m;
        const acc = Math.round((last.val_acc || last.val_accuracy || 0) * 100);
        msg('학습 끝! 검증 정확도 ' + acc + '%. 🤖 자율주행을 눌러 보세요.');
        $('simAuto').disabled = false;
        return { acc: last.acc || last.accuracy, valAcc: last.val_acc || last.val_accuracy, n: S0.data.length };
      } catch (e) {
        console.error(e); msg('학습 실패: ' + e.message); return null;
      } finally { S0.busy = false; renderCounts(); }
    }

    /* ---------- 버튼 · 마우스 ---------- */
    function resetStats() { Object.assign(S0.stats, { laps: 0, off: 0, devSum: 0, devN: 0, time: 0, prog: 0 }); S0.trail = []; }
    function setMode(m) {
      S0.mode = m; S0.autoGo = m === 'auto'; S0.preds = []; S0.pending = []; S0.autoAngle = 0;
      $('simAuto').textContent = m === 'auto' ? '■ 자율주행 멈춤' : '🤖 자율주행';
      $('simAuto').classList.toggle('on', m === 'auto');
      if (m === 'auto') { S0.autoT = 0; S0.rec = false; $('simRec').classList.remove('on'); $('simRec').textContent = '● 수집 시작'; resetStats(); resetCar(0); }
    }
    function padAngle(e) {
      const r = $('simPad').getBoundingClientRect();
      const t = Math.max(0, Math.min(0.9999, (e.clientX - r.left) / r.width));
      return ANGLES[Math.floor(t * 7)];
    }
    function init() {
      if (S0.lut) return;
      buildLut();
      $('simPad').innerHTML = CLASSES.map((c, i) => '<div data-c="' + c + '"><b>' + c + '</b><span>' + ANGLES[i] + '</span></div>').join('');
      const pad = $('simPad');
      pad.addEventListener('mousemove', (e) => { if (S0.mode === 'manual') S0.steer = padAngle(e); });
      pad.addEventListener('mousedown', (e) => { e.preventDefault(); if (S0.mode === 'manual') { S0.steer = padAngle(e); S0.gas = true; } });
      window.addEventListener('mouseup', () => { S0.gas = false; });
      pad.addEventListener('touchstart', (e) => { const t = e.touches[0]; S0.steer = padAngle(t); S0.gas = true; e.preventDefault(); }, { passive: false });
      pad.addEventListener('touchmove', (e) => { S0.steer = padAngle(e.touches[0]); e.preventDefault(); }, { passive: false });
      pad.addEventListener('touchend', () => { S0.gas = false; });
      $('simKeep').addEventListener('change', () => { S0.keepGo = $('simKeep').checked; });
      $('simLight').addEventListener('change', () => { S0.lightVar = $('simLight').checked; if (!S0.lightVar) S0.light = 1; });
      $('simTrack').innerHTML = Object.keys(TRACKS).map((k) => '<option value="' + k + '">' + TRACKS[k].name + '</option>').join('');
      $('simTrack').addEventListener('change', () => { buildTrack($('simTrack').value); resetStats(); });
      $('simRec').addEventListener('click', () => {
        if (S0.mode !== 'manual') return;
        S0.rec = !S0.rec; S0.saveT = 0;
        $('simRec').classList.toggle('on', S0.rec); $('simRec').textContent = S0.rec ? '■ 수집 멈춤' : '● 수집 시작';
      });
      $('simClear').addEventListener('click', () => { S0.data = []; CLASSES.forEach((c) => { S0.counts[c] = 0; }); renderCounts(); $('simMsg').textContent = '모은 사진을 모두 지웠습니다.'; });
      $('simExport').addEventListener('click', exportData);
      $('simTrain').addEventListener('click', () => train());
      $('simAuto').addEventListener('click', () => setMode(S0.mode === 'auto' ? 'manual' : 'auto'));
      $('simReset').addEventListener('click', () => { resetCar(0); resetStats(); S0.steer = 0; });
      $('simLatency').addEventListener('change', () => { S0.latency = Math.max(0, Number($('simLatency').value) || 0) / 1000; });
      $('simClose').addEventListener('click', close);
      document.addEventListener('keydown', (e) => {
        if (!S0.open || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') { S0.keys.w = true; e.preventDefault(); }
        if (k === 'a' || k === 'arrowleft') { S0.keys.a = true; e.preventDefault(); }
        if (k === 'd' || k === 'arrowright') { S0.keys.d = true; e.preventDefault(); }
        if (k === 's' || k === 'arrowdown') { S0.steer = 0; e.preventDefault(); }
        if (k === 'r') $('simRec').click();
      });
      document.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') S0.keys.w = false;
        if (k === 'a' || k === 'arrowleft') S0.keys.a = false;
        if (k === 'd' || k === 'arrowright') S0.keys.d = false;
      });
      buildTrack('oval');
      renderCounts();
    }
    function open() {
      init();
      S0.open = true; S0.last = 0;
      $('simDlg').showModal();
      cancelAnimationFrame(S0.raf); S0.raf = requestAnimationFrame(loop);
    }
    function close() { S0.open = false; S0.gas = false; S0.keys = {}; cancelAnimationFrame(S0.raf); $('simDlg').close(); }

    /* ---------- 시험용: 사람처럼 마우스로 운전하는 도우미 · 빠른 시뮬레이션 ---------- */
    // 중심선 따라가기(앞 18cm를 보고 조향) → 7구간 중 하나로 고름 (사람이 마우스로 고르는 것과 같음)
    // 각 구간이 만드는 회전 곡률(1/cm)
    const K_OF = ANGLES.map((a) => { const t = a / 99; const c = Math.sign(t) * Math.sqrt(Math.abs(t)); return Math.abs(c) >= 1 ? Math.sign(c) * 0.25 : (c / WHEEL_BASE) / (1 - Math.abs(c) / 2); });
    // 시험용 운전 도우미: 지금 보이는 상황(옆으로 벗어난 정도·방향·앞 커브)만 보고 칸을 고름 → 같은 장면엔 같은 답 (학습 가능한 데이터)
    function expertAngle() {
      const c = S0.car; const L = S0.line; const n = L.length;
      const tgt = L[(c.idx + 22) % n];                 // 11cm 앞 중심선
      const dx = tgt[0] - c.x, dy = tgt[1] - c.y;
      const fwd = dx * Math.cos(c.th) + dy * Math.sin(c.th);
      const right = -dx * Math.sin(c.th) + dy * Math.cos(c.th);
      const kd = Math.max(-0.25, Math.min(0.25, 2 * right / (dx * dx + dy * dy || 1) * (fwd > 0 ? 1 : 3)));
      let bi = 0; K_OF.forEach((k, i) => { if (Math.abs(k - kd) < Math.abs(K_OF[bi] - kd)) bi = i; });
      return ANGLES[bi];
    }
    async function fast(seconds, o) {        // 화면 없이 빠르게 (카메라는 필요할 때만 그림)
      const dt = 1 / 30; const ctx = $('simCam').getContext('2d');
      for (let t = 0; t < seconds; t += dt) {
        if (o.expert) {                               // 가끔 일부러 비틀거리게(0.3~0.8초) → 되돌아오는 장면도 배우게. 비틀거릴 땐 저장 안 함
          if (!o._pt && o.perturb && Math.random() < o.perturb * dt) { o._pt = 0.3 + Math.random() * 0.5; o._pa = ANGLES[Math.floor(Math.random() * 7)]; }
          if (o._pt > 0) { o._pt -= dt; S0.steer = o._pa; S0._skipSave = true; if (o._pt <= 0) o._pt = 0; }
          else { S0.steer = expertAngle(); S0._skipSave = false; }
          S0.gas = true;
        }
        applyPending();
        const moving = step(dt);
        const needCam = (S0.rec && S0.saveT + dt >= SAVE_INTERVAL) || (S0.mode === 'auto' && S0.autoT + dt >= 0.1);
        if (needCam) renderCam(ctx);
        if (o.predict && S0.mode === 'auto') {          // 바깥 모델(예: 노트북 dl.py 모델)로 판단 — 시험용
          S0.autoT += dt;
          if (S0.autoT >= 0.1) {
            S0.autoT = 0;
            const bi = await o.predict();
            S0.preds.push(ANGLES[bi]); if (S0.preds.length > SMOOTH_N) S0.preds.shift();
            S0.pending.push({ t: S0.stats.time + S0.latency, ang: S0.preds.reduce((a, b) => a + b, 0) / S0.preds.length });
          }
        } else autoDecide(dt);
        await maybeSave(dt, moving);
      }
      S0.gas = false; S0._skipSave = false;
      return Object.assign({}, S0.stats, { dev: S0.stats.devN ? S0.stats.devSum / S0.stats.devN : 0, counts: Object.assign({}, S0.counts), n: S0.data.length });
    }
    return { open, close, S: S0, fast, train, exportData, setMode, resetCar, resetStats, buildTrack, expertAngle, angleToClass, CLASSES, ANGLES, TRACKS, loadTF };
  })();
