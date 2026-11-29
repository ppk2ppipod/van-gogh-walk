import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

export const U = { time: { value: 0 } };

// ---------------- 노이즈 / 지형 ----------------
function h2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y) {
  let s = 0, a = 0.5;
  for (let i = 0; i < 4; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return s / 0.9375;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (dx, dz, s) => Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
function rectMask(x, z, x0, x1, z0, z1, f) {
  return smooth(x0 - f, x0, x) * (1 - smooth(x1, x1 + f, x)) * smooth(z0 - f, z0, z) * (1 - smooth(z1, z1 + f, z));
}
export function riverX(z) { return 72 + 6 * Math.sin(z * 0.025) + 3 * Math.sin(z * 0.061 + 1.3); }
export const HILL = { x: -68, z: -124 };
export const MILL = { x: -128, z: -70 };
export const IRIS = { x: riverX(-58) - 17, z: -58 };   // 붓꽃밭
export const ORCH = { x: -96, z: 92 };                  // 아몬드 과수원
export const ROOM = { x: 230, y: 90, z: 230 };           // 아를의 침실 (지형 밖 별도 공간)
export const NCAFE = { x: 262, y: 90, z: 232 };          // 밤의 카페 (실내)
export const STILL = { x: 230, y: 90, z: 264 };          // 정물의 방
export const BEACH = { x: -230, y: 90, z: 230 };         // 생트마리 해변
export const VINE = { x: 112, z: -100 };                 // 붉은 포도밭
export const POPPY = { x: 118, z: 96 };                  // 양귀비 들판
export const COT = { x: 40, z: -136 };                   // 초가집 마을

export function terrainH(x, z) {
  const vil = rectMask(x, z, -62, 62, -98, 54, 26);
  let h = (1 - vil) * (fbm2(x * 0.011 + 3.1, z * 0.011 - 1.7) - 0.42) * 15;
  h += 13 * gauss(x - HILL.x, z - HILL.z, 30) + 10 * gauss(x - MILL.x, z - MILL.z, 24);
  const r = Math.hypot(x, z);
  h += smooth(150, 195, r) * (26 + fbm2(x * 0.02, z * 0.02) * 40);
  h *= 1 - 0.85 * rectMask(x, z, -64, 64, 58, 140, 10);
  h *= 1 - 0.85 * rectMask(x, z, 86, 154, -50, 42, 10);
  const road = Math.max(rectMask(x, z, -150, 160, -5, 5, 8), rectMask(x, z, -6, 6, -100, 145, 8));
  h *= 1 - 0.9 * road;
  const dr = Math.abs(x - riverX(z));
  const bank = smooth(5.5, 10, dr);
  return h * bank + (1 - bank) * (-2.4);
}

// 지역 판별
const inRect = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
export const isWheat = (x, z) => inRect(x, z, -63, 63, 59, 139) && Math.abs(x) > 2.6;
export const isSunflower = (x, z) => inRect(x, z, 87, 153, -49, 41) && Math.abs(z) > 3.6;
export const isVillage = (x, z) => inRect(x, z, -60, 60, -96, 52);
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function polyDist(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
const HILLPATH = [[-6, -66], [-20, -80], [-38, -97], [-55, -112], [HILL.x + 4, HILL.z + 6]];
const MILLPATH = [[-100, 0], [-112, -30], [MILL.x + 6, MILL.z + 8]];
export function isStreet(x, z) {
  return (Math.abs(x) < 18.5 && Math.abs(z) < 18.5) || (Math.abs(x) < 5.2 && z > -74 && z < 52) ||
    (Math.abs(z) < 5.2 && x > -60 && x < 62) || (Math.abs(x) < 13 && z > -74 && z < -58);
}
export function isDirtRoad(x, z) {
  return (Math.abs(z) < 3.2 && ((x > 60 && x < 156) || (x < -58 && x > -150))) ||
    (Math.abs(x) < 2.5 && z > 50 && z < 142) || polyDist(x, z, HILLPATH) < 2.2 || polyDist(x, z, MILLPATH) < 2.0;
}

// ---------------- 붓자국 레이어: 표면에 실제로 붙는 물감 조각들 ----------------
class StrokeLayer {
  constructor() { this.m = []; this.c = []; this.a = []; }
  // p: 위치, n: 표면 법선, t: 붓이 지나간 방향, len/wid: 크기(m), col: 색, off: 표면에서 띄우는 정도
  add(px, py, pz, nx, ny, nz, tx, ty, tz, len, wid, col, off) {
    const d = tx * nx + ty * ny + tz * nz; tx -= d * nx; ty -= d * ny; tz -= d * nz;
    let l = Math.hypot(tx, ty, tz);
    if (l < 1e-4) { tx = ny; ty = -nx; tz = 0; l = Math.hypot(tx, ty, tz); if (l < 1e-4) { tx = 1; ty = 0; tz = 0; l = 1; } }
    tx /= l; ty /= l; tz /= l;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    this.m.push(tx * len, ty * len, tz * len, 0, bx * wid, by * wid, bz * wid, 0, nx, ny, nz, 0, px + nx * off, py + ny * off, pz + nz * off, 1);
    this.c.push(col.r, col.g, col.b); this.a.push((Math.random() * 4) | 0);
  }
  get count() { return this.a.length; }
  build(mat) {
    const n = this.a.length; if (!n) return null;
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('aAtlas', new THREE.InstancedBufferAttribute(new Float32Array(this.a), 1));
    const mesh = new THREE.InstancedMesh(g, mat, n);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(this.m), 16);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.c), 3);
    mesh.receiveShadow = true; mesh.computeBoundingSphere();
    this.m = this.c = this.a = null;
    return mesh;
  }
}
// 머티리얼의 붓터치 텍스처에서 색 몇 개를 뽑아 팔레트로 쓴다
const palCache = new Map();
function palOf(mat) {
  if (palCache.has(mat)) return palCache.get(mat);
  let pal = null; const img = mat.map && mat.map.image;
  if (img && img.getContext) {
    const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data; pal = [];
    for (let i = 0; i < 18; i++) { const k = ((Math.random() * img.width * img.height) | 0) * 4; if (d[k + 3] < 200) continue; pal.push(new THREE.Color().setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, THREE.SRGBColorSpace)); }
    if (!pal.length) pal = null;
  }
  palCache.set(mat, pal); return pal;
}
const _tc = new THREE.Color();
function strokeColor(pal, r) {
  _tc.copy(pal[(r() * pal.length) | 0]).offsetHSL((r() - 0.5) * 0.06, (r() - 0.5) * 0.22, (r() - 0.5) * 0.2);
  if (r() < 0.07) _tc.offsetHSL((r() - 0.5) * 0.22, 0.1, (r() - 0.5) * 0.3);   // 튀는 색 터치
  return _tc;
}
// 지오메트리 표면에서 점 n개 뽑기 (넓이에 비례)
export function sampleGeo(geo, n, r) {
  const P = geo.attributes.position, I = geo.index, tc = I ? I.count / 3 : P.count / 3, cum = new Float32Array(tc);
  const A = new THREE.Vector3(), B2 = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (t) => { const a = I ? I.getX(t * 3) : t * 3, b = I ? I.getX(t * 3 + 1) : t * 3 + 1, c = I ? I.getX(t * 3 + 2) : t * 3 + 2; A.fromBufferAttribute(P, a); B2.fromBufferAttribute(P, b); C.fromBufferAttribute(P, c); };
  let tot = 0; for (let t = 0; t < tc; t++) { tri(t); tot += e1.subVectors(B2, A).cross(e2.subVectors(C, A)).length() * 0.5; cum[t] = tot; }
  const out = []; out.area = tot;
  for (let i = 0; i < n; i++) {
    const x = r() * tot; let lo = 0, hi = tc - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
    tri(lo); let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const nrm = e1.subVectors(B2, A).cross(e2.subVectors(C, A)).normalize();
    out.push([A.x + (B2.x - A.x) * u + (C.x - A.x) * v, A.y + (B2.y - A.y) * u + (C.y - A.y) * v, A.z + (B2.z - A.z) * u + (C.z - A.z) * v, nrm.x, nrm.y, nrm.z]);
  }
  return out;
}

// ---------------- 기하 빌더 (병합 + 손그림 흔들림) ----------------
class Builder {
  constructor() { this.b = new Map(); }
  tri(m, a, b, c, ctr) {
    if (ctr) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const gx = (a[0] + b[0] + c[0]) / 3 - ctr[0], gy = (a[1] + b[1] + c[1]) / 3 - ctr[1], gz = (a[2] + b[2] + c[2]) / 3 - ctr[2];
      if (nx * gx + ny * gy + nz * gz < 0) { const t = b; b = c; c = t; }
    }
    let k = this.b.get(m); if (!k) { k = []; this.b.set(m, k); }
    k.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }
  quad(m, a, b, c, d, ctr) { this.tri(m, a, b, c, ctr); this.tri(m, a, c, d, ctr); }
  // T: local->world
  box(m, Tf, x0, x1, y0, y1, z0, z1, skipBottom = true) {
    const P = [];
    for (let i = 0; i < 8; i++) P.push(Tf(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0));
    const ctr = Tf((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const F = [[0, 2, 6, 4], [1, 5, 7, 3], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
    if (!skipBottom) F.push([0, 4, 5, 1]);
    for (const f of F) this.quad(m, P[f[0]], P[f[1]], P[f[2]], P[f[3]], ctr);
  }
  pyramid(m, Tf, x0, x1, z0, z1, y0, y1) {
    const a = Tf(x0, y0, z0), b = Tf(x1, y0, z0), c = Tf(x1, y0, z1), d = Tf(x0, y0, z1), top = Tf((x0 + x1) / 2, y1, (z0 + z1) / 2);
    const ctr = Tf((x0 + x1) / 2, y0 + (y1 - y0) * 0.3, (z0 + z1) / 2);
    this.tri(m, a, b, top, ctr); this.tri(m, b, c, top, ctr); this.tri(m, c, d, top, ctr); this.tri(m, d, a, top, ctr);
  }
  build(group, { uvScale = 3.2, wobble = 0.07, shadow = true, strokes = null, rnd = Math.random, density = 9, big = 1 } = {}) {
    for (const [mat, arr] of this.b) {
      const pos = new Float32Array(arr);
      if (wobble > 0) {
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i], y = pos[i + 1], z = pos[i + 2];
          const k = Math.min(1, Math.max(0, y / 1.5)) * wobble;
          pos[i] += k * (Math.sin(y * 1.3 + z * 0.7 + x * 0.2) + 0.6 * Math.sin(z * 2.1 + x * 1.7));
          pos[i + 2] += k * (Math.sin(y * 1.1 + x * 0.8 - z * 0.3) + 0.6 * Math.sin(x * 2.3 - z * 1.3));
          pos[i + 1] += k * 0.4 * Math.sin(x * 1.9 + z * 1.4);
        }
      }
      const uv = new Float32Array(pos.length / 3 * 2);
      for (let t = 0; t < pos.length; t += 9) {
        const ax = pos[t], ay = pos[t + 1], az = pos[t + 2];
        const ux = pos[t + 3] - ax, uy = pos[t + 4] - ay, uz = pos[t + 5] - az, vx = pos[t + 6] - ax, vy = pos[t + 7] - ay, vz = pos[t + 8] - az;
        const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
        for (let j = 0; j < 3; j++) {
          const x = pos[t + j * 3], y = pos[t + j * 3 + 1], z = pos[t + j * 3 + 2];
          const o = (t / 3 + j) * 2;
          if (ny >= nx && ny >= nz) { uv[o] = x / uvScale; uv[o + 1] = z / uvScale; }
          else if (nx >= nz) { uv[o] = z / uvScale; uv[o + 1] = y / uvScale; }
          else { uv[o] = x / uvScale; uv[o + 1] = y / uvScale; }
        }
      }
      if (strokes && palOf(mat)) {
        const pal = palOf(mat);
        for (let t = 0; t < pos.length; t += 9) {
          const ax = pos[t], ay = pos[t + 1], az = pos[t + 2], ux = pos[t + 3] - ax, uy = pos[t + 4] - ay, uz = pos[t + 5] - az, vx = pos[t + 6] - ax, vy = pos[t + 7] - ay, vz = pos[t + 8] - az;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l2 = Math.hypot(nx, ny, nz), area = l2 * 0.5;
          const sc = ay > 70 && !mat.userData.outdoor ? 0.42 : 1;   // 실내는 작은 붓으로 촘촘하게
          if (area < 0.3 * sc * sc) continue;
          nx /= l2; ny /= l2; nz /= l2;
          const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz)), hmin = 2 * area / longest;
          const maxLen = Math.min(1.25 * Math.sqrt(area), Math.max(0.09, hmin * 0.62)), nominal = 0.77 * sc * big;
          const fn = area * density / (sc * sc) * (sc < 1 ? 0.75 : 1) * Math.min(4, Math.pow(Math.max(1, nominal / maxLen), 1.6)); let cnt = Math.floor(fn) + (rnd() < fn % 1 ? 1 : 0);
          while (cnt-- > 0) {
            let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
            const x = ax + ux * a + vx * b, y = ay + uy * a + vy * b, z = az + uz * a + vz * b;
            let tx, ty, tz;
            if (Math.abs(ny) > 0.93) { const an = noise2(x * 0.18, z * 0.18) * 6.283 + (rnd() - 0.5) * 0.7; tx = Math.cos(an); ty = 0; tz = Math.sin(an); }   // 바닥·천장: 흐르는 방향
            else if (rnd() < 0.22) { tx = -nz + (rnd() - 0.5) * 0.4; ty = (rnd() - 0.5) * 0.4; tz = nx + (rnd() - 0.5) * 0.4; }                                  // 가끔 가로 붓질
            else { tx = (rnd() - 0.5) * 0.55; ty = 1; tz = (rnd() - 0.5) * 0.55; }                                                                                // 벽·지붕: 위아래 붓질
            const len = Math.min(maxLen, (0.55 + rnd() * 0.45) * sc * big), wid = Math.min(len * 0.45, (0.17 + rnd() * 0.11) * sc * big);
            strokes.add(x, y, z, nx, ny, nz, tx, ty, tz, len, wid, strokeColor(pal, rnd), (0.008 + rnd() * 0.04) * sc);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.b.clear();
  }
}
const ID = (x, y, z) => [x, y, z];
function makeT(x, y0, z, th) {
  const c = Math.cos(th), s = Math.sin(th);
  return (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
}

// ---------------- 바람(흔들림) 셰이더 주입 ----------------
export function windify(mat, amp) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = { value: amp };
    sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 wp = vec2(modelMatrix[3][0], modelMatrix[3][2]);
      #ifdef USE_INSTANCING
        wp += vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #endif
      float hh = max(position.y, 0.0);
      float sw = sin(uTime*1.7 + wp.x*0.21 + wp.y*0.13) + 0.45*sin(uTime*3.1 + wp.x*0.5 - wp.y*0.3);
      transformed.x += sw * uWind * hh*hh;
      transformed.z += cos(uTime*1.3 + wp.y*0.17 + wp.x*0.05) * uWind * 0.55 * hh*hh;`);
  };
  mat.customProgramCacheKey = () => 'wind' + amp;
  return mat;
}

function instanced(geo, mat, list, { cast = false, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const d = new THREE.Object3D();
  list.forEach((p, i) => {
    d.position.set(p.x, p.y, p.z); d.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
    d.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
  });
  m.count = list.length;
  m.castShadow = cast; m.receiveShadow = receive; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  return m;
}
function crossQuad(w, h, n = 3) {
  const parts = [];
  for (let i = 0; i < n; i++) { const a = new THREE.PlaneGeometry(w, h); a.translate(0, h / 2, 0); a.rotateY(i * Math.PI / n); parts.push(a); }
  const g = mergeGeometries(parts);
  const no = g.attributes.normal; for (let i = 0; i < no.count; i++) no.setXYZ(i, 0, 1, 0);
  return g;
}

// =====================================================================
export function buildWorld(scene, opt = {}) {
  // lite(TV 모드): 붓자국·식물 개수를 줄이고 대신 붓을 굵게
  const LQ = !!opt.lite, DEN = LQ ? 0.38 : 1, BIG = LQ ? 1.6 : 1;
  const W = { colliders: [], seats: {}, interact: [], doors: [], lamps: [], lights: [], anim: [], nightMats: [], zones: [] };
  const root = new THREE.Group(); scene.add(root);
  const r = T.rand(1888);

  // ---------- 충돌 ----------
  const GRID = 8, grid = new Map(), tall = [];
  function addCol(c) {
    if (c.type === 'box') { c.cos = Math.cos(c.rot || 0); c.sin = Math.sin(c.rot || 0); }
    W.colliders.push(c);
    const R = (c.type === 'box' ? Math.hypot(c.hw, c.hd) : c.r) + 1;
    for (let gx = Math.floor((c.x - R) / GRID); gx <= Math.floor((c.x + R) / GRID); gx++)
      for (let gz = Math.floor((c.z - R) / GRID); gz <= Math.floor((c.z + R) / GRID); gz++) {
        const k = gx + ',' + gz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c);
      }
    if (c.top > 2.2 && c.type === 'box') tall.push(c);
  }
  const STEP = 0.45;
  W.resolve = (p, rad, feetY) => {
    const list = grid.get(Math.floor(p.x / GRID) + ',' + Math.floor(p.z / GRID)) || [];
    for (let it = 0; it < 2; it++) for (const c of list) {
      if (feetY >= c.top - STEP) continue;
      if (c.type === 'box') {
        const dx = p.x - c.x, dz = p.z - c.z;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const ax = Math.abs(lx), az = Math.abs(lz);
        if (ax > c.hw + rad || az > c.hd + rad) continue;
        const px = c.hw + rad - ax, pz = c.hd + rad - az;
        let nlx = lx, nlz = lz;
        if (px < pz) nlx = Math.sign(lx || 1) * (c.hw + rad); else nlz = Math.sign(lz || 1) * (c.hd + rad);
        p.x = c.x + nlx * c.cos + nlz * c.sin; p.z = c.z - nlx * c.sin + nlz * c.cos;
      } else {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (d >= c.r + rad) continue;
        const k = (c.r + rad) / (d || 1e-3);
        p.x = c.x + dx * k; p.z = c.z + dz * k;
      }
    }
    const rx = riverX(p.z), dr = p.x - rx;
    if (Math.abs(p.z) > 2.1 && Math.abs(dr) < 7.4) p.x = rx + Math.sign(dr || 1) * 7.4;
    const rr = Math.hypot(p.x, p.z); if (rr > 172 && feetY < 70) { p.x *= 172 / rr; p.z *= 172 / rr; }
  };
  W.support = (x, z, feetY) => {
    let s = terrainH(x, z);
    const list = grid.get(Math.floor(x / GRID) + ',' + Math.floor(z / GRID)) || [];
    for (const c of list) {
      if (feetY < c.top - STEP) continue;
      if (c.type === 'box') {
        const dx = x - c.x, dz = z - c.z;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) <= c.hw + 0.15 && Math.abs(lz) <= c.hd + 0.15) s = Math.max(s, c.top);
      } else if (Math.hypot(x - c.x, z - c.z) <= c.r + 0.15) s = Math.max(s, c.top);
    }
    return s;
  };
  // 카메라 가림 검사 (높은 건물 박스 대상)
  W.camBlock = (A, B) => {
    let best = 1;
    for (const c of tall) {
      if (Math.hypot(c.x - A.x, c.z - A.z) > 30) continue;
      const ax = A.x - c.x, az = A.z - c.z, bx = B.x - c.x, bz = B.z - c.z;
      const lax = ax * c.cos - az * c.sin, laz = ax * c.sin + az * c.cos;
      const lbx = bx * c.cos - bz * c.sin, lbz = bx * c.sin + bz * c.cos;
      const dx = lbx - lax, dz = lbz - laz;
      let t0 = 0, t1 = 1, ok = true;
      for (const [o, d, h] of [[lax, dx, c.hw], [laz, dz, c.hd]]) {
        if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) { ok = false; break; } continue; }
        let ta = (-h - o) / d, tb = (h - o) / d; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (!ok || t0 <= 0) continue;
      const y = A.y + (B.y - A.y) * t0;
      if (y < c.top + 0.5 && t0 < best) best = t0;
    }
    return best;
  };

  // ---------- 머티리얼 ----------
  const M = {};
  for (const k of Object.keys(T.P)) M[k] = T.toon(T.ptex(k, { angle: k.startsWith('roof') ? 0 : Math.PI / 2, spread: 0.45 }));
  M.roofRed.side = M.roofOrange.side = M.roofBlue.side = M.roofSlate.side = THREE.DoubleSide;
  M.awning.side = THREE.DoubleSide;
  M.water = T.toon(T.ptex('water', { angle: 0, spread: 0.15 }));
  M.water.map.repeat.set(1, 1);
  const winLit = new THREE.MeshBasicMaterial({ color: 0x223355 });
  const winDark = new THREE.MeshBasicMaterial({ color: 0x1e2a48 });
  const lampHead = new THREE.MeshBasicMaterial({ color: 0x555544 });
  const stained = new THREE.MeshBasicMaterial({ color: 0x2a3060 });
  W.nightMats = { winLit, winDark, lampHead, stained };
  const B = new Builder();
  const SL = { build: new StrokeLayer(), trees: new StrokeLayer() };
  const strokeMat = T.strokeMaterial();
  // 일반 메시(풍차 몸통, 건초더미, 꽃병 등)에도 붓자국을 입힌다. dir: 'v' 위아래, 'h' 둘레 방향
  const strokeMesh = (mesh, n, len = 0.6, dir = 'v') => {
    const pal = palOf(mesh.material); if (!pal) return;
    mesh.updateMatrix(); const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrix), v = new THREE.Vector3(), nn = new THREE.Vector3();
    for (const p of sampleGeo(mesh.geometry, Math.round(n * DEN), r)) {
      v.set(p[0], p[1], p[2]).applyMatrix4(mesh.matrix); nn.set(p[3], p[4], p[5]).applyMatrix3(nm).normalize();
      const ln = len * (0.7 + r() * 0.6) * (LQ ? 1.4 : 1);
      if (dir === 'h') SL.build.add(v.x, v.y, v.z, nn.x, nn.y, nn.z, -nn.z + (r() - 0.5) * 0.4, (r() - 0.5) * 0.3, nn.x + (r() - 0.5) * 0.4, ln, ln * 0.4, strokeColor(pal, r), 0.004 + r() * 0.02 * len);
      else SL.build.add(v.x, v.y, v.z, nn.x, nn.y, nn.z, (r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5, ln, ln * 0.4, strokeColor(pal, r), 0.004 + r() * 0.02 * len);
    }
  };

  // ---------- 지면 ----------
  {
    const S = 2048, c = T.canvas(S), ctx = c.getContext('2d');
    const toPx = v => (v + 200) * S / 400, toW = p => p / S * 400 - 200;
    const box = (x0, z0, x1, z1) => [toPx(x0), toPx(z0), toPx(x1), toPx(z1)];
    ctx.fillStyle = '#6c9440'; ctx.fillRect(0, 0, S, S);
    const flowA = (px, py) => noise2(px * 0.004, py * 0.004) * 7;
    T.paint(ctx, S, S, { colors: ['#7aa844', '#5a8a36', '#97bf58', '#4c7a3c', '#b5c45e', '#6a9a6a', '#3f6a48', '#8fb04a', '#a8b850'], count: 85000, len: [8, 20], width: [3, 6], spread: 0.25, angleFn: flowA, wrap: false }, r);
    // 먼 산 (알피유 산맥 – 푸른 보라)
    T.paint(ctx, S, S, { colors: ['#7d86b8', '#6a74a8', '#9aa0c8', '#8a7aa8', '#a8b0c8', '#5c6898', '#b8a890'], count: 40000, len: [10, 24], width: [4, 7], spread: 0.3, angleFn: flowA, wrap: false, region: (x, y, rr) => Math.hypot(toW(x), toW(y)) > 150 + rr() * 25 }, r);
    // 마을 흙바닥
    T.paint(ctx, S, S, { colors: ['#c9a46a', '#b88f55', '#d8b97c', '#a98a6a', '#9c9a7a', '#c4b088'], count: 26000, len: [6, 14], width: [3, 6], spread: 1, wrap: false, box: box(-62, -98, 62, 54), region: (x, y, rr) => rectMask(toW(x), toW(y), -58, 58, -94, 50, 6) > rr() }, r);
    // 밀밭
    T.paint(ctx, S, S, { colors: ['#e6c04a', '#d4a22e', '#f0d870', '#c88a2a', '#b8a038', '#f5e6a0', '#d9b44a'], count: 52000, len: [10, 24], width: [3, 6], angle: 0, spread: 0.25, wrap: false, box: box(-66, 56, 66, 142), region: (x, y) => isWheat(toW(x), toW(y)) }, r);
    // 해바라기 밭 흙
    T.paint(ctx, S, S, { colors: ['#7a8a3a', '#9a9a40', '#5f7a3a', '#c0a44a', '#6c8c4a', '#d8b850'], count: 34000, len: [8, 18], width: [3, 6], spread: 0.5, wrap: false, box: box(84, -52, 156, 44), region: (x, y) => isSunflower(toW(x), toW(y)) }, r);
    // 강
    T.paint(ctx, S, S, { colors: ['#6a8a5a', '#8a7a50', '#4a6a5a', '#9aa070', '#5a7a8a'], count: 20000, len: [8, 16], width: [3, 6], angle: Math.PI / 2, spread: 0.3, wrap: false, box: box(50, -200, 95, 200), region: (x, y) => Math.abs(toW(x) - riverX(toW(y))) < 11 }, r);
    // 흙길
    T.paint(ctx, S, S, { colors: ['#c8a060', '#b08850', '#d8b878', '#a07848', '#e0c890'], count: 26000, len: [6, 14], width: [3, 6], spread: 1, wrap: false, region: (x, y) => isDirtRoad(toW(x), toW(y)) }, r);
    // 자갈 포장 (카페 테라스의 보랏빛·주황 자갈)
    const stBox = box(-62, -76, 64, 54), stReg = (x, y) => isStreet(toW(x), toW(y));
    T.paint(ctx, S, S, { colors: ['#5e5670', '#4c5068', '#6a5a60'], count: 26000, len: [4, 8], width: [6, 9], spread: 1, wrap: false, box: stBox, region: stReg }, r);
    T.paint(ctx, S, S, { colors: ['#c9a978', '#a796b8', '#8492c0', '#ddb885', '#e3a55c', '#9a8aa8', '#b5a090', '#7d8fb0'], count: 70000, len: [2, 5], width: [4, 7], spread: 1, wrap: false, box: stBox, region: stReg }, r);
    // 들꽃 점
    T.paint(ctx, S, S, { colors: ['#e8403a', '#f4f0e0', '#f2d040', '#c868c0', '#f6f0f8'], count: 6000, len: [1, 2], width: [3, 4], spread: 1, wrap: false, region: (x, y) => { const X = toW(x), Z = toW(y); return !isVillage(X, Z) && !isWheat(X, Z) && !isSunflower(X, Z) && Math.hypot(X, Z) < 150; } }, r);
    const gpix = ctx.getImageData(0, 0, S, S).data;
    W.groundColor = (x, z, out) => { const px = Math.max(0, Math.min(S - 1, toPx(x) | 0)), py = Math.max(0, Math.min(S - 1, toPx(z) | 0)), k = (py * S + px) * 4; return out.setRGB(gpix[k] / 255, gpix[k + 1] / 255, gpix[k + 2] / 255, THREE.SRGBColorSpace); };
    const gt = new THREE.CanvasTexture(c); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(400, 400, 220, 220); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const gm = T.toon(gt);
    const detail = T.detailTex();
    gm.onBeforeCompile = (sh) => {
      sh.uniforms.tDetail = { value: detail };
      sh.fragmentShader = 'uniform sampler2D tDetail;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 dtl = texture2D(tDetail, vMapUv*120.0).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), dtl*1.62, 0.6);`);
    };
    gm.customProgramCacheKey = () => 'ground';
    const ground = new THREE.Mesh(geo, gm); ground.receiveShadow = true; root.add(ground);
  }

  // ---------- 집 ----------
  function house(o) {
    const { x, z, w, d, floors = 2, th = 0 } = o;
    const y0 = terrainH(x, z) - (o.sink ?? 0.25);
    const Tf = makeT(x, y0, z, th);
    const h = floors * 3 + 0.5 + (o.sink ? o.sink - 0.25 : 0), rh = o.rh ?? d * 0.32;
    const wall = o.wall, roof = o.roof, sh = o.shutter, door = o.door ?? M.doorBrown;
    B.box(M.trim, Tf, -w / 2 - 0.1, w / 2 + 0.1, 0, 0.6, -d / 2 - 0.1, d / 2 + 0.1);
    B.box(wall, Tf, -w / 2, w / 2, 0, h, -d / 2, d / 2);
    const ox = 0.3, oz = 0.55, ctr = Tf(0, h, 0);
    // 지붕 경사
    const fl = Tf(-w / 2 - ox, h - 0.05, d / 2 + oz), fr = Tf(w / 2 + ox, h - 0.05, d / 2 + oz), rl = Tf(-w / 2 - ox, h + rh, 0), rr2 = Tf(w / 2 + ox, h + rh, 0);
    const bl = Tf(-w / 2 - ox, h - 0.05, -d / 2 - oz), br = Tf(w / 2 + ox, h - 0.05, -d / 2 - oz);
    B.quad(roof, fl, fr, rr2, rl, ctr); B.quad(roof, bl, br, rr2, rl, ctr);
    const wc = Tf(0, h * 0.5, 0);
    B.tri(wall, Tf(-w / 2, h, d / 2), Tf(-w / 2, h, -d / 2), Tf(-w / 2, h + rh, 0), wc);
    B.tri(wall, Tf(w / 2, h, d / 2), Tf(w / 2, h, -d / 2), Tf(w / 2, h + rh, 0), wc);
    if (!o.noChimney) { const cx = (r() - 0.5) * w * 0.6; B.box(M.wallStone, Tf, cx - 0.35, cx + 0.35, h + rh * 0.3, h + rh + 0.9, -d * 0.22 - 0.35, -d * 0.22 + 0.35); }
    const ws = o.winScale ?? 1;
    const win = (face, lx, ly) => {
      const ww = 0.85 * ws, wh = 1.2 * ws * (o.winTall ?? 1);
      const lit = r() < 0.62 ? winLit : winDark;
      if (face === 'f' || face === 'b') {
        const s = face === 'f' ? 1 : -1, zf = s * d / 2;
        B.box(o.glass || lit, Tf, lx - ww / 2, lx + ww / 2, ly - wh / 2, ly + wh / 2, Math.min(zf, zf + s * 0.05), Math.max(zf, zf + s * 0.05));
        if (sh) { B.box(sh, Tf, lx - ww / 2 - 0.45, lx - ww / 2 - 0.02, ly - wh / 2, ly + wh / 2, Math.min(zf, zf + s * 0.1), Math.max(zf, zf + s * 0.1)); B.box(sh, Tf, lx + ww / 2 + 0.02, lx + ww / 2 + 0.45, ly - wh / 2, ly + wh / 2, Math.min(zf, zf + s * 0.1), Math.max(zf, zf + s * 0.1)); }
        B.box(M.trim, Tf, lx - ww / 2 - 0.1, lx + ww / 2 + 0.1, ly - wh / 2 - 0.14, ly - wh / 2, Math.min(zf, zf + s * 0.16), Math.max(zf, zf + s * 0.16));
      } else {
        const s = face === 'r' ? 1 : -1, xf = s * w / 2;
        B.box(o.glass || lit, Tf, Math.min(xf, xf + s * 0.05), Math.max(xf, xf + s * 0.05), ly - wh / 2, ly + wh / 2, lx - ww / 2, lx + ww / 2);
        if (sh) { B.box(sh, Tf, Math.min(xf, xf + s * 0.1), Math.max(xf, xf + s * 0.1), ly - wh / 2, ly + wh / 2, lx - ww / 2 - 0.45, lx - ww / 2 - 0.02); B.box(sh, Tf, Math.min(xf, xf + s * 0.1), Math.max(xf, xf + s * 0.1), ly - wh / 2, ly + wh / 2, lx + ww / 2 + 0.02, lx + ww / 2 + 0.45); }
      }
    };
    const n = Math.max(1, Math.floor((w - 0.8) / 2.4));
    let doorLx = null;
    for (let f = 0; f < floors; f++) {
      const ly = 0.6 + f * 3 + 1.55;
      for (let i = 0; i < n; i++) {
        const lx = -w / 2 + (i + 0.5) * w / n;
        if (f === 0 && !o.noDoor && i === Math.floor(n / 2)) { doorLx = lx; continue; }
        if (!(f === 0 && o.noFrontGround)) win('f', lx, ly);
        if (!o.noBack) win('b', lx, ly);
      }
      if (d > 6.5 && !o.noSide) { win('l', 0, ly); win('r', 0, ly); }
    }
    if (doorLx !== null) {
      B.box(door, Tf, doorLx - 0.6, doorLx + 0.6, 0.3, 2.6, d / 2, d / 2 + 0.1);
      B.box(M.trim, Tf, doorLx - 0.8, doorLx + 0.8, 2.6, 2.8, d / 2, d / 2 + 0.14);
      B.box(M.wallStone, Tf, doorLx - 0.9, doorLx + 0.9, 0, 0.3, d / 2, d / 2 + 0.6);
      const dp = Tf(doorLx, 0, d / 2 + 1.2);
      W.doors.push({ x: dp[0], z: dp[2], fx: Tf(doorLx, 0, d / 2)[0], fz: Tf(doorLx, 0, d / 2)[2] });
    }
    addCol({ type: 'box', x, z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, rot: th, top: y0 + h + rh });
    return { Tf, h, doorLx, y0 };
  }
  const wallSet = [M.wallYellow, M.wallCream, M.wallCream, M.wallOchre, M.wallPink, M.wallBlue, M.wallCream];
  const roofSet = [M.roofRed, M.roofOrange, M.roofRed, M.roofBlue, M.roofSlate, M.roofOrange];
  const shutSet = [M.shutterBlue, M.shutterGreen, M.shutterTeal, M.shutterBlue, null];
  const pick = a => a[(r() * a.length) | 0];
  const randHouse = (x, z, w, d, th, extra = {}) => house({ x, z, w, d, th, floors: 1 + ((r() * 2.4) | 0), wall: pick(wallSet), roof: pick(roofSet), shutter: pick(shutSet), door: r() < 0.5 ? M.doorBrown : M.doorGreen, ...extra });

  // 거리 양쪽 줄집
  function row(axis, side, from, to, back = true) {
    const dir = Math.sign(to - from);
    let t = from;
    while ((to - t) * dir > 3) {
      const w = 6 + r() * 3.2, d = 7 + r() * 2.5;
      if ((to - t) * dir < w) break;
      const c = t + dir * w / 2, off = 5.6 + d / 2;
      let x, z, th;
      if (axis === 'z') { x = side * off; z = c; th = side < 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { z = side * off; x = c; th = side < 0 ? 0 : Math.PI; }
      randHouse(x, z, w, d, th);
      if (back && r() < 0.75) {
        const d2 = 6 + r() * 2, off2 = off + d / 2 + 2.6 + d2 / 2, w2 = w * (0.7 + r() * 0.3);
        if (axis === 'z') randHouse(side * off2, c, w2, d2, th, { noDoor: true });
        else randHouse(c, side * off2, w2, d2, th, { noDoor: true });
      }
      t += dir * (w + 0.8 + r() * 1.8);
    }
  }
  // 광장 둘레
  const cafe = house({ x: 12, z: -23.5, w: 12, d: 10, th: 0, floors: 2, wall: T.toon(T.strokeTex('cafeWall', ['#e8a840', '#f2c050', '#d88a30', '#f8d870', '#c87a28'], { angle: Math.PI / 2 })), roof: M.roofRed, shutter: M.shutterBlue, door: M.doorBrown, noFrontGround: true });
  house({ x: -11.5, z: -23, w: 12, d: 9, th: 0, floors: 2, wall: M.wallCream, roof: M.roofOrange, shutter: M.shutterGreen });
  const yellow = house({ x: 23, z: 11.5, w: 12, d: 9, th: -Math.PI / 2, floors: 2, wall: M.wallYellow, roof: M.roofOrange, shutter: M.shutterGreen, door: M.doorGreen });
  house({ x: 23, z: -11.5, w: 12, d: 9, th: -Math.PI / 2, floors: 2, wall: M.wallPink, roof: M.roofRed, shutter: M.shutterBlue });
  house({ x: -11.5, z: 23, w: 12, d: 9, th: Math.PI, floors: 2, wall: M.wallOchre, roof: M.roofRed, shutter: M.shutterTeal });
  house({ x: 11.5, z: 23, w: 12, d: 9, th: Math.PI, floors: 3, wall: M.wallCream, roof: M.roofBlue, shutter: M.shutterBlue });
  house({ x: -23, z: -11.5, w: 12, d: 9, th: Math.PI / 2, floors: 2, wall: M.wallBlue, roof: M.roofOrange, shutter: M.shutterGreen });
  house({ x: -23, z: 11.5, w: 12, d: 9, th: Math.PI / 2, floors: 1, wall: M.wallYellow, roof: M.roofRed, shutter: M.shutterBlue });
  row('z', -1, -31, -58); row('z', 1, -31, -58);
  row('z', -1, 31, 50); row('z', 1, 31, 50);
  row('x', -1, -31, -58); row('x', 1, -31, -58);
  row('x', -1, 31, 54); row('x', 1, 31, 54);

  // ---------- 카페 테라스 ----------
  {
    addCol({ type: 'box', x: 12, z: -14.6, hw: 6, hd: 3.4, top: 0.14 });
    B.box(T.toon(T.ptex('terrace', { angle: 0, spread: 0.2 })), ID, 6, 18, -0.2, 0.14, -18, -11.2);
    // 차양
    const aw = M.awning, ctr = [12, 0, -16];
    B.quad(aw, [6.2, 3.7, -18], [17.8, 3.7, -18], [17.8, 3.0, -12.2], [6.2, 3.0, -12.2], ctr);
    B.box(aw, ID, 6.2, 17.8, 2.55, 3.05, -12.3, -12.15);
    B.box(aw, ID, 6.1, 6.25, 3.0, 3.7, -18, -12.2); B.box(aw, ID, 17.75, 17.9, 3.0, 3.7, -18, -12.2);
    B.box(M.iron, ID, 6.2, 6.32, 0, 3.0, -12.3, -12.18); B.box(M.iron, ID, 17.7, 17.82, 0, 3.0, -12.3, -12.18);
    // 큰 창 (밤에 노랗게)
    B.box(winLit, ID, 7.5, 16.5, 0.7, 2.7, -18.05, -17.95);
    tall.push({ x: 12, z: -15.1, hw: 5.9, hd: 2.95, top: 3.7, cos: 1, sin: 0 });
    // 간판
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: T.signTex('CAFÉ'), transparent: true, alphaTest: 0.5 }));
    sign.position.set(12, 2.85, -12.1); sign.scale.set(0.62, 0.62, 1); root.add(sign);
    W.cafeSign = sign;
    // 테이블 · 의자
    const top = new THREE.MeshToonMaterial({ color: 0xf0ece0, gradientMap: T.gradientMap() });
    const tg = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), lg = new THREE.CylinderGeometry(0.04, 0.12, 0.75, 6);
    const chair = T.toon(T.ptex('hay', { angle: 0 }));
    let si = 0;
    for (const tx of [8.4, 12, 15.6]) for (const tz of [-16.2, -13.2]) {
      const t1 = new THREE.Mesh(tg, top); t1.position.set(tx, 0.92, tz); t1.castShadow = true; root.add(t1);
      const l1 = new THREE.Mesh(lg, M.iron); l1.position.set(tx, 0.52, tz); root.add(l1);
      addCol({ type: 'circle', x: tx, z: tz, r: 0.48, top: 0.95 });
      for (const sx of [-1, 1]) {
        const cx = tx + sx * 0.95, th = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        const Tf = makeT(cx, 0.14, tz, th);
        B.box(chair, Tf, -0.22, 0.22, 0.42, 0.48, -0.22, 0.22);
        B.box(M.wood, Tf, -0.22, 0.22, 0.48, 1.0, -0.26, -0.2);
        for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B.box(M.wood, Tf, a - 0.025, a + 0.025, 0, 0.42, b - 0.025, b + 0.025);
        W.seats['cafe' + si] = { id: 'cafe' + si, x: cx, z: tz, y: 0.62, th, kind: 'cafe' };
        si++;
      }
    }
    W.cafePos = new THREE.Vector3(12, 2.8, -15);
    const L = new THREE.PointLight(0xffc060, 0, 22, 1.6); L.position.set(12, 3.0, -14.5); root.add(L);
    W.lights.push({ light: L, max: 38 });
    const L2 = new THREE.PointLight(0xffb050, 0, 16, 1.6); L2.position.set(12, 2.0, -17); root.add(L2);
    W.lights.push({ light: L2, max: 18 });
  }

  // ---------- 노란 집 ----------
  W.yellowDoor = W.doors[W.doors.length - 1];
  {
    const yd = W.doors.find(d => d.x > 15 && d.x < 20 && d.z > 5 && d.z < 18);
    if (yd) W.yellowDoor = yd;
  }

  // ---------- 교회 ----------
  {
    const nave = house({ x: 0, z: -88, w: 17, d: 9.5, th: Math.PI / 2, floors: 2, wall: M.wallStone, roof: M.roofSlate, shutter: null, noDoor: true, winScale: 1.0, winTall: 2.0, glass: stained, noChimney: true, rh: 4 });
    const Tt = makeT(0, terrainH(0, -78) - 0.3, -77.5, 0);
    B.box(M.wallStone, Tt, -2.3, 2.3, 0, 16, -2.3, 2.3);
    B.box(M.trim, Tt, -2.5, 2.5, 15.6, 16.2, -2.5, 2.5);
    B.pyramid(M.roofSlate, Tt, -2.4, 2.4, -2.4, 2.4, 16.2, 28.5);
    B.box(M.iron, Tt, -0.06, 0.06, 28.3, 30, -0.06, 0.06); B.box(M.iron, Tt, -0.5, 0.5, 29.2, 29.32, -0.06, 0.06);
    B.box(M.doorBrown, Tt, -0.9, 0.9, 0, 3.2, 2.3, 2.42);
    for (const yy of [6.5, 11.5]) { B.box(stained, Tt, -0.5, 0.5, yy, yy + 2, 2.3, 2.36); B.box(stained, Tt, -2.36, -2.3, yy, yy + 2, -0.5, 0.5); B.box(stained, Tt, 2.3, 2.36, yy, yy + 2, -0.5, 0.5); }
    addCol({ type: 'box', x: 0, z: -77.5, hw: 2.4, hd: 2.4, top: 28 });
    W.churchDoor = { x: 0, z: -74.3 };
  }

  // ---------- 분수 ----------
  {
    const stone = M.wallStone;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.4, 0.65, 28), stone); basin.position.y = 0.32; basin.castShadow = basin.receiveShadow = true; root.add(basin);
    const wat = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.05, 28), M.water); wat.position.y = 0.58; root.add(wat);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 1.6, 10), stone); col.position.y = 1.2; col.castShadow = true; root.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.32, 18), stone); bowl.position.y = 2.0; bowl.castShadow = true; root.add(bowl);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), stone); tip.position.y = 2.35; root.add(tip);
    addCol({ type: 'circle', x: 0, z: 0, r: 2.35, top: 0.65 });
    addCol({ type: 'circle', x: 0, z: 0, r: 0.9, top: 2.4 });
    // 물줄기 (작은 반투명 입자)
    const dropG = new THREE.BufferGeometry(); const N = 60; const dp = new Float32Array(N * 3); dropG.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const drops = new THREE.Points(dropG, new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.09, transparent: true, opacity: 0.8 }));
    root.add(drops);
    const seeds = Array.from({ length: N }, () => [r() * 6.28, r()]);
    W.anim.push((dt, t) => {
      for (let i = 0; i < N; i++) {
        const [a, o] = seeds[i]; const k = (t * 0.6 + o) % 1; const rad = 0.95 + k * 0.9;
        dp[i * 3] = Math.cos(a) * rad; dp[i * 3 + 2] = Math.sin(a) * rad; dp[i * 3 + 1] = 2.1 + 0.35 * Math.sin(k * Math.PI) - k * 1.5;
      }
      dropG.attributes.position.needsUpdate = true;
    });
    W.interact.push({ kind: 'fountain', x: 0, z: 0, r: 3.4, label: '분수 들여다보기' });
  }

  // ---------- 벤치 ----------
  function bench(id, x, z, th, extra = {}) {
    const y0 = terrainH(x, z);
    const Tf = makeT(x, y0, z, th);
    B.box(M.wood, Tf, -0.95, 0.95, 0.42, 0.5, -0.25, 0.25);
    B.box(M.wood, Tf, -0.95, 0.95, 0.55, 1.0, -0.3, -0.24);
    for (const a of [-0.8, 0.8]) B.box(M.iron, Tf, a - 0.05, a + 0.05, 0, 0.42, -0.22, 0.22);
    addCol({ type: 'box', x, z, hw: 0.95, hd: 0.28, rot: th, top: y0 + 0.5 });
    for (const [k, lx] of [[0, -0.45], [1, 0.45]]) {
      const p = Tf(lx, 0, 0.02);
      W.seats[id + k] = { id: id + k, x: p[0], z: p[2], y: y0 + 0.5, th, kind: 'bench', ...extra };
    }
  }
  bench('plazaA', -9, 8, Math.PI * 0.75); bench('plazaB', 9, 9, -Math.PI * 0.75); bench('plazaC', -9.5, -9.5, Math.PI * 0.25);
  bench('church', 9, -66, -Math.PI / 2);
  bench('river', riverX(-24) - 11, -24, Math.PI / 2); bench('river2', riverX(26) - 11, 26, Math.PI / 2);
  {
    const hx = HILL.x + 3, hz = HILL.z + 10;
    bench('hill', hx, hz, Math.atan2(0 - hx, -40 - hz), { view: true });
  }

  // ---------- 가로등 ----------
  const halo = T.haloTex();
  function lamp(x, z, real = false) {
    const y0 = terrainH(x, z);
    B.box(M.iron, ID, x - 0.07, x + 0.07, y0, y0 + 3.3, z - 0.07, z + 0.07);
    B.box(M.iron, ID, x - 0.2, x + 0.2, y0, y0 + 0.4, z - 0.2, z + 0.2);
    B.box(lampHead, ID, x - 0.2, x + 0.2, y0 + 3.3, y0 + 3.8, z - 0.2, z + 0.2);
    B.pyramid(M.iron, ID, x - 0.28, x + 0.28, z - 0.28, z + 0.28, y0 + 3.8, y0 + 4.1);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    sp.position.set(x, y0 + 3.55, z); sp.scale.set(3.2, 3.2, 1); root.add(sp);
    W.lamps.push({ x, z, y: y0 + 3.55, sprite: sp });
    addCol({ type: 'circle', x, z, r: 0.22, top: y0 + 3.8 });
    if (real) { const L = new THREE.PointLight(0xffc870, 0, 18, 1.7); L.position.set(x, y0 + 3.4, z); root.add(L); W.lights.push({ light: L, max: 22 }); }
  }
  lamp(-15.5, -15.5, true); lamp(15.5, 16.5, true); lamp(-16, 16.5); lamp(17, -9.5);
  for (const z of [-32, -46, -60]) { lamp(-5.6, z); lamp(5.6, z - 7); }
  for (const z of [32, 46]) { lamp(5.6, z); lamp(-5.6, z + 7); }
  for (const x of [-32, -48]) { lamp(x, 5.6); lamp(x - 7, -5.6); }
  for (const x of [32, 48]) { lamp(x, -5.6); lamp(x + 7, 5.6); }
  // 강변 (론 강의 별빛 산책로)
  const riverLamps = [];
  for (const z of [-44, -30, -16, 12, 26, 40]) { const x = riverX(z) - 10.2; lamp(x, z, z === 12); riverLamps.push([x, z]); }
  lamp(63.5, 3.2); lamp(86.5, -3.2);

  // ---------- 다리 (랑글루아 도개교) ----------
  {
    const cx = riverX(0), x0 = cx - 11, x1 = cx + 11;
    B.box(M.wood, ID, x0, x1, -0.1, 0.35, -2.2, 2.2);
    for (const s of [-1, 1]) {
      B.box(M.wood, ID, x0, x1, 1.0, 1.12, s * 2.3 - 0.06, s * 2.3 + 0.06);
      for (let x = x0; x <= x1; x += 2.2) B.box(M.wood, ID, x - 0.06, x + 0.06, 0.35, 1.12, s * 2.3 - 0.06, s * 2.3 + 0.06);
      addCol({ type: 'box', x: cx, z: s * 2.35, hw: 11, hd: 0.12, top: 1.2 });
    }
    for (const ex of [cx - 3.2, cx + 3.2]) {
      for (const s of [-1, 1]) B.box(M.wood, ID, ex - 0.14, ex + 0.14, 0.35, 5.6, s * 2.6 - 0.14, s * 2.6 + 0.14);
      B.box(M.wood, ID, ex - 0.16, ex + 0.16, 5.4, 5.75, -2.9, 2.9);
      B.box(M.wood, ID, ex - 2.6, ex + 2.6, 5.75, 5.95, -2.75, -2.55);
      B.box(M.wood, ID, ex - 2.6, ex + 2.6, 5.75, 5.95, 2.55, 2.75);
    }
    for (const sx of [-1, 1]) B.box(M.wallStone, ID, cx + sx * 7 - 1.2, cx + sx * 7 + 1.2, -2.6, 0.0, -3, 3);
    addCol({ type: 'box', x: cx, z: 0, hw: 11, hd: 2.2, top: 0.35 });
    W.interact.push({ kind: 'bridge', x: cx, z: 0, r: 3.2, label: '난간에 기대어 강 보기' });
  }

  // ---------- 강물 ----------
  {
    const pos = [], uv = [], idx = [];
    let n = 0;
    for (let z = -205; z <= 205; z += 4) {
      const cx = riverX(z);
      pos.push(cx - 8.5, -0.85, z, cx + 8.5, -0.85, z); uv.push(0, z / 10, 1.6, z / 10);
      if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const wm = T.toon(T.strokeTex('riverWater', T.P.water, { angle: Math.PI / 2, spread: 0.12, len: [14, 30] }));
    const water = new THREE.Mesh(g, wm); water.receiveShadow = true; root.add(water);
    W.anim.push((dt) => { wm.map.offset.y -= dt * 0.035; });
    // 물 위 불빛 반사 (밤)
    const st = T.streakTex();
    W.streaks = [];
    for (const [lx, lz] of [...riverLamps, [63.5, 3.2], [86.5, -3.2]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 7), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2;
      m.position.set(lx + 5.0, -0.8, lz); root.add(m); W.streaks.push(m);
    }
  }

  // ---------- 풍차 ----------
  {
    const y0 = terrainH(MILL.x, MILL.z);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.0, 9, 10), M.wallCream); tower.position.set(MILL.x, y0 + 4.5, MILL.z); tower.castShadow = true; root.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.6, 10), M.roofRed); cap.position.set(MILL.x, y0 + 10.3, MILL.z); cap.castShadow = true; root.add(cap);
    strokeMesh(tower, 1300, 0.75); strokeMesh(cap, 320, 0.6);
    const hub = new THREE.Group(); hub.position.set(MILL.x + 0, y0 + 8.4, MILL.z + 2.6); root.add(hub);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 7, 0.12), M.wood); spar.position.y = 3.5; arm.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 0.05), M.wallCream); sail.position.set(0.8, 4.0, 0.05); sail.castShadow = true; arm.add(sail);
    }
    W.anim.push((dt) => { hub.rotation.z -= dt * 0.45; });
    addCol({ type: 'circle', x: MILL.x, z: MILL.z, r: 3.0, top: y0 + 11 });
    W.interact.push({ kind: 'windmill', x: MILL.x, z: MILL.z + 3, r: 4.5, label: '풍차 올려다보기' });
  }

  // ---------- 이젤 ----------
  const easelPal = {
    wheat: { sky: ['#3f6fc0', '#7fb2e5', '#f0e6a0', '#2a4a90'], land: ['#e6c04a', '#d4a22e', '#2d5a3a', '#f0d870'] },
    sun: { sky: ['#5f8fd0', '#9fc8f0', '#f0e8c0'], land: ['#f4c430', '#e08a20', '#5f8a3a', '#7aa048'] },
    hill: { sky: ['#1b2a6b', '#2f4fa8', '#6fa0d8', '#f0e08a'], land: ['#1f3b2a', '#3d5585', '#e8c25a', '#5a6a9a'] },
  };
  function easel(id, x, z, th, pal) {
    const y0 = terrainH(x, z);
    const Tf = makeT(x, y0, z, th);
    B.box(M.wood, Tf, -0.42, -0.35, 0, 1.75, -0.05, 0.05); B.box(M.wood, Tf, 0.35, 0.42, 0, 1.75, -0.05, 0.05);
    B.box(M.wood, Tf, -0.04, 0.04, 0, 1.7, -0.6, -0.5);
    B.box(M.wood, Tf, -0.5, 0.5, 0.72, 0.8, -0.05, 0.12);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.75), T.toon(T.easelCanvasTex(T.hashStr(id), pal)));
    const p = Tf(0, 1.2, 0.09); cv.position.set(p[0], p[1], p[2]); cv.rotation.set(-0.12, th, 0, 'YXZ'); root.add(cv);
    addCol({ type: 'circle', x, z, r: 0.5, top: y0 + 1.8 });
    const sp = Tf(0, 0, 1.1);
    W.interact.push({ kind: 'easel', id, x: sp[0], z: sp[2], r: 1.9, label: '이젤 앞에서 그림 그리기', th });
  }
  easel('wheat', 8, 61.5, Math.PI, easelPal.wheat);
  easel('sun', 93, -9, -Math.PI / 2, easelPal.sun);
  easel('hill', HILL.x + 7, HILL.z + 6, Math.atan2(0 - HILL.x - 7, -40 - HILL.z - 6) + Math.PI, easelPal.hill);
  easel('paul', -78, 10, -Math.PI / 2 - 0.3, easelPal.wheat);

  // 우체통
  {
    const x = 17.2, z = 2.6, Tf = makeT(x, 0, z, -Math.PI / 2);
    B.box(M.iron, Tf, -0.05, 0.05, 0, 1.0, -0.05, 0.05);
    B.box(M.shutterBlue, Tf, -0.25, 0.25, 1.0, 1.5, -0.18, 0.18);
    B.box(M.awning, Tf, -0.27, 0.27, 1.5, 1.55, -0.2, 0.2);
    addCol({ type: 'circle', x, z, r: 0.3, top: 1.55 });
    W.interact.push({ kind: 'mailbox', x: x - 0.8, z, r: 1.6, label: '테오에게 온 편지 읽기' });
  }
  W.interact.push({ kind: 'yellowhouse', x: W.yellowDoor.x, z: W.yellowDoor.z, r: 1.8, label: '노란 집 문 두드리기' });
  W.interact.push({ kind: 'church', x: W.churchDoor.x, z: W.churchDoor.z, r: 2.2, label: '교회 종 울리기' });

  // 건초더미
  {
    const hay = T.toon(T.ptex('hay', { angle: 0.3, spread: 0.6 }));
    for (const [x, z] of [[-30, 78], [-42, 96], [26, 104], [40, 82], [-18, 124]]) {
      const y0 = terrainH(x, z);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 1.8, 14), hay); a.position.set(x, y0 + 0.9, z); a.castShadow = true; root.add(a);
      const b = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.8, 14), hay); b.position.set(x, y0 + 2.7, z); b.castShadow = true; root.add(b);
      strokeMesh(a, 330, 0.6); strokeMesh(b, 330, 0.7);
      addCol({ type: 'circle', x, z, r: 1.9, top: y0 + 3.6 });
      W.seats['hay' + x] = { id: 'hay' + x, x, z: z + 2.15, y: y0 + 0.02, th: 0, kind: 'ground' };
    }
  }

  // ---------- 아를의 침실 (실내) ----------
  {
    const R0 = ROOM, y = R0.y, x0 = R0.x - 2.1, x1 = R0.x + 2.1, z0 = R0.z - 2.8, z1 = R0.z + 2.8;
    const wallM = T.toon(T.strokeTex('roomWall', ['#9fbfe0', '#b4cfe8', '#8aaed4', '#c4d8ec', '#a8b8e0'], { angle: Math.PI / 2, spread: 0.5 }));
    const floorM = T.toon(T.strokeTex('roomFloor', ['#8a7a4a', '#a08a52', '#6f7a4a', '#b89a5a', '#7a6a3a', '#9a6a4a'], { angle: Math.PI / 2, spread: 0.12, len: [16, 34] }));
    const bedM = T.toon(T.strokeTex('bedWood', ['#e0a030', '#f0b840', '#c88420', '#f6cc60'], { angle: Math.PI / 2 }));
    const redM = T.toon(T.strokeTex('blanket', ['#c8382a', '#d84a34', '#a82a22', '#e0603c'], { angle: 0 }));
    const linenM = T.toon(T.strokeTex('linen', ['#e8e4b8', '#f2efcc', '#d8d8a0', '#f8f6dc'], { angle: 0 }));
    B.box(floorM, ID, x0 - 0.2, x1 + 0.2, y - 0.3, y, z0 - 0.2, z1 + 0.2);
    B.box(M.wallCream, ID, x0 - 0.2, x1 + 0.2, y + 3.0, y + 3.15, z0 - 0.2, z1 + 0.2, false);
    B.box(wallM, ID, x0 - 0.2, x0, y, y + 3, z0, z1); B.box(wallM, ID, x1, x1 + 0.2, y, y + 3, z0, z1);
    B.box(wallM, ID, x0 - 0.2, x1 + 0.2, y, y + 3, z1, z1 + 0.2);
    // 뒷벽 + 창문
    const wx0 = R0.x - 0.35, wx1 = R0.x + 0.75, wy0 = y + 1.0, wy1 = y + 2.4;
    B.box(wallM, ID, x0 - 0.2, wx0, y, y + 3, z0 - 0.2, z0); B.box(wallM, ID, wx1, x1 + 0.2, y, y + 3, z0 - 0.2, z0);
    B.box(wallM, ID, wx0, wx1, y, wy0, z0 - 0.2, z0); B.box(wallM, ID, wx0, wx1, wy1, y + 3, z0 - 0.2, z0);
    B.box(M.shutterGreen, ID, wx0 - 0.06, wx0 + 0.04, wy0, wy1, z0, z0 + 0.5); B.box(M.shutterGreen, ID, wx1 - 0.04, wx1 + 0.06, wy0, wy1, z0, z0 + 0.5);
    B.box(M.shutterGreen, ID, wx0, wx1, wy0 - 0.08, wy0, z0 - 0.05, z0 + 0.08);
    B.box(M.shutterGreen, ID, (wx0 + wx1) / 2 - 0.03, (wx0 + wx1) / 2 + 0.03, wy0, wy1, z0 - 0.1, z0 - 0.04);
    // 문 (양옆, 파란색)
    B.box(M.shutterBlue, ID, x0, x0 + 0.06, y, y + 2.2, z1 - 1.6, z1 - 0.6); B.box(M.shutterBlue, ID, x1 - 0.06, x1, y, y + 2.2, z1 - 1.5, z1 - 0.5);
    for (const c of [[R0.x, z0 - 0.1, 2.3, 0.1], [R0.x, z1 + 0.1, 2.3, 0.1], [x0 - 0.1, R0.z, 0.1, 2.9], [x1 + 0.1, R0.z, 0.1, 2.9]]) addCol({ type: 'box', x: c[0], z: c[1], hw: c[2], hd: c[3], top: y + 3 });
    addCol({ type: 'box', x: R0.x, z: R0.z, hw: 2.3, hd: 3.0, top: y });
    // 침대 (오른쪽)
    const bx0 = x1 - 1.45, bx1 = x1 - 0.08, bz0 = z0 + 0.25, bz1 = z0 + 3.1;
    B.box(bedM, ID, bx0, bx1, y + 0.25, y + 0.5, bz0, bz1);
    B.box(bedM, ID, bx0 - 0.03, bx1 + 0.03, y, y + 1.25, bz0 - 0.08, bz0 + 0.04);   // 머리판
    B.box(bedM, ID, bx0 - 0.03, bx1 + 0.03, y, y + 0.95, bz1 - 0.04, bz1 + 0.08);   // 발판
    for (const lx of [bx0, bx1 - 0.08]) for (const lz of [bz0, bz1 - 0.08]) B.box(bedM, ID, lx, lx + 0.08, y, y + 0.3, lz, lz + 0.08);
    B.box(linenM, ID, bx0 + 0.04, bx1 - 0.04, y + 0.5, y + 0.66, bz0 + 0.04, bz1 - 0.04);
    B.box(redM, ID, bx0 + 0.02, bx1 - 0.02, y + 0.6, y + 0.74, bz0 + 0.85, bz1 - 0.06);
    B.box(linenM, ID, bx0 + 0.12, bx0 + 0.66, y + 0.66, y + 0.82, bz0 + 0.12, bz0 + 0.62); B.box(linenM, ID, bx0 + 0.72, bx1 - 0.12, y + 0.66, y + 0.82, bz0 + 0.12, bz0 + 0.62);
    addCol({ type: 'box', x: (bx0 + bx1) / 2, z: (bz0 + bz1) / 2, hw: (bx1 - bx0) / 2, hd: (bz1 - bz0) / 2 + 0.06, top: y + 0.74 });
    // 의자 두 개 (골풀 방석의 노란 의자)
    const chairM = M.hay;
    [[x0 + 0.75, z1 - 1.9, Math.PI * 0.35, 'room0'], [R0.x - 0.2, z0 + 0.65, 0.5, 'room1']].forEach(([cx, cz, th, id]) => {
      const Tf = makeT(cx, y, cz, th);
      B.box(chairM, Tf, -0.23, 0.23, 0.44, 0.5, -0.23, 0.23);
      B.box(bedM, Tf, -0.23, 0.23, 0.5, 1.05, -0.27, -0.21);
      for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B.box(bedM, Tf, a - 0.03, a + 0.03, 0, 0.44, b - 0.03, b + 0.03);
      addCol({ type: 'circle', x: cx, z: cz, r: 0.3, top: y + 0.5 });
      W.seats[id] = { id, x: cx, z: cz, y: y + 0.52, th, kind: 'chair' };
    });
    // 탁자 + 물병·대야
    const tx = x0 + 0.55, tz = z0 + 0.7;
    B.box(M.wood, ID, tx - 0.4, tx + 0.4, y + 0.72, y + 0.78, tz - 0.35, tz + 0.35);
    for (const [a, b] of [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.3], [0.34, 0.3]]) B.box(M.wood, ID, tx + a - 0.03, tx + a + 0.03, y, y + 0.72, tz + b - 0.03, tz + b + 0.03);
    B.box(M.shutterBlue, ID, tx - 0.22, tx - 0.06, y + 0.78, y + 1.08, tz - 0.1, tz + 0.06);
    B.box(M.trim, ID, tx + 0.02, tx + 0.3, y + 0.78, y + 0.88, tz - 0.16, tz + 0.14);
    B.box(M.wallBlue, ID, tx + 0.1, tx + 0.18, y + 0.78, y + 1.0, tz + 0.18, tz + 0.26);
    addCol({ type: 'box', x: tx, z: tz, hw: 0.42, hd: 0.37, top: y + 0.8 });
    // 수건 · 거울 · 옷걸이
    B.box(linenM, ID, x0, x0 + 0.04, y + 1.1, y + 1.75, z0 + 1.35, z0 + 1.6);
    B.box(M.iron, ID, x0 + 0.5, x0 + 0.85, y + 1.5, y + 1.95, z0, z0 + 0.04); B.box(M.trim, ID, x0 + 0.54, x0 + 0.81, y + 1.54, y + 1.91, z0 + 0.03, z0 + 0.05);
    B.box(M.wood, ID, x1 - 1.6, x1 - 0.2, y + 1.85, y + 1.92, z0, z0 + 0.06);
    B.box(M.shutterBlue, ID, x1 - 1.3, x1 - 1.0, y + 1.25, y + 1.85, z0 + 0.02, z0 + 0.1); B.box(M.hay, ID, x1 - 0.8, x1 - 0.45, y + 1.72, y + 1.9, z0 + 0.02, z0 + 0.3);
    // 벽의 그림들
    const arts = [[x1 - 0.06, y + 1.75, z0 + 0.9, -Math.PI / 2, ['#e8d8a0', '#c86a3a', '#3a5a8a', '#e0b060']], [x1 - 0.06, y + 1.75, z0 + 1.65, -Math.PI / 2, ['#d8e0b8', '#3d64a8', '#c8642a', '#e8b894']],
      [x1 - 0.06, y + 1.3, z0 + 2.4, -Math.PI / 2, ['#7aa844', '#e6c04a', '#5a8ad0']], [x1 - 0.06, y + 1.9, z0 + 2.4, -Math.PI / 2, ['#f4c430', '#5f8a3a', '#e08a20']],
      [R0.x + 1.45, y + 1.9, z0 + 0.06, 0, ['#5a8ad0', '#7aa844', '#f0e6a0', '#2d5a3a']]];
    arts.forEach((a, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.5), T.toon(T.wallArtTex(500 + i, a[4]))); m.position.set(a[0], a[1], a[2]); m.rotation.y = a[3]; root.add(m); });
    const L = new THREE.PointLight(0xffefd0, 16, 14, 1.4); L.position.set(R0.x - 0.3, y + 2.5, R0.z + 0.4); root.add(L);
  }

  // =====================================================================
  //  추가 무대들
  // =====================================================================
  const tx_ = (key, hexes, o) => T.toon(T.strokeTex(key, hexes, o));
  const chairAt = (cx, y, cz, th, id, sc = 1) => {
    const Tf = makeT(cx, y, cz, th), woodM = tx_('bedWood', ['#e0a030', '#f0b840', '#c88420', '#f6cc60'], { angle: Math.PI / 2 });
    B.box(M.hay, Tf, -0.23 * sc, 0.23 * sc, 0.44 * sc, 0.5 * sc, -0.23 * sc, 0.23 * sc);
    B.box(woodM, Tf, -0.23 * sc, 0.23 * sc, 0.5 * sc, 1.05 * sc, -0.27 * sc, -0.21 * sc);
    for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B.box(woodM, Tf, (a - 0.03) * sc, (a + 0.03) * sc, 0, 0.44 * sc, (b - 0.03) * sc, (b + 0.03) * sc);
    addCol({ type: 'circle', x: cx, z: cz, r: 0.3 * sc, top: y + 0.5 * sc });
    if (id) W.seats[id] = { id, x: cx, z: cz, y: y + 0.52 * sc, th, kind: 'chair' };
    return Tf;
  };
  const roomShell = (cx, y, cz, hx, hz, wallM, floorM, ceilM, h = 3.2) => {
    B.box(floorM, ID, cx - hx - 0.2, cx + hx + 0.2, y - 0.3, y, cz - hz - 0.2, cz + hz + 0.2);
    B.box(ceilM, ID, cx - hx - 0.2, cx + hx + 0.2, y + h, y + h + 0.15, cz - hz - 0.2, cz + hz + 0.2, false);
    B.box(wallM, ID, cx - hx - 0.2, cx - hx, y, y + h, cz - hz, cz + hz); B.box(wallM, ID, cx + hx, cx + hx + 0.2, y, y + h, cz - hz, cz + hz);
    B.box(wallM, ID, cx - hx - 0.2, cx + hx + 0.2, y, y + h, cz + hz, cz + hz + 0.2); B.box(wallM, ID, cx - hx - 0.2, cx + hx + 0.2, y, y + h, cz - hz - 0.2, cz - hz);
    for (const c of [[cx, cz - hz - 0.1, hx + 0.2, 0.1], [cx, cz + hz + 0.1, hx + 0.2, 0.1], [cx - hx - 0.1, cz, 0.1, hz + 0.1], [cx + hx + 0.1, cz, 0.1, hz + 0.1]]) addCol({ type: 'box', x: c[0], z: c[1], hw: c[2], hd: c[3], top: y + h });
    addCol({ type: 'box', x: cx, z: cz, hw: hx + 0.2, hd: hz + 0.2, top: y });
  };

  // ---------- 밤의 카페 (실내) ----------
  {
    const C = NCAFE, y = C.y;
    const wallM = tx_('ncWall', ['#b83a2a', '#c84a30', '#a02a24', '#d05a38', '#8a2a2a'], { angle: Math.PI / 2 });
    const floorM = tx_('ncFloor', ['#d8b84a', '#e8cc5a', '#c4a038', '#b8b050', '#e0a840'], { angle: Math.PI / 2, spread: 0.15, len: [16, 32] });
    const ceilM = tx_('ncCeil', ['#4a8a5a', '#5a9a68', '#3a7a50', '#6aaa70'], { angle: 0 });
    const feltM = tx_('felt', ['#3a8a4a', '#4a9a58', '#2f7a44'], { angle: 0 });
    roomShell(C.x, y, C.z, 3.5, 5, wallM, floorM, ceilM, 3.4);
    // 당구대
    const bx = C.x - 0.6, bz = C.z + 0.5;
    B.box(M.wood, ID, bx - 0.7, bx + 0.7, y + 0.45, y + 0.86, bz - 1.25, bz + 1.25);
    B.box(feltM, ID, bx - 0.6, bx + 0.6, y + 0.86, y + 0.9, bz - 1.15, bz + 1.15);
    for (const [a, b] of [[-0.6, -1.1], [0.6, -1.1], [-0.6, 1.1], [0.6, 1.1]]) B.box(M.wood, ID, bx + a - 0.07, bx + a + 0.07, y, y + 0.45, bz + b - 0.07, bz + b + 0.07);
    addCol({ type: 'box', x: bx, z: bz, hw: 0.72, hd: 1.27, top: y + 0.9 });
    const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 1.5, 6), M.wood); cue.position.set(bx + 0.1, y + 0.93, bz - 0.2); cue.rotation.set(0, 0.5, Math.PI / 2); root.add(cue);
    for (const [dx, dz, col] of [[-0.2, 0.3, 0xf0f0e0], [0.15, 0.1, 0xd03020], [0.0, -0.5, 0xf0f0e0]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshToonMaterial({ color: col, gradientMap: T.gradientMap() })); b.position.set(bx + dx, y + 0.935, bz + dz); root.add(b); }
    // 천장 등 (노란 후광)
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.5, 1.1) });
    for (const [lx, lz] of [[C.x - 1.4, C.z - 2.4], [C.x + 1.3, C.z - 0.2], [C.x - 1.2, C.z + 2.4], [C.x + 1.2, C.z + 3.4]]) {
      B.box(M.iron, ID, lx - 0.02, lx + 0.02, y + 2.75, y + 3.4, lz - 0.02, lz + 0.02);
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampM); lm.position.set(lx, y + 2.68, lz); root.add(lm);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75 })); sp.position.set(lx, y + 2.68, lz); sp.scale.set(1.9, 1.9, 1); root.add(sp);
    }
    // 벽 따라 놓인 탁자와 의자
    let si = 0;
    for (const side of [-1, 1]) for (const tz of [C.z - 3.2, C.z - 0.6, C.z + 2.2]) {
      if (side === 1 && tz < C.z - 2) continue;   // 그 자리는 바
      const tx = C.x + side * 2.85;
      B.box(M.trim, ID, tx - 0.4, tx + 0.4, y + 0.72, y + 0.77, tz - 0.45, tz + 0.45);
      B.box(M.iron, ID, tx - 0.04, tx + 0.04, y, y + 0.72, tz - 0.04, tz + 0.04);
      addCol({ type: 'box', x: tx, z: tz, hw: 0.42, hd: 0.47, top: y + 0.78 });
      B.box(M.shutterGreen, ID, tx - 0.08, tx + 0.02, y + 0.77, y + 1.02, tz - 0.05, tz + 0.05);
      chairAt(tx - side * 0.15, y, tz + 0.85, side < 0 ? Math.PI / 2 : -Math.PI / 2, 'nc' + si++);
      chairAt(tx - side * 0.15, y, tz - 0.85, side < 0 ? Math.PI / 2 : -Math.PI / 2, 'nc' + si++);
    }
    // 바 · 문 · 시계
    B.box(M.wood, ID, C.x + 1.3, C.x + 3.3, y, y + 1.1, C.z - 4.7, C.z - 4.0); B.box(M.trim, ID, C.x + 1.25, C.x + 3.35, y + 1.1, y + 1.15, C.z - 4.75, C.z - 3.95);
    addCol({ type: 'box', x: C.x + 2.3, z: C.z - 4.35, hw: 1.05, hd: 0.4, top: y + 1.15 });
    [['shutterGreen', 1.6], ['awning', 1.85], ['shutterBlue', 2.1], ['roofRed', 2.4], ['shutterTeal', 2.7], ['awning', 2.95]].forEach(([m, ox], i) => B.box(M[m], ID, C.x + ox, C.x + ox + 0.09, y + 1.15, y + 1.4 + (i % 2) * 0.08, C.z - 4.45, C.z - 4.36));
    B.box(tx_('curtain', ['#c8b84a', '#d8c85a', '#a8a040', '#e0d070'], { angle: Math.PI / 2 }), ID, C.x - 0.6, C.x + 0.5, y, y + 2.3, C.z - 5, C.z - 4.94);
    B.box(M.trim, ID, C.x - 0.28, C.x + 0.18, y + 2.5, y + 2.95, C.z - 5, C.z - 4.93); B.box(M.iron, ID, C.x - 0.07, C.x - 0.03, y + 2.62, y + 2.83, C.z - 4.93, C.z - 4.91);
    const L = new THREE.PointLight(0xffe0a0, 26, 18, 1.3); L.position.set(C.x, y + 2.5, C.z + 0.4); root.add(L);
  }

  // ---------- 정물의 방: 꽃병의 해바라기 / 고흐의 의자 ----------
  {
    const S = STILL, y = S.y;
    const yel = tx_('stillYellow', ['#e8c64a', '#f0d460', '#dcb238', '#f6e08a', '#d8c060'], { angle: Math.PI / 2 });
    const teal = tx_('stillTeal', ['#7ab0a8', '#8cc0b6', '#689e98', '#a0ccc0', '#5a9090'], { angle: Math.PI / 2 });
    const tile = tx_('stillTile', ['#b0503a', '#c06044', '#9a4030', '#a86a4a', '#b87850'], { angle: 0, spread: 0.9, len: [8, 14], width: [5, 8] });
    const tableTop = tx_('stillTable', ['#d8a838', '#e8bc4a', '#c8922a', '#e0c060'], { angle: 0 });
    roomShell(S.x, y, S.z, 3, 2.5, yel, tableTop, M.wallCream, 3.0);
    // 오른쪽 절반: 붉은 타일 바닥 + 청록 벽
    B.box(tile, ID, S.x + 0.05, S.x + 3, y, y + 0.02, S.z - 2.5, S.z + 2.5);
    B.box(teal, ID, S.x + 0.05, S.x + 3, y, y + 3, S.z - 2.5, S.z - 2.44); B.box(teal, ID, S.x + 2.94, S.x + 3, y, y + 3, S.z - 2.5, S.z + 2.5);
    B.box(M.shutterTeal, ID, S.x + 2.9, S.x + 2.96, y, y + 2.2, S.z + 0.6, S.z + 1.6);
    // 꽃병이 놓인 탁자
    const tx = S.x - 1.5, tz = S.z - 2.05;
    B.box(tableTop, ID, S.x - 3, S.x + 0.05, y + 0.02, y + 0.86, tz - 0.45, tz + 0.45);
    addCol({ type: 'box', x: S.x - 1.48, z: tz, hw: 1.55, hd: 0.46, top: y + 0.86 });
    // 꽃병: 아래는 황토 노랑, 위는 크림색 (원작처럼 두 색) + 파란 띠, 붓자국을 입힌다
    const vy = y + 0.86, lat = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 22);
    const vLow = new THREE.Mesh(lat([[0.001, 0], [0.16, 0], [0.25, 0.09], [0.285, 0.22], [0.285, 0.3]]), tx_('vaseLow', ['#d8a030', '#e4b040', '#c88c24', '#ecc050', '#b87a20']));
    const vUp = new THREE.Mesh(lat([[0.285, 0.3], [0.27, 0.42], [0.2, 0.55], [0.16, 0.62], [0.175, 0.68], [0.14, 0.69]]), tx_('vaseUp', ['#f0e4b0', '#f6eec8', '#e4d490', '#fbf6dc', '#d8d0a0']));
    const vBand = new THREE.Mesh(new THREE.CylinderGeometry(0.289, 0.289, 0.014, 22), new THREE.MeshToonMaterial({ color: 0x3a5aa0, gradientMap: T.gradientMap() }));
    for (const m of [vLow, vUp, vBand]) { m.position.set(tx, vy + (m === vBand ? 0.3 : 0), tz); m.castShadow = true; root.add(m); }
    strokeMesh(vLow, 420, 0.13, 'h'); strokeMesh(vUp, 520, 0.12, 'h');
    // 해바라기 열다섯 송이: 정면, 옆모습, 고개 숙인 꽃이 부채꼴로 퍼진다
    const sfM = T.toon(T.sunflowerAtlas(), { alphaTest: 0.5, side: THREE.DoubleSide });
    const sub = (g, u0, v0, u1, v1) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); return g; };
    const headG = sub(new THREE.PlaneGeometry(1, 1), 0, 0.5, 0.5, 1), leafG = sub(new THREE.PlaneGeometry(1, 0.6), 0.5, 0.5, 1, 1);
    const stemM = new THREE.MeshToonMaterial({ color: 0x5a8236, gradientMap: T.gradientMap() }), mouth = new THREE.Vector3(tx, vy + 0.66, tz), upV = new THREE.Vector3(0, 1, 0);
    const N = 15;
    for (let i = 0; i < N; i++) {
      const a = (i / (N - 1) - 0.5) * 2.9 + (r() - 0.5) * 0.25, rad = 0.34 + (i % 3) * 0.2 + r() * 0.1;
      const hx = tx + Math.sin(a) * rad * 1.05, hy = vy + 0.82 + Math.cos(a) * rad * 0.95 + (i % 3 === 0 ? 0.12 : 0), hz = tz + 0.05 + (i % 3) * 0.09 + r() * 0.05, size = 0.44 + r() * 0.2;
      const hd = new THREE.Mesh(headG, sfM); hd.position.set(hx, hy, hz); hd.scale.setScalar(size);
      const kind = i % 5;   // 0: 옆모습, 1: 고개 숙임, 나머지: 정면
      hd.rotation.set(kind === 1 ? 0.75 : (r() - 0.5) * 0.4, kind === 0 ? (a < 0 ? -1.05 : 1.05) : (r() - 0.5) * 0.5 + a * 0.25, r() * 6.28, 'YXZ'); root.add(hd);
      const to = new THREE.Vector3(hx, hy, hz - 0.03), st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 1, 5), stemM);
      st.position.copy(mouth).lerp(to, 0.5); st.scale.y = mouth.distanceTo(to); st.quaternion.setFromUnitVectors(upV, to.clone().sub(mouth).normalize()); root.add(st);
      if (i % 2 === 0) { const lf = new THREE.Mesh(leafG, sfM), q = mouth.clone().lerp(to, 0.45 + r() * 0.3); lf.position.set(q.x + (r() - 0.5) * 0.1, q.y, q.z + 0.04); lf.scale.setScalar(0.34 + r() * 0.14); lf.rotation.set((r() - 0.5) * 0.6, (r() - 0.5) * 0.8, r() * 6.28); root.add(lf); }
    }
    // 고흐의 의자 (골풀 방석 위의 파이프와 담배쌈지) + 양파 상자
    const cx = S.x + 1.7, cz = S.z - 0.6;
    const Tf = chairAt(cx, y, cz, 0.55, 'vgchair', 1.15);
    B.box(M.iron, Tf, -0.1, 0.06, 0.58, 0.6, -0.02, 0.02); B.box(M.trim, Tf, 0.02, 0.16, 0.58, 0.61, 0.06, 0.16);
    B.box(M.wood, ID, S.x + 2.2, S.x + 2.85, y, y + 0.3, S.z - 2.3, S.z - 1.8); addCol({ type: 'box', x: S.x + 2.52, z: S.z - 2.05, hw: 0.34, hd: 0.27, top: y + 0.3 });
    for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshToonMaterial({ color: 0xd8a040, gradientMap: T.gradientMap() })); o.position.set(S.x + 2.32 + r() * 0.4, y + 0.34, S.z - 2.2 + r() * 0.3); root.add(o); }
    const L = new THREE.PointLight(0xfff0d0, 16, 12, 1.3); L.position.set(S.x, y + 2.5, S.z + 0.6); root.add(L);
  }

  // ---------- 생트마리 해변의 고깃배 ----------
  {
    const Bc = BEACH, y = Bc.y;
    const sand = tx_('sand', ['#e0c88a', '#ecd8a0', '#d0b474', '#f2e4b8', '#c8b890', '#d8c0a0'], { angle: 0, spread: 0.5 }); sand.userData.outdoor = true;
    B.box(sand, ID, Bc.x - 34, Bc.x + 34, y - 1, y, Bc.z - 32, Bc.z + 6.5);
    B.box(M.trim, ID, Bc.x - 34, Bc.x + 34, y - 0.26, y - 0.2, Bc.z + 6.3, Bc.z + 7.4);                       // 파도 거품
    const seaNear = tx_('seaNear', T.P.water, { angle: 0, spread: 0.15 }); seaNear.userData.outdoor = true;
    B.box(seaNear, ID, Bc.x - 34, Bc.x + 34, y - 0.6, y - 0.23, Bc.z + 6.5, Bc.z + 27);
    addCol({ type: 'box', x: Bc.x, z: Bc.z - 12.75, hw: 34, hd: 19.25, top: y });
    const seaM = tx_('seaFar', T.P.water, { angle: 0, spread: 0.12, len: [14, 30] }); seaM.map.repeat.set(150, 70);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 420).rotateX(-Math.PI / 2), seaM); sea.position.set(Bc.x, y - 0.25, Bc.z + 6 + 208); sea.receiveShadow = true; root.add(sea);
    W.anim.push((dt) => { seaM.map.offset.y += dt * 0.04; });
    // 모래언덕 (뒤와 양옆)
    const duneG = new THREE.SphereGeometry(1, 16, 10);
    for (const [dx, dz, sx, sy, sz] of [[-26, -34, 16, 3.5, 8], [-6, -36, 18, 4.5, 9], [16, -35, 15, 3.2, 8], [34, -30, 9, 3, 12], [-38, -24, 9, 3.4, 14], [38, -10, 7, 2.2, 12], [-38, 0, 7, 2.4, 10]]) {
      const d = new THREE.Mesh(duneG, sand); d.position.set(Bc.x + dx, y - 0.4, Bc.z + dz); d.scale.set(sx, sy, sz); d.receiveShadow = true; root.add(d);
    }
    // 고깃배 네 척
    const boat = (cx, cz, th, hullHex, deckHex, Lb = 4.6) => {
      const Tf = makeT(cx, y, cz, th), hull = tx_('hull' + hullHex[0], hullHex, { angle: 0, spread: 0.2 }), deck = tx_('deck' + deckHex[0], deckHex, { angle: 0 }); hull.userData.outdoor = deck.userData.outdoor = true;
      const bowT = Tf(0, 1.05, Lb / 2), sternT = Tf(0, 0.85, -Lb / 2), pT = Tf(0.85, 0.82, 0.2), sT = Tf(-0.85, 0.82, 0.2), bowB = Tf(0, 0.05, Lb / 2 - 0.6), sternB = Tf(0, 0.05, -Lb / 2 + 0.45), pB = Tf(0.45, 0, 0), sB = Tf(-0.45, 0, 0), ctr = Tf(0, 0.45, 0);
      B.quad(hull, bowT, pT, pB, bowB, ctr); B.quad(hull, pT, sternT, sternB, pB, ctr); B.quad(hull, bowT, sT, sB, bowB, ctr); B.quad(hull, sT, sternT, sternB, sB, ctr);
      const dn = Tf(0, -6, 0), d1 = Tf(0, 0.9, Lb / 2 - 0.15), d2 = Tf(0.78, 0.68, 0.2), d3 = Tf(0, 0.72, -Lb / 2 + 0.12), d4 = Tf(-0.78, 0.68, 0.2);
      B.tri(deck, d1, d2, d3, dn); B.tri(deck, d1, d3, d4, dn);
      B.box(M.wood, Tf, -0.05, 0.05, 0.65, 4.4, 0.45, 0.55); B.box(M.wood, Tf, -0.03, 0.03, 3.7, 3.77, -1.3, 1.7);
      addCol({ type: 'box', x: cx, z: cz, hw: 0.9, hd: Lb / 2, rot: th, top: y + 1.0 });
    };
    boat(Bc.x - 5.5, Bc.z + 2.0, 0.5, ['#c8382a', '#d84a34', '#a82a22'], ['#3a8a5a', '#4a9a68']);
    boat(Bc.x - 1.6, Bc.z + 1.2, 0.2, ['#3a6ab8', '#4a80cc', '#2d5494'], ['#e0c050', '#ecd060']);
    boat(Bc.x + 2.6, Bc.z + 2.4, -0.15, ['#3a8a5a', '#4a9a68', '#2f7448'], ['#c8382a', '#d84a34']);
    boat(Bc.x + 6.8, Bc.z + 1.0, -0.55, ['#e0c050', '#ecd060', '#c8a438'], ['#3a6ab8', '#4a80cc']);
    // 멀리 떠 있는 돛단배
    for (const [dx, dz, s] of [[-14, 30, 1], [-4, 44, 0.8], [9, 36, 1.1], [22, 52, 0.8]]) {
      const Tf = makeT(Bc.x + dx, y - 0.25, Bc.z + dz, 0.4), c0 = Tf(0, 1, 0);
      B.box(M.wood, Tf, -0.4 * s, 0.4 * s, 0, 0.5 * s, -1.6 * s, 1.6 * s);
      B.tri(M.trim, Tf(0, 0.5 * s, 1.4 * s), Tf(0, 0.5 * s, -0.4 * s), Tf(0, 4.4 * s, 0.1 * s), Tf(-5, 2, 0)); B.tri(M.trim, Tf(0, 0.5 * s, 1.4 * s), Tf(0, 0.5 * s, -0.4 * s), Tf(0, 4.4 * s, 0.1 * s), Tf(5, 2, 0));
      B.tri(M.wallOchre, Tf(0, 0.6 * s, -0.6 * s), Tf(0, 0.6 * s, -1.5 * s), Tf(0, 3.2 * s, -0.5 * s), Tf(-5, 2, 0)); B.tri(M.wallOchre, Tf(0, 0.6 * s, -0.6 * s), Tf(0, 0.6 * s, -1.5 * s), Tf(0, 3.2 * s, -0.5 * s), Tf(5, 2, 0));
    }
  }

  // ---------- 코르드빌의 초가집 ----------
  {
    const thatch = tx_('thatch', ['#b89a50', '#c8ac60', '#a08440', '#8a8a4a', '#d0b870', '#7a7a40'], { angle: Math.PI / 2, spread: 0.3 }); thatch.side = THREE.DoubleSide;
    for (const [dx, dz, th, w, d, wall] of [[-9, -5, 0.25, 9, 6.5, M.wallCream], [2, -9, -0.1, 8, 6, M.wallCream], [12, -4, -0.45, 9.5, 6.5, M.wallOchre], [-14, 7, 1.15, 7.5, 6, M.wallCream]])
      house({ x: COT.x + dx, z: COT.z + dz, w, d, th, floors: 1, wall, roof: thatch, shutter: r() < 0.5 ? M.shutterGreen : M.shutterBlue, door: M.doorGreen, rh: d * 0.8, sink: 1.3 });
  }

  B.build(root, { strokes: SL.build, rnd: r, density: 9 * DEN, big: BIG });

  // ---------- 나무 ----------
  {
    // 사이프러스
    const cyGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.02 + 0.95 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.75) * (1 - t * 0.55), t)); }
      const g = new THREE.LatheGeometry(pts, 10);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const a = y * 2.4, c = Math.cos(a), s = Math.sin(a);
        [x, z] = [x * c - z * s, x * s + z * c];
        const n = 1 + (noise2(Math.atan2(z, x) * 2 + 5, y * 9) - 0.5) * 0.6;
        p.setXYZ(i, x * n + Math.sin(y * 7) * 0.05, y, z * n);
      }
      g.computeVertexNormals(); return g;
    })();
    const cyTex = T.strokeTex('cypressT', T.P.cypress, { angle: Math.PI / 2, spread: 0.6, flow: 2, len: [14, 30] }); cyTex.repeat.set(2, 3);
    const cyMat = windify(T.toon(cyTex), 0.02);
    const cyp = [];
    const addCy = (x, z, h = 8 + r() * 4) => cyp.push({ x, y: terrainH(x, z) - 0.2, z, sx: h * 0.15, sy: h, sz: h * 0.15, ry: r() * 6 });
    for (let z = 66; z < 136; z += 11) { addCy(-4.2, z + r() * 3); if (r() < 0.7) addCy(4.2, z + 5 + r() * 3); }
    addCy(-9, -92, 11); addCy(9, -94, 10); addCy(12, -80, 9); addCy(-12, -70, 9);
    addCy(HILL.x - 6, HILL.z + 4, 15); addCy(HILL.x - 9, HILL.z + 1, 11);
    for (let i = 0; i < 60; i++) {
      const a = r() * 6.28, d = 70 + r() * 85, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (isVillage(x, z) || isWheat(x, z) || isSunflower(x, z) || isDirtRoad(x, z) || Math.abs(x - riverX(z)) < 12) continue;
      addCy(x, z);
    }
    for (const [x, z] of [[84, -55], [84, 47], [158, -10], [66, 60], [-66, 54], [-68, 140], [70, 140]]) addCy(x, z);
    const cym = instanced(cyGeo, cyMat, cyp, { cast: true }); root.add(cym);
    // 나무에 붓자국 입히기 (인스턴스마다 표면 점을 월드로 옮긴다)
    const strokeTrees = (geo, list, pal, per, mode) => {
      const pts = sampleGeo(geo, Math.round(per * (LQ ? 0.4 : 1)), r), o = new THREE.Object3D(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), nn = new THREE.Vector3();
      for (const it of list) {
        o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.ry || 0, 0); o.scale.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1); o.updateMatrix(); nm.getNormalMatrix(o.matrix);
        for (const p of pts) {
          if (r() < 0.25) continue;
          v.set(p[0], p[1], p[2]).applyMatrix4(o.matrix); nn.set(p[3], p[4], p[5]).applyMatrix3(nm).normalize();
          if (mode === 'flame') SL.trees.add(v.x, v.y, v.z, nn.x, nn.y, nn.z, (r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9, (0.7 + r() * 0.6) * BIG, (0.2 + r() * 0.12) * BIG, strokeColor(pal, r), 0.02 + r() * 0.12);
          else { const ln = (0.3 + r() * 0.3) * BIG; SL.trees.add(v.x, v.y, v.z, nn.x, nn.y, nn.z, r() - 0.5, (r() - 0.5) * 0.8, r() - 0.5, ln, ln * (0.42 + r() * 0.2), strokeColor(pal, r), 0.01 + r() * r() * 0.3); }
        }
      }
    };
    strokeTrees(cyGeo, cyp, palOf(cyMat), 320, 'flame');
    for (const c of cyp) addCol({ type: 'circle', x: c.x, z: c.z, r: c.sx * 0.6, top: c.y + c.sy });

    // 잎 무성한 나무 / 올리브
    function crownGeo(seed, rad, blobs, flat) {
      const rr = T.rand(seed), parts = [];
      for (let i = 0; i < blobs; i++) {
        const g = new THREE.IcosahedronGeometry(rad * (0.6 + rr() * 0.5), 2);
        const p = g.attributes.position, ph = rr() * 6;
        for (let k = 0; k < p.count; k++) { const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k), w = 1 + 0.12 * Math.sin(X * 3.1 + ph) * Math.cos(Z * 2.7 + ph) + 0.08 * Math.sin(Y * 4.3 + ph); p.setXYZ(k, X * w, Y * flat * w, Z * w); }
        g.translate((rr() - 0.5) * rad * 1.6, (rr() - 0.3) * rad * 0.8 * flat, (rr() - 0.5) * rad * 1.6);
        parts.push(g);
      }
      const g = mergeVertices(mergeGeometries(parts), 1e-3); g.computeVertexNormals(); return g;   // 매끈한 덩어리
    }
    function trunkGeo(h, r0, bend) {
      const g = new THREE.CylinderGeometry(r0 * 0.55, r0, h, 7, 5); g.translate(0, h / 2, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setX(i, p.getX(i) + Math.sin(y * 3) * bend); p.setZ(i, p.getZ(i) + Math.sin(y * 2 + 1) * bend * 0.6); }
      g.computeVertexNormals(); return g;
    }
    const trunkMat = T.toon(T.ptex('trunk', { angle: Math.PI / 2 }));
    const leafMat = windify(T.toon(T.ptex('foliage', { flow: 2, spread: 0.8 })), 0.003);
    const oliveMat = windify(T.toon(T.ptex('olive', { flow: 2, spread: 0.8 })), 0.004);
    const leafy = [], olives = [];
    const addLeafy = (x, z, s = 1) => leafy.push({ x, y: terrainH(x, z) - 0.1, z, s: s * (0.85 + r() * 0.3), ry: r() * 6 });
    for (const [x, z] of [[-15, -15], [15.5, 15.5], [-15.5, 15], [62, -12], [58, 40], [-62, -20], [-30, -66], [30, -66], [100, -60], [125, 52], [-45, 55], [45, 56], [-90, -60], [-100, 80]]) addLeafy(x, z, 1);
    for (let x = -132; x <= -74; x += 7) for (let z = -42; z <= 58; z += 7) {
      if (Math.abs(z) < 6) continue;
      const px = x + (r() - 0.5) * 2.5, pz = z + (r() - 0.5) * 2.5;
      if (Math.hypot(px - MILL.x, pz - MILL.z) < 9 || polyDist(px, pz, MILLPATH) < 3 || Math.hypot(px + 78, pz - 10) < 4) continue;
      olives.push({ x: px, y: terrainH(px, pz) - 0.1, z: pz, s: 0.8 + r() * 0.4, ry: r() * 6 });
    }
    const tL = trunkGeo(3.2, 0.32, 0.25), cL = crownGeo(5, 1.7, 5, 0.85); cL.translate(0, 4.2, 0);
    const tO = trunkGeo(2.0, 0.3, 0.45), cO = crownGeo(9, 1.4, 5, 0.6); cO.translate(0, 2.6, 0);
    root.add(instanced(tL, trunkMat, leafy, { cast: true }), instanced(cL, leafMat, leafy, { cast: true }));
    root.add(instanced(tO, trunkMat, olives, { cast: true }), instanced(cO, oliveMat, olives, { cast: true }));
    strokeTrees(cL, leafy, palOf(leafMat), 1100, 'leaf'); strokeTrees(cO, olives, palOf(oliveMat), 620, 'leaf');
    for (const t of [...leafy, ...olives]) addCol({ type: 'circle', x: t.x, z: t.z, r: 0.4 * t.s, top: t.y + 6 });
  }

  // ---------- 풀 · 밀 · 해바라기 · 붓꽃 ----------
  {
    const grass = [], flowers = [], wheat = [], suns = [], iris = [];
    for (let i = 0; i < (LQ ? 5000 : 12000); i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 165, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (isStreet(x, z) || isDirtRoad(x, z) || isWheat(x, z) || isSunflower(x, z) || Math.abs(x - riverX(z)) < 9.5) continue;
      if (isVillage(x, z) && r() < 0.85) continue;
      const it = { x, y: terrainH(x, z), z, s: 0.6 + r() * 0.8, ry: r() * 6 };
      (r() < 0.18 ? flowers : grass).push(it);
    }
    const wst = LQ ? 1.6 : 1.05, sst = LQ ? 2.0 : 1.45;
    for (let x = -62; x <= 62; x += wst) for (let z = 60; z <= 138; z += wst) {
      const px = x + (r() - 0.5) * 0.8, pz = z + (r() - 0.5) * 0.8;
      if (!isWheat(px, pz)) continue;
      if (Math.abs(px + 30) < 3 && Math.abs(pz - 78) < 3) continue;
      wheat.push({ x: px, y: terrainH(px, pz) - 0.05, z: pz, s: 0.85 + r() * 0.35, ry: r() * 6 });
    }
    for (let x = 88; x <= 152; x += sst) for (let z = -48; z <= 40; z += sst) {
      const px = x + (r() - 0.5) * 0.6, pz = z + (r() - 0.5) * 0.6;
      if (!isSunflower(px, pz)) continue;
      if (Math.hypot(px - 93, pz + 9) < 2.5) continue;
      suns.push({ x: px, y: terrainH(px, pz), z: pz, s: 0.8 + r() * 0.45, ry: Math.PI + (r() - 0.5) * 1.3 });
    }
    for (let i = 0; i < 900; i++) {
      const z = (r() - 0.5) * 300, side = r() < 0.6 ? -1 : 1, x = riverX(z) + side * (8.6 + r() * 3);
      if (Math.abs(z) < 5) continue;
      iris.push({ x, y: terrainH(x, z) - 0.05, z, s: 0.7 + r() * 0.6, ry: r() * 6 });
    }
    const gMat = windify(T.toon(T.grassTuftTex(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.35);
    const fMat = windify(T.toon(T.wildflowerTex(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.35);
    const wMat = windify(T.toon(T.wheatTex(), { alphaTest: 0.45, side: THREE.DoubleSide }), 0.16);
    const iMat = windify(T.toon(T.irisTex(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.3);
    root.add(instanced(crossQuad(0.9, 0.6), gMat, grass), instanced(crossQuad(0.9, 0.65), fMat, flowers), instanced(crossQuad(1.15, 1.05), wMat, wheat), instanced(crossQuad(0.8, 0.8), iMat, iris));
    // 해바라기: 줄기 + 잎 + 꽃머리 (한 아틀라스)
    const remap = (g, u0, v0, u1, v1) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); return g; };
    const stem = remap(new THREE.CylinderGeometry(0.035, 0.05, 1.7, 5, 1, true).translate(0, 0.85, 0), 0.05, 0.05, 0.95, 0.45);
    const leaf1 = remap(new THREE.PlaneGeometry(0.9, 0.55).translate(0.1, 0.8, 0).rotateY(0.6), 0.5, 0.5, 1, 1);
    const leaf2 = remap(new THREE.PlaneGeometry(0.9, 0.55).translate(-0.1, 1.15, 0).rotateY(-1.1), 0.5, 0.5, 1, 1);
    const head = remap(new THREE.PlaneGeometry(0.62, 0.62).rotateY(Math.PI / 2).rotateZ(0.35).translate(0.06, 1.72, 0), 0, 0.5, 0.5, 1);
    const back = remap(new THREE.CircleGeometry(0.2, 8).rotateY(-Math.PI / 2).rotateZ(0.35).translate(0.03, 1.72, 0), 0.05, 0.05, 0.3, 0.3);
    const sg = mergeGeometries([stem.toNonIndexed(), leaf1.toNonIndexed(), leaf2.toNonIndexed(), head.toNonIndexed(), back.toNonIndexed()]);
    sg.computeVertexNormals();
    const sMat = windify(T.toon(T.sunflowerAtlas(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.035);
    const sm = instanced(sg, sMat, suns, { cast: true }); root.add(sm);
  }

  // ---------- 붓꽃밭 (「붓꽃」) ----------
  {
    const list = [];
    for (let i = 0; i < 900; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 8.5, x = IRIS.x + Math.cos(a) * d * 1.25, z = IRIS.z + Math.sin(a) * d * 0.8;
      list.push({ x, y: terrainH(x, z) - 0.04, z, s: 1.0 + r() * 0.7, ry: r() * 6 });
    }
    const m = windify(T.toon(T.irisTex(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.22);
    root.add(instanced(crossQuad(0.8, 0.8), m, list));
  }
  // ---------- 아몬드 과수원 (「꽃 피는 아몬드 나무」) ----------
  {
    const trunkM = T.toon(T.strokeTex('almondBark', ['#5a6a5a', '#6a7a68', '#4a5a50', '#7a8a70', '#5a4a3a'], { angle: Math.PI / 2 }));
    const bGeo = new THREE.CylinderGeometry(0.5, 1, 1, 6); bGeo.translate(0, 0.5, 0);
    const branches = [], blooms = [];
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), dir = new THREE.Vector3(), mtx = [];
    const addBranch = (ox, oy, oz, dx, dy, dz, len, rad, depth) => {
      dir.set(dx, dy, dz).normalize(); q.setFromUnitVectors(up, dir);
      mtx.push(new THREE.Matrix4().compose(new THREE.Vector3(ox, oy, oz), q.clone(), new THREE.Vector3(rad, len, rad)));
      const ex = ox + dir.x * len, ey = oy + dir.y * len, ez = oz + dir.z * len, d0 = dir.clone();
      const n = depth > 5 ? 0 : depth === 0 ? 3 : 7;
      for (let i = 0; i < n; i++) { const t = 0.25 + r() * 0.8; blooms.push({ x: ox + d0.x * len * t + (r() - 0.5) * 0.5, y: oy + d0.y * len * t + (r() - 0.5) * 0.4 - 0.25, z: oz + d0.z * len * t + (r() - 0.5) * 0.5, s: 0.7 + r() * 0.6, ry: r() * 6, rx: (r() - 0.5) * 1.2 }); }
      if (depth < 2) for (let k = 0; k < 3; k++) addBranch(ox + d0.x * len * (0.5 + k * 0.22), oy + d0.y * len * (0.5 + k * 0.22), oz + d0.z * len * (0.5 + k * 0.22), d0.x + (r() - 0.5) * 1.5, d0.y * 0.6 + 0.35 + r() * 0.4, d0.z + (r() - 0.5) * 1.5, len * 0.6, rad * 0.55, depth + 1);
    };
    const spots = [[0, 0]]; for (let i = 0; i < 6; i++) spots.push([Math.cos(i * 1.047 + 0.4) * 8.5, Math.sin(i * 1.047 + 0.4) * 8.5]);
    for (const [ox, oz] of spots) {
      const x = ORCH.x + ox, z = ORCH.z + oz, y0 = terrainH(x, z) - 0.1;
      addBranch(x, y0, z, (r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3, 1.7, 0.2, 9);
      const n = 6;
      for (let b = 0; b < n; b++) { const a = b / n * 6.28 + r() * 0.5; addBranch(x, y0 + 1.6, z, Math.cos(a), 0.55 + r() * 0.5, Math.sin(a), 2.2 + r() * 1.1, 0.11, 0); }
      addCol({ type: 'circle', x, z, r: 0.3, top: y0 + 3 });
    }
    const bm = new THREE.InstancedMesh(bGeo, trunkM, mtx.length); mtx.forEach((m, i) => bm.setMatrixAt(i, m)); bm.castShadow = true; bm.computeBoundingSphere(); root.add(bm);
    // 꽃잎은 아래에서 올려다봐도 환하게 (뒷면이 그늘져 갈색으로 보이지 않도록 스스로 은은히 밝다)
    const btex = T.blossomTex();
    const fm = T.toon(btex, { alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: btex, emissiveIntensity: 0.5 });
    root.add(instanced(crossQuad(0.9, 0.9), fm, blooms, { cast: true }));
  }

  // ---------- 아를의 붉은 포도밭 ----------
  {
    const vineM = windify(T.toon(T.strokeTex('vine', ['#c8402a', '#e0602a', '#a82a22', '#e8a030', '#7a2a20', '#d8c040', '#b8502a'], { flow: 2, spread: 0.8 })), 0.01);
    const bg = new THREE.IcosahedronGeometry(0.62, 2); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.72 + 0.55); }
    const bushes = [], pal = palOf(vineM);
    for (let k = -5; k <= 5; k++) for (let x = -15; x <= 15; x += 1.9) {
      const px = VINE.x + x + (r() - 0.5) * 0.6, pz = VINE.z + k * 2.4 + (r() - 0.5) * 0.3;
      bushes.push({ x: px, y: terrainH(px, pz) - 0.05, z: pz, s: 0.8 + r() * 0.45, ry: r() * 6 });
    }
    const vineMesh = instanced(bg, vineM, bushes, { cast: true }); vineMesh.visible = false; root.add(vineMesh); (W.props = W.props || {}).vine = [vineMesh]; W.vineStrokes = [];
    for (const b of bushes) {
      addCol({ type: 'circle', x: b.x, z: b.z, r: 0.35, top: b.y + 1.2 });
      for (let i = 0; i < (LQ ? 9 : 22); i++) {
        const a = r() * 6.283, e = r() * 1.3, nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e), ln = (0.25 + r() * 0.25) * BIG;
        W.vineStrokes.push([b.x + nx * 0.6 * b.s, b.y + (0.55 + ny * 0.45) * b.s, b.z + nz * 0.6 * b.s, nx, ny, nz, r() - 0.5, r() - 0.5, r() - 0.5, ln, ln * 0.55, strokeColor(pal, r).clone(), 0.01 + r() * 0.15]);
      }
    }
  }
  // ---------- 양귀비 들판 ----------
  {
    const list = [];
    for (let i = 0; i < (LQ ? 800 : 2000); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 21, x = POPPY.x + Math.cos(a) * d, z = POPPY.z + Math.sin(a) * d; list.push({ x, y: terrainH(x, z) - 0.03, z, s: 0.8 + r() * 0.7, ry: r() * 6 }); }
    const pm = instanced(crossQuad(0.9, 0.7), windify(T.toon(T.poppyTex(), { alphaTest: 0.5, side: THREE.DoubleSide }), 0.3), list); pm.visible = false; root.add(pm); (W.props = W.props || {}).poppy = [pm];
  }

  // ---------- 까마귀 (낮, 밀밭 위) ----------
  {
    const crowMat = new THREE.MeshBasicMaterial({ color: 0x14162a, side: THREE.DoubleSide });
    const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.15, 0, 0, 0.15, 0.7, 0.05, 0.05], 3));
    const bodyG = new THREE.ConeGeometry(0.09, 0.5, 5).rotateX(Math.PI / 2);
    const crows = [];
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bodyG, crowMat));
      const wl = new THREE.Mesh(wingG, crowMat), wr = new THREE.Mesh(wingG, crowMat); wr.scale.x = -1;
      g.add(wl, wr); root.add(g);
      crows.push({ g, wl, wr, cx: (r() - 0.5) * 60, cz: 95 + (r() - 0.5) * 40, rad: 8 + r() * 18, h: 9 + r() * 8, sp: (0.25 + r() * 0.25) * (r() < 0.5 ? -1 : 1), ph: r() * 6 });
    }
    W.crows = crows;
    W.anim.push((dt, t, env) => {
      for (const c of crows) {
        c.g.visible = env.day > 0.3;
        const a = t * c.sp + c.ph;
        c.g.position.set(c.cx + Math.cos(a) * c.rad, c.h + Math.sin(t * 0.7 + c.ph) * 1.5, c.cz + Math.sin(a) * c.rad);
        c.g.rotation.y = -a + (c.sp > 0 ? Math.PI : 0);
        const f = Math.sin(t * 9 + c.ph) * 0.6; c.wl.rotation.z = f; c.wr.rotation.z = -f;
      }
    });
  }

  // ---------- 반딧불 (밤) ----------
  {
    const N = 320, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), base = [];
    for (let i = 0; i < N; i++) {
      let x, z; do { x = (r() - 0.5) * 300; z = (r() - 0.5) * 300; } while (isVillage(x, z) && r() < 0.8);
      base.push([x, terrainH(x, z) + 0.5 + r() * 2.2, z, r() * 6.28]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.5, map: T.glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
    W.anim.push((dt, t, env) => {
      pts.visible = env.night > 0.2;
      if (!pts.visible) return;
      for (let i = 0; i < N; i++) {
        const b = base[i];
        pos[i * 3] = b[0] + Math.sin(t * 0.4 + b[3]) * 1.5; pos[i * 3 + 1] = b[1] + Math.sin(t * 0.9 + b[3] * 2) * 0.4; pos[i * 3 + 2] = b[2] + Math.cos(t * 0.35 + b[3]) * 1.5;
        const f = Math.max(0, Math.sin(t * 2.2 + b[3] * 5)) * env.night;
        col[i * 3] = f; col[i * 3 + 1] = f; col[i * 3 + 2] = f * 0.6;
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    });
  }

  // ---------- 바닥 붓자국: 그림(무대)마다 한 덩어리 ----------
  {
    const rbx = z => riverX(z) - 10;
    const PATCH = {
      plaza: [[6, -2, 25]], hill: [[HILL.x + 4, HILL.z + 8, 24]], wheat: [[0, 98, 40]], sun: [[116, -2, 33]], bridge: [[riverX(0) - 3, 3, 26]],
      vine: [[VINE.x, VINE.z, 24]], poppy: [[POPPY.x, POPPY.z, 20]], cot: [[COT.x, COT.z + 3, 22]],
      rhone: [[rbx(-32), -32, 19], [rbx(0), 0, 19], [rbx(32), 32, 19]], olive: [[-100, 8, 30]], iris: [[IRIS.x, IRIS.z, 16]], church: [[0, -63, 17]], mill: [[MILL.x, MILL.z + 6, 24]], orch: [[ORCH.x, ORCH.z, 18]],
    };
    const waterPal = T.P.water.map(h => new THREE.Color(h)), gc = new THREE.Color();
    W.patches = {};
    for (const id in PATCH) {
      const L = new StrokeLayer();
      for (const [cx, cz, R] of PATCH[id]) {
        const R2 = R * 1.25, N = Math.round(Math.PI * R2 * R2 * 8.5 * DEN);
        for (let i = 0; i < N; i++) {
          const a = r() * 6.283, d = Math.sqrt(r()) * R2;
          if (r() < smooth(R * 0.8, R2, d)) continue;
          const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, dr = Math.abs(x - riverX(z));
          if (dr < 8.3) { // 강물: 물결 방향의 긴 붓질
            L.add(x, -0.84, z, 0, 1, 0, (r() - 0.5) * 0.3, 0, 1, (0.8 + r() * 0.8) * BIG, (0.2 + r() * 0.1) * BIG, strokeColor(waterPal, r), 0.005 + r() * 0.03);
            continue;
          }
          const y = terrainH(x, z), e = 0.6;
          let nx = terrainH(x - e, z) - terrainH(x + e, z), nz = terrainH(x, z - e) - terrainH(x, z + e), ny = 2 * e; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          const street = isStreet(x, z), k = street ? (LQ ? 2 : 3) : 1;
          for (let j = 0; j < k; j++) {
            const sx = x + (j ? (r() - 0.5) * 0.5 : 0), sz = z + (j ? (r() - 0.5) * 0.5 : 0);
            let an, len, wid;
            if (street) { an = r() * 6.283; len = 0.24 + r() * 0.2; wid = len * (0.6 + r() * 0.3); }                         // 자갈: 짧고 통통한 터치
            else if (isWheat(sx, sz)) { an = (r() - 0.5) * 0.5; len = 0.6 + r() * 0.5; wid = 0.18 + r() * 0.1; }               // 밀밭: 가로 결
            else { an = noise2(sx * 0.07, sz * 0.07) * 7 + (r() - 0.5) * 0.6; len = 0.55 + r() * 0.5; wid = 0.18 + r() * 0.12; } // 풀밭: 소용돌이 흐름
            len *= street && LQ ? 1.35 : BIG; wid *= street && LQ ? 1.35 : BIG;
            W.groundColor(sx, sz, gc).offsetHSL((r() - 0.5) * 0.06, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
            if (r() < 0.07) gc.offsetHSL((r() - 0.5) * 0.2, 0.1, (r() - 0.5) * 0.28);
            L.add(sx, j ? terrainH(sx, sz) : y, sz, nx, ny, nz, Math.cos(an), 0, Math.sin(an), len, wid, gc, 0.006 + r() * 0.035);
          }
        }
      }
      const ACC = { poppy: ['#e03020', '#f05030', '#c82018'], vine: ['#c8402a', '#e8a030', '#8a3a6a', '#d8c040', '#b85a8a'] }[id];
      if (ACC) { const ap = ACC.map(h => new THREE.Color(h)), [cx, cz, R] = PATCH[id][0];
        for (let i = 0, N = Math.round(Math.PI * R * R * (id === 'vine' ? 2.2 : 0.9) * DEN); i < N; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, an = r() * 6.283, ln = (0.3 + r() * 0.35) * BIG; L.add(x, terrainH(x, z), z, 0, 1, 0, Math.cos(an), 0, Math.sin(an), ln, ln * 0.5, strokeColor(ap, r), 0.03 + r() * 0.03); } }
      if (id === 'vine' && W.vineStrokes) { for (const a of W.vineStrokes) L.add(...a); W.vineStrokes = null; }
      const m = L.build(strokeMat); m.visible = false; root.add(m); W.patches[id] = m;
    }
    const bm = SL.build.build(strokeMat); if (bm) root.add(bm);
    const tm = SL.trees.build(strokeMat); if (tm) root.add(tm);
    W.strokeCount = (bm ? bm.count : 0) + (tm ? tm.count : 0) + Object.values(W.patches).reduce((a, m) => a + m.count, 0);
  }

  // ---------- 지역 이름 ----------
  W.zones = [
    { name: '카페 테라스', sub: '노란 차양 아래, 밤이면 가스등이 켜지는 곳', test: (x, z) => x > 5 && x < 19 && z > -19 && z < -10 },
    { name: '노란 집', sub: '친구를 기다리던 작은 집', test: (x, z) => x > 15 && x < 30 && z > 4 && z < 19 },
    { name: '마을 광장', sub: '아를, 1888년', test: (x, z) => Math.abs(x) < 19 && Math.abs(z) < 19 },
    { name: '교회 앞 광장', sub: '첨탑이 별을 향해 솟아 있다', test: (x, z) => Math.abs(x) < 14 && z < -58 && z > -100 },
    { name: '랑글루아 다리', sub: '나무로 된 도개교', test: (x, z) => Math.abs(z) < 6 && Math.abs(x - riverX(z)) < 13 },
    { name: '강변 산책로', sub: '론 강 위의 별빛', test: (x, z) => Math.abs(x - riverX(z)) < 16 },
    { name: '해바라기 들판', sub: '해를 따라 고개를 돌리는 꽃들', test: (x, z) => x > 84 && x < 156 && z > -52 && z < 44 },
    { name: '밀밭과 사이프러스', sub: '바람이 금빛 물결을 만든다', test: (x, z) => x > -66 && x < 66 && z > 56 && z < 142 },
    { name: '풍차 언덕', sub: '삐걱이며 도는 날개', test: (x, z) => Math.hypot(x - MILL.x, z - MILL.z) < 28 },
    { name: '올리브 숲', sub: '은빛으로 뒤틀린 나무들', test: (x, z) => x < -68 && x > -140 && z > -45 && z < 62 },
    { name: '별이 빛나는 언덕', sub: '마을이 한눈에 내려다보인다', test: (x, z) => Math.hypot(x - HILL.x, z - HILL.z) < 32 },
    { name: '마을 골목', sub: '', test: (x, z) => isVillage(x, z) },
    { name: '프로방스의 들판', sub: '', test: () => true },
  ];
  W.zoneAt = (x, z) => W.zones.find(zn => zn.test(x, z));

  // ---------- NPC 길 그래프 ----------
  const N = {
    plz_n: [0, -12], plz_s: [0, 12.5], plz_e: [12.5, 0], plz_w: [-12.5, 0],
    plz_ne: [11, -8], plz_nw: [-11, -9], plz_se: [11, 10], plz_sw: [-11, 10],
    n1: [0, -32], n2: [0, -48], ch: [0, -64], chd: [0, -73],
    hp1: [-20, -80], hp2: [-38, -97], hp3: [-55, -112], hill: [HILL.x + 4, HILL.z + 6],
    s1: [0, 32], s2: [0, 50], w1: [0, 70], w2: [0, 96], w3: [0, 124],
    wst1: [-32, 0], wst2: [-58, 0], gr1: [-82, 0], gr2: [-104, 0], mill: [MILL.x + 6, MILL.z + 8], mp: [-112, -30],
    e1: [32, 0], e2: [52, 0], e3: [60, 0], br0: [64, 0], br1: [riverX(0), 0], br2: [87, 0], sf1: [97, 0], sf2: [122, 0],
    rbn2: [riverX(-40) - 9.6, -40], rbn1: [riverX(-20) - 9.6, -20], rbs1: [riverX(20) - 9.6, 20], rbs2: [riverX(40) - 9.6, 40],
  };
  const E = [['plz_n', 'plz_ne'], ['plz_n', 'plz_nw'], ['plz_e', 'plz_ne'], ['plz_e', 'plz_se'], ['plz_s', 'plz_se'], ['plz_s', 'plz_sw'], ['plz_w', 'plz_sw'], ['plz_w', 'plz_nw'],
    ['plz_n', 'n1'], ['n1', 'n2'], ['n2', 'ch'], ['ch', 'chd'], ['ch', 'hp1'], ['hp1', 'hp2'], ['hp2', 'hp3'], ['hp3', 'hill'],
    ['plz_s', 's1'], ['s1', 's2'], ['s2', 'w1'], ['w1', 'w2'], ['w2', 'w3'],
    ['plz_w', 'wst1'], ['wst1', 'wst2'], ['wst2', 'gr1'], ['gr1', 'gr2'], ['gr2', 'mp'], ['mp', 'mill'],
    ['plz_e', 'e1'], ['e1', 'e2'], ['e2', 'e3'], ['e3', 'br0'], ['br0', 'br1'], ['br1', 'br2'], ['br2', 'sf1'], ['sf1', 'sf2'],
    ['e3', 'rbn1'], ['rbn1', 'rbn2'], ['e3', 'rbs1'], ['rbs1', 'rbs2']];
  const adj = {}; for (const k in N) adj[k] = [];
  for (const [a, b] of E) { adj[a].push(b); adj[b].push(a); }
  W.graph = { nodes: N, adj };
  W.nearestNode = (x, z) => { let best = null, bd = 1e9; for (const k in N) { const d = Math.hypot(N[k][0] - x, N[k][1] - z); if (d < bd) { bd = d; best = k; } } return best; };
  W.route = (fx, fz, tx, tz) => {
    const a = W.nearestNode(fx, fz), b = W.nearestNode(tx, tz);
    if (a === b || Math.hypot(tx - fx, tz - fz) < 10) return [[tx, tz]];
    const dist = { [a]: 0 }, prev = {}, Q = new Set(Object.keys(N));
    while (Q.size) {
      let u = null, ud = Infinity; for (const k of Q) if ((dist[k] ?? Infinity) < ud) { ud = dist[k]; u = k; }
      if (!u || u === b) break; Q.delete(u);
      for (const v of adj[u]) { const nd = ud + Math.hypot(N[u][0] - N[v][0], N[u][1] - N[v][1]); if (nd < (dist[v] ?? Infinity)) { dist[v] = nd; prev[v] = u; } }
    }
    const path = []; let c = b; while (c && c !== a) { path.unshift(N[c]); c = prev[c]; }
    path.unshift(N[a]); path.push([tx, tz]);
    return path.map(p => [p[0], p[1]]);
  };

  // ---------- 매 프레임 ----------
  W.update = (dt, t, env) => {
    for (const f of W.anim) f(dt, t, env);
    const n = env.night;
    const lit = new THREE.Color(0x1e2a48).lerp(new THREE.Color(2.2, 1.25, 0.28), Math.min(1, n * 1.2));
    winLit.color.copy(lit);
    lampHead.color.copy(new THREE.Color(0x4a4a40).lerp(new THREE.Color(3, 2.3, 1.0), n));
    stained.color.copy(new THREE.Color(0x2a3060).lerp(new THREE.Color(1.6, 0.9, 0.5), n * 0.8));
    for (const l of W.lamps) l.sprite.material.opacity = n * 0.85;
    for (const s of W.streaks) { s.material.opacity = n * (0.7 + 0.3 * Math.sin(t * 3 + s.position.z)); s.scale.x = 1 + 0.15 * Math.sin(t * 2.3 + s.position.z); }
    for (const l of W.lights) l.light.intensity = l.max * n;
  };
  return W;
}
