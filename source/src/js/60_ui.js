
  /* ==========================================================
   * 6. 화면 (스크래치 3.0 형식)
   *   대상(target): 무대 · 스프라이트(브라우저 무대에서 실행) · 보드(파이썬/C로 바꿔 보드에 업로드)
   * ========================================================== */
  const bs = (c) => ({ colourPrimary: c });
  const UI_FONT = '"Helvetica Neue", Helvetica, Arial, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const COMP = { workspaceBackgroundColour: '#F9F9F9', toolboxBackgroundColour: '#FFFFFF', toolboxForegroundColour: '#575E75',
    flyoutBackgroundColour: '#F9F9F9', flyoutForegroundColour: '#575E75', flyoutOpacity: 1, scrollbarColour: '#CECDCE',
    insertionMarkerColour: '#000000', insertionMarkerOpacity: 0.2, cursorColour: '#4C97FF' };
  const themeSprite = Blockly.Theme.defineTheme('mcs_scratch', {
    base: Blockly.Themes.Classic,
    blockStyles: { logic_blocks: bs(COL.op), loop_blocks: bs(COL.control), math_blocks: bs(COL.op), text_blocks: bs(COL.op),
      list_blocks: bs(COL.lists), variable_blocks: bs(COL.vars), variable_dynamic_blocks: bs(COL.vars), procedure_blocks: bs(COL.func) },
    fontStyle: { family: UI_FONT, size: 12, weight: '500' }, componentStyles: COMP,
  });
  const themeDevice = Blockly.Theme.defineTheme('mcs_makecode', {
    base: Blockly.Themes.Classic,
    blockStyles: { logic_blocks: bs('#00A4A6'), loop_blocks: bs('#00AA00'), math_blocks: bs('#9400D3'), text_blocks: bs('#B8860B'),
      list_blocks: bs('#E65722'), variable_blocks: bs('#DC143C'), variable_dynamic_blocks: bs('#DC143C'), procedure_blocks: bs('#3455DB') },
    fontStyle: { family: UI_FONT, size: 12, weight: '500' }, componentStyles: COMP,
  });

  // 스크래치처럼 왼쪽 메뉴를 "색 동그라미 + 이름"으로
  class ScratchCategory extends Blockly.ToolboxCategory {
    createDom_() {
      const dom = super.createDom_();
      if (this.iconDom_) { this.iconDom_.className = 'scCatDot'; this.iconDom_.style.background = this.colour_ || '#999'; }
      this.rowDiv_.classList.add('scCatRow');
      return dom;
    }
    addColourBorder_() { /* 왼쪽 색 띠 대신 동그라미 */ }
    setSelected(sel) {
      if (!this.rowDiv_) return;
      this.rowDiv_.classList.toggle('scCatSelected', !!sel);
      Blockly.utils.aria.setState(this.htmlDiv_, Blockly.utils.aria.State.SELECTED, !!sel);
    }
  }
  Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, ScratchCategory, true);

  const ws = Blockly.inject('blocklyDiv', {
    toolbox: buildSpriteToolbox(false, {}), renderer: 'zelos', theme: themeSprite, sounds: false, trashcan: true, oneBasedIndex: true,
    grid: { spacing: 40, length: 2, colour: '#E6E6E6', snap: false },
    zoom: { controls: true, wheel: true, startScale: 0.75, maxScale: 2, minScale: 0.3 },
    move: { scrollbars: true, drag: true, wheel: true },
    media: 'media/',
  });
  ws.addChangeListener(Blockly.Events.disableOrphans);
  const SPRITES = '@@SPRITES@@';
  document.querySelectorAll('#blocklyDiv image').forEach((img) => {
    const h = img.getAttribute('xlink:href') || img.getAttribute('href') || '';
    if (h.indexOf('sprites.png') >= 0) { img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', SPRITES); img.setAttribute('href', SPRITES); }
  });

  const cm = CodeMirror.fromTextArea($('codeArea'), { lineNumbers: true, mode: 'python', indentUnit: 4, tabSize: 4, indentWithTabs: false,
    extraKeys: { Tab: (c) => c.replaceSelection(' '.repeat(c.getOption('indentUnit'))) } });
  let edFont = 14;

  /* ---------- 대상 (무대 · 스프라이트 · 보드) ---------- */
  const curTarget = () => S.targets.find((t) => t.id === S.cur);
  const isDev = (t) => !!t && t.kind === 'device';
  let loading = false;

  function saveCurrentTarget() {
    const t = curTarget();
    if (!t || loading) return;
    t.blocks = Blockly.serialization.workspaces.save(ws);
    if (isDev(t)) t.code = cm.getValue();
    else ws.getAllVariables().forEach((v) => { if (!S.vars.includes(v.name)) S.vars.push(v.name); });
  }
  function applyTargetEnv(t) {
    if (isDev(t)) { S.device = t.device; S.ext = t.ext; S.lang = t.lang; S.board = t.board; }
    else { S.device = 'sprite'; S.ext = { pen: S.pen, ad: S.ad }; S.board = ''; }
  }
  // 보드 블록 → 코드 (배열 번호는 메이크코드처럼 0부터)
  function deviceCode(t) {
    const w = new Blockly.Workspace(new Blockly.Options({ oneBasedIndex: false }));
    const keep = [S.device, S.ext, S.lang];
    try {
      applyTargetEnv(t);
      Blockly.serialization.workspaces.load(t.blocks || {}, w);
      const has = w.getTopBlocks(false).some((b) => HAT_TYPES.includes(b.type) && b.isEnabled());
      if (!has) return (t.lang === 'c' ? '// ' : '# ') + '"시작하면" 또는 "무한반복 실행" 블록 안에 블록을 넣어 주세요.\n';
      return t.lang === 'c' ? C.workspaceToCode(w) : PY.workspaceToCode(w);
    } catch (e) {
      console.error(e);
      return (t.lang === 'c' ? '// ' : '# ') + '코드 만들기 오류: ' + e.message + '\n';
    } finally {
      [S.device, S.ext, S.lang] = keep;
      w.dispose();
    }
  }
  function generate() {
    const t = curTarget();
    if (!isDev(t)) return '';
    saveCurrentTarget();
    return deviceCode(t);
  }
  // 실행·저장할 코드: 보드의 파이썬 탭이면 편집기 코드, 코드 탭이면 블록 코드
  function currentCode() { return S.textMode ? cm.getValue() : generate(); }

  // 블록 묶음이 서로 겹치면 아래로 밀어서 보기 좋게 (예제·옛 파일)
  function unOverlap() {
    const tops = ws.getTopBlocks(true);
    const placed = [];
    tops.forEach((b) => {
      let r = b.getBoundingRectangle();
      for (let guard = 0; guard < 50; guard++) {
        const hit = placed.find((q) => r.left < q.right && q.left < r.right && r.top < q.bottom + 16 && q.top < r.bottom + 16);
        if (!hit) break;
        b.moveBy(0, hit.bottom + 24 - r.top);
        r = b.getBoundingRectangle();
      }
      placed.push(r);
    });
  }

  function selectTarget(id) {
    if (!S.targets.some((t) => t.id === id)) return;
    if (id !== S.cur) saveCurrentTarget();
    S.cur = id;
    const t = curTarget();
    applyTargetEnv(t);
    loading = true;
    Blockly.Events.disable();
    try {
      ws.clear();
      ws.setTheme(isDev(t) ? themeDevice : themeSprite);
      ws.updateToolbox(isDev(t) ? buildDeviceToolbox(t.device, t.ext) : buildSpriteToolbox(t.kind === 'stage', { pen: S.pen, ad: S.ad }));
      Blockly.serialization.workspaces.load(t.blocks || {}, ws);
      if (!isDev(t)) S.vars.forEach((n) => { if (!ws.getVariable(n)) ws.createVariable(n); });
      unOverlap();
    } finally {
      Blockly.Events.enable();
      loading = false;
    }
    ws.clearUndo();
    cm.setValue(isDev(t) ? (t.code || '') : '');
    renderTargetHeader();
    renderSpriteList();
    refreshSpriteInfo(true);
    renderCostumes();
    applyLangUi();
    if (isDev(t)) {
      aiExtChanged(); showTab(t.tab === 'text' ? 'text' : 'blocks');
      // micro:bit 저장 도구를 미리 받아 두기 (저장 버튼을 눌렀을 때 기다리지 않게)
      if (t.device === 'microbit' || t.device === 'maqueen') setTimeout(() => loadMBX().catch(() => {}), 1500);
    }
    else showTab(S.tabSprite === 'costume' ? 'costume' : 'blocks');
    refreshCode();
    setTimeout(() => Blockly.svgResize(ws), 0);
  }
  function deleteTarget(id) {
    const t = S.targets.find((x) => x.id === id);
    if (!t || t.kind === 'stage') return;
    if (!window.confirm('"' + t.name + '"을(를) 지울까요?')) return;
    S.targets = S.targets.filter((x) => x.id !== id && x.parent !== t);
    const next = S.targets.find((x) => x.kind === 'sprite') || S.targets.find((x) => x.kind === 'device') || RT.stage();
    S.cur = '';
    selectTarget(next.id);
    autosave();
  }
  function addDevice(boardId, blocks, opts) {
    const b = BOARDS.find((x) => x.id === boardId);
    const t = { id: newId(), kind: 'device', board: b.id, device: b.device, name: uniqueName(b.name), ext: Object.assign({}, b.ext, (opts && opts.ext) || {}),
      lang: DEVICES[b.device].def, blocks: blocks || SAMPLES[SAMPLES[b.id] ? b.id : b.device](), code: '', tab: 'blocks' };
    S.targets.push(t);
    // micro:bit · 마퀸 보드를 추가하면 무대에도 같은 그림 스프라이트를 하나 넣어줌 (이미 있으면 그대로)
    const libName = b.id === 'microbit' ? '마이크로비트' : b.device === 'maqueen' ? '마퀸' : null;
    if (libName && !(opts && opts.noSprite) && !S.targets.some((x) => x.kind === 'sprite' && x.name.startsWith(libName))) {
      const li = LIB_SPRITES.findIndex((L) => L.name === libName);
      if (li >= 0) {
        const sp = newSprite(li);
        sp.x = libName === '마퀸' ? -120 : 120; sp.y = -40;
        S.targets.splice(S.targets.indexOf(t), 0, sp);
      }
    }
    selectTarget(t.id);
    autosave();
    return t;
  }
  function renderTargetHeader() {
    const t = curTarget();
    const dev = isDev(t);
    $('devBar').hidden = !dev;
    $('tabCostume').hidden = dev;
    $('tabText').hidden = !dev;
    $('btnExt').title = '확장 기능 추가 (보드 · 펜 · 카메라 · AI)';
    if (dev) {
      const b = BOARD_OF(t);
      $('devBadge').innerHTML = boardIcon(b, 'sm');
      $('devName').textContent = t.name;
      const rpi = t.device === 'rpi';
      $('btnRun').hidden = rpi || t.lang === 'c';
      $('btnUpload').querySelector('.lbl').textContent = rpi ? ' main.py 받기' : t.lang === 'c' ? ' sketch.ino 받기' : ' 보드에 저장';
      $('btnConnect').hidden = rpi || t.device === 'uno' || t.lang === 'c';
      $('devFw').hidden = true;  // 이제 저장할 때 자동으로 파이썬도 함께 들어감 (파일 메뉴에 hex 받기 남김)
    } else {
      $('boardTools').hidden = true;
    }
  }

  /* ---------- 탭 (코드 · 모양 · 파이썬) ---------- */
  function showTab(tab) {
    const t = curTarget();
    if (tab === 'text' && !isDev(t)) tab = 'blocks';
    if (tab === 'costume' && isDev(t)) tab = 'blocks';
    S.textMode = tab === 'text';
    ['Blocks', 'Costume', 'Text'].forEach((k) => {
      $('tab' + k).classList.toggle('on', tab === k.toLowerCase());
      $('pane' + k).hidden = tab !== k.toLowerCase();
    });
    $('btnExt').hidden = tab !== 'blocks';
    if (isDev(t)) t.tab = tab; else S.tabSprite = tab;
    if (tab === 'text') {
      if (!cm.getValue().trim()) cm.setValue(generate());
      setTimeout(() => { cm.refresh(); cm.focus(); }, 0);
    } else if (tab === 'blocks') setTimeout(() => Blockly.svgResize(ws), 0);
    else renderCostumes();
    autosave();
  }
  $('tabBlocks').addEventListener('click', () => showTab('blocks'));
  $('tabCostume').addEventListener('click', () => showTab('costume'));
  $('tabText').addEventListener('click', () => showTab('text'));

  let pending = false;
  function refreshCode() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (isDev(curTarget())) $('previewOut').textContent = generate();
      autosave();
    });
  }
  ws.addChangeListener((e) => { if (!e.isUiEvent && !loading) refreshCode(); });

  $('edFromBlocks').addEventListener('click', () => {
    if (cm.getValue().trim() && !window.confirm('편집기의 코드를 지우고 블록에서 만든 코드로 바꿀까요?')) return;
    cm.setValue(generate());
    status('블록 코드를 편집기로 가져왔습니다.', 'ok');
  });
  $('edClear').addEventListener('click', () => { if (cm.getValue().trim() && !window.confirm('편집기의 코드를 모두 지울까요?')) return; cm.setValue(''); });
  const setEdFont = (d) => { edFont = Math.max(10, Math.min(24, edFont + d)); cm.getWrapperElement().style.fontSize = edFont + 'px'; cm.refresh(); };
  $('edSmaller').addEventListener('click', () => setEdFont(-1));
  $('edBigger').addEventListener('click', () => setEdFont(1));
  cm.on('change', () => { const t = curTarget(); if (isDev(t)) t.code = cm.getValue(); autosave(); });

  /* ---------- 파이썬 탭 명령어 모음 ---------- */
  function sampleCode(key) {
    const t = curTarget();
    const tmp = Object.assign({}, t, { blocks: SAMPLES[key]() });
    return deviceCode(tmp);
  }
  const SNIP_MB = [
    { t: '화면', c: ['display.scroll("Hello")', 'display.show(Image.HEART)', 'display.show(3)', 'display.set_pixel(2, 2, 9)', 'display.clear()'] },
    { t: '버튼 · 센서', c: ['if button_a.was_pressed():\n    display.show(Image.YES)', 'button_b.is_pressed()', 'accelerometer.get_x()',
      'accelerometer.was_gesture("shake")', 'temperature()', 'display.read_light_level()', 'microphone.sound_level()', 'pin_logo.is_touched()'] },
    { t: '소리', c: ['import music', 'music.play(music.BA_DING)', 'music.pitch(440, 500)', 'audio.play(Sound.GIGGLE)', 'set_volume(128)'] },
    { t: '핀', c: ['pin0.write_digital(1)', 'pin0.read_digital()', 'pin1.write_analog(512)', 'pin2.read_analog()'] },
    { t: '라디오', c: ['import radio', 'radio.on()', 'radio.config(group=1)', 'radio.send("hello")', 'msg = radio.receive()'] },
    { t: '반복 · 시간', c: ['while True:\n    sleep(100)', 'for i in range(10):\n    print(i)', 'sleep(1000)', 'running_time()', 'print("value:", 1)'] },
  ];
  const SNIP_MQ = { t: '마퀸 (먼저 "마퀸 함수 모음" 넣기)', c: ['mq_init()', 'mq_drive(100, 100)', 'mq_drive(-80, 80)', 'mq_motor(2, 0, 0)',
    'mq_distance()', 'mq_adc(34)  # 가운데 라인센서 값', 'mq_r(29, 1)[0]  # 라인센서 상태', 'mq_w(11, 1)  # 왼쪽 헤드라이트 빨강', 'mq_w(20, 90)  # 서보 S1 90도'] };
  const SNIP_MPY = (led) => [
    { t: '시작', c: ['from machine import Pin, ADC, PWM', 'import time'] },
    { t: '핀', c: ['led = Pin(' + led + ', Pin.OUT)', 'led.value(1)', 'btn = Pin(14, Pin.IN, Pin.PULL_UP)', 'btn.value()', 'pwm = PWM(Pin(' + led + '))\npwm.freq(1000)', 'pwm.duty_u16(32768)'] },
    { t: '반복 · 시간', c: ['while True:\n    time.sleep_ms(100)', 'time.sleep(0.5)', 'time.ticks_ms()', 'print("hello")'] },
  ];
  const SNIP_RPI = [
    { t: '시작', c: ['from gpiozero import LED, Button, Buzzer, AngularServo, DistanceSensor, Robot', 'import time'] },
    { t: 'gpiozero', c: ['led = LED(17)', 'led.on()', 'led.off()', 'button = Button(2)', 'button.is_pressed', 'buzzer = Buzzer(27)',
      'servo = AngularServo(12, min_angle=-90, max_angle=90)', 'sensor = DistanceSensor(echo=24, trigger=23)', 'sensor.distance * 100',
      'robot = Robot(left=(4, 14), right=(17, 18))', 'robot.forward(0.5)'] },
    { t: '반복 · 시간', c: ['while True:\n    time.sleep(0.1)', 'time.sleep(1)', 'print("hello")'] },
  ];
  const SNIP_C = [
    { t: '기본 틀', c: ['void setup() {\n}', 'void loop() {\n}'] },
    { t: '핀', c: ['pinMode(13, OUTPUT);', 'digitalWrite(13, HIGH);', 'digitalWrite(13, LOW);', 'pinMode(2, INPUT_PULLUP);', 'digitalRead(2)', 'analogRead(A0)', 'analogWrite(9, 128);'] },
    { t: '시간 · 시리얼', c: ['delay(1000);', 'millis()', 'Serial.begin(115200);', 'Serial.println("hello");'] },
    { t: '제어', c: ['if (digitalRead(2) == LOW) {\n}', 'for (int i = 0; i < 10; i++) {\n}', 'while (true) {\n}'] },
    { t: '서보', c: ['#include <Servo.h>', 'Servo servo9;', 'servo9.attach(9);', 'servo9.write(90);'] },
  ];
  function snippetGroups() {
    const t = curTarget();
    if (!isDev(t)) return { groups: [], ex: [] };
    if (t.lang === 'c') return { groups: SNIP_C, ex: [[t.device, 'LED 깜빡이']] };
    if (t.device === 'esp32') return { groups: SNIP_MPY(2), ex: [['esp32', 'LED 깜빡이']] };
    if (t.device === 'pico') return { groups: SNIP_MPY(25), ex: [['pico', 'LED 깜빡이']] };
    if (t.device === 'rpi') return { groups: SNIP_RPI, ex: [['rpi', '버튼으로 LED 켜기']] };
    if (t.device === 'maqueen') {
      return { groups: [SNIP_MQ].concat(SNIP_MB),
        ex: [['maqueen_kit', '마퀸 함수 모음'], ['maqueen', '장애물 피하기'], ['maqueen_line', '라인 따라가기'], ['maqueen_cam', '카메라 자율주행'], ['microbit', '버튼 · 흔들기']] };
    }
    return { groups: SNIP_MB, ex: [['microbit', '버튼 · 흔들기']] };
  }
  function insertSnippet(text) {
    const cur = cm.getCursor();
    const line = cm.getLine(cur.line) || '';
    const indent = (line.match(/^\s*/) || [''])[0];
    const block = text.split('\n').map((l, i) => (i ? indent + l : l)).join('\n');
    if (line.trim()) cm.replaceRange('\n' + indent + block, { line: cur.line, ch: line.length });
    else cm.replaceRange(block, { line: cur.line, ch: line.length });
    cm.focus();
  }
  function renderSnippets() {
    const box = $('snipList');
    box.innerHTML = '';
    const { groups, ex } = snippetGroups();
    if (ex.length) { const h = document.createElement('h4'); h.textContent = '예제 넣기'; box.appendChild(h); }
    ex.forEach(([key, name]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ex'; b.textContent = name;
      b.addEventListener('click', () => {
        const code = sampleCode(key);
        if (cm.getValue().trim() && !window.confirm('편집기의 코드를 "' + name + '" 예제로 바꿀까요?')) return;
        cm.setValue(code);
      });
      box.appendChild(b);
    });
    groups.forEach((g) => {
      const t = document.createElement('h4'); t.textContent = g.t; box.appendChild(t);
      g.c.forEach((code) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cmd'; b.textContent = code; b.title = '눌러서 편집기에 넣기';
        b.addEventListener('click', () => insertSnippet(code));
        box.appendChild(b);
      });
    });
  }

  /* ---------- 보드 언어 (ESP32: 파이썬 / C) ---------- */
  function applyLangUi() {
    const t = curTarget();
    if (!isDev(t)) return;
    const d = DEVICES[t.device];
    $('langSeg').hidden = d.langs.length < 2;
    $('langPy').classList.toggle('on', t.lang === 'py');
    $('langC').classList.toggle('on', t.lang === 'c');
    $('codeLangLabel').textContent = t.lang === 'c' ? 'C / Arduino 코드' : t.device === 'rpi' ? 'Python (라즈베리 파이) 코드' : 'Python (MicroPython) 코드';
    $('tabTextLabel').textContent = t.lang === 'c' ? '⚙️ C 코드' : '🐍 파이썬';
    cm.setOption('mode', t.lang === 'c' ? 'text/x-c++src' : 'python');
    cm.setOption('indentUnit', t.lang === 'c' ? 2 : 4);
    $('statusDevice').textContent = '보드: ' + t.name + ' · ' + (t.lang === 'c' ? 'C' : '파이썬');
    renderSnippets();
  }
  function setLang(l) {
    const t = curTarget();
    if (!isDev(t) || t.lang === l) return;
    t.lang = l; S.lang = l;
    applyLangUi(); renderTargetHeader(); refreshCode();
    if (S.textMode && cm.getValue().trim() && window.confirm('편집기 코드를 ' + (l === 'c' ? 'C' : '파이썬') + ' 블록 코드로 바꿀까요?')) cm.setValue(generate());
  }
  $('langPy').addEventListener('click', () => setLang('py'));
  $('langC').addEventListener('click', () => setLang('c'));

  /* ---------- 메뉴 ---------- */
  document.querySelectorAll('.menu').forEach((m) => {
    m.querySelector('.menu-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const open = m.classList.contains('open');
      document.querySelectorAll('.menu.open').forEach((x) => x.classList.remove('open'));
      if (!open) m.classList.add('open');
    });
    m.querySelector('.menu-pop').addEventListener('click', () => m.classList.remove('open'));
  });
  document.addEventListener('click', () => document.querySelectorAll('.menu.open').forEach((x) => x.classList.remove('open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.menu.open').forEach((x) => x.classList.remove('open')); });
  $('btnUndo').addEventListener('click', () => ws.undo(false));
  $('btnRedo').addEventListener('click', () => ws.undo(true));
  $('btnCleanup').addEventListener('click', () => ws.cleanUp());

  const PROJECT_SAMPLES = [
    ['sprite', '🤖 스프라이트: 벽에 튕기는 로봇'],
    ['maqueen', '🚗 마퀸: 장애물 피하기'], ['maqueen_line', '🚗 마퀸: 라인 따라가기'], ['maqueen_cam', '🚗 마퀸: 카메라 자율주행 (노트북 명령)'],
    ['maqueen_ad', '🧠 마퀸: AI 자율주행 — 번호·수집·학습·주행 모두 블록으로'],
    ['esp32cam', '📷 ESP32-CAM: 마퀸 카메라 펌웨어 (cam ap)'],
    ['maqueen4', '🚙 마퀸 V4: 라인 위에서만 달리기'], ['microbit', '🟦 micro:bit: 버튼 · 흔들기'], ['uno', '🔷 아두이노 우노: LED 깜빡이'],
    ['esp32', '📶 ESP32: LED 깜빡이'], ['rpi', '🍓 라즈베리 파이: 버튼으로 LED'], ['pico', '🍓 피코: LED 깜빡이'],
  ];
  PROJECT_SAMPLES.forEach(([key, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = name;
    b.addEventListener('click', () => openSample(key));
    $('samplePop').appendChild(b);
  });
  function openSample(key) {
    if (key === 'sprite') {
      if (!window.confirm('새 프로젝트로 예제를 열까요? (지금 작업은 지워집니다. 먼저 저장하면 안전합니다)')) return;
      newProject();
      return;
    }
    if (key === 'maqueen_ad') {
      // 마퀸 보드(노트북 명령 받기) + "AI 자율주행" 스프라이트(수집·학습·주행 블록)
      if (!S.targets.some((x) => isDev(x) && x.device === 'esp32cam')) addDevice('esp32cam');
      if (!S.targets.some((x) => isDev(x) && x.device === 'maqueen')) addDevice('maqueen', SAMPLES.maqueen_cam(), { ext: { cam: true }, noSprite: true });
      const li = Math.max(0, LIB_SPRITES.findIndex((L) => L.name === '마퀸'));
      const sp = newSprite(li, uniqueName('AI 자율주행'));
      sp.x = 0; sp.y = -120; sp.size = 60;
      sp.blocks = adSampleBlocks();
      S.targets.push(sp);
      S.ad = true;
      selectTarget(sp.id);
      autosave();
      status('ESP32-CAM 보드(sketch.ino) · 마퀸 보드(⬆ 보드에 저장) · "AI 자율주행" 스프라이트를 추가했습니다. 와이파이 MAQUEEN-01 연결 → 🚩', 'ok');
      return;
    }
    const board = { maqueen_line: 'maqueen', maqueen_cam: 'maqueen' }[key] || key;
    addDevice(board, SAMPLES[key](), { ext: key === 'maqueen_cam' ? { cam: true } : {} });
    status('"' + BOARD_OF(curTarget()).name + '" 보드와 예제를 추가했습니다. 오른쪽 아래 목록에서 보드를 눌러 바꿀 수 있습니다.', 'ok');
  }

  /* ---------- ＋ 확장 기능 고르기 ---------- */
  function renderExt() {
    const t = curTarget();
    const mbDev = isDev(t) && (t.device === 'microbit' || t.device === 'maqueen') ? t : S.targets.find((x) => isDev(x) && (x.device === 'microbit' || x.device === 'maqueen'));
    const card = (e, on, sub, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ext-card' + (on ? ' on' : '');
      b.innerHTML = '<span class="ext-top" style="background:' + e.colour + '">' + (e.img ? '<img src="' + e.img + '" alt="">' : e.icon) + '</span><span class="ext-name"></span><span class="ext-desc"></span>' +
        '<span class="ext-state"></span>';
      b.querySelector('.ext-name').textContent = e.name;
      b.querySelector('.ext-desc').textContent = e.desc;
      b.querySelector('.ext-state').textContent = sub;
      b.addEventListener('click', onClick);
      return b;
    };
    const bg = $('extBoards'); bg.innerHTML = '';
    BOARDS.forEach((bd) => {
      const n = S.targets.filter((x) => isDev(x) && x.board === bd.id).length;
      bg.appendChild(card(bd, n > 0, n ? '✓ 추가됨 · 하나 더 추가' : '＋ 보드 추가하기', () => { $('extDlg').close(); addDevice(bd.id); status(bd.name + ' 보드를 추가했습니다.', 'ok'); }));
    });
    const fg = $('extFeatures'); fg.innerHTML = '';
    EXTS.forEach((e) => {
      let on; let sub;
      if (e.for === 'sprite') { on = !!S[e.id]; sub = on ? '✓ 추가됨 (누르면 빼기)' : '＋ 스프라이트에 추가'; }
      else { on = !!(mbDev && mbDev.ext[e.id]); sub = !mbDev ? 'micro:bit 보드를 먼저 추가하세요' : on ? '✓ ' + mbDev.name + '에 추가됨 (누르면 빼기)' : '＋ ' + mbDev.name + '에 추가'; }
      const c = card(e, on, sub, () => {
        if (e.for === 'sprite') S[e.id] = !S[e.id];
        else {
          if (!mbDev) { status('먼저 micro:bit나 마퀸 보드를 추가하세요.', 'err'); return; }
          mbDev.ext[e.id] = !mbDev.ext[e.id];
          if (S.cur !== mbDev.id) { renderExt(); selectTarget(mbDev.id); }
        }
        const id = S.cur; S.cur = ''; saveCurrentTarget(); selectTarget(id);
        renderExt();
        status(e.name + (on ? ' 확장을 뺐습니다.' : ' 확장을 추가했습니다.'), 'ok');
      });
      if (e.for !== 'sprite' && !mbDev) c.classList.add('disabled');
      fg.appendChild(c);
    });
  }
  $('btnExt').addEventListener('click', () => { saveCurrentTarget(); renderExt(); $('extDlg').showModal(); });
  $('extClose').addEventListener('click', () => $('extDlg').close());
  $('btnAddBoard').addEventListener('click', () => { saveCurrentTarget(); renderExt(); $('extDlg').showModal(); });
  // 블록 이름으로 필요한 기능을 켬 (저장 파일·예제)
  function ensureExt(t) {
    if (!isDev(t)) return;
    const types = JSON.stringify(t.blocks || {});
    EXT_OF.forEach(([re, id]) => {
      if (id === 'pen' || id === 'ad') return;
      const m = types.match(/"type":"([a-z0-9_]+)"/g) || [];
      if (m.some((x) => re.test(x.slice(8, -1)))) t.ext[id] = true;
    });
  }

  /* ---------- 프로젝트 저장 · 열기 · 자동 저장 ---------- */
  function projectData() {
    saveCurrentTarget();
    return { app: APP.fileTag, version: APP.version, title: $('projTitle').value, cur: S.cur, vars: S.vars, pen: !!S.pen, ad: !!S.ad,
      targets: S.targets.filter((t) => t.kind !== 'clone').map((t) => {
        const o = Object.assign({}, t);
        delete o.say; delete o.parent;
        if (o.costumes) o.costumes = o.costumes.map((c) => ({ name: c.name, src: c.src, w: c.w, h: c.h }));
        return o;
      }) };
  }
  function restoreTarget(o) {
    const t = Object.assign({}, o);
    if (t.costumes) t.costumes = t.costumes.map((c) => { loadImg(c.src); return { name: c.name, src: c.src, w: c.w || 60, h: c.h || 60 }; });
    if (t.kind === 'sprite') Object.assign(t, { say: null, pen: Object.assign({ down: false, color: '#4C97FF', size: 1 }, t.pen || {}), fx: Object.assign({ color: 0, ghost: 0, brightness: 0 }, t.fx || {}) });
    if (t.kind === 'device') { t.ext = t.ext || {}; if (!DEVICES[t.device]) t.device = 'microbit'; if (!DEVICES[t.device].langs.includes(t.lang)) t.lang = DEVICES[t.device].def; ensureExt(t); }
    return t;
  }
  function loadProject(p) {
    if (!p || p.app !== APP.fileTag) throw new Error('이 앱에서 저장한 파일이 아닙니다.');
    RT.stopAll();
    RT.penClear();
    S.cur = '';
    if (p.targets) {
      S.targets = p.targets.map(restoreTarget);
      S.vars = p.vars || [];
      S.pen = !!p.pen;
      S.ad = !!p.ad || /"type":"ad_/.test(JSON.stringify(p.targets.map((t) => t.blocks || {})));
      if (!S.targets.some((t) => t.kind === 'stage')) S.targets.unshift(newStage());
    } else {
      // 예전 버전(보드 하나짜리) 파일
      const st = newStage(); const sp = newSprite(0); sp.blocks = SPRITE_SAMPLES.empty();
      S.targets = [st, sp];
      S.vars = []; S.pen = false; S.ad = false;
      const boardId = p.device === 'maqueen' || (p.ext && (p.ext.mq5 || p.ext.mq4)) ? (p.ext && p.ext.mq4 && !p.ext.mq5 ? 'maqueen4' : 'maqueen')
        : (p.board || p.device || 'microbit');
      const b = BOARDS.find((x) => x.id === boardId) || BOARDS[0];
      const dev = restoreTarget({ id: newId(), kind: 'device', board: b.id, device: b.device, name: b.name, ext: Object.assign({}, b.ext, p.ext || {}),
        lang: p.lang || DEVICES[b.device].def, blocks: p.blocks, code: p.code || '', tab: p.textMode ? 'text' : 'blocks' });
      S.targets.push(dev);
      p.cur = dev.id;
    }
    $('projTitle').value = p.title || '나의 프로젝트';
    selectTarget(S.targets.some((t) => t.id === p.cur) ? p.cur : (S.targets.find((t) => t.kind === 'sprite') || S.targets[0]).id);
  }
  function newProject() {
    RT.stopAll();
    RT.penClear();
    const st = newStage(); const sp = newSprite(0, '로봇');
    sp.blocks = SPRITE_SAMPLES.bounce();
    S.targets = [st, sp]; S.vars = []; S.pen = false; S.ad = false; S.cur = '';
    $('projTitle').value = '나의 프로젝트';
    selectTarget(sp.id);
  }
  /* ---------- 자동 저장 (IndexedDB: 수백 MB까지 저장, 안 되면 localStorage) ---------- */
  const IDB = {
    db: null,
    open() {
      if (IDB.db) return Promise.resolve(IDB.db);
      return new Promise((res, rej) => {
        if (!window.indexedDB) { rej(new Error('no idb')); return; }
        const rq = indexedDB.open('maker-coding-studio', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
        rq.onsuccess = () => { IDB.db = rq.result; res(IDB.db); };
        rq.onerror = () => rej(rq.error);
      });
    },
    async get(k) {
      const db = await IDB.open();
      return new Promise((res, rej) => { const rq = db.transaction('kv').objectStore('kv').get(k); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
    },
    async set(k, v) {
      const db = await IDB.open();
      return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
    },
  };
  let saveTimer = null;
  let saveWarned = false;
  let autosaveOn = false;          // 시작할 때 "이어서 하기/새로 시작"을 고르기 전에는 지난 작업을 덮어쓰지 않음
  function autosave() {
    if (!autosaveOn) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const rec = { time: Date.now(), data: projectData() };
      try {
        await IDB.set('autosave', rec);
        saveWarned = false;
        return;
      } catch (e) { /* IndexedDB 안 됨 → localStorage로 */ }
      try {
        localStorage.setItem('mcs.autosave', JSON.stringify(rec.data));
        saveWarned = false;
      } catch (e) {
        // 저장 공간이 꽉 참 → 조용히 넘어가지 않고 알려줌
        if (!saveWarned) {
          saveWarned = true;
          status('⚠ 자동 저장이 되지 않습니다 (브라우저 저장 공간 부족). 파일 → 컴퓨터에 저장하기로 꼭 저장하세요!', 'err');
        }
      }
    }, 600);
  }
  // 지난 작업 가져오기 (IndexedDB → 옛 localStorage 순서)
  async function readAutosave() {
    try {
      const r = await IDB.get('autosave');
      if (r && r.data && r.data.targets) return r;
    } catch (e) { /* 없음 */ }
    try {
      const d = JSON.parse(localStorage.getItem('mcs.autosave') || 'null');
      if (d && d.targets) return { time: 0, data: d };
    } catch (e) { /* 없음 */ }
    return null;
  }
  function download(name, data, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  const safeName = () => ($('projTitle').value || 'project').replace(/[\\/:*?"<>|\s]+/g, '_');
  $('btnSave').addEventListener('click', () => {
    download(safeName() + '_' + stamp() + '.mcs.json', JSON.stringify(projectData()), 'application/json');
    status('프로젝트 파일을 저장했습니다. (스프라이트 · 보드 · 블록 모두)', 'ok');
  });
  $('btnOpen').addEventListener('click', () => $('fileOpen').click());
  $('fileOpen').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      if (/\.(py|ino|txt)$/i.test(f.name)) {
        const t = curTarget();
        if (!isDev(t)) { status('코드 파일은 보드를 고른 다음에 열 수 있습니다.', 'err'); return; }
        if (/\.ino$/i.test(f.name) && DEVICES[t.device].langs.includes('c')) setLang('c');
        cm.setValue(text);
        showTab('text');
      } else loadProject(JSON.parse(text));
      status('"' + f.name + '"을 열었습니다.', 'ok');
    } catch (err) { status('열기 실패: ' + err.message, 'err'); }
  });
  $('btnNew').addEventListener('click', () => {
    if (!window.confirm('새로 만들까요? 지금 작업은 지워집니다. (먼저 저장하기를 하면 안전합니다)')) return;
    newProject();
    status('새 프로젝트를 시작합니다.');
  });
  $('btnDownload').addEventListener('click', () => downloadCode());
  function downloadCode() {
    const t = curTarget();
    if (!isDev(t)) { status('코드 파일은 보드를 고른 다음에 받을 수 있습니다.', 'err'); return; }
    const code = currentCode();
    if (t.lang === 'c') download('sketch.ino', code);
    else download('main.py', code);
    status(t.lang === 'c' ? 'sketch.ino를 받았습니다. 아두이노 IDE에서 열어 업로드하세요.'
      : t.device === 'rpi' ? 'main.py를 받았습니다. 라즈베리 파이에 복사한 뒤 터미널에서 python3 main.py 로 실행하세요.' : 'main.py를 받았습니다.', 'ok');
  }
  $('projTitle').addEventListener('change', autosave);
