/* =========================================================
   공유 발광 조명
   유물 halo(6개), 아귀 미끼, 해저 병은 원래 각자 PointLight를 가졌다(8개).
   three.js는 장면의 조명 수만큼 모든 재질의 픽셀 계산이 늘어나므로, 실제 조명은 1개만 두고
   매 프레임 가장 밝은 발광원 위치로 옮긴다. 발광원들은 깊이가 서로 떨어져 있어
   한 화면에 동시에 켜지는 경우가 거의 없다.

   GlowSource는 PointLight처럼 쓰는 자리표시자다(intensity, color, distance, decay).
   보이는(visible) 부모 아래에 있을 때만 후보가 된다.
   ========================================================= */
import * as THREE from 'three';
import { scene } from '../core.js';

const sources=[];
export class GlowSource extends THREE.Object3D{
  constructor(color,intensity=1,distance=0,decay=2){
    super();
    this.color=new THREE.Color(color);
    this.intensity=intensity;
    this.distance=distance;
    this.decay=decay;
    sources.push(this);
  }
}

const shared=new THREE.PointLight(0xffffff,0,5,1.5);
scene.add(shared);
const wp=new THREE.Vector3();

function shown(o){
  for(let p=o;p;p=p.parent)if(!p.visible)return false;
  return true;
}

// main.js 루프에서 유물 · 생물 · 병 갱신이 끝난 뒤 부른다
export function updateGlow(){
  let best=null;
  for(const s of sources){
    if(s.intensity<=0||!shown(s))continue;
    if(!best||s.intensity>best.intensity)best=s;
  }
  if(!best){shared.intensity=0;return;}
  best.getWorldPosition(wp);
  shared.position.copy(wp);
  shared.color.copy(best.color);
  shared.intensity=best.intensity;
  shared.distance=best.distance;
  shared.decay=best.decay;
}
