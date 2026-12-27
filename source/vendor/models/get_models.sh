#!/bin/sh
# AI 모델 내려받기 (MediaPipe, Apache License 2.0)
cd "$(dirname "$0")"
curl -L -o face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
curl -L -o gesture_recognizer.task https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task
ls -la *.task
