/* =========================================================
   4,000m 해저: 모래 바닥 · 발광 줄기 · 편지가 든 병
   ========================================================= */
import * as THREE from 'three';
import { ss, rnd, fbm } from '../utils.js';
import { scene } from '../core.js';
import { mToY } from '../depth.js';
import { UX } from './island.js';
import { FEET } from './diver.js';
import { GlowSource } from './glow.js';
import { glassLike } from './glass.js';

export const FLOOR_Y=mToY(4000)-FEET;
// 바닥 · 줄기 묶음. 해저 근처가 아니면 main.js가 숨긴다
export const floorG=new THREE.Group();scene.add(floorG);
{
  const g=new THREE.PlaneGeometry(70,70,180,180);g.rotateX(-Math.PI/2);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);
    p.setY(i,Math.sin(x*1.6+fbm(x*.3,z*.3)*4)*.05+(fbm(x*.15,z*.15)-.5)*3*ss(3,14,r)+ss(10,30,r)*fbm(x*.08,z*.08)*6);}
  g.computeVertexNormals();
  const floor=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x8d7c62,roughness:1}));floor.position.set(UX.x,FLOOR_Y,UX.z);floor.receiveShadow=true;floorG.add(floor);
}
// 발광 줄기 40개: 줄기 1개 + 끝 구슬 1개의 InstancedMesh로 그린다(원래 메시 80개 = draw call 80).
// rnd() 호출 순서는 바꾸지 말 것(배치가 달라진다).
const STALK_N=40,stalkCol=[],dmS=new THREE.Object3D();
const stemGeo=new THREE.CylinderGeometry(.008,.014,1,6);
const stems=new THREE.InstancedMesh(stemGeo,new THREE.MeshStandardMaterial({color:0x2a3a44}),STALK_N);
// 끝 구슬은 스스로 빛나므로 조명 계산 없는 MeshBasicMaterial. 색을 1보다 크게 줘서 bloom이 걸리게 한다
const tips=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshBasicMaterial({color:0xffffff}),STALK_N);
for(let i=0;i<STALK_N;i++){
  const a=rnd()*6.283,r=1.5+rnd()*7,x=UX.x+Math.cos(a)*r,h=(.3+rnd()*.9)*.5;   // 키 절반: 크면 다른 소품을 가린다
  let z=UX.z+Math.sin(a)*r-1;
  if(z-UX.z>1.2&&Math.abs(x-UX.x)<4.5)z=UX.z-(z-UX.z)-2;   // 카메라와 잠수부 사이는 비운다 (뒤쪽으로 옮김)
  let col;

  if (rnd()<.5) {
    col = 0x5ff2e6;
  } else {
    col = 0xff6b5a;
  }

  dmS.position.set(x,FLOOR_Y+h/2,z);dmS.scale.set(1,h,1);dmS.updateMatrix();stems.setMatrixAt(i,dmS.matrix);
  const tr=(.05+rnd()*.03)*.5;
  dmS.position.set(x,FLOOR_Y+h,z);dmS.scale.setScalar(tr);dmS.updateMatrix();tips.setMatrixAt(i,dmS.matrix);
  stalkCol.push(new THREE.Color(col));
}
const tc=new THREE.Color();
export function updateStalks(t){
  for(let i=0;i<STALK_N;i++){tc.copy(stalkCol[i]).multiplyScalar(2.2+Math.sin(t*1.5+i)*.8);tips.setColorAt(i,tc);}
  tips.instanceColor.needsUpdate=true;
}
updateStalks(0);
floorG.add(stems,tips);
// 병
export const bottle=new THREE.Group();
{
  const pr=[[0,0],[.22,0],[.26,.05],[.27,.6],[.24,.72],[.12,.82],[.085,.9],[.085,1.08],[.1,1.1],[.1,1.13],[0,1.13]].map(function([r,y]) {
    return new THREE.Vector2(r,y);
  });
  const glass=new THREE.Mesh(new THREE.LatheGeometry(pr,40),glassLike(0xbff3ea,.38));
  bottle.add(glass);
  const paper=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.5,24),new THREE.MeshStandardMaterial({color:0xf2deb0,emissive:0xffb547,emissiveIntensity:1.6}));paper.position.y=.35;bottle.add(paper);
  const ribbon=new THREE.Mesh(new THREE.TorusGeometry(.115,.012,8,24),new THREE.MeshStandardMaterial({color:0xd42a3a}));ribbon.rotation.x=Math.PI/2;ribbon.position.y=.36;bottle.add(ribbon);
  const cork=new THREE.Mesh(new THREE.CylinderGeometry(.09,.075,.16,20),new THREE.MeshStandardMaterial({color:0x9a6a3a,roughness:.9}));cork.position.y=1.13;bottle.add(cork);
  const bl=new GlowSource(0xffb547,6,4.5,1.6);bl.position.y=.4;bottle.add(bl);
  bottle.userData={paper,cork,bl,k:0,target:0};
  bottle.position.set(UX.x+1.1,FLOOR_Y+.12,UX.z+.6);bottle.rotation.set(0,.4,1.25);scene.add(bottle);
}
