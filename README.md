# 나의 깊이 · My Depth

바닷속을 내려가며 유기상을 알아가는 인터랙티브 자기소개 웹과 기획 발표 자료입니다.

## 웹에서 보기

- [최종 기획 발표](https://gisangyu.github.io/my-depth/presentation/)
- [나의 깊이 체험](https://gisangyu.github.io/my-depth/)
- [기말 발표](https://gisangyu.github.io/my-depth/presentation/final.html)

발표 마지막 슬라이드의 ‘프로토타입 체험하기’를 누르면 새 탭에서 체험 화면이 열립니다.

## 구성

- [기획 발표](presentation/index.html): 36장으로 구성된 HTML 슬라이드. 발표용 이미지를 함께 포함합니다.
- [발표 대본](presentation/speaker-notes.md): 슬라이드별 발표 대본. 발표 화면에는 대본 기능이 없습니다.
- [기말 발표](presentation/final.html) · [기말 발표 대본](presentation/final-speaker-notes.md): 시연과 함께 진행하는 16쪽 HTML 슬라이드와 대본입니다.
- [나의 깊이](index.html): 저장소 맨 위가 웹 본체입니다. 수면에서 4,000m 해저까지 탐색한 뒤 수면으로 돌아오는 Three.js 웹입니다.

### 코드 구조

```
my-depth/
├─ index.html          HTML 구조만
├─ css/style.css       스타일 (구역별 주석)
└─ js/
   ├─ main.js          시작점: 초기 상태 + 매 프레임 애니메이션 루프
   ├─ data.js          화면 문구 · 깊이 배치 데이터 (유물, 감정 생물, 구역 안내, 툴팁)
   ├─ state.js         여러 파일이 함께 쓰는 상태
   ├─ ui.js            2D UI(HTML) 갱신
   ├─ input.js         마우스 · 3D 클릭
   ├─ depth.js         스크롤 ↔ 깊이(m) ↔ 3D 높이 변환
   ├─ config.js        URL 파라미터(캡처용 디버그 옵션)
   ├─ core.js          렌더러 · 장면 · 카메라
   ├─ utils.js         수학 · 노이즈 · 고정 시드 난수
   ├─ perf.js          ?perf 성능 표시 (FPS · draw call)
   └─ world/           3D 오브젝트 (environment, caustics, glass, glow, ocean, island,
                       diver, splash, underwater, fish, relics, creatures, seafloor)
```

문구나 유물·감정 생물 내용을 바꿀 때는 `js/data.js`만 고치면 됩니다. 각 파일 맨 위 주석에 역할이 적혀 있습니다.

## 실행

발표는 파일을 내려받아 `presentation/index.html`을 브라우저로 바로 열면 됩니다. 프로토타입은 JS 모듈 파일로 나뉘어 있어서 파일을 직접 열면(`file://`) 브라우저가 모듈을 막습니다. 아래처럼 로컬 서버로 열어야 합니다. 외부 글꼴과 Three.js를 CDN에서 불러오므로 인터넷 연결이 필요합니다. GitHub 파일 화면의 Raw 링크는 웹 실행 화면이 아닙니다.

저장소 폴더에서 다음 명령을 실행합니다.

```sh
python -m http.server 8000
```

발표는 `http://localhost:8000/presentation/`, 웹은 `http://localhost:8000/`에서 확인합니다. 예전 주소 `prototype/`은 맨 위로 이동시킵니다.

## 조작

- 발표: 좌우 방향키 또는 PageUp/PageDown, Home/End로 이동합니다. F 키 또는 전체화면 버튼으로 화면을 확대합니다.
- 프로토타입: 스크롤로 잠수하고, 마우스로 주변을 비춥니다. 주황색 물고기에 마우스를 올려 설명을 보고, 작업을 상징하는 물건과 해저의 병은 클릭합니다.

## 진행 상태

입수부터 해저, 수면 복귀까지 주요 동작이 코드에 반영돼 있습니다. 심해 감정과 편지, 취향 항목은 일부 예시이며, 모바일 조작과 기기별 성능은 추가 점검할 예정입니다.
