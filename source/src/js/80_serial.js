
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

