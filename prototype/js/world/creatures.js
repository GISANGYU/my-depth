/* =========================================================
   1,000m~ 심해: 감정 생물 5종 (스스로 빛나고, 비추면 드러남)
   이름과 문구는 js/data.js의 CREATURES. 이름표 DOM은 js/ui.js가 붙인다.
   모형마다 userData.anim(k,t)가 있다. k: 0(어두움)–1(손전등으로 비춤)
   ========================================================= */
import * as THREE from 'three';
import { V3 } from '../utils.js';
import { scene } from '../core.js';
import { CREATURES } from '../data.js';
import { mToY } from '../depth.js';
import { UX, rock } from './island.js';
import { deepRock } from './relics.js';
import { GlowSource } from './glow.js';
import { startCrash, updateCrash } from './anglerCrash.js';

function glowM(c, base=.25) {
  return new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:base,roughness:.4,transparent:true,opacity:.92});
}

function jelly(){const g=new THREE.Group(),bm=glowM(0xff6b5a,.35);bm.side=THREE.DoubleSide;
  const bell=new THREE.Mesh(new THREE.SphereGeometry(.7,32,16,0,Math.PI*2,0,Math.PI/2),bm);g.add(bell);
  const inner=new THREE.Mesh(new THREE.SphereGeometry(.42,24,12,0,Math.PI*2,0,Math.PI/2),glowM(0xffc0a8,.5));inner.position.y=-.05;g.add(inner);
  const tm=glowM(0x5ff2e6,.5),tents=[];
  for(let i=0;i<9;i++){const a=i/9*6.283,pts=[];for(let k=0;k<8;k++)pts.push(new V3(Math.cos(a)*.5*(1-k*.05),-k*.32,Math.sin(a)*.5*(1-k*.05)));
    const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.025,5),tm);g.add(t);tents.push(t);}
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={bell,keep:tents};
  g.userData.mats=[bm,tm];g.userData.anim=function(k, t) {const p=1+Math.sin(t*2.4)*.08;bell.scale.set(p,1/p,p);tents.forEach(function(x, i) {x.rotation.x=Math.sin(t*1.8+i)*.12;x.rotation.z=Math.cos(t*1.5+i)*.12;});bm.emissiveIntensity=(.35+k*1.1)*(.85+.15*Math.sin(t*23));};
  return g;}
function angler(){const g=new THREE.Group(),bm=new THREE.MeshStandardMaterial({color:0x2a3c55,roughness:.5,emissive:0x2a4a72,emissiveIntensity:.05});
  const b=new THREE.Mesh(new THREE.SphereGeometry(.8,32,20),bm);b.scale.set(1.25,1,.85);g.add(b);
  const tail=new THREE.Mesh(new THREE.ConeGeometry(.45,.7,4),bm);tail.rotation.z=Math.PI/2;tail.position.x=-1.25;g.add(tail);
  const jaw=new THREE.Mesh(new THREE.TorusGeometry(.42,.03,6,24,Math.PI),new THREE.MeshStandardMaterial({color:0xdfe6ee}));jaw.position.set(.85,-.12,.25);jaw.rotation.y=Math.PI/2.4;g.add(jaw);
  const stalk=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(.3,.75,0),new V3(.9,1.4,0),new V3(1.45,1.05,0)]),16,.025,6),bm);g.add(stalk);
  const lure=new THREE.Mesh(new THREE.SphereGeometry(.13,16,12),new THREE.MeshStandardMaterial({color:0xffb547,emissive:0xffb547,emissiveIntensity:5}));lure.position.set(1.45,1.0,0);g.add(lure);
  const pl=new GlowSource(0xffb547,3,3,1.5);pl.position.copy(lure.position);g.add(pl);
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={};
  g.userData.mats=[bm];g.userData.anim=function(k, t) {bm.emissiveIntensity=.05+k*.6;lure.material.emissiveIntensity=4+Math.sin(t*2)*1.2;g.rotation.z=Math.sin(t*.7)*.05;};
  return g;}
function crab(){const g=new THREE.Group();
  const pillar=rock(1,deepRock);pillar.scale.set(.9,1.4,.9);pillar.position.y=-1.2;g.add(pillar);
  const sm=glowM(0xd8d0c8,.12);sm.transparent=false;
  const sp=[];for(let i=0;i<=16;i++){const t=i/16;sp.push(new THREE.Vector2(Math.sin(t*Math.PI)*.32*(1-t*.5),t*.75));}
  const shell=new THREE.Mesh(new THREE.LatheGeometry(sp,24),sm);shell.rotation.z=-1.1;shell.position.set(-.1,.05,0);g.add(shell);
  const cm=glowM(0xff6b5a,.25);cm.transparent=false;
  const body=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),cm);body.position.set(.22,.02,0);g.add(body);
  [-1,1].forEach(function(s) {const cl2=new THREE.Mesh(new THREE.SphereGeometry(.11,12,8),cm);cl2.scale.set(1.3,.8,.8);cl2.position.set(.42,-.04,s*.14);g.add(cl2);
    const e=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color:0x111111}));e.position.set(.33,.2,s*.07);g.add(e);});
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={pillar};
  g.userData.mats=[sm,cm];g.userData.anim=function(k, t) {sm.emissiveIntensity=.12+k*1.4;cm.emissiveIntensity=.25+k*1.6;body.position.x=.22+Math.sin(t*1.3)*.03;};
  return g;}
function squid(){const g=new THREE.Group(),m=glowM(0x5ff2e6,.45);
  const mantle=new THREE.Mesh(new THREE.ConeGeometry(.32,1.3,24),m);mantle.position.y=.65;g.add(mantle);
  const fin=new THREE.Mesh(new THREE.ConeGeometry(.45,.35,3),m);fin.scale.z=.2;fin.position.y=1.15;g.add(fin);
  const tents=[];for(let i=0;i<8;i++){const pts=[];const a=i/8*6.283;for(let k=0;k<6;k++)pts.push(new V3(Math.cos(a)*.15+Math.sin(k+i)*.05,-k*.25,Math.sin(a)*.15));const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,.03,5),m);g.add(t);tents.push(t);}
  const far=new THREE.Group();far.position.set(5,2.5,-4);g.add(far);
  for(let i=0;i<5;i++){const s=new THREE.Mesh(new THREE.ConeGeometry(.12,.5,10),glowM(0x5ff2e6,1.2));s.position.set(i*.5,Math.sin(i)*.4,0);far.add(s);}
  g.rotation.z=-.5;
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={far,tents};
  g.userData.mats=[m];g.userData.anim=function(k, t) {g.position.y=g.userData.y0+Math.sin(t*.9)*.15;tents.forEach(function(x, i) {
  x.rotation.x=Math.sin(t*2+i)*.15;
});m.emissiveIntensity=.45+k*1.3;far.position.x=5+Math.sin(t*.3)*.5;};
  return g;}
function turtle(){const g=new THREE.Group(),sm=glowM(0x4f7a6a,.12);sm.transparent=false;
  const shell=new THREE.Mesh(new THREE.SphereGeometry(.9,32,16,0,Math.PI*2,0,Math.PI/2),sm);shell.scale.set(1.2,.6,1);g.add(shell);
  const skin=glowM(0x8fb8a8,.1);skin.transparent=false;
  const head=new THREE.Mesh(new THREE.SphereGeometry(.26,16,12),skin);head.position.set(1.2,.05,0);g.add(head);
  const fl=[[.6,.6],[.6,-.6],[-.6,.6],[-.6,-.6]].map(function([x,z]) {const f=new THREE.Mesh(new THREE.SphereGeometry(.28,12,8),skin);f.scale.set(1.3,.18,.6);f.position.set(x,-.05,z*1.1);g.add(f);return f;});
  const stones=[[0,.55,.0,.32],[.15,.88,.05,.26],[-.1,1.15,0,.21],[.05,1.36,.02,.15]].map(function([x,y,z,s]) {const r=rock(s,deepRock);r.position.set(x,y,z);g.add(r);return r;});
  // GLB 교체(tripoSwap.js)가 쓰는 부품 참조
  g.userData.parts={fl};
  g.userData.mats=[sm,skin];g.userData.anim=function(k, t) {fl.forEach(function(f, i) {
  f.rotation.x=Math.sin(t*1.2+i)*.3;
});sm.emissiveIntensity=.12+k*1.3;skin.emissiveIntensity=.1+k*1.2;};
  return g;}
const MODELS={jelly,angler,crab,squid,turtle};
export const creatObjs=CREATURES.map(function(c) {
  const g=MODELS[c.model]();const y=mToY(c.m);g.position.set(UX.x+c.x,y,UX.z-1.2);g.userData.y0=y;scene.add(g);
  g.userData.k=0;return g;});

/* ---------- 클릭 반응 ----------
   누르면 마우스 반대쪽으로 통 튕겨 나갔다 돌아오며 두 번 통통 튀고, 몸이 좌우로 팅글팅글 흔들리며 말랑하게 눌렸다 늘어난다.
   초롱아귀는 화면으로 돌진한다(anglerCrash.js).
   위치 · 기울기는 매 프레임 '이번 값 - 지난 값'만 더해서 anim이 정하는 움직임과 섞인다.
   u.pokeTarget: 움직일 부품(소라게는 기둥이 아닌 게만). 없으면 생물 전체 */
const POKE_T=1.2;
// away: 마우스가 생물의 오른쪽이면 -1(왼쪽으로 튕김), 왼쪽이면 +1
export function pokeCreature(g,away=1){const u=g.userData;if(CREATURES[creatObjs.indexOf(g)].model==='angler'){startCrash(g);return;}   // 아귀는 화면으로 돌진
  if(u.pokeT!==undefined&&u.pokeT<1)return;const tg=u.pokeTarget||g;u.pokeT=0;u.pokeDir=away;u.pokeS=tg.scale.clone();}
export function updatePoke(dt){
  updateCrash(dt);
  creatObjs.forEach(function(g,i){const u=g.userData;if(u.pokeT===undefined||u.pokeT>=1)return;
    const absY=CREATURES[i].model==='squid';   // 오징어는 anim이 매 프레임 y를 새로 정한다 → 튀는 높이를 통째로 더한다
    u.pokeT=Math.min(1,u.pokeT+dt/POKE_T);const p=u.pokeT,tg=u.pokeTarget||g,small=!!u.pokeTarget,f=small?.4:1;
    const hop=Math.abs(Math.sin(p*Math.PI*2))*(p<.5?1:.4)*.32*f;                        // 통, 통
    const push=u.pokeDir*Math.sin(Math.min(1,p*1.6)*Math.PI)*.42*f;                      // 마우스 반대쪽으로 튕겼다 제자리
    const wob=Math.sin(p*Math.PI*7)*Math.pow(1-p,1.4)*.32;                               // 팅글팅글 좌우 흔들림
    const sq=Math.sin(p*Math.PI*4)*.16*(1-p);                                             // 눌렸다 늘어남
    tg.position.y+=absY?hop:hop-(u.pokeHop||0);tg.position.x+=push-(u.pokePush||0);tg.rotation.z+=wob-(u.pokeWob||0);
    u.pokeHop=hop;u.pokePush=push;u.pokeWob=wob;
    tg.scale.set(u.pokeS.x*(1-sq*.5),u.pokeS.y*(1+sq),u.pokeS.z*(1-sq*.5));
    if(p>=1){if(!absY)tg.position.y-=u.pokeHop;tg.position.x-=u.pokePush;tg.rotation.z-=u.pokeWob;u.pokeHop=u.pokePush=u.pokeWob=0;tg.scale.copy(u.pokeS);}
  });
}
