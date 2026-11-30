import * as THREE from 'three';
import { makeHuman } from './human.js';
import { riverX, NCAFE, VINE } from './world.js';

const VILLAGE = ['plz_n', 'plz_s', 'plz_e', 'plz_w', 'plz_ne', 'plz_nw', 'plz_se', 'plz_sw', 'n1', 'n2', 'ch', 's1', 's2', 'wst1', 'wst2', 'e1', 'e2'];
const PLAZA = ['plz_n', 'plz_s', 'plz_e', 'plz_w', 'plz_ne', 'plz_nw', 'plz_se', 'plz_sw'];

// 낮/밤 일과와 대사
export const NPC_DEFS = [
  {
    name: '우체부 조제프', look: { coat: '#2a3f78', coatLong: true, pants: '#2a3f78', hat: 'cap', beard: '#8a5a3a', hair: '#6a4a32', bag: true },
    day: { kind: 'wander', nodes: VILLAGE }, night: { kind: 'seat', seat: 'cafe1' },
    lines: {
      day: ['아, 빈센트! 오늘은 아직 테오에게서 온 편지가 없구려. 저녁 배달 때 다시 확인해 보리다.', '사람들은 당신 그림을 보고 고개를 갸웃하지만, 나는 알아요. 그 노랑은 햇빛 그 자체요.', '내 수염 말이오? 당신이 그려준 초상화 덕분에 아내가 이제야 좀 다듬으라 하더군. 하하!'],
      night: ['하루 일을 마치고 마시는 한 잔… 이게 인생이지요.', '저 하늘 좀 보시오. 별들이 소용돌이치는 것 같지 않소? 꼭 당신 그림 같구려.'],
    },
  },
  {
    name: '카페 주인 마리', look: { dress: '#2a2a3a', apron: true, hat: 'bun', hair: '#3a2a20', skin: '#eac0a0' },
    day: { kind: 'patrol', path: [[9, -12.2], [14.5, -12.2], [17, -14.8], [12, -17.2], [7, -14.8]], wait: 3 }, night: { kind: 'patrol', path: [[10.2, -14.7], [13.8, -14.7], [17.2, -14.7], [13.8, -11.8], [10.2, -11.8], [7, -14.7]], wait: 2.5 },
    lines: {
      day: ['어서 와요, 화가 양반. 오늘도 압생트 말고 커피로 하실 거죠?', '테라스 의자는 늘 비어 있으니, 언제든 앉아서 그림 그려도 좋아요.'],
      night: ['밤의 테라스는 낮보다 훨씬 아름답죠. 가스등 불빛이 노랗게 번지는 게…', '당신이 우리 카페를 그렸다고요? 노란 차양이 그렇게 눈부신 줄 몰랐네요.'],
    },
  },
  {
    name: '농부 피에르', look: { coat: '#5a7ab8', pants: '#8a6a3a', hat: 'straw', beard: '#5a4a3a', hair: '#5a4a3a', skin: '#d8a078' },
    day: { kind: 'work', area: [-50, -8, 70, 130] }, night: { kind: 'seat', seat: 'cafe4' },
    lines: {
      day: ['밀이 잘 익었소. 바람이 불면 들판 전체가 바다처럼 출렁이지.', '해가 중천이면 일하기 힘들어요. 이 땡볕에 그림을 그리다니, 대단하오.'],
      night: ['땀 흘린 뒤의 포도주 한 잔! 내일도 해가 뜨면 들로 나가야지.'],
    },
  },
  {
    name: '농부의 아내 잔', look: { dress: '#8a4a3a', apron: true, hat: 'bonnet', hair: '#6a4a2a', skin: '#e0aa88' },
    day: { kind: 'work', area: [8, 50, 70, 130] }, night: null,
    lines: { day: ['까마귀들이 또 몰려오네. 이삭 줍는 것도 쉽지 않아요.', '저 사이프러스 나무들 좀 보세요. 초록 불꽃처럼 하늘로 타오르는 것 같지 않아요?'] },
  },
  {
    name: '빨래하는 루이즈', look: { dress: '#5a6ab0', apron: true, hat: 'bonnet', hair: '#4a3020', skin: '#e8b898' },
    day: { kind: 'kneel', at: [riverX(10) - 9.0, 10], face: Math.PI / 2 }, night: null,   // 물가(물 밖)에 무릎 꿇고 앉는다
    lines: { day: ['다리 아래 물이 참 맑죠. 저 도개교가 올라갈 때면 아이들이 소리 지르며 좋아해요.', '빨래가 마르기 전에 해가 지면 안 되는데…'] },
  },
  {
    name: '꼬마 카미유', look: { coat: '#c85a3a', pants: '#3a4a6a', hair: '#7a4a2a', scale: 0.66, skin: '#f0c0a0' }, speed: 2.4,
    day: { kind: 'wander', nodes: PLAZA, pause: [0.5, 2] }, night: null,
    lines: { day: ['아저씨 화가죠? 나도 그려 줘요! 아니면 같이 술래잡기 해요!', '분수에 동전 던지면 소원이 이뤄진대요. 아저씨는 무슨 소원 빌 거예요?'] },
  },
  {
    name: '꼬마 아르망', look: { coat: '#4a8a5a', pants: '#6a5a3a', hat: 'cap', hatColor: '#3a3a4a', hair: '#3a2a1a', scale: 0.7, skin: '#f0c0a0' }, speed: 2.6,
    day: { kind: 'wander', nodes: PLAZA, pause: [0.3, 1.5] }, night: null,
    lines: { day: ['우리 아빠가 아저씨 그림은 너무 노랗대요. 근데 난 노란 게 좋아!', '해바라기 밭 가 봤어요? 나보다 키가 커요!'] },
  },
  {
    name: '주아브 병사 밀리에', look: { coat: '#2a3a8a', pants: '#c83a2a', hat: 'kepi', hair: '#2a1a10', beard: '#2a1a10', skin: '#d8a080' },
    day: { kind: 'wander', nodes: VILLAGE }, night: { kind: 'seat', seat: 'cafe6' },
    lines: {
      day: ['아프리카의 태양도 뜨거웠지만, 남프랑스의 빛은 또 다르군.', '그림을 좀 배워볼까 했는데, 내겐 붓보다 나팔이 쉽소.'],
      night: ['오늘 밤은 강가 별빛이 유난히 반짝이더군. 가봤소?'],
    },
  },
  {
    name: '의사 레이', look: { coat: '#2a2a30', coatLong: true, pants: '#3a3a40', hat: 'bowler', hair: '#2a2a2a', skin: '#ecc0a0' },
    day: { kind: 'wander', nodes: ['plz_n', 'n1', 'n2', 'ch', 'chd', 'plz_nw', 'plz_w', 'wst1'] }, night: { kind: 'seat', seat: 'cafe7' },
    lines: {
      day: ['산책은 몸에도 마음에도 좋아요. 다만 너무 무리하진 마시오.', '잠은 충분히 자고 있소? 그림도 좋지만 쉬는 것도 일이오.'],
      night: ['커피는 한 잔만. 의사의 충고요, 하하.'],
    },
  },
  {
    name: '앙리', look: { coat: '#6a4a3a', pants: '#4a4a5a', hat: 'bowler', hatColor: '#4a3a2a', hair: '#4a3020' },
    day: { kind: 'seat', seat: 'plazaA0' }, night: { kind: 'patrol', path: [[riverX(-36) - 9.4, -36], [riverX(-10) - 9.4, -10], [riverX(20) - 9.4, 20], [riverX(42) - 9.4, 42]], wait: 4, slow: 0.8 },
    lines: {
      day: ['쉿, 우리 데이트 중이에요.', '다음 장날엔 같이 강가를 걸을 거예요.'],
      night: ['별이 강물에 쏟아진 것 같아요…', '가스등 불빛이 물 위에서 노랗게 흔들리네요. 그림 같지 않나요?'],
    },
  },
  {
    name: '소피', look: { dress: '#d8a8b8', hat: 'bonnet', hatColor: '#f6e8d0', hair: '#8a5a2a', skin: '#f0c8a8' },
    day: { kind: 'seat', seat: 'plazaA1' }, night: { kind: 'follow', who: '앙리', off: [0.8, 0.2] },
    lines: {
      day: ['광장 분수 소리가 참 좋죠?', '앙리가 꽃을 사 줬어요. 노란 장미예요!'],
      night: ['이런 밤엔 시간이 멈췄으면 좋겠어요.'],
    },
  },
  {
    name: '해바라기 소녀 마르그리트', look: { dress: '#e8c050', apron: true, hat: 'straw', hair: '#a85a2a', skin: '#f0c0a0', scale: 0.88 },
    day: { kind: 'work', area: [96, 145, -42, 34] }, night: null,
    lines: { day: ['해바라기는 해를 따라 고개를 돌려요. 저도 매일 해를 보며 일어나요.', '몇 송이 꺾어 가세요. 노란 집 방에 꽂아두면 환해질 거예요. (해바라기 앞에서 Enter)'] },
  },
  {
    name: '늙은 정원사', look: { coat: '#6a7a5a', pants: '#5a4a3a', hat: 'straw', hatColor: '#c8a050', beard: '#e0e0d8', hair: '#d8d8d0', skin: '#d8a888' },
    day: { kind: 'seat', seat: 'church0' }, night: null,
    lines: { day: ['젊은이, 서두르지 말게. 들판도 하늘도 천천히 볼수록 더 많은 걸 보여준다네.', '평생 이 마을 정원을 가꿨지. 꽃은 말없이 많은 걸 가르쳐 준다네.'] },
  },
  {
    name: '교회지기', look: { coat: '#1e1e26', coatLong: true, pants: '#1e1e26', hair: '#9a9a9a', skin: '#e8c0a0' },
    day: { kind: 'stand', at: [2.2, -72.5], face: 0 }, night: null,
    lines: { day: ['종은 하루에 세 번 울립니다. 문 앞에서 Enter를 누르면 직접 울려볼 수도 있지요.', '저 첨탑이 별에 닿을 듯하지요? 밤에 북서쪽 언덕에 올라가 보세요.'] },
  },
  {
    name: '화가 친구 폴', look: { coat: '#3a5a4a', pants: '#3a3a4a', hat: 'bowler', hatColor: '#3a2a2a', hair: '#2a1a10', beard: null, skin: '#d8a888' },
    day: { kind: 'stand', at: [-77.6, 9.0], face: -Math.PI / 2 - 0.3 + Math.PI, anim: 'paint' }, night: { kind: 'seat', seat: 'cafe9' },
    lines: {
      day: ['빈센트, 자네는 너무 빨리 그려. 머릿속에서 먼저 그려보라니까.', '올리브 나무의 은빛 잎사귀… 자네라면 저걸 파랗게 칠하겠지?'],
      night: ['오늘 밤 카페의 빛은 꼭 자네의 노랑 같군. 한 잔 하겠나?'],
    },
  },
  {
    name: '밤 손님', look: { coat: '#5a3a5a', pants: '#3a3a4a', hat: 'bowler', hair: '#3a2a20' },
    day: null, night: { kind: 'seat', seat: 'cafe0' },
    lines: { night: ['밤이 깊어도 테라스는 따뜻하네요.', '저 별들, 오늘따라 유난히 크군요.'] },
  },
  {
    name: '밤 손님', look: { dress: '#3a5a7a', hat: 'bonnet', hatColor: '#e8e0d0', hair: '#5a3a20' },
    day: null, night: { kind: 'seat', seat: 'cafe5' },
    lines: { night: ['음악 소리 들리세요? 아코디언이에요.', '가스등 아래서 보면 모든 게 금빛이에요.'] },
  },
  // --- 밤의 카페 (실내): 늘 같은 자리 ---
  ...[['nc0', { coat: '#3a4a3a', pants: '#3a3a40', hat: 'bowler', hair: '#3a2a20' }, '늦은 손님', ['이 시간엔 갈 곳이 여기뿐이지요.', '저 등불 좀 보시오. 눈이 다 시릴 지경이오.']],
      ['nc3', { coat: '#5a3a2a', pants: '#4a4a3a', hat: 'cap', hatColor: '#3a3a3a', hair: '#5a4a3a', beard: '#5a4a3a' }, '졸고 있는 손님', ['…음? 아, 잠깐 눈만 붙인 거요.']],
      ['nc7', { dress: '#3a5a4a', hat: 'bun', hair: '#6a3a20', skin: '#eac0a0' }, '구석의 여인', ['붉은 벽에 초록 천장이라니, 정신이 아찔하지 않아요?']],
      ['nc8', { coat: '#6a4a6a', pants: '#3a3a4a', hat: 'bowler', hair: '#2a2a2a' }, '구석의 신사', ['당구 한 판 어떻소? …농담이오, 난 이미 취했소.']]]
    .map(([seat, look, name, lines]) => ({ name, look, day: { kind: 'seat', seat }, night: { kind: 'seat', seat }, lines: { day: lines, night: lines } })),
  {
    name: '카페 주인 지누', look: { coat: '#f0ece0', coatLong: true, pants: '#f0ece0', shirt: '#f0ece0', hair: '#3a2a20', beard: null, skin: '#e8c0a0' },
    day: { kind: 'stand', at: [NCAFE.x + 0.55, NCAFE.z + 0.2], face: 0.4, y: NCAFE.y }, night: { kind: 'stand', at: [NCAFE.x + 0.55, NCAFE.z + 0.2], face: 0.4, y: NCAFE.y },
    lines: { day: ['밤새 문을 엽니다. 갈 곳 없는 사람들이 여기서 아침을 기다리지요.'], night: ['밤새 문을 엽니다. 갈 곳 없는 사람들이 여기서 아침을 기다리지요.', '당신이 사흘 밤을 새워 이 방을 그렸다지요? 벽이 그렇게 붉은 줄은 나도 몰랐소.'] },
  },
  // --- 붉은 포도밭의 일꾼들 ---
  ...[['#3a5a9a', '포도 따는 여인', 0], ['#2a2a3a', '포도 따는 여인', 1], ['#5a7ab8', '포도밭 일꾼', 2]].map(([c, name, i]) => ({
    name, look: i === 2 ? { coat: c, pants: '#6a5a3a', hat: 'straw', hair: '#4a3a2a', skin: '#d8a078' } : { dress: c, hat: 'bonnet', hair: '#4a3020', skin: '#e0aa88' },
    day: { kind: 'work', area: [VINE.x - 12 + i * 6, VINE.x - 4 + i * 8, VINE.z - 8, VINE.z + 8] }, night: null,
    lines: { day: ['해가 지기 전에 한 바구니만 더 따야 해요.', '저녁 햇빛에 잎이 온통 포도주처럼 붉지요?'] },
  })),
  {
    name: '야간 순찰 경관', look: { coat: '#1e2a4a', coatLong: true, pants: '#1e2a4a', hat: 'kepi', hatColor: '#1e2a4a', beard: '#3a2a1a', hair: '#3a2a1a', lantern: true },
    day: null, night: { kind: 'patrol', path: [[0, -40], [0, -12], [-12, 0], [-45, 0], [-12, 0], [0, 12], [0, 40], [0, 12], [12, 0], [50, 0], [12, 0], [0, -12]], wait: 1 },
    lines: { night: ['밤이 늦었소, 화가 양반. 너무 늦게까지 돌아다니진 마시오.', '가로등이 다 켜졌는지 확인하는 중이오.'] },
  },
];

const tmp = new THREE.Vector3();
export class NPCs {
  constructor(scene, world) {
    this.W = world; this.list = [];
    for (const d of NPC_DEFS) {
      const h = makeHuman(d.look);
      scene.add(h.root);
      const n = { def: d, h, name: d.name, pos: new THREE.Vector3(), yaw: 0, path: [], beh: null, mode: 'idle', wait: 0, visible: false, talking: false, speed: (d.speed || 1.35), stuck: 0, seat: null, pi: 0, pace: 0.85 + Math.random() * 0.3, leg: 1, cur: 0, hesT: 5 + Math.random() * 14, hold: 0, ph: Math.random() * 9 };
      h.root.visible = false;
      this.list.push(n);
    }
    this.isNight = null;
  }
  get(name) { return this.list.find(n => n.name === name); }
  homeOf(n) {
    const b = n.def.day || n.def.night; let x = 0, z = 0;
    if (b) { const p = this.spotOf(b, n, true); x = p[0]; z = p[1]; }
    let best = this.W.doors[0], bd = 1e9;
    for (const d of this.W.doors) { const dd = Math.hypot(d.x - x, d.z - z); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  spotOf(b, n, noRand) {
    const W = this.W;
    switch (b.kind) {
      case 'wander': { const k = noRand ? b.nodes[0] : b.nodes[(Math.random() * b.nodes.length) | 0]; n && (n.node = k); return W.graph.nodes[k]; }
      case 'seat': { const s = W.seats[b.seat]; return [s.x, s.z]; }
      case 'work': { const [x0, x1, z0, z1] = b.area; return noRand ? [(x0 + x1) / 2, (z0 + z1) / 2] : [x0 + Math.random() * (x1 - x0), z0 + Math.random() * (z1 - z0)]; }
      case 'kneel': case 'stand': return b.at;
      case 'patrol': return b.path[0];
      case 'follow': { const t = this.get(b.who); return t ? [t.pos.x + 1, t.pos.z] : [0, 0]; }
    }
    return [0, 0];
  }
  releaseSeat(n) { if (n.seat) { n.seat.occupant = null; n.seat = null; } }
  setNight(isNight, instant) {
    if (this.isNight === isNight) return;
    this.isNight = isNight;
    for (const n of this.list) {
      const b = isNight ? n.def.night : n.def.day;
      n.talking = false;
      this.releaseSeat(n);
      n.home = n.home || this.homeOf(n);
      if (instant || !n.visible) {
        if (!b) { n.visible = false; n.beh = null; n.h.root.visible = false; continue; }
        n.beh = b; n.visible = true; n.h.root.visible = true;
        if (instant) {
          const p = this.spotOf(b, n);
          n.pos.set(p[0], 0, p[1]); n.path = []; this.arrive(n);
          if (b.kind === 'wander') n.wait = Math.random() * 3;
        } else {
          n.pos.set(n.home.x, 0, n.home.z); n.path = this.routeTo(n, b);
        }
      } else {
        if (!b) { n.beh = { kind: 'home' }; n.path = this.W.route(n.pos.x, n.pos.z, n.home.x, n.home.z).concat([[n.home.fx, n.home.fz]]); n.mode = 'walk'; }
        else { n.beh = b; n.path = this.routeTo(n, b); }
      }
    }
    // 따라다니는 NPC는 대상 옆으로
    for (const n of this.list) if (n.beh && n.beh.kind === 'follow' && instant) { const t = this.get(n.beh.who); if (t) n.pos.set(t.pos.x + 0.8, 0, t.pos.z + 0.3); }
  }
  routeTo(n, b) {
    if (b.kind === 'follow') return [];
    const p = this.spotOf(b, n);
    if (b.kind === 'seat') { const s = this.W.seats[b.seat]; return this.W.route(n.pos.x, n.pos.z, s.x + Math.sin(s.th) * 0.8, s.z + Math.cos(s.th) * 0.8).concat([[s.x, s.z]]); }
    return this.W.route(n.pos.x, n.pos.z, p[0], p[1]);
  }
  arrive(n) {
    const b = n.beh; if (!b) return;
    n.path = [];
    switch (b.kind) {
      case 'seat': { const s = this.W.seats[b.seat]; if (s.occupant && s.occupant !== n) { n.mode = 'idle'; n.wait = 3; n.beh = { kind: 'wander', nodes: PLAZA }; return; } s.occupant = n; n.seat = s; n.pos.set(s.x, 0, s.z); n.yaw = s.th; n.mode = 'sit'; n.seatH = s.y; break; }
      case 'kneel': n.pos.set(b.at[0], 0, b.at[1]); n.yaw = b.face; n.mode = 'kneel'; break;
      case 'stand': n.pos.set(b.at[0], 0, b.at[1]); n.yaw = b.face; n.mode = b.anim || 'idle'; break;
      case 'work': n.mode = 'work'; n.wait = 6 + Math.random() * 8; break;
      case 'wander': n.mode = 'idle'; n.wait = (b.pause ? b.pause[0] + Math.random() * (b.pause[1] - b.pause[0]) : 2 + Math.random() * 5) * (Math.random() < 0.2 ? 2.6 : 1.25); break;
      case 'patrol': n.mode = 'idle'; n.wait = (b.wait ?? 2) * (0.8 + Math.random() * 1.7); break;
      case 'home': n.visible = false; n.h.root.visible = false; n.beh = null; break;
    }
  }
  next(n) {
    const b = n.beh, W = this.W;
    if (b.kind === 'wander') {
      let nb = W.graph.adj[n.node].filter(k => b.nodes.includes(k));
      const fresh = nb.filter(k => k !== n.prev); if (fresh.length) nb = fresh;   // 왔던 길로 곧장 되돌아가지 않게
      n.prev = n.node;
      const k = nb.length ? nb[(Math.random() * nb.length) | 0] : b.nodes[0];
      n.node = k; n.path = [W.graph.nodes[k].slice()];
    } else if (b.kind === 'work') {
      const [x0, x1, z0, z1] = b.area;
      n.path = [[Math.max(x0, Math.min(x1, n.pos.x + (Math.random() - 0.5) * 12)), Math.max(z0, Math.min(z1, n.pos.z + (Math.random() - 0.5) * 12))]];
    } else if (b.kind === 'patrol') {
      n.pi = (n.pi + 1) % b.path.length; n.path = [b.path[n.pi]];
    }
    n.mode = 'walk'; n.leg = 0.8 + Math.random() * 0.4;   // 걸음마다 빠르기가 조금씩 다르게
  }
  update(dt, player) {
    const W = this.W;
    for (const n of this.list) {
      if (!n.visible) continue;
      const dxp = player.pos.x - n.pos.x, dzp = player.pos.z - n.pos.z, dp = Math.hypot(dxp, dzp);
      let lookYaw = 0;
      if (n.talking) {
        if (n.mode === 'walk') n.mode = 'idle';
        const want = Math.atan2(dxp, dzp);
        if (n.mode !== 'sit' && n.mode !== 'kneel') n.yaw = lerpAng(n.yaw, want, dt * 6);
        else lookYaw = angDiff(want, n.yaw);
      } else if (n.beh && n.beh.kind === 'follow') {
        const t = this.get(n.beh.who);
        if (t && t.visible) {
          const o = n.beh.off, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
          const tx = t.pos.x + o[0] * c + o[1] * s, tz = t.pos.z - o[0] * s + o[1] * c;
          const d = Math.hypot(tx - n.pos.x, tz - n.pos.z);
          if (d > 0.25) { const sp = Math.min(d * 2, 2.2); n.pos.x += (tx - n.pos.x) / d * sp * dt; n.pos.z += (tz - n.pos.z) / d * sp * dt; n.yaw = lerpAng(n.yaw, Math.atan2(tx - n.pos.x, tz - n.pos.z), dt * 5); n.mode = 'walk'; n.curSpeed = sp; }
          else { n.mode = 'idle'; n.yaw = lerpAng(n.yaw, t.yaw, dt * 3); }
        }
      } else if (n.path.length) {
        const [tx, tz] = n.path[0];
        const d = Math.hypot(tx - n.pos.x, tz - n.pos.z);
        // 느긋한 걸음: 천천히 출발·정지, 사람마다·걸음마다 다른 빠르기, 가끔 멈춰 서서 둘러보기
        n.ph += dt;
        const kid = n.speed > 2, seatLeg = n.beh && n.beh.kind === 'seat';
        let want = n.speed * 0.62 * (n.beh && n.beh.slow || 1) * n.pace * n.leg * (0.9 + 0.1 * Math.sin(n.ph * 0.7));
        if (n.path.length === 1) want *= Math.min(1, 0.4 + d / 1.6);
        if (n.hold > 0) { n.hold -= dt; want = 0; lookYaw = Math.sin(n.ph * 0.8) * 0.75; }
        else if (!kid && !seatLeg && d > 2) { n.hesT -= dt; if (n.hesT <= 0) { n.hold = 1.5 + Math.random() * 3.5; n.hesT = 9 + Math.random() * 22; } }
        n.cur += (want - n.cur) * Math.min(1, dt * 1.6);
        const sp = n.cur;
        n.curSpeed = sp; n.mode = sp > 0.1 ? 'walk' : 'idle';
        if (d < 0.35) { n.path.shift(); n.stuck = 0; if (!n.path.length) this.arrive(n); }
        else {
          const ox = n.pos.x, oz = n.pos.z;
          n.pos.x += (tx - n.pos.x) / d * sp * dt; n.pos.z += (tz - n.pos.z) / d * sp * dt;
          if (!(n.beh && n.beh.kind === 'seat' && n.path.length === 1)) W.resolve(n.pos, 0.3, W.support(n.pos.x, n.pos.z, 0) + 0.01);
          // 플레이어 피하기
          if (dp < 0.75) { n.pos.x -= dxp / dp * (0.75 - dp); n.pos.z -= dzp / dp * (0.75 - dp); }
          n.yaw = lerpAng(n.yaw, Math.atan2(tx - ox, tz - oz), dt * 3.6);
          const moved = Math.hypot(n.pos.x - ox, n.pos.z - oz);
          n.stuck = moved < sp * dt * 0.3 ? n.stuck + dt : 0;
          if (n.stuck > 2.5) { n.pos.x = tx; n.pos.z = tz; n.stuck = 0; }
        }
      } else if (n.beh) {
        n.wait -= dt; n.cur = 0; n.ph += dt;
        if (n.mode === 'idle' && dp < 6) lookYaw = angDiff(Math.atan2(dxp, dzp), n.yaw);
        else if (n.mode === 'idle') lookYaw = Math.sin(n.ph * 0.45) * 0.55 + Math.sin(n.ph * 0.17 + 2) * 0.25;   // 서 있을 때도 천천히 주위를 둘러본다
        if (n.wait <= 0 && ['wander', 'work', 'patrol'].includes(n.beh.kind)) this.next(n);
      }
      const ground = n.mode === 'sit' ? 0 : W.support(n.pos.x, n.pos.z, (n.beh && n.beh.y != null ? n.beh.y : 0) + 0.5);
      n.pos.y = n.mode === 'sit' ? 0 : ground;
      n.h.root.position.set(n.pos.x, n.mode === 'sit' ? (n.seatH - 0.5) * 0 + 0 : ground, n.pos.z);
      if (n.mode === 'sit') { n.h.root.position.y = n.seatH - 0.5 - 0.02 + 0; }
      n.h.body.rotation.y = n.yaw;
      const mode = n.talking && n.mode === 'idle' ? 'talk' : n.mode;
      n.h.update(dt, { mode, speed: n.curSpeed || 1.3, lookYaw, seatH: 0.52 });
    }
  }
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
export function lerpAng(a, b, k) { return a + angDiff(b, a) * Math.min(1, k); }
export { angDiff };
