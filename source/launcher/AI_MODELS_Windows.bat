@echo off
chcp 65001 >nul
echo AI 얼굴·손 인식 모델을 내려받습니다 (약 12MB, 인터넷 필요, 한 번만 하면 됩니다)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0lib\get_ai_models.ps1"
echo.
pause
