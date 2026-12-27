# 웹사이트(클라우드)로 서비스하기

## 0. 원리
- 이 앱은 **모든 실행이 사용자 브라우저 안에서** 일어납니다. 서버는 `dist/` 폴더의 파일을 보내 주기만 합니다.
- 그래서 일반 서버 대신 **CDN(정적 호스팅)** 에 올리면 접속자가 아주 많아도 버팁니다.
- `python3 build.py` → `dist/` 폴더가 그대로 올릴 파일입니다.

## 1. Cloudflare Pages에 올리기 (추천 · 정적 파일 트래픽 무료)
1. https://dash.cloudflare.com 가입 → 왼쪽 **Workers & Pages** → **Create** → **Pages** → **Upload assets**
2. 프로젝트 이름 입력 (예: `maker-coding`) → `dist` 폴더 안의 파일 전체를 끌어다 놓기 → **Deploy**
3. `https://maker-coding.pages.dev` 주소로 바로 열립니다 (https 자동)
4. 내 도메인 연결: 프로젝트 → **Custom domains** → `code.내도메인.com` 입력 → 안내대로 DNS 설정
5. 고칠 때: `python3 build.py` → 같은 프로젝트에 **Create new deployment** 로 dist 다시 올리기
   - 큰 파일(lib/…)은 이름에 해시가 붙어 있어서 바뀌지 않은 것은 사용자 브라우저에 1년 동안 저장돼 다시 받지 않습니다.
   - `_headers` 파일이 캐시 규칙을 정합니다 (Cloudflare Pages · Netlify가 자동으로 읽음).
- 파일 하나 최대 25MB 제한 → 가장 큰 파일(AI wasm)이 약 9MB라 괜찮습니다.

## 2. 다른 곳에 올릴 때
- **Netlify**: app.netlify.com → Add new site → Deploy manually → dist 폴더 끌어다 놓기 (`_headers` 그대로 사용)
- **AWS S3 + CloudFront / 네이버 클라우드 Object Storage + CDN+**: dist 업로드 후
  - `lib/*` → `Cache-Control: public, max-age=31536000, immutable`
  - `index.html` → `Cache-Control: no-cache`
  - 압축(gzip/brotli) 켜기, `.wasm` 은 `Content-Type: application/wasm`
- 꼭 **https** 로 서비스해야 합니다 (USB 보드 연결 기능이 https에서만 켜짐).

## 3. AI 모델도 내 서버에서 (선택)
- `bash vendor/models/get_models.sh` → `python3 build.py` → dist/lib/models 에 함께 올라감
- 안 하면 앱이 Google 서버에서 모델을 받습니다 (학교 방화벽이 막으면 AI가 안 될 수 있음).

## 4. 알고 있어야 할 것
- 보드 USB 연결: **크롬 · 엣지 · 웨일**(크롬 계열) 데스크톱에서만 됩니다. 사파리·파이어폭스·아이패드는 블록 코딩/무대만 됩니다.
- ESP32-CAM 카메라 영상(http://192.168.4.1)은 https 웹사이트에서 브라우저가 막습니다
  → 파일 메뉴 **💾 오프라인 버전 받기**로 받은 html 파일로 수업하세요.
- 작품은 각 사용자 브라우저(IndexedDB)에 자동 저장됩니다. 서버에는 저장되지 않습니다.
  수업용 링크 끝에 `?new` 를 붙이면 "이어서 하기"를 묻지 않고 항상 새로 시작합니다. 예) `https://code.내도메인.com/?new`
- 로그인 · 클라우드 저장 · 작품 공유 기능을 넣을 때부터 서버(백엔드) 설계가 필요합니다.
