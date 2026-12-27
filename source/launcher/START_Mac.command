#!/bin/bash
# 메이커 코딩 스튜디오 실행 (크롬/엣지/웨일 앱 창으로 열기)
DIR="$(cd "$(dirname "$0")" && pwd)"
URL="file://$DIR/maker_coding_studio.html"
for APP in "Google Chrome" "Microsoft Edge" "Whale"; do
  if [ -d "/Applications/$APP.app" ]; then
    open -na "$APP" --args --app="$URL"
    exit 0
  fi
done
echo "크롬/엣지/웨일이 없어 기본 브라우저로 엽니다. 보드 연결은 크롬 계열에서만 됩니다."
open "$DIR/maker_coding_studio.html"
