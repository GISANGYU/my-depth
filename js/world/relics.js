/* =========================================================
   200–1,000m 어스름 층: 절벽 벽과 가라앉은 작업 유물 6개
   유물 내용(제목 · 깊이 · 설명)은 js/data.js의 RELICS.
   모형마다 userData.anim(k,t)가 있다. k: 0(꺼짐)–1(카드 열림)
   ========================================================= */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, rnd, fbm } from '../utils.js';
import { scene } from '../core.js';
import { RELICS } from '../data.js';
import { mToY } from '../depth.js';
import { caustics } from './caustics.js';
import { UX, rock } from './island.js';
import { brass, brassDark } from './diver.js';
import { GlowSource } from './glow.js';

export const deepRock=caustics(new THREE.MeshStandardMaterial({color:0x3d4a52,roughness:.95}),'dr');
export let wall;   // 물 위에서는 main.js가 숨긴다
{ // 하강 기둥 뒤의 절벽 벽
  const g=new THREE.PlaneGeometry(46,140,92,280),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,(fbm(x*.12,y*.12,5)-.5)*7+(fbm(x*.6,y*.6,3)-.5)*1.2);}
  g.computeVertexNormals();wall=new THREE.Mesh(g,deepRock);wall.position.set(UX.x,-125,UX.z-7.5);wall.receiveShadow=true;scene.add(wall);
}

function std(c, o={}) {
  return new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
}

function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;}
function chest(){const g=new THREE.Group(),wood=std(0x6b4a2f,{roughness:.8});
  const body=new THREE.Mesh(new THREE.BoxGeometry(1,.55,.62),wood);body.position.y=.275;g.add(body);
  [-.38,.38].forEach(function(x) {const b=new THREE.Mesh(new THREE.BoxGeometry(.06,.57,.64),brassDark);b.position.set(x,.275,0);g.add(b);});
  const lidP=new THREE.Group();lidP.position.set(0,.55,-.31);g.add(lidP);
  const lid=new THREE.Mesh(new THREE.BoxGeometry(1,.14,.62),wood);lid.position.set(0,.07,.31);lidP.add(lid);
  const lock=new THREE.Mesh(new THREE.BoxGeometry(.1,.12,.03),brass);lock.position.set(0,.02,.63);lidP.add(lock);
  // CHROMA 로고: 사각형 안의 원 + 원이 복사되어 사각형 밖(왼쪽 위)으로 빠져나간다. 닫혀 있을 때는 숨긴다
  const logo=new THREE.Group();logo.position.set(0,.3,.05);g.add(logo);
  const lineM=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false});
  const S=.36,T=.012;
  [[0,S/2,S,T],[0,-S/2,S,T],[S/2,0,T,S],[-S/2,0,T,S]].forEach(function([x,y,w,h]) {const b=new THREE.Mesh(new THREE.BoxGeometry(w+T,h+T,T),lineM);b.position.set(x,y,0);logo.add(b);});
  const ringG=new THREE.TorusGeometry(S/2-T*.5,T*.55,8,48);
  logo.add(new THREE.Mesh(ringG,lineM));
  const copies=[0,1,2].map(function(i) {const m=new THREE.Mesh(ringG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));logo.add(m);return m;});
  const hue=new THREE.Color();
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={lidP,keep:[logo]};
  g.userData.anim=function(k, t) {lidP.rotation.x=-k*1.9;
    const v=Math.max(0,(k-.35)/.65);logo.visible=v>.01;logo.position.y=.3+v*.62;logo.scale.setScalar(.4+v*.6);lineM.opacity=v;
    copies.forEach(function(m, i) {const u=(t*.45+i/3)%1;m.position.set(-u*.3,u*.3,.004*(i+1));m.material.opacity=v*(1-u)*.9;
      hue.setHSL((t*.08+i*.18)%1,.85,.62);m.material.color.copy(hue).multiplyScalar(1.6);});};
  return g;}
function mirror(){const g=new THREE.Group();
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(.04,.055,.55,16),brass);handle.position.y=.27;g.add(handle);
  const head=new THREE.Group();head.position.y=.85;g.add(head);
  head.add(new THREE.Mesh(new THREE.TorusGeometry(.32,.055,16,48),brass));
  const glassM=new THREE.Mesh(new THREE.CircleGeometry(.3,48),new THREE.MeshStandardMaterial({color:0xcfe4ee,metalness:1,roughness:.04}));head.add(glassM);
  const cols=[0xffb547,0xff6b5a,0x5ff2e6,0x9b7bff,0x7bd67b,0xffc2d6],gems=cols.map(function(c, i) {const a=i/6*6.283;const m=new THREE.Mesh(new THREE.SphereGeometry(.05,16,12),std(c,{emissive:c,emissiveIntensity:.3}));m.position.set(Math.cos(a)*.36,Math.sin(a)*.36,.03);head.add(m);return m;});
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={head};
  g.userData.anim=function(k, t) {head.rotation.y=Math.sin(t*.6)*.25*(1-k);head.rotation.z=k*Math.sin(t*1.2)*.1;gems.forEach(function(m, i) {
    m.material.emissiveIntensity=.3+k*(2.5+Math.sin(t*3+i));
  });};
  return g;}
function vane(){const g=new THREE.Group();
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,1.5,10),brassDark);pole.position.y=.75;g.add(pole);
  const arrow=new THREE.Group();arrow.position.y=1.45;g.add(arrow);
  const shaft=new THREE.Mesh(new THREE.BoxGeometry(.9,.03,.03),brass);arrow.add(shaft);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.07,.18,12),brass);tip.rotation.z=-Math.PI/2;tip.position.x=.52;arrow.add(tip);
  const fin=new THREE.Mesh(new THREE.BoxGeometry(.02,.2,.22),brass);fin.position.x=-.43;arrow.add(fin);
  const umb=new THREE.Group();umb.position.set(.0,1.05,0);g.add(umb);
  const canopy=new THREE.Mesh(new THREE.ConeGeometry(.38,.2,20,1,true),std(0xff6b5a,{side:THREE.DoubleSide}));canopy.position.y=.1;umb.add(canopy);
  const hangG=new THREE.Group();hangG.position.set(.3,.65,0);g.add(hangG);
  const hang=new THREE.Mesh(new THREE.TorusGeometry(.18,.012,8,24,Math.PI),std(0xd8d8d8,{metalness:.8}));hang.rotation.z=Math.PI;hangG.add(hang);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.36,8),std(0xd8d8d8,{metalness:.8}));bar.rotation.z=Math.PI/2;bar.position.y=-.18*0;hangG.add(bar);
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={arrow,umb,hangG};
  g.userData.anim=function(k, t) {arrow.rotation.y=t*.25+k*t*2.5;canopy.scale.set(.35+k*.65,1,.35+k*.65);hangG.rotation.z=Math.sin(t*1.5)*.2;canopy.material.emissive.set(0xff6b5a);canopy.material.emissiveIntensity=k*.8;};
  return g;}
function arcade(){const g=new THREE.Group(),body=std(0xe0a43a,{roughness:.5});
  const cab=new THREE.Mesh(new THREE.BoxGeometry(.6,1.1,.5),body);cab.position.y=.55;g.add(cab);
  const tex=canvasTex(256,200,function(x, w, h) {x.fillStyle='#120a04';x.fillRect(0,0,w,h);x.fillStyle='#f2c14e';x.beginPath();x.arc(w/2,h/2,70,0,6.283);x.fill();
    x.fillStyle='#c0392b';[[-30,-20],[25,-25],[0,20],[35,25],[-35,22]].forEach(function([a,b]) {x.beginPath();x.arc(w/2+a,h/2+b,11,0,6.283);x.fill();});
    x.strokeStyle='#3a1a0a';x.lineWidth=7;x.beginPath();x.arc(w/2,h/2+5,32,.3,Math.PI-.3);x.stroke();x.fillStyle='#3a1a0a';x.fillRect(w/2-30,h/2-30,9,14);x.fillRect(w/2+21,h/2-30,9,14);});
  const scrM=new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.15,roughness:.3});
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.46,.36),scrM);scr.position.set(0,.82,.252);g.add(scr);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.6,.06,.22),std(0x7a2a1a));panel.position.set(0,.55,.33);panel.rotation.x=.3;g.add(panel);
  const stick=new THREE.Mesh(new THREE.SphereGeometry(.035,12,8),std(0xff3b3b));stick.position.set(-.12,.62,.36);g.add(stick);
  const pz=new THREE.Group();pz.position.y=1.14;g.add(pz);
  pz.add(new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.04,32),std(0xf2c14e)));
  for(let i=0;i<6;i++){const a=i/6*6.283,p=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.015,16),std(0xc0392b));p.position.set(Math.cos(a)*.17,.025,Math.sin(a)*.17);pz.add(p);}
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={pz,scr,keep:[scr]};
  g.userData.anim=function(k, t) {scrM.emissiveIntensity=.15+k*2.2;pz.rotation.y=t*(.2+k*2.5);pz.position.y=1.14+k*.15;};
  return g;}
function projector(){const g=new THREE.Group(),dark=std(0x22262c,{roughness:.8});
  const floor=new THREE.Mesh(new THREE.BoxGeometry(1.3,.03,.9),dark);floor.position.y=.015;g.add(floor);
  const wallTex=canvasTex(256,128,function(x, w, h) {const gr=x.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#5ff2e6');gr.addColorStop(.5,'#9b7bff');gr.addColorStop(1,'#ffb547');x.fillStyle=gr;x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=2;for(let i=0;i<14;i++){x.beginPath();x.moveTo(0,i*10);x.bezierCurveTo(w*.3,i*10+20,w*.6,i*10-20,w,i*10);x.stroke();}});
  const wm=new THREE.MeshStandardMaterial({color:0x2a2e34,emissive:0xffffff,emissiveMap:wallTex,emissiveIntensity:0,roughness:.9});
  const back=new THREE.Mesh(new THREE.BoxGeometry(1.3,.75,.03),wm);back.position.set(0,.39,-.45);g.add(back);
  [-1,1].forEach(function(s) {const w=new THREE.Mesh(new THREE.BoxGeometry(.03,.75,.9),wm);w.position.set(s*.65,.39,0);g.add(w);});
  const fm=new THREE.MeshStandardMaterial({color:0x22262c,emissive:0xffffff,emissiveMap:wallTex,emissiveIntensity:0});const fl=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.8),fm);fl.rotation.x=-Math.PI/2;fl.position.y=.035;g.add(fl);
  const proj=new THREE.Group();proj.position.set(0,.62,.38);g.add(proj);
  proj.add(new THREE.Mesh(new THREE.BoxGeometry(.2,.12,.22),std(0xdadada,{metalness:.4})));
  const lens=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.05,16),std(0x111111,{emissive:0xffffff,emissiveIntensity:0}));lens.rotation.x=Math.PI/2;lens.position.z=-.12;proj.add(lens);
  const bm=new THREE.MeshBasicMaterial({color:0xcff6ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const from=new V3(0,.62,.26),beams=[[0,.39,-.43],[-.63,.39,0],[.63,.39,0],[0,.04,-.05]].map(function(p) {const to=new V3(...p),L=from.distanceTo(to);
    const c=new THREE.Mesh(new THREE.ConeGeometry(.22,L,24,1,true),bm);c.position.copy(from).lerp(to,.5);c.quaternion.setFromUnitVectors(new V3(0,1,0),from.clone().sub(to).normalize());g.add(c);return c;});
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={back,keep:[back]};
  g.userData.anim=function(k, t) {wm.emissiveIntensity=fm.emissiveIntensity=k*(1.3+.2*Math.sin(t*2));lens.material.emissiveIntensity=k*4;bm.opacity=k*.12;wallTex.offset.x=t*.05;};
  return g;}
function megaphone(){const g=new THREE.Group();
  const mp=new THREE.Group();mp.position.set(-.1,.45,0);mp.rotation.z=.5;g.add(mp);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(.24,.6,32,1,true),std(0xe8e8e8,{side:THREE.DoubleSide,metalness:.3}));cone.rotation.z=Math.PI/2;cone.position.x=.3;mp.add(cone);
  const mouth=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.12,16),std(0x333333));mouth.rotation.z=Math.PI/2;mouth.position.x=-.05;mp.add(mouth);
  const handle=new THREE.Mesh(new THREE.BoxGeometry(.05,.18,.05),std(0x333333));handle.position.set(.08,-.12,0);mp.add(handle);
  const bow=new THREE.Group();bow.position.set(.3,.16,0);mp.add(bow);
  const rib=std(0xd42a3a,{emissive:0xd42a3a,emissiveIntensity:.1});
  [-1,1].forEach(function(s) {const l=new THREE.Mesh(new THREE.TorusGeometry(.07,.02,8,16),rib);l.position.x=s*.07;l.scale.y=.6;bow.add(l);const tail=new THREE.Mesh(new THREE.BoxGeometry(.03,.16,.01),rib);tail.position.set(s*.04,-.1,0);tail.rotation.z=s*.3;bow.add(tail);});
  const papers=[...Array(6)].map(function(_, i) {const p=new THREE.Mesh(new THREE.BoxGeometry(.42,.01,.3),std(0xf4efe2,{roughness:.9}));p.position.set(.45,.02+i*.014,.1);p.rotation.y=(rnd()-.5)*.3;g.add(p);p.userData.y=p.position.y;return p;});
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={mp,keep:papers};
  g.userData.anim=function(k, t) {mp.rotation.z=.5+k*.25*Math.sin(t*2);rib.emissiveIntensity=.1+k*1.2;papers.forEach(function(p, i) {if(i>2){p.position.y=p.userData.y+k*(.15+i*.08)+Math.sin(t*2+i)*.03*k;p.rotation.z=k*Math.sin(t*1.5+i)*.4;}});};
  return g;}
// 포트폴리오 사이트의 메인 오브젝트: 모서리가 둥근 빨간 큐브. 천천히 돌며 떠 있고, 마우스를 올리면 빠르게 한 바퀴 돈다
function cube(){const g=new THREE.Group();
  const m=std(0xe5312a,{roughness:.32,metalness:.05,emissive:0xe5312a,emissiveIntensity:.08});
  const c=new THREE.Mesh(new RoundedBoxGeometry(.62,.62,.62,5,.05),m);c.castShadow=true;c.position.y=.62;c.rotation.set(.45,.6,.2);g.add(c);
  let spin=1,spinFrom=0,wasHover=false,last=0,yaw=.6;
  g.userData.parts={keep:[c]};
  g.userData.anim=function(k,t){const dt=Math.min(.05,Math.max(0,t-last));last=t;
    const hov=!!g.userData.hover;if(hov&&!wasHover&&spin>=1){spin=0;}wasHover=hov;
    if(spin<1)spin=Math.min(1,spin+dt/.7);
    const e=1-Math.pow(1-spin,3);                                   // 빠르게 돌다 부드럽게 멈춤
    yaw+=dt*.35;c.rotation.y=yaw+e*Math.PI*2;c.rotation.x=.45+Math.sin(t*.5)*.08;
    c.position.y=.62+Math.sin(t*1.1)*.07+k*.12;m.emissiveIntensity=.08+k*.9;};
  return g;}
const MODELS={chest,mirror,vane,arcade,projector,megaphone,cube};
export const relicObjs=RELICS.map(function(r, i) {
  const y=mToY(r.m),x=UX.x+r.x,z=UX.z-2.4;
  const ledge=rock(1,deepRock);ledge.scale.set(1.7,.5,1.3);ledge.position.set(x,y-1.25,z);scene.add(ledge);
  const obj=MODELS[r.model]();obj.scale.setScalar(1.25);obj.position.set(x,y-1.0,z);obj.rotation.y=-r.x*.12;scene.add(obj);
  obj.userData.ledge=ledge;   // 받침 바위도 유물과 함께 숨긴다
  obj.userData.relic=i;obj.userData.k=0;obj.userData.target=0;
  const halo=new GlowSource(0xffc98a,0,5,1.5);halo.position.set(x,y+.2,z+1);scene.add(halo);obj.userData.halo=halo;
  return obj;});
