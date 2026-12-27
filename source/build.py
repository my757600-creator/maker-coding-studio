"""메이커 코딩 스튜디오 빌드

python3 build.py 를 실행하면 두 가지가 만들어집니다.

1) maker_coding_studio.html  — 파일 하나 버전 (USB·오프라인·ESP32 카메라 수업용, 더블클릭으로 실행)
2) laptop/ + maker_coding_studio_laptop.zip — 노트북 배포용 (압축 풀고 START 실행, 인터넷 없이 AI까지)
3) dist/                     — 웹사이트(클라우드) 버전. 이 폴더를 그대로 CDN(Cloudflare Pages 등)에 올리면 됩니다.
     index.html              작은 시작 파일 (매번 새로 확인: no-cache)
     lib/*.<해시>.js·css       잘 안 바뀌는 큰 파일 (이름에 내용 해시 → 1년 동안 브라우저에 저장)
     lib/mbx.<해시>.js         micro:bit 펌웨어 묶음 (보드를 쓸 때만 내려받음)
     lib/mediapipe/          AI 인식 엔진 (vendor/mediapipe 가 있으면 복사)
     lib/models/             AI 모델 (vendor/models 에 .task 파일이 있으면 복사, 없으면 인터넷 주소 사용)
     maker_coding_studio.html 오프라인 버전 받기용
     _headers                CDN 캐시 규칙 (Cloudflare Pages · Netlify 형식)
"""
import base64, hashlib, pathlib, shutil
root = pathlib.Path(__file__).parent
v = root / "vendor"   # Blockly 10.4.3, CodeMirror 5.65.16, mbx(micro:bit), mediapipe
def rd(p): return pathlib.Path(p).read_text(encoding="utf-8")
def safe(js): return js.replace("</script", "<\\/script")
def uri(p, mime): return "data:" + mime + ";base64," + base64.b64encode(pathlib.Path(p).read_bytes()).decode()

html = rd(root / "src/index.html")
SPR = uri(v / "sprites.png", "image/png")

app_js = "".join(rd(f) for f in sorted((root / "src/js").glob("*.js"))).replace("@@SPRITES@@", SPR)
for img in sorted((root / "assets").glob("*.png")):          # 보드 그림 (microbit, maqueen)
    app_js = app_js.replace("@@IMG_" + img.stem.upper() + "@@", uri(img, "image/png"))
assert "@@IMG_" not in app_js, "assets 폴더에 없는 그림이 있습니다"

blockly = rd(v / "blockly.min.js").replace("<<<PATH>>>/sprites.png", SPR)
LIBS = [blockly, rd(v / "blockly_ko.js"), rd(v / "python_compressed.js"), rd(v / "javascript_compressed.js"),
        rd(v / "codemirror.js"), rd(v / "cm_python.js"), rd(v / "cm_clike.js")]
LIB_TAGS = ["BLOCKLY", "BLOCKLY_KO", "BLOCKLY_PY", "BLOCKLY_JS", "CODEMIRROR", "CM_PYTHON", "CM_CLIKE"]
CM_CSS = rd(v / "codemirror.css")
APP_CSS = rd(root / "src/app.css")
MBX = rd(v / "mbx.js")   # @microbit/microbit-fs, microbit-connection + MicroPython V1·V2 펌웨어 (MIT)

def tag(k, kind): return ("<style>/*@@%s@@*/</style>" if kind == "css" else "<script>/*@@%s@@*/</script>") % k
def put(h, k, kind, val):
    t = tag(k, kind)
    assert h.count(t) == 1, k
    return h.replace(t, val)

# ---------- 1) 파일 하나 버전 ----------
one = html
one = put(one, "CODEMIRROR_CSS", "css", "<style>" + CM_CSS + "</style>")
one = put(one, "APP_CSS", "css", "<style>" + APP_CSS + "</style>")
for k, js in zip(LIB_TAGS, LIBS):
    one = put(one, k, "js", "<script>" + safe(js) + "</script>")
one = put(one, "MBX", "js", "<script>" + safe(MBX) + "</script>")
one = put(one, "APP_JS", "js", "<script>" + safe(app_js) + "</script>")
out = root / "maker_coding_studio.html"
out.write_text(one, encoding="utf-8")
print(out, round(out.stat().st_size / 1024), "KB")

# ---------- 2) 노트북 배포용 (laptop/) ----------
import json, zipfile
lap = root / "laptop"
if lap.exists(): shutil.rmtree(lap)
(lap / "lib").mkdir(parents=True)
shutil.copy(out, lap / "maker_coding_studio.html")
def jsvar(fn, var, value):
    (lap / "lib" / fn).write_text("window.%s=%s;" % (var, json.dumps(value)), encoding="utf-8")
mp = v / "mediapipe"
if mp.exists():   # AI 엔진: file:// 에서도 <script>로 불러올 수 있게 js 꾸러미로
    jsvar("mp_vision.js", "MP_VISION_MJS", rd(mp / "vision_bundle.mjs").replace("//# sourceMappingURL=vision_bundle_mjs.js.map", ""))
    jsvar("mp_loader.js", "MP_LOADER_JS", rd(mp / "wasm/vision_wasm_internal.js"))
    jsvar("mp_wasm.js", "MP_WASM_B64", base64.b64encode((mp / "wasm/vision_wasm_internal.wasm").read_bytes()).decode())
for task, fn, var in [("face_landmarker.task", "model_face.js", "MP_MODEL_FACE_B64"), ("gesture_recognizer.task", "model_hand.js", "MP_MODEL_HAND_B64")]:
    if (v / "models" / task).exists():
        jsvar(fn, var, base64.b64encode((v / "models" / task).read_bytes()).decode())
L = root / "launcher"
for f in ["START_Windows.bat", "START_Mac.command", "AI_MODELS_Windows.bat", "AI_MODELS_Mac.command", "README.txt"]:
    shutil.copy(L / f, lap / f)
shutil.copy(L / "get_ai_models.ps1", lap / "lib/get_ai_models.ps1")
if (v / "tfjs/tf.min.js").exists(): shutil.copy(v / "tfjs/tf.min.js", lap / "lib/tf.min.js")   # 가상 주행장 학습용
if (root / "THIRD_PARTY_LICENSES.txt").exists(): shutil.copy(root / "THIRD_PARTY_LICENSES.txt", lap)
# 윈도우 메모장·배치파일이 잘 읽도록 줄바꿈을 CRLF로
for f in ["START_Windows.bat", "AI_MODELS_Windows.bat", "README.txt", "lib/get_ai_models.ps1", "THIRD_PARTY_LICENSES.txt"]:
    p_ = lap / f
    if p_.exists():
        t = p_.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\n", "\r\n")
        p_.write_bytes((("\ufeff" + t) if f.endswith((".txt", ".ps1")) else t).encode("utf-8"))
zpath = root / "maker_coding_studio_laptop.zip"
if zpath.exists(): zpath.unlink()
with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(lap.rglob("*")):
        if f.is_file():
            zi = zipfile.ZipInfo("maker_coding_studio/" + str(f.relative_to(lap)).replace("\\", "/"))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = (0o755 if f.suffix in (".command",) else 0o644) << 16
            z.writestr(zi, f.read_bytes())
print(zpath, round(zpath.stat().st_size / 1024 / 1024, 1), "MB")

# ---------- 3) 웹사이트 버전 (dist/) ----------
dist = root / "dist"
if dist.exists(): shutil.rmtree(dist)
(dist / "lib").mkdir(parents=True)
def hashed(name, ext, text):
    hsh = hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]
    fn = "lib/%s.%s.%s" % (name, hsh, ext)
    (dist / fn).write_text(text, encoding="utf-8")
    return fn
f_css = hashed("app", "css", CM_CSS + "\n" + APP_CSS)
f_lib = hashed("blockly-codemirror", "js", "\n;\n".join(LIBS))
f_mbx = hashed("mbx", "js", MBX)
f_app = hashed("app", "js", app_js)
web = html
web = put(web, "CODEMIRROR_CSS", "css", '<link rel="stylesheet" href="%s">' % f_css)
web = put(web, "APP_CSS", "css", "")
web = put(web, "BLOCKLY", "js", '<script src="%s"></script>' % f_lib)
for k in LIB_TAGS[1:]:
    web = put(web, k, "js", "")
f_tf = hashed("tf", "js", rd(v / "tfjs/tf.min.js")) if (v / "tfjs/tf.min.js").exists() else ""
web = put(web, "MBX", "js", "<script>window.MBX_SRC = '%s'; window.TF_SRC = '%s';</script>" % (f_mbx, f_tf))   # 필요할 때만 불러옴
web = put(web, "APP_JS", "js", '<script src="%s"></script>' % f_app)
(dist / "index.html").write_text(web, encoding="utf-8")
shutil.copy(out, dist / "maker_coding_studio.html")
if (v / "mediapipe").exists(): shutil.copytree(v / "mediapipe", dist / "lib/mediapipe")
if (v / "models").exists() and any((v / "models").glob("*.task")): shutil.copytree(v / "models", dist / "lib/models")
if (root / "THIRD_PARTY_LICENSES.txt").exists(): shutil.copy(root / "THIRD_PARTY_LICENSES.txt", dist)
(dist / "_headers").write_text("""# CDN 캐시 규칙 (Cloudflare Pages / Netlify)
/lib/*
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/maker_coding_studio.html
  Cache-Control: public, max-age=3600
""", encoding="utf-8")
total = sum(f.stat().st_size for f in dist.rglob("*") if f.is_file())
print(dist, "총", round(total / 1024 / 1024, 1), "MB")
for f in sorted(dist.rglob("*")):
    if f.is_file() and f.stat().st_size > 50000:
        print("  ", f.relative_to(dist), round(f.stat().st_size / 1024), "KB")
