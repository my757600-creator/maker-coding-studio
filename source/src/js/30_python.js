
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
