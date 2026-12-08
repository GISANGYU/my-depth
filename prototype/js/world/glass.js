/* =========================================================
   가짜 유리 재질
   MeshPhysicalMaterial의 transmission(투과)은 화면에 하나라도 보이면 three.js가
   장면 전체를 별도 텍스처에 한 번 더 그린다. 기포가 항상 화면에 있어서 이 비용이 매 프레임 들었다.
   여기서는 투과 대신 반투명 + 가장자리(fresnel)만 진하게 하는 방식으로 유리처럼 보이게 한다.
   쓰는 곳: 헬멧 앞유리, 해저 병, 기포, 입수 물방울
   ========================================================= */
import * as THREE from 'three';

export function glassLike(color, opacity=.25, opts={}) {
  const m=new THREE.MeshPhysicalMaterial({
    color, metalness:0, roughness:.04, clearcoat:1, clearcoatRoughness:.03,
    envMapIntensity:1.6, transparent:true, opacity, depthWrite:false, ...opts,
  });
  const edge=opts.edge ?? .75;   // 가장자리에서 더해지는 불투명도
  m.onBeforeCompile=function(sh) {
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',
      `#include <opaque_fragment>
      float frGlass=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      gl_FragColor.a=mix(gl_FragColor.a,1.,frGlass*${edge.toFixed(3)});`);
  };
  m.customProgramCacheKey=function() {
    return 'glassLike'+edge;
  };
  return m;
}
