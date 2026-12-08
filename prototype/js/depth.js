/* =========================================================
   깊이 ↔ 스크롤 ↔ 3D 높이 변환
   s: 스크롤 진행률(0–1), m: 깊이(미터), y: 3D 세계의 높이(음수가 아래)
   sToM↔mToS, mToY↔yToM은 서로 역함수다. 한쪽을 고치면 짝도 고칠 것.
   ========================================================= */
import { piece } from './utils.js';
import { S_STOPS } from './data.js';

export function sToM(s) {
  return piece(s,S_STOPS);
}
export function mToS(m) {
  return piece(m,S_STOPS.slice(0,6).map(function([a,b]) {
    return [b,a];
  }));
}
export function mToY(m) {
  if (m<=200) {
    return -m*.35;
  } else if (m<=1000) {
    return -70-(m-200)*.06;
  } else {
    return -118-(m-1000)*.02;
  }
}
export function yToM(y) {
  if (-y<=70) {
    return -y/.35;
  } else if (-y<=118) {
    return 200+(-y-70)/.06;
  } else {
    return 1000+(-y-118)/.02;
  }
}
