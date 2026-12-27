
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
