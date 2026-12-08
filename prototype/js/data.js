/* =========================================================
   콘텐츠 데이터
   - 화면에 나오는 문구와 깊이 배치를 여기서만 관리한다.
   - 이 파일은 THREE나 DOM을 쓰지 않는다. 값만 있다.
   - 깊이 단위는 모두 m(미터). 3D 좌표 변환은 js/depth.js가 맡는다.
   ========================================================= */

/* 스크롤 진행률(0–1) ↔ 깊이(m) 구간표.
   구역마다 스크롤 길이를 비슷하게 맞추려고 깊을수록 m를 압축한다.
   바꾸면 스크롤 속도, 깊이 미터, 유물·생물 위치가 한꺼번에 바뀐다. */
export const S_STOPS=[[0,0],[.03,6],[.24,200],[.48,1000],[.72,2500],[.86,4000],[1,4000]];

/* 깊이 미터 눈금(m) */
export const METER_TICKS=[0,200,1000,2500,4000];

/* 구역 안내 문구. a–b(m) 사이에 있을 때 왼쪽 위에 표시 */
export const ZONES=[
 {a:55,b:190,eb:'0–200m',h:'작업할 때 쓰는 도구',p:'주황색 물고기에 마우스를 올리면<br>제가 어떤 도구를 어디에 썼는지 볼 수 있어요.'},
 {a:230,b:975,eb:'200–1,000m',h:'제가 해 온 일',p:'1인 제작한 웹과 게임, 팀으로 준비한 전시 이야기를 담았어요.<br>절벽에 놓인 물건을 누르면 제가 맡았던 일을 볼 수 있어요.'},
 {a:1050,b:3800,eb:'1,000m~',h:'심해',p:'여기에는 평소에 잘 꺼내지 않는 이야기도 담았어요.<br>마우스로 램프를 움직여 생물을 비춰 보세요.'},
 {a:3880,b:4001,eb:'4,000m',h:'해저',p:'병에 짧은 편지를 넣어 뒀어요.<br>빛나는 병을 눌러 읽어 보세요.'}];

/* 0–200m · 주황 물고기 6마리에 마우스를 올리면 뜨는 툴팁 [제목, 설명] */
export const FISH_LABELS=[
 ['JavaScript','스크롤하면 잠수부가<br>내려가는 동작을 만들었어요.'],
 ['React','weatherUp에서 날씨에 따라<br>화면 색이 바뀌어요.'],
 ['Unity · C#','SmilePizza에서 재료가 떨어지고<br>점수가 쌓이게 했어요.'],
 ['Supabase','SNOOZE 아카이브의<br>자료를 저장하는 데 썼어요.'],
 ['자격증 5개','웹디자인 · 전자출판 · 컴퓨터그래픽스운용기능사<br>GTQ · GTQ-i'],
 ['Three.js','지금 보고 있는 바다와 잠수부를<br>그리는 데 썼어요.'],
];

/* 200–1,000m · 가라앉은 작업 유물
   m: 깊이, x: 하강 기둥 기준 좌우 위치(음수=왼쪽), model: js/world/relics.js의 모형 이름 */
export const RELICS=[
 // 내용은 포트폴리오 사이트(gisangyu.com) 프로젝트 데이터 기준. video: assets/video/ 체험 녹화(15fps, 18초 루프)
 {m:300,x:-2.7,title:'CHROMA',eb:'2023.10 · 1인 제작',role:'화면을 디자인하고 스크롤과 클릭 동작을 만들었어요.',
  desc:'처음으로 1인 제작한 웹이에요. 연도별로 유행한 색을 모았고, 마음에 드는 색을 누르면 색상 코드를 바로 복사할 수 있게 했어요.',
  chips:['HTML','CSS','JavaScript','jQuery','TweenMax'],model:'chest',video:'relic_chroma.mp4',
  links:[['사이트 열기','https://gisangyu.github.io/CHROMA/'],['작업 자세히 보기','https://gisangyu.com/chroma.html'],['GitHub','https://github.com/GISANGYU/CHROMA']]},
 {m:430,x:2.7,title:'inside_gisang',eb:'2025.11 – 12 · 1인 제작',role:'자기소개를 기획하고 화면과 움직임을 만들었어요.',
  desc:'기쁠 때, 화날 때, 소심해질 때처럼 제 여러 모습을 캐릭터로 소개하는 웹이에요. 화면 속 감정 구슬을 끌어 같은 색끼리 모을 수 있어요.',
  chips:['HTML · CSS','JavaScript','anime.js','Matter.js'],model:'mirror',video:'relic_inside.mp4',
  links:[['사이트 열기','https://gisangyu.github.io/inside_gisang/'],['작업 자세히 보기','https://gisangyu.com/project.html?id=inside-gisang'],['GitHub','https://github.com/GISANGYU/inside_gisang']]},
 {m:560,x:-2.5,title:'weatherUp',eb:'2026.04 – 06 · 1인 제작',role:'화면을 디자인하고 React로 만들어 배포했어요.',
  desc:'날씨에 따라 뭘 입고 뭘 할지 골라 볼 수 있는 웹이에요. 비나 맑음 같은 날씨를 고르면 화면 색이 바뀌고, 그날에 어울리는 옷이나 음악이 나와요.',
  chips:['React','CSS Modules','Context API'],model:'vane',video:'relic_weatherup.mp4',
  links:[['사이트 열기','https://gisangyu.github.io/weatherUp/'],['작업 자세히 보기','https://gisangyu.com/project.html?id=weatherup'],['GitHub','https://github.com/GISANGYU/weatherUp']]},
 {m:690,x:2.8,title:'SmilePizza',eb:'2026.06 · 1인 제작',role:'게임 화면을 만들고 C#으로 규칙을 짰어요.',
  desc:'피자를 배달하는 게임과 만드는 게임이에요. 제한 시간 안에 재료를 받고 방해물을 피하면 점수가 쌓이고, 점수에 따라 결말이 달라져요.',
  chips:['Unity','C#'],model:'arcade',video:'relic_smilepizza.mp4',
  links:[['웹에서 플레이','https://gisangyu.com/smilepizza.html'],['작업 자세히 보기','https://gisangyu.com/project.html?id=smilepizza']]},
 {m:820,x:-2.8,title:'SNOOZE · LIMEN',eb:'2026.07 – 11 · 7인 팀 · 전시 2026.11.20 – 22',role:'저는 관객의 움직임을 화면에 연결하는 일을 맡았어요.',
  desc:'관객이 움직이면 벽 세 면과 바닥이 함께 반응하는 전시였어요. 관객이 다가가면 쏟아지던 개미가 몸 양옆으로 갈라지고, 빛으로 된 군중이 관객을 따라 걸어요.',
  chips:['Unreal Engine 5','C++','Unity','Kinect v2','MadMapper'],model:'projector',video:'relic_limen.mp4',
  links:[['전시 사이트 열기','https://snooze.design/limen/'],['작업 자세히 보기','https://gisangyu.com/limen.html'],['GitHub','https://github.com/GISANGYU/SNOOZE']]},
 {m:940,x:2.5,title:'포트폴리오 사이트',eb:'2026 · 1인 제작',role:'기획부터 디자인, 개발까지 1인 제작했어요.',
  desc:'지금까지 만든 작업을 한곳에 모은 사이트예요. 매체별 대표 작업과 작업 과정, 이력을 볼 수 있어요.',
  chips:['기획','디자인','개발'],model:'cube',video:'relic_portfolio.mp4',
  links:[['포트폴리오 사이트 방문','https://gisangyu.com/'],['이력 보기','https://gisangyu.com/resume/']]},
];

/* 1,000m~ · 감정 생물. 손전등으로 비추면 이름표가 뜬다
   model: js/world/creatures.js의 모형 이름 */
export const CREATURES=[
 {m:1200,x:-2.3,name:'불안',txt:'제출 직전인데<br>또 파일을 열어 봐요.',model:'jelly'},
 {m:1500,x:2.5,name:'말 못 한 말',txt:'“저는 좀 다르게 생각해요.”<br>그 말이 잘 안 나와요.',model:'angler'},
 {m:1800,x:-2.6,name:'비교',txt:'다른 사람 작업을 보다 보면<br>제 것에서 아쉬운 데만 보여요.',model:'crab'},
 {m:2100,x:2.3,name:'외로움',txt:'혼자 만든 게 잘 나오면<br>누구한테 보여 주고 싶어요.',model:'squid'},
 {m:2400,x:-2.2,name:'부담',txt:'해야 할 일이 겹치면<br>뭐부터 해야 할지 모르겠어요.',model:'turtle'},
];

/* 깊이(m)별 물속 안개 색 */
export const FOG_STOPS=[[0,'#3a93bd'],[60,'#2479a8'],[130,'#1a6292'],[200,'#123c62'],[500,'#0a2440'],[1000,'#041022'],[2000,'#01060f'],[4000,'#000206']];
