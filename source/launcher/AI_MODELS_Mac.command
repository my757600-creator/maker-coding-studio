#!/bin/bash
# AI 모델(MediaPipe, Apache License 2.0)을 Google 공식 주소에서 받아 lib/model_*.js 로 저장
cd "$(dirname "$0")/lib" || exit 1
get() {
  echo "받는 중: $2"
  curl -fL -o /tmp/mcs_model.task "$1" || { echo "실패: 인터넷 연결을 확인하세요"; exit 1; }
  { printf 'window.%s="' "$3"; base64 -i /tmp/mcs_model.task | tr -d '\n'; printf '";'; } > "$2"
  rm -f /tmp/mcs_model.task
}
get https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task model_face.js MP_MODEL_FACE_B64
get https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task model_hand.js MP_MODEL_HAND_B64
echo "완료! 이제 인터넷 없이도 AI 얼굴·손 인식을 쓸 수 있습니다."
