# 멍충 · Meongchung

강아지 사진 한 장으로 투명 PNG 스티커를 만들고, 아크릴 키링으로 미리 보는 웹앱.
누끼(배경 제거)·다이컷 테두리·소품·밈 문구를 브라우저 안에서만 처리하고, 결과를 폰 갤러리에 바로 저장합니다.

**서버가 없습니다.** 사진은 업로드되지 않고, 모델도 브라우저(WASM) 안에서 돌아갑니다. 호스팅은 GitHub Pages(무료 정적 호스팅)로 충분합니다.

## 쓰는 법

1. 사진 올리기 → 강아지가 잘 보이는 사진 선택 (카메라/앨범)
2. 자동 누끼 → 테두리 두께·색 고르기
3. 소품 얹고 끌어서 옮기기, 문구 넣기
4. **키링** 탭에서 D링·볼체인을 골라 아크릴 키링 모습으로 미리 보기
5. **투명 PNG 저장** → 폰 갤러리에 저장 (또는 공유)

> 아크릴 키링 제작(주문)은 업체 미팅 후 오픈합니다. 지금은 미리보기와 투명 PNG 저장만 됩니다.

## 직접 실행

정적 사이트라 빌드가 필요 없습니다. 로컬에서는 파일을 그대로 열면 `fetch`/WASM이 막히므로 간단한 서버로 열어 주세요.

```bash
python3 -m http.server 8080
# http://localhost:8080
```

## 구조

```
index.html            화면
style.css             스타일 (라이트/다크, 모바일/데스크톱)
js/app.js             상태·렌더링·조작·키링 미리보기
js/segment.js         온디바이스 누끼 (onnxruntime-web + silueta)
js/stamps.js          벡터 소품 (SVG 대신 Canvas 2D)
js/i18n.js            한국어 / 영어 문구
fonts/                Pretendard 가변 폰트 (자체 호스팅, OFL)
vendor/ort/           onnxruntime-web 1.31.1 (wasm 빌드)
models/silueta.onnx   U2Net 계열 누끼 모델 (44MB, 첫 실행 때만 내려받고 캐시)
sw.js                 오프라인 캐시
```

첫 실행 때 44MB 모델과 15MB WASM 엔진을 내려받습니다(진행률 표시). 이후에는 Cache Storage에서 바로 꺼내 씁니다.

## 배포

깃허브에 **빈 public 저장소**를 하나 만들고(`giwhaja21-hue/dog-sticker`), 아래 한 줄이면 끝납니다.

```bash
tools/deploy.sh                       # 기본값 giwhaja21-hue/dog-sticker
tools/deploy.sh 내아이디/내저장소      # 다른 곳에 올릴 때
```

스크립트가 푸시하고 Pages를 켜 줍니다. 토큰에 Pages 권한이 없으면 마지막 한 단계만 직접:
Settings → Pages → Source `Deploy from a branch` → `main` / `/ (root)` → Save.
주소는 `https://<아이디>.github.io/<저장소>/`.

> 참고: 저장소를 만드는 권한과 Pages를 켜는 권한은 Pickle의 GitHub 연동에 없어서
> 저장소 생성만 본인(또는 GitHub 웹)에서 해 주셔야 합니다.

## 비용

- 호스팅: GitHub Pages 무료 (public 저장소)
- 서버: 없음. 누끼 연산은 전부 방문자 기기에서 실행(WASM)
- 외부 API·키: 없음

트래픽이 아주 커지면 Pages 대역폭(월 100GB)이 아쉬울 수 있는데, 모델이 44MB라 1회 방문당 최대 44MB입니다.
그때는 Cloudflare R2 같은 무료 티어로 옮기면 됩니다(코드 수정 없이 `models/` 경로만 바꾸면 됨).

## 라이선스 / 크레딧

- 코드: MIT
- [Pretendard](https://github.com/orioncactus/pretendard) — SIL Open Font License 1.1 (자체 호스팅)
- [onnxruntime-web](https://github.com/microsoft/onnxruntime) — MIT
- 누끼 모델 `silueta` — [rembg](https://github.com/danielgatis/rembg) 배포본, U2Net 계열 (Apache-2.0)
- 아이콘: 이 저장소에서 생성 (`tools/make_icons.py`) — 먹색 타일 + `멍` 글리프
