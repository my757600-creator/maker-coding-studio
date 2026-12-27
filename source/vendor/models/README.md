# AI 모델 파일 (선택)

여기에 아래 두 파일을 넣고 `python3 build.py` 를 하면 웹사이트 버전(dist/lib/models)에 함께 올라갑니다.
넣지 않으면 앱이 Google 주소(storage.googleapis.com)에서 직접 내려받습니다.

    bash get_models.sh      # 아래 두 파일을 내려받음

- face_landmarker.task  (얼굴 인식, 약 3.6MB)
- gesture_recognizer.task (손 인식, 약 8MB)
