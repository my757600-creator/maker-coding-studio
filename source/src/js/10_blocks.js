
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
