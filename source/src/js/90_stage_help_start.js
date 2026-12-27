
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
