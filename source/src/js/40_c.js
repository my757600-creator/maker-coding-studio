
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
