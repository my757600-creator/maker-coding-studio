# AI 모델(MediaPipe, Apache License 2.0)을 Google 공식 주소에서 받아 lib/model_*.js 로 저장
$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$items = @(
  @('https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', 'model_face.js', 'MP_MODEL_FACE_B64'),
  @('https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', 'model_hand.js', 'MP_MODEL_HAND_B64')
)
foreach ($it in $items) {
  $tmp = [IO.Path]::GetTempFileName()
  Write-Host ('받는 중: ' + $it[1])
  Invoke-WebRequest -UseBasicParsing -Uri $it[0] -OutFile $tmp
  $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($tmp))
  [IO.File]::WriteAllText((Join-Path $dir $it[1]), ('window.' + $it[2] + '="' + $b64 + '";'))
  Remove-Item $tmp
}
Write-Host '완료! 이제 인터넷 없이도 AI 얼굴·손 인식을 쓸 수 있습니다.'
