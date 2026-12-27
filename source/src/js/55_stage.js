
  /* ==========================================================
   * 5-2. 무대 · 스프라이트 · 모양 (스크래치 화면 오른쪽)
   *   모든 그림은 이 앱에서 새로 그린 SVG입니다.
   * ========================================================== */
  const svgUrl = (svg) => (svg.startsWith('data:') ? svg : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const SVG = (w, h, body) => "<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + w + ' ' + h + "'>" + body + '</svg>';
  const ROBOT = (armsUp) => SVG(84, 100,
    "<line x1='42' y1='5' x2='42' y2='18' stroke='#5C6B80' stroke-width='3'/><circle cx='42' cy='6' r='5' fill='#FF6680'/>" +
    (armsUp ? "<rect x='4' y='34' width='10' height='30' rx='5' fill='#5C6B80'/><rect x='70' y='34' width='10' height='30' rx='5' fill='#5C6B80'/>"
      : "<rect x='4' y='62' width='10' height='26' rx='5' fill='#5C6B80'/><rect x='70' y='62' width='10' height='26' rx='5' fill='#5C6B80'/>") +
    "<rect x='14' y='18' width='56' height='42' rx='13' fill='#4C97FF' stroke='#2E6FD1' stroke-width='3'/>" +
    "<circle cx='31' cy='38' r='8' fill='#fff'/><circle cx='53' cy='38' r='8' fill='#fff'/>" +
    "<circle cx='" + (armsUp ? 33 : 32) + "' cy='39' r='4' fill='#1B2430'/><circle cx='" + (armsUp ? 55 : 54) + "' cy='39' r='4' fill='#1B2430'/>" +
    (armsUp ? "<path d='M32 49 Q42 56 52 49' stroke='#fff' stroke-width='3' fill='none' stroke-linecap='round'/>" : "<rect x='32' y='49' width='20' height='4' rx='2' fill='#fff'/>") +
    "<rect x='22' y='60' width='40' height='30' rx='9' fill='#FFAB19' stroke='#D98A00' stroke-width='3'/>" +
    "<circle cx='42' cy='75' r='5' fill='#fff' opacity='.9'/><rect x='27' y='90' width='11' height='9' rx='3' fill='#5C6B80'/><rect x='46' y='90' width='11' height='9' rx='3' fill='#5C6B80'/>");
  const CAR = SVG(70, 90,
    "<rect x='3' y='12' width='12' height='24' rx='4' fill='#222'/><rect x='55' y='12' width='12' height='24' rx='4' fill='#222'/>" +
    "<rect x='3' y='56' width='12' height='24' rx='4' fill='#222'/><rect x='55' y='56' width='12' height='24' rx='4' fill='#222'/>" +
    "<rect x='11' y='4' width='48' height='82' rx='16' fill='#0FBC11' stroke='#0A8A0C' stroke-width='3'/>" +
    "<rect x='19' y='14' width='32' height='22' rx='6' fill='#BDF0FF'/><circle cx='22' cy='8' r='4' fill='#FFE066'/><circle cx='48' cy='8' r='4' fill='#FFE066'/>" +
    "<rect x='22' y='48' width='26' height='28' rx='5' fill='#0A8A0C'/>");
  const LIB_SPRITES = [
    { name: '로봇', costumes: [['로봇-a', ROBOT(false)], ['로봇-b', ROBOT(true)]] },
    // 보드 그림 스프라이트 (무대에서 크기 130 정도로 보이게)
    { name: '마퀸', costumes: [['마퀸', BOARD_IMG.maqueen, 130]] },
    { name: '마이크로비트', costumes: [['마이크로비트', BOARD_IMG.microbit, 110]] },
    { name: '자동차', costumes: [['자동차', CAR]] },
    { name: '공', costumes: [['공', SVG(60, 60, "<defs><radialGradient id='g' cx='.35' cy='.35'><stop offset='0' stop-color='#FFE29A'/><stop offset='1' stop-color='#FF8C1A'/></radialGradient></defs><circle cx='30' cy='30' r='27' fill='url(#g)' stroke='#D96A00' stroke-width='3'/>")]] },
    { name: '별', costumes: [['별', SVG(70, 68, "<polygon points='35,3 44,25 68,26 49,41 56,65 35,51 14,65 21,41 2,26 26,25' fill='#FFD43B' stroke='#E0A800' stroke-width='3' stroke-linejoin='round'/>")]] },
    { name: '하트', costumes: [['하트', SVG(64, 58, "<path d='M32 55 C10 40 3 28 3 18 C3 9 10 3 18 3 C25 3 30 8 32 13 C34 8 39 3 46 3 C54 3 61 9 61 18 C61 28 54 40 32 55Z' fill='#FF4D6D' stroke='#D62846' stroke-width='3'/>")]] },
    { name: '사과', costumes: [['사과', SVG(60, 66, "<path d='M30 18 C20 10 4 14 4 34 C4 52 18 64 30 58 C42 64 56 52 56 34 C56 14 40 10 30 18Z' fill='#E5383B' stroke='#B5171E' stroke-width='3'/><path d='M30 18 Q30 8 36 3' stroke='#6B3E1E' stroke-width='3' fill='none'/><path d='M33 9 Q44 2 50 10 Q40 15 33 9Z' fill='#4CAF50'/>")]] },
    { name: '화살표', costumes: [['화살표', SVG(80, 50, "<path d='M4 18 H48 V5 L77 25 L48 45 V32 H4Z' fill='#4C97FF' stroke='#2E6FD1' stroke-width='3' stroke-linejoin='round'/>")]] },
    { name: '물고기', costumes: [['물고기', SVG(86, 50, "<path d='M8 25 L0 8 L0 42Z' fill='#FF8C1A'/><ellipse cx='44' cy='25' rx='38' ry='20' fill='#FFAB19' stroke='#D98A00' stroke-width='3'/><circle cx='64' cy='20' r='5' fill='#fff'/><circle cx='66' cy='20' r='2.5' fill='#222'/><path d='M38 12 Q46 25 38 38' stroke='#D98A00' stroke-width='3' fill='none'/>")]] },
  ];
  const BD = (body) => SVG(480, 360, body);
  const GRID = (() => {
    let g = "<rect width='480' height='360' fill='#fff'/>";
    for (let x = 0; x <= 480; x += 40) g += "<line x1='" + x + "' y1='0' x2='" + x + "' y2='360' stroke='#E3E8F0'/>";
    for (let y = 0; y <= 360; y += 40) g += "<line x1='0' y1='" + y + "' x2='480' y2='" + y + "' stroke='#E3E8F0'/>";
    g += "<line x1='240' y1='0' x2='240' y2='360' stroke='#9AA8BD' stroke-width='2'/><line x1='0' y1='180' x2='480' y2='180' stroke='#9AA8BD' stroke-width='2'/>";
    g += "<text x='246' y='14' font-size='12' fill='#6A778C'>y: 180</text><text x='246' y='354' font-size='12' fill='#6A778C'>y: -180</text>";
    g += "<text x='4' y='194' font-size='12' fill='#6A778C'>x: -240</text><text x='432' y='194' font-size='12' fill='#6A778C'>x: 240</text>";
    return BD(g);
  })();
  const LIB_BACKDROPS = [
    ['흰 배경', BD("<rect width='480' height='360' fill='#fff'/>")],
    ['하늘', BD("<defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#6EC3FF'/><stop offset='1' stop-color='#D9F1FF'/></linearGradient></defs><rect width='480' height='360' fill='url(#s)'/><g fill='#fff' opacity='.95'><ellipse cx='90' cy='80' rx='50' ry='20'/><ellipse cx='120' cy='68' rx='34' ry='22'/><ellipse cx='360' cy='120' rx='56' ry='20'/><ellipse cx='390' cy='106' rx='30' ry='20'/></g>")],
    ['잔디밭', BD("<rect width='480' height='360' fill='#BDE7FF'/><circle cx='410' cy='60' r='30' fill='#FFD43B'/><path d='M0 230 Q120 190 240 225 T480 215 V360 H0Z' fill='#6CC24A'/><path d='M0 280 Q160 250 300 285 T480 270 V360 H0Z' fill='#4FA834'/>")],
    ['도로 트랙', BD("<rect width='480' height='360' fill='#F2F2F2'/><rect x='60' y='50' width='360' height='260' rx='120' fill='none' stroke='#111' stroke-width='18'/><rect x='60' y='50' width='360' height='260' rx='120' fill='none' stroke='#FFD43B' stroke-width='2' stroke-dasharray='10 10'/>")],
    ['우주', BD("<rect width='480' height='360' fill='#0B1026'/>" + Array.from({ length: 60 }, (_, i) => "<circle cx='" + ((i * 97) % 480) + "' cy='" + ((i * 53) % 360) + "' r='" + (i % 3 ? 1.2 : 2) + "' fill='#fff' opacity='" + (0.5 + (i % 5) / 10) + "'/>").join('') + "<circle cx='380' cy='90' r='36' fill='#FFB86B'/><ellipse cx='380' cy='90' rx='56' ry='10' fill='none' stroke='#FFE0B2' stroke-width='3'/>")],
    ['좌표 격자', GRID],
  ];

  // 그림 불러오기 (크기 계산)
  const IMG = {};
  let IMG_VER = 0;
  function loadImg(src) {
    if (IMG[src]) return IMG[src];
    const im = new Image();
    im.onload = () => { IMG_VER++; };          // 그림이 늦게 도착하면 무대를 다시 그리게
    im.src = src;
    IMG[src] = im;
    return im;
  }
  function makeCostume(name, svgOrUrl, max) {
    const src = svgUrl(svgOrUrl);
    const m = !svgOrUrl.startsWith('data:') && svgOrUrl.match(/width='(\d+)' height='(\d+)'/);
    const lim = max || 240;
    const c = { name, src, w: m ? +m[1] : lim, h: m ? +m[2] : lim };
    const im = loadImg(src);
    const fit = () => { if (!im.naturalWidth) return; const k = Math.min(1, lim / Math.max(im.naturalWidth, im.naturalHeight)); c.w = Math.round(im.naturalWidth * k); c.h = Math.round(im.naturalHeight * k); };
    if (!m) { if (im.complete) fit(); else im.addEventListener('load', fit); }
    return c;
  }
  const newId = () => Math.random().toString(36).slice(2, 10);
  function newSprite(libIndex, name) {
    const L = LIB_SPRITES[libIndex || 0];
    return { id: newId(), kind: 'sprite', name: name || uniqueName(L.name), blocks: {}, costumes: L.costumes.map(([n, s, mx]) => makeCostume(n, s, mx)), ci: 0,
      x: 0, y: 0, dir: 90, size: 100, visible: true, rot: 'all', fx: { color: 0, ghost: 0, brightness: 0 }, pen: { down: false, color: '#4C97FF', size: 1 },
      draggable: true, say: null };
  }
  function newStage() {
    return { id: 'stage', kind: 'stage', name: '무대', blocks: {}, costumes: [makeCostume(LIB_BACKDROPS[0][0], LIB_BACKDROPS[0][1])], ci: 0,
      fx: { color: 0, ghost: 0, brightness: 0 } };
  }
  function uniqueName(base) {
    const names = new Set(S.targets.map((t) => t.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(base + i)) return base + i;
  }

  /* ---------- 무대 그리기 ---------- */
  function drawSprite(ctx, sp, scale) {
    if (!sp.visible) return;
    const c = sp.costumes[sp.ci];
    if (!c) return;
    const im = loadImg(c.src);
    if (!im.complete || !im.naturalWidth) return;
    const w = c.w * sp.size / 100; const h = c.h * sp.size / 100;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(240 + sp.x, 180 - sp.y);
    if (sp.rot === 'all') ctx.rotate((sp.dir - 90) * Math.PI / 180);
    else if (sp.rot === 'lr' && sp.dir < 0) ctx.scale(-1, 1);
    const fx = sp.fx || {};
    ctx.globalAlpha = 1 - (fx.ghost || 0) / 100;
    const f = [];
    if (fx.color) f.push('hue-rotate(' + (fx.color * 1.8) + 'deg)');
    if (fx.brightness) f.push('brightness(' + Math.max(0, 100 + fx.brightness) + '%)');
    if (f.length) ctx.filter = f.join(' ');
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function drawBubble(ctx, sp, scale) {
    if (!sp.say || !sp.visible) return;
    const bb = RT.bounds(sp);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.font = '14px "Helvetica Neue", Helvetica, Arial, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    const words = sp.say.t.slice(0, 330);
    const lines = [];
    let line = '';
    for (const ch of words) { if (ctx.measureText(line + ch).width > 160) { lines.push(line); line = ch; } else line += ch; }
    lines.push(line);
    const w = Math.max(40, Math.min(170, Math.max(...lines.map((l) => ctx.measureText(l).width)))) + 20;
    const h = lines.length * 18 + 14;
    let x = 240 + bb.r - 8; let y = 180 - bb.t - h - 12;
    if (x + w > 478) x = 240 + bb.l - w + 8;
    x = Math.max(2, Math.min(478 - w, x)); y = Math.max(2, y);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    if (sp.say.type === 'think') {
      [[x + 16, y + h + 6, 5], [x + 8, y + h + 14, 3]].forEach(([cx, cy, r]) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke(); });
    } else {
      ctx.beginPath(); ctx.moveTo(x + 14, y + h - 1); ctx.lineTo(x + 10, y + h + 12); ctx.lineTo(x + 28, y + h - 1); ctx.fill();
    }
    ctx.fillStyle = '#575E75';
    lines.forEach((l, i) => ctx.fillText(l, x + 10, y + 21 + i * 18));
    ctx.restore();
  }
  // 무대가 바뀌었는지 알아보는 짧은 요약 (바뀐 것이 없으면 다시 그리지 않음 → 저사양 노트북 CPU·배터리 절약)
  let lastStageSig = '';
  const r2 = (v) => Math.round(v * 100);
  function stageSig(W, H) {
    let s = W + 'x' + H + '|' + IMG_VER + '|' + RT.penVer + '|' + AD.sig() + '|';
    const st = RT.stage();
    if (st) { const c = st.costumes[st.ci]; const f = st.fx || {}; s += st.ci + ',' + (c ? c.src.length : 0) + ',' + f.color + ',' + f.ghost + ',' + f.brightness + '|'; }
    for (const t of S.targets) {
      if (t.kind !== 'sprite' && t.kind !== 'clone') continue;
      const c = t.costumes[t.ci]; const f = t.fx || {};
      s += t.id + ',' + r2(t.x) + ',' + r2(t.y) + ',' + r2(t.dir) + ',' + r2(t.size) + ',' + t.ci + ',' + (t.visible ? 1 : 0) + ',' + t.rot + ',' +
        (c ? c.src.length + ',' + c.w + ',' + c.h : '') + ',' + f.color + ',' + f.ghost + ',' + f.brightness + ',' + (t.say ? t.say.type + t.say.t : '') + ';';
    }
    return s;
  }
  function renderStage() {
    requestAnimationFrame(renderStage);
    const cv = $('stageCanvas');
    if (document.hidden || !cv.getClientRects().length) return;           // 탭이 가려졌거나 무대가 숨겨지면 그리지 않음
    const r = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(r.width * dpr)); const H = Math.max(1, Math.round(r.height * dpr));
    const sig = stageSig(W, H);
    if (sig === lastStageSig) return;
    lastStageSig = sig;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d');
    const sc = W / 480;
    ctx.clearRect(0, 0, W, H);
    const st = RT.stage();
    if (st) {
      const c = st.costumes[st.ci];
      const im = c && loadImg(c.src);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      if (im && im.complete && im.naturalWidth) {
        const fx = st.fx || {};
        const f = [];
        if (fx.color) f.push('hue-rotate(' + (fx.color * 1.8) + 'deg)');
        if (fx.brightness) f.push('brightness(' + Math.max(0, 100 + fx.brightness) + '%)');
        ctx.save(); if (f.length) ctx.filter = f.join(' '); ctx.globalAlpha = 1 - (fx.ghost || 0) / 100;
        ctx.drawImage(im, 0, 0, W, H); ctx.restore();
      }
    }
    AD.draw(ctx, W, H);                       // 🧠 AI 자율주행: 카메라 화면 + 상태
    ctx.drawImage($('penLayer'), 0, 0, W, H);
    S.targets.forEach((t) => { if (t.kind === 'sprite' || t.kind === 'clone') drawSprite(ctx, t, sc); });
    S.targets.forEach((t) => { if (t.kind === 'sprite' || t.kind === 'clone') drawBubble(ctx, t, sc); });
  }

  /* ---------- 마우스 · 키보드 ---------- */
  const stagePoint = (e) => {
    const r = $('stageCanvas').getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 480 - 240, y: 180 - (e.clientY - r.top) / r.height * 360 };
  };
  function spriteAt(p) {
    const list = S.targets.filter((t) => (t.kind === 'sprite' || t.kind === 'clone') && t.visible);
    for (let i = list.length - 1; i >= 0; i--) {
      const b = RT.bounds(list[i]);
      if (p.x >= b.l && p.x <= b.r && p.y >= b.b && p.y <= b.t) return list[i];
    }
    return null;
  }
  const DRAG = { sp: null, dx: 0, dy: 0, moved: false, sx: 0, sy: 0 };
  $('stageCanvas').addEventListener('pointerdown', (e) => {
    const p = stagePoint(e);
    RT.mouse.down = true; RT.mouse.x = p.x; RT.mouse.y = p.y;
    const sp = spriteAt(p);
    DRAG.sp = sp; DRAG.moved = false; DRAG.sx = e.clientX; DRAG.sy = e.clientY;
    if (sp) { DRAG.dx = sp.x - p.x; DRAG.dy = sp.y - p.y; $('stageCanvas').setPointerCapture(e.pointerId); }
  });
  $('stageCanvas').addEventListener('pointermove', (e) => {
    const p = stagePoint(e);
    RT.mouse.x = Math.max(-240, Math.min(240, p.x)); RT.mouse.y = Math.max(-180, Math.min(180, p.y));
    if (DRAG.sp && (Math.abs(e.clientX - DRAG.sx) + Math.abs(e.clientY - DRAG.sy) > 4)) DRAG.moved = true;
    if (DRAG.sp && DRAG.moved && (DRAG.sp.draggable || RT.threads <= 0)) {
      DRAG.sp.x = Math.round(Math.max(-240, Math.min(240, p.x + DRAG.dx)));
      DRAG.sp.y = Math.round(Math.max(-180, Math.min(180, p.y + DRAG.dy)));
      if (DRAG.sp.kind === 'sprite' && DRAG.sp.id === S.cur) refreshSpriteInfo(true);
    }
  });
  window.addEventListener('pointerup', () => {
    if (RT.mouse.down && DRAG.sp && !DRAG.moved) RT.start('click', undefined, DRAG.sp);
    else if (RT.mouse.down && !DRAG.sp && !DRAG.moved && document.activeElement !== $('askInput')) {
      RT.start('click', undefined, RT.stage());
    }
    if (DRAG.sp && DRAG.moved && DRAG.sp.kind === 'sprite') { selectTarget(DRAG.sp.id); autosave(); }
    RT.mouse.down = false; DRAG.sp = null;
  });
  const typing = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable ||
    (el.closest && (el.closest('.CodeMirror') || el.closest('.blocklyWidgetDiv') || el.closest('.blocklyHtmlInput'))));
  const keyName = (e) => (e.key === ' ' || e.key === 'Spacebar' ? ' ' : e.key.length === 1 ? e.key.toLowerCase() : e.key);
  document.addEventListener('keydown', (e) => {
    if (typing(e.target)) return;
    const k = keyName(e);
    if (!RT.keys[k]) { RT.keys[k] = true; RT.start('key', k); }
    if (k.startsWith('Arrow') || k === ' ') { if (e.target === document.body || (e.target.closest && e.target.closest('.right'))) e.preventDefault(); }
  });
  document.addEventListener('keyup', (e) => { RT.keys[keyName(e)] = false; });
  window.addEventListener('blur', () => { RT.keys = {}; });

  /* ---------- 스프라이트 목록 · 정보 ---------- */
  const BOARD_OF = (t) => BOARDS.find((b) => b.id === t.board) || BOARDS[0];
  function thumbOf(t) {
    if (t.kind === 'device') {
      return '<span class="sp-thumb">' + boardIcon(BOARD_OF(t)) + '</span>';
    }
    const c = t.costumes[t.ci] || t.costumes[0];
    return '<span class="sp-thumb">' + (c ? '<img src="' + c.src + '" alt="">' : '') + '</span>';
  }
  function renderSpriteList() {
    const box = $('spriteList');
    box.innerHTML = '';
    S.targets.filter((t) => t.kind === 'sprite' || t.kind === 'device').forEach((t) => {
      const d = document.createElement('div');
      d.className = 'sp-tile' + (t.id === S.cur ? ' on' : '') + (t.kind === 'device' ? ' dev' : '');
      d.innerHTML = thumbOf(t) + '<span class="sp-name"></span>' + (t.kind === 'device' ? '<span class="sp-kind">보드</span>' : '') + (t.id === S.cur ? '<button class="sp-del" type="button" title="삭제">×</button>' : '');
      d.querySelector('.sp-name').textContent = t.name;
      d.addEventListener('click', (e) => {
        if (e.target.classList.contains('sp-del')) { deleteTarget(t.id); return; }
        selectTarget(t.id);
      });
      box.appendChild(d);
    });
    const st = RT.stage();
    $('stageTile').classList.toggle('on', S.cur === 'stage');
    $('stageThumb').innerHTML = st && st.costumes[st.ci] ? '<img src="' + st.costumes[st.ci].src + '" alt="">' : '';
    $('stageCount').textContent = st ? st.costumes.length : 0;
  }
  function refreshSpriteInfo(force) {
    const t = curTarget();
    const sprite = t && t.kind === 'sprite';
    const dev = !!(t && t.kind === 'device');
    $('spInfo').classList.toggle('dim', !sprite && !dev);
    $('spInfo').classList.toggle('devmode', dev);
    $('spNameLbl').textContent = dev ? '보드' : '스프라이트';
    if (dev) {
      const bd = (typeof BOARDS !== 'undefined' && BOARDS.find((x) => x.id === t.board)) || null;
      $('spDevNote').textContent = (bd ? bd.icon + ' ' + bd.name : t.device) + ' · ' + (S.lang === 'c' && t.device !== 'rpi' ? 'C 코드' : '파이썬') + (t.device === 'rpi' ? ' — 위쪽 "main.py 받기"로 코드를 받아 파이에서 실행' : (S.lang === 'c' || t.device === 'uno') ? ' — 코드 파일을 받아 아두이노 IDE로 업로드' : ' — 위쪽 "보드 연결하기"로 연결하세요');
    }
    const set = (id, v) => { const el = $(id); if (force || document.activeElement !== el) el.value = v; };
    if (sprite) {
      set('spName', t.name); set('spX', Math.round(t.x)); set('spY', Math.round(t.y)); set('spSize', Math.round(t.size)); set('spDir', Math.round(t.dir));
      $('spShow').classList.toggle('on', t.visible); $('spHide').classList.toggle('on', !t.visible);
    } else if (t) {
      set('spName', t.name); ['spX', 'spY', 'spSize', 'spDir'].forEach((id) => set(id, ''));
    }
    ['spX', 'spY', 'spSize', 'spDir', 'spShow', 'spHide'].forEach((id) => { $(id).disabled = !sprite; });
    $('spName').disabled = !t || t.kind === 'stage';
  }
  setInterval(() => { if (curTarget() && curTarget().kind === 'sprite') refreshSpriteInfo(false); }, 200);
  const numIn = (id, fn) => $(id).addEventListener('change', () => { const t = curTarget(); if (t && t.kind === 'sprite') { fn(t, RT.n($(id).value)); autosave(); } });
  numIn('spX', (t, v) => { t.x = v; });
  numIn('spY', (t, v) => { t.y = v; });
  numIn('spSize', (t, v) => { t.size = Math.max(5, v); });
  numIn('spDir', (t, v) => { t.dir = RT.norm(v); });
  $('spName').addEventListener('change', () => {
    const t = curTarget();
    if (!t || t.kind === 'stage') return;
    const v = $('spName').value.trim();
    if (v && !S.targets.some((o) => o !== t && o.name === v)) t.name = v;
    $('spName').value = t.name;
    renderSpriteList(); renderTargetHeader(); autosave();
  });
  $('spShow').addEventListener('click', () => { const t = curTarget(); if (t && t.kind === 'sprite') { t.visible = true; refreshSpriteInfo(true); autosave(); } });
  $('spHide').addEventListener('click', () => { const t = curTarget(); if (t && t.kind === 'sprite') { t.visible = false; refreshSpriteInfo(true); autosave(); } });
  $('stageTile').addEventListener('click', () => selectTarget('stage'));

  /* ---------- 고르기 창 (스프라이트 · 배경 · 모양) ---------- */
  // 엔트리 오브젝트 목록처럼: 위쪽 분류 탭 + 이름 찾기, 그림 위에 마우스를 올리면 다음 모양 미리보기
  let libKind = 'sprite', libCat = '전체';
  function openLibrary(kind) {
    libKind = kind; libCat = '전체';
    $('libTitle').textContent = kind === 'backdrop' ? '배경 고르기' : kind === 'costume' ? '모양 고르기' : '스프라이트 고르기';
    $('libSearch').value = '';
    renderLibCats();
    renderLibGrid();
    $('libDlg').showModal();
    setTimeout(() => $('libSearch').focus(), 50);
  }
  function renderLibCats() {
    const cats = libKind === 'backdrop' ? LIB_BD_CATS : LIB_CATS;
    const box = $('libCats'); box.innerHTML = '';
    cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lib-cat' + (c === libCat ? ' on' : ''); b.textContent = c;
      b.addEventListener('click', () => { libCat = c; renderLibCats(); renderLibGrid(); });
      box.appendChild(b);
    });
  }
  function renderLibGrid() {
    const grid = $('libGrid');
    grid.innerHTML = '';
    const q = $('libSearch').value.trim();
    const okCat = (c) => libCat === '전체' || c === libCat;
    const okName = (n) => !q || n.indexOf(q) >= 0;
    const add = (name, srcs, onPick, sub) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lib-item';
      b.innerHTML = '<span class="lib-img"><img src="' + srcs[0] + '" alt=""></span><span class="lib-name"></span>' + (sub ? '<span class="lib-sub"></span>' : '');
      b.querySelector('.lib-name').textContent = name;
      if (sub) b.querySelector('.lib-sub').textContent = sub;
      if (srcs.length > 1) {          // 마우스를 올리면 모양이 바뀌어 보임
        let k = 0; let iv = null; const im = b.querySelector('img');
        b.addEventListener('mouseenter', () => { iv = setInterval(() => { k = (k + 1) % srcs.length; im.src = srcs[k]; }, 350); });
        b.addEventListener('mouseleave', () => { clearInterval(iv); k = 0; im.src = srcs[0]; });
      }
      b.addEventListener('click', () => { onPick(); $('libDlg').close(); });
      grid.appendChild(b);
    };
    let n = 0;
    if (libKind === 'backdrop') {
      LIB_BACKDROPS.forEach(([nm, svg, c]) => {
        if (!okCat(c || '기본') || !okName(nm)) return; n++;
        add(nm, [svgUrl(svg)], () => {
          const st = RT.stage(); st.costumes.push(makeCostume(nm, svg)); st.ci = st.costumes.length - 1;
          selectTarget('stage'); renderCostumes(); autosave();
        });
      });
    } else if (libKind === 'costume') {
      LIB_SPRITES.forEach((L) => {
        if (!okCat(L.cat)) return;
        L.costumes.forEach(([nm, svg, mx]) => {
          if (!okName(nm) && !okName(L.name)) return; n++;
          add(nm, [svgUrl(svg)], () => {
            const t = curTarget(); if (!t || t.kind !== 'sprite') return;
            t.costumes.push(makeCostume(nm, svg, mx)); t.ci = t.costumes.length - 1; renderCostumes(); renderSpriteList(); autosave();
          });
        });
      });
    } else {
      LIB_SPRITES.forEach((L, i) => {
        if (!okCat(L.cat) || !okName(L.name)) return; n++;
        add(L.name, L.costumes.slice(0, 4).map((c) => svgUrl(c[1])), () => {
          const sp = newSprite(i);
          sp.x = Math.round(Math.random() * 300 - 150); sp.y = Math.round(Math.random() * 200 - 100);
          S.targets.push(sp); selectTarget(sp.id); autosave();
        }, L.costumes.length > 1 ? '모양 ' + L.costumes.length + '개' : '');
      });
    }
    if (!n) grid.innerHTML = '<p class="lib-empty">찾는 그림이 없습니다.</p>';
  }
  $('libSearch').addEventListener('input', renderLibGrid);
  $('btnAddSprite').addEventListener('click', () => openLibrary('sprite'));
  $('btnAddBackdrop').addEventListener('click', () => openLibrary('backdrop'));
  $('libClose').addEventListener('click', () => $('libDlg').close());
  // 내 컴퓨터 그림 올리기
  function uploadImage(onDone) {
    const inp = $('imgUpload');
    inp.onchange = () => {
      const f = inp.files[0];
      inp.value = '';
      if (!f) return;
      if (f.size > 1.5 * 1024 * 1024) { status('그림이 너무 큽니다 (1.5MB 이하).', 'err'); return; }
      const r = new FileReader();
      r.onload = () => onDone(f.name.replace(/\.[^.]+$/, ''), r.result);
      r.readAsDataURL(f);
    };
    inp.click();
  }
  $('btnUploadSprite').addEventListener('click', () => uploadImage((name, url) => {
    const sp = newSprite(0, uniqueName(name));
    sp.costumes = [makeCostume(name, url)];
    S.targets.push(sp); selectTarget(sp.id); autosave();
  }));

  /* ---------- 모양 탭 ---------- */
  function renderCostumes() {
    const t = curTarget();
    const list = $('costumeList');
    list.innerHTML = '';
    if (!t || t.kind === 'device') return;
    $('costumeTitle').textContent = t.kind === 'stage' ? '배경' : '모양';
    $('btnCostumeLib').textContent = t.kind === 'stage' ? '🖼 배경 고르기' : '🖼 모양 고르기';
    t.costumes.forEach((c, i) => {
      const d = document.createElement('div');
      d.className = 'cos-item' + (i === t.ci ? ' on' : '');
      d.innerHTML = '<span class="cos-num">' + (i + 1) + '</span><span class="cos-img"><img src="' + c.src + '" alt=""></span><input class="cos-name" aria-label="모양 이름">' +
        (t.costumes.length > 1 ? '<button class="sp-del" type="button" title="삭제">×</button>' : '');
      const inp = d.querySelector('.cos-name');
      inp.value = c.name;
      inp.addEventListener('change', () => { c.name = inp.value || c.name; autosave(); });
      d.addEventListener('click', (e) => {
        if (e.target.classList.contains('sp-del')) { t.costumes.splice(i, 1); t.ci = Math.min(t.ci, t.costumes.length - 1); }
        else if (e.target !== inp) t.ci = i;
        renderCostumes(); renderSpriteList(); autosave();
      });
      list.appendChild(d);
    });
    const c = t.costumes[t.ci];
    $('costumeBig').innerHTML = c ? '<img src="' + c.src + '" alt="">' : '';
  }
  $('btnCostumeLib').addEventListener('click', () => openLibrary(curTarget().kind === 'stage' ? 'backdrop' : 'costume'));
  $('btnCostumeUpload').addEventListener('click', () => uploadImage((name, url) => {
    const t = curTarget(); if (!t || t.kind === 'device') return;
    t.costumes.push(makeCostume(name, url)); t.ci = t.costumes.length - 1;
    renderCostumes(); renderSpriteList(); autosave();
  }));

  /* ---------- 깃발 · 정지 · 무대 크기 ---------- */
  $('btnFlag').addEventListener('click', () => RT.flag());
  $('btnStopAll').addEventListener('click', () => { RT.stopAll(); $('btnFlag').classList.remove('on'); });
  $('btnStageSmall').addEventListener('click', () => setStageSize('small'));
  $('btnStageNormal').addEventListener('click', () => setStageSize('normal'));
  $('btnStageFull').addEventListener('click', () => { const el = $('stageWrap'); if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen(); });
  function setStageSize(k) {
    $('mainArea').classList.toggle('stage-small', k === 'small');
    $('btnStageSmall').classList.toggle('on', k === 'small');
    $('btnStageNormal').classList.toggle('on', k !== 'small');
    setTimeout(() => Blockly.svgResize(ws), 30);
  }
