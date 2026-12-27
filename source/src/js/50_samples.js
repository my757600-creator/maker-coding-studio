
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
