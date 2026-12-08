/* =========================================================
   수면 (Water: 반사 · 굴절 · 햇빛 반짝임) + 물속에서 올려다본 수면(under)
   ========================================================= */
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { C, rnd } from '../utils.js';
import { scene } from '../core.js';
import { SUN } from './environment.js';

function waterNormals(){
  const N=256,h=new Float32Array(N*N),W=[];
  for(let i=0;i<46;i++){
    let waveRange;   // 처음 16개는 큰 물결, 나머지는 잔물결
    if (i<16) {
      waveRange = 10;
    } else {
      waveRange = 40;
    }
    let kx=Math.round((rnd()-.5)*waveRange),ky=Math.round((rnd()-.5)*waveRange);if(!kx&&!ky)kx=1;W.push([kx,ky,rnd()*6.283,1/Math.pow(Math.hypot(kx,ky),1.1)]);}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0;for(const w of W)s+=w[3]*Math.sin(6.2832*(w[0]*x+w[1]*y)/N+w[2]);h[y*N+x]=s;}
  const cv=document.createElement('canvas');cv.width=cv.height=N;const cx=cv.getContext('2d'),img=cx.createImageData(N,N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const dx=(h[y*N+(x+N-1)%N]-h[y*N+(x+1)%N])*3.2,dy=(h[((y+N-1)%N)*N+x]-h[((y+1)%N)*N+x])*3.2,l=Math.hypot(dx,dy,1),o=(y*N+x)*4;
    img.data[o]=(dx/l*.5+.5)*255;img.data[o+1]=(dy/l*.5+.5)*255;img.data[o+2]=(1/l*.5+.5)*255;img.data[o+3]=255;}
  cx.putImageData(img,0,0);const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
export const water=new Water(new THREE.PlaneGeometry(10000,10000),{textureWidth:512,textureHeight:512,waterNormals:waterNormals(),
  sunDirection:SUN.clone(),sunColor:0xffc890,waterColor:0x0f4c6e,distortionScale:.7,fog:true});
water.rotation.x=-Math.PI/2;water.material.uniforms.size.value=3.2;scene.add(water);
export const underU={uTime:{value:0},uDeep:{value:C('#1f6a9a')},uFog:{value:new THREE.Color()},uDen:{value:.05}};
export const under=new THREE.Mesh(new THREE.PlaneGeometry(600,600,1,1),new THREE.ShaderMaterial({uniforms:underU,side:THREE.DoubleSide,
  vertexShader:`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uTime,uDen;uniform vec3 uDeep,uFog;varying vec3 vW;
  float n2(vec2 p){return sin(p.x*1.3+uTime*1.1)*sin(p.y*1.1-uTime*.9)+.5*sin(p.x*3.1-p.y*2.3+uTime*2.)+.25*sin(p.x*6.7+p.y*5.9-uTime*2.7);}
  void main(){vec3 V=normalize(vW-cameraPosition);float wob=n2(vW.xz)*.05;
    float win=smoothstep(.6,.74,V.y+wob);
    vec3 sky=vec3(1.,.9,.8)*1.9;float sp=pow(max(n2(vW.xz*1.7),0.),3.);
    vec3 c=mix(uDeep*.85+vec3(.1,.25,.3)*sp,sky+sp*.6,win);
    float d=length(vW-cameraPosition);c=mix(c,uFog,1.-exp(-d*uDen*.75));
    gl_FragColor=vec4(c,1.);}`}));
under.rotation.x=Math.PI/2;under.position.y=-.02;under.visible=false;scene.add(under);
