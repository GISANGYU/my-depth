/* =========================================================
   잠수부: 모델 · 눈(표정) 셰이더 · 헬멧 램프 · 포즈 · 점프 궤적 · 표정 전환
   ========================================================= */
import * as THREE from 'three';
import { V3, lerp, cl, ss } from '../utils.js';
import { scene } from '../core.js';
import { Q } from '../config.js';
import { caustics } from './caustics.js';
import { glassLike } from './glass.js';
import { SPOT, DIR, PEND } from './island.js';

export const brass=new THREE.MeshPhysicalMaterial({color:0xc98b3a,metalness:1,roughness:.3,clearcoat:.4,clearcoatRoughness:.25});
export const brassDark=new THREE.MeshPhysicalMaterial({color:0x9a6626,metalness:1,roughness:.42});
const canvasM=caustics(new THREE.MeshStandardMaterial({color:0xd9d2bf,roughness:.88}),'c');
const rubber=new THREE.MeshStandardMaterial({color:0x2a313b,roughness:.55});
const leather=new THREE.MeshStandardMaterial({color:0x5b3b24,roughness:.7});
const lead=new THREE.MeshStandardMaterial({color:0x5d6166,metalness:.6,roughness:.5});
const navy=new THREE.MeshStandardMaterial({color:0x1d3550,roughness:.7});

// 눈: 작은 발광점. 모양이 바뀌며 표정이 드러남
export const eyeU={uTime:{value:0},uOpen:{value:1},uHappy:{value:0},uScared:{value:0},uSurp:{value:0},uSad:{value:0},uLook:{value:new THREE.Vector2()},uGlow:{value:4.2}};
const eyeMat=new THREE.ShaderMaterial({uniforms:eyeU,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float uTime,uOpen,uHappy,uScared,uSurp,uSad,uGlow;uniform vec2 uLook;varying vec2 vUv;
  float fill(float d){return 1.-smoothstep(-.003,.003,d);}
  float eye(vec2 p,float side){
    float r=mix(.026,.045,uSurp)*mix(1.,.7,uScared);
    vec2 q=p;q.x+=sin(uTime*47.)*.0035*uScared;q.y/=max(uOpen,.08);
    float base=fill(length(q)-r);
    vec2 h=p+vec2(0.,.022);float arc=fill(abs(length(h)-.03)-.0075)*step(.006,h.y);
    float sad=fill(length(p)-.028)*step(p.y,.012-p.x*side*.55);
    vec2 b=p-vec2(0.,.062);float brow=fill(abs(b.y+b.x*side*.45)-.006)*step(abs(b.x),.032)*max(uScared,uSad*.8);
    float m=mix(base,arc,uHappy);m=mix(m,sad,uSad*(1.-uHappy));
    return max(m,brow);
  }
  void main(){vec2 p=(vUv-.5)*.8-uLook*.018;
    float m=max(eye(p-vec2(-.065,0.),-1.),eye(p-vec2(.065,0.),1.));
    float halo=exp(-min(length(p-vec2(-.065,0.)),length(p-vec2(.065,0.)))*24.)*.35;
    vec3 c=vec3(.0006,.0018,.0037)+vec3(.35,.95,.9)*(m*uGlow+halo*smoothstep(.5,.3,length(vUv-.5)));
    gl_FragColor=vec4(c,1.);}`});

function skinLimb(seg,rad,mat){
  const L=seg[0]+seg[1],pts=[],N=30;
  for(let i=0;i<=N;i++){
    const t=i/N*L;
    let r;

    if (t<seg[0]) {
      r = lerp(rad[0],rad[1],t/seg[0]);
    } else {
      r = lerp(rad[1],rad[2],(t-seg[0])/seg[1]);
    }

    let local;

    if (t<seg[0]) {
      local = t/seg[0];
    } else {
      local = (t-seg[0])/seg[1];
    }

    r*=1+.09*Math.sin(Math.PI*local);
    const e0=Math.min(1,t/(rad[0]*.8)),e1=Math.min(1,(L-t)/(rad[2]*.6));
    r*=Math.sqrt(Math.max(0,1-(1-e0)**2))*Math.sqrt(Math.max(0,1-(1-e1)**2));
    pts.push(new THREE.Vector2(Math.max(r,.002),-t));
  }
  pts.reverse();
  const g=new THREE.LatheGeometry(pts,22),p=g.attributes.position,si=[],sw=[],B=.07;
  for(let i=0;i<p.count;i++){const t=-p.getY(i),k=ss(seg[0]-B,seg[0]+B,t),w2=ss(L-.08,L,t)*.6;
    si.push(0,1,2,0);sw.push(1-k,k-w2*k,w2*k,0);}
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
  const bones=[new THREE.Bone(),new THREE.Bone(),new THREE.Bone()];
  bones[1].position.y=-seg[0];bones[2].position.y=-seg[1];bones[0].add(bones[1]);bones[1].add(bones[2]);
  const m=new THREE.SkinnedMesh(g,mat);m.add(bones[0]);m.updateMatrixWorld(true);m.bind(new THREE.Skeleton(bones));
  m.frustumCulled=false;m.castShadow=true;return{mesh:m,bones};
}
function bolts(parent,n,r,z,size){for(let i=0;i<n;i++){const a=i/n*6.283,b=new THREE.Mesh(new THREE.CylinderGeometry(size,size,size*1.2,8),brassDark);
  b.rotation.x=Math.PI/2;b.position.set(Math.cos(a)*r,Math.sin(a)*r,z);parent.add(b);}}
function makeDiver(){
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const tp=[[0,-.16],[.2,-.15],[.3,-.06],[.33,.08],[.35,.22],[.36,.34],[.33,.44],[.26,.5],[.15,.53],[0,.54]].map(function([r,y]) {
    return new THREE.Vector2(r,y);
  });
  const torso=new THREE.Mesh(new THREE.LatheGeometry(tp,32),canvasM);torso.scale.z=.86;torso.castShadow=true;body.add(torso);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(.325,.045,10,40),leather);belt.rotation.x=Math.PI/2;belt.scale.y=.86;belt.position.y=-.02;body.add(belt);
  for(let i=0;i<6;i++){const a=i/6*6.283+.26,w=new THREE.Mesh(new THREE.BoxGeometry(.13,.12,.06),lead);w.position.set(Math.sin(a)*.33,-.02,Math.cos(a)*.29);w.rotation.y=a;w.castShadow=true;body.add(w);}
  const buckle=new THREE.Mesh(new THREE.TorusGeometry(.045,.012,8,16),brass);buckle.position.set(0,-.02,.33);body.add(buckle);
  [-1,1].forEach(function(s) {const st=new THREE.Mesh(new THREE.BoxGeometry(.05,.5,.02),navy);st.position.set(s*.12,.24,.3);st.rotation.z=s*.3;st.rotation.x=-.18;body.add(st);});
  const cp=[[.0,.62],[.22,.62],[.34,.58],[.42,.5],[.45,.44],[.42,.42],[.32,.47],[.2,.52],[0,.54]].map(function([r,y]) {
    return new THREE.Vector2(r,y);
  });
  const corselet=new THREE.Mesh(new THREE.LatheGeometry(cp,40),brass);corselet.castShadow=true;body.add(corselet);
  for(let i=0;i<12;i++){const a=i/12*6.283,b=new THREE.Mesh(new THREE.SphereGeometry(.022,8,6),brassDark);b.position.set(Math.sin(a)*.4,.47,Math.cos(a)*.4);body.add(b);}
  const back=new THREE.Mesh(new THREE.BoxGeometry(.36,.3,.05),lead);back.position.set(0,.22,-.32);back.rotation.x=.1;body.add(back);
  const head=new THREE.Group();head.position.y=.93;body.add(head);
  const R=.44,TH=Math.asin(.8);                                 // 앞 유리 = 헬멧 지름의 80%
  const shellG=new THREE.SphereGeometry(R,64,40,0,Math.PI*2,TH,Math.PI-TH);shellG.rotateX(Math.PI/2);
  const shell=new THREE.Mesh(shellG,brass);shell.castShadow=true;head.add(shell);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(R*.96,32,20),new THREE.MeshBasicMaterial({color:0x02060c,side:THREE.BackSide,fog:false})));
  const zRim=R*Math.cos(TH),rRim=R*Math.sin(TH);
  const bezel=new THREE.Mesh(new THREE.TorusGeometry(rRim,.03,14,64),brass);bezel.position.z=zRim;head.add(bezel);
  bolts(head,10,rRim+.005,zRim+.03,.016);
  const eyes=new THREE.Mesh(new THREE.CircleGeometry(.4,48),eyeMat);eyes.position.z=.16;head.add(eyes);
  const RG=.42,TG=Math.asin(rRim/RG),gG=new THREE.SphereGeometry(RG,64,24,0,Math.PI*2,0,TG);gG.rotateX(Math.PI/2);
  const glass=new THREE.Mesh(gG,glassLike(0xeaf7ff,.06,{edge:.55,envMapIntensity:1.4}));
  glass.position.z=zRim-RG*Math.cos(TG)+.005;head.add(glass);
  [-1,1].forEach(function(s) {const g=new THREE.Group();g.position.set(s*R*.97,0,-.02);g.rotation.y=s*Math.PI/2;head.add(g);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(.11,.025,10,32),brass));
    const pane=new THREE.Mesh(new THREE.CircleGeometry(.105,24),new THREE.MeshPhysicalMaterial({color:0x0a1520,roughness:.05,metalness:.2,clearcoat:1}));pane.position.z=-.01;g.add(pane);
    for(let k=-1;k<=1;k++){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,.21,6),brassDark);bar.position.set(k*.05,0,.01);g.add(bar);
      const bar2=bar.clone();bar2.rotation.z=Math.PI/2;bar2.position.set(0,k*.05,.01);g.add(bar2);}});
  const lampG=new THREE.Group();lampG.position.set(0,R*.93,.08);head.add(lampG);
  const housing=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.14,24),brassDark);housing.rotation.x=Math.PI/2;lampG.add(housing);
  const lensM=new THREE.MeshStandardMaterial({color:0x4a3a20,emissive:0xffd28a,emissiveIntensity:0,roughness:.2});
  const lens=new THREE.Mesh(new THREE.CircleGeometry(.07,24),lensM);lens.position.z=.071;lampG.add(lens);
  const lampRing=new THREE.Mesh(new THREE.TorusGeometry(.075,.012,8,24),brass);lampRing.position.z=.07;lampG.add(lampRing);
  const mount=new THREE.Mesh(new THREE.BoxGeometry(.05,.08,.06),brassDark);mount.position.set(0,-.06,-.01);lampG.add(mount);
  const fitting=new THREE.Mesh(new THREE.TorusGeometry(.08,.03,10,20,Math.PI/2),brass);fitting.position.set(.08,.28,-.32);fitting.rotation.set(0,Math.PI/2,0);head.add(fitting);
  const arms=[-1,1].map(function(s) {const L=skinLimb([.29,.27],[.105,.088,.075],canvasM);L.mesh.position.set(s*.37,.4,0);body.add(L.mesh);
    const cuff=new THREE.Mesh(new THREE.TorusGeometry(.068,.02,8,20),rubber);cuff.rotation.x=Math.PI/2;cuff.position.y=-.01;L.bones[2].add(cuff);
    const glove=new THREE.Group();L.bones[2].add(glove);
    const palmM=new THREE.Mesh(new THREE.SphereGeometry(.075,16,12),rubber);palmM.scale.set(.85,1.2,.65);palmM.position.y=-.08;glove.add(palmM);
    const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.024,.05,4,8),rubber);thumb.position.set(-s*.06,-.06,.02);thumb.rotation.z=s*.6;glove.add(thumb);
    palmM.castShadow=true;return L;});
  const legs=[-1,1].map(function(s) {const L=skinLimb([.33,.31],[.135,.115,.09],canvasM);L.mesh.position.set(s*.16,-.1,0);body.add(L.mesh);
    const pad=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),leather);pad.scale.set(1,1.1,.45);pad.position.set(0,0,.1);L.bones[1].add(pad);
    const boot=new THREE.Group();L.bones[2].add(boot);
    const up=new THREE.Mesh(new THREE.CylinderGeometry(.1,.11,.13,20),leather);up.position.y=-.03;boot.add(up);
    const foot=new THREE.Mesh(new THREE.BoxGeometry(.2,.1,.32,2,2,2),leather);foot.position.set(0,-.1,.06);boot.add(foot);
    const toe=new THREE.Mesh(new THREE.SphereGeometry(.1,16,10,0,Math.PI*2,0,Math.PI/2),brass);toe.scale.set(1,.55,.9);toe.position.set(0,-.09,.18);toe.rotation.x=Math.PI/2*.15;boot.add(toe);
    const sole=new THREE.Mesh(new THREE.BoxGeometry(.22,.04,.36),lead);sole.position.set(0,-.165,.06);boot.add(sole);
    [up,foot,toe,sole].forEach(function(m) {
      m.castShadow=true;
    });return L;});
  return{root,body,head,eyes,arms,legs,lensM,lampG};
}
export const D=makeDiver();scene.add(D.root);
// 호스 연결구 · 기포가 나오는 곳 (D.head 기준). GLB 모델로 바꾸면 diverModel.js가 값을 고친다
export const HOSE_AT=new V3(.1,.3,-.4),BUB_AT=new V3(.1,.36,-.38);
export const FEET=.1+.64+.185;
export const S=SPOT.clone().addScaledVector(DIR,2.1);S.y=.89+FEET;
// 헬멧 램프 = 손전등 (목표 지점은 커서를 따라감)
export const lamp=new THREE.SpotLight(0xffe0a8,0,30,.48,.6,1.3);D.lampG.add(lamp);lamp.position.z=.08;
export const lampTarget=new THREE.Object3D();scene.add(lampTarget);lamp.target=lampTarget;
// 보이는 빛기둥
export const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uA:{value:0}},
  vertexShader:`varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uA;varying vec2 vUv;varying vec3 vN,vV;void main(){float e=pow(abs(dot(vN,vV)),2.);float a=pow(vUv.y,1.6)*e*uA;gl_FragColor=vec4(vec3(1.,.88,.62)*a,a);}`});
const beamGeo=new THREE.ConeGeometry(1,1,40,1,true);beamGeo.translate(0,-.5,0);
export const beam=new THREE.Mesh(beamGeo,beamMat);beam.frustumCulled=false;scene.add(beam);

export function setArm(i,abd,flex,elbow,wrist){
  let s;

  if (i) {
    s = 1;
  } else {
    s = -1;
  }

  const b=D.arms[i].bones;
  b[0].rotation.set(-flex,0,s*abd,'ZXY');b[1].rotation.set(-elbow,0,0);b[2].rotation.set(wrist,0,0);
}
export function setLeg(i,hip,knee,ank,spread=.05){
  let s;

  if (i) {
    s = 1;
  } else {
    s = -1;
  }

  const b=D.legs[i].bones;
  b[0].rotation.set(-hip,0,s*spread,'ZXY');b[1].rotation.set(knee,0,0);b[2].rotation.set(-ank,0,0);
}

function easeIO(t) {
  if (t<.5) {
    return 2*t*t;
  } else {
    return 1-Math.pow(-2*t+2,2)/2;
  }
}

// 물살을 위로 밀어내며 내려가는 동작
export function strokePose(ph,k,t){
  const pw=.42;let abd,flex,elb,wr,hip,knee;
  if(ph<pw){const u=easeIO(ph/pw);abd=lerp(.35,2.55,u);flex=lerp(.15,-.1,u);elb=lerp(.25,.12,u)+Math.sin(u*Math.PI)*.35;wr=-.55;hip=lerp(.9,.05,u);knee=lerp(1.5,.12,u);}
  else{const u=easeIO((ph-pw)/(1-pw));abd=lerp(2.55,.35,u);flex=Math.sin(u*Math.PI)*1.05;elb=Math.sin(u*Math.PI)*1.5+.2*u;wr=.5;hip=lerp(.05,.9,u);knee=lerp(.12,1.5,u);}
  const ia=.55+Math.sin(t*1.6)*.12,ie=.65,ih=.25+Math.sin(t*1.3)*.1,ik=.45+Math.sin(t*1.3+1)*.15;
  for(let i=0;i<2;i++){
    let off;

    if (i) {
      off = 0;
    } else {
      off = .04;
    }

    let idleHipSwing;   // 가만히 떠 있을 때 오른다리만 조금 더 흔든다
    if (i) {
      idleHipSwing = .12;
    } else {
      idleHipSwing = 0;
    }

    setArm(i,lerp(ia+Math.sin(t*1.9+i)*.08,abd,k),lerp(.25,flex,k),lerp(ie,elb,k),lerp(.1,wr,k));
    setLeg(i,lerp(ih+idleHipSwing*Math.sin(t*2),hip+off,k),lerp(ik,knee,k),lerp(.2,.35,k),lerp(.08,.16,k));
  }
}
export function ascendPose(t){for(let i=0;i<2;i++){setArm(i,2.9,.05,.15+Math.sin(t*6+i)*.05,0);setLeg(i,.1+Math.sin(t*9+i*3)*.25,.2+Math.max(0,Math.sin(t*9+i*3))*.4,.4,.06);}}
export function standPose(t){for(let i=0;i<2;i++){setLeg(i,.05,.1,0,.08);setArm(i,.45+Math.sin(t*1.5+i)*.05,.15,.5,.1);}}

/* ---------- 점프: 부두에서 웅크렸다가(0–JT_FLY0초) 포물선으로 PEND에 떨어진다 ---------- */
const JT_FLY0=.45;
export const JT_FLY1=1.45;
export function jumpPose(t,pos){
  if(t<JT_FLY0){const k=Math.sin(cl(t/JT_FLY0)*Math.PI*.5);pos.copy(S);pos.y-=k*.25;return{crouch:k,fly:0,spin:0};}
  const u=cl((t-JT_FLY0)/(JT_FLY1-JT_FLY0));
  pos.lerpVectors(S,PEND,u);pos.y+=Math.sin(u*Math.PI)*2.6;
  return{crouch:0,fly:u,spin:u*.35};
}
export let T_HIT=0;{const p=new V3();for(let t=0;t<JT_FLY1;t+=.002){jumpPose(t,p);if(p.y-FEET<=0){T_HIT=t;break;}}}

/* ---------- 표정: 매 프레임 목표 표정 쪽으로 부드럽게 바뀐다 ---------- */
const EXP={happy:0,scared:0,surp:0,sad:0};
const forced=Q.get('expr');
let exprFollowRate;   // 표정이 바뀌는 속도 (캡처 모드는 즉시)
if (forced||Q.has('d')) {
  exprFollowRate = 60;
} else {
  exprFollowRate = 5;
}
export function setExpr(target,dt){
  for(const k in EXP){
    let v;

    if (forced) {
      if (k===forced) {
        v = 1;
      } else {
        v = 0;
      }
    } else {
      v = (target[k] || 0);
    }

    EXP[k]+=(v-EXP[k])*(1-Math.exp(-dt*exprFollowRate));
  }
  eyeU.uHappy.value=EXP.happy;eyeU.uScared.value=EXP.scared;eyeU.uSurp.value=EXP.surp;eyeU.uSad.value=EXP.sad;
}
