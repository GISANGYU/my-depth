/* =========================================================
   잠수부 GLB 교체 (기말 디벨롭 4단계 테스트)
   - assets/models/diver_t1.glb: Tripo 모델 + Diver_Rig(본 15개). 액션은 아직 없음(T2 예정)
   - 기존 절차적 잠수부(diver.js)는 숨긴 채 그대로 포즈를 계산하고,
     매 프레임 팔 · 다리 마디의 방향을 GLB 본에 옮겨 붙인다(방향 리타깃)
   - 눈 표정 셰이더 원판은 GLB 헬멧 창 앞으로 옮겨 표정을 유지한다
   - ?oldDiver 를 붙이면 예전 모델 그대로
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Q } from '../config.js';
import { D, eyeU, HOSE_AT, BUB_AT } from './diver.js';

const URL_GLB = 'assets/models/diver_t1.glb';

// 눈 원판 (헬멧 창 측정값 기준): 눈 높이, 앞면 위치, 곡률 반지름, 원판 반지름
// 창 면은 위쪽이 평평해서, 원판을 창 전체 크기로 만들면 위쪽이 창 면과 같은 깊이가 되어 깜빡였다(z-fighting).
// 눈 주변만 덮는 작은 원판을 창 면보다 1cm 이상 앞에 두고, 눈 빛만 더하기 혼합으로 그린다.
const WIN = { y: .742, apexZ: .522, R: .60, r: .20 };
// GLB 호스 연결구 · 기포 위치 (D.head 기준 로컬 좌표, D.head는 y .93)
const HOSE_LOCAL = new THREE.Vector3(0, .5815 - .93, -.40);
const BUB_LOCAL = new THREE.Vector3(.08, 1.18 - .93, -.30);

export let diverModel = null;
const pairs = [];            // { p0, p1 (절차적 본), g, gChild, dir0, rest0 }

function findBone(root, name) {
  return root.getObjectByName(name) || root.getObjectByName(name.replace('.', ''));
}

// 눈 원판: 창의 볼록한 면을 따라 휘게 만들고, UV는 평면 투영(0~1)
function eyeDisc() {
  const g = new THREE.RingGeometry(.0001, WIN.r, 48, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sqrt(Math.max(0, WIN.R * WIN.R - x * x - y * y)) - WIN.R);
  }
  g.computeVertexNormals();
  // 원래 셰이더는 원판 반지름 .4 기준(눈 간격 ±.065). 원판이 작아진 만큼 눈 크기를 맞추고(.8→.29),
  // 검은 바탕을 빼고 눈 빛만 남긴다 → 텍스처의 어두운 창 위에 더해진다
  const fs = D.eyes.material.fragmentShader
    .replace('(vUv-.5)*.8', '(vUv-.5)*.29')
    .replace('vec3 c=vec3(.0006,.0018,.0037)+', 'vec3 c=');
  if (fs === D.eyes.material.fragmentShader) console.warn('눈 셰이더 치환 실패');
  const m = new THREE.ShaderMaterial({
    uniforms: eyeU, vertexShader: D.eyes.material.vertexShader, fragmentShader: fs,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(0, WIN.y, WIN.apexZ);
  mesh.renderOrder = 2;
  return mesh;
}

export async function loadDiverModel() {
  if (Q.has('oldDiver')) return null;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let gltf;
  try { gltf = await loader.loadAsync(URL_GLB); }
  catch (e) { console.warn('diver_t1.glb 로드 실패, 예전 모델 사용', e); return null; }

  const model = gltf.scene;
  model.traverse(function (o) {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material.side = THREE.DoubleSide; }   // 붙은 면을 떼어 낸 틈으로 배경이 뚫려 보이지 않게
  });

  // 예전 모델의 보이는 부품 숨기기 (램프 조명은 남긴다)
  D.body.traverse(function (o) { if (o.isMesh) o.visible = false; });

  D.root.add(model);
  D.root.updateMatrixWorld(true);

  // 절차적 팔 · 다리를 GLB 관절 위치와 길이에 맞춘다 → 손 위치(물살 입자)도 맞아진다
  const inv = new THREE.Matrix4().copy(D.root.matrixWorld).invert();
  const local = function (o) { return o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); };
  const sides = [['R', 0], ['L', 1]];               // 절차적 index 0 = 화면 기준 -x = 캐릭터 오른쪽(.R)
  const limbs = [['arms', 'upperarm', 'forearm', 'hand'], ['legs', 'thigh', 'shin', 'foot']];
  const qRoot = new THREE.Quaternion();
  D.root.getWorldQuaternion(qRoot); qRoot.invert();

  for (const [key, a, b, c] of limbs) for (const [side, i] of sides) {
    const gA = findBone(model, a + '.' + side), gB = findBone(model, b + '.' + side), gC = findBone(model, c + '.' + side);
    if (!gA || !gB || !gC) { console.warn('본을 찾지 못함', a, side); continue; }
    const pA = local(gA), pB = local(gB), pC = local(gC);
    const L = D[key][i];
    L.mesh.position.copy(pA);
    L.bones[1].position.set(0, -pA.distanceTo(pB), 0);
    L.bones[2].position.set(0, -pB.distanceTo(pC), 0);
    const rest = function (g) { return qRoot.clone().multiply(g.getWorldQuaternion(new THREE.Quaternion())); };
    pairs.push({ p0: L.bones[0], p1: L.bones[1], g: gA, dir0: pB.clone().sub(pA).normalize(), rest0: rest(gA) });
    pairs.push({ p0: L.bones[1], p1: L.bones[2], g: gB, dir0: pC.clone().sub(pB).normalize(), rest0: rest(gB) });
  }

  // 램프: GLB LampSocket 위치로 옮긴다 (방향은 몸 기준 그대로)
  const socket = model.getObjectByName('LampSocket'), head = findBone(model, 'head');
  if (socket && head) {
    D.lampG.position.copy(local(socket)).add(new THREE.Vector3(0, 0, .01));
    D.lampG.quaternion.identity();
    D.root.add(D.lampG); D.root.updateMatrixWorld(true);
    head.attach(D.lampG);
    const lens = D.lampG.children.find(function (o) { return o.isMesh && o.material === D.lensM; });
    if (lens) { lens.visible = true; lens.position.set(0, 0, 0); lens.scale.setScalar(.8); D.lensM.color.set(0xf3e6c4); }
  }

  // 눈: 헬멧 본에 붙인다
  const eyes = eyeDisc();
  D.root.add(eyes); D.root.updateMatrixWorld(true);
  (head || D.root).attach(eyes);

  HOSE_AT.copy(HOSE_LOCAL);
  BUB_AT.copy(BUB_LOCAL);

  diverModel = model;
  if (Q.has('debug')) window.__diver = { model, D, pairs, THREE };   // 확인용
  return model;
}

// 매 프레임: 절차적 마디 방향 → GLB 본 회전
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _m = new THREE.Matrix4();
export function updateDiverModel() {
  if (!diverModel) return;
  D.root.updateMatrixWorld(true);
  _m.copy(D.root.matrixWorld).invert();
  D.root.getWorldQuaternion(_qr).invert();
  for (const p of pairs) {
    p.p0.getWorldPosition(_a).applyMatrix4(_m);
    p.p1.getWorldPosition(_b).applyMatrix4(_m);
    _d.subVectors(_b, _a).normalize();
    _q.setFromUnitVectors(p.dir0, _d).multiply(p.rest0);                 // 목표 회전 (D.root 기준)
    p.g.parent.getWorldQuaternion(_qp);
    _qp.premultiply(_qr).invert();                                       // 부모 회전 (D.root 기준)의 역
    p.g.quaternion.copy(_qp.multiply(_q));
    p.g.updateMatrixWorld(true);
  }
}
