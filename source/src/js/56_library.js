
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
