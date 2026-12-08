/* =========================================================
   풍덩: 물방울 · 물기둥 왕관 · 거품 고리
   updateSplash(tau): tau = 입수 순간부터 지난 시간(초)
   ========================================================= */
import * as THREE from 'three';
import { cl, rnd } from '../utils.js';
import { scene, dm } from '../core.js';
import { PEND } from './island.js';
import { glassLike } from './glass.js';

const NDROP=140,drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),glassLike(0xffffff,.55),NDROP);
drops.frustumCulled=false;scene.add(drops);
const dropSeed=[...Array(NDROP)].map(function() {const a=rnd()*6.283,r=.4+rnd()*2.6;return{vx:Math.cos(a)*r,vz:Math.sin(a)*r,vy:2.5+rnd()*6.5,s:.025+rnd()*.06};});
const crownMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uA:{value:0},uT:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float uA,uT;varying vec2 vUv;
  float h(float x){return fract(sin(x*91.7)*437.5);}
  float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
  void main(){float edge=.55+.45*n(vUv.x*38.)+.15*n(vUv.x*90.+uT*3.);
    float a=smoothstep(edge,edge-.25,vUv.y)*(.35+.65*n(vUv.x*60.+vUv.y*8.))*uA;
    gl_FragColor=vec4(vec3(.92,.98,1.)*1.3,a);}`});
const crownGeo=new THREE.CylinderGeometry(1,.7,1,64,8,true);crownGeo.translate(0,.5,0);
const crown=new THREE.Mesh(crownGeo,crownMat);crown.visible=false;scene.add(crown);
function foamMaterial(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uA:{value:0},uT:{value:0},uIn:{value:.7}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float uA,uT,uIn;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);
    float ring=smoothstep(uIn-.12,uIn,r)*smoothstep(1.,.86,r);
    float f=n(vec2(a*9.,r*14.-uT*2.))*n(vec2(a*23.,r*30.));
    float m=(ring*.9+smoothstep(uIn,.0,r)*.55)*smoothstep(.18,.5,f);
    gl_FragColor=vec4(vec3(1.),m*uA);}`});}
const foam=new THREE.Mesh(new THREE.PlaneGeometry(2,2),foamMaterial());foam.rotation.x=-Math.PI/2;foam.visible=false;scene.add(foam);
const foam2=new THREE.Mesh(new THREE.PlaneGeometry(2,2),foamMaterial());foam2.rotation.x=-Math.PI/2;foam2.visible=false;scene.add(foam2);
export function updateSplash(tau){
  if(tau<0||tau>4){drops.visible=crown.visible=foam.visible=foam2.visible=false;return;}
  drops.visible=true;
  dropSeed.forEach(function(d, i) {const y=d.vy*tau-6.5*tau*tau;dm.position.set(PEND.x+d.vx*tau,y,PEND.z+d.vz*tau);
    let dropSize;   // 물 아래로 들어간 물방울은 숨긴다
    if (y<-.05) {
      dropSize = 0;
    } else {
      dropSize = d.s*(1-cl(tau/2));
    }
    dm.scale.setScalar(dropSize);dm.updateMatrix();drops.setMatrixAt(i,dm.matrix);});
  drops.instanceMatrix.needsUpdate=true;
  const k=cl(tau/1.1);crown.visible=tau<1.3;crown.position.set(PEND.x,-.05,PEND.z);
  crown.scale.set(.45+k*1.6,Math.sin(Math.min(1,k*1.15)*Math.PI)*1.9+.01,.45+k*1.6);crownMat.uniforms.uA.value=1-k;crownMat.uniforms.uT.value=tau;
  foam.visible=true;foam.position.set(PEND.x,.03,PEND.z);foam.scale.setScalar(.6+tau*1.9);
  foam.material.uniforms.uA.value=1-cl(tau/4);foam.material.uniforms.uT.value=tau;foam.material.uniforms.uIn.value=.78;
  foam2.visible=tau>.25;foam2.position.set(PEND.x,.031,PEND.z);foam2.scale.setScalar(.4+(tau-.25)*3.2);
  foam2.material.uniforms.uA.value=.8*(1-cl((tau-.25)/2.6));foam2.material.uniforms.uT.value=tau+3.;foam2.material.uniforms.uIn.value=.9;
}
