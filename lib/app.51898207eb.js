/* ==========================================================
 * 메이커 코딩 스튜디오 v0.6 (스크래치 화면 + 보드 확장)
 * 블록 코딩 → 파이썬(MicroPython) / C(아두이노) 자동 변환
 * 보드: micro:bit, 마퀸 V4·V5(micro:bit), ESP32, 아두이노 우노
 * 업로드: Web Serial (크롬·엣지) → MicroPython raw REPL로 main.py 저장
 * ========================================================== */
(function () {
  'use strict';

  const APP = { name: '메이커 코딩 스튜디오', version: '0.9.0', fileTag: 'maker-coding-studio' };

  const DEVICES = {
    microbit: { label: 'micro:bit', langs: ['py'], def: 'py' },
    maqueen: { label: 'micro:bit + 마퀸', langs: ['py'], def: 'py' },
    esp32: { label: 'ESP32', langs: ['py', 'c'], def: 'py' },
    esp32cam: { label: 'ESP32-CAM 마퀸 카메라', langs: ['c'], def: 'c' },
    uno: { label: '아두이노 우노', langs: ['c'], def: 'c' },
    rpi: { label: '라즈베리 파이 4/5', langs: ['py'], def: 'py' },
    pico: { label: '라즈베리 파이 피코', langs: ['py'], def: 'py' },
    sprite: { label: '스프라이트', langs: ['py'], def: 'py' },
  };

  const S = {
    device: 'maqueen', lang: 'py', textMode: false,
    port: null, reader: null, rx: '', quiet: false, busy: false,
    sampleJson: '',
    board: 'microbit',
    targets: [], cur: '', vars: [], pen: false, tabSprite: 'blocks',
    // 확장 기능 (micro:bit 보드에서 추가하는 블록 묶음)
    ext: { mq5: true, mq4: false, cam: true, face: false, hand: false, radio: false, game: false, image: false, adv: false },
  };

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isMicrobit = () => S.device === 'microbit' || S.device === 'maqueen';
  const isInt = (s) => /^-?\d+$/.test(String(s).trim());
  const isNum = (s) => /^-?\d+(\.\d+)?$/.test(String(s).trim());

  // 스크래치 3.0 색
  const COL = {
    motion: '#4C97FF', looks: '#9966FF', sound: '#CF63CF', event: '#FFBF00', control: '#FFAB19',
    sensing: '#5CB1D6', op: '#59C059', vars: '#FF8C1A', lists: '#FF661A', func: '#FF6680',
    pins: '#0FBD8C', radio: '#E6508C', serial: '#4C6680', game: '#2EA67A', images: '#8A55D7',
    advanced: '#5A6B85', mq4: '#3D7FE0', camera: '#7C4DBF', face: '#0FA3B1', hand: '#E8743B',
  };
  // 옛 이름 호환
  Object.assign(COL, { basic: COL.looks, input: COL.sensing, music: COL.sound, led: COL.looks, loops: COL.control,
    logic: COL.op, math: COL.op, text: COL.op, arrays: COL.lists, mq5: COL.motion, start: COL.event });

  // micro:bit 전용 / 마퀸 전용 블록 (다른 보드에서는 경고)
  const MB_ONLY = ['mb_', 'in_', 'cam_', 'ai_', 'ev_ai_', 'led_', 'rd_', 'mu_', 'im_', 'gm_', 'pn_', 'sr_', 'ct_', 'ev_button', 'ev_gesture', 'ev_pin',
    'ev_logo', 'ev_sound', 'ev_radio', 'ev_serial', 'ev_event'];
  const MQ_ONLY = ['mq_', 'mq4_', 'ev_line4', 'cam_drive'];
  const blockBoard = (type) => (MQ_ONLY.some((p) => type.startsWith(p)) ? 'maqueen'
    : MB_ONLY.some((p) => type.startsWith(p)) ? 'microbit' : 'all');

  /* ==========================================================
   * 1. 블록 정의 (스크래치 3.0 모양·말투)
   * ========================================================== */
  const dd = (name, options) => ({ type: 'field_dropdown', name, options });
  const iv = (name, check) => (check ? { type: 'input_value', name, check } : { type: 'input_value', name });
  const st = (name) => ({ type: 'input_statement', name });
  const dummy = () => ({ type: 'input_dummy' });
  const DEFS = [];
  // kind: 's' 명령 블록, 'n' 숫자, 'b' 참/거짓, 't' 글자, 'a' 아무 값, 'img' 이미지, 'spr' 스프라이트
  function def(type, colour, msg, args, kind, tip, extra) {
    const d = { type, message0: msg, args0: args || [], colour, tooltip: tip || '', inputsInline: true };
    if (kind === 's') { d.previousStatement = null; d.nextStatement = null; }
    else if (kind === 'n') d.output = 'Number';
    else if (kind === 'b') d.output = 'Boolean';
    else if (kind === 't') d.output = 'String';
    else if (kind === 'img') d.output = 'Image';
    else if (kind === 'spr') d.output = 'Sprite';
    else if (kind === 'a') d.output = null;
    Object.assign(d, extra || {});
    if ('nextStatement' in d && d.nextStatement === undefined) delete d.nextStatement;
    DEFS.push(d);
  }
  // 이벤트(모자) 블록: 스크래치처럼 위가 둥근 모자 모양
  function hat(type, colour, msg, args, tip) {
    DEFS.push({ type, message0: msg, args0: args || [], message1: '%1', args1: [st('DO')],
      colour: colour || COL.event, style: { hat: 'cap' }, tooltip: tip || '', inputsInline: true });
  }
  // 5×5 LED 체크박스 (LED 보이기, 이미지 만들기)
  function ledGridArgs(title) {
    let msg = title + ' %1';
    const args = [dummy()];
    let n = 2;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) { msg += ' %' + n++; args.push({ type: 'field_checkbox', name: 'L' + r + c, checked: false }); }
      msg += ' %' + n++;
      args.push(dummy());
    }
    return { msg, args };
  }

  /* ---------- 공용 옵션 ---------- */
  const ICONS = [
    ['하트', 'HEART'], ['작은 하트', 'HEART_SMALL'], ['웃음', 'HAPPY'], ['미소', 'SMILE'], ['슬픔', 'SAD'], ['혼란', 'CONFUSED'],
    ['화남', 'ANGRY'], ['잠', 'ASLEEP'], ['놀람', 'SURPRISED'], ['장난', 'SILLY'], ['멋짐', 'FABULOUS'], ['그저 그럼', 'MEH'],
    ['체크', 'YES'], ['엑스', 'NO'], ['삼각형', 'TRIANGLE'], ['왼쪽 삼각형', 'TRIANGLE_LEFT'], ['체스판', 'CHESSBOARD'],
    ['다이아몬드', 'DIAMOND'], ['작은 다이아몬드', 'DIAMOND_SMALL'], ['네모', 'SQUARE'], ['작은 네모', 'SQUARE_SMALL'],
    ['토끼', 'RABBIT'], ['소', 'COW'], ['4분음표', 'MUSIC_CROTCHET'], ['8분음표', 'MUSIC_QUAVER'], ['8분음표 2개', 'MUSIC_QUAVERS'],
    ['쇠스랑', 'PITCHFORK'], ['트리', 'XMAS'], ['팩맨', 'PACMAN'], ['과녁', 'TARGET'], ['티셔츠', 'TSHIRT'], ['롤러스케이트', 'ROLLERSKATE'],
    ['오리', 'DUCK'], ['집', 'HOUSE'], ['거북이', 'TORTOISE'], ['나비', 'BUTTERFLY'], ['사람', 'STICKFIGURE'], ['유령', 'GHOST'],
    ['칼', 'SWORD'], ['기린', 'GIRAFFE'], ['해골', 'SKULL'], ['우산', 'UMBRELLA'], ['뱀', 'SNAKE'],
  ];
  const ARROWS = [['북 ↑', 'ARROW_N'], ['북동 ↗', 'ARROW_NE'], ['동 →', 'ARROW_E'], ['남동 ↘', 'ARROW_SE'], ['남 ↓', 'ARROW_S'],
    ['남서 ↙', 'ARROW_SW'], ['서 ←', 'ARROW_W'], ['북서 ↖', 'ARROW_NW']];
  const MQ_COLORS = [['빨강', '1'], ['초록', '2'], ['노랑', '3'], ['파랑', '4'], ['보라', '5'], ['청록', '6'], ['흰색', '7'], ['끄기', '8']];
  const PINS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '19', '20'].map((p) => ['P' + p, p]);
  const PINS_A = ['0', '1', '2', '3', '4', '10'].map((p) => ['P' + p, p]);
  const PINS_T = [['P0', '0'], ['P1', '1'], ['P2', '2']];
  const GESTURES = [['흔들림', 'shake'], ['로고 위로', 'up'], ['로고 아래로', 'down'], ['왼쪽 기울임', 'left'], ['오른쪽 기울임', 'right'],
    ['화면 위로', 'face up'], ['화면 아래로', 'face down'], ['떨어짐', 'freefall'], ['3g 충격', '3g'], ['6g 충격', '6g'], ['8g 충격', '8g']];
  const MELODIES = [['다다다둠', 'DADADADUM'], ['엔터테이너', 'ENTERTAINER'], ['프렐류드', 'PRELUDE'], ['환희의 송가', 'ODE'],
    ['냥캣', 'NYAN'], ['벨소리', 'RINGTONE'], ['펑크', 'FUNK'], ['블루스', 'BLUES'], ['생일 축하', 'BIRTHDAY'], ['결혼 행진곡', 'WEDDING'],
    ['장송곡', 'FUNERAL'], ['펀치라인', 'PUNCHLINE'], ['파이썬', 'PYTHON'], ['악당', 'BADDY'], ['추격', 'CHASE'], ['딩동', 'BA_DING'],
    ['와와와와', 'WAWAWAWAA'], ['점프 업', 'JUMP_UP'], ['점프 다운', 'JUMP_DOWN'], ['전원 켜짐', 'POWER_UP'], ['전원 꺼짐', 'POWER_DOWN']];
  const SOUNDS = [['킥킥', 'GIGGLE'], ['행복', 'HAPPY'], ['안녕', 'HELLO'], ['신비', 'MYSTERIOUS'], ['슬픔', 'SAD'], ['미끄럼', 'SLIDE'],
    ['솟아오름', 'SOARING'], ['스프링', 'SPRING'], ['반짝반짝', 'TWINKLE'], ['하품', 'YAWN']];
  const NOTES = (() => {
    const ko = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'];
    const en = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const out = [];
    for (let o = 3; o <= 5; o++) {
      for (let i = 0; i < 12; i++) {
        const midi = 12 * (o + 1) + i;
        out.push([ko[i] + o + ' (' + en[i] + o + ')', String(Math.round(440 * Math.pow(2, (midi - 69) / 12)))]);
      }
    }
    return out;
  })();
  const NOTE_DEFAULT = '262';
  const BEATS = [['1 박자', '1'], ['1/2 박자', '0.5'], ['1/4 박자', '0.25'], ['1/8 박자', '0.125'], ['1/16 박자', '0.0625'], ['2 박자', '2'], ['4 박자', '4']];
  const SIDE3 = [['양쪽', 'B'], ['왼쪽', '11'], ['오른쪽', '12']];
  const GRADE5 = [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];

  /* ---------- 스크래치식 빈칸 (글자) ---------- */
  DEFS.push({ type: 'sc_text', message0: '%1', args0: [{ type: 'field_input', name: 'TEXT', text: '' }], output: null, colour: '#FFFFFF', tooltip: '' });

  /* ==================== 이벤트 ==================== */
  hat('mk_on_start', COL.event, '시작하면', [], '보드가 켜지면 한 번 실행합니다.');
  hat('mk_forever', COL.event, '무한반복 실행', [], '안쪽 블록을 계속 반복합니다.');
  DEFS.push({ type: 'mk_program', message0: '▶ 프로그램 시작 (예전 방식)', message1: '처음 한 번 %1', args1: [st('SETUP')],
    message2: '계속 반복 %1', args2: [st('LOOP')], colour: COL.event, style: { hat: 'cap' },
    tooltip: '예전 버전에서 만든 프로그램과 호환용 블록입니다.' });
  hat('ev_button', COL.event, '%1 버튼을 눌렀을 때', [dd('BTN', [['A', 'A'], ['B', 'B'], ['A+B', 'AB']])]);
  hat('ev_gesture', COL.event, '%1 을(를) 감지했을 때', [dd('G', GESTURES)], '움직임(제스처)을 감지하면 실행합니다.');
  hat('ev_pin', COL.event, '핀 %1 을(를) %2 때', [dd('PIN', PINS_T), dd('E', [['터치되면', 'D'], ['터치가 끝나면', 'U']])]);
  hat('ev_logo', COL.event, '로고를 %1 때', [dd('E', [['터치되면', 'D'], ['터치가 끝나면', 'U']])], 'micro:bit V2 금색 로고');
  hat('ev_sound', COL.event, '%1 소리가 났을 때', [dd('E', [['큰', 'LOUD'], ['작은', 'QUIET']])], 'micro:bit V2 마이크');
  hat('sc_every', COL.event, '%1 초마다', [{ type: 'field_number', name: 'SEC', value: 1, min: 0.01, precision: 0.01 }], '정해진 시간마다 실행합니다.');
  hat('ev_every', COL.event, '%1 밀리초마다', [{ type: 'field_number', name: 'MS', value: 500, min: 1, precision: 1 }]);
  hat('sc_when_receive', COL.event, '%1 신호를 받았을 때', [{ type: 'field_input', name: 'MSG', text: '메시지1' }]);
  def('sc_broadcast', COL.event, '%1 신호 보내기', [{ type: 'field_input', name: 'MSG', text: '메시지1' }], 's', '같은 이름의 "신호를 받았을 때" 블록을 실행합니다.');

  /* ==================== 제어 ==================== */
  def('sc_wait_sec', COL.control, '%1 초 기다리기', [iv('SEC', 'Number')], 's');
  DEFS.push({ type: 'sc_repeat', message0: '%1 번 반복하기', args0: [iv('TIMES', 'Number')], message1: '%1', args1: [st('DO')],
    previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  DEFS.push({ type: 'sc_forever', message0: '무한 반복하기', message1: '%1', args1: [st('DO')],
    previousStatement: null, colour: COL.control, tooltip: '안쪽 블록을 계속 반복합니다. (아래에 블록을 붙일 수 없습니다)' });
  DEFS.push({ type: 'sc_if', message0: '만약 %1 (이)라면', args0: [iv('COND', 'Boolean')], message1: '%1', args1: [st('DO')],
    previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  DEFS.push({ type: 'sc_ifelse', message0: '만약 %1 (이)라면', args0: [iv('COND', 'Boolean')], message1: '%1', args1: [st('DO')],
    message2: '아니면', message3: '%1', args3: [st('ELSE')], previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  def('sc_wait_until', COL.control, '%1 까지 기다리기', [iv('COND', 'Boolean')], 's');
  DEFS.push({ type: 'sc_repeat_until', message0: '%1 까지 반복하기', args0: [iv('COND', 'Boolean')], message1: '%1', args1: [st('DO')],
    previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  DEFS.push({ type: 'sc_while', message0: '%1 동안 반복하기', args0: [iv('COND', 'Boolean')], message1: '%1', args1: [st('DO')],
    previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  DEFS.push({ type: 'sc_for', message0: '%1 을(를) %2 부터 %3 까지 바꾸며 반복하기', args0: [{ type: 'field_variable', variable: 'i', name: 'VAR' },
    iv('FROM', 'Number'), iv('TO', 'Number')], message1: '%1', args1: [st('DO')],
    previousStatement: null, nextStatement: null, colour: COL.control, inputsInline: true });
  def('sc_break', COL.control, '반복 멈추기', [], 's', '가장 가까운 반복을 끝냅니다.', { nextStatement: undefined });
  def('sc_stop_all', COL.control, '모두 멈추기', [], 's', '프로그램을 멈춥니다. (마퀸은 바퀴도 멈춤)', { nextStatement: undefined });
  def('mk_wait', COL.control, '%1 밀리초 기다리기', [iv('MS', 'Number')], 's', '1000 밀리초 = 1초');
  def('mk_wait_until', COL.control, '%1 까지 기다리기', [iv('C', 'Boolean')], 's');

  /* ==================== 감지 ==================== */
  def('mb_button', COL.sensing, '%1 버튼을 눌렀는가?', [dd('BTN', [['A', 'A'], ['B', 'B'], ['A+B', 'AB']])], 'b');
  def('in_gesture_now', COL.sensing, '%1 상태인가?', [dd('G', GESTURES)], 'b');
  def('in_pin_touched', COL.sensing, '핀 %1 을(를) 터치했는가?', [dd('PIN', PINS_T)], 'b');
  def('in_logo_touched', COL.sensing, '로고를 터치했는가?', [], 'b', 'micro:bit V2');
  def('in_accel', COL.sensing, '가속도 %1 (mg)', [dd('A', [['x', 'x'], ['y', 'y'], ['z', 'z'], ['세기', 's']])], 'n');
  def('in_rotation', COL.sensing, '기울기 %1 (°)', [dd('R', [['앞뒤(피치)', 'pitch'], ['좌우(롤)', 'roll']])], 'n');
  def('in_light', COL.sensing, '밝기', [], 'n', '0~255');
  def('in_temp', COL.sensing, '온도 (°C)', [], 'n');
  def('in_sound', COL.sensing, '소리 크기', [], 'n', '0~255 (micro:bit V2)');
  def('in_compass', COL.sensing, '나침반 방향 (°)', [], 'n', '0~359. 처음 쓸 때 보정 놀이가 시작됩니다.');
  def('in_magnetic', COL.sensing, '자기장 %1 (µT)', [dd('A', [['x', 'x'], ['y', 'y'], ['z', 'z'], ['세기', 's']])], 'n');
  def('sc_timer', COL.sensing, '타이머', [], 'n', '초 단위');
  def('sc_timer_reset', COL.sensing, '타이머 초기화', [], 's');
  def('in_time', COL.sensing, '켜진 뒤 지난 시간 %1', [dd('U', [['(ms)', 'ms'], ['(µs)', 'us']])], 'n');
  def('in_calibrate', COL.sensing, '나침반 보정하기', [], 's', '화면의 점을 모두 채울 때까지 micro:bit를 기울입니다.');
  def('in_accel_range', COL.sensing, '가속도 범위를 %1 (으)로 정하기', [dd('R', [['2g', '2'], ['4g', '4'], ['8g', '8']])], 's');
  def('in_sound_threshold', COL.sensing, '%1 소리 기준을 %2 (으)로 정하기', [dd('E', [['큰', 'LOUD'], ['작은', 'QUIET']]), iv('V', 'Number')], 's', '0~255');
  def('mb_sensor', COL.sensing, '%1', [dd('S', [['온도 (°C)', 'temp'], ['밝기 (0~255)', 'light'], ['기울기 X', 'ax'],
    ['기울기 Y', 'ay'], ['기울기 Z', 'az'], ['소리 크기 (V2)', 'sound']])], 'n');

  /* ==================== 연산 ==================== */
  def('sc_add', COL.op, '%1 + %2', [iv('A'), iv('B')], 'n');
  def('sc_sub', COL.op, '%1 - %2', [iv('A'), iv('B')], 'n');
  def('sc_mul', COL.op, '%1 * %2', [iv('A'), iv('B')], 'n');
  def('sc_div', COL.op, '%1 / %2', [iv('A'), iv('B')], 'n');
  def('sc_random', COL.op, '%1 부터 %2 사이의 난수', [iv('A'), iv('B')], 'n');
  def('sc_gt', COL.op, '%1 > %2', [iv('A'), iv('B')], 'b');
  def('sc_lt', COL.op, '%1 < %2', [iv('A'), iv('B')], 'b');
  def('sc_eq', COL.op, '%1 = %2', [iv('A'), iv('B')], 'b');
  def('sc_and', COL.op, '%1 그리고 %2', [iv('A', 'Boolean'), iv('B', 'Boolean')], 'b');
  def('sc_or', COL.op, '%1 또는 %2', [iv('A', 'Boolean'), iv('B', 'Boolean')], 'b');
  def('sc_not', COL.op, '%1 이(가) 아니다', [iv('A', 'Boolean')], 'b');
  def('sc_join', COL.op, '%1 와(과) %2 결합하기', [iv('A'), iv('B')], 't');
  def('sc_letter', COL.op, '%1 의 %2 번째 글자', [iv('A'), iv('N')], 't');
  def('sc_length', COL.op, '%1 의 길이', [iv('A')], 'n');
  def('sc_contains', COL.op, '%1 이(가) %2 을(를) 포함하는가?', [iv('A'), iv('B')], 'b');
  def('sc_mod', COL.op, '%1 나누기 %2 의 나머지', [iv('A'), iv('B')], 'n');
  def('sc_round', COL.op, '%1 의 반올림', [iv('A')], 'n');
  def('sc_mathop', COL.op, '%1 ( %2 )', [dd('OP', [['절댓값', 'abs'], ['버림', 'floor'], ['올림', 'ceiling'], ['제곱근', 'sqrt'],
    ['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan'], ['asin', 'asin'], ['acos', 'acos'], ['atan', 'atan'], ['ln', 'ln'], ['log', 'log'],
    ['e ^', 'e ^'], ['10 ^', '10 ^']]), iv('A')], 'n');
  def('mk_map', COL.op, '%1 을(를) %2 ~ %3 에서 %4 ~ %5 (으)로 바꾼 값', [iv('V', 'Number'), iv('A', 'Number'), iv('B', 'Number'), iv('C', 'Number'), iv('D', 'Number')], 'n');
  def('mk_constrain', COL.op, '%1 을(를) %2 ~ %3 (으)로 제한한 값', [iv('V', 'Number'), iv('A', 'Number'), iv('B', 'Number')], 'n');
  def('mk_minmax', COL.op, '%1 ( %2 , %3 )', [dd('OP', [['작은 값', 'min'], ['큰 값', 'max']]), iv('A', 'Number'), iv('B', 'Number')], 'n');
  def('mk_random_bool', COL.op, '참 또는 거짓 중 무작위', [], 'b');
  def('mk_parse_num', COL.op, '%1 을(를) 숫자로', [iv('S')], 'n');
  def('mk_to_text', COL.op, '%1 을(를) 글자로', [iv('V')], 't');
  def('mk_split', COL.op, '%1 을(를) %2 (으)로 나눈 리스트', [iv('S'), iv('D')], 'a');
  def('mk_angle', COL.op, '%1 %2', [dd('OP', [['도 → 라디안', 'rad'], ['라디안 → 도', 'deg']]), iv('V', 'Number')], 'n');
  def('mk_int_div', COL.op, '%1 ÷ %2 의 몫', [iv('A', 'Number'), iv('B', 'Number')], 'n');
  def('mk_case', COL.op, '%1 을(를) %2', [iv('S'), dd('OP', [['대문자로', 'upper'], ['소문자로', 'lower']])], 't');
  def('mk_compare_text', COL.op, '%1 와(과) %2 비교 (같으면 0)', [iv('A'), iv('B')], 'n');
  def('mk_char_code', COL.op, '%1 %2', [dd('OP', [['글자 → 코드', 'ord'], ['코드 → 글자', 'chr']]), iv('V')], 'a');

  /* ==================== 형태 (LED 화면) ==================== */
  (() => { const g = ledGridArgs('LED'); g.msg += ' 보이기'; def('mb_show_leds', COL.looks, g.msg, g.args, 's', '체크한 칸의 LED를 켭니다.', { inputsInline: false }); })();
  def('mb_icon', COL.looks, '%1 아이콘 보이기', [dd('ICON', ICONS)], 's');
  def('mb_show', COL.looks, '%1 말하기', [iv('TXT')], 's', '글자를 LED 화면에 흘려서 보여줍니다.');
  def('mb_show_number', COL.looks, '숫자 %1 보이기', [iv('N')], 's');
  def('mb_arrow', COL.looks, '%1 화살표 보이기', [dd('A', ARROWS)], 's');
  def('mb_clear', COL.looks, '화면 지우기', [], 's');
  def('led_plot', COL.looks, 'x %1 y %2 켜기', [iv('X', 'Number'), iv('Y', 'Number')], 's', 'x, y는 0~4');
  def('led_unplot', COL.looks, 'x %1 y %2 끄기', [iv('X', 'Number'), iv('Y', 'Number')], 's');
  def('led_toggle', COL.looks, 'x %1 y %2 반전하기', [iv('X', 'Number'), iv('Y', 'Number')], 's');
  def('led_point', COL.looks, 'x %1 y %2 가 켜져 있는가?', [iv('X', 'Number'), iv('Y', 'Number')], 'b');
  def('led_plot_bright', COL.looks, 'x %1 y %2 를 밝기 %3 (으)로 켜기', [iv('X', 'Number'), iv('Y', 'Number'), iv('B', 'Number')], 's', '밝기 0~255');
  def('led_bar', COL.looks, '막대 그래프 보이기 값 %1 최대 %2', [iv('V', 'Number'), iv('MAX', 'Number')], 's');
  def('led_bright_set', COL.looks, '밝기를 %1 (으)로 정하기', [iv('V', 'Number')], 's', '0~255. 다음에 켜는 점부터 적용됩니다.');
  def('led_bright', COL.looks, '밝기 값', [], 'n');
  def('led_enable', COL.looks, 'LED 화면 %1', [dd('S', [['켜기', 'on'], ['끄기', 'off']])], 's', '끄면 P3·P4·P6·P7·P9·P10 핀을 다른 용도로 쓸 수 있습니다.');
  def('mb_plot', COL.looks, 'LED x %1 y %2 %3', [iv('X', 'Number'), iv('Y', 'Number'), dd('B', [['켜기', '9'], ['끄기', '0']])], 's');

  /* ==================== 소리 ==================== */
  def('mu_melody', COL.sound, '%1 멜로디 %2', [dd('M', MELODIES), dd('W', [['끝까지 재생하기', 'wait'], ['재생하기', 'bg'], ['반복 재생하기', 'loop']])], 's');
  def('mu_sound', COL.sound, '%1 소리 %2', [dd('S', SOUNDS), dd('W', [['끝까지 재생하기', 'wait'], ['재생하기', 'bg']])], 's', 'micro:bit V2');
  def('mu_note', COL.sound, '%1 음을 %2 연주하기', [iv('F', 'Number'), dd('B', BEATS)], 's');
  def('mu_tone_ms', COL.sound, '%1 Hz 소리를 %2 밀리초 내기', [iv('F', 'Number'), iv('MS', 'Number')], 's');
  def('mu_ring', COL.sound, '%1 음을 계속 내기', [iv('F', 'Number')], 's', '"모든 소리 끄기"로 멈춥니다.');
  def('mu_rest', COL.sound, '%1 쉬기', [dd('B', BEATS)], 's');
  def('mu_note_value', COL.sound, '%1', [dd('N', NOTES)], 'n', '음의 높이 (Hz)');
  def('mu_beat', COL.sound, '%1 길이 (ms)', [dd('B', BEATS)], 'n');
  def('mu_stop', COL.sound, '모든 소리 끄기', [], 's');
  def('mu_is_playing', COL.sound, '소리가 나고 있는가?', [], 'b', 'micro:bit V2');
  def('mu_volume_set', COL.sound, '음량을 %1 (으)로 정하기', [iv('V', 'Number')], 's', '0~255 (micro:bit V2)');
  def('mu_volume', COL.sound, '음량', [], 'n');
  def('mu_tempo_change', COL.sound, '빠르기를 %1 만큼 바꾸기', [iv('V', 'Number')], 's');
  def('mu_tempo_set', COL.sound, '빠르기를 %1 (으)로 정하기', [iv('V', 'Number')], 's', 'bpm');
  def('mu_tempo', COL.sound, '빠르기', [], 'n');
  def('mu_speaker', COL.sound, '내장 스피커 %1', [dd('S', [['켜기', 'on'], ['끄기', 'off']])], 's', 'micro:bit V2');

  /* ==================== 라디오 ==================== */
  const RADIO_TIP = '이 앱으로 만든 micro:bit끼리 통신합니다. (메이크코드 프로그램과는 형식이 달라 서로 통하지 않습니다)';
  def('rd_group', COL.radio, '라디오 그룹을 %1 (으)로 정하기', [iv('G', 'Number')], 's', '0~255. 같은 그룹끼리만 통신합니다.');
  def('rd_send_num', COL.radio, '라디오로 수 %1 보내기', [iv('N')], 's', RADIO_TIP);
  def('rd_send_value', COL.radio, '라디오로 이름 %1 값 %2 보내기', [iv('K'), iv('N')], 's', RADIO_TIP);
  def('rd_send_str', COL.radio, '라디오로 글자 %1 보내기', [iv('S')], 's', RADIO_TIP);
  hat('ev_radio_num', COL.radio, '라디오로 수를 받았을 때', [], '받은 수는 "받은 수" 블록으로 씁니다.');
  hat('ev_radio_value', COL.radio, '라디오로 이름·값을 받았을 때', []);
  hat('ev_radio_str', COL.radio, '라디오로 글자를 받았을 때', []);
  def('rd_recv', COL.radio, '%1', [dd('K', [['받은 수', 'num'], ['받은 글자', 'str'], ['받은 이름', 'name'], ['신호 세기 (dBm)', 'rssi']])], 'a');
  def('rd_power', COL.radio, '라디오 세기를 %1 (으)로 정하기', [iv('P', 'Number')], 's', '0~7');
  def('rd_off', COL.radio, '라디오 %1', [dd('S', [['켜기', 'on'], ['끄기', 'off']])], 's');

  /* ==================== 게임 ==================== */
  def('gm_create', COL.game, 'x %1 y %2 에 스프라이트 만들기', [iv('X', 'Number'), iv('Y', 'Number')], 'spr', 'LED 한 칸짜리 게임 캐릭터');
  def('gm_move', COL.game, '%1 을(를) %2 칸 움직이기', [iv('S', 'Sprite'), iv('N', 'Number')], 's', '바라보는 방향으로 이동');
  def('gm_turn', COL.game, '%1 을(를) %2 으로 %3 도 돌기', [iv('S', 'Sprite'), dd('D', [['오른쪽', 'R'], ['왼쪽', 'L']]), iv('A', 'Number')], 's');
  def('gm_change', COL.game, '%1 의 %2 을(를) %3 만큼 바꾸기', [iv('S', 'Sprite'), dd('P', [['x', 'x'], ['y', 'y'], ['방향', 'd'], ['밝기', 'b']]), iv('V', 'Number')], 's');
  def('gm_set', COL.game, '%1 의 %2 을(를) %3 (으)로 정하기', [iv('S', 'Sprite'), dd('P', [['x', 'x'], ['y', 'y'], ['방향', 'd'], ['밝기', 'b']]), iv('V', 'Number')], 's');
  def('gm_get', COL.game, '%1 의 %2', [iv('S', 'Sprite'), dd('P', [['x', 'x'], ['y', 'y'], ['방향', 'd'], ['밝기', 'b']])], 'n');
  def('gm_touching', COL.game, '%1 이(가) %2 에 닿았는가?', [iv('S', 'Sprite'), iv('O', 'Sprite')], 'b');
  def('gm_on_edge', COL.game, '%1 이(가) 벽에 닿았는가?', [iv('S', 'Sprite')], 'b');
  def('gm_bounce', COL.game, '%1 벽에 닿으면 튕기기', [iv('S', 'Sprite')], 's');
  def('gm_delete', COL.game, '%1 지우기', [iv('S', 'Sprite')], 's');
  def('gm_score_change', COL.game, '점수를 %1 만큼 바꾸기', [iv('V', 'Number')], 's');
  def('gm_score_set', COL.game, '점수를 %1 (으)로 정하기', [iv('V', 'Number')], 's');
  def('gm_score', COL.game, '점수', [], 'n');
  def('gm_life_set', COL.game, '생명을 %1 (으)로 정하기', [iv('V', 'Number')], 's');
  def('gm_life_change', COL.game, '생명을 %1 만큼 바꾸기', [iv('V', 'Number')], 's', '0이 되면 게임 오버');
  def('gm_countdown', COL.game, '%1 밀리초 카운트다운 시작하기', [iv('MS', 'Number')], 's', '시간이 끝나면 게임 오버');
  def('gm_over', COL.game, '게임 오버', [], 's');
  def('gm_is_over', COL.game, '게임 오버인가?', [], 'b');

  /* ==================== 이미지 ==================== */
  (() => { const g = ledGridArgs('이미지'); def('im_create', COL.images, g.msg, g.args, 'img', '', { inputsInline: false }); })();
  def('im_icon', COL.images, '%1 아이콘 이미지', [dd('ICON', ICONS)], 'img');
  def('im_arrow', COL.images, '%1 화살표 이미지', [dd('A', ARROWS)], 'img');
  def('im_show', COL.images, '이미지 %1 을(를) x %2 위치에 보이기', [iv('I', 'Image'), iv('X', 'Number')], 's');
  def('im_scroll', COL.images, '이미지 %1 을(를) %2 밀리초 간격으로 흘려 보이기', [iv('I', 'Image'), iv('MS', 'Number')], 's');

  /* ==================== 핀 (micro:bit) ==================== */
  def('pn_dw', COL.pins, '디지털 핀 %1 에 %2 출력하기', [dd('PIN', PINS), iv('V', 'Number')], 's', '0 또는 1');
  def('pn_dr', COL.pins, '디지털 핀 %1 값', [dd('PIN', PINS)], 'n');
  def('pn_aw', COL.pins, '아날로그 핀 %1 에 %2 출력하기', [dd('PIN', PINS), iv('V', 'Number')], 's', '0~1023 (PWM)');
  def('pn_ar', COL.pins, '아날로그 핀 %1 값', [dd('PIN', PINS_A)], 'n', '0~1023');
  def('pn_servo', COL.pins, '서보 핀 %1 을(를) %2 도로 돌리기', [dd('PIN', PINS), iv('A', 'Number')], 's', '0~180');
  def('pn_servo_pulse', COL.pins, '서보 핀 %1 에 %2 µs 펄스 주기', [dd('PIN', PINS), iv('US', 'Number')], 's', '보통 500~2500');
  def('pn_period', COL.pins, '아날로그 핀 %1 주기를 %2 µs 로 정하기', [dd('PIN', PINS), iv('US', 'Number')], 's');
  def('pn_pulse', COL.pins, '핀 %1 의 %2 펄스 길이 (µs)', [dd('PIN', PINS), dd('V', [['HIGH', '1'], ['LOW', '0']])], 'n');
  def('pn_pull', COL.pins, '핀 %1 을(를) 풀 %2 로 정하기', [dd('PIN', PINS), dd('P', [['업', 'PULL_UP'], ['다운', 'PULL_DOWN'], ['없음', 'NO_PULL']])], 's');

  /* ==================== 핀 (ESP32·우노) ==================== */
  def('mk_digital_write', COL.pins, '디지털 핀 %1 에 %2 출력하기', [iv('PIN', 'Number'), dd('VAL', [['HIGH (켜기)', '1'], ['LOW (끄기)', '0']])], 's');
  def('mk_digital_read', COL.pins, '디지털 핀 %1 값', [iv('PIN', 'Number')], 'n', '0 또는 1');
  def('mk_analog_read', COL.pins, '아날로그 핀 %1 값', [iv('PIN', 'Number')], 'n', 'micro:bit·우노 0~1023 / ESP32 0~4095 (우노는 0~5 = A0~A5)');
  def('mk_pwm_write', COL.pins, 'PWM 핀 %1 에 %2 출력하기 (0~255)', [iv('PIN', 'Number'), iv('V', 'Number')], 's');
  def('mk_servo', COL.pins, '서보 핀 %1 을(를) %2 도로 돌리기', [{ type: 'field_number', name: 'PIN', value: 9, min: 0, max: 40, precision: 1 }, iv('A', 'Number')], 's', '0~180도');

  /* ==================== 시리얼 ==================== */
  def('mk_print', COL.serial, '시리얼에 %1 출력하기', [iv('TXT')], 's', '시리얼 모니터에 한 줄 출력합니다.');
  def('sr_line', COL.serial, '시리얼에 %1 한 줄 출력하기', [iv('S')], 's');
  def('sr_num', COL.serial, '시리얼에 수 %1 출력하기', [iv('N')], 's');
  def('sr_value', COL.serial, '시리얼에 이름 %1 값 %2 출력하기', [iv('K'), iv('N')], 's', '"x:12" 형식 (그래프용)');
  def('sr_str', COL.serial, '시리얼에 %1 출력하기 (줄바꿈 없이)', [iv('S')], 's');
  def('sr_array', COL.serial, '시리얼에 리스트 %1 출력하기', [iv('L')], 's', '1,2,3 형식');
  def('sr_read_line', COL.serial, '시리얼에서 한 줄 읽기', [], 't', '한 줄이 들어올 때까지 기다립니다.');
  hat('ev_serial', COL.serial, '시리얼로 데이터를 받았을 때 (구분 %1 )', [dd('D', [['줄바꿈', '\\n'], ['쉼표 ,', ','], ['빈칸', ' '], ['#', '#']])]);
  def('sr_data', COL.serial, '받은 시리얼 데이터', [], 't');
  def('sr_redirect', COL.serial, '시리얼을 TX %1 RX %2 속도 %3 (으)로 바꾸기', [dd('TX', PINS), dd('RX', PINS),
    dd('B', [['115200', '115200'], ['57600', '57600'], ['38400', '38400'], ['19200', '19200'], ['9600', '9600']])], 's',
    '바꾼 뒤에는 USB 통신이 멈춥니다. 다시 업로드할 때 리셋 버튼을 누르세요.');
  def('sr_usb', COL.serial, '시리얼을 USB로 되돌리기', [], 's');

  /* ==================== 고급 ==================== */
  def('ct_wait_us', COL.advanced, '%1 µs 기다리기', [iv('US', 'Number')], 's');
  def('ct_millis', COL.advanced, '켜진 뒤 지난 시간 (ms)', [], 'n');
  def('ct_reset', COL.advanced, '다시 시작하기 (리셋)', [], 's');
  def('ct_panic', COL.advanced, '오류 코드 %1 보이고 멈추기', [iv('N', 'Number')], 's');
  def('ct_raise', COL.advanced, '이벤트 보내기 출처 %1 값 %2', [iv('SRC', 'Number'), iv('V', 'Number')], 's');
  hat('ev_event', COL.advanced, '이벤트 출처 %1 값 %2 을(를) 받았을 때', [{ type: 'field_number', name: 'SRC', value: 1, precision: 1 },
    { type: 'field_number', name: 'V', value: 1, precision: 1 }]);
  def('ct_event_value', COL.advanced, '받은 이벤트 %1', [dd('K', [['값', 'v'], ['출처', 's']])], 'n');
  def('ct_device_serial', COL.advanced, '장치 고유 번호', [], 't');

  /* ==================== 마퀸 V5 (DFRobot pxt-maqueen V5 레지스터) ==================== */
  const MO = COL.motion;
  const DIR4 = [['앞으로', 'F'], ['뒤로', 'B'], ['왼쪽으로 돌기', 'L'], ['오른쪽으로 돌기', 'R']];
  def('mq_move', MO, '%1 속도 %2 (으)로 움직이기', [dd('D', DIR4), iv('SPEED', 'Number')], 's', '속도 0~255');
  def('mq_move_sec', MO, '%1 속도 %2 (으)로 %3 초 움직이기', [dd('D', DIR4), iv('SPEED', 'Number'), iv('SEC', 'Number')], 's', '시간이 지나면 멈춥니다.');
  def('mq_motor', MO, '%1 모터를 %2 속도 %3 (으)로 돌리기', [dd('M', [['양쪽', '2'], ['왼쪽', '0'], ['오른쪽', '1']]), dd('D', [['앞으로', '0'], ['뒤로', '1']]), iv('SPEED', 'Number')], 's', '속도 0~255');
  def('mq_drive', MO, '왼쪽 바퀴 %1 오른쪽 바퀴 %2 (으)로 달리기', [iv('L', 'Number'), iv('R', 'Number')], 's', '-255~255 (음수는 뒤로)');
  def('mq_stop', MO, '%1 모터 멈추기', [dd('M', [['양쪽', '2'], ['왼쪽', '0'], ['오른쪽', '1']])], 's');
  def('mq_servo', MO, '서보 %1 을(를) %2 도로 돌리기', [dd('S', [['S1', '20'], ['S2', '21']]), iv('A', 'Number')], 's');
  def('mq_patrol', MO, '자동 라인 따라가기 %1', [dd('S', [['켜기', '1'], ['끄기', '0']])], 's', '마퀸 V5 보드가 스스로 선을 따라갑니다.');
  def('mq_init', MO, '마퀸 V5 초기화하기', [], 's', '시작할 때 자동으로 들어갑니다. 따로 넣을 필요는 없습니다.');
  // 형태(헤드라이트)
  def('mq_headlight', COL.looks, '%1 헤드라이트를 %2 (으)로 켜기', [dd('SIDE', SIDE3), dd('C', MQ_COLORS)], 's');
  def('mq_rgb_off', COL.looks, '%1 헤드라이트 끄기', [dd('SIDE', SIDE3)], 's');
  def('mq_blink', COL.looks, '%1 헤드라이트 %2 색으로 %3 번 깜빡이기 (빠르기 %4 )', [dd('SIDE', SIDE3), dd('C', MQ_COLORS), iv('N', 'Number'), dd('G', GRADE5)], 's');
  def('mq_gradient', COL.looks, '%1 헤드라이트 색 바꾸며 켜기 (빠르기 %2 )', [dd('SIDE', SIDE3), dd('G', GRADE5)], 's');
  // 감지
  def('mq_distance', COL.sensing, '초음파 거리 (cm)', [], 'n', '측정 실패 시 500 (V4·V5 공용, P1·P2)');
  def('mq_line', COL.sensing, '%1 라인센서가 검은 선 위인가?', [dd('S', [['왼쪽(L)', '1'], ['가운데(M)', '2'], ['오른쪽(R)', '3']])], 'b');
  def('mq_line_value', COL.sensing, '%1 라인센서 값', [dd('S', [['왼쪽(L)', '32'], ['가운데(M)', '34'], ['오른쪽(R)', '36']])], 'n');
  def('mq_line_state', COL.sensing, '라인센서 3개 상태 (0~7)', [], 'n', 'L=4, M=2, R=1 을 더한 값');
  def('mq_light', COL.sensing, '%1 빛 센서 값', [dd('S', [['왼쪽', '41'], ['오른쪽', '43']])], 'n');
  def('mq_battery', COL.sensing, '배터리 잔량 %% (%1)', [dd('T', [['알카라인', '1'], ['리튬(18650)', '0']])], 'n');
  def('mq_version', COL.sensing, '마퀸 제품 정보', [], 't');

  /* ==================== 마퀸 V4 ==================== */
  const MQ4 = COL.mq4;
  def('mq4_motor', MQ4, 'V4 %1 모터를 %2 속도 %3 (으)로 돌리기', [dd('M', [['양쪽', '2'], ['왼쪽', '0'], ['오른쪽', '1']]), dd('D', [['앞으로', '0'], ['뒤로', '1']]), iv('SPEED', 'Number')], 's', '속도 0~255');
  def('mq4_stop', MQ4, 'V4 %1 모터 멈추기', [dd('M', [['양쪽', '2'], ['왼쪽', '0'], ['오른쪽', '1']])], 's');
  def('mq4_led', MQ4, 'V4 %1 LED %2', [dd('L', [['왼쪽(P8)', '8'], ['오른쪽(P12)', '12'], ['양쪽', 'B']]), dd('V', [['켜기', '1'], ['끄기', '0']])], 's');
  def('mq4_line', MQ4, 'V4 %1 라인센서 값', [dd('S', [['왼쪽(P13)', '13'], ['오른쪽(P14)', '14']])], 'n', '0 또는 1');
  hat('ev_line4', MQ4, 'V4 %1 라인센서 값이 %2 이(가) 되었을 때', [dd('S', [['왼쪽(P13)', '13'], ['오른쪽(P14)', '14']]), dd('V', [['1', '1'], ['0', '0']])]);
  def('mq4_servo', MQ4, 'V4 서보 %1 을(를) %2 도로 돌리기', [dd('S', [['S1', '20'], ['S2', '21']]), iv('A', 'Number')], 's');

  /* ==================== ESP32-CAM 카메라 ==================== */
  def('cam_begin', COL.camera, '📷 카메라 연결 시작하기 (신호선 %1 )', [dd('PIN', [['P0', '0'], ['P1', '1'], ['P2', '2']])], 's',
    'ESP32-CAM의 IO13을 이 핀에 연결합니다. P0을 고르면 소리는 micro:bit V2 뒷면 스피커로만 나옵니다 (마퀸 부저 스위치 OFF). 이 블록 뒤로는 USB 시리얼(▶ 실행)이 멈추지만 ⬆ 보드에 저장은 됩니다.');
  def('cam_drive', COL.camera, '📷 노트북 명령대로 바퀴 움직이기', [], 's',
    '노트북(gi.py · ar.py)이 보낸 왼쪽·오른쪽 속도로 움직입니다. 0.5초 동안 명령이 없으면 자동으로 멈춥니다.');
  def('cam_has', COL.camera, '📷 새 명령을 받았는가?', [], 'b');
  def('cam_value', COL.camera, '📷 받은 %1', [dd('V', [['왼쪽 속도', 'L'], ['오른쪽 속도', 'R'], ['마지막 명령 후 지난 시간(ms)', 'T']])], 'n');
  def('cam_text', COL.camera, '📷 받은 글자', [], 't', '"60,25" 같은 속도 명령이 아닌 글자 명령 (예: STOP)');

  /* ==================== AI 얼굴 인식 · 손 인식 (노트북에서 인식 → USB로 micro:bit에 전달) ==================== */
  const AI_TIP = '오른쪽 🤖 AI 화면에서 "AI 시작"을 누르고, 보드를 연결한 채 🚩 실행 또는 보드에 저장하세요.';
  const HANDS = [['주먹 ✊', 'fist'], ['보 🖐', 'palm'], ['가위(브이) ✌', 'victory'], ['엄지 위 👍', 'up'], ['엄지 아래 👎', 'down'],
    ['검지 위 ☝', 'point'], ['사랑해 🤟', 'love']];
  hat('ev_ai_face', COL.face, '🙂 얼굴이 %1 때', [dd('E', [['보였을', '1'], ['사라졌을', '0']])], AI_TIP);
  def('ai_face_seen', COL.face, '🙂 얼굴이 보이는가?', [], 'b', AI_TIP);
  def('ai_face_val', COL.face, '🙂 얼굴 %1', [dd('K', [['x 위치 (-100~100)', 'fx'], ['y 위치 (-100~100)', 'fy'], ['크기 (0~100)', 'fs'], ['개수', 'fc']])], 'n',
    'x: 왼쪽 -100 ~ 가운데 0 ~ 오른쪽 100 / y: 아래 -100 ~ 위 100 / 크기: 가까울수록 큼');
  def('ai_face_smile', COL.face, '🙂 웃고 있는가?', [], 'b', '웃음 정도가 50 이상이면 참');
  def('ai_face_smile_val', COL.face, '🙂 웃음 정도 (0~100)', [], 'n');
  hat('ev_ai_hand', COL.hand, '✋ 손 모양이 %1 이(가) 되었을 때', [dd('G', HANDS)], AI_TIP);
  def('ai_hand_seen', COL.hand, '✋ 손이 보이는가?', [], 'b', AI_TIP);
  def('ai_hand_is', COL.hand, '✋ 손 모양이 %1 인가?', [dd('G', HANDS)], 'b');
  def('ai_hand_val', COL.hand, '✋ 손 %1', [dd('K', [['펼친 손가락 개수 (0~5)', 'hf'], ['x 위치 (-100~100)', 'hx'], ['y 위치 (-100~100)', 'hy']])], 'n');
  def('ai_hand_name', COL.hand, '✋ 손 모양 이름', [], 't', 'fist · palm · victory · up · down · point · love · none');

  /* ==================== 라즈베리 파이 4/5 (gpiozero) ==================== */
  const RP = '#C51A4A';
  const BCM = { type: 'field_number', name: 'PIN', value: 17, min: 0, max: 27, precision: 1 };
  def('rp_led', RP, 'LED (GPIO %1 ) %2', [BCM, dd('V', [['켜기', '1'], ['끄기', '0']])], 's', 'BCM 번호 (예: GPIO17 = 11번 핀)');
  def('rp_led_pwm', RP, 'LED (GPIO %1 ) 밝기 %2 %', [Object.assign({}, BCM, { value: 18 }), iv('V', 'Number')], 's', '0~100');
  def('rp_button', RP, '버튼 (GPIO %1 ) 이 눌렸는가?', [Object.assign({}, BCM, { value: 2 })], 'b', '버튼 한쪽은 GPIO, 다른 쪽은 GND');
  def('rp_buzzer', RP, '부저 (GPIO %1 ) %2', [Object.assign({}, BCM, { value: 27 }), dd('V', [['켜기', '1'], ['끄기', '0']])], 's');
  def('rp_servo', RP, '서보 (GPIO %1 ) 를 %2 도로 돌리기', [Object.assign({}, BCM, { value: 12 }), iv('A', 'Number')], 's', '0~180');
  def('rp_distance', RP, '초음파 거리 (cm) TRIG %1 ECHO %2', [Object.assign({}, BCM, { name: 'TRIG', value: 23 }), Object.assign({}, BCM, { name: 'ECHO', value: 24 })], 'n',
    'ECHO 핀은 5V→3.3V 전압 분배 저항을 꼭 쓰세요');
  const RPINS = [Object.assign({}, BCM, { name: 'L1', value: 4 }), Object.assign({}, BCM, { name: 'L2', value: 14 }),
    Object.assign({}, BCM, { name: 'R1', value: 17 }), Object.assign({}, BCM, { name: 'R2', value: 18 })];
  def('rp_robot', RP, '자동차 %1 속도 %2 % (왼쪽 %3 %4 오른쪽 %5 %6 )', [dd('D', [['앞으로', 'F'], ['뒤로', 'B'], ['왼쪽으로', 'L'], ['오른쪽으로', 'R']]),
    iv('SPEED', 'Number')].concat(RPINS), 's', '모터 드라이버(L298N 등) IN1~IN4 핀 (BCM)');
  def('rp_robot_stop', RP, '자동차 멈추기 (왼쪽 %1 %2 오른쪽 %3 %4 )', RPINS, 's');

  /* ==================== 스프라이트 (스크래치 무대) ==================== */
  const KEYS = [['스페이스', ' '], ['위쪽 화살표', 'ArrowUp'], ['아래쪽 화살표', 'ArrowDown'], ['왼쪽 화살표', 'ArrowLeft'], ['오른쪽 화살표', 'ArrowRight'], ['아무', 'any']]
    .concat('abcdefghijklmnopqrstuvwxyz0123456789'.split('').map((c) => [c, c]));
  // 동작
  def('sp_move', COL.motion, '%1 만큼 움직이기', [iv('N')], 's');
  def('sp_turn_r', COL.motion, '↻ 방향으로 %1 도 회전하기', [iv('N')], 's');
  def('sp_turn_l', COL.motion, '↺ 방향으로 %1 도 회전하기', [iv('N')], 's');
  def('sp_goto', COL.motion, '%1 (으)로 이동하기', [dd('T', [['무작위 위치', '_random_'], ['마우스 포인터', '_mouse_']])], 's');
  def('sp_gotoxy', COL.motion, 'x: %1 y: %2 (으)로 이동하기', [iv('X'), iv('Y')], 's');
  def('sp_glide', COL.motion, '%1 초 동안 x: %2 y: %3 (으)로 이동하기', [iv('S'), iv('X'), iv('Y')], 's');
  def('sp_point', COL.motion, '%1 도 방향 보기', [iv('D')], 's', '90: 오른쪽, 0: 위, -90: 왼쪽, 180: 아래');
  def('sp_point_mouse', COL.motion, '마우스 포인터 쪽 보기', [], 's');
  def('sp_change_x', COL.motion, 'x좌표를 %1 만큼 바꾸기', [iv('N')], 's');
  def('sp_set_x', COL.motion, 'x좌표를 %1 (으)로 정하기', [iv('N')], 's');
  def('sp_change_y', COL.motion, 'y좌표를 %1 만큼 바꾸기', [iv('N')], 's');
  def('sp_set_y', COL.motion, 'y좌표를 %1 (으)로 정하기', [iv('N')], 's');
  def('sp_bounce', COL.motion, '벽에 닿으면 튕기기', [], 's');
  def('sp_rotstyle', COL.motion, '회전 방식을 %1 (으)로 정하기', [dd('R', [['왼쪽-오른쪽', 'lr'], ['회전하지 않기', 'none'], ['회전하기', 'all']])], 's');
  def('sp_x', COL.motion, 'x좌표', [], 'n');
  def('sp_y', COL.motion, 'y좌표', [], 'n');
  def('sp_dir', COL.motion, '방향', [], 'n');
  // 형태
  def('sp_say_secs', COL.looks, '%1 을(를) %2 초 동안 말하기', [iv('T'), iv('S')], 's');
  def('sp_say', COL.looks, '%1 말하기', [iv('T')], 's');
  def('sp_think_secs', COL.looks, '%1 을(를) %2 초 동안 생각하기', [iv('T'), iv('S')], 's');
  def('sp_think', COL.looks, '%1 생각하기', [iv('T')], 's');
  def('sp_costume', COL.looks, '모양을 %1 번으로 바꾸기', [iv('N')], 's');
  def('sp_next_costume', COL.looks, '다음 모양으로 바꾸기', [], 's');
  def('sp_backdrop', COL.looks, '배경을 %1 번으로 바꾸기', [iv('N')], 's');
  def('sp_next_backdrop', COL.looks, '다음 배경으로 바꾸기', [], 's');
  def('sp_size_change', COL.looks, '크기를 %1 만큼 바꾸기', [iv('N')], 's');
  def('sp_size_set', COL.looks, '크기를 %1 %로 정하기', [iv('N')], 's');
  def('sp_effect_change', COL.looks, '%1 효과를 %2 만큼 바꾸기', [dd('E', [['색깔', 'color'], ['투명도', 'ghost'], ['밝기', 'brightness']]), iv('N')], 's');
  def('sp_effect_set', COL.looks, '%1 효과를 %2 (으)로 정하기', [dd('E', [['색깔', 'color'], ['투명도', 'ghost'], ['밝기', 'brightness']]), iv('N')], 's');
  def('sp_effect_clear', COL.looks, '그래픽 효과 지우기', [], 's');
  def('sp_show', COL.looks, '보이기', [], 's');
  def('sp_hide', COL.looks, '숨기기', [], 's');
  def('sp_front', COL.looks, '%1 으로 순서 바꾸기', [dd('W', [['맨 앞쪽', 'front'], ['맨 뒤쪽', 'back']])], 's');
  def('sp_costume_num', COL.looks, '모양 번호', [], 'n');
  def('sp_backdrop_num', COL.looks, '배경 번호', [], 'n');
  def('sp_size', COL.looks, '크기', [], 'n');
  // 소리
  def('sp_sound', COL.sound, '%1 소리 재생하기', [dd('S', [['띵', 'ding'], ['뿅', 'pop'], ['삑', 'beep'], ['짠', 'tada'], ['북', 'drum']])], 's');
  def('sp_note', COL.sound, '%1 음을 %2 초 동안 연주하기', [dd('N', NOTES.slice(12, 36)), iv('S')], 's');
  def('sp_tone', COL.sound, '%1 Hz 소리를 %2 초 동안 내기', [iv('F'), iv('S')], 's');
  def('sp_stop_sounds', COL.sound, '모든 소리 끄기', [], 's');
  def('sp_volume_set', COL.sound, '음량을 %1 %로 정하기', [iv('N')], 's');
  def('sp_volume', COL.sound, '음량', [], 'n');
  // 이벤트
  hat('sp_flag', COL.event, '🚩 클릭했을 때', []);
  hat('sp_key', COL.event, '%1 키를 눌렀을 때', [dd('K', KEYS)]);
  hat('sp_clicked', COL.event, '이 스프라이트를 클릭했을 때', []);
  hat('sp_stage_clicked', COL.event, '무대를 클릭했을 때', []);
  def('sp_broadcast_wait', COL.event, '%1 신호 보내고 기다리기', [{ type: 'field_input', name: 'MSG', text: '메시지1' }], 's');
  // 제어 (복제)
  hat('sp_clone_start', COL.control, '복제되었을 때', []);
  def('sp_clone', COL.control, '나 자신 복제하기', [], 's');
  def('sp_clone_delete', COL.control, '이 복제본 삭제하기', [], 's', '', { nextStatement: undefined });
  // 감지
  def('sp_touch_mouse', COL.sensing, '%1 에 닿았는가?', [dd('T', [['마우스 포인터', '_mouse_'], ['벽', '_edge_']])], 'b');
  def('sp_touch_sprite', COL.sensing, '스프라이트 %1 에 닿았는가?', [{ type: 'field_input', name: 'NAME', text: '스프라이트2' }], 'b', '닿았는지 볼 스프라이트 이름');
  def('sp_distance_mouse', COL.sensing, '마우스 포인터까지의 거리', [], 'n');
  def('sp_ask', COL.sensing, '%1 라고 묻고 기다리기', [iv('T')], 's');
  def('sp_answer', COL.sensing, '대답', [], 't');
  def('sp_key_pressed', COL.sensing, '%1 키를 눌렀는가?', [dd('K', KEYS)], 'b');
  def('sp_mouse_down', COL.sensing, '마우스를 클릭했는가?', [], 'b');
  def('sp_mouse_x', COL.sensing, '마우스의 x좌표', [], 'n');
  def('sp_mouse_y', COL.sensing, '마우스의 y좌표', [], 'n');
  def('sp_drag', COL.sensing, '드래그 모드를 %1 상태로 정하기', [dd('D', [['드래그 할 수 있는', '1'], ['드래그 할 수 없는', '0']])], 's');
  // 펜 (확장)
  const PEN = '#0FBD8C';
  def('pen_clear', PEN, '🖊 모두 지우기', [], 's');
  def('pen_stamp', PEN, '🖊 도장찍기', [], 's');
  def('pen_down', PEN, '🖊 펜 내리기', [], 's');
  def('pen_up', PEN, '🖊 펜 올리기', [], 's');
  def('pen_color', PEN, '🖊 펜 색깔을 %1 (으)로 정하기', [{ type: 'field_colour', name: 'C', colour: '#4C97FF' }], 's');
  def('pen_size_change', PEN, '🖊 펜 굵기를 %1 만큼 바꾸기', [iv('N')], 's');
  def('pen_size_set', PEN, '🖊 펜 굵기를 %1 (으)로 정하기', [iv('N')], 's');

  /* ---------- 보드 블록은 메이크코드 말투·색으로 ---------- */
  const MKC = { basic: '#1E90FF', input: '#D400D4', music: '#E63022', led: '#5C2D91', radio: '#E3008C', loops: '#00AA00',
    logic: '#00A4A6', math: '#9400D3', text: '#B8860B', game: '#007A4B', images: '#7600A8', pins: '#B22222', serial: '#002050',
    control: '#333333', maqueen: '#0FBC11', maqueen4: '#008000' };
  const MK_LABEL = {
    mk_on_start: '시작하면', mk_forever: '무한반복 실행', mk_wait: '일시중지 %1 (ms)', mb_show_number: '숫자 출력 %1', mb_icon: '아이콘 출력 %1',
    mb_show: '문자열 출력 %1', mb_clear: 'LED 스크린 지우기', mb_arrow: '화살표 출력 %1', ev_button: '%1 버튼 누르면', ev_gesture: '%1 감지하면',
    ev_pin: '%1 핀 %2', ev_logo: '로고 %1', ev_sound: '%1 소리 감지되면', mb_button: '%1 버튼 누름 상태', in_gesture_now: '%1 상태인가?',
    in_pin_touched: '%1 핀 터치 상태', in_logo_touched: '로고 터치 상태', in_accel: '가속도 센서 %1 값 (mg)', in_rotation: '회전 센서 %1 값 (°)',
    in_light: '빛 센서 값', in_temp: '온도 센서 값 (°C)', in_sound: '소리 크기', in_compass: '나침반 센서 값 (°)', in_magnetic: '자기 센서 %1 값 (µT)',
    in_time: '작동 시간 %1', mu_melody: '멜로디 %1 출력 %2', mu_sound: '사운드 %1 출력 %2', mu_note: '음 %1 출력 %2', mu_ring: '음 %1 계속 출력',
    mu_rest: '쉼표 출력 %1', led_plot: 'LED 켜기 x %1 y %2', led_unplot: 'LED 끄기 x %1 y %2', led_toggle: 'LED 반전 x %1 y %2',
    led_point: 'LED x %1 y %2 켜져 있는지 확인', led_bar: '막대 그래프 출력 값 %1 최댓값 %2', rd_group: '라디오 그룹 설정 %1', rd_send_num: '라디오 전송: 수 %1',
    rd_send_value: '라디오 전송: 이름 %1 값 %2', rd_send_str: '라디오 전송: 문자열 %1', ev_radio_num: '라디오 수신하면: 수', ev_radio_value: '라디오 수신하면: 이름·값',
    ev_radio_str: '라디오 수신하면: 문자열', mk_print: '시리얼 출력 %1', sr_line: '시리얼 출력: 문자열 + 줄바꿈 %1', sr_num: '시리얼 출력: 수 %1',
    sr_value: '시리얼 출력: 이름 %1 = 값 %2', ev_every: '%1 ms 마다 실행',
  };
  const mkColour = (t) => {
    if (/^(mq_)/.test(t)) return MKC.maqueen;
    if (/^(mq4_|ev_line4)/.test(t)) return MKC.maqueen4;
    if (/^(mk_on_start|mk_forever|mk_wait$|mb_show|mb_icon|mb_clear|mb_arrow)/.test(t)) return MKC.basic;
    if (/^(ev_button|ev_gesture|ev_pin|ev_logo|ev_sound|mb_button|mb_sensor|in_)/.test(t)) return MKC.input;
    if (/^mu_/.test(t)) return MKC.music;
    if (/^(led_|mb_plot)/.test(t)) return MKC.led;
    if (/^(rd_|ev_radio)/.test(t)) return MKC.radio;
    if (/^(ev_every|mk_wait_until)/.test(t)) return MKC.loops;
    if (/^(mk_map|mk_minmax|mk_constrain|mk_random_bool|mk_angle|mk_int_div)/.test(t)) return MKC.math;
    if (/^(mk_parse_num|mk_to_text|mk_case|mk_compare_text|mk_char_code|mk_split)/.test(t)) return MKC.text;
    if (/^gm_/.test(t)) return MKC.game;
    if (/^im_/.test(t)) return MKC.images;
    if (/^(pn_|mk_digital|mk_analog|mk_pwm|mk_servo)/.test(t)) return MKC.pins;
    if (/^(sr_|ev_serial|mk_print)/.test(t)) return MKC.serial;
    if (/^(ct_|ev_event)/.test(t)) return MKC.control;
    return null;
  };
  DEFS.forEach((d) => {
    if (MK_LABEL[d.type]) d.message0 = MK_LABEL[d.type];
    const c = mkColour(d.type);
    if (c) d.colour = c;
  });

  Blockly.common.defineBlocksWithJsonArray(DEFS);
  const HAT_TYPES = DEFS.filter((d) => d.style && d.style.hat === 'cap').map((d) => d.type);

  // 블록리 기본 블록 말투를 스크래치식으로
  Object.assign(Blockly.Msg, {
    VARIABLES_SET: '%1 을(를) %2 (으)로 정하기',
    MATH_CHANGE_TITLE: '%1 을(를) %2 만큼 바꾸기',
    NEW_VARIABLE: '변수 만들기',
    PROCEDURES_DEFNORETURN_TITLE: '블록 정의하기',
    PROCEDURES_DEFRETURN_TITLE: '블록 정의하기',
    PROCEDURES_DEFNORETURN_PROCEDURE: '내블록',
    PROCEDURES_DEFRETURN_PROCEDURE: '내값블록',
    PROCEDURES_DEFRETURN_RETURN: '결과값',
  });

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
  const BOARD_IMG = { microbit: 'data:image/png;base64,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', maqueen: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAEAAElEQVR42uy9d5xdZbX//352OXV6y9Rk0nuvpDBJ6B3RYKEooqJXrNd679WIvVy7qKioIKAQpfcAIQRCIL0nM5ne25k5Z07f5fn9sU+bgLd8f7d4cZavkEnAs8/ZZz+rfNZnfRZM2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRN2IRNGICYuAUT9j/5vG3dulWcOHFCbAO2pP5y3rx58rbbbpOAnLhFEzZhbymToqGhQQPU/8B/rG7ZskWdCEwTGcD/8DMqxZZrr1W2DQwIdgIN0ABs3LjRnohM/3+erS0KbLMAVAVMS7pvvfUrU1o7W2t6+gOekuJCD0k5umTJgu7vf/+L7aoiEnbmTjdoNAA703/eKaHBeV4bYEtFhdz2wAM2Qkx8NxP2/2apaKP8RyITNGhbtmxRt27dqkw4zn/3zmai/fbt20sbzn/PDbWzN/8pv3Jli790pekvWy29xSulr3il9BQvl56SxWZR9cqWybM333XhFTddLqUUZ0cpTRMI8dccTYPmfC9SpP6/E9/PRAbw123r1q3KbbfdBmCrCnz+q1+vOnLgzIqeweHp/b0BqqrKqKgo6Zk2pfLIT7//zWZNFYZlv6lTEFu2VMj/wRpWbN26Vdx22wmxZcvfbO2sAtaPf3xn+U9+dd+t/UOBD5lJrbKudArzp8xlWmUdJXmFtq64pWVYJJNJMRwJKs39rTQNthBIjODziYOV5QW/sm0hE9HknL6ePldFeXFVb99AT3FJYczndzeXVxQ3nrtq2YlvfuOLfYZpvdn7UKBB2bKlQm7b9oANE5nChAPIRKdtlqoKLr/6pvOOnGy7ZXQkdGE4Gi80DBuECkLBpWt4vbrt83ta8/zeE3n5vgOVJYWHFi+ZcexbX/lii6YK+3/QKQhoUGGn+VcPXUOD2FKRua79v/QsCUXB3rDxnVsOnWj5QSJB7crpy7lo8XnWwrpZ+HWfMOKWSMSSIpm0MJMWgegQnaF2OWyOyu5Yn/3K8b1KKBBQVK+OludBK/TjzvMiVMA0SYTGMIIxVKmQ5/OFigvzD1dVFDyybPnsJ5bMnR7YuHGZWVc3f9Tj1u1k0sy9+eqWLVvYtm2bNXHs/z4dQPqzyptv/sTcVw403jY0HNsyFo7jy9Opm15rTaorlS6PSiQSY7B7VPT3BtTRQAQzYYIQeHSB1y0Mr0drLsj3Hy8qyTtQWuTbv2DhtJPf/spXulVFWLb8607hgQcesMV/vmZVANuBKqR+0y2fWnj0WEthSVGetWrp3M6vf/1fOv7KdbWGhgYq/mdqZQEIXVPtBUsv++bJ5q4vTi+byc0X3mDOrpilxoeTorevl86hLjqDPQxEhghFRxmNDDOQDDBqBSEWATuBf2YVtWvn29Wr5tvFcybjm1SE7vcgVEVY2FJaEGnu5+ifdiiND+1TiFig2CgiaSnIiKph2oihPJ+/q7Cg4NCc2VNe/fj1l+y88t3XDqYSBYWtW+F/x0lOOID/zc+p65pcvPLSre29wc8PjSW90kzaWLacMr1Wmb9yjqiZNomq+nIqqkopzPdjGkk50BuQrU1d8szJNtl6ql30dw6o4dEwGBJUBbfHhc/rjucX+Nvz8v3H/D5976TSgiPrViw6+YUvfLJdU4V8k0whezj/7fRUAPIf/3FrxXO7D36ifzD4jpFAcFYiGgNF4Pf7kgWFBW2F+f7Dk8qKD5aV5O9fuXbOia2f/UxXMmmcnXo4WcTWjfZ/8cMvAMXjdlkLl19+15Fj7TdetvIi8+ZLrlfMgFRamzvZd2Yf+7r20psYIGxHseIRKJpE8cy5RLs7SAwNUDy7hIXXb6L2vOWIsgLiVpJYKEJkNIQRjWIkDeIjMQZ3NxLYcwrPSIhpJQVyzpQie3KlVxb4VE1VBYm4weBojObOEC1dYXqGEphSHaqpq3x22aL6Ox/+069eMEw7XarYf+8Ar/g7+YyKlFJMn9vwx55A/B3JmMmS/BprUUG1WqB5CcYidIwM0BsfZVRLIIo9lNRXUDe3mqlza6mdXkVxeRGqphAdi8iBrmHZ3dwrO5t6ZFfrgNLfO6qMjUSRhoWiqnjcKl6PGvd4tJbCfN/R4gL/obKS/L0r1y048dXPf67XMMyznzoFGpSGhpzOw9atgttuk5dfft3S/ae6HuvtG6tWXSorlsySc2dOkaFwhGMnm5Uzrb3YMQOwUV0K+XmuaJ7Xezq/MP/QpPKi/RWl+Yeuuuzc0+97341DhmGNcyz/FTe3oaFB27XrJXPxyit/duxE50fffe4W44bzrtWHOgY5fOYk971yP12xNorKCxkJBJDCRenqK5l27sX0vvgQvSdfZvkHzmfZTZeSKPTQ19fP8Ok2hg82MXKkDWs4ioybjI3EkUMjzK3ycN1lC7l081zmTi3C4zZAxkDaEpkpRCTCLcciijzUNCKefLFFfeSFVs50jlFSVvD0hZsWffXe393+qi0zeJA94QDewjW/ovzZmr3ovDuaOwIfciVk8n1T1umXVC0U+cKNTOXOtgIxyyAQD9MVGaE5NMCZsQG6jGFCegKt1EPxtDLq5tQxdc4UJk+rpqK8BJeiEg6GZV/3sGxp7JLNJztlR2OnMtgzrMRDMbAlaBpej47Ho43l+b1nCvP9+4uL8/bV1lUcue6aC05dfdUVI6b1hvOoS/mAPWvxnc+3tI80XHbxmsS/fO6D+pTaGuWxJ59jNBhk3uyZsrCwUB490WQfOHKSo8dPKc3NHcpQIIKdMEFVUN0ahT5tJC/Pd6og37PrvHWLf/HjH3+n7b/CCWzZskXdtm2btf7caz702qGWO65ceZnxgfNv1Htbetnd+Dp37ryLRSunc+XVF3L3r++iN6JS+54vUTZrMad+eiuJeAuX3f5ZatctpHtokIFTHbQ+uIuuJ19Dj9pUVVTR3z9EYizA/BnlfOEfNvL2i+fizbMhNAx9AYI9AXoDMUYjBpaUuDRBcYGHqvJ8/BX5UFoAvgIZDAr7/qcbxQ9++7rS0hu1Fy2Y+d19rz78JSGEmf4cEw7grXb0U1/sVVfdvHHH3mM7EqMx85PTz9cuqphPPJlE2hIhQErnRqhCQUdBVRRQFCwkESvOUDxMV3iYlrEB2qLD9MsYEZ9ELfdQNrWcutnVTJ87maop5fgL8rBtCAVCsretX3Y2dtntTT30tPUrQ32jSiIcBwmqS8PndePzuga9Xv1Ivt91uKy0cP+0+upjv/n5987omhJ1u90U1K4f6h8Mlux8/A7Wr10qTp1s4Rd3/oF9+w9z/bvewfXvejuWZaCqComkwUgwKLt6emVbZ6999HgLR0+cUU+cPiN6WjpAVairLe29/PxVq3/xix90OR/8/w0bSN1b+xOf+Jc5d9739IEFNYv1L133j8pw85B44ehL/P6V3/LBW97Npz59M1df/X6aRxXmfOrn+MpqOPLVt6OpHVx5/3dxVZfR09lJz67jnP7ls/hDFudvXs+ipYt46unn2fvK83z2fWv4pw+fS77fhMEh+lpGeOL1HnYcC3CwNUj3cJiwZWNZ4PX6KfC5qfQrzK12c/mici5eVkLp1EKoKGUk6ra++cvXlJ/98bgoq6l85TMfvfQ9n/zkFzrYskXl79AJvNUzAFURwpo8d/Ojbd3By99ROs+6Zeq5WiKRQEFxPrzIyYglYEskEmmn+s+KgiYUVFVFUQSWAjHLZCg+RnvaKcSG6bSCRLwm7kk+yqZWMHnOZOpn11E7uZLCfD+YNiNDQdnVMSDbGzvt1sZuulv71cBgUJhRE2wLVZP4vBo+r6fD7/eeyi/wneroCX0wEk14v/ipm1i8YA4Ffh8VFaW4XBpejwfbNlPvDYQiUFWVwnw/+w8f47V9h/H53NRUVklV1+VXv/2L5L5XD3rmzq370fFD2z8lZYP2b3QW/t3MStcetCqnrn8+NiI2f/8fvm7lJ7zq7gN7+P72n3LrJ9/NT374ZRatuIKjbVEW/vOvUUuraP7BB7FG93L5X76HVZJH3+kzdP95N233vsz6tWu54Ya34/f7+dcf/JKT+3dxz3e38I5LZ0F/G31nhvjJY+3c/lQLIZHvAIfFRdRcs5rCmdW44hYnf7+DRCBBhUtjsq7RODhAUYHFzedW8JHzqyifUwF1U3nm5R7zg1/aoUWVvNZbbrzgHd/85m0H/h4zAfUt7tzsr3/xG+U7DjT+0BfX3B+Zvl4U4hG2LVFSoV8qioOzSxAIECCEcH4pIAVYUmJYFgnbxDIsdBuKNQ/T/KWsqZjOjJJyGkpnsdY9laqQF9kcpHP3GfY/fYhdT+xhz4sHaTrdTjxpiIq6CrF07Xxl86WrlfOuXCPWnr9Uzlo6zS6pKbA1XZGReFIJBMYKRwZC0/v7I6vjcUOXwubE6SYOHTnOiVPNNDd3MTAwwvDQKKFQlFA4SiSaIGGYGIaJbUmOnTjNa3sPcuz4KWbNmCbeduUFIhJOimef3S00XZGRYNdvpWz7fysBGho02p+0Np1/49tPnO74/Ls2XGMun7xUazzVxC923Mk55y/gvrt/yPs/8k888+R+Fnzhdjz1c+j847cYPfgXLrnnqyiTy+k93kTH77bTce8ONl94Prd86EYUIfjeD+6g8fDrPHvnB7ikoQ7aT/DsS11c+/1DPHY0xqc+93Hu+tXXqZ5SzXNPPEdedSWTrj6H6ecuprp+Em0vHEIFLp9cztYVczGjNj95pY0/vtpDvUthjj/GjMV1ylUXLTEff/pE6ctHut/58U+897E7fv7zga1btyo7d+6UExnAWyT9v/baj2x6/JWjL8wyC+yvL7hSUZMgpcz2BDP0MplJAtLFsSCFz6f+IJxWnFMzSBuXqnPYHOTFkZO8p2wFNWohpiJRVRVL2owYUXqiI7SEBmgJD9AeH2VYjaOUuPHXFFI5YxJTZ0+mdmolJZOK8HjcmNEkg/3DdmdLr2w93S3bTndoA12DjA2FIBpzeArePAqKi6iqKKO2qoLamklUVZZTVlZMUWE+Pp+HirISigrzkdImFAzT0tZJW2ef/aMf362Ulbmb2hpfWCCESDou7j/fmpRSKqXVKw8U65MWfO362+xkX1S979X72dX3Mu2nn+dkYysN669l8k23UX3ZDQzuform2z/FqtuuZcp159Nz6gyddz1Pxz3PM3fpUj7xsY/gcbv4w58eYccTj/PMr67j/I1ToP00v37oNB++4ySaUkJZpY+mk9vxeb0A/Op3D3DL+79I5VVrqbvlfGbPnkzj75/j9e8+jFAFt9aW8e0ls2my4Qv7T/N0ayNfvXIq/3T9LNS5M+kOesyNN/5JG7O8Lb/+5i2rr7zuuuHsA/HWN+2t+sG2pX4/2dheEE8alLo90iVUTGGiSMf3OT0giZDjD7wQ6YzgTdykANuW+DQXR80h/hg7iuqWWEDUSmKZtlM6CIUixUVZXjVLCmoRCiQsk5CS5MmR03Q095E40c1z0YME1Rh6sYfy+grqZtRQP2eyMnXuFFY0LEGogkgownBvgJ7WQdpb+uhu7ae3e5jTLe2cPtrovFmvi+LiPCrKiqiuLKeqchJVFRWUl5Tgz/NQWlxIcVEBtmXj8/r8znffYLP8FrFl2hb7P8yWS9XK5114/VWhUGzhu847z/IZfvVk12GeO7mDf/nGhykvL+X8S96La+YqKhuuJNrfTcfDv6Hq/HlMf/d5dHf1MPzcIToffB1PUTHXXH0FXq+Hl3bt4fnHHuMX/3IR52+cDN3N/OaxNm75ZSvnzLiEjbPW881Hv8a//uhOvvSFjxKPJ/jQTdeSNE0+9qF/wVVZiPpOhfr3bKBz92H6X2nipy2daJbBd+dO4ckrGvj0axV8+dG9xJLwjQ+q1Myerj38oyvNDTdtm/bJb/32XpdLuyiZfJsK2/4uWoRvWQeQ9gADgRHLtkx0IVIRXCDH4d8CmfYAOB7ATpcDcvzhlzjdJo/u4oAxwB8jBwm4DSrjHieOCoGwnfLBBixpY5hWKmOQeDU3zVaQo9YAb6uby+q8KQzFQwSMCDtGmth++jRtxzt48cFX0Dwu8ou8TJpcTv2ceqbPncKiNbNpuHQ1mqoQDkUZ7B2m7UwPLU1ddDR10dvRx+njJzl94DAIgfDnUV5eTm1NJVOn1OHxekFTsbBNIAY7Jft3sm3/ODBEbWhoSLUjvyLf4BS2bZOaqnDiTPOHy73lcs30tTI0OMJLZ17BX6bzmY+/n4cf3c6R/QeZ/slfEVe9DO66DyvWwsrPfJFgPMpYYzet972KNGD95rXMnjmDnt5+7rt3G5evq+bD75wP/W089HwXH/zJUcpLp3HFosupzKtkad0q7nvgSf7psx/B43FjGAa3fvA9HD/eyC9/9ntc1fnolyxh8T++jReOfp+pVVP58almZvk9fMit8e0LV3N0OMS3nu6gwNvMF25UmD97mvaDT6wyb/rmyxc2bLjmYzuff+Cnfy94gPZW/4DkDJZIKVMxn4wTkLZwDgsSmcoMRMoRSCEQ6RaBLZC2xK272Gf08sfIISJuE00IbGFjp1835Sqc13LSCcUWuHU3O80u/hI/TpQYSdMkGUtSJDzE3DZDfpOKwio0VcVOWiTiSRJGgq6T/TQf6mS72IXmdVFcVkD15EnUz6ihfmYNC1bNYM2FS0DA2GiUwc5B2s90097YSWdLHwN9IQ4cOMmB3YdB0xTF56O7P1Q5dcElr8xfcdmRwiLf/qqy8iPvvGZj0/XXvTtgGJa5c+dOdu7cCdwGORwFh7i0zfrHz3yj/se/un/jBTPWU6wVq4cHDrKnbTc3fuQd5Of5+erXf4A+ZSn+eetJdDfS/+I2Zr1rPZ5pFXS3d9H1wKskhk3yyyu4YPO5KKrgqad3QHSQH3zyeoj1cepoDzf/aD/L166i+UQHrf0tVBfVcM7sDfx850/Yd+Aoa1YtQQiBZVn84Dtf5MXnX6Ht7u14p5aTv3oWk6/dgPuVNi647AK+/MhznFtRyLzgAF/ZvIJ9vUN8+ckhygo1PrDF4n1vn60+8uIZ+6kDp776s5/9bNutt97aTw4Lc8IB/J9GOmS210cW9RecVe05KYIT+KXIBEXHb0jcus5uo4ttsSPEvDY6Kqa0EWmnkTn8qawCUGyJ6tJ5NtnKo/FTWG4bTaqoioJHd9OYHOIPwQP0uKK4UEnGkyxWKin3+dljdmKUK5lWZdIwiUXiNO1v5fDLxzFtE5dHpbgsn5r6KqbMnsyUGXWs3LiY86/agKo4mUJv5yDNjV20nGqno7mfof6gq6196Bxs8xyhq3g9nezcc3S4cuamxsJ87+GSwvwDk8qL93/6Yzec2bB+Xcgwd9o7d2Zv53OvHLgE2+taPmOxaSWT2qn+kyQI8/EP38Cp0y0c3HuYupu+ju31M7rvGVRliGlvb2AkHCbw+hlG93aguDSWLZzN1Kl1NLd0snPHy3zhXUuYOSsPs6eHj/58P76KWp595HbWbnof+5v3s3rmaqaXT8Mvinnw0e2sWbUk9f3YeN1ufvrTr3HBpmsI7DiKt66UeTdcwONPfIdrll7GyZPtfO94N3cUeFm/ZBlXzKjintPtfO4vHSypd7OiuFB871NrrZdueqzoR79+5J8EfFw648wTGcD//Swgg/ilj2gqLU/X+5JUIgC2GI+MSomQAl3XeSnZxYPRIyQ9El04bUQlhQ4qKScgcy8oJaqm80z8DI8nTiM8CqpQMKSJrmk0E+QP4UP0umJ4VD1VcdjMcZexqqCO0/2DdBphdEVFALqm4C72U1ySh5QS07SIxZNEwxFO7Gnk4ItHEQK8BT5Kq8qpm1bL1Fk11M+oZfMly7ns2vUYSZuhwRF6W/us9qZu2dLURXdrrzrcP1I61Dt8DnCOcOl4PSovvHKor27O+Y2FBZ6DxcX5e0qL/EceuOeXZ2rnbL6owlfKzOrpIh6LcaL3NNNmz2LevJn8y5f/FdzFFC7cgBnsY2Tvs9RetAStqpjR3j66HjtATXkFg4EAK5YtQNc0dux8nSJXnI9fuwCZHOPRl3t54cgAf37oh5SUlHD5pRv4xXcfYngsQLG3hDnVc3lm+26+/VUbVVWQEkzT4PyNa7jq2rfx6GM7KD53Psq6Scy4ZgNPbn+FD998DV/+zHe4uXeM9ZUD3Lx4Lg+dbmIkKfjKQ508OLuEGUvnqbe8ba78wQON7//Wt7/9r1/4whc63+pMwb8TByAykdzpAIjsMZUSgXPIs9mCyLYCJGiayo5EBw/FjmG6JVquixA5iUWqu2AjUWxQdI2nY2d4KnEa3I7DsJAoquCINUh76Ax9rgguVUuVJ6DoKi8n2mkKDBNQ4w4picw0ELYlM6UMUuL16Pi8JZSXl2JLiZk0iUXjRAZjHOw8yp5n96GoCt48N2WVxdTNqKZ+Vg2Tp9eqsxdNxeNxk0gYDPYPy+7WXrvldIdsa+ymr2tAGwpEKof6xyoRyrma2/UJj1u1a2Zsbg+OhasqfQWc7DqtekyNxv5GPnnLjSiK4LFHn8G7YBVKSTGJI6+QDHVS0XARkUSM4cPt0DZC9ZzpRCJR5s6ZycDACLt2vc57z59GVY2OOTjC1+89zuqGC7jmqouQUvL2qy/k+9+7h9b+VsqmljO/ahZ/PPIqTc1tzJ45Ddu2U9+vZOs/38rjjzzHyP5WhhdMYcHb1vLgn77Nh8sKqF0wm5819rC6uJB1c+aworSEYzo8d2aEp/YMceX0EXHruxebdz/V4r/rgV3/IOALt932ovpWLgP+PhyAIp2UXJzV5BMyA3EpOKxd51DbSCkQUqDqGttjrTwWP4HlBjXdNswtG0QWWJSAhoLUBI9FT/Gc0YLwOLSjjMPRVPYa3QgVXEJNOaWUA1AEvUTpJIKuq4h0CTL+gqnqxHnopbRAgo0gX+pcXDSdJjNAhzaGoihYlk08liDYP0ZPy0Feevw1FBV8BV7KJpVQO62GqbNqRd20anXBinm4fC6MhEFgICB7WgfstqZu2XamV/R1Dam9Q8GpMpagefQMX3/o++T78oi64uzbf4yvfvNnnGnrYdIlm1FliFjzYby1JRQsmE4iadC34wRz6mowkwbVlWUUFxfw7POvEBsd5PoLFyBJsPvQEAfbIjz1q39ApD7fsiVzmTqjklNdp1hRt5yawhqMSII9ew87DsCSqLqGbdssXTSXiy87j6d3HKf8kkVUzplK8bJ6drz0Oje++2K+88/f4FSghoXREFdPm0Jzbw8Vc2fz42fbuHxjHdULKpUr1tXK3z/bfp0tD31NiCVR/gtnJyYcwP+wqdlQn/kObUBJ/dkB+pyonT5sEoEiJYqm8VTsDE8mTiM9pLmD2YCQ6hdKaWd8gioFaAoPRY+zw2pDc6lZglFO1qBq2VIjl3cgpURVBGoqomVZinamhBmnjCMESAUhHBgyH52N+VPRwipN8WFcug5C4vO5ycvzIpQybCkxDJNYLMFo7xhdZ/bz0uOvoiiC/KI8JtVVUD+rjmlzpohpc+rU1RsWo3tcxGNx2dcbkC2NnaLlVJvoONNDb+cA9qjK048+y9OPPg3+Enp2PsXIqUOYoyF8NaUkmwaRfpXQ4Q42v/Mq/vjA46xftxppw+v7jjCrWmd5vReRsLjnhU6mL1jKheetQ0qJZVm43S7WrFnEi9uOMBYLU+QpxacV8vreg7z3PW9LgbhgSyc7uuXmLTyx5aNEmvoZmVrF7EtW8NR3HuTe696GmVfEkwMjLBwa4rLZ9fzr8TMsWL+CJ//SyGuHBzhnRqXyrgumWnc/1VS7/ryvnQs89VbuCPwdZABZjUmRcgRqxhXklgKpil5KFCkRusbj0UaeNk6juBXUdMaARAiROYwOaCiwpERBYOrwl/Axdtrt6C4th278xpJB4rQMUz/lQBY59Qc5Lcq0m5BZL5DpWEgnOwkoSe4LHGZIxtG07CeVUmLaFsJywFBNUSjI91FUmAcILMsmaSSJRhP0tw7TcryTZ82X0N0ahSUFTKorp35GraifWSNmzK5m+fp5aLpGZCxKf9cgPe39dLYM0NbcQ3/XEKHWJjAhOqiw85Zf4SnPRw0bvHbgGIOBYfL8XgYGBmk83cQt55ThKVCJBCRP7R/kxo9dh6KomGaWpbxm1UIeuOsZhsLDVOTXUFVYy6Gjp51vWFVSv6sIIdi8aQ01VVUMvdZM8cpplC2oZ2hshJHhES64ZDOPPPocn5hZw4yZecz2+kkmTSbPnMUfXuhi7YZa1i4ol3NqvPL0md4tqsJT297COOBb3wFo6SAqzkLryRCAZOrf2NhoUiA0jYejp9huNKK61czhz6ELZU6xRGBjoShgKYJtY0fZZXWiuTWybKKso8mFGMZnleINlUW6rpDjOhh2toshweErp9yZFJgaHLWHnE8klCyckU4bclofli2d+jl1UZem4S7SKSkuQAiBaZokkwaxWIKOE92c3t+MYRroLoWCkjyqJk9i6twpTJ87laXnzGfjFecghEo4FKO/a4i2Mz20nemis7mf/o5+zGiMF596AVwufvX7P1FaXEg8EkaqtaD4aOoYpmsErrj43FRyk/22FsybiUWMwbF+qgumUFNcR1PrPmKxBF6v2ymjhMC0LPxeL+dvWs1dzz9H7G1LsedOwzO7huefe4lr33YRH9n2CC2RBPPMOOdPq+PeU62cu245j991iG+1DVO0qkRpWFIhfv5U54WmJb1CiNhbtQx4yzsAK3XoFOkcEJEp/1N9eymyqTcCW1d4KHqCF8wzaG4VRYgMMzB76mVu0w9FCCKaybNjh9htdeFKH/5xHYGc1F0Kh4GYYhWKlJMQglQZIlPZwbhKA5lLVM40Gqw3dC1Uobyxv5kqJ6RIlTg5viDDlJAS27JBWhkn53a5cHvcFJcUIpBYlk0iYRCNxmg/2cOpAy3Y8nlcPjelFcXU1FcyZWYd9TNqWLluHuddvgYbSWBolM7mHrqbO2lr6qK3o5+BnmEsofHDp/ppGn4dr2pTO62eBfNnpvAQJVNeTZlcg+53MRAaQFbDpIJK9jSH6R8YpH5KbcoBpDIyCZdcvJ677r6PRNsA8VmTqT1nAS8+tYcPfeRGpL+EAyNR5oVCbJhWzQ8eOcG0G65kMOli36lhzl86WWlYXi3veLK95oYP/eNSYPeWLVuUt2IZ8PeBAaTZfkKOT78zh0iioxBX4IHwEXZb7bjcquM0hByXheceGiEFKpDU4IHwUTrsUVxuDZEeJUw1CrP1hxiHRcjM9XPakylz0nUHU7ABW7GRCihCoAqBkkNXToOLMj3aLOyzIuh4ACJFe0r9LDPObVxZJJy/saVEWul/41zQ43Hh87kpF8XYCCzTIpFIEh2LcWJPE/tfPIotbTw+NyXlhVRPmUT9rFrqZtWx9qLVXHTtZgwjyVDXIKcPtbLrucM8vrcDjBhrNy4jz+/Htu2c9y+pKCujpLSQofAQQkjK8itIxiRd3X0ZBwAKiuI4ztWrluDx+hhr7CW+PkrVspnsvvN5sCxmLZjDntZOrg/FmDupHG0sjGna1EydxnOHhjj/8ggr5lVYpXm6duRI0znA7oGBgbfk3Mxb3wGojguws63/VCYgMwdHkwpxVXJf5DCv2V24XZpTLCi5EdQ51FKkanCZPUJRxSQsQ+ialjmImSPtnMgMsUj+W/NX0jmEMmExUxax0D2JQuEmKk0GzSiDVoRhO0ZIJIkpJpbiRD2hCKddKMeXFOnKQQrbAQrHkyJSLid7yOQbKpyzQcdstmRZ2ZJICIHP6yHP78uQlgzDJB5PEAlFOfbqKfbtOAjCwpfvY1JtOUvWLWTdhSu5+F0bWLNpITsef53H7t/Fnj1H+ckv/sDHP3IDhmmiqQJbSvLynTHoUEcQVJNifwFYOl09feOcqXN9m7qaKmZNn0pjUzdV0ThFkyuwXBotLR2sXrmAAwdOYkQNShWodLvo7u1n8eK5vPzKwzAao6amWtRX5tHUN7JKVeCtOiH4d9EGVFLpc7oGT8c/pI0LlbgmuG/sMK/JTly65sRsIcf19zNhUaYyifRMARJFOJGZTK19VrRPpfSZboRQzir/c+YOEjYNYjKXFs4kT2q4UFFRsG2IS4sxmWTYjtJnhemzwvRbYYZklCERJ65buDU1HddT/1RSzs4+q4BNi6Hk6O2LswpdkXOwcl6Vsx0CAlva2Kad6ZAIReD3e8jP9yFEObYtSSSTxKJxBruD/OXXT7Pz8b1c+8FLWbxqBle+ZwPllcX85nvb+PRnvsbiBbNp2LAK00wihIKiKlRWltPSNIJlm3h1L6rQ6ekdyHFgzvszTQtd11myZB5HdjyPFYmjlpehVpVw9FgTSxfP5nEjwcBYghrDZFZJCW1tXaxavoSfPZggNJygYAZiVl0B+9t655mWVIQQb8kugMLfhUmwpZOak0373UIjotrcHT7A67ITt0t3DnIu5ifTHIIsPi9kClxLpxRS5hQWbxbjx6f+yPRBsVPtPefnpGkwyy7k8sI55ONmDIt9iT72JfrptiNIAZMUPwv1Cs731vOuvHncUrCMjxes4kO+ZayyqrDjNlYWJsw4vjfcjwy/wM4MK2V7I5JczDCzaSPNd0gffpnlNmRbrSLTqbBtG9MwMQwD2zTRNZXConzqp0xm0aJ5SEPlZ7fdw54XjhCLJ1lx7lyuvP5crFicj3/2m8RiCRShYacIGpMmlRE1oljSxK268Ghu+gcCme9TyvGfdNmyhRBMYobiSF2haFoVR441Mr2+imEMOscSkEwyu7yMjvZeZk6fTNDQ6BpOgEyKmXX52KZV/+yDD5adhZZMZAD/t8w50eln1EbiERojGPwueIBjog+3rjuZQhpjyyn2RTZ1yEnpc7tzqT+L9GhxukB/Y8Q8+xCmW3hSgGpIlrsryRc6PXaMPw8f5YQ1jAQKFRflio9Jip9aPZ9arZAyzUeB6qJCyaNKy2e+p5yXoh08FDuJ4cHBCXIP5dnA5Jv8KctHIAdHkA4WIpQsbjLuOMizaNDjUwqR4lsASMvGkUkW1NWV4/bo3Pn9B8gvfh/1c6rZcMlKDr/exJHX9nL/n5/gfTdcQ9Iw0HUoLi4ibiSxbBNNdeFWXQwNDWcvJWQGTAVYsGAWmCrJoQgJ26Jo6iQan2+iuLAAXC7awzHWJJJMKylm4MRxysuKUH35tA/GmWcZon6SVwrb8N+//ZUaYGDLlmuVbdt4S2UCb/kMQBuHhQssbFxCZZA4d4Re56jS70T+1N0QmRpYIsZ3zRy5sNTvdgptltJORVk7gwtkU/9UDm3nlA+5mUBOdLYl5EmNKj0PRQheCjazL9nNJN3HZHceATXCCbWfHbKF+5JH+VnkdX4c3MMvR/fxQOg4BxK92JbFeb4pXO6ajYybubH7rKwk3Q5VMupHmQ/OeJxiXJIzLkvIchKlUDJMBiFyrylzWqFnibAISMQTVJQWUZCXz59++QiJuInuU9lw8XIQkt/94S+AzPT5iwrzSNoJDNNAkQpuVWFkdCTHi6Wum6JPT66rxKW7iA+GiSZNfDWl9PT3owiF/LJCeqJRiMepyfcSGR3DpasUlpXQOhAFI0ldmcfWFSHa2/tqAN6KQOBbvwRQc0AxwCM0+ohyR/A1TqvDeDQtO/KbYdzlDPc6RLsMqi/eIBCQbT1l1ILeLOKm6b7pxCBVAQgbhLQR0kZHwYuT8vYbY/ilxk3Fi/hcxTrmUgK2jUtXUV0KcY9Jtx5mn9LHX+In+MngHp4OnSFpmZzrncxsWYZhGKkMf3whINLdiTQoKcUb0/3MecptOcrUL9tpz6Ve13ESSupxStOUldRBV5AoOS3NHAakECQNg8lT6uhpHWD/rqNIRWHGgikU1k3m9f0nae/oRigKpun09007QSyZQFoSl6oTGovkZCrOLyXVBi0vK6Uoz0d8MIQRN3CVFzAWjRCJRCktK6E3FodEgkqPG+JJ4okE5RVltA9EIJ6goliTXrcgOBab/JbFx97659/t9PJRyFNd9Mgwvxp9jWZtFK+mZevdTFtNZMRA0g87tp05ROn/CbJZArn9+kxcl2d7iaxWQKYtmBNRBSSwiUkDFwqlqg9sG8u2KFLclOt+rJz0WpGO/H2Z7eJq31xq3YU8FjrGifgg+aqLZd46MGUqmxG5wTv7/lKHOJ3Xn73HLDXmMK4LkJtL2GmHlqJDpbMgMtOWZ41dZ8BHmXVE0kbXVEpLy3h9x0GSCYuCknymza0nHghxprkDTVXRNJXS0gIMGcc0DUzbQlNVYrF4hgSEGE+TLsj3U1xYQHwohBlPohZ4kViMBoKUV5QykDDAtCh2aehSEBqLMGlSKd3DYUgYlPg08r0qQ0PBMoDckegJB/C3bluc39xuJwVwazqtMsgdwb106GN4Nc05CCLbR89NVMVZD3smD079Gh9V0/9tKuqlhUcy/132TIyrunOjllSIYNCWGEVIyXJvDdjw2+FD/KR/Dwfi3bg0PcdhCJK2xSythJtLF3Nd8RJsKTkU68LCpkbPx4fLKVXetNbPcUwZIFJmojpn7eeVZ/OZc7IhcRYEmnUnOQ5hXFkhchogAts2KS0roa8rwOjgGB6fh4LiAnB7+eyXfsQtH9vKz391LwcOnkDVFQxp4HG7cekeDMPOlDCWaWOaFrZtY9s2ilAoLvARHwphJywUjwtcGkNDw5SWljKatMGyyNMEHhQCI2OUlhbRNxqDuEG+V6HAp2JadqWDp7z1PMBbnwfg0lA1hWY5yi8Dr9HjCuNW1UwUd/C97KE6+7AIlOyBkOOPUaaTLscTe87+OcPiG+cEBLlIokAiNYX9yV5WW5OZqRVxeeEsHgyfpMkO4NI1dKk4QFzq6GlCodsIciI+wJAZxhYQtuJY0sSDgi4V4rYJipJhG8oczUMp3qh9wLisfxxtKiNyIvire7rHtzXPBhZzUAaZM/9g2xK3242ZtAkFQmgza5w6XtM5eLSZg6/sB5KgunD5/Nx35G6mlc1m1BxFRHQCgRFKSorfEM5s26awwIfR3YOdNLC9XvC6GBkJUVCQR69pgi3x2DZebEZHg5QUF3I6bEBSoucJinwuWnsiec4rNrzlnMBb1gFswdFyUd0qiqLSaUcwFRduoeTO0pCeEs7M9mDn6AFIpFDg33zgc9pPZ6H94t9rTZ51SDRF0CxCPBdu5irfbM7zTWOKq5gzRoA+K8yQGSUgY0QwSCgWtoBWOcZ3h3ZjSAsDi6l6CQKFpLSwpJ1xcJnjllmEInLKEvEGpmOGNIF4w/tNO8Sz438WJ8m5TpY3leIdyLOyEDJkJqRCMm6kvh8ByQTrNp9DzaQK2tra6B8YZDgwQle4m66RDtDcDDTrzFv5NubMrGfpotksWzyH+fNmMmVyNaWlJVRUlMLJQ2BZ2KoAn5uR0SBer5uwbWEnbVxJE58iGBuLkJ/nJxQ1sZISVRHC71Hw+71VUU0lYex8y+kC/B0wAd2kISpVgJ3hAojc05Cp+8dHOgflz6Wkjnvg35BXp+k3Mj1/NC6Cvnm8zEEGpETRFbYnWlFjKuf5prPMXcNSdzVJaRCWSUZkjH4rSrcRos8KMkCUEeJ4bIV1vumszJuCbdt0mWOESaKgZhYAZfQIRIoKlSIziTd5f0Jk33UmpZciRx797Jo+S3SSqfvp/L2Suhfyr7Yh0x5ZAqZlpRyGU0L09XZTkudhxrR6FiyYg2VL4nGT0WCI/sFBhodHGQ4E2fnifnY+sxMwweOhuqqchQvn0trShcvjxbJspKaCz4th2RQV5TNmJTEMG7dp4lEVwpEoRcXFxAybpC3wKpI8j0o4GtXkW1Qg+C3vADQtB5zLjT5SMr5/ndO9zpENzj7s9hseXvEG6lx254BEYtsyM6IqhEDa9l+Z/8uikEJKLLfgiWQzzaFRlrirqdUKKVW8FKhupuFjplaG7ZIksQjLBCErhoJCmeZDR2UYk13RVmxNvinII2VOiy7jBBjvtM6WRxfZjECendpL8UaKQ6a2scc52jc6QZlDn3I6CpYtsSwTFEl3dw/tbe0oiorP66OouIRJkyZRWVHO0oXz8Xo9IARjY2GGhofp6x+gt7eP/sFBeh7dDqoX/+J6ZxxaStyFhew9cAJ3oR/FpZG0LNymiUsITNOmqKgQw1YwFRUUgdetEwwFLMWyJxzA/80MQE096vb4gyfEOGxepDj8b6hnMxX3eK69FFkhkHGgmnAe5oLCfAoL8hgKjBCPGyleu5o5NmlnIEQO8yj1s4IEj8oJa5iTiWH8MZ0i4aFCzaNSzadazaNC9VKseMhTXRSqXgQSQ1p0yygPjZ6gVYxkrydyY3x2JkHkRPiz8clcYFS8IXF50xsFbxbfZXb3wptBkbkOBaEgpcCSqUxN2uQVFOL3ekkaJoZpEQiG6R0cwTJPoGkKBXl5lJcVU1JUQHFJEYsXzGPVimWYlknCMHh97xFaYsMIFAzTpqCkiJ2P7AHVZnVBoaM5YCXwuhTau3opKi5C0dxYFmDbQsGmuLCgZHhMCiGEwvLl6pZp0/7jexQmHMD/vgMQnBX5M7twcvr6Ipf4njMYkxnjFdm+eA4QJlMYgJ2qt5VUpJw3Zzo//d6/cOjYaXbuehWPx8OBwycYDowSGA4SjcaxLJvcC407W9JGV0C6BFFpEJYJOuwgwhDoSQWfrZEvXJQqXkpUH35FY8SO0WgEGNbiaCnHJ0SOcImQ2X55qjiXf+Xg/tWAnitUIsR4RD+nFyrl2WsX36wlmCUMZSAH6ZCsSDtX6fAUXJoLty7An1JwsiVJ0yCRSNDW3kHTGRNbWqiqSn5eHiXFJUydNhmP240MmUjTRBo2RiJOWWUZ0u8nOTCAoggwEpQU5fHnR5/jyadfZmpJMYZpOk0My8LlchWUlhRKITDl/v1s27+fN9+jcJvk/5hmwN9FCZB+IGVOzB9frWc7AWkB0ezpyBXkEGeVBSm0ObVjSAjw5/mR0iYWi+FyuVixZB7FhT4WzJnNy6/uZca0KfQPBrj1s1+nv28IRVFTdXlmti7jWETqfSlpx6IKpOpkHmGSBO0EnYQcGqHlHD7V5Ww3lulhplwIPucdjx//FWfvQHkjKJhbPmScytkAYFZ0NTfgi5z7mQvAvgFTEU4Wlm1diiwRQUqk7fzKCJioCm6fD/x+p+lo2xgpEZPunl5a2juwDBtXjR/bcNSQLMvE73HjKSnF7OtLHWGJKgSF5VW4dZVkIoAtFTANxbYtBnsHJtfWLdxfNtl3qCDft7+ktPhQw6qZTbd95cuD4/coAKk9Clu2VMh58+bJv3VF4besAxgYGBBbtmxR+0K2QprumlNn5gJS4x5YkYsD5Dj6nNp+PI7tPMSaphFPxnn71Rfzjisv4NnnX+aV3a+jqQpdvQP4PT56+weZOnUKc+fOxufzZqKfJW2UjERHliMg5ZvEY5kF7RQ1RVMUjFc6Jit/Nv70Zg+9yIbcTLtz3JEUb3L80wtUxt2zN4KhcpyDISe7EX+1WBDjSqkc+qUUmfapyBlPTI8l206/L/N3Lk3Drenk+70IRWF0dIyIaWWcj+710911HAaHWO5yO+9VgDRtaibXMLmmkgM7n3FezEySNE0s09I7ekaWSRlaprrc7/e4+9l/sHmkcsamM3le1/7SIv++urrq/d//9hea6mprIqa10x4vI9agwUYb/vacwVvUAWxRd+7cZgP2xVe9P6wIDYSd0QDIpv1yXIqbWQdGWiSUnDn+3IJBjotwuqaiqCp2HDRNY/aMekaDQVYvX0w0GkPuP4zL7WJkdIy9+44gFIHbpZGX5yGRMJza1z6LQiyzeYDI0fVLE4sUZbzE119FqUVu2JXjEHchRU4rTmbbomfV6JnPL7NDPXYuU2B8y+ONHcT0PbbleIqA4CwlxLMo1CJnOEPa4x2vzHF5IreQcMqntMKTEApgYSMQqoJUwOdxYXvzkEnDuY+mhdft4uTJ07S1tFLq8WKbBkiFWCJJWU0NV152kd3T02v39g8xMDisjo6OFQ8HgiuxzJWqBp4jp3n2+d1dtTPOPVpYkP96SWnR6/PnTz75q59+pzWZ3Gmm+AMq/G0NE721HEBqcSVss6SU2saL3nPl4ROtn0wkLen3aEKKsw5YZpz1jcFp3EFP0WWlzB2aSa3xsG2qJ5XxlS/eSktbJwODwxw5doqXXznAWChC/ZQaPD4fNVWTmD1zGmvPWcFIMIjb62Zy1SR+dfefefLpnaiK6qS4YjzRJtOtt208bg9CERimhWmaqS5ETkTMBd5EroZBuv2XIjVJO+sEUjMB49TDxp0rmcsPyjb0c/r9jt6iHB/TBW8sLUSWEDVe5owM9frsFxEZx5ftxGTuSY5UW2YwiTSnQICSyvxkeugpy+kQikOqAgmmhbRtFE11ZNqknZJat1FUldhYhMDgoFJTPUmZP2+WQ0GOJ2RgZMTu7e2T3T19jIyOasFgtDY4Fq4dGE5eItoGOHj4TLy8dv2J4iL/U2uWTb3zzt/8rFX+jTmBt4oDcGD6bdssKaVYtu7K66qnr//06FhyaSxpo+l6Kn9VUtGBTBkg0uOjUmSiPuMQ85wuAWcV/6kHSQjB2tVLOXftCg4cPsaiBXN4/sXX+OTnvkFZeSkV5aUsXjSXRDyOx+2muKQYTdeZN2cmC+bN4olndqKrCknbPLtIzjIIAVXT0XUXqmowZoSQwqEQI94EeZLjuQvO4E0SIZxyRcnVNxxfsDsMwYx60Xi+Qi6omA3ndupyb0aAemNmIsQbeqfY6de1c8FZkar57SxaI3MG/zLeRb4Jk0Ge1cJMf59KFvdIO3PDwrIlmqrgculIO54piFRVJRIa4elnt2NJicftobAwn0nlFaKyukqtn1LP0iVL6O4b4PkXXrYHBoalJS1ZUVaqGKblGQknlwVCgWV9/cMfX7Lyks8d3PvUL2GLCn8b+oLaWyXqKwrW5gvf3VA9c903RwKRtfFwGG9RkT11SjWd3f1KdhloagGHULCkTSJuYJk2uq6i65pzoFMawWnR0AwkJ8ZXtmmswDBtXtj5CopQ6Ozuo7a6CpdbJ2GYDA+P0ts3yIHDJ/C6XTz1zA4Kigq48rLz8esaTU0tFOT7iYRjKCJ3CUjOqZYSRYoMgUemsheRiajijeX1WYfW7dZZungmwVCEnr4hIpF4CrtQMxtRsuIeEqkI5/3ktkPHTT6ddRkpckoqkdEP/OsNQvEmGEBW9jQ90ptBEHJ2L4zvwojM0BJvgplkMI+UQnJ6alHJfNT0uLYz4SgtC6EIB5xFYFsS4XZTV1tLMmmSNJKEI1ECgSaOnjgFqou8vAJGgmPIZFKZMrWG8xrWsHjRArp7h+SDDz8hzzQ127GozI/GYr9YvuZyc/+ebb/5WykH/o87gAaNbdvM73//+yW//sNz33v9aPv7QyNBXC7FWrBkkVi8dIkSCUdpbesA25WRjBJCI540CYXCxCNRLDOJEYuBouL2+fHn5eHze/G4NFQ1lUqm2lPStjNyYQKBYRl4PS42rF1NKDTGz371R+754xNYtoWuaRhJA7DRFIFhODr3gbYuZk2fwjmrl9M/PMI7r7mUzp5+vvWDXxMcHh138NO4V2bijSyJaXx0FuNbneklKFKiKODx6nz7q5+lvKyEO353PzOmTuFMWwd7XjtEIhant2+YUDiGbVvOdeyUlqA4a0mqeJM4/4auQA4OQFZgNFMGSPlXHBaZbkr2VWywrRTnQuTsQ0jTtN/sJXL0FmRW+N0RcnGwoEw2kVq4krvdWcHZDQGOIxBCRUhQFQW/14ff6ydumIRjCYKRGIHBADV1VWw+dwWrViwmmTTZ/txL7H51rzBtS8yYUa9EoxG7p6eH1s7+H3/yk19/4kc/+pfecV7z/4gDEFu3bhUA/8vtDeF0xnaaF19x/eZ/vf2xOwZHYzNMI2nPnjODxUsWqEVFxdhS0tXVC9JEWkmkZWOj0Dc4QmRgCNWrccWl57Fo4WxCwTDdPT20d/TQ1dPPYP8giYSBqml4fT58Pg8ej45Ly1HcSyFm8ViMwcERSkoKQVHoGxgcJ1ElyWoA2rbzMJ442cSKJQtw6zpLFs1l2eL5/PTX9zAyGEBRlEwElTKNvNskkwl0l4uzJItykt/cBeWgCElZSQEer5ukadHbP0RN1STmzJzKRedtIBqNsmndCqbVT+YXv72f39z1ZzRFyUhwMQ4fkdl2XG66P36WOufrEWexpMU4OfY3j/45Oxxz0n2pqE6Wk5OpOOc6PQkoc/gIIlemIZsnCCfyS2lncAWwU9oMWaqYbUsUxc7oKSqqhqrpqJqGLWwSRpKxsQihsTFsw2RSdTWbG9ZwzuplWLbFCztf46VX9hOLRairraK0pMRpy0qpRKMxcywS9+3Yved64HuwUQXM/yMOYKsCt6XJDqnvbav4n25tSCmFEEJoqmItWXXFZ/YcaPzOyGhMKSgqMNduPkebMX0qpmkyHBhlLBQmOBpMHSQncg8HRlCx+dwXP4xlmhw8eJSHH3mawoICqqoqWLtmOQX5eSRNk9BYhNa2Lhqb2ujuH2RoxGZSaSF5fhe2tMZ1Dbp7+2hsaWVsLJxKK1Nrwhmvs2NZFpqm89s//IVHnniBKfW1FBflY6V62Flte4XcNYQSiEcjxONRx0HkCInKXLA/3YwWkDRN3n71Jdx0/dt48ZW9dHT3Eo1GONXUSmVlOeGxMNF4gkUL5lJSUuzsOFAFlm3nMh6yLiYrM5wB5Jy/SvMO3owhmMumkrwZITDTm8npwEhpAZLhQAAsiTc/D5/Hi9vtRlUVRArpz/ALcscc35CZpIuSHMwixd+QGX3E9FSnzEiuW6Z0MnWhYtmC0XCcQDCEHQ1TXFbMunNWcM45q3HrGi+9spcXd71OOBpj6uQ6KspnI20L08yyQCdNqhSNLR0yFI5dJqX8V5HWb/8bcQBiy5YtCsC2bdvsNxZst9lSSte73/upmW6PYt372x+dMs3b3pRm8t9nWxUhhC2lZObCzb8+cabrA9GxkJw6Y7q9Yf06rbC4kFAozEhghEg4iqooqIqaiUgKMDYSYHPDWlYunUtHWztX/8tH6esf4tiJJk43trD71VcZHh5BCJW8PB+bNjfwvhvfQWtbJ9//yZ2MjI7h95Vk29+WxOvxcc6qJQD88Gd3YVtp5zC+3ZjFpiS2JejpHSC/MI/lSxfRNzCEULRx6Pr4GJleQCqwbJkRL81t9aW/CLdHp6KihKHAKPF4gpKiQhbPn01+QT4VJUWMhaNUVpTRGAzT1zfI3oNH6OrtZ3JdFYHAKLZlI20xvsefUwqc1X/MSfdTrTohcgC4N6EXibP7gCJzXyRgpVMAK8rShSvxuDROnm5meHAIDEDX0D0ufF43HreOrmkOtpfDKJQyy9gUKUEYZdyGJss5/ikwwM4ItDr4gEdXUb1eLKlgGxYd/UPExyLkFeWzrmE169euRHe52bvvELteepnR4Bh1k+uYO2saiqJhGklsaWdWyUkEPr9XqIoqopFYXeou2PwvbxzSct30WZtPFOcNOpH/ostvOGfK3PPuHB4OzhbYsnbmxp1vv3TTB77//S+1/U/sUE9fQ8pe/8yF529r7xy+xDAT5rKVy9WlS5coCEFfTz/B4Bi2ZaEKUFUNVBUULaOQqyCxLZN77r6f557bwb9+50tceOG5LF04BykkI4Egw4EQB46cpKm5ndtv/w1dnT0sXzKfqknlDI+cyUh/CSRCEYyOjrLtwSeZOrUOyzQcIElNcw9yI0/WGdi2ja6qGEmDjq4+/Hm+jEKPFOr46jCzxThLsx3XaE8LkqZmDEpKCvnN7d9iLBzh6e272Ll7L41n2rFtyYY1S0kkDSaVl+F2uamsLGPmtHoCo2He++4rae/o4fNf/ldCo+EcsD/dhhOZ64473GKcXOBZHQyZ067Mzj1kcYGcciHTnXEWfGCFefeWK/j0x27k+PEmOrv7OHbiDAePnObYsSba2jro7+9Lez38eX58Pi9ul45QFGwpHEpv+oPYNqScZ6Y7mn7MU1OM0nJk14YTHn72+0a2H+7HStq4vEVs2rSKTQ1rKCoqYu/+Y2x//iWGBvupralh1szZKJriZHGmmSJNje+iKA5zCylE4csvv1wIjORiO/9bDiBVEknl8qtvWhcMxwoXzyl79fbbbx922hW32Y8++qjvw//4wz/1dA5OLikrsE3TFO0dw5sfeurFu6SUG/+7P0D68N999/f89fOue6K3b6TBlqZx7rnr9dlz5hCLxQkERohGIuiKiiKUnAigIEgBOSnFHgG8/W2XUlleTG11DX/a9hSd3X3UVU+iYf1KXnjhJe6+72E++IEbWLv2HI4dPUl9TQXSsrIyWjnpb2B4jC9++Yf4fJ4UFVZ1tumIdN2c7kuPF9W0TBOvx8PIyCjHTzcTj8Yziy2QIuO0HPFAgd/nQwBJwyCZNFICGOmlpdkGpmnauFw606dOZtb0ehrWrkQIhY9/7uv85q4HKCjI5+VX9pGX56eqqhxV0UgmDcrKSigtLcbt0VF1BwG3LZnBqoTM/pzeqpwLusmzkwQ5PlPIegg74wRyCU+5r+U8UwrxWAzbtKmtqWDWzClcfME6TNNiZCREW0cPJ040cfDISY4eO82Z1h56+4aw4wZKnh+3RycZi+EqysPl8SC9PhRbEk3GQdecDcxILCFRFMcRqJpKf9Riw22v0tE1gJpfxOo1Szhv8waqa6o4erSRO+9+iJ7eQWoqy1lzzjloiophJEkaZrYkyUjNOa1MKWUGdNR1l1vTNNffTBvwk1/YOq1+/vn3d3cPrbBMk5ON+b2bLn7n+3Y8ff+zAN/56Z8ahgZDk6dOrzP/9Qdf0zo6euXWf/6mOTgc2fCO9/7DAuDIf1cWkKr5pZTSP2PBhU909Yw2KIptbNq8Sa+fWk94LMLw0DCJZAJd1VLgj51KQR3lTSEEQtERqoaq6Fi2zfIl85g6pYbPf/l7NDa1U1tdyWNDAfbsPUpddRlGIsHI0CAelxu32wMCrBQaLXM65A7jTMGnejBiJoa0nN176X5zhuefG0WdzM+0LFwunRVLFxCJxvnOD3+V2hWYy4bLtv0UTUdTVKRQiSeTWfKudEC27KISQUdHF61ScujEaebNmeYAa7YkNhYhPBqmrbkDISS6S+PuPz7CnNnTKC0uYGB4BCHA5dKIxxKoioJl2SnCkMipOOSb6geOYxLl1v85Lbo03p4ZuxaM683bUoKiADqaS0dRBYmkgWVLjKSBRKJpKrNnTmHh/Bm869rLSCaTDAeCnG5q49CRRv7y6HYOHT6Ox+dDjhl03vE0vuk1JDr6qK6fjuIvRjafxOd3obpB1XVkJEnSsomFkwRUWLl+HRvWn0NNbQ1nzrSy7aFnaOvoo6qynDUrF+Nx6Vi2hS0FiqoipaPELBTn0Fu2JLumMTvgJKWUtu39mxga0lRFyEcfffnnnZ0jK6ZNrzf9Ph+H9x+vOuHqu+/jH//i/J/85FsD8WhyfTIYlOe9dwvFpaXYaGLOwvli3+sHZNuZnlrgyG0nTvx3pAFCiI2qlNKevuC8e7v6xhoEtrFp87n61PopBINjDA0OYxhJVFXJtJfSEta2bWeHgAQOEqzoaKqOqqrc/qt76esf5n3vvgZVhcKiQu5/aDtFhfn88idfpbqqkq9+9/dZkIjs8k6BwFacn31S4VzfNMaMBP2JMUxhM2iOkcTCEgJbZGeMZGo1pxQSVdVp7+jmN3dto6iogGQ8OU5bX+aIawpytxmnlIttFZRUjZkqSUzLwudzs3LpQhRF4dd3P8wNH/5nvC4XtmFhpcaQXboOwllpPjwUwJ4xhbWrlnK6pYPPfeJDFBfm8+dHnuHJp3eiiNwOPeO3HOUqC8msc8sIiqZRfXmWGIjIoWXnEHrGL1rRMUyTQ8cbOd3UzrQp1UypnQRSkEyaGEmLSCSGoghUTaWkuID1a5dy6cXr8ed5OPDqXqqn1BGJxQgfOENw9zFUtwt7UjVuAaN5hby/sZ8Kj2BPzMJOGBgujaXL5rOpYTW1dbW0t3Vx5533cLqxmZKycpYtmYff58EyLUzLIpZIEhgJEQqOYSTjKIrE6/NSWlKCz+fFNK3MXEd6clQRCn5/3t8GE/AHP7yj9ivfu2udrmv2T3+0VZ05Y6p4xzs/ahw5dLL0+d2HbhPw4cGBgWKQoqqqgmQijqrYqQWOlohGHVlm/lt2qDeoithpzl58/k+7+0JXmYZhbNy4Tp86dQqjIyGGBoewTAtVKKTbxLmt4HSrCDtLTBFC4HLpxJJJjpxoZMmCuQz09RGJxSgrK2HJwnm89MrrXLp5NS5dw7Sscd5bCJHWuEkB4RLFghpXIZYClaKQIo+PQ8PtFHp99CZDGNgYwqLbChFXzJxxQsHIcIivfft2B93WUtoF9viBHJkCshSR1fEXuQhcat5e4JB3EkmLxuZWaqursG2bseAYY5aJZZqkJUJkjliogiAwPEp7Zw+qgIqyElYsmU9gNMijT7yAS9H/jVUib2TfgUTaYJomthAIVUVVBKpQUnhCll6c05DPQAwKWW0ETVGYUleFtG1KiwtJmhbtnX0Mj4SoKi9hWn01CIFpmMStJIZloagq0UgcdA8lJcUUyUKsSeUkjATJeIJEIs5QbwtJQ3K/YSN7o+DRWbBgBpsbzmHO7Gl09w5y7/2PcOTQMfL8PhYuWuRMeto28XgCTdPpHQjQ0tZNMhxNyU052gIYSfqKS5kxbRpFhfmYloHMkLzSFLPw34YDKCnxWooiTamgmJYtXW6dz332w9qN13/c7usffX9X96l/Wb7+gyaqjqZqJI0kli2JxeIoQqAo/z1spoaGBm3nzp3mig1Xv/9EY++tiUTCXLt2lT5z1gyCo0GGBocwLQtFERmFGymz/fHM6K/M9tNT+LvDpzdM4nGDWDROgc+Nz+cjFo1hSg3Tkhw5foaZM6ZiWQamZaaWYeaO0Do9ZFtKTGkzEAkTM5LEzASWZaJYgmq9AN3SKdD9+DSNR0ePEBUGahoXEA6G4PX4sKWFkTSdWjS9NjxnNM9GkkwmUXU95XiUTM2flS1LzdILiMUTHD52iv7BYWeFeGoWIA2Ty9SYrZQSTdNo7+jhxls+S3l5GRdsWku+30PjmTZHVyCXKTiu0ycy4JnIYQnZNlRKLxuK6xmKh+iMjzKQiBKWCQwFbBV0TUNVzsoMUu9N5ACctpQUFxUQjcUxLae0q6wopaS4kMICP4qi0NE9QN9AAJ/XQ111OZqSKleEii2dVFwi8Lq9eNxewpEIoUiYseAwQtOZu2AW529ax7z5sxgcGuHe+59g/8HjeFwu5s+fT36eD8MwMZMGCEdjYnBomNONrfh9Hi6+ajPnrF5KVUUZoVCIV/bs5y+PPE9zWyfz583EpanYtuU8ezhkskgk8rfhAK6//vq+f/r6naeG+0bWvL7viCwuKRbVtZVizfrl1svbX9Tf/u5/+nxtzaSCvp5RYklDRGMxbAsikTCqplBVVc5xYMsW2PZflAVs2bJF3bZtm/mud31k0bMvH7g9HAxZCxYvUOfPn0soOMbg4BCWZaUOoJ1pTaen20SOcIeiKKnFmDbSkkjbIplMUFBQQFlZMb2DAaZNqWYsEsHn9jA4GiEWj+P1ejGSJqaZxLLMnAc1Z3g4Fc0EUOb1M6aoztoqoWDYBqORMBHLRJqQVLVxr5FB0ITEsixwCIfEYlFUVeDS3eOENABC0XCKASWyS0jTDi6nn61rKksXzgMgz3cPyXgCl6pnugcyd+Q59RKWlASGg4TCUT75kRupq6nG43IhbadM+Ov9e3LkAiVCKmDZFAgXF5XMRLUlYSNBxErQlxyjMzZKpxXlsDlIQtioIveV0hsGcjj+tiQaTXCysY1EwmBKzSTqaidh2zYJwyRpWJQWFeDxuHDpOm63TnAsymAgmFnCqqgOvXssHKZ/sJ/RwUGwbaZMm0pDwzoWL55PNBrjLw9v59U9BxCKwuyZUykuKsQynd2GMgXEgiSeiNPW1obfo/Hhm65l08Y1zJ83g76eHuLxcjasXcakigp+8tO76esfYkrtpPG7C21J+G8jAUATQsjFa654qLs3tObxp16058ydqSQNi02bN6i7X9wtG5u7bi4vL+tHUdFcukA6QyXh6BiapjBlyrT/6tpfbNu2DSkb3bUzb7onMDzqqayeZC1ZslhEwlEGBwaxUpNw2V182fn3LBlFQQiVaCzukHJsC9s2kFYC07Q4fryRuupKHnriRcpLS6ivm0QwEmPXa0coLc5j1rRaxsKRDHqbFbzMjqWmMiAS0uJQuAPdUvAqLgo8PiYlC5lVVElzOJBiIEisDEvezgLlOftC8wt8vOtdl9PZ1cv+fUdJxJLjlInS3HxbZtWDBGnartMKVIVgJDDKnX/4MzNnTiMUHEPaNrZiZ0aAx9XcOTWTbTn1aTyRxOfzUlCQjyVlKlL/WyrHOWPFOaSc4YTBa92nsRRBkdePsG0urFzCvrFODgz2IVRS3YA0qzD3XjutubFIFFtKptfXoCqCwvw8LMuirbOPkeAYhfl51FWXU+jKI2mYJJIm+QV5FBX4ARtF0wlHowwOjzA4NATxCFV11TScu5ZlyxYTicZ5/LHtvL7vALZUmDqtnvKyEpCSRDKeauSIzBo4RVEIBEaIjYxy9ZYrmD93GtOm1dLT3UUkHEdzO6rDl1+ykYeefJG+vn5qKkuzxK2M/Y2UAAAbG5Y90NE18rXjR47r7R29srJqkpg5e5ZYuWEdr+16tThu6cVCU0BKxbBsYrEk8VhMsawk/b3dww55aJ78L8r9VXXXS+a8pR/90cBgcKHbo5srVq3SDMOgr68fKW3cmp5Blm3LAbaybDPn71VNIxQaIxwKOnWnbWDbDiCTNAx+9KNf0dszyFUXn8ue/cd57eBx4vE4tVUVfOqWd5Pv8zoDJDJNusnpucv04k2nXk0qktdjPagS8oSLRnMYl9SwohC2EtR4iijV89HiCra0UdNjyCK3/22ju3W+9PlbMQ2Ti972fgZ6BsGysxNsUp41KiwzUTPNZFMUwehoiG985xe4vB5UBKqipEoDkUOlHU8hTo8cg6B/YIgjxx0eRIrG+gb5sFy2nThL808iURWV1rFhNM3FSDJC4+Agq6vn8FygmUcGD5DwKOiO+uF4slFq1j89txEYCTE2FsHv9ZBImgwFgng9LmqqyqksL8HtcjKbjp4hunsH8bgUamsqKSkpAjNGe3e3s0E4kaCsqoLNDRdxzuqlxJMmO3bs5pVdu4knk0yePJlJlZNQFMWZ30gf/LNKS8uyGBwaJr+0mAVzZhIKjtLb04eqKDz89C7a2jp4+1UXM2v6NObOmEznmSYSSQOvx/0GCfa/FQeg/vR7X22rn7v5yZG+/qtfevFl87ob36NJK8k73n4Zh/YflYm4gRCKcHu8eP1+kqaFmUwKTRVyUlXlCKA0NKDs3In9X5H6n3fF+y54bd+JW41Y3Fy9YZ1WUFBAT3cPtmUgEIyGQhiWRFd1vF4Pbt2VUaqxbcdLj4XDRCJhNF3P7rJLPfCRSISLNpzD3r2HuOHtF/HeLZew7/BJ3C4XSxbM5sSpM9y/7THe/a5rcLvdoKTpt2QIQOnzlGHkas7DHJImIcZQhKAtNoKOwqnIAPnCTUQkHGdCFh3P5dVJW/LM9p34vG5isTixZAK37kq1HhmXiqf3DKa1d4RwQDfLsHHpuoPyG2YKoMkq6dg5DDmZluHKooFYps2ShfOYP2c6rx04STIRx+vyjMsUxr+HbAR3GgHZvrdpW4SMGJqi0lC7mEE7yONDB0l6VDRVyWZCMrVDUJKukjNrxerrqqitLqWn1zngwbEw5SWFTJ9Sg6moROMJFEWhorSASeWF+Hx+Dhw+xSOPPQ1Y9He0UVheQcNlG9mwfhW6rvPyK3t5ccerjIVGqZtcR8WkihRN23RwpRz+dQa9T93jZMIkEo4yd/Y0PC4VXddBwqv7jnP7T+6itLIYl6bx8Y9+AI/bBUYS03CkyjPfvFDIy/sb6QJs2bKFbdu2KTOnV9/e1zd89auvvKZcedWl+H0eptbXcNnl54uH/vwkLq+H3t5BTFsyOhqQpmmgokY9bunVVGHv3HmbnWUP/j+n/nL37t3ea677/O3BYEzWzZyuTJ8xndHhUSLhMMOBAP39/URGx8CwQXfjLsintKSIooI88v0+8vPzMQ2TWDSMS1WJZhB8R0uvuKiQo0dOUFpczOLlS+gZCFBTWc7Fm9ei2BJbwv6DJ9ix62WmTp+Gy+XB7XbjcnlIGvY4fEHmyHcJzhbecWrtODYxGWNARlM7CseX0iKn9nW5dJYuns/g4BAffN8WwpEo997/GKFAKOf1c4XJnGOsqSpSWEybNhVd12jv6CYRNzLyYc4FlawAqRz/GYTIUnHNZJKXXz1AcVEBY2MRbNPG1m1smashPF5+LCuXliXAJC2L6QVV1HiK8Xj9PD90nBeDp5EeDVXJGWvOxTLGlUVONhdNGHR0DxOLRpk1vRbLsp1RXSEIjAbp7RumtKSQmTMmc/J0K7/89u3cfd/DJEZGyZtUwapVy9i4aT1FRQW8tucQ25/bxehoiNraKmbPnYmqKBjJZGb+QWR2QOZ0JdOMRkUlaTldpdKSUgQSr8eN1+tl18v7EKpKWWkRkUiMeMIkHI1mtjI5AUjJDDS2tPSpgLpixQoFGpwP3+DsHvqfFBjVtm3bJgF7x1P3PVc+ed3r3e0Dq3bv3mdde+0VqmmYLF2+iEcff45EJMyvfvlrbMvANk2BYYGleO/+08u7Zi654vnlSyd/5p7f/Kz1/9kJNDSoYudO85ZPfevzo2FrpjfPb61atUpNJA0amxrp7ukmFo2iqipTZk2nfsY0RoaDnGlspqe5jR7TAp+bgpJivB4PHpeKz+PGtk2EtBDS8dR5eXmgqOx4ZT8vvHwIt9tFUWE+k8oKmVJVwZzpk1kwfxb+/Pfwtisu4Ie/vp/gWIxndu6hua0Nv9+LrSgI23IAr1xnIHI1g7OEF+VsyaqcRFDm9MsT8SQdHT1MmlTKJeefS11NFU9t38XI8CguVcWS43cbICRqKvNIGCbvu+HtvOuaS/nEF7/Jww8+hdfjzfbv0xNz0iEkOs9jijeR0tSzLYGZtPjhj3/H7+95EGlbuN0uZyhGFeMAR5FD3yV3VCC1Qt2UFi6pUJRXxp/79vJc8CSaz+PIqY+b1TlrPiBnCStYmIbB0PAISortGBgZYygQxO/zMLmukvr6Ohqb2vj8l37E7+55mHBfB76KSjZdcSnr1q2mtLSUfXv38cILLzE4GKSurobZs6aipEpBO8UU1jXd4TtIRzjUNK20IsQ4/QXTskGo+LweXKrqCIhI6Sg06QJpWpSXlSKBvp4BcLnQNA0hFFRNc8o5Rcjrr79m9Kb3Kdahg/uzXbSdjnBYjsCoSkOD2Oo4BPu/qwSwP/e5rbUPPr7rX7v6hmcrbq988qkdyuT6yby6ex87nttJUXERi9auoLuzneajx0FTWbRsAVOn1isv7zlW2HRm6JpQKLL2vbd84py77vhxe3p+4D81abjzNuvDH/l03ban9n02Ho3aq9cuV7xeL89u38FgXzfSSOLWXVz/wZt5x/vfS/3MUiwDutuGOLRvH3t27eHQ/sO0t7QT6ul10Civjs/rRdedPrZtOQemqKCAwnynpxxPGsRiCU6eaefQ0dM8koiQV1TItPp6Ovvu5dDx0wSCYUSXID/fS3FhQWqeXIyfdkuf/nQbMrVzTOTw6c/as5MhFqUjcywW57P//G1Ky0p473uuoqd3AI9Lx+N1YSYthwWY241QBKqqcs6aZY5ScGiMwaHh1IsrnL0UnFSZUSA8zPBWMGJECFoxTGETxyRhm5i2iVAUBvuGECneAUiELZFK9nOm242qIrAlGKaNqijoqqNy7EIHl84ful/mlUgrmtebGriRb7gH4wHJXP68QVlJIfPmTCc4OppRW1YVgapqtLb18sdtj/L7ex5mtLsbT3kV57/tatavXUFBYRFHj57g7t/fS3dXD5OqKlm+YiEu3YVlmpjpi6eWtwRGgnT19GGZBiXFBVROKksBmpBd9CpSlGFHK1CmyGVSSlatWMzr+w7j8Xq54PwGwmNjdHYP4M0rRKg60ViSWCwqVGETHgt7Vm14+18Wr7naGg2FRyVyNM/jjSqa0lNckN9ZVzvpzKc/dn3z8mVLItbOndyWcQgNGls32vwXOgPtAx/7XO09D+18sae9d7rm9aB5dQIDI3zrWz/H79V593VbOP+izfzp3j/RfPgIKzacw3XXX8usOTOprJrEd7/3S3n/nQ8Yg4pV+dLLx25XVeUyy7rtP7l1+IQQYD//yrGvBQJhX/mkMnP27Nnazpd2M9A9gOZyU1A7BZfXwyOPPMHjDz/B9FmzWLlhA+s3r+fKLRfznhsvJhCEE0dO8+quV9m3+1VOHz/BcE8vJA2SmkZ7wqSgIB+vx4uuqqiqIM+t43dpWD4X/mQBS/11vDh0hiONLXC6FZ/PRWlRAV6vG7dby5KLciH8cc1xmbsR/Cwxzlw+nchZi+FkB8lEkmAwTGgswtxZM5hUVck/fvxDTCor4hvf+wVnmtqQEkLhsMMwM2wSRoIP3fwuVi6Zz/YXd2OaptNKPHtBp0yzFyQeqbEibwqBWIRRI0qVr4jjoW5Mt0XAGGPUjmEIm2RKsTizRCWtLSid7geKSiRuEhgeJRoMgrRweb14fF7y8z3c0bWLxkQfbr8fS1qp+QY5ju+f0UDM+XdZp6CSNCyGAmOcbmylpLiAeXNn0tnVx69/t43f/eEvDHe2ohWVs+GSC9i08RwqKys4cvQUf/jDNtpa2iirKGPZiuW43TqmaWIkk5klsMJ2wOLTTS3EYnE2blhJaUkRz+94hZOnzzB31vSsA8Chgrs0FaGrdPcNk0gaJGIJ4rE4q1cspPor/0hRcTFlpSXct+1xIjEDt99DY1MriXgMy0gANsmo7dr7+tglCBVU3RGcAVRVQdc0Dh5t4ZnnX++qmXXevsqyopdmzJj83F/u+9nRRHKnyW07U2jNFvFfISum7Xj+wPf6ukamL1+5LPnVr3/BFYnF2Lr1R5zcf5R3f/AW3n/zDfz6jt+y/cF7eNfNH+EDt7yfwEiQjt5hQnGbE8dPi/q501zRSMwaHAheev1NH1ty129+fOg/PBuwdavCbbdZV2750MIdLx16j7SS9rJli9S+vkE62rrQPX7mv2ML0xo2oOs6sWCQaHcH3UePcvd9f+E3d9xFZVkRi5bOY825G1i8aiUf+PT7+OBn3sdwX4LjBw+x/9XXOLT3IGcazzA6GGDUHAKXG4/fi9fjxq2BnTTYVDyLKyYtYkp+OX8cPIilOfWbDc6WnVyhDHG2PGCqJn8TRmImI8hkBzktS5FTQ0tIJgwEkrvueZDVq1fg8biYNaOetauX07BhHd09PZy3cS27dr+Oqqr09Q/Q09PHSZ+XcDhKVeUkvG6Pc+AVJaOjn+afKan0vCc8QtQwMKSJy1IoER7qCssYio4RTIxR7s9nX6SLNmsUIZT09D/CBqlIEkmb/sEAieAYFdWTeMel52GZBmda2+jqHeLYYAcH20+DpuNxa/j8bseJ6i4HOFOcHr/ILEXKZlRO8qQCLiejMA0K8/MYHg3zje/8nN/8fhv9be2IgiJWbdrMhg1rqa2tprmpmT/+8VFaWjsoLSth2YpleFwuDMskaRiItIxaCqTUXS6aWzvRVJXv3PYpptbXEo8brDtnJV/5xo/p7hukrrqKpJHMkLM0TVBY4KW9rZ3TLd0UFxWja26EouP1enn2uV08t2M3nd39IAWxsQi6rpLn9+LLK8Hv8+H1+nC7PZaqqEiBtEyLRNIkFokyFh4T4VBUHQ2Ga7HM2p7ewNUnG9vs8snnHCkpKXh49syp2x760+0nTGubc7O2bhX/fzICbSwcfxvCtr/wxY+7yisnEW7r4h8/fyvf/tr3uffOu5kzdxa7XnyJmllLee/N76N/cAhFERQW+Nj76l6O7dvPRz71KZqbW+Qzjz1GS3PfBcCh21588T+GBdx2m9BUlVNN7d8Mh2N6VXWlWVFRob366l5kMk7JkqWsufwC1k/yg5ScCqjsQbBg4VJWKRAdGqDnxEn2HzrIs899E802qaurZfGqVaw+dy1LVyzj0qtWY1nQ2hLi+AHHIRzYd5CWplZG+vrATILLxdPxUzSFhphVVMVkfwmnI/2ZlqNIq91LOW5pNmfxA//qNo6Mhl/OmH1mjj/7OrZtoSgqDz22nRdeeo3PffoWTp0+g8ejUT+lmng8wuwZk9FdOksWzyU4GqSvf5DyijK2fv0n3Penh+nvH8bl0rHt8d5ISLAFaEKl3FVEtzFM2ErQExumLx5AhAQx08SlqFS5iiiMBZDWaEZFWKRaH7Yl6e/to7qqmqnLFxAYHqG9vZPy0hLWLF9KRUUJuq4zGAjS1NJBc0srbR2dBAYGAAVvYSGVFaW4XVq2q5Ir7EFa9tzJ0mprS9n16l6++rUfcOroIYS/nOXnbmDDuWupra2lqamJn//sDpqb2ygqq2DpkgX4fV4MI4lhJEmLoqYp0M5orsLIaJDhoWG+8ZVPUVtTzsnTrUSiCcoryjh/8wYeePAJamuqUmm+nWlRVpQXExoZ4eEndzAcCNHUMcixE43semUPydEhcPkoqaqmurqKmupqysqKHMzA5UJR1ZTipK2m18OpKEihpDAGi3gsTmBk1FEc7uyUA/292ljnwJKe/uCStrb+f54ye9P2yTVlP961Y9uzpgMWqhnixH8aAxCKW9F1YkmTk6daGAtH8fn9fOAjN/Plz36Re39/Dx6vh+62dna9/Do+n5tjR0/w2p6DtB45wbQFc1i8bDmtrW2ApHdwuDwNaPwHx3yty665eeHOlw9dJrHsGTOma6HgKJFwCISgcMYMNk8rI97cyh33PMWN77mUsTyNhw4coyjPkeoqWbKMyWs3oBoJQr3d9J8+zc4Dx3nkiedwC5gxrY6Va1awav1qNl54Lu9457mMJeBM4wAHX9vL/lde5ci+A7S2ttEX6OaVzuMoeYW4fB68buGkfUI4SjQ5fPbcdlxGImy8WnWqzLRzoEHGcQrGIfGpVNi2bHRdJxpPMKm8jPnzZuP2eZlRP5lINEpbe5eTtkZCDAdGycsvoKamhsDwCC0tnWi6dtY4bq5EuMQQFnESeDSdGr2Iam8hESvOJFc+PVaImJmgJxxkzIrn4Bs5VF/TIJmI84VP3ERlRRkJI8lwYIQjxxo50XSG53b2IwSUlhRTU13FFRefR11NNdFYjANHT/KXx7czNBykrroMK8WQE6lfMj1urTh7DX3+PH57z2PcfMMnQYGl6zayfsM6Jk+pp621nd/86nc0nTlDQb6fhYsXkJ+fh2XaJOLxrDgJuWPHTuahaoKuzk6WLZrFjKl1NLd1I4WG16+TSJqUlZehKCpG0sqVPcCyTLxeD5On1NLW2ctTz+/mqe27IBrHVZTPrGXLmDFjOjV1tRTkF2HbEItFiMbCBEMhjKSBZTky5LbMLllREAhVoGgu3G43JcXFSlVVJcuXL2FsLCw72jtk85kWu7e3Tw+1D17aPxy+tGbmpu0LZ0/+6pOP/O5lW2ay6f9UNqC5XWqjmbRm/uKX98gP/8P7Fd3lYjQYoqy8jIuuvJxnHnuMa2+4gRNHT/DNrd9E8/gwR3rxltUye9kiWts6+ebXvsFQfze624WRTP6HL37bbSeEEHDsZMsnxiIJUVZWYpWVlyuDfX3YlgGKjTvPh1cV7DnVwvGWXu78wxN84KPvZmeel6glSYQiDAfHUACvy0VhYRF1513Mwis8EI8S6Oyi4/hJ/vz0y9x19zbyXBozZ9azbM1Klq1by0Vvv4x3vP8yRgNw5ngTB/a8xqHX9nLi6EkGenqJDw2DqqD5vPj8PnwpyqmuqqhpdJ2sdn1GMSvD+rTxuN0pWW7TEd0cVzmIDKU4WzNITCOJJlx89wd38NSzM6moKOO8hjW4XG5WrVhMaXkp9bXVNDW38vHPfQNVKAwMDKFramrQR2a2/WQv5eQsQeI8FTyMB41CxcOYiBPDwKu7KLV8JG0X0wrLOTXcj23KlOPLEqFt28bv93L8xBm+891fM2/uNL7+lVu5YOMqbAkDgwGa2zppamqnubWDBx95HMtW+NiH3suy+TM4dqKJ400tGb2DjIpfjsiRbVug5fHoUy+ya/cBPMWlvH3LpSxduoihwRHu/u3dnDx5kvzCIhYsnI/f78MyLRKJRGpYKlf9541zTJa0iUWjLJw3i5HRCNG4ze49ryMUwcaGdbjcHud7MI0UiOzwGxShYJiGM36uSYxEHLfXz5wlC5k3fw7lk8oRQhCJRunp7SESjhBPJJzPk5pWVdOj1SKnIyQUbFNiJaOMBUMkTQPLMp0lMm63yC/IE8tXLVVCoTHZ1tpud3f3ic7e4AUjo6fOn7Hwott/+pnrvnDRjTdG/rOS41p5WdG2oWDin1/d+Ypt2ybXv+8G8vLycbndlJeXk4xEmVJfz2f/5Z+4+zd3MtQ/yNXXX8/m8zZRXFLM89tfpH9gmHavm1PHj8iiooLB9v+4yIf15e98t/LnP3vkWsuw5NRp01UjmSQRi2YGYeKWxameAOcsn8f2l48iVAVNSEcGStqogKrqqKqObUkCgTCB4TAu3YXf76W4oo6Fs+dxzrtdGMFRuk+douXAAe6690Hu+MkdlBTlMX/JIlY1bGTF+jV84NPX49avp6/b4tjBI+x9+RUOvPYaZ06dJtQ/RMiW4PHg8fnweV24XRouVctkB2m9i5SyHVJKXC43Lt2N2zIJhkbHi/eJ7IIRMmq5IvXwmZw63crpxlZcusbdf3iQwqJ8Hn/8OfLy/VyweT1ut4tQMMzoaAjbtMatE3uj5qzDsEtiMyTiIKHXDtMUDeBGo2skiC5V8hQXdkQSk8Y4+a7MWxbOpt2qyjIWLZyFx6VjGianT7dimCYVZUUsmj0NO2nT0THIlz7/cW777s944JHHaVi/AlXTc0Y2HfKPIrJTFtJ2OjZoGs+88BqKlFx33ZWsWbmIU43t/P539yFtg3kL5+PP82ObNslEMlNipUejc6eX0mCjSN0XyzRRFEF+fgGxhMn27TvZ+dJuquqqqamppqq6MtW9Sc1+2jaKqhCNxunu7SY86nyPU6fPYNnqVVRVVWFLyehoiLFgiEgsimmZKDidA1UIhxNATpAQCopQsG2baCJONBYjkUhip2dPUm1JW9qZxS5ut1tU1UxS8/Pz6ezstoKjISWWMG5971d+fe6Vb3//zY/+5bf7aGjQ2LnzPyQ2qm3cvOyO1vYnP2Z6Xfmv7dghW880i/MuvhCX280j2x6kfPIUCgry8eflI1SVmXNncv17b2BsbIx4IknD5nMZG4vyza99W/F4XKKyovjlw8CWLRXy3xoOSmMETzzy6rvGIkZ+Xr7frKqu1oYH+jMUTKQTfR460srNy6ay9dPXIQQcGokzGrfx+H0oAqyRYWLtLcS724gND5CIRBziiuZG8/nxFhZTUFVJxdTplE+fxsqFSxGWSbi/h8HG0zQfO8yeH/wMvvMD6mqqWLRiCcvXrWXB8mWsvXAp0r6V3vYgx/YfYN+rr3P0wGFazrQR6B0C2wKPjs/vweN249Z1dN1xCEoqEqXFQcSbyXinUlOvx+00voxkitqsIK3sfH0ykSCRSBAei9DW1o2mqjz6+PP4fV4S8YQzDyDPohllqIZp0U2HBCDTpB7F4eLZgCFNxmTSeZeW5FRwEKEqzjBVZubCmVhSFAXTkpSXF/OFT7+foZEg3/7RXRw43IQlJeUlBXzsQ9eyb/8J7r77PiQ2U2prMEwLXdfIyOGnZrYVkaVDj9NBwAbLZMPGVaxYOo/ungH+cO+D5BXkM31aPYaRwEyaDpiYomVmNwnJ9ABFpnTJYfQiUzLfCEEwFObQkSP4/B50VSEYDFJVNSlnjZpEUVVGgmF6+gZJjoXILyxg1TlrmTVnDlJCMBgkGAwRiYSRlo1QlJS6M+PnJNIUcqFg2ZJQdIxoJELSSGSwCkUR4/QLNZGV7jRNE2PMQHfpTJs+RR0aDNDX02sODI0t2rXn5Isr1115w96djz6UavH/u05A++E3v9Q5de5520ZHx26umT7N1HWP9sff3A2KQkVNFe99/434fT6iY2FGRoLMnjObSDROLB5PkSkstj/3otXX1adWVeWfePqxu/cJ8Qdxlr7gG23nTktKqdTN2nhDPBpj/oK5iqqrxKIxXLqW0nCTqFIwZkl++PwhltWUInQXR4aT+Lw+kt09hE4eInD8ALHOZrDDILxoeXkoqo5pSexYgqCZpA9Boy8fX1UlJdNmUjJ/KSUz51CwbA3r1jfgVyHU10fbkaPs2n+ARx96ApeQ1E+tZ9naNZyz6Vw2XbyJa9+ziXgSWhr72bdnP6+98hpH9x+gs62V6NCQ8xD6fY6UuMeL2+UiH4Hm0sDI9o1FTv0vJei6hq7pGJrmDCGJFHKf3oqbo3Gvqaoz0pxMMpJIOg+5nUtASulN5kzaiXGa/jlMnJw9YJm0WQiM9MhzjmCnSIuZSBCKhmXa+L1etn77Fxw/2c4lFzSg6Rr7Dp3mk//8Yz51y7u46b3vZN26Zdzz52cRKYFWkZL4tsV4erHMUVkCGwyTsqoyNq5diZm0eOyJ57FMg1kzZhOLxzNRUdUddSXTMLAtG1VV0DQNhKNwnCZiicxastSosNCwpCAai5OIx9B0DdNIpA6a7Yzw2o5waE//MANDQaSRYPqcuaxdv4aCgkKikSgjo0FCoSC27XA1FDVXc2F8MZbeTxCJxgiNhTCMpCNYqqjj9VOFOIswJjPcDwVHpQmgrLwEn8+jdXV0WqPBiP/UGfPBjRe959Zd2/94u2Wfq8G/nQloUiI2Naz6SSDw3PuGBgPiw7d+VObn+0UwGKK2rga320M0GsXr9eDy+AgEgghsZz5e0Tmw/yDbn3gKX77PKq8o+poQwvj36pAU59+6+SNfWBKJJpaqqpB19XVKODjmeE1FyayKsiwDl6pieLy82h3CjoQRQ4OMnjzGUONJGB0Cn5f5q5dz3nnnsmrNKiZVliOESiIRYzQwQmd7J8ePnmTf3kOcPHqcaPNBuvbspGLBckrXbEKvmYyQCfK9HkrXrGXqpvORiQijnZ30nDjO48/u4r57/kyhz8uc+bNYs+Eclp2zmgvfcSlX3XQpwRE4c6KZA7t3s/+VV2k8foKh/iGiw2Og6QyOjlFUkI/P4wIbdFVNbSlzBnBkSr3Itu1xPUYp5LjS1ev1pbAER3MgI01iZVWG3lSfg1wBn7OISzlkpty9PuPJOrmqP45kt0SQl+ejsaWdA4dOc8GGNZjRELaicOG5SzAtk0ef3sWPv34rqksjaZj4POkRZ9uZjUztQpRy/K5BO301K8a8udMpLini8LFTHDt+mhVLFmAYRophqYKiMDg4zNDQMJHwGKbhiHUUFRdRVl5GQX4elm2R5S+mZyCc+QMhVCzTxrYlfp8PyzYpLC52iD6Wk411dw8TGAmCbbPqnJWsWLksle4HGRocIB6PoagqmuKQr5xsKcsSTW8hQnV+GAkGiUYjKWBZe8NkZVbxPTtzkjuJlgU3HYzC6/MwdcY0tau9yx4ZGeXQ0bafLV1zeXDf7sfuSetq/BtMwAb1t7/81pE5iy/+7akzAx989NEnjM989hN6aVkZkWicpBFzxkGR3HTTdRiGiSpUVMXNSy+9xCPb7pdG0lbLygr7Du95/M9CCAHb/k0kctvAgADYu/f4peGoKUrKy8w8v0/r7exK8bwVFMXJAhRNx6XpGP1tJE4dZejkEaKd3SChatZ0Ln3fVVx99UUsWbYEn18lnoBE0kpx5BXcuoLH5dz7SCjC4YPH+NMDj7Lt4WcYePVFRlvOUH3ORgqWrKYvmqCzbxBV1ZzuQmkFM66aw4prXVjhIP3NrbQfOcqvfvcA8e//jJJ8D3MXLmRVw7ksXbuWGz5+Azd/5gaCfQaNx46yd/frHHhtH6dPNDLQ1QeWCR4vXp8Hr0fHranoqoKqOLWgqqqppRwyp0OQLRV03ZUa9HERGgtlOQUyu0Mw23HIiSJvUObOqguL3BLh7JW+b5z8TyH1zp9cLp2unj58Xh+6rmDZNknDoLe7l5n11ezYvZ/Gti7mzpqakTVzrmuB7Qzd2DJnB6BwSgwbmdr4bePzekgkLfbuO0RBvg+vz0MikURVNCzLprm5neH+YbCTFBUXUFI8iUgkQn9PP0OBEHWTa6isKEmVVbZT/qSk3NKlZn5BPlPqp9LT00n91HqmTJ1KV0cXtp2ko7OdcCSBpqk0bG5g3vw5JBJJRkZGCAwNI20bTdNTjtFxaCliNVk5QAc8TCQNgsFRTNN05OrPWqMghcjJCmVGC0LKXOp1+j465ZIilNR8hMKUqZMVIYQMBAJWU6vx+/MuemfX88/c/2J2ae6bOoCdlpQo1161+gu//MOLl7Y2ttTce8+fzMuvulLTdTem6SidJpMWa1avQAJHjpzk2aee5cDrryIEwrKkFY6ZlavOffv1wO//XSRy505LUxUGhwJXGAmT2poaYSQSJJJJFNVZtY2ig+4m3HiKob2vMnB4H0QDCF8xGy4+l3e+8youurCByqpionEYDUUJhQyEQmofQEoSNA5SE3hdKiX5Ps7fuJrzN67mnz73Yb7/07v5xR330vbIHyhtOUX1hW9HLy0hmUwQSZiMdQ/R0RvA5dYp8Psoq5vKornzWGFbhAf66W86TeOxo+z+7g+Qsa9RXVvH8nPWsO68BpauXMp5Fy/DsqCjNcih/Qd5bdceDu49QFtTE4GuPgft8njx+rzEkkkK8gtw6Vpmk216k29mLXhakFR54xrx9Al16S5UVcG0bEeiPAMFyDds7iUTYTIsh7OIw2fhFbZTU6cZz6Ztousq8UQSXXdhJBNOZiNtouEI8XiCSCSeos/KnOGaVEQ0JMK0sFUBqpJuhmXeb3p6MTQWobOzm4qyMmzLzryn5rYOhrt7qZ8+leu3XMYF563F5/PT1t7FwWOn+dXv76eztQtdUygpLnTk3XAWqtrO6iRHUdytc8WVl3Hq9Glmz5mFy+XCsm1MyyAyFsSluznvws1MnzGdSDTG8NAwodFRB0NIiyUwfqObzFk5rSgK0VicYCjoZC6qytk3Oj0C7WCDIsUXyCnbpDJOUt427Sy4KbIOrXZKrTBNQwTHIsrhE51/+uQn/2npj370zf6/Rs/XAMmWLcptt90WuPzqm971qtH41O7nns/r6Wg3N11woVJVXaMIRTA8HOXQoYMcPHCY0yebnOisqLi9Ls4/f5N45JHn6Ogd+erdd9+97cYbb4zxVxYepBmC77vpk7P+/PjOFYowZUlJoRqNRNF1HVvCaDBCLJ5AaG46nnkWZITqGVO5/IobeduWq1myeD66C0ZDSVq7nEio6QKXK9Wvx0ZXBD6Xit+j49LUjCe2TAspYFp9Hbd//5+57JJNfOSj/0THkVeIjQaou+I6XJOnYCQTqLrDgDMMm4FAkL6BIbAMPLpKcUkJpUvWsG75GtwCYoEAPadP8NqxEzz+1Iu4FMn0aVNYu2EVaxrWseGCjVyyZSPBMWg73cWR11/nwKt7OHHkKF0d3cTae+hTelB83hRbzI1L19FSfH8NgaZqKIqTsmYigxiPJaiaisftyJOHxkKQA6xlO43ZryVXQp10VMyR6x6nWSAYJ4mWiCVYOG8mqkvhdEsXS+dNJ5mIY0k42XQUl65QnJ9PIp7M6gQI53PYQuC1BJvy5nA6MchJYzgF4imoKUdAih8RDI0Rj0bxer2YlommavQNDDDc20/9tHq+/NkPs3nTKrxeN3teO46m6Vy4eQPlZWV88Uvfoqu7lzy/J6UO5WQXWYxQYFk2JaVFbNp4LgkjSTKe5JVdL4NhofvcnHfRBUypn8LYWJjBwUFi4TCqqmXu6bimTrqIko5LVRQIhyOMhcdQFIEQKuPppKkMQQFV0ZDYxGMJQsEgY6EwiYThgJyKgtfrIa8gj8KCPNwp0DjdPSK11lwoCrVTJistjc3mSDA26bFnX7tTU9VLTeuE+lcFQZz0YIv6+MO/e3nzRdc2nHYpv+nobFv6u1//hvziYqkKKWLRCIlYFIRKQUExtg2RsTgfvOX9fODm65WOjh7z0L6Ddd/76R8/C3zlr2UBafT/wPHGCyLRhJqf7zV9Pq/W291LIBhmeGSU4PAIxOO4S4rYcPX5XLvlcjY0rKOkvJCxsEXP4CiWZeNyaWiagrO/U6IK8OmQ53Y7iz0VZfwDL5wDAmDZNra0uPT8tTyz/QFuuulT7HlhFx2P/JHat92AMrkOIxFzqkZpo2EjVUD3YCVMul57nWNH9hPraMZfVEj94mXMWrmaRWvXousagf4Bmg4f5U8Pb+fXv/gthV6dWfPnsXzDepatW8fVN17De2+9hsgINB5v4vVXX2ffy7s5efQoQ909jPUnweVG9eXh9/vwuN1obpM8VUdJlQw2WeJMZoZe2lkGoBQ5aX6WButyuVJIvulEkrOoy0K+cUx4XBUhJW6XizMtPTz3zCvMrq9l94Ej9PQPUFVRRktnDz2d3fzDLe+muCifcCSGZRrYlpaKiBqKoqMJhameEgo0H02jwzkrwGVmGE4RikPqkTgaArYkYSbp7e1HUxWuuWwzk2vLKSou5OjRU/i8HpKGRSAwwty5M1m1ZikvPbOdSLiCgoJCpG07qk6STNquKCCTFtFolILCfB559CmO79uL4vXQsGkztZMnExoLMzQ4SDIWR9PUcci+yFkAlR78Ss86hCNhIuEwilBz5N4FWflqBwC2LJvhwRG6OruxQqOofg/VVRVU1NeQl5eHaSbp7Rumo6uLrnAMT3EpNZNrKCjIA2FjW2ZqotPG7dapqavWWltazd6B0CUr1139/ldf2vbbNysFchAIxwm88MwDB6SUa5avvfJ9PQOhTw8OR2YhTWklkv8fbX8dJtd1pe3D98HiruZudYuZ2ZIsycx2zBQ7seMwTNjJJDNJxnEmMJnAOA4nDschMzPIlgUWM6ulZu4urkN7f3+cU9XVysxv5p33/XRdulpO5HZX1dl7r73W89xPMFj2yKZHmDFrJnd+5TMsX7GYdC7Hpz/7Ee397/6w6OweuvuTn/zCr++//9sd/6kfYMMGKaVUZi646ELHcQhHajly9BjHjx5DZPMQibJgwUyuvupCbrjhcubOn40loKMvzcHj/Zi6Sjik+4tfAwNBWFd9U0/IIGRof39zVf7+NqsooCkajusybWIjjz72K9773s/zwqPP0vH4n5h8y3vRm+pwrSKK8JCAoZvI3m6G33qNkSN7CWmS5XNmkSsUOPDCkxx48hGI1tAwaxZzVqxg1pJFrLjoQopFm67jxzm+421++ZMHcL9zHw1NjSxbuZz1F6xnyerV3PWpd/Hez76L/i6Xw7t3s3vrFvbs2MXRQ8dJ9Q2Sdlz6Q4OE41Hi0TC6BqamBFgypVwGjg/aLrWgxooxQQAMCZkIT5DN5nA9D0WtmMNTieuutC9RPpU9IentHWDjxh20tDTy1c99gMeff5POvn7q6qu5851XsmrxHE6d6mLGrKm+A8918TwPTwo0VcfS4en0QbLCRuil5qA8g5egIIOyX0h/4aZTGfKjaebNm01LQw2dnT2EIlFcD157cxtPPfsKl116DpdfdhGL5s3ljeefp1gokEhUIYUPhS2FvPgTFkBTqK5KsHXLDl5/5XWUcJSz15/NtJnTyeZy9Pf141gWuqaXDUKl0/7vwk0EKJpCLpcjm82iadrf91Sk76REURkeStF2ogOEw/nnrOD66y5h9aoVtE5qJZGIowerNJfJc7q9nddf38LvH3yS/Tv2U9VUT+vkFsyw6UfSKQqe61JVXU19Q4Pa39cvjp3q/rfvfe97j999992jZ14FzmhBPuQF+XsO8It//dd/fen7P3v+SK6g6lfecKUMhUxF02DpskXMmjcLwzQYSaUpFi2Wrlii3HD7TeJvv3sk/spb+7+lqsq77r33oPp3LU5uJhQyZE3zioW6YTA0OKj2tR2lunECN995He+89RrWrVlKyPSDUxzXw7Mt6iMKIdXE9vy5cViHqrBOImwQCell0o5EjpfiKyVY5pmXEn+opWkqeB5hXeP3v/seNxeLvPHcBrqfeZSJt96BZyrgSQxPkH7zNXo3vg7FISbPms93vvFFzj9nNZqucrLtFG9u3s6GN99m284DbPzNL9goi5CoY/L8hUxftoqVl11B9NZ3YRfy9LS1sW/nLl760jfRXYtJk1tZtnYNZ517LotXLufya1aiAZ2ns+zatpOtG7ey4+0dnDhyjMHTff4LCYeIxKKEIxHCho6h+yemrmsIUaL+jiUZVQLAfG+CMu5UOnPplf/eGQYo0zBwikVOdrTzztuvpjaZYO2axaxfs5R0JouQvq7hd797ghdf28xHP3w7hmngeo6vpHM8Hz6iKhx3R/3SvzJpaJxmIgCulAGmAVHXcZk1dSLCFRhmBMvx6Oru53s/+C3JZIxNW3aybv1qJkxoBtX03ZPjHgm/mlANHQ2VSNbl1NHDPPboU+A6LFu7hoVLlpLL+Se/YxX9xV/qlShj7ENZmQYkZfnOn8llg/7HGZMWCbquYlkOp092kB0Y5KLLz+Gf/vFDnLt+FboGRReKFtiOh+X4sBIjHGHhormctXQuH/ngbfz6t4/w5Xu+z6E9+5g+dw6Jqri/CagKnvBobG5SM+m0l84UGx74w0tfUuBuyet6pUfnP0kHvtd/hfPnm/fc8y9tsxdd/tzhI93XKJrm3XDLdVoqlaalpR7HdclmCui6geU4jKZSfPhDd2qvvLzRO905dNu1N33gvsf+9sttpZFfgPrWNmx4yL348jsv2LTt0FQ3lxNG2FQ//pmP8fF/eC9zZkwEwPagYPmIbF3TqI5HqY7771zR8bAcj6hpYOjquLKUipj6ckiNrKDXSKWiYROEV6h+b6tg+ZLPXz3wHa58x/s5tmcfAy89Rf3l1yCEZOjFZxjauoGLrrmCdauXcOL4Se774c/52S9+x6qzlnLpxet53x038qmP3klv/xC7dh/kzY1beWvz2+zZs4f2rS8BJlrjFKbMX8Ss5cu46LZb0RPV9LUdp2P/Xl5+fROP/OVxopEws+bM4Ox1q1lz7lrOv/Rcrr3pXEYLcGR/F7s2b2b7W5s4uGcfXR3dFIbToBuosRijeZdELELENHA9EYiR5FgPQJaAqUqQXizL14VyfLcyBlxl3EAwkOmrCnV11bz65jb2HTrO5NZWtuw6wNyZk5k6uYXqRJywYdLS0oSHSv/AKOFwBNdxONHWRdvJNkKmhpB+hqMMOv/jAIElhFnplC3zAj1suwiqJBELYzs2mhnCMMLs2HkAK5uhYeYkvCCXwAyZoIVR9ZBfDUmBdCBsKczSagi/3YVX6CI1nOLhzl0UillmzJvHqlUr/bShwWGKxaI/oSlHo5fEVJXW8OA6oCoUbYd0JlNmSVYmPSmBS3NkeJS2g0epbajjF7/6N+6683o0FUbSLp7wAhGR7zspi4Jcj7wryQqBrmt84h9uZ9XZy7nzXZ/g+L69TF2wkOqaKl8jICWGbtDQ1Kh2nO4UPf3DH77jzg9///e//3l3JbTnv4oHlyxY4ImDB5W5s1u+0d2fuvrF515Sli1fTFWymlOn+2hprQvkr36TamQkxbzZ0/nQR+7gW1/+nrJ7/6kfSCnXK8pXZSXv74qr37Nu+562x0f7RoyFy+bz4x9+nXPPXkrBhaGM5TeAAqm0KiSu55YTXlUFDF0jHJhdSuEWlbpv5HjkVpmEW26ajc1ZbVdgFT0KtguKSi5fJFFVxXe++y/cet17GN2xgarpM9FDBkNbX+H299/FD77zZYYG+lAUjdF0mv0Hj/LWW9v50r3/gee5zJ4+hfVrz2LNqhX80+c+jqoqtHd2sW3nPrbv2MvWbXvYv+MtTr7+MJg1zL3iemZeeQMzr7yO5TfeCoUs/adOcXLvPn77l2f5yQ9/Q21VmPmL5rL63HNYvu4cbnz/Tdzx8ZtIDcLxAwfZvmkr27Zs59D+Q4z09pLuKoKhYcRjxKJRQiGTkGGga0oACdUqYJ9j3ecztfOygm+gjOmFfKhIPEo4FCaTK7Dn0El27DuK8rwkHjZprE8yZWIL06ZO5oorzmPh4jm8tXMPbW2neXvXXoQQNDbV4Qq3DE5QKrMC5fgs1XIwqhiT8xKkIHmu54NhPY9MOgOKg6JITFMjmayiv28PeJKQamIWFBJFg8muSbMwqalqRDk8iKIqvJo7QYc1Qn1TE+vPXYfneQwNDpLP5tB03c9eoDKGvaKqqkhJ8jxBJhjRUlq6cgznpigqPd299B0/yvmXXsCPfvR15s2ayEjal/+qmoKuauO9IhXfQ0hQVA3Pg57BAouXzOXZ5x/k+uvex4H9B5m1eDGxWAzPE3jCpbqmRhkeHPayeTu2de+puxWFz0p5s1pK8tH+a0bHQQk3a8cOP9g5ecaiFX1dg3NtT3iLly9XU6kc4YhJOOQvRE31teye57Js+WJ1w5ubvNMnTk1+4plnd/V0PHB0ynnnhTY9+6xz650fmrFtV9srvaf7ai6+Yr18+vFfqbNnTWYoVQyUTYF0VtcxTc1v8KkqQkhc18MTEiEkjisC8qzC39GWy5uyMp4uE9yVPSHJ2S7pnEOqYFNwPLyAcKOoKqOZAlNnTMFyBFteexFsBzc1jJce5D++9690tHdw4MBRBgeGEMJl1oxJXHbJOVzzjstYtHA+mVyel1/dyO//+BB/ffgp9uw7RDQa48Jz1nLJheu57ZZrufH6K1m4eBnHjp/k2FsvMDqSJ1fdTNvQCCkBkaZmZq5cwbKLL2TWmrMJ1dbRdqqDV59+lsd+93uee+hpDu46jorKwsULufzqs7jp9qu44oZbWLJqBXUTmvDwSI+Mkh0cIjeSIVWwKXrgSonnjY0VHceuUOBVvF1nZNuOn1cH5aOhEo2EiYZNqhIR4rEwqDCayXKyvYcd+49y4nQ3r298m+6efoSEWCxMXV0NpqEHo7KxEjmVyrBwzXwaJjZwZOdxOg+1MXvBXKoSCfbs209dbS2appHL5ckMjzJl8kRamhqoqavzPQEINm3dTihscvFF5zJv7mwefuQZThxpY0GsidVuFSvdKqaJMFVCA9cjZBhss/t4Pn0MXde58NKLqK2rYWh4mOGhEV/VV+I1KONiDCuUlWMyy1Q6g+d6Y6O+UvxhcBXoPN3FQFsb//DZj/DAL79DMpkklbHRAnXn2Kxf/TtBlycEumH493zPw9R18nmH2oYkV111EU899TLtpzqorq9DDzQluqajKIoyOpIClLk//upnfv7EC98vTen+ywqg/MsTUpk+ueaL3d19V2x7c4O6et3ZckJrqzIynKEqHkZVghJIURkcSVOVrOF9H7yTL3zss7Kzs//LpqE+cXrDhqKU0pix4JKHuk71151z4VneI3/9saYbJiMpf06sGwaRsIJlw+BQiv5ggdVUJWhuqiMZN33qbtZFIHCFgutKwiHVn4uLCtFMibwTfECeBNsR5C2HvO0GG8hYi0xW4LJVXWVwKMV73v8unnv2eU4cOoQSCtPc5Ic7DAyMEInEUFVIZwqMjrYhpMDQDZLJKm669nLuvP0GRkbT7N1/mI2btvHbPz3GhImTqamKUSzkqW+o57xz1zJr1jS++o37eHvjBpKzF8G8BXQMjNDeN4ymCCKGTnUiRv2i5aw9+xwMzyXd3UnPwf28ffAQz734BiaSGTOmsHrtWZx17npWnncOl9x0DlYeOk/0s3/Hdt7euIU9O/fQfqqLwsAwwwgIaUSiISLhMCHTxNR1X2KsqJQThoLTvqSxL72vpaBD6flYHSFEOaAlHDKIhM1Ax+CjwjzXo6a2Ck1T0DUVY5wQpzR+HB81qlQIoIQs0xKQgbsSBU539bBiwTyKuRy2bbNg7my+/M+fxbZtlixeRGdnH9u2b6cxHOcqrYlGL+RvgPiBnrrQGHJtXkqfwnMlS89aRvPECaRSaYaHhv0bgxyDlvxnbvtyBrWikM3l/CuJqlWQYCgnMnWc7mK4s5NvfPdf+Me772I45aIEQS5jldBYu3Zs/OpfOXRd53R3PyHDYGJzDZbl6zDyGYupU5r47e9+wOWX3krn6XamzZhRNhpVJauVcHjAy+Ssmh89tOE24Kecd57Ghg2u9t+guiTcrJ08+pf+KdMWzBzoH16azeW91WevVm3LIhw2iUUieAEpR3gKhWKRWbNnqG9uepu+rsGWOQvWTFmybMXIv3/vFx9oa+u9pXVKs/vMk7/UE4kqsgUHVVWIx00Gh1M88uRr/PCnf+Rb3/4hP3/gT/zxz0/w5789wyNPvsze/ceIxmJMm96KrmlYtotQfMGLz4jz2XTlElEB15PkLJeRnM1o3iLveLilmCtZDmpCSJ8G7Pnx8biugx6KkKyu4aWnn0PVdVzX4x1XXOK76RwnKMf8haCqOkIq5HN5+voH6O3pxXEcpk2dyCUXnsMVl19IvCpOPJHg7i98nZdeeYMF82aC8Fi0eAEvvbaZ9EiKmkVLkNJPy1EAx/FIZXP0Dg3T2dfPQCaLiCVoWbCIRRdeyOILLqRx1myGs0XeevMtHv/jn3js939i8yvbGR5I0zKphfMvXsmNN1zAjXfcxgWXXszkOTMwImEK+RypwWEKo8Nk0zmyrsCRSmDTUVFVf0ZephBXhpSW7uTKWF9VChE47ZRxo1dVVTANPxsQKVE11Z9ayGDjVcbK6tFUlkWr59EwqZEju47TefAkM+bNIRGPsX/fARrqa/2roaYynE4zMjzMjGmTaaivoa6hDsexaWlpoqVlAqFQhAf/9BA7397M6uppnG02YnkeKirCA01IaiNRHkmf4EChn6bWVs4+dz2u5zLQP4Dt+A1LpUIPoVQq8ip++So/u9z0U87cHFSFrs4uhtrb+eb3/4V//uxdDI7YAfSE4OQX5YmNUtmXCRyckYjBC69v476f/5W3dx7AcT1mz5zkX8EVhVzeZsGsVhwMXnriKUJVSf8qICSGYeA4lkyns4oUTm0x0/Vr0XYK8Cfb/x2tX5Fs4Oobb9t+qrPng+3HT5lTZkxjyrQpSiaTIxaPBTRVBUVVsSyL2tpqujp6ld1b9zKQKS4b6B9+70gqfU4hkxa/eOB72tkr5jOcKaJrCsmEyXMvbeIrX7ufx596mW1bd5DPFzHMEKBh2R6DQ6Ps2HOEx595mf2HjjNz1lQmT2ygWHSRUsF1AwOI5rvULFeQyjsMZYukLRfb87HWMsi+KC14KUt/VhACPC/I4VAUUtkCk6dO5+3tu+nv6cfJO7RMncRZKxfR2dmNxDeaeJ4IhCUycHLpaKqG5dgMD6Xo6uymr7eXkaERIhGTyy+/gG98+36SiSqmT51IOGRw+EQHbQcPU7twKV7IRHhukK6roesGmm6iaDq2KxjNZOnqH+BUTy9DuQJmTQ2Tli5jwQUXM3vdOVS1TKJvcIQ3XtnIw3/4K4/+6Um2bztIseAyddYczrl8Je945xVcddOdrDn/HJqnTEY1DTKZLOmBUXIjGdL5IgXXw5Vj2YqqElRaZbttcDcvh6Qo5fDVscCEM6cLCoYebACl3aNixJDKZFkYbADHdh2n8+AJZs6bSzwRZ//e/dTV1fjuOE1DSEiNpOno7aEqHmdCcxNNTU1IFIqWy18eeoy//OEPICElHZq1GLVqBOG6tCQirGpt5KRM8fPevaiGwfoLziFZnWRwYIhMJhOIhiqRDX4yg6wo98upQUKQSqfLqsryuFQqaLpOb+8A/SdP8qWvfY57vvBBBlN+mrVAEgobCKFgGEGTsUJPUJndOJrJ8fPfPcbFF6xF13VefG0zo6MZVi6d7btNJRRtwepVS3jm5bc4dewU9U1NQaAsaJqqjgyPoCq0XnP9NY/s37Ot/5577lH/BxvABgnn6bu3/2F09vxlcjhlX9LR2e2tWbdalSg4juejsoOHRSBJVtfw1ptbONl2Wlm15iy3p7tLyQ0OcOWNV6n/8uV/YChdRFMVqhIhfv3g03zruw+Qy9mMDg/iujb5vEWhaBOJRKmtTdLYUE9zcx1ViTjHT7Tz9HMb0M0wZ62cj+MIvGATCBk+uqlnJE/Ocf0OsvS73aWfr9RIEUEGQPm3F1QCwkNIieN4hEJhVE3jjZc3oMfi7N19kOUrlzFt+lSymQJW0ca2LT88VPibjP89ZNk3r2oGiqrh2A7dXT3MnjWNqmQND/zmL1x24dmoisLhE6c4sm8/ycXLkfG4P6Nm3CFQLok1w0APhUDXKDouw6k0vQNDDKezWGaE6umzmL3uHJZfcjFzz1qFmazl6NFTPP3ok/zt17/j+Ude4Nj+02iGwfzly7jqhjXccud1XHPDzSxdtZSaxlps12F4aIhc/yDZVJp00cLxBCKYXWslOnGFx17T/JGqpgZ2VoVxkd8yUMUZmjYOmVZKNZYKpDJZFqxaSOPEhqACaGPWvLkkEgn27dtPXV0tquK/x5FImEw+T2p0lF07drFt1z6OnDjF9t37+O3v/8SbrzzO9PnLWLP+HPYdPkiXk+a8qhZWNjcwtyGBGdX50vEttGWHmLNoAQsWLySVSjE8ODjGdfhPNSRniKRVhUwu6we3auq4a4Km64yOpOg8dIh3vf82fvS9LzKcdsoBsKGQweubdvPz3z9BLl9k7uwpCDdwL5Zj4ASxmM6GTbvp6x/mMx+5gb2H2nA86Ojqo6tngKWLZ/sVrCuoToZoqGvgob88iRGL+WYo18XQDbKZtGdZni6F09HXfWzjhg1ZXed/9GuDB6h7tvzb9yfM/Ph7eto65jz/7EviupuuV4eHRtFNk9qaOGbYz01/6YXXee6xx4jGYqw6a5l+cO8utJDBJz7xQWxX4rgeydoYDz/5Ovf/5I9UV1fT0dFNf98gDQ1V3HL9pdQ31LNx614s2zc6uI7l32eq4ghX8s1/+xld3X188e4PkMtbCAHpvENN3KQ6ZtKfLiIDO2gFe8K/25bjqWU5u14GRhpP+PctTVPJ5LKsWHMWdRMnMjI4TM6VfPozX+ad77yBhYsWkayuJ2zoOHYRK5+jaBf8WDLNH1/6C6JUGaioms6Rw8c5e80y/u3fC5w81cmc2TMoFor+MaqOsefKihJPIBQF1TDRzAiKZSEHhvD6e3CG+vDyWaTnklY0+sJx2hLVmDU1JCZMoGFiK81rzmHKORfgZlOkOttpP3iAVzZt55GHHyei68yaN4d1557NuRedy2XXXMA7b72AkSLs33OKzW9s5O2Nb3Fw3wEGewbJDaQwaxJUJyLEI2E/T0CRFbl3wWbg1/7+JqGOEZPUioYfFTxEWWItyrF0obFF5vcXxBg+AEVRsCwbu2gRS1Yxd94c9u7eS8dTT4Aao3FSC3d8+DNcc+O1VNc0cPzEKY7v201NfZip1X7F+seuY2we7iJWXc38xQuwHZvRkVFfG6BWJDCJ8Q0/WdH9V4LSv1golk/h0k+tqRqFQoFTR46ybO0KfnTfv5AqeMFYEOJxnb888QZPvrCZlgmNPPvKFpYtnM2U1kYc1ynrMPz/hmDz9gOsW7WYTLrI8RPtzJ41GxTJm29upr62hpuvOY+855HOuFx91fksP3sZe/ceo76+zv9vqgrxRFzpy/YxNJy+UtfVf3PdHd7/cANA3nzzzaqiLLTPvfiWu7NZ+5mXn3rWm79woTpxylSyOYtIOMRLz73Gay+8yJGd2wjX1DJ/0SIeffhhRvtOs/q881ixcgmptJ+8u/9wB/9x/2+Jx+IUChYdpzq5/JK1/Oh7X2LG9MkA7Nh9gA9+6ptlwYUPpPSlq7W1CX7924fQDZPPf/pOMpkitgeZgksyHmI0b5OxRRlhVc74lGOiDf+09qsBKccqAn/ko1C0bGJVSZaftZyX/voILeddTCE7ym9+9EOUSIwJLS3MnDOHufMXMnPWTOrrWjFUcOwcdjGPa9toqn81UVQdIQXZgkWsuhZF8XBcGBzOsmfPfrS6RkgkEcGoSwZyXlXX0dGQQ0MUT50gfeQI2Y7TkB0B7ID5UPKa6v5XPQzJauJNTcQnTiIxfTbJqVOoqq5j4kVXsOCq66CYJ9V+mpP79vG7vz7NL37xIPU1CRYumsuac9ayct063vvpd/ORz7+b/s4ih/fs4tknXuDhPz/GkOMiazzikUh5I0U5Q4FYwRlQUc6wJI7nIY7PHZfjhrhC+KGlSrkJ6Hvn88UiXi7NdXd8kC9+5R/ZtHEroyOjVNckaZ7QSHV1EstyKTous+bM4djebRy3UlyqtNBlF/hl1wGE8Jgzby61tTX09fZRLBRQNXXMzFMef47FuI3tdX55lsvly7Lf0ihFDZ65jrbTVCXj/PqX3/Erlpzf80rEdR5/YQt/eWIDN119Ie+45Gzu/pcfcPRkBzOnNmI7pRuUJBzW2Xe4nf7BFGvOWsjOA8dwBERiYVA1FixeTHt/muFUgaqIieM6xMJh7nr3DXzyI18mm82SiMeRQhBPxNW+3j5yeWvlxz72hab77/9W3/90A+ChwC+w8dWHnp0296I/tqWG3/2X3/zK+dxXv2YM9vbz3a99k67DR1DiYc664BKWrFhJXV0d3R3tICyuvOISImGVbNZDUVV+/ZuHSaVyNDTUcfjwMVYsncnjf/khoZCJbTsoqsKKpQuYM3MSu/cfJxIJV5zUEs8V1FRX8fNf/IGJEydw282XkBotkrdcTEOjNh4mPZD1G33l64n/bHlC4gVpuCL4flKU8EvlCxhC+rPmJcuX8dJfHyY7NMiEy65Gq5mAPdRHf18n3a+9zhvPPYOZiDNpyjTmLFzE/IULmTptEnX1MRTpYOVyWJaFYzk0zW1h195DCOFRtF2+f/9P6Ws/QcOFN0EkhnRtpKqjGRqa4+B1dpA5uIuRw/twR3pBjzF/2SLOXnctc+fMJFGVQKLiui7p0VFOt7Vz6PBxDh44ytDB7WQPbmSgqoHqmQuIL1mFPnkqUtdIxmI0T5zM4oULWaPehj08TOfhoxza/jYbvvUfaPa3mDiplZVr13D1Tddw6VVnc8mVZzNnwXy+8fkvk1JdQrqGaZiB+aWiKVCefVVkEJb0GP8JNTnof5+hROQMqMZ4103pmtXc0oznujQ0N9LUOiGIGxd0dnTzwM/+wLW33MTEKZMByYncKKZh8FjHfg5mhknU1jFj9myy2QLpVLqcT1gpRAjYTBUmn9JGoFCwCjiOM+Z2LAmCNZ3enl7ygwP8+Nf3sWT+NAZSNrqqUBXXeerlbTz2whZq6+rI5XPUxFWmTGzm2Ml25IUrgtftMwpUVWHDpp1MndxMU2Oc3/71EDU1NWi67kNjmxopFi32HznNeavm4gpBuii56sqL+GrrD+nvH/CvAVJghsOKGTI9yxaRrbsPrwae/B9vAME2IIRA/cdP3fzxr377tyu629rm/fy++7x0Oqv1nDjBvFUruOCiiygUbQ4cOIj0HHp7utAjtaxZt5p83iMSDrP/wAne2rSDRFWCfL5ALj3Ed77x74RCJo7j+Ejr4A3wKS8OCLN8aruuFyTtSGKRMN/5zk9YunguM6a2ki9YZAs2yViImKkxmndQFPA8iVtqAgoZfP8xfJT/v8nyJiCDhyyfK9I6aRJ6MkG+twvH9dBmzEWraaJmxkIUO4/IDGMN9tDW18WJxx7n2ceepLq+gRmzZrJk+SLmzJ5JbW01tQ1Rdh44zr99+0cUbI9v/vv3sYsWNSsvIjJnCa5w0SMxFNvGPXmK9L4djBzcCfleQlUNXHXbzdx+x62sXbuSZJWJ64ETtAtMDQzdrwNsBzo7+9iyeRvPPPk8z7/wGkM7X2P0+GHqlq6hav1FjISj9J48jY5CNGxQHYtSO2cOZ69Yju469J9qp/PAAZ54ZSu///mDfOwfP8JHP/VB3vXhW9i37yBP/urXZMMhaqrNMW5BSWhVhm+cSUavVPiIYKqgBAVEiQpcjnIcoyHIM8NUKOvrU6OjfvQWgkJgPY6EwxSKNpve3MzS1atpap0ESoQhx6ZXOPyl7wRIl+kzpxFLxOnr7cZ2bVRVK0evK5VZheXxsiirEoXnkc8XUFQVJbgnCCnRVY1sLk/f8Tauu+1GPnDX9Qyk7eDkN9i0/TB/fWIDy5YtYXBklFPtPbgezJk5hY1b9pDJ2Ri6jqGrRMLQ2Ztl74GjfPg9N9LVk6Gto4/Zs+fguP7753kupqFyumeQdCZPLBqmWHCYMrGOiy48m4f++gze1El+tJquEYmYMpPOMjKcWf+/2ACQcI/y4Q9/OHXJJTdfZdvypaOHj8yQjicmz52jXn3tlRw4eJRnnnye2oZanGKKfGqEybNmMXXqZPKFIvF4jNc2bCVfsGiMJ+ju6mbuzKmsW70cIQS6ruN5vhTyVGcPR0+cJhQyEcJXe4FKLBYmm8kgpC+MGB0a5rvf+zk/+/G/AgpFRxDxBDXxEIPpAgIVV0g8b+yUFwFqyy//Rbl5J6Qcd13IF21iySS19Q30d/ci8nnCdXUgbNyCBboGkQShxslE5gkUq4A7Oki+r5sdew6y482NENJoaGomHI3T0dYBmomZbMasa6B25lzMiVNRQzqkUlin9pA9eojMyWNQTNM8fSI33ngHt7zzBuYumIXt+uyDwXQBTVUxNRVd9RtsmuIDIjRVZWJLE++7/R287/Z3cPDwce7/4W/5zR+eoP+NV8m1n6L+/MuJL1iAVciTz1tkMllOd3ahSEl1JMQVy+ZwzuolnBi6jgMbN/OTr3+f1ilTuPrWS3j3h97Py48/QTaXJ5GoCkjEIugFyOAOP9ZnKbXSZUVColImKMtxnBKpjDdtyYqYpYrOSAAW1RgZSaMqCqau42j+c1O0bKprarn/Nz8nFkvQ09EBsWpSruSpgXYO5UYJJ+uYPnsm+XyWbDY7xl84g6Q01pYfU0upikq+WAhAHEpA/xlDwHeeaqd+UiP/9q1/Im8FtKGYSVtHP7/+ywtMnTaVuvpa8gWL0/399A4XmDdrGs+8+Bb9gyPMnNLE4RMddHb3s2HTHuprkyxbPJNnX3mboi0IRaPBIeg3WzVVwbIdOnuHWTp3Irblh9heddWFPPTHx8hmcyQSCZ89GYsqIyMp8sXiCl1X+T/dAIB7ReDya7vvvvvWfeM/Hn17cCA9acmShdKyLOWF517iossv5KOf/SSvvfgSP77n80ybPi047XOkcza7dh8kHA6jqDr5fJ66ZBIziG4qjT0UReHHv/gTubxNIhHDDbBOs2fPoK62lqHhYQ4eOoRtWcTjcV55+U1efnUrF124hpHRDJm8SlXMRFUgZ/lIZi9Y9J4IfGdCBBsA5cVf3gACjbfrOGh6mOq6evpPnUJk06g1dYSrqqDKx1e7loNrW3i2gzRMlHiSWOt04raNzAxjD/aSGhlkOCdILjkbs7EFtaYOo6oaRQVvsIf8ySNkTh7C6ukANOauXMx73nMjN9x4Jc0TahkaFXT0jCKE8PmBho4RLH5dCSzRqkLIUIgaKqbm4bn+spk/dyY/+/HXee9dt3D3P3+Xt17ZTPHxv1Dfu56qtedg46EpCsIwURyb9501iwbVIz/UxerqajKrzqLr8mv45X/8iHWXXkDr9EnMW7mSHa++jifBKBNsZDlEpVLSU0oMVs6gC8vK7qxSUUZXILPLFwBZoRGWElPXQTUYGR6FgMqjKHa5fNYMg5/94NsYRogPf+LjVCWrOZxJ8YuOQ0gUps+YQbK6mu7uLrwSoafEJhx/ixnXky1lAxQty2/8KWM9JUNT6R8Yojjcx7//+31Mm9LA4LBFyNQpWjYP/OlZwtE4Eye1ki0UicTC5As2Xd0DzJreSjIZ529Pvorj2Jzu6CUSCZOMR3j3zZejqpI9+49SU1ODrmu4rhsY4GRZaPTki28ysfkdJGJR8rZk1VlLiTXUMDI8TLIqgZCScDiiKgoUi/as7dt3xv4XGwAEFl/lc3d/pq928rq0VFCi4bAYHRlV3HyK9eevp7quAX+a5dE8YQK6Abpu0NM7SF/fIOFwOICKqBw8cILNb+/i7FXLALBsh/t+8geeePYNqqoSuELgCUE4FCZZVY3teDQ0NDLDstm/dz+qquK4Hr/9/UOsW3cWQihkizaJqEkyFmIwnUVT/YmAK3wLqFdCUpdPflHeCErRUQRjTl2VxGJxcB3cYgETiecJFE1F0Q30UARDkeB5eI6DZ9m4RRtPU5GhZoz6CYRKM+JoFCXkd/Pt08exTx8nc/oo3nA36DqrzlvDne+7nXdcdQnJmgh9gwUOnxgCBb80NIxg4fvddhXQVYiaKhFTI6SrYydm0M12hYcUsPqsxbz67K/553vv53vfe4C+157GGe6h7tKrcQPf/VnN1Syoj/Ov9z9M78AIH779UmYlajmyaBkHt7zG9i27WHbOKuI1dSDV8oKRFeW6HLfIZYVBS56Rh3AGFad0HajQwJ95JdPU0lcVDJOhwSEc18Y0jLJ7UeK7IOvqq4nGqtEMg9qaJKcG+hkUFno0yqzZsykWiuRz+bJIady474xsx7IhWvVDXIWQ/gIM0F1a4HLsOdnG2Redy53vvp7hlIOmKYTDGn994k1Odw2xevWKgEwEoVAY8Md5yxdPZtniubz0+tusXj6XG686h5bmBiLRKJGQxsmOIbp6B5kxa3YQqaaU5RaKqtLd3UvbqdPs2H2Eyy9aSSpj0TqxiTmzp7J79yHE5EmAQsg00TQdy/aavvqtH07+X20ApY/NcQXT5l84iFuUQ4P9cl7TAuJVUR584JeEonH2bN8KaFRXJ1GC8Vh/3wBW0SISifhSUcfGcQUXXfUBPvbBW6mtqebNLTs5fLSDqmQC1xNB9aViWTaWbREyQ9iWRX1DA7phkMtkCJs6WzdvZ/feo8yfN5NMLkfWcqiOhfG8UVwvOOXLJ31pwSv+n72K+78Ye+gKtkNUEz7VF4l0nfGdbE8i8TUHiqKghkJo4RBmFUjPRTgujmUhHNeHWObTuCcOUzjVRq67HfIpwrVJrrjlOm657SbOPmct6Do9wynaB7O+dNZQMTUNXdNQVQVNkeiqJKJrREMaUdOfNFDp+quYV6uKCppPztU1le9+/bNMnzmVT3/inxneuQmkoOHy68kp/hxfDwArxYLDsy9v5aZ3XokRMZGRGEcPHWP+2lXldGBFyv+SITgOMSgr/PJKRaJSJfCyJLgXlWkeJfXhmENQSg9NgqaFGB4awadJ6b4cXPEXpmc7fOijH6azewCQVNckQfhx4JOnTKe6rprenm5EwNNTyq3ICuvuGVBWBb9xbFlO0PUfKxVUTaO7tx9Ula986bPouooUNqFwiJOn+3nlzZ3MmjUDMxzCcfzT2zQ0otEw/YPDSA+uvPhsLli7lJYJNWgKWI7Esj2kKWk71YFUNJLJ5Bi5SQpMXWdwYJjBwWHisTgHj3dw0XkrcT1J0lRYsmQeO9/a4pOUdAPDNBTdNKQnpTkykpnzf7EBnKcqiuLOX3H5C4rO+YcOHpILFizissuv4oXnn+ZL//ARdNMEJYlhmmXl3choBqSCEWSlC0+gaJJVKxbw6z88gWGGiMejxBKx8k5Z+hisYpGO9nZmzZ6FqmqonsR1PBzbxTR0RkdGePX1jSxcPA/XE2TzNnWJKLqqkCn6oGuvfO/3SbwykP/KEp234rfnSUZTRVQjVu46E8yrVcaERYpXshWXnHUiOMAUPxwzGkOOpige2EX60G6s3i5QdKbNm8mN193Gu2+7ljkLZzGah1Odg6QLNoqmETY1TN3/rakKmgKmClFTIx7RiRgaqqJUlMmVYIoxJV7ZuaaoCAVSWYu73nMD8ViCD77/kwzvfhs9miRx8VWcGCmAYXDrlav5yR9fYGprA56U5F0XaYbxPI+QDpoSWGtlIGGVgRpUGVu8cgxvW/YSIH1Jbfknq5TacqadUwmagoF1WQq/6nAlk5wYQ3qYwZEUqdEM1bU1ZXmyFJJkMsYzT7/I/V/7Fvf9+UHqm5p8KKsZYsasmTiOTT6bHff+jWn+K5SOytjPpqBQsIu+XVcZo01pmoZtOQye6uCaW67kovNXMJwKDD4oWLaL64lyqV5qKaiKSjIRJ5VKIwREQgaxSIhszgn4qGNRcqfae6itrSEaMbCLDlL1S/98web4iTamTm5F03Q6u3sYSRfRNZ97uHTxQpAeVrGIkQihqzohwxTFoqUVCvas//UGcM8954t7793A5eete7C3b+jLXe2nI9u2bRVnr12n3vneD1Kwbfbt2c/2V19FShVHgCsktuOiGxqGaWAYBpZls2TxXF5//vf85sHH+ad7f0Q0FvX7AWeMijRdpau7C9txaWxoYChAQQshcFwXRQq2btpK/kPvQUGlYHnIKoVoSGcgVfDll54s57KJcg9AlrUC5ShoFPoG0hQtj+oaiW1ZwcOgle+iijKGysbzT81y8m/QDNM0neLeXaS3v0Gx+yQYIS6/+gLuuuNGrrz8vKA547Pd6kOCuhnVeAIKjiBfdMjZAoFCWFeoCuvEwwZmwEEQ+FcZpbKklmd69yh7HkpnXDhs0j+Q5dobLqFgf4d/+NAXGN65jXBTK96iZfx4w37eddYsvvCp2yi4gicPdlCQgGb6cmCJf2c+03v9d/9ccdqXNqQKQ1GpN3DG5aDcCKzovwdTH39xa47CIi9JpxaiN9vP8EiK+qaGQFsvUDQF27ZYuGguH//KF6mpqyWWSICU1DU00NzcRHp0FNcr3f0rg13HBGJKBZm3BCi1gnjxsaLFVz72DwxhREy+cPeHQfisUFVRsCyHmdNaWLZgJrsPtlFdXY2h635cOpJ4LEIqm6Vg+RmEjuOOGZ6DeARVgmU5WEULBYmmq34gjapx9PgRVFWlccIEspkcI6ksfQMjTJno6wlmzZkBRphioUhVshqkimmY5HNFMpnc//4K4PcBbta+//2vdJy1/urPF4veTzZt3OSNDI+6s+bMUesamhRfUqko6UwOzwPXlWi6jm4YaJqGpmtEoya9XX3s2X+M3r4hHx3luWVGfuWi9PltOv39A/T29gdpugIhHKTwSTgnjp1ksH+I6uoEtmXjuoJY2MSxXaTqo6vLHH5KVcDYQ+lKQbHoMpIqMJLKE41GKFoOmXTKtxQberBZ+FHZlU+PLJ+4AqkoGBLSb73CyJ63kbkU5158Ll/90qe44Pyzg3w6H3yiKb4+HkXzu7q6QtiAmqgJSAq2h6Gr6IGlVMgxwCdKgNSm8lQtla9KGVWNHPPYWbaHomv0D6S47bZ30NHRxze+8h36NrxIS10925LVHHhiC03VcUbzNsOORyxRjUQLSs/gJQt5xobjqygrF5IilbEpekU0TmWpXUpOHoNmjPVgys3FQMPtKtBoh2khTETVoVhgcHCQ+cY8n+3n+e+J4zhMaG3h7W17OHb4GHX1dYCguqYaXVfJpDNIlCB2S6lgRAWvQ1HH8QkURcF2HVzP869yJfeoquLYLoPtXVx/yxWcvWIuQxkXTdP8UOXgGbvyknXsPXiSjo4upk+f6v+cKOTyFomwiWmo2I5/HZFeBcou6Hlcct4Kjv7mCU4ea2P69Gnops7J9k5GhodZuGghnpC+aU0I+gaGmDl1ArYtmNjaQqy2nnyhGDhfQTd1pBAUi87E/5seQJkjuOOth346a/GFtX392tcPHT7KoSMnx/DeRoje3n6KloPjusRiCUzDKJNSamtrOLZ/H6vPvxXP9Wie0ITreoG7TI5nrgXPgQ+0kL4Zx/XwXIGi+G/e4OAIXZ091NYmsV0Xy/EIhwxs28HTNT+ZNbjnlx5AIaFou2RzFtmcjWU5/gYRMNZy2TQjg30QCqOY4YAnJ8d1iysPYKmq6IpK6vUXGNmzFTMa4Zv33cNnPvk+VAXS+SDOSlN91VgwAy8vC2VMda6rEDF0UMaPKEvrRYy7SI/9/yUbqVIR82E5Hjnbf0+k4jdl+/oyfOIT72Pb9j28+MjTDL76NE3X3EoRjROjeXRNx9DNcck6ojwl8cZhrmTJJCOoSCWSZePPWHRZBUJHquOQ5VLK8WLAEkij9N64khbHRFcEpqKAZ9PXO4Cq+1g4JyjldUMnnUrzwA9+woXXXM2yFctBVSkUcr5t17bLkWSlRS+kglq67QcVR1m1rEDRsc4QNvgjwYHhQRQVPvqhd+MDmwWgBT1EFavoMnVSAxees4znX91OU1Mj8XiMru4+urt7+PQHb0TTFKQlynJDqQTeQEWlYAnmzWrlA7dfyY9+8ziRaIxEPMapU+3MmD6NmppqXMclFAqhqjoDAyOoqh813lBXQ2NjA909Q+WOiq5piq+ncZv+LzcAfxMQEvXYvte+cf3NH3jt4LHOO9Op3OqC5TRLlPhIXsY6OjqUVLqApilUJauIRCPBaa5RU1uPFgoHd2tJLpcnFArhVqboVjzxigzwUQo4toXrOH5ZKXzktF3I09s/yEIUXNfDdlzMQFvgeqWS2W+iuK5LPm+TzhUpFBwcR5QfWp+F4BKNmowMDJAeGkSPJlAi0XK/QKlI21EqAKS6HiLz1gZG9m6ntqGGv/zh+1xy4VryBQ9X+OhmqUg817c064bql3USPNfzRR4BBclRfJeXaSiYhhr0MUpQN6ViPKaUcdQy0Jur+Neuou2St10szwvu6QqIsYWZLVp86St3s23LNlInD5Lbv5Po8rVojo0MzDflHokAIf4+cHRsClDRf6gY5ZWpTOXkG2WMqFvCkMkKIrAyhs0uR2FISdTRaJCG/9moJiDo7xvwNRCqihCgaeA4DrF4hHvv+w6hcMz390cT5LI5X/VX+pkqJMoVoF7OwBPguQLX8cpYb4nfbBTCpb+jmzXnrmLd2mWkcwEMpAJppGkqtuVx2flr2LbrEH19fRhGCwcOHOSGq85hyaJpZLMuKAqRsB7oVShXqoqiMJp2WLxgKpddsIqnX36bSChEfW0tkydPxLYdNENneGCIfKFAKpcPeieCqkSIpqYGTrV1BXhxpRy6IzxRrfL/5pcQQqqP/PWXmw7vfO4jgx2blz3yh8/MuuW68y+KxgzR3tZGV8+AdAVE4jGS1cnyC6ytqyMcifkmDF0jn81SyOdB+AvEc3wBkOd6CFcEC9nF8wS5TA7heWNzfCS4HqlUFk8oOK7wgYqqAp4oyytzBZuevhRt7cN09owwmi740d3SwxUeruv6FYPrEYtG6Th5EpkvYiRqwQwhhDuWBBPoCWQwPtTNMIUDexnZtZmauiqeeuznXHLhWobTFiK48wohCIcNkokQ0bhB3nIZGEyRzRbQTZ1kzCQW8zMSXMfDk5KiLcgXfaeirvlLwh9ZBrbmUlMyeKBtx2MkZ9GfzjOUs8i7oszD9wIthCM8hKKQThdonjiR9334vQjHZnTvdmQ2jdR0xvXBA7ekKxgrnUvZBLJ0wsux030cS3i8RmBc2pVSIQyS4+0AsnJ1Ckh6BkmpI1RIaL5lfGBgwL/7q75NWCgST4LjCZqbm9F0g2gkTCSaIFcokM1kfUdjZQpPySb69y0UQMFyHMZ1BAKCVCqVQRTSfOA9t2AYPoyTIOZNyrEkH8/1qKmOcNmFq+nr7WPvnn2cv24J112+jlzOnyxFIzr7D53g2/f/nh/96mFG09lgk/G9KZmsxyXnnUVDTQxPCGbOnArSwzRN+nv7OHz4ELFoBNtygn6oxNShuakOaZdCZxVUVVGkFKiaXqfz/+6XCLh/imU73gUX3JKVUu548qlXO3s6+qYcPXRUtk5sVkwzREtrC8NDI6BAvKqKxgkTOHXyRKD4E4wMj/h3NU3Dw6OUIlnSkiuqSj6fpZgvlF1nSpnvA67r4XoC1xM4rsDQdRzhkclYjKbzZPN2OVxRUWS5lC5JgqUUeK4o89oP7d8Lqo5e04w0DPDcCkNIRdqsGcLt7mFk65sgHR745X+wdtUSBkeL6Ibv549FTXQNDh1t5/W3dvHqqxs5euQ4uYJFJGwyobmeRYvmcv55a1m/9izqqkJk8i4iUDLmCx7hkE+VFVISvIyyTbZoO+Rsl6Lj+a8l0OOLkgkqWLiyHMgpA6bjKNfffAOPPPQ4pw4eonDyBOEVq3ELOd/WLAQIG89z/butVMZJdc94FCrEPWNioDODTJRx2YNjbrsyCHQs0LvcAKyVJhE0FCRJPQzoDA0N47r+KE4gUYWCJ4OriPDwHJtwKEQsFmOwP4tju+jR0Hg4LLJCq1ARIRxUOI7r+Jiu0jMYTD76uruZOHMal156Pumsv1B13UBVIVdwAjCoDzEpWi7rVi1i285DRKMh7rjxEmzbP8AiYZ0DR07xwwcep6aunhPtp3ntzR288/rzyebcoBoS1CRNzl45nydffBtUhZBhcLq9i/37DvDO6y6ifyjN6GiKIP4CFWhqqAPHRggXBT1wpqpkMhlP/X+4AQSGoZI97TxdVVWvuib5Koopt729Q6hSQQqPqdOn+KVIgGaeOm1awP4TAe9MMDI0Qr5Q8Bsi0q87JQJPeGSzWbLpbHmXUysD8BTVny7YLrbrL5B80aLtVD+dXcOkMnlcNzjtPQfbcbAcG8e2cWwH13FwHb8CiMdj9Pf0cur4MdRYNUbdhPIJNWYjHovuUhyH9I5N2APdfPTjd3LDVeczmCqi6Qa2K4jETI6f6ubz9/yI93z0Xu7+/Dd47LFnOdnWztDAEB3t3WzauIMf/uDX3Hrrh7nsynfxs989hqpIquKG3/OQkC3693hd91+/50lyRYfBdJ6BTJFs0cUNTmQhCGLC/L8nRIUZKgCaSMUPlIjG49x+5+0gVTJHDqIUC36ir5RI4YHrBEk0Y6BOWdnMK12eyiwAUeb6nhk3plRsFqXNaKyBISrKgLEegyagRppoim/PiWshUE2Gh0YpFi1UVfMbe+UriIJh+A0v0zT9SYDr4Xlu5QWmXK0o43T/Y1WA65Vk6GPViqqqWFYRa6Sf6665nMbGGEXLRjN0TncPsOfASUJhY0xLFFxxDE3nkx+6mY++53qQY7l+nid45KkNJGtrWbVyMS0TmhgcHi1rOsJhwydwW5IVi+egIhgZyXCirZ3Dhw/znlsu5aar1tDZ3U9Vwrc8l0bXdXXVfmCM5wWhqgFjVaj6/9MNYJxK4Dx/gUydOvmhcHWNsmXzDnV4JIXtuEyY1EossCi6rkNdQz0TJ0/2s+WCHVlIQTqdYXQkRSaTJZvNk0n5/5zP5sbNbUpvspAS1TSIV1eTLzq4jl+GjaaLpLIWrhTlzDfHdnCc4KvtYNkOtm1j2/6mIIQgWZVk7/btOKOjmDUT0GrrQXjBNVcEwRL+pVzTdKy2o2RP7mPinKn80+c+TCrv04Zd4VKVNHnqhc2850Nf5vmXttDd0U0sGqKuvh7TDGOaOpGwQV1DDZOnTWbipIl09w7xz1+5jxvf/Rk2bz9AImFiewJXSLIFF8cWhEyVvGUxmC1QdEXgqpMIT/j8OyHxpH8iekL6lZEQuJ7/Z88TflilppLJZLno0ouYOH8BuY7T2J2dqIbpo5IcB4QbpBlXbriVKn05TrCjjAsTGWuojbtfy8p0IyqiQca+X2lf0KVGlWIEngGFmGoS0cMMj45QyBd9MVDFya0o0hfk4PebEvEYeE5AmlbLJfp/lokoK6oDx3XHqL6lWlNTSaXSqKEI1157JUULdF0jky3wowce4ls//CPPv7KZZFwvT5mUgBps6gag4Ablm6lrdHQP0N03zJQpk3BcD9uyaG6sQVH977t5+0FOd/Vhe1BfV0tLcz1bt26nvf00H7vrGm645Cy27Wmj7XQXa1bMx3bHXkciHgf8Zz+oXBXPc6muSTT8/20D2LBhg8c996hXXbzkzWRV+HTniXZ127Y9wkUlEoszbeYMLNtBUVQ812Pe/IVEIlH/DqWAihokn3pYRZtisYhlW0ghfMxR5Q1R8eOYPdcjkUxSU99AoWDheB4eMDCSpWDbOK6DbTs4thssfv+r7TjjvhYtm6pEnPToKNs3bUQxIxjNkyEIKynBMksNOIFE2ha5o/sQxRE+8qF30diQJG85uEKSrArxxDMb+Zev3o/wJIXsCKmRfkZGUn6lEQvjeh61DQ3UNzaSrKkmnqyhsXkCU6dO4sixDt71/n/iZ799nEg8hCfBlQrpoofwJLWJEEYg/PCExPMUv1FY8j0Ed1IfFR18dT3/qhT89q89DomqJBdfegGykKXQdhStEpZYih2TlV0z5YyoO1lh4PFvAT4AR5a7/ZJS0Kk4I3TszCZAxWBOkZhohBXdTxBWJBFVJ2GGSaeyFAs5TNPwK0YFdD0IT5f4rxdJJBoJXoNXkSEhx1R/ZdqvMm4W7wQmtPLLDKTDg/1DzF+yiGXLF5DL28SiBm9u3kUqZzFr1kwefnoDL72xi6oqA+GJcspvKc+vdINUNUhncti2g2W7HDx8glwuw1nL5qEA/YMj/OYvz7Lv4Al0za+6Ljl/FYvmTuFzH30n56yaT9dght/99TkuXL+MpQumUii65VCSUhyeFLJCcREQuP//s/zvUeE8jXvvFR//+MezUyY1/1lTPZ584mlh2VAsOsxfvJhQKOQjuDxBLBFn/sIluK7wfdnBkaEGDjdVVVH+buGXurhqQA1ymDx9OtW1teSLRRxPIqVKV+8wlhWc9lZwypc2AcfFddxyRWDZNsLzSNbU8ObLL5Af6MGsrUerbwhup6VIBQWEf6VRVBV3oJdcxwlqWidz7bVXMZxx8STEYiZbdxzh3777K5LJKhynSE/HKexijo++/0Zef/aXbH/jL/zkvq8QjYb9jS8YIXmuh2XZxKJhQobBV7/2A7793V8Tjob8oFMpGS3Y6KpKXcL0T/Rg0ZdOe8+TuEEH23U9/6vj4roOTkWvxPX8BzKTy3PW6lVo8Sqyp09CJhU8SGKMEnzG7F+RFSd/xdzck5JC0SNX8Cg6JaTYuAjdijpBloMyK4EgZS+BlOiAGTzCAgirOjVmjHzeIj06Sm11FbX1tSBV8nkXT6qEojGEVLBt11efBs3aErvQTxway1GkMptQDfosnhjHM/EFPhZeOs2Vl55LXdxP8s3kbLZs309zUyPTZ0yjtbWV3z/8Ei9t2EMibozlLDB+wmHbgtYJjdRUx3l76za6O9u5+erzmDihEdeFbCaH6wlamutRVb8iWbF0Lv/06TuZPqWFdN7lZ79/mkQ8yrtvuBDL8lCVCiq2J8bdaaSQUlN1RkZTA/r/+4V/rwL3eoD4/vd/PuF3f332zoOHjr/Ts/Nyx8Y3tH179jNjzkwSySrmLlnEnrffJhqJUCwUmThpMiOjKdqOHcEMhYNTYqwDrfyn2fVju7J0PVasXo1h6GQyHoauUbA9TrT34rkutu37uMf4gGMiIBGclJ7rMmnKFI7s3cm+La+jReOEp8xDMUP+qA4qOPHSd4gpKk73aWRhmAsvuobWSY2MjmQxTYN0tsj37v8dUkgMQ6e3pwc7X+DXD3yHu+64sfzz337zVZw40c6fHn6ZRFUM6XjBqSTxhIuqKjTU1/LTn/2eUMjkc596N6OpArankMo7xCImpm6Rzrt+RLcYa/qVR0ryTP6B//97FbLbvJWneVIrrdMm0X7kCO5gL7RMqliswl/wivJf+MVLHescyYhgekuYaEgnlXPpHiqQyivEomEfJFvRBjxTQijHS/NQFAUT1W//BZMDE5VaI4ZM9VAoOvT3D/PD7/yIHdt2kstnSCTizJ03n5Vrz2HSlKl4njN2dQxktmfolsbBiVSk3y8KwByl0AlFMchk8hAyufyyc3EEJGIGuw+20TuYYtGSydiOzZSpkxFC8pu/PI/julx87goKRadMWhbBRuR5HtVVcT75wVs5caqT2dMn0TqhlmJwik+c2MRH7nwHi+ZNw7IEmuoDYCxLEo0aPPjoq5w41c3Xv/BedE0nX3THUp0DunTpNUul5NqUoEj3/80G4KeOSrhXqAq896NfnLl9+5GP3PPt392ZGRhuaJnSyOqVC3jluVd56ME/8YV7v0qxmGPJimX0dnbS19WNrhsUikVmz5mD67h0nG5DDxmoUo67FY5PqBgrRR3bIVHfyNpz11PI+WPEkGnSP5SivbPPx3lbdsXYR451xpF4nocQHhNaJpLq7+X1xx8EzyI8eT56wwQ86aHqOjIo5caOCxXpOFgDPYDOhRee68dSeS6JcJw//e1ZDh0+SUN9LcWixWBnL//4hY9y1x03YlkBHVb67rZ5c2YgvBcDvTwoCF+YEoyCBFBfX8ePf/J7Zs2YzNVXncvwSJ6M599xa+MRRrOjSM9fqCXKkaSCfCQlQih4pY1BlLh7fllr2Ta6GWPqtCm079uGOzSA2TLFLxlVXwmoVnTzS5p/WcHBLxbTXLMqyTsvnMSsSUkMU8MVCl0DRR7Z0MEjG/pw1AimrlYEmipjLAChjIswL80DVKmWRTkyyN2JKyboOg8++Cjbt+9muL2T2YtmMWNyM0NDw2x47mk2b3iNuz7yCT+xR9XQjVCwCM+wLgebUlkEhILtuOOPneBYHRwaYfrsaSxZuoBcwSUa1dl74CihSIR4PFruaUyfPhVN03jiuY0smDONxvoanCCnMBIxAoWsh+O4tDTVMWViHY4DhYJPGhJSYhoGZ581n0LBjw3zScT+v79z9zFeeHUrH3/fjbQ015LO+NixSk2FZVtlXYlSoiwJQTxapf1fbgBBBPhDD3m6pnLT7f+wbN/Btk/94c/P32hn3fikqa188oO3uO9651WaaYaUcw+fYPcbr7DlzUtYd95aioUC6y44n6cffsw3ZqgqjuMwc85sNF2l/dRJBAJd1Sqy6cd7tGVAhymOprn2tttpaG4mPZpCURSiYZMde0+QyuSJRkJ+fkFFx9kfo/nNvEg0QmNjE8O9Xbz26O+wsqOEmqZiTpmBaxdQI2HQ1PLil/gwBlXX8bIZiiMpYvUTWLRkAfmCi6KZDI7keOqpVzANX3gxODBIXXMdX/jMB334SSkNRnhomsbpjm6kP7sqP4Su6/ryU1UDRcWTklAoxNe//VMWLZpLXU01+aLNaK5ITSJCLKQxkvEJNH5gB2PsQzl26peckZTZiP77YjsCoQomTJoESOyRISIEufaKVq4mxjr0spyPpyoKuUKOOy9q5B+un85IxuahVzvYfbJAMq5x4YoGvnTXIlbNb+QrD+zH8iIYQeYelfr3Cklu2XUnZQUOQCKCU7RGD6OEw7z48JNMmTuNf/zeV6irqeFUWycoGp7n8vDDj/DLH/6AcCyKkfDj1qXwAsVl5eDPf00lQ7XrediuW8ahl16j5zpYI0NccMtl1MZDDGdtMlmbQ8c7aGluQNdVbMct/7w1dTUMDPRRKPqfixQSM6Sz4a1dNDfVMXvGJCzLw3FsikUZxO2p5VGpkJDPOcQiBpoB+bzAlh6aqvDW1r0snj+DtWfNJ5V1fGtzhXcCCLiFSmB8wo8Sl6DpWu7/pgegwEOelFK5+Ko7rpw455InH37yze0Hdh16z+QJ9fFv/evH3Zef/Kn83Kffq5umoUQjJp/82HuQruBPv/49vT2DuEISicU5//JLUXSNQr6A63kU8nmaW1qYMXsO4YjvChRBnPOZsQyappNPjTJz6TKuvO56RkdTuMKfbRcshz37T5R3cs/zcDwP27b9u74QxGMxJk2eTHNjE8f3bOfFvz5APj1CqHEK4Tkr8FQFKVx00wjuj6JcJhYcj1HLw06l8XIFJk2dSnNzE/lCkVA4xK7dBzl9upOwaeC5LgN9fcyaOZna2mr/JNX82DNDNxgcGuXxZ14jHA4H3WGfX5CsqWbSpFbMcBjX87v7hqnR3dnDD3/6RzBMHE+St/17dkNVDCE8HMfDdmX5t+OKit8erueVlZK24z/olu3iuoKC5VBT3wToOJlRfwpQ6slUCHzLKm0kiuInL82fZHDXlVPp6s/z08eO8e8PdfDs9gx/fn2Ij35/H5+7fyfnLm/mnvfNx3MKgS3b/2zLJsYKQ5ASxL+hqnj4zTz/7wgcRTIsi8hclunzZ/LNr32eUDjC1791P9/4xrf59+9+l5Ntp7jrrvfSPKGJQjpFQ0M90UgoaCYrfg6lWp7VgeKHcmqKSq5QKHtSyhuSqlLIF8C1OO/cNbiAaRqc7upleDRLfV1NefxWQqf3DwxRW52gpbmeouUSChmc6ujlwUde4uiJdgzd/6w1TSOZDFGVNNGNQKgUVFfRqMGh4+08+/J2HNfB0FSkgGy+yIypE4Nr3xl81eAP6XQWVB+mqvicS6mqCp7nDKr/u4WPouuaXLX+xtsmzr7o7Zdf3v7MqaPtVy+ZP1P94f1f9Z577AH5gbtu1jVNVXp6+/A8QSqd5V23vIMrb7ia/uNH+eWPfwmKTq5gUV3XyEXvuJZQLEZqZATbdigUikTjCabOnE3zxClE41WganhS4gnP/2AUyKdGmDBlOh/67OeDCDC/qRgKhdh3sI2u3iEM3cB1RdAItDAMjcbmRqbNmE59XS09bSd5/q+/ZfPzj+O6kujkhUQXrEGGwr6FVNNQQ6bvwAqaxbbjsXj+JO68YQ11JmAXaJ3USjgS8VWFqOzctR/X9e9jrutiW5bf5ARf3eh5fpS3lHzxq/fR1T2IoaoIz8N1HaLxGHPnzGbWzJmsWLaEeCKG67k4tk08FuLRR55i244DvnTa9YnD8YhJxNQpBhFojuOXl47r+l8dF9v2abmW62KXNgHbLTcKC5ZDNJEEPYRbLILnlXHlIrDrjzVpx8ox2y6ydkE10bDO7qMDHO600UNRkgmNqrhBNB7nkY2D/OMP3ubilU1ctaaGTK6Aqvr+SynHN/0oSZulLzxykLjB39BUjaP2MBsHD5BIRvncZz+Mq+j88Ke/I5vLcfcXPsWKs1bw8EOPkM1nWb9uLbh+eZzNZcpgz5LtVw02G00pVTIFPx1I08YNCRVUUuk0ZnWCBQvnk7Ukuq5w9EQniqIRiYQRgYxdC5SPI8PDLJwznWhEx3M9DB16egcRQrBg9jQcR2IaGhLJC6/v4MGHX6enfwTT1PA8QTiss/dQG//x84f4zZ+f5/lXtxAKaSAECoJoJPR3g5TSqNYDUqP+1UfVfP2E53pIIBqNZP83VwBF01Qxe/FlP913qPMjjmNx43WXirveda1csnieZhq6lslmGRgcCuK99fIM1XVcvvO1T3HsZBd7X3udPzbWc/sH3stoKkU4WcNFN9zM2xte5cjePQjX9dFgqkpNXT3JmlofCGLZ2HYRx7KwbZvFi1Zy413vJ5xIkstbmIaKYeqksnk2bz+MRMFxXXRdoyoZI5msQdd1UoN97Nm7jbajhxjt7fbnsbXNhCfPRq9vDj5Ev6Wlh0Iomja2CIRCyFC5cMl0th7qB9sF4dHY1IgSlN75vM3RY6cC26yKEL5Z49ChNnbtOcCyJQsA6Ont51///Re88vp2qquqsD3Xf688l1DY9Bn4xSKhcJiZ06fw9rZ+/4NXVTLpNH/+0yMs/uaX8YSgYPkuyrpEhJ7hPKo6NgIslf8lC7QouwoDJoLwG5q27WKjEIpE0MIRPMdFeh6q8MVAspTVp/juRdfDDwVRVHRVMLkhRC5bIJ0u4HiaT1/y/MJaVaCmOs4zW/s5/8123n3ZVF58ezuO62+EpTtAZc+nMufVRlDAI6aoFBXJ66kTFK0UH/30h6iqruXAoWOcajvNxz92F++44kLmzZ3F7m07aT/VzoTmZtB9BWmhaGHZDtFIxIesVBi5XM8jVyhi2bbPPDizySkFoyNDzJw+mYmTJlAsuigYHD3ZSTJZRTgcQhRsX5Go+u+n9DwWzZ+F5/lQnKIlmD1jCp/84E1MnjQhmMK4/OhXj7D/yGmEkGzZsZ8vfuoOaqvjeELy7EubqG9oorrG4fDRdjzP/xxs2yUWDVeYyMZUlaoCrgdDIykwzWADkLiuI4PYt279f3H6iy984WsTfvyrxz+ggrdg7mQS0ZAWi8XQVD+GSNc13NIdKJgNq6qCbdvUJOP89Htf4Na7vsgrjzwEClx9+7vJ53Og6Ky77B1MnjWffdvfpvt0G1ZgbPCbRCqKHiJqRolPrGLhsuUsW7MWVfUzCU1dwxOg6gYbNu5mJJWlvr6aeCJGyDTJZ7OcOryXUwd309t+AlHIQyiGWddMqGkqetMkX+tvF8tNKEXVMKKRsTFYUAEUCxbbDrWzcvFsTr7sAB6xWNQPw5SQyeYZHk6hGzqqppeds7btcum1H+Wm6y4hEjXZvHUf/YMpksmEf9XBj0VXFJ85Xwo2yWXzxCIR4tEIw0PDaKpGOBxiw4ZNdHR2U19XQ9GySBdsqhMREIKC444JbCqzD4LeQFn6LIJRl6qSyRVRTT9VVtXMoFFYUjwGpGYxptRrrdPxPIe+ERshJSHTj4cTwkNTJEKqZcm0kKAICarBo693ct9nz2LxjARbjhQxDK2cQShL9JhyJp9/9rqKJCddWtUox5xhjo92sHD5KlatWsWR4x3U19bTUFfLps3bmDljMm+8thnLkUyc1EquUPQbttIfG1u2g+34o0FN08rdeMf1nZo+7++Mh1/xtf5uJsvSpQupSuikUg7pbIHungFsT6Wzq49wJIxpmoRCJgMDQzTWJZk5dQKOM6b6q6lO0NhQRb7gEI8b/PZPL3OsrZf169dgOS5bNm3jra17eNf153Li9BA9vcMsXLyI7p4+FCxUBQqOi+U4RKORsiR8XKdM9UNFhodHUE3DtxoL4QNFVZVwyOj8P9oA7rnnHuXee++VGNHWgu1oK5ct5uYb36Hc/9Pf8vJbO5jYXMc1V13EJResY2JLE57nkMsXAuqPj7PKZPOsPmsJv//lt7jlXZ/glb89SDo1ynV33EUkGiaXzdIyZSoTpkxleHCAvq52MiOjOLaDpmnE4zEaWybQ2DqRcCRKsWghPD900hU+b+DA4dMMjWSZPWcGwrHo6Wyn7fAhuk8epTDS7wtFqqqJTJyDXj8BNdmAEgojXBfp2GV6jhQCIx5DC5ljd/+gKWOYBmp1HbsyEaoaaoGMb0d1SyGpDp7rEjJDfhUkSqNHl3g0wi9/+wg11dU0NNQSi43RjwKaACgauWye9o5OWiZM8GUHnodruziWjQjSfPt6+tn29m6uvfZS0tkcI5kirQ3VmKbOyGgePUjilWIsU0H6TrCxiDQhQPE36IGhDA1NIRzXxZMCXVUDBoAsY0W80m7mOrzzggmsmRfm4OkcDzx5nKwl0FSIhFTqkyrH+vwTsjLowzAMTvcVyOY95k+rZvPhnoCvRzlerrTpqxU5zp6ikFE8LF1lZ6oHaZi0tXfy0Y9/HlXVmD1nNnPnzWHXrr189nNfRXqCa6+7milTJ7Nx09sgpL/RlPHl4Li+Tb20uauBq1D+nXzZ3wAc2wLPY+mSRYHIRmWwb5RUJksoFObokaOgqJihEJFImOHhUW68Yi2JuEEmG3gDguau7UjCYYMTbX28tW0/ixcvIBwJYYbDNDY1cLKtCwH09Q9ju/611rYsamtj6DrYlgtC+gG9bsl4rZRfi66p5HJ5BodGCZkGKuAIgeO4iqqqGIZ+8n91BSgWLU+iKlJV5cDQMEJReOedd9LV2clv//Y8P/7Fg6xcsoDrr7mUc9atoKoqTC6XJxKNo+s63T39TGmt4atf+gjf/O6v2Pbyi/R09XDdu97NjHnzsIoFbNuhuraWhuZGdE0t45GUQOPs2A7FfM4fkUnfgaBoGv1DGdo7BnByKbbt3kJH23EygwO+XDeRJDpjCUZdE1pVNRjhINnWRdjFMUlKCXphmOjx2LgRl1RAC4VwU2m63tpETXMzpw8fBaBQKOB4fgUgpcDQfHqvpqsoionluEyb0sq+tx/jjbd28qFP3Ot3+h3bl8uVwiiUMY5WV2cXqdE08ViUfCFPKuWHUHqeQJEKnuOwZcsOrrzqUhxHkPIs6qsF8UiI9r4U6H4ikRQVJb8cw6KBghCSbMGifyhDoWhT7UkymZzPMdQNP5pMjMV5lyoCf9RYIBlWWb8wwfObdDJ5F8PUqKkymdmisOe0ix3QkkpuSE3VcDyB7UBV3CyZCisZwIHoykO4rp8LEcBYjhVSvJ3q5Hiqm1AsQWNdI+FwiGwuz5a3NgMwd8EC1p39DlpaJ5CIxylaNkePnwTVJBKrGtMdqZS1cAqKj94ZBywZP3FWFZV8wYJQmEUL5+K4YOganV39RMJh/vET7yWTSdM7MEBv3xB9AyOcvXQml5y/knzRH98JWcE4UMAwFF57ayeKbhJPVlEsOoRCJol4jFy+iBCQKRRxXQ8hYXQ0xerF09E0/HQkIUjEI5imgmULf1ojFQQCTVcZHc0yPJomEor4PQFX4LqeomkQMfS2/6MN4PXXX1cB93v/9sXdv/7DUz0HDpyc8MmP3ClCGup937+f8y84lyuuvhKraLNv9x7++V9/RE08woc/cCt3vecm+vsG6e/tJZUaxXFdLly/nImtLXzhaz+n/eRJfvbtr7Pmgos597IrqG1sxHV9oKYjxDiRiIKfRKyqKrqho2kGhZxFx8nT7N66hZOHdtPXdQrhCBQjRLSxhdCkeVDXBKYZwDot8JyyQL0UxVRmwyhgVlX53P/ARonih3Pm9+8itedtBnIZwCGUiAIRUqNpXNe3zOqaSiQaxrItNFVD1/1Gk4ogFApTlYjjODaeF0YE0dOcMU+XwbQ7lfKjsFVNDyLGHPDw7+aqwsGDBxlJZ/FQsW2PnOUSi5g4jhdM0GSZhFQ5X/c8Sb7gkMrkg3zFwAkpBaPDg2Dl0MxQGYN2BnrE15d7AsvxN1DfZOVvKK2NcUYyI6ycEeKl3Rli0YgfGqqCbXtUJwziUR3bEXguQSCHNkYa8kTgK/OvHq4U9Az3k85ncSybpcuXcuG5q6mpqUFVdWzbon9wgI1btrFv2y5UVeGOO96JFILewX7279uPEU8QiUTKDeQyy6E0cRhDJ1VYmytAAQrk8jnitTXMmjEZ4Uo0XWFwaIRoJEprSxWeW8XsmRPLj42qQNHyJdu6pmKYgWTblXhSkM467Dt4gvr6+uDZUco6ENPQkQKSiTjFYoH9Bw7huQ6rl89HBJa7XMHhhde2cP2V62msr6ZQ9PwKUgo0HQYGhihmstQkkygoOI4jPc9VwqZhTZzScvr/ZANQN2zY4EopjcuuvuuacCQietv75d8eeVb57tf/ib89+jQvvvIGLz/3LDPnzePstetZf945dJ1u57v3/YaQobFg3lRSqQzJZBWegJc37OTJF95gYLCXquoYINj41KPs3rqJZWevZ8mq1bROnkgkEQ/srmOzWKSkWCgy0N3DyaPHOLRnNycP7yM3POB37Q0D1fDvca5VRB3pQ5EeaiKJGor4J5uqIj03yOGrCLKWHkY8gRYJBTNnf/ilhsLYJ46S3/Umt15zEdOnT+WRp1/h6L4DoBkMDA3jOI4fV64bJBIJ0ik/alpVIVkV5djRUyxdcx19A4MIqeIGegQVZbwLlTG9gYKCqvkGEst2AmmnDO6q0Hm6nd6eQWrr63A8l1zBIhoyURA4rk+y9SpGU7YjyBWKZHPFwI7qXwG8AJKqoNLb0QHCQo9Ffby4ZJwevnRHL4FVVbWUoafgCUk8ZjC9JYbEwnFjbDqcxZEaqqJSyGc57+KpxEKSTLZIIgwablDo+0k7qu6P5Hr7+jnd3olj5RnxXIRjs/7stVx/zaUIBMMjGfr6u6mKx2hunsBN115NfV0drz3/Ii+3tHDrTdfw6OPPYWUK1E9qwTANvCBUo5I2o/xXTMMyuFQJejFFpk9pprmpDtv1ME2dWCxKZ3c/b7x1gBVLZhMyDXJF1z9YyuNqFce1+esTb5LK5HjXDRdRW5Pg0LFeRlM5WqfOKJt1hISCZTGhpRYhYPa0iSxdOIvtuw/x3tuupqmplkzOpamxmmsvX8PTL2xm74HjXHbBai4+fyUKKp7006I6OnugWCQS9istx3bwPIlhGgOf+PBtPf/TDUDVNVWsOv+mdzVOWfuFXN5ZlC+6xOqreezRl9h/8AQ3vOMCvvaluznd2cXLr27kbw/+CTOa4MIL1nH2ujU8/+IbnLd+GZ7rsWX7QR56+g3e3nUAVVWYMXMqU6dNR0jBYH8/7adO8+YLz7J90xaaWifS1NJMdbIKI+TfJZ2iRSqVpr+7i/6ubrLZNHgORkijbkIz1dU1qApkMlkyuTzF/DDZ0T5QNLRIDCOeRKtuQK9pQI1Vo+imD7jwXIRw0SIR9Hh8jFRdKgGBocP7WLZgBrfeeCWbtu6lu3eAy995G88/9gQ93f2kM5kAbqJQU1dLT3cPqqZg6AbRaIxhXWXfvmOgqiSqE7hibKGjMC6brqIYQAlkqU6xWJYxI/37dmZ0lJ6+fqob6rFdj6LlkqiKoAgoOv7D7kpJoWCTzhbJ5ywcrxQsUaL0+mNJM2QiXI+Ok8f9PlI8iQvoUoy30MoK+OlYB6q8WBxH0FAbQddVGmpDLJkR5WB7keGsw8IprVy5po5cvshoOsdtl07l8nUzufMrL6CGTHRNw8oW0MwwB/cfACtDrK4Vy1Opq5nAZZeehyc9du45zJPPvoKQHsJzWb1yGetXr+LctWs52dbF29t209zYwPYdOzHiEWpqq8eh4CqdCIocA7qeCVhVSuGnUsHKF5g2dRKxsEYxbWNZgrWrFrL/0Al+/ttHmTp5AuesWcraVYuIRIxyryUc0vj1oy/y1vZjeK5Da3Md7772HPoGh3wSUCRStkU7rks2m2Pq5AU+2UlV+OAd13HTtRfTXF/rC80CC/dVF69m6cIZPPvKNh55egPhkMEl568knXXwBOzZexSkIGSaICSW7SuNDEPvvOCC8zL/gw3gHlVVvyZaZqz97t69bXdns3lisbA3Y+pE9fLLzlekovKTnzzIt7/xQxINjVxw/hpuvfl63hcxee2NLZi6pLmpmT27u9m4ZQ8//+2jbN97lHA0wZKlS5gwoYFwNEptbZJ5M6fS3NTIrr0HeW3DFkaGU2SHBzjU047n2HieHXSwfTy0bhiEIxFaWpuJxaLEomHMsvPJo7q6Bs9zKVg22WyebDZLPpvHHuhC9Lej6iZ6PImebECvaURJ1GLW1qFXJfy7cmn+XUp/cVw04ZAayXPyVBc7dh+grqGBT3zm47z1+mZ6Ovro6uqjuaUR2/Oob2wIKke/zKxraKSjo4NQNOTr7nMFIpECkXAkcEEq4zeAAALho6dV8tkMrmP7gSSlKYWi4DkuoyOjfmnp+UKfUl1btD2Klk0qkydf8CGppThvF3fcaed5LomqONnRUbo7OyAUQ62qrUhUDnh3ciwyR8oxRJjPG5DlKYPrSaqTYZJVClMmwAVLVdQAd14o+vwFy3KIhSVnza+lvjpCx+FuDrx1gCOb94FTpHnqZG689WMsXrqEj7//s8yePoV4LMqJtnb+9tCTXHf9Zbzvvbewfedevn7vf5CIxVm/djXLlyzksSef5m9/exjPLdLcOrVsPiuLfio2MzkuxGAM9qpUWJuF8MCymDJlol8LSRCeJB4O85kP3cq2PYd44dW3+d1fnmX3gWN87L3XEzYNDEOjrWOQrTuPsHTJAnp7+jjV0Rv0UR0M3fAx3sIPysmkMgjXYu6MKf71SAgMTaO5viZA4AWNXVUhlbWpr63lH95zBbqqcOREO1devBLXE/QPexw4eBQ0DcMw/EDaYlEqiopp6Mc91/tvosHOO09nw73u6vNvvmnvvva7c9msM2v2bG32zBmarikMDo5w3TWXsnjBHN7cvINNm3by5OMv8eQTL7Ng8VwuPPcszl23kseefpnNuw7x5vZ9eFJhzrw5TJo0yVe5tTYyZ8ZkQiGTE6e62L7rIJbjMmvOLDzXI5/Pkc/msYoFHLuI6/pdel3T0HUD3TAxdD0IDfVdbtITZf28omjEIhGikQgN9bU4tu2Xvxk/E87KDOGM9KF0mGixJKHGCRiNrRh1zaiJBIoR9qWTno2QDlVTpnNy+xt87ivfA0UlkqjiUx++G8f2sPJFTp44xYSJLeSLDvXNzWi65oMqpKSxsZFoPEHRKqKpPjN+dGQUtVZF03V/wylH0ckKU5qGVSxQyGUCU0qlft0fs7kl2GkQnuoKGMnkae8ZxQ3oQKW7rBfM86X0xihYAZMxHI5w4vAhssOjGNXNaFV1KMJD0XwVGRWNxLLJV0pCxpibrqQr0HQNf70pQY9TgnTJ5R1cT/oIXykYGLH5+SOH6Oh3Gdq/ETyHWYvncfOtV3PJFZcwY9Y0XnvlLZx8itrqJNJT2LVrPxOa6/jiFz6K67ncdsvV7N9/lE1vbuPc9WtIJhMoisB1LZpbW6mtrSvr6P+u5FcqpMglsGnFOM0fY6s4jguex4ypk6g0LXvCx86tX72AVcsX8MqbO/nzoy/Q1TPA7JmT0FQ4dLQNT0BtTZL+vgE/mRowdWMsS0HxZe2dnV1MntDApImNFG23nD5curooqu/LcB0fdCIVPxTWE1AVi+C4kmzOQeBx4sQJ9FjUn5K5HlbRkrqmEg2HDgjJf7MBbNggpJTK9EVXfCZfcMSMGTPUZUuXqFbRQnguI6kMv3/wEebMns55a1dw5aXn0tHZy6YtO3lr8y5++IPf86Nf/hndUIjFIkxobGHChFaqa6uZMqmF+XOmU5WIcfxUB6e7BtCMEK1TpxGLRTENzR9NWTa5TI6RoWEy6RRC+PmBPrnH9/C7rlPWtWuqFkSC+3haIbwK3TsYhkmtGaImmcR1XApWkVw2Syabp5jPkjuxH3liP1o4hpGsxWxsxahvRk/WIkNhojMXkj64l2suXo1qhHjkoWfoCSWpbp5A7/Awu3ftZ9X69WSyBeoaGqhKJrGLBVRFJRaLMmnSZI4cPoRu+thpz/MYHhoinohjmuHgGjBGwfEDUXLk0ukzUFUBZQaJYpiY4SiO65YtwY7j0ds/SjZX9DfIchOwIgsh0I6WpgKRsImqauzdsQOEwGyYiBKJVWhzgz6MKLlaBaZuIpUo+07m6R3x6BuxUTWDRBQKtlsC8/gyanxCka6rxMIqIxmP/pTKo28cpZDdA2qExWuW8e5338Dll59HoipJT/8wJ0500NfnU22dsjcCXLtIvmCjqT71SLief/0KkDdSeMSrEjQ2NJW5emVRr/L3nf7Kln/ZJqSMNZ5t2wJVYeLEFtwz1DFSSnI5G9M0WblsLs+8+GbZtIMCvf0jGIaBRCGXz9Pa0ARAfV01QgjsgkWiupr+vgEG+vq4/eqb0TT/EPN7SAqK6m9UrvD4/Z+fpau3n5pkgrraJA11SfbsP8pVl65nJGUTNk06OnvobO8ikUj4oamFApZlqbqhU1eT3An/3xuAAoju7h3RTK44XaqqOnHyZEmQu6YEPDIhBfsPHGXf/iM01Ncxe840brj2Ym687lIOH2tjz75DjKQyxOJx6mprmDixhTkzJ6PrBifa2jnV0UtdUxNLly9lSmsTjQ1JqmJhdE3F9SS5gsXQSJbO7kHaTndy+vgx0um0r2vWhP8CFFBUgfB8MYePOyJwrSl+l10d48uXcgE1TSMRi5OIx2kUfqmcz+fJZDLkc1mKfacp9pxCNcPoiWrMumYSk2fi2YL1a1cwf8EcHvnTE8y98FJmzZrK3/71q2zbvJkbb38nqJJINMakqVM5vG8vphnFE5IZM6Zz+nSbX8oraoCm9sikUxhGHtMM+VRZ/Lm/Y1u4llXuVsszorh8wGiIqqoqbMs/WaWiYDm+tl8Ige3Y40Z/lSlIUvgnj+u41NfX0nHqNMf27UGLJ9GbJiFVdSy5t2SiUvwONopCW7/kiY1H2LKnB4TL3hNp9p3IcsO5zayeG0NXBfmC4xN9dIWqhEn/iODxbYM8/mYPp9qHQdVZtvYs3nXXbVx+2QXEY1EGhkbpa+ukaNmEQiEamupQwlX0DQzh2BaL5s9j01sb+dY3v8/7338HzzzzMo8/+ixXXn4xhu7TjXB9r4mqa0jXK494x0p8ZdwpX2lQPjMcXFHAthzQVerqanzmoFJJNfSrBFWBbDaPxI8pL202ruuX7rm8xfDwKFPOWYotYFJrEw11VRw/fpIJLc3s3XOAdSvns3LZbPIFF9P0GX6K9EN14jGd1946wNZdB6iprWG4o4+jbV3YlkPI1GhqaKDoOMQjUY4fP0kxlaOxuQlVAcuypeu6ajSiF1YsmbHvzdf479OB77rrn5RCLuvr7vN+uo6qqkjplWejkUgEFEhns2zZupvtO/czobmBWTOncdst16BqWuCEUvGER9vpLk639yCB2fMWMGv2VOZNa6alqZqQ4ZNdlRJ5BZg+sYF5M1o4MXUCB5ub2Lt7N73dPUEirP/zeK6Lq/hKRB99FnTvVVCkNz6rrjRyCxZQ6eMOh0yiYZO6mhocxyFXKJDJZslls1jpYbKDvRTbj0IuT65okUlnQA/R1TPEiKcTa22l6+gB9u7axcq1Z2NZNjPnz+XEkcN+LJfnEY1FmT1nDnt37yIUCgVNKf/Hcmwbx7LGnsvS9LEcQyUYQ/ASjHVsaurqiFdVY1kuwvPQ0MgWbPL5Aq4jywq7Uggq5exDv6R3XY9QyMQwTN548TncfIbo9HmoVfVj8VxBBTDGFpAgDf748knyQyO0zJjO2evWsGf3Xt7avoe3dg1x9vIm3nVREytmRlAVj1RO4eHnB3hs0xCdp4dBV1l70QXc+u6bOOfcdYRCJkPDo3R0D5XLdU3zHX2TJ7cyY94sDh88zMi5a2msr+PGG2/gqWee4dWXN+A4grPXrOasFYspFGz2HjgEmkE4kkBRNKRyppFMOSObcOwSUBrISDkGNEXBzxIImSST8SD49kz1nS//dV0/hk439CD9SKGutppMeh/79u4nbOosWzSbQlEQi4Z4940X86s/P8/xo8dZtWwOd7zzSmzH8wNMsnn+8ujzXHnxOmZMbUYIwdu7DjKxtYXpM6ZTtPx1dfr0aexCnuqaKhzHRUuq7Nq9H4TiB9tKhWI+LxBSC5nm8f/4j2/03XffN5X/dgNoamoChkFKurp7mTF1sg8clBUnUgB4N3SDkBlC0RSGhlMMbNlJKBKmpraaaCTiN+NyeVRVIxqLMmXmbObOnsbyeROpq45gqn7opeVKspaoAIAoRCMhlsydRDQSQg+F2L9zB0OD/l2qaBUQQgl80FrZMkpAQ1FUxUf4VX7QpZNUK2GtZHA/9hVvhqFTE6qipjqJ67kUC0WyuQKFQpHhVCZIiAWkQ/rINtyRFkKxKBnp8fJzz7J09RqKVpHm1hamzpxB+/ETmKEQxWKR6dOm09vTzUBfH2bI8Fn9sgTRHfM9Bwj68gM4ht9SyuhtYVtMmjqNcCzmC6NQMAyVgaEUmZzlm40CFFipRyDHhaMKhOcwafJkDuzcStvebWixKvQJ00FVUQKGvFTGrhyqAqqmg25SLFhMmzeXn/72F8QTEZxigVdfepU//u4vbN52gs0H0lyzvp7LV9bxkyfa2X/cAg3OueJCPvih21lx1nI8KRkYGCGfK+IFC0ZTx05qzxOETJ33vPdWvvKpf+HlNzZxzeUXsmDObCa2ttI/OEgiHqepsR7DNNnw1jaOHT1BtKoKMxT2x7Kq5lc+iiyjuf6ORjaOY1hRIASbn23bhMMGsVisbF6s/HeFz7IrP3NaYB+3bMGqFQvZtuMA6WyOO995JQ11VViWS8ETzJszjS99+k7SmRytLY1IX61HPG7y+uajbNp+iHPXLidqKBw42U9bRy9z5sxBQfhhroZONl9kYkMdphnGKuaxCjbbtu9Djcd8g5KU5As5qWgK8Xhkh6oqAtD/2w1gyZImnnz5KLoqGR4aZiSVoioW9e25yhhEoZz+ovigBsPQUXVfBZfNFcgXLHRDJ56IoSoqEyfPYM6saZy1YBK1yTBRXZYZZroGedv3sJeaHiBwPZgzvdH3zysexw8dIpfLYVlF8rkC+XzBZwdawi/7S+ENioqq+ECNkktKBol5pYdbKYtClLGc+CDlRVM04vE4yWSS3r5hRuglm87g2kUUTcUe6SffdwpN19ATSfZu3cKRAweYOXcWQrgsW7WS7o7OYM4ukNJl0aIlbM5sxCoW0ANewJlSbllJPB1H01XKickIjyUrzvKNIY5vetI0jVMdfeQLRaLhkC8zDniBPvzDF+YLIXAci4mTJjM62Mdbzz2CgktowmSUWMK/NqmVaT0ySMMBTTNAMxGKTi5X5MSJUzROaMa1LS55x1Vcc8PVPPHIU/zwB7/hyZe6eWrLCNIVKKrg01/4B+7+zPvJZvL0DQyTyRZ8z4OiogVXDr8K9PURpmFQKBRZvW4VF998PS//7WHSuRzrV62goaGBKVMm49oe3T397Nl/kO0796IZKqFQCF3XKRYLRKMRStlhZ9KMzsSTjydPjFUNjusQDoUCMRHjQkXKvUTpT6AMXcXU/SuB5Qjqa6r43CfuQHiCZDJGseBTniSSQsEhHotQXRXDCvomvh3c/4xnz5jE1Cmt2BK27jqIomgkqmK4ngz0BS7ZTJoZqxYjha9Bae/o5eChY0EUmk6hkKdoOZimSW1tcuNxCeeddx7/gwqg2c+uw8OyinR391IzZwbWmfVTJaKvBCMLGP66pqObhi+L1VSqq2uZNLmFBTObqUmEiRqyXH4JKckUfEadqirjmjCq4o9d5s1sJpXNkxpupni6jXAkgqbrhCNhbMvGKlgUiwUK+SIFy0J4dvkhriztxso9pcykr0yk8Te4Mdx4Ll+kt6cHqcDWbXvo6+1DujYqBrFEHOH5tlvPsnjm0Uf5/D1fJpvJU9vQwKLly9j6xkZC4RCWXcQwQyxeuoxd29/Gc1wf3Cj5T/FY/gkkxtH0FVXBcSyqm1tYvHoVuUI+QPGrFCyXQyd68FzhW5MDkq8vBfZ8NLjnIlyH1okTQTi8+NBvKGaGCTVOwZw8B89zMEOJgPE/NusT0texe8JX/8yZ1syRQ1186iOf59qb3sGlV11Cz7Y9nD52jPMuOpu/PvpLPv2xL3D4wH5aJk9mZCjN0489xwXnryMWj5AvWKiKEtiiS9wP/1Wqmj/hSGWLDAxlGM1keceNVxNPJHjyoSc41f4k9TVJIpEQtm0zOpqmkC9ghEIVeAEZuDMLRCLhIDtRlFfsmBS4lGegEPDKzogn95Osw7EopmEETeUzdZF+/qEbQD/DphZIn324bTQcAtUP+lSDrIZSuKgQEst1y1cGFIVi0WXV8vksXzwHwzTpHS6yZftB6hsakYHD1DB0cukMhqYxY8pEbNsmmoixe88BsgMDzFgw128AFi1s29GrEhFn0ezZG95+E84//3zx3/IALll8CZquK4qqUFObpKu7B9txUFR1HJW3vPrLYwo1kH76IQSqqqDpGpqmU1NbT0tjNQ21cUw9oPwqCo4nGEi75Gx5xuYanNLBlUNTFaZPrKOqJolphsbFSamqghkyiMdj1NZU01BbQ3V1kmg0ElhOpS8cCXiDpTcbdWyxl0I/lAp6aml85BSLrFy/EkcI3tiyk3MvXo9nF6ipqWbGjJlMmNCKWV3Hjo1b2PzGW0TjCVLpDLMXL6ZlyhSymQygUiz6vINFS1f4sI9gvutvOnKs815Z9Ve8Kaqq4ubyXHjlNdTWN+JYFkJCyDTo6humraPHb1w5ThkA4nketuMzAkzTYOqM6bjFHM/88eeMdJ/CqGkiPHsFUtX90Z2ug+uhSL9yQQokKno4ghkKQ9Hmjstnc/t1S5BC8MiDD/OZj9zNZz/2WX7wjc/z4B8fYdK06Xzlm18lFosQj4Z573vfybH9h7nnnu+h6XrgIB0j8quqgq5pCGBgOM/+o13sO9rJaM4iFouTS2fQNF9UBRoDwyOcPt1OX/8grusRMzTCUozJp4KdwHVdsrksjueWK9fyoi+LgvzP2Sf4Mp54HGx+uqGj6UpFZrUczxHUFDZu3U99XZKqqkgw2/c3AQLRlIKCYfouxDEMuiQa1qmuMtAraP2GoREK6Ri6wo7dhxkcyVBbX1euFDRVZWR4hAlNdTQ21OI4Lqqi8uabm0GRxOJRpBTk83kBColE9NADD3zrBKDce++94v+rApCA0rxkSSESNvuHR/NNtXXVsqujTxkYGqGxoRbbEWOdUNXvsKoq4zYCVVFQNNVPA1Z9QUIkFqWprgpDUzC0YH6sSFJ5gSd9SouU/CdSTQVN9cvX6kSU2mSCSDRG0SqWqcEovpvOE7JsiIhGIoRDJp7r+UEgtl3GgHtBtNi4AMoz/rv+jyd8v7XjMnViE1dddi7ZXIFjJ0/zxiuv+/dWQ6e6to6RdAHHcnjwV79l2pw5hMIRcnmb5eecz8jwCCP9vYQiEayiRTQWY+GS5Zw8fpSRoUHfjaZplaFD4zLqJf6mWsxlmTBjJhe+4xryuWz5Zw+bJlv2HWdkNOOjrwLarQjmUbFoiLq6OsKREMf372HLS09gpQcx61oIz1uDjFSB56shUX37qwIIVUeREs9zaDt0iKHeHvRYnGe3nCYW0ghHTXJpj9q6JOeev5plyxdz1to17Nx1gGQyyXW3386DP76fyy+7iBtvu4FH/vAIWzbtZO36laRSGQzDfz4sx2VgOEvvYJpsvohphojE4gz2dPPatl3s2LqT4e5ewlVxqhJxUCSrlixgcHCIXTt38r3z1pIXgi++uRk1mSz3OpSgcV3IFfx4+uB6qpavfL6Wolj0A0Dj8bjfK6h4DoUUY01wRPnKK6WvyovHTJ55eRdbth/gX+6+0x9Xez7Es4wTF2AYKqc6+ojHo1Qno76YKK5zuqOfY22dnLV0PpFwCMcV5a2pYLm8uXknQngUCkVMM+n3ClyPgf5BzlmzlHDYwPUcRkZG2bx5G+HqKkxD8xva2ZwwDFOpSkReURRFwnk6bPjvoKDnaYqiuHMWXf6SirLIKtoiloioHZ3dNDXWlctktSLoUQmag0pwn1ZU/16nBju9quqEzDDRaAhNkYEcVVJ0BLbr23orgyXL9/HAqFMb1VAVBddTiYZNwuFw8H01VNUNRjEqQg0ixaQSCF4kqH5vwtD97qwQAtdxKQaBII7jIqQoTyDKG4KsTAGXOE6RXC6LVXT8E0bXfURlwMxDChTdYLCjk9/89Bd86DOfJV8sopsG6y67ig3PPsVwXy/hcBjbdlFVnZmz5zMw0Ed/TxfFfDYoBYMHVCkJbgICseOimSHu+NgnA0t0Dl2FsKmTLVjs3nc0sPf6GYq6oVNVlaCurhpT1+nt6mLv1rfoOLIfFEGodTbhGYsRZsyHjSgKath3SuJJ0DXckUEMYfHKw3/lmV/+ElwbtCibNh6HUBQUybvfexOf/dxHsF1BOltgcHAIKRyy6RHOO289j/zpEV59YyvvuuUdPPtsDU899SLnnrcG0zCwHZeekTRDI1ls28GMRElWGbQdPcaW1zewd9cO3EwOJVbDhMkTqYpFSOWyjGaL6Ibx/2vvvePsOus7//fp5/Z7Z+70Io16s+XewJYbBkwxTSRAypKySSCFJBuygU2ENyGQQDYklCRkA4QOggAOGGxsbLnKkmz1PjOa3svt957+++M5986MzS4kISzJ737A1usljUbyued5nu/z/X4KiUSMIPC5PNvKXK0WuvdKDYJTIAltgSz5uI6PY1eFHZgkr+JCCPMUQ9dW9VxXYt8JhNWcXP89oaTQ8z2iEZ1njw/zqS98k198yyvZtKELx4ZMQqNc8fFCZyNdV1hYyvOhv/sir7zrRdx1+zU4TsA/f/cQ33rwKao1m9n5Zd7y+jtwPHHYxaMajz1zmvGZRVLJJBfOn+Oy3VcQMyMsL+VwHJvtWwawbItELMaTTx1ifHCUng39yIpMpVqlWqvJ0UhE2rSx7zunjsDeve3B/v0/YAxY/6KB9b37p2fzv5NbysntXVlmJheoWhaaojZOlkb5KkvCvz98uLIir/H1l2UFVZVRJCW8VoYii5rH6tiCevkVNGynRAlmuWJSIEky6iozh/q1o64SlGQhKgnCMZokrSjh6j8qsoxiGhimEP0Iuywb27JFdeCvaPRFzr0PcsD8Qg7H9VBUjcWlnGiMhWKd+p8TNUzUeIzj3/su3+jq4hU//RaKuWWMSITbX/1annnkYYbOX0BTFWRZzPwzLa3E43Hy+WWKhRy1ahkvtHSWFBVN0/H9gGjC5Gd/5VfYtutyiiXBiXA8n4QR4ZkjpxmbXhQbo+fQksnQ0tqCFPhMDA1y/uRxpi4Ngl1FTaYx+7agdQ+Iub7niP9WRQ0t0MKGabXM8uPfwp6bQE8kuPL6K9mwcYDunm6279jKpz/zVZ599hRv/41fZGFxmdm5RQJkFEVFVXSCwKW7p52rbryegwcOUn5FhU2b+nju2aMMDo1TtX0W8wWQIBaNYZoGgxeHeeTBhzn57CH8apmWeIrOnj6GikUyiQjjc4sUqw54AYePnWHzum4kSaEW+Lj1kYrE2hI9oJGcLAVKGOwarDJ/Ec7Da1SZq+LNkeQVQ9QwU8ALfHRdY3xqkQ///Zd4ya3Xc/vNV+L5sLCU49LoJFfu2oosK9iui2IqXByeIJfL05FNYWrw3IkhPrf/AS7bfRmyBEOXJrFt0QMTG77HwwcO093dQ19fL88cPMjQ0CBXXH4lE1PTdHW009GWpVarkEwkePDBRwhch1QqAUFAqVjyHdeTI6Yy+bUv7ntC+tLH2b9/v/+DiED1L5K+fd/fP9u/6Y6LEzNLm7sVxQ/w5fm5Rfr7erAd+wXjlEZjrd5Eq28K0qo4Zimg5vrIlkitrTkBiiymcoqy0o9tpN2E9518NRx9hKSL+pxcJljZaGQZGQkv/LPreR4NIoi0SmxT73DLoGkauq5DLBTehNcFy7LF3SoIaOlo46mnn+XC8Bgx02RiagYtKiLPfc9FUVSi0SiF5QKmEUGORXhw/xeIJVu45aUvpVzMYRoGt73ibjp6+3ju4DMUczlkWWjmAeKJNPG4GD+64TXF931cNyDT0cmr3vB6Nm3ZRDGfB1nGdTw0w2BwZJbvPf4spmHQ2d5KSyZJtVjg3OEnGDx7kvzcrNj44mn0/o3oXRuQYkk81xZOPZICvodimqF7TAC6jjs5jD0zwZYrr+SDf/lndHV3oGoqruuRSCb43mPP8MzjTzIzM49HgKxqjeaaLAXCclwK2HPL9Tx1/0NcuDBMKm5SLRY4efYSmbZ2dCOK79qcPXGKJw48yaljp6FaRU1FwXV4/Y4r2d3Tz69/85+wLItifpFNv/7HVGamyH3r8/jIKIosmqmu1EgAauSPBMFKnkOw2jwjCDdtwh6H1IgNlxp0Z3EgqaoiLOlcj6gq0ptFSIjLR//3V9g40MdPve4ODBUOHx/kHz5/P7PzOd7286/m9puvoGaJkWBbWwuve9Uedm0fQArg0LMnae/ooKevn/NnzpIyNVRFwq75pBMa33r4WWYXClxz9RVohsGOnbs4cfwEwyPDLC8tcvN1t4Yhrypz84s8+PBjmC0pdEPHcT2KhYKvyIoUjRj3y1JPpeHmzQ8mAgWwR5Ukybn8mld/bWo2/85aqeJ3tKfk8ckZ1vX3rIlTEmO0lbJVJPmEfYDV3fVgxbiwUPbxCYhHFGK6jCKv+tqQD+8FsFSoUq0GxGKRkNFG2AkN1gxupdUTCGm13Cv8OV96YcpAo5+5Qo+VFRlTiRAxTTzfFz0D28KMxZhNppmfX6RQypNubSfb1oah6/i+h+f7dLS3UquWWViYRdF1ZOBrn/gYkhRw28teSqlYxLFttu++nO51/Zw5eYrhs2fJLc7jOC6BvyJRDoIASVZIZFrYtPMyrr7xRpLJOItLeRRFAV9UQzXL4dmjp+jr6aKjrZXc3DTPPvIdRs4dp7q8AJqGlm5Db1+P2rEeOZYS0wHHarju4vugKCjRCLZIC0EPP0MkHTOeJlfzWBycxPMcajWbQJKJJBIE1QWee+441950A+XKMrq2sonLElQqNbZu30ykNcFzx09jGhqarpFJp6iWSzz1yCGOPvMMkyOTgIzZ00rXtVcx9fgZPCfC186d5qnxEaFWDHyUwEfatgs904r8TZHBSCAjqWEWWWh0QhAgBxL+6vhPKXiB5FfcRGVgRUgVNFrAgvusaSrlSpVatUI8GsF3fRIxnf33PU6lUuUPfutnSccVHvjec3zqSw+wfn0/uhnlwNPHufnGK1BkGdvx6e/pZMuGLhxbmKLk8gU6OttxrBqjI6O8+XV3EgCGrjI9V+D+hw+ybl0fumlQs2yyra1s2riBk6fP0N3exq5tmyhXqiRTKb5737eZHrzEuu2b0VSVYrFEuVyRIqYhdXW1f2XwFOzZMycdOCD+y3/gGHDfvlv9e+89wOZNPZ8bHZ//3YXFnLJ753qOnR6jUC5jmvoLCBSsillb+dfzWmx111dZwlQlUhGF71dKSBKoErSno5wdniFAJhYxcEOOwAqRT1pxdl7VMZeC1VxvSTDCfGlt2EiwepYrNXLi6qIXSZIwDB3d0IkHkE2ncTYOYIWhopZt4ThOo3chIbFuXS9WtRVFUSiVK0xNzfFPn/wkpUKRl77m1fi+Ry6fR9V1rrj+erbtuoz5uTmW5ucpFYrYjvCQj8XiZNs7yHZ2E43H8FyLYqksOsiOkIXqus7C7AKt6RRLc7M88e2vMnL2OG6pgBSJYPYMoLavR850IutRIWCxrZWKLFip2uRIDDeQ6EpFCJCYLlRQW7vROno58fQhfvVn30pndxeyLOHYNpVKCataAdngqSee5qabX9yICquPVgNJwrIckskUW7Zu5uTR48RTCTRN5Wtf+gKnjx+lsjAPZoL2desoLpVI7Oyifc82Jp84A4pGuSfG6YU8hiQJcRYBjueLP9sT0ddBWAXWc7Hq+gdPYs27sKKpeGHXu37nl9YkGYppgaZqFAsVSqUqbW3ieVmWz6FnT3PPS19MXzbKP3zle3zjO0+yaeMGNm7azMzsPKdOHOfS2CwDfe3ULBff9Si7AZIMkYhMJpng5MUxxkbH2DzQzc03XEG54hCPavzT/U9gOQFdnR24titEP65DX18vjuNy3ZXbiUYMqjULx/X4ylf/GUlVSCYSoSV4MXBdT4lH9YnHPvXnT0g9n5MOHDjQ4DH+wA3g3nvv9QH5G1/5+ImejbcdGR1fvD7A9xJxTZmenGXL1vXYjrdq9B+sGrGwKu8tnO9KK3NOWZaxXR+p7oPv+VTDxpXnrRqQBEKE4ngyVC3isUgjf+4FH+YaIrf0vFDqlUDI+ssQSCvqu8YJsfqAaJwGQePrg3A8o2sK0YiO50aElblliWaiK4g3ZjSGJEl0xJIYkQQTEzM8uP/LjI+M8Iq9e+no6RYEjWIRWVHp7O2lu79/5XoSZiEGgYfnutSq5dCzTgLfRTd0ImaE8UsjHDn4DBfPnGZ67BKuXUY1DGJbr0BpWw/xNEFIRSZ0HV458UQFEYiEFTTT4A03bWVTNk7NdhhcLPPNI4Mkdl1L4dkyjmNxaXBQeCdKEqiyGK/qJsePnaBcLKHraqOcrkd1+36ArCoMbNrI8aefpapbuJ7N4UcfQetaT/ryLeQHT7N1ywDnTg6GPt31LDuH2//+jUx+8xzH3vcgQVs96y7MLAw8gkCIxFAgkEXDzw/8xqx9Na8n+D7jLtZoLOpbgSy4AuGv6YaOVbVYWs6zcVOvmNVbDrbjYUZMPvzpb/PAo4e54vKdtHV0UrNswcuoWTz65HNs/tmXgxWExDbxd7KdgFe97GaWC/eTSSd582vvxDBUAiTODc3xzHPnGNgwEKY7++HEWvSrLtu1jR1bB6jWakRjMU6fPMszTzxNuqMdXdewLItCPudpmq5mkokvSz09lXr3/4feAMJpgOy6B/zujuznZ2dL18/M5oOergyjEzNs2ryuseDrcorVgpUGwS0IwlQVF1URrjGTcwWWilWySZ2OlEGpajM+X0YN7Yv90K3WCx1tXD/AqZSZW67QkU2tnPIhs69hvBkEKyGzBM+rAmhkpDVUX8+LGeP5FA9pxQ1nxTWIRlmpqiqaphGLRvB8H9txBCHJcUQcue/Tkk5iGhrjk7OcffYQY8OD3HDrbVx544toacviey6uY+GE5hoBK7ZU9fm4Iotph6ZpyJLE8uICjxx8msNPPsnC/CwEoKoqqhELbcwl/FpFNPXMGIGqiY647yMHvkghCndAWYIacFV/K7fu6ON//fWnGbt0ibf8/Bu5YWM7j9kuXiTNT91zJy+955V88D3v4cLxowSKhpsvoiUTLEzNMjQ0zM6dW8jnS6vGuRKB76NrMrppgqyhqAaaqVPzfNa99U+Q3Cq5D/wqE2OTFMtl5ME5rKF5ZE2FwMNPSEgJGSSVQNYJFB1ldbhXUM+9E8MfJAnfE1bmkrJyqteL+udHjzUafw3nqRUuSkPyrOtQs5ienkNWdoYTA5XWljSf+tIDQMB111xJWzZLzRZZCxcvXCCbzfLMs6e5c8+19HdnqdYcYdEdBNQsj66ONv7gt34eVRE23pblUaxYTM0uARKGEcVx/FBrIK4zrucJ81dVpur46IbG1752H06pQOvGDUiSJERtlaqSSsaDyy7b+NnTx1Ya+//CDeBRDyRecdd1+4cuTb53ano53t+bCazajJTPl0ln4kJ9x4qOvREhFS5IWZbI5ysUyxbXXadRKJaImSrrOhKYhvCc0w2NzrY0WsgAq8ukvZC5NbtQpOaKE2xmfolSqUahVOLS2DTrejtCqasf2kr7K7Zaz7tZyOFL6a8SfqwOrF0rE5UaJjGrCUcNwUj4ctRfKFmWiZoGUdMExBxYcA5cNDVCZEMvMwmTubkFHv7aVzj69OPsuvp6dl55Jd29PSQSMSRZCmO+RWafrISxTp5HqVRk5OIFzh17jrMnjpFbXsQwI7S1t5FOpXAdh+Vcnkq5THViGBhC0U2UeBo1lUVJtSHHU0iaIV76UC6tqAqSqqFJEpVajUKpQr5U5Ztf/zZ3vP616OoMIOP68NXPf5mzx07glyvEs1le9/Zf5rrrr+U3fum3OPjUIS6/4nIcr4CKIj4PfJKpJMtLBZ558jCyaaJoOhvW93LqxGmCRCvu0iSyojIyPIyu+1SGcox9A1RxX8GrWviOKP0XS2UkSUeXJFxFAdVE04yGuMsPPws/8IXLkaLirRz1z3M3fD75d1V8XP2zD3/O1DXwXIYvjaIgZv/R5F8hPgAASpdJREFUuE5ba5KhsVmu3L2TVDJJ1bJBVhkcvIgiyVyxezdHjx3lM1/+Fv/9t34GXVewbU+MvEH0faChf1hYLlOyPCJRE0kKqNaqJBNxYbgSHqapeISeLuFxEI1FmJqc4lvffIBotp14IoYfBOTzeQ8kORE3n/zCp//62Bc/82F5//79a2RMP+QGIAWwV/nDP/yd6S2Xvfzb84vlNxSKlpdOR9WpqRnastuwPEeMWOrd1mC15jygVK4xOj7PS26/jrbWOLsGWgCZQs0TijQvaMTQ257f4BXUPx1VFePDhG7S3hqjuz3NkRMjbN44wPjYGEOXpujpahHpv+FL3ViYQfAChrcvsTZteJU55Ip164pCRApYE2DJ6uy6NZTRVXFZoSZC1zUSkoi28j2f1tY0XZ1tTM/MsbSU5+mHvsOJQwfp6u2jZ10fHV1dJDMtyIqG6zhUK2Xyy4vMTU0xMznO0vwctlXFNHX6+/toaWkhGouH+nOfjs52rGqVQrFEPpenVCxiL85gzU+iqBpqLIWaaUdp6URJZpFjcSRDR3c9zo5M4ty8jdtuvoovzsySSMYxNZXA9dFk+MaXv4qzuISejnPPT72WN77pdXR2dVAoVNh17dU89eQhfulXf0FMUwDD0JAVlQvnLvCJj3+a0YsjyNEIgScqOklWhRZC08VVxHX46sdu4umjS7z/0zPEIxoErtioXKdxxQzwUXwPTVawnICJ2blQNSkReHUFpI/nuYCx1gBkFcFrjR4g/Ff9EJPrfgvUDU5UUGTOnx8Oe8cSigK9XVnkYxeJRgWXX5Y1JmdmWF5a4sorrsAwdXbt2M6xY8f5+8/cxy+95RXEYjrVqttwWlZCOvD8UolS1RFBNok4sUhEhN12SARePe7bY31fB5qqUKk5ZDJp/uZvP01ucoZNu3ehqxrFcplioUQ0EpX6e7v+VpKkYM+ePcqBAwf8f8UG0OgcSn1dbZ+dmFreOzG1JPX2tDI6sYDj+A2FXd3MwidA8le056Njs9xx67X8lze/nEefOkvZ7hMpJZ6gAi9X/DVKvSBYadQpkoxlu1Qtl4ih4XoQj8mUK1W6OrO84+0/y+/+9w+QjOlomtJQvuEHa72EwxIxCBtfUqgPrnvBBaFrjhwm9tY78fVrBs9rdK7Q9aRVZeSKh1wgrTTXAgkUWUXXZCRFJp3JMLCuj3ypzPJygeVcgeX5aeamJwR5StVFo8938V0bzxMptbqm0ZbNkkwmSCQiaLqO7/m4ri+cfnwhcjLNCJGIQVtLCitUYRYKRYrFEnYph5VfQBofRI0m0Vs7ULOdaJk2corGFw6c5Gduv4Ke7naikQgPXVzEyucJCnM4lTJX33ID7/qj36Z/XS8LSznGxmfwvIBdu3bxhaeP8NCDj3LVtVdRKpaYmpjmyUcf4/EDT+KUq9yzbTu72rL82dETjdNVUWR8RYFAIcBl24DO0pKJV60SmHKDX9LoCdQrzDCfwHUsZmZnGtGeddoyQT0EQwpdhuW1E4Dg+/adG6nKjRI0EJRiWVGQIjHOnRvGskUmgONCb3cntmWRL5RJJpNUqxUuDQ+xaeMGWjJpbNsikYizY9cOjpw4y/TsZ3nt3bewa9sGPE+wC0sVh8VcCUmWSSZiVGsWumHQksmwsJwP/QZEYzObSdDVLpKyTMNgfHyaz3/mS0SyrSRTSfwgYHl52fe8QI7HzfEvfvp3v9bT84U1zb9/8QZQ/83/8+9/9buvu+VdEwtLpd6NG/TA9R1pcWmZtmwmVJ2J8jvwZQJZ0DAd28FzPe645VpSMQ3P9/jyNw9z83Xb6O4UlGDPJ5x313UnK804y3UoV0WKSyxmoMg+Tx4aYXBkmpfcfAX9/Vn6+7pYWlykvS3VSJapkzaC5zm+Smt8IcXCl2QJTdewajaVmoWmqWE0lxxWFf5KpdAoCaSVqUPwPJeZRo6B3GBEynLIiZCFG5Cia3R2dtDf34vv+VSqNUqVKuVyFatm4bquePFCqyhD14lEIximCQE4jiAsgYcigeSJ+MJ6/Jcbcto1TSOTSZFOJ3Fth2qtRrFUplgsUy0XqVxahJGzKGYEo6Wdp0fbmb40zq4dW5grLXFqdAZn+BiBWwG7yl13387GLVs4dvQkkxPTnD19nueePcHg4DBEovzlBz5KazaN61jk5+fAdtDTrciawr7LdzFds3AdO0xHDjkcMiCLTaBm+ViOD5Z4b5AVka2giKi41mSUyWJ1bQEfNv6QVnwOfN+jXKlgRqIN27ggeF6P+HmdwTBYHd8T1u71TaoRR55IMDw8xsJCnmxriprt09HeRsTUyecLpNJpzp+/QCqRYF1fr/AGkITwRwldoZaLFn/36X/mPb/3VrItKRaXSywVLXHa16p87+AzrOvrYdPmDXR1tTM2PYvv+3iux5kz53jja+9CVWSqjkUmnubDH/0ki+NTbNi9C1XVKJfL5HMF3zBMtaMt9bGenmte0Pz7F28AdU7ATf03VXde9ar9C8u1387nq15rKqqOTUzR3t5C4AUrSc7BCstKyB5hKV8ECW64ahuHj53jK/c/Tns2w+aBLrraMiRiplAMhier7YupQLnqUKlY5AplFhaXWcwV0DSFl926m96uVsplm1xe+OWJxs9K5UHwvA5vXenVoBgLgYfreVwaHmdoaJRKtYZp6qSScdras2SzrcSjEWHAGdQlvaKZIK/uMK+efYZMsQZLsUGLFi+94JQrYRXkoWkaaTNFJhQ4RaJRVFVtjLOEH0GJYqGEZVki3UjTwuBRD9lzcPGEp3xozFd38/E9PxS4iByBRCxGMh7Ha/epWRbFcplSqUypWKYyPQozY5wdPMnZ78VRk2lUq4i1NE+gaGBG+MiH/oZHH3mCuZl5xsYmcPJF0AziLSlaWtopFcssLeWR8Ei0tNLakgEkRi5ewKlUKVZqEFj4gSs22LDhKbrugkIkC9tbsfHKEiiiKRyNRdi5pY+JsWmh9wg9ytLxGHOFAhYBgSzag4l4jHypxOzMDB0dXaH3wqpQlFWksDUizNAvEdTQI9Cvj2VIJhNMDo9x7twgd9x2NaWcS0smzrq+TibnFvEDn1KxyPXXXyMa00Hd609mdm6OSCRK/7o+jh89zuxCgZojY7k+jhfwyJNHOHr8DEu5HDs2b2DrlgHW9XbwzJFjSARcuDhIImbQ05WlatnEolEuXBjmc5/6ArHOdtKpJIHvk8vlAttylPZsMvdff/5lf/e2Z+6T6n28f8sG0OAEXLZz/WempvO/NTOTVzZtyHL6wiSVrZvQtDACSwoI5KDxIsqyRDIR4QtfeYAdWwZIpyLcfduV7N45wIXhaYZHZzh/cTxcGJIwb0AWenVPRF27no+uqrRk4lx/5VbW92aJmBoRAz75+QeYnVtk26YeYQn2fOMLgjUdPj+81+mqjhd4zMzOcfLkaar5Ap29/bS1tVKp1SiVyyyfvcgZ7wyZTJrevh5aWluImiaSIjeajo2kl0Baw4SUG5oIUfbLSshSVIQ7rhL+o2oaAQGGYYQBkBmSyTjJRISIoSHLYo6eL1aYX1hifGyCqclJbNtBVdWw0lHDxe/humHITejhJ8nhXDtQIBCegUGoeTBNg2jUpL2tFcfxxFWhWKJSKmNXc3ileSxZwYjE6OzM4noOk+OTPP3gw6DrRBJJshv7yaRbiMUiyGEYq+sHjbGwrEihWYko7yTfA1+EZoq7utRg4q3Ycwkdh+P6SIoq2ISBT6VS44lnzxJ4Nq7rYlkWhupz+c5NPJXP85v3PYKsyPSuW8fmLRt5/Ikn8T2H2ZkpzGgc0zTRDA1VURtEM+n7zAe9NfbhK7tDLBYDx+Kpp5/jztuvFloLBa7ZvYMTn7+PUjHPtq1biEWjWI4InlFlGatWI5cvsGXzJmzbQVMVLFd8RmcvjPCdBx/FczzuuvMmohGTf/72o8zMztPTmSVmGoyOjFGrVvip194jNk3fRzNM/vpjn6S4sMjWKy4TPYFKjeWlnGfohtrf3/nxt7/97cvC3Fdyv9+a/hdtACEnQPrCp//62Prtdz07Or58rabixU1fOXHyFNdff01YtnqNGSr4uI5DRzbF0Og073zPR/i1X3oju7avo6sjTWdbGtvxqNVsqjWLas3Gtl0c1wv5/jK6phGJGEQiOqauo6iiYbdcrPCRv/8OX/vm99i4rlOkoa66/1HXfTdMNQIknzAfTmJ+McfZ84MsXhqmZ0M/V976IhbmFxidmBJ2zZqMqUdozXSyvJzj2FNPgmaS7eygq6ebjvY2YvEYgS+6zSv8I2kVBTpURYbxzPWFL8I3FRRVOAZ3dHSwccNG1vV30tmWJh6LoGkyuiIjq1LoLOOysFxiZLyX4UsTnD9/ntxSDkURgZz1TU9RVl196vHaUt0aTWpMMOodb88T3HlN02jNpGnNpPA84ZHo2A6SohKPRtF1YS7a2iLsqZXQblpRtdAyQGzUUnjigYSuqaQTMSqmDoTjx0DclyRZeCC4nofre42mqiKrSLIGikkymSFXWBRmp46Db1eoVBSh81BVkCVkPNLpOHfe8WJGxmaYW1zGdV0OPXcKIxLFrlXAd8gvLZJXVAzDxDDN0IhVI/C9FzQFXNdbkxRVJ4YZpo5kmDz66NO8852/LBay5XP1Fdv45oOPEYkn6e7uxLJX7LslWWZ2fgFJkkin04yOjxOLRWlra2F4eJxv3v8wV1+5gxuuu4L21gz5YglVU7k4PMYN115BMplgaHSc177ydnq62igUK6TSSR559Cm++eVv0NLbSyIRw/N9FpeWA9v25dZ0ZP41L7vq/c8c2C/xfe7+/6oNIOwGKpIkudfc/MbPT0/nrp2YnAvuuWs3n/nKUxw+rHDlVZdhGHoYQFknCEm4ksO63jYmphZ4174Pc9MNV3LbLVexZWMf2Uw8LLEjK/l4/lpejwhMgFLFZmJknoNHTvHd7x1kYX6BTes7MXUVy7ahYXgZfqvQBiiQxIhOUmQWl5a5MDjKzKUJYuk4v/Pff51dO7bxB3/4PpKpGNddcznxWBTLtrl4cZRcLsdf/cW9TE9Nc/8Dj/DcsVOcPX2Gk8clsp2dbNk8QFtLCi/wGj2CFVGUHHoiSCunfihiUlQNCOjs6mbLli1cvr2fno4MMUNClgKqto8VJvtIgKFp9He10JlN0ZpJEolGOXPmjHBL9mJYNYtqtSbMHyxLPH+kVUxtaZUD0qpqpeE5KPL76uPMeCwK8ZVfEwQnMQ83dKPhDei67lprLN9DN1QyqRSJqIjgtmrVhseB4NqrlMsWgefiOLaY1wcBkiIIYlKYbmuaOpTEVca1LTRNYvOmfs4cO4W2OIW9OI3neyiKhGEI7/tCoYim6/T39bC0tMRipcLVV++majtMz86TyxUp5AtUqzVaWtPCMmv1JhCGbvi+FzoUyeFwKEBVFJKtGY4cOcaxk6Ps2NaP63i0ZCK85adewbOnRkI7+nBkh4Tr+UzPzJFOZ0BWKOZLdGZbiJgmjz39LNddfRmvesUd5At5CsUi0UiUrs4OLg6PsXnTAPMLS1x31U6uv2Yn5XIFVZMpl2v8xZ9/GEkK6OhoBUkKT/9l3zR0ZV1P2wf+4A/+YHnPnj3qgQMH3B/ZBrDv1lv9ew8c4PYbr/rKpeHxPx0bX4hoqhz85i/cIX1i/zN89+Gn2LJpA319HaSSMRRVFTGProskKfT3tlOuWjx79ASHnztJR3sLA+u66e/tpKOtlWQihmEaKCGTy3ZcSpUKC4t5JqbmGB6dZnR8mmqlRjYTY8eWXuF8a9sEnt9gfxGW/oFUH+nIlMtVzpy5wOSlMdAN7nnNnfz6r76Zq6/axb3v+yiBLPFL/+XN+KEGPgA2rO/nIx/7BAcPPcdvv+2t3Hnbi/lv73ovBw8dEyaYJy9y6KlnedEt15BJi5OzTkWVZEHgkdW1Jb+iKCiaikRAW7adLVs2c9VlG+huSxDVfHRVnJ6aKbNYXlFJ+oGP74rvuXNzt4hcd1zOnT6F7Qi7p0g0gm3bWNUa1UqNWq1GtWbhO16jmbXqUFtb+UpBQ3IsOAxByI1foUHVTzUhmxZLw5fDJrvvoSgq6WSSZCKBqgpDT8dd4Un4IcMRH6anZwjcKrLvIIXmGJIUrBC1fI/FxWUR9aaKEWckFmPrpgEuDY1w7s9/E1lR6OnrZ3BwlFOnz+MFMr3dXcQTCRRFDXs1CpIks66/j97eHqq1GhcujjI+OUN+KYfW2SbGcKv0/57vhx16ZaVxHCLdkmF0aoxvffsR2rrehGtVaA1ibN/Ux4XhaSzHE8pBP0BSZJZzeaxajbbNIu+yXC7Ru3sLS0vL5HN57n7JzZRKJTG9CBuGmzau54GHDvC3//AFujqzvPKlN2NbNp7vk0m38KEP/S3nn32Onq2bMSMmnu8xP7/gO44nZ9tjI1/63G98eGDgn+QD/5fT/1+1AYTXAOWDH/yDifXb7nhgcbF4z5PPjXpv+/lb1N/91bt44vAlnjs5wtDgJWKJBJ0dGTo622hpyWBGNCRJkBha0wn8QKJctRgcHOPU2eGQ+OKHbkOhgCMU50gSaGEnvL+rBVMTufSWbYlyzV9J8gnCTSBYNQaUJIlTJ88wPT7OnttvZGpqhtGxS3iuw+LCMoViiUKhyKEjRzB0UcEUimVy+QLVSpnlXI7ZxSWqlSrr1/UyM7dIT3cn5y6O4nkWpWKJbEsm/PsLA4p61HTduVgOm4By+GuRSIS+/nXs3NJPd1uCmOahqUq4CIVHghfOoxvSlHDVup7P1oFOSqUalVKR4aGhxsldZwrqmkYsHsGxbXHFqlSpWZbIFwxfdnk1jXP1rhAq+YLnd8fCkaaoJmR8hOGoLMkkkglSiTiaquPj43oieUjXVOHcJNX9/gKQXLZvGeDY8Tzjn/ifwuHZNPHditjIfRc8iyDQkVWZSCqOHokSSDLRaISX3nU7U1NzzMzNk1vOMzExTTabpa01i6IoIjtAEU1UzTDZvG0Ty7k8jutiRkyuvGI71WqFhYVFrGqNaDzaaPRJkhgxup6HhhZqPILQXswjFosiGVG+98gBfuZn91K1HGYWikRNg/6+Ts4NTgrXoJB9ODszRzwWJ5GIUylX8FyX3p4uBofHicUiZFvTOCHBTVz1LHZsH2B4ZBRZglfffRvIElbNIZFMcvjwMT7x0Y+T6Ggn25pBAvKFErnl5SAWjcibNnW9e2Dgthp79yqEst8f3RVAGAXg799Pd3fHR+YWyq85P7QgDY8uM9CX5O7bt7Lnhk0MjS5wbnCGS+NjXDx/EdWM0NnZSf+6Xjq72khoKrqqYBoxspm4sG3yCK2rgjVkGkUVXIAgCPA8F9dxscM0Ws/z8L1wAwibco0QjLp9dkhBrlo1FF3BtWt0d7XR19tHPN2C7cPtt9zEfd/6Hl//9hPEowayJFxfKqUS69b1cdede5AVFc0wWT+wgYcfO8g3vvUQZsSEwBF/liyFYjJZUNlluaFQlBtXAZFoDNDS2kZ/Xwe9XWkiqt9Y/AC5ikvVFvNvP/CREadinW9Q907fvKGD2cUcCwvzFAuF0IlWmKIS6ts1TUdTNeKRCI7rYFk2Vs0W2gXHwQ3DRutmLnUPxNXGLAF1UozgQAtX6ABVVUnGDWJRMWoTLjhuwxBG0zSK5SqXRqeRJaGuNBwHyfdY19OFauiMjYyieApyVxfTY4N4ro1j15CiKpsHejh9/gLVwwtURytIskrEjFKpeiwVqszMLRMxDTZt3oKuqfghwUhRNbxALOJqocjVV19OsVDiu997HMPUw2CZCgQ2jmMhBbG1/IAwi3GlLbAiYlM1jUxHJ8cOHePi+UF27NxMKbSK7+1uZ2GpyMx8HlXTqNVqLC0usGHjBhRZoRwK6LKtGR57+ll6uzvRdJWaZYfOQeI565rC6+65U1xBfB/LdlE1jWKxwv/8o/fiOi4bertQFAXH9ZibnfeQJCXbEnviie9++fOAwvNYfz+6DUB8Y/npRz7/8Pptd33v0kTh9q89eMr5r2++UYvoAYrksn1jhp1bstRsn/nFMsNji1waXeb08ZOcOKmTbW2lt7eTzs5WYvGoWKT1saG0wqYj8PGcADcQJVn9tK/PRX3fA88PKa2rqcBrwx+RZHzXJ51JY5gxzl+4yIXBESamprjz9j3suflG7vvq/+aJJw9x9uygeOCqys5tG7nm6t0kk0meOniET3zqc5y9MMTluy/jzpdeyblzF5m8eCGkdYaLPRz5NRqAysrirxukaJpGS6aVns4WDFVCV6WGFGG57FKy/IYmQvDcxRy6IXIIRKMqGY/Q3Z5hNJWhVCwJsYgSoPjBCh+izookEJbspknENEl6vuik2w62Y2M7roj49lfo3I3TL3RZVmQZTRXmJKZhYBi64LX7ay4YBAHYjs3pc4OMj09Tq9oEKJwqlZm3bQLPQ9NUrr/yCtKpNKfPnmV5aV7YgPth4Kgis3njekbGpnjoFz6HZkTZumWAE6eHOHr8NLIM3V2dxOOx0N7cC6czAcVigZm5Baxcnl1XX04yEWN0dJx4PEalanHo8FHyuQKKrArfAII1zFCRueg18vpETHndHi6gta2VpckZvrj/G7z/qnfjl0rIkoLn+Wwc6GM5V8ENAhbn5pEUhWxrK5IUUC4V6WhrEWlBM/Ncd9UuQVZaRVImEONspCCclAitSySW4j3/bR8Xjx6jf+d2ItEIgSSxOL8YVEpl0qmoe/WVW3996PR3Ye9eWE36/5FuAKIbgOfdK9384st/tfK9YwcvXMq1fORTTzivunObtr43HSap2EhBQHdblIHeDNwkkys5jIznOTs8x+mTJzhy2COZTtLd3UFXdwepVAJFlQk8XxBZGjl2obTTC0/5sEkjSn9xdWi88HV314agExRJzNxVVeWVr7yLW0u3cHHwEs8eO8Z73/8hPvThv2fPLTfxypffyT2/+xKePnSUfe/5ABsG+iiVa/zxn36Ig88cYcOmDex94+tJJOPIkkKpVAIpwLashg/CaodkuW6NtqoSEBJek2QyTiJm1lsGIgbM8SlbfphxsGJb0SjNwz0gogmDlJoH6VScSDSGqoommOzLBIqM7Mv4gYwsi2adJMtIwYotOGF4haZpQLSRG+h5KzFiwSp3ZFHFKKuMPOvaj1VM+qBOPlI5e+EiF06eJJJq5bbbX8TQ0CV+5ZlnCPDp3bSRYqXMoW9/h+m5BRHpFjZR0wmTeMwgqNokEwne8NpXMrdUZHxqjsmJaYrFEh1traRTiTAzzxFTFlWlWqsyOztPaXaGdFcHb/qVn2H3ZTt55vAxLg6OMjo2zeDwMNddvo5yNcHJk5dCX8C1UwBJouEDYZpGI2pOEIU8IhGTRGcH9331fn7uZ/YysKGXUtkiwEPXFC7fuZHnjp/n4oWLdHV3EgvTrkqFIruuvZyh4QkkCXp7urBtt+Gt2ciGlFakS47nkc228jcf+yTf/Px+2gYGyGTSImC2UmZhYcEzTEPt6Wz5sy9/9iPH2bNHZf9+94dZxcq/fgM4EOzbt0/+q7/408U777j94WrFfsnETKH1mecGGR5bdC3bJxo1pXjMRFcF0cZxHFRVoqcryWVbO7lsawddbVHsaonR0QnOnR9mbGyKYrGELMtEDB1FlcPT3hWefa5Ivwk8v1EJrCYdBWuoXmIaoCgK1WqNwaFLKLLMDdddhWnoZLOt7N51OVfsvpxINMrR46f54v5v8rVvPMDoxDS6bnD+4iU++ZmvUK5UufOu29mxYyu6oZHLl3j64BGGBkfQTJOZ2TnMqElrJoMfBKEzkYIUjv9E809FUVQkSRX3/75u1vW1E9EldEV83MWqi+PXeeirjFZW0ZED3yduCN952w2oVF3Gp+ZZXlpedQIHjYXesLwKXiiDaVyV6tclWQ7HlGJEqaqqCGENTV3rV5EgNEpc7bFfj9gOggBZUZicnKRQzKNpCguLy5iRCO29XWzYsgnbtjl+/BjlSlnoJQyTdCpFYSlHNm1w8NgSZy5ZXHP1bgqlKsdOnOXSpTFMw6Cvp5tYJExU9sXn6/kB80vLTAyP4gYOL3/Vy/jpN+8l8AOefOowJ06c4fiJM6hBhZ96xW5eeedOzl6cYXxsiUg8ihGJrBEB1UekSMJpuT5KrnMGZFnGNA1mRyZYrtR4+SvuEh16RSHwA8yIQUs6QSFXYGJymoX5RWFdvpwjmUry1DPPsmv7FrZv24Bt26scK6Q1QjTHdclm2/jG17/DH7/rj0m2t9LX34csi8j3yfFJ37Y9pTVjnv3uR/7Hm/7qH/8xYHTU/2FX8b9hA4ADBw4Ee/fuVf5p/2cn7/3D3/ji3MJSp20726dmS9rpM1PSc6dGuTSWc8u1QNYNg0Q8iqEruK5LrVZDlnw62xPs2trJFTt72NDbgqYEzMwucOHCKIPD4ywt5SEI0HUNTVEaKam+7+F7fmPOHQSrbIZWuQ4pqsLyUo5Dhw4jKwqVqsXk5AzxRJxYNCIov4ZBX08PV11xGbt3bUdRVEbHJhibnKFcrXLDdVdx7bVXEI2a1GoOZ88N8ugjT1Mrlfjbv/ofvO7Vd/DAA48zO7/Exo3rG6d+vexXFAVZURubgCzLRMwIPb1d9Pe0CrNIVZBeclUvdP6VUGVQpJBQFJbVsiSFZBsf2/VxPaFJH5mcZ2lxqUGFDfz6pug14scCVsV8r0kYXlWlNDYGvyF+/r6MytXkeX9tmnE9vXl+fp5crsCmgfVouk6xkGdxcZnJ6VmKxTzt7Vkcx6ZaKbNxYB3XXX0FAfC1745zcTJg285tTM0s89iTh7CqFbq7QrZbaPcly4LPUSiVGR4Zo7K4yPU3XcOv/dpb6e7p5vCh53ju2eOcPnma4vIMt9+0kTe+6iq62iJ4XsCTR8aZXygTiccwzYjYuFYSIhrZi7quNUJrVizCAzRdx5NlThw8zMZtW9mxczuVSgVF0Qh8n2jU4KordrKut5NqtcbU9AyO5zEyOkFHe5aX3HlzGFDzvIyR8MrluR7ZbJaHHn6M3//N38eIRli/cQBFEQa0c7NzQW6p4KcTkeC667a+5u3vfMfIvn37pAMHDgQ/7BqW+FFg3z6Ze+/1FUXi537pd3YcPTr4plyx9JpCobarXPGxPZdYRKO3I8nmgSwD/S10tieIRTSCwMdxXQJE2Kim67g+zC+WuDiywPmhWSZnCjheQCqVorOjjWw2TcQUCi/PFX739Zd2xcBVLADDMDh8+DnGzp3l137jl7n91uv5kz//O44fv0B7dwdbNq5jy6YNdHV1Eo1EUBQp9HdX+OuPfYINA/1cc/XlFMtlxifnOHz4BItz8yQzSaxqjW1b+gCP06eH2bFrB1s2bxL8fTXs+KsKiqaFUeai3JZklUQ8yTXXXM6Lrt4SnqLCN0CVJeKmiqEK/X+9MvUD0dxaLlr4gZiPO56HKsssLFd45KmTXDh/niAQjVHXdcJGl/AVrF+VvLB6Elcm1phfrubFr1nQq1f2GrusNaXEmn6ZoRscPXGGSyOjXLZ9C6ZpIsswv7DI2OQU6/r7IfCZGB/Fc53weqaxbt161g+sZ3ZugXPnLuK40NHZTixi4vtOqNsQPIGaZTE/P095YZ6+LZt4y5vfQH9fN0ePneTUmfMMDY2SX5jlyl3d3HHLTlqSBrbtEI1GOTO0xGe+egTLCWhrz2KaRiNBuq4kFCGzAZGIEVrRvcCvCsf1GDx1ipZsK5/9yudoaUlRq9VQVWGjLkkidVmSZfKFMvliBUmSyaRT4bP2Gt3/VZ5EeL5Pa2uW73znUX7vN9+JJMls2LZJSJIliXwuz9jIuKsbhrppXdsfHj9835+EXX/vX7J0fzQbwIq3Tj3ChiAIlF9++7svGxwcv+PE+cn3lMtWzHNsXKcm6Rq0tcTZuL6drRs76OtpIZOKCpsp18H3fFRFQdVUPA8Wl8sMjc1z5uIMoxOLVGoe8XiKnu52OjvaiMdjyBI44Wbgr2IRSbJMoVDg7NkL5PNF+vs6mZyeQzcipJIpxsbH8O0KLS0tbN68ia1bt9LX101LuoUP/+3/Zt26XrZs3sjjTz7LhYsjRCM6l+3aSldnG5NTM4yMjKNpChs2rKe9rVWQQOrjPkVsAKqmoYSLX1NVkBVisSTXXLObm67ajKbK4SgN2pJaOPb7/mI113U5NzJPNJ4QzkgELOYqPPrUCQYvXAyl0OK65IbR6a7jCi1A/X7veQ2/vJVRadBwzW34KATPD88K1nTDJWmVXl6iYaLpBwGaonB+aITzFy9x+bbNwm9AhtzyElNTk3R1C0edyYlRdF2nq7uHUrlMPl/AskUASSadorUlhSTJjY68JIFl2ywvL7E8PUU0nWTvG17LtTdczcilUZ577iSXRiaZmp5hQ3ecl966lf7eFFbVDtV7Mo8/c4lHnr6I48gk0glSmXRjWrTiHL3iySjLMslUvHEtq9dJfuAhSQr5fIGx0ye49pY9/O0/fAzfd/A9r2Fx7wcr1yKlrv9wnReEkUkI0peqKqTTKb7wxa9z77vfi2bobNg8gBnmSFqWzcjQJdfzfLW7M/bg+MXHX+q6L1bhgPdCo7Mf2wZQLwb2yffe+6hcVx6pMqzb9apnxiYWr0snDU8iUMqVCtVaFd92UTSVbEuKDeuybN3YzvreDK3pKKoSYNkOji1870RaikKhbDE2ucS5wTmGRhfIl2wi0TgdHW10dGRJJOKomorvhs3CQIzXFEVhcmqOkbFJ3rL3FVy5exdf/cYD1CyLubl5piYnmZ2bxbNc0tksO3du5+LgEEgKuVwRe6lIvLONW2+5jlg0gmVZKKrasNfyXR8v8MO7v6D+KuE9WtHE6a9qGqomEo0jkQTXXnMFN1y1CUMXgaYRDVKRH9yXHZpYZqloMdDfiee5LOWrPPbUCQYvXMANxGJ3nLACcMXYNPA8PF+MTH3PX9HMr5FMP683EKwSzbAqWk36/lIxKfxFy7Z52UtezFPPHOUrX72fy3fvxNB0IGBhcY6Z6Um6u/qQZImJiTEMXWP9hk2hZbzGhcFBDDNKZ0cHVhjUIcsynueTy+eZnpiCwOKOO27h7le8jFKpyjOHjzA4OMLE+ATJqMJLb9vBVTu78DwLxwtQZI3zwws88MhZb2xiWdLMqByJmqTSGUFJbtCtVrsZ+g1Lu2gsQsTUQ8m43Ng064HNC/OLTF88z8vf8AY++KE/wbEtajUrlHQ/r2EaTopWvDGDxgQsmUjguB4f/tDf8qm/+RTx1gzrN64T74gvvm5kaMQvV6pyR1ti6m1vfclV7373u+fYt09CcHT+RVB/1BtASBTyAWnHjr1aW9ucv1RVn5Bwr/N8Jci0tBKJxXE9T4yeLIflksXTz41y8LkRUgmD3q4km9a3sXFdKx0tMXRdxH87rk1Eh8u2tnHFzk4qVY+xiRynL05xfnCMwQtnUFSDtrY2urs7yba1Eg2bO57n0dvdzsC6HjYOrOfU6YvUqha6obGur4/+vl5q1SrzC0uMjI7y5PceQTZjbNmykQ/+yTsYHJ7g/X/2cc5dHGT3rh2CKWbZQsUmC7szEf9UZ40FDbFJEKyyK/MDFFVCVmhkGRSrDoVihbakRiqSpFAqMz2XR5EVvEDkIdq+j+P6VO2AmuMR0RWW8yWS8QiaKqMqEqom4zsSHqvv/MHKgKmej/g8X7z637d++geB4PKrqtJgBTZck/0Ax3NDko/UENTV7dVcz6M1k+aK3bu47/6H8UplTp+7QLalRYzCEN/TcW0WFpeoWXb4GYnsPV9ykQMfnBqubSOmqwrlco3JqVmsQp7Lr97JG153N7FYjGcOP8uZMxcYG5vAs0q86NoN7LlxC/GojGVVMM0oS/kaDxw44R8+ekmSFE0xo1E8Lwgi0bgkK2pI3aURGd8wdw1WHKatMFhTRnpeaKtgKGbbsvg+fPsr92FZDn/6/v9BuiVDLpfH9/1wNCw1SF2NfowvpGmmaWKYEZ47fJQPvv8vOXHwMNn1/XT3diPLQq8hyQqT42NBuVwhk4nZ11655Q3vfve7Z/fu3avsv/de71+zXhX+HXHrrTu5//77vV1X3FCdnpl/a61WI5FISpIsePCmGSESixGNRohEIoIQYbtMzeY4d2GGo6cmODs4y8KSIICkkxGiMRMp8LAtCwKXlozJ9k3tXH15P1s3thGPqCwtLDA4OMLwyDSLy0VxupommqbhuC7HT55lenoOXddW3H8J0FSVTCZNX38fXgCLi8skMymu2b2dI8+d4uTpC7S3Z8m2tuB79Q+VRuqRFGYMrgSkhByABi9ARtc1bMenUnXYtnUAXVOoVqpCMRkzSER0PF8iUIQk2IxEiUajRGNRQaIxDWGmatvkCxWWc2JiMj23zJnzw5iGGjrhhBJg32/4A+CvjPakF2Ri1yPKZXRdp1ypMj4xw8jYFGPj04xNzDA9u0g+L55nPBpBVqSG/VZjSimLGG3DNLjpxqvpGejDtmzGJqaYHJugWC7juDZL07OkWzKYpo4fSGTb2lAU4R60tLSAIkEsEadWqzE9PcP06Bjt3Vn+66/8DHe/9DYujYzxvUef5OjR00yMj7B1XYqfvucadu/oxPMsVFnBC3SeODwRfPG+E96lsZySTseljf3tH49EzWKhaA24juMZpiHLsryS/vOCAjk0Bg/Zjpqmrhl7Nia/gUQsEUOLRTnxzFEefOgA7e3tbNi8iWgstuqKJNx/VFXGMHTi8QSqpnP+/BAf/ouP8v4/fj+zU9P0bdlMR2eHYGMGoic1NTEdLC/l/ETSUHZs733Lg//86e/s3btX2f8vvPf/u14Bvq+fWBCo3ZtvOz07s7ipp6/Pb2ltUSzLxnXDWf6qEZfnulh2Datao1a1qFoWuB6artGRTbBxfZatG1ro60oSj2kEQZjIG/YNNE3D82E5V2NwdIkzF2cZm8xTswKSqQRdnVm6uzqIxURMeYM92FAhBY0O/tTMDOcvDLO0sEAsmWDH9i10d3SKmfrzsgjkRm6f1HAVaoz/VBGVbhgmjgtjU/Ncf81lvPjGK7lmZw8tqRhlW5Cfk6ZCzfEoWkK/QMMCa2UKsJwvU6nUaMumyRdKzC7kmJ7L8eBDjzMzt8j6vnY818G1HVy3XvZ7eJ4rxqdeXS9BKN9eCRy1bZvnjp1maWmBtkyU9rY46YSYYVdqDguLRabmCiAZXH7ZTrLZDK7jNpx06tkKvu/T1dnOhg3ryLa2UCpWOHXuPM8cOsLy0jJ7brmJu19+F/f+8QcYOn2GbN960ukMqVSK0dHBhq5gdnwMPRrlnte8ijvuuIWJqWkOHTrK0PA4E1PT9LQa3HXrVjata8G2rXCzVTk7OB889MSQNzFVVaPJOO0t5pEdm7ve88A3//Fbf/q+D3f/5d999cjcfKErGtG9VGursvKspRfmhq+658TjMdQGY1NaYzQTIAl3n3KFkeERvGKBK2+8hle+5tVcdfVu2tpbiZi6yPqr1licX+TUqXM8/PDjPP7oYziFHKnuLjo6OzFNs+GlIUkK01MzweLCohePR9TLtvf+9uMPffFDXH21xrPPOv+mxfnvvvz37FE5cMC98bY3vfX46dFPBOBu2TygGroqHH99MQVwHBdXmP03VGue5wlhi2Vh1UQQhes4yKpEJmHQ15lk47o0G/pbyLZE0DQppAYLmyVD1/EDmeWCxejEMqfOTzI0Mk+xZBONJ+nu6qKnp5N0JommiL+P47mhpiBAVVQ8BONQ1ULJq+s1uPANWq60aoob9gTECFBpSH4VTUPTdM4PTfPKl93InbfdwMj4Eq+/cxdLZRfbA0UGTRFZB+GjeIG7sizBcq5IQEB7SwpNlSlVbR5+8gzbN/XwZ3/5SSrVCj2dGayaLZ6H64Zj03B06geNkztY5X8oIfHE08+QTcrcfftOertSmIa6wj6UAjwPlnIVHntmmKeem+CGG64jmYjiuis+DPVS2rFFE1LXNVoyKbq6u2hpaRGjNU1j08Y+nnzqMN/61oMMj05jFcvCm1CXscpF8DxueNGNvOa19+Djc/jQs1y4eInRsSkM1eWOF2/mhiv6CAJxndR0g/HJIg89cc47fW5KkVWTjvaWmfX9ne976pEvfEySJBd26HDG/umfedv1333s+EO5XCVuRk0/k2mRBfmKtZvA8/oiiioTj8fWyITrOop6WS8rIg58eXGJqYkJqFTRMy1k29uIRaOCqVgqs7iYxy2WQFdpaWuhNduCaepIgRQGkQpT1ZmpmWB5KefFEqba25X8vTNHvvPB4Eew+H9cFYAw4g2CYGDXyx6bnC6/OJU03fXre9S6uKKe0uz6HqWKhR+ewnU7rbpFuGvbWLUqFcumVrNwLQt814/oktzdlXK3buyQtm3qkLs7kpKhixfQdsWYRVNVJEl4r01O5zg/NMeFS/Ms5KpoWpTOjnZ6ujvItGbQVKERF2GhQcPSiXrglbRS+gVrernhHa8uBmpUASq6oVOueuSLVT79t++mWK6x/5uHeNVLrmXT+hYsG6F59/w6zX+V3brU2AWqVo1K1SJiaHRmk8gKHDw2ztGTl3jrm27h/gcO86GPfpad2/rwPR/PdRqWZvUfA58X8CcUVSGfL3H8+BH+6B1347sWQyMLTM8XKRQr+D6YEZ2WVIyB3gz9vW388V9/m0S6m21bBqhWa6JUXuXCXN8Mg0D0DRzLRdVUdE1EbHV3dXD5rm1kMmkKhSJnzw5y6PBzDA0N09PdyT2vfgXtnZ0cO36SEydOMXJphEq5wI3XbOCOF28hEVOp1SxM0yRfdHnk4LD/5OGhwK65SjoddXq6sn/zyz//sj99xzveMSskLGG5XD+Ubn7dLWeHpu8vlu2YaepeKp1WNF0T79/3yRGQwpRlw9CJRqNr/ITrvdJ6r0VIwUXWRa1ao1wsUa5UhOgHYT8XjUSIxeNEolHBM1hlMKMoMo5jMzU55RfzJdLpuLxlQ9fvHXxs/weD4Pvbe/3EbgBiMnBv8I537Bv46v0HD03PF1ozmbjX19upKFLQiOiWJRGDXKvZIae7PpMVQpt6U0aSJPL5HIVc3tNVRVEVn2LJwnN8NNOgpyPlbtuYlTYPtMhd7XEpaiq4rkj/BcKEYI2a4zG7UOLC0DznLs4wPV8gkDRaWlvp6uqgrbWFiBkRSTq+F/KzaXgcrD6iJen7kGpWGYBEIiYLyxXMSIS//9DvoaoSTx6+wMGjw1y+rZ9d29eRScVRVWmlnA5fQDfUQLiuG1pdi2dSqVocPT3G2PQSL3nRLrZtbufw0RF+711/zrbNfWiqgus4q2jTodFpvcPvr3UwBjh85DBJ06FUdZlZqIqE2oZKTsRupaIGHW0xckWHa66+EiPMoKt/w3qyQSBJL/DUqT8jWZZwHQ/HtTENk462Vnp7umnNtuA6NrqhMzIywaFDz3JhcIiZqUk2rstw9x2X09+TxnJsDE3D9RWOnJgOHn7ygrcwX1YT6SQdrdGHdm7q/r377vvHY+IdeuGCqevk7371z91y9NT4N+aXymlFk910Kqmaphn6B/qr8qykBg07CDyi0SgR02hUUqvfg7oxLmFGqSzkoazJowqkVU3itQQtVRXS9enJSa9atZR0OupvHej4xYOPf+1Tvn/Lj2zx/zgrgMbuu+flP33N6bMzD+RylZZoRHG6ujvUWDTa4KB5fkChVFtDjGBVqe17PpVy2c/ni4GmSEpHi/k3e/Zc/3dnzl542dx88a5S2b6pVHXNasVClTyyLbq3oT8bbN2QVfp70lIqaSBJAa7j4vl+aDeu4foBC4tlhkaEinF0KkfNhlQqQ3d3Jx0d7SQSMRRZxnXFSK1BD5V4IatOyAGRFUGnNQwdy4XxqSU+8ufvYNeWHggChscX+d7T55leKGLoJpl0nJZMjEQ0gmko4WxaNPEc16VStVguVCiUykhBQH93K7t3DRCL6KSSOv/rI//El/Z/kysu29y4+wd+2AwMX2pW+TY2LPFC3YLtupw4cYrZ2dkwd1FplLcScsjP0GjNtrBr+yYMXROVRt0CnrVThjUil1DYJK2KjpIkxNWrZuO6DvFYhJaWFLlckXMXLzF0aZSE7vCSW7dz1WX9eL4TXs90BkfzPPTEkDc0sqDopklbS3x0y4buP3ry0S9+2rbdcMoVeGvV/C/cBH72F39r+6NPnP7CwlJtt+tafiwWJRaPy/U5fvC8Ok94InjEolGRLL3KMPb7MKQa+QKrq4WgseKlhg5ADhONl3PFYG52zsMP1NZMZH73jvVv+fY/f+q74dTO/VGuyx/bBrB6E3j963/hysOnRj83O5/b7nsuyVTSTaczciwWl3TDkMqVGpbtNKK2g8APXMcNarVaUC6XcSxXiUQ01vVk/uzs0W//dzdM01FVmXf8/r0bDx0+e8fcbO6VueXCzfliJV2tOUBAS8r0B/qz/paNrfJAX0ZuTZsoMtiOi+O5KMhougqSQqFoMzKxzJmLM1waW6JUcYnGEnR1ddDZ2U4qlRB8A8/DdbxGY7CuBkQRJpeKIqGoGoqqYJgmoxMLdHa28v59v0ZPa4KaB+Waz8JyifGpJWbmcizlK1QtR8iAZUk0NxUJTVNIxE26s3E629K0tCSJRQ38ADQVvvnAEd77539Hf287mVQMzxHMOd/3GyapK6dTECYPsUr2K8aZqqpSq9Uo5AvUarUGaUjTDaIRk1g8SiRiCpahv4qOzaowGGnl+wpB4YqUuT5yk0MnIlkWcm8kiXK5zMjYFCMjEyiyy41X9fOi6waIGOEoztSZni3zvSfO+8fOziDJETmbjljdna0f/cWfvfNPf+M3fmNRxDjtA36IuXjInnvi619PvO1PP/kXE9PLv1wqVpFlvGgiJkXMiCyryqpG30qjMAgCIhGTiGl83wXdIE29YBNYm14lhQaxVs1ifmHJKxQqSsTQ6cxGnrjnpVf9lw9+8L1D/ydX3/9QG8DqB37w4P3JX/j1j717dnrxVyuWn/Q8UFQVw9R9RVEFKzPw8V1HcjxX8Twh/FA1iUzCPL5pffvvH3j4yw8EAfLevXul/fvnJDhQ5yCgKhIf/IuPd3z9nx+6dSmXf/XCcmVPqez0lMqWMHWIKvR1Jd3NA63SxnUtckc2Jhm6EvoReMiSGNPIskqpbDMxk+fC0DwXLy2wsFxF0XTa2rJ0dXfSkkmhGbpgfYUNRFmSBR04nARIiiKILrrBpbFZUskYv/jzr+O6ay8jasohcyKMHPPEtchbFW8tIaNpoqcQVcMmW3iuzc7l+NJXH+Kr33iYrvY02ZYUjuMIJaXvC6fk1TbpjavVSixWIzrbF/MQJRxfrhRf4n8eQci2FM8oCPsjcr20D/MXGk0SqeE+iBz6OTiOi+XYOJZNtSrMV0vlMoVCmWq1Sjqhc8WuHq6/sp9MSqdaq6EoKqWSw+OHhoMnDg361aqvJFNx2ltTX7vuim37vvD5j54MVr1f/4orqq/I8LLX/NJLT5wa+p+5fO26WtVCVhU/EosEETMqK5oqibv6aocjH11TicQiIQ9kjTf884RXhOSicHQqiY3Fsmrk8nkvnytJQSDLmWTEXt+bft/Bx77yJ5Ikuf/WUd9P1gYgHrlc351/67f2rT9w6MTPLi9XXl2t2ZfZjmd4QYDvCgagIknICp5h6JOpZOxINhv/6hPf/eKXRUdXhKU+/8N89NFH5TABxa93zs+dP5j8nXd+/IaJ6YWX53KVl+SKpZ2lioVbs9B0me6OuLdlQzubB9rk3s6UFI+JuG/HdgS1VRMa+JrlMT1b4OKlOc4OzjA1mydApSWbpae7i7b2LPGYaOrUdeZiM1CQZVVUA4rK1Nwiy/kyO7dv5MU3XcWuHZvp7mwlEdPRhNflmiKy/qPrQrUWsLScZ/jSBEeOnubg4ZMUCiXW93VgGhpWrdYo/8X83ydYozdfVYIGwapXVXAF6q7JUl2bWg9zlUJz05DtWOd9e2GF4brCT8CxHCxLMOGqtZrwKazWqFar2JaF49p4noOEj6aCaehkUlHW9baxbXMX63ozmIZMrVYTpqmSxtFT08GDj57xZqaXVTMZozUdf3bL+q4/evyRr9wfVoBK3QHy37AWZMALgkC669W/8Atnz438aj5fu8ayw96RrnqGaaKbuqQoqlznf/iBjyLL6KaOoQnhUINXsCqBqj45CgIhda9Wa0Ehl/OLhbzke8jRWISOttQD11+97Q8+84n/dXT15vTvNqPn/x0k2CuD2Nl0XeW3/+CP158+dmnjUrHQNT0zGXR1dkqZdHIpnY4PffYfPjSmKlLVazyKvUr99/6f5QmBtPeNb5T3C2MEb9U4R37Tz/3a7gtDU3fm85VXL+dK15SqjmlbLooq0dka8zatz7JlQ1Za15OSk3GdwPewLBvX81FVYejh+hKLS6JvcH5olrHpPJajkGlppbu3i+7OLLGYMMWUGn54ErKious6ju+zuFSgVK4RiUZob2+lqyNLtiVDKpUgFjXRNOEaXLVsCoUScws5JqfmmZ6Zo1gsoWkqHdk06WQUx3ZwbFto+l0vbP75IdGJsDstNSYr9VO9bl1W57rXZcTC5VfwLMSitrFsm1pNTCJqNeE5aFki6MMLm5QyAaoio2syEVMlGjGIx3QScZNE3CQe00nGDGJRg2hUJxLRMDUR/eb7wkpMVRU03WR4LM8DB857pwcXFE0zaMvok73dre975rF/+rvwEJD37dvHj2qRrD5tDUPjptt++u7xidlfLBSqd1VqXtwJvRVlOUBRFVfVdTRNlRRFlWRZllRNE8pVVZXkVVJu3/cD1/MD27KDWqUWlKsVyapZCoFP1NSIRtRHB9a3f+DwE9+433G8euPS+zdsaD/xG8CqamBFO/ADmYvC6eRfsdMH0t69b5TDq0Ljz9J1lbe97d0bDj57+vbFfOmVhVLtlmLJzlSrFhIBLUnd39CX8TdvaJHX9aTkTCqCotAgH8mysC1HUihUHManCpwfmmN4bIliud43aKe7q41UKoFuGI3SWdBtNWRVwfMCapZDzbKp2aHV2Sonn5XuuSxiyU2dmGmgqpIoq20n5PiLaYUflpoB0pqunLhi+Li+F1qrOdiWhWU5wkC0UhXegbUaNasabnqO8PMPNRmmrhAxdWJRnUTcIBk3ScQN4jGTRMwkFtWIRgxMQ8XQRaqPIguNvQjmEKrEOg+kwXFQhI+hoqrMLNR4/NCof+j4ROC4kpJtiTrt2cRfv+V1L33fu971G4v8K8v9f+lVVTD34L/93r7+J49cfNncXO5ly8XCNa7j9TlhoEfo5bkyL5AF+01YW4UpRYEkCdKVjCKraLpM1FRzybj54Lq+7CcefeBzD7iuDyDt27dP+vc89X/CNoC15fuZM2ekubk56QCwB2hvbw927NgR3HvvvcGPcDcMH/Kj8updVlUk/vr9H23/ysNP71lcLrx2fr5wc6li9RZLVQLXIR5Tgv6elLdlQ1bauL5VbmtJSLomhSduuBkYBoqqU615TEzluTA8x8VLc8wvlVA0g47OTvr6usi2ZYnFY2ia6A1IodOOIsuhlyCNwIwXyHXC2CvfcQW7L/RGqJ/Utm1TsSyqFVF+VypVKtUq1WqVWqWKZVk4juAHEASoCmiqjGGoRA2deEwnFjNIxA0ScZNYVCceM4hFdCKmhmmo6LqCEkaWI4swWD9M3fHDRb3Sd1hxNWpUG/JK1zwIZbWFosXkbCE4dW7GP3V+lqotKal0irZM9Du7d3W/65+++Imj4kn8eE7HVRVBo4JUZBgbPxL99Xd+ctvC7PxVi8uVndWqtcWx3V7X9dt8goxtO5qqaIrj2uIqJTaCmq5pi5FoZCSVip1oTccfufn6yx7/kz9+54xXj8Xcu1f+d9vQ/iNsAP8vN557H31U5nl9g8ce/3rifR/4+k3jU4svX1ou3lUslLeXKhaeY2NGNLo7k+7WDR3Slo3tcnd7QopGVDxfJBkFgTgtFVnDsgNm5osMjsxzcXieuaUSkhqhrb2djq5OWlpTxGMxdENHDbkDDW1BQFgWCx6AbbvYli3IJZUKlXKFcrlKtVKhWhWL27ZtfM8hCHxUOcDQFSKGRjSqkYgaJOI6ybhJMmGQiEWJx8TC1nUFTVXE30EO5anhiV0nEnm+v9JIrDcHpdD+XF7RPdSTfTy/HpHuU7VcqjUnqNbcoFK1qda8oFiuBrlCjbmFAnMLBaVQrEkEMolknGxr8vi6vo73PfnIl7704yyLf8A7Ejy/76TIooF96NCR2Ne+diDz3JkTZldbd+ulkUtoqkZbe4crufbcr//6mxdvvOG6iuOuOdyVvXv3sv/HvPCbG8APvCqs7Pri/h4ob3rT2685f2nsJUu58isL+fKVZTvQbcvH0GQ6sjFv4/qWYMtAq9LXnZbiMQ3fc7BsL4w3VxEsM4nlgs3YVJ6xyRzzS1VKlk8QSA3WoKIojRGZkID6oQOyG/rx+yiyqFhMXSZqKMTrp3RMJx7ViUY0YqYantYSqiLIN0KqEDSs08UGsxKj7oejgRVXo5WFLXj+IsbadcVGZzketZpLreYG5aoTlKs25bIVlKtOUCjZlCs2laotVWuuVLM92XbqScYiyVcESIkmq6FLRE1lqrUl9WRfb+cXv3PfJ+8L7/k/1rL4h60gRbMZ4IWbwv99ze1R9u5tD/bv/7L/f+IoNDeAn5APeu/evfL+/ful1QQMXVP5qZ//zS2Dg+Mvm18ovrxcsV9ULNmJStVCwqMlbfjre1P+loFWeX1vRs6koyiyCPEUM3sNw9BBVrEdn0LZpVC0yBeqlKoOtuUKq+4AFEVCUxVMUyUimkVEDA3TUNA1RVimy6A2xgZ1h2QvDDIN9f/h/btOz60beyqK3PC6C3wpTPrxsWyPmuVSs9ygXHMoluwgX6wFhZIVFIs1iuUqlYotVWuOZNuebLkerlevnwQJSlIktLrHoKqgiZizsqYqy5oqL+uGvixL0lTU1BcjMfNiJhU7/K63vubknte9tug13Hl+iGbvT9D7sm/fPuleYO+ZM2vW1v79OwL4kV5jmxvA/5vNYE56ft/gvR/66+7773v6RQuLhVfn8uXb84Vyd6lcAd8jlTCC/p6Mt3VTh7x5Q4fckU2iqlJ4oofEmFA4VKcXyw0iejg2Cpt4QXj393wfz/UbBJ+6mYUkBWGUuByqyMKOf1iKO46DZbtUqw6Vqh1UqjalkhUUy1ZQKjtBoexQqdqUaw7VqivXbF+2XU9sXH6Yfx7GnCuKhKYoKIrwNtBUpaop8rKmKfO6piwYqjanaNKMrupjpiFPpNOZ5ZaUMd/b2zP/3ve+O2cYetVvOBC/sNkblsX+T9qC+U/3UjcfwY+2b/DAg19O/dlffO1Fc/OFexaW87cXirVNlaqD7wck4hEG+lrZsrGNgf5W2lqiQm0X0mG90O68wdRr6M1llFBcIklBQy3ph/dr13FFF98WOoqq5VKpukG54vilco1iyQ5KFYtyuUa5YkvVmq1YtovtBmGmF1B3L5YVVE1BlWUUTUZRpbKuKSVNkRcMXZ9VVGla09VZQ1GnzYgxEYtEZlpT8cX167uW3v66ly0P3HRDpc4/8H/w0g2bBXsk9sDe9vagueibG8B/vK5BEEhvfB7fQJbA8wPjp97yK9dfHJx++VKx+vJc3rqsVLYliUAyTZVsxqSjNU5bNkY2EyMRNzFNDV1TRRUghdJgz8eyRFpvWZzaFEo1ymWbQqVGuVKjUrGxbCcU2HihOEfQmiVZlPqarKDpCqoCsuTXDE0tynKwoCrKrKYr01HDmJV1edI0tGlT16baW5JzfX09y/fc85LiHbffVvTCJmDwL1zYa6Y573lP0Mg3a6K5Afwn7huwujFkGjo7rnrFn1y4tPguSQo8n0C1axae4xLgixm4qqKpohMvkoYINwChNxBy4QAvrA7kVS5EsiSy/GSkgMCXYlEtF4tFLuiaNh2JxWZVRZqMGvp0xNQn0pn49Ia+tqW9d744/6JX3J13PVdoBv4NCxvgRzyqbaK5Afzn2AyOHi2qg4PfsW57yc/dcvTMpQOO5/qZ1hbZsx1R+rsuvuvh1lV7/ipH3tBeTA69EeQwaqwe4CHLsnAckoXcdGlh3iPwlat3b3zL0we+8nnBBgx+0Kr8P5/YYmU3F/Z/UqjNR/DvezsI57s+IL367ttOnLowvFQuV1oCLxEY0UjdJm6FrLdasfe8Nbcmc7B++tf55pKM6ziB6wZKMm5Wb3vRVY8+9tCXJLhahbhQxe95/on9nrocKGwEHKj/v4lmBdDEjxiKLEle/9bb909OLb4+mUl4HZ2dquO41KP61hpT1t10xNx+pd8QbgzS2o9RUVTyuYKbz+WVdT3p7wyffvBuz/NfIJZqoonnl35N/Biwd+9e/CDgsss2fTyWiErFfFkiCGhJxUnFI6TjEZIxg3hEJ2ZoRHQFQ1MwNRVZksIx3CqrsHpOXSAcZ+xajUI+L0UimtSWjb3P83xgb/PBN9GsAH5ysE9W1T/xB3bcef/YRPHl0ZjhbtzQq8qhLdqKaYS0xnyiatuUq1bDflzUAMLNh1B2vDA769hOoG1an/3y+WPf/inPe/1/JAJNE80K4P8fcF1Puuvmy3+prTU6Vypb6sjYpOd6wkSywbkP7bXqDjurfWWC0Mq7Hnvm+x5Lc7NurVLVOlvNoff8/s//V8/zZdjvN592E80N4CcK9/r79u2TPvrRD0zt3rnuVS1pI5fPlZShwRGnVCoFihp29BsNPsEClJS6rlxYc8uhYMiynWB+dtGpVj01lTTHLtvV/fI3vvGNeWGH1ezaN/GDoTQfwY8X9Uj1r//TZyde9tK7Hl5eKtxaKFfbl5bzkm25LjJIioIiS1JdMivLMk495cdzA9t2g0K+7OWWC4osy0p3R/LI7bfufPVXP//Jwb179ypnznysefo30ewB/EQjNJzY95d/md7/2e/+6fxC8RfKFddw/QBVU9BVOVBlyZcVJUCScF1Pcmxbdl1H8jwJRVNJRI35vu6Wvzry5Fc/KEmS9e/pHddEcwNo4keMut+bLMPb3rFv29MHT755MVd6Ralc3eo4Xszz6g67EookzDckJSjFTONkd1f2G6+/7dp/fOe975wJv5v8Q7ngNtFEcwP4ifsMZMJ5vaFr/O5/29dz7PToOtt3e4uFYkyWZQxNL6QSkemdW7eNfvADvz9pO3V18l4lbPg17/xNNPEfuRoQjjc/7KaxR6URwtVEE80K4D/VZlD3Rlz986v8EZulfhNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRRBNNNNFEE0000UQTTTTRxI8Q/x+Anwtu4F+c4QAAAABJRU5ErkJggg==', uno: SVG_UNO, esp32: SVG_ESP, rpi: SVG_RPI, pico: SVG_PICO };  // assets/*.png (build.py가 넣음)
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

  /* ==========================================================
   * 3. 파이썬(MicroPython) 생성기
   *    구조: import → 도우미 함수 → 이벤트 함수 → 시작 코드 → while True: (이벤트 확인 + 무한반복)
   * ========================================================== */
  const PY = python.pythonGenerator;
  const PO = python.Order;
  PY.INDENT = '    ';
  PY.addReservedWords('display,button_a,button_b,accelerometer,compass,microphone,speaker,audio,Sound,SoundEvent,music,microbit,machine,' +
    'utime,time,radio,uart,i2c,pin_logo,Pin,ADC,PWM,sleep,running_time,temperature,set_volume,panic,reset,Image,math,random,' +
    'mq_w,mq_r,mq_adc,mq_init,mq_motor,mq_drive,mq_distance,mq_battery,mq_version,cam_begin,cam_update,cam_has,cam_drive');

  // 생성 중에 모으는 조각들
  //  pre: 시작 전 준비, start: 🚩 시작했을 때, polls: 이벤트 확인(_poll 함수 안), forever: 예전 방식 계속 실행
  const X = { pre: [], start: [], forever: [], polls: [], pollKeys: {}, radio: { 1: [], 2: [], 3: [] }, globals: [], n: 0, needInit: false, needPoll: false };

  const pyInitOrig = PY.init.bind(PY);
  PY.init = function (wsp) {
    pyInitOrig(wsp);
    // 변수 처음 값을 None 대신 0으로 (MicroPython에서 바로 더하기 가능)
    if (this.definitions_['variables']) this.definitions_['variables'] = this.definitions_['variables'].replace(/ = None/g, ' = 0');
    Object.assign(X, { pre: [], start: [], forever: [], polls: [], pollKeys: {}, radio: { 1: [], 2: [], 3: [] }, n: 0, needInit: false, needPoll: false, startForever: false });
    X.globals = Blockly.Variables.allUsedVarModels(wsp).map((v) => this.getVariableName(v.getId()));
  };
  const pyFinishOrig = PY.finish.bind(PY);
  PY.finish = function (code) {
    pyHeader();
    // 라디오 수신 이벤트 확인 (종류별로 나눠 실행)
    const rk = [1, 2, 3].filter((k) => X.radio[k].length);
    if (rk.length) {
      let p = '    _k = _radio_in()\n';
      rk.forEach((k, i) => {
        p += '    ' + (i ? 'elif' : 'if') + ' _k == ' + k + ':\n' + X.radio[k].map((f) => '        ' + f + '()\n').join('');
      });
      X.polls.unshift(p);
    }
    const pollBody = X.polls.join('');
    // 이벤트 확인 함수: 무한 반복·기다리기 중에도 버튼 등 이벤트가 실행되게 함
    if (pollBody || X.needPoll) {
      pyDef('zz_poll', '# check events (buttons, radio, timers ...)\n_PB = [False]\n\ndef _poll():\n    if _PB[0]:\n        return\n    _PB[0] = True\n    try:\n' +
        (pollBody ? PY.prefixLines(pollBody, '    ') : '        pass\n') + '    finally:\n        _PB[0] = False');
    }
    let main = '';
    if (X.needInit) main += 'mq_init()\n';
    main += X.pre.join('') + X.start.join('') + (code || '');
    if ((pollBody && !X.startForever) || X.forever.length) {
      main += 'while True:\n' + (pollBody ? '    _poll()\n' : '') + X.forever.join('') + '    ' + pySleep(X.forever.length ? '20' : '10');  // 메이크코드처럼 무한반복마다 잠깐 쉬기
    }
    let out = pyFinishOrig(main);
    // 카메라 신호선이 P0이면: 소리는 micro:bit V2 뒷면 스피커로만 (P0의 마퀸 부저는 끄고 카메라가 씀)
    if (isMicrobit() && /cam_begin\(pin0\)/.test(out)) out = pySpeakerOnly(out);
    return out;
  };

  // music.play / music.pitch / audio.play 에 pin=None 을 붙여 P0을 건드리지 않게 함
  function pySpeakerOnly(code) {
    const addPin = (src, head) => {
      let res = ''; let i = 0;
      for (;;) {
        const k = src.indexOf(head, i);
        if (k < 0) { res += src.slice(i); break; }
        let j = k + head.length; let depth = 1; let q = null;
        for (; j < src.length && depth > 0; j++) {
          const ch = src[j];
          if (q) { if (ch === '\\') j++; else if (ch === q) q = null; }
          else if (ch === '"' || ch === "'") q = ch;
          else if (ch === '(') depth++;
          else if (ch === ')') depth--;
        }
        const inner = src.slice(k + head.length, j - 1);
        res += src.slice(i, k) + head + inner + (/\bpin\s*=/.test(inner) ? '' : (inner.trim() ? ', ' : '') + 'pin=None') + ')';
        i = j;
      }
      return res;
    };
    let c = code;
    ['music.play(', 'music.pitch(', 'audio.play('].forEach((h) => { c = addPin(c, h); });
    c = c.replace(/music\.stop\(\)/g, '_mstop()');
    if (c.indexOf('_mstop()') >= 0) {
      const helper = '\n# 카메라 모드: 소리는 micro:bit 스피커로만 (P0은 카메라 신호선)\n' +
        'def _mstop():\n    try:\n        music.stop(None)\n    except Exception:\n        music.play(["r:1"], pin=None)\n';
      const m = c.match(/^(?:(?:import|from) [^\n]*\n)+/);
      c = m ? m[0] + helper + c.slice(m[0].length) : helper + c;
    }
    return '# 카메라 신호선 P0 사용 → 마퀸 부저 대신 micro:bit 뒷면 스피커로 소리를 냅니다 (부저 스위치 OFF)\n' + c;
  }

  const pyDef = (k, code) => { PY.definitions_[k] = code; };
  const pyVal = (b, name, order, dflt) => PY.valueToCode(b, name, order) || dflt;
  const pyInt = (s) => (isInt(s) ? String(s) : 'int(' + s + ')');
  const isRpi = () => S.device === 'rpi';
  const pySleep = (ms) => (isMicrobit() ? 'sleep(' + pyInt(ms) + ')\n' : isRpi() ? 'time.sleep(' + ms + ' / 1000)\n' : 'time.sleep_ms(' + pyInt(ms) + ')\n');
  const pyNow = () => (isMicrobit() ? 'running_time()' : isRpi() ? 'int(time.monotonic() * 1000)' : 'time.ticks_ms()');
  const pySince = (t) => (isMicrobit() ? 'running_time() - ' + t : isRpi() ? 'int(time.monotonic() * 1000) - ' + t : 'time.ticks_diff(time.ticks_ms(), ' + t + ')');
  const F = (b, k) => b.getFieldValue(k);
  function pyPoll(key, code) { if (!X.pollKeys[key]) { X.pollKeys[key] = 1; X.polls.push(code); } }

  function pyHeader() {
    if (isMicrobit()) pyDef('import_microbit', 'from microbit import *');
    else if (isRpi()) pyDef('import_time', 'import time');
    else { pyDef('import_machine', 'from machine import Pin, ADC, PWM'); pyDef('import_time', 'import time'); }
  }
  function pyHandler(base, block, gen) {
    const name = gen.nameDB_.getDistinctName(base, Blockly.Names.NameType.PROCEDURE);
    const body = gen.statementToCode(block, 'DO') || gen.INDENT + 'pass\n';
    const g = X.globals.length ? gen.INDENT + 'global ' + X.globals.join(', ') + '\n' : '';
    pyDef('%ev_' + name, 'def ' + name + '():\n' + g + body);
    return name;
  }
  function pyEdge() {
    // d: 처음 값 (없으면 지금 값으로 시작 → 시작하자마자 실행되지 않음)
    pyDef('fn_edge', '_eg = {}\n\ndef _edge(k, c, d=None):\n    p = _eg.get(k, c if d is None else d)\n    _eg[k] = c\n    return c and not p');
  }
  // 스크래치식 기다리기·반복 (기다리는 동안에도 이벤트 확인)
  function pyFlow() {
    X.needPoll = true;
    if (isMicrobit()) {
      pyDef('fn_flow', 'def _wait(s):\n    t = running_time() + int(s * 1000)\n    while True:\n        r = t - running_time()\n' +
        '        if r <= 0:\n            break\n        _poll()\n        sleep(min(r, 10))\n\ndef _yield():\n    _poll()\n    sleep(1)');
    } else if (isRpi()) {
      pyDef('fn_flow', 'def _wait(s):\n    t = time.monotonic() + s\n    while time.monotonic() < t:\n        _poll()\n        time.sleep(0.01)\n\n' +
        'def _yield():\n    _poll()\n    time.sleep(0.001)');
    } else {
      pyDef('fn_flow', 'def _wait(s):\n    t = time.ticks_add(time.ticks_ms(), int(s * 1000))\n    while True:\n        r = time.ticks_diff(t, time.ticks_ms())\n' +
        '        if r <= 0:\n            break\n        _poll()\n        time.sleep_ms(min(r, 10))\n\ndef _yield():\n    _poll()\n    time.sleep_ms(1)');
    }
  }
  function pyMicrobitPin(code) {
    if (isInt(code)) return 'pin' + parseInt(code, 10);
    pyDef('import_microbitmod', 'import microbit');
    pyDef('fn_pin', 'def _pin(n):\n    return getattr(microbit, "pin" + str(int(n)))');
    return '_pin(' + code + ')';
  }
  const P = (b) => 'pin' + F(b, 'PIN'); // 드롭다운 핀

  /* ---------- 시작 · 이벤트 ---------- */
  PY.forBlock['mk_program'] = function (block, gen) {
    const first = block.getInputTargetBlock('SETUP');
    if (first) X.start.push(gen.blockToCode(first) || '');
    const loop = gen.statementToCode(block, 'LOOP');
    X.forever.push(loop || gen.INDENT + 'pass\n');
    return '';
  };
  PY.forBlock['mk_on_start'] = function (block, gen) {
    const first = block.getInputTargetBlock('DO');
    if (first) X.start.push(gen.blockToCode(first) || '');
    // 맨 끝이 "무한 반복하기"면 그 안에서 이벤트를 확인하므로 아래쪽 확인 반복은 필요 없음
    let last = first;
    while (last && last.getNextBlock()) last = last.getNextBlock();
    if (last && last.type === 'sc_forever' && last.isEnabled()) X.startForever = true;
    return '';
  };
  PY.forBlock['mk_forever'] = function (block, gen) {
    const body = gen.statementToCode(block, 'DO');
    if (body) X.forever.push(body);
    else if (!X.forever.length) X.forever.push(gen.INDENT + 'pass\n');
    return '';
  };
  function pyEvery(block, gen, ms) {
    const fn = pyHandler('on_every', block, gen);
    const k = ++X.n;
    pyDef('fn_T', '_T = {}');
    X.pre.push('_T[' + k + '] = ' + pyNow() + '\n');
    X.polls.push('    if ' + pySince('_T[' + k + ']') + ' >= ' + ms + ':\n        _T[' + k + '] = ' + pyNow() + '\n        ' + fn + '()\n');
    return '';
  }
  PY.forBlock['ev_every'] = (block, gen) => pyEvery(block, gen, String(Math.max(1, parseInt(F(block, 'MS'), 10) || 1)));
  PY.forBlock['sc_every'] = (block, gen) => pyEvery(block, gen, String(Math.max(1, Math.round((parseFloat(F(block, 'SEC')) || 1) * 1000))));
  function pyMsg() {
    pyDef('fn_msg', '_MSG = {}\n\ndef _bc(m):\n    for f in _MSG.get(m, []):\n        f()');
  }
  PY.forBlock['sc_when_receive'] = function (block, gen) {
    pyMsg();
    const fn = pyHandler('on_message', block, gen);
    X.pre.push('_MSG.setdefault(' + PY.quote_(F(block, 'MSG')) + ', []).append(' + fn + ')\n');
    return '';
  };
  PY.forBlock['sc_broadcast'] = function (b) { pyMsg(); return '_bc(' + PY.quote_(F(b, 'MSG')) + ')\n'; };
  PY.forBlock['ev_button'] = function (block, gen) {
    const k = F(block, 'BTN');
    const fn = pyHandler('on_button_' + k.toLowerCase(), block, gen);
    let cond;
    if (k === 'AB') { pyEdge(); cond = '_edge("ab", button_a.is_pressed() and button_b.is_pressed())'; }
    else cond = 'button_' + k.toLowerCase() + '.was_pressed()';
    X.polls.push('    if ' + cond + ':\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_gesture'] = function (block, gen) {
    const fn = pyHandler('on_gesture', block, gen);
    X.polls.push('    if accelerometer.was_gesture("' + F(block, 'G') + '"):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_pin'] = function (block, gen) {
    pyEdge();
    const p = F(block, 'PIN');
    const down = F(block, 'E') === 'D';
    const fn = pyHandler('on_pin' + p + (down ? '_pressed' : '_released'), block, gen);
    X.polls.push('    if _edge("p' + p + (down ? 'd' : 'u') + '", ' + (down ? '' : 'not ') + 'pin' + p + '.is_touched()):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_logo'] = function (block, gen) {
    pyEdge();
    const down = F(block, 'E') === 'D';
    const fn = pyHandler('on_logo' + (down ? '_pressed' : '_released'), block, gen);
    X.polls.push('    if _edge("logo' + (down ? 'd' : 'u') + '", ' + (down ? '' : 'not ') + 'pin_logo.is_touched()):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_sound'] = function (block, gen) {
    const fn = pyHandler('on_sound_' + F(block, 'E').toLowerCase(), block, gen);
    X.polls.push('    if microphone.was_event(SoundEvent.' + F(block, 'E') + '):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_line4'] = function (block, gen) {
    pyEdge();
    const p = F(block, 'S');
    const v = F(block, 'V');
    const fn = pyHandler('on_line' + p + '_' + v, block, gen);
    X.polls.push('    if _edge("l' + p + '_' + v + '", pin' + p + '.read_digital() == ' + v + '):\n        ' + fn + '()\n');
    return '';
  };
  ['ev_radio_num', 'ev_radio_value', 'ev_radio_str'].forEach((t, i) => {
    PY.forBlock[t] = function (block, gen) {
      pyRadio();
      X.radio[i + 1].push(pyHandler('on_radio_' + ['number', 'value', 'string'][i], block, gen));
      return '';
    };
  });
  PY.forBlock['ev_serial'] = function (block, gen) {
    pySerial();
    const fn = pyHandler('on_serial', block, gen);
    X.polls.push('    if _ser_in("' + F(block, 'D') + '"):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_event'] = function (block, gen) {
    pyEvent();
    const fn = pyHandler('on_event', block, gen);
    X.pre.push('_evh[(' + Number(F(block, 'SRC')) + ', ' + Number(F(block, 'V')) + ')] = ' + fn + '\n');
    return '';
  };

  /* ---------- 공용 블록 ---------- */
  PY.forBlock['math_change'] = function (b, gen) {
    return gen.getVariableName(F(b, 'VAR')) + ' += ' + (gen.valueToCode(b, 'DELTA', PO.ADDITIVE) || '0') + '\n';
  };
  PY.forBlock['mk_wait'] = (b) => pySleep(pyVal(b, 'MS', PO.NONE, '0'));
  PY.forBlock['mk_wait_until'] = (b) => 'while not ' + pyVal(b, 'C', PO.LOGICAL_NOT, 'False') + ':\n    ' + pySleep('20');
  PY.forBlock['mk_print'] = (b) => 'print(' + pyVal(b, 'TXT', PO.NONE, "''") + ')\n';
  PY.forBlock['mk_map'] = function (b) {
    pyDef('fn_map', 'def _map(v, a, b, c, d):\n    return (v - a) * (d - c) / (b - a) + c');
    return ['_map(' + ['V', 'A', 'B', 'C', 'D'].map((k) => pyVal(b, k, PO.NONE, '0')).join(', ') + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['mk_minmax'] = (b) => [F(b, 'OP') + '(' + pyVal(b, 'A', PO.NONE, '0') + ', ' + pyVal(b, 'B', PO.NONE, '0') + ')', PO.FUNCTION_CALL];
  PY.forBlock['mk_constrain'] = (b) => ['min(max(' + pyVal(b, 'V', PO.NONE, '0') + ', ' + pyVal(b, 'A', PO.NONE, '0') + '), ' +
    pyVal(b, 'B', PO.NONE, '0') + ')', PO.FUNCTION_CALL];
  PY.forBlock['mk_random_bool'] = function () { pyDef('import_random', 'import random'); return ['(random.getrandbits(1) == 1)', PO.ATOMIC]; };
  PY.forBlock['mk_angle'] = function (b) {
    pyDef('import_math', 'import math');
    const v = pyVal(b, 'V', PO.MULTIPLICATIVE, '0');
    return [F(b, 'OP') === 'rad' ? v + ' * math.pi / 180' : v + ' * 180 / math.pi', PO.MULTIPLICATIVE];
  };
  PY.forBlock['mk_int_div'] = (b) => ['int(' + pyVal(b, 'A', PO.MULTIPLICATIVE, '0') + ' // ' + pyVal(b, 'B', PO.MULTIPLICATIVE, '1') + ')', PO.FUNCTION_CALL];
  function pyNum() {
    pyDef('fn_num', 'def _num(s):\n    try:\n        f = float(s)\n        return int(f) if f == int(f) else f\n    except Exception:\n        return 0');
  }
  PY.forBlock['mk_parse_num'] = function (b) { pyNum(); return ['_num(' + pyVal(b, 'S', PO.NONE, "''") + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['mk_to_text'] = (b) => ['str(' + pyVal(b, 'V', PO.NONE, "''") + ')', PO.FUNCTION_CALL];
  PY.forBlock['mk_case'] = (b) => ['str(' + pyVal(b, 'S', PO.NONE, "''") + ').' + F(b, 'OP') + '()', PO.FUNCTION_CALL];
  PY.forBlock['mk_compare_text'] = function (b) {
    pyDef('fn_cmp', 'def _cmp(a, b):\n    a = str(a)\n    b = str(b)\n    return (a > b) - (a < b)');
    return ['_cmp(' + pyVal(b, 'A', PO.NONE, "''") + ', ' + pyVal(b, 'B', PO.NONE, "''") + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['mk_char_code'] = (b) => (F(b, 'OP') === 'ord'
    ? ['ord(str(' + pyVal(b, 'V', PO.NONE, "' '") + ')[0])', PO.FUNCTION_CALL]
    : ['chr(int(' + pyVal(b, 'V', PO.NONE, '32') + '))', PO.FUNCTION_CALL]);
  PY.forBlock['mk_split'] = (b) => ['str(' + pyVal(b, 'S', PO.NONE, "''") + ').split(' + pyVal(b, 'D', PO.NONE, "','") + ')', PO.FUNCTION_CALL];

  // 핀 (숫자 입력형: ESP32·우노·micro:bit 공용)
  PY.forBlock['mk_digital_write'] = function (b) {
    const pin = pyVal(b, 'PIN', PO.NONE, '0');
    const v = F(b, 'VAL');
    if (isMicrobit()) return pyMicrobitPin(pin) + '.write_digital(' + v + ')\n';
    if (isRpi()) { pyRpiDev(); return '_dev("out", ' + pin + ').value = ' + v + '\n'; }
    pyDef('fn_dw', 'def _dw(p, v):\n    Pin(int(p), Pin.OUT).value(1 if v else 0)');
    return '_dw(' + pin + ', ' + v + ')\n';
  };
  PY.forBlock['mk_digital_read'] = function (b) {
    const pin = pyVal(b, 'PIN', PO.NONE, '0');
    if (isMicrobit()) return [pyMicrobitPin(pin) + '.read_digital()', PO.FUNCTION_CALL];
    if (isRpi()) { pyRpiDev(); return ['int(_dev("in", ' + pin + ').value)', PO.FUNCTION_CALL]; }
    pyDef('fn_dr', 'def _dr(p):\n    return Pin(int(p), Pin.IN).value()');
    return ['_dr(' + pin + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['mk_analog_read'] = function (b) {
    const pin = pyVal(b, 'PIN', PO.NONE, '0');
    if (isMicrobit()) return [pyMicrobitPin(pin) + '.read_analog()', PO.FUNCTION_CALL];
    if (isRpi()) return ['0  # 라즈베리 파이 4/5에는 아날로그 입력이 없습니다 (ADC 모듈 필요)', PO.ATOMIC];
    if (S.device === 'pico') pyDef('fn_ar', 'def _ar(p):\n    return ADC(Pin(int(p))).read_u16() >> 6');
    else pyDef('fn_ar', 'def _ar(p):\n    a = ADC(Pin(int(p)))\n    a.atten(ADC.ATTN_11DB)\n    return a.read()');
    return ['_ar(' + pin + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['mk_pwm_write'] = function (b) {
    const pin = pyVal(b, 'PIN', PO.NONE, '0');
    const v = pyVal(b, 'V', PO.NONE, '0');
    if (isMicrobit()) {
      pyDef('fn_pwm', 'def _pwm(pin, v):\n    pin.write_analog(int(max(0, min(255, v)) * 1023 / 255))');
      return '_pwm(' + pyMicrobitPin(pin) + ', ' + v + ')\n';
    }
    if (isRpi()) { pyRpiDev(); return '_dev("pwm", ' + pin + ').value = max(0, min(255, ' + v + ')) / 255\n'; }
    pyDef('fn_pwm', '_pwms = {}\n\ndef _pwm(p, v):\n    p = int(p)\n    if p not in _pwms:\n        _pwms[p] = PWM(Pin(p), freq=1000)\n' +
      '    _pwms[p].duty_u16(int(max(0, min(255, v)) * 257))');
    return '_pwm(' + pin + ', ' + v + ')\n';
  };
  function pyServoMb() {
    pyDef('fn_servo', 'def _servo(pin, a):\n    pin.set_analog_period(20)\n    pin.write_analog(int(26 + max(0, min(180, a)) * 102 / 180))');
  }
  PY.forBlock['mk_servo'] = function (b) {
    const pin = String(F(b, 'PIN'));
    const a = pyVal(b, 'A', PO.NONE, '90');
    if (isMicrobit()) { pyServoMb(); return '_servo(' + pyMicrobitPin(pin) + ', ' + a + ')\n'; }
    if (isRpi()) { pyRpiDev(); return '_dev("servo", ' + pin + ').angle = max(0, min(180, ' + a + ')) - 90\n'; }
    pyDef('fn_servo', '_servos = {}\n\ndef _servo(p, a):\n    if p not in _servos:\n        _servos[p] = PWM(Pin(p), freq=50)\n' +
      '    us = 500 + max(0, min(180, a)) * 2000 / 180\n    _servos[p].duty_u16(int(us * 65535 / 20000))');
    return '_servo(' + pin + ', ' + a + ')\n';
  };

  /* ---------- 기본 ---------- */
  function pyShow() {
    pyDef('fn_show', 'def _show(v):\n    if isinstance(v, float) and v == int(v):\n        v = int(v)\n    s = str(v)\n' +
      '    if len(s) == 1:\n        display.show(s)\n    else:\n        display.scroll(s)');
  }
  const ledImage = (b) => 'Image("' + [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => (F(b, 'L' + r + c) === 'TRUE' ? '9' : '0')).join('')).join(':') + '")';
  PY.forBlock['mb_show_number'] = function (b) { pyShow(); return '_show(' + pyVal(b, 'N', PO.NONE, '0') + ')\n'; };
  PY.forBlock['mb_show_leds'] = (b) => 'display.show(' + ledImage(b) + ')\n';
  PY.forBlock['mb_icon'] = (b) => 'display.show(Image.' + F(b, 'ICON') + ')\n';
  PY.forBlock['mb_show'] = function (b) { pyShow(); return '_show(' + pyVal(b, 'TXT', PO.NONE, "''") + ')\n'; };
  PY.forBlock['mb_clear'] = () => 'display.clear()\n';
  PY.forBlock['mb_arrow'] = (b) => 'display.show(Image.' + F(b, 'A') + ')\n';

  /* ---------- 입력 ---------- */
  PY.forBlock['mb_button'] = function (b) {
    const k = F(b, 'BTN');
    if (k === 'AB') return ['(button_a.is_pressed() and button_b.is_pressed())', PO.ATOMIC];
    return ['button_' + k.toLowerCase() + '.is_pressed()', PO.FUNCTION_CALL];
  };
  PY.forBlock['mb_sensor'] = function (b) {
    const m = { temp: 'temperature()', light: 'display.read_light_level()', ax: 'accelerometer.get_x()',
      ay: 'accelerometer.get_y()', az: 'accelerometer.get_z()', sound: 'microphone.sound_level()' };
    return [m[F(b, 'S')], PO.FUNCTION_CALL];
  };
  PY.forBlock['in_gesture_now'] = (b) => ['accelerometer.is_gesture("' + F(b, 'G') + '")', PO.FUNCTION_CALL];
  PY.forBlock['in_pin_touched'] = (b) => [P(b) + '.is_touched()', PO.FUNCTION_CALL];
  PY.forBlock['in_logo_touched'] = () => ['pin_logo.is_touched()', PO.FUNCTION_CALL];
  PY.forBlock['in_accel'] = function (b) {
    const a = F(b, 'A');
    if (a !== 's') return ['accelerometer.get_' + a + '()', PO.FUNCTION_CALL];
    pyDef('fn_accel_s', 'def _accel_s():\n    x, y, z = accelerometer.get_values()\n    return int((x * x + y * y + z * z) ** 0.5)');
    return ['_accel_s()', PO.FUNCTION_CALL];
  };
  PY.forBlock['in_light'] = () => ['display.read_light_level()', PO.FUNCTION_CALL];
  PY.forBlock['in_compass'] = () => ['compass.heading()', PO.FUNCTION_CALL];
  PY.forBlock['in_temp'] = () => ['temperature()', PO.FUNCTION_CALL];
  PY.forBlock['in_sound'] = () => ['microphone.sound_level()', PO.FUNCTION_CALL];
  PY.forBlock['in_calibrate'] = () => 'compass.calibrate()\n';
  PY.forBlock['in_magnetic'] = function (b) {
    const a = F(b, 'A');
    const f = a === 's' ? 'compass.get_field_strength()' : 'compass.get_' + a + '()';
    return ['round(' + f + ' / 1000)', PO.FUNCTION_CALL];
  };
  PY.forBlock['in_rotation'] = function (b) {
    pyDef('import_math', 'import math');
    pyDef('fn_rot', 'def _rot(k):\n    x, y, z = accelerometer.get_values()\n    if k == "pitch":\n' +
      '        return round(math.atan2(y, -z) * 180 / math.pi)\n    return round(math.atan2(x, -z) * 180 / math.pi)');
    return ['_rot("' + F(b, 'R') + '")', PO.FUNCTION_CALL];
  };
  PY.forBlock['in_time'] = function (b) {
    if (F(b, 'U') === 'ms') return ['running_time()', PO.FUNCTION_CALL];
    pyDef('import_utime', 'import utime');
    return ['utime.ticks_us()', PO.FUNCTION_CALL];
  };
  PY.forBlock['in_accel_range'] = (b) => 'accelerometer.set_range(' + F(b, 'R') + ')\n';
  PY.forBlock['in_sound_threshold'] = (b) => 'microphone.set_threshold(SoundEvent.' + F(b, 'E') + ', ' + pyInt(pyVal(b, 'V', PO.NONE, '128')) + ')\n';

  /* ---------- 음악 ---------- */
  function pyMusic() {
    pyDef('import_music', 'import music');
    pyDef('fn_music', '_mu = {"tempo": 120, "vol": 128}\n\ndef _beat(b):\n    return int(60000 / _mu["tempo"] * b)\n\n' +
      'def _tempo(v, add):\n    _mu["tempo"] = max(4, int(_mu["tempo"] + v if add else v))\n\n' +
      'def _setvol(v):\n    _mu["vol"] = max(0, min(255, int(v)))\n    set_volume(_mu["vol"])');
  }
  PY.forBlock['mu_melody'] = function (b) {
    pyMusic();
    const w = F(b, 'W');
    return 'music.play(music.' + F(b, 'M') + (w === 'wait' ? '' : w === 'bg' ? ', wait=False' : ', wait=False, loop=True') + ')\n';
  };
  PY.forBlock['mu_sound'] = (b) => 'audio.play(Sound.' + F(b, 'S') + (F(b, 'W') === 'wait' ? '' : ', wait=False') + ')\n';
  PY.forBlock['mu_note'] = function (b) { pyMusic(); return 'music.pitch(' + pyInt(pyVal(b, 'F', PO.NONE, '262')) + ', _beat(' + F(b, 'B') + '))\n'; };
  PY.forBlock['mu_ring'] = function (b) { pyMusic(); return 'music.pitch(' + pyInt(pyVal(b, 'F', PO.NONE, '262')) + ', -1, wait=False)\n'; };
  PY.forBlock['mu_rest'] = function (b) { pyMusic(); return 'sleep(_beat(' + F(b, 'B') + '))\n'; };
  PY.forBlock['mu_tone_ms'] = function (b) {
    pyMusic();
    return 'music.pitch(' + pyInt(pyVal(b, 'F', PO.NONE, '440')) + ', ' + pyInt(pyVal(b, 'MS', PO.NONE, '500')) + ')\n';
  };
  PY.forBlock['mu_note_value'] = (b) => [F(b, 'N'), PO.ATOMIC];
  PY.forBlock['mu_beat'] = function (b) { pyMusic(); return ['_beat(' + F(b, 'B') + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['mu_stop'] = function () { pyMusic(); return 'music.stop()\naudio.stop()\n'; };
  PY.forBlock['mu_volume_set'] = function (b) { pyMusic(); return '_setvol(' + pyVal(b, 'V', PO.NONE, '128') + ')\n'; };
  PY.forBlock['mu_volume'] = function () { pyMusic(); return ['_mu["vol"]', PO.MEMBER]; };
  PY.forBlock['mu_tempo_change'] = function (b) { pyMusic(); return '_tempo(' + pyVal(b, 'V', PO.NONE, '0') + ', True)\n'; };
  PY.forBlock['mu_tempo_set'] = function (b) { pyMusic(); return '_tempo(' + pyVal(b, 'V', PO.NONE, '120') + ', False)\n'; };
  PY.forBlock['mu_tempo'] = function () { pyMusic(); return ['_mu["tempo"]', PO.MEMBER]; };
  PY.forBlock['mu_is_playing'] = () => ['audio.is_playing()', PO.FUNCTION_CALL];
  PY.forBlock['mu_speaker'] = (b) => 'speaker.' + F(b, 'S') + '()\n';

  /* ---------- LED ---------- */
  function pyLed() {
    pyDef('fn_led', '_led = {"b": 255}\n\ndef _lb():\n    return _led["b"] * 9 // 255\n\n' +
      'def _toggle(x, y):\n    display.set_pixel(x, y, 0 if display.get_pixel(x, y) else max(1, _lb()))\n\n' +
      'def _led_set(v):\n    _led["b"] = max(0, min(255, int(v)))');
  }
  const xy = (b) => pyInt(pyVal(b, 'X', PO.NONE, '0')) + ', ' + pyInt(pyVal(b, 'Y', PO.NONE, '0'));
  PY.forBlock['led_plot'] = function (b) { pyLed(); return 'display.set_pixel(' + xy(b) + ', _lb())\n'; };
  PY.forBlock['led_unplot'] = (b) => 'display.set_pixel(' + xy(b) + ', 0)\n';
  PY.forBlock['led_toggle'] = function (b) { pyLed(); return '_toggle(' + xy(b) + ')\n'; };
  PY.forBlock['led_point'] = (b) => ['(display.get_pixel(' + xy(b) + ') > 0)', PO.ATOMIC];
  PY.forBlock['led_plot_bright'] = (b) => 'display.set_pixel(' + xy(b) + ', max(0, min(9, ' + pyInt(pyVal(b, 'B', PO.NONE, '255')) + ' * 9 // 255)))\n';
  PY.forBlock['led_bar'] = function (b) {
    pyDef('fn_bar', 'def _bar(v, hi):\n    n = 0 if hi <= 0 else int(abs(v) * 25 / hi + 0.5)\n    for i in range(25):\n' +
      '        display.set_pixel(i % 5, 4 - i // 5, 9 if i < n else 0)');
    return '_bar(' + pyVal(b, 'V', PO.NONE, '0') + ', ' + pyVal(b, 'MAX', PO.NONE, '1023') + ')\n';
  };
  PY.forBlock['led_bright_set'] = function (b) { pyLed(); return '_led_set(' + pyVal(b, 'V', PO.NONE, '255') + ')\n'; };
  PY.forBlock['led_bright'] = function () { pyLed(); return ['_led["b"]', PO.MEMBER]; };
  PY.forBlock['led_enable'] = (b) => 'display.' + F(b, 'S') + '()\n';
  PY.forBlock['mb_plot'] = (b) => 'display.set_pixel(' + xy(b) + ', ' + F(b, 'B') + ')\n';

  /* ---------- 라디오 ---------- */
  function pyRadio() {
    pyNum();
    pyDef('import_radio', 'import radio\nradio.on()');
    pyDef('fn_radio', '_rx = {"num": 0, "str": "", "name": "", "rssi": 0}\n\n' +
      'def _radio_in():\n    f = radio.receive_full()\n    if not f:\n        return 0\n' +
      '    try:\n        m = str(f[0][3:], "utf-8")\n    except Exception:\n        return 0\n' +
      '    _rx["rssi"] = f[1]\n    k = m[:2]\n    v = m[2:]\n' +
      '    if k == "N:":\n        _rx["num"] = _num(v)\n        return 1\n' +
      '    if k == "V:" and "=" in v:\n        i = v.find("=")\n        _rx["name"] = v[:i]\n        _rx["num"] = _num(v[i + 1:])\n        return 2\n' +
      '    _rx["str"] = v if k == "S:" else m\n    return 3');
  }
  PY.forBlock['rd_group'] = function (b) { pyRadio(); return 'radio.config(group=' + pyInt(pyVal(b, 'G', PO.NONE, '1')) + ')\n'; };
  PY.forBlock['rd_power'] = function (b) { pyRadio(); return 'radio.config(power=' + pyInt(pyVal(b, 'P', PO.NONE, '7')) + ')\n'; };
  PY.forBlock['rd_send_num'] = function (b) { pyRadio(); return 'radio.send("N:" + str(' + pyVal(b, 'N', PO.NONE, '0') + '))\n'; };
  PY.forBlock['rd_send_value'] = function (b) {
    pyRadio();
    return 'radio.send("V:" + str(' + pyVal(b, 'K', PO.NONE, '""') + ') + "=" + str(' + pyVal(b, 'N', PO.NONE, '0') + '))\n';
  };
  PY.forBlock['rd_send_str'] = function (b) { pyRadio(); return 'radio.send("S:" + str(' + pyVal(b, 'S', PO.NONE, '""') + '))\n'; };
  PY.forBlock['rd_recv'] = function (b) { pyRadio(); return ['_rx["' + F(b, 'K') + '"]', PO.MEMBER]; };
  PY.forBlock['rd_off'] = function (b) { pyRadio(); return 'radio.' + F(b, 'S') + '()\n'; };

  /* ---------- 게임 (LED 한 칸 스프라이트) ---------- */
  function pyGame() {
    pyDef('fn_game',
      '_gm = {"score": 0, "life": 3, "over": False, "end": 0, "sp": []}\n' +
      '_DIRS = ((0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1))\n\n' +
      'def _gm_draw():\n    if _gm["over"]:\n        return\n    display.clear()\n    for s in _gm["sp"]:\n' +
      '        display.set_pixel(s.x, s.y, s.b * 9 // 255)\n\n' +
      'class _Spr:\n' +
      '    def __init__(self, x, y):\n        self.x = min(4, max(0, int(x)))\n        self.y = min(4, max(0, int(y)))\n' +
      '        self.d = 90\n        self.b = 255\n        _gm["sp"].append(self)\n        _gm_draw()\n\n' +
      '    def dxy(self):\n        return _DIRS[int(round(self.d / 45)) % 8]\n\n' +
      '    def move(self, n):\n        dx, dy = self.dxy()\n        self.x = min(4, max(0, self.x + dx * int(n)))\n' +
      '        self.y = min(4, max(0, self.y + dy * int(n)))\n        _gm_draw()\n\n' +
      '    def turn(self, a):\n        self.d = int(self.d + a) % 360\n\n' +
      '    def get(self, k):\n        return {"x": self.x, "y": self.y, "d": self.d, "b": self.b}[k]\n\n' +
      '    def put(self, k, v):\n        v = int(v)\n        if k == "x":\n            self.x = min(4, max(0, v))\n' +
      '        elif k == "y":\n            self.y = min(4, max(0, v))\n        elif k == "d":\n            self.d = v % 360\n' +
      '        else:\n            self.b = min(255, max(0, v))\n        _gm_draw()\n\n' +
      '    def touching(self, o):\n        return (o is not self and self in _gm["sp"] and o in _gm["sp"]\n' +
      '                and self.x == o.x and self.y == o.y)\n\n' +
      '    def edge(self):\n        return self.x in (0, 4) or self.y in (0, 4)\n\n' +
      '    def bounce(self):\n        dx, dy = self.dxy()\n        if (self.x == 0 and dx < 0) or (self.x == 4 and dx > 0):\n            dx = -dx\n' +
      '        if (self.y == 0 and dy < 0) or (self.y == 4 and dy > 0):\n            dy = -dy\n' +
      '        self.d = _DIRS.index((dx, dy)) * 45\n        _gm_draw()\n\n' +
      '    def delete(self):\n        if self in _gm["sp"]:\n            _gm["sp"].remove(self)\n        _gm_draw()\n\n' +
      'def _gm_over():\n    _gm["over"] = True\n    display.show(Image.SAD)\n    sleep(1000)\n    while True:\n' +
      '        display.scroll("GAME OVER SCORE " + str(_gm["score"]))\n\n' +
      'def _gm_score(v, add):\n    _gm["score"] = _gm["score"] + v if add else v\n\n' +
      'def _gm_life(v, add):\n    _gm["life"] = _gm["life"] + v if add else v\n    if _gm["life"] <= 0:\n        _gm_over()\n\n' +
      'def _gm_tick():\n    if _gm["end"] and running_time() > _gm["end"]:\n        _gm["end"] = 0\n        _gm_over()');
  }
  const spr = (b, k) => pyVal(b, k || 'S', PO.MEMBER, 'None');
  PY.forBlock['gm_create'] = function (b) { pyGame(); return ['_Spr(' + pyVal(b, 'X', PO.NONE, '2') + ', ' + pyVal(b, 'Y', PO.NONE, '2') + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['gm_move'] = function (b) { pyGame(); return spr(b) + '.move(' + pyVal(b, 'N', PO.NONE, '1') + ')\n'; };
  PY.forBlock['gm_turn'] = function (b) {
    pyGame();
    return spr(b) + '.turn(' + (F(b, 'D') === 'L' ? '-' : '') + '(' + pyVal(b, 'A', PO.NONE, '45') + '))\n';
  };
  PY.forBlock['gm_change'] = function (b) {
    pyGame();
    const s = spr(b);
    return s + '.put("' + F(b, 'P') + '", ' + s + '.get("' + F(b, 'P') + '") + ' + pyVal(b, 'V', PO.ADDITIVE, '1') + ')\n';
  };
  PY.forBlock['gm_set'] = function (b) { pyGame(); return spr(b) + '.put("' + F(b, 'P') + '", ' + pyVal(b, 'V', PO.NONE, '0') + ')\n'; };
  PY.forBlock['gm_get'] = function (b) { pyGame(); return [spr(b) + '.get("' + F(b, 'P') + '")', PO.FUNCTION_CALL]; };
  PY.forBlock['gm_touching'] = function (b) { pyGame(); return [spr(b) + '.touching(' + pyVal(b, 'O', PO.NONE, 'None') + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['gm_on_edge'] = function (b) { pyGame(); return [spr(b) + '.edge()', PO.FUNCTION_CALL]; };
  PY.forBlock['gm_bounce'] = function (b) { pyGame(); return spr(b) + '.bounce()\n'; };
  PY.forBlock['gm_delete'] = function (b) { pyGame(); return spr(b) + '.delete()\n'; };
  PY.forBlock['gm_score_change'] = function (b) { pyGame(); return '_gm_score(' + pyVal(b, 'V', PO.NONE, '1') + ', True)\n'; };
  PY.forBlock['gm_score_set'] = function (b) { pyGame(); return '_gm_score(' + pyVal(b, 'V', PO.NONE, '0') + ', False)\n'; };
  PY.forBlock['gm_score'] = function () { pyGame(); return ['_gm["score"]', PO.MEMBER]; };
  PY.forBlock['gm_life_set'] = function (b) { pyGame(); return '_gm_life(' + pyVal(b, 'V', PO.NONE, '3') + ', False)\n'; };
  PY.forBlock['gm_life_change'] = function (b) { pyGame(); return '_gm_life(' + pyVal(b, 'V', PO.NONE, '-1') + ', True)\n'; };
  PY.forBlock['gm_countdown'] = function (b) {
    pyGame();
    pyPoll('gm', '    _gm_tick()\n');
    return '_gm["end"] = running_time() + ' + pyInt(pyVal(b, 'MS', PO.NONE, '10000')) + '\n';
  };
  PY.forBlock['gm_over'] = function () { pyGame(); return '_gm_over()\n'; };
  PY.forBlock['gm_is_over'] = function () { pyGame(); return ['_gm["over"]', PO.MEMBER]; };

  /* ---------- 이미지 ---------- */
  PY.forBlock['im_create'] = (b) => [ledImage(b), PO.FUNCTION_CALL];
  PY.forBlock['im_icon'] = (b) => ['Image.' + F(b, 'ICON'), PO.MEMBER];
  PY.forBlock['im_arrow'] = (b) => ['Image.' + F(b, 'A'), PO.MEMBER];
  PY.forBlock['im_show'] = (b) => 'display.show(' + pyVal(b, 'I', PO.MEMBER, 'Image()') + '.shift_left(' + pyInt(pyVal(b, 'X', PO.NONE, '0')) + '))\n';
  PY.forBlock['im_scroll'] = function (b) {
    pyDef('fn_im_scroll', 'def _im_scroll(img, ms):\n    for i in range(-5, img.width() + 1):\n        display.show(img.shift_left(i))\n        sleep(ms)');
    return '_im_scroll(' + pyVal(b, 'I', PO.NONE, 'Image()') + ', ' + pyInt(pyVal(b, 'MS', PO.NONE, '200')) + ')\n';
  };

  /* ---------- 핀 (micro:bit 드롭다운) ---------- */
  PY.forBlock['pn_dw'] = (b) => P(b) + '.write_digital(' + pyInt(pyVal(b, 'V', PO.NONE, '0')) + ')\n';
  PY.forBlock['pn_dr'] = (b) => [P(b) + '.read_digital()', PO.FUNCTION_CALL];
  PY.forBlock['pn_aw'] = (b) => P(b) + '.write_analog(' + pyInt(pyVal(b, 'V', PO.NONE, '0')) + ')\n';
  PY.forBlock['pn_ar'] = (b) => [P(b) + '.read_analog()', PO.FUNCTION_CALL];
  PY.forBlock['pn_period'] = (b) => P(b) + '.set_analog_period_microseconds(' + pyInt(pyVal(b, 'US', PO.NONE, '20000')) + ')\n';
  PY.forBlock['pn_pulse'] = function (b) {
    pyDef('import_machine_mb', 'import machine');
    return ['machine.time_pulse_us(' + P(b) + ', ' + F(b, 'V') + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['pn_servo'] = function (b) { pyServoMb(); return '_servo(' + P(b) + ', ' + pyVal(b, 'A', PO.NONE, '90') + ')\n'; };
  PY.forBlock['pn_servo_pulse'] = function (b) {
    pyDef('fn_servo_us', 'def _servo_us(pin, us):\n    pin.set_analog_period(20)\n    pin.write_analog(int(us * 1023 / 20000))');
    return '_servo_us(' + P(b) + ', ' + pyVal(b, 'US', PO.NONE, '1500') + ')\n';
  };
  PY.forBlock['pn_pull'] = (b) => P(b) + '.set_pull(' + P(b) + '.' + F(b, 'P') + ')\n';

  /* ---------- 시리얼 ---------- */
  function pySerial() {
    pyDef('fn_serial', '_ser = {"buf": "", "data": ""}\n\n' +
      'def _ser_in(d):\n    n = uart.any()\n    if n:\n        b = uart.read(n)\n        if b:\n            try:\n' +
      '                _ser["buf"] += str(b, "utf-8")\n            except Exception:\n                pass\n' +
      '    i = _ser["buf"].find(d)\n    if i < 0:\n        if len(_ser["buf"]) > 200:\n            _ser["buf"] = ""\n        return False\n' +
      '    _ser["data"] = _ser["buf"][:i].strip("\\r")\n    _ser["buf"] = _ser["buf"][i + len(d):]\n    return True');
  }
  PY.forBlock['sr_line'] = (b) => 'print(' + pyVal(b, 'S', PO.NONE, "''") + ')\n';
  PY.forBlock['sr_num'] = (b) => 'print(' + pyVal(b, 'N', PO.NONE, '0') + ')\n';
  PY.forBlock['sr_value'] = (b) => 'print(str(' + pyVal(b, 'K', PO.NONE, "''") + ') + ":" + str(' + pyVal(b, 'N', PO.NONE, '0') + '))\n';
  PY.forBlock['sr_str'] = (b) => 'print(' + pyVal(b, 'S', PO.NONE, "''") + ', end="")\n';
  PY.forBlock['sr_array'] = (b) => 'print(",".join([str(_v) for _v in ' + pyVal(b, 'L', PO.NONE, '[]') + ']))\n';
  PY.forBlock['sr_read_line'] = function () {
    pyDef('fn_readline', 'def _readline():\n    s = b""\n    while True:\n        c = uart.read(1)\n        if c:\n' +
      '            if c == b"\\n":\n                break\n            s += c\n        else:\n            sleep(5)\n' +
      '    return str(s, "utf-8").strip()');
    return ['_readline()', PO.FUNCTION_CALL];
  };
  PY.forBlock['sr_data'] = function () { pySerial(); return ['_ser["data"]', PO.MEMBER]; };
  PY.forBlock['sr_redirect'] = (b) => 'uart.init(baudrate=' + F(b, 'B') + ', tx=pin' + F(b, 'TX') + ', rx=pin' + F(b, 'RX') + ')\n';
  PY.forBlock['sr_usb'] = () => 'uart.init(115200)\n';

  /* ---------- 고급제어 ---------- */
  function pyEvent() {
    pyDef('fn_event', '_evh = {}\n_ev = {"s": 0, "v": 0}\n\ndef _raise(s, v):\n    _ev["s"] = s\n    _ev["v"] = v\n' +
      '    f = _evh.get((s, v))\n    if f:\n        f()');
  }
  PY.forBlock['ct_wait_us'] = function (b) { pyDef('import_utime', 'import utime'); return 'utime.sleep_us(' + pyInt(pyVal(b, 'US', PO.NONE, '0')) + ')\n'; };
  PY.forBlock['ct_millis'] = () => ['running_time()', PO.FUNCTION_CALL];
  PY.forBlock['ct_reset'] = () => 'reset()\n';
  PY.forBlock['ct_panic'] = (b) => 'panic(' + pyInt(pyVal(b, 'N', PO.NONE, '0')) + ')\n';
  PY.forBlock['ct_raise'] = function (b) { pyEvent(); return '_raise(' + pyVal(b, 'SRC', PO.NONE, '1') + ', ' + pyVal(b, 'V', PO.NONE, '1') + ')\n'; };
  PY.forBlock['ct_event_value'] = function (b) { pyEvent(); return ['_ev["' + F(b, 'K') + '"]', PO.MEMBER]; };
  PY.forBlock['ct_device_serial'] = function () {
    pyDef('import_machine_mb', 'import machine');
    return ['"".join(["%02x" % _b for _b in machine.unique_id()])', PO.FUNCTION_CALL];
  };

  /* ---------- 마퀸 공용 (I2C 0x10) ---------- */
  function pyMaqueenBase(v5) {
    if (v5) X.needInit = true;
    pyDef('mq_base',
      '# Maqueen (I2C 0x10)\n' +
      'def mq_w(*data):\n    i2c.write(0x10, bytes(data))\n\n' +
      'def mq_r(reg, n):\n    i2c.write(0x10, bytes([reg]))\n    return i2c.read(0x10, n)\n\n' +
      'def mq_adc(reg):\n    b = mq_r(reg, 2)\n    return b[0] << 8 | b[1]\n\n' +
      'def mq_init():\n    mq_w(0x46, 1)\n    sleep(100)\n\n' +
      'def mq_motor(m, d, s):\n    s = int(max(0, min(255, s)))\n    if m != 1:\n        mq_w(0, d, s)\n    if m != 0:\n        mq_w(2, d, s)\n\n' +
      'def mq_drive(l, r):\n    mq_w(0, 0 if l >= 0 else 1, int(min(255, abs(l))))\n    mq_w(2, 0 if r >= 0 else 1, int(min(255, abs(r))))');
  }
  const mqSide = (side, reg, val) => (side === 'B' ? 'mq_w(' + reg[0] + ', ' + val + ')\nmq_w(' + reg[1] + ', ' + val + ')\n'
    : 'mq_w(' + (side === '11' ? reg[0] : reg[1]) + ', ' + val + ')\n');

  // 마퀸 V5
  PY.forBlock['mq_init'] = function () { pyMaqueenBase(true); return 'mq_init()\n'; };
  PY.forBlock['mq_motor'] = function (b) { pyMaqueenBase(true); return 'mq_motor(' + F(b, 'M') + ', ' + F(b, 'D') + ', ' + pyVal(b, 'SPEED', PO.NONE, '0') + ')\n'; };
  PY.forBlock['mq_drive'] = function (b) { pyMaqueenBase(true); return 'mq_drive(' + pyVal(b, 'L', PO.NONE, '0') + ', ' + pyVal(b, 'R', PO.NONE, '0') + ')\n'; };
  PY.forBlock['mq_stop'] = function (b) { pyMaqueenBase(true); return 'mq_motor(' + F(b, 'M') + ', 0, 0)\n'; };
  PY.forBlock['mq_distance'] = function () {
    pyDef('import_machine_mb', 'import machine');
    pyDef('fn_mq_distance',
      'def mq_distance():\n' +
      '    pin1.write_digital(1)\n    sleep(1)\n    pin1.write_digital(0)\n' +
      '    if pin2.read_digital() == 0:\n' +
      '        pin1.write_digital(0)\n        pin1.write_digital(1)\n        sleep(20)\n        pin1.write_digital(0)\n' +
      '        t = machine.time_pulse_us(pin2, 1, 29000)\n' +
      '    else:\n' +
      '        pin1.write_digital(1)\n        pin1.write_digital(0)\n        sleep(20)\n        pin1.write_digital(0)\n' +
      '        t = machine.time_pulse_us(pin2, 0, 29000)\n' +
      '    if t <= 0:\n        return 500\n    return round(t / 59)');
    return ['mq_distance()', PO.FUNCTION_CALL];
  };
  PY.forBlock['mq_line'] = function (b) {
    pyMaqueenBase(true);
    return ['(((mq_r(29, 1)[0] >> ' + (3 - parseInt(F(b, 'S'), 10)) + ') & 1) == 1)', PO.ATOMIC];
  };
  PY.forBlock['mq_line_value'] = function (b) { pyMaqueenBase(true); return ['mq_adc(' + F(b, 'S') + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['mq_line_state'] = function () { pyMaqueenBase(true); return ['mq_r(29, 1)[0]', PO.MEMBER]; };
  PY.forBlock['mq_patrol'] = function (b) { pyMaqueenBase(true); return 'mq_w(71, ' + F(b, 'S') + ')\n'; };
  PY.forBlock['mq_headlight'] = function (b) { pyMaqueenBase(true); return mqSide(F(b, 'SIDE'), [11, 12], F(b, 'C')); };
  PY.forBlock['mq_rgb_off'] = function (b) { pyMaqueenBase(true); return mqSide(F(b, 'SIDE'), [11, 12], '8'); };
  PY.forBlock['mq_blink'] = function (b) {
    pyMaqueenBase(true);
    const side = F(b, 'SIDE');
    const n = 'int(' + pyVal(b, 'N', PO.NONE, '3') + ')';
    const one = (rgb, grade, num) => 'mq_w(' + rgb + ', ' + F(b, 'C') + ')\nmq_w(' + grade + ', ' + F(b, 'G') + ')\nmq_w(' + num + ', ' + n + ')\n';
    let code = '';
    if (side !== '12') code += one(11, 14, 13);
    if (side !== '11') code += one(12, 16, 15);
    return code;
  };
  PY.forBlock['mq_gradient'] = function (b) { pyMaqueenBase(true); return mqSide(F(b, 'SIDE'), [17, 18], F(b, 'G')); };
  PY.forBlock['mq_servo'] = function (b) {
    pyMaqueenBase(true);
    return 'mq_w(' + F(b, 'S') + ', int(max(0, min(180, ' + pyVal(b, 'A', PO.NONE, '90') + '))))\n';
  };
  PY.forBlock['mq_light'] = function (b) { pyMaqueenBase(true); return ['mq_adc(' + F(b, 'S') + ')', PO.FUNCTION_CALL]; };
  PY.forBlock['mq_battery'] = function (b) {
    pyMaqueenBase(true);
    pyDef('fn_mq_battery', 'def mq_battery(t):\n    mq_w(45, t)\n    sleep(50)\n    return min(100, mq_r(46, 1)[0])');
    return ['mq_battery(' + F(b, 'T') + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['mq_version'] = function () {
    pyMaqueenBase(true);
    pyDef('fn_mq_version', 'def mq_version():\n    n = mq_r(50, 1)[0]\n    if n == 0:\n        return ""\n' +
      '    i2c.write(0x10, bytes([51]))\n    return str(i2c.read(0x10, n), "utf-8")');
    return ['mq_version()', PO.FUNCTION_CALL];
  };

  // 마퀸 V4 (모터·서보는 V5와 같은 레지스터, LED·라인센서는 핀)
  PY.forBlock['mq4_motor'] = function (b) { pyMaqueenBase(false); return 'mq_motor(' + F(b, 'M') + ', ' + F(b, 'D') + ', ' + pyVal(b, 'SPEED', PO.NONE, '0') + ')\n'; };
  PY.forBlock['mq4_stop'] = function (b) { pyMaqueenBase(false); return 'mq_motor(' + F(b, 'M') + ', 0, 0)\n'; };
  PY.forBlock['mq4_led'] = function (b) {
    const l = F(b, 'L');
    const v = F(b, 'V');
    return l === 'B' ? 'pin8.write_digital(' + v + ')\npin12.write_digital(' + v + ')\n' : 'pin' + l + '.write_digital(' + v + ')\n';
  };
  PY.forBlock['mq4_line'] = (b) => ['pin' + F(b, 'S') + '.read_digital()', PO.FUNCTION_CALL];
  PY.forBlock['mq4_servo'] = function (b) {
    pyMaqueenBase(false);
    return 'mq_w(' + F(b, 'S') + ', int(max(0, min(180, ' + pyVal(b, 'A', PO.NONE, '90') + '))))\n';
  };

  /* ---------- ESP32-CAM 카메라 (와이파이 명령 → 전선 → micro:bit UART) ---------- */
  function pyCamBase() {
    pyDef('cam_base',
      '# ESP32-CAM -> micro:bit (UART, "left,right" lines)\n' +
      '_cam = {"buf": b"", "l": 0, "r": 0, "t": -100000, "txt": "", "new": False}\n\n' +
      'def cam_begin(p):\n' +
      '    display.show(Image.ARROW_E)\n' +
      '    sleep(2500)  # wait so the app can still interrupt and re-upload\n' +
      '    uart.init(baudrate=115200, tx=pin8, rx=p)\n' +
      '    display.clear()\n\n' +
      'def cam_update():\n' +
      '    n = uart.any()\n' +
      '    if n:\n' +
      '        d = uart.read(n)\n' +
      '        if d:\n' +
      '            _cam["buf"] += d\n' +
      '    while b"\\n" in _cam["buf"]:\n' +
      '        line, _cam["buf"] = _cam["buf"].split(b"\\n", 1)\n' +
      '        try:\n' +
      '            s = line.decode().strip()\n' +
      '        except Exception:\n' +
      '            continue\n' +
      '        if not s:\n' +
      '            continue\n' +
      '        _cam["txt"] = s\n' +
      '        _cam["new"] = True\n' +
      '        parts = s.split(",")\n' +
      '        if len(parts) == 2:\n' +
      '            try:\n' +
      '                _cam["l"] = int(parts[0])\n' +
      '                _cam["r"] = int(parts[1])\n' +
      '                _cam["t"] = running_time()\n' +
      '            except Exception:\n' +
      '                pass\n' +
      '    if len(_cam["buf"]) > 80:\n' +
      '        _cam["buf"] = b""\n\n' +
      'def cam_has():\n' +
      '    cam_update()\n' +
      '    r = _cam["new"]\n' +
      '    _cam["new"] = False\n' +
      '    return r');
  }
  PY.forBlock['cam_begin'] = function (b) { pyCamBase(); return 'cam_begin(pin' + F(b, 'PIN') + ')\n'; };
  PY.forBlock['cam_drive'] = function () {
    pyCamBase();
    pyMaqueenBase(true);
    pyDef('fn_cam_drive', 'def cam_drive():\n    cam_update()\n    if running_time() - _cam["t"] > 500:\n        mq_drive(0, 0)\n' +
      '    else:\n        mq_drive(_cam["l"], _cam["r"])');
    return 'cam_drive()\n';
  };
  PY.forBlock['cam_has'] = function () { pyCamBase(); return ['cam_has()', PO.FUNCTION_CALL]; };
  PY.forBlock['cam_value'] = function (b) {
    pyCamBase();
    const v = F(b, 'V');
    if (v === 'T') return ['(running_time() - _cam["t"])', PO.ATOMIC];
    return ['_cam["' + (v === 'L' ? 'l' : 'r') + '"]', PO.MEMBER];
  };
  PY.forBlock['cam_text'] = function () { pyCamBase(); return ['_cam["txt"]', PO.MEMBER]; };

  /* ---------- 스크래치 제어 ---------- */
  const body = (b, gen, name) => gen.statementToCode(b, name || 'DO');
  PY.forBlock['sc_text'] = (b) => {
    const t = F(b, 'TEXT');
    return isNum(t) ? [String(+t), +t < 0 ? PO.UNARY_SIGN : PO.ATOMIC] : [PY.quote_(t), PO.ATOMIC];
  };
  PY.forBlock['sc_wait_sec'] = function (b) { pyFlow(); return '_wait(' + pyVal(b, 'SEC', PO.NONE, '1') + ')\n'; };
  PY.forBlock['sc_repeat'] = function (b, gen) {
    const v = gen.nameDB_.getDistinctName('count', Blockly.Names.NameType.VARIABLE);
    return 'for ' + v + ' in range(' + pyInt(pyVal(b, 'TIMES', PO.NONE, '0')) + '):\n' + (body(b, gen) || gen.INDENT + 'pass\n');
  };
  PY.forBlock['sc_forever'] = function (b, gen) {
    pyFlow();
    return 'while True:\n' + body(b, gen) + gen.INDENT + '_yield()\n';
  };
  PY.forBlock['sc_if'] = (b, gen) => 'if ' + pyVal(b, 'COND', PO.NONE, 'False') + ':\n' + (body(b, gen) || gen.INDENT + 'pass\n');
  PY.forBlock['sc_ifelse'] = (b, gen) => 'if ' + pyVal(b, 'COND', PO.NONE, 'False') + ':\n' + (body(b, gen) || gen.INDENT + 'pass\n') +
    'else:\n' + (body(b, gen, 'ELSE') || gen.INDENT + 'pass\n');
  PY.forBlock['sc_wait_until'] = function (b, gen) {
    pyFlow();
    return 'while not ' + pyVal(b, 'COND', PO.LOGICAL_NOT, 'False') + ':\n' + gen.INDENT + '_yield()\n';
  };
  PY.forBlock['sc_repeat_until'] = function (b, gen) {
    pyFlow();
    return 'while not ' + pyVal(b, 'COND', PO.LOGICAL_NOT, 'False') + ':\n' + body(b, gen) + gen.INDENT + '_yield()\n';
  };
  PY.forBlock['sc_while'] = function (b, gen) {
    pyFlow();
    return 'while ' + pyVal(b, 'COND', PO.NONE, 'False') + ':\n' + body(b, gen) + gen.INDENT + '_yield()\n';
  };
  PY.forBlock['sc_for'] = function (b, gen) {
    const v = gen.getVariableName(F(b, 'VAR'));
    return 'for ' + v + ' in range(' + pyInt(pyVal(b, 'FROM', PO.NONE, '1')) + ', ' + pyInt(pyVal(b, 'TO', PO.NONE, '10')) + ' + 1):\n' +
      (body(b, gen) || gen.INDENT + 'pass\n');
  };
  PY.forBlock['sc_break'] = () => 'break\n';
  PY.forBlock['sc_stop_all'] = function () {
    const stopMotors = S.device === 'maqueen' ? '    i2c.write(0x10, bytes([0, 0, 0]))\n    i2c.write(0x10, bytes([2, 0, 0]))\n' : '';
    pyDef('fn_stop_all', 'def _stop_all():\n' + stopMotors + '    while True:\n        ' + pySleep('1000').trim());
    return '_stop_all()\n';
  };
  PY.forBlock['mk_wait_until'] = function (b, gen) {
    pyFlow();
    return 'while not ' + pyVal(b, 'C', PO.LOGICAL_NOT, 'False') + ':\n' + gen.INDENT + '_yield()\n';
  };
  function pyTimer() {
    pyDef('fn_timer', '_TM = [' + pyNow() + ']\n\ndef _timer():\n    return round((' + pySince('_TM[0]') + ') / 1000, 2)');
  }
  PY.forBlock['sc_timer'] = function () { pyTimer(); return ['_timer()', PO.FUNCTION_CALL]; };
  PY.forBlock['sc_timer_reset'] = function () { pyTimer(); return '_TM[0] = ' + pyNow() + '\n'; };

  /* ---------- 스크래치 연산 ---------- */
  const op2 = (sym, order) => (b) => [pyVal(b, 'A', order, '0') + ' ' + sym + ' ' + pyVal(b, 'B', order, '0'), order];
  PY.forBlock['sc_add'] = op2('+', PO.ADDITIVE);
  PY.forBlock['sc_sub'] = op2('-', PO.ADDITIVE);
  PY.forBlock['sc_mul'] = op2('*', PO.MULTIPLICATIVE);
  PY.forBlock['sc_div'] = op2('/', PO.MULTIPLICATIVE);
  PY.forBlock['sc_mod'] = op2('%', PO.MULTIPLICATIVE);
  PY.forBlock['sc_gt'] = op2('>', PO.RELATIONAL);
  PY.forBlock['sc_lt'] = op2('<', PO.RELATIONAL);
  PY.forBlock['sc_and'] = (b) => [pyVal(b, 'A', PO.LOGICAL_AND, 'False') + ' and ' + pyVal(b, 'B', PO.LOGICAL_AND, 'False'), PO.LOGICAL_AND];
  PY.forBlock['sc_or'] = (b) => [pyVal(b, 'A', PO.LOGICAL_OR, 'False') + ' or ' + pyVal(b, 'B', PO.LOGICAL_OR, 'False'), PO.LOGICAL_OR];
  PY.forBlock['sc_not'] = (b) => ['not ' + pyVal(b, 'A', PO.LOGICAL_NOT, 'False'), PO.LOGICAL_NOT];
  PY.forBlock['sc_random'] = function (b) {
    pyDef('import_random', 'import random');
    return ['random.randint(' + pyInt(pyVal(b, 'A', PO.NONE, '1')) + ', ' + pyInt(pyVal(b, 'B', PO.NONE, '10')) + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['sc_eq'] = function (b) {
    const a = pyVal(b, 'A', PO.RELATIONAL, '""');
    const c = pyVal(b, 'B', PO.RELATIONAL, '""');
    if (isNum(a) && isNum(c)) return [a + ' == ' + c, PO.RELATIONAL];
    pyDef('fn_eq', 'def _eq(a, b):\n    try:\n        return float(a) == float(b)\n    except Exception:\n        return str(a).lower() == str(b).lower()');
    return ['_eq(' + a + ', ' + c + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['sc_join'] = (b) => ['str(' + pyVal(b, 'A', PO.NONE, '""') + ') + str(' + pyVal(b, 'B', PO.NONE, '""') + ')', PO.ADDITIVE];
  PY.forBlock['sc_letter'] = function (b) {
    pyDef('fn_letter', 'def _letter(s, n):\n    s = str(s)\n    n = int(n)\n    return s[n - 1] if 1 <= n <= len(s) else ""');
    return ['_letter(' + pyVal(b, 'A', PO.NONE, '""') + ', ' + pyVal(b, 'N', PO.NONE, '1') + ')', PO.FUNCTION_CALL];
  };
  PY.forBlock['sc_length'] = (b) => ['len(str(' + pyVal(b, 'A', PO.NONE, '""') + '))', PO.FUNCTION_CALL];
  PY.forBlock['sc_contains'] = (b) => ['(str(' + pyVal(b, 'B', PO.NONE, '""') + ').lower() in str(' + pyVal(b, 'A', PO.NONE, '""') + ').lower())', PO.ATOMIC];
  PY.forBlock['sc_round'] = (b) => ['round(' + pyVal(b, 'A', PO.NONE, '0') + ')', PO.FUNCTION_CALL];
  PY.forBlock['sc_mathop'] = function (b) {
    pyDef('import_math', 'import math');
    const x = pyVal(b, 'A', PO.NONE, '0');
    const r = {
      abs: 'abs(' + x + ')', floor: 'math.floor(' + x + ')', ceiling: 'math.ceil(' + x + ')', sqrt: 'math.sqrt(' + x + ')',
      sin: 'math.sin((' + x + ') * math.pi / 180)', cos: 'math.cos((' + x + ') * math.pi / 180)', tan: 'math.tan((' + x + ') * math.pi / 180)',
      asin: '(math.asin(' + x + ') * 180 / math.pi)', acos: '(math.acos(' + x + ') * 180 / math.pi)', atan: '(math.atan(' + x + ') * 180 / math.pi)',
      ln: 'math.log(' + x + ')', log: '(math.log(' + x + ') / math.log(10))', 'e ^': 'math.exp(' + x + ')', '10 ^': '(10 ** (' + x + '))',
    }[F(b, 'OP')];
    return [r, PO.FUNCTION_CALL];
  };

  /* ---------- AI 얼굴 · 손 인식 (노트북이 USB로 보내는 "AI F ..." / "AI H ..." 줄을 읽음) ---------- */
  function pyAi() {
    pyDef('fn_ai', '# AI results from the app (USB serial):\n#   AI F count x y size smile\n#   AI H count gesture fingers x y\n' +
      '_ai = {"fc": 0, "fx": 0, "fy": 0, "fs": 0, "sm": 0, "hc": 0, "hg": "none", "hf": 0, "hx": 0, "hy": 0, "buf": ""}\n\n' +
      'def _ai_read():\n    n = uart.any()\n    if n:\n        d = uart.read(n)\n        if d:\n            try:\n' +
      '                _ai["buf"] += str(d, "utf-8")\n            except Exception:\n                _ai["buf"] = ""\n' +
      '    while "\\n" in _ai["buf"]:\n        line, _ai["buf"] = _ai["buf"].split("\\n", 1)\n        p = line.strip().split()\n' +
      '        try:\n            if len(p) >= 7 and p[0] == "AI" and p[1] == "F":\n' +
      '                _ai["fc"], _ai["fx"], _ai["fy"], _ai["fs"], _ai["sm"] = int(p[2]), int(p[3]), int(p[4]), int(p[5]), int(p[6])\n' +
      '            elif len(p) >= 7 and p[0] == "AI" and p[1] == "H":\n' +
      '                _ai["hc"], _ai["hg"], _ai["hf"], _ai["hx"], _ai["hy"] = int(p[2]), p[3], int(p[4]), int(p[5]), int(p[6])\n' +
      '        except Exception:\n            pass\n    if len(_ai["buf"]) > 200:\n        _ai["buf"] = ""\n\n' +
      'def _ai_v(k):\n    _ai_read()\n    return _ai[k]');
  }
  PY.forBlock['ev_ai_face'] = function (block, gen) {
    pyAi(); pyEdge();
    const on = F(block, 'E') === '1';
    const fn = pyHandler(on ? 'on_face_found' : 'on_face_lost', block, gen);
    X.polls.push('    if _edge("face' + (on ? '1' : '0') + '", _ai_v("fc") ' + (on ? '> 0' : '== 0') + ', False):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ev_ai_hand'] = function (block, gen) {
    pyAi(); pyEdge();
    const g = F(block, 'G');
    const fn = pyHandler('on_hand_' + g, block, gen);
    X.polls.push('    if _edge("hand_' + g + '", _ai_v("hg") == "' + g + '", False):\n        ' + fn + '()\n');
    return '';
  };
  PY.forBlock['ai_face_seen'] = function () { pyAi(); return ['(_ai_v("fc") > 0)', PO.ATOMIC]; };
  PY.forBlock['ai_face_val'] = function (b) { pyAi(); return ['_ai_v("' + F(b, 'K') + '")', PO.FUNCTION_CALL]; };
  PY.forBlock['ai_face_smile'] = function () { pyAi(); return ['(_ai_v("sm") >= 50)', PO.ATOMIC]; };
  PY.forBlock['ai_face_smile_val'] = function () { pyAi(); return ['_ai_v("sm")', PO.FUNCTION_CALL]; };
  PY.forBlock['ai_hand_seen'] = function () { pyAi(); return ['(_ai_v("hc") > 0)', PO.ATOMIC]; };
  PY.forBlock['ai_hand_is'] = function (b) { pyAi(); return ['(_ai_v("hg") == "' + F(b, 'G') + '")', PO.ATOMIC]; };
  PY.forBlock['ai_hand_val'] = function (b) { pyAi(); return ['_ai_v("' + F(b, 'K') + '")', PO.FUNCTION_CALL]; };
  PY.forBlock['ai_hand_name'] = function () { pyAi(); return ['_ai_v("hg")', PO.FUNCTION_CALL]; };

  /* ---------- 마퀸 동작 (스크래치식) ---------- */
  function pyMqMove() {
    pyMaqueenBase(true);
    pyDef('fn_mq_move', 'def mq_move(d, s):\n    s = int(max(0, min(255, s)))\n' +
      '    l, r = {"F": (s, s), "B": (-s, -s), "L": (-s, s), "R": (s, -s)}[d]\n    mq_drive(l, r)');
  }
  PY.forBlock['mq_move'] = function (b) { pyMqMove(); return 'mq_move("' + F(b, 'D') + '", ' + pyVal(b, 'SPEED', PO.NONE, '100') + ')\n'; };
  PY.forBlock['mq_move_sec'] = function (b) {
    pyMqMove();
    pyFlow();
    return 'mq_move("' + F(b, 'D') + '", ' + pyVal(b, 'SPEED', PO.NONE, '100') + ')\n_wait(' + pyVal(b, 'SEC', PO.NONE, '1') + ')\nmq_drive(0, 0)\n';
  };

  /* ---------- 라즈베리 파이 4/5 (gpiozero) ---------- */
  function pyRpiDev() {
    pyDef('import_gpiozero', 'from gpiozero import DigitalOutputDevice, DigitalInputDevice, PWMOutputDevice, Button, Buzzer, AngularServo, DistanceSensor, Robot');
    pyDef('fn_rpi_dev', '# gpiozero devices are created once per pin\n_devs = {}\n\ndef _dev(kind, *pins):\n    key = (kind,) + pins\n' +
      '    if key not in _devs:\n        if kind == "out":\n            _devs[key] = DigitalOutputDevice(pins[0])\n' +
      '        elif kind == "in":\n            _devs[key] = DigitalInputDevice(pins[0], pull_up=True)\n' +
      '        elif kind == "pwm":\n            _devs[key] = PWMOutputDevice(pins[0])\n' +
      '        elif kind == "button":\n            _devs[key] = Button(pins[0])\n' +
      '        elif kind == "buzzer":\n            _devs[key] = Buzzer(pins[0])\n' +
      '        elif kind == "servo":\n            _devs[key] = AngularServo(pins[0], min_angle=-90, max_angle=90)\n' +
      '        elif kind == "dist":\n            _devs[key] = DistanceSensor(echo=pins[1], trigger=pins[0], max_distance=4)\n' +
      '        elif kind == "robot":\n            _devs[key] = Robot(left=(pins[0], pins[1]), right=(pins[2], pins[3]))\n' +
      '    return _devs[key]');
  }
  const rpPin = (b, k) => String(Number(F(b, k || 'PIN')) || 0);
  PY.forBlock['rp_led'] = function (b) { pyRpiDev(); return '_dev("out", ' + rpPin(b) + ').' + (F(b, 'V') === '1' ? 'on' : 'off') + '()\n'; };
  PY.forBlock['rp_led_pwm'] = function (b) {
    pyRpiDev();
    return '_dev("pwm", ' + rpPin(b) + ').value = max(0, min(100, ' + pyVal(b, 'V', PO.NONE, '50') + ')) / 100\n';
  };
  PY.forBlock['rp_button'] = function (b) { pyRpiDev(); return ['_dev("button", ' + rpPin(b) + ').is_pressed', PO.MEMBER]; };
  PY.forBlock['rp_buzzer'] = function (b) { pyRpiDev(); return '_dev("buzzer", ' + rpPin(b) + ').' + (F(b, 'V') === '1' ? 'on' : 'off') + '()\n'; };
  PY.forBlock['rp_servo'] = function (b) {
    pyRpiDev();
    return '_dev("servo", ' + rpPin(b) + ').angle = max(0, min(180, ' + pyVal(b, 'A', PO.NONE, '90') + ')) - 90\n';
  };
  PY.forBlock['rp_distance'] = function (b) {
    pyRpiDev();
    return ['round(_dev("dist", ' + rpPin(b, 'TRIG') + ', ' + rpPin(b, 'ECHO') + ').distance * 100)', PO.FUNCTION_CALL];
  };
  PY.forBlock['rp_robot'] = function (b) {
    pyRpiDev();
    const pins = ['L1', 'L2', 'R1', 'R2'].map((k) => rpPin(b, k)).join(', ');
    const sp = 'max(0, min(100, ' + pyVal(b, 'SPEED', PO.NONE, '50') + ')) / 100';
    const m = { F: 'forward', B: 'backward', L: 'left', R: 'right' }[F(b, 'D')];
    return '_dev("robot", ' + pins + ').' + m + '(' + sp + ')\n';
  };
  PY.forBlock['rp_robot_stop'] = function (b) {
    pyRpiDev();
    return '_dev("robot", ' + ['L1', 'L2', 'R1', 'R2'].map((k) => rpPin(b, k)).join(', ') + ').stop()\n';
  };

  /* ==========================================================
   * 4. C(아두이노) 생성기
   * ========================================================== */
  const C = new Blockly.Generator('C');
  const CO = { ATOMIC: 0, MEMBER: 1, UNARY: 2, MULT: 3, ADD: 4, REL: 6, EQ: 7, AND: 11, OR: 12, COND: 13, ASSIGN: 14, NONE: 99 };
  C.INDENT = '  ';
  C.addReservedWords('setup,loop,int,long,float,double,char,bool,boolean,byte,void,String,if,else,for,while,do,return,break,continue,' +
    'switch,case,default,const,static,true,false,HIGH,LOW,INPUT,OUTPUT,Serial,delay,millis,random,map,pinMode,digitalWrite,' +
    'digitalRead,analogRead,analogWrite,Servo,pow,abs,min,max,sqrt,sin,cos,tan,round,floor,ceil,constrain,PI');

  C.init = function (ws) {
    this.definitions_ = Object.create(null);
    this.setups_ = Object.create(null);
    this.setupParts_ = [];
    this.loopParts_ = [];
    this.n_ = 0;
    this.msgs_ = Object.create(null);
    this.msgBodies_ = Object.create(null);
    if (!this.nameDB_) this.nameDB_ = new Blockly.Names(this.RESERVED_WORDS_);
    else this.nameDB_.reset();
    this.nameDB_.setVariableMap(ws.getVariableMap());
    this.nameDB_.populateVariables(ws);
    this.nameDB_.populateProcedures(ws);
    // 변수 종류 추정: 글자를 넣는 변수는 String, 나머지는 int
    const textVars = new Set();
    const strTypes = ['text', 'text_join', 'mk_to_text', 'text_charAt', 'text_getSubstring', 'text_trim', 'sc_join', 'sc_letter'];
    ws.getAllBlocks(false).forEach((bl) => {
      if (bl.type === 'variables_set') {
        const t = bl.getInputTargetBlock('VALUE');
        if (t && strTypes.includes(t.type)) textVars.add(bl.getFieldValue('VAR'));
      }
    });
    this.varDecls_ = Blockly.Variables.allUsedVarModels(ws).map((v) => {
      const name = this.nameDB_.getName(v.getId(), Blockly.Names.NameType.VARIABLE);
      return textVars.has(v.getId()) ? 'String ' + name + ' = "";' : 'int ' + name + ' = 0;';
    });
    // C로 만들 수 없는 블록은 주석으로 표시
    ws.getAllBlocks(false).forEach((bl) => {
      const t = bl.type;
      if (this.forBlock[t]) return;
      if (HAT_TYPES.includes(t)) {
        this.forBlock[t] = () => { C.definitions_['%nb_' + t] = '// [' + t + '] 이 이벤트 블록은 이 보드(C)에서 쓸 수 없습니다'; return ''; };
      } else {
        // 같은 종류도 모양(값/명령)이 바뀔 수 있어서 그때그때 판단
        this.forBlock[t] = (blk) => (blk.outputConnection ? ['0 /* ' + t + ': 이 보드(C)에서 쓸 수 없음 */', CO.ATOMIC]
          : '// [' + t + '] 이 보드(C)에서는 쓸 수 없는 블록입니다\n');
      }
    });
    this.isInitialized = true;
  };
  C.finish = function (code) {
    const includes = [];
    const globals = [];
    Object.keys(this.definitions_).forEach((k) => {
      const d = this.definitions_[k];
      (d.indexOf('#include') === 0 ? includes : globals).push(d);
    });
    // 신호(메시지) 함수: 앞에 선언 → 정의
    const msgFns = Object.keys(this.msgs_).map((k) => this.msgs_[k]);
    if (msgFns.length) {
      globals.unshift(msgFns.map((f) => 'void ' + f + '();').join('\n'));
      msgFns.forEach((f) => globals.push('void ' + f + '() {\n' + (this.msgBodies_[f] || '') + '}'));
    }
    const setups = Object.keys(this.setups_).map((k) => '  ' + this.setups_[k]).join('\n');
    let out = '';
    if (includes.length) out += includes.join('\n') + '\n\n';
    if (this.varDecls_.length) out += this.varDecls_.join('\n') + '\n\n';
    if (globals.length) out += globals.join('\n\n') + '\n\n';
    out += 'void setup() {\n' + (setups ? setups + '\n' : '') + this.setupParts_.join('') + '}\n\n';
    out += 'void loop() {\n' + this.loopParts_.join('') + (code ? C.prefixLines(code, '  ') : '') + '}\n';
    this.isInitialized = false;
    this.nameDB_.reset();
    return out;
  };
  C.scrub_ = function (block, code, thisOnly) {
    const next = block.nextConnection && block.nextConnection.targetBlock();
    return (next && !thisOnly) ? code + this.blockToCode(next) : code;
  };
  C.scrubNakedValue = (line) => line + ';\n';
  C.quote_ = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  const cVal = (b, name, order, dflt) => C.valueToCode(b, name, order) || dflt;
  const cSetup = (k, line) => { C.setups_[k] = line; };
  const cVar = (id) => C.nameDB_.getName(id, Blockly.Names.NameType.VARIABLE);

  // 시작 · 반복
  C.forBlock['mk_program'] = function (block, gen) {
    gen.setupParts_.push(gen.statementToCode(block, 'SETUP'));
    gen.loopParts_.push(gen.statementToCode(block, 'LOOP'));
    return '';
  };
  // 🚩 시작했을 때: 바로 아래(맨 바깥)에 있는 "무한 반복하기"는 loop()로 보냄
  C.forBlock['mk_on_start'] = function (block, gen) {
    let b = block.getInputTargetBlock('DO');
    let setup = '';
    while (b) {
      if (b.type === 'sc_forever' && b.isEnabled()) { gen.loopParts_.push(gen.statementToCode(b, 'DO')); break; }
      setup += gen.blockToCode(b, true);
      b = b.getNextBlock();
    }
    gen.setupParts_.push(gen.prefixLines(setup, gen.INDENT));
    return '';
  };
  C.forBlock['mk_forever'] = function (block, gen) { gen.loopParts_.push(gen.statementToCode(block, 'DO')); return ''; };
  function cEvery(block, gen, ms) {
    const t = '_t' + (++gen.n_);
    gen.definitions_['%every_' + t] = 'unsigned long ' + t + ' = 0;';
    const body = gen.statementToCode(block, 'DO');
    gen.loopParts_.push('  if (millis() - ' + t + ' >= ' + ms + 'UL) {\n    ' + t + ' = millis();\n' +
      (body ? gen.prefixLines(body, '  ') : '') + '  }\n');
    return '';
  }
  C.forBlock['ev_every'] = (block, gen) => cEvery(block, gen, String(Math.max(1, parseInt(block.getFieldValue('MS'), 10) || 1)));
  C.forBlock['sc_every'] = (block, gen) => cEvery(block, gen, String(Math.max(1, Math.round((parseFloat(block.getFieldValue('SEC')) || 1) * 1000))));
  const cMsg = (name) => {
    if (!C.msgs_[name]) C.msgs_[name] = 'on_message' + (Object.keys(C.msgs_).length + 1);
    return C.msgs_[name];
  };
  C.forBlock['sc_when_receive'] = function (block, gen) {
    const f = cMsg(block.getFieldValue('MSG'));
    gen.msgBodies_[f] = (gen.msgBodies_[f] || '') + gen.statementToCode(block, 'DO');
    return '';
  };
  C.forBlock['sc_broadcast'] = (b) => cMsg(b.getFieldValue('MSG')) + '();\n';
  C.forBlock['mk_wait'] = (b) => 'delay(' + cVal(b, 'MS', CO.NONE, '0') + ');\n';
  C.forBlock['mk_wait_until'] = (b) => 'while (!(' + cVal(b, 'C', CO.NONE, 'true') + ')) {\n  delay(20);\n}\n';
  C.forBlock['mk_print'] = function (b) {
    cSetup('serial', 'Serial.begin(115200);');
    return 'Serial.println(' + cVal(b, 'TXT', CO.NONE, '""') + ');\n';
  };

  // 핀
  C.forBlock['mk_digital_write'] = function (b) {
    const pin = cVal(b, 'PIN', CO.NONE, '13');
    const v = b.getFieldValue('VAL') === '1' ? 'HIGH' : 'LOW';
    if (isInt(pin)) { cSetup('pin_' + pin, 'pinMode(' + pin + ', OUTPUT);'); return 'digitalWrite(' + pin + ', ' + v + ');\n'; }
    return 'pinMode(' + pin + ', OUTPUT);\ndigitalWrite(' + pin + ', ' + v + ');\n';
  };
  C.forBlock['mk_digital_read'] = function (b) {
    const pin = cVal(b, 'PIN', CO.NONE, '2');
    if (isInt(pin) && !C.setups_['pin_' + pin]) cSetup('pin_' + pin, 'pinMode(' + pin + ', INPUT);');
    return ['digitalRead(' + pin + ')', CO.MEMBER];
  };
  C.forBlock['mk_analog_read'] = function (b) {
    let pin = cVal(b, 'PIN', CO.NONE, '0');
    if (S.device === 'uno' && isInt(pin) && +pin >= 0 && +pin <= 5) pin = 'A' + pin;
    return ['analogRead(' + pin + ')', CO.MEMBER];
  };
  C.forBlock['mk_pwm_write'] = function (b) {
    const pin = cVal(b, 'PIN', CO.NONE, '9');
    if (isInt(pin)) cSetup('pin_' + pin, 'pinMode(' + pin + ', OUTPUT);');
    return 'analogWrite(' + pin + ', ' + cVal(b, 'V', CO.NONE, '0') + ');\n';
  };
  C.forBlock['mk_servo'] = function (b) {
    const pin = String(b.getFieldValue('PIN'));
    C.definitions_['inc_servo'] = S.device === 'esp32' ? '#include <ESP32Servo.h>  // 라이브러리 매니저에서 ESP32Servo 설치' : '#include <Servo.h>';
    C.definitions_['servo_' + pin] = 'Servo servo' + pin + ';';
    cSetup('servo_' + pin, 'servo' + pin + '.attach(' + pin + ');');
    return 'servo' + pin + '.write(' + cVal(b, 'A', CO.NONE, '90') + ');\n';
  };

  // 제어 · 논리
  C.forBlock['controls_if'] = function (b) {
    let n = 0;
    let code = '';
    do {
      const cond = cVal(b, 'IF' + n, CO.NONE, 'false');
      code += (n > 0 ? ' else ' : '') + 'if (' + cond + ') {\n' + C.statementToCode(b, 'DO' + n) + '}';
      n++;
    } while (b.getInput('IF' + n));
    if (b.getInput('ELSE')) code += ' else {\n' + C.statementToCode(b, 'ELSE') + '}';
    return code + '\n';
  };
  C.forBlock['controls_repeat_ext'] = function (b) {
    const times = cVal(b, 'TIMES', CO.ASSIGN, '0');
    const v = C.nameDB_.getDistinctName('i', Blockly.Names.NameType.VARIABLE);
    return 'for (int ' + v + ' = 0; ' + v + ' < ' + times + '; ' + v + '++) {\n' + C.statementToCode(b, 'DO') + '}\n';
  };
  C.forBlock['controls_whileUntil'] = function (b) {
    let cond = cVal(b, 'BOOL', b.getFieldValue('MODE') === 'UNTIL' ? CO.UNARY : CO.NONE, 'false');
    if (b.getFieldValue('MODE') === 'UNTIL') cond = '!' + cond;
    return 'while (' + cond + ') {\n' + C.statementToCode(b, 'DO') + '}\n';
  };
  C.forBlock['controls_for'] = function (b) {
    const v = cVar(b.getFieldValue('VAR'));
    const from = cVal(b, 'FROM', CO.ASSIGN, '0');
    const to = cVal(b, 'TO', CO.ASSIGN, '0');
    const by = cVal(b, 'BY', CO.ASSIGN, '1');
    const neg = isInt(by) && +by < 0;
    return 'for (' + v + ' = ' + from + '; ' + v + (neg ? ' >= ' : ' <= ') + to + '; ' + v + ' += ' + by + ') {\n' + C.statementToCode(b, 'DO') + '}\n';
  };
  C.forBlock['controls_flow_statements'] = (b) => (b.getFieldValue('FLOW') === 'BREAK' ? 'break;\n' : 'continue;\n');
  C.forBlock['logic_compare'] = function (b) {
    const ops = { EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>=' };
    const op = b.getFieldValue('OP');
    const ord = (op === 'EQ' || op === 'NEQ') ? CO.EQ : CO.REL;
    return [cVal(b, 'A', ord, '0') + ' ' + ops[op] + ' ' + cVal(b, 'B', ord, '0'), ord];
  };
  C.forBlock['logic_operation'] = function (b) {
    const and = b.getFieldValue('OP') === 'AND';
    const ord = and ? CO.AND : CO.OR;
    return [cVal(b, 'A', ord, 'false') + (and ? ' && ' : ' || ') + cVal(b, 'B', ord, 'false'), ord];
  };
  C.forBlock['logic_negate'] = (b) => ['!' + cVal(b, 'BOOL', CO.UNARY, 'true'), CO.UNARY];
  C.forBlock['logic_boolean'] = (b) => [b.getFieldValue('BOOL') === 'TRUE' ? 'true' : 'false', CO.ATOMIC];
  C.forBlock['logic_ternary'] = (b) => ['(' + cVal(b, 'IF', CO.COND, 'false') + ' ? ' + cVal(b, 'THEN', CO.COND, '0') + ' : ' +
    cVal(b, 'ELSE', CO.COND, '0') + ')', CO.ATOMIC];

  // 계산
  C.forBlock['math_number'] = (b) => [String(b.getFieldValue('NUM')), +b.getFieldValue('NUM') < 0 ? CO.UNARY : CO.ATOMIC];
  C.forBlock['math_arithmetic'] = function (b) {
    const op = b.getFieldValue('OP');
    if (op === 'POWER') return ['pow(' + cVal(b, 'A', CO.NONE, '0') + ', ' + cVal(b, 'B', CO.NONE, '0') + ')', CO.MEMBER];
    const t = { ADD: [' + ', CO.ADD], MINUS: [' - ', CO.ADD], MULTIPLY: [' * ', CO.MULT], DIVIDE: [' / ', CO.MULT] }[op];
    return [cVal(b, 'A', t[1], '0') + t[0] + cVal(b, 'B', t[1], '0'), t[1]];
  };
  C.forBlock['math_random_int'] = function (b) {
    const a = cVal(b, 'FROM', CO.NONE, '0');
    const to = cVal(b, 'TO', CO.ADD, '0');
    return ['random(' + a + ', ' + (isInt(to) ? String(+to + 1) : to + ' + 1') + ')', CO.MEMBER];
  };
  C.forBlock['math_modulo'] = (b) => [cVal(b, 'DIVIDEND', CO.MULT, '0') + ' % ' + cVal(b, 'DIVISOR', CO.MULT, '1'), CO.MULT];
  C.forBlock['math_single'] = function (b) {
    const x = cVal(b, 'NUM', CO.NONE, '0');
    const f = { ROOT: 'sqrt(' + x + ')', ABS: 'abs(' + x + ')', NEG: '-(' + x + ')', LN: 'log(' + x + ')', LOG10: 'log10(' + x + ')',
      EXP: 'exp(' + x + ')', POW10: 'pow(10, ' + x + ')' }[b.getFieldValue('OP')];
    return [f, CO.MEMBER];
  };
  C.forBlock['math_round'] = function (b) {
    const x = cVal(b, 'NUM', CO.NONE, '0');
    return [{ ROUND: 'round', ROUNDUP: 'ceil', ROUNDDOWN: 'floor' }[b.getFieldValue('OP')] + '(' + x + ')', CO.MEMBER];
  };
  C.forBlock['math_trig'] = function (b) {
    const x = cVal(b, 'NUM', CO.NONE, '0');
    const op = b.getFieldValue('OP');
    if (['SIN', 'COS', 'TAN'].includes(op)) return [op.toLowerCase() + '((' + x + ') * PI / 180)', CO.MEMBER];
    return ['(' + op.toLowerCase() + '(' + x + ') * 180 / PI)', CO.ATOMIC];
  };
  C.forBlock['math_constant'] = function (b) {
    const c = { PI: 'PI', E: '2.718282', GOLDEN_RATIO: '1.618034', SQRT2: '1.414214', SQRT1_2: '0.707107', INFINITY: 'INFINITY' }[b.getFieldValue('CONSTANT')];
    return [c, CO.ATOMIC];
  };
  C.forBlock['mk_map'] = (b) => ['map(' + ['V', 'A', 'B', 'C', 'D'].map((k) => cVal(b, k, CO.NONE, '0')).join(', ') + ')', CO.MEMBER];
  C.forBlock['mk_minmax'] = (b) => [b.getFieldValue('OP') + '(' + cVal(b, 'A', CO.NONE, '0') + ', ' + cVal(b, 'B', CO.NONE, '0') + ')', CO.MEMBER];
  C.forBlock['mk_constrain'] = (b) => ['constrain(' + cVal(b, 'V', CO.NONE, '0') + ', ' + cVal(b, 'A', CO.NONE, '0') + ', ' + cVal(b, 'B', CO.NONE, '0') + ')', CO.MEMBER];
  C.forBlock['mk_random_bool'] = () => ['(random(2) == 1)', CO.ATOMIC];
  C.forBlock['mk_angle'] = (b) => [b.getFieldValue('OP') === 'rad' ? cVal(b, 'V', CO.MULT, '0') + ' * PI / 180' : cVal(b, 'V', CO.MULT, '0') + ' * 180 / PI', CO.MULT];
  C.forBlock['mk_int_div'] = (b) => ['(int)(' + cVal(b, 'A', CO.NONE, '0') + ') / (int)(' + cVal(b, 'B', CO.NONE, '1') + ')', CO.MULT];

  // 문자열 · 변수
  C.forBlock['text'] = (b) => [C.quote_(b.getFieldValue('TEXT')), CO.ATOMIC];
  C.forBlock['text_join'] = function (b) {
    const parts = [];
    for (let i = 0; i < b.itemCount_; i++) parts.push('String(' + cVal(b, 'ADD' + i, CO.NONE, '""') + ')');
    return [parts.length ? parts.join(' + ') : '""', CO.ADD];
  };
  C.forBlock['text_length'] = (b) => ['String(' + cVal(b, 'VALUE', CO.NONE, '""') + ').length()', CO.MEMBER];
  C.forBlock['text_isEmpty'] = (b) => ['(String(' + cVal(b, 'VALUE', CO.NONE, '""') + ').length() == 0)', CO.ATOMIC];
  C.forBlock['mk_parse_num'] = (b) => ['String(' + cVal(b, 'S', CO.NONE, '""') + ').toInt()', CO.MEMBER];
  C.forBlock['mk_to_text'] = (b) => ['String(' + cVal(b, 'V', CO.NONE, '""') + ')', CO.MEMBER];
  C.forBlock['variables_get'] = (b) => [cVar(b.getFieldValue('VAR')), CO.ATOMIC];
  C.forBlock['variables_set'] = (b) => cVar(b.getFieldValue('VAR')) + ' = ' + cVal(b, 'VALUE', CO.ASSIGN, '0') + ';\n';
  C.forBlock['math_change'] = (b) => cVar(b.getFieldValue('VAR')) + ' += ' + cVal(b, 'DELTA', CO.ASSIGN, '1') + ';\n';

  // 함수
  function cProc(b, hasReturn) {
    const name = C.nameDB_.getName(b.getFieldValue('NAME'), Blockly.Names.NameType.PROCEDURE);
    const args = b.getVars().map((v) => 'int ' + C.nameDB_.getName(v, Blockly.Names.NameType.VARIABLE));
    let body = C.statementToCode(b, 'STACK');
    if (hasReturn) body += '  return ' + cVal(b, 'RETURN', CO.NONE, '0') + ';\n';
    C.definitions_['%' + name] = (hasReturn ? 'int ' : 'void ') + name + '(' + args.join(', ') + ') {\n' + body + '}';
    return null;
  }
  C.forBlock['procedures_defnoreturn'] = (b) => cProc(b, false);
  C.forBlock['procedures_defreturn'] = (b) => cProc(b, true);
  const cCall = (b) => C.nameDB_.getName(b.getFieldValue('NAME'), Blockly.Names.NameType.PROCEDURE) + '(' +
    b.getVars().map((_, i) => cVal(b, 'ARG' + i, CO.NONE, '0')).join(', ') + ')';
  C.forBlock['procedures_callnoreturn'] = (b) => cCall(b) + ';\n';
  C.forBlock['procedures_callreturn'] = (b) => [cCall(b), CO.MEMBER];
  C.forBlock['procedures_ifreturn'] = function (b) {
    const cond = cVal(b, 'CONDITION', CO.NONE, 'false');
    return 'if (' + cond + ') {\n  return' + (b.hasReturnValue_ ? ' ' + cVal(b, 'VALUE', CO.NONE, '0') : '') + ';\n}\n';
  };

  /* ---------- 스크래치 블록 (C) ---------- */
  const cB = (b, n) => C.statementToCode(b, n || 'DO');
  C.forBlock['sc_text'] = (b) => {
    const t = b.getFieldValue('TEXT');
    return isNum(t) ? [String(+t), +t < 0 ? CO.UNARY : CO.ATOMIC] : [C.quote_(t), CO.ATOMIC];
  };
  C.forBlock['sc_wait_sec'] = function (b) {
    const s = cVal(b, 'SEC', CO.NONE, '1');
    return 'delay(' + (isNum(s) ? String(Math.round(+s * 1000)) : '(long)((' + s + ') * 1000)') + ');\n';
  };
  C.forBlock['sc_repeat'] = function (b) {
    const v = C.nameDB_.getDistinctName('i', Blockly.Names.NameType.VARIABLE);
    return 'for (int ' + v + ' = 0; ' + v + ' < ' + cVal(b, 'TIMES', CO.ASSIGN, '0') + '; ' + v + '++) {\n' + cB(b) + '}\n';
  };
  C.forBlock['sc_forever'] = (b) => 'while (true) {\n' + cB(b) + '}\n';
  C.forBlock['sc_if'] = (b) => 'if (' + cVal(b, 'COND', CO.NONE, 'false') + ') {\n' + cB(b) + '}\n';
  C.forBlock['sc_ifelse'] = (b) => 'if (' + cVal(b, 'COND', CO.NONE, 'false') + ') {\n' + cB(b) + '} else {\n' + cB(b, 'ELSE') + '}\n';
  C.forBlock['sc_wait_until'] = (b) => 'while (!(' + cVal(b, 'COND', CO.NONE, 'false') + ')) {\n  delay(10);\n}\n';
  C.forBlock['sc_repeat_until'] = (b) => 'while (!(' + cVal(b, 'COND', CO.NONE, 'false') + ')) {\n' + cB(b) + '}\n';
  C.forBlock['sc_while'] = (b) => 'while (' + cVal(b, 'COND', CO.NONE, 'false') + ') {\n' + cB(b) + '}\n';
  C.forBlock['sc_for'] = function (b) {
    const v = cVar(b.getFieldValue('VAR'));
    return 'for (' + v + ' = ' + cVal(b, 'FROM', CO.ASSIGN, '1') + '; ' + v + ' <= ' + cVal(b, 'TO', CO.ASSIGN, '10') + '; ' + v + '++) {\n' + cB(b) + '}\n';
  };
  C.forBlock['sc_break'] = () => 'break;\n';
  C.forBlock['sc_stop_all'] = () => 'while (true) {\n  delay(1000);\n}\n';
  C.forBlock['sc_timer'] = function () {
    C.definitions_['timer0'] = 'unsigned long _timer0 = 0;';
    return ['((millis() - _timer0) / 1000.0)', CO.ATOMIC];
  };
  C.forBlock['sc_timer_reset'] = function () {
    C.definitions_['timer0'] = 'unsigned long _timer0 = 0;';
    return '_timer0 = millis();\n';
  };
  const cop2 = (sym, order) => (b) => [cVal(b, 'A', order, '0') + ' ' + sym + ' ' + cVal(b, 'B', order, '0'), order];
  C.forBlock['sc_add'] = cop2('+', CO.ADD);
  C.forBlock['sc_sub'] = cop2('-', CO.ADD);
  C.forBlock['sc_mul'] = cop2('*', CO.MULT);
  C.forBlock['sc_div'] = cop2('/', CO.MULT);
  C.forBlock['sc_gt'] = cop2('>', CO.REL);
  C.forBlock['sc_lt'] = cop2('<', CO.REL);
  C.forBlock['sc_and'] = (b) => [cVal(b, 'A', CO.AND, 'false') + ' && ' + cVal(b, 'B', CO.AND, 'false'), CO.AND];
  C.forBlock['sc_or'] = (b) => [cVal(b, 'A', CO.OR, 'false') + ' || ' + cVal(b, 'B', CO.OR, 'false'), CO.OR];
  C.forBlock['sc_not'] = (b) => ['!' + cVal(b, 'A', CO.UNARY, 'true'), CO.UNARY];
  C.forBlock['sc_random'] = function (b) {
    const to = cVal(b, 'B', CO.ADD, '10');
    return ['random(' + cVal(b, 'A', CO.NONE, '1') + ', ' + (isInt(to) ? String(+to + 1) : to + ' + 1') + ')', CO.MEMBER];
  };
  C.forBlock['sc_eq'] = function (b) {
    const a = cVal(b, 'A', CO.EQ, '0');
    const c = cVal(b, 'B', CO.EQ, '0');
    if (a[0] === '"' || c[0] === '"') return ['String(' + a + ') == String(' + c + ')', CO.EQ];
    return [a + ' == ' + c, CO.EQ];
  };
  C.forBlock['sc_join'] = (b) => ['String(' + cVal(b, 'A', CO.NONE, '""') + ') + String(' + cVal(b, 'B', CO.NONE, '""') + ')', CO.ADD];
  C.forBlock['sc_letter'] = (b) => ['String(String(' + cVal(b, 'A', CO.NONE, '""') + ').charAt(' + cVal(b, 'N', CO.ADD, '1') + ' - 1))', CO.MEMBER];
  C.forBlock['sc_length'] = (b) => ['String(' + cVal(b, 'A', CO.NONE, '""') + ').length()', CO.MEMBER];
  C.forBlock['sc_contains'] = (b) => ['(String(' + cVal(b, 'A', CO.NONE, '""') + ').indexOf(String(' + cVal(b, 'B', CO.NONE, '""') + ')) >= 0)', CO.ATOMIC];
  C.forBlock['sc_mod'] = (b) => ['(long)(' + cVal(b, 'A', CO.NONE, '0') + ') % (long)(' + cVal(b, 'B', CO.NONE, '1') + ')', CO.MULT];
  C.forBlock['sc_round'] = (b) => ['round(' + cVal(b, 'A', CO.NONE, '0') + ')', CO.MEMBER];
  C.forBlock['sc_mathop'] = function (b) {
    const x = cVal(b, 'A', CO.NONE, '0');
    const r = {
      abs: 'abs(' + x + ')', floor: 'floor(' + x + ')', ceiling: 'ceil(' + x + ')', sqrt: 'sqrt(' + x + ')',
      sin: 'sin((' + x + ') * PI / 180)', cos: 'cos((' + x + ') * PI / 180)', tan: 'tan((' + x + ') * PI / 180)',
      asin: '(asin(' + x + ') * 180 / PI)', acos: '(acos(' + x + ') * 180 / PI)', atan: '(atan(' + x + ') * 180 / PI)',
      ln: 'log(' + x + ')', log: 'log10(' + x + ')', 'e ^': 'exp(' + x + ')', '10 ^': 'pow(10, ' + x + ')',
    }[b.getFieldValue('OP')];
    return [r, CO.MEMBER];
  };
  /* ==========================================================
   * 4-1. 📷 ESP32-CAM 마퀸 카메라 펌웨어 블록 (C) — maqueen_cam_ap.ino 를 블록으로
   *   블록 → sketch.ino (아두이노 IDE: 보드 AI Thinker ESP32-CAM, PSRAM Enabled 로 업로드)
   *   만들어지는 코드는 펌웨어 v4와 같은 기능: 핫스팟 MAQUEEN-번호, /capture · :81/stream · /drive · /info · /setno
   * ========================================================== */
  const CAMLIB = "// ===== ESP32-CAM 마퀸 카메라 (블록으로 만든 코드) =====\n// 아두이노 IDE: 보드 AI Thinker ESP32-CAM, 도구 → PSRAM: Enabled\n#include \"esp_camera.h\"\n#include <WiFi.h>\n#include <WiFiUdp.h>\n#include \"esp_http_server.h\"\n#include <Preferences.h>\n#include \"soc/soc.h\"\n#include \"soc/rtc_cntl_reg.h\"\n\n#define CAR_UDP_PORT 4210\n#define PWDN_GPIO_NUM     32\n#define RESET_GPIO_NUM    -1\n#define XCLK_GPIO_NUM      0\n#define SIOD_GPIO_NUM     26\n#define SIOC_GPIO_NUM     27\n#define Y9_GPIO_NUM       35\n#define Y8_GPIO_NUM       34\n#define Y7_GPIO_NUM       39\n#define Y6_GPIO_NUM       36\n#define Y5_GPIO_NUM       21\n#define Y4_GPIO_NUM       19\n#define Y3_GPIO_NUM       18\n#define Y2_GPIO_NUM        5\n#define VSYNC_GPIO_NUM    25\n#define HREF_GPIO_NUM     23\n#define PCLK_GPIO_NUM     22\n#define FLASH_LED_PIN      4\n\n// ---------------- 스트리밍 형식 ----------------\n#define PART_BOUNDARY \"123456789000000000000987654321\"\nstatic const char* STREAM_CONTENT_TYPE = \"multipart/x-mixed-replace;boundary=\" PART_BOUNDARY;\nstatic const char* STREAM_BOUNDARY = \"\\r\\n--\" PART_BOUNDARY \"\\r\\n\";\nstatic const char* STREAM_PART = \"Content-Type: image/jpeg\\r\\nContent-Length: %u\\r\\n\\r\\n\";\n\nhttpd_handle_t web_httpd = NULL;\nhttpd_handle_t stream_httpd = NULL;\nHardwareSerial CarSerial(1);\nWiFiUDP udp;\nunsigned long cmdCount = 0;\nPreferences prefs;\nint teamNo = 1;                      // 저장된 마퀸 번호\nint flipV = 1, mirrorH = 1;\nchar camName[12] = \"?\";\nunsigned long restartAt = 0;         // 0이 아니면 그 시각에 다시 시작 (번호 바꾼 뒤)\n\n// 마퀸으로 명령 한 줄 보내기 (끝에 줄바꿈 보장)\nvoid sendToCar(const char* line) {\n  CarSerial.print(line);\n  size_t n = strlen(line);\n  if (n == 0 || line[n - 1] != '\\n') CarSerial.print('\\n');\n  cmdCount++;\n}\n\n// 사진 한 장 꺼내기 (실패하면 최대 3번 다시)\ncamera_fb_t* grabFrame() {\n  for (int i = 0; i < 3; i++) {\n    camera_fb_t *fb = esp_camera_fb_get();\n    if (fb && fb->len > 0) return fb;\n    if (fb) esp_camera_fb_return(fb);\n    delay(30);\n  }\n  return NULL;\n}\n\n// ---------------- 확인용 웹페이지 ----------------\nstatic const char INDEX_HTML[] PROGMEM = R\"rawliteral(\n<!doctype html><html><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>MAQUEEN CAM</title>\n<style>body{font-family:sans-serif;background:#111;color:#eee;text-align:center;margin:0;padding:12px}\nimg{width:100%;max-width:640px;border:1px solid #444}button{margin:4px;padding:8px 14px;font-size:15px}\n.pad button{width:90px}</style>\n</head><body>\n<h3>MAQUEEN CAM</h3>\n<img id=\"s\" src=\"\">\n<div>\n<button onclick=\"c('vflip',v^=1)\">위아래 뒤집기</button>\n<button onclick=\"c('hmirror',h^=1)\">좌우 뒤집기</button>\n<button onclick=\"c('quality',10)\">화질 높게</button>\n<button onclick=\"c('quality',15)\">화질 보통</button>\n</div>\n<p>바퀴 시험 (누르는 동안만 움직임)</p>\n<div class=\"pad\">\n<button onmousedown=\"go(60,60)\" ontouchstart=\"go(60,60)\" onmouseup=\"st()\" ontouchend=\"st()\">앞으로</button><br>\n<button onmousedown=\"go(10,60)\" ontouchstart=\"go(10,60)\" onmouseup=\"st()\" ontouchend=\"st()\">왼쪽</button>\n<button onmousedown=\"go(60,10)\" ontouchstart=\"go(60,10)\" onmouseup=\"st()\" ontouchend=\"st()\">오른쪽</button><br>\n<button onmousedown=\"go(-60,-60)\" ontouchstart=\"go(-60,-60)\" onmouseup=\"st()\" ontouchend=\"st()\">뒤로</button>\n</div>\n<p>파이썬 주소: http://192.168.4.1:81/stream</p>\n<script>\nvar v=1,h=1,t=null;\ndocument.getElementById('s').src='http://'+location.hostname+':81/stream';\nfunction c(k,val){fetch('/control?var='+k+'&val='+val);}\nfunction go(l,r){st();t=setInterval(function(){fetch('/drive?l='+l+'&r='+r);},150);}\nfunction st(){if(t){clearInterval(t);t=null;}fetch('/drive?l=0&r=0');}\n</script></body></html>\n)rawliteral\";\n\nstatic esp_err_t index_handler(httpd_req_t *req) {\n  httpd_resp_set_type(req, \"text/html\");\n  return httpd_resp_send(req, INDEX_HTML, strlen(INDEX_HTML));\n}\n\nstatic esp_err_t capture_handler(httpd_req_t *req) {\n  camera_fb_t *fb = grabFrame();\n  if (!fb) {\n    Serial.println(\"사진 꺼내기 실패 (/capture)\");\n    httpd_resp_send_500(req);\n    return ESP_FAIL;\n  }\n  httpd_resp_set_type(req, \"image/jpeg\");\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n  esp_err_t res = httpd_resp_send(req, (const char *)fb->buf, fb->len);\n  esp_camera_fb_return(fb);\n  return res;\n}\n\nstatic esp_err_t control_handler(httpd_req_t *req) {\n  char query[64] = {0};\n  char var[16] = {0};\n  char val[8] = {0};\n  if (httpd_req_get_url_query_str(req, query, sizeof(query)) != ESP_OK ||\n      httpd_query_key_value(query, \"var\", var, sizeof(var)) != ESP_OK ||\n      httpd_query_key_value(query, \"val\", val, sizeof(val)) != ESP_OK) {\n    httpd_resp_send_404(req);\n    return ESP_FAIL;\n  }\n  int v = atoi(val);\n  sensor_t *s = esp_camera_sensor_get();\n  int res = 0;\n  // vflip 값은 \"OV2640 기준\"으로 받음 (OV3660은 센서가 반대라 뒤집어서 적용)\n  if (!strcmp(var, \"vflip\")) { res = s->set_vflip(s, strcmp(camName, \"OV3660\") ? v : !v); flipV = v; prefs.putInt(\"v\", v); }\n  else if (!strcmp(var, \"hmirror\")) { res = s->set_hmirror(s, v); mirrorH = v; prefs.putInt(\"h\", v); }\n  else if (!strcmp(var, \"quality\")) res = s->set_quality(s, v);\n  else if (!strcmp(var, \"brightness\")) res = s->set_brightness(s, v);\n  else res = -1;\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n  if (res != 0) {\n    httpd_resp_send_500(req);\n    return ESP_FAIL;\n  }\n  return httpd_resp_send(req, \"OK\", 2);\n}\n\n// /info → 지금 번호·카메라·뒤집기 상태 (블록 앱이 연결 확인에 씀)\nstatic esp_err_t info_handler(httpd_req_t *req) {\n  char buf[128];\n  snprintf(buf, sizeof(buf), \"{\\\"no\\\":%d,\\\"ssid\\\":\\\"MAQUEEN-%02d\\\",\\\"cam\\\":\\\"%s\\\",\\\"v\\\":%d,\\\"h\\\":%d}\", teamNo, teamNo, camName, flipV, mirrorH);\n  httpd_resp_set_type(req, \"application/json\");\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n  return httpd_resp_send(req, buf, strlen(buf));\n}\n\n// /setno?n=3 → 마퀸 번호 저장, 1초 뒤 다시 시작 (와이파이 이름이 MAQUEEN-03 으로 바뀜)\nstatic esp_err_t setno_handler(httpd_req_t *req) {\n  char query[32] = {0};\n  char n[8] = {0};\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n  if (httpd_req_get_url_query_str(req, query, sizeof(query)) != ESP_OK ||\n      httpd_query_key_value(query, \"n\", n, sizeof(n)) != ESP_OK || atoi(n) < 1 || atoi(n) > 99) {\n    return httpd_resp_send(req, \"ERR 1~99\", 8);\n  }\n  teamNo = atoi(n);\n  prefs.putInt(\"no\", teamNo);\n  restartAt = millis() + 1000;\n  Serial.printf(\"마퀸 번호를 %d 번으로 바꿈 → 다시 시작\\n\", teamNo);\n  return httpd_resp_send(req, \"OK\", 2);\n}\n\n// /drive?l=60&r=25 → 마퀸에 \"60,25\" 전달\nstatic esp_err_t drive_handler(httpd_req_t *req) {\n  char query[48] = {0};\n  char l[8] = \"0\";\n  char r[8] = \"0\";\n  if (httpd_req_get_url_query_str(req, query, sizeof(query)) == ESP_OK) {\n    httpd_query_key_value(query, \"l\", l, sizeof(l));\n    httpd_query_key_value(query, \"r\", r, sizeof(r));\n  }\n  char line[24];\n  snprintf(line, sizeof(line), \"%d,%d\\n\", atoi(l), atoi(r));\n  sendToCar(line);\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n  return httpd_resp_send(req, \"OK\", 2);\n}\n\nstatic esp_err_t stream_handler(httpd_req_t *req) {\n  char part_buf[64];\n  esp_err_t res = httpd_resp_set_type(req, STREAM_CONTENT_TYPE);\n  if (res != ESP_OK) return res;\n  httpd_resp_set_hdr(req, \"Access-Control-Allow-Origin\", \"*\");\n\n  int fails = 0;\n  while (true) {\n    camera_fb_t *fb = grabFrame();\n    if (!fb) {\n      Serial.println(\"카메라 프레임 실패\");\n      if (++fails > 20) { res = ESP_FAIL; break; }   // 계속 실패하면 끊음\n      delay(50);\n      continue;\n    }\n    fails = 0;\n    size_t hlen = snprintf(part_buf, sizeof(part_buf), STREAM_PART, fb->len);\n    res = httpd_resp_send_chunk(req, STREAM_BOUNDARY, strlen(STREAM_BOUNDARY));\n    if (res == ESP_OK) res = httpd_resp_send_chunk(req, part_buf, hlen);\n    if (res == ESP_OK) res = httpd_resp_send_chunk(req, (const char *)fb->buf, fb->len);\n    esp_camera_fb_return(fb);\n    if (res != ESP_OK) break;   // 노트북 연결이 끊기면 종료\n  }\n  return res;\n}\n\nvoid startServers() {\n  httpd_config_t config = HTTPD_DEFAULT_CONFIG();\n  config.server_port = 80;\n\n  httpd_uri_t index_uri   = { \"/\",        HTTP_GET, index_handler,   NULL };\n  httpd_uri_t capture_uri = { \"/capture\", HTTP_GET, capture_handler, NULL };\n  httpd_uri_t control_uri = { \"/control\", HTTP_GET, control_handler, NULL };\n  httpd_uri_t drive_uri   = { \"/drive\",   HTTP_GET, drive_handler,   NULL };\n  httpd_uri_t info_uri    = { \"/info\",    HTTP_GET, info_handler,    NULL };\n  httpd_uri_t setno_uri   = { \"/setno\",   HTTP_GET, setno_handler,   NULL };\n  if (httpd_start(&web_httpd, &config) == ESP_OK) {\n    httpd_register_uri_handler(web_httpd, &index_uri);\n    httpd_register_uri_handler(web_httpd, &capture_uri);\n    httpd_register_uri_handler(web_httpd, &control_uri);\n    httpd_register_uri_handler(web_httpd, &drive_uri);\n    httpd_register_uri_handler(web_httpd, &info_uri);\n    httpd_register_uri_handler(web_httpd, &setno_uri);\n  }\n\n  config.server_port = 81;\n  config.ctrl_port += 1;\n  httpd_uri_t stream_uri = { \"/stream\", HTTP_GET, stream_handler, NULL };\n  if (httpd_start(&stream_httpd, &config) == ESP_OK) {\n    httpd_register_uri_handler(stream_httpd, &stream_uri);\n  }\n}\n\n// ================= 블록이 부르는 함수 =================\nbool camOk = false;\n\n// 📷 카메라 켜기 (실패하면 3초 뒤 다시 시작)\nvoid camStart(framesize_t size, int quality) {\n  camera_config_t config = {};             // 모든 값을 0으로 시작\n  config.ledc_channel = LEDC_CHANNEL_0;\n  config.ledc_timer = LEDC_TIMER_0;\n  config.pin_d0 = Y2_GPIO_NUM;  config.pin_d1 = Y3_GPIO_NUM;  config.pin_d2 = Y4_GPIO_NUM;  config.pin_d3 = Y5_GPIO_NUM;\n  config.pin_d4 = Y6_GPIO_NUM;  config.pin_d5 = Y7_GPIO_NUM;  config.pin_d6 = Y8_GPIO_NUM;  config.pin_d7 = Y9_GPIO_NUM;\n  config.pin_xclk = XCLK_GPIO_NUM;  config.pin_pclk = PCLK_GPIO_NUM;  config.pin_vsync = VSYNC_GPIO_NUM;  config.pin_href = HREF_GPIO_NUM;\n  config.pin_sccb_sda = SIOD_GPIO_NUM;  config.pin_sccb_scl = SIOC_GPIO_NUM;\n  config.pin_pwdn = PWDN_GPIO_NUM;  config.pin_reset = RESET_GPIO_NUM;\n  config.xclk_freq_hz = 10000000;          // 10MHz: 안정 우선\n  config.pixel_format = PIXFORMAT_JPEG;\n  config.frame_size = size;\n  config.jpeg_quality = quality;           // 작을수록 고화질 (10~15 권장)\n  if (psramFound()) {\n    config.fb_location = CAMERA_FB_IN_PSRAM; config.fb_count = 2; config.grab_mode = CAMERA_GRAB_LATEST;\n    Serial.println(\"PSRAM: 있음 (프레임 2장)\");\n  } else {\n    config.fb_location = CAMERA_FB_IN_DRAM; config.fb_count = 1; config.grab_mode = CAMERA_GRAB_WHEN_EMPTY;\n    Serial.println(\"PSRAM: 없음 → 도구 > PSRAM > Enabled 로 바꾸고 다시 업로드 권장\");\n  }\n  esp_err_t err = esp_camera_init(&config);\n  if (err != ESP_OK) {\n    Serial.printf(\"카메라 초기화 실패 0x%x (리본 케이블 확인) → 3초 뒤 다시 시작\\n\", err);\n    delay(3000);\n    ESP.restart();\n  }\n  sensor_t *s = esp_camera_sensor_get();\n  if (s->id.PID == OV3660_PID) {\n    s->set_brightness(s, 1); s->set_saturation(s, -2);   // OV3660: OV2640과 비슷한 색으로\n    strcpy(camName, \"OV3660\");\n  } else if (s->id.PID == OV2640_PID) strcpy(camName, \"OV2640\");\n  Serial.printf(\"카메라: %s\\n\", camName);\n  s->set_vflip(s, strcmp(camName, \"OV3660\") ? flipV : !flipV);\n  s->set_hmirror(s, mirrorH);\n  bool ok = false;                          // 처음 몇 장 버리기 + 사진 테스트\n  for (int i = 0; i < 5; i++) { camera_fb_t *fb = grabFrame(); if (fb) { ok = true; esp_camera_fb_return(fb); } }\n  Serial.println(ok ? \"사진 테스트: 성공\" : \"사진 테스트: 실패 (리본 케이블·전원 확인)\");\n  camOk = true;\n}\n\n// 📷 화면 기본 방향 (블록 앱에서 바꿔 저장한 값이 있으면 그 값을 씀)\nvoid camFlip(int v, int h) {\n  flipV = prefs.getInt(\"v\", v);\n  mirrorH = prefs.getInt(\"h\", h);\n  if (camOk) {\n    sensor_t *s = esp_camera_sensor_get();\n    s->set_vflip(s, strcmp(camName, \"OV3660\") ? flipV : !flipV);\n    s->set_hmirror(s, mirrorH);\n  }\n}\n\n// 🚗 마퀸과 연결 (ESP32-CAM 핀 → 마퀸 P0)\nvoid carBegin(int pin, long baud) {\n  CarSerial.begin(baud, SERIAL_8N1, -1, pin);\n  sendToCar(\"0,0\");                         // 시작할 때 바퀴 정지\n}\n\n// 📶 와이파이 핫스팟 (블록 앱에서 바꿔 저장한 번호가 있으면 그 번호)\nchar apSsid[20];\nvoid wifiHotspot(int no, const char* pass) {\n  teamNo = prefs.getInt(\"no\", no);\n  if (teamNo < 1 || teamNo > 99) teamNo = no;\n  int ch = (teamNo % 3 == 1) ? 1 : (teamNo % 3 == 2) ? 6 : 11;   // 채널 1·6·11로 나눠 간섭 줄임\n  snprintf(apSsid, sizeof(apSsid), \"MAQUEEN-%02d\", teamNo);\n  WiFi.mode(WIFI_AP);\n  WiFi.softAP(apSsid, pass, ch, 0, 2);      // 최대 2대 접속\n  WiFi.setSleep(false);\n  Serial.printf(\"와이파이 이름 : %s / 비밀번호 : %s / 채널 %d\\n\", apSsid, pass, ch);\n}\n\n// 🌐 웹서버 (화면 / · 사진 /capture · 영상 :81/stream · 운전 /drive · 번호 /setno · 정보 /info)\nvoid camServer() {\n  startServers();\n  udp.begin(CAR_UDP_PORT);\n  Serial.print(\"확인용 화면 : http://\"); Serial.println(WiFi.softAPIP());\n  Serial.println(\"영상 스트림 : http://192.168.4.1:81/stream\");\n}\n\n// 📨 노트북 UDP 운전 명령 → 마퀸\nvoid relayUdp() {\n  int size = udp.parsePacket();\n  if (size > 0) {\n    char buf[64];\n    int len = udp.read(buf, sizeof(buf) - 1);\n    if (len > 0) { buf[len] = 0; sendToCar(buf); }\n  }\n}\n\n// 🔄 번호를 바꿨으면 다시 시작\nvoid checkRestart() {\n  if (restartAt && millis() > restartAt) { sendToCar(\"0,0\"); delay(100); ESP.restart(); }\n}\n\n// 🚗 마퀸에 바퀴 명령\nvoid carDrive(int l, int r) {\n  char line[24];\n  snprintf(line, sizeof(line), \"%d,%d\\n\", constrain(l, -100, 100), constrain(r, -100, 100));\n  sendToCar(line);\n}\n";
  (function defineCamapBlocks() {
    const L = [];
    const n = (name) => ({ type: 'input_value', name, check: 'Number' });
    const t = (name) => ({ type: 'input_value', name });
    const d = (name, options) => ({ type: 'field_dropdown', name, options });
    const add = (type, msg, args, kind, tip) => {
      const o = { type, message0: msg, args0: args || [], colour: COL.camera, tooltip: tip || '', inputsInline: true };
      if (kind === 's') { o.previousStatement = null; o.nextStatement = null; } else if (kind === 'n') o.output = 'Number';
      L.push(o);
    };
    const ONOFF = [['켜기', '1'], ['끄기', '0']];
    add('cap_camera', '📷 카메라 켜기  화면 %1  화질 %2', [d('FS', [['320×240 (자율주행)', 'FRAMESIZE_QVGA'], ['160×120 (빠름)', 'FRAMESIZE_QQVGA'], ['640×480 (선명)', 'FRAMESIZE_VGA']]), n('Q')], 's',
      '화질 숫자가 작을수록 선명합니다 (10~15 권장). OV2640·OV3660 자동 인식');
    add('cap_flip', '📷 화면 기본 방향  위아래 뒤집기 %1  좌우 뒤집기 %2', [d('V', ONOFF), d('H', ONOFF)], 's',
      '노트북 블록(📷 카메라 화면 뒤집기)으로 바꿔 저장한 값이 있으면 그 값을 씁니다.');
    add('cap_car', '🚗 마퀸과 연결하기  ESP32-CAM 핀 IO %1  속도 %2', [n('PIN'), n('BAUD')], 's', 'IO13 → 마퀸 P0 (초록선), 속도는 마퀸 쪽 블록과 같게 115200');
    add('cap_wifi', '📶 와이파이 핫스팟 만들기  마퀸 번호 %1  비밀번호 %2', [n('NO'), t('PASS')], 's',
      '와이파이 이름 MAQUEEN-01 처럼 만들어집니다. 노트북 블록(🔢 마퀸 번호 바꾸기)으로 바꿔 저장한 번호가 있으면 그 번호. 비밀번호는 8자 이상');
    add('cap_server', '🌐 카메라 웹서버 시작하기 (영상 · 사진 · 운전 명령 · 번호 설정)', [], 's');
    add('cap_relay', '📨 노트북 운전 명령(UDP)을 마퀸으로 전달하기', [], 's', '무한 반복 안에 넣으세요.');
    add('cap_restart', '🔄 마퀸 번호를 바꿨으면 다시 시작하기', [], 's', '무한 반복 안에 넣으세요.');
    add('cap_drive', '🚗 마퀸 바퀴  왼쪽 %1  오른쪽 %2', [n('L'), n('R')], 's', '-100 ~ 100 (마퀸 쪽 "노트북 명령대로 바퀴 움직이기"가 받음)');
    add('cap_flash', '💡 플래시 LED %1', [d('V', ONOFF)], 's');
    add('cap_no', '마퀸 번호', [], 'n');
    add('cap_clients', '와이파이에 연결된 기기 수', [], 'n');
    add('cap_cmds', '마퀸에 보낸 명령 수', [], 'n');
    Blockly.common.defineBlocksWithJsonArray(L);
  })();
  function camapUse() {
    C.definitions_['%camlib'] = CAMLIB;
    cSetup('cam_boot', 'WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);   // 전압이 순간 떨어져도 재부팅 방지\n' +
      '  prefs.begin("maqueen", false);                // 저장된 번호·뒤집기\n' +
      '  pinMode(FLASH_LED_PIN, OUTPUT); digitalWrite(FLASH_LED_PIN, LOW);');
    cSetup('serial', 'Serial.begin(115200);');
  }
  const capS = (fn) => (b) => { camapUse(); return fn(b); };
  const capV = (expr) => () => { camapUse(); return [expr, CO.ATOMIC]; };
  C.forBlock['cap_camera'] = capS((b) => 'camStart(' + b.getFieldValue('FS') + ', ' + cVal(b, 'Q', CO.NONE, '12') + ');\n');
  C.forBlock['cap_flip'] = capS((b) => 'camFlip(' + b.getFieldValue('V') + ', ' + b.getFieldValue('H') + ');\n');
  C.forBlock['cap_car'] = capS((b) => 'carBegin(' + cVal(b, 'PIN', CO.NONE, '13') + ', ' + cVal(b, 'BAUD', CO.NONE, '115200') + ');\n');
  C.forBlock['cap_wifi'] = capS((b) => 'wifiHotspot(' + cVal(b, 'NO', CO.NONE, '1') + ', String(' + cVal(b, 'PASS', CO.NONE, '"12345678"') + ').c_str());\n');
  C.forBlock['cap_server'] = capS(() => 'camServer();\n');
  C.forBlock['cap_relay'] = capS(() => 'relayUdp();\n');
  C.forBlock['cap_restart'] = capS(() => 'checkRestart();\n');
  C.forBlock['cap_drive'] = capS((b) => 'carDrive(' + cVal(b, 'L', CO.NONE, '0') + ', ' + cVal(b, 'R', CO.NONE, '0') + ');\n');
  C.forBlock['cap_flash'] = capS((b) => 'digitalWrite(FLASH_LED_PIN, ' + (b.getFieldValue('V') === '1' ? 'HIGH' : 'LOW') + ');\n');
  C.forBlock['cap_no'] = capV('teamNo');
  C.forBlock['cap_clients'] = capV('WiFi.softAPgetStationNum()');
  C.forBlock['cap_cmds'] = capV('(int)cmdCount');
  function camapCategory() {
    const N = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
    const T = (v) => ({ shadow: { type: 'text', fields: { TEXT: v } } });
    const B = (type, inputs) => Object.assign({ kind: 'block', type }, inputs ? { inputs } : {});
    return { kind: 'category', name: '마퀸 카메라', colour: COL.camera, contents: [
      { kind: 'label', text: '시작하면 (순서대로)' },
      B('cap_camera', { Q: N(12) }), B('cap_flip'), B('cap_car', { PIN: N(13), BAUD: N(115200) }),
      B('cap_wifi', { NO: N(1), PASS: T('12345678') }), B('cap_server'),
      { kind: 'label', text: '무한 반복' },
      B('cap_relay'), B('cap_restart'),
      { kind: 'label', text: '더보기' },
      B('cap_drive', { L: N(60), R: N(60) }), B('cap_flash'), B('cap_no'), B('cap_clients'), B('cap_cmds'),
    ] };
  }

  /* ==========================================================
   * 4-2. 스크래치 무대 실행기 (스프라이트 블록 → 자바스크립트 → 브라우저에서 실행)
   *   - 모자 블록마다 하나의 "스레드"(async 함수)
   *   - 반복 한 바퀴마다 화면 한 장(1/60초) 쉬어서 스크래치처럼 동시에 움직임
   * ========================================================== */
  const JS = javascript.javascriptGenerator;
  const JO = javascript.Order;
  JS.INFINITE_LOOP_TRAP = 'await RT.tick(g);\n';
  const jsInitOrig = JS.init.bind(JS);
  JS.init = function (wsp) {
    jsInitOrig(wsp);
    delete this.definitions_['variables']; // 변수는 모두 RT.v (모든 스프라이트가 함께 씀)
  };
  const jq = (s) => JSON.stringify(String(s));
  const jv = (b, name, dflt) => JS.valueToCode(b, name, JO.NONE) || dflt || '0';
  const jf = (b, k) => b.getFieldValue(k);
  const jvarName = (b) => { const m = b.workspace.getVariableById(jf(b, 'VAR')); return m ? m.name : String(jf(b, 'VAR')); };

  JS.forBlock['variables_get'] = (b) => ['RT.v[' + jq(jvarName(b)) + ']', JO.MEMBER];
  JS.forBlock['variables_set'] = (b) => 'RT.v[' + jq(jvarName(b)) + '] = ' + jv(b, 'VALUE', '0') + ';\n';
  JS.forBlock['math_change'] = (b) => 'RT.v[' + jq(jvarName(b)) + '] = RT.n(RT.v[' + jq(jvarName(b)) + ']) + RT.n(' + jv(b, 'DELTA', '1') + ');\n';
  // 내 블록 (함수): 스프라이트(S)·실행번호(g)를 함께 넘김
  function jsProc(b, hasRet) {
    const name = JS.nameDB_.getName(jf(b, 'NAME'), Blockly.Names.NameType.PROCEDURE);
    const vars = b.getVars();
    const args = vars.map((_, i) => 'a' + i);
    let body = vars.map((v, i) => JS.INDENT + 'RT.v[' + jq(v) + '] = a' + i + ';\n').join('') + JS.statementToCode(b, 'STACK');
    if (hasRet) body += JS.INDENT + 'return ' + jv(b, 'RETURN', '0') + ';\n';
    JS.definitions_['%' + name] = 'async function ' + name + '(S, g' + (args.length ? ', ' + args.join(', ') : '') + ') {\n' + body + '}';
    return null;
  }
  JS.forBlock['procedures_defnoreturn'] = (b) => jsProc(b, false);
  JS.forBlock['procedures_defreturn'] = (b) => jsProc(b, true);
  const jsCall = (b) => 'await ' + JS.nameDB_.getName(jf(b, 'NAME'), Blockly.Names.NameType.PROCEDURE) + '(S, g' +
    b.getVars().map((_, i) => ', ' + jv(b, 'ARG' + i, '0')).join('') + ')';
  JS.forBlock['procedures_callnoreturn'] = (b) => jsCall(b) + ';\n';
  JS.forBlock['procedures_callreturn'] = (b) => ['(' + jsCall(b) + ')', JO.ATOMIC];
  JS.forBlock['procedures_ifreturn'] = (b) => 'if (RT.b(' + jv(b, 'CONDITION', 'false') + ')) {\n  return' + (b.hasReturnValue_ ? ' ' + jv(b, 'VALUE', '0') : '') + ';\n}\n';

  // 모자 블록 → 스레드 등록
  const jsHat = (kind, argFn) => (b) => 'RT.hat(T, ' + jq(kind) + ', ' + (argFn ? jq(argFn(b)) : 'null') + ', async (S, g) => {\n' +
    JS.statementToCode(b, 'DO') + '});\n';
  JS.forBlock['sp_flag'] = jsHat('flag');
  JS.forBlock['sp_key'] = jsHat('key', (b) => jf(b, 'K'));
  JS.forBlock['sp_clicked'] = jsHat('click');
  JS.forBlock['sp_stage_clicked'] = jsHat('click');
  JS.forBlock['sp_clone_start'] = jsHat('clone');
  JS.forBlock['sc_when_receive'] = jsHat('msg', (b) => jf(b, 'MSG'));

  const jcode = (code) => () => code;
  // 동작
  JS.forBlock['sp_move'] = (b) => 'RT.move(S, ' + jv(b, 'N', '10') + ');\n';
  JS.forBlock['sp_turn_r'] = (b) => 'RT.turn(S, ' + jv(b, 'N', '15') + ');\n';
  JS.forBlock['sp_turn_l'] = (b) => 'RT.turn(S, -RT.n(' + jv(b, 'N', '15') + '));\n';
  JS.forBlock['sp_goto'] = (b) => 'RT.gotoTarget(S, ' + jq(jf(b, 'T')) + ');\n';
  JS.forBlock['sp_gotoxy'] = (b) => 'RT.setXY(S, RT.n(' + jv(b, 'X') + '), RT.n(' + jv(b, 'Y') + '));\n';
  JS.forBlock['sp_glide'] = (b) => 'await RT.glide(S, g, ' + jv(b, 'S', '1') + ', ' + jv(b, 'X') + ', ' + jv(b, 'Y') + ');\n';
  JS.forBlock['sp_point'] = (b) => 'RT.point(S, ' + jv(b, 'D', '90') + ');\n';
  JS.forBlock['sp_point_mouse'] = jcode('RT.pointMouse(S);\n');
  JS.forBlock['sp_change_x'] = (b) => 'RT.setXY(S, S.x + RT.n(' + jv(b, 'N') + '), S.y);\n';
  JS.forBlock['sp_set_x'] = (b) => 'RT.setXY(S, RT.n(' + jv(b, 'N') + '), S.y);\n';
  JS.forBlock['sp_change_y'] = (b) => 'RT.setXY(S, S.x, S.y + RT.n(' + jv(b, 'N') + '));\n';
  JS.forBlock['sp_set_y'] = (b) => 'RT.setXY(S, S.x, RT.n(' + jv(b, 'N') + '));\n';
  JS.forBlock['sp_bounce'] = jcode('RT.bounce(S);\n');
  JS.forBlock['sp_rotstyle'] = (b) => 'S.rot = ' + jq(jf(b, 'R')) + ';\n';
  JS.forBlock['sp_x'] = () => ['Math.round(S.x * 100) / 100', JO.MULTIPLICATION];
  JS.forBlock['sp_y'] = () => ['Math.round(S.y * 100) / 100', JO.MULTIPLICATION];
  JS.forBlock['sp_dir'] = () => ['S.dir', JO.MEMBER];
  // 형태
  JS.forBlock['sp_say_secs'] = (b) => 'await RT.sayFor(S, g, ' + jv(b, 'T', '""') + ', ' + jv(b, 'S', '2') + ', "say");\n';
  JS.forBlock['sp_say'] = (b) => 'RT.say(S, ' + jv(b, 'T', '""') + ', "say");\n';
  JS.forBlock['sp_think_secs'] = (b) => 'await RT.sayFor(S, g, ' + jv(b, 'T', '""') + ', ' + jv(b, 'S', '2') + ', "think");\n';
  JS.forBlock['sp_think'] = (b) => 'RT.say(S, ' + jv(b, 'T', '""') + ', "think");\n';
  JS.forBlock['sp_costume'] = (b) => 'RT.costume(S, ' + jv(b, 'N', '1') + ');\n';
  JS.forBlock['sp_next_costume'] = jcode('RT.costume(S, S.ci + 2);\n');
  JS.forBlock['sp_backdrop'] = (b) => 'RT.backdrop(' + jv(b, 'N', '1') + ');\n';
  JS.forBlock['sp_next_backdrop'] = jcode('RT.backdrop(RT.stage().ci + 2);\n');
  JS.forBlock['sp_size_change'] = (b) => 'S.size = Math.max(5, S.size + RT.n(' + jv(b, 'N') + '));\n';
  JS.forBlock['sp_size_set'] = (b) => 'S.size = Math.max(5, RT.n(' + jv(b, 'N', '100') + '));\n';
  JS.forBlock['sp_effect_change'] = (b) => 'RT.effect(S, ' + jq(jf(b, 'E')) + ', ' + jv(b, 'N') + ', true);\n';
  JS.forBlock['sp_effect_set'] = (b) => 'RT.effect(S, ' + jq(jf(b, 'E')) + ', ' + jv(b, 'N') + ', false);\n';
  JS.forBlock['sp_effect_clear'] = jcode('S.fx = { color: 0, ghost: 0, brightness: 0 };\n');
  JS.forBlock['sp_show'] = jcode('S.visible = true;\n');
  JS.forBlock['sp_hide'] = jcode('S.visible = false;\n');
  JS.forBlock['sp_front'] = (b) => 'RT.layer(S, ' + jq(jf(b, 'W')) + ');\n';
  JS.forBlock['sp_costume_num'] = () => ['(S.ci + 1)', JO.ATOMIC];
  JS.forBlock['sp_backdrop_num'] = () => ['(RT.stage().ci + 1)', JO.ATOMIC];
  JS.forBlock['sp_size'] = () => ['Math.round(S.size)', JO.FUNCTION_CALL];
  // 소리
  JS.forBlock['sp_sound'] = (b) => 'RT.sfx(' + jq(jf(b, 'S')) + ');\n';
  JS.forBlock['sp_note'] = (b) => 'await RT.tone(g, ' + jf(b, 'N') + ', ' + jv(b, 'S', '0.5') + ');\n';
  JS.forBlock['sp_tone'] = (b) => 'await RT.tone(g, ' + jv(b, 'F', '440') + ', ' + jv(b, 'S', '0.5') + ');\n';
  JS.forBlock['sp_stop_sounds'] = jcode('RT.stopSounds();\n');
  JS.forBlock['sp_volume_set'] = (b) => 'RT.volume = Math.max(0, Math.min(100, RT.n(' + jv(b, 'N', '100') + ')));\n';
  JS.forBlock['sp_volume'] = () => ['RT.volume', JO.MEMBER];
  // 이벤트
  JS.forBlock['sc_broadcast'] = (b) => 'RT.broadcast(' + jq(jf(b, 'MSG')) + ');\n';
  JS.forBlock['sp_broadcast_wait'] = (b) => 'await RT.broadcastWait(' + jq(jf(b, 'MSG')) + ', g);\n';
  // 제어
  JS.forBlock['sc_wait_sec'] = (b) => 'await RT.wait(g, ' + jv(b, 'SEC', '1') + ');\n';
  JS.forBlock['sc_repeat'] = function (b) {
    const i = JS.nameDB_.getDistinctName('i', Blockly.Names.NameType.VARIABLE);
    return 'for (let ' + i + ' = Math.round(RT.n(' + jv(b, 'TIMES', '0') + ')); ' + i + ' > 0; ' + i + '--) {\n' + JS.statementToCode(b, 'DO') + JS.INDENT + 'await RT.tick(g);\n}\n';
  };
  JS.forBlock['sc_forever'] = (b) => 'while (true) {\n' + JS.statementToCode(b, 'DO') + JS.INDENT + 'await RT.tick(g);\n}\n';
  JS.forBlock['sc_if'] = (b) => 'if (RT.b(' + jv(b, 'COND', 'false') + ')) {\n' + JS.statementToCode(b, 'DO') + '}\n';
  JS.forBlock['sc_ifelse'] = (b) => 'if (RT.b(' + jv(b, 'COND', 'false') + ')) {\n' + JS.statementToCode(b, 'DO') + '} else {\n' + JS.statementToCode(b, 'ELSE') + '}\n';
  JS.forBlock['sc_wait_until'] = (b) => 'while (!RT.b(' + jv(b, 'COND', 'false') + ')) {\n' + JS.INDENT + 'await RT.tick(g);\n}\n';
  JS.forBlock['sc_repeat_until'] = (b) => 'while (!RT.b(' + jv(b, 'COND', 'false') + ')) {\n' + JS.statementToCode(b, 'DO') + JS.INDENT + 'await RT.tick(g);\n}\n';
  JS.forBlock['sc_while'] = (b) => 'while (RT.b(' + jv(b, 'COND', 'false') + ')) {\n' + JS.statementToCode(b, 'DO') + JS.INDENT + 'await RT.tick(g);\n}\n';
  JS.forBlock['sc_break'] = jcode('break;\n');
  JS.forBlock['sc_stop_all'] = jcode('RT.stopAll();\nreturn;\n');
  JS.forBlock['sp_clone'] = jcode('RT.clone(S);\n');
  JS.forBlock['sp_clone_delete'] = jcode('RT.deleteClone(S);\nreturn;\n');
  // 감지
  JS.forBlock['sp_touch_mouse'] = (b) => ['RT.touching(S, ' + jq(jf(b, 'T')) + ')', JO.FUNCTION_CALL];
  JS.forBlock['sp_touch_sprite'] = (b) => ['RT.touching(S, ' + jq(jf(b, 'NAME')) + ')', JO.FUNCTION_CALL];
  JS.forBlock['sp_distance_mouse'] = () => ['RT.distMouse(S)', JO.FUNCTION_CALL];
  JS.forBlock['sp_ask'] = (b) => 'await RT.ask(S, g, ' + jv(b, 'T', '""') + ');\n';
  JS.forBlock['sp_answer'] = () => ['RT.answer', JO.MEMBER];
  JS.forBlock['sp_key_pressed'] = (b) => ['RT.keyDown(' + jq(jf(b, 'K')) + ')', JO.FUNCTION_CALL];
  JS.forBlock['sp_mouse_down'] = () => ['RT.mouse.down', JO.MEMBER];
  JS.forBlock['sp_mouse_x'] = () => ['Math.round(RT.mouse.x)', JO.FUNCTION_CALL];
  JS.forBlock['sp_mouse_y'] = () => ['Math.round(RT.mouse.y)', JO.FUNCTION_CALL];
  JS.forBlock['sp_drag'] = (b) => 'S.draggable = ' + (jf(b, 'D') === '1') + ';\n';
  JS.forBlock['sc_timer'] = () => ['RT.timer()', JO.FUNCTION_CALL];
  JS.forBlock['sc_timer_reset'] = jcode('RT.t0 = performance.now();\n');
  // 연산
  JS.forBlock['sc_text'] = (b) => { const t = jf(b, 'TEXT'); return isNum(t) ? [String(+t), +t < 0 ? JO.UNARY_NEGATION : JO.ATOMIC] : [jq(t), JO.ATOMIC]; };
  const jop = (sym) => (b) => ['(RT.n(' + jv(b, 'A') + ') ' + sym + ' RT.n(' + jv(b, 'B') + '))', JO.ATOMIC];
  JS.forBlock['sc_add'] = jop('+');
  JS.forBlock['sc_sub'] = jop('-');
  JS.forBlock['sc_mul'] = jop('*');
  JS.forBlock['sc_div'] = jop('/');
  JS.forBlock['sc_random'] = (b) => ['RT.rand(' + jv(b, 'A', '1') + ', ' + jv(b, 'B', '10') + ')', JO.FUNCTION_CALL];
  JS.forBlock['sc_gt'] = (b) => ['(RT.cmp(' + jv(b, 'A') + ', ' + jv(b, 'B') + ') > 0)', JO.ATOMIC];
  JS.forBlock['sc_lt'] = (b) => ['(RT.cmp(' + jv(b, 'A') + ', ' + jv(b, 'B') + ') < 0)', JO.ATOMIC];
  JS.forBlock['sc_eq'] = (b) => ['(RT.cmp(' + jv(b, 'A') + ', ' + jv(b, 'B') + ') === 0)', JO.ATOMIC];
  JS.forBlock['sc_and'] = (b) => ['(RT.b(' + jv(b, 'A', 'false') + ') && RT.b(' + jv(b, 'B', 'false') + '))', JO.ATOMIC];
  JS.forBlock['sc_or'] = (b) => ['(RT.b(' + jv(b, 'A', 'false') + ') || RT.b(' + jv(b, 'B', 'false') + '))', JO.ATOMIC];
  JS.forBlock['sc_not'] = (b) => ['!RT.b(' + jv(b, 'A', 'false') + ')', JO.LOGICAL_NOT];
  JS.forBlock['sc_join'] = (b) => ['(RT.s(' + jv(b, 'A', '""') + ') + RT.s(' + jv(b, 'B', '""') + '))', JO.ATOMIC];
  JS.forBlock['sc_letter'] = (b) => ['RT.letter(' + jv(b, 'A', '""') + ', ' + jv(b, 'N', '1') + ')', JO.FUNCTION_CALL];
  JS.forBlock['sc_length'] = (b) => ['RT.s(' + jv(b, 'A', '""') + ').length', JO.MEMBER];
  JS.forBlock['sc_contains'] = (b) => ['RT.contains(' + jv(b, 'A', '""') + ', ' + jv(b, 'B', '""') + ')', JO.FUNCTION_CALL];
  JS.forBlock['sc_mod'] = (b) => ['RT.mod(' + jv(b, 'A') + ', ' + jv(b, 'B', '1') + ')', JO.FUNCTION_CALL];
  JS.forBlock['sc_round'] = (b) => ['Math.round(RT.n(' + jv(b, 'A') + '))', JO.FUNCTION_CALL];
  JS.forBlock['sc_mathop'] = (b) => ['RT.mathop(' + jq(jf(b, 'OP')) + ', ' + jv(b, 'A') + ')', JO.FUNCTION_CALL];
  // 펜
  JS.forBlock['pen_clear'] = jcode('RT.penClear();\n');
  JS.forBlock['pen_stamp'] = jcode('RT.stamp(S);\n');
  JS.forBlock['pen_down'] = jcode('S.pen.down = true;\nRT.penDot(S);\n');
  JS.forBlock['pen_up'] = jcode('S.pen.down = false;\n');
  JS.forBlock['pen_color'] = (b) => 'S.pen.color = ' + jq(jf(b, 'C')) + ';\n';
  JS.forBlock['pen_size_change'] = (b) => 'S.pen.size = Math.max(1, S.pen.size + RT.n(' + jv(b, 'N', '1') + '));\n';
  JS.forBlock['pen_size_set'] = (b) => 'S.pen.size = Math.max(1, RT.n(' + jv(b, 'N', '1') + '));\n';

  /* ---------- 실행기 ---------- */
  const STOP = { stop: true };
  const RT = {
    v: {}, gen: 0, hats: [], threads: 0, keys: {}, mouse: { x: 0, y: 0, down: false }, t0: performance.now(), answer: '',
    volume: 100, audio: null, frameWaiters: [], sprites: () => S.targets.filter((t) => t.kind === 'sprite' || t.kind === 'clone'),
    stage: () => S.targets.find((t) => t.kind === 'stage'),
    // 값 바꾸기 (스크래치처럼 너그럽게)
    n(x) { if (typeof x === 'number') return isFinite(x) ? x : 0; if (typeof x === 'boolean') return x ? 1 : 0; const v = Number(String(x).trim()); return String(x).trim() === '' || isNaN(v) ? 0 : v; },
    s(x) { if (typeof x === 'number') return String(Math.round(x * 1e6) / 1e6); return x === undefined || x === null ? '' : String(x); },
    b(x) { if (typeof x === 'string') return x !== '' && x !== '0' && x.toLowerCase() !== 'false'; return !!x; },
    cmp(a, b) {
      const na = Number(a); const nb = Number(b);
      if (String(a).trim() !== '' && String(b).trim() !== '' && !isNaN(na) && !isNaN(nb)) return na - nb;
      const sa = RT.s(a).toLowerCase(); const sb = RT.s(b).toLowerCase();
      return sa < sb ? -1 : sa > sb ? 1 : 0;
    },
    rand(a, b) {
      a = RT.n(a); b = RT.n(b);
      if (a > b) [a, b] = [b, a];
      if (Number.isInteger(a) && Number.isInteger(b)) return a + Math.floor(Math.random() * (b - a + 1));
      return a + Math.random() * (b - a);
    },
    mod(a, b) { a = RT.n(a); b = RT.n(b); const r = a % b; return r !== 0 && (r < 0) !== (b < 0) ? r + b : r; },
    letter(s, n) { s = RT.s(s); n = Math.round(RT.n(n)); return n >= 1 && n <= s.length ? s[n - 1] : ''; },
    contains(a, b) { return RT.s(a).toLowerCase().indexOf(RT.s(b).toLowerCase()) >= 0; },
    mathop(op, x) {
      x = RT.n(x);
      const r = { abs: Math.abs(x), floor: Math.floor(x), ceiling: Math.ceil(x), sqrt: Math.sqrt(x), sin: Math.sin(x * Math.PI / 180),
        cos: Math.cos(x * Math.PI / 180), tan: Math.tan(x * Math.PI / 180), asin: Math.asin(x) * 180 / Math.PI, acos: Math.acos(x) * 180 / Math.PI,
        atan: Math.atan(x) * 180 / Math.PI, ln: Math.log(x), log: Math.log10(x), 'e ^': Math.exp(x), '10 ^': Math.pow(10, x) }[op];
      return Math.round(r * 1e10) / 1e10;
    },
    timer() { return Math.round((performance.now() - RT.t0) / 10) / 100; },
    // 시간·프레임
    frame() { return new Promise((r) => RT.frameWaiters.push(r)); },
    async tick(g) { if (g !== RT.gen) throw STOP; await RT.frame(); if (g !== RT.gen) throw STOP; },
    async wait(g, sec) {
      const end = performance.now() + RT.n(sec) * 1000;
      do { await RT.tick(g); } while (performance.now() < end);
    },
    // 동작
    setXY(sp, x, y) {
      const ox = sp.x; const oy = sp.y;
      sp.x = Math.max(-240 - 200, Math.min(240 + 200, RT.n(x)));
      sp.y = Math.max(-180 - 200, Math.min(180 + 200, RT.n(y)));
      if (sp.pen && sp.pen.down) RT.penLine(sp, ox, oy, sp.x, sp.y);
    },
    move(sp, n) { const r = sp.dir * Math.PI / 180; n = RT.n(n); RT.setXY(sp, sp.x + n * Math.sin(r), sp.y + n * Math.cos(r)); },
    norm(d) { d = ((RT.n(d) + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d; },
    turn(sp, d) { sp.dir = RT.norm(sp.dir + RT.n(d)); },
    point(sp, d) { sp.dir = RT.norm(d); },
    pointMouse(sp) { const dx = RT.mouse.x - sp.x; const dy = RT.mouse.y - sp.y; if (dx || dy) sp.dir = RT.norm(Math.atan2(dx, dy) * 180 / Math.PI); },
    gotoTarget(sp, t) {
      if (t === '_mouse_') RT.setXY(sp, RT.mouse.x, RT.mouse.y);
      else RT.setXY(sp, Math.round(Math.random() * 480 - 240), Math.round(Math.random() * 360 - 180));
    },
    async glide(sp, g, sec, x, y) {
      const x0 = sp.x; const y0 = sp.y; x = RT.n(x); y = RT.n(y);
      const ms = Math.max(0, RT.n(sec) * 1000);
      const t0 = performance.now();
      for (;;) {
        const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1;
        RT.setXY(sp, x0 + (x - x0) * k, y0 + (y - y0) * k);
        if (k >= 1) break;
        await RT.tick(g);
      }
    },
    bounds(sp) {
      const c = sp.costumes[sp.ci] || {};
      const w = (c.w || 60) * sp.size / 100; const h = (c.h || 60) * sp.size / 100;
      return { l: sp.x - w / 2, r: sp.x + w / 2, b: sp.y - h / 2, t: sp.y + h / 2 };
    },
    bounce(sp) {
      const bb = RT.bounds(sp);
      let d = sp.dir;
      if (bb.l < -240) { d = -d; RT.setXY(sp, sp.x + (-240 - bb.l), sp.y); }
      if (bb.r > 240) { d = -d; RT.setXY(sp, sp.x - (bb.r - 240), sp.y); }
      if (bb.t > 180) { d = 180 - d; RT.setXY(sp, sp.x, sp.y - (bb.t - 180)); }
      if (bb.b < -180) { d = 180 - d; RT.setXY(sp, sp.x, sp.y + (-180 - bb.b)); }
      sp.dir = RT.norm(d);
    },
    // 형태
    say(sp, t, type) { t = RT.s(t); sp.say = t === '' ? null : { t, type }; },
    async sayFor(sp, g, t, sec, type) { RT.say(sp, t, type); try { await RT.wait(g, sec); } finally { if (sp.say && sp.say.t === RT.s(t)) sp.say = null; } },
    costume(sp, n) { const k = sp.costumes.length; if (!k) return; n = Math.round(RT.n(n)); sp.ci = ((n - 1) % k + k) % k; },
    backdrop(n) { RT.costume(RT.stage(), n); RT.start('backdrop'); },
    effect(sp, e, v, add) { sp.fx = sp.fx || { color: 0, ghost: 0, brightness: 0 }; sp.fx[e] = (add ? sp.fx[e] : 0) + RT.n(v); if (e === 'ghost') sp.fx.ghost = Math.max(0, Math.min(100, sp.fx.ghost)); },
    layer(sp, w) { const i = S.targets.indexOf(sp); if (i < 0) return; S.targets.splice(i, 1); if (w === 'front') S.targets.push(sp); else S.targets.splice(S.targets.findIndex((t) => t.kind === 'sprite' || t.kind === 'clone'), 0, sp); },
    // 감지
    touching(sp, what) {
      if (!sp.visible) return false;
      const a = RT.bounds(sp);
      if (what === '_mouse_') return RT.mouse.x >= a.l && RT.mouse.x <= a.r && RT.mouse.y >= a.b && RT.mouse.y <= a.t;
      if (what === '_edge_') return a.l <= -240 || a.r >= 240 || a.b <= -180 || a.t >= 180;
      return RT.sprites().some((o) => o !== sp && o.visible && o.name === what && (() => {
        const b = RT.bounds(o); return a.l < b.r && a.r > b.l && a.b < b.t && a.t > b.b;
      })());
    },
    distMouse(sp) { return Math.round(Math.hypot(RT.mouse.x - sp.x, RT.mouse.y - sp.y) * 100) / 100; },
    keyDown(k) { return k === 'any' ? Object.values(RT.keys).some(Boolean) : !!RT.keys[k.length === 1 ? k.toLowerCase() : k]; },
    ask(sp, g, q) {
      if (sp.kind !== 'stage') RT.say(sp, q, 'say');
      return new Promise((resolve, reject) => {
        const box = $('askBox'); const inp = $('askInput');
        $('askQ').textContent = sp.kind === 'stage' ? RT.s(q) : '';
        box.hidden = false; inp.value = ''; setTimeout(() => inp.focus(), 0);
        const done = () => { box.hidden = true; inp.onkeydown = null; $('askOk').onclick = null; RT.answer = inp.value; if (sp.say) sp.say = null; resolve(); };
        inp.onkeydown = (e) => { if (e.key === 'Enter') done(); };
        $('askOk').onclick = done;
        const chk = setInterval(() => { if (g !== RT.gen) { clearInterval(chk); box.hidden = true; reject(STOP); } else if (box.hidden) clearInterval(chk); }, 100);
      });
    },
    // 소리 (웹 오디오)
    ctx() { if (!RT.audio) { const A = window.AudioContext || window.webkitAudioContext; RT.audio = A ? new A() : null; } return RT.audio; },
    beep(freq, sec, type, when) {
      const c = RT.ctx(); if (!c) return;
      const o = c.createOscillator(); const gn = c.createGain();
      o.type = type || 'square'; o.frequency.value = freq;
      const t = c.currentTime + (when || 0); const v = 0.15 * RT.volume / 100;
      gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, sec));
      o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + Math.max(0.05, sec) + 0.02);
      (RT.oscs = RT.oscs || []).push(o);
    },
    sfx(k) {
      const s = { ding: [[1319, 0.4, 'sine']], pop: [[600, 0.06, 'triangle'], [900, 0.06, 'triangle', 0.05]], beep: [[880, 0.15, 'square']],
        tada: [[523, 0.12, 'square'], [659, 0.12, 'square', 0.12], [784, 0.3, 'square', 0.24]], drum: [[90, 0.2, 'sine']] }[k] || [];
      s.forEach(([f, d, t, w]) => RT.beep(f, d, t, w));
    },
    async tone(g, f, sec) { RT.beep(RT.n(f), RT.n(sec), 'square'); await RT.wait(g, sec); },
    stopSounds() { (RT.oscs || []).forEach((o) => { try { o.stop(); } catch (e) { /* 이미 끝남 */ } }); RT.oscs = []; },
    // 펜
    penCtx() { return $('penLayer').getContext('2d'); },
    penVer: 0,                                  // 펜 그림이 바뀐 횟수 (무대 다시 그리기 판단용)
    penLine(sp, x0, y0, x1, y1) {
      RT.penVer++;
      const c = RT.penCtx(); c.strokeStyle = sp.pen.color; c.lineWidth = sp.pen.size; c.lineCap = 'round';
      c.beginPath(); c.moveTo(240 + x0, 180 - y0); c.lineTo(240 + x1, 180 - y1); c.stroke();
    },
    penDot(sp) { RT.penLine(sp, sp.x, sp.y, sp.x + 0.01, sp.y); },
    penClear() { RT.penVer++; RT.penCtx().clearRect(0, 0, 480, 360); },
    stamp(sp) { RT.penVer++; drawSprite(RT.penCtx(), sp, 1); },
    // 이벤트 · 스레드
    hat(T, kind, arg, fn) { RT.hats.push({ T, kind, arg, fn }); },
    run(h, sp) {
      const g = RT.gen;
      RT.threads++;
      return h.fn(sp, g).catch((e) => { if (e !== STOP) { console.error(e); status('블록 실행 오류 (' + sp.name + '): ' + e.message, 'err'); } })
        .finally(() => { RT.threads--; });
    },
    instances(T) { return S.targets.filter((t) => t === T || (t.kind === 'clone' && t.parent === T)); },
    start(kind, arg, only) {
      const ps = [];
      RT.hats.filter((h) => h.kind === kind && (h.arg === null || arg === undefined || h.arg === arg || (kind === 'key' && (h.arg === 'any'))))
        .forEach((h) => { (kind === 'click' ? [only].filter((x) => x && (x === h.T || x.parent === h.T)) : RT.instances(h.T)).forEach((sp) => ps.push(RT.run(h, sp))); });
      return ps;
    },
    broadcast(m) { RT.start('msg', m); },
    async broadcastWait(m, g) { await Promise.all(RT.start('msg', m)); if (g !== RT.gen) throw STOP; },
    clone(sp) {
      if (RT.sprites().filter((t) => t.kind === 'clone').length >= 300) return;
      const base = sp.parent || sp;
      const c = Object.assign({}, sp, { id: 'c' + Math.random().toString(36).slice(2), kind: 'clone', parent: base, say: null,
        pen: Object.assign({}, sp.pen), fx: Object.assign({}, sp.fx) });
      S.targets.splice(S.targets.indexOf(sp), 0, c);
      RT.hats.filter((h) => h.kind === 'clone' && h.T === base).forEach((h) => RT.run(h, c));
    },
    deleteClone(sp) { if (sp.kind !== 'clone') return; const i = S.targets.indexOf(sp); if (i >= 0) S.targets.splice(i, 1); },
    removeClones() { S.targets = S.targets.filter((t) => t.kind !== 'clone'); },
    stopAll() {
      RT.gen++;
      RT.removeClones();
      RT.stopSounds();
      RT.sprites().forEach((t) => { t.say = null; });
      $('askBox').hidden = true;
      RT.frameWaiters.splice(0).forEach((r) => r());
    },
    // 모든 스프라이트·무대의 블록을 자바스크립트로 바꿔 등록
    compile() {
      RT.hats = [];
      const errs = [];
      S.targets.filter((t) => t.kind === 'sprite' || t.kind === 'stage').forEach((t) => {
        const code = targetCode(t);
        try { new Function('RT', 'T', 'S_', '"use strict";\n' + code)(RT, t); } catch (e) { console.error(e, code); errs.push(t.name + ': ' + e.message); }
      });
      if (errs.length) status('블록을 실행할 수 없습니다: ' + errs.join(' / '), 'err');
    },
    flag() {
      RT.stopAll();
      saveCurrentTarget();
      RT.compile();
      RT.t0 = performance.now();
      RT.start('flag');
      $('btnFlag').classList.add('on');
    },
  };
  // 한 대상(스프라이트·무대)의 블록 → 자바스크립트
  function targetCode(t, keepVars) {
    const w = new Blockly.Workspace(new Blockly.Options({ oneBasedIndex: true }));
    try {
      Blockly.serialization.workspaces.load(t.blocks || {}, w);
      const code = JS.workspaceToCode(w);
      return code;
    } finally { w.dispose(); }
  }
  // 1/60초마다 기다리는 스레드를 깨움
  (function frameLoop() {
    const ws_ = RT.frameWaiters.splice(0);
    ws_.forEach((r) => r());
    if (RT.threads <= 0) $('btnFlag') && $('btnFlag').classList.remove('on');
    requestAnimationFrame(frameLoop);
  })();
  // 화면이 가려져(다른 탭) requestAnimationFrame이 멈춰도 실행이 이어지도록
  setInterval(() => { if (document.hidden) RT.frameWaiters.splice(0).forEach((r) => r()); }, 50);

  /* ==========================================================
   * 5. 예제
   *   SAMPLES[키]()  → 보드 블록 (메이크코드식)
   *   SPRITE_SAMPLES → 스프라이트 블록 (스크래치식)
   * ========================================================== */
  const nb = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
  const tx = (t) => ({ shadow: { type: 'text', fields: { TEXT: t } } });
  const sct = (t) => ({ shadow: { type: 'sc_text', fields: { TEXT: t } } });
  const chain = (arr) => {
    for (let i = arr.length - 2; i >= 0; i--) arr[i].next = { block: arr[i + 1] };
    return arr[0];
  };
  const hatB = (type, body, x, y, fields) => Object.assign({ type, x, y }, fields ? { fields } : {},
    body.length ? { inputs: { DO: { block: chain(body) } } } : {});
  const prog = (...tops) => ({ blocks: { languageVersion: 0, blocks: tops } });
  const ifElse = (cond, yes, no) => ({ type: 'controls_if', extraState: { hasElse: true }, inputs: { IF0: { block: cond }, DO0: { block: chain(yes) }, ELSE: { block: chain(no) } } });
  const ifOnly = (cond, yes) => ({ type: 'controls_if', inputs: { IF0: { block: cond }, DO0: { block: chain(yes) } } });
  const lt = (a, b) => ({ type: 'logic_compare', fields: { OP: 'LT' }, inputs: { A: { block: a }, B: b } });

  // 보드 예제 (메이크코드처럼 "시작하면" + "무한반복 실행")
  const SAMPLES = {
    microbit: () => prog(
      hatB('mk_on_start', [{ type: 'mb_icon', fields: { ICON: 'HEART' } }], 40, 40),
      hatB('ev_button', [{ type: 'mb_show_number', inputs: { N: { block: { type: 'in_temp' } } } }], 40, 180, { BTN: 'A' }),
      hatB('ev_button', [{ type: 'mb_show', inputs: { TXT: tx('Hi') } }], 40, 300, { BTN: 'B' }),
      hatB('ev_gesture', [{ type: 'mb_icon', fields: { ICON: 'SURPRISED' } }, { type: 'mu_sound', fields: { S: 'GIGGLE', W: 'wait' } },
        { type: 'mb_icon', fields: { ICON: 'HEART' } }], 380, 40, { G: 'shake' })),
    maqueen: () => prog(
      hatB('mk_on_start', [{ type: 'mq_headlight', fields: { SIDE: 'B', C: '2' } }, { type: 'mb_icon', fields: { ICON: 'HAPPY' } }], 40, 40),
      hatB('mk_forever', [ifElse(lt({ type: 'mq_distance' }, nb(10)),
        [{ type: 'mq_stop', fields: { M: '2' } }, { type: 'mq_headlight', fields: { SIDE: 'B', C: '1' } }],
        [{ type: 'mq_move', fields: { D: 'F' }, inputs: { SPEED: nb(80) } }, { type: 'mq_headlight', fields: { SIDE: 'B', C: '2' } }])], 40, 200),
      hatB('ev_button', [{ type: 'mq_stop', fields: { M: '2' } },
        { type: 'mb_show_number', inputs: { N: { block: { type: 'mq_battery', fields: { T: '1' } } } } }], 520, 40, { BTN: 'A' })),
    maqueen_line: () => prog(
      hatB('mk_on_start', [{ type: 'mb_arrow', fields: { A: 'ARROW_N' } }], 40, 40),
      hatB('mk_forever', [{ type: 'controls_if', extraState: { elseIfCount: 2, hasElse: true }, inputs: {
        IF0: { block: { type: 'mq_line', fields: { S: '2' } } }, DO0: { block: { type: 'mq_move', fields: { D: 'F' }, inputs: { SPEED: nb(60) } } },
        IF1: { block: { type: 'mq_line', fields: { S: '1' } } }, DO1: { block: { type: 'mq_move', fields: { D: 'L' }, inputs: { SPEED: nb(50) } } },
        IF2: { block: { type: 'mq_line', fields: { S: '3' } } }, DO2: { block: { type: 'mq_move', fields: { D: 'R' }, inputs: { SPEED: nb(50) } } },
        ELSE: { block: { type: 'mq_stop', fields: { M: '2' } } } } }], 40, 180)),
    maqueen_cam: () => prog(
      hatB('mk_on_start', [{ type: 'mq_headlight', fields: { SIDE: 'B', C: '4' } }, { type: 'cam_begin', fields: { PIN: '0' } },
        { type: 'mu_sound', fields: { S: 'HELLO', W: 'wait' } }], 40, 40),
      hatB('mk_forever', [{ type: 'cam_drive' }], 40, 240),
      hatB('ev_button', [{ type: 'mu_melody', fields: { M: 'POWER_UP', W: 'bg' } }], 460, 40, { BTN: 'A' }),
      hatB('ev_button', [{ type: 'mu_stop' }, { type: 'mu_tone_ms', inputs: { F: nb(880), MS: nb(200) } }], 460, 200, { BTN: 'B' })),
    maqueen_kit: () => prog(hatB('mk_on_start', [
      { type: 'mq_drive', inputs: { L: nb(0), R: nb(0) } },
      { type: 'sr_value', inputs: { K: tx('cm'), N: { block: { type: 'mq_distance' } } } },
      { type: 'sr_value', inputs: { K: tx('line'), N: { block: { type: 'mq_line_state' } } } },
      { type: 'sr_value', inputs: { K: tx('battery'), N: { block: { type: 'mq_battery', fields: { T: '1' } } } } },
    ], 0, 0)),
    maqueen4: () => prog(
      hatB('mk_forever', [ifElse({ type: 'logic_compare', fields: { OP: 'EQ' }, inputs: { A: { block: { type: 'mq4_line', fields: { S: '13' } } }, B: nb(0) } },
        [{ type: 'mq4_motor', fields: { M: '2', D: '0' }, inputs: { SPEED: nb(60) } }, { type: 'mq4_led', fields: { L: 'B', V: '1' } }],
        [{ type: 'mq4_stop', fields: { M: '2' } }, { type: 'mq4_led', fields: { L: 'B', V: '0' } }])], 40, 40)),
    esp32: () => prog(
      hatB('mk_on_start', [{ type: 'mk_print', inputs: { TXT: tx('ESP32 start') } }], 40, 40),
      hatB('mk_forever', [{ type: 'mk_digital_write', fields: { VAL: '1' }, inputs: { PIN: nb(2) } }, { type: 'mk_wait', inputs: { MS: nb(500) } },
        { type: 'mk_digital_write', fields: { VAL: '0' }, inputs: { PIN: nb(2) } }, { type: 'mk_wait', inputs: { MS: nb(500) } }], 40, 180)),
    esp32cam: () => prog(
      hatB('mk_on_start', [
        { type: 'cap_camera', fields: { FS: 'FRAMESIZE_QVGA' }, inputs: { Q: nb(12) } },
        { type: 'cap_flip', fields: { V: '1', H: '1' } },
        { type: 'cap_car', inputs: { PIN: nb(13), BAUD: nb(115200) } },
        { type: 'cap_wifi', inputs: { NO: nb(1), PASS: tx('12345678') } },
        { type: 'cap_server' },
      ], 40, 40),
      hatB('mk_forever', [{ type: 'cap_relay' }, { type: 'cap_restart' }, { type: 'mk_wait', inputs: { MS: nb(2) } }], 40, 300)),
    pico: () => prog(
      hatB('mk_on_start', [{ type: 'mk_print', inputs: { TXT: tx('Pico start') } }], 40, 40),
      hatB('mk_forever', [{ type: 'mk_digital_write', fields: { VAL: '1' }, inputs: { PIN: nb(25) } }, { type: 'mk_wait', inputs: { MS: nb(500) } },
        { type: 'mk_digital_write', fields: { VAL: '0' }, inputs: { PIN: nb(25) } }, { type: 'mk_wait', inputs: { MS: nb(500) } }], 40, 180)),
    uno: () => prog(
      hatB('mk_on_start', [{ type: 'mk_print', inputs: { TXT: tx('Uno start') } }], 40, 40),
      hatB('mk_forever', [{ type: 'mk_digital_write', fields: { VAL: '1' }, inputs: { PIN: nb(13) } }, { type: 'mk_wait', inputs: { MS: nb(500) } },
        { type: 'mk_digital_write', fields: { VAL: '0' }, inputs: { PIN: nb(13) } }, { type: 'mk_wait', inputs: { MS: nb(500) } }], 40, 180),
      hatB('ev_every', [{ type: 'mk_print', inputs: { TXT: { block: { type: 'mk_analog_read', inputs: { PIN: nb(0) } } } } }], 460, 40, { MS: 1000 })),
    rpi: () => prog(
      hatB('mk_on_start', [{ type: 'mk_print', inputs: { TXT: tx('Raspberry Pi start') } }], 40, 40),
      hatB('mk_forever', [ifElse({ type: 'rp_button', fields: { PIN: 2 } },
        [{ type: 'rp_led', fields: { PIN: 17, V: '1' } }], [{ type: 'rp_led', fields: { PIN: 17, V: '0' } }]),
      { type: 'mk_wait', inputs: { MS: nb(50) } }], 40, 180)),
  };

  // 스프라이트 예제 (스크래치식)
  const forever = (body) => ({ type: 'sc_forever', inputs: { DO: { block: chain(body) } } });
  const SPRITE_SAMPLES = {
    bounce: () => prog(
      hatB('sp_flag', [
        { type: 'sp_gotoxy', inputs: { X: nb(0), Y: nb(0) } },
        { type: 'sp_point', inputs: { D: nb(45) } },
        { type: 'sp_say_secs', inputs: { T: sct('안녕! 나는 로봇이야'), S: nb(2) } },
        forever([{ type: 'sp_move', inputs: { N: nb(5) } }, { type: 'sp_bounce' }, { type: 'sp_next_costume' }, { type: 'sc_wait_sec', inputs: { SEC: nb(0.1) } }]),
      ], 40, 40),
      hatB('sp_clicked', [{ type: 'sp_sound', fields: { S: 'pop' } }, { type: 'sp_say_secs', inputs: { T: sct('간지러워!'), S: nb(1) } }], 520, 40),
      hatB('sp_key', [{ type: 'sp_change_y', inputs: { N: nb(20) } }], 520, 220, { K: 'ArrowUp' })),
    empty: () => prog(hatB('sp_flag', [], 40, 40)),
  };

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

  /* ==========================================================
   * 5-3. 그림 꾸러미 (엔트리 오브젝트 목록처럼 분류별 스프라이트 · 배경)
   *   모두 이 앱에서 새로 그린 일러스트 벡터(SVG)입니다. 같은 선 두께·색 규칙으로 그림.
   *   분류: 사람 · 동물 · 식물 · 탈것 · 음식 · 물건 · 자연 · 판타지 · 인터페이스 · 로봇/보드
   * ========================================================== */
  const INK = '#2B2D42';                                   // 외곽선 색
  const ln = (w) => " stroke='" + INK + "' stroke-width='" + (w || 3) + "' stroke-linejoin='round' stroke-linecap='round'";
  const E = (cx, cy, r) => "<circle cx='" + cx + "' cy='" + cy + "' r='" + (r || 3.2) + "' fill='" + INK + "'/><circle cx='" + (cx + 1) + "' cy='" + (cy - 1) + "' r='1' fill='#fff'/>"; // 눈
  const BLUSH = (x1, x2, y) => "<ellipse cx='" + x1 + "' cy='" + y + "' rx='4' ry='2.5' fill='#FF8FA3' opacity='.6'/><ellipse cx='" + x2 + "' cy='" + y + "' rx='4' ry='2.5' fill='#FF8FA3' opacity='.6'/>";
  const SMILE = (cx, cy, w) => "<path d='M" + (cx - (w || 5)) + ' ' + cy + ' Q' + cx + ' ' + (cy + (w || 5)) + ' ' + (cx + (w || 5)) + ' ' + cy + "' fill='none'" + ln(2.4) + '/>';

  /* ---------- 사람 (걷기 모양 2개) ---------- */
  function PERSON(o, f) {
    const sk = o.skin || '#FFD7B5';
    const sw = f ? 6 : -6;                                  // 팔·다리 흔들기
    let g = '';
    // 다리 · 신발
    g += "<rect x='" + (29 + (f ? 3 : 0)) + "' y='90' width='9' height='" + (f ? 20 : 22) + "' rx='4' fill='" + (o.pants || '#3D5A80') + "'" + ln(2.5) + '/>';
    g += "<rect x='" + (42 - (f ? 3 : 0)) + "' y='90' width='9' height='" + (f ? 22 : 20) + "' rx='4' fill='" + (o.pants || '#3D5A80') + "'" + ln(2.5) + '/>';
    g += "<ellipse cx='" + (32 + (f ? 3 : 0)) + "' cy='" + (f ? 111 : 113) + "' rx='8' ry='4.5' fill='" + (o.shoe || INK) + "'/><ellipse cx='" + (48 - (f ? 3 : 0)) + "' cy='" + (f ? 113 : 111) + "' rx='8' ry='4.5' fill='" + (o.shoe || INK) + "'/>";
    if (o.skirt) g += "<path d='M24 82 L56 82 L62 100 L18 100Z' fill='" + o.skirt + "'" + ln(2.5) + '/>';
    // 팔
    g += "<rect x='14' y='" + (62 + (f ? 0 : 2)) + "' width='10' height='26' rx='5' fill='" + (o.sleeve || o.shirt) + "' transform='rotate(" + (sw) + " 19 64)'" + ln(2.5) + '/>';
    g += "<rect x='56' y='" + (62 + (f ? 2 : 0)) + "' width='10' height='26' rx='5' fill='" + (o.sleeve || o.shirt) + "' transform='rotate(" + (-sw) + " 61 64)'" + ln(2.5) + '/>';
    g += "<circle cx='" + (19 - sw * 0.4) + "' cy='" + (89) + "' r='4.5' fill='" + (o.glove || sk) + "'" + ln(2) + "/><circle cx='" + (61 + sw * 0.4) + "' cy='89' r='4.5' fill='" + (o.glove || sk) + "'" + ln(2) + '/>';
    // 몸통
    g += "<rect x='22' y='58' width='36' height='36' rx='11' fill='" + o.shirt + "'" + ln() + '/>';
    if (o.coat) g += "<path d='M22 70 Q22 58 33 58 L36 94 L22 94Z' fill='" + o.coat + "'" + ln(2.5) + "/><path d='M58 70 Q58 58 47 58 L44 94 L58 94Z' fill='" + o.coat + "'" + ln(2.5) + '/>';
    if (o.num) g += "<text x='40' y='84' font-family='Arial' font-weight='800' font-size='15' fill='#fff' text-anchor='middle'>" + o.num + '</text>';
    if (o.badge) g += "<polygon points='47,66 49,70 53,70 50,73 51,77 47,75 43,77 44,73 41,70 45,70' fill='#FFD43B'" + ln(1.5) + '/>';
    if (o.steth) g += "<path d='M32 60 Q30 76 40 78 Q50 76 48 60' fill='none' stroke='#5C677D' stroke-width='2.5'/><circle cx='40' cy='80' r='3.5' fill='#ADB5BD'" + ln(1.5) + '/>';
    if (o.apron) g += "<rect x='29' y='66' width='22' height='28' rx='4' fill='#fff'" + ln(2) + '/>';
    if (o.tie) g += "<path d='M40 60 L44 66 L40 80 L36 66Z' fill='" + o.tie + "'" + ln(1.5) + '/>';
    // 머리
    if (o.hairBack) g += o.hairBack;
    g += "<circle cx='40' cy='36' r='22' fill='" + sk + "'" + ln() + '/>';
    g += E(32, 37) + E(48, 37) + BLUSH(28, 52, 44) + SMILE(40, 45, 5);
    if (o.glasses) g += "<circle cx='32' cy='37' r='6' fill='none'" + ln(2) + "/><circle cx='48' cy='37' r='6' fill='none'" + ln(2) + "/><line x1='38' y1='37' x2='42' y2='37'" + ln(2) + '/>';
    if (o.hair) g += o.hair;
    if (o.helmet) g += "<circle cx='40' cy='36' r='28' fill='#BDE0FE' opacity='.35'" + ln() + "/><path d='M24 22 Q30 14 38 14' fill='none' stroke='#fff' stroke-width='3' opacity='.9'/>";
    return SVG(80, 120, g);
  }
  const HAIR = {
    short: (c) => "<path d='M18 34 Q16 12 40 12 Q64 12 62 34 Q56 22 44 24 Q34 18 18 34Z' fill='" + c + "'" + ln() + '/>',
    long: (c) => "<path d='M18 36 Q14 12 40 12 Q66 12 62 36 Q58 22 40 22 Q24 22 18 36Z' fill='" + c + "'" + ln() + '/>',
    longBack: (c) => "<path d='M16 36 Q14 70 22 76 L58 76 Q66 70 64 36Z' fill='" + c + "'" + ln() + '/>',
    bun: (c) => "<circle cx='40' cy='11' r='8' fill='" + c + "'" + ln() + "/><path d='M18 34 Q16 14 40 14 Q64 14 62 34 Q54 22 40 22 Q26 22 18 34Z' fill='" + c + "'" + ln() + '/>',
    spiky: (c) => "<path d='M18 34 L18 20 L26 22 L28 10 L36 18 L42 8 L46 18 L54 10 L54 22 L62 20 L62 34 Q52 24 40 26 Q28 24 18 34Z' fill='" + c + "'" + ln() + '/>',
    cap: (c) => "<path d='M18 30 Q18 12 40 12 Q62 12 62 30Z' fill='" + c + "'" + ln() + "/><path d='M40 30 L70 30 Q70 26 62 26' fill='" + c + "'" + ln() + '/>',
    police: () => "<path d='M16 26 Q40 4 64 26 L60 30 L20 30Z' fill='#1D3557'" + ln() + "/><rect x='20' y='26' width='40' height='6' rx='2' fill='" + INK + "'/><circle cx='40' cy='18' r='4' fill='#FFD43B'" + ln(1.5) + '/>',
    chef: () => "<path d='M22 26 Q14 10 26 8 Q30 0 40 4 Q50 0 54 8 Q66 10 58 26Z' fill='#fff'" + ln() + "/><rect x='22' y='22' width='36' height='8' rx='2' fill='#fff'" + ln(2.5) + '/>',
    wizard: () => "<path d='M12 26 Q40 32 68 26 L56 22 L44 -4 L26 22Z' fill='#5E4AE3'" + ln() + "/><circle cx='42' cy='12' r='2.5' fill='#FFD43B'/><circle cx='34' cy='18' r='2' fill='#FFD43B'/>",
  };
  const PEOPLE = [
    ['남자아이', { shirt: '#4C97FF', hair: HAIR.short('#5C3D2E') }],
    ['여자아이', { shirt: '#FF6B9A', skirt: '#C2185B', pants: '#FFD7B5', hair: HAIR.long('#3E2723'), hairBack: HAIR.longBack('#3E2723') }],
    ['장난꾸러기', { shirt: '#FFAB19', pants: '#2A9D8F', hair: HAIR.spiky('#212529') }],
    ['야구모자 친구', { shirt: '#06D6A0', pants: '#264653', hair: HAIR.cap('#E63946'), skin: '#E8B48A' }],
    ['선생님', { shirt: '#F1FAEE', coat: '#457B9D', sleeve: '#457B9D', pants: '#1D3557', tie: '#E63946', glasses: true, hair: HAIR.short('#6D4C41') }],
    ['과학자', { shirt: '#A8DADC', coat: '#fff', sleeve: '#fff', pants: '#495057', glasses: true, hair: HAIR.spiky('#ADB5BD') }],
    ['의사', { shirt: '#90E0EF', coat: '#fff', sleeve: '#fff', pants: '#90E0EF', steth: true, hair: HAIR.bun('#4E342E') }],
    ['경찰', { shirt: '#1D3557', pants: '#1D3557', badge: true, hair: HAIR.police() }],
    ['요리사', { shirt: '#fff', apron: true, pants: '#343A40', hair: HAIR.chef() }],
    ['축구선수', { shirt: '#E63946', pants: '#fff', num: '10', shoe: '#2A9D8F', hair: HAIR.short('#212529'), skin: '#C68B59' }],
    ['우주비행사', { shirt: '#F8F9FA', sleeve: '#F8F9FA', pants: '#E9ECEF', glove: '#ADB5BD', shoe: '#6C757D', badge: true, helmet: true, hair: HAIR.short('#795548') }],
    ['할머니', { shirt: '#B5838D', skirt: '#6D597A', pants: '#FFD7B5', glasses: true, hair: HAIR.bun('#DEE2E6') }],
    ['마법사', { shirt: '#5E4AE3', sleeve: '#5E4AE3', pants: '#3A0CA3', hair: HAIR.wizard() }],
  ].map(([n, o]) => ({ name: n, cat: '사람', costumes: [[n + '-1', PERSON(o, 0)], [n + '-2', PERSON(o, 1)]] }));

  /* ---------- 동물 ---------- */
  const CAT = (f) => SVG(90, 90,
    "<path d='M70 66 Q88 " + (f ? 48 : 58) + ' 80 ' + (f ? 34 : 44) + "' fill='none' stroke='" + INK + "' stroke-width='9' stroke-linecap='round'/><path d='M70 66 Q88 " + (f ? 48 : 58) + ' 80 ' + (f ? 34 : 44) + "' fill='none' stroke='#FFA94D' stroke-width='5' stroke-linecap='round'/>" +
    "<ellipse cx='48' cy='66' rx='26' ry='18' fill='#FFA94D'" + ln() + '/>' +
    "<rect x='" + (f ? 28 : 30) + "' y='74' width='9' height='13' rx='4' fill='#FFA94D'" + ln(2.5) + "/><rect x='" + (f ? 58 : 56) + "' y='74' width='9' height='13' rx='4' fill='#FFA94D'" + ln(2.5) + '/>' +
    "<path d='M18 22 L22 4 L34 16Z' fill='#FFA94D'" + ln() + "/><path d='M62 22 L58 4 L46 16Z' fill='#FFA94D'" + ln() + '/>' +
    "<ellipse cx='40' cy='32' rx='26' ry='22' fill='#FFA94D'" + ln() + "/><path d='M30 14 L33 22 M40 12 L40 20 M50 14 L47 22' stroke='#E8590C' stroke-width='3' stroke-linecap='round'/>" +
    E(31, 32) + E(49, 32) + "<path d='M37 39 L43 39 L40 42Z' fill='#FF6B81'/>" + "<path d='M34 44 Q37 47 40 44 Q43 47 46 44' fill='none'" + ln(2) + '/>' + BLUSH(25, 55, 40) +
    "<path d='M14 38 L4 36 M14 42 L4 44 M66 38 L76 36 M66 42 L76 44'" + ln(1.5) + '/>');
  const DOG = (f) => SVG(92, 90,
    "<path d='M72 60 Q86 " + (f ? 44 : 54) + ' 82 ' + (f ? 40 : 48) + "' fill='none' stroke='" + INK + "' stroke-width='8' stroke-linecap='round'/><path d='M72 60 Q86 " + (f ? 44 : 54) + ' 82 ' + (f ? 40 : 48) + "' fill='none' stroke='#E9C46A' stroke-width='4' stroke-linecap='round'/>" +
    "<ellipse cx='50' cy='64' rx='26' ry='18' fill='#E9C46A'" + ln() + "/><ellipse cx='58' cy='62' rx='10' ry='8' fill='#fff' opacity='.7'/>" +
    "<rect x='" + (f ? 30 : 32) + "' y='72' width='9' height='14' rx='4' fill='#E9C46A'" + ln(2.5) + "/><rect x='" + (f ? 60 : 58) + "' y='72' width='9' height='14' rx='4' fill='#E9C46A'" + ln(2.5) + '/>' +
    "<ellipse cx='38' cy='34' rx='24' ry='22' fill='#E9C46A'" + ln() + '/>' +
    "<path d='M16 22 Q4 30 10 50 Q18 50 20 34Z' fill='#9C6644'" + ln() + "/><path d='M60 22 Q72 30 66 50 Q58 50 56 34Z' fill='#9C6644'" + ln() + '/>' +
    "<ellipse cx='38' cy='44' rx='12' ry='9' fill='#fff'" + ln(2) + '/>' + E(29, 32) + E(47, 32) + "<ellipse cx='38' cy='40' rx='4.5' ry='3.2' fill='" + INK + "'/>" +
    "<path d='M38 43 L38 47 M33 47 Q38 51 43 47' fill='none'" + ln(2) + "/><path d='M36 49 Q38 56 41 49' fill='#FF6B81'" + ln(1.5) + '/>');
  const RABBIT = (f) => SVG(70, 100,
    "<ellipse cx='" + (f ? 24 : 26) + "' cy='18' rx='7' ry='" + (f ? 20 : 18) + "' fill='#fff'" + ln() + " transform='rotate(" + (f ? -12 : -6) + " 26 30)'/><ellipse cx='" + (f ? 24 : 26) + "' cy='18' rx='3' ry='12' fill='#FFC2D1' transform='rotate(" + (f ? -12 : -6) + " 26 30)'/>" +
    "<ellipse cx='44' cy='18' rx='7' ry='18' fill='#fff'" + ln() + " transform='rotate(8 44 30)'/><ellipse cx='44' cy='18' rx='3' ry='12' fill='#FFC2D1' transform='rotate(8 44 30)'/>" +
    "<ellipse cx='35' cy='" + (f ? 74 : 76) + "' rx='20' ry='20' fill='#fff'" + ln() + "/><circle cx='55' cy='80' r='6' fill='#fff'" + ln(2.5) + '/>' +
    "<ellipse cx='26' cy='94' rx='8' ry='5' fill='#fff'" + ln(2.5) + "/><ellipse cx='44' cy='94' rx='8' ry='5' fill='#fff'" + ln(2.5) + '/>' +
    "<circle cx='35' cy='" + (f ? 46 : 48) + "' r='20' fill='#fff'" + ln() + '/>' + E(28, f ? 45 : 47) + E(42, f ? 45 : 47) +
    "<path d='M33 " + (f ? 52 : 54) + ' L37 ' + (f ? 52 : 54) + ' L35 ' + (f ? 55 : 57) + "Z' fill='#FF6B81'/>" + BLUSH(22, 48, f ? 53 : 55));
  const BEAR = SVG(84, 92,
    "<circle cx='18' cy='16' r='11' fill='#9C6644'" + ln() + "/><circle cx='18' cy='16' r='5' fill='#E6B8A2'/><circle cx='66' cy='16' r='11' fill='#9C6644'" + ln() + "/><circle cx='66' cy='16' r='5' fill='#E6B8A2'/>" +
    "<ellipse cx='42' cy='70' rx='26' ry='20' fill='#9C6644'" + ln() + "/><ellipse cx='42' cy='72' rx='14' ry='12' fill='#E6B8A2'/>" +
    "<ellipse cx='22' cy='86' rx='9' ry='5' fill='#9C6644'" + ln(2.5) + "/><ellipse cx='62' cy='86' rx='9' ry='5' fill='#9C6644'" + ln(2.5) + '/>' +
    "<circle cx='42' cy='34' r='26' fill='#9C6644'" + ln() + "/><ellipse cx='42' cy='44' rx='12' ry='9' fill='#E6B8A2'" + ln(2) + '/>' +
    E(32, 32) + E(52, 32) + "<ellipse cx='42' cy='40' rx='4.5' ry='3.2' fill='" + INK + "'/><path d='M38 47 Q42 50 46 47' fill='none'" + ln(2) + '/>' + BLUSH(26, 58, 42));
  const PENGUIN = (f) => SVG(70, 92,
    "<ellipse cx='" + (f ? 12 : 10) + "' cy='52' rx='7' ry='18' fill='#343A40'" + ln() + " transform='rotate(" + (f ? 30 : 12) + " 12 40)'/><ellipse cx='" + (f ? 58 : 60) + "' cy='52' rx='7' ry='18' fill='#343A40'" + ln() + " transform='rotate(" + (f ? -30 : -12) + " 58 40)'/>" +
    "<ellipse cx='35' cy='50' rx='26' ry='36' fill='#343A40'" + ln() + "/><ellipse cx='35' cy='58' rx='18' ry='26' fill='#fff'/>" +
    E(27, 32) + E(43, 32) + "<path d='M30 40 L40 40 L35 47Z' fill='#FFA62B'" + ln(2) + '/>' + BLUSH(22, 48, 42) +
    "<ellipse cx='" + (f ? 24 : 26) + "' cy='88' rx='9' ry='4' fill='#FFA62B'" + ln(2) + "/><ellipse cx='" + (f ? 46 : 44) + "' cy='88' rx='9' ry='4' fill='#FFA62B'" + ln(2) + '/>');
  const CHICK = (f) => SVG(64, 66,
    "<ellipse cx='32' cy='38' rx='26' ry='24' fill='#FFE066'" + ln() + "/><path d='M28 16 Q30 6 36 10 Q34 14 32 16' fill='#FFE066'" + ln(2) + '/>' +
    "<path d='M8 " + (f ? 32 : 40) + ' Q2 ' + (f ? 30 : 44) + " 12 46' fill='#FFD43B'" + ln(2.5) + "/><path d='M56 " + (f ? 32 : 40) + ' Q62 ' + (f ? 30 : 44) + " 52 46' fill='#FFD43B'" + ln(2.5) + '/>' +
    E(24, 33) + E(40, 33) + "<path d='M28 40 L36 40 L32 45Z' fill='#FF922B'" + ln(1.5) + '/>' + BLUSH(18, 46, 41) +
    "<path d='M24 61 L22 65 M24 61 L26 65 M40 61 L38 65 M40 61 L42 65' stroke='#FF922B' stroke-width='2.5' stroke-linecap='round'/>");
  const FROG = (f) => SVG(84, 70,
    "<ellipse cx='42' cy='46' rx='34' ry='" + (f ? 18 : 20) + "' fill='#74C69D'" + ln() + "/><ellipse cx='42' cy='52' rx='20' ry='10' fill='#D8F3DC'/>" +
    "<circle cx='24' cy='" + (f ? 22 : 24) + "' r='12' fill='#74C69D'" + ln() + "/><circle cx='60' cy='" + (f ? 22 : 24) + "' r='12' fill='#74C69D'" + ln() + '/>' +
    "<circle cx='24' cy='" + (f ? 22 : 24) + "' r='6' fill='#fff'/><circle cx='60' cy='" + (f ? 22 : 24) + "' r='6' fill='#fff'/>" + E(25, f ? 22 : 24, 3.5) + E(61, f ? 22 : 24, 3.5) +
    "<path d='M30 44 Q42 " + (f ? 56 : 52) + " 54 44' fill='" + (f ? '#FF6B81' : 'none') + "'" + ln(2.5) + '/>' + BLUSH(20, 64, 42) +
    "<ellipse cx='14' cy='64' rx='10' ry='4' fill='#52B788'" + ln(2) + "/><ellipse cx='70' cy='64' rx='10' ry='4' fill='#52B788'" + ln(2) + '/>');
  const PIG = SVG(86, 76,
    "<path d='M14 18 L16 4 L28 12Z' fill='#FFB3C6'" + ln() + "/><path d='M72 18 L70 4 L58 12Z' fill='#FFB3C6'" + ln() + '/>' +
    "<ellipse cx='43' cy='40' rx='34' ry='30' fill='#FFC8DD'" + ln() + '/>' +
    "<ellipse cx='43' cy='46' rx='13' ry='9' fill='#FFAFCC'" + ln(2.5) + "/><ellipse cx='38' cy='46' rx='2.5' ry='3.5' fill='" + INK + "'/><ellipse cx='48' cy='46' rx='2.5' ry='3.5' fill='" + INK + "'/>" +
    E(30, 32) + E(56, 32) + BLUSH(22, 64, 44) + "<path d='M36 58 Q43 62 50 58' fill='none'" + ln(2) + '/>' +
    "<rect x='20' y='64' width='10' height='10' rx='4' fill='#FFC8DD'" + ln(2.5) + "/><rect x='56' y='64' width='10' height='10' rx='4' fill='#FFC8DD'" + ln(2.5) + '/>');
  const LION = SVG(96, 96,
    Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return "<circle cx='" + (48 + Math.cos(a) * 32).toFixed(1) + "' cy='" + (46 + Math.sin(a) * 32).toFixed(1) + "' r='13' fill='#E76F51'" + ln(2.5) + '/>'; }).join('') +
    "<circle cx='48' cy='46' r='32' fill='#E76F51'/>" +
    "<circle cx='28' cy='22' r='7' fill='#F4A261'" + ln(2.5) + "/><circle cx='68' cy='22' r='7' fill='#F4A261'" + ln(2.5) + '/>' +
    "<circle cx='48' cy='48' r='26' fill='#F4A261'" + ln() + "/><ellipse cx='48' cy='58' rx='13' ry='9' fill='#FFE8D6'" + ln(2) + '/>' +
    E(38, 44) + E(58, 44) + "<path d='M44 52 L52 52 L48 56Z' fill='" + INK + "'/><path d='M44 61 Q48 64 52 61' fill='none'" + ln(2) + '/>' + BLUSH(32, 64, 54));
  const ELEPHANT = SVG(100, 84,
    "<ellipse cx='58' cy='50' rx='34' ry='26' fill='#ADB5BD'" + ln() + '/>' +
    "<rect x='34' y='62' width='13' height='18' rx='5' fill='#ADB5BD'" + ln(2.5) + "/><rect x='70' y='62' width='13' height='18' rx='5' fill='#ADB5BD'" + ln(2.5) + '/>' +
    "<path d='M90 44 Q100 50 94 58' fill='none'" + ln(2.5) + '/>' +
    "<ellipse cx='42' cy='26' rx='18' ry='20' fill='#CED4DA'" + ln() + '/>' +
    "<circle cx='26' cy='34' r='20' fill='#ADB5BD'" + ln() + '/>' +
    "<path d='M14 42 Q4 56 8 70 Q14 72 16 66 Q14 56 24 48' fill='#ADB5BD'" + ln() + '/>' +
    E(22, 30) + E(34, 30) + BLUSH(16, 40, 38) + "<path d='M30 46 L38 50' stroke='#fff' stroke-width='4' stroke-linecap='round'/>");
  const BUTTERFLY = (f) => SVG(84, 70,
    (f ? "<g transform='translate(42 0) scale(.55 1) translate(-42 0)'>" : '<g>') +
    "<ellipse cx='24' cy='24' rx='20' ry='18' fill='#B388EB'" + ln() + "/><ellipse cx='60' cy='24' rx='20' ry='18' fill='#B388EB'" + ln() + '/>' +
    "<ellipse cx='26' cy='50' rx='14' ry='12' fill='#F7AEF8'" + ln() + "/><ellipse cx='58' cy='50' rx='14' ry='12' fill='#F7AEF8'" + ln() + '/>' +
    "<circle cx='22' cy='22' r='6' fill='#fff' opacity='.7'/><circle cx='62' cy='22' r='6' fill='#fff' opacity='.7'/></g>" +
    "<ellipse cx='42' cy='38' rx='6' ry='22' fill='" + INK + "'/><path d='M40 18 Q34 6 30 6 M44 18 Q50 6 54 6'" + ln(2) + " fill='none'/><circle cx='30' cy='6' r='2.5' fill='" + INK + "'/><circle cx='54' cy='6' r='2.5' fill='" + INK + "'/>");
  const BIRD = (f) => SVG(84, 66,
    "<path d='M10 36 L2 30 L4 42Z' fill='#4CC9F0'" + ln(2.5) + '/>' +
    "<ellipse cx='40' cy='38' rx='30' ry='22' fill='#4CC9F0'" + ln() + "/><ellipse cx='46' cy='46' rx='16' ry='10' fill='#CAF0F8'/>" +
    (f ? "<path d='M30 30 Q20 4 46 10 Q44 24 38 34Z' fill='#4895EF'" + ln() + '/>' : "<path d='M26 40 Q16 58 40 54 Q44 46 40 38Z' fill='#4895EF'" + ln() + '/>') +
    E(54, 30) + "<path d='M66 32 L80 36 L66 40Z' fill='#FFA62B'" + ln(2) + '/>' + "<ellipse cx='58' cy='38' rx='4' ry='2.5' fill='#FF8FA3' opacity='.6'/>");
  const TURTLE = (f) => SVG(100, 66,
    "<ellipse cx='" + (f ? 84 : 82) + "' cy='34' rx='13' ry='11' fill='#95D5B2'" + ln() + '/>' + E(86, 31) + "<path d='M84 38 Q88 41 92 38' fill='none'" + ln(1.8) + '/>' +
    "<ellipse cx='" + (f ? 28 : 30) + "' cy='54' rx='8' ry='7' fill='#95D5B2'" + ln(2.5) + "/><ellipse cx='" + (f ? 66 : 64) + "' cy='54' rx='8' ry='7' fill='#95D5B2'" + ln(2.5) + '/>' +
    "<path d='M12 46 Q14 10 48 10 Q82 10 82 46Z' fill='#40916C'" + ln() + '/>' +
    "<path d='M30 46 L34 26 L48 18 L62 26 L66 46 M34 26 L22 30 M62 26 L74 30 M48 18 L48 10' fill='none' stroke='#2D6A4F' stroke-width='2.5'/>" +
    "<rect x='8' y='42' width='78' height='8' rx='4' fill='#B7E4C7'" + ln(2.5) + "/><path d='M12 46 L4 50' " + ln(2.5) + '/>');
  const DINO = (f) => SVG(100, 92,
    "<path d='M24 62 Q2 66 4 50 Q14 58 30 52Z' fill='#80B918'" + ln() + '/>' +
    "<ellipse cx='46' cy='58' rx='26' ry='22' fill='#80B918'" + ln() + "/><ellipse cx='50' cy='64' rx='14' ry='12' fill='#D9ED92'/>" +
    "<path d='M28 40 L32 30 L38 38 L42 28 L48 36' fill='#FFB703'" + ln(2.5) + '/>' +
    "<rect x='" + (f ? 32 : 34) + "' y='74' width='11' height='14' rx='4' fill='#80B918'" + ln(2.5) + "/><rect x='" + (f ? 54 : 52) + "' y='74' width='11' height='14' rx='4' fill='#80B918'" + ln(2.5) + '/>' +
    "<path d='M56 46 Q54 12 76 12 Q98 12 96 30 Q96 42 76 42 L68 42 Q66 52 60 54Z' fill='#80B918'" + ln() + '/>' +
    E(78, 24) + "<path d='M82 34 Q88 37 94 33' fill='none'" + ln(2) + "/><circle cx='90' cy='20' r='1.6' fill='" + INK + "'/>" +
    "<path d='M64 56 L72 " + (f ? 50 : 60) + "'" + ln(3) + '/>');
  const FISH2 = (c1, c2) => SVG(90, 60,
    "<path d='M14 30 L2 14 L2 46Z' fill='" + c2 + "'" + ln() + '/>' +
    "<ellipse cx='48' cy='30' rx='36' ry='24' fill='" + c1 + "'" + ln() + '/>' +
    "<path d='M40 8 Q50 0 60 8' fill='" + c2 + "'" + ln(2.5) + "/><path d='M36 14 Q44 30 36 46' fill='none' stroke='" + c2 + "' stroke-width='5'/>" +
    E(68, 24, 3.6) + "<path d='M76 36 Q80 38 82 34' fill='none'" + ln(2) + '/>');
  const OCTOPUS = (f) => SVG(84, 84,
    [14, 26, 38, 50, 62].map((x, i) => "<path d='M" + (x + 4) + ' 54 Q' + (x + (f ? (i % 2 ? 10 : -4) : (i % 2 ? -4 : 10))) + ' 70 ' + (x + 4) + " 80' fill='none' stroke='" + INK + "' stroke-width='10' stroke-linecap='round'/><path d='M" + (x + 4) + ' 54 Q' + (x + (f ? (i % 2 ? 10 : -4) : (i % 2 ? -4 : 10))) + ' 70 ' + (x + 4) + " 80' fill='none' stroke='#F15BB5' stroke-width='5' stroke-linecap='round'/>").join('') +
    "<ellipse cx='42' cy='36' rx='30' ry='28' fill='#F15BB5'" + ln() + "/><circle cx='30' cy='18' r='4' fill='#fff' opacity='.5'/>" +
    E(32, 40) + E(52, 40) + BLUSH(24, 60, 48) + SMILE(42, 48, 5));

  const ANIMALS = [
    { name: '고양이', costumes: [['고양이-1', CAT(0)], ['고양이-2', CAT(1)]] },
    { name: '강아지', costumes: [['강아지-1', DOG(0)], ['강아지-2', DOG(1)]] },
    { name: '토끼', costumes: [['토끼-1', RABBIT(0)], ['토끼-2', RABBIT(1)]] },
    { name: '곰', costumes: [['곰', BEAR]] },
    { name: '펭귄', costumes: [['펭귄-1', PENGUIN(0)], ['펭귄-2', PENGUIN(1)]] },
    { name: '병아리', costumes: [['병아리-1', CHICK(0)], ['병아리-2', CHICK(1)]] },
    { name: '개구리', costumes: [['개구리-1', FROG(0)], ['개구리-2', FROG(1)]] },
    { name: '돼지', costumes: [['돼지', PIG]] },
    { name: '사자', costumes: [['사자', LION]] },
    { name: '코끼리', costumes: [['코끼리', ELEPHANT]] },
    { name: '나비', costumes: [['나비-1', BUTTERFLY(0)], ['나비-2', BUTTERFLY(1)]] },
    { name: '새', costumes: [['새-1', BIRD(0)], ['새-2', BIRD(1)]] },
    { name: '거북이', costumes: [['거북이-1', TURTLE(0)], ['거북이-2', TURTLE(1)]] },
    { name: '공룡', costumes: [['공룡-1', DINO(0)], ['공룡-2', DINO(1)]] },
    { name: '열대어', costumes: [['열대어-파랑', FISH2('#4CC9F0', '#F72585')], ['열대어-노랑', FISH2('#FFD60A', '#FB5607')]] },
    { name: '문어', costumes: [['문어-1', OCTOPUS(0)], ['문어-2', OCTOPUS(1)]] },
  ].map((x) => Object.assign({ cat: '동물' }, x));

  /* ---------- 식물 ---------- */
  const PLANTS = [
    ['나무', SVG(90, 110, "<rect x='38' y='62' width='14' height='44' rx='4' fill='#9C6644'" + ln() + "/><circle cx='45' cy='40' r='32' fill='#52B788'" + ln() + "/><circle cx='26' cy='52' r='18' fill='#52B788'" + ln() + "/><circle cx='64' cy='52' r='18' fill='#52B788'" + ln() + "/><circle cx='45' cy='52' r='18' fill='#52B788'/><circle cx='34' cy='28' r='7' fill='#95D5B2'/><circle cx='58' cy='44' r='4' fill='#E63946'/><circle cx='30' cy='50' r='4' fill='#E63946'/><circle cx='50' cy='26' r='4' fill='#E63946'/>")],
    ['소나무', SVG(80, 110, "<rect x='34' y='86' width='12' height='20' rx='3' fill='#9C6644'" + ln() + "/><path d='M40 4 L66 40 L54 40 L72 64 L58 64 L76 90 L4 90 L22 64 L8 64 L26 40 L14 40Z' fill='#2D6A4F'" + ln() + "/><path d='M40 14 L52 32' stroke='#52B788' stroke-width='3' stroke-linecap='round'/>")],
    ['꽃', SVG(60, 100, "<path d='M30 50 Q28 76 30 96' fill='none' stroke='#2D6A4F' stroke-width='5' stroke-linecap='round'/><path d='M30 76 Q14 64 8 72 Q18 84 30 78Z' fill='#52B788'" + ln(2.5) + '/>' + [0, 72, 144, 216, 288].map((a) => "<ellipse cx='30' cy='14' rx='9' ry='13' fill='#FF6B9A'" + ln(2.5) + " transform='rotate(" + a + " 30 30)'/>").join('') + "<circle cx='30' cy='30' r='9' fill='#FFD43B'" + ln(2.5) + '/>')],
    ['튤립', SVG(50, 100, "<path d='M25 50 L25 96' stroke='#2D6A4F' stroke-width='5' stroke-linecap='round'/><path d='M25 80 Q8 70 6 56 Q20 62 25 74Z' fill='#52B788'" + ln(2.5) + "/><path d='M8 18 L16 26 L25 12 L34 26 L42 18 Q46 52 25 54 Q4 52 8 18Z' fill='#F72585'" + ln() + '/>')],
    ['해바라기', SVG(80, 120, "<path d='M40 60 L40 116' stroke='#2D6A4F' stroke-width='6' stroke-linecap='round'/><path d='M40 92 Q60 80 70 88 Q60 100 40 96Z' fill='#52B788'" + ln(2.5) + '/>' + Array.from({ length: 12 }, (_, i) => "<ellipse cx='40' cy='10' rx='7' ry='13' fill='#FFD43B'" + ln(2) + " transform='rotate(" + (i * 30) + " 40 34)'/>").join('') + "<circle cx='40' cy='34' r='15' fill='#7F5539'" + ln(2.5) + "/><circle cx='36' cy='30' r='2' fill='#B08968'/><circle cx='44' cy='36' r='2' fill='#B08968'/><circle cx='38' cy='40' r='2' fill='#B08968'/>")],
    ['선인장', SVG(80, 100, "<path d='M20 88 L60 88 L56 100 L24 100Z' fill='#E76F51'" + ln() + "/><rect x='28' y='14' width='24' height='76' rx='12' fill='#52B788'" + ln() + "/><path d='M28 52 L14 52 Q8 52 8 44 L8 30 Q8 24 14 24 Q20 24 20 30 L20 42 L28 42' fill='#52B788'" + ln() + "/><path d='M52 46 L64 46 Q70 46 70 38 L70 26 Q70 20 64 20 Q58 20 58 26 L58 36 L52 36' fill='#52B788'" + ln() + "/><circle cx='40' cy='12' r='6' fill='#FF6B9A'" + ln(2) + "/><path d='M36 30 L38 32 M42 50 L44 52 M36 66 L38 68' stroke='" + INK + "' stroke-width='2'/>")],
    ['버섯', SVG(70, 70, "<rect x='24' y='34' width='22' height='32' rx='9' fill='#FFF1E6'" + ln() + "/><path d='M4 38 Q4 4 35 4 Q66 4 66 38Z' fill='#E63946'" + ln() + "/><circle cx='22' cy='20' r='6' fill='#fff'/><circle cx='44' cy='14' r='5' fill='#fff'/><circle cx='52' cy='28' r='4' fill='#fff'/>" + E(30, 48, 2.5) + E(40, 48, 2.5))],
    ['풀숲', SVG(100, 50, "<path d='M4 48 Q10 20 20 48 Q24 10 34 48 Q40 18 48 48 Q54 6 62 48 Q70 16 78 48 Q84 22 96 48Z' fill='#52B788'" + ln() + '/>')],
  ].map(([n, s]) => ({ name: n, cat: '식물', costumes: [[n, s]] }));

  /* ---------- 탈것 ---------- */
  const WHEEL = (x, y, r) => "<circle cx='" + x + "' cy='" + y + "' r='" + r + "' fill='" + INK + "'/><circle cx='" + x + "' cy='" + y + "' r='" + (r * 0.45) + "' fill='#CED4DA'/>";
  const SIDECAR = (c, f) => SVG(120, 70, "<path d='M6 50 L6 34 Q8 26 18 24 L34 22 L46 6 L84 6 L100 24 Q114 26 114 38 L114 50Z' fill='" + c + "'" + ln() + "/><path d='M50 11 L80 11 L92 24 L42 24Z' fill='#BDE0FE'" + ln(2.5) + "/><line x1='66' y1='11' x2='66' y2='24'" + ln(2.5) + "/><rect x='106' y='32' width='8' height='6' rx='2' fill='#FFD43B'/>" + WHEEL(30 + (f ? 1 : 0), 52, 12) + WHEEL(90 + (f ? 1 : 0), 52, 12));
  const VEHICLES = [
    { name: '승용차', costumes: [['승용차-빨강', SIDECAR('#E63946', 0)], ['승용차-파랑', SIDECAR('#4C97FF', 0)], ['승용차-노랑', SIDECAR('#FFD43B', 0)]] },
    { name: '버스', costumes: [['버스', SVG(140, 80, "<rect x='4' y='6' width='132' height='56' rx='10' fill='#FFB703'" + ln() + '/>' + [12, 40, 68, 96].map((x) => "<rect x='" + x + "' y='14' width='22' height='20' rx='3' fill='#BDE0FE'" + ln(2.5) + '/>').join('') + "<rect x='122' y='14' width='10' height='36' rx='2' fill='#BDE0FE'" + ln(2.5) + "/><rect x='4' y='40' width='132' height='6' fill='#FB8500'/><text x='60' y='58' font-family='Arial' font-weight='800' font-size='10' fill='" + INK + "' text-anchor='middle'>SCHOOL BUS</text>" + WHEEL(30, 64, 12) + WHEEL(108, 64, 12))]] },
    { name: '소방차', costumes: [['소방차', SVG(140, 82, "<rect x='4' y='24' width='92' height='40' rx='6' fill='#E63946'" + ln() + "/><path d='M96 64 L96 18 L120 18 L134 40 L134 64Z' fill='#E63946'" + ln() + "/><path d='M102 24 L118 24 L128 40 L102 40Z' fill='#BDE0FE'" + ln(2.5) + "/><rect x='10' y='10' width='80' height='8' rx='2' fill='#ADB5BD'" + ln(2.5) + "/><path d='M18 10 L18 18 M30 10 L30 18 M42 10 L42 18 M54 10 L54 18 M66 10 L66 18 M78 10 L78 18' stroke='" + INK + "' stroke-width='2'/><rect x='104' y='10' width='12' height='8' rx='2' fill='#4CC9F0'" + ln(2) + "/><rect x='14' y='32' width='70' height='8' rx='2' fill='#FFD43B'/>" + WHEEL(28, 66, 12) + WHEEL(110, 66, 12))]] },
    { name: '비행기', costumes: [['비행기', SVG(130, 80, "<path d='M60 34 L36 4 L50 4 L84 34Z' fill='#4C97FF'" + ln() + "/><path d='M60 48 L36 78 L50 78 L84 48Z' fill='#4C97FF'" + ln() + "/><path d='M8 34 L2 14 L14 14 L26 34Z' fill='#E63946'" + ln() + "/><path d='M4 40 Q4 30 20 30 L108 30 Q126 32 126 41 Q126 50 108 52 L20 52 Q4 52 4 40Z' fill='#fff'" + ln() + "/>" + [44, 58, 72, 86].map((x) => "<circle cx='" + x + "' cy='40' r='4' fill='#BDE0FE'" + ln(1.5) + '/>').join('') + "<path d='M104 34 Q116 34 120 40 L104 40Z' fill='#BDE0FE'" + ln(2) + '/>')]] },
    { name: '로켓', costumes: [['로켓', SVG(70, 120, "<path d='M14 70 L2 96 L20 90Z' fill='#E63946'" + ln() + "/><path d='M56 70 L68 96 L50 90Z' fill='#E63946'" + ln() + "/><path d='M35 2 Q60 24 56 90 L14 90 Q10 24 35 2Z' fill='#F8F9FA'" + ln() + "/><path d='M35 2 Q48 12 52 26 L18 26 Q22 12 35 2Z' fill='#E63946'" + ln(2.5) + "/><circle cx='35' cy='48' r='10' fill='#4CC9F0'" + ln() + "/><circle cx='32' cy='45' r='3' fill='#fff'/><path d='M22 90 Q26 108 35 118 Q44 108 48 90Z' fill='#FFB703'" + ln(2.5) + "/><path d='M28 90 Q31 102 35 108 Q39 102 42 90Z' fill='#FB5607'/>")], ['로켓-꺼짐', SVG(70, 120, "<path d='M14 70 L2 96 L20 90Z' fill='#E63946'" + ln() + "/><path d='M56 70 L68 96 L50 90Z' fill='#E63946'" + ln() + "/><path d='M35 2 Q60 24 56 90 L14 90 Q10 24 35 2Z' fill='#F8F9FA'" + ln() + "/><path d='M35 2 Q48 12 52 26 L18 26 Q22 12 35 2Z' fill='#E63946'" + ln(2.5) + "/><circle cx='35' cy='48' r='10' fill='#4CC9F0'" + ln() + "/><circle cx='32' cy='45' r='3' fill='#fff'/><rect x='24' y='90' width='22' height='6' rx='2' fill='#6C757D'" + ln(2) + '/>')]] },
    { name: '배', costumes: [['배', SVG(120, 96, "<path d='M58 6 L58 64'" + ln() + "/><path d='M62 10 L100 56 L62 56Z' fill='#fff'" + ln() + "/><path d='M54 18 L24 56 L54 56Z' fill='#FFD166'" + ln() + "/><path d='M6 62 L114 62 L98 88 L22 88Z' fill='#E76F51'" + ln() + "/><rect x='6' y='62' width='108' height='6' fill='#F4A261'/><path d='M58 6 L76 10 L58 16Z' fill='#E63946'" + ln(2) + '/>')]] },
    { name: '자전거', costumes: [['자전거', SVG(120, 80, "<circle cx='26' cy='54' r='22' fill='none'" + ln(4) + "/><circle cx='94' cy='54' r='22' fill='none'" + ln(4) + "/><path d='M26 54 L48 24 L82 24 L94 54 M48 24 L60 54 L82 24 M60 54 L26 54' fill='none' stroke='#E63946' stroke-width='5' stroke-linejoin='round' stroke-linecap='round'/><path d='M44 16 L56 16' " + ln(4) + "/><path d='M82 24 L80 12 L90 10'" + ln(4) + " fill='none'/><circle cx='60' cy='54' r='5' fill='" + INK + "'/>")]] },
    { name: '헬리콥터', costumes: [['헬리콥터-1', SVG(130, 80, "<rect x='10' y='4' width='110' height='5' rx='2' fill='" + INK + "'/><rect x='62' y='8' width='6' height='12' fill='" + INK + "'/><path d='M4 40 L50 36 L50 46 L4 44Z' fill='#06D6A0'" + ln() + "/><path d='M2 32 L10 30 L10 50 L2 48Z' fill='#06D6A0'" + ln(2.5) + "/><ellipse cx='72' cy='42' rx='30' ry='22' fill='#06D6A0'" + ln() + "/><path d='M74 26 Q98 28 100 44 L74 44Z' fill='#BDE0FE'" + ln(2.5) + "/><path d='M52 72 L96 72 M60 64 L58 72 M88 64 L90 72'" + ln(3) + '/>')], ['헬리콥터-2', SVG(130, 80, "<rect x='40' y='4' width='50' height='5' rx='2' fill='" + INK + "'/><rect x='62' y='8' width='6' height='12' fill='" + INK + "'/><path d='M4 40 L50 36 L50 46 L4 44Z' fill='#06D6A0'" + ln() + "/><path d='M2 32 L10 30 L10 50 L2 48Z' fill='#06D6A0'" + ln(2.5) + "/><ellipse cx='72' cy='42' rx='30' ry='22' fill='#06D6A0'" + ln() + "/><path d='M74 26 Q98 28 100 44 L74 44Z' fill='#BDE0FE'" + ln(2.5) + "/><path d='M52 72 L96 72 M60 64 L58 72 M88 64 L90 72'" + ln(3) + '/>')]] },
    { name: '기차', costumes: [['기차', SVG(140, 90, "<rect x='60' y='8' width='14' height='22' rx='3' fill='" + INK + "'/><rect x='8' y='20' width='70' height='46' rx='8' fill='#E63946'" + ln() + "/><rect x='78' y='34' width='56' height='32' rx='6' fill='#E63946'" + ln() + "/><rect x='16' y='28' width='22' height='18' rx='3' fill='#BDE0FE'" + ln(2.5) + "/><rect x='44' y='28' width='22' height='18' rx='3' fill='#BDE0FE'" + ln(2.5) + "/><path d='M134 50 L140 66 L130 66Z' fill='#FFD43B'" + ln(2) + "/><rect x='4' y='60' width='132' height='8' rx='3' fill='#343A40'/>" + WHEEL(26, 74, 11) + WHEEL(58, 74, 11) + WHEEL(96, 74, 11) + WHEEL(122, 74, 9))]] },
    { name: '자율주행차', costumes: [['자율주행차', SVG(120, 74, "<rect x='48' y='2' width='24' height='10' rx='4' fill='#6C757D'" + ln(2.5) + "/><circle cx='60' cy='7' r='3' fill='#4CC9F0'/><path d='M8 54 L8 40 Q10 30 22 28 L36 26 L46 12 L76 12 L90 28 Q112 30 112 42 L112 54Z' fill='#F8F9FA'" + ln() + "/><path d='M50 16 L74 16 L84 28 L42 28Z' fill='#4C97FF'" + ln(2.5) + "/><rect x='20' y='38' width='80' height='5' rx='2' fill='#4CC9F0'/>" + WHEEL(32, 56, 12) + WHEEL(88, 56, 12))]] },
  ].map((x) => Object.assign({ cat: '탈것' }, x));

  /* ---------- 음식 ---------- */
  const FOODS = [
    ['바나나', SVG(80, 60, "<path d='M8 14 Q14 54 70 46 Q74 40 68 38 Q30 40 20 10Z' fill='#FFD60A'" + ln() + "/><path d='M8 14 L6 6 L14 8Z' fill='#6B4F2A'" + ln(2) + "/><path d='M22 22 Q34 38 60 40' fill='none' stroke='#F4C430' stroke-width='3'/>")],
    ['피자', SVG(80, 80, "<path d='M40 76 L4 10 Q40 -4 76 10Z' fill='#FFD166'" + ln() + "/><path d='M4 10 Q40 -4 76 10 L72 18 Q40 6 8 18Z' fill='#E09F3E'" + ln(2.5) + "/><circle cx='30' cy='28' r='6' fill='#E63946'" + ln(2) + "/><circle cx='50' cy='26' r='6' fill='#E63946'" + ln(2) + "/><circle cx='40' cy='48' r='6' fill='#E63946'" + ln(2) + "/><circle cx='44' cy='36' r='2.5' fill='#2D6A4F'/><circle cx='34' cy='40' r='2.5' fill='#2D6A4F'/>")],
    ['햄버거', SVG(84, 76, "<path d='M6 34 Q6 4 42 4 Q78 4 78 34Z' fill='#E09F3E'" + ln() + "/><circle cx='30' cy='16' r='2' fill='#fff'/><circle cx='46' cy='12' r='2' fill='#fff'/><circle cx='58' cy='20' r='2' fill='#fff'/><path d='M4 36 Q14 44 24 36 Q34 44 44 36 Q54 44 64 36 Q74 44 80 36 L80 42 L4 42Z' fill='#70E000'" + ln(2.5) + "/><rect x='6' y='42' width='72' height='10' rx='4' fill='#FFD60A'" + ln(2.5) + "/><rect x='4' y='50' width='76' height='12' rx='6' fill='#7F4F24'" + ln(2.5) + "/><path d='M6 62 L78 62 Q78 74 42 74 Q6 74 6 62Z' fill='#E09F3E'" + ln() + '/>')],
    ['케이크', SVG(84, 92, "<rect x='38' y='4' width='8' height='18' rx='3' fill='#4CC9F0'" + ln(2) + "/><path d='M42 0 Q46 4 42 6 Q38 4 42 0Z' fill='#FFB703'/><rect x='8' y='24' width='68' height='30' rx='6' fill='#FFC8DD'" + ln() + "/><path d='M8 32 Q16 40 24 32 Q32 40 40 32 Q48 40 56 32 Q64 40 76 32' fill='none' stroke='#fff' stroke-width='4'/><rect x='4' y='52' width='76' height='34' rx='6' fill='#FFAFCC'" + ln() + "/><path d='M4 62 Q14 72 24 62 Q34 72 44 62 Q54 72 64 62 Q74 72 80 62' fill='none' stroke='#fff' stroke-width='4'/><circle cx='22' cy='26' r='5' fill='#E63946'" + ln(2) + "/><circle cx='62' cy='26' r='5' fill='#E63946'" + ln(2) + '/>')],
    ['아이스크림', SVG(60, 100, "<path d='M14 48 L30 96 L46 48Z' fill='#E09F3E'" + ln() + "/><path d='M18 56 L42 56 M22 66 L38 66 M26 78 L34 78' stroke='#B5651D' stroke-width='2.5'/><circle cx='30' cy='42' r='18' fill='#FFC8DD'" + ln() + "/><circle cx='30' cy='22' r='15' fill='#A0C4FF'" + ln() + "/><circle cx='30' cy='6' r='5' fill='#E63946'" + ln(2) + "/><path d='M14 46 Q18 54 22 46 Q26 54 30 46 Q34 54 38 46 Q42 54 46 46' fill='#FFC8DD'" + ln(2) + '/>')],
    ['당근', SVG(50, 100, "<path d='M25 26 Q44 28 40 50 L26 96 L10 50 Q6 28 25 26Z' fill='#FB8500'" + ln() + "/><path d='M16 42 L24 44 M14 56 L22 58 M20 72 L26 72' stroke='#C05600' stroke-width='2.5' stroke-linecap='round'/><path d='M25 28 Q18 10 10 8 Q20 20 22 28 M25 28 Q26 6 32 2 Q30 16 28 28 M25 28 Q36 12 44 12 Q34 22 28 28' fill='#52B788'" + ln(2.5) + '/>')],
    ['수박', SVG(90, 56, "<path d='M4 6 L86 6 Q86 52 45 52 Q4 52 4 6Z' fill='#52B788'" + ln() + "/><path d='M10 6 L80 6 Q80 44 45 44 Q10 44 10 6Z' fill='#FF4D6D'/><path d='M4 6 L86 6'" + ln() + '/>' + [[26, 16], [40, 26], [54, 18], [64, 28], [32, 32], [48, 36]].map(([x, y]) => "<ellipse cx='" + x + "' cy='" + y + "' rx='2' ry='3.5' fill='" + INK + "'/>").join(''))],
    ['딸기', SVG(60, 70, "<path d='M30 14 Q56 12 52 36 Q46 62 30 66 Q14 62 8 36 Q4 12 30 14Z' fill='#E63946'" + ln() + '/>' + [[20, 28], [34, 26], [44, 34], [26, 42], [38, 48], [30, 56], [18, 46]].map(([x, y]) => "<ellipse cx='" + x + "' cy='" + y + "' rx='1.6' ry='2.4' fill='#FFE066'/>").join('') + "<path d='M30 16 L18 8 L26 10 L30 2 L34 10 L42 8Z' fill='#52B788'" + ln(2.5) + '/>')],
    ['도넛', SVG(80, 80, "<circle cx='40' cy='40' r='34' fill='#E09F3E'" + ln() + "/><path d='M8 36 Q10 8 40 6 Q70 8 72 36 Q66 46 58 40 Q50 52 40 44 Q30 52 22 42 Q14 48 8 36Z' fill='#FF8FAB'" + ln(2.5) + "/><circle cx='40' cy='40' r='11' fill='#fff'" + ln() + '/>' + [[24, 22, '#4CC9F0'], [52, 18, '#FFD60A'], [60, 30, '#70E000'], [30, 32, '#FFD60A'], [46, 26, '#fff']].map(([x, y, c]) => "<rect x='" + x + "' y='" + y + "' width='7' height='3' rx='1.5' fill='" + c + "' transform='rotate(" + (x * 3) + ' ' + x + ' ' + y + ")'/>").join(''))],
  ].map(([n, s]) => ({ name: n, cat: '음식', costumes: [[n, s]] }));
  FOODS.unshift(Object.assign({}, LIB_SPRITES.find((x) => x.name === '사과'), { cat: '음식' }));

  /* ---------- 물건 ---------- */
  const THINGS = [
    ['축구공', SVG(64, 64, "<circle cx='32' cy='32' r='29' fill='#fff'" + ln() + "/><polygon points='32,20 43,28 39,41 25,41 21,28' fill='" + INK + "'/><path d='M32 20 L32 4 M43 28 L58 22 M39 41 L48 56 M25 41 L16 56 M21 28 L6 22'" + ln(2.5) + "/><path d='M6 22 L4 34 M58 22 L60 34 M16 56 L28 61 M48 56 L36 61'" + ln(2) + '/>')],
    ['농구공', SVG(64, 64, "<circle cx='32' cy='32' r='29' fill='#F77F00'" + ln() + "/><path d='M3 32 L61 32 M32 3 L32 61 M12 11 Q24 32 12 53 M52 11 Q40 32 52 53' fill='none'" + ln(2.5) + '/>')],
    ['책', SVG(84, 64, "<path d='M42 12 Q24 2 4 6 L4 56 Q24 52 42 60Z' fill='#4C97FF'" + ln() + "/><path d='M42 12 Q60 2 80 6 L80 56 Q60 52 42 60Z' fill='#4C97FF'" + ln() + "/><path d='M42 14 Q26 6 10 10 L10 52 Q26 48 42 56Z' fill='#fff'" + ln(2) + "/><path d='M42 14 Q58 6 74 10 L74 52 Q58 48 42 56Z' fill='#fff'" + ln(2) + "/><path d='M16 20 L34 22 M16 28 L34 30 M16 36 L30 38 M50 22 L68 20 M50 30 L68 28 M50 38 L64 36' stroke='#ADB5BD' stroke-width='2' stroke-linecap='round'/>")],
    ['연필', SVG(100, 30, "<path d='M20 4 L82 4 L82 26 L20 26Z' fill='#FFD60A'" + ln() + "/><path d='M82 4 L98 15 L82 26Z' fill='#FFE8D6'" + ln() + "/><path d='M92 11 L98 15 L92 19Z' fill='" + INK + "'/><rect x='4' y='4' width='16' height='22' rx='4' fill='#FF8FAB'" + ln() + "/><rect x='16' y='4' width='6' height='22' fill='#ADB5BD'" + ln(2) + "/><path d='M22 15 L80 15' stroke='#F4C430' stroke-width='2'/>")],
    ['시계', SVG(70, 76, "<rect x='28' y='0' width='14' height='8' rx='3' fill='#ADB5BD'" + ln(2) + "/><circle cx='35' cy='42' r='30' fill='#E63946'" + ln() + "/><circle cx='35' cy='42' r='23' fill='#fff'" + ln(2.5) + "/><path d='M35 42 L35 26 M35 42 L46 48'" + ln(3) + "/><circle cx='35' cy='42' r='3' fill='" + INK + "'/>" + [0, 90, 180, 270].map((a) => "<rect x='34' y='21' width='2' height='4' fill='" + INK + "' transform='rotate(" + a + " 35 42)'/>").join(''))],
    ['선물상자', SVG(76, 80, "<rect x='8' y='32' width='60' height='44' rx='4' fill='#4CC9F0'" + ln() + "/><rect x='4' y='22' width='68' height='14' rx='3' fill='#4895EF'" + ln() + "/><rect x='32' y='22' width='12' height='54' fill='#F72585'" + ln(2.5) + "/><path d='M38 22 Q20 2 14 14 Q18 22 38 22 Q56 2 62 14 Q58 22 38 22Z' fill='#F72585'" + ln(2.5) + '/>')],
    ['열쇠', SVG(90, 44, "<circle cx='22' cy='22' r='18' fill='#FFD60A'" + ln() + "/><circle cx='22' cy='22' r='7' fill='#fff'" + ln(2.5) + "/><path d='M40 18 L84 18 L84 28 L76 28 L76 36 L68 36 L68 28 L60 28 L60 34 L52 34 L52 28 L40 28Z' fill='#FFD60A'" + ln() + '/>')],
    ['전구', SVG(60, 86, "<path d='M30 4 Q56 4 56 30 Q56 44 42 54 L42 64 L18 64 L18 54 Q4 44 4 30 Q4 4 30 4Z' fill='#FFE066'" + ln() + "/><path d='M22 52 L26 34 L30 42 L34 34 L38 52' fill='none' stroke='#F4A261' stroke-width='2.5' stroke-linejoin='round'/><rect x='18' y='64' width='24' height='14' rx='3' fill='#ADB5BD'" + ln(2.5) + "/><path d='M18 70 L42 70'" + ln(2) + "/><rect x='24' y='78' width='12' height='6' rx='3' fill='" + INK + "'/><path d='M16 14 Q12 20 12 28' stroke='#fff' stroke-width='4' fill='none' stroke-linecap='round'/>")],
    ['노트북', SVG(100, 70, "<rect x='14' y='4' width='72' height='48' rx='5' fill='#495057'" + ln() + "/><rect x='20' y='10' width='60' height='36' rx='2' fill='#4CC9F0'/><path d='M28 20 L44 20 M28 28 L56 28 M28 36 L40 36' stroke='#fff' stroke-width='3' stroke-linecap='round'/><path d='M2 56 L98 56 L92 66 L8 66Z' fill='#ADB5BD'" + ln() + "/><rect x='40' y='56' width='20' height='4' rx='2' fill='#6C757D'/>")],
    ['우산', SVG(80, 90, "<path d='M4 40 Q4 6 40 6 Q76 6 76 40 Q70 34 64 40 Q58 34 52 40 Q46 34 40 40 Q34 34 28 40 Q22 34 16 40 Q10 34 4 40Z' fill='#F72585'" + ln() + "/><path d='M40 6 Q28 20 28 40 M40 6 Q52 20 52 40' fill='none' stroke='#B5179E' stroke-width='2.5'/><path d='M40 40 L40 78 Q40 86 32 86 Q26 86 26 80'" + ln(4) + " fill='none'/>")],
    ['트로피', SVG(80, 90, "<path d='M20 8 L60 8 L58 40 Q56 56 40 58 Q24 56 22 40Z' fill='#FFD60A'" + ln() + "/><path d='M20 14 Q4 14 6 28 Q8 40 22 40 M60 14 Q76 14 74 28 Q72 40 58 40' fill='none'" + ln(3.5) + "/><rect x='34' y='58' width='12' height='14' fill='#FFD60A'" + ln(2.5) + "/><rect x='20' y='72' width='40' height='14' rx='3' fill='#7F5539'" + ln() + "/><polygon points='40,18 43,26 51,26 45,31 47,39 40,34 33,39 35,31 29,26 37,26' fill='#fff' opacity='.8'/>")],
    ['깃발', SVG(70, 100, "<rect x='8' y='4' width='6' height='94' rx='3' fill='#6C757D'" + ln(2.5) + "/><path d='M14 8 Q30 2 42 10 Q54 18 66 12 L66 50 Q54 56 42 48 Q30 40 14 46Z' fill='#E63946'" + ln() + "/><circle cx='11' cy='4' r='5' fill='#FFD60A'" + ln(2) + '/>')],
    ['보물상자', SVG(90, 74, "<path d='M6 30 Q6 6 45 6 Q84 6 84 30Z' fill='#9C6644'" + ln() + "/><rect x='6' y='30' width='78' height='40' rx='4' fill='#B08968'" + ln() + "/><rect x='6' y='28' width='78' height='8' fill='#FFD60A'" + ln(2.5) + "/><rect x='38' y='30' width='14' height='18' rx='3' fill='#FFD60A'" + ln(2.5) + "/><circle cx='45' cy='40' r='2.5' fill='" + INK + "'/><path d='M20 6 L20 70 M70 6 L70 70' stroke='#7F5539' stroke-width='3'/>")],
    ['돌', SVG(80, 54, "<path d='M6 48 Q2 26 18 16 Q30 4 50 8 Q72 12 76 32 Q80 48 66 50Z' fill='#ADB5BD'" + ln() + "/><path d='M22 22 Q30 16 38 18' stroke='#fff' stroke-width='3' fill='none' stroke-linecap='round'/><path d='M50 30 L58 36' stroke='#6C757D' stroke-width='2.5' stroke-linecap='round'/>")],
  ].map(([n, s]) => ({ name: n, cat: '물건', costumes: [[n, s]] }));
  THINGS.unshift(Object.assign({}, LIB_SPRITES.find((x) => x.name === '공'), { cat: '물건' }));

  /* ---------- 자연 · 날씨 ---------- */
  const NATURE = [
    ['해', SVG(90, 90, Array.from({ length: 12 }, (_, i) => "<rect x='42' y='2' width='6' height='16' rx='3' fill='#FFB703' transform='rotate(" + (i * 30) + " 45 45)'/>").join('') + "<circle cx='45' cy='45' r='24' fill='#FFD60A'" + ln() + '/>' + E(37, 42) + E(53, 42) + BLUSH(32, 58, 50) + SMILE(45, 52, 6))],
    ['구름', SVG(110, 60, "<path d='M20 54 Q2 54 4 40 Q6 26 22 28 Q24 8 46 8 Q64 8 70 22 Q80 14 92 22 Q106 28 102 42 Q102 54 88 54Z' fill='#fff'" + ln() + '/>')],
    ['비구름', SVG(110, 90, "<path d='M20 54 Q2 54 4 40 Q6 26 22 28 Q24 8 46 8 Q64 8 70 22 Q80 14 92 22 Q106 28 102 42 Q102 54 88 54Z' fill='#ADB5BD'" + ln() + '/>' + [[26, 64], [48, 72], [70, 64], [88, 74]].map(([x, y]) => "<path d='M" + x + ' ' + y + ' Q' + (x - 4) + ' ' + (y + 8) + ' ' + x + ' ' + (y + 10) + ' Q' + (x + 4) + ' ' + (y + 8) + ' ' + x + ' ' + y + "Z' fill='#4CC9F0'" + ln(1.5) + '/>').join(''))],
    ['달', SVG(70, 80, "<path d='M44 4 Q8 10 8 42 Q8 74 44 76 Q20 62 20 40 Q20 18 44 4Z' fill='#FFE066'" + ln() + "/><circle cx='20' cy='30' r='3' fill='#F4C430'/><circle cx='24' cy='54' r='4' fill='#F4C430'/>")],
    ['번개', SVG(60, 90, "<path d='M36 2 L8 50 L28 50 L18 88 L54 34 L32 34 L44 2Z' fill='#FFD60A'" + ln() + '/>')],
    ['무지개', SVG(140, 76, ['#E63946', '#FB8500', '#FFD60A', '#70E000', '#4CC9F0', '#7209B7'].map((c, i) => "<path d='M" + (10 + i * 8) + ' 72 A' + (60 - i * 8) + ' ' + (60 - i * 8) + ' 0 0 1 ' + (130 - i * 8) + " 72' fill='none' stroke='" + c + "' stroke-width='8'/>").join('') + "<ellipse cx='16' cy='70' rx='16' ry='8' fill='#fff'" + ln(2.5) + "/><ellipse cx='124' cy='70' rx='16' ry='8' fill='#fff'" + ln(2.5) + '/>')],
    ['눈송이', SVG(70, 70, [0, 60, 120].map((a) => "<g transform='rotate(" + a + " 35 35)'><path d='M35 4 L35 66 M35 14 L28 8 M35 14 L42 8 M35 56 L28 62 M35 56 L42 62' stroke='#4CC9F0' stroke-width='5' stroke-linecap='round'/></g>").join('') + "<circle cx='35' cy='35' r='6' fill='#fff'" + ln(2) + '/>')],
    ['불', SVG(60, 80, "<path d='M30 2 Q50 24 50 44 Q56 36 54 28 Q62 46 56 62 Q48 78 30 78 Q10 78 4 60 Q0 44 12 32 Q12 44 18 46 Q14 22 30 2Z' fill='#FB5607'" + ln() + "/><path d='M30 34 Q42 48 40 62 Q36 72 30 72 Q20 72 20 60 Q20 48 30 34Z' fill='#FFD60A'/>")],
    ['물방울', SVG(50, 70, "<path d='M25 4 Q46 34 46 46 Q46 66 25 66 Q4 66 4 46 Q4 34 25 4Z' fill='#4CC9F0'" + ln() + "/><path d='M14 44 Q14 54 22 58' stroke='#fff' stroke-width='4' fill='none' stroke-linecap='round'/>")],
    ['행성', SVG(110, 80, "<circle cx='55' cy='40' r='28' fill='#B388EB'" + ln() + "/><path d='M28 30 Q40 24 60 30' stroke='#9D4EDD' stroke-width='5' fill='none' stroke-linecap='round'/><ellipse cx='55' cy='44' rx='52' ry='12' fill='none' stroke='#FFD166' stroke-width='5' transform='rotate(-12 55 44)'/>")],
  ].map(([n, s]) => ({ name: n, cat: '자연', costumes: [[n, s]] }));
  NATURE.push(Object.assign({}, LIB_SPRITES.find((x) => x.name === '별'), { cat: '자연' }));

  /* ---------- 판타지 ---------- */
  const GHOST = (f) => SVG(70, 84, "<path d='M6 40 Q6 4 35 4 Q64 4 64 40 L64 " + (f ? 72 : 78) + ' Q56 ' + (f ? 82 : 70) + ' 48 ' + (f ? 72 : 78) + ' Q40 ' + (f ? 82 : 70) + ' 32 ' + (f ? 72 : 78) + ' Q24 ' + (f ? 82 : 70) + ' 16 ' + (f ? 72 : 78) + ' Q8 ' + (f ? 82 : 70) + ' 6 ' + (f ? 72 : 78) + "Z' fill='#F8F9FA'" + ln() + '/>' + E(25, 34, 4) + E(45, 34, 4) + "<ellipse cx='35' cy='48' rx='5' ry='" + (f ? 6 : 3) + "' fill='" + INK + "'/>" + BLUSH(18, 52, 42));
  const DRAGON = (f) => SVG(110, 90,
    "<path d='M40 34 L" + (f ? '20 2' : '14 18') + " L46 26Z' fill='#FF6B6B'" + ln() + "/><path d='M58 34 L" + (f ? '72 0' : '82 14') + " L52 26Z' fill='#FF6B6B'" + ln() + '/>' +
    "<path d='M26 64 Q6 72 4 56 Q12 62 24 56Z' fill='#06D6A0'" + ln() + '/>' +
    "<ellipse cx='46' cy='58' rx='24' ry='22' fill='#06D6A0'" + ln() + "/><ellipse cx='48' cy='64' rx='13' ry='13' fill='#FFE66D'/>" +
    "<rect x='30' y='74' width='10' height='12' rx='4' fill='#06D6A0'" + ln(2.5) + "/><rect x='54' y='74' width='10' height='12' rx='4' fill='#06D6A0'" + ln(2.5) + '/>' +
    "<ellipse cx='76' cy='32' rx='24' ry='20' fill='#06D6A0'" + ln() + "/><path d='M66 14 L64 4 L72 12 M84 14 L88 4 L90 16' fill='#FFE66D'" + ln(2) + '/>' +
    E(70, 28) + E(86, 28) + "<path d='M90 40 Q96 42 98 38' fill='none'" + ln(2) + "/><circle cx='94' cy='34' r='1.6' fill='" + INK + "'/>" +
    (f ? "<path d='M100 36 Q108 30 108 40 Q104 36 100 40Z' fill='#FB5607'/>" : ''));
  const ALIEN = SVG(76, 96, "<path d='M28 10 L22 2 M48 10 L54 2'" + ln(2.5) + "/><circle cx='22' cy='2' r='3' fill='#FFD60A'/><circle cx='54' cy='2' r='3' fill='#FFD60A'/>" +
    "<rect x='18' y='56' width='40' height='30' rx='12' fill='#70E000'" + ln() + "/><rect x='8' y='60' width='10' height='20' rx='5' fill='#70E000'" + ln(2.5) + "/><rect x='58' y='60' width='10' height='20' rx='5' fill='#70E000'" + ln(2.5) + "/><rect x='24' y='84' width='10' height='10' rx='4' fill='#70E000'" + ln(2.5) + "/><rect x='42' y='84' width='10' height='10' rx='4' fill='#70E000'" + ln(2.5) + '/>' +
    "<ellipse cx='38' cy='32' rx='28' ry='24' fill='#70E000'" + ln() + "/><ellipse cx='38' cy='30' rx='12' ry='10' fill='#fff'" + ln(2.5) + '/>' + E(38, 30, 5) + "<path d='M30 46 Q38 50 46 46' fill='none'" + ln(2) + '/>');
  const UFO = (f) => SVG(110, 84, "<path d='M30 30 Q30 6 55 6 Q80 6 80 30Z' fill='#BDE0FE' opacity='.85'" + ln() + "/><ellipse cx='55' cy='36' rx='50' ry='14' fill='#ADB5BD'" + ln() + '/>' + [22, 40, 58, 76, 92].map((x, i) => "<circle cx='" + x + "' cy='38' r='4' fill='" + ((i + f) % 2 ? '#FFD60A' : '#FF6B6B') + "'" + ln(1.5) + '/>').join('') + (f ? "<path d='M36 50 L22 84 L88 84 L74 50Z' fill='#FFF3B0' opacity='.7'/>" : '') + E(48, 22, 2.5) + E(62, 22, 2.5));
  const MONSTER = SVG(84, 90, "<path d='M20 16 L14 2 L28 10 M64 16 L70 2 L56 10' fill='#C77DFF'" + ln(2.5) + "/><rect x='8' y='10' width='68' height='70' rx='30' fill='#C77DFF'" + ln() + "/><circle cx='42' cy='36' r='14' fill='#fff'" + ln(2.5) + '/>' + E(42, 37, 6) + "<path d='M24 58 Q42 72 60 58Z' fill='" + INK + "'/><path d='M32 60 L34 65 L36 61 M48 61 L50 65 L52 60' fill='#fff'/><rect x='20' y='78' width='14' height='10' rx='4' fill='#C77DFF'" + ln(2.5) + "/><rect x='50' y='78' width='14' height='10' rx='4' fill='#C77DFF'" + ln(2.5) + '/>');
  const UNIHORSE = SVG(110, 100,
    "<path d='M20 52 Q2 50 4 72 Q12 62 22 64Z' fill='#B388EB'" + ln(2.5) + '/>' +
    "<rect x='26' y='66' width='10' height='28' rx='4' fill='#fff'" + ln(2.5) + "/><rect x='64' y='66' width='10' height='28' rx='4' fill='#fff'" + ln(2.5) + '/>' +
    "<ellipse cx='50' cy='58' rx='32' ry='18' fill='#fff'" + ln() + '/>' +
    "<path d='M66 50 Q66 32 76 24 L88 34 Q80 42 82 54Z' fill='#fff'" + ln() + '/>' +
    "<ellipse cx='88' cy='28' rx='17' ry='13' fill='#fff'" + ln() + "/><ellipse cx='100' cy='32' rx='6' ry='5' fill='#FFE4EC'/>" +
    "<path d='M82 18 L88 0 L92 18Z' fill='#FFD60A'" + ln(2) + "/><path d='M84 12 L91 10 M85 6 L90 5' stroke='#F4A261' stroke-width='1.5'/>" +
    "<path d='M78 18 Q66 16 62 30 Q60 42 66 52 Q66 38 72 34 Q68 46 74 52 Q72 36 80 28Z' fill='#B388EB'" + ln(2) + '/>' +
    E(90, 26) + "<ellipse cx='94' cy='34' rx='3.5' ry='2' fill='#FF8FA3' opacity='.7'/>");
  const FANTASY = [
    { name: '유령', costumes: [['유령-1', GHOST(0)], ['유령-2', GHOST(1)]] },
    { name: '용', costumes: [['용-1', DRAGON(0)], ['용-2', DRAGON(1)]] },
    { name: '외계인', costumes: [['외계인', ALIEN]] },
    { name: 'UFO', costumes: [['UFO-1', UFO(0)], ['UFO-2', UFO(1)]] },
    { name: '몬스터', costumes: [['몬스터', MONSTER]] },
    { name: '유니콘', costumes: [['유니콘', UNIHORSE]] },
  ].map((x) => Object.assign({ cat: '판타지' }, x));

  /* ---------- 인터페이스 (버튼 · 표시) ---------- */
  const BTN = (label, c, dark) => SVG(140, 56, "<rect x='3' y='7' width='134' height='46' rx='23' fill='" + dark + "'/><rect x='3' y='3' width='134' height='44' rx='22' fill='" + c + "'" + ln() + "/><text x='70' y='32' font-family='Arial, sans-serif' font-weight='800' font-size='20' fill='#fff' text-anchor='middle'>" + label + '</text>');
  const UI = [
    { name: '시작 버튼', costumes: [['시작', BTN('시작', '#06D6A0', '#05A47C')], ['다시', BTN('다시 하기', '#4C97FF', '#2E6FD1')]] },
    { name: '다음 버튼', costumes: [['다음', BTN('다음 ▶', '#FFB703', '#E09400')], ['이전', BTN('◀ 이전', '#FFB703', '#E09400')]] },
    { name: '정답 표시', costumes: [['정답', SVG(70, 70, "<circle cx='35' cy='35' r='31' fill='#06D6A0'" + ln() + "/><path d='M20 36 L31 47 L52 24' fill='none' stroke='#fff' stroke-width='8' stroke-linecap='round' stroke-linejoin='round'/>")], ['오답', SVG(70, 70, "<circle cx='35' cy='35' r='31' fill='#EF476F'" + ln() + "/><path d='M23 23 L47 47 M47 23 L23 47' stroke='#fff' stroke-width='8' stroke-linecap='round'/>")]] },
    { name: '말풍선', costumes: [['말풍선', SVG(120, 84, "<path d='M14 6 L106 6 Q116 6 116 16 L116 54 Q116 64 106 64 L46 64 L26 80 L30 64 L14 64 Q4 64 4 54 L4 16 Q4 6 14 6Z' fill='#fff'" + ln() + '/>')], ['생각풍선', SVG(120, 90, "<path d='M20 52 Q2 52 4 34 Q6 18 24 18 Q30 4 52 6 Q66 0 82 8 Q102 6 108 22 Q120 34 110 46 Q108 60 88 58 Q78 68 58 62 Q38 68 32 58 Q24 60 20 52Z' fill='#fff'" + ln() + "/><circle cx='24' cy='72' r='7' fill='#fff'" + ln(2.5) + "/><circle cx='12' cy='84' r='4' fill='#fff'" + ln(2) + '/>')]] },
    { name: '점수판', costumes: [['점수판', SVG(130, 60, "<rect x='3' y='3' width='124' height='54' rx='12' fill='#1D3557'" + ln() + "/><rect x='12' y='12' width='106' height='36' rx='8' fill='#457B9D'/><text x='65' y='38' font-family='Arial' font-weight='800' font-size='20' fill='#FFD60A' text-anchor='middle'>SCORE</text>")]] },
    { name: '하트 생명', costumes: [['생명 3', SVG(120, 40, [10, 46, 82].map((x) => "<path d='M" + (x + 14) + ' 36 C' + (x) + ' 26 ' + (x - 2) + ' 18 ' + (x + 2) + ' 10 C' + (x + 6) + ' 2 ' + (x + 13) + ' 6 ' + (x + 14) + ' 11 C' + (x + 15) + ' 6 ' + (x + 22) + ' 2 ' + (x + 26) + ' 10 C' + (x + 30) + ' 18 ' + (x + 28) + ' 26 ' + (x + 14) + " 36Z' fill='#FF4D6D'" + ln(2.5) + '/>').join(''))]] },
    { name: '숫자 블록', costumes: Array.from({ length: 10 }, (_, i) => ['숫자 ' + i, SVG(56, 56, "<rect x='3' y='3' width='50' height='50' rx='12' fill='" + ['#EF476F', '#FFB703', '#06D6A0', '#118AB2', '#8338EC', '#FB5607', '#3A86FF', '#FF006E', '#8AC926', '#6A4C93'][i] + "'" + ln() + "/><text x='28' y='40' font-family='Arial' font-weight='800' font-size='32' fill='#fff' text-anchor='middle'>" + i + '</text>')]) },
  ].map((x) => Object.assign({ cat: '인터페이스' }, x));
  UI.push(Object.assign({}, LIB_SPRITES.find((x) => x.name === '화살표'), { cat: '인터페이스' }));
  UI.push(Object.assign({}, LIB_SPRITES.find((x) => x.name === '하트'), { cat: '인터페이스' }));

  /* ---------- 분류 붙이기 + 목록 합치기 ---------- */
  const LIB_CATS = ['전체', '로봇/보드', '사람', '동물', '식물', '탈것', '음식', '물건', '자연', '판타지', '인터페이스'];
  {
    const keep = LIB_SPRITES.filter((x) => ['로봇', '마퀸', '마이크로비트', '자동차', '물고기'].includes(x.name));
    keep.forEach((x) => { x.cat = x.name === '물고기' ? '동물' : x.name === '자동차' ? '탈것' : '로봇/보드'; });
    const fish = keep.find((x) => x.name === '물고기');
    const car = keep.find((x) => x.name === '자동차'); car.name = '장난감 차';
    const all = keep.filter((x) => x.cat === '로봇/보드')
      .concat(PEOPLE, ANIMALS.concat(fish ? [fish] : []), PLANTS, VEHICLES.concat([car]), FOODS, THINGS, NATURE, FANTASY, UI);
    LIB_SPRITES.length = 0;
    all.forEach((x) => LIB_SPRITES.push(x));
  }

  /* ---------- 배경 더 넣기 ---------- */
  LIB_BACKDROPS.forEach((b) => { b[2] = b[0] === '좌표 격자' || b[0] === '흰 배경' || b[0] === '도로 트랙' ? '기본' : '자연'; });
  const sky = (a, b) => "<defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='" + a + "'/><stop offset='1' stop-color='" + b + "'/></linearGradient></defs><rect width='480' height='360' fill='url(#s)'/>";
  const cloud = (x, y, k) => "<g transform='translate(" + x + ' ' + y + ') scale(' + (k || 1) + ")' fill='#fff'><ellipse cx='0' cy='0' rx='40' ry='16'/><ellipse cx='22' cy='-10' rx='26' ry='18'/><ellipse cx='-18' cy='-6' rx='20' ry='14'/></g>";
  const MORE_BD = [
    ['교실', '실내', "<rect width='480' height='360' fill='#FFF3E0'/><rect y='270' width='480' height='90' fill='#D7A86E'/>" + Array.from({ length: 12 }, (_, i) => "<line x1='" + (i * 40) + "' y1='270' x2='" + (i * 40 - 20) + "' y2='360' stroke='#C08A50' stroke-width='2'/>").join('') + "<rect x='110' y='50' width='260' height='140' rx='6' fill='#2D6A4F' stroke='#7F5539' stroke-width='10'/><text x='240' y='110' font-family='Arial' font-size='22' fill='#fff' text-anchor='middle' opacity='.85'>1 + 2 = 3</text><path d='M150 150 Q190 130 230 150' stroke='#fff' stroke-width='3' fill='none' opacity='.7'/><rect x='150' y='190' width='180' height='8' fill='#7F5539'/><rect x='20' y='60' width='70' height='90' rx='4' fill='#BDE0FE' stroke='#fff' stroke-width='6'/><line x1='55' y1='60' x2='55' y2='150' stroke='#fff' stroke-width='5'/><circle cx='420' cy='70' r='26' fill='#fff' stroke='" + INK + "' stroke-width='4'/><path d='M420 70 L420 54 M420 70 L432 76' stroke='" + INK + "' stroke-width='3' stroke-linecap='round'/>"],
    ['방', '실내', "<rect width='480' height='360' fill='#CDB4DB'/><rect y='250' width='480' height='110' fill='#A2D2FF'/><rect x='300' y='60' width='120' height='100' rx='6' fill='#BDE0FE' stroke='#fff' stroke-width='8'/><line x1='360' y1='60' x2='360' y2='160' stroke='#fff' stroke-width='6'/><rect x='40' y='170' width='170' height='90' rx='14' fill='#FFAFCC'/><rect x='30' y='150' width='40' height='110' rx='10' fill='#FF8FAB'/><rect x='60' y='190' width='60' height='30' rx='10' fill='#fff'/><rect x='250' y='190' width='60' height='70' rx='4' fill='#9C6644'/><circle cx='280' cy='176' r='12' fill='#FFE066'/><rect x='274' y='164' width='12' height='26' fill='#ADB5BD'/>"],
    ['바닷속', '자연', sky('#48CAE4', '#023E8A') + "<path d='M0 300 Q120 280 240 305 T480 295 V360 H0Z' fill='#F4D58D'/>" + [60, 120, 400, 440].map((x, i) => "<path d='M" + x + ' 310 Q' + (x - 14) + ' 270 ' + x + ' 240 Q' + (x + 14) + ' 210 ' + x + " 180' fill='none' stroke='#2D6A4F' stroke-width='8' stroke-linecap='round' opacity='" + (0.7 + i * 0.07) + "'/>").join('') + [[200, 120], [220, 90], [330, 160], [300, 60]].map(([x, y]) => "<circle cx='" + x + "' cy='" + y + "' r='6' fill='none' stroke='#fff' stroke-width='2' opacity='.7'/>").join('') + "<path d='M260 330 L270 300 L280 330Z' fill='#F72585'/><circle cx='330' cy='320' r='10' fill='#FF8FAB'/>"],
    ['숲', '자연', sky('#A8DADC', '#F1FAEE') + "<rect y='270' width='480' height='90' fill='#52B788'/>" + [[40, 1.2], [120, 0.9], [200, 1.1], [300, 1], [380, 1.3], [450, 0.9]].map(([x, k]) => "<g transform='translate(" + x + ' ' + 280 + ') scale(' + k + ")'><rect x='-8' y='-60' width='16' height='60' fill='#7F5539'/><circle cx='0' cy='-90' r='44' fill='#2D6A4F'/><circle cx='-24' cy='-70' r='26' fill='#40916C'/><circle cx='22' cy='-74' r='28' fill='#40916C'/></g>").join('')],
    ['도시', '장소', sky('#FFCAD4', '#FFE5D9') + [[0, 160, 70, '#6D6875'], [70, 110, 80, '#B5838D'], [150, 190, 60, '#6D6875'], [210, 90, 90, '#E5989B'], [300, 150, 70, '#6D6875'], [370, 120, 110, '#B5838D']].map(([x, y, w, c]) => "<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + (300 - y) + "' fill='" + c + "'/>" + Array.from({ length: Math.floor((300 - y - 20) / 30) }, (_, r) => [0, 1].map((cc) => "<rect x='" + (x + 12 + cc * (w / 2)) + "' y='" + (y + 14 + r * 30) + "' width='" + (w / 2 - 22) + "' height='14' fill='#FFF3B0' opacity='.85'/>").join('')).join('')).join('') + "<rect y='300' width='480' height='60' fill='#495057'/>" + Array.from({ length: 8 }, (_, i) => "<rect x='" + (i * 64 + 10) + "' y='326' width='36' height='6' fill='#fff'/>").join('')],
    ['놀이터', '장소', sky('#8ECAE6', '#E0FBFC') + cloud(100, 70) + cloud(360, 50, 0.8) + "<rect y='280' width='480' height='80' fill='#90BE6D'/><rect x='40' y='150' width='10' height='140' fill='#E63946'/><rect x='160' y='150' width='10' height='140' fill='#E63946'/><rect x='30' y='144' width='150' height='12' rx='4' fill='#E63946'/><line x1='80' y1='156' x2='80' y2='230' stroke='" + INK + "' stroke-width='3'/><line x1='120' y1='156' x2='120' y2='230' stroke='" + INK + "' stroke-width='3'/><rect x='70' y='228' width='60' height='10' rx='4' fill='#FFB703'/><rect x='300' y='160' width='70' height='16' rx='4' fill='#4C97FF'/><rect x='300' y='176' width='10' height='110' fill='#4C97FF'/><rect x='360' y='176' width='10' height='110' fill='#4C97FF'/><path d='M370 168 Q440 200 460 290 L440 290 Q420 214 370 186Z' fill='#FFD166'/><path d='M310 290 L310 176 M320 284 L360 284 M320 254 L360 254 M320 224 L360 224 M320 194 L360 194' stroke='#ADB5BD' stroke-width='4'/>"],
    ['축구장', '장소', "<rect width='480' height='360' fill='#52B788'/>" + Array.from({ length: 8 }, (_, i) => "<rect x='" + (i * 60) + "' y='0' width='30' height='360' fill='#40916C'/>").join('') + "<rect x='20' y='20' width='440' height='320' fill='none' stroke='#fff' stroke-width='4'/><line x1='240' y1='20' x2='240' y2='340' stroke='#fff' stroke-width='4'/><circle cx='240' cy='180' r='50' fill='none' stroke='#fff' stroke-width='4'/><rect x='20' y='110' width='60' height='140' fill='none' stroke='#fff' stroke-width='4'/><rect x='400' y='110' width='60' height='140' fill='none' stroke='#fff' stroke-width='4'/><rect x='8' y='150' width='12' height='60' fill='#fff' opacity='.8'/><rect x='460' y='150' width='12' height='60' fill='#fff' opacity='.8'/>"],
    ['무대 공연장', '장소', "<rect width='480' height='360' fill='#3A0CA3'/><rect y='250' width='480' height='110' fill='#7F5539'/><rect y='250' width='480' height='10' fill='#B08968'/><path d='M0 0 L130 0 Q100 150 120 260 L0 260Z' fill='#D00000'/><path d='M480 0 L350 0 Q380 150 360 260 L480 260Z' fill='#D00000'/><path d='M0 0 H480 V40 Q440 60 400 40 Q360 60 320 40 Q280 60 240 40 Q200 60 160 40 Q120 60 80 40 Q40 60 0 40Z' fill='#9D0208'/><ellipse cx='240' cy='260' rx='120' ry='20' fill='#FFF3B0' opacity='.35'/><path d='M180 0 L120 260 L360 260 L300 0Z' fill='#FFF3B0' opacity='.12'/>"],
    ['밤하늘', '자연', sky('#03045E', '#3A0CA3') + Array.from({ length: 50 }, (_, i) => "<circle cx='" + ((i * 89) % 480) + "' cy='" + ((i * 41) % 260) + "' r='" + (i % 4 ? 1.3 : 2.4) + "' fill='#fff' opacity='" + (0.4 + (i % 6) / 10) + "'/>").join('') + "<path d='M400 40 Q370 46 370 76 Q370 104 400 108 Q384 96 384 74 Q384 52 400 40Z' fill='#FFE066'/><path d='M0 300 Q120 260 240 290 T480 280 V360 H0Z' fill='#10002B'/>"],
    ['사막', '자연', sky('#FFB703', '#FFE8D6') + "<circle cx='380' cy='90' r='40' fill='#FB8500' opacity='.9'/><path d='M0 260 Q100 220 200 255 T480 245 V360 H0Z' fill='#E9C46A'/><path d='M0 300 Q160 270 300 305 T480 300 V360 H0Z' fill='#F4A261'/><g transform='translate(100 250)'><rect x='-8' y='-70' width='16' height='70' rx='8' fill='#2D6A4F'/><path d='M-8 -40 L-22 -40 Q-28 -40 -28 -48 L-28 -60' fill='none' stroke='#2D6A4F' stroke-width='10' stroke-linecap='round'/><path d='M8 -30 L20 -30 Q26 -30 26 -38 L26 -54' fill='none' stroke='#2D6A4F' stroke-width='10' stroke-linecap='round'/></g>"],
    ['눈밭', '자연', sky('#CAF0F8', '#F8F9FA') + Array.from({ length: 40 }, (_, i) => "<circle cx='" + ((i * 71) % 480) + "' cy='" + ((i * 37) % 260) + "' r='" + (i % 3 ? 2 : 3.5) + "' fill='#fff'/>").join('') + "<path d='M0 250 Q120 220 240 250 T480 240 V360 H0Z' fill='#fff'/><path d='M60 250 L120 150 L180 250Z' fill='#ADB5BD'/><path d='M100 184 L120 150 L140 184 L130 178 L120 186 L110 178Z' fill='#fff'/><circle cx='380' cy='260' r='34' fill='#fff' stroke='#DEE2E6' stroke-width='3'/><circle cx='380' cy='206' r='24' fill='#fff' stroke='#DEE2E6' stroke-width='3'/><circle cx='372' cy='200' r='3' fill='" + INK + "'/><circle cx='388' cy='200' r='3' fill='" + INK + "'/><path d='M380 208 L396 212 L380 214Z' fill='#FB8500'/>"],
    ['바닷가', '자연', sky('#90E0EF', '#CAF0F8') + cloud(380, 60) + "<circle cx='90' cy='70' r='30' fill='#FFD60A'/><rect y='180' width='480' height='90' fill='#0096C7'/><path d='M0 200 Q30 192 60 200 T120 200 T180 200 T240 200 T300 200 T360 200 T420 200 T480 200' fill='none' stroke='#fff' stroke-width='3' opacity='.7'/><path d='M0 260 Q120 240 240 262 T480 255 V360 H0Z' fill='#F4D58D'/><g transform='translate(400 270)'><path d='M0 0 Q4 -60 -10 -110' fill='none' stroke='#9C6644' stroke-width='10' stroke-linecap='round'/><path d='M-10 -110 Q-50 -120 -70 -90 M-10 -110 Q30 -130 50 -100 M-10 -110 Q-30 -150 -60 -140 M-10 -110 Q20 -150 40 -150' fill='none' stroke='#2D6A4F' stroke-width='12' stroke-linecap='round'/></g>"],
    ['성', '판타지', sky('#B8C0FF', '#FFD6FF') + cloud(80, 60, 0.9) + "<rect y='290' width='480' height='70' fill='#90BE6D'/><rect x='140' y='140' width='200' height='150' fill='#E2E8F0' stroke='#94A3B8' stroke-width='3'/>" + [120, 300].map((x) => "<rect x='" + x + "' y='90' width='60' height='200' fill='#CBD5E1' stroke='#94A3B8' stroke-width='3'/><path d='M" + (x - 6) + ' 92 L' + (x + 30) + ' 40 L' + (x + 66) + " 92Z' fill='#9D4EDD'/><path d='M" + (x + 30) + ' 40 L' + (x + 30) + ' 20 L' + (x + 46) + ' 26 L' + (x + 30) + " 32' fill='#F72585'/>").join('') + "<path d='M210 290 L210 230 Q240 196 270 230 L270 290Z' fill='#7F5539'/><rect x='170' y='170' width='24' height='34' rx='12' fill='#FFD60A'/><rect x='286' y='170' width='24' height='34' rx='12' fill='#FFD60A'/>"],
    ['우주 정거장', '판타지', "<rect width='480' height='360' fill='#0B1026'/>" + Array.from({ length: 50 }, (_, i) => "<circle cx='" + ((i * 101) % 480) + "' cy='" + ((i * 61) % 360) + "' r='" + (i % 3 ? 1.2 : 2) + "' fill='#fff' opacity='.8'/>").join('') + "<circle cx='80' cy='300' r='120' fill='#4361EE'/><path d='M0 260 Q60 230 120 270 Q160 300 200 290' fill='none' stroke='#70E000' stroke-width='14' opacity='.6'/><rect x='250' y='130' width='140' height='40' rx='20' fill='#ADB5BD'/><rect x='300' y='60' width='40' height='180' rx='8' fill='#CED4DA'/><rect x='200' y='140' width='50' height='20' fill='#4CC9F0'/><rect x='390' y='140' width='50' height='20' fill='#4CC9F0'/><circle cx='320' cy='150' r='10' fill='#FFD60A'/>"],
  ];
  MORE_BD.forEach(([n, c, body]) => LIB_BACKDROPS.push([n, BD(body), c]));
  const LIB_BD_CATS = ['전체', '기본', '자연', '장소', '실내', '판타지'];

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
  const SPRITES = 'data:image/png;base64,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';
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

  /* ==========================================================
   * 9. 시리얼 (Web Serial) · MicroPython 업로드
   * ========================================================== */
  const enc = new TextEncoder();
  // micro:bit 펌웨어 묶음(1.9MB)은 필요할 때만 불러옴 (웹사이트 버전: lib/mbx.*.js, 파일 하나 버전: 이미 들어 있음)
  let mbxLoading = null;
  function loadMBX() {
    if (window.MBX) return Promise.resolve(window.MBX);
    if (!window.MBX_SRC) return Promise.reject(new Error('MBX 없음'));
    if (!mbxLoading) {
      mbxLoading = new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = window.MBX_SRC;
        sc.onload = () => (window.MBX ? res(window.MBX) : rej(new Error('MBX 없음')));
        sc.onerror = () => { mbxLoading = null; rej(new Error('micro:bit 도구를 불러오지 못했습니다')); };
        document.head.appendChild(sc);
      });
    }
    return mbxLoading;
  }
  function status(msg, kind) {
    const el = $('statusMsg');
    el.textContent = msg || '';
    el.className = kind || '';
  }
  function monAppend(t) {
    const out = $('monOut');
    const clean = t.replace(/\x04>?/g, '').replace(/\r/g, '');
    if (!clean) return;
    out.textContent += clean;
    if (out.textContent.length > 60000) out.textContent = out.textContent.slice(-40000);
    out.scrollTop = out.scrollHeight;
  }
  function setConnUi() {
    const on = !!S.port;
    $('connDot').classList.toggle('on', on);
    $('btnConnect').lastChild.textContent = on ? ' 연결 끊기' : ' 보드 연결하기';
    $('statusConn').textContent = on ? '연결됨' : '연결 안 됨';
  }

  async function connect() {
    if (!('serial' in navigator)) {
      status('이 브라우저는 USB 연결을 지원하지 않습니다. 크롬이나 엣지에서 열어 주세요.', 'err');
      return;
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      S.port = port;
      setConnUi();
      status('연결했습니다.', 'ok');
      readLoop(port);
    } catch (e) {
      if (e && e.name === 'NotFoundError') status('보드를 고르지 않았습니다.');
      else status('연결 실패: ' + e.message + ' (다른 프로그램이 포트를 쓰고 있는지 확인하세요)', 'err');
    }
  }
  async function disconnect() {
    S.progRunning = false;
    const port = S.port;
    S.port = null;
    try { if (S.reader) await S.reader.cancel(); } catch (e) { /* 무시 */ }
    try { if (S.reader) S.reader.releaseLock(); } catch (e) { /* 무시 */ }
    // 읽기 잠금이 풀릴 때까지 기다렸다가 닫기 (안 닫히면 USB 설치가 "Unable to claim interface"로 실패)
    if (port) {
      for (let i = 0; i < 20; i++) {
        try { await port.close(); break; } catch (e) { await sleep(100); }
      }
    }
    setConnUi();
    status('연결을 끊었습니다.');
  }
  async function readLoop(port) {
    const dec = new TextDecoder();
    while (S.port === port && port.readable) {
      S.reader = port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await S.reader.read();
          if (done) break;
          const t = dec.decode(value, { stream: true });
          S.rx += t;
          if (S.rx.length > 200000) S.rx = S.rx.slice(-100000);
          if (!S.quiet) monAppend(t);
        }
      } catch (e) {
        if (S.port === port) status('시리얼 읽기 오류: ' + e.message, 'err');
      } finally {
        try { S.reader.releaseLock(); } catch (e) { /* 무시 */ }
      }
      if (S.port !== port) break;
      await sleep(50);
    }
  }
  if ('serial' in navigator) {
    navigator.serial.addEventListener('disconnect', (e) => {
      if (S.port && e.target === S.port) { S.port = null; setConnUi(); status('보드 연결이 끊어졌습니다.', 'err'); }
    });
  }

  async function send(str) {
    const w = S.port.writable.getWriter();
    try { await w.write(enc.encode(str)); } finally { w.releaseLock(); }
  }
  async function sendSlow(str) {
    const bytes = enc.encode(str);
    const w = S.port.writable.getWriter();
    try {
      for (let i = 0; i < bytes.length; i += 32) {
        await w.write(bytes.slice(i, i + 32));
        await sleep(8);
      }
    } finally { w.releaseLock(); }
  }
  async function waitFor(pred, timeout) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (pred()) return true;
      await sleep(20);
    }
    return false;
  }
  function pyStr(s) {
    let o = '"';
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (ch === '\\') o += '\\\\';
      else if (ch === '"') o += '\\"';
      else if (ch === '\n') o += '\\n';
      else if (ch === '\r') o += '\\r';
      else if (ch === '\t') o += '\\t';
      else if (c < 32 || c === 127) o += '\\x' + c.toString(16).padStart(2, '0');
      else if (c > 126) o += c > 0xffff ? '\\U' + c.toString(16).padStart(8, '0') : '\\u' + c.toString(16).padStart(4, '0');
      else o += ch;
    }
    return o + '"';
  }

  async function mpRawEnter() {
    S.quiet = true;
    let seen = '';                        // 진단용: 보드가 보낸 내용 모으기
    const keep = () => { seen += S.rx; if (seen.length > 4000) seen = seen.slice(-4000); };
    const RAW = /raw REPL; CTRL-B to exit\r?\n>/;
    for (let attempt = 0; attempt < 3; attempt++) {
      await send('\r\x03');
      await sleep(100);
      await send('\x03');
      await sleep(attempt ? 400 : 250);
      if (attempt === 2) { await send('\x02'); await sleep(200); }   // 혹시 raw 모드에 걸려 있으면 빠져나오기
      keep(); S.rx = '';
      await send('\x01');
      const ok = await waitFor(() => RAW.test(S.rx), 1500);
      if (ok) return;
    }
    if (isMicrobit()) {
      // 카메라 연결·시리얼 바꾸기 블록을 쓴 프로그램은 USB 통신을 멈춤 → 리셋 직후 2.5초 안에 끼어들기
      const msg = '응답이 없습니다. micro:bit 뒷면의 리셋 버튼을 한 번 눌러 보세요… (6초 동안 기다립니다)';
      status(msg, 'err');
      if ($('fwDlg').open) fwProgress(msg, 50);
      const t0 = Date.now();
      while (Date.now() - t0 < 6000) {
        keep(); S.rx = '';
        await send('\x03');
        await sleep(60);
        if (S.rx.indexOf('>>>') >= 0 || S.rx.indexOf('KeyboardInterrupt') >= 0 || S.rx.indexOf('MicroPython') >= 0) {
          await sleep(100);
          keep(); S.rx = '';
          await send('\x01');
          if (await waitFor(() => RAW.test(S.rx), 1500)) { status('연결됐습니다. 계속 진행합니다.'); return; }
        }
      }
    }
    keep();
    S.quiet = false;
    if (isMicrobit()) {
      const e = new Error('micro:bit에서 파이썬(MicroPython)이 응답하지 않습니다. 메이크코드 프로그램이 들어 있으면 파이썬 펌웨어를 먼저 설치해야 합니다.');
      e.code = 'NO_PY';
      e.diag = seen;
      throw e;
    }
    throw new Error('파이썬(MicroPython) 응답이 없습니다. ESP32·피코에 MicroPython 펌웨어가 설치돼 있는지, 고른 포트가 맞는지 확인하세요.');
  }
  // 보드가 보낸 내용을 보고 무엇이 문제인지 알려주기
  function diagText(seen) {
    const clean = String(seen || '').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) return '진단: 보드에서 아무 응답이 없었습니다 → 메이크코드 프로그램이 들어 있는 상태입니다(가장 흔함). 아래 방법으로 파이썬을 설치하세요. 다른 탭·프로그램이 이 포트를 쓰고 있어도 이렇게 됩니다.';
    if (/MicroPython|>>>|Traceback|KeyboardInterrupt/.test(clean)) return '진단: 파이썬은 설치돼 있는데 실행 중인 프로그램이 멈추지 않습니다 → 뒷면 리셋 버튼을 누르고 바로 다시 실행해 보세요. 그래도 안 되면 다시 설치하세요.';
    return '진단: 보드가 파이썬이 아닌 내용을 보내고 있습니다(메이크코드 프로그램) → 파이썬 설치가 필요합니다. 받은 내용: "' + clean.slice(-80) + '"';
  }
  // 설치 확인: 연결 → 파이썬 응답 확인 → 버전 보여주기
  async function fwCheck() {
    if (!('serial' in navigator)) { fwProgress('이 브라우저는 USB 연결을 지원하지 않습니다. 크롬·엣지를 쓰세요.', 0); return; }
    if (S.busy) return;
    $('fwCheck').disabled = true;
    try {
      if (!S.port) {
        fwProgress('보드를 고르세요 (목록에서 micro:bit 선택)', 5);
        await connect();
        if (!S.port) { fwProgress('보드를 고르지 않았습니다. 다시 눌러 주세요.', 0); return; }
        await sleep(300);
      }
      S.busy = true;
      fwProgress('파이썬 응답 확인 중…', 30);
      try {
        await mpRawEnter();
      } catch (e) {
        S.quiet = false;
        $('fwDiag').textContent = diagText(e.diag); $('fwDiag').hidden = false;
        fwProgress('❌ 아직 파이썬이 응답하지 않습니다. 위 진단을 보고 다시 설치하세요.', 0);
        $('fwHex').classList.add('pulse');
        return;
      }
      S.rx = '';
      await send('\x02');                 // raw 모드 끝내기 → 시작 문구(버전) 출력
      await waitFor(() => />>> /.test(S.rx), 1500);
      S.quiet = false;
      const m = S.rx.match(/MicroPython[^\r\n]*/);
      $('fwDiag').hidden = true; $('fwWhy').hidden = true;
      $('fwHex').classList.remove('pulse');
      fwProgress('✅ 파이썬이 설치돼 있습니다! ' + (m ? '(' + m[0].trim() + ')' : '') + '\n이제 창을 닫고 ▶ 실행 또는 ⬆ 보드에 저장을 누르세요.', 100);
      status('micro:bit 파이썬 확인 완료', 'ok');
    } finally {
      S.busy = false; S.quiet = false;
      $('fwCheck').disabled = false;
    }
  }
  async function mpExec(code, waitDone, timeout) {
    S.rx = '';
    await sendSlow(code);
    await send('\x04');
    const ok = await waitFor(() => S.rx.indexOf('OK') >= 0 || S.rx.indexOf('\x04') >= 0, 4000);
    if (!ok || S.rx.indexOf('OK') < 0) throw new Error('보드가 코드를 받지 못했습니다. 다시 시도해 주세요.');
    if (!waitDone) return '';
    const done = await waitFor(() => (S.rx.split('\x04').length - 1) >= 2, timeout || 15000);
    if (!done) throw new Error('보드 응답 시간이 지났습니다.');
    const after = S.rx.slice(S.rx.indexOf('OK') + 2);
    const parts = after.split('\x04');
    if (parts[1] && parts[1].trim()) throw new Error(parts[1].trim());
    return parts[0];
  }

  async function guard(fn) {
    if (S.busy) return;
    if (!S.port) { await connect(); if (!S.port) return; }
    S.busy = true;
    ['btnRun', 'btnUpload', 'edRun', 'edUpload'].forEach((id) => { $(id).disabled = true; });
    let autoFlash = false;
    try { await fn(); } catch (e) {
      S.quiet = false;
      if (e.code === 'NO_PY' && isMicrobit()) {
        // 공식 파이썬 에디터처럼: 파이썬이 없으면 파이썬 + 프로그램을 한 번에 저장
        autoFlash = true;
        monAppend('\n[알림] micro:bit에 파이썬이 없어서 파이썬과 프로그램을 함께 저장합니다.\n');
      } else {
        status(e.message, 'err');
        monAppend('\n[오류] ' + e.message + '\n');
        if (e.code === 'NO_PY') setTimeout(() => openFw(true, e.diag), 50);
      }
    }
    finally { S.busy = false; ['btnRun', 'btnUpload', 'edRun', 'edUpload'].forEach((id) => { $(id).disabled = false; }); }
    if (autoFlash) await usbSave('micro:bit에 파이썬이 없어서 파이썬 + 프로그램을 함께 저장합니다… (처음 한 번 20~40초)');
  }

  // ⬆ 보드에 저장 (micro:bit · 마퀸): 공식 파이썬 에디터처럼 "파이썬 펌웨어 + main.py"를 USB로 한 번에 저장
  //   처음 한 번만 오래 걸리고(전체 저장), 그다음부터는 바뀐 부분만 써서 몇 초면 끝남.
  //   시리얼 연결(보드 연결하기)이 없어도 됩니다.
  async function usbSave(why) {
    if (!('usb' in navigator)) {
      status('이 브라우저는 USB 저장을 지원하지 않습니다. 크롬·엣지를 쓰거나 hex 파일을 받아 끌어다 놓으세요.', 'err');
      openFw(false);
      return false;
    }
    if (S.busy) return false;
    const code = currentCode();
    const btns = ['btnRun', 'btnUpload', 'edRun', 'edUpload'];
    const lbl = $('btnUpload').querySelector('.lbl');
    const oldLbl = lbl.textContent;
    S.busy = true;
    btns.forEach((id) => { $(id).disabled = true; });
    const oldPort = S.port;
    try {
      if (S.port) { status('시리얼 연결을 잠시 끊는 중…'); await disconnect(); await sleep(400); }
      status(why || '보드에 저장 중… (목록이 뜨면 BBC micro:bit를 고르세요)');
      await (await loadMBX()).flash(code, (stage, pct) => {
        const name = { Initializing: '준비 중', FindingDevice: 'micro:bit 고르기', Connecting: '연결 중', PartialFlashing: '저장 중',
          FullFlashing: '처음 저장 중 (파이썬 포함, 20~40초)', Retry: 'USB를 풀고 다시 시도하는 중' }[stage] || stage;
        const p = typeof pct === 'number' ? Math.round(pct * 100) : null;
        lbl.textContent = ' 저장 중' + (p !== null ? ' ' + p + '%' : '…');
        status(name + (p !== null ? ' ' + p + '%' : '…'));
      });
      status('✅ 보드에 저장했습니다. micro:bit가 다시 시작해서 프로그램이 실행됩니다.', 'ok');
      monAppend('\n[보드에 저장 완료: 파이썬 + main.py ' + code.length + '자]\n');
      S.progRunning = true;
      if (oldPort) { await sleep(800); await reopenSerial(oldPort); }
      return true;
    } catch (e) {
      console.error(e);
      const m = (e && e.message) ? e.message : String(e);
      if (/No device selected|NotFoundError/i.test(m)) status('micro:bit를 고르지 않았습니다. 다시 눌러 주세요.', 'err');
      else {
        status('USB 저장 실패: ' + m, 'err');
        openFw(false);
        if (/claim|Unable to/i.test(m)) {
          fwProgress('저장 실패: 다른 프로그램이 micro:bit USB를 쓰고 있습니다.\n' +
            '① 메이크코드·파이썬 에디터 탭을 모두 닫으세요\n② USB 선을 뺐다가 다시 꽂고 다시 저장하세요\n' +
            '③ 그래도 안 되면 [hex 파일 받기] → MICROBIT 드라이브에 끌어다 놓기 (항상 됩니다)', 0);
        } else fwProgress('저장 실패: ' + m + '\nUSB 선을 다시 꽂고 다시 하거나, [hex 파일 받기]를 이용하세요.', 0);
        $('fwHex').classList.add('pulse');
      }
      if (oldPort && !S.port) await reopenSerial(oldPort);
      return false;
    } finally {
      lbl.textContent = oldLbl;
      S.busy = false;
      btns.forEach((id) => { $(id).disabled = false; });
    }
  }

  async function uploadPy() {
    const code = currentCode();
    status('업로드 준비 중…');
    await mpRawEnter();
    const chunks = [];
    const chars = Array.from(code);
    for (let i = 0; i < chars.length; i += 200) chunks.push(chars.slice(i, i + 200).join(''));
    const script = ["f=open('main.py','w')"].concat(chunks.map((c) => 'f.write(' + pyStr(c) + ')')).concat(['f.close()']).join('\n');
    status('업로드 중… (' + code.length + '자)');
    await mpExec(script, true, 60000);
    status('저장 완료. 보드를 다시 시작합니다.', 'ok');
    monAppend('\n[업로드 완료: main.py ' + code.length + '자]\n');
    S.rx = '';
    await sendSlow('import machine\nmachine.reset()');
    await send('\x04');
    await sleep(300);
    S.quiet = false;
    S.progRunning = true;
  }
  async function runPy() {
    const code = currentCode();
    status('실행 준비 중…');
    await mpRawEnter();
    await mpExec(code, false);
    S.quiet = false;
    const shown = S.rx.slice(S.rx.indexOf('OK') + 2);
    if (shown) monAppend(shown);
    monAppend('\n[실행 중 · 정지 버튼으로 멈춤 / 저장되지 않음]\n');
    status('실행 중입니다. (보드에 저장되지 않음)', 'ok');
    S.progRunning = true;
  }

  $('btnConnect').addEventListener('click', () => (S.port ? disconnect() : connect()));
  const devNow = () => S.targets.find((t) => t.id === S.cur && t.kind === 'device');
  const doRun = () => {
    const t = devNow();
    if (!t) { status('보드를 먼저 고르세요 (오른쪽 아래 목록).', 'err'); return; }
    if (t.lang === 'c' || t.device === 'rpi') { openHelp(t.device === 'rpi' ? 'rpi' : 'c'); return; }
    showTools('serial');
    guard(runPy);
  };
  const doUpload = () => {
    const t = devNow();
    if (!t) { status('보드를 먼저 고르세요 (오른쪽 아래 목록).', 'err'); return; }
    if (t.lang === 'c' || t.device === 'rpi') { downloadCode(); openHelp(t.device === 'rpi' ? 'rpi' : 'c'); return; }
    if (t.device === 'microbit' || t.device === 'maqueen') { usbSave(); return; }   // 연결 없이 USB로 바로 저장
    showTools('serial');
    guard(uploadPy);
  };
  $('btnRun').addEventListener('click', doRun);
  $('edRun').addEventListener('click', doRun);
  $('btnUpload').addEventListener('click', doUpload);
  $('edUpload').addEventListener('click', doUpload);
  async function doStop() {
    S.progRunning = false;
    if (!S.port) return;
    try {
      await send('\r\x03\x03');
      await sleep(100);
      await send('\x02');
      if (S.device === 'maqueen') {
        await sleep(200);
        await send('\r\x03');
        await sleep(100);
        await send("i2c.write(0x10, bytes([0, 0, 0]))\r\ni2c.write(0x10, bytes([2, 0, 0]))\r\n");
      }
      status('정지했습니다.');
    } catch (e) { status('정지 실패: ' + e.message, 'err'); }
  }
  $('btnStop').addEventListener('click', doStop);
  $('edStop').addEventListener('click', doStop);
  /* ---------- micro:bit 파이썬 펌웨어 + main.py 설치 (WebUSB) / hex 파일 ---------- */
  // 메이크코드 프로그램이 들어 있는 micro:bit도 한 번에 파이썬으로 바꿈 (python.microbit.org와 같은 방식)
  function fwProgress(text, pct) {
    $('fwMsg').textContent = text;
    $('fwBar').style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
  }
  function openFw(fromError, diag) {
    if (!isMicrobit()) return;
    $('fwWhy').hidden = !fromError;
    $('fwDiag').hidden = !fromError;
    if (fromError) $('fwDiag').textContent = diagText(diag);
    fwProgress('', 0);
    $('fwHex').classList.remove('pulse');
    $('fwFlash').disabled = false;
    if (!$('fwDlg').open) $('fwDlg').showModal();
  }
  async function reopenSerial(port) {
    for (let i = 0; i < 10; i++) {
      await sleep(500);
      try {
        const ports = await navigator.serial.getPorts();
        const p = ports.indexOf(port) >= 0 ? port : ports[0];
        if (!p) continue;
        await p.open({ baudRate: 115200 });
        S.port = p;
        setConnUi();
        readLoop(p);
        return true;
      } catch (e) { /* 아직 준비 안 됨 → 다시 */ }
    }
    return false;
  }
  async function fwFlashUsb() {
    if (!('usb' in navigator)) { fwProgress('이 브라우저는 USB 바로 설치(WebUSB)를 지원하지 않습니다. 크롬·엣지를 쓰거나 hex 파일 받기를 이용하세요.', 0); return; }
    if (S.lang === 'c') return;
    const code = currentCode();
    $('fwFlash').disabled = true;
    S.busy = true;
    const oldPort = S.port;
    try {
      if (S.port) { fwProgress('시리얼 연결을 잠시 끊는 중…', 2); await disconnect(); await sleep(500); }
      $('fwHex').classList.remove('pulse');
      fwProgress('micro:bit를 고르세요 (목록에서 "BBC micro:bit" 선택)', 5);
      await (await loadMBX()).flash(code, (stage, pct) => {
        const name = { Connecting: '연결 중', PartialFlashing: '빠른 설치 중', FullFlashing: '전체 설치 중 (처음 한 번은 20~40초)', Retry: 'USB를 풀고 다시 시도하는 중' }[stage] || stage;
        fwProgress(name + '…', typeof pct === 'number' ? 5 + pct * 95 : 10);
      });
      fwProgress('설치 완료! micro:bit가 다시 시작합니다.', 100);
      monAppend('\n[설치 완료: 파이썬 펌웨어 + main.py ' + code.length + '자]\n');
      status('micro:bit에 파이썬과 프로그램을 설치했습니다. 이제부터 🚩 실행 · 보드에 저장을 쓸 수 있습니다.', 'ok');
      S.progRunning = true;
      if (await reopenSerial(oldPort)) status('설치 완료 · 시리얼 다시 연결됨', 'ok');
      setTimeout(() => { if ($('fwDlg').open) $('fwDlg').close(); }, 1200);
    } catch (e) {
      console.error(e);
      const m = (e && e.message) ? e.message : String(e);
      if (/No device selected|NotFoundError/i.test(m)) fwProgress('micro:bit를 고르지 않았습니다. 다시 눌러 주세요.', 0);
      else if (/claim|Unable to/i.test(m)) {
        fwProgress('설치 실패: 다른 프로그램이 micro:bit USB를 쓰고 있습니다.\n' +
          '① 메이크코드(makecode.microbit.org)·파이썬 에디터 탭을 모두 닫으세요 (페어링된 탭이 USB를 잡고 있습니다)\n' +
          '② USB 선을 뺐다가 다시 꽂고 [USB로 바로 설치]를 다시 누르세요\n' +
          '③ 그래도 안 되면 [hex 파일 받기] → MICROBIT 드라이브에 끌어다 놓기 (항상 됩니다)', 0);
        $('fwHex').classList.add('pulse');
      } else fwProgress('설치 실패: ' + m + ' — USB 선을 다시 꽂고 다시 시도하거나, hex 파일 받기를 이용하세요.', 0);
      if (oldPort && !S.port) await reopenSerial(oldPort);
    } finally {
      S.busy = false;
      $('fwFlash').disabled = false;
    }
  }
  async function fwDownloadHex() {
    const code = S.lang === 'c' ? '' : currentCode();
    fwProgress('hex 파일 만드는 중…', 30);
    let mbx;
    try { mbx = await loadMBX(); } catch (e) { fwProgress('micro:bit 도구를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', 0); return; }
    download('microbit_' + stamp() + '.hex', mbx.universalHex(code), 'application/octet-stream');
    $('fwHex').classList.remove('pulse');
    fwProgress('hex 파일을 받았습니다 (다운로드 폴더).\n① 파일 탐색기에서 MICROBIT 드라이브로 끌어다 놓기\n② 노란 불이 깜빡이다 멈추면 완료 (드라이브 창이 저절로 닫혀도 정상)\n③ [✔ 파이썬 설치 확인] 누르기 (연결이 끊겼으면 보드를 다시 고르세요)', 100);
    $('fwCheck').classList.add('pulse');
  }
  $('fwFlash').addEventListener('click', fwFlashUsb);
  $('fwHex').addEventListener('click', fwDownloadHex);
  $('fwCheck').addEventListener('click', () => { $('fwCheck').classList.remove('pulse'); fwCheck(); });
  $('fwClose').addEventListener('click', () => $('fwDlg').close());
  $('btnFwMenu').addEventListener('click', () => openFw(false));
  $('btnHexMenu').addEventListener('click', () => { if (isMicrobit()) { openFw(false); fwDownloadHex(); } else status('hex 파일은 micro:bit 보드에서만 만들 수 있습니다.', 'err'); });

  $('btnClearMon').addEventListener('click', () => { $('monOut').textContent = ''; });
  $('monForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('monInput').value;
    if (!S.port) { status('먼저 보드를 연결하세요.', 'err'); return; }
    try { await send(v + '\r\n'); $('monInput').value = ''; } catch (err) { status('보내기 실패: ' + err.message, 'err'); }
  });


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

  /* ==========================================================
   * 10. 보드 도구 창 (코드 미리보기 · 시리얼 · 📷 카메라 · 🤖 AI)
   * ========================================================== */
  const CAM = { on: false };
  const VIEWS = ['code', 'serial', 'cam', 'ai'];
  const cap = (k) => k[0].toUpperCase() + k.slice(1);
  function showStage(v) { showTools(v, true); }
  // 보드 도구 창 열기 (keepOpen: 닫혀 있으면 그대로)
  function showTools(v, quiet) {
    if (!isDev(curTarget())) return;
    if (!quiet || !$('boardTools').hidden) $('boardTools').hidden = false;
    VIEWS.forEach((k) => {
      $('view' + cap(k)).classList.toggle('on', k === v);
      $('stage' + cap(k)).hidden = k !== v;
    });
    if (v === 'cam' && !CAM.on && !$('boardTools').hidden) camStart();
    if (v !== 'cam' && CAM.on) camStop();
    if (v === 'ai') aiResize();
    if (v === 'serial') { const o = $('monOut'); o.scrollTop = o.scrollHeight; }
    $('btnTools').classList.toggle('on', !$('boardTools').hidden);
  }
  VIEWS.forEach((k) => $('view' + cap(k)).addEventListener('click', () => showTools(k)));
  $('btnTools').addEventListener('click', () => {
    const open = $('boardTools').hidden;
    $('boardTools').hidden = !open;
    if (!open && CAM.on) camStop();
    $('btnTools').classList.toggle('on', open);
    if (open) showTools(VIEWS.find((k) => !$('stage' + cap(k)).hidden) || 'code');
  });
  $('toolsClose').addEventListener('click', () => { $('boardTools').hidden = true; if (CAM.on) camStop(); $('btnTools').classList.remove('on'); });

  const camHost = () => {
    const h = ($('camHost').value || '192.168.4.1').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    try { localStorage.setItem('mcs.camHost', h); } catch (e) { /* 무시 */ }
    return h;
  };
  function camMsg(t, kind) { const el = $('camMsg'); el.textContent = t; el.className = 'cam-msg ' + (kind || ''); }
  function camStart() {
    const h = camHost();
    const img = $('camImg');
    img.onload = () => { $('camEmpty').hidden = true; camMsg('영상 수신 중', 'ok'); };
    img.onerror = () => {
      img.removeAttribute('src');
      $('camEmpty').hidden = false;
      $('camEmpty').textContent = '영상을 받지 못했습니다. 노트북이 카메라 와이파이(MAQUEEN-01 등)에 연결됐는지, 주소가 맞는지 확인하세요.';
      camMsg('연결 안 됨', 'err');
    };
    $('camEmpty').hidden = false;
    $('camEmpty').textContent = '연결 중…';
    img.src = 'http://' + h + ':81/stream?t=' + Date.now();
    CAM.on = true;
    $('camToggle').textContent = '■ 멈춤';
    if (location.protocol === 'https:') camMsg('https 페이지에서는 영상이 막힐 수 있어요. 내려받은 html 파일로 여세요.', 'err');
  }
  function camStop() {
    $('camImg').removeAttribute('src');
    CAM.on = false;
    $('camToggle').textContent = '▶ 보기';
    $('camEmpty').hidden = false;
    $('camEmpty').textContent = '노트북을 카메라 와이파이(MAQUEEN-01 등)에 연결한 뒤 ▶ 보기';
    camMsg('');
  }
  $('camToggle').addEventListener('click', () => (CAM.on ? camStop() : camStart()));
  $('camShot').addEventListener('click', async () => {
    try {
      const r = await fetch('http://' + camHost() + '/capture?t=' + Date.now());
      if (!r.ok) throw new Error('HTTP ' + r.status);
      download('cam_' + stamp() + '.jpg', await r.blob());
      camMsg('사진 저장', 'ok');
    } catch (e) { camMsg('사진 저장 실패: ' + e.message, 'err'); }
  });
  const camGet = (path) => fetch('http://' + camHost() + path, { mode: 'no-cors' }).catch(() => camMsg('카메라에 명령을 보내지 못했습니다.', 'err'));
  ['vflip', 'hmirror'].forEach((k) => {
    $('cam_' + k).addEventListener('change', (e) => camGet('/control?var=' + k + '&val=' + (e.target.checked ? 1 : 0)));
  });
  document.querySelectorAll('[data-drive]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [l, r] = btn.dataset.drive.split(',');
      camGet('/drive?l=' + l + '&r=' + r);
      camMsg('바퀴 명령 ' + l + ', ' + r);
    });
  });
  try { $('camHost').value = localStorage.getItem('mcs.camHost') || '192.168.4.1'; } catch (e) { /* 무시 */ }

  /* ==========================================================
   * 11. 도움말
   * ========================================================== */
  const HELP = {
    common:
      '<h3>스프라이트 코딩 (스크래치와 같아요)</h3><ol><li>오른쪽 아래에서 스프라이트를 고르고, 왼쪽 블록을 끌어와 <b>🚩 클릭했을 때</b> 아래에 붙입니다.</li>' +
      '<li>무대 위 <b>🚩</b>를 누르면 실행, <b>🛑</b>는 정지입니다. 무대 위 스프라이트는 마우스로 끌어 옮길 수 있습니다.</li>' +
      '<li><b>모양</b> 탭에서 모양을 고르거나 그림을 올리고, 스프라이트 목록의 <b>＋</b>로 스프라이트를 추가합니다.</li></ol>' +
      '<h3>보드 코딩 (메이크코드와 같아요)</h3><ol><li>블록 메뉴 왼쪽 아래 <b>＋ 확장</b> → micro:bit · 마퀸 · 아두이노 우노 · ESP32 · 라즈베리 파이 · 피코 중 하나를 추가합니다.</li>' +
      '<li>스프라이트 목록에 생긴 <b>보드</b>를 누르면 메이크코드 블록이 나옵니다. <b>시작하면</b> · <b>무한반복 실행</b> 안에 블록을 넣으세요.</li>' +
      '<li>위쪽 보드 막대에서 <b>보드 연결</b> → <b>▶ 실행</b>(바로 실행) 또는 <b>⬆ 보드에 저장</b>(전원을 껐다 켜도 실행).</li>' +
      '<li><b>🛠 보드 도구</b>에서 코드 미리보기 · 시리얼 모니터 · 카메라 · AI 화면을 엽니다. <b>🐍 파이썬</b> 탭에서는 코드로 직접 코딩합니다.</li></ol>' +
      '<p>크롬 또는 엣지 브라우저에서 사용하세요.</p>',
    microbit:
      '<h3>micro:bit · 마퀸 저장하기 <span class="tag">파이썬</span></h3><ol>' +
      '<li><b>⬆ 보드에 저장</b>: 연결하기 없이 바로 됩니다. 처음 한 번 목록에서 <b>BBC micro:bit</b>를 고르면 그다음부터는 묻지 않습니다.</li>' +
      '<li>공식 파이썬 에디터처럼 <b>파이썬 + 프로그램</b>이 함께 들어갑니다. 처음(또는 메이크코드를 썼던 micro:bit)은 20~40초, 그다음부터는 몇 초면 끝납니다.</li>' +
      '<li><b>▶ 실행</b>: 보드 연결하기 후 저장하지 않고 바로 실행합니다. 파이썬이 없으면 자동으로 저장 방식으로 바뀝니다.</li>' +
      '<li>USB 저장이 안 되면(메이크코드 탭이 열려 있을 때 등) <b>파일 → hex 파일 받기</b> → MICROBIT 드라이브에 끌어다 놓기.</li></ol>' +
      '<h3>스크래치와 다른 점</h3><ul>' +
      '<li>버튼·흔들기·라디오 같은 이벤트는 "무한 반복하기"와 "~초 기다리기" 중에 확인해 실행합니다. 이벤트 블록 안에는 긴 반복을 넣지 마세요.</li>' +
      '<li>라디오는 이 앱으로 만든 micro:bit끼리 통합니다. 블루투스·IR 리모컨은 파이썬(MicroPython)에서 쓸 수 없어 넣지 않았습니다.</li>' +
      '<li>소리 표현·로고 터치·마이크·음량은 micro:bit V2 전용입니다.</li></ul>' +
      '<h3>ESP32 카메라 <span class="tag">카메라</span></h3><ol>' +
      '<li>카메라는 전원만 들어가면 스스로 켜지고 와이파이(MAQUEEN-01 등, 비밀번호 12345678)를 만듭니다. 켜는 블록은 필요 없습니다.</li>' +
      '<li>노트북을 그 와이파이에 연결 → 오른쪽 무대의 <b>📷 카메라</b>. 사진 저장, 화면 뒤집기, 바퀴 시험을 할 수 있습니다.</li>' +
      '<li>노트북 명령으로 달리기: ESP32-CAM <b>IO13 → 마퀸 P0</b> (부저 스위치 OFF) 연결 후 <b>예제 → 카메라 자율주행</b>을 보드에 저장.</li>' +
      '<li>카메라 신호선을 P0에 꽂으면 소리(음악·효과음)는 <b>micro:bit V2 뒷면 스피커</b>로 자동으로 나옵니다. 마퀸 부저 스위치는 OFF로 두세요.</li>' +
      '<li>카메라 연결 블록 이후에는 시리얼(▶ 실행)이 멈춥니다. 그래도 <b>⬆ 보드에 저장</b>은 USB로 바로 됩니다.</li></ol>' +
      '<h3>🧠 AI 자율주행 블록 <span class="tag">스프라이트</span></h3><ol>' +
      '<li><b>예제 → 🧠 마퀸: AI 자율주행</b>을 열면 마퀸 보드와 "AI 자율주행" 스프라이트가 생깁니다. 마퀸 보드는 <b>⬆ 보드에 저장</b>.</li>' +
      '<li>노트북 와이파이를 <b>MAQUEEN-01</b>(번호에 맞게)에 연결 → 🚩. 무대에 카메라 화면이 나옵니다.</li>' +
      '<li><b>스페이스</b>: 데이터 수집 시작/멈춤 — 마우스를 좌우로 움직여 운전하면 0.2초마다 사진이 a~g 7칸으로 저장됩니다(gi.py).</li>' +
      '<li><b>T</b>: 학습(dl.py, 1~3분) 후 이 노트북에 저장 · <b>A</b>: 자율주행(ar.py) · <b>S</b>: 멈춤 · <b>D</b>: 사진 zip 받기.</li>' +
      '<li>마퀸 번호 바꾸기: <b>🔢 연결된 카메라의 마퀸 번호를 ○번으로 바꾸기</b> 블록 (카메라 펌웨어 v4). 바꾼 뒤 새 와이파이에 다시 연결.</li>' +
      '<li>블록은 <b>＋ 확장 → AI 자율주행</b>에서도 추가할 수 있습니다. 내려받은 html(노트북용)에서 쓰세요.</li></ol>' +
      '<h3>AI 얼굴 인식 · 손 인식 <span class="tag">확장</span></h3><ol>' +
      '<li><b>＋ 확장</b>에서 AI 얼굴 인식 / AI 손 인식을 추가합니다.</li>' +
      '<li>인식은 노트북(브라우저)이 하고, 결과를 USB로 micro:bit에 보냅니다. 처음 한 번 인공지능 모델을 내려받으므로 <b>인터넷</b>이 필요합니다.</li>' +
      '<li>오른쪽 <b>🤖 AI</b> 화면 → 노트북 카메라 또는 ESP32-CAM 선택 → <b>▶ AI 시작</b> (카메라 권한 허용).</li>' +
      '<li><b>보드 연결하기</b> → <b>🚩 실행</b> 또는 <b>보드에 저장</b>하면 0.1초마다 결과가 micro:bit로 갑니다. USB 선은 계속 연결해 두세요.</li>' +
      '<li>x 위치: 왼쪽 -100 ~ 가운데 0 ~ 오른쪽 100. 마퀸 조향(-99~99)에 바로 쓸 수 있습니다.</li></ol>',
    esp32:
      '<h3>ESP32 <span class="tag">파이썬</span> <span class="tag">C</span></h3><ol>' +
      '<li><b>파이썬</b>: MicroPython 펌웨어가 필요합니다. micropython.org/download/ESP32_GENERIC 의 .bin을 espressif.github.io/esptool-js 에서 설치한 뒤 보드 연결하기 → 보드에 저장.</li>' +
      '<li><b>C</b>: 파일 → 코드 파일 받기로 sketch.ino를 받아 아두이노 IDE(보드: ESP32 Dev Module)에서 업로드합니다.</li>' +
      '<li>ESP32의 아날로그 입력은 0~4095, 내장 LED는 보통 2번 핀입니다.</li></ol>',
    esp32cam:
      '<h3>📷 ESP32-CAM 마퀸 카메라 <span class="tag">C</span></h3><ol>' +
      '<li>블록으로 카메라 핫스팟 펌웨어(cam ap)를 만듭니다: 카메라 켜기 → 화면 방향 → 마퀸과 연결 → 와이파이 핫스팟(번호) → 웹서버, 무한 반복: 운전 명령 전달 · 다시 시작.</li>' +
      '<li><b>⬆ sketch.ino 받기</b> → 아두이노 IDE에서 열기 → 보드 <b>AI Thinker ESP32-CAM</b>, 도구 → <b>PSRAM: Enabled</b> → ESP32-CAM-MB에 꽂아 업로드.</li>' +
      '<li>처음 한 번: 보드 매니저에서 <b>esp32 by Espressif Systems</b> 설치. "Connecting…"에서 멈추면 MB의 IO0를 누른 채 RST를 한 번 누르세요.</li>' +
      '<li>업로드 후 MB에서 빼서 마퀸에 연결: 빨강 5V → S1 + · 검정 GND → S1 − · 초록 IO13 → P0 S (부저 스위치 OFF).</li>' +
      '<li>번호·화면 방향은 노트북의 <b>AI 자율주행</b> 블록으로 바꿔도 카메라에 저장됩니다. 모든 마퀸에 같은 코드를 올리면 됩니다.</li></ol>',
    rpi:
      '<h3>라즈베리 파이 4/5 <span class="tag">파이썬</span></h3><ol>' +
      '<li><b>⬆ main.py 받기</b>로 코드를 받아 라즈베리 파이에 복사합니다 (USB 메모리·VNC·공유 폴더 등).</li>' +
      '<li>라즈베리 파이 터미널에서 <code>python3 main.py</code> 로 실행합니다. (gpiozero는 라즈베리 파이 OS에 기본으로 들어 있습니다)</li>' +
      '<li>핀 번호는 <b>BCM(GPIO) 번호</b>입니다. 예: GPIO17 = 11번 핀. 초음파 ECHO는 5V→3.3V 분배 저항을 꼭 쓰세요.</li></ol>',
    pico:
      '<h3>라즈베리 파이 피코 <span class="tag">파이썬</span></h3><ol>' +
      '<li>피코에 MicroPython 펌웨어(.uf2)가 있어야 합니다. BOOTSEL 버튼을 누른 채 USB를 꽂고, micropython.org/download/RPI_PICO 의 .uf2 파일을 RPI-RP2 드라이브에 넣습니다.</li>' +
      '<li>그다음 <b>보드 연결</b> → <b>▶ 실행</b> / <b>⬆ 보드에 저장</b>. 내장 LED는 25번(피코 W는 "LED") 핀입니다.</li></ol>',
    uno:
      '<h3>아두이노 우노 <span class="tag">C</span></h3><ol>' +
      '<li>파일 → <b>코드 파일 받기</b>로 sketch.ino를 받습니다.</li><li>아두이노 IDE에서 열고 보드: Arduino Uno, 포트를 고른 뒤 업로드합니다.</li>' +
      '<li>아날로그 핀 0~5는 A0~A5로 바뀝니다. "🚩 시작했을 때" 바로 아래의 "무한 반복하기"는 loop()로 들어갑니다.</li></ol>',
  };
  function openHelp(kind) {
    let body = HELP.common;
    if (kind === 'c') body = '<h3>C 코드 업로드</h3><p>C 코드는 아직 앱에서 바로 올릴 수 없습니다. <b>파일 → 코드 파일 받기</b>로 sketch.ino를 받아 아두이노 IDE에서 업로드해 주세요.</p>' +
      (S.device === 'esp32cam' ? HELP.esp32cam : S.device === 'esp32' ? HELP.esp32 : HELP.uno);
    if (kind === 'rpi') body = HELP.rpi;
    else if (kind === 'rpi') body = HELP.rpi;
    else body += isMicrobit() ? HELP.microbit : (HELP[S.device] || '');
    body += '<p style="color:var(--muted);font-size:12px;margin-top:14px">' + APP.name + ' v' + APP.version + '</p>';
    $('helpBody').innerHTML = body;
    $('helpDlg').showModal();
  }
  $('btnHelp').addEventListener('click', () => openHelp());
  $('btnHelpClose').addEventListener('click', () => $('helpDlg').close());

  /* ==========================================================
   * 12. 시작
   * ========================================================== */
  window.addEventListener('resize', () => { Blockly.svgResize(ws); cm.refresh(); });
  // 처음에는 항상 새 프로젝트로 시작 → 지난 작업이 있으면 "이어서 하기 / 새로 시작" 고르기
  //   (학교 공용 PC에서 앞 학생 작품이 그대로 보이지 않게)
  //   주소 끝에 ?new 를 붙이면 묻지 않고 새로 시작 (수업용 링크)
  // 웹사이트로 열었을 때만 "오프라인 버전 받기" 보이기
  if (/^https?:/.test(location.protocol) && window.MBX_SRC) { $('btnOffline').hidden = false; $('offlineHr').hidden = false; }
  $('btnSim').addEventListener('click', () => SIM.open());
  $('btnLicense').addEventListener('click', () => {
    $('helpBody').innerHTML = '<h3>오픈소스 라이선스</h3><p>이 앱은 아래 오픈소스를 사용합니다. 감사합니다.</p><ul>' +
      '<li><b>Blockly</b> 10.4.3 — Apache License 2.0 (Google)</li>' +
      '<li><b>CodeMirror</b> 5.65.16 — MIT License</li>' +
      '<li><b>@microbit/microbit-fs</b> 0.11.0, <b>@microbit/microbit-connection</b> 1.0.1 — MIT License (Micro:bit Educational Foundation)</li>' +
      '<li><b>MicroPython</b> micro:bit 펌웨어 V1 1.1.1 · V2 2.1.2 — MIT License</li>' +
      '<li><b>MediaPipe Tasks Vision</b> 0.10.14 (AI 얼굴·손 인식) — Apache License 2.0 (Google)</li>' +
      '<li><b>TensorFlow.js</b> 4.22.0 (가상 주행장 학습) — Apache License 2.0 (Google)</li></ul>' +
      '<p>스프라이트·배경 그림은 이 앱에서 직접 그린 것입니다. 전체 라이선스 문서: <code>THIRD_PARTY_LICENSES.txt</code></p>';
    $('helpDlg').showModal();
  });
  newProject();
  $('devFw').addEventListener('click', () => openFw(false));
  setConnUi();
  renderStage();
  setTimeout(() => { Blockly.svgResize(ws); cm.refresh(); }, 50);
  status('🚩를 눌러 보세요! 보드는 블록 메뉴 아래 "＋ 확장"으로 추가합니다.');
  (async () => {
    if (/[?&]new\b/.test(location.search)) { autosaveOn = true; return; }
    const saved = await readAutosave();
    if (!saved) { autosaveOn = true; return; }
    const d = saved.data;
    $('resumeTitle').textContent = d.title || '나의 프로젝트';
    const n = d.targets.filter((t) => t.kind === 'sprite').length; const nb = d.targets.filter((t) => t.kind === 'device').length;
    $('resumeInfo').textContent = (saved.time ? new Date(saved.time).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' 저장 · ' : '') +
      '스프라이트 ' + n + '개' + (nb ? ' · 보드 ' + nb + '개' : '');
    $('resumeDlg').showModal();
    $('resumeDlg').addEventListener('cancel', (e) => e.preventDefault());   // Esc로 닫지 않기
    $('resumeYes').onclick = () => { $('resumeDlg').close(); autosaveOn = true; try { loadProject(d); status('지난 작업을 불러왔습니다.', 'ok'); } catch (e) { console.error(e); status('지난 작업을 불러오지 못했습니다.', 'err'); } };
    $('resumeNo').onclick = () => { $('resumeDlg').close(); autosaveOn = true; autosave(); status('새로 시작합니다.'); };
  })();

  // 테스트·확장용
  window.MCS = { SIM, AD, LIB_SPRITES, LIB_BACKDROPS, svgUrl, ws, generate, S, PY, C, JS, RT, loadProject, projectData, pyStr, SAMPLES, SPRITE_SAMPLES, DEFS, HAT_TYPES, BOARDS,
    buildDeviceToolbox, buildSpriteToolbox, selectTarget, addDevice, newProject, showTab, cm, currentCode, deviceCode, targetCode, AI, aiSendNow,
    showTools, curTarget, saveCurrentTarget };
})();
