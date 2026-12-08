/* =========================================================
   입력: 마우스 위치 · 3D 클릭 판정
   스크롤은 js/main.js가 매 프레임 scrollY로 직접 읽는다.
   ========================================================= */
import * as THREE from 'three';
import { Q } from './config.js';
import { canvas, camera } from './core.js';
import { relicObjs } from './world/relics.js';
import { bottle } from './world/seafloor.js';
import { creatObjs, pokeCreature } from './world/creatures.js';
import { openCard, openLetter } from './ui.js';

// mouse: 화면 정규 좌표(-1–1) · pointer.x/y: 픽셀 좌표 · pointer.inside: 마우스가 창 안에 있는지
export const mouse=new THREE.Vector2(0,0);
export const pointer={inside:false,x:0,y:0};
addEventListener('pointermove',function(e) {mouse.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);pointer.inside=true;pointer.x=e.clientX;pointer.y=e.clientY;});
document.addEventListener('pointerleave',function() {
  pointer.inside=false;
});
if(Q.has('aim')){const [ax,ay]=Q.get('aim').split(',').map(Number);mouse.set(ax,ay);pointer.inside=true;pointer.x=(ax+1)/2*innerWidth;pointer.y=(1-ay)/2*innerHeight;}

/* ---------- 3D 클릭: 유물 · 병 · 감정 생물 (생물은 마우스 반대쪽으로 튕긴다) ----------
   2D UI 위를 누른 클릭은 무시한다. UI 요소에 pointer-events를 켜면 그 아래 3D는 클릭되지 않는다. */
export const ray=new THREE.Raycaster();
const clickables=[...relicObjs,bottle,...creatObjs];
export function pick(){ray.setFromCamera(mouse,camera);const h=ray.intersectObjects(clickables,true);if(!h.length||h[0].distance>16)return null;let o=h[0].object;while(o&&!clickables.includes(o))o=o.parent;return o;}
addEventListener('click',function(e) {if(e.target!==canvas&&e.target!==document.body&&e.target!==document.documentElement)return;const o=pick();if(!o)return;
  if(o===bottle)openLetter();else if(creatObjs.includes(o)){const sp=o.position.clone().project(camera);pokeCreature(o,mouse.x>sp.x?-1:1);}else openCard(o.userData.relic);});
