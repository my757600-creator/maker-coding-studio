
  /* ==========================================================
   * 2. 도구상자
   *    스프라이트·무대 → 스크래치 3.0 메뉴
   *    보드(micro:bit·마퀸·우노·ESP32·라즈베리 파이) → 메이크코드 메뉴
   * ========================================================== */
  const NUM = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
  const TXT = (t) => ({ shadow: { type: 'sc_text', fields: { TEXT: t } } });
  const STR = (t) => ({ shadow: { type: 'text', fields: { TEXT: t } } });
  const blk = (type, extra) => Object.assign({ kind: 'block', type }, extra || {});
  const cat = (name, colour, contents) => ({ kind: 'category', name, colour, contents });
  const label = (text) => ({ kind: 'label', text });
  const XY = (x, y) => ({ inputs: { X: NUM(x), Y: NUM(y) } });
  const VAR = (name) => ({ block: { type: 'variables_get', fields: { VAR: { name } } } });
  const sprWith = (more) => ({ inputs: Object.assign({ S: VAR('sprite') }, more || {}) });
  const AB = (a, b) => ({ inputs: { A: a, B: b } });

  /* ---------- 확장 기능 고르기 (스크래치 "확장 기능 추가") ---------- */
  // 보드: 추가하면 스프라이트 목록 옆에 보드가 생기고, 보드를 누르면 메이크코드식 블록으로 코딩
  // 보드 그림 (직접 그린 SVG — 우노·ESP32·라즈베리 파이·피코)
  const svgUri = (body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' + body + '</svg>');
  const pins = (x, y, n, dx, dy, c) => { let o = ''; for (let k = 0; k < n; k++) o += '<rect x="' + (x + k * dx) + '" y="' + (y + k * dy) + '" width="4" height="4" rx="1" fill="' + (c || '#e8c15a') + '"/>'; return o; };
  const SVG_UNO = svgUri('<rect x="8" y="22" width="104" height="76" rx="8" fill="#0b7d8c" stroke="#065561" stroke-width="3"/>' +
    '<rect x="2" y="34" width="22" height="20" rx="2" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/><rect x="4" y="66" width="16" height="16" rx="2" fill="#2b2f36"/>' +
    '<rect x="44" y="50" width="46" height="16" rx="2" fill="#1d2127"/>' + pins(48, 54, 10, 4.2, 0, '#8a9099') +
    '<rect x="34" y="26" width="72" height="8" rx="1" fill="#1d2127"/>' + pins(36, 28, 14, 5, 0) + '<rect x="40" y="86" width="64" height="8" rx="1" fill="#1d2127"/>' + pins(42, 88, 12, 5, 0) +
    '<circle cx="100" cy="74" r="4" fill="#2dd36f"/><text x="62" y="82" font-family="Arial" font-weight="700" font-size="11" fill="#fff" text-anchor="middle">UNO</text>');
  const SVG_ESP = svgUri('<rect x="20" y="12" width="80" height="96" rx="8" fill="#26272b" stroke="#111" stroke-width="3"/>' +
    '<rect x="32" y="20" width="56" height="40" rx="3" fill="#c7ccd3" stroke="#8b929c" stroke-width="2"/><text x="60" y="44" font-family="Arial" font-weight="700" font-size="10" fill="#555" text-anchor="middle">ESP32</text>' +
    '<path d="M36 64 h8 v8 h8 v-8 h8 v8 h8 v-8 h8" fill="none" stroke="#e8c15a" stroke-width="3"/>' + pins(14, 20, 14, 0, 6) + pins(102, 20, 14, 0, 6) +
    '<rect x="50" y="96" width="20" height="14" rx="2" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/><circle cx="34" cy="92" r="3.5" fill="#ff4d4d"/><circle cx="86" cy="92" r="3.5" fill="#4da3ff"/>');
  const SVG_RPI = svgUri('<rect x="6" y="20" width="108" height="80" rx="9" fill="#2e8b3e" stroke="#1d5e28" stroke-width="3"/>' +
    '<rect x="16" y="24" width="88" height="10" rx="1" fill="#1d2127"/>' + pins(18, 25, 20, 4.3, 0) + pins(18, 29, 20, 4.3, 0) +
    '<rect x="40" y="46" width="30" height="30" rx="3" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/><rect x="76" y="48" width="18" height="14" rx="2" fill="#1d2127"/>' +
    '<rect x="96" y="44" width="22" height="18" rx="2" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/><rect x="96" y="68" width="22" height="18" rx="2" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/>' +
    '<path d="M22 58 q6 -10 12 0 q-6 14 -12 0z" fill="#c51a4a"/><circle cx="28" cy="52" r="3" fill="#6cc04a"/>');
  const SVG_PICO = svgUri('<rect x="34" y="6" width="52" height="108" rx="6" fill="#2e8b3e" stroke="#1d5e28" stroke-width="3"/>' +
    '<rect x="50" y="0" width="20" height="12" rx="2" fill="#c9ced6" stroke="#7d8591" stroke-width="2"/>' + pins(37, 16, 16, 0, 6, '#e8c15a') + pins(79, 16, 16, 0, 6, '#e8c15a') +
    '<rect x="48" y="50" width="24" height="24" rx="2" fill="#1d2127"/><text x="60" y="65" font-family="Arial" font-weight="700" font-size="7" fill="#ccc" text-anchor="middle">RP2040</text>' +
    '<rect x="52" y="22" width="14" height="10" rx="2" fill="#f2f2f2"/><circle cx="72" cy="26" r="3" fill="#2dd36f"/><text x="60" y="96" font-family="Arial" font-weight="700" font-size="9" fill="#fff" text-anchor="middle">Pico</text>');
  const BOARD_IMG = { microbit: '@@IMG_MICROBIT@@', maqueen: '@@IMG_MAQUEEN@@', uno: SVG_UNO, esp32: SVG_ESP, rpi: SVG_RPI, pico: SVG_PICO };  // assets/*.png (build.py가 넣음)
  const BOARDS = [
    { id: 'microbit', icon: '🟦', name: 'micro:bit', desc: 'LED 화면 · 버튼 · 센서 · 소리 · 라디오 (메이크코드 블록)', colour: '#1E90FF', device: 'microbit', ext: {}, img: BOARD_IMG.microbit },
    { id: 'maqueen', icon: '🚗', name: '마퀸 라이트 V5', desc: 'micro:bit + 마퀸 V5: 모터 · 초음파 · 라인센서 3개 · 헤드라이트', colour: '#0FBC11', device: 'maqueen', ext: { mq5: true }, img: BOARD_IMG.maqueen },
    { id: 'maqueen4', icon: '🚙', name: '마퀸 V4', desc: 'micro:bit + 마퀸 V4: 모터 · 초음파 · 라인센서 2개 · LED', colour: '#008000', device: 'maqueen', ext: { mq4: true }, img: BOARD_IMG.maqueen },
    { id: 'uno', icon: '🔷', name: '아두이노 우노', desc: 'C(아두이노) 코드 · 디지털·아날로그 핀 · 서보', colour: '#00979C', device: 'uno', ext: {}, img: BOARD_IMG.uno },
    { id: 'esp32', icon: '📶', name: 'ESP32', desc: '파이썬(MicroPython) 또는 C · 핀 · PWM · 서보', colour: '#E7352C', device: 'esp32', ext: {}, img: BOARD_IMG.esp32 },
    { id: 'esp32cam', icon: '📷', name: 'ESP32-CAM 마퀸 카메라', desc: '카메라 핫스팟 펌웨어(cam ap)를 블록으로 → sketch.ino · 번호 · 화면 방향 · 마퀸 연결', colour: COL.camera, device: 'esp32cam', ext: {}, img: BOARD_IMG.esp32 },
    { id: 'rpi', icon: '🍓', name: '라즈베리 파이 4/5', desc: '파이썬(gpiozero) · LED · 버튼 · 서보 · 초음파 · 자동차 모터', colour: '#C51A4A', device: 'rpi', ext: {}, img: BOARD_IMG.rpi },
    { id: 'pico', icon: '🍓', name: '라즈베리 파이 피코', desc: '파이썬(MicroPython) · USB로 바로 실행 · 핀 · PWM · 서보', colour: '#A3164B', device: 'pico', ext: {}, img: BOARD_IMG.pico },
  ];
  // 보드 아이콘: 그림이 있으면 그림(micro:bit·마퀸), 없으면 색 상자 + 이모지
  function boardIcon(b, cls) {
    if (b.img) return '<img class="dev-img ' + (cls || '') + '" src="' + b.img + '" alt="' + b.name + '">';
    return '<span class="dev-icon ' + (cls || '') + '" style="background:' + b.colour + '">' + b.icon + '</span>';
  }
  // 기능: micro:bit 보드에 붙이는 블록 묶음, 스프라이트용 펜
  const EXTS = [
    { id: 'pen', icon: '🖊️', name: '펜', desc: '스프라이트가 무대에 그림을 그립니다', colour: '#0FBD8C', for: 'sprite' },
    { id: 'ad', icon: '🧠', name: 'AI 자율주행 (ESP32-CAM)', desc: '마퀸 번호 · 마우스 운전 · 사진 수집 · AI 학습 · 자율주행을 블록으로 (스프라이트)', colour: '#7C4DBF', for: 'sprite' },
    { id: 'cam', icon: '📷', name: 'ESP32-CAM 카메라', desc: '노트북(딥러닝) 명령으로 달리기 · 자율주행 (micro:bit 보드)', colour: COL.camera, for: 'mb' },
    { id: 'face', icon: '🙂', name: 'AI 얼굴 인식', desc: '카메라로 얼굴 위치 · 크기 · 웃음 인식 → micro:bit로 전달', colour: COL.face, for: 'mb' },
    { id: 'hand', icon: '✋', name: 'AI 손 인식', desc: '주먹 · 보 · 가위 · 엄지 등 손 모양, 손가락 개수 → micro:bit로 전달', colour: COL.hand, for: 'mb' },
  ];
  // 블록 이름으로 필요한 기능 찾기 (예제·저장 파일을 열 때 자동으로 켬)
  const EXT_OF = [[/^(ai_face|ev_ai_face$)/, 'face'], [/^(ai_hand|ev_ai_hand$)/, 'hand'], [/^(mq_|ev_line4$)/, 'mq5'], [/^(mq4_|ev_line4$)/, 'mq4'],
    [/^cam_/, 'cam'], [/^pen_/, 'pen'], [/^ad_/, 'ad']];
  const hasMq = () => !!(S.ext.mq5 || S.ext.mq4);

  /* ================= 스프라이트 · 무대 (스크래치) ================= */
  function scOperators() {
    return cat('연산', COL.op, [
      blk('sc_add', AB(NUM(0), NUM(0))), blk('sc_sub', AB(NUM(0), NUM(0))),
      blk('sc_mul', AB(NUM(0), NUM(0))), blk('sc_div', AB(NUM(0), NUM(1))),
      blk('sc_random', AB(NUM(1), NUM(10))),
      blk('sc_gt', AB(TXT(''), TXT('50'))), blk('sc_lt', AB(TXT(''), TXT('50'))), blk('sc_eq', AB(TXT(''), TXT('50'))),
      blk('sc_and'), blk('sc_or'), blk('sc_not'),
      blk('sc_join', AB(TXT('사과'), TXT('바나나'))),
      blk('sc_letter', { inputs: { A: TXT('사과'), N: NUM(1) } }),
      blk('sc_length', { inputs: { A: TXT('사과') } }),
      blk('sc_contains', AB(TXT('사과'), TXT('사'))),
      blk('sc_mod', AB(NUM(0), NUM(1))),
      blk('sc_round', { inputs: { A: NUM(0) } }),
      blk('sc_mathop', { inputs: { A: NUM(0) } }),
    ]);
  }
  function scLists() {
    const L = VAR('리스트');
    return cat('리스트', COL.lists, [
      blk('variables_set', { fields: { VAR: { name: '리스트' } }, inputs: { VALUE: { block: { type: 'lists_create_with', extraState: { itemCount: 0 } } } } }),
      blk('lists_setIndex', { fields: { MODE: 'INSERT', WHERE: 'LAST' }, inputs: { LIST: L, TO: TXT('항목') } }),
      blk('lists_getIndex', { fields: { MODE: 'REMOVE', WHERE: 'FROM_START' }, inputs: { VALUE: L, AT: NUM(1) } }),
      blk('lists_setIndex', { inputs: { LIST: L, AT: NUM(1), TO: TXT('항목') } }),
      blk('lists_getIndex', { inputs: { VALUE: L, AT: NUM(1) } }),
      blk('lists_indexOf', { inputs: { VALUE: L, FIND: TXT('항목') } }),
      blk('lists_length', { inputs: { VALUE: L } }),
      blk('lists_isEmpty', { inputs: { VALUE: L } }),
      blk('lists_create_with', { extraState: { itemCount: 3 } }),
    ]);
  }
  function buildSpriteToolbox(isStage, ext) {
    const cats = [];
    if (!isStage) {
      cats.push(cat('동작', COL.motion, [
        blk('sp_move', { inputs: { N: NUM(10) } }), blk('sp_turn_r', { inputs: { N: NUM(15) } }), blk('sp_turn_l', { inputs: { N: NUM(15) } }),
        blk('sp_goto'), blk('sp_gotoxy', XY(0, 0)), blk('sp_glide', { inputs: { S: NUM(1), X: NUM(0), Y: NUM(0) } }),
        blk('sp_point', { inputs: { D: NUM(90) } }), blk('sp_point_mouse'),
        blk('sp_change_x', { inputs: { N: NUM(10) } }), blk('sp_set_x', { inputs: { N: NUM(0) } }),
        blk('sp_change_y', { inputs: { N: NUM(10) } }), blk('sp_set_y', { inputs: { N: NUM(0) } }),
        blk('sp_bounce'), blk('sp_rotstyle'), blk('sp_x'), blk('sp_y'), blk('sp_dir'),
      ]));
    }
    const looks = [];
    if (!isStage) {
      looks.push(blk('sp_say_secs', { inputs: { T: TXT('안녕!'), S: NUM(2) } }), blk('sp_say', { inputs: { T: TXT('안녕!') } }),
        blk('sp_think_secs', { inputs: { T: TXT('음...'), S: NUM(2) } }), blk('sp_think', { inputs: { T: TXT('음...') } }),
        blk('sp_costume', { inputs: { N: NUM(1) } }), blk('sp_next_costume'));
    }
    looks.push(blk('sp_backdrop', { inputs: { N: NUM(1) } }), blk('sp_next_backdrop'));
    if (!isStage) looks.push(blk('sp_size_change', { inputs: { N: NUM(10) } }), blk('sp_size_set', { inputs: { N: NUM(100) } }));
    looks.push(blk('sp_effect_change', { inputs: { N: NUM(25) } }), blk('sp_effect_set', { inputs: { N: NUM(0) } }), blk('sp_effect_clear'));
    if (!isStage) looks.push(blk('sp_show'), blk('sp_hide'), blk('sp_front'), blk('sp_costume_num'));
    looks.push(blk('sp_backdrop_num'));
    if (!isStage) looks.push(blk('sp_size'));
    cats.push(cat('형태', COL.looks, looks));
    cats.push(cat('소리', COL.sound, [
      blk('sp_sound'), blk('sp_note', { inputs: { S: NUM(0.5) } }), blk('sp_tone', { inputs: { F: NUM(440), S: NUM(0.5) } }),
      blk('sp_stop_sounds'), blk('sp_volume_set', { inputs: { N: NUM(100) } }), blk('sp_volume'),
    ]));
    cats.push(cat('이벤트', COL.event, [
      blk('sp_flag'), blk('sp_key'), blk(isStage ? 'sp_stage_clicked' : 'sp_clicked'),
      blk('sc_when_receive'), blk('sc_broadcast'), blk('sp_broadcast_wait'),
    ]));
    const ctl = [
      blk('sc_wait_sec', { inputs: { SEC: NUM(1) } }), blk('sc_repeat', { inputs: { TIMES: NUM(10) } }), blk('sc_forever'),
      blk('sc_if'), blk('sc_ifelse'), blk('sc_wait_until'), blk('sc_repeat_until'), blk('sc_stop_all'),
    ];
    if (!isStage) ctl.push(blk('sp_clone_start'), blk('sp_clone'), blk('sp_clone_delete'));
    cats.push(cat('제어', COL.control, ctl));
    const sense = [];
    if (!isStage) {
      sense.push(blk('sp_touch_mouse'), blk('sp_touch_sprite'), blk('sp_distance_mouse'));
    }
    sense.push(blk('sp_ask', { inputs: { T: TXT('이름이 뭐니?') } }), blk('sp_answer'), blk('sp_key_pressed'), blk('sp_mouse_down'),
      blk('sp_mouse_x'), blk('sp_mouse_y'));
    if (!isStage) sense.push(blk('sp_drag'));
    sense.push(blk('sc_timer'), blk('sc_timer_reset'));
    cats.push(cat('감지', COL.sensing, sense));
    cats.push(scOperators());
    cats.push({ kind: 'category', name: '변수', colour: COL.vars, custom: 'VARIABLE' });
    cats.push(scLists());
    cats.push({ kind: 'category', name: '내 블록', colour: COL.func, custom: 'PROCEDURE' });
    if (ext.pen) {
      cats.push(cat('펜', '#0FBD8C', [
        blk('pen_clear'), blk('pen_stamp'), blk('pen_down'), blk('pen_up'), blk('pen_color'),
        blk('pen_size_change', { inputs: { N: NUM(1) } }), blk('pen_size_set', { inputs: { N: NUM(1) } }),
      ]));
    }
    if (ext.ad) cats.push(adCategory());
    return { kind: 'categoryToolbox', contents: cats };
  }

  /* ================= 보드 (메이크코드 메뉴) ================= */
  function mkLoops(mb) {
    const c = [
      blk('controls_repeat_ext', { inputs: { TIMES: NUM(4) } }),
      blk('controls_whileUntil', { inputs: { BOOL: { shadow: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } } } }),
      blk('controls_for', { fields: { VAR: { name: 'index' } }, inputs: { FROM: NUM(0), TO: NUM(4), BY: NUM(1) } }),
      blk('controls_forEach', { fields: { VAR: { name: 'value' } } }),
      blk('ev_every', { fields: { MS: 500 } }),
      blk('controls_flow_statements'), blk('controls_flow_statements', { fields: { FLOW: 'CONTINUE' } }),
    ];
    return cat('반복', '#00AA00', c);
  }
  function mkLogic() {
    return cat('논리', '#00A4A6', [
      blk('controls_if'), blk('controls_if', { extraState: { hasElse: true } }),
      blk('logic_compare', { inputs: { A: NUM(0), B: NUM(0) } }), blk('logic_compare', { inputs: { A: STR(''), B: STR('') } }),
      blk('logic_operation'), blk('logic_operation', { fields: { OP: 'OR' } }), blk('logic_negate'),
      blk('logic_boolean'), blk('logic_boolean', { fields: { BOOL: 'FALSE' } }),
    ]);
  }
  function mkMath() {
    return cat('계산', '#9400D3', [
      blk('math_number'),
      blk('math_arithmetic', { inputs: { A: NUM(0), B: NUM(0) } }),
      blk('math_arithmetic', { fields: { OP: 'MINUS' }, inputs: { A: NUM(0), B: NUM(0) } }),
      blk('math_arithmetic', { fields: { OP: 'MULTIPLY' }, inputs: { A: NUM(0), B: NUM(0) } }),
      blk('math_arithmetic', { fields: { OP: 'DIVIDE' }, inputs: { A: NUM(0), B: NUM(1) } }),
      blk('math_modulo', { inputs: { DIVIDEND: NUM(0), DIVISOR: NUM(1) } }),
      blk('mk_minmax', { inputs: { A: NUM(0), B: NUM(0) } }),
      blk('math_single', { fields: { OP: 'ABS' }, inputs: { NUM: NUM(0) } }),
      blk('math_round', { inputs: { NUM: NUM(0) } }),
      blk('math_random_int', { inputs: { FROM: NUM(0), TO: NUM(10) } }),
      blk('mk_random_bool'),
      label('더보기'),
      blk('mk_constrain', { inputs: { V: NUM(0), A: NUM(0), B: NUM(0) } }),
      blk('mk_map', { inputs: { V: NUM(0), A: NUM(0), B: NUM(1023), C: NUM(0), D: NUM(4) } }),
      blk('math_single', { fields: { OP: 'ROOT' }, inputs: { NUM: NUM(0) } }),
      blk('math_trig', { inputs: { NUM: NUM(0) } }),
      blk('mk_angle', { inputs: { V: NUM(90) } }),
      blk('math_constant'),
    ]);
  }
  function mkText() {
    const T = VAR('text');
    return cat('텍스트', '#B8860B', [
      blk('text'), blk('text_join'), blk('text_length', { inputs: { VALUE: STR('Hello') } }),
      blk('text_isEmpty', { inputs: { VALUE: STR('') } }),
      blk('text_indexOf', { inputs: { VALUE: T, FIND: STR('a') } }), blk('text_charAt', { inputs: { VALUE: T } }),
      blk('text_getSubstring', { inputs: { STRING: T } }),
      blk('mk_compare_text', { inputs: { A: STR('a'), B: STR('b') } }), blk('mk_parse_num', { inputs: { S: STR('123') } }),
      blk('mk_to_text', { inputs: { V: NUM(0) } }), blk('mk_char_code', { inputs: { V: STR('A') } }),
      blk('mk_split', { inputs: { S: STR('a,b,c'), D: STR(',') } }),
    ]);
  }
  function mkArrays() {
    const L = VAR('list');
    return cat('배열', '#E65722', [
      blk('variables_set', { fields: { VAR: { name: 'list' } }, inputs: { VALUE: { block: { type: 'lists_create_with', extraState: { itemCount: 3 },
        inputs: { ADD0: NUM(1), ADD1: NUM(2), ADD2: NUM(3) } } } } }),
      blk('lists_create_with', { extraState: { itemCount: 0 } }),
      blk('lists_length', { inputs: { VALUE: L } }),
      blk('lists_getIndex', { inputs: { VALUE: L, AT: NUM(0) } }),
      blk('lists_setIndex', { inputs: { LIST: L, AT: NUM(0) } }),
      blk('lists_setIndex', { fields: { MODE: 'INSERT', WHERE: 'LAST' }, inputs: { LIST: L } }),
      blk('lists_getIndex', { fields: { MODE: 'GET_REMOVE', WHERE: 'LAST' }, inputs: { VALUE: L } }),
      blk('lists_indexOf', { inputs: { VALUE: L } }),
      blk('lists_reverse', { inputs: { LIST: L } }),
      blk('lists_sort'),
    ]);
  }
  const VARS = { kind: 'category', name: '변수', colour: '#DC143C', custom: 'VARIABLE' };
  const FUNCS = { kind: 'category', name: '함수', colour: '#3455DB', custom: 'PROCEDURE' };

  function buildDeviceToolbox(device, ext) {
    const mb = device === 'microbit' || device === 'maqueen';
    const cats = [];
    if (mb) {
      cats.push(cat('기본', '#1E90FF', [
        blk('mb_show_number', { inputs: { N: NUM(0) } }), blk('mb_show_leds'), blk('mb_icon'),
        blk('mb_show', { inputs: { TXT: STR('Hello!') } }), blk('mb_clear'),
        blk('mk_on_start'), blk('mk_forever'), blk('mk_wait', { inputs: { MS: NUM(100) } }), blk('mb_arrow'),
      ]));
      cats.push(cat('입력', '#D400D4', [
        blk('ev_button'), blk('ev_gesture'), blk('ev_pin'), blk('mb_button'), blk('in_gesture_now'),
        blk('in_accel'), blk('in_light'), blk('in_compass'), blk('in_temp'),
        blk('ev_logo'), blk('in_logo_touched'), blk('ev_sound'), blk('in_sound'),
        label('더보기'), blk('in_pin_touched'), blk('in_calibrate'), blk('in_magnetic'), blk('in_rotation'), blk('in_time'),
        blk('in_accel_range'), blk('in_sound_threshold', { inputs: { V: NUM(128) } }),
      ]));
      cats.push(cat('음악', '#E63022', [
        blk('mu_melody'), blk('mu_sound'),
        blk('mu_note', { inputs: { F: { block: { type: 'mu_note_value', fields: { N: NOTE_DEFAULT } } } } }),
        blk('mu_ring', { inputs: { F: { block: { type: 'mu_note_value', fields: { N: NOTE_DEFAULT } } } } }),
        blk('mu_rest'), blk('mu_tone_ms', { inputs: { F: NUM(440), MS: NUM(500) } }), blk('mu_note_value'), blk('mu_beat'),
        blk('mu_stop'), blk('mu_is_playing'),
        label('음량 · 빠르기'), blk('mu_volume_set', { inputs: { V: NUM(128) } }), blk('mu_volume'),
        blk('mu_tempo_change', { inputs: { V: NUM(20) } }), blk('mu_tempo_set', { inputs: { V: NUM(120) } }), blk('mu_tempo'), blk('mu_speaker'),
      ]));
      cats.push(cat('LED', '#5C2D91', [
        blk('led_plot', XY(0, 0)), blk('led_unplot', XY(0, 0)), blk('led_toggle', XY(0, 0)), blk('led_point', XY(0, 0)),
        blk('led_bar', { inputs: { V: NUM(0), MAX: NUM(1023) } }),
        label('더보기'), blk('led_plot_bright', { inputs: { X: NUM(0), Y: NUM(0), B: NUM(255) } }),
        blk('led_bright_set', { inputs: { V: NUM(255) } }), blk('led_bright'), blk('led_enable'),
      ]));
      cats.push(cat('라디오', '#E3008C', [
        blk('rd_send_num', { inputs: { N: NUM(0) } }), blk('rd_send_value', { inputs: { K: STR('name'), N: NUM(0) } }),
        blk('rd_send_str', { inputs: { S: STR('') } }), blk('ev_radio_num'), blk('ev_radio_value'), blk('ev_radio_str'),
        blk('rd_recv'), blk('rd_recv', { fields: { K: 'str' } }), blk('rd_recv', { fields: { K: 'name' } }),
        blk('rd_group', { inputs: { G: NUM(1) } }),
        label('더보기'), blk('rd_power', { inputs: { P: NUM(7) } }), blk('rd_recv', { fields: { K: 'rssi' } }), blk('rd_off'),
      ]));
    } else {
      cats.push(cat('기본', '#1E90FF', [blk('mk_on_start'), blk('mk_forever'), blk('mk_wait', { inputs: { MS: NUM(500) } })]));
      if (device === 'esp32cam') cats.push(camapCategory());
    }
    if (device === 'rpi') {
      cats.push(cat('라즈베리 파이', '#C51A4A', [
        blk('rp_led'), blk('rp_led', { fields: { V: '0' } }), blk('rp_led_pwm', { inputs: { V: NUM(50) } }), blk('rp_button'),
        blk('rp_buzzer'), blk('rp_servo', { inputs: { A: NUM(90) } }), blk('rp_distance'),
        label('자동차 (모터 드라이버)'), blk('rp_robot', { inputs: { SPEED: NUM(50) } }), blk('rp_robot_stop'),
      ]));
    }
    cats.push(mkLoops(mb), mkLogic(), VARS, mkMath(), FUNCS);
    if (device !== 'uno') cats.push(mkArrays());
    cats.push(mkText());
    if (mb) {
      cats.push(cat('게임', '#007A4B', [
        blk('variables_set', { fields: { VAR: { name: 'sprite' } }, inputs: { VALUE: { block: { type: 'gm_create', inputs: { X: NUM(2), Y: NUM(2) } } } } }),
        blk('gm_move', sprWith({ N: NUM(1) })), blk('gm_turn', sprWith({ A: NUM(45) })),
        blk('gm_change', sprWith({ V: NUM(1) })), blk('gm_set', sprWith({ V: NUM(0) })), blk('gm_get', sprWith()),
        blk('gm_touching', sprWith()), blk('gm_on_edge', sprWith()), blk('gm_bounce', sprWith()), blk('gm_delete', sprWith()),
        blk('gm_score_change', { inputs: { V: NUM(1) } }), blk('gm_score_set', { inputs: { V: NUM(0) } }), blk('gm_score'),
        blk('gm_life_set', { inputs: { V: NUM(3) } }), blk('gm_life_change', { inputs: { V: NUM(-1) } }),
        blk('gm_countdown', { inputs: { MS: NUM(10000) } }), blk('gm_over'), blk('gm_is_over'),
      ]));
      cats.push(cat('이미지', '#7600A8', [
        blk('im_show', { inputs: { I: { block: { type: 'im_create' } }, X: NUM(0) } }),
        blk('im_scroll', { inputs: { I: { block: { type: 'im_icon' } }, MS: NUM(200) } }),
        blk('im_create'), blk('im_icon'), blk('im_arrow'),
      ]));
      cats.push(cat('핀', '#B22222', [
        blk('pn_dr'), blk('pn_dw', { inputs: { V: NUM(0) } }), blk('pn_ar'), blk('pn_aw', { inputs: { V: NUM(1023) } }),
        blk('mk_map', { inputs: { V: NUM(0), A: NUM(0), B: NUM(1023), C: NUM(0), D: NUM(4) } }),
        label('더보기'), blk('pn_period', { inputs: { US: NUM(20000) } }), blk('pn_pulse'),
        blk('pn_servo', { inputs: { A: NUM(180) } }), blk('pn_servo_pulse', { inputs: { US: NUM(1500) } }), blk('pn_pull'),
      ]));
      cats.push(cat('시리얼', '#002050', [
        blk('sr_line', { inputs: { S: STR('') } }), blk('sr_num', { inputs: { N: NUM(0) } }),
        blk('sr_value', { inputs: { K: STR('x'), N: NUM(0) } }), blk('sr_str', { inputs: { S: STR('') } }),
        blk('sr_array', { inputs: { L: VAR('list') } }), blk('ev_serial'), blk('sr_data'), blk('sr_read_line'),
        label('더보기'), blk('sr_redirect', { fields: { TX: '0', RX: '1' } }), blk('sr_usb'),
      ]));
      cats.push(cat('고급', '#333333', [
        blk('ct_wait_us', { inputs: { US: NUM(4) } }), blk('ct_millis'), blk('ct_reset'),
        blk('ct_raise', { inputs: { SRC: NUM(1), V: NUM(1) } }), blk('ev_event'), blk('ct_event_value'),
        blk('ct_panic', { inputs: { N: NUM(0) } }), blk('ct_device_serial'),
      ]));
    } else {
      const pinDefault = device === 'uno' ? 13 : device === 'pico' ? 25 : device === 'rpi' ? 17 : 2;
      cats.push(cat('핀', '#B22222', [
        blk('mk_digital_write', { inputs: { PIN: NUM(pinDefault) } }),
        blk('mk_digital_read', { inputs: { PIN: NUM(device === 'uno' ? 2 : device === 'rpi' ? 2 : 4) } }),
        blk('mk_analog_read', { inputs: { PIN: NUM(device === 'esp32' ? 34 : device === 'pico' ? 26 : 0) } }),
        blk('mk_pwm_write', { inputs: { PIN: NUM(device === 'uno' ? 9 : pinDefault), V: NUM(128) } }),
        blk('mk_servo', { fields: { PIN: device === 'uno' ? 9 : device === 'pico' ? 15 : device === 'rpi' ? 12 : 13 }, inputs: { A: NUM(90) } }),
        blk('mk_map', { inputs: { V: NUM(512), A: NUM(0), B: NUM(1023), C: NUM(0), D: NUM(255) } }),
      ]));
      cats.push(cat('시리얼', '#002050', [blk('mk_print', { inputs: { TXT: STR('안녕') } })]));
    }
    // 마퀸 · 카메라 · AI
    if (device === 'maqueen' && ext.mq5) {
      cats.push(cat('마퀸 V5', '#0FBC11', [
        blk('mq_move', { inputs: { SPEED: NUM(100) } }), blk('mq_move_sec', { inputs: { SPEED: NUM(100), SEC: NUM(1) } }),
        blk('mq_motor', { inputs: { SPEED: NUM(100) } }), blk('mq_drive', { inputs: { L: NUM(100), R: NUM(100) } }), blk('mq_stop'),
        blk('mq_distance'), blk('mq_line'), blk('mq_line_value'), blk('mq_line_state'), blk('mq_patrol'),
        label('헤드라이트'), blk('mq_headlight'), blk('mq_rgb_off'), blk('mq_blink', { inputs: { N: NUM(3) } }), blk('mq_gradient'),
        label('기타'), blk('mq_servo', { inputs: { A: NUM(90) } }), blk('mq_light'), blk('mq_battery'), blk('mq_version'), blk('mq_init'),
      ]));
    }
    if (device === 'maqueen' && ext.mq4) {
      cats.push(cat('마퀸 V4', '#008000', [
        blk('mq4_motor', { inputs: { SPEED: NUM(100) } }), blk('mq4_stop'), blk('mq_distance'),
        blk('mq4_line'), blk('ev_line4'), blk('mq4_led'), blk('mq4_servo', { inputs: { A: NUM(90) } }),
        label('IR 리모컨은 파이썬(MicroPython)에서 쓸 수 없습니다'),
      ]));
    }
    if (mb && ext.cam) {
      const camBlocks = [blk('cam_begin')];
      if (device === 'maqueen') camBlocks.push(blk('cam_drive'));
      camBlocks.push(blk('cam_has'), blk('cam_value'), blk('cam_text'));
      cats.push(cat('카메라', COL.camera, camBlocks));
    }
    if (mb && ext.face) {
      cats.push(cat('얼굴 인식', COL.face, [label('보드 도구 → 🤖 AI에서 "AI 시작"'),
        blk('ev_ai_face'), blk('ai_face_seen'), blk('ai_face_val'), blk('ai_face_val', { fields: { K: 'fs' } }), blk('ai_face_smile'), blk('ai_face_smile_val')]));
    }
    if (mb && ext.hand) {
      cats.push(cat('손 인식', COL.hand, [label('보드 도구 → 🤖 AI에서 "AI 시작"'),
        blk('ev_ai_hand'), blk('ai_hand_seen'), blk('ai_hand_is'), blk('ai_hand_val'), blk('ai_hand_val', { fields: { K: 'hx' } }), blk('ai_hand_name')]));
    }
    return { kind: 'categoryToolbox', contents: cats };
  }
