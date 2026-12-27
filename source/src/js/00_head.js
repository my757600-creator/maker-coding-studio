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
