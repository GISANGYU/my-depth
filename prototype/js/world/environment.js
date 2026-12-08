/* =========================================================
   하늘(대기 산란) · 환경맵 · 조명 · 안개
   물 위/물속 전환 때 값은 js/main.js의 "물 위 / 물속" 구역에서 바꾼다.
   ========================================================= */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { V3 } from '../utils.js';
import { renderer, scene } from '../core.js';

export const SUN=new V3(-.36,.04,-1).normalize();
export const sky=new Sky();sky.scale.setScalar(10000);
const su=sky.material.uniforms;su.turbidity.value=12;su.rayleigh.value=4;su.mieCoefficient.value=.0025;su.mieDirectionalG.value=.78;su.sunPosition.value.copy(SUN);
const pmrem=new THREE.PMREMGenerator(renderer);
const envScene=new THREE.Scene();envScene.add(sky);
export const ENV_SKY=pmrem.fromScene(envScene).texture;
scene.add(sky);
const uwScene=new THREE.Scene();
uwScene.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,
  vertexShader:`varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vD;void main(){float h=vD.y;vec3 c=mix(vec3(.02,.12,.22),vec3(.25,.75,.95),smoothstep(-.2,.9,h));c+=vec3(.9,1.,1.)*pow(max(h,0.),8.)*1.5;gl_FragColor=vec4(c,1.);}`})));
export const ENV_UW=pmrem.fromScene(uwScene).texture;
scene.environment=ENV_SKY;

export const hemi=new THREE.HemisphereLight(0xffd3b0,0x2a4a66,.6);scene.add(hemi);
export const sunL=new THREE.DirectionalLight(0xffb27a,3.2);
sunL.position.set(-14,9,-30);sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);
Object.assign(sunL.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:80});sunL.shadow.bias=-.0004;sunL.shadow.normalBias=.03;
scene.add(sunL);sunL.target.position.set(-2,0,-5);scene.add(sunL.target);
export const fill=new THREE.DirectionalLight(0x8fb8ff,.5);fill.position.set(8,6,12);scene.add(fill);
scene.fog=new THREE.FogExp2(0xe8a07e,.0016);
