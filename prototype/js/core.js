/* =========================================================
   렌더러 · 장면 · 카메라 · 후처리
   ========================================================= */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Q } from './config.js';

export const canvas=document.getElementById('gl');
export const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:[...Q.keys()].length>0});
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));   // 1.75 → 1.5: 고해상도 화면에서 픽셀 수 약 27% 감소
// 후처리(bloom 등)가 render를 여러 번 부르므로 draw call 집계는 main.js가 프레임마다 직접 초기화한다
renderer.info.autoReset=false;
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=.42;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
export const scene=new THREE.Scene();
export const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,20000);
export const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
// NaN · 무한대 픽셀 막기: 한 픽셀이라도 NaN이면 bloom 흐림을 거치며 검은 사각형으로 번져 번쩍인다(GPU에서만 보임)
composer.addPass(new ShaderPass({uniforms:{tDiffuse:{value:null}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);
    if(any(notEqual(c,c))||any(greaterThan(abs(c),vec4(6e4))))c=vec4(0.,0.,0.,1.);gl_FragColor=min(c,vec4(64.));}`}));
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.3,.4,3.);
if(!Q.has('nobloom'))composer.addPass(bloom);   // ?nobloom: 번쩍임 원인 확인용
composer.addPass(new OutputPass());
addEventListener('resize',function() {renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});

// InstancedMesh 행렬 계산에 돌려 쓰는 빈 객체 (풍덩 · 기포 · 물고기)
export const dm=new THREE.Object3D();
