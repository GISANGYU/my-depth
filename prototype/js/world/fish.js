/* =========================================================
   0–200m 물고기 떼
   fishA: 은빛 물고기 320마리 · fishB: 주황 물고기 6마리(툴팁 대상, js/data.js의 FISH_LABELS 순서)
   ========================================================= */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, C, cl, rnd } from '../utils.js';
import { scene, dm } from '../core.js';
import { D } from './diver.js';

function fishGeometry(){
  const prof=[];for(let i=0;i<=18;i++){const t=i/18;const r=Math.pow(Math.sin(Math.PI*Math.pow(t,.85)),.9)*.19*(1-.55*(1-t));prof.push(new THREE.Vector2(Math.max(r,.001),(t-.35)*1.6));}
  const body=new THREE.LatheGeometry(prof,16);body.rotateX(Math.PI/2);body.scale(.5,1.12,1);
  const tail=new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(-.3,.2),new THREE.Vector2(-.22,0),new THREE.Vector2(-.3,-.2)]));
  tail.rotateY(-Math.PI/2);tail.translate(0,0,-.5);
  const dorsal=new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(-.18,.12),new THREE.Vector2(-.25,0)]));
  dorsal.rotateY(-Math.PI/2);dorsal.translate(0,.12,.1);
  return mergeGeometries([body,tail,dorsal].map(function(g) {
    g.deleteAttribute('uv');

    if (g.index) {
      return g.toNonIndexed();
    } else {
      return g;
    }
  }));
}
export const FU={uTime:{value:0}};
function fishMaterial(back,belly){
  // 작은 물고기라 반사 · 환경광 계산을 줄인 단순 재질
  const m=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide});
  m.onBeforeCompile=function(sh) {sh.uniforms.uTime=FU.uTime;sh.uniforms.uBack={value:C(back)};sh.uniforms.uBelly={value:C(belly)};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;varying float vLy;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float ph=float(gl_InstanceID)*1.73;float tail=clamp(-position.z*.9+.25,0.,1.4);
        transformed.x+=sin(uTime*11.+ph-position.z*3.2)*.09*tail*tail;vLy=position.y;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBack,uBelly;varying float vLy;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=mix(uBelly,uBack,smoothstep(-.02,.09,vLy));`);};
  m.customProgramCacheKey=function() {
    return 'fish'+back;
  };return m;
}
function school(n,back,belly,size,radius){
  const mesh=new THREE.InstancedMesh(fishGeometry(),fishMaterial(back,belly),n);mesh.frustumCulled=false;scene.add(mesh);
  const st=[...Array(n)].map(function() {
    return ({
      a:rnd()*6.283,
      sp:.22+rnd()*.14,
      r:radius[0]+rnd()*(radius[1]-radius[0]),
      h:(rnd()-.5)*3.4,
      s:size*(.8+rnd()*.4),
      p:new V3(),
      v:new V3(),
      init:false
    });
  });
  return{mesh,st};
}
export const fishA=school(320,'#3f5f7c','#e8f0f4',.17,[2.4,7]);   // 작게: 멀리서 떼로 보이게
export const fishB=school(6,'#ff7a3d','#ffd6a8',.34,[3,5.5]);
// 물고기 떼가 도는 중심. js/main.js가 잠수부 깊이를 따라 옮긴다
export const schoolC=new V3(0,-40,0);
const tgt=new V3(),tmp=new V3();
// cursor: 마우스가 가리키는 3D 지점(없으면 null). 물고기가 피해 간다
export function updateSchool(f,dt,t,init,cursor){
  f.st.forEach(function(s, i) {
    const a=s.a+t*s.sp,r=s.r+Math.sin(t*.5+s.a*3)*.7;
    tgt.set(schoolC.x+Math.cos(a)*r,schoolC.y+s.h+Math.sin(a*2+t)*.5,schoolC.z+Math.sin(a)*r*.45);
    if(!s.init||init){s.p.copy(tgt);s.v.set(-Math.sin(a),0,Math.cos(a));s.init=true;}
    tmp.copy(tgt).sub(s.p).multiplyScalar(1.7);s.v.lerp(tmp,cl(dt*2.4));
    tmp.copy(s.p).sub(D.root.position);{const L=tmp.length();if(L<1.8)s.v.addScaledVector(tmp.normalize(),(1.8-L)*10*dt);}
    if(cursor){tmp.copy(s.p).sub(cursor);const L=tmp.length();if(L<1.6)s.v.addScaledVector(tmp.normalize(),(1.6-L)*7*dt);}   // 마우스 둘레 1.6m 안의 물고기만 살짝 비켜 간다
    s.p.addScaledVector(s.v,dt);
    dm.position.copy(s.p);tmp.copy(s.p).add(s.v);dm.lookAt(tmp);dm.scale.setScalar(s.s);dm.updateMatrix();f.mesh.setMatrixAt(i,dm.matrix);
  });
  f.mesh.instanceMatrix.needsUpdate=true;dm.quaternion.identity();dm.scale.setScalar(1);
}
