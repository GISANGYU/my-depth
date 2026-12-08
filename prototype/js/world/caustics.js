/* =========================================================
   커스틱: 물속 바닥에 일렁이는 빛 무늬
   MeshStandardMaterial 셰이더에 코드를 끼워 넣는다. caustics(재질, 캐시키)로 감싸서 쓴다.
   ========================================================= */
export const CAU={uTime:{value:0},uCau:{value:0}};
const CAUSTIC_GLSL=`varying vec3 vCW;varying vec3 vCN;uniform float uTime,uCau;
float caus(vec2 uv){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.,inten=.005,t=uTime*.45+23.;
  for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+tt)/inten),p.y/(cos(i.y+tt)/inten)));}
  c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}`;
export function caustics(mat,key,extra){
  mat.onBeforeCompile=function(sh) {
    sh.uniforms.uTime=CAU.uTime;sh.uniforms.uCau=CAU.uCau;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCW;varying vec3 vCN;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvCW=(modelMatrix*vec4(transformed,1.)).xyz;vCN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+CAUSTIC_GLSL)
      .replace('#include <dithering_fragment>',`#include <dithering_fragment>
        if(vCW.y<.05){float cz=caus(vCW.xz*.32)+.6*caus(vCW.xz*.21+7.);
          gl_FragColor.rgb+=vec3(.55,.9,1.)*cz*uCau*exp(vCW.y*.03)*clamp(vCN.y*.8+.35,0.,1.);}`);
    if(extra)extra(sh);
  };
  mat.customProgramCacheKey=function() {
    return 'cau'+key;
  };
  return mat;
}
