/* =========================================================
   Tripo 모델 교체 (기말 디벨롭 4단계)
   유물 · 생물 · 편지 병 · 받침 바위 · 물고기의 기본 도형을 Tripo GLB로 바꾼다.
   - 움직임은 기존 코드(userData.anim, 병 열림, 물고기 떼)가 그대로 맡는다.
     기본 도형은 숨기고, 같은 움직이는 그룹(뚜껑 경첩, 거울 머리, 화살표 …)에 Tripo 부품을 넣는다
   - 손전등 · 열림 반응(k)은 Tripo 재질의 발광 세기로 연결한다
   - 모델: assets/models/tripo/*.glb (WORK1~3 원재료를 meshopt · WebP 512로 압축)
   - ?oldModels 를 붙이면 기존 도형 그대로
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Q } from '../config.js';
import { RELICS, CREATURES } from '../data.js';
import { relicObjs } from './relics.js';
import { creatObjs } from './creatures.js';
import { bottle, floorG, FLOOR_Y } from './seafloor.js';
import { UX, ISLE, DIR, SPOT, palms, isleTop, isleBase, isleProc } from './island.js';
import { fbm } from '../utils.js';
import { fishA, fishB } from './fish.js';

const BASE = 'assets/models/tripo/';
const V = THREE.Vector3;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = {};
const clips = {};   // 리깅 GLB의 애니메이션 (이름 → AnimationClip[])
const get = function (n) { return cache[n] || (cache[n] = loader.loadAsync(BASE + n + '.glb').then(function (g) { clips[n] = g.animations; return g.scene; })); };
// 리깅 모델의 루프 애니메이션을 튼다. 반환: { mixer, action }
const clock = new THREE.Clock(), mixers = [];
function playLoop(root, n, speed = 1) {
  const mixer = new THREE.AnimationMixer(root), clip = (clips[n] || [])[0];
  if (!clip) return null;
  const action = mixer.clipAction(clip); action.timeScale = speed; action.time = Math.random() * clip.duration; action.play(); mixers.push(mixer);
  return { mixer, action, clip };
}
const updaters = [];
const TRIPO_FRONT = -Math.PI / 2;   // Tripo 모델 정면은 +X → three 정면(+Z)으로 돌린다
// 리깅본(3D_작업/rigged)은 Blender에서 축을 다시 잡아 정면이 다르다 → 생물마다 회전값
const RIG_YAW = { jelly: 0, angler: -Math.PI / 2, squid: 0, turtle: -Math.PI / 2, chest: TRIPO_FRONT };   // 아귀 · 거북: 머리 -Z → +X

// 크기 맞추기: 정면을 돌리고 box[가로, 높이, 깊이]에 맞게 균일 스케일한 뒤 at에 놓는다
// mode: 'fit'(셋 다 안에), 'h'(높이), 'w'(가로) · anchor: 'bottom' | 'center' | 'top'
function fit(src, o) {
  let skinned = false; src.traverse(function (m) { if (m.isSkinnedMesh) skinned = true; });
  const g = skinned ? SkeletonUtils.clone(src) : src.clone(true), inner = new THREE.Group(), outer = new THREE.Group();
  inner.add(g); inner.rotation.y = o.yaw === undefined ? TRIPO_FRONT : o.yaw; outer.add(inner); outer.updateMatrixWorld(true);
  if (skinned) g.traverse(function (m) { if (m.isSkinnedMesh) { m.frustumCulled = false; m.skeleton.update(); } });
  const b = new THREE.Box3().setFromObject(outer), s = b.getSize(new V()), c = b.getCenter(new V());
  const [w, h, d] = o.box, mode = o.mode || 'fit';
  const k = mode === 'h' ? h / s.y : mode === 'w' ? w / s.x : Math.min(w / s.x, h / s.y, d / s.z);
  const anchor = o.anchor || 'bottom';
  const yRef = anchor === 'bottom' ? b.min.y : anchor === 'top' ? b.max.y : c.y;
  inner.scale.setScalar(k);
  inner.position.set(-c.x * k, -yRef * k, -c.z * k);
  outer.position.set(...(o.at || [0, 0, 0]));
  g.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return outer;
}
// 기본 도형 숨기기 (keep 안의 것은 남긴다)
function hideProc(root, keep = []) {
  const ks = new Set(keep);
  root.traverse(function (o) {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (ks.has(p)) return;
    o.visible = false;
  });
}
// 발광 연결: 텍스처 색 그대로 k에 따라 밝아진다
function glow(group, kOf, base, gain, color = 0xffffff) {
  const mats = new Set();
  group.traverse(function (m) {
    if (!m.isMesh) return;
    const old = m.material;
    m.material = old.clone();
    m.material.onBeforeCompile = old.onBeforeCompile; m.material.customProgramCacheKey = old.customProgramCacheKey;   // 미끼 발광 등 셰이더 수정 유지
    m.material.emissive = new THREE.Color(color);
    m.material.emissiveMap = m.material.map;
    m.material.emissiveIntensity = base;
    mats.add(m.material);
  });
  updaters.push(function () { const k = kOf(); mats.forEach(function (m) { m.emissiveIntensity = base + k * gain; }); });
  return mats;
}
// 오브젝트 로컬 좌표에서 앞(+z)으로부터 레이를 쏴 표면 z를 찾는다
const ray = new THREE.Raycaster();
function frontZ(obj, target, x, y) {
  obj.updateMatrixWorld(true);
  const o = obj.localToWorld(new V(x, y, 5)), t = obj.localToWorld(new V(x, y, -5));
  ray.set(o, t.sub(o).normalize());
  const hit = ray.intersectObject(target, true)[0];
  return hit ? obj.worldToLocal(hit.point.clone()).z : null;
}

// 텍스처에서 주황(빨강 >> 파랑) 부분만 스스로 빛나게 한다 (아귀 미끼)
function lureGlow(mesh) {
  const m = mesh.material;
  m.onBeforeCompile = function (sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.15, .4, diffuseColor.r - diffuseColor.b) * 3.5;');
  };
  m.customProgramCacheKey = function () { return 'lureGlow'; };
  m.needsUpdate = true;
}

// 거울 면: 감정 캐릭터 5종을 캔버스에 번갈아 그려 페이드한다
const CHAR_URLS = ['yellow', 'blue', 'red', 'purple', 'green'].map(function (c) { return 'https://gisangyu.github.io/inside_gisang/' + c + '.png'; });
function mirrorCharacters() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const imgs = CHAR_URLS.map(function (u) { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = u; return im; });
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(.25, 48), m);
  mesh.renderOrder = 2;
  function draw(im, a) {
    if (!im.complete || !im.naturalWidth) return;
    const s = 470 / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
    cx.globalAlpha = a; cx.drawImage(im, 256 - w / 2, 256 - h / 2 + 20, w, h);
  }
  let last = -1;
  updaters.push(function () {
    if (!mesh.parent || !mesh.parent.parent || !mesh.parent.parent.visible) return;
    const t = performance.now() / 1000, per = 2.6, i = Math.floor(t / per) % 5, f = (t % per) / per;
    const fade = Math.min(1, Math.max(0, (f - .7) / .3)), key = i * 100 + Math.round(fade * 20);
    if (key === last) return; last = key;
    cx.clearRect(0, 0, 512, 512);
    const g = cx.createRadialGradient(256, 256, 40, 256, 256, 256); g.addColorStop(0, 'rgba(190,225,240,.55)'); g.addColorStop(1, 'rgba(120,170,200,.15)');
    cx.globalAlpha = 1; cx.fillStyle = g; cx.fillRect(0, 0, 512, 512);
    draw(imgs[i], 1 - fade); draw(imgs[(i + 1) % 5], fade);
    tex.needsUpdate = true;
  });
  return mesh;
}

/* ---------------- 유물 ---------------- */
const RELIC = {
  async chest(obj, P) {
    // 리깅본(relic_chest_open): 경첩 + chest_open 액션(덜컥 두 번 → 100° 열림)
    const m = await get('relic_chest_open');
    hideProc(obj, P.keep);
    const a = fit(m, { box: [1, 9, .62], mode: 'w', yaw: RIG_YAW.chest });
    obj.add(a);
    const r = playLoop(a, 'relic_chest_open');
    if (r) {   // 재생 대신 열림 정도(k, 0~1 부드럽게 따라감)로 액션 시간을 직접 정한다 → 열고 닫기가 항상 맞는다
      r.action.timeScale = 0; r.action.setLoop(THREE.LoopRepeat, Infinity);
      updaters.push(function () { r.action.time = Math.min(.999, obj.userData.k) * r.clip.duration; });
    }
    return [a];
  },
  async mirror(obj, P) {
    const [head, handle] = await Promise.all([get('relic_mirror_head'), get('relic_mirror_handle')]);
    hideProc(obj);
    const a = fit(handle, { box: [.3, .62, .3], mode: 'h' }), b = fit(head, { box: [.8, .78, .3], mode: 'h', anchor: 'center' });
    obj.add(a); P.head.add(b);
    // 거울 면에 inside_gisang 감정 캐릭터 5종이 번갈아 페이드로 나타난다 (이미지는 inside_gisang 사이트에서 불러옴)
    const z = frontZ(P.head, b, 0, 0);
    const face = mirrorCharacters();
    face.position.set(0, 0, (z === null ? .08 : z) + .006);
    P.head.add(face);
    return [a, b];
  },
  async vane(obj, P) {
    const [pole, arrow, umb, hanger] = await Promise.all(['relic_vane_pole', 'relic_vane_arrow', 'relic_vane_umbrella', 'relic_vane_hanger'].map(get));
    hideProc(obj);
    const a = fit(pole, { box: [.6, 1.5, .6], mode: 'h' });
    const b = fit(arrow, { box: [.95, .3, .3], mode: 'w', anchor: 'center' });
    const c = fit(umb, { box: [.8, .6, .8], mode: 'w', anchor: 'center', at: [0, .12, 0] });
    const d = fit(hanger, { box: [.4, .4, .1], mode: 'h', anchor: 'top' });
    obj.add(a); P.arrow.add(b); P.umb.add(c); P.hangG.add(d);
    updaters.push(function () { const k = obj.userData.k; c.scale.set(.35 + k * .65, 1, .35 + k * .65); });   // 우산이 펴진다
    return [a, b, c, d];
  },
  async arcade(obj, P) {
    const [cab, pizza] = await Promise.all([get('relic_arcade_cabinet'), get('relic_arcade_pizza')]);
    hideProc(obj, P.keep);
    const a = fit(cab, { box: [.62, 1.1, .55], mode: 'h' }), b = fit(pizza, { box: [.6, .08, .6], mode: 'w', anchor: 'center' });
    obj.add(a); P.pz.add(b);
    const z = frontZ(obj, a, 0, .78);                      // 화면(웃는 피자 그림)을 캐비닛 앞면에 붙인다
    if (z !== null) { P.scr.position.set(0, .78, z + .012); P.scr.scale.setScalar(.82); }
    // 화면에 실제 플레이 장면: 체험 영상(960×540)의 왼쪽 게임 캔버스(가로 0~373px)에서 셰프가 보이는 아래쪽을 화면 비율(1.28)로 잘라 쓴다
    const v = document.createElement('video');
    Object.assign(v, { src: 'assets/video/relic_smilepizza.mp4', muted: true, loop: true, playsInline: true, preload: 'none' });
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace;
    // 캐비닛 화면 홈(가로 0.48 · 세로 0.28, y 0.62~0.90, 위가 뒤로 약 11°)을 꽉 채우고, 게임 캔버스는 바닥(셰프 · 피자)까지 보이게 자른다
    P.scr.position.set(0, .762, .099); P.scr.rotation.x = -.197; P.scr.scale.set(.48 / .46, .29 / .36, 1);
    const ar = .48 / .29;
    tex.repeat.set(373 / 960, 373 / ar / 540); tex.offset.set(0, 0);
    // 평소에는 꺼진 까만 화면. 마우스를 올리거나 열면 게임 플레이가 켜진다
    const U = { uOn: { value: 0 } };
    const sm = new THREE.MeshBasicMaterial({ map: tex });
    sm.onBeforeCompile = function (sh) {
      sh.uniforms.uOn = U.uOn;
      sh.fragmentShader = 'uniform float uOn;' + String.fromCharCode(10) + sh.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>' + String.fromCharCode(10) + 'diffuseColor.rgb *= 1.9 * uOn;');
    };
    P.scr.material = sm;
    updaters.push(function () {
      const vis = obj.visible;
      if (vis && v.paused) v.play().catch(function () {}); else if (!vis && !v.paused) v.pause();
      const want = obj.userData.halo && obj.userData.halo.intensity > 5 ? 1 : 0;   // 호버(+6) 또는 열림(k)일 때 halo가 밝다
      U.uOn.value += (want - U.uOn.value) * .18;
    });
    return [a, b];
  },
  async projector(obj, P) {
    const m = await get('relic_projector');
    hideProc(obj, P.keep);
    const a = fit(m, { box: [1.3, .8, .9] });
    obj.add(a);
    const z = frontZ(obj, a, 0, .38);                      // 물결 영상 벽을 모형 앞면에 붙인다
    if (z !== null) { P.back.position.set(0, .38, z + .02); P.back.scale.set(.82, .82, 1); }
    // 맵핑 벽에 LIMEN 전시 영상을 띄운다. 유물이 보일 때만 재생, 열면 더 밝아진다
    const v = document.createElement('video');
    Object.assign(v, { src: 'assets/video/limen_wall.mp4', muted: true, loop: true, playsInline: true, preload: 'none' });
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace;
    const wm = P.back.material; wm.map = tex; wm.emissiveMap = tex; wm.color.set(0xffffff); wm.needsUpdate = true;
    updaters.push(function () {
      const on = obj.visible;
      if (on && v.paused) v.play().catch(function () {}); else if (!on && !v.paused) v.pause();
      wm.emissiveIntensity = .55 + obj.userData.k * 1.1;
    });
    return [a];
  },
  async megaphone(obj, P) {
    const m = await get('relic_megaphone');
    hideProc(obj, P.keep);
    // 확성기는 왼쪽을 본다(종이 더미는 오른쪽). 코드가 매 프레임 기울기를 넣으므로 방향만 뒤집는다
    const a = fit(m, { box: [.78, .6, .6], mode: 'w', anchor: 'center', at: [-.22, 0, 0] });
    P.mp.add(a);
    updaters.push(function () { P.mp.rotation.z = -Math.abs(P.mp.rotation.z); P.mp.position.x = -.25; });
    return [a];
  }
};

/* ---------------- 감정 생물 ---------------- */
const CREAT = {
  async jelly(g) {
    // 리깅본(3D_작업/rigged): 갓 수축 + 촉수 9×5 + 입팔 4×4, jelly_swim 루프
    const m = await get('creature_jelly_rigged');
    hideProc(g);
    const a = fit(m, { box: [1.5, 9, 9], mode: 'w', anchor: 'top', at: [0, .72, 0], yaw: RIG_YAW.jelly });
    g.add(a); playLoop(a, 'creature_jelly_rigged', .8);
    return { parts: [a], base: .3, gain: 1.1 };
  },
  async angler(g) {
    // 리깅본: 더듬이 체인 3 + 루어 · 꼬리 · 가슴지느러미, angler_idle 루프
    const m = await get('creature_angler_rigged');
    hideProc(g);
    const a = fit(m, { box: [2.5, 2.3, 3.1], mode: 'w', anchor: 'center', at: [0, .12, 0], yaw: RIG_YAW.angler });   // 리깅본은 본 크기 때문에 상자가 작게 잡혀 2.5로 맞추면 실제 길이 약 3.1m
    g.add(a); playLoop(a, 'creature_angler_rigged');
    // 미끼(주황 부분)는 평소에도 빛난다
    a.traverse(function (o) { if (o.isMesh) lureGlow(o); });
    const bb = new THREE.Box3().setFromObject(a);
    g.children.forEach(function (c) { if (c.isGlowSource || c.isLight || c.constructor.name === 'GlowSource') c.position.set(bb.max.x * .78, bb.max.y * .82, 0); });
    // 좌우로 오가며 헤엄치고, 가는 방향을 바라본다 (머리 = +X)
    // 클릭하면 카메라 쪽(+z)으로 다가왔다가 돌아간다 (creatures.js의 updatePoke가 pokeDz · pokeFace를 정한다)
    const x0 = g.position.x, z0 = g.position.z, u = g.userData; let yaw = 0;
    u.selfPoke = true;
    updaters.push(function () {
      const t = performance.now() / 1000, x = Math.sin(t * .22) * 1.7, vx = Math.cos(t * .22);
      g.position.x = x0 + x * (u.pokeFace ? .3 : 1);
      g.position.z = z0 + (u.pokeDz || 0);
      const goal = u.pokeFace > 0 ? -Math.PI / 2 : u.pokeFace < 0 ? Math.PI / 2 : (vx >= 0 ? 0 : Math.PI);
      yaw += (goal - yaw) * (u.pokeFace ? .07 : .03);
      g.rotation.y = yaw;
    });
    return { parts: [a], base: .1, gain: .7 };
  },
  async crab(g, P) {
    const [pillar, crab] = await Promise.all([get('crab_pillar'), get('creature_crab')]);
    hideProc(g);
    const a = fit(pillar, { box: [.9, 2.8, .9], mode: 'h', anchor: 'top', at: [0, .14, 0] });
    const b = fit(crab, { box: [1.0, .85, .85], at: [0, .1, 0] });
    g.add(a, b); g.userData.pokeTarget = b;   // 클릭하면 기둥 위에서 게만 옆걸음
    return { parts: [b], base: .12, gain: 1.3 };
  },
  async squid(g, P) {
    // 리깅본: 다리 8×3, squid_idle 루프. 멀리 있는 무리도 같은 리깅본을 작게 복제
    const m = await get('creature_squid_rigged');
    hideProc(g);
    const a = fit(m, { box: [1.7, 2.4, 1.7], mode: 'h', anchor: 'center', at: [0, .1, 0], yaw: RIG_YAW.squid });
    a.rotation.z = .5;                                                          // 코드가 몸 전체를 -0.5 기울이므로 되돌린다
    g.add(a); playLoop(a, 'creature_squid_rigged');
    const far = [];
    P.far.children.forEach(function (c) { const f = fit(m, { box: [.4, .55, .4], mode: 'h', anchor: 'center', yaw: RIG_YAW.squid }); f.position.copy(c.position); P.far.add(f); far.push(f); playLoop(f, 'creature_squid_rigged', 1.3); });
    return { parts: [a, ...far], base: .35, gain: 1.2 };
  },
  async turtle(g) {
    // 리깅본: 지느러미 4×3 · 목 · 꼬리, turtle_swim 루프 (등껍질은 강체)
    const m = await get('creature_turtle_rigged');
    hideProc(g);
    const a = fit(m, { box: [2.8, 1.75, 2.8], mode: 'w', at: [0, -.2, 0], yaw: RIG_YAW.turtle });
    g.add(a); playLoop(a, 'creature_turtle_rigged', .7);
    return { parts: [a], base: .1, gain: 1.1 };
  }
};

/* ---------------- 편지 병 ---------------- */
async function swapBottle() {
  const [gl, letter, cork] = await Promise.all([get('bottle_glass'), get('bottle_letter'), get('bottle_cork')]);
  const u = bottle.userData, glassMesh = bottle.children[0];
  const a = fit(gl, { box: [.56, 1.13, .56], mode: 'h' });
  a.traverse(function (o) { if (o.isMesh) { o.material = glassMesh.material; o.castShadow = false; } });   // 가짜 유리 재질 유지
  bottle.add(a); glassMesh.visible = false;
  bottle.children.forEach(function (c) { if (c.isMesh && c.geometry.type === 'TorusGeometry') c.visible = false; });   // 리본은 Tripo 편지에 있다
  const b = fit(letter, { box: [.26, .52, .26], mode: 'h', anchor: 'center' });
  u.paper.add(b); u.paper.material.visible = false;
  const lm = glow(b, function () { return 0; }, 0, 0, 0xffc98a);
  updaters.push(function () { lm.forEach(function (m) { m.emissiveIntensity = u.paper.material.emissiveIntensity * .45; }); });
  const c = fit(cork, { box: [.2, .17, .2], mode: 'h', anchor: 'center' });
  u.cork.add(c); u.cork.material.visible = false;
}

/* ---------------- 받침 바위 ---------------- */
async function swapLedges() {
  const ms = await Promise.all(['ledge_0', 'ledge_1', 'ledge_2'].map(get));
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  relicObjs.forEach(function (obj, i) {
    const L = obj.userData.ledge;
    const a = fit(ms[i % 3], { box: [3.4, .9, 2.6], anchor: 'top', yaw: TRIPO_FRONT + (i % 2 ? .4 : -.3) });
    a.position.set(L.position.x, obj.position.y + .03, L.position.z);
    L.parent.add(a); L.material = invisible;
    updaters.push(function () { a.visible = L.visible; });
  });
}

/* ---------------- 물고기 ---------------- */
async function swapFish() {
  const src = await get('fish');
  let mesh; src.traverse(function (o) { if (o.isMesh && !mesh) mesh = o; });
  src.updateMatrixWorld(true);
  const p = mesh.geometry.attributes.position, idx = mesh.geometry.index, v = new V(), pos = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); v.toArray(pos, i * 3); }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (idx) geo.setIndex(Array.from(idx.array));
  geo.computeBoundingBox();
  const b = geo.boundingBox, s = b.getSize(new V()), c = b.getCenter(new V());
  // 머리 = +Z (Object3D.lookAt 방향). 길이를 기존 물고기(약 1.8)에 맞추고, 원래처럼 머리 쪽 1/3 지점을 원점으로
  const k = 1.8 / s.z;
  geo.translate(-c.x, -c.y, -c.z); geo.rotateY(Math.PI);                     // Tripo 물고기는 머리가 -Z → 헤엄 방향(+Z)으로 뒤집는다 (꼬리 흔들림도 -Z 쪽에 걸림)
  geo.scale(k, k, k); geo.translate(0, 0, .15);
  geo.computeVertexNormals();
  fishA.mesh.geometry = geo; fishB.mesh.geometry = geo;
}

/* ---------------- 4,000m 해저 바닥 (WORK5) ----------------
   좌표는 WORK5 2장 기준: 잠수부가 서는 점 = (0, 0), +z = 카메라 쪽.
   바닥 판 가운데 평평한 곳(중심 (0.5, 0.3), 반지름 2.5m)은 비우고, 소품은 바닥 판 표면 위에 놓는다 */
const FLOOR_PROPS = [
  // [모델, x, z, 목표 크기 [가로, 높이, 깊이], 기준, 회전]
  ['rock_a', -5.6, -7.2, [1.4, 1.8, 1.0], 'h', .5],
  ['rock_a', 4.6, -4.8, [.8, 1.0, .6], 'h', 2.4],
  ['rock_b', -3.4, -4.6, [2.0, .6, 1.4], 'w', -.3],
  ['tube_worms', 1.4, -6.4, [.7, .7, .7], 'h', 0],
  ['tube_worms', 2.3, -7.3, [.55, .55, .55], 'h', 1.6],
  ['glass_sponge', 6.2, -6.6, [.5, .9, .5], 'h', .2],
  ['anemone', -3.5, -1.0, [.4, .35, .4], 'h', 0],
  ['anemone', 4.0, .9, [.34, .3, .34], 'h', 1.1],
  ['brittle_star', -3.2, 1.3, [.45, .05, .45], 'w', .7],
  ['brittle_star', 5.6, 4.0, [.45, .05, .45], 'w', 2.2],
  ['shells_pebbles', 3.6, -1.9, [.6, .12, .5], 'w', -.5],
  ['shells_pebbles', -5.6, 4.6, [.6, .12, .5], 'w', .9],
];
// 어둠 속에서도 실루엣이 읽히게 텍스처 색으로 약하게 빛낸다.
// tip: 'teal'(말미잘 촉수 끝 = 초록 · 파랑 >> 빨강) | 'coral'(관벌레 깃털 = 빨강 >> 파랑) 부분은 더 밝게
function floorGlow(root, base, tip) {
  root.traverse(function (o) {
    if (!o.isMesh) return;
    const m = o.material = o.material.clone();
    m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = base;
    if (!tip) return;
    const mask = tip === 'teal' ? 'min(diffuseColor.g, diffuseColor.b) - diffuseColor.r' : 'diffuseColor.r - diffuseColor.b';
    const gain = tip === 'teal' ? '2.2' : '1.2';
    m.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.2, .45, ' + mask + ') * ' + gain + ';');
    };
    m.customProgramCacheKey = function () { return 'floorGlow_' + tip; };
  });
}
// 모래 질감: 고운 알갱이 + 옅은 얼룩을 캔버스로 그려 반복한다 (사진 텍스처 없이)
function sandTexture() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N * 6.283, v = j / N * 6.283;   // 이음새 없이 반복되도록 주기 함수로 얼룩을 만든다
    const blot = Math.sin(u * 2 + Math.sin(v * 3) * 1.3) * .5 + Math.sin(v * 2 + Math.sin(u * 3 + 1) * 1.1) * .5;
    const g = (Math.random() - .5) * 46 + (Math.random() < .03 ? (Math.random() < .5 ? -40 : 34) : 0);
    const k = (j * N + i) * 4, b = 1 + blot * .07;
    d[k] = (150 + g) * b; d[k + 1] = (132 + g * .92) * b; d[k + 2] = (102 + g * .8) * b; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70 / 2.5, 70 / 2.5); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
async function swapSeafloor() {
  const names = [...new Set(FLOOR_PROPS.map(function (p) { return p[0]; }))];
  const src = {};
  (await Promise.all(names.map(function (n) { return get('floor_' + n); }))).forEach(function (g, i) { src[names[i]] = g; });
  const root = new THREE.Group(); root.position.set(UX.x, FLOOR_Y, UX.z); floorG.add(root);

  // 바닥: 기존 바닥 판(70m, 0.39m 간격)을 다시 빚는다. 잠수부 · 병이 있는 곳(중심 (0.5, 0.3), 반지름 1.6m)만 평평하고,
  // 그 밖은 낮은 모래 둔덕(±0.4m)이 완만하게 이어지다 멀리서 원래 지형으로 넘어간다.
  // WORK5 바닥 판 모델은 가운데가 너무 평평하고 텍스처가 밋밋해 쓰지 않는다 (소품만 사용)
  const plane = floorG.children.find(function (o) { return o.isMesh && o.geometry.type === 'PlaneGeometry'; });
  const ss = THREE.MathUtils.smoothstep;
  {
    const p = plane.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), d = Math.hypot(x - .5, z - .3);
      const flat = ss(d, 1.6, 3.4);
      const dune = (fbm(x * .22 + 3, z * .22 - 1) - .5) * 1.1 + Math.sin(x * .9 + Math.sin(z * .6) * 1.5) * .06;
      p.setY(i, dune * flat * (1 - ss(r, 14, 24)) + p.getY(i) * ss(r, 8, 16) + Math.sin(x * 1.6 + z * .7) * .015);
    }
    p.needsUpdate = true; plane.geometry.computeVertexNormals(); plane.geometry.computeBoundingSphere();
    const tex = sandTexture();
    plane.material = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.2, roughness: 1,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .07 });
    plane.receiveShadow = true;
  }
  const down = new THREE.Raycaster();
  const surfY = function (x, z) {   // root 기준 높이
    down.set(root.localToWorld(new V(x, 9, z)), new V(0, -1, 0));
    const h = down.intersectObject(plane, false)[0];
    return h ? root.worldToLocal(h.point.clone()).y : 0;
  };
  root.updateMatrixWorld(true); plane.updateMatrixWorld(true);

  // 소품 재질은 종류마다 한 번만 만들어 복제본이 같이 쓴다
  Object.keys(src).forEach(function (n) {
    floorGlow(src[n], .22, n === 'anemone' ? 'teal' : n === 'tube_worms' ? 'coral' : null);
  });
  const place = function (n, x, z, box, mode, yaw) {
    const a = fit(src[n], { box, mode, yaw: TRIPO_FRONT + yaw });
    a.position.set(x, surfY(x, z) - (n === 'brittle_star' || n === 'shells_pebbles' ? .01 : .04), z);
    root.add(a); return a;
  };

  FLOOR_PROPS.forEach(function (p) { place(...p); });

  // 잔돌 · 조개 · 작은 바위를 둘레에 흩뿌린다 (고정 시드라 매번 같은 배치). 평평한 곳과 카메라 앞 가운데는 비운다
  let seed = 7;
  const r1 = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const SCATTER = [
    ['rock_b', [.45, .14, .35], 'w', .22, .5], ['rock_a', [.3, .4, .25], 'h', .25, .55],
    ['shells_pebbles', [.4, .08, .35], 'w', .3, .5], ['brittle_star', [.32, .04, .32], 'w', .26, .4],
    ['rock_b', [.7, .22, .5], 'w', .45, .8], ['anemone', [.22, .2, .22], 'h', .15, .25],
  ];
  const taken = FLOOR_PROPS.map(function (p) { return [p[1], p[2]]; });
  for (let i = 0, n = 0; n < 34 && i < 400; i++) {
    const a = r1() * 6.283, r = 2.9 + r1() * 6, x = .5 + Math.cos(a) * r, z = .3 + Math.sin(a) * r;
    const [m, box, mode, lo, hi] = SCATTER[n % SCATTER.length], k = (lo + r1() * (hi - lo)) / (mode === 'h' ? box[1] : box[0]);
    if (z > 1.2 && Math.abs(x) < 4.5) continue;
    if (taken.some(function ([tx, tz]) { return Math.hypot(tx - x, tz - z) < .9; })) continue;
    taken.push([x, z]); n++;
    place(m, x, z, box.map(function (v) { return v * k; }), mode, r1() * 6.283);
  }

  // 뒤쪽 먼 바위 실루엣: 바닥 판 바깥(기존 바닥 위)에 크게 놓아 깊이감을 준다
  [[-9, -11, 3.2, .3], [-3.5, -13, 2.4, 1.9], [3, -12.5, 3.6, 2.8], [9.5, -10.5, 2.6, 1.1], [13, -6, 2.0, .4], [-13, -5.5, 2.2, 2.2]]
    .forEach(function ([x, z, h, yaw]) { place('rock_a', x, z, [9, h, 9], 'h', yaw).position.y -= .15; });
  place('rock_b', 6.5, -10, [3.2, .9, 2.2], 'w', .6);
  place('rock_b', -6.8, -9.4, [2.8, .8, 2], 'w', 2.1);

  // 발광 줄기: 평평한 곳 안에 있는 것은 바깥으로 밀고, 바닥 판 표면 높이에 맞춘다
  const inst = floorG.children.filter(function (o) { return o.isInstancedMesh; });
  if (inst.length === 2) {
    const [stems, tips] = inst, m = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new V(), sc = new V();
    for (let i = 0; i < stems.count; i++) {
      stems.getMatrixAt(i, m); m.decompose(ps, q, sc);
      let x = ps.x - UX.x - .5, z = ps.z - UX.z - .3;
      const r = Math.hypot(x, z);
      if (r < 3.2) { const k = 3.2 / Math.max(r, .01); x *= k; z *= k; }
      x += .5; z += .3;
      const h = sc.y, y = FLOOR_Y + surfY(x, z);
      m.compose(ps.set(UX.x + x, y + h / 2, UX.z + z), q, sc); stems.setMatrixAt(i, m);
      tips.getMatrixAt(i, m); m.decompose(ps, q, sc);
      m.compose(ps.set(UX.x + x, y + h, UX.z + z), q, sc); tips.setMatrixAt(i, m);
    }
    stems.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
    stems.computeBoundingSphere(); tips.computeBoundingSphere();
  }
}

/* ---------------- 섬 세트 (WORK4) ----------------
   섬 지형 · 야자수 3 · 덤불 4 · 해안 바위 3 · 부두를 Tripo 모델로 바꾼다.
   - 섬은 부두가 가장자리에서 시작하도록 중심을 부두 반대쪽(-DIR)으로 1.4m 옮기고, 모래 테두리가 수면(0) 바로 위에 오게 놓는다
   - 기존 노이즈 지형은 물 위로 나온 부분만 -0.7m 아래로 눌러 물속 받침으로 남긴다(얕은 바다 · 해저 절벽은 그대로)
   - 부두 판자 윗면 = 0.89 (잠수부가 서는 높이, diver.js의 S) */
async function swapIsland() {
  const [isl, pa, pb, bush, dock, srock] = await Promise.all(['island', 'palm_a', 'palm_b', 'bush', 'dock', 'shore_rock'].map(get));
  const C = ISLE.clone().addScaledVector(DIR, -1.4);
  const island = fit(isl, { box: [9, 99, 9], mode: 'w', yaw: TRIPO_FRONT + .6 });
  const ih = new THREE.Box3().setFromObject(island).getSize(new V()).y;
  island.position.set(C.x, .32 - ih * .48, C.z);   // 모래 테두리(아래에서 48% 높이)를 수면 위 0.32에
  isleBase.add(island); island.updateMatrixWorld(true);
  const down = new THREE.Raycaster();
  const topY = function (x, z) {
    down.set(new V(x, 20, z), new V(0, -1, 0));
    const h = down.intersectObject(island, true)[0];
    return h ? h.point.y : null;
  };
  // 기존 지형: 물 위로 나온 곳을 눌러 Tripo 섬 아래로
  const T = isleProc.terrain;
  if (T) {
    const p = T.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > -.7) p.setY(i, -.7 - (p.getY(i) + .7) * .05);
    p.needsUpdate = true; T.geometry.computeVertexNormals();
  }
  isleProc.rocks.concat(isleProc.bushes, isleProc.dock).forEach(function (o) { o.visible = false; });

  // 야자수: 기존 세 그루 자리(그룹)를 그대로 쓰고 안의 절차적 메시만 숨긴다. 흔들림은 모델 전체에 아주 작게
  palms.forEach(function (pg, i) {
    pg.traverse(function (o) { if (o.isMesh) o.visible = false; });
    const y = topY(pg.position.x, pg.position.z);
    if (y !== null) pg.position.y = y - .05;
    const h = [3.6, 3.0, 2.6][i] || 3;
    const t = fit(i % 2 ? pb : pa, { box: [99, h, 99], mode: 'h', yaw: TRIPO_FRONT + i * 2.1 });
    pg.add(t);
    updaters.push(function () { const s = performance.now() / 1000; t.rotation.z = Math.sin(s * .7 + i) * .015; t.rotation.x = Math.sin(s * .9 + i * 2) * .012; });
  });
  // 덤불 · 해안 바위: 섬 위 고정 자리 (C 기준, 단위 m)
  [[-.4, 1.6, .9, .3], [1.3, -1.2, .75, 1.7], [-1.9, -1.0, .8, 3.1], [-.2, -2.3, .65, 4.4]].forEach(function ([dx, dz, w, yaw]) {
    const x = C.x + dx, z = C.z + dz, y = topY(x, z); if (y === null) return;
    const b = fit(bush, { box: [w, 99, w], mode: 'w', yaw }); b.position.set(x, y - .06, z); isleTop.add(b);
  });
  [[2.2, 3.4, 1.3, .4], [-2.6, 3.4, 1.1, 2.2], [4.0, -1.4, 1.0, 4.0]].forEach(function ([ang, r, w, yaw]) {   // 각도는 DIR 기준(부두 쪽은 비움)
    const a0 = Math.atan2(DIR.z, DIR.x) + ang, x = C.x + Math.cos(a0) * r, z = C.z + Math.sin(a0) * r, y = topY(x, z);
    const b = fit(srock, { box: [w, 99, w], mode: 'w', yaw }); b.position.set(x, (y === null ? .1 : y) - .15, z); isleBase.add(b);
  });
  // 부두: 긴 축(원본 X)을 DIR로, 길이 2.8m, 판자 윗면 0.89
  const d = fit(dock, { box: [2.8, 99, 99], mode: 'w', yaw: 0 });
  d.rotation.y = -Math.atan2(DIR.z, DIR.x);
  const mid = SPOT.clone().addScaledVector(DIR, 1.25);
  d.position.set(mid.x, 0, mid.z); isleBase.add(d); d.updateMatrixWorld(true);
  down.set(new V(mid.x, 20, mid.z), new V(0, -1, 0));
  const hit = down.intersectObject(d, true)[0];
  d.position.y = .89 - (hit ? hit.point.y : .5);
}

/* ---------------- 실행 ---------------- */
export async function loadTripoModels() {
  if (Q.has('oldModels')) return;
  const jobs = [];
  relicObjs.forEach(function (obj, i) {
    const fn = RELIC[RELICS[i].model], P = obj.userData.parts;
    if (!fn || !P) return;
    jobs.push(fn(obj, P).then(function (parts) { parts.forEach(function (p) { glow(p, function () { return obj.userData.k; }, 0, .35); }); }));
  });
  creatObjs.forEach(function (g, i) {
    const fn = CREAT[CREATURES[i].model], P = g.userData.parts;
    if (!fn || !P) return;
    jobs.push(fn(g, P).then(function (r) { r.parts.forEach(function (p) { glow(p, function () { return g.userData.k; }, r.base, r.gain); }); }));
  });
  jobs.push(swapBottle(), swapLedges(), swapFish(), swapSeafloor(), swapIsland());
  const res = await Promise.allSettled(jobs);
  res.forEach(function (r) { if (r.status === 'rejected') console.warn('Tripo 모델 교체 실패', r.reason); });
}
export function updateTripo() { const dt = Math.min(.05, clock.getDelta()); for (const m of mixers) m.update(dt); for (const f of updaters) f(); }
