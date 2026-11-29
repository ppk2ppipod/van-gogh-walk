import * as THREE from 'three';
import * as T from './textures.js';
import { sampleGeo } from './world.js';

// 일러스트 느낌의 인물: 둥근 캡슐 관절, 곡선 몸통, 휘날리는 코트 자락, 겹쳐 움직이는 애니메이션
const gc = {};
const G = (k, f) => gc[k] || (gc[k] = f());
const matCache = {};
function cloth(hex, side) {
  const key = 'c' + hex + (side ? 'd' : '');
  if (!matCache[key]) { matCache[key] = T.toon(T.clothTex(hex)); matCache[key].userData.hex = hex; if (side) matCache[key].side = THREE.DoubleSide; }
  return matCache[key];
}
function flat(hex) { if (!matCache['f' + hex]) { const m = matCache['f' + hex] = new THREE.MeshToonMaterial({ color: hex, gradientMap: T.gradientMap() }); m.userData.hex = hex; m.userData.smooth = true; } return matCache['f' + hex]; }
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m); return m;
}
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12);
// 부위의 표면에 작은 붓자국 조각들을 구워 만든다 (부위의 자식으로 붙어 함께 움직인다)
const dabCache = {};
function dabGeo(geo, hex, smooth, backOnly) {
  const key = geo.uuid + hex + (backOnly ? 'b' : ''); if (dabCache[key] !== undefined) return dabCache[key];
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const R = geo.boundingSphere.radius;
  if (R < 0.045) return (dabCache[key] = null);
  const probe = sampleGeo(geo, 1, Math.random), n = Math.round(Math.max(8, Math.min(170, probe.area * (smooth ? 300 : 430))));
  const pts = sampleGeo(geo, n, Math.random), base = new THREE.Color(hex), c = new THREE.Color();
  const len0 = Math.max(0.055, Math.min(0.15, R * 0.58)), pos = [], nor = [], uv = [], col = [], idx = [];
  let qi = 0;
  pts.forEach((p) => {
    const [x, y, z, nx, ny, nz] = p;
    if (backOnly && z > 0.015 && y < 0.06) return;   // 이마 아래 얼굴 앞쪽은 비워 둔다
    const i = qi++;
    let tx = (Math.random() - 0.5) * 1.0, ty = 1, tz = (Math.random() - 0.5) * 1.0;
    const d = tx * nx + ty * ny + tz * nz; tx -= d * nx; ty -= d * ny; tz -= d * nz;
    let l = Math.hypot(tx, ty, tz); if (l < 1e-3) { tx = 1; ty = 0; tz = 0; l = 1; } tx /= l; ty /= l; tz /= l;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const L = len0 * (0.7 + Math.random() * 0.7) / 2, Wd = L * (0.4 + Math.random() * 0.25), off = smooth ? 0.002 + Math.random() * 0.006 : 0.004 + Math.random() * 0.02, a = (Math.random() * 4) | 0;
    // 옷 색은 은은하게만 흔든다 (얼룩덜룩한 위장 무늬처럼 보이지 않게). 피부는 더 은은하게
    if (smooth) c.copy(base).offsetHSL((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.1, -0.04 + Math.random() * 0.09);
    else c.copy(base).offsetHSL((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.14, -0.05 + Math.random() * 0.15);
    const cx = x + nx * off, cy = y + ny * off, cz = z + nz * off;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
      pos.push(cx + tx * L * sx + bx * Wd * sy, cy + ty * L * sx + by * Wd * sy, cz + tz * L * sx + bz * Wd * sy);
      nor.push(nx, ny, nz); uv.push(((sx > 0 ? 1 : 0) + a) * 0.25, sy > 0 ? 1 : 0); col.push(c.r, c.g, c.b);
    });
    const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return (dabCache[key] = g);
}
function paintFigure(root) {
  const list = []; root.traverse(o => { if (o.isMesh && o.material.userData && o.material.userData.hex) list.push(o); });
  const mat = T.strokeMaterialBaked();
  for (const m of list) { const g = dabGeo(m.geometry, m.material.userData.hex, m.material.userData.smooth, m.userData.backOnly); if (!g) continue; const d = new THREE.Mesh(g, mat); d.receiveShadow = true; m.add(d); }
}
function lathe(pts, seg = 16) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
// 손으로 짠 듯한 넓은 밀짚모자 챙 (살짝 물결치고 끝이 말림)
function brimGeo(R) {
  const g = new THREE.CylinderGeometry(R, R * 1.02, 0.022, 40, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const k = Math.max(0, (r - 0.16) / (R - 0.16));
    p.setY(i, p.getY(i) + k * k * 0.05 * Math.sin(a * 2 + 0.6) + k * k * 0.025 + k * 0.015 * Math.sin(a * 5));
    const s = 1 + 0.04 * Math.sin(a * 3 + 1) * k; p.setX(i, x * s); p.setZ(i, z * s);
  }
  g.computeVertexNormals(); return g;
}

export function makeHuman(look) {
  const L = { coat: '#3d64a8', shirt: '#efe6cf', pants: '#a87a3a', skin: '#e8b894', hair: '#c8642a', boots: '#5a3a22', hat: 'none', ...look };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; body.add(pelvis);
  const spine = new THREE.Group(); spine.position.y = 0.0; pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.28; spine.add(chest);
  const topMat = L.dress && !L.coatTop ? cloth(L.dress) : cloth(L.coat);

  // 허리~골반 (둥근 몸통 아랫부분)
  const hips = mesh(G('hips', () => lathe([[0.001, -0.08], [0.15, -0.06], [0.175, 0.02], [0.17, 0.14], [0.155, 0.3], [0.001, 0.3]])), L.dress || L.coatLong ? topMat : cloth(L.pants), 0, 0, 0, spine);
  if (!L.dress) { const belt = mesh(G('beltfront', () => new THREE.BoxGeometry(0.17, 0.2, 0.03)), cloth(L.pants), 0, 0.0, 0.13, spine); const buckle = mesh(G('belt', () => new THREE.BoxGeometry(0.18, 0.04, 0.035)), flat('#4a2e18'), 0, 0.09, 0.135, spine); }
  hips.scale.z = 0.78;
  // 가슴 (어깨로 갈수록 넓어지는 곡선)
  const torso = mesh(G('torso', () => lathe([[0.001, -0.14], [0.165, -0.12], [0.19, 0.02], [0.215, 0.18], [0.205, 0.3], [0.12, 0.37], [0.001, 0.38]])), topMat, 0, 0, 0, chest);
  torso.scale.z = 0.74;
  if (!L.dress) {
    // 열린 코트 사이로 보이는 셔츠 + 깃
    const sh = mesh(G('shirtV', () => new THREE.BoxGeometry(0.13, 0.4, 0.03)), cloth(L.shirt), 0, 0.12, 0.148, chest);
    sh.rotation.x = -0.08;
    for (const s of [-1, 1]) {
      const lap = mesh(G('lapel', () => new THREE.BoxGeometry(0.07, 0.26, 0.025)), topMat, s * 0.075, 0.2, 0.13, chest);
      lap.position.z = 0.158; lap.rotation.z = s * 0.38; lap.rotation.x = -0.12;
    }
    const col = mesh(G('collar', () => new THREE.TorusGeometry(0.085, 0.028, 6, 14, Math.PI * 1.3)), topMat, 0, 0.35, -0.005, chest);
    col.rotation.x = Math.PI / 2; col.rotation.z = Math.PI * 0.35 + Math.PI;
  }
  // 목 · 머리
  mesh(G('neck', () => cap(0.052, 0.06)), flat(L.skin), 0, 0.38, 0.0, chest);
  const neck = new THREE.Group(); neck.position.y = 0.40; chest.add(neck);
  const head = new THREE.Group(); head.position.y = 0.05; neck.add(head);
  const skull = mesh(G('head', () => new THREE.SphereGeometry(0.122, 18, 14)), flat(L.skin), 0, 0.06, 0, head);
  skull.scale.set(0.93, 1.08, 1.0);
  const jaw = mesh(G('jaw', () => new THREE.SphereGeometry(0.09, 14, 10)), flat(L.skin), 0, 0.0, 0.025, head);
  jaw.scale.set(1, 0.9, 1);
  for (const s of [-1, 1]) mesh(G('ear', () => new THREE.SphereGeometry(0.028, 8, 6)), flat(L.skin), s * 0.115, 0.055, -0.005, head).scale.set(0.5, 1, 0.8);
  if (L.hair) {
    const hm = cloth(L.hair);
    const hr = mesh(G('hair', () => new THREE.SphereGeometry(0.128, 14, 12)), hm, 0, 0.09, -0.03, head); hr.scale.set(1, 0.92, 1); hr.userData.backOnly = true;
    // 삐죽한 옆·뒷머리 (일러스트처럼)
    for (const [x, y, z, s] of [[0.1, 0.03, -0.05, 0.05], [-0.1, 0.03, -0.05, 0.05], [0.06, 0.0, -0.1, 0.055], [-0.06, 0.0, -0.1, 0.055], [0, 0.02, -0.12, 0.06]])
      mesh(G('tuft' + s, () => new THREE.SphereGeometry(s, 8, 6)), hm, x, y, z, head);
  }
  if (L.beard) {
    const bm = cloth(L.beard);
    const b = mesh(G('beard', () => new THREE.SphereGeometry(0.092, 12, 10)), bm, 0, -0.03, 0.045, head); b.scale.set(1.06, 0.92, 0.8);
    const mu = mesh(G('mous', () => new THREE.CapsuleGeometry(0.018, 0.06, 3, 6)), bm, 0, 0.018, 0.112, head); mu.rotation.z = Math.PI / 2;
  }
  const eyeG = G('eye', () => new THREE.SphereGeometry(0.012, 8, 6));
  for (const s of [-1, 1]) {
    mesh(eyeG, flat('#1e2440'), s * 0.042, 0.068, 0.119, head);
    const brow = mesh(G('brow', () => new THREE.BoxGeometry(0.04, 0.01, 0.01)), cloth(L.hair || '#3a2a1a'), s * 0.043, 0.093, 0.108, head); brow.position.z = 0.124; brow.rotation.z = -s * 0.15;
  }
  const nose = mesh(G('nose', () => new THREE.ConeGeometry(0.02, 0.05, 6)), flat(L.skin), 0, 0.04, 0.125, head); nose.rotation.x = Math.PI / 2 + 0.3;
  // 모자
  const hat = new THREE.Group(); hat.position.y = 0.02; head.add(hat);
  if (L.hat === 'straw') {
    const m = cloth(L.hatColor || '#e0b850', true);
    const brim = mesh(G('brim', () => brimGeo(0.33)), m, 0, 0.145, 0, hat); brim.rotation.x = -0.1;
    mesh(G('crown', () => lathe([[0.001, 0], [0.155, 0], [0.15, 0.08], [0.135, 0.14], [0.08, 0.165], [0.001, 0.17]], 16)), m, 0, 0.15, -0.01, hat);
    mesh(G('band', () => new THREE.CylinderGeometry(0.155, 0.157, 0.035, 18)), flat('#7a4a26'), 0, 0.17, -0.01, hat);
  } else if (L.hat === 'cap') {
    mesh(G('cap', () => lathe([[0.001, 0], [0.13, 0], [0.135, 0.1], [0.12, 0.13], [0.001, 0.13]])), cloth(L.hatColor || '#2a3f78'), 0, 0.1, 0, hat);
    const v = mesh(G('visor', () => new THREE.CylinderGeometry(0.09, 0.09, 0.012, 12, 1, false, -Math.PI / 2, Math.PI)), flat('#1a1a22'), 0, 0.11, 0.08, hat); v.rotation.x = 0.15;
    mesh(G('capband', () => new THREE.CylinderGeometry(0.133, 0.133, 0.025, 14)), flat('#d8b040'), 0, 0.13, 0, hat);
  } else if (L.hat === 'bonnet') {
    const b = mesh(G('bonnet', () => new THREE.SphereGeometry(0.14, 12, 10)), cloth(L.hatColor || '#f2ede0'), 0, 0.1, -0.035, hat); b.scale.set(1.05, 0.92, 1.08);
  } else if (L.hat === 'bowler') {
    const m = cloth(L.hatColor || '#22222c');
    mesh(G('bowl', () => new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m, 0, 0.13, 0, hat);
    mesh(G('bbrim', () => brimGeo(0.19)), m, 0, 0.13, 0, hat);
  } else if (L.hat === 'kepi') {
    const k = mesh(G('kepi', () => new THREE.CylinderGeometry(0.105, 0.128, 0.15, 14)), cloth(L.hatColor || '#c83a2a'), 0, 0.18, -0.01, hat); k.rotation.x = -0.15;
  } else if (L.hat === 'bun') {
    mesh(G('bun', () => new THREE.SphereGeometry(0.065, 8, 8)), cloth(L.hair), 0, 0.14, -0.1, hat);
  }
  // 팔 (둥근 캡슐로 이어짐)
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.235, 0.29, 0); chest.add(sh);
    const sleeve = L.dress && !L.coatTop ? cloth(L.dress) : cloth(L.coat);
    mesh(G('shoulder', () => new THREE.SphereGeometry(0.078, 10, 8)), sleeve, 0, 0, 0, sh);
    mesh(G('uarm', () => cap(0.068, 0.2)), sleeve, 0, -0.15, 0, sh);
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    mesh(G('farm', () => cap(0.062, 0.17)), sleeve, 0, -0.13, 0, el);
    mesh(G('cuff', () => new THREE.CylinderGeometry(0.068, 0.07, 0.05, 10)), sleeve, 0, -0.235, 0, el);
    const hand = mesh(G('hand', () => new THREE.SphereGeometry(0.052, 10, 8)), flat(L.skin), 0, -0.29, 0.005, el);
    hand.scale.set(0.85, 1.15, 0.7);
    return { sh, el };
  };
  const aL = arm(1), aR = arm(-1);
  // 다리 (헐렁한 바지)
  const leg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.095, -0.03, 0); pelvis.add(hip);
    mesh(G('thigh', () => cap(0.098, 0.27)), cloth(L.pants), 0, -0.22, 0, hip);
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    mesh(G('shin', () => cap(0.084, 0.26)), cloth(L.pants), 0, -0.2, 0, kn);
    mesh(G('pcuff', () => new THREE.CylinderGeometry(0.088, 0.095, 0.06, 10)), cloth(L.pants), 0, -0.37, 0, kn);
    const ft = new THREE.Group(); ft.position.y = -0.42; kn.add(ft);
    const boot = mesh(G('boot', () => new THREE.SphereGeometry(0.08, 12, 8)), cloth(L.boots), 0, -0.03, 0.045, ft); boot.scale.set(0.95, 0.7, 1.75);
    mesh(G('sole', () => new THREE.BoxGeometry(0.13, 0.025, 0.27)), flat('#2a1e18'), 0, -0.075, 0.045, ft);
    return { hip, kn, ft };
  };
  const lL = leg(1), lR = leg(-1);
  // 코트 자락: 좌우 두 장, 다리 따라 흔들리고 점프·달리기 때 펄럭임
  const flaps = [];
  if (L.coatLong) {
    for (const side of [1, -1]) {
      const pv = new THREE.Group(); pv.position.set(0, 0.02, 0); pelvis.add(pv);
      const t0 = side > 0 ? 0.5 : Math.PI, len = Math.PI - 0.5;
      const g = G('flap' + side, () => {
        const geo = new THREE.CylinderGeometry(0.19, 0.31, 0.64, 12, 3, true, t0, len);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i); const k = (0.32 - y) / 0.64; p.setX(i, x + Math.sin(z * 18 + y * 9) * 0.012 * k); }
        geo.computeVertexNormals(); return geo;
      });
      const m = mesh(g, cloth(L.coat, true), 0, -0.3, 0, pv); m.scale.z = 0.82;
      flaps.push({ pv, side });
    }
  }
  let skirt = null;
  if (L.dress) skirt = mesh(G('dress', () => lathe([[0.18, 0], [0.24, -0.25], [0.36, -0.6], [0.45, -0.88], [0.001, -0.88]], 18)), cloth(L.dress, true), 0, 0.02, 0, pelvis);
  if (L.apron) { const ap = mesh(G('apron', () => new THREE.BoxGeometry(0.32, 0.6, 0.02)), cloth('#f0ece0'), 0, -0.26, 0.26, pelvis); ap.rotation.x = -0.2; }
  if (L.bag) {
    const bag = mesh(G('bag', () => new THREE.CapsuleGeometry(0.1, 0.1, 4, 8)), cloth('#8a5228'), -0.26, -0.06, 0.02, pelvis);
    bag.scale.set(0.45, 1, 1.15); bag.rotation.x = Math.PI / 2;
    const flap = mesh(G('bagflap', () => new THREE.BoxGeometry(0.05, 0.12, 0.25)), cloth('#6a3c1e'), -0.3, 0.0, 0.02, pelvis);
    const strap = mesh(G('strap', () => new THREE.BoxGeometry(0.045, 0.62, 0.02)), cloth('#6a3c1e'), 0.0, 0.12, 0.142, chest); strap.rotation.z = -0.68;
    const strapB = mesh(G('strap', () => new THREE.BoxGeometry(0.045, 0.62, 0.02)), cloth('#6a3c1e'), 0.0, 0.12, -0.142, chest); strapB.rotation.z = 0.68;
  }
  if (L.lantern) mesh(G('lantern', () => new THREE.BoxGeometry(0.12, 0.16, 0.12)), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.8, 0.7) }), 0, -0.4, 0, aR.el);
  paintFigure(root);
  root.scale.setScalar(L.scale || 1);

  // ---------- 애니메이션 ----------
  const st = { phase: Math.random() * 6, t: Math.random() * 20, onStep: null, land: 0, wasAir: false, jumpT: 0 };
  const keysA = ['py', 'px', 'pyaw', 'proll', 'sx', 'sy', 'sz', 'tl', 'tr', 'kl', 'kr', 'fl', 'fr', 'al', 'ar', 'alz', 'arz', 'el', 'er', 'hx', 'hy', 'hz', 'flapL', 'flapR', 'flare', 'hatx'];
  const cur = {}; for (const k of keysA) cur[k] = 0; cur.py = 0.95;
  function update(dt, s) {
    st.t += dt;
    const t = st.t;
    const g = { py: 0.95, px: 0, pyaw: 0, proll: 0, sx: 0, sy: 0, sz: 0, tl: 0, tr: 0, kl: 0.04, kr: 0.04, fl: 0, fr: 0, al: 0.05, ar: 0.05, alz: 0.12, arz: -0.12, el: -0.2, er: -0.2, hx: 0, hy: s.lookYaw || 0, hz: 0, flapL: 0, flapR: 0, flare: 0.04, hatx: 0 };
    const air = s.mode === 'air';
    if (st.wasAir && !air) st.land = 1;
    st.wasAir = air;
    st.land = Math.max(0, st.land - dt * 4);
    let rate = 9;
    switch (s.mode) {
      case 'walk': {
        rate = 14;
        const sp = s.speed, run = Math.max(0, Math.min(1, (sp - 3.3) / 2.5));
        const amp = Math.min(1, sp / 3) * 0.5 + run * 0.32;
        const prev = st.phase;
        st.phase += dt * (2.2 + sp * 1.45);
        if (st.onStep && Math.floor(prev / Math.PI) !== Math.floor(st.phase / Math.PI)) st.onStep();
        const p = Math.sin(st.phase), c = Math.cos(st.phase);
        g.tl = -p * amp; g.tr = p * amp;
        g.kl = Math.max(0, c) * amp * 1.6 + 0.1 + run * 0.25; g.kr = Math.max(0, -c) * amp * 1.6 + 0.1 + run * 0.25;
        g.fl = Math.max(0, p) * 0.35 * amp - 0.05; g.fr = Math.max(0, -p) * 0.35 * amp - 0.05;
        g.al = p * amp * 0.9; g.ar = -p * amp * 0.9; g.alz = 0.1; g.arz = -0.1;
        g.el = -0.3 - amp * 0.3 - Math.max(0, -p) * 0.4 - run * 0.6; g.er = -0.3 - amp * 0.3 - Math.max(0, p) * 0.4 - run * 0.6;
        g.py = 0.95 - 0.04 * amp - run * 0.04 + Math.abs(c) * 0.05 * amp;
        g.pyaw = p * 0.14 * amp; g.sy = -p * 0.24 * amp; g.proll = c * 0.045 * amp; g.sz = -c * 0.03 * amp;
        g.sx = 0.05 + run * 0.18;
        g.hy += p * 0.12 * amp; g.hx = Math.sin(st.phase * 2) * 0.03 - run * 0.08;
        g.flapL = g.tl * 0.55; g.flapR = g.tr * 0.55; g.flare = 0.05 + run * 0.28 + amp * 0.05;
        g.hatx = Math.sin(st.phase * 2) * 0.03;
        break;
      }
      case 'air': {
        rate = 10;
        const up = (s.vy ?? 0) > 0;
        if (up) { g.tl = -1.0; g.kl = 1.35; g.tr = -0.15; g.kr = 0.45; g.fl = 0.4; g.fr = -0.2; g.flare = 0.45; }
        else { g.tl = -0.45; g.kl = 0.5; g.tr = 0.15; g.kr = 0.25; g.flare = 0.75; }
        g.al = -0.7; g.alz = 0.75; g.ar = -0.2; g.arz = -0.85; g.el = -0.6; g.er = -0.4;
        g.sx = 0.12; g.hx = up ? -0.15 : 0.1; g.flapL = g.tl * 0.3 - 0.2; g.flapR = g.tr * 0.3 - 0.2; g.hatx = up ? 0.12 : -0.15;
        break;
      }
      case 'sit':
        g.py = (s.seatH ?? 0.5) + 0.02; g.tl = -1.45; g.tr = -1.4; g.kl = 1.45; g.kr = 1.55; g.fl = 0.05; g.fr = 0.05;
        g.al = -0.55; g.ar = -0.5; g.el = -0.55; g.er = -0.6; g.alz = 0.05; g.arz = -0.05;
        g.sx = 0.14 + Math.sin(t * 1.6) * 0.012; g.hx = -0.05 + Math.sin(t * 0.4) * 0.1; g.hy += Math.sin(t * 0.25) * 0.45;
        g.flapL = -0.95; g.flapR = -0.95; g.flare = 0.3; break;
      case 'ground':
        g.py = 0.26; g.tl = -1.45; g.tr = -1.35; g.kl = 0.2; g.kr = 0.5; g.al = 0.55; g.ar = 0.5; g.alz = 0.35; g.arz = -0.35; g.el = -0.5; g.er = -0.5;
        g.sx = -0.4; g.hx = -0.45; g.flapL = g.flapR = -1.2; g.flare = 0.4; break;
      case 'work':
        g.sx = 0.85 + Math.sin(t * 1.6) * 0.08; g.tl = -0.35; g.tr = -0.05; g.kl = 0.45; g.kr = 0.25; g.py = 0.89;
        g.al = -1.1 + Math.sin(t * 3) * 0.35; g.ar = -1.0 - Math.sin(t * 3) * 0.35; g.el = g.er = -0.35; g.hx = -0.3; g.sy = Math.sin(t * 1.5) * 0.15; break;
      case 'kneel':
        g.py = 0.5; g.tl = g.tr = -0.25; g.kl = g.kr = 1.75; g.fl = g.fr = 0.6; g.sx = 0.65; g.sy = Math.sin(t * 2) * 0.1;
        g.al = -1.0 + Math.sin(t * 4) * 0.25; g.ar = -1.0 - Math.sin(t * 4) * 0.25; g.el = g.er = -0.4; g.hx = -0.3; break;
      case 'paint':
        g.ar = -1.35 + Math.sin(t * 2.5) * 0.12; g.arz = -0.2 + Math.sin(t * 1.7) * 0.1; g.er = -0.5; g.al = -0.7; g.el = -1.2;
        g.hy += Math.sin(t * 0.6) * 0.15; g.proll = Math.sin(t * 0.5) * 0.03; g.tl = 0.05; g.tr = -0.05; break;
      case 'talk':
        g.ar = -0.5 - Math.max(0, Math.sin(t * 2.2)) * 0.5; g.er = -0.9; g.hx = Math.sin(t * 3) * 0.05; g.sy = Math.sin(t * 1.3) * 0.08; g.proll = Math.sin(t * 0.6) * 0.03; break;
      default: { // idle: 숨쉬기 · 체중 이동 · 가끔 고개 들어 하늘 보기 (캐릭터 시트처럼)
        rate = 6;
        const br = Math.sin(t * 1.7), sh = Math.sin(t * 0.45);
        g.py = 0.95 + br * 0.005 - Math.abs(sh) * 0.01;
        g.proll = sh * 0.04; g.px = sh * 0.025; g.sz = -sh * 0.03; g.sx = -0.03 + br * 0.012;
        g.tl = 0.05 + sh * 0.04; g.tr = -0.05 + sh * 0.04; g.kl = 0.05 + Math.max(0, sh) * 0.16; g.kr = 0.05 + Math.max(0, -sh) * 0.16;
        g.al = 0.06 + br * 0.02; g.ar = 0.06 - br * 0.02; g.el = -0.22; g.er = -0.22;
        g.hy += Math.sin(t * 0.3) * 0.35; g.hx = Math.sin(t * 0.5) * 0.05;
        const cyc = (t + 4) % 16;
        if (s.skyLook && cyc > 9 && cyc < 13.5) {
          g.hx = -0.6; g.hy *= 0.3; g.sx = -0.12;
          if (!s.night || s.night < 0.5) { g.ar = -2.55; g.arz = -0.45; g.er = -1.55; } // 손차양
          else { g.al = 0.15; g.ar = 0.15; }
        }
      }
    }
    // 착지 반동
    if (st.land > 0 && !air) { const l = st.land * st.land; g.py -= 0.13 * l; g.kl += 0.5 * l; g.kr += 0.5 * l; g.tl -= 0.25 * l; g.tr -= 0.25 * l; g.sx += 0.2 * l; g.flare += 0.3 * l; }
    const k = 1 - Math.exp(-dt * rate);
    for (const key of keysA) cur[key] += (g[key] - cur[key]) * k;
    pelvis.position.y = cur.py; pelvis.position.x = cur.px;
    pelvis.rotation.set(0, cur.pyaw, cur.proll);
    spine.rotation.set(cur.sx * 0.4, cur.sy * 0.4, cur.sz * 0.5);
    chest.rotation.set(cur.sx * 0.6, cur.sy * 0.6, cur.sz * 0.5);
    lL.hip.rotation.set(cur.tl, 0, 0); lR.hip.rotation.set(cur.tr, 0, 0);
    lL.kn.rotation.x = cur.kl; lR.kn.rotation.x = cur.kr;
    lL.ft.rotation.x = cur.fl; lR.ft.rotation.x = cur.fr;
    aL.sh.rotation.set(cur.al, 0, cur.alz); aR.sh.rotation.set(cur.ar, 0, cur.arz);
    aL.el.rotation.x = cur.el; aR.el.rotation.x = cur.er;
    neck.rotation.x = cur.hx * 0.4;
    head.rotation.set(cur.hx * 0.6, Math.max(-1.1, Math.min(1.1, cur.hy)), cur.hz);
    hat.rotation.x = cur.hatx;
    for (const f of flaps) {
      f.pv.rotation.x = (f.side > 0 ? cur.flapL : cur.flapR) * 0.9 + 0.04;
      f.pv.rotation.z = f.side * cur.flare * 0.55;
    }
    if (skirt) {
      const sitAmt = Math.min(1, Math.max(0, -(cur.tl + cur.tr) / 2.8));   // 0 서 있음 … 1 앉음
      skirt.rotation.x = (cur.tl + cur.tr) * (0.2 + 0.2 * sitAmt);
      skirt.scale.set(1 + 0.12 * sitAmt, 1 - 0.42 * sitAmt, 1 + 0.25 * sitAmt);
      skirt.position.z = 0.1 * sitAmt;
    }
  }
  return { root, body, update, st };
}
