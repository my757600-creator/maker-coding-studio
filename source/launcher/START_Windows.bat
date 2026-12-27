@echo off
chcp 65001 >nul
rem 메이커 코딩 스튜디오 실행 (크롬/엣지/웨일 앱 창으로 열기)
set "HTML=%~dp0maker_coding_studio.html"
set "URL=file:///%HTML:\=/%"
set "B="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "B=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined B if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "B=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined B if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "B=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined B if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "B=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined B if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "B=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined B if exist "%ProgramFiles%\Naver\Naver Whale\Application\whale.exe" set "B=%ProgramFiles%\Naver\Naver Whale\Application\whale.exe"
if not defined B if exist "%LocalAppData%\Naver\Naver Whale\Application\whale.exe" set "B=%LocalAppData%\Naver\Naver Whale\Application\whale.exe"
if defined B (
  start "" "%B%" --app="%URL%" --start-maximized
) else (
  echo 크롬/엣지/웨일을 찾지 못해 기본 브라우저로 엽니다. 보드 연결은 크롬 계열 브라우저에서만 됩니다.
  start "" "%HTML%"
  timeout /t 5 >nul
)
