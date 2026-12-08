/* =========================================================
   2D UI: 3D 캔버스 위에 겹치는 HTML 요소를 다룬다
   깊이 미터 · 구역 안내 · 유물 카드 · 편지 · 감정 이름표 · 물고기 툴팁
   ========================================================= */
import { Q } from './config.js';
import { cl } from './utils.js';
import { mToS } from './depth.js';
import { METER_TICKS, ZONES, RELICS, CREATURES, FISH_LABELS } from './data.js';
import { state } from './state.js';
import { relicObjs } from './world/relics.js';
import { creatObjs } from './world/creatures.js';
import { bottle } from './world/seafloor.js';

export function $(id) {
  return document.getElementById(id);
}

export function show(id, on) {
  return $(id).classList.toggle('hide',!on);
}

/* ---------- 깊이 미터 (SVG) ---------- */
const Y0=20,Y1=600,SM0=.03,SM1=.86;   // 눈금 막대의 위·아래 끝(px), 미터가 다루는 스크롤 구간

function mToMeter(m) {
  return Y0+(Y1-Y0)*cl((mToS(m)-SM0)/(SM1-SM0));
}

METER_TICKS.forEach(function(d) {const y=mToMeter(d);$('ticks').insertAdjacentHTML('beforeend',`<line x1="64" x2="80" y1="${y}" y2="${y}" stroke="#fff" stroke-opacity=".7" stroke-width="2"/><text x="56" y="${y+4}">${d.toLocaleString()}m</text>`);});

/* ---------- 구역 안내 ---------- */
let introPlayed=false,zoneNow=-1;
export function setZone(i){if(i===zoneNow)return;zoneNow=i;if(i<0){show('zone',false);return;}const z=ZONES[i],el=$('zone');
  el.querySelector('.eb').textContent=z.eb;el.querySelector('h2').textContent=z.h;el.querySelector('p').innerHTML=z.p;show('zone',true);}

/* ---------- 유물 카드 ---------- */
export function openCard(i){state.openRelic=i;relicObjs.forEach(function(o, j) {
  if (j===i) {
    o.userData.target = 1;
  } else {
    o.userData.target = 0;
  }
});const r=RELICS[i],c=$('card');
  c.querySelector('.eb').textContent=r.eb;c.querySelector('h3').textContent=r.title;c.querySelector('.role').textContent=r.role;c.querySelector('.desc').textContent=r.desc;
  c.querySelector('.chips').innerHTML=r.chips.map(function(x) {
    return `<span>${x}</span>`;
  }).join('');
  c.querySelector('.links').innerHTML=(r.links||[]).map(function([t,u]) {
    return `<a href="${u}" target="_blank" rel="noopener">${t} ↗</a>`;
  }).join('');
  // 체험 영상: 열 때만 불러와 재생한다
  const v=c.querySelector('video');
  if(r.video){v.parentElement.style.display='';if(!v.src.endsWith(r.video))v.src='assets/video/'+r.video;v.currentTime=0;v.play().catch(function(){});}
  else v.parentElement.style.display='none';
  c.classList.toggle('left',r.x>0);c.scrollTop=0;c.classList.remove('hide');document.body.classList.add('card-open');}
export function closeCard(){state.openRelic=-1;relicObjs.forEach(function(o) {
  o.userData.target=0;
});$('card').classList.add('hide');$('card').querySelector('video').pause();document.body.classList.remove('card-open');}
$('card').querySelector('.x').onclick=closeCard;

/* ---------- 편지 · 다시 수면으로 ---------- */
export function openLetter(){
  if(state.letterOpen)return;
  state.letterOpen=true;bottle.userData.target=1;
  let delay;   // 병이 열리는 동안 기다렸다가 편지를 띄운다 (캡처 모드는 바로)
  if (Q.has('letter')) {
    delay = 0;
  } else {
    delay = 1300;
  }
  setTimeout(function() {
    $('letter').classList.add('show');
    writeLetter(delay===0||document.documentElement.classList.contains('final'));
  },delay);
}

/* ---------- 손글씨: 줄마다 글자를 한 자씩 드러내고 펜촉이 따라간다. 편지를 누르면 바로 끝까지 ---------- */
let writeRAF=0;
function writeLetter(instant){
  const L=$('letter'),svg=L.querySelector('svg'),pen=L.querySelector('.pen'),texts=[...L.querySelectorAll('.lw')],defs=svg.querySelector('defs');
  const NS='http://www.w3.org/2000/svg';
  cancelAnimationFrame(writeRAF);L.classList.remove('done');
  const lines=texts.map(function(t, i) {
    let cp=svg.querySelector('#lwc'+i);
    if(!cp){cp=document.createElementNS(NS,'clipPath');cp.id='lwc'+i;cp.appendChild(document.createElementNS(NS,'rect'));defs.appendChild(cp);}
    const r=cp.firstChild,bb=t.getBBox();
    r.setAttribute('x',bb.x-4);r.setAttribute('y',bb.y-12);r.setAttribute('height',bb.height+24);r.setAttribute('width',0);
    t.setAttribute('clip-path',`url(#lwc${i})`);
    return {t,r,x0:bb.x,full:bb.width,y:+t.getAttribute('y')};
  });
  // 글자마다 걸리는 시간: 보통 45~75ms, 띄어쓰기는 짧게, 문장부호에서는 잠깐 멈춘다 (8줄 전체 약 8초)
  const steps=[];let time=600;
  lines.forEach(function(l, li) {
    const s=l.t.textContent;
    for(let i=1;i<=s.length;i++){const ch=s[i-1];
      time+=ch===' '?40:/[.,!?:]/.test(ch)?170:45+Math.random()*30;
      steps.push({li,w:l.t.getSubStringLength(0,i),time});}
    time+=220;});
  function finish(){cancelAnimationFrame(writeRAF);lines.forEach(function(l) {l.r.setAttribute('width',l.full+12);});pen.setAttribute('opacity',0);L.classList.add('done');svg.onclick=null;}
  if(instant){finish();return;}
  svg.onclick=finish;
  const T0=performance.now();let idx=0;pen.setAttribute('opacity',1);
  (function frame(now){
    const el=now-T0;
    while(idx<steps.length&&steps[idx].time<=el){const st=steps[idx];lines[st.li].r.setAttribute('width',st.w+6);idx++;}
    const st=steps[Math.max(0,idx-1)]||steps[0],l=lines[st.li];
    const x=l.x0+(idx?st.w:0),y=l.y-6+Math.sin(now*.035)*2.2;
    pen.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(Math.sin(now*.02)*4).toFixed(1)})`);
    if(idx<steps.length)writeRAF=requestAnimationFrame(frame);else setTimeout(finish,500);
  })(T0);
}
$('ascend').onclick=function() {$('letter').classList.remove('show');state.ascending=true;
  const from=scrollY,T0=performance.now(),dur=6000;
  (function step(now){
    const u=cl((now-T0)/dur);
    let e;

    if (u<.5) {
      e = 4*u*u*u;
    } else {
      e = 1-Math.pow(-2*u+2,3)/2;
    }

    scrollTo(0,from*(1-e));if(u<1)requestAnimationFrame(step);else state.ascendScrolled=true;   // 잠수부는 스크롤보다 늦게 따라온다 → 끝내기는 updateHUD가 수면 도착을 보고 한다
  })(T0);};
export function closeLetter(){state.letterOpen=false;bottle.userData.target=0;$('letter').classList.remove('show');}

/* ---------- 감정 생물 이름표 (위치는 js/main.js가 매 프레임 맞춘다) ---------- */
creatObjs.forEach(function(g, i) {const c=CREATURES[i];
  const el=document.createElement('div');el.className='lab';el.innerHTML=`<b>${c.name}</b><span>${c.txt}</span><i></i>`;$('labels').appendChild(el);
  g.userData.el=el;});

/* ---------- 물고기 툴팁: hit = 주황 물고기 번호(없으면 -1), x·y = 마우스 픽셀 좌표 ---------- */
export function showFishTip(hit,x,y){
  const tip=$('tip');
  if(hit>=0){tip.innerHTML=`<b>${FISH_LABELS[hit][0]}</b>${FISH_LABELS[hit][1]}`;tip.style.left=(x+18)+'px';tip.style.top=(y+14)+'px';tip.classList.add('show');}
  else tip.classList.remove('show');
}

/* ---------- 입수 순간 화면이 하얗게 번졌다가 사라짐 ---------- */
export function flashVeil(){const v=$('veil');v.style.transition='none';v.style.opacity=.7;requestAnimationFrame(function() {v.style.transition='opacity 1.1s ease';v.style.opacity=0;});}

/* ---------- 매 프레임: 깊이 숫자 · 미터 · 자기소개 · 구역 안내 · 아웃트로 · 타이틀 ----------
   dNow: 현재 깊이(m), tSince: 점프 후 지난 시간(초), s: 스크롤 진행률(0–1) */
export function updateHUD(dNow,tSince,s){
  let dmr;

  if (state.phase==='island') {
    dmr = 0;
  } else {
    dmr = Math.round(dNow);
  }

  $('dnum').textContent=dmr.toLocaleString();

  if (dmr<1) {
    $('dzone').textContent = '수면';
  } else if (dmr<200) {
    $('dzone').textContent = '빛이 드는 층';
  } else if (dmr<1000) {
    $('dzone').textContent = '작업과 활동';
  } else if (dmr<3990) {
    $('dzone').textContent = '심해';
  } else {
    $('dzone').textContent = '해저';
  }

  let markY;   // 미터 화살표 위치 (섬에서는 맨 위)
  if (state.phase==='island') {
    markY = Y0;
  } else {
    markY = mToMeter(dNow);
  }
  $('mark').setAttribute('transform',`translate(0 ${markY})`);
  if(state.ascending&&state.ascendScrolled&&dNow<3){state.ascending=state.ascendScrolled=false;state.ascended=true;}   // 수면 도착: 이때 아웃트로가 뜬다
  const inIntro=state.phase!=='island'&&dNow>3.5&&dNow<48&&tSince>2&&!state.ascending;
  show('intro',inIntro);if(inIntro&&!introPlayed){introPlayed=true;$('intro').classList.add('play');}
  let zi=-1;ZONES.forEach(function(z, i) {if(dNow>=z.a&&dNow<z.b)zi=i;});if(state.ascending||state.letterOpen&&zi===3)zi=-1;setZone(zi);
  show('outro',state.ascended&&!state.ascending&&dNow<3);
  if(state.phase==='under'&&s<.002&&dNow<9&&!state.ascended&&!state.ascending)show('title',true);else if(state.phase!=='island')show('title',false);
}
