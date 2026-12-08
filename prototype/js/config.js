/* =========================================================
   URL 파라미터 (발표 자료 캡처용 디버그 옵션)
   평소 체험에는 쓰이지 않는다.
     ?d=1500      해당 깊이(m)로 바로 이동
     ?jt=0.8      점프 장면의 특정 시점에서 멈춤
     ?open=2      RELICS[2] 유물 카드를 연 상태
     ?letter      해저 편지를 연 상태
     ?asc         수면 복귀를 마친 상태
     ?aim=x,y     마우스 위치 고정 (-1–1)
     ?ph=0.3      헤엄 동작 위상 고정
     ?expr=happy  표정 고정 (happy|scared|surp|sad)
     ?cam=face    카메라 고정 (face|body)
     ?final       CSS 애니메이션 없이 완성 상태로 표시
     ?bare        2D UI 숨김
   ========================================================= */
export const Q=new URLSearchParams(location.search);
if(Q.has('final'))document.documentElement.classList.add('final');
if(Q.has('bare'))document.documentElement.classList.add('bare');
history.scrollRestoration='manual';
