# 멍멍 스티커 · Dog Sticker

강아지 사진 한 장을 투명 PNG 스티커로 만들어 주는 웹앱.
누끼(배경 제거)·다이컷 테두리·소품·밈 문구를 브라우저 안에서만 처리하고, 결과를 폰 갤러리에 바로 저장합니다.

**서버가 없습니다.** 사진은 업로드되지 않고, 모델도 브라우저(WASM) 안에서 돌아갑니다. 호스팅은 GitHub Pages(무료 정적 호스팅)로 충분합니다.

## 쓰는 법

1. 사진 올리기 → 강아지가 잘 보이는 사진 선택 (카메라/앨범)
2. 자동 누끼 → 테두리 두께·색 고르기
3. 소품 얹고 끌어서 옮기기, 문구 넣기
4. **투명 PNG 저장** → 폰 갤러리에 저장 (또는 공유)

## 직접 실행

정적 사이트라 빌드가 필요 없습니다. 로컬에서는 파일을 그대로 열면 `fetch`/WASM이 막히므로 간단한 서버로 열어 주세요.

```bash
python3 -m http.server 8080
# http://localhost:8080
```

## 구조

```
index.html            화면
style.css             스타일 (라이트/다크)
js/app.js             상태·렌더링·조작
js/segment.js         온디바이스 누끼 (onnxruntime-web + silueta)
js/stamps.js          벡터 소품 (SVG 대신 Canvas 2D)
js/i18n.js            한국어 / 영어 문구
vendor/ort/           onnxruntime-web 1.31.1 (wasm 빌드)
models/silueta.onnx   U2Net 계열 누끼 모델 (44MB, 첫 실행 때만 내려받고 캐시)
sw.js                 오프라인 캐시
```

첫 실행 때 44MB 모델과 15MB WASM 엔진을 내려받습니다(진행률 표시). 이후에는 Cache Storage에서 바로 꺼내 씁니다.

## 배포

GitHub Pages: 저장소 Settings → Pages → Source `Deploy from a branch` → `main` / `/ (root)`.

## 라이선스 / 크레딧

- 코드: MIT
- [onnxruntime-web](https://github.com/microsoft/onnxruntime) — MIT
- 누끼 모델 `silueta` — [rembg](https://github.com/danielgatis/rembg) 배포본, U2Net 계열 (Apache-2.0)
- 아이콘: 이 저장소에서 생성 (`tools/make_icons.py`)
