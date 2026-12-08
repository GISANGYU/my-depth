/* =========================================================
   물속 공통: 빛줄기 · 부유물(마린 스노) · 기포 · 물살 · 해조류 · 호스
   ========================================================= */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, cl, rnd } from '../utils.js';
import { renderer, scene, dm } from '../core.js';
import { caustics } from './caustics.js';
import { ISLE, PEND, islandH } from './island.js';
import { D, HOSE_AT } from './diver.js';
import { glassLike } from './glass.js';

export const rayOp={value:0},rayTime={value:0},rays=[];
for(let i=0;i<12;i++){
  const w=1.4+rnd()*3.2,m=new THREE.Mesh(new THREE.PlaneGeometry(w,90),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uOp:rayOp,uTime:rayTime,uOff:{value:rnd()*20}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uOp,uTime,uOff;varying vec2 vUv;
    float h(float x){return fract(sin(x*78.2)*437.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
    void main(){float s=n(vUv.x*7.+uOff+uTime*.12)*.7+n(vUv.x*19.-uTime*.2+uOff)*.3;
      float a=pow(vUv.y,2.4)*smoothstep(0.,.35,vUv.x)*smoothstep(1.,.65,vUv.x)*s*uOp*(.6+.4*sin(uTime*.4+uOff));
      gl_FragColor=vec4(vec3(.7,.95,1.)*a,a);}`}));
  m.userData={x:(rnd()-.5)*34,z:-3-rnd()*16};m.rotation.z=.22+rnd()*.1;rays.push(m);scene.add(m);
}
const SN=2600,snowPos=new Float32Array(SN*3);for(let i=0;i<SN*3;i++)snowPos[i]=rnd()*40;
const snowG=new THREE.BufferGeometry();snowG.setAttribute('position',new THREE.BufferAttribute(snowPos,3));
export const snowU={uCam:{value:new V3()},uTime:{value:0},uA:{value:0},uPx:{value:renderer.getPixelRatio()}};
const snow=new THREE.Points(snowG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:snowU,
  vertexShader:`uniform vec3 uCam;uniform float uTime,uPx;varying float vF;
  void main(){vec3 p=mod(position-uCam+vec3(20.)+vec3(0.,uTime*.18,0.),40.)-20.+uCam;
    vec4 mv=modelViewMatrix*vec4(p,1.);vF=smoothstep(24.,3.,-mv.z)*smoothstep(.3,1.5,-mv.z);
    gl_PointSize=uPx*(1.+fract(position.x*7.13)*2.2)*24./-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uA;varying float vF;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
    gl_FragColor=vec4(vec3(.85,.96,1.),(1.-d*2.)*uA*vF*.7);}`}));
snow.frustumCulled=false;scene.add(snow);

const bubMat=glassLike(0xe6fbff,.3,{envMapIntensity:2});
const NB=160,bubbles=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,10),bubMat,NB);bubbles.frustumCulled=false;scene.add(bubbles);
const bub=[...Array(NB)].map(function() {
  return ({
    on:false,
    p:new V3(),
    v:new V3(),
    s:.05,
    ph:0
  });
});let bubI=0;
export function emit(p,n,spread=.12,vel=null){for(let k=0;k<n;k++){const b=bub[bubI++%NB];b.on=true;b.p.copy(p).add(new V3((rnd()-.5)*spread,(rnd()-.5)*spread,(rnd()-.5)*spread));
  b.s=.02+rnd()*.055;b.v.set((rnd()-.5)*.2,1+rnd()*1.1,(rnd()-.5)*.2);if(vel)b.v.add(vel);b.ph=rnd()*6;}}
const NS=140,streaks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.008,.003,1,5),new THREE.MeshBasicMaterial({color:0xcff6ff,transparent:true,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:false}),NS);
streaks.frustumCulled=false;scene.add(streaks);
const stk=[...Array(NS)].map(function() {
  return ({
    on:false,
    p:new V3(),
    v:new V3(),
    life:0,
    len:.3
  });
});let stkI=0;
export function emitStreak(p,v,spread=.12){const s=stk[stkI++%NS];s.on=true;s.p.copy(p).add(new V3((rnd()-.5)*spread,(rnd()-.5)*spread*.7,(rnd()-.5)*spread));s.v.copy(v).multiplyScalar(.8+rnd()*.5);s.life=0;s.len=.25+rnd()*.35;}
const UPV=new V3(0,1,0),vt=new V3();
export function updateParticles(dt,t){
  bub.forEach(function(b, i) {if(b.on){b.v.y+=dt*.6;b.v.x*=.98;b.v.z*=.98;b.p.addScaledVector(b.v,dt);b.p.x+=Math.sin(t*4+b.ph)*dt*.15;if(b.p.y>-.05||b.p.y>D.root.position.y+14)b.on=false;}
    let bubbleSize;   // 꺼진 기포는 크기 0으로 숨긴다
    if (b.on) {
      bubbleSize = b.s;
    } else {
      bubbleSize = 0;
    }
    dm.position.copy(b.p);dm.quaternion.identity();dm.scale.setScalar(bubbleSize);dm.updateMatrix();bubbles.setMatrixAt(i,dm.matrix);});
  bubbles.instanceMatrix.needsUpdate=true;
  stk.forEach(function(s, i) {if(s.on){s.life+=dt;s.v.multiplyScalar(Math.exp(-dt*2.2));s.p.addScaledVector(s.v,dt);if(s.life>1.1)s.on=false;}
    const sp=s.v.length();dm.position.copy(s.p);dm.quaternion.identity();
    if(s.on&&sp>.01){dm.quaternion.setFromUnitVectors(UPV,vt.copy(s.v).normalize());dm.scale.set(1-s.life*.8,s.len*cl(sp*.6,.2,1.4),1-s.life*.8);}else dm.scale.setScalar(0);
    dm.updateMatrix();streaks.setMatrixAt(i,dm.matrix);});
  streaks.instanceMatrix.needsUpdate=true;dm.quaternion.identity();
}
export const kelpU={uTime:{value:0}};
const kelpMat=caustics(new THREE.MeshStandardMaterial({color:0x2f6b45,roughness:.6,side:THREE.DoubleSide}),'k',function(sh) {
  sh.uniforms.uKT=kelpU.uTime;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uKT;attribute float aK;attribute float aPh;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nfloat kk=aK;transformed.x+=sin(uKT*1.1+kk*.6+aPh)*kk*kk*.012;transformed.z+=cos(uKT*.8+kk*.5)*kk*.04;');});
// 해조류 60개를 한 메시로 합친다(원래 draw call 최대 60). 흔들림 계산에 쓰던 값(포기 안 높이, 위치)은 정점 속성 aK, aPh로 넘긴다
const kelpGeos=[];
for(let i=0;i<60;i++){
  const a=rnd()*6.283,r=4.2+rnd()*6.5,x=ISLE.x+Math.cos(a)*r,z=ISLE.z+Math.sin(a)*r,y=islandH(x,z);if(y>-1.5)continue;
  const h=Math.min(3+rnd()*7,-y-2.5);if(h<1.5)continue;const g=new THREE.PlaneGeometry(.22,h,1,24);g.translate(0,h/2,0);
  const p=g.attributes.position;for(let k=0;k<p.count;k++){const yy=p.getY(k);p.setX(k,p.getX(k)*(1+Math.sin(yy*3)*.4)+Math.sin(yy*.9)*.25);}
  g.computeVertexNormals();
  const n=p.count,aK=new Float32Array(n);for(let k=0;k<n;k++)aK[k]=p.getY(k);
  g.setAttribute('aK',new THREE.BufferAttribute(aK,1));
  g.setAttribute('aPh',new THREE.BufferAttribute(new Float32Array(n).fill(x),1));
  g.rotateY(rnd()*6);g.translate(x,y,z);kelpGeos.push(g);
}
export const kelp=new THREE.Mesh(mergeGeometries(kelpGeos),kelpMat);scene.add(kelp);   // 깊은 곳에서는 main.js가 숨긴다
export { snow };   // 물 위에서는 main.js가 숨긴다

// 호스: 예전에는 매 프레임 TubeGeometry로 새 메시를 만들고 지워서 GPU 버퍼가 프레임마다 다시 만들어졌다.
// 지금은 메시 하나를 두고 정점 값만 덮어쓴다.
const hoseMat=new THREE.MeshStandardMaterial({color:0x2a2d30,roughness:.6});
const HOSE_SEG=48,HOSE_RAD=8;
const hoseCurve=new THREE.CatmullRomCurve3([new V3(),new V3(0,1,0),new V3(0,2,0),new V3(0,3,0)]);
const hose=new THREE.Mesh(new THREE.TubeGeometry(hoseCurve,HOSE_SEG,.04,HOSE_RAD),hoseMat);
hose.frustumCulled=false;hose.visible=false;scene.add(hose);
export function updateHose(t,phase){
  hose.visible=false;
  if(phase==='island'||D.root.position.y>1.5)return;
  const top=HOSE_AT.clone();D.head.localToWorld(top);
  const anchor=new V3(PEND.x-.6,.05,PEND.z-.8);
  if(top.y<-30)anchor.set(top.x-.5,top.y+30,top.z-1.2);          // 깊은 곳에서는 위로 곧게 사라짐
  const m1=top.clone().lerp(anchor,.3).add(new V3(Math.sin(t*.7)*.5,0,-.6)),m2=top.clone().lerp(anchor,.7).add(new V3(Math.sin(t*.5+1)*.7,0,-.3));
  hoseCurve.points[0].copy(top);hoseCurve.points[1].copy(m1);hoseCurve.points[2].copy(m2);hoseCurve.points[3].copy(anchor);
  const tmp=new THREE.TubeGeometry(hoseCurve,HOSE_SEG,.04,HOSE_RAD),hg=hose.geometry;
  hg.attributes.position.array.set(tmp.attributes.position.array);hg.attributes.position.needsUpdate=true;
  hg.attributes.normal.array.set(tmp.attributes.normal.array);hg.attributes.normal.needsUpdate=true;
  tmp.dispose();hose.visible=true;
}
