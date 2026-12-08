/* =========================================================
   성능 표시 (?perf)
   주소 뒤에 ?perf를 붙이면 오른쪽 아래에 FPS · 프레임 시간 · draw call · 삼각형 수를 띄운다.
   최적화 전후를 같은 조건(같은 깊이, 같은 창 크기)에서 비교할 때 쓴다.
     예) ?perf            평소 체험 중 측정
         ?perf&d=600      600m로 바로 이동해서 측정
   draw call은 후처리(bloom) 패스까지 포함한 한 프레임 전체 값이다.
   ========================================================= */
import { Q } from './config.js';
import { renderer } from './core.js';

const on=Q.has('perf');
let box=null,acc=0,frames=0,worst=0,last=performance.now();

if(on){
  box=document.createElement('pre');
  box.style.cssText='position:fixed;right:12px;bottom:12px;z-index:999;margin:0;padding:10px 12px;border-radius:8px;'+
    'background:rgba(0,0,0,.72);color:#9ff;font:12px/1.5 ui-monospace,Consolas,monospace;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  window.__perf={};   // 콘솔이나 자동 측정에서 읽을 수 있게 최근 값을 남긴다
}

// 프레임마다 composer.render() 직후에 부른다
export function perfFrame(depthM){
  const info=renderer.info;
  if(on){
    const now=performance.now(),ms=now-last;last=now;
    acc+=ms;frames++;worst=Math.max(worst,ms);
    if(acc>=500){
      const fps=frames*1000/acc;
      const r={fps:+fps.toFixed(1),avgMs:+(acc/frames).toFixed(1),worstMs:Math.round(worst),
        calls:info.render.calls,tris:info.render.triangles,programs:info.programs.length,
        geometries:info.memory.geometries,textures:info.memory.textures,depth:Math.round(depthM)};
      window.__perf=r;
      box.textContent=`FPS      ${r.fps}\nframe    ${r.avgMs} ms (최대 ${r.worstMs})\ndraw     ${r.calls}\ntris     ${r.tris.toLocaleString()}\nshaders  ${r.programs}\ngeo/tex  ${r.geometries} / ${r.textures}\ndepth    ${r.depth} m`;
      acc=0;frames=0;worst=0;
    }
  }
  info.reset();
}
