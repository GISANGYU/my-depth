/* 수학 · 노이즈 · 난수 도우미 */
import * as THREE from 'three';

export const V3=THREE.Vector3;

export function C(h) {
  return new THREE.Color(h);
}

export function lerp(a, b, t) {
  return a+(b-a)*t;
}

export function cl(x, a=0, b=1) {
  return Math.max(a,Math.min(b,x));
}

export function ss(a, b, x) {x=cl((x-a)/(b-a));return x*x*(3-2*x)}
// 고정 시드 난수: 매번 같은 섬·바위·물고기 배치가 나온다.
// 호출 순서가 바뀌면 배치도 바뀌므로 js/main.js의 import 순서를 지킬 것.
export const rnd=(function() {let s=11;return function() {
  return (s=(s*16807)%2147483647)/2147483647;
};})();
export function hash(x,y){const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);}
export function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return lerp(lerp(hash(xi,yi),hash(xi+1,yi),u),lerp(hash(xi,yi+1),hash(xi+1,yi+1),u),v);}
export function fbm(x,y,o=5){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vnoise(x*f,y*f);a*=.5;f*=2.03;}return s;}
export function piece(x,st){if(x<=st[0][0])return st[0][1];for(let i=1;i<st.length;i++)if(x<=st[i][0])return lerp(st[i-1][1],st[i][1],(x-st[i-1][0])/(st[i][0]-st[i-1][0]));return st[st.length-1][1];}
