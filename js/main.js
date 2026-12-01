import * as THREE from 'three';
import { buildWorld, U, terrainH, riverX, isStreet, isSunflower, isWheat, HILL, MILL, IRIS, ORCH, ROOM, NCAFE, STILL, BEACH, VINE, POPPY, COT } from './world.js';
import { makeSky, makeSkyStrokes } from './sky.js';
import { makePost } from './post.js';
import { makeHuman } from './human.js';
import { NPCs, lerpAng, angDiff } from './npc.js';
import { Sound } from './audio.js';

const $ = s => document.querySelector(s);
// TV 모드: 주소에 ?tv 를 붙이거나 스마트TV 브라우저로 접속하면 켜진다 (?tv=0 으로 끄기)
const _q = new URLSearchParams(location.search);
const TV = _q.has('tv') ? _q.get('tv') !== '0' : /Web0S|webOS|SMART-TV|SmartTV|Tizen|NetCast|BRAVIA|AFT[A-Z]/i.test(navigator.userAgent);
const ui = {
  start: $('#start'), startMsg: $('#startMsg'), place: $('#place'), placeName: $('#placeName'), placeSub: $('#placeSub'),
  prompt: $('#prompt'), dialog: $('#dialog'), dName: $('#dName'), dText: $('#dText'), help: $('#help'),
  bag: $('#bag'), toast: $('#toast'), paint: $('#painting'), paintImg: $('#paintImg'), paintTitle: $('#paintTitle'),
  scenes: $('#scenes'), asmrSw: $('#asmrSwitch'), fsSw: $('#fsSwitch'), sbName: $('#sbName'),
};

// ---------- 렌더러 ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const QUALITY = [{ name: '낮음', pr: 0.8, shadow: false }, { name: '보통', pr: 1.25, shadow: true }, { name: '높음', pr: 2, shadow: true }];
let qi = 1;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
scene.fog = new THREE.Fog(0xaabbd0, 70, 340);
if (TV) renderer.shadowMap.enabled = false;
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
rt.depthTexture = new THREE.DepthTexture(1, 1);
const rtOld = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });   // 전환용: 이전 그림 한 장
const post = makePost({ lite: TV });
post.mat.uniforms.tColor.value = rt.texture; post.mat.uniforms.tDepth.value = rt.depthTexture; post.mat.uniforms.tOld.value = rtOld.texture;
let paintT = 1, lastPaintMode = -1, scanOn = false;
// 가로 고정이 안 되는 기기(아이폰 등): '전체화면·가로' 스위치가 켜져 있고 화면이 세로면, 화면 전체를 90도 돌려 가로로 그린다
let fsWanted = false;
// 실제로 보이는 화면 크기. 아이폰은 홈 화면 앱(전체화면)에서 innerHeight가 실제 화면보다 작게 나올 때가 있어
// 그대로 쓰면 돌려 그린 화면 아래에 빈 띠가 남는다 → 화면을 꽉 채운 기준 상자와 기기 화면 크기로 바로잡는다.
const vpProbe = document.createElement('div');
vpProbe.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;visibility:hidden;pointer-events:none;z-index:-1';
document.documentElement.appendChild(vpProbe);
let vpW = innerWidth, vpH = innerHeight;
function vpSize() {
  const r = vpProbe.getBoundingClientRect();
  let w = Math.max(r.width, innerWidth, document.documentElement.clientWidth), h = Math.max(r.height, innerHeight, document.documentElement.clientHeight);
  if (navigator.standalone && window.screen) {                 // 홈 화면 앱: 상태 표시줄 아래까지 화면 전체가 앱의 것
    const sl = Math.max(screen.width, screen.height), ss = Math.min(screen.width, screen.height);
    if (h >= w) { h = Math.max(h, sl); w = Math.max(w, ss); } else { w = Math.max(w, sl); h = Math.max(h, ss); }
  }
  vpW = Math.round(w); vpH = Math.round(h);
}
function updateRot() {
  vpSize();
  const want = fsWanted && vpH > vpW, b = document.body;
  b.classList.toggle('rot', want);
  b.style.width = want ? vpH + 'px' : ''; b.style.height = want ? vpW + 'px' : '';
}
function resize() {
  // TV: 내부 해상도를 가로 약 960픽셀로 고정해 부담을 줄인다
  updateRot();
  const pr = TV ? Math.min(1, 960 / vpW) : Math.min(window.devicePixelRatio, QUALITY[qi].pr);
  const rot = document.body.classList.contains('rot'), vw = rot ? vpH : vpW, vh = rot ? vpW : vpH;
  renderer.setPixelRatio(pr); renderer.setSize(vw, vh, false);
  const w = Math.floor(vw * pr), h = Math.floor(vh * pr);
  rt.setSize(w, h); rtOld.setSize(w, h); post.mat.uniforms.uRes.value.set(w, h);
  post.mat.uniforms.uStroke.value = 0.034; post.mat.uniforms.uKuwa.value = 1.25 * pr;
  post.mat.uniforms.uPr.value = pr;
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
}
// 캔버스 재질 강도 (B 키)
const CANVAS = [['끔', 0], ['약하게', 0.5], ['보통', 1], ['진하게', 1.5]];
let ci = 2;
addEventListener('resize', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', () => resize());
// 아이폰은 화면 크기가 바뀌어도 알려 주지 않을 때가 있어, 가끔 직접 재 보고 달라졌으면 다시 맞춘다
setInterval(() => { const w = vpW, h = vpH; vpSize(); if (w !== vpW || h !== vpH) resize(); }, 700);

// ---------- 빛 ----------
const hemi = new THREE.HemisphereLight(0x9fb4e8, 0x6a5a30, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6); sun.castShadow = !TV;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 320 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const sky = makeSky(); scene.add(sky.mesh);
const skyStrokes = TV ? makeSkyStrokes(sky.mat.uniforms, 5200, 1.6) : makeSkyStrokes(sky.mat.uniforms); scene.add(skyStrokes);

// ---------- 그림별 스테이지 ----------
// 각 스테이지 = 원작 한 점. spawn/face: 원작 구도에 가까운 시작점, bound: 걸어 다닐 수 있는 범위, tour: ASMR 자동 감상 동선
const FAR = (x, y, z) => [x * 300, y * 300, z * 300];
const rb = z => riverX(z) - 12.6; // 강변 산책로
const rectBound = (x0, x1, z0, z1) => p => { const x = Math.max(x0, Math.min(x1, p.x)), z = Math.max(z0, Math.min(z1, p.z)); const c = x !== p.x || z !== p.z; p.x = x; p.z = z; return c; };
const circle = (cx, cz, r) => p => { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d > r) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; return true; } return false; };
const SCENES = [
  {
    name: '밤의 카페 테라스', sub: 'Terrasse du café le soir · 1888', hour: 21.5, spawn: [0.5, -8.2], face: [13, -13.2], pitch: 0.02, dist: 5.2,
    bound: circle(6, -5, 18),
    tour: [
      { p: [0.5, -8.2], look: [12, 2.2, -14.5], wait: 9 },
      { p: [5.2, -10.0], look: [12, 3.2, -15.5], wait: 6 },
      { p: [11.5, -10.1], look: [12, 1.3, -15.5], wait: 9 },
      { p: [17.6, -9.6], look: [9, 1.6, -14.5], wait: 7 },
      { p: [15, -4], look: FAR(0.1, 0.5, -0.86), wait: 9 },
      { p: [4.2, -3.2], look: [0, 1.6, 0], wait: 6 },
      { p: [-4.5, -7.5], look: [12, 2.6, -14.5], wait: 10 },
    ],
  },
  {
    name: '별이 빛나는 밤', sub: 'La Nuit étoilée · 1889', hour: 22.5, spawn: [HILL.x + 9, HILL.z + 13], face: [0, -72], pitch: -0.1, dist: 6.5,
    bound: circle(HILL.x + 4, HILL.z + 8, 22),
    tour: [
      { p: [HILL.x + 9, HILL.z + 13], look: [0, 22, -78], wait: 12 },
      { p: [HILL.x + 13, HILL.z + 6], look: FAR(0.12, 0.42, -0.9), wait: 12 },
      { p: [HILL.x + 4, HILL.z + 15], look: FAR(0.6, 0.55, -0.6), wait: 11 },
      { p: [HILL.x - 3, HILL.z + 13], look: [HILL.x - 6, 22, HILL.z + 4], wait: 8 },
      { p: [HILL.x + 2, HILL.z + 16], look: [10, 14, -60], wait: 12 },
    ],
  },
  {
    name: '사이프러스가 있는 밀밭', sub: 'Champ de blé avec cyprès · 1889', hour: 14.5, spawn: [0.3, 63], face: [-1, 100], pitch: 0.0, dist: 6,
    bound: circle(0, 94, 37),
    tour: [
      { p: [0.3, 63], look: [-4, 7, 90], wait: 9 },
      { p: [0, 80], look: [-30, 2, 80], wait: 8 },
      { p: [0.5, 96], look: [10, 16, 112], wait: 10 },
      { p: [-0.5, 112], look: [26, 2, 104], wait: 7 },
      { p: [0, 124], look: [0, 22, 0], wait: 10 },
    ],
  },
  {
    name: '해바라기 들판', sub: 'Champ de tournesols · 1888', hour: 9.5, spawn: [89.5, 0], face: [120, -3], pitch: 0.0, dist: 5.5,
    bound: circle(116, -2, 31),
    tour: [
      { p: [89.5, 0.5], look: [100, 1.6, -8], wait: 8 },
      { p: [102, 0], look: [112, 1.5, 9], wait: 9 },
      { p: [116, -0.5], look: [128, 1.6, -10], wait: 9 },
      { p: [130, 0.3], look: FAR(0.6, 0.45, 0.4), wait: 8 },
      { p: [140, 0], look: [110, 4, 0], wait: 10 },
    ],
  },
  {
    name: '랑글루아 다리', sub: 'Le Pont de Langlois · 1888', hour: 11, spawn: [59.5, 15.5], face: [riverX(0), -1], pitch: 0.0, dist: 6,
    bound: circle(riverX(0) - 3, 3, 24),
    tour: [
      { p: [59.5, 15.5], look: [riverX(0), 3, 0], wait: 10 },
      { p: [62.0, 12.6], look: [riverX(10) - 9, 0.2, 10.2], wait: 8 },
      { p: [61.6, 0.6], look: [riverX(0), 4.5, 0], wait: 6 },
      { p: [riverX(0) - 1, 0.9], look: [riverX(-60), -0.8, -60], wait: 11 },
      { p: [riverX(0) + 9.5, 0], look: [110, 3, -8], wait: 8 },
      { p: [riverX(0) + 1, -0.9], look: [riverX(50), -0.8, 50], wait: 10 },
    ],
  },
  {
    name: '론 강의 별이 빛나는 밤', sub: 'Nuit étoilée sur le Rhône · 1888', hour: 23, spawn: [rb(38), 38], face: [riverX(6) - 4, 6], pitch: -0.04, dist: 6,
    bound: p => { let c = false; const z = Math.max(-47, Math.min(47, p.z)); if (z !== p.z) { p.z = z; c = true; } const x0 = riverX(p.z) - 24, x1 = riverX(p.z) - 7.4; if (p.x < x0) { p.x = x0; c = true; } if (p.x > x1) { p.x = x1; c = true; } return c; },
    tour: [
      { p: [rb(38), 38], look: [riverX(8) - 2, 0.5, 8], wait: 11 },
      { p: [rb(20), 20], look: [riverX(26) - 3, -0.8, 26], wait: 9 },
      { p: [rb(4) - 2, 5], look: FAR(0.75, 0.45, -0.45), wait: 11 },
      { p: [rb(-10), -10], look: [riverX(-16) - 4, -0.8, -16], wait: 9 },
      { p: [rb(-34), -34], look: [riverX(0), 3, 0], wait: 11 },
    ],
  },
  {
    name: '노란 집', sub: 'La Maison jaune · 1888', hour: 13, spawn: [5.5, 5.5], face: [22, 11], pitch: 0.0, dist: 6,
    bound: circle(6, 4, 18),
    tour: [
      { p: [5.5, 5.5], look: [23, 4.5, 11.5], wait: 10 },
      { p: [13.5, 8], look: [19, 3, 13], wait: 8 },
      { p: [14.5, 13.5], look: [18.6, 1.6, 11.5], wait: 7 },
      { p: [6, 12.5], look: FAR(0.5, 0.5, 0.3), wait: 8 },
      { p: [-3.5, 4], look: [0, 1.8, 0], wait: 7 },
      { p: [-6, 9], look: [23, 6, 8], wait: 10 },
    ],
  },
  {
    name: '까마귀가 나는 밀밭', sub: 'Champ de blé aux corbeaux · 1890', hour: 18.0, spawn: [0.4, 100], face: [-14, 122], pitch: 0.0, dist: 6,
    bound: circle(0, 108, 27),
    tour: [
      { p: [0.4, 100], look: [-34, 7, 138], wait: 10 },
      { p: [-0.4, 112], look: FAR(-0.9, 0.12, 0.25), wait: 11 },
      { p: [0.6, 124], look: [-6, 13, 100], wait: 10 },
      { p: [0, 108], look: [30, 3, 118], wait: 9 },
    ],
  },
  {
    name: '올리브 나무', sub: 'Les Oliviers · 1889', hour: 15, spawn: [-86, 3.5], face: [-112, 12], pitch: 0.0, dist: 6,
    bound: circle(-100, 8, 28),
    tour: [
      { p: [-86, 3.5], look: [-108, 5, 20], wait: 10 },
      { p: [-83.5, 12.5], look: [-78, 1.3, 9.6], wait: 8 },
      { p: [-97, 2.5], look: FAR(-0.8, 0.22, -0.55), wait: 10 },
      { p: [-110, -2.5], look: [-118, 4, -22], wait: 9 },
      { p: [-103, 3], look: [-100, 5, 32], wait: 9 },
    ],
  },
  {
    name: '붓꽃', sub: 'Les Iris · 1889', hour: 10, spawn: [IRIS.x - 10.5, IRIS.z + 4], face: [IRIS.x, IRIS.z], pitch: 0.12, dist: 4.5,
    bound: circle(IRIS.x, IRIS.z, 14),
    tour: [
      { p: [IRIS.x - 10.5, IRIS.z + 4], look: [IRIS.x - 3, 0.5, IRIS.z], wait: 9 },
      { p: [IRIS.x - 5, IRIS.z + 7.5], look: [IRIS.x + 1, 0.4, IRIS.z + 1], wait: 9 },
      { p: [IRIS.x + 6, IRIS.z + 7], look: [IRIS.x + 2, 0.4, IRIS.z - 1], wait: 9 },
      { p: [IRIS.x + 11, IRIS.z - 1], look: [IRIS.x - 2, 0.5, IRIS.z], wait: 9 },
      { p: [IRIS.x + 2, IRIS.z - 7.5], look: [IRIS.x - 3, 0.5, IRIS.z + 2], wait: 9 },
    ],
  },
  {
    name: '오베르의 교회', sub: "L'Église d'Auvers-sur-Oise · 1890", hour: 16, spawn: [-3, -56.5], face: [0.5, -80], pitch: -0.12, dist: 6.5,
    bound: circle(0, -63, 13),
    tour: [
      { p: [-3, -56.5], look: [0, 13, -79], wait: 11 },
      { p: [4.5, -62], look: [0, 24, -77.5], wait: 9 },
      { p: [6.5, -69.5], look: [0, 7, -78], wait: 8 },
      { p: [-6.5, -68], look: [0, 17, -80], wait: 9 },
      { p: [0, -59], look: FAR(0, 0.55, -0.84), wait: 10 },
    ],
  },
  {
    name: '물랭 드 라 갈레트', sub: 'Le Moulin de la Galette · 1886', hour: 13, spawn: [MILL.x + 5, MILL.z + 17], face: [MILL.x, MILL.z], pitch: -0.14, dist: 6.5,
    bound: circle(MILL.x, MILL.z + 6, 22),
    tour: [
      { p: [MILL.x + 5, MILL.z + 17], look: [MILL.x, terrainH(MILL.x, MILL.z) + 8, MILL.z], wait: 11 },
      { p: [MILL.x - 8, MILL.z + 12], look: [MILL.x, terrainH(MILL.x, MILL.z) + 9, MILL.z + 2], wait: 10 },
      { p: [MILL.x + 11, MILL.z + 7], look: [MILL.x, terrainH(MILL.x, MILL.z) + 7, MILL.z], wait: 9 },
      { p: [MILL.x + 7, MILL.z + 19], look: [0, 14, -20], wait: 11 },
    ],
  },
  {
    name: '꽃 피는 아몬드 나무', sub: 'Amandier en fleurs · 1890', hour: 10.5, spawn: [ORCH.x + 2.5, ORCH.z + 12], face: [ORCH.x, ORCH.z], pitch: -0.2, dist: 5.5,
    bound: circle(ORCH.x, ORCH.z, 16),
    tour: [
      { p: [ORCH.x + 2.5, ORCH.z + 12], look: [ORCH.x, terrainH(ORCH.x, ORCH.z) + 4, ORCH.z], wait: 10 },
      { p: [ORCH.x + 1.6, ORCH.z + 1.8], look: [ORCH.x + 0.5, terrainH(ORCH.x, ORCH.z) + 6, ORCH.z + 0.5], wait: 12 },
      { p: [ORCH.x - 5, ORCH.z - 3.5], look: [ORCH.x - 8, terrainH(ORCH.x, ORCH.z) + 4.5, ORCH.z - 1], wait: 10 },
      { p: [ORCH.x + 5.5, ORCH.z - 4], look: FAR(0.3, 0.7, -0.6), wait: 10 },
    ],
  },
  {
    name: '아를의 침실', sub: 'La Chambre à Arles · 1888', hour: 11, spawn: [ROOM.x - 0.55, ROOM.z + 2.2], spawnY: ROOM.y, face: [ROOM.x + 0.1, ROOM.z - 2.8], pitch: 0.16, dist: 2.3,
    bound: p => { const x = Math.max(ROOM.x - 1.75, Math.min(ROOM.x + 1.75, p.x)), z = Math.max(ROOM.z - 2.45, Math.min(ROOM.z + 2.45, p.z)); const c = x !== p.x || z !== p.z; p.x = x; p.z = z; return c; },
    tour: [
      { p: [ROOM.x - 0.55, ROOM.z + 2.3], look: [ROOM.x + 0.25, ROOM.y + 1.25, ROOM.z - 2.8], wait: 13 },
      { p: [ROOM.x - 0.75, ROOM.z + 0.4], look: [ROOM.x + 1.4, ROOM.y + 0.75, ROOM.z - 0.9], wait: 9 },
      { p: [ROOM.x - 0.5, ROOM.z - 1.5], look: [ROOM.x + 0.2, ROOM.y + 1.7, ROOM.z - 2.8], wait: 10 },
      { p: [ROOM.x - 0.6, ROOM.z - 0.6], look: [ROOM.x + 2.1, ROOM.y + 1.7, ROOM.z - 1.3], wait: 9 },
      { p: [ROOM.x - 0.9, ROOM.z + 1.2], look: [ROOM.x - 1.5, ROOM.y + 0.9, ROOM.z - 2.1], wait: 9 },
    ],
  },
  {
    name: '씨 뿌리는 사람', sub: "Le Semeur · 1888", hour: 17.0, spawn: [20, 96], face: [-40, 100], pitch: -0.02, dist: 6,
    bound: circle(8, 100, 30),
    tour: [
      { p: [20, 96], look: FAR(-0.95, 0.1, 0.1), wait: 11 },
      { p: [8, 104], look: [-30, 2, 110], wait: 9 },
      { p: [-6, 94], look: FAR(-0.9, 0.2, -0.25), wait: 10 },
    ],
  },
  {
    name: '삼나무와 별이 있는 길', sub: "Route avec un cyprès et une étoile · 1890", hour: 21.8, spawn: [1.2, 79], face: [-4.2, 62], pitch: -0.12, dist: 6.5,
    bound: circle(0, 82, 22),
    tour: [
      { p: [1.2, 79], look: [-4.2, 9, 67], wait: 11 },
      { p: [0.5, 89], look: [-4.5, 10, 78], wait: 10 },
      { p: [-0.5, 71], look: FAR(0.35, 0.55, -0.75), wait: 11 },
    ],
  },
  {
    name: '밤의 하얀 집', sub: "Maison blanche, la nuit · 1890", hour: 21.2, spawn: [-6, -5], face: [-11.5, -22], pitch: -0.08, dist: 6,
    bound: circle(-6, -6, 13),
    tour: [
      { p: [-6, -5], look: [-11.5, 4, -19], wait: 11 },
      { p: [-13, -11], look: [-11, 5.5, -19], wait: 9 },
      { p: [-3, -12.5], look: FAR(-0.62, 0.35, -0.7), wait: 10 },
    ],
  },
  {
    name: '수확', sub: "La Moisson · 1888", hour: 13.5, spawn: [-24, 70], face: [-36, 100], pitch: 0.0, dist: 6,
    bound: circle(-22, 92, 30),
    tour: [
      { p: [-24, 70], look: [-30, 2, 78], wait: 9 },
      { p: [-34, 87], look: [-42, 2.5, 96], wait: 9 },
      { p: [-22, 100], look: FAR(0.5, 0.15, 0.8), wait: 10 },
      { p: [-10, 84], look: [26, 2, 104], wait: 9 },
    ],
  },
  {
    name: '밤의 카페', sub: "Le Café de nuit · 1888", hour: 23.5, spawn: [NCAFE.x + 0.7, NCAFE.z + 4.2], face: [NCAFE.x - 0.3, NCAFE.z - 5], spawnY: NCAFE.y, pitch: 0.14, dist: 2.8,
    bound: rectBound(NCAFE.x - 3.0, NCAFE.x + 3.0, NCAFE.z - 4.5, NCAFE.z + 4.6),
    tour: [
      { p: [NCAFE.x + 0.7, NCAFE.z + 4.2], look: [NCAFE.x - 0.4, NCAFE.y + 1.1, NCAFE.z - 1], wait: 12 },
      { p: [NCAFE.x + 1.5, NCAFE.z + 1.6], look: [NCAFE.x - 0.6, NCAFE.y + 0.9, NCAFE.z + 0.5], wait: 9 },
      { p: [NCAFE.x + 0.9, NCAFE.z - 2.6], look: [NCAFE.x + 2.3, NCAFE.y + 1.3, NCAFE.z - 4.3], wait: 9 },
      { p: [NCAFE.x - 1.6, NCAFE.z - 2.2], look: [NCAFE.x, NCAFE.y + 2.7, NCAFE.z + 0.5], wait: 10 },
    ],
  },
  {
    name: '꽃병의 해바라기', sub: "Tournesols · 1888", hour: 12, spawn: [STILL.x - 1.5, STILL.z + 1.6], face: [STILL.x - 1.5, STILL.z - 2.2], spawnY: STILL.y, pitch: 0.0, dist: 2.2,
    bound: rectBound(STILL.x - 2.6, STILL.x + 2.6, STILL.z - 1.35, STILL.z + 2.1),
    tour: [
      { p: [STILL.x - 1.5, STILL.z + 1.6], look: [STILL.x - 1.5, STILL.y + 1.7, STILL.z - 2.05], wait: 12 },
      { p: [STILL.x - 0.8, STILL.z - 0.5], look: [STILL.x - 1.5, STILL.y + 1.75, STILL.z - 2.05], wait: 10 },
      { p: [STILL.x - 2.2, STILL.z - 0.3], look: [STILL.x - 1.45, STILL.y + 1.65, STILL.z - 2.05], wait: 10 },
    ],
  },
  {
    name: '고흐의 의자', sub: "La Chaise de Vincent · 1888", hour: 12, spawn: [STILL.x + 1.1, STILL.z + 1.8], face: [STILL.x + 1.7, STILL.z - 0.6], spawnY: STILL.y, pitch: 0.3, dist: 2.3,
    bound: rectBound(STILL.x - 2.6, STILL.x + 2.6, STILL.z - 1.35, STILL.z + 2.1),
    tour: [
      { p: [STILL.x + 1.1, STILL.z + 1.8], look: [STILL.x + 1.7, STILL.y + 0.5, STILL.z - 0.6], wait: 12 },
      { p: [STILL.x + 0.6, STILL.z + 0.3], look: [STILL.x + 1.7, STILL.y + 0.6, STILL.z - 0.6], wait: 10 },
      { p: [STILL.x + 2.3, STILL.z + 1.0], look: [STILL.x + 1.7, STILL.y + 0.5, STILL.z - 0.6], wait: 10 },
    ],
  },
  {
    name: '생트마리 해변의 고깃배', sub: "Bateaux de pêche sur la plage · 1888", hour: 9.5, spawn: [BEACH.x - 9, BEACH.z - 3], face: [BEACH.x + 2, BEACH.z + 3], spawnY: BEACH.y, pitch: 0.0, dist: 6,
    bound: rectBound(BEACH.x - 20, BEACH.x + 20, BEACH.z - 22, BEACH.z + 5.2),
    tour: [
      { p: [BEACH.x - 9, BEACH.z - 3], look: [BEACH.x, BEACH.y + 1.2, BEACH.z + 2.5], wait: 11 },
      { p: [BEACH.x - 0.5, BEACH.z - 3.8], look: [BEACH.x + 1.5, BEACH.y + 1, BEACH.z + 2.5], wait: 9 },
      { p: [BEACH.x + 10, BEACH.z - 1.5], look: [BEACH.x - 10, BEACH.y, BEACH.z + 60], wait: 11 },
      { p: [BEACH.x + 3, BEACH.z - 7], look: [BEACH.x - 4, BEACH.y + 1.6, BEACH.z + 2], wait: 9 },
    ],
  },
  {
    name: '아를의 붉은 포도밭', sub: "La Vigne rouge · 1888", hour: 17.6, spawn: [VINE.x + 15, VINE.z + 1.2], face: [VINE.x - 10, VINE.z], pitch: -0.02, dist: 6,
    bound: circle(VINE.x, VINE.z, 20),
    tour: [
      { p: [VINE.x + 15, VINE.z + 1.2], look: FAR(-0.95, 0.12, 0.0), wait: 11 },
      { p: [VINE.x + 3, VINE.z - 1.2], look: [VINE.x - 7, terrainH(VINE.x, VINE.z) + 1, VINE.z + 5], wait: 9 },
      { p: [VINE.x - 9, VINE.z + 1.2], look: FAR(-0.9, 0.2, 0.3), wait: 10 },
    ],
  },
  {
    name: '양귀비 들판', sub: "Champ de coquelicots · 1890", hour: 11, spawn: [POPPY.x - 12, POPPY.z - 6], face: [POPPY.x, POPPY.z], pitch: 0.06, dist: 5.5,
    bound: circle(POPPY.x, POPPY.z, 16),
    tour: [
      { p: [POPPY.x - 12, POPPY.z - 6], look: [POPPY.x, terrainH(POPPY.x, POPPY.z) + 0.5, POPPY.z], wait: 10 },
      { p: [POPPY.x - 2, POPPY.z + 3], look: [POPPY.x + 6, terrainH(POPPY.x + 6, POPPY.z + 6) + 0.4, POPPY.z + 6], wait: 10 },
      { p: [POPPY.x + 8, POPPY.z - 4], look: [0, 14, 0], wait: 10 },
    ],
  },
  {
    name: '코르드빌의 초가집', sub: "Chaumes de Cordeville · 1890", hour: 15, spawn: [COT.x + 2, COT.z + 15], face: [COT.x, COT.z - 5], pitch: -0.05, dist: 6.5,
    bound: circle(COT.x, COT.z + 5, 18),
    tour: [
      { p: [COT.x + 2, COT.z + 15], look: [COT.x, terrainH(COT.x, COT.z) + 4, COT.z - 6], wait: 11 },
      { p: [COT.x - 6, COT.z + 5], look: [COT.x - 9, terrainH(COT.x - 9, COT.z - 5) + 4, COT.z - 5], wait: 9 },
      { p: [COT.x + 7, COT.z + 4], look: [COT.x + 12, terrainH(COT.x + 12, COT.z - 4) + 4, COT.z - 4], wait: 9 },
      { p: [COT.x + 1, COT.z + 9], look: FAR(0.1, 0.5, -0.86), wait: 10 },
    ],
  },
];

const PATCH_OF = ['plaza', 'hill', 'wheat', 'sun', 'bridge', 'rhone', 'plaza', 'wheat', 'olive', 'iris', 'church', 'mill', 'orch', null, 'wheat', 'wheat', 'plaza', 'wheat', null, null, null, null, 'vine', 'poppy', 'cot'];

// ---------- 세계 ----------
const sound = new Sound();
let W, npcs, player;
const state = { started: false, hour: 21.5, night: 0, day: 1, dusk: 0, dialog: null, painting: false, help: false, sunflowers: 0, sitting: null, capture: null, si: 0, fading: false, edgeT: -99 };
const ASMR_SCENE_SEC = 15;
const asmr = { sceneT: 0, on: false, i: 0, phase: 'gaze', wait: 0, yaw: 0, pitch: 0, walked: 0, stuck: 0, t: 0, wake: null };

async function init() {
  await new Promise(r => setTimeout(r, 30));
  W = buildWorld(scene, { lite: TV });
  if (TV) W.lights.slice(2).forEach(l => { l.max = 0; l.light.visible = false; });   // 등불은 카페 것만 실제 빛으로
  npcs = new NPCs(scene, W);
  // 플레이어 (캐릭터 시트: 밀짚모자, 파란 코트, 황토 바지, 갈색 가방, 붉은 수염)
  const h = makeHuman({ coat: '#3d64a8', coatLong: true, shirt: '#efe6cf', pants: '#b08038', skin: '#ebbd98', hair: '#c8642a', beard: '#c25a26', hat: 'straw', bag: true, boots: '#5a3a22' });
  scene.add(h.root);
  player = { h, pos: new THREE.Vector3(0, 0, 14), vel: new THREE.Vector3(), yaw: Math.PI, vy: 0, grounded: true, speed: 0, lastGround: 0 };
  h.st.onStep = () => sound.step(surfaceAt(player.pos.x, player.pos.z));
  SCENES.forEach((s, i) => {
    const b = document.createElement('button'); b.textContent = `${i + 1}. ${s.name}`;
    b.addEventListener('click', e => { e.stopPropagation(); document.body.classList.remove('listopen'); if (state.started) goScene(i); b.blur(); });
    ui.scenes.appendChild(b);
  });
  applyScene(0);
  window.__v = { player, state, npcs, cam, asmr, SCENES, goScene, setAsmr, W, renderer, skipPaint() { paintT = 1; post.mat.uniforms.uPaint.value = 1; }, bench() { const gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < 8; i++) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return { ms: (performance.now() - t0) / 8, tris: renderer.info.render.triangles, size: [rt.width, rt.height] }; } };
  resize();
  ui.startMsg.textContent = TV ? '곧 시작합니다 · 리모컨 확인(OK) 버튼을 누르면 소리가 켜집니다' : '곧 시작합니다 · 화면을 누르면 바로 들어갑니다';
  ui.start.classList.add('ready');
  requestAnimationFrame(loop);
  // TV: 리모컨만으로 볼 수 있게 알아서 시작 → ASMR 자동 감상 + 표시 숨김
  // 타이틀이 잠시 보인 뒤 알아서 시작 (누르면 바로 시작)
  setTimeout(() => { if (!state.started) begin(); }, TV ? 3500 : 4500);
  // 자동으로 시작하면 브라우저가 소리를 막아 두므로, 처음 누르는 순간 소리를 깨운다
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { if (state.started && !TV) sound.start(); }, true);
}
const isNightHour = h => h >= 20.3 || h < 5.6;
function surfaceAt(x, z) { if (player && player.pos.y > 70) return 'wood'; if (Math.abs(z) < 2.3 && Math.abs(x - riverX(z)) < 11) return 'wood'; return isStreet(x, z) ? 'stone' : 'grass'; }

// 스테이지 적용 (즉시)
function applyScene(i) {
  const sc = SCENES[i]; state.si = i;
  if (state.sitting) { state.sitting.occupant = null; state.sitting = null; }
  if (state.dialog) closeDialog();
  state.hour = sc.hour;
  npcs.isNight = null; npcs.setNight(isNightHour(sc.hour), true);
  const p = player.pos; p.set(sc.spawn[0], 0, sc.spawn[1]); p.y = sc.spawnY ?? W.support(p.x, p.z, terrainH(p.x, p.z) + 0.6);
  player.vel.set(0, 0, 0); player.vy = 0; player.grounded = true;
  player.yaw = Math.atan2(sc.face[0] - p.x, sc.face[1] - p.z);
  cam.yaw = player.yaw + Math.PI; cam.pitch = sc.pitch ?? 0.05; cam.tdist = cam.dist = sc.dist ?? 6;
  cam.target.set(p.x, p.y + 1.55, p.z); lastCamInput = now;
  player.h.root.position.copy(p); player.h.body.rotation.y = player.yaw;
  [...ui.scenes.children].forEach((b, k) => b.classList.toggle('cur', k === i));
  ui.sbName.textContent = sc.name;
  // 이 그림의 바닥 붓자국만 켠다
  const pid = PATCH_OF[i]; for (const id in W.patches) W.patches[id].visible = id === pid;
  for (const id in (W.props || {})) for (const m of W.props[id]) m.visible = id === pid;
  if (asmr.on) tourStart();
}
function goScene(i, quiet) {
  if (state.fading) return;
  i = (i + SCENES.length) % SCENES.length;
  if (paintT < 0.35) return;                       // 방금 넘긴 그림이 어느 정도 칠해진 뒤에만
  keys.clear();
  // 지금 화면을 한 장 떠 두고, 그 위에 새 그림을 붓질로 칠해 나간다
  camera.updateMatrixWorld();
  renderer.setRenderTarget(rtOld); renderer.render(scene, camera); renderer.setRenderTarget(null);
  applyScene(i);
  paintT = 0; post.mat.uniforms.uPaint.value = 0;
  // 전환 방식은 매번 무작위 (직전과 같은 것은 피한다)
  let pm; do { pm = (Math.random() * 5) | 0; } while (pm === lastPaintMode); lastPaintMode = pm;
  post.mat.uniforms.uPaintMode.value = pm; post.mat.uniforms.uPaintSeed.value = Math.random() * 10;
  ui.place.classList.remove('on'); setTimeout(() => showPlace(SCENES[i]), 1300);
}

// ---------- 입력 ----------
const keys = new Set();
let lastCamInput = -10, now = 0;
const cam = { yaw: 0, pitch: 0.22, dist: 6.2, tdist: 6.2, target: new THREE.Vector3() };
// e.code(물리 키 위치)를 사용 → 한글 입력 상태에서도 WASD·Space가 동작
const keyOf = e => {
  if (e.code === 'NumpadEnter') return 'Enter';
  if (e.code && e.code.startsWith('Shift')) return 'Shift';
  if (e.code) return e.code;
  const kc = { 13: 'Enter', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 32: 'Space' }[e.keyCode];
  if (kc) return kc;
  return e.key === ' ' ? 'Space' : e.key;
};
addEventListener('keydown', e => {
  const k = keyOf(e);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(k)) e.preventDefault();
  if (!state.started) { if ((k === 'Enter' || k === 'Space') && W) begin(); return; }
  if (TV) {   // 리모컨: ← → 로 그림 넘기기, 확인(OK)으로 소리 켜기/끄기
    if (k === 'ArrowLeft') { goScene(state.si - 1); return; }
    if (k === 'ArrowRight') { goScene(state.si + 1); return; }
    if (k === 'Enter') { sound.start(); if (state.tvSoundOn) { sound.setMuted(!sound.muted); toast(sound.muted ? '소리 끔' : '소리 켬'); } else { state.tvSoundOn = true; sound.setMuted(false); toast('소리 켬'); } return; }
  }
  lastInput = now;
  if (e.repeat && !k.startsWith('Arrow') && !/^Key[WASDQE]$/.test(k) && k !== 'Shift') return;
  if (state.painting) {
    if (k === 'Enter' || k === 'Escape') closePainting();
    if (k === 'KeyS') savePainting();
    return;
  }
  // 어디서나: 스테이지 이동 · ASMR · 소리 · 품질
  if (k === 'KeyV') { setClean(!state.clean); return; }
  if (k === 'KeyF') { toggleFullscreen(); return; }
  if (k === 'KeyN') { scanOn = !scanOn; post.mat.uniforms.uScan.value = scanOn ? 1 : 0; toast(scanOn ? '스캔라인 켬' : '스캔라인 끔'); return; }
  if (k === 'KeyB') { ci = (ci + 1) % CANVAS.length; post.mat.uniforms.uCanvas.value = CANVAS[ci][1]; toast('캔버스 재질: ' + CANVAS[ci][0]); return; }
  const dm = /^(?:Digit|Numpad)([0-9])$/.exec(k);
  if (dm) { const n = dm[1] === '0' ? 9 : +dm[1] - 1; if (n < SCENES.length) goScene(n); return; }
  if (k === 'BracketRight' || k === 'Tab') { goScene(state.si + (e.shiftKey ? -1 : 1)); return; }
  if (k === 'BracketLeft' || k === 'Comma') { goScene(state.si - 1); return; }
  if (k === 'Period') { goScene(state.si + 1); return; }
  if (k === 'KeyR') { setAsmr(!asmr.on); return; }
  if (k === 'KeyM') { sound.setMuted(!sound.muted); toast(sound.muted ? '소리 끔' : '소리 켬'); return; }
  if (k === 'KeyG') { qi = (qi + 1) % QUALITY.length; sun.castShadow = QUALITY[qi].shadow; resize(); toast('그래픽: ' + QUALITY[qi].name); return; }
  if (k === 'KeyH') { toggleHelp(); return; }
  // 자동 감상이 기본. 걷기·시점·상호작용 키를 누르는 순간 직접 조작으로 바뀐다
  if (asmr.on) {
    if (/^(Key[WASDQE]|Arrow.*|Space|Enter|Escape)$/.test(k)) setAsmr(false);
    else return;
    if (k === 'Enter' || k === 'Escape') return;
  }
  if (k === 'Enter') { e.preventDefault(); onEnter(); return; }
  if (k === 'Escape') { if (state.dialog) closeDialog(); if (state.help) toggleHelp(); return; }
  keys.add(k);
  if (k === 'Space' && !state.dialog) jump();
  if (k === 'KeyT') skipTime();
  if (k === 'KeyH') toggleHelp();
  if (k === 'KeyP') requestPainting('스케치');
  if (k === 'KeyC') { cam.tdist = cam.tdist > 8 ? 4.2 : cam.tdist > 5 ? 10 : 6.2; }
});
addEventListener('keyup', e => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
let drag = null;
canvas.addEventListener('pointerdown', e => { if (!state.started || asmr.on) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  let ddx = e.clientX - drag.x, ddy = e.clientY - drag.y;
  if (document.body.classList.contains('rot')) [ddx, ddy] = [ddy, -ddx];   // 화면을 돌려 그릴 때는 손가락 방향도 돌린다
  cam.yaw -= ddx * 0.005; cam.pitch = Math.max(-0.25, Math.min(1.25, cam.pitch + ddy * 0.004));
  drag = { x: e.clientX, y: e.clientY }; lastCamInput = now;
});
canvas.addEventListener('pointerup', () => drag = null);
canvas.addEventListener('wheel', e => { cam.tdist = Math.max(2.5, Math.min(16, cam.tdist * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
ui.start.addEventListener('click', () => { if (W) begin(); });
$('#paintClose').addEventListener('click', closePainting);
$('#paintSave').addEventListener('click', savePainting);
ui.asmrSw.addEventListener('click', e => { e.stopPropagation(); if (state.started) setAsmr(!asmr.on); ui.asmrSw.blur(); });

// 조작부(스위치·그림 넘기기)는 평소에 숨겨져 있고, 화면을 누르면 몇 초 나타난다
let peekT = null, lastInput = 0;
function peek(ms = 6000) {
  document.body.classList.add('peek'); clearTimeout(peekT);
  peekT = setTimeout(() => { if (!document.body.classList.contains('listopen')) document.body.classList.remove('peek'); }, ms);
}
addEventListener('pointerdown', e => {
  lastInput = now;
  if (!state.started || TV) return;
  if (document.body.classList.contains('listopen') && !e.target.closest('#scenes, #sceneBar')) document.body.classList.remove('listopen');
  peek();
});
$('#sbPrev').addEventListener('click', e => { e.stopPropagation(); goScene(state.si - 1); peek(); });
$('#sbNext').addEventListener('click', e => { e.stopPropagation(); goScene(state.si + 1); peek(); });
ui.sbName.addEventListener('click', e => { e.stopPropagation(); document.body.classList.toggle('listopen'); peek(60000); });

// 전체화면 + 가로 (스위치, F 키). 진짜 전체화면·가로 고정을 먼저 시도하고, 안 되는 기기는 화면을 돌려 그린다
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
let realFs = false;
async function toggleFullscreen() {
  const el = document.documentElement;
  fsWanted = !fsWanted; ui.fsSw.classList.toggle('on', fsWanted);
  if (!fsWanted) {
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) {}
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    realFs = false; resize(); return;
  }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req) {
    try {
      await req.call(el, { navigationUI: 'hide' }); realFs = true;
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
    } catch (e) {}
  }
  setTimeout(resize, 200); resize();
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => {
  if (realFs && !fsEl()) { realFs = false; fsWanted = false; ui.fsSw.classList.remove('on'); }   // 기기에서 직접 전체화면을 빠져나온 경우
  setTimeout(resize, 150);
});
addEventListener('orientationchange', () => setTimeout(resize, 250));
ui.fsSw.addEventListener('click', e => { e.stopPropagation(); toggleFullscreen(); ui.fsSw.blur(); peek(); });
// V: 그림만 남기고 모든 표시 숨기기
function setClean(on) {
  state.clean = on;
  document.body.classList.toggle('clean', on);
  if (!TV) toast(on ? '표시 숨김 · V를 다시 누르면 보입니다' : '표시 켬');
}
function begin() {
  if (state.started) return;
  state.started = true; ui.start.classList.add('gone'); sound.start();
  document.body.classList.add('playing');
  showPlace(SCENES[state.si]);
  setAsmr(true);                       // 자동 감상이 기본
  if (TV) { setClean(true); toast('← → 이전·다음 그림 · 확인(OK) 소리 켜기'); }
}
const down = (...ks) => ks.some(k => keys.has(k));

// ---------- 시간 ----------
function skipTime() {
  const h = state.hour;
  let target;
  if (h >= 5.6 && h < 9.5) target = [12, '한낮'];
  else if (h >= 9.5 && h < 17.8) target = [18.4, '해질녘'];
  else if (h >= 17.8 && h < 21) target = [21.5, '별이 빛나는 밤'];
  else target = [6.5, '이른 아침'];
  state.hour = target[0];
  npcs.setNight(isNightHour(state.hour), true);
  toast(target[1]);
}
function fmtHour(h) {
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  const ap = hh < 12 ? '오전' : '오후', h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${ap} ${h12}:${String(mm).padStart(2, '0')}`;
}
const cA = new THREE.Color(), cB = new THREE.Color();
function lerpHex(a, b, t) { return cA.set(a).lerp(cB.set(b), t).clone(); }
let dayS = null, duskS = 0; // 장면 전환 시 빛이 부드럽게 바뀌도록
function updateTime(dt) {
  // 그림마다 정해진 시간대에 머문다 (T로 바꿀 수 있음)
  const h = state.hour;
  const e = Math.sin((h - 6) / 12 * Math.PI);
  const dayT = THREE.MathUtils.smoothstep(e, -0.12, 0.18);
  let duskT = Math.exp(-Math.pow(h - 18.6, 2) / 1.2) + 0.7 * Math.exp(-Math.pow(h - 6.2, 2) / 0.9);
  if (dayS === null) { dayS = dayT; duskS = duskT; }
  const k = Math.min(1, dt * 1.6);
  dayS += (dayT - dayS) * k; duskS += (duskT - duskS) * k;
  state.day = dayS; state.night = 1 - dayS;
  state.dusk = Math.min(1, duskS) * (1 - state.night * 0.7);
  const az = (h - 6) / 12 * Math.PI;
  const sunDir = new THREE.Vector3(Math.cos(az), Math.max(0.05, e) * 0.9 + 0.02, -0.35 - 0.1 * Math.sin(az)).normalize();
  if (e < 0) sunDir.y = e * 0.9;
  const moonDir = sky.mat.uniforms.uMoon.value;
  const n = state.night, d = state.dusk;
  const horizon = lerpHex('#c8d8e8', '#f0d890', d).lerp(new THREE.Color('#2a3c78'), n);
  scene.fog.color.copy(horizon);
  sky.mat.uniforms.uNight.value = n; sky.mat.uniforms.uDusk.value = d; sky.mat.uniforms.uSun.value.copy(sunDir); sky.mat.uniforms.uHorizon.value.copy(horizon);
  const ldir = state.day > 0.25 ? sunDir : moonDir;
  sun.color.copy(lerpHex('#fff0d8', '#ffb060', d).lerp(new THREE.Color('#8aa0ff'), n));
  sun.intensity = THREE.MathUtils.lerp(2.8, 0.55, n) * (state.day > 0.25 ? Math.min(1, 0.3 + state.day) : 1);
  hemi.color.copy(lerpHex('#a8c0f0', '#f0c890', d).lerp(new THREE.Color('#3a54b0'), n));
  hemi.groundColor.copy(lerpHex('#7a6a3a', '#8a5a3a', d).lerp(new THREE.Color('#141c40'), n));
  hemi.intensity = THREE.MathUtils.lerp(1.25, 0.6, n);
  sun.position.copy(player.pos).addScaledVector(ldir, 140); sun.target.position.copy(player.pos);
  post.mat.uniforms.uNight.value = n;
}

// ---------- 플레이어 ----------
function jump() {
  if (state.sitting) { standUp(); return; }
  if (player.grounded || now - player.lastGround < 0.12) { player.vy = 6.1; player.grounded = false; player.lastGround = -1; }
}
function updatePlayer(dt) {
  const p = player;
  let f = 0, s = 0, run = keys.has('Shift');
  if (!state.dialog) {
    if (down('KeyW')) f += 1; if (down('KeyS')) f -= 1;
    if (down('KeyD')) s += 1; if (down('KeyA')) s -= 1;
  }
  // 방향키 = 마우스와 같은 시점 조작
  if (down('ArrowLeft', 'KeyQ')) { cam.yaw += 2.0 * dt; lastCamInput = now; }
  if (down('ArrowRight', 'KeyE')) { cam.yaw -= 2.0 * dt; lastCamInput = now; }
  if (down('ArrowUp')) { cam.pitch = Math.max(-0.25, cam.pitch - 1.1 * dt); lastCamInput = now; }
  if (down('ArrowDown')) { cam.pitch = Math.min(1.25, cam.pitch + 1.1 * dt); lastCamInput = now; }
  if (state.sitting) {
    if (f || s) standUp();
    else { p.h.update(dt, { mode: state.sitting.kind === 'ground' ? 'ground' : 'sit', seatH: 0.52 }); return; }
  }
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let mx = fx * f + rx * s, mz = fz * f + rz * s;
  const ml = Math.hypot(mx, mz);
  const target = ml > 0 ? (run ? 4.4 : 1.75) : 0;   // 실제 사람의 걷기·달리기 속도
  if (ml > 0) { mx /= ml; mz /= ml; p.yaw = lerpAng(p.yaw, Math.atan2(mx, mz), dt * 10); }
  const acc = p.grounded ? 12 : 4;
  p.vel.x += ((ml > 0 ? mx * target : 0) - p.vel.x) * Math.min(1, acc * dt);
  p.vel.z += ((ml > 0 ? mz * target : 0) - p.vel.z) * Math.min(1, acc * dt);
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  W.resolve(p.pos, 0.33, p.pos.y);
  // 이 그림의 무대 밖으로는 나가지 않는다
  if (SCENES[state.si].bound(p.pos) && ml > 0 && now - state.edgeT > 7) { state.edgeT = now; toast('이 그림의 가장자리예요 · , . 키로 이전·다음 그림으로'); }
  for (const n of npcs.list) {
    if (!n.visible) continue;
    const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z, d = Math.hypot(dx, dz), R = n.mode === 'sit' ? 0.45 : 0.6;
    if (d < R && d > 0.001) { p.pos.x = n.pos.x + dx / d * R; p.pos.z = n.pos.z + dz / d * R; }
  }
  const sup = W.support(p.pos.x, p.pos.z, p.pos.y);
  p.vy -= 15 * dt;
  p.pos.y += p.vy * dt;
  if (p.pos.y <= sup) {
    if (!p.grounded && p.vy < -4) sound.thud();
    if (p.grounded && sup - p.pos.y < 0.5) p.pos.y += (sup - p.pos.y) * Math.min(1, dt * 18);
    else p.pos.y = sup;
    if (p.pos.y < sup - 0.02) p.pos.y = sup - 0.02;
    p.vy = 0; p.grounded = true;
  } else if (p.pos.y > sup + 0.12) p.grounded = false;
  else if (p.vy <= 0) { p.pos.y = sup; p.vy = 0; p.grounded = true; }
  if (p.grounded) p.lastGround = now;
  p.speed = Math.hypot(p.vel.x, p.vel.z);
  if (f > 0 && s === 0 && now - lastCamInput > 1.4) cam.yaw = lerpAng(cam.yaw, p.yaw + Math.PI, dt * 1.6);
  p.h.root.position.copy(p.pos);
  p.h.body.rotation.y = p.yaw;
  p.h.update(dt, { mode: !p.grounded ? 'air' : p.speed > 0.4 ? 'walk' : 'idle', speed: p.speed, vy: p.vy, night: state.night, skyLook: p.pos.y < 70 });
}
function sitOn(seat) {
  state.sitting = seat; seat.occupant = 'player';
  player.pos.set(seat.x, seat.kind === 'ground' ? seat.y : seat.y - 0.52, seat.z);
  player.yaw = seat.th; player.vel.set(0, 0, 0);
  player.h.root.position.copy(player.pos); player.h.body.rotation.y = player.yaw;
  if (seat.kind === 'cafe') say('', [state.night > 0.5 ? '노란 가스등 아래 앉았다. 마리가 따뜻한 커피를 내어 준다.' : '테라스에 앉아 커피를 한 잔 시켰다. 광장의 소리가 기분 좋게 들린다.']);
  else if (seat.view) say('', [state.night > 0.5 ? '마을 위로 별들이 소용돌이친다. 첨탑 너머로 초승달이 빛난다…' : '언덕 위에서 마을이 한눈에 내려다보인다. 밤이 되면 이곳의 하늘이 가장 아름답다고 한다.']);
  else if (seat.kind === 'ground') say('', ['건초 더미에 기대어 쉬었다. 마른 풀 냄새가 난다.']);
  if (seat.view) { cam.tdist = 9; cam.pitch = 0.05; cam.yaw = seat.th + Math.PI; }
}
function standUp() {
  const s = state.sitting; if (!s) return;
  s.occupant = null; state.sitting = null;
  player.pos.x += Math.sin(s.th) * 0.7; player.pos.z += Math.cos(s.th) * 0.7;
  player.pos.y = W.support(player.pos.x, player.pos.z, 0.6 + player.pos.y);
  if (cam.tdist === 9) cam.tdist = 6.2;
}

// ---------- ASMR: 1인칭 자동 산책 ----------
function setAsmr(on) {
  if (asmr.on === on) return;
  asmr.on = on;
  document.body.classList.toggle('asmr', on); ui.asmrSw.classList.toggle('on', on);
  if (state.sitting) standUp();
  if (state.dialog) closeDialog();
  keys.clear();
  if (on) {
    player.h.root.visible = false; asmr.yaw = player.yaw; asmr.pitch = 0;
    tourStart(true);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => asmr.wake = w).catch(() => {});
  } else {
    player.h.root.visible = true; player.yaw = asmr.yaw; player.vel.set(0, 0, 0);
    cam.yaw = player.yaw + Math.PI; cam.pitch = 0.08; cam.target.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
    if (asmr.wake) { asmr.wake.release().catch(() => {}); asmr.wake = null; }
  }
}
// 자동 감상의 카메라: 한 그림에 한 번의 느린 달리 숏.
// 걷는 흔들림 없이 미끄러지듯 조금만 움직이고, 한 곳을 지긋이 보다가 아주 천천히 시선을 옮긴다.
const SHOT_TRAVEL = 3.0;                       // 한 숏에서 움직이는 최대 거리(m)
const SHOT_SEC = ASMR_SCENE_SEC + 2.6;         // 전환(붓질)이 끝날 때까지 계속 흐르도록 조금 길게
const eye = new THREE.Vector3(), lookP = new THREE.Vector3(), camP = new THREE.Vector3();
const lerp3 = (a, b, t, out) => out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
function tourStart(fromHere) {
  const tour = SCENES[state.si].tour;
  // 같은 그림에 다시 오면 다음 자리에서 다른 각도로
  asmr.visit = asmr.visit || {};
  const k = asmr.visit[state.si] = ((asmr.visit[state.si] ?? -1) + 1) % tour.length;
  const a = tour[k], b = tour[(k + 1) % tour.length];
  let ax = a.p[0], az = a.p[1];
  if (fromHere) { ax = player.pos.x; az = player.pos.z; }          // 직접 걷다가 켰으면 지금 선 자리에서 시작
  const dx = b.p[0] - ax, dz = b.p[1] - az, d = Math.hypot(dx, dz) || 1, travel = Math.min(d * 0.8, SHOT_TRAVEL);
  asmr.from = [ax, az]; asmr.to = [ax + dx / d * travel, az + dz / d * travel];
  asmr.lookA = a.look; asmr.lookB = b.look; asmr.sceneT = 0; asmr.shotT = 0; asmr.fresh = true;
  player.pos.x = ax; player.pos.z = az;
}
function updateAsmr(dt) {
  const p = player.pos;
  asmr.t += dt; asmr.sceneT += dt; asmr.shotT += dt;
  if (asmr.sceneT >= ASMR_SCENE_SEC) { asmr.sceneT = -99; goScene(state.si + 1); return; }   // 다음 그림으로 (새 숏은 tourStart에서)
  // 진행: 처음과 끝이 부드러운 가감속. 완전히 멈추지 않고 늘 조금은 흐른다
  const u = Math.min(1, asmr.shotT / SHOT_SEC), e = u * u * (3 - 2 * u), s = u * 0.45 + e * 0.55;
  p.x = asmr.from[0] + (asmr.to[0] - asmr.from[0]) * s; p.z = asmr.from[1] + (asmr.to[1] - asmr.from[1]) * s;
  W.resolve(p, 0.35, p.y);
  const sup = W.support(p.x, p.z, p.y);
  if (asmr.fresh) p.y = sup; else p.y += (sup - p.y) * Math.min(1, dt * 3);
  // 시선: 한 곳을 보다가 다음 볼거리 쪽으로 아주 조금만, 그리고 숨 쉬는 정도의 미세한 흔들림
  lerp3(asmr.lookA, asmr.lookB, 0.2 * s, lookP);
  eye.set(p.x, p.y + 1.6, p.z);
  if (asmr.fresh) camP.copy(eye); else camP.lerp(eye, 1 - Math.exp(-dt * 2.2));    // 장애물에 밀려도 화면은 매끄럽게
  const lx = lookP.x - camP.x, ly = lookP.y - camP.y, lz = lookP.z - camP.z;
  const wantYaw = Math.atan2(lx, lz) + Math.sin(asmr.t * 0.19) * 0.012;
  const wantPitch = Math.max(-0.5, Math.min(0.75, Math.atan2(ly, Math.hypot(lx, lz)))) + Math.sin(asmr.t * 0.15 + 1.3) * 0.007;
  if (asmr.fresh) { asmr.yaw = wantYaw; asmr.pitch = wantPitch; asmr.fresh = false; }
  else { asmr.yaw = lerpAng(asmr.yaw, wantYaw, 1 - Math.exp(-dt * 1.1)); asmr.pitch += (wantPitch - asmr.pitch) * (1 - Math.exp(-dt * 1.1)); }
  const cp = Math.cos(asmr.pitch);
  camera.position.copy(camP);
  camera.lookAt(camP.x + Math.sin(asmr.yaw) * cp, camP.y + Math.sin(asmr.pitch), camP.z + Math.cos(asmr.yaw) * cp);
}

// ---------- 상호작용 ----------
let focus = null;
function findFocus() {
  const p = player.pos, fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  let best = null, bs = 1e9;
  const consider = (x, z, r, obj) => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d > r) return;
    const facing = d < 0.01 ? 1 : (dx * fx + dz * fz) / d;
    const score = d - facing * 0.8;
    if (score < bs) { bs = score; best = obj; }
  };
  for (const n of npcs.list) if (n.visible) consider(n.pos.x, n.pos.z, 2.4, { type: 'npc', n, label: `말 걸기 — ${n.name}` });
  for (const it of W.interact) consider(it.x, it.z, it.r, { type: it.kind, it, label: it.label });
  for (const id in W.seats) { const s = W.seats[id]; if (!s.occupant) consider(s.x, s.z, 1.3, { type: 'seat', s, label: s.kind === 'cafe' ? '테라스에 앉기' : s.kind === 'chair' ? '의자에 앉기' : s.kind === 'ground' ? '건초 더미에 기대기' : '벤치에 앉기' }); }
  if (isSunflower(p.x, p.z) && !best) best = { type: 'sunflower', label: '해바라기 한 송이 꺾기' };
  if (isWheat(p.x, p.z) && !best) best = { type: 'wheat', label: '밀 이삭 만져보기' };
  return best;
}
const LETTERS = [
  '사랑하는 테오에게 — 나는 별을 볼 때마다 꿈을 꾸게 된다.',
  '테오에게 — 밤은 낮보다 훨씬 더 생기 있고 풍부한 색을 지니고 있다고 종종 생각한다.',
  '테오에게 — 위대한 일은 충동으로 되는 것이 아니라, 작은 일들이 차곡차곡 모여 이루어지는 것이다.',
  '테오에게 — 나는 그림을 꿈꾸고, 그리고 그 꿈을 그린다.',
  '테오에게 — 노랑은 얼마나 아름다운 색인가! 그것은 태양이다.',
  '테오에게 — 무언가를 사랑하는 것, 그것이 신을 아는 가장 좋은 길이라고 나는 생각한다.',
];
let letterIdx = 0;
function onEnter() {
  if (state.dialog) { advanceDialog(); return; }
  if (state.sitting) { standUp(); return; }
  const f = focus; if (!f) return;
  const night = state.night > 0.5;
  switch (f.type) {
    case 'npc': {
      const n = f.n, lines = (night ? n.def.lines.night : n.def.lines.day) || n.def.lines.day || n.def.lines.night;
      n.talking = true;
      say(n.name, lines, () => { n.talking = false; });
      break;
    }
    case 'seat': sitOn(f.s); break;
    case 'fountain': say('', [night ? '물 위에 별빛이 일렁인다. 동전 하나를 던지고 소원을 빌었다.' : '차가운 물로 얼굴을 씻었다. 햇빛이 물방울마다 부서진다.']); sound.pluck(); break;
    case 'church': sound.bell(); say('', ['뎅— 뎅— 뎅— 종소리가 마을 지붕 위로 퍼져 나간다.']); break;
    case 'yellowhouse': {
      const lines = ['노란 집. 친구를 기다리며 방을 해바라기 그림으로 채웠던 곳이다.'];
      if (state.sunflowers > 0) { lines.push(`가방 속 해바라기 ${state.sunflowers}송이를 꽃병에 꽂았다. 방이 한결 환해졌다.`); state.sunflowers = 0; updateBag(); }
      else lines.push('「해바라기」 그림(숫자키 4)에서 꽃을 꺾어 오면 꽃병에 꽂을 수 있다.');
      say('', lines); break;
    }
    case 'mailbox': say('편지', [LETTERS[letterIdx++ % LETTERS.length]]); break;
    case 'windmill': say('', ['풍차가 삐걱이며 천천히 돈다. 언덕 위로 바람이 지나간다.']); break;
    case 'bridge': say('', [night ? '가로등 불빛이 물 위에 노란 기둥처럼 흔들린다. 별이 강물에 쏟아진 것 같다.' : '도개교 난간에 기대어 강물을 내려다본다. 빨래하는 여인의 콧노래가 들린다.']); break;
    case 'easel': {
      const it = f.it; player.yaw = it.th + Math.PI; cam.yaw = it.th; lastCamInput = now;
      requestPainting('그림'); break;
    }
    case 'sunflower':
      if (state.sunflowers >= 12) say('', ['가방이 해바라기로 가득 찼다. 노란 집 꽃병에 꽂아 두자.']);
      else { state.sunflowers++; updateBag(); sound.pluck(); toast(`해바라기를 꺾었다 (${state.sunflowers}송이)`); }
      break;
    case 'wheat': say('', ['손끝에 닿는 이삭이 따뜻하다. 바람이 불 때마다 밀밭이 금빛으로 일렁인다.']); break;
  }
}
function updateBag() { ui.bag.textContent = state.sunflowers ? `🌻 × ${state.sunflowers}` : ''; ui.bag.classList.toggle('on', state.sunflowers > 0); }

// ---------- 대화 ----------
let typeT = 0;
function say(name, lines, onClose) {
  state.dialog = { name, lines, i: 0, onClose, shown: 0 };
  ui.dName.textContent = name; ui.dName.style.display = name ? '' : 'none';
  ui.dialog.classList.add('on'); typeT = 0; ui.dText.textContent = '';
}
function advanceDialog() {
  const d = state.dialog; const full = d.lines[d.i];
  if (d.shown < full.length) { d.shown = full.length; ui.dText.textContent = full; return; }
  d.i++;
  if (d.i >= d.lines.length) closeDialog(); else { d.shown = 0; typeT = 0; ui.dText.textContent = ''; }
}
function closeDialog() { const d = state.dialog; state.dialog = null; ui.dialog.classList.remove('on'); d && d.onClose && d.onClose(); }
function updateDialog(dt) {
  const d = state.dialog; if (!d) return;
  const full = d.lines[d.i];
  if (d.shown < full.length) { typeT += dt * 38; d.shown = Math.min(full.length, Math.floor(typeT)); ui.dText.textContent = full.slice(0, d.shown); }
  ui.dialog.classList.toggle('done', d.shown >= full.length);
}
function toggleHelp() { state.help = !state.help; ui.help.classList.toggle('on', state.help); }
let toastT = null;
function toast(msg) { ui.toast.textContent = msg; ui.toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => ui.toast.classList.remove('on'), 2600); }
let placeT = null;
function showPlace(z) {
  if (!z) return;
  ui.placeName.textContent = z.name; ui.placeSub.textContent = z.sub || '';
  ui.place.classList.add('on');
}

// ---------- 그림 남기기 ----------
function requestPainting(title) { state.capture = title; }
function finishCapture() {
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  const tod = state.night > 0.6 ? '밤' : state.dusk > 0.4 ? '해질녘' : state.hour < 11 ? '아침' : '한낮';
  ui.paintImg.src = url; ui.paintTitle.textContent = `${SCENES[state.si].name}, ${tod}`;
  state.painting = true; ui.paint.classList.add('on'); keys.clear();
}
function closePainting() { state.painting = false; ui.paint.classList.remove('on'); }
function savePainting() {
  const a = document.createElement('a'); a.href = ui.paintImg.src; a.download = `vincent-${ui.paintTitle.textContent.replace(/[\s,]+/g, '_')}.jpg`; a.click();
}

// ---------- 카메라 ----------
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
let titleT = 0;
function updateCamera(dt) {
  if (!state.started) {
    // 타이틀: 밤의 카페 테라스 구도에서 천천히 숨 쉬듯 흔들림
    titleT += dt;
    camera.position.set(-3.2 + Math.sin(titleT * 0.11) * 0.8, 1.75 + Math.sin(titleT * 0.17) * 0.08, -6.4 + Math.cos(titleT * 0.09) * 0.5);
    camera.lookAt(11, 3.4 + Math.sin(titleT * 0.1) * 0.3, -15);
    return;
  }
  cam.dist += (cam.tdist - cam.dist) * Math.min(1, dt * 4);
  const tgt = tmpA.set(player.pos.x, player.pos.y + (state.sitting ? 1.1 : 1.55), player.pos.z);
  // 점프할 때는 카메라 높이가 천천히 따라가서 뛰는 게 잘 보이도록
  const kxz = Math.min(1, dt * 10), ky = Math.min(1, dt * (player.grounded ? 7 : 1.8));
  cam.target.x += (tgt.x - cam.target.x) * kxz; cam.target.z += (tgt.z - cam.target.z) * kxz; cam.target.y += (tgt.y - cam.target.y) * ky;
  const cp = Math.cos(cam.pitch);
  const want = tmpB.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
  const t = W.camBlock(cam.target, want);
  if (t < 1) want.lerpVectors(cam.target, want, Math.max(0.15, t - 0.08));
  const gy = terrainH(want.x, want.z) + 0.4; if (want.y < gy) want.y = gy;
  camera.position.copy(want);
  camera.lookAt(cam.target);
}

// ---------- 루프 ----------
let last = performance.now();
function loop(tm) {
  requestAnimationFrame(loop);
  const dt = Math.min(TV ? 0.12 : 0.05, (tm - last) / 1000); last = tm; now += dt;   // TV는 프레임이 낮아도 시간이 느려지지 않게
  U.time.value = now;
  updateTime(dt);
  const active = state.started && !state.painting && !state.fading;
  if (active && !asmr.on && !state.sitting && !state.dialog && !state.help && now - lastInput > 60) setAsmr(true);
  if (active && !asmr.on) {
    updatePlayer(dt);
    focus = state.dialog ? null : findFocus();
    ui.prompt.innerHTML = focus || state.sitting ? `<kbd>Enter</kbd> ${state.sitting ? '일어나기' : focus.label}` : '';
    ui.prompt.classList.toggle('on', !!(focus || state.sitting) && !state.dialog);
    updateDialog(dt);
  } else ui.prompt.classList.remove('on');
  npcs.update(dt, player);
  W.update(dt, now, state);
  if (state.started && asmr.on) { if (active) updateAsmr(dt); }
  else updateCamera(dt);
  sky.mesh.position.copy(camera.position);
  sky.mat.uniforms.uTime.value = now;
  post.mat.uniforms.uTime.value = now;
  if (paintT < 1) { paintT = Math.min(1, paintT + dt / 2.4); post.mat.uniforms.uPaint.value = paintT; }
  post.mat.uniforms.uNear.value = camera.near; post.mat.uniforms.uFar.value = camera.far;
  camera.updateMatrixWorld();
  post.mat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse); post.mat.uniforms.uCamW.value.copy(camera.matrixWorld); post.mat.uniforms.uCamPos.value.copy(camera.position);
  if (player) sound.update(dt, {
    day: state.day, night: state.night,
    cafeDist: player.pos.distanceTo(W.cafePos), riverDist: Math.abs(player.pos.x - riverX(player.pos.z)) - 7, fountDist: Math.hypot(player.pos.x, player.pos.z),
    open: player.pos.y < 70 && !isStreet(player.pos.x, player.pos.z),
  });
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(post.scene, post.cam);
  if (state.capture) { state.capture = null; finishCapture(); }
}
init();
