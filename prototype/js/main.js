/* =========================================================
   나의 깊이 · 시작점
   스크롤하면 잠수부가 섬에서 뛰어내려 4,000m 해저까지 내려갔다가 수면으로 돌아온다.

   파일 구조
     config.js      URL 파라미터(캡처용 디버그 옵션)
     data.js        화면 문구 · 깊이 배치 데이터 (값만 있음)
     utils.js       수학 · 노이즈 · 고정 시드 난수
     depth.js       스크롤 ↔ 깊이(m) ↔ 3D 높이 변환
     core.js        렌더러 · 장면 · 카메라 · 후처리
     world/         3D 오브젝트. 수면에서 해저 순서
       environment  하늘 · 환경맵 · 조명
       caustics     물속 빛 무늬 셰이더
       glass        가짜 유리 재질 (투과 렌더 없이)
       glow         유물 · 생물 · 병이 같이 쓰는 조명 1개
       ocean        수면
       island       섬 · 부두 · 기준 위치(PEND, UX …)
       diver        잠수부 모델 · 포즈 · 표정
       splash       입수 물보라
       underwater   빛줄기 · 부유물 · 기포 · 해조류 · 호스
       fish         0–200m 물고기 떼
       relics       200–1,000m 작업 유물
       creatures    1,000m~ 감정 생물
       seafloor     4,000m 해저 · 병
     state.js       여러 파일이 같이 쓰는 상태
     ui.js          2D UI(HTML) 갱신
     input.js       마우스 · 3D 클릭
     perf.js        ?perf 성능 표시
     main.js        초기 상태 + 매 프레임 애니메이션 루프 (이 파일)

   ※ import 순서를 바꾸지 말 것. world/ 파일들이 고정 시드 난수(rnd)를 이 순서대로 써서
     섬 모양 · 바위 · 물고기 배치가 정해진다. 순서가 바뀌면 장면 배치가 달라진다.
   ※ ES 모듈이라 file://로는 열리지 않는다. 로컬 서버(README 참고)로 연다.
   ========================================================= */
import * as THREE from 'three';
import { Q } from './config.js';
import { V3, C, lerp, cl, ss, rnd } from './utils.js';
import { FOG_STOPS } from './data.js';
import { sToM, mToS, mToY, yToM } from './depth.js';
import { renderer, scene, camera, composer } from './core.js';
import { sky, ENV_SKY, ENV_UW, hemi, sunL, fill } from './world/environment.js';
import { CAU } from './world/caustics.js';
import { water, under, underU } from './world/ocean.js';
import { DIR, PEND, UX, palms, isleTop, isleBase } from './world/island.js';
import { D, S, BUB_AT, eyeU, lamp, lampTarget, beam, beamMat, setArm, setLeg, strokePose, ascendPose, standPose, jumpPose, JT_FLY1, T_HIT, setExpr } from './world/diver.js';
import { updateSplash } from './world/splash.js';
import { rayOp, rayTime, rays, snowU, kelpU, kelp, snow, emit, emitStreak, updateParticles, updateHose } from './world/underwater.js';
import { FU, fishA, fishB, schoolC, updateSchool } from './world/fish.js';
import { relicObjs, wall } from './world/relics.js';
import { creatObjs, updatePoke } from './world/creatures.js';
import { FLOOR_Y, floorG, updateStalks, bottle } from './world/seafloor.js';
import { updateGlow } from './world/glow.js';
import { loadDiverModel, updateDiverModel } from './world/diverModel.js';
import { loadTripoModels, updateTripo } from './world/tripoSwap.js';
import { state } from './state.js';
import { $, show, openCard, closeCard, openLetter, closeLetter, flashVeil, showFishTip, updateHUD } from './ui.js';
import { mouse, pointer, ray, pick } from './input.js';
import { perfFrame } from './perf.js';

/* =========================================================
   초기 상태
   ========================================================= */
let freezeJT;

if (Q.has('jt')) {
  freezeJT = +Q.get('jt');
} else {
  freezeJT = null;
}

let dParam;

if (Q.has('d')) {
  dParam = +Q.get('d');
} else {
  dParam = null;
}

state.curM=yToM(-PEND.y);
let lastY=PEND.y,swimPh=0,swimK=0;   // 직전 프레임 높이, 헤엄 동작 위상(0–1), 헤엄 세기(0–1)
window.__dive=function() {if(state.phase==='island'){startJump();scrollTo({top:innerHeight*.15,behavior:'smooth'});}};
function startJump(){state.phase='jump';state.jt=0;show('title',false);show('hint',false);}
if(freezeJT!==null){state.phase='jump';state.jt=freezeJT;show('title',false);show('hint',false);}
if(dParam!==null){state.phase='under';state.jt=10;state.curM=dParam;lastY=mToY(dParam);show('title',false);show('hint',false);schoolC.y=cl(mToY(dParam),-66,-21);}
else scrollTo(0,0);
if(Q.has('asc')){state.ascended=true;}
if(Q.has('open'))openCard(+Q.get('open'));
if(Q.has('letter'))openLetter();

$('hint').addEventListener('click',function() {
  window.__dive();
});

/* =========================================================
   루프에서 쓰는 값
   ========================================================= */
const cursor=new V3(),plane=new THREE.Plane(new V3(0,0,1),0);   // 마우스가 가리키는 3D 지점, 그 지점을 구하는 평면
let blinkT=2,blink=0;
const fogStops=FOG_STOPS.map(function([d,c]) {
  return [d,C(c)];
});
const fogCol=new THREE.Color();
const camIsle=new V3(S.x+5.4,2.5,S.z+10.4),lookIsle=new V3(S.x-1.6,1.25,S.z-1.6);
const camF=new V3(),lookF=new V3(),look=new V3(),wp=new V3(),aim=new V3(),aimS=new V3();
let wasUnder=false,bubT=0,stkT=0;
const clock=new THREE.Clock();
const camMode=Q.get('cam');

/* 부드럽게 따라가는 속도. 캡처용 URL 파라미터가 있으면 즉시(60) 따라간다.
   페이지를 연 뒤에는 바뀌지 않으므로 루프 밖에서 한 번만 정한다. */
let depthFollowRate;    // 잠수부 깊이가 스크롤 목표 깊이를 따라가는 속도
if (dParam!==null) {
  depthFollowRate = 60;
} else {
  depthFollowRate = 2.1;
}

let aimFollow;          // 손전등 목표점이 따라가는 비율(0–1)
if (Q.has('aim')||Q.has('d')) {
  aimFollow = 1;
} else {
  aimFollow = .15;
}

let relicFollowRate;    // 유물 발광 · 열림
if (Q.has('open')) {
  relicFollowRate = 60;
} else {
  relicFollowRate = 3;
}

let creatureFollowRate; // 감정 생물 밝기
if (Q.has('aim')) {
  creatureFollowRate = 60;
} else {
  creatureFollowRate = 4;
}

let bottleFollowRate;   // 병 열림
if (Q.has('letter')) {
  bottleFollowRate = 60;
} else {
  bottleFollowRate = 2.5;
}

/* =========================================================
   셰이더 미리 컴파일
   유물 · 생물 · 해저처럼 처음엔 숨어 있는 물체는 처음 보이는 순간 셰이더를 컴파일해서
   스크롤 중간에 화면이 멈칫했다. 시작 전에 전부 잠깐 보이게 한 뒤 한꺼번에 컴파일해 둔다.
   ========================================================= */
await Promise.all([loadDiverModel(), loadTripoModels()]);   // 잠수부 GLB(?oldDiver) · 유물 · 생물 · 병 · 바위 · 물고기 Tripo 모델(?oldModels)
{
  const hidden=[];
  scene.traverse(function(o) {if(!o.visible){hidden.push(o);o.visible=true;}});
  try{await renderer.compileAsync(scene,camera);}catch(e){console.warn('셰이더 미리 컴파일 실패',e);}
  hidden.forEach(function(o) {o.visible=false;});
}

/* =========================================================
   애니메이션 루프: 매 프레임 장면 전체를 갱신한다
   ========================================================= */
renderer.setAnimationLoop(function() {
  const dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime;
  const maxS=Math.max(1,document.body.scrollHeight-innerHeight);
  let s;

  if (dParam!==null) {
    s = mToS(dParam);
  } else {
    s = scrollY/maxS;
  }

  if(state.phase==='island'&&s>.004)startJump();
  if(state.phase==='jump'&&freezeJT===null){state.jt+=dt;if(state.jt>=JT_FLY1+.25){state.phase='under';state.curM=yToM(D.root.position.y);lastY=D.root.position.y;}}
  else if(state.phase==='under'&&freezeJT===null)state.jt+=dt;
  let tSince;

  if (freezeJT!==null) {
    tSince = freezeJT;
  } else if (state.phase==='island') {
    tSince = 0;
  } else {
    tSince = state.jt;
  }

  let tau;

  if (state.phase==='island') {
    tau = -1;
  } else {
    tau = tSince-T_HIT;
  }

  const expr={};

  /* ---- 잠수부 ---- */
  if(state.phase==='island'){
    D.root.position.copy(S);D.root.position.y+=Math.sin(t*2)*.01;
    D.root.rotation.set(0,Math.atan2(camera.position.x-S.x,camera.position.z-S.z)*.8,0);
    for(let i=0;i<2;i++)setLeg(i,0,.05,0,.06);
    setArm(0,.3,.05,.25,0);
    const w=Math.sin(t*6);setArm(1,2.5,.25,.6+w*.35,w*.2);
    expr.happy=1;
  }else if(state.phase==='jump'){
    const pose=jumpPose(Math.min(tSince,JT_FLY1),D.root.position);
    if(tSince>JT_FLY1)D.root.position.y=PEND.y-(tSince-JT_FLY1)*1.2;
    D.root.rotation.set(-pose.spin,-Math.atan2(DIR.z,DIR.x)+Math.PI/2,0);
    const c=pose.crouch,f=Math.sin(pose.fly*Math.PI);
    for(let i=0;i<2;i++){setLeg(i,c*.9+f*1.6,c*1.5+f*2.1,c*.3,.08);setArm(i,lerp(.3,.5,c)+f*2.,lerp(.1,-.6,c)+f*.2,c*.4+f*.9,0);}
    expr.happy=c;

    if (pose.fly>0) {
      expr.surp = 1;
    } else {
      expr.surp = 0;
    }
  }else{
    let minDepth;   // 수면 복귀 중이거나 끝났으면 0m까지, 아니면 4m 아래에 머문다
    if (state.ascended||state.ascending) {
      minDepth = 0;
    } else {
      minDepth = 4;
    }
    const target=Math.max(sToM(s),minDepth);
    state.curM+=(target-state.curM)*(1-Math.exp(-dt*depthFollowRate));
    const y=mToY(state.curM),vy=(y-lastY)/Math.max(dt,1e-3);lastY=y;
    const away=ss(0,25,state.curM),onFloor=state.curM>3990;
    let kTarget;

    if (Q.has('ph')) {
      kTarget = 1;
    } else {
      kTarget = cl(-vy*.45);
    }

    if (Q.has('ph')) {
      swimK = 1;
    } else {
      swimK = swimK+(kTarget-swimK)*(1-Math.exp(-dt*3));
    }

    if (Q.has('ph')) {
      swimPh = +Q.get('ph');
    } else {
      swimPh = (swimPh+dt*(.35+swimK*.55))%1;
    }

    let strokeDip;   // 팔을 젓는 순간(위상 0–0.42) 몸이 살짝 내려가는 양
    if (swimPh<.42) {
      strokeDip = -Math.sin(swimPh/.42*Math.PI)*.12;
    } else {
      strokeDip = 0;
    }
    const pulse=swimK*strokeDip;
    let bob;         // 바닥에 서 있지 않으면 둥실거린다
    if (onFloor) {
      bob = 0;
    } else {
      bob = Math.sin(t*1.3)*.06*(1-swimK)+pulse;
    }
    D.root.position.set(lerp(PEND.x,UX.x,away),y+bob,lerp(PEND.z,UX.z,away));
    D.root.rotation.x+=(cl(-vy*.03,-.1,.18)-D.root.rotation.x)*.08;
    let mouseTurn;   // 마우스 쪽으로 살짝 몸을 돌린다
    if (pointer.inside) {
      mouseTurn = mouse.x*.3;
    } else {
      mouseTurn = 0;
    }
    let yaw=Math.atan2(camera.position.x-D.root.position.x,camera.position.z-D.root.position.z)*.9+mouseTurn;
    if(state.curM>150&&pointer.inside){yaw=Math.atan2(aimS.x-D.root.position.x,Math.max(.5,aimS.z-D.root.position.z+3))*.8;}
    D.root.rotation.y+=(yaw-D.root.rotation.y)*.06;
    D.root.rotation.z=Math.sin(t*.8)*.04;
    if(state.ascending||vy>2.5){ascendPose(t);for(let k=0;k<2;k++){wp.copy(D.root.position).add(new V3((rnd()-.5)*2.5,(rnd()-.5)*2,(rnd()-.5)*2));emitStreak(wp,new V3(0,-3-rnd()*3,0),.4);}expr.happy=1;}
    else if(onFloor&&swimK<.3)standPose(t);
    else strokePose(swimPh,swimK,t);
    if(!state.ascending&&swimK>.2&&swimPh<.42){stkT+=dt;if(stkT>.03){stkT=0;D.arms.forEach(function(a) {a.bones[2].getWorldPosition(wp);emitStreak(wp,new V3((rnd()-.5)*.3,1.6+swimK*1.4,(rnd()-.5)*.3));if(rnd()<.35)emit(wp,1,.06,new V3(0,.8,0));});}}
    bubT+=dt;if(bubT>.5){bubT=0;wp.copy(BUB_AT);D.head.localToWorld(wp);emit(wp,2+Math.floor(rnd()*3),.08);}
    if(!state.ascending){
      let surpScale, scaredScale;   // 1,000m 아래 심해에서는 덜 놀라고 더 겁먹는다
      if (state.curM<1000) {
        surpScale = 1;
        scaredScale = .6;
      } else {
        surpScale = .3;
        scaredScale = .85;
      }
      expr.surp=cl(swimK*.6)*surpScale;expr.scared=ss(130,185,state.curM)*scaredScale;if(vy>.6)expr.happy=.9;
    }
    if(onFloor){
      if (state.letterOpen) {
        expr.scared = 0;
        expr.surp = 0;
        expr.happy = 1;
      } else {
        expr.scared = .3;
        expr.surp = .4;
        expr.happy = 0;
      }
    }
    if(state.curM<1&&state.ascended)expr.happy=1;
  }
  blinkT-=dt;if(blinkT<0){blink=.14;blinkT=2.2+rnd()*3;}blink=Math.max(0,blink-dt);

  if (camMode||Q.has('d')) {
    eyeU.uOpen.value = 1;
  } else if (blink>0) {
    eyeU.uOpen.value = Math.abs(blink/.14*2-1);
  } else {
    eyeU.uOpen.value = 1;
  }

  if(pointer.inside)eyeU.uLook.value.set(mouse.x,mouse.y);
  eyeU.uTime.value=t;

  updateSplash(tau);
  if(tau>0&&tau<dt*1.5+.001&&freezeJT===null)emit(PEND.clone().add(new V3(0,-.8,0)),60,1.4);

  /* ---- 카메라 ---- */
  const dp=D.root.position,floorCam=ss(3800,4000,state.curM);
  let camShiftX, camShiftY;   // 마우스를 따라 카메라가 살짝 움직인다
  if (pointer.inside) {
    camShiftX = mouse.x*.6;
    camShiftY = mouse.y*.3;
  } else {
    camShiftX = 0;
    camShiftY = 0;
  }
  camF.set(dp.x+.9+floorCam*.4+camShiftX,dp.y+.75+floorCam*1.1+camShiftY,dp.z+7.4);
  lookF.set(dp.x+floorCam*.5,dp.y-.35-floorCam*.25,dp.z);
  let k;

  if (state.phase==='island') {
    k = 0;
  } else {
    k = ss(1.15,2.6,tSince);
  }

  let isleShiftX;             // 섬 장면에서 마우스를 따라 카메라가 옆으로 움직인다
  if (pointer.inside&&state.phase==='island') {
    isleShiftX = mouse.x*.4;
  } else {
    isleShiftX = 0;
  }
  camera.position.lerpVectors(camIsle.clone().add(new V3(isleShiftX,0,0)),camF,k);
  look.lerpVectors(lookIsle,lookF,k);
  if(tau>0&&tau<1){const sh=.06*Math.exp(-tau*4);camera.position.x+=Math.sin(t*60)*sh;camera.position.y+=Math.cos(t*53)*sh;}
  if(camMode==='face'){D.head.getWorldPosition(wp);camera.position.set(wp.x+.25,wp.y+.08,wp.z+1.25);look.copy(wp);}
  if(camMode==='body'){camera.position.set(dp.x+1.2,dp.y+.3,dp.z+4.6);look.set(dp.x,dp.y,dp.z);}
  camera.lookAt(look);

  /* ---- 물 위 / 물속 / 깊이별 빛 ---- */
  const uw=camera.position.y<0;
  let camDepth;

  if (uw) {
    camDepth = yToM(camera.position.y);
  } else {
    camDepth = 0;
  }

  if(uw&&!wasUnder&&freezeJT===null&&state.phase!=='island'&&tSince<4)flashVeil();
  wasUnder=uw;
  sky.visible=!uw;water.visible=!uw;under.visible=uw&&camDepth<260;

  /* ---- 구역 컬링: 지금 깊이에서 보일 리 없는 묶음은 아예 그리지 않는다 ----
     물 위에서는 수면 반사(Water)가 장면을 한 번 더 그리므로, 물속 물체를 숨기면 두 배로 줄어든다. */
  isleTop.visible=!uw;                       // 야자수 · 덤불 (물 위 전용)
  isleBase.visible=kelp.visible=camDepth<300; // 섬 지형 · 바위 · 부두 · 해조류
  wall.visible=snow.visible=uw;               // 절벽 벽 · 마린 스노 (물속 전용)
  floorG.visible=uw&&camDepth>2600;           // 해저 바닥 · 발광 줄기
  // 그림자 지도는 섬 주변만 덮는다. 물속에서는 다시 그리지 않고 마지막 결과를 그대로 쓴다
  renderer.shadowMap.autoUpdate=!uw;
  const dark=ss(150,1100,camDepth);
  if(uw){
    for(let i=1;i<fogStops.length;i++){if(camDepth<=fogStops[i][0]||i===fogStops.length-1){const a=fogStops[i-1],b=fogStops[i];fogCol.copy(a[1]).lerp(b[1],cl((camDepth-a[0])/(b[0]-a[0])));break;}}
    scene.fog.color.copy(fogCol);

    if (camDepth<200) {
      scene.fog.density = lerp(.042,.06,camDepth/200);
    } else {
      scene.fog.density = lerp(.06,.075,cl((camDepth-200)/800));
    }

    scene.background=fogCol;
    scene.environment=ENV_UW;scene.environmentIntensity=lerp(.9,.35,cl(camDepth/200))*(1-dark*.9);
    renderer.toneMappingExposure=lerp(1.05,1.25,cl(camDepth/200))+dark*.15;
    hemi.color.set(0x9fe6ff);hemi.groundColor.set(0x08243a);hemi.intensity=lerp(1.4,.5,cl(camDepth/200))*(1-dark*.96);
    sunL.color.set(0xd2f4ff);sunL.intensity=lerp(2.2,.25,cl(camDepth/200))*(1-dark);fill.intensity=.2*(1-dark);
    CAU.uCau.value=lerp(.6,.08,cl(camDepth/170))*(1-dark);
    underU.uFog.value.copy(fogCol);underU.uDen.value=scene.fog.density;
  }else{
    scene.fog.color.set(0xe8a07e);scene.fog.density=.0016;scene.background=null;
    scene.environment=ENV_SKY;scene.environmentIntensity=1;renderer.toneMappingExposure=.42;
    hemi.color.set(0xffd3b0);hemi.groundColor.set(0x2a4a66);hemi.intensity=.6;
    sunL.color.set(0xffb27a);sunL.intensity=3.2;fill.intensity=.5;CAU.uCau.value=.35;
  }
  under.position.x=camera.position.x;under.position.z=camera.position.z;
  water.material.uniforms.time.value=t*.6;
  underU.uTime.value=t;CAU.uTime.value=t;kelpU.uTime.value=t;FU.uTime.value=t;
  rayTime.value=t;

  if (uw) {
    rayOp.value = .55*(1-cl(camDepth/230));
  } else {
    rayOp.value = 0;
  }

  rays.forEach(function(r) {r.position.set(camera.position.x+r.userData.x+Math.sin(t*.2+r.userData.x)*.6,-45.2,UX.z+r.userData.z);r.visible=uw&&camDepth<300;});
  snowU.uCam.value.copy(camera.position);snowU.uTime.value=t;

  if (uw) {
    snowU.uA.value = lerp(1,.45,dark);
  } else {
    snowU.uA.value = 0;
  }

  palms.forEach(function(p, i) {p.userData.crown.rotation.y=Math.sin(t*.7+i)*.04;p.userData.crown.rotation.z=Math.sin(t*.9+i*2)*.03;});
  updateParticles(dt,t);updateHose(t,state.phase);

  /* ---- 램프 · 손전등 ---- */
  let dNow;

  if (state.phase==='under') {
    dNow = state.curM;
  } else {
    dNow = Math.max(0,yToM(D.root.position.y));
  }

  const lampK=ss(140,185,dNow);
  let cursorOn=false;
  if(pointer.inside&&uw){ray.setFromCamera(mouse,camera);plane.constant=-(UX.z-1.2);if(ray.ray.intersectPlane(plane,cursor))cursorOn=true;}
  D.head.getWorldPosition(wp);
  if(cursorOn&&dNow>150)aim.copy(cursor);else aim.copy(wp).add(new V3(Math.sin(t*.4)*1.2*dark,-2.4+Math.cos(t*.3)*dark,3));
  if(dNow>3900&&!pointer.inside)aim.copy(bottle.position);
  if(!cursorOn&&dNow>200&&dNow<1000){let best=null,bd=7;relicObjs.forEach(function(o) {const d=Math.abs(o.position.y-D.root.position.y);if(d<bd){bd=d;best=o;}});if(best)aim.copy(best.position).add(new V3(0,.6,0));}
  aimS.lerp(aim,aimFollow);lampTarget.position.copy(aimS);
  lamp.intensity=lampK*lerp(60,110,dark);lamp.angle=lerp(.48,.36,dark);lamp.distance=lerp(30,22,dark);D.lensM.emissiveIntensity=lampK*6;
  { const from=new V3();D.lampG.getWorldPosition(from);const dir=aimS.clone().sub(from),L=Math.min(dir.length()+2,14);dir.normalize();
    beam.position.copy(from);beam.quaternion.setFromUnitVectors(new V3(0,-1,0),dir);const r=Math.tan(lamp.angle)*L;beam.scale.set(r,L,r);beamMat.uniforms.uA.value=lampK*lerp(.05,.22,dark);beam.visible=lampK>0;}

  /* ---- 물고기 ---- */
  schoolC.x=UX.x;schoolC.z=UX.z-1.6;
  const cy=cl(D.root.position.y-.2,-66,-21);schoolC.y+=(cy-schoolC.y)*(1-Math.exp(-dt*.7));
  const fishVis=uw&&camDepth<300;fishA.mesh.visible=fishB.mesh.visible=fishVis;
  if(fishVis){
    const init=dParam!==null&&t<.1;
    let fishCursor;   // 물고기가 피해 갈 지점 (마우스가 물속을 가리킬 때만)
    if (cursorOn) {
      fishCursor = cursor;
    } else {
      fishCursor = null;
    }
    updateSchool(fishA,dt,t,init,fishCursor);updateSchool(fishB,dt,t*.35,init,null);   // 주황 물고기: 느리게, 마우스를 피하지 않는다(올려서 툴팁을 볼 수 있게)
  }
  let hit=-1;
  if(cursorOn&&fishVis&&dNow<200){fishB.mesh.computeBoundingSphere();const h=ray.intersectObject(fishB.mesh);if(h.length)hit=h[0].instanceId;}
  showFishTip(hit,pointer.x,pointer.y);
  if(hit>=0){expr.happy=1;expr.scared=0;}

  /* ---- 유물 ---- */
  let hoverObj=null;
  if(pointer.inside&&uw&&dNow>200)hoverObj=pick();

  if (hoverObj||hit>=0) {
    document.body.style.cursor = 'pointer';
  } else {
    document.body.style.cursor = '';
  }

  relicObjs.forEach(function(o) {
    const u=o.userData,near=Math.abs(o.position.y-D.root.position.y)<9;o.visible=u.ledge.visible=near;
    if(!near&&u.target){closeCard();}
    u.k+=(u.target-u.k)*(1-Math.exp(-dt*relicFollowRate));o.userData.anim(u.k,t);

    if (near) {
      let hoverGlow;   // 마우스를 올리면 더 밝아진다
      u.hover=hoverObj===o;   // 큐브가 호버 순간을 알 수 있게
      if (hoverObj===o) {
        hoverGlow = 6;
      } else {
        hoverGlow = 0;
      }
      u.halo.intensity = hoverGlow+u.k*14;
    } else {
      u.halo.intensity = 0;
    }
  });
  if(state.openRelic>=0&&Math.abs(relicObjs[state.openRelic].position.y-D.root.position.y)>6)closeCard();
  if(state.openRelic>=0)expr.happy=1;

  /* ---- 감정 생물 ---- */
  let litAny=false;
  creatObjs.forEach(function(g) {
    const u=g.userData,near=Math.abs(u.y0-D.root.position.y)<8;g.visible=near;
    let lit;

    if (near) {
      lit = cl(1-(aimS.distanceTo(g.position)-1.2)/2.2)*lampK;
    } else {
      lit = 0;
    }

    u.k+=(lit-u.k)*(1-Math.exp(-dt*creatureFollowRate));g.userData.anim(u.k,t);
    if(u.k>.45){litAny=true;wp.copy(g.position).add(new V3(0,1.6,0)).project(camera);u.el.style.left=((wp.x+1)/2*innerWidth)+'px';u.el.style.top=((1-wp.y)/2*innerHeight)+'px';}
    u.el.classList.toggle('show',u.k>.45&&near&&!Q.has('bare'));
  });
  if(litAny){expr.sad=.8;expr.scared=.3;}

  /* ---- 해저 · 병 ---- */
  {const u=bottle.userData;u.k+=(u.target-u.k)*(1-Math.exp(-dt*bottleFollowRate));
   u.cork.position.y=1.13+u.k*.9;u.cork.rotation.z=u.k*4;u.paper.position.y=.35+u.k*.6;u.paper.material.emissiveIntensity=1.6+u.k*3+Math.sin(t*2)*.3;u.bl.intensity=6+u.k*10;
   bottle.visible=Math.abs(FLOOR_Y-D.root.position.y)<12;
   if(hoverObj===bottle)u.bl.intensity+=6;}
  if(floorG.visible)updateStalks(t);

  setExpr(expr,dt);


  /* ---- 2D UI ---- */
  updateHUD(dNow,tSince,s);
  if(state.letterOpen&&dNow<3900&&!state.ascending)closeLetter();   // 편지를 연 채 위로 올라가면 닫는다

  updateDiverModel();   // 절차적 포즈 → GLB 본
  updateTripo();        // Tripo 모델 발광 · 우산 · 해파리 갓 등
  updatePoke(dt);       // 감정 생물 클릭 반응
  updateGlow();   // 유물 · 아귀 · 병 중 가장 밝은 곳으로 공유 조명을 옮긴다
  composer.render();
  perfFrame(dNow);
});
window.__ready=true;
