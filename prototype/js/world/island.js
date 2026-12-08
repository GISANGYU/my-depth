/* =========================================================
   섬: 노이즈 지형 · 바위 · 야자수 · 덤불 · 부두
   장면 전체의 기준 위치(ISLE, PEND, UX …)도 여기서 정한다.
   ========================================================= */
import * as THREE from 'three';
import { V3, lerp, cl, ss, rnd, fbm } from '../utils.js';
import { scene } from '../core.js';
import { caustics } from './caustics.js';

/* 기준 위치
   ISLE: 섬 중심 · DIR: 부두가 뻗은 방향 · SIDE: DIR의 옆 방향
   SPOT: 부두 시작점 · PEND: 잠수부가 물에 떨어지는 지점 · UX: 물속 하강 기둥(잠수부가 내려가는 축) */
export const ISLE=new V3(-4,0,-6);
export const DIR=new V3(1,0,.55).normalize(),SIDE=new V3(-DIR.z,0,DIR.x);
export const SPOT=ISLE.clone().addScaledVector(DIR,2.3);
export const PEND=SPOT.clone().addScaledVector(DIR,5.4);PEND.y=-1.6;
export const UX=PEND.clone().addScaledVector(DIR,11);            // 물속 하강 기둥

/* 섬 묶음 (main.js의 "구역 컬링"이 켜고 끈다)
   isleTop: 물 위에만 있는 것(야자수 · 덤불). 카메라가 물속이면 숨긴다
   isleBase: 지형 · 바위 · 부두. 물속 얕은 곳에서는 보이므로 깊이 300m 아래에서만 숨긴다 */
export const isleTop=new THREE.Group(),isleBase=new THREE.Group();
// 절차적 부품 참조: Tripo 섬 세트로 바꿀 때(tripoSwap.js) 숨기거나 낮춘다
export const isleProc={terrain:null,rocks:[],bushes:[],dock:[]};
scene.add(isleTop,isleBase);

function shoreR(th) {
  return 3.3+.55*Math.sin(th*3+1.3)+.35*Math.sin(th*5+.4)+.2*Math.sin(th*9+2.);
}

export function islandH(x,z){
  const dx=x-ISLE.x,dz=z-ISLE.z,r=Math.hypot(dx,dz),d=r-shoreR(Math.atan2(dz,dx));
  if(d<0){const k=-d;return .2+Math.min(k*.32,.3)+ss(.6,3.,k)*(1.3+fbm(x*.45,z*.45)*1.6)+fbm(x*2.2,z*2.2,3)*.1*Math.min(1,k);}
  let h=.2-d*1.5-d*d*.6+fbm(x*.3,z*.3)*3.2*Math.min(1,d*.25)+fbm(x*1.4,z*1.4,3)*.5;
  if(r>12.5)h-=(r-12.5)*70;                                   // 섬은 해저 절벽으로 끝남
  return Math.max(-420,h);
}
{
  const SZ=34,g=new THREE.PlaneGeometry(SZ,SZ,300,300);g.rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i)+ISLE.x,z=p.getZ(i)+ISLE.z;p.setY(i,islandH(x,z));}
  g.computeVertexNormals();
  const n=g.attributes.normal,col=new Float32Array(p.count*3),c=new THREE.Color(),c2=new THREE.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+ISLE.x,z=p.getZ(i)+ISLE.z,y=p.getY(i),ny=n.getY(i),v=fbm(x*1.7,z*1.7,3);
    if(y>1.05&&ny>.8)c.set('#6f8a3c').lerp(c2.set('#4f6b2c'),v);
    else if(y>.32)c.set('#ead2a0').lerp(c2.set('#d8b981'),v);
    else if(y>-.15)c.set('#b99868').lerp(c2.set('#a5845a'),v);
    else if(ny<.55)c.set('#6d6a62').lerp(c2.set('#4c4a46'),v);
    else c.set('#c7b089').lerp(c2.set('#9f8c6c'),v);
    if(y<-.15){c.lerp(c2.set('#4f6670'),cl(-y/12)*.7);c.multiplyScalar(lerp(.85,.45,cl(-y/40)));}
    col.set([c.r,c.g,c.b],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const terrain=new THREE.Mesh(g,caustics(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0}),'t'));
  terrain.position.set(ISLE.x,0,ISLE.z);terrain.receiveShadow=true;terrain.castShadow=true;isleBase.add(terrain);isleProc.terrain=terrain;
}
const rockMat=caustics(new THREE.MeshStandardMaterial({color:0x7a746a,roughness:.9}),'r');
export function rock(s,mat=rockMat){const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position,o=rnd()*50;
  for(let i=0;i<p.count;i++){const v=new V3().fromBufferAttribute(p,i);v.multiplyScalar(1+(fbm(v.x*1.6+o,v.y*1.6+v.z*1.3,4)-.5)*.55);p.setXYZ(i,v.x,v.y*.75,v.z);}
  g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.scale.setScalar(s);m.castShadow=m.receiveShadow=true;return m;}
function placeOn(m,x,z,sink=.3){m.position.set(x,islandH(x,z)-sink*m.scale.y,z);m.rotation.y=rnd()*6;isleBase.add(m);return m;}
[[1.6,.9,.55],[-2.2,1.2,.45],[2.4,-1.4,.4],[-.6,-2.6,.35],[3.1,.3,.3],[-3.1,-.6,.5],[.9,2.9,.32]].forEach(function([dx,dz,s]) {
  isleProc.rocks.push(placeOn(rock(s),ISLE.x+dx,ISLE.z+dz));
});
for(let i=0;i<46;i++){const a=rnd()*6.283,r=5+rnd()*10;const x=ISLE.x+Math.cos(a)*r,z=ISLE.z+Math.sin(a)*r;
  if(islandH(x,z)<-1&&Math.hypot(x-UX.x,z-UX.z)>6&&Math.hypot(x-PEND.x,z-PEND.z)>4)placeOn(rock(.6+rnd()*2.2),x,z,.4);}

function frondTex(){const cv=document.createElement('canvas');cv.width=512;cv.height=128;const x=cv.getContext('2d');
  x.strokeStyle='#fff';x.lineCap='round';x.lineWidth=5;x.beginPath();x.moveTo(4,64);x.lineTo(508,64);x.stroke();
  for(let i=0;i<46;i++){const px=14+i*10.6,len=(1-Math.pow(i/46,1.6))*56+6;x.lineWidth=5.5;
    [-1,1].forEach(function(s) {x.beginPath();x.moveTo(px,64);x.quadraticCurveTo(px+14,64+s*len*.5,px+26,64+s*len);x.stroke();});}
  const t=new THREE.CanvasTexture(cv);t.anisotropy=4;return t;}
const FROND=frondTex();
function palm(h,lean,rot){
  const g=new THREE.Group(),trunkM=new THREE.MeshStandardMaterial({color:0x6b4f37,roughness:.95});
  const pts=[];for(let i=0;i<=10;i++){const t=i/10;pts.push(new V3(Math.sin(t*1.4)*lean,t*h,Math.sin(t*2.)*lean*.15));}
  const curve=new THREE.CatmullRomCurve3(pts);
  for(let i=0;i<14;i++){const t0=i/14,t1=(i+1)/14,a=curve.getPoint(t0),b=curve.getPoint(t1),len=a.distanceTo(b);
    const seg=new THREE.Mesh(new THREE.CylinderGeometry(lerp(.13,.075,t1),lerp(.15,.085,t0),len*1.02,10),trunkM);
    seg.position.copy(a).lerp(b,.5);seg.quaternion.setFromUnitVectors(new V3(0,1,0),b.clone().sub(a).normalize());seg.castShadow=true;g.add(seg);}
  const crown=new THREE.Group();crown.position.copy(curve.getPoint(1));g.add(crown);
  const fm=new THREE.MeshStandardMaterial({color:0x4d7a34,map:FROND,alphaTest:.45,side:THREE.DoubleSide,roughness:.8});
  for(let i=0;i<9;i++){
    const L=1.7+rnd()*.6,pg=new THREE.PlaneGeometry(L,.55,16,2),pp=pg.attributes.position;
    for(let k=0;k<pp.count;k++){const x=pp.getX(k)+L/2,y=pp.getY(k);pp.setXYZ(k,x,-x*x*.3+Math.abs(y)*.35,y);}
    pg.computeVertexNormals();const f=new THREE.Mesh(pg,fm);f.castShadow=true;
    const arm=new THREE.Group();arm.rotation.y=i/9*6.283+rnd()*.3;arm.rotation.z=.35+rnd()*.25;arm.add(f);crown.add(arm);}
  for(let i=0;i<4;i++){const c=new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),new THREE.MeshStandardMaterial({color:0x5a3b1e,roughness:.6}));c.position.set(Math.cos(i*1.6)*.12,-.1,Math.sin(i*1.6)*.12);crown.add(c);}
  g.rotation.y=rot;g.userData.crown=crown;return g;
}
export const palms=[[-.9,-.5,3.1,.9,0],[.4,-1.4,2.5,.6,2.2],[-1.8,.6,2.1,-.5,4.]].map(function([dx,dz,h,l,r]) {const p=palm(h,l,r);p.position.set(ISLE.x+dx,islandH(ISLE.x+dx,ISLE.z+dz)-.05,ISLE.z+dz);isleTop.add(p);return p;});
{const bm=new THREE.MeshStandardMaterial({color:0x3f6a2c,roughness:.85});
 [[-.2,.4],[1.,-.6],[-1.3,-1.4],[.6,1.2]].forEach(function([dx,dz]) {for(let k=0;k<4;k++){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(.16+rnd()*.1,2),bm);const x=ISLE.x+dx+(rnd()-.5)*.5,z=ISLE.z+dz+(rnd()-.5)*.5;b.position.set(x,islandH(x,z)+.1,z);b.scale.y=.7;b.castShadow=true;isleTop.add(b);isleProc.bushes.push(b);}});}
{
  const wood=[0x8a6242,0x7a5538,0x95694a].map(function(c) {
    return new THREE.MeshStandardMaterial({color:c,roughness:.85});
  });
  const yaw=-Math.atan2(DIR.z,DIR.x);
  for(let i=0;i<11;i++){const pl=new THREE.Mesh(new THREE.BoxGeometry(.2,.06,1.1),wood[i%3]);
    pl.position.copy(SPOT).addScaledVector(DIR,i*.24);pl.position.y=.86+(rnd()-.5)*.01;pl.rotation.y=yaw;pl.rotation.x=(rnd()-.5)*.03;pl.castShadow=pl.receiveShadow=true;isleBase.add(pl);isleProc.dock.push(pl);}
  [-1,1].forEach(function(s) {const b=new THREE.Mesh(new THREE.BoxGeometry(2.7,.08,.08),wood[1]);b.position.copy(SPOT).addScaledVector(DIR,1.2).addScaledVector(SIDE,s*.45);b.position.y=.79;b.rotation.y=yaw;isleBase.add(b);isleProc.dock.push(b);
    [0,1.25,2.5].forEach(function(t) {const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,2.4,10),wood[2]);post.position.copy(SPOT).addScaledVector(DIR,t).addScaledVector(SIDE,s*.5);post.position.y=-.2;post.castShadow=true;isleBase.add(post);isleProc.dock.push(post);});});
}
