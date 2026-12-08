/* =========================================================
   초롱아귀 클릭 연출: 물결 경로로 화면 가운데를 향해 돌진 → 카메라 앞 유리판이 3D 조각으로 와장창 깨진다
   - 유리판: 카메라 정면 3.2m에 화면을 덮는 판. 중심에서 뻗는 방사형 선 × 동심 고리로 칸을 나누고,
     꼭짓점을 이웃 칸과 공유한 채 흔들어 틈 없이 맞물린 불규칙한 조각을 만든다(일부 칸은 한 번 더 쪼갬)
   - 부딪힘 → 금이 중심에서 퍼짐(0.3초) → 아귀가 유리를 뚫고 나오며 조각이 카메라 쪽 · 바깥으로 튀고
     물속이라 느린 중력과 저항을 받으며 돌면서 가라앉는다 → 흐려지며 사라짐
   - 조각 모양 · 움직임은 모두 코드로 만든다 (모델 파일 없음)
   ========================================================= */
import * as THREE from 'three';
import { scene, camera, canvas } from '../core.js';

const V = THREE.Vector3;
const DIST = 3.2;                                        // 유리판까지 거리
const RINGS = [.14, .34, .62, 1.0, 1.5, 2.15, 3.1];      // 동심 고리 반지름 (m)
const SECT = 12;                                         // 방사형 선 개수

const glassMat = new THREE.MeshStandardMaterial({ color: 0xd8f0ff, roughness: .05, metalness: .2, transparent: true, opacity: .2,
  emissive: 0x9fd8ff, emissiveIntensity: .06, side: THREE.DoubleSide, depthWrite: false });
const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 2.7, 3.0), transparent: true, opacity: .85 });

let rs = 1;
const rnd = function () { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };

// 유리판을 조각으로 나눈다. 반환: [{ pts: [Vector2 …](판 좌표), c: 중심, r: 중심 거리 }]
function fracture() {
  rs = 1 + Math.floor(Math.random() * 9999);
  const ang = [], V2 = THREE.Vector2;
  for (let j = 0; j < SECT; j++) ang.push((j + (rnd() - .5) * .55) / SECT * Math.PI * 2);
  const P = RINGS.map(function (R, i) {   // 고리 i, 선 j의 꼭짓점 (이웃 조각이 공유)
    return ang.map(function (a) { const rr = R * (1 + (rnd() - .5) * .3), aa = a + (rnd() - .5) * .18 / (i + 1); return new V2(Math.cos(aa) * rr, Math.sin(aa) * rr); });
  });
  const out = [], C = new V2(0, 0);
  const push = function (pts) {
    const c = pts.reduce(function (s, p) { return s.add(p); }, new V2()).multiplyScalar(1 / pts.length);
    out.push({ pts, c, r: c.length() });
  };
  for (let j = 0; j < SECT; j++) push([C, P[0][j], P[0][(j + 1) % SECT]]);   // 가운데 작은 삼각 조각
  for (let i = 0; i < RINGS.length - 1; i++) for (let j = 0; j < SECT; j++) {
    const k = (j + 1) % SECT, a = P[i][j], b = P[i][k], c = P[i + 1][k], d = P[i + 1][j];
    const m = new V2().addVectors(c, d).multiplyScalar(.5 * (1 + (rnd() - .5) * .12));   // 바깥 호 가운데 점
    if (rnd() < .45) { push([a, b, c, m]); push([a, m, d]); } else push([a, b, c, m, d]);
  }
  return out;
}

let st = null;
const tmp = new V(), X = new V(1, 0, 0), up = new V(0, 1, 0);
const ease = function (x) { return x * x * (3 - 2 * x); };

function buildPane() {
  const g = new THREE.Group();
  g.position.copy(camera.position).addScaledVector(camera.getWorldDirection(tmp), DIST);
  g.quaternion.copy(camera.quaternion);
  const shards = fracture().map(function (f) {
    const shape = new THREE.Shape(f.pts.map(function (p) { return p.clone().sub(f.c); }));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: .014, bevelEnabled: false });
    geo.translate(0, 0, -.007);
    const m = new THREE.Mesh(geo, glassMat);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat);
    m.add(e); m.position.set(f.c.x, f.c.y, 0); g.add(m);
    const pow = 1.6 * Math.exp(-f.r * .55) + .25;   // 가운데일수록 세게
    const out = new V(f.c.x, f.c.y, 0).normalize();
    return {
      m, e, r: f.r,
      v: out.multiplyScalar(pow * (.8 + Math.random() * 1.1)).add(new V((Math.random() - .5) * .4, (Math.random() - .1) * .7, pow * (.7 + Math.random() * 1.4))),
      w: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(8 * (pow + .3)),
      delay: f.r * .05 + Math.random() * .05,
    };
  });
  scene.add(g);
  return { g, shards };
}

export function startCrash(g) {
  if (st) return;
  st = { g, t: 0, from: g.position.clone(), back: null, hit: false, q: new THREE.Quaternion(), cur: g.quaternion.clone(), prev: g.position.clone(), pane: null };
}
export function crashing() { return !!st; }

function face(g, dir, k) {   // 머리(+X)를 dir 쪽으로. 다른 업데이트가 매 프레임 회전을 덮어쓰므로 회전은 st.cur에 따로 들고 있는다
  st.q.setFromUnitVectors(X, dir.clone().normalize());
  st.cur.slerp(st.q, k); g.quaternion.copy(st.cur);
}

const T1 = 1.25, TC = .32, T2 = 3.6, T3 = 4.4, T4 = 6.4;   // 도착 · 금 퍼짐 · 머무름 끝 · 되돌아가기 시작 · 끝
export function updateCrash(dt) {
  if (!st) return;
  const g = st.g, home = g.position.clone();   // tripoSwap 업데이트가 이번 프레임에 정한 원래 자리
  if (!g.visible) { end(); return; }
  st.t += dt;
  const t = st.t, fwd = camera.getWorldDirection(new V());
  const right = new V().crossVectors(fwd, up).normalize();
  const E = camera.position.clone().addScaledVector(fwd, DIST + .35).addScaledVector(up, -.12);   // 유리 바로 뒤
  if (t < T1) {   // 돌진: 점점 빨라지며 좌우 · 위아래로 출렁인다
    const s = t / T1, e = s * s * s, w = 1 - s;
    const p = st.from.clone().lerp(E, e).addScaledVector(right, Math.sin(s * Math.PI * 3) * .9 * w).addScaledVector(up, Math.sin(s * Math.PI * 2 + .5) * .45 * w);
    face(g, p.clone().sub(st.prev).lengthSq() > 1e-6 ? p.clone().sub(st.prev) : camera.position.clone().sub(p), .35);
    g.position.copy(p); st.prev.copy(p);
  } else if (t < T3) {
    if (!st.hit) {
      st.hit = true; st.pane = buildPane();
      st.pane.shards.forEach(function (s) { s.e.visible = false; });
      canvas.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-9px,6px)' }, { transform: 'translate(7px,-5px)' }, { transform: 'translate(-4px,3px)' }, { transform: 'translate(0,0)' }], { duration: 320 });
    }
    const k = t - T1;
    // 금: 중심에서 바깥으로 퍼진다. 그동안 아귀는 유리에 머리를 박고 있다가, 금이 다 퍼지면 뚫고 나온다
    st.pane.shards.forEach(function (s) { s.e.visible = s.r < 3.4 * Math.min(1, k / TC); });
    const through = ease(Math.min(1, Math.max(0, (k - TC) / .35)));
    g.position.copy(E).addScaledVector(fwd, -.95 * through - .12 * Math.sin(Math.min(1, k / .2) * Math.PI) * (1 - through))
      .addScaledVector(up, Math.sin(t * 6) * .03).addScaledVector(right, Math.sin(t * 4.3) * .04);
    face(g, camera.position.clone().sub(g.position).addScaledVector(right, Math.sin(t * 5) * .25), .3);
    st.prev.copy(g.position);
    if (k > TC) shatter(dt, k - TC);
    if (t > T2 && !st.back) st.back = g.position.clone();
  } else if (t < T4) {   // 되돌아가기
    shatter(dt, t - T1 - TC);
    const s = ease((t - T3) / (T4 - T3)), p = (st.back || st.prev).clone().lerp(home, s).addScaledVector(right, Math.sin(s * Math.PI) * .8);
    face(g, p.clone().sub(st.prev).lengthSq() > 1e-6 ? p.clone().sub(st.prev) : home.clone().sub(p), .16);
    g.position.copy(p); st.prev.copy(p);
  } else end();
}

// 조각 움직임: 판 좌표에서 계산 (+z = 카메라 쪽). 물속이라 중력은 약하고 저항이 크다
const gLocal = new V();
function shatter(dt, k) {
  const P = st.pane;
  gLocal.set(0, -2.2, 0).applyQuaternion(P.g.quaternion.clone().invert());
  const drag = Math.exp(-dt * 1.1), fade = Math.max(0, 1 - Math.max(0, k - 1.6) / 1.2);
  glassMat.opacity = .2 * fade; edgeMat.opacity = .85 * fade;
  P.shards.forEach(function (s) {
    if (k < s.delay) return;
    s.v.multiplyScalar(drag).addScaledVector(gLocal, dt);
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt;
    s.w.multiplyScalar(Math.exp(-dt * .6));
  });
}

function end() {
  const g = st.g;
  if (st.pane) {
    scene.remove(st.pane.g);
    st.pane.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
  }
  glassMat.opacity = .2; edgeMat.opacity = .85;
  g.rotation.x = 0;
  st = null;
}
