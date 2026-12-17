(() => {'use strict';
// ================= DATA =================
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const V3 = THREE.Vector3;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// rarity colours: level 0 none, 1 white, 2 blue, 3 purple, 4 gold
const RAR = ['#7b828c', '#e8e8e8', '#3b8df0', '#a44cf0', '#f0c23b'];
const RARN = ['None', 'Lv 1', 'Lv 2', 'Lv 3', 'Lv 4'];
const SHIELDS = [
  { v: 0, n: 'None', c: '#8a9099' }, { v: 50, n: 'White', c: '#e8e8e8' }, { v: 75, n: 'Blue', c: '#3b8df0' },
  { v: 100, n: 'Purple', c: '#b04cf5' }, { v: 125, n: 'Red', c: '#e34a4a' }];
const shieldCol = v => (SHIELDS.find(s => s.v === v) || SHIELDS[3]).c;
const AMMO = { Light: '#e3a33c', Heavy: '#3fae95', Energy: '#b6d63b', Sniper: '#5b74ec', Shotgun: '#d4452f', 'Care package': '#e0393a', Trainer: '#cfd4da' };

// rar: optic rarity tier (1 white .. 4 gold)
const OPTICS = {
  iron: { n: 'Iron sights', z: [1.1], ret: 'iron', rar: 0 },
  holo: { n: '1x Holo', z: [1.1], ret: 'holo', rar: 1 },
  hcog: { n: '1x HCOG Classic', z: [1.2], ret: 'hcog', rar: 1 },
  vholo: { n: '1x–2x Variable Holo', z: [1.1, 2], ret: 'vholo', rar: 2 },
  dthreat: { n: '1x Digital Threat', z: [1.1], ret: 'threat', rar: 4, threat: 1 },
  bruiser: { n: '2x HCOG Bruiser', z: [2], ret: 'bruiser', rar: 2 },
  ranger: { n: '3x HCOG Ranger', z: [3], ret: 'ranger', rar: 3 },
  aog: { n: '2x–4x Variable AOG', z: [2, 4], ret: 'aog', rar: 3 },
  s6: { n: '6x Sniper', z: [6], ret: 'sniper', scope: 1, rar: 2 },
  s48: { n: '4x–8x Variable Sniper', z: [4, 8], ret: 'sniper', scope: 1, rar: 3 },
  s410: { n: '4x–10x Digital Threat', z: [4, 10], ret: 'sniperThreat', scope: 1, rar: 4, threat: 1 }
};
const ZB = [1, 2, 3, 4, 6, 8, 10];
const zoomBucket = z => ZB.reduce((b, x) => Math.abs(x - z) < Math.abs(b - z) ? x : b, 1);
const OPT_CQ = ['iron', 'holo', 'hcog', 'vholo', 'dthreat', 'bruiser'];
const OPT_AR = ['iron', 'holo', 'hcog', 'vholo', 'dthreat', 'bruiser', 'ranger', 'aog'];
const OPT_PISTOL = ['iron', 'holo', 'hcog', 'vholo', 'dthreat'];
const OPT_SG = ['iron', 'holo', 'hcog', 'vholo', 'dthreat'];
const OPT_DMR = ['iron', 'hcog', 'bruiser', 'ranger', 'aog', 's6', 's48'];
const OPT_SNIPER = ['iron', 'hcog', 'bruiser', 'ranger', 'aog', 's6', 's48', 's410'];

// attachment effects by level (0 none, 1 white, 2 blue, 3 purple)
const BARREL = [1, 0.9, 0.85, 0.8];          // recoil
const LASER = [1, 0.85, 0.75, 0.65];         // hipfire spread
const STOCK_ADS = [1, 0.87, 0.82, 0.76];     // ADS time
const STOCK_HIP = [1, 0.95, 0.9, 0.85];      // hipfire spread
const STOCK_SWAP = [1, 0.9, 0.85, 0.8];      // swap time
const SSTOCK_ADS = [1, 0.85, 0.8, 0.75];     // sniper stock ADS time
const SSTOCK_SWAY = [1, 0.75, 0.55, 0.4];    // sniper stock scope sway
const MAG_RL = [1, 0.97, 0.94, 0.9];         // reload time
const BOLT = [1, 1.1, 1.2, 1.3];             // shotgun fire rate
const HOPS = {
  hammer: { n: 'Hammerpoint Rounds', d: '+50% damage to targets with no shield.' },
  skull: { n: 'Skullpiercer Rifling', d: 'Bigger headshot multiplier.' },
  turbo: { n: 'Turbocharger', d: 'Removes the charge-up before firing.' },
  boost: { n: 'Boosted Loader', d: 'Reload with a few rounds left to overload the next mag.' }
};

// Recoil patterns: degrees per shot [pitch up, yaw right]
const PAT = {
  r301: i => [i < 5 ? 0.42 : 0.27, (i < 8 ? 0.06 : -0.05) + 0.03 * Math.sin(i * 1.3)],
  flatline: i => [i < 4 ? 0.62 : 0.34, i < 4 ? 0.05 : i < 13 ? -0.26 : 0.24],
  hemlok: i => [0.52, 0.05 * Math.sin(i * 2.1)],
  havoc: i => [i < 8 ? 0.42 : 0.26, i < 8 ? 0.02 : i < 18 ? 0.18 : -0.15],
  nemesis: i => [0.4, 0.05 * Math.sin(i * 1.7) - 0.02],
  r99: i => [0.34, i < 6 ? 0.16 : i < 12 ? -0.2 : (Math.floor(i / 3) % 2 ? 0.14 : -0.1)],
  car: i => [0.35, i < 8 ? -0.13 : 0.11],
  volt: i => [i < 6 ? 0.37 : 0.29, 0.05],
  alternator: i => [0.3, i < 10 ? 0.05 : -0.07],
  spitfire: i => [i < 10 ? 0.4 : 0.22, i < 10 ? 0.02 : 0.12 * Math.sin(i * 0.6)],
  devotion: i => [i < 12 ? 0.36 : 0.2, 0.1 * Math.sin(i * 0.45)],
  wingman: () => [2.3, rand(-0.35, 0.35)],
  p2020: () => [0.9, rand(-0.2, 0.2)],
  re45: i => [0.3, 0.12 * Math.sin(i * 0.9) + 0.06],
  g7: () => [1.1, rand(-0.15, 0.15)],
  rep3030: () => [2.4, rand(-0.3, 0.3)],
  longbow: () => [2.8, rand(-0.25, 0.25)],
  sentinel: () => [3.6, rand(-0.3, 0.3)],
  kraber: () => [4.6, rand(-0.4, 0.4)],
  pk: () => [3.8, rand(-0.4, 0.4)],
  eva: () => [1.6, rand(-0.3, 0.3)],
  mastiff: () => [3.4, rand(-0.4, 0.4)],
  trainer: () => [0, 0]
};

// Approximate Apex values. barrel/laser/stock/bolt = which attachment slots exist; stock 2 = sniper stock.
const W = (o) => Object.assign({ head: 1.75, leg: 0.8, barrel: 0, laser: 0, stock: 1, bolt: 0, hop: [] }, o);
const WEAPONS = {
  r301: W({ n: 'R-301 Carbine', cls: 'Assault rifle', am: 'Light', dmg: 14, rpm: 810, mode: 'auto', mag: [18, 20, 25, 28], rl: [2.4, 3.2], vel: 740, ads: 0.22, hip: 2.4, pat: 'r301', ret: 0, opt: OPT_AR, barrel: 1, snd: [190, 0.1, 4200, 1] }),
  flatline: W({ n: 'VK-47 Flatline', cls: 'Assault rifle', am: 'Heavy', dmg: 19, rpm: 600, mode: 'auto', mag: [20, 25, 28, 30], rl: [2.4, 3.1], vel: 700, ads: 0.24, hip: 2.6, pat: 'flatline', ret: 0, opt: OPT_AR, snd: [130, 0.14, 3200, 1.2] }),
  hemlok: W({ n: 'Hemlok Burst AR', cls: 'Assault rifle', am: 'Heavy', dmg: 20, rpm: 930, mode: 'burst', burst: 3, bdelay: 0.3, mag: [18, 21, 24, 27], rl: [2.4, 2.85], vel: 720, ads: 0.24, hip: 2.6, pat: 'hemlok', ret: 0.35, opt: OPT_AR, barrel: 1, hop: ['boost'], snd: [140, 0.12, 3400, 1.1] }),
  havoc: W({ n: 'HAVOC Rifle', cls: 'Assault rifle', am: 'Energy', dmg: 18, rpm: 672, mode: 'auto', charge: 0.26, mag: [25, 28, 32, 35], rl: [2.4, 3.2], vel: 720, ads: 0.24, hip: 2.6, pat: 'havoc', ret: 0, opt: OPT_AR, hop: ['turbo'], energy: 1, snd: [170, 0.12, 4400, 1.1] }),
  nemesis: W({ n: 'Nemesis Burst AR', cls: 'Assault rifle', am: 'Energy', dmg: 17, rpm: 1100, mode: 'burst', burst: 4, bdelay: 0.27, mag: [20, 24, 28, 32], rl: [2.1, 2.6], vel: 720, ads: 0.23, hip: 2.5, pat: 'nemesis', ret: 0.3, opt: OPT_AR, energy: 1, snd: [210, 0.09, 5200, 0.9] }),
  r99: W({ n: 'R-99 SMG', cls: 'SMG', am: 'Light', dmg: 11, head: 1.5, leg: 0.9, rpm: 1080, mode: 'auto', mag: [20, 22, 24, 27], rl: [1.8, 2.45], vel: 520, ads: 0.18, hip: 1.7, pat: 'r99', ret: 0, opt: OPT_CQ, laser: 1, snd: [240, 0.07, 5000, 0.8] }),
  car: W({ n: 'C.A.R. SMG', cls: 'SMG', am: 'Light', dmg: 13, head: 1.5, leg: 0.9, rpm: 930, mode: 'auto', mag: [19, 21, 23, 26], rl: [1.7, 2.13], vel: 520, ads: 0.18, hip: 1.7, pat: 'car', ret: 0, opt: OPT_CQ, laser: 1, snd: [220, 0.08, 4600, 0.85] }),
  alternator: W({ n: 'Alternator SMG', cls: 'SMG', am: 'Light', dmg: 16, head: 1.5, leg: 0.9, rpm: 600, mode: 'auto', mag: [19, 22, 24, 27], rl: [1.9, 2.23], vel: 520, ads: 0.18, hip: 1.7, pat: 'alternator', ret: 0, opt: OPT_CQ, laser: 1, snd: [200, 0.08, 4000, 0.85] }),
  volt: W({ n: 'Volt SMG', cls: 'SMG', am: 'Energy', dmg: 15, head: 1.5, leg: 0.9, rpm: 720, mode: 'auto', mag: [19, 21, 23, 26], rl: [1.44, 2.03], vel: 560, ads: 0.19, hip: 1.6, pat: 'volt', ret: 0, opt: OPT_CQ, laser: 1, snd: [320, 0.09, 6200, 0.7], energy: 1 }),
  spitfire: W({ n: 'M600 Spitfire', cls: 'LMG', am: 'Light', dmg: 19, head: 1.5, rpm: 540, mode: 'auto', mag: [35, 40, 45, 50], rl: [3.4, 4.2], vel: 700, ads: 0.3, hip: 2.2, pat: 'spitfire', ret: 0, opt: OPT_AR, barrel: 1, snd: [120, 0.15, 3000, 1.3] }),
  devotion: W({ n: 'Devotion LMG', cls: 'LMG', am: 'Energy', dmg: 16, head: 1.5, rpm: 900, spin: 1.6, mode: 'auto', mag: [36, 40, 44, 48], rl: [2.8, 3.6], vel: 700, ads: 0.3, hip: 2.2, pat: 'devotion', ret: 0, opt: OPT_AR, barrel: 1, hop: ['turbo'], energy: 1, snd: [260, 0.08, 5600, 0.9] }),
  wingman: W({ n: 'Wingman', cls: 'Pistol', am: 'Sniper', dmg: 45, head: 2.15, leg: 0.9, rpm: 156, mode: 'semi', mag: [6, 7, 8, 9], rl: [2.1, 2.1], vel: 600, ads: 0.17, hip: 1.4, pat: 'wingman', ret: 0.85, opt: OPT_PISTOL, stock: 0, hop: ['skull', 'boost'], snd: [110, 0.2, 2600, 1.4] }),
  p2020: W({ n: 'P2020', cls: 'Pistol', am: 'Light', dmg: 18, head: 1.5, leg: 0.9, rpm: 420, mode: 'semi', mag: [10, 12, 14, 16], rl: [1.25, 1.25], vel: 480, ads: 0.15, hip: 1.2, pat: 'p2020', ret: 0.8, opt: OPT_PISTOL, stock: 0, laser: 1, hop: ['hammer'], snd: [260, 0.08, 5200, 0.7] }),
  re45: W({ n: 'RE-45 Auto', cls: 'Pistol', am: 'Light', dmg: 12, head: 1.5, leg: 0.9, rpm: 780, mode: 'auto', mag: [15, 18, 21, 24], rl: [1.5, 1.95], vel: 520, ads: 0.15, hip: 1.4, pat: 're45', ret: 0, opt: OPT_PISTOL, stock: 0, laser: 1, hop: ['hammer'], snd: [280, 0.07, 5400, 0.7] }),
  g7: W({ n: 'G7 Scout', cls: 'Marksman', am: 'Light', dmg: 34, head: 2, rpm: 240, mode: 'semi', mag: [10, 15, 18, 20], rl: [2.4, 3.0], vel: 820, ads: 0.25, hip: 3, pat: 'g7', ret: 0.8, opt: OPT_DMR, barrel: 1, stock: 2, snd: [160, 0.14, 3600, 1.1] }),
  rep3030: W({ n: '30-30 Repeater', cls: 'Marksman', am: 'Heavy', dmg: 42, head: 1.75, rpm: 100, mode: 'semi', mag: [6, 7, 8, 9], rl: [2.9, 3.6], vel: 750, ads: 0.25, hip: 3, pat: 'rep3030', ret: 0.85, opt: OPT_DMR, stock: 2, snd: [100, 0.24, 2400, 1.5] }),
  longbow: W({ n: 'Longbow DMR', cls: 'Sniper', am: 'Sniper', dmg: 55, head: 2.15, rpm: 78, mode: 'semi', mag: [6, 8, 10, 12], rl: [2.66, 3.66], vel: 950, ads: 0.3, hip: 6, pat: 'longbow', ret: 0.9, opt: OPT_SNIPER, barrel: 1, stock: 2, hop: ['skull'], snd: [90, 0.32, 2200, 1.6] }),
  sentinel: W({ n: 'Sentinel', cls: 'Sniper', am: 'Sniper', dmg: 70, head: 2, rpm: 38, mode: 'semi', mag: [4, 5, 6, 7], rl: [3.0, 4.0], vel: 1000, ads: 0.32, hip: 7, pat: 'sentinel', ret: 0.9, opt: OPT_SNIPER, stock: 2, snd: [80, 0.38, 2000, 1.8] }),
  kraber: W({ n: 'Kraber .50-Cal', cls: 'Sniper', am: 'Care package', dmg: 145, head: 2, rpm: 33, mode: 'semi', mag: [4], rl: [3.2, 4.3], vel: 1300, ads: 0.34, hip: 7, pat: 'kraber', ret: 0.9, opt: ['s48'], stock: 0, fixed: 1, snd: [70, 0.5, 1800, 2] }),
  pk: W({ n: 'Peacekeeper', cls: 'Shotgun', am: 'Shotgun', dmg: 10, pel: 11, head: 1.25, leg: 0.9, rpm: 60, mode: 'semi', mag: [5], rl: [2.6, 2.6], vel: 330, ads: 0.2, hip: 3.4, adsSpread: 2.1, pat: 'pk', ret: 0.9, opt: OPT_SG, bolt: 1, snd: [80, 0.28, 2000, 1.8] }),
  eva: W({ n: 'EVA-8 Auto', cls: 'Shotgun', am: 'Shotgun', dmg: 6, pel: 8, head: 1.25, leg: 0.9, rpm: 120, mode: 'auto', mag: [8], rl: [2.6, 2.9], vel: 330, ads: 0.2, hip: 3.6, adsSpread: 2.6, pat: 'eva', ret: 0.85, opt: OPT_SG, bolt: 1, snd: [100, 0.2, 2400, 1.5] }),
  mastiff: W({ n: 'Mastiff', cls: 'Shotgun', am: 'Shotgun', dmg: 11, pel: 8, pelLine: 1, head: 1.25, leg: 0.9, rpm: 72, mode: 'semi', mag: [6], rl: [2.4, 3.6], vel: 330, ads: 0.2, hip: 3.2, adsSpread: 2.4, pat: 'mastiff', ret: 0.9, opt: OPT_SG, bolt: 1, snd: [75, 0.3, 1900, 1.9] }),
  trainer: W({ n: 'Trainer', cls: 'Trainer', am: 'Trainer', dmg: 0, head: 1, leg: 1, rpm: 900, mode: 'semi', mag: [999], rl: [0.1, 0.1], vel: 0, ads: 0.15, hip: 0, pat: 'trainer', ret: 0, opt: ['iron'], stock: 0, hitscan: 1, snd: [600, 0.04, 8000, 0.25], inf: 1 }),
  beam: W({ n: 'Trainer beam', cls: 'Trainer', am: 'Trainer', dmg: 0, head: 1, leg: 1, rpm: 1200, mode: 'auto', mag: [999], rl: [0.1, 0.1], vel: 0, ads: 0.15, hip: 0, pat: 'trainer', ret: 0, opt: ['iron'], stock: 0, hitscan: 1, beam: 1, snd: [0, 0, 0, 0], inf: 1 })
};
const CLASSES = ['Assault rifle', 'SMG', 'LMG', 'Marksman', 'Pistol', 'Sniper', 'Shotgun'];
const PLAYABLE = Object.keys(WEAPONS).filter(k => WEAPONS[k].cls !== 'Trainer');

// ================= SETTINGS / STORAGE =================
const DEFAULTS = {
  sens: 1.6, dpi: 800, adsMult: 1, perOptic: false, optic: { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 8: 1, 10: 1 },
  rawInput: true, invertY: false, adsMode: 'hold', fov: 104,
  quality: 'balanced', renderScale: 1, shadows: true, showFps: true, tracers: true, viewmodel: true, hands: true,
  xhStyle: 'apex', xhColor: '#7dfc6a', xhSize: 1, xhOutline: true,
  dmgNums: true, stackNums: true, hitmarkers: true, bars: true,
  dummyShield: 100, dummySpeed: 1, infAmmo: false, targetSize: 1, drillTime: 60, playerMove: true,
  botDiff: 'normal', botAcc: 35, botReact: 350, botStrafe: 2, botCrouch: 0.3, botJump: true, botWeapon: 'random', botHeal: true,
  duelRounds: 5, playerShield: 100, duelRange: 'mixed',
  volume: 0.6, gunVol: 0.7, hitsound: 'apex'
};
const BOT_PRESETS = {
  easy: { botAcc: 18, botReact: 600, botStrafe: 1, botCrouch: 0 },
  normal: { botAcc: 35, botReact: 350, botStrafe: 2, botCrouch: 0.3 },
  hard: { botAcc: 52, botReact: 230, botStrafe: 2, botCrouch: 0.3 },
  pred: { botAcc: 68, botReact: 160, botStrafe: 3, botCrouch: 0.6 }
};
const KEY = 'cometAim.v2';
let DB = {};
try { DB = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { DB = {}; }
const S = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), DB.settings || {});
S.optic = Object.assign({}, DEFAULTS.optic, S.optic || {});
const defLoadout = () => [{ w: 'r301', barrel: 3, mag: 3, stock: 3, laser: 0, bolt: 0, hop: '', optic: 'hcog' }, { w: 'wingman', mag: 3, optic: 'iron', hop: '' }];
function normSlot(s) {
  const d = WEAPONS[s.w], lv = v => clamp(Math.round(+v || 0), 0, 3);
  return { w: s.w, barrel: d.barrel ? lv(s.barrel) : 0, laser: d.laser ? lv(s.laser) : 0, mag: d.mag.length > 1 ? lv(s.mag) : 0, stock: d.stock ? lv(s.stock) : 0, bolt: d.bolt ? lv(s.bolt) : 0, hop: d.hop.includes(s.hop) ? s.hop : '', optic: d.opt.includes(s.optic) ? s.optic : d.opt[0] };
}
let LO = Array.isArray(DB.loadout) && DB.loadout.length === 2 ? DB.loadout : defLoadout();
LO = LO.map((s, i) => normSlot((s && WEAPONS[s.w] && PLAYABLE.includes(s.w)) ? s : defLoadout()[i]));
const PB = DB.pb || {}, HIST = DB.hist || {};
const LIFE = Object.assign({ shots: 0, hits: 0, kills: 0, runs: 0, secs: 0, dmg: 0 }, DB.life || {});
function save() { try { localStorage.setItem(KEY, JSON.stringify({ settings: S, loadout: LO, pb: PB, hist: HIST, life: LIFE })); } catch (e) { } }

// Apex FOV slider is horizontal FOV at 4:3
const vfovFromApex = f => 2 * Math.atan(Math.tan(f * D2R / 2) * 0.75) * R2D;
const cm360 = () => 360 / (S.sens * 0.022) / S.dpi * 2.54;
// ================= RENDERER & SCENE =================
const glc = $('gl'), uic = $('ui'), ui = uic.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd9c2a0, 160, 900);
const camera = new THREE.PerspectiveCamera(70, 1, 0.02, 3000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let VW = 1, VH = 1, UIDPR = 1;
// quality presets: pixel ratio cap, shadow map size, shadow refresh interval (frames)
const QUAL = { perf: { pr: 1, sm: 1024, every: 3 }, balanced: { pr: 1.5, sm: 2048, every: 2 }, quality: { pr: 2, sm: 2048, every: 1 } };
const Q = () => QUAL[S.quality] || QUAL.balanced;
function resize() {
  VW = innerWidth; VH = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q().pr) * S.renderScale);
  renderer.setSize(VW, VH, false);
  UIDPR = Math.min(devicePixelRatio || 1, 2);
  uic.width = VW * UIDPR; uic.height = VH * UIDPR;
  ui.setTransform(UIDPR, 0, 0, UIDPR, 0, 0);
  camera.aspect = VW / VH; camera.updateProjectionMatrix();
  RETC.clear();
}
addEventListener('resize', resize);

// sky dome
{
  const g = new THREE.SphereGeometry(2500, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f86c9) }, mid: { value: new THREE.Color(0xa9c6e3) }, hor: { value: new THREE.Color(0xf3d2a4) }, sun: { value: new V3(0.36, 0.48, 0.8).normalize() } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,mid,hor,sun;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.12?mix(mid,top,smoothstep(.12,.7,h)):mix(hor,mid,smoothstep(-.02,.12,h));float s=max(dot(vP,sun),0.);c+=vec3(1.,.85,.6)*pow(s,280.)*1.6+vec3(1.,.8,.55)*pow(s,8.)*.18;gl_FragColor=vec4(c,1.);}'
  });
  scene.add(new THREE.Mesh(g, m));
}
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a6a4a, 1.5); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.7);
sun.position.set(60, 95, 150); sun.castShadow = true;
sun.shadow.mapSize.set(Q().sm, Q().sm);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
sun.target.position.set(0, 0, -30); scene.add(sun, sun.target);

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
  return t;
}
// ground
{
  const tex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#b59c7c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,240,220' : '70,50,30'},${Math.random() * .08})`; const s = Math.random() * 6 + 1; c.fillRect(Math.random() * w, Math.random() * h, s, s); }
    c.strokeStyle = 'rgba(60,40,25,.22)'; c.lineWidth = 3; c.strokeRect(0, 0, w, h);
    c.strokeStyle = 'rgba(60,40,25,.1)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  }, 300);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
  gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; scene.add(gm);
  // player pad
  const padTex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#8f8e8a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .06})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let x = 0; x <= w; x += w / 6.5) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.12, 12), new THREE.MeshStandardMaterial({ map: padTex, roughness: .85 }));
  pad.position.set(0, 0.06, 3); pad.receiveShadow = true; scene.add(pad);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(26, 0.13, 0.25), new THREE.MeshStandardMaterial({ color: 0xe0393a, roughness: .6 }));
  strip.position.set(0, 0.065, -2.9); scene.add(strip);
}
// distance markers, berms, containers, mountains
const ENV = new THREE.Group(); scene.add(ENV);
{
  const signMat = d => new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#1d2024'; c.fillRect(0, 0, w, h); c.fillStyle = '#e0393a'; c.fillRect(0, h - 14, w, 14); c.fillStyle = '#fff'; c.font = '700 78px Arial'; c.textAlign = 'center'; c.fillText(d + 'm', w / 2, 86); }), roughness: .7 });
  const post = new THREE.CylinderGeometry(.06, .06, 2.4, 8), pm = new THREE.MeshStandardMaterial({ color: 0x33373d });
  [10, 25, 50, 100, 150, 200, 250].forEach(d => {
    [-1, 1].forEach(s => {
      const g = new THREE.Group(); const p = new THREE.Mesh(post, pm); p.position.y = 1.2; p.castShadow = true; g.add(p);
      const sc = Math.max(1, d / 40);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .6, .06), signMat(d)); b.position.y = 2.4; g.add(b);
      g.scale.setScalar(sc); g.position.set(s * (14 + d * 0.12), 0, -d); ENV.add(g);
    });
  });
  const bm = new THREE.MeshStandardMaterial({ color: 0xa88d6c, roughness: 1 });
  [-1, 1].forEach(s => { const b = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 420), bm); b.position.set(s * 62, 3.5, -190); b.rotation.z = s * 0.08; b.receiveShadow = true; ENV.add(b); });
  const back = new THREE.Mesh(new THREE.BoxGeometry(140, 22, 10), bm); back.position.set(0, 11, -400); ENV.add(back);
  const cCols = [0xb8432f, 0x3d6f8c, 0xc9a23a, 0x4c7a52, 0x6b6f75];
  const contGeo = new THREE.BoxGeometry(2.5, 2.6, 6.1);
  const ribTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 10) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, 0, 4, h); } });
  [[-24, -18, .3], [-27, -26, 0], [-24, -26, 0, 2.6], [26, -34, -.2], [29, -52, .1], [-30, -70, 1.4], [32, -95, 0], [-36, -120, .3], [36, -150, 1.5], [-38, -180, 0], [-34, -180, 0, 2.6]].forEach(([x, z, r, y], i) => {
    const m = new THREE.Mesh(contGeo, new THREE.MeshStandardMaterial({ color: cCols[i % cCols.length], map: ribTex, roughness: .7, metalness: .2 }));
    m.position.set(x, 1.3 + (y || 0), z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; ENV.add(m);
  });
  const mm = [0xc9a585, 0xb89474, 0xd8b896].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
  for (let i = 0; i < 26; i++) {
    const a = rand(-Math.PI * 0.95, Math.PI * 0.05) - Math.PI / 2, r = rand(650, 1100), h = rand(90, 260);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(120, 260), h, 6 + Math.floor(Math.random() * 3)), pick(mm));
    m.position.set(Math.cos(a) * r, h / 2 - 10, Math.sin(a) * r); m.rotation.y = Math.random() * 6; ENV.add(m);
  }
  // overhead gantry over the pad
  const gm = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: .6, metalness: .4 });
  [-13, 13].forEach(x => { const c = new THREE.Mesh(new THREE.BoxGeometry(.4, 8.5, .4), gm); c.position.set(x, 4.25, -4.5); c.castShadow = true; ENV.add(c); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(26.4, .5, .6), gm); beam.position.set(0, 8.5, -4.5); beam.castShadow = true; ENV.add(beam);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(512, 72, (c, w, h) => { c.fillStyle = '#e0393a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 46px Arial'; c.textAlign = 'center'; c.fillText('COMET  FIRING  RANGE', w / 2, 52); }) }));
  ban.position.set(0, 7.6, -4.15); ban.rotation.y = Math.PI; ENV.add(ban);
}

// ================= AUDIO =================
const AU = { ctx: null, master: null, noise: null };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const C = new (window.AudioContext || window.webkitAudioContext)();
    AU.ctx = C; AU.master = C.createGain(); AU.master.gain.value = S.volume;
    const comp = C.createDynamicsCompressor(); AU.master.connect(comp); comp.connect(C.destination);
    const b = C.createBuffer(1, C.sampleRate, C.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = b;
  } catch (e) { }
}
function tone(f, len, type, vol, f2, delay) {
  const C = AU.ctx; if (!C) return; const t = C.currentTime + (delay || 0);
  const o = C.createOscillator(), g = C.createGain(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + len + 0.02);
}
function noise(len, ft, freq, vol, q, delay) {
  const C = AU.ctx; if (!C) return; const t = C.currentTime + (delay || 0);
  const s = C.createBufferSource(); s.buffer = AU.noise; const f = C.createBiquadFilter(); f.type = ft; f.frequency.value = freq; f.Q.value = q || 0.7;
  const g = C.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
const SND = {
  shot(w) { const [f, len, lp, boom] = w.snd; if (!f) return; const v = S.gunVol; noise(len * 1.2, 'lowpass', lp, 0.55 * v * boom); noise(len * 0.5, 'highpass', 2500, 0.18 * v); tone(f, len, 'triangle', 0.5 * v * boom, f * 0.35); if (w.energy) tone(900, 0.06, 'sawtooth', 0.06 * v, 400); },
  hit(kind) {
    if (S.hitsound === 'off') return;
    if (S.hitsound === 'click') { tone(kind === 'head' ? 2600 : 1800, 0.03, 'square', 0.12); return; }
    if (kind === 'head') { tone(2350, 0.07, 'sine', 0.22); tone(3520, 0.09, 'sine', 0.12, null, 0.012); }
    else if (kind === 'shield') { tone(1500, 0.045, 'triangle', 0.16); tone(3000, 0.03, 'sine', 0.05); }
    else tone(1150, 0.05, 'triangle', 0.18);
  },
  brk() { noise(0.25, 'highpass', 3000, 0.35); tone(1400, 0.22, 'sine', 0.15, 2800); },
  botShot(w, dist) { const [f, len, lp, boom] = w.snd; if (!f) return; const v = S.gunVol * clamp(1.2 - dist / 60, .25, .9) * .6; noise(len * 1.3, 'lowpass', lp * .6, 0.5 * v * boom); tone(f * .8, len, 'triangle', 0.35 * v * boom, f * .3); },
  hurt(shield, head) { if (shield) { tone(620, 0.06, 'triangle', 0.14); noise(0.05, 'bandpass', 2600, 0.12, 2); } else { tone(180, 0.12, 'sine', 0.3, 110); noise(0.08, 'lowpass', 900, 0.25); } if (head) tone(900, 0.05, 'square', 0.06, null, 0.02); },
  kill() { tone(660, 0.08, 'square', 0.1); tone(990, 0.14, 'square', 0.1, null, 0.08); },
  click() { tone(1200, 0.02, 'square', 0.08); },
  reload() { tone(420, 0.03, 'square', 0.08); tone(300, 0.04, 'square', 0.08, null, 0.25); },
  beep(hi) { tone(hi ? 1320 : 880, hi ? 0.25 : 0.12, 'sine', 0.2); },
  pop() { tone(500, 0.06, 'sine', 0.08, 900); },
  ui() { tone(1600, 0.025, 'sine', 0.05); }
};

// ================= PLAYER & INPUT =================
const P = { pos: new V3(0, 0.12, 2), vel: new V3(), yaw: 0, pitch: 0, crouch: 0, ground: true, bob: 0, bounds: [-11, 11, -2, 7], canMove: true };
const IS_APP = /Electron/i.test(navigator.userAgent);
const IN = { keys: {}, L: false, R: false, click: false, adsToggle: false };
let locked = false;
function lockPointer() {
  if (document.pointerLockElement === glc) return;
  audioInit();
  try {
    const p = S.rawInput ? glc.requestPointerLock({ unadjustedMovement: true }) : glc.requestPointerLock();
    if (p && p.catch) p.catch(() => { try { const q = glc.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (e) { } });
  } catch (e) { try { glc.requestPointerLock(); } catch (e2) { } }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === glc;
  if (!locked) { IN.L = IN.R = false; IN.keys = {}; onUnlock(); }
});
let aimScale = 1; // set by weapon/ADS each frame
document.addEventListener('mousemove', e => {
  if (!locked) return;
  const mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 4000 || Math.abs(my) > 4000) return;
  const k = S.sens * 0.022 * aimScale * D2R;
  P.yaw -= mx * k; P.pitch -= my * k * (S.invertY ? -1 : 1);
  P.pitch = clamp(P.pitch, -89 * D2R, 89 * D2R);
});
glc.addEventListener('mousedown', e => {
  if (!locked) return;
  if (e.button === 0) { IN.L = true; IN.click = true; }
  if (e.button === 2) { if (S.adsMode === 'toggle') IN.adsToggle = !IN.adsToggle; IN.R = true; }
});
addEventListener('mouseup', e => { if (e.button === 0) IN.L = false; if (e.button === 2) IN.R = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (locked) onWheel(e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('keydown', e => {
  if (!locked) return;
  IN.keys[e.code] = true;
  if (['Space', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault();
  onKey(e.code);
});
addEventListener('keyup', e => { IN.keys[e.code] = false; });
const adsHeld = () => S.adsMode === 'toggle' ? IN.adsToggle : IN.R;

function updatePlayer(dt) {
  const k = IN.keys, crouchKey = (IS_APP && k.ControlLeft) || k.KeyC;
  P.crouch = lerp(P.crouch, crouchKey ? 1 : 0, Math.min(1, dt * 14));
  let fx = 0, fz = 0;
  if (P.canMove && S.playerMove) { if (k.KeyW) fz -= 1; if (k.KeyS) fz += 1; if (k.KeyA) fx -= 1; if (k.KeyD) fx += 1; }
  const len = Math.hypot(fx, fz) || 1, sp = (crouchKey ? 2.4 : 5.2) * (WS.adsT > 0.5 ? 0.6 : 1);
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const tx = (fx * cy + fz * sy) / len * sp, tz = (-fx * sy + fz * cy) / len * sp;
  const acc = P.ground ? 14 : 3;
  P.vel.x = lerp(P.vel.x, tx, Math.min(1, dt * acc)); P.vel.z = lerp(P.vel.z, tz, Math.min(1, dt * acc));
  if (k.Space && P.ground && P.canMove && S.playerMove) { P.vel.y = 5.2; P.ground = false; }
  P.vel.y -= 16 * dt;
  P.pos.addScaledVector(P.vel, dt);
  if (P.pos.y <= 0.12) { P.pos.y = 0.12; P.vel.y = 0; P.ground = true; }
  const b = P.bounds; P.pos.x = clamp(P.pos.x, b[0], b[1]); P.pos.z = clamp(P.pos.z, b[2], b[3]);
  if (COLLIDERS.length) pushOut(P.pos, .35, 1.7);
  const spd = Math.hypot(P.vel.x, P.vel.z);
  P.bob += spd * dt * 1.9;
  const eye = lerp(1.62, 1.05, P.crouch);
  camera.position.set(P.pos.x, P.pos.y + eye + Math.sin(P.bob * 2) * 0.02 * Math.min(1, spd / 5) * (1 - WS.adsT), P.pos.z);
  camera.rotation.set(P.pitch + WS.punchP + (WS.swayP || 0), P.yaw + WS.punchY + (WS.swayY || 0), 0);
}
const pSpeed = () => Math.hypot(P.vel.x, P.vel.z);
// ================= GUN MODELS =================
// Original Comet designs. Each one keeps its weapon's class silhouette, magazine placement
// and iron-sight type so it reads and handles like its Apex counterpart.
// Gun-local frame: u = forward (toward muzzle, maps to -z), v = up, origin near the trigger.
const GM = (() => {
  const mats = {};
  const mat = (c, r, m, extra) => { const k = c + '|' + r + '|' + m + '|' + (extra ? JSON.stringify(extra) : ''); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, extra || {}))); };
  const glowMat = c => mat(c, .4, 0, { emissive: c, emissiveIntensity: 2.2 });
  return { mat, glowMat };
})();
function gunKit(g) {
  // profile points: [u, v] or ['q', cu, cv, u, v] (quadratic curve)
  const shape = pts => { const sh = new THREE.Shape(); pts.forEach((p, i) => { if (p[0] === 'q') sh.quadraticCurveTo(p[1], p[2], p[3], p[4]); else i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]); }); return sh; };
  const ext = (pts, w, m, x, bev) => {
    const b = bev == null ? .0025 : bev;
    const geo = new THREE.ExtrudeGeometry(shape(pts), { depth: w - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 8 });
    geo.rotateY(Math.PI / 2); geo.translate(-(w - b * 2) / 2 + (x || 0), 0, 0);
    const o = new THREE.Mesh(geo, m); g.add(o); return o;
  };
  const cyl = (r, len, u0, v, m, x, r2, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, len, seg || 18), m); o.rotation.x = Math.PI / 2; o.position.set(x || 0, v, -(u0 + len / 2)); g.add(o); return o; };
  const tube = (r, len, u0, v, m, x) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 22, 1, true), m); o.material.side = THREE.DoubleSide; o.rotation.x = Math.PI / 2; o.position.set(x || 0, v, -(u0 + len / 2)); g.add(o); return o; };
  const box = (w, h, l, u, v, m, x, rx) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x || 0, v, -u); if (rx) o.rotation.x = rx; g.add(o); return o; };
  const ring = (r, t, u, v, m, x, seg) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, seg || 28), m); o.position.set(x || 0, v, -u); g.add(o); return o; };
  const sph = (r, u, v, m, x) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); o.position.set(x || 0, v, -u); g.add(o); return o; };
  // picatinny rail, base sits on v; returns top height
  const rail = (u0, len, v, w, m) => { box(w, .006, len, u0 + len / 2, v + .003, m); const n = Math.floor(len / .013); for (let i = 0; i < n; i++) box(w + .002, .003, .005, u0 + .006 + i * .013, v + .0075, m); return v + .009; };
  // dark vent slots on both sides of a part with half-width hw
  const slots = (u0, n, step, v, h, l, hw, m) => { for (let i = 0; i < n; i++) [-1, 1].forEach(s => box(.002, h, l, u0 + i * step, v, m, s * (hw + .0004))); };
  const pins = (pts, hw, m) => pts.forEach(([u, v]) => [-1, 1].forEach(s => { const o = cyl(.0035, .003, u - .0015, v, m, s * (hw + .001), null, 10); o.rotation.set(0, 0, Math.PI / 2); o.position.z = -u; }));
  return { ext, cyl, tube, box, ring, sph, rail, slots, pins };
}
// ---- iron sights. sy = sight line height, everything aligns to it
function ironRear(K, type, u, sy, m, glow) {
  if (type === 'peep') {
    K.ext([[u - .014, sy - .03], [u + .014, sy - .03], [u + .01, sy - .016], [u - .01, sy - .016]], .03, m);
    K.ring(.0105, .0038, u, sy, m); K.box(.006, .016, .01, u, sy - .019, m);
    [-1, 1].forEach(s => K.ext([[u - .008, sy - .018], [u + .008, sy - .018], [u + .006, sy + .012], [u - .006, sy + .012]], .005, m, s * .019));
  } else if (type === 'notch' || type === 'dots') {
    K.ext([[u - .01, sy - .026], [u + .01, sy - .026], [u + .006, sy - .006], [u - .006, sy - .006]], .036, m);
    [-1, 1].forEach(s => K.box(.012, .016, .008, u, sy - .001, m, s * .011));
    if (glow && type === 'dots') [-1, 1].forEach(s => K.sph(.0024, u - .0045, sy + .001, glow, s * .011));
  } else if (type === 'wide') {
    K.box(.056, .007, .012, u, sy - .014, m); [-1, 1].forEach(s => K.box(.008, .026, .012, u, sy - .002, m, s * .025));
  } else if (type === 'buck') {
    K.ext([[u - .004, sy - .02], [u + .004, sy - .02], [u + .004, sy - .006], [u - .004, sy - .006]], .05, m);
    [-1, 1].forEach(s => { const o = K.box(.022, .006, .006, u, sy + .002, m, s * .016); o.rotation.z = s * -.55; });
  } else if (type === 'ring') {
    K.box(.01, .02, .01, u, sy - .03, m); K.ring(.018, .0026, u, sy, glow || m);
  }
}
function ironFront(K, type, u, sy, m, glow) {
  K.ext([[u - .012, sy - .036], [u + .012, sy - .036], [u + .008, sy - .022], [u - .008, sy - .022]], .016, m);
  K.box(.0036, .022, .004, u, sy - .011, m);
  if (glow) K.sph(.0026, u + .0025, sy - .0012, glow);
  if (type === 'hood') { K.ring(.0125, .0026, u, sy - .005, m); }
  else if (type === 'wing') { [-1, 1].forEach(s => K.ext([[u - .007, sy - .03], [u + .007, sy - .03], [u + .004, sy + .002], [u - .004, sy + .002]], .004, m, s * .013)); }
  else if (type === 'ring') { K.ring(.016, .0028, u, sy - .002, m); }
  else if (type === 'bead') { K.sph(.0045, u, sy - .002, glow || m); }
}

// palettes are Comet originals: [main polymer, metal, accent paint]
const GUN_SKIN = {
  r301: [0x3a3f46, 0x23262b, 0xd9a441], flatline: [0x4f4a3f, 0x232420, 0x9a5a33], hemlok: [0x5c5f4d, 0x26282a, 0xc8c2ae], havoc: [0x2f3a3a, 0x1d2124, 0x4fc7c0],
  nemesis: [0xd8d6cf, 0x25272b, 0x5b7fd6], r99: [0x2b2e33, 0x1b1d21, 0xc94b3f], car: [0x30343a, 0x1c1e22, 0x9aa4ad], alternator: [0x5a4a3c, 0x262626, 0xb9a27a],
  volt: [0xdedfe0, 0x2a2d32, 0xb6d63b], spitfire: [0x3d4436, 0x22251f, 0xc29a3d], devotion: [0x3a332f, 0x202124, 0xd06a2d], wingman: [0x24262a, 0x14151a, 0xb8bcc2],
  p2020: [0x6d6352, 0x232428, 0x9da0a6], re45: [0x2d3035, 0x1a1b1f, 0xc6492f], g7: [0x5b5e52, 0x24262a, 0xb7a274], rep3030: [0x6b4a2f, 0x25262a, 0x8c8f94],
  longbow: [0x34404f, 0x1d2027, 0xc7cdd4], sentinel: [0x41454b, 0x1e2024, 0x6bb0e0], kraber: [0x1c1d20, 0x111215, 0x9b2a2a], pk: [0x5a4635, 0x262628, 0xc29560],
  eva: [0x3d424a, 0x202227, 0xd8723a], mastiff: [0x2f3236, 0x1a1b1e, 0xc9b27a], trainer: [0x2c3036, 0x6b7380, 0xe0393a], beam: [0x2c3036, 0x6b7380, 0xe0393a]
};

// spec fields: sy sight line, rail [v, u0, len], iron [rear, u, front, u], muzzle u, bv barrel axis v,
// mag {type,u,v,len,d,w,ang,curve}, grip [u,v,ang], fore [u,v], stock [u,v] (butt), laser [u,v], glow
const GUNS = {
  r301: (K, M) => {
    K.ext([[-.13, -.006], [.19, -.006], [.21, .004], [.21, .034], [-.13, .034]], .044, M.poly);
    K.ext([[-.09, -.042], [.11, -.042], [.125, -.006], [-.09, -.006]], .04, M.metal);
    K.box(.002, .014, .07, .03, .016, M.dark, .0226); K.pins([[-.05, -.02], [.08, -.02]], .02, M.metal);
    const rt = K.rail(-.12, .33, .034, .028, M.dark);
    K.ext([[.21, -.03], [.43, -.026], [.445, -.012], [.445, .03], [.21, .034]], .046, M.paint);
    K.slots(.24, 4, .045, .002, .012, .026, .023, M.dark); K.rail(.22, .21, .03, .024, M.dark);
    K.cyl(.0095, .17, .445, .006, M.metal); K.box(.022, .026, .022, .53, .014, M.dark);
    K.ext([[-.025, -.042], [.06, -.042], [.06, -.05], [-.025, -.05]], .008, M.dark);
    K.ext([[-.065, -.042], [-.022, -.042], [-.038, -.15], [-.082, -.152]], .032, M.poly);
    K.cyl(.012, .1, -.22, .014, M.metal);
    K.ext([[-.2, .036], [-.33, .03], ['q', -.345, -.02, -.335, -.078], [-.3, -.082], [-.27, -.022], [-.2, -.006]], .036, M.poly);
    K.box(.04, .11, .012, -.337, -.024, M.rubber);
    return { sy: rt + .03, rail: [rt, -.07, .14], iron: ['peep', -.09, 'hood', .53], muzzle: .615, bv: .006, mag: { type: 'box', u: .085, v: -.04, len: .13, d: .05, w: .028, ang: .12, curve: .015 }, grip: [-.05, -.09, .3], fore: [.33, -.03], stock: [-.338, -.02], laser: null };
  },
  flatline: (K, M) => {
    K.ext([[-.14, -.038], [.17, -.038], [.19, -.02], [.19, .03], [-.14, .036]], .05, M.metal);
    K.ext([[-.14, .012], [.17, .012], [.17, .042], [-.1, .046]], .052, M.poly);
    K.box(.003, .03, .1, .04, .0, M.dark, .0262); K.box(.012, .006, .05, .02, -.006, M.paint, .03);
    const rt = K.rail(-.1, .14, .044, .028, M.dark);
    K.ext([[.19, -.034], [.39, -.024], [.4, .0], [.39, .026], [.19, .032]], .05, M.poly);
    for (let i = 0; i < 5; i++) K.box(.052, .022, .012, .22 + i * .034, .0, M.dark);
    K.cyl(.011, .19, .39, .008, M.metal); K.cyl(.017, .055, .575, .008, M.paint); K.cyl(.0065, .16, .38, -.017, M.metal);
    K.ext([[.03, -.038], [.09, -.038], ['q', .14, -.1, .12, -.2], [.075, -.2], ['q', .085, -.1, .04, -.06]], .032, M.dark);
    K.ext([[-.065, -.038], [-.025, -.038], [-.05, -.14], [-.09, -.14]], .034, M.poly);
    K.ext([[-.14, .036], [-.37, .012], [-.375, -.085], [-.33, -.09], [-.2, -.034], [-.14, -.038]], .038, M.paint);
    K.box(.04, .1, .012, -.378, -.036, M.rubber);
    return { sy: rt + .028, rail: [rt, -.05, .12], iron: ['notch', -.03, 'hood', .5], muzzle: .63, bv: .008, mag: { type: 'none' }, grip: [-.055, -.085, .25], fore: [.3, -.034], stock: [-.376, -.036], laser: null };
  },
  hemlok: (K, M) => {
    K.ext([[-.12, -.04], [.12, -.04], [.16, -.054], [.41, -.054], [.41, .032], [-.12, .036]], .054, M.poly);
    K.box(.056, .032, .26, .28, -.005, M.metal); [0, 1, 2, 3].forEach(i => K.box(.058, .01, .036, .2 + i * .06, .02, M.paint));
    K.slots(.19, 5, .045, -.03, .012, .028, .028, M.dark);
    const rt = K.rail(-.11, .3, .036, .03, M.dark);
    K.cyl(.013, .14, .41, .008, M.metal); K.cyl(.02, .065, .55, .008, M.dark);
    K.ext([[-.065, -.04], [-.025, -.04], [-.05, -.13], [-.09, -.13]], .034, M.metal);
    K.ext([[-.12, .034], [-.34, .022], [-.35, -.082], [-.22, -.062], [-.12, -.04]], .042, M.poly);
    K.box(.044, .1, .012, -.352, -.03, M.rubber);
    return { sy: rt + .03, rail: [rt, -.07, .14], iron: ['peep', -.08, 'ring', .385], muzzle: .615, bv: .008, mag: { type: 'box', u: .08, v: -.04, len: .11, d: .056, w: .03, ang: .08, curve: .02 }, grip: [-.06, -.085, .25], fore: [.3, -.054], stock: [-.352, -.03], laser: null };
  },
  havoc: (K, M) => {
    K.ext([[-.14, -.045], [.2, -.045], [.24, -.02], [.24, .03], [.06, .044], [-.14, .04]], .056, M.poly);
    K.box(.06, .05, .14, .06, -.02, M.metal); for (let i = 0; i < 3; i++) K.box(.062, .006, .03, .02 + i * .04, .0, M.glowAcc);
    const rt = K.rail(-.12, .28, .04, .03, M.dark);
    K.ext([[.24, -.034], [.44, -.028], [.45, .0], [.44, .024], [.24, .028]], .052, M.paint);
    K.slots(.27, 4, .04, -.004, .014, .022, .026, M.dark);
    K.cyl(.012, .14, .45, .004, M.metal); K.cyl(.02, .05, .55, .004, M.dark); K.ring(.02, .003, .6, .004, M.glowAcc);
    K.ext([[-.07, -.045], [-.03, -.045], [-.055, -.15], [-.095, -.15]], .034, M.metal);
    K.ext([[-.14, .035], [-.38, .02], [-.39, -.09], [-.34, -.095], [-.24, -.045], [-.14, -.045]], .044, M.poly);
    return { sy: rt + .03, rail: [rt, -.06, .14], iron: ['peep', -.09, 'ring', .4], muzzle: .6, bv: .004, mag: { type: 'cell', u: .1, v: -.045, len: .1, d: .06, w: .036, ang: .02 }, grip: [-.065, -.095, .25], fore: [.34, -.034], stock: [-.39, -.04], laser: null, glow: '#b6ff3b' };
  },
  nemesis: (K, M) => {
    K.ext([[-.13, -.05], [.26, -.05], [.3, -.02], [.3, .03], [-.13, .04]], .056, M.poly);
    K.ext([[.05, .04], [.26, .03], [.28, .05], [.06, .058]], .03, M.metal);
    K.box(.002, .04, .14, .14, -.01, M.glowAcc, .0285); K.box(.002, .04, .14, .14, -.01, M.glowAcc, -.0285);
    const rt = K.rail(-.12, .2, .04, .028, M.dark);
    K.cyl(.012, .16, .3, .006, M.metal); K.box(.04, .03, .06, .44, .006, M.paint); K.cyl(.016, .03, .47, .006, M.dark);
    K.ext([[-.06, -.05], [-.02, -.05], [-.045, -.15], [-.085, -.15]], .034, M.metal);
    K.ext([[-.13, .036], [-.36, .024], [-.36, -.08], [-.13, -.05]], .046, M.paint);
    K.box(.012, .01, .2, -.24, -.03, M.dark);
    return { sy: rt + .03, rail: [rt, -.07, .14], iron: ['peep', -.09, 'ring', .43], muzzle: .5, bv: .006, mag: { type: 'cell', u: .1, v: -.05, len: .1, d: .07, w: .036, ang: 0 }, grip: [-.055, -.1, .25], fore: [.24, -.05], stock: [-.36, -.03], laser: null, glow: '#7fa8ff' };
  },
  r99: (K, M) => {
    K.ext([[-.1, -.032], [.2, -.032], [.225, -.005], [.225, .03], [-.1, .03]], .046, M.poly);
    K.box(.048, .02, .16, .1, -.022, M.paint);
    const rt = K.rail(-.08, .28, .03, .026, M.dark);
    K.cyl(.011, .08, .225, .008, M.metal); K.cyl(.017, .05, .3, .008, M.dark); K.slots(.31, 3, .014, .008, .02, .006, .017, M.metal);
    K.ext([[-.02, -.032], [.015, -.032], [-.01, -.12], [-.046, -.12]], .032, M.dark);
    K.ext([[-.1, .02], [-.27, .016], [-.27, -.07], [-.25, -.07], [-.25, .0], [-.1, -.012]], .02, M.metal);
    K.box(.036, .084, .012, -.27, -.03, M.rubber);
    return { sy: rt + .026, rail: [rt, -.05, .12], iron: ['notch', -.06, 'post', .19], muzzle: .35, bv: .008, mag: { type: 'box', u: .135, v: -.032, len: .21, d: .04, w: .026, ang: 0, curve: 0 }, grip: [0, -.08, .25], fore: [.135, -.1], stock: [-.27, -.03], laser: [.25, -.022], glow: '#ff3a3a' };
  },
  car: (K, M) => {
    K.ext([[-.1, -.034], [.16, -.034], [.2, -.012], [.2, .03], [-.1, .03]], .046, M.poly);
    K.box(.05, .042, .1, .12, -.006, M.paint); K.slots(.09, 4, .02, -.006, .02, .008, .025, M.dark);
    const rt = K.rail(-.09, .27, .03, .026, M.dark);
    K.cyl(.01, .1, .2, .006, M.metal); K.cyl(.016, .04, .3, .006, M.dark);
    K.ext([[-.1, .02], [-.29, .01], [-.3, -.065], [-.27, -.07], [-.25, -.012], [-.1, -.022]], .028, M.metal);
    return { sy: rt + .028, rail: [rt, -.05, .12], iron: ['peep', -.07, 'wing', .185], muzzle: .34, bv: .006, mag: { type: 'grip', u: -.03, v: -.034, len: .19, d: .042, w: .032, ang: .2 }, grip: [-.03, -.1, .2], fore: [.13, -.04], stock: [-.3, -.03], laser: [.24, -.02] };
  },
  alternator: (K, M) => {
    K.ext([[-.1, -.034], [.17, -.034], [.17, .034], [-.1, .034]], .046, M.poly);
    K.cyl(.009, .2, .17, .012, M.metal, -.008); K.cyl(.009, .2, .17, .012, M.metal, .008);
    K.box(.04, .034, .16, .25, .012, M.paint); K.slots(.19, 5, .025, .012, .014, .01, .02, M.dark);
    const rt = K.rail(-.08, .2, .034, .026, M.dark);
    K.ext([[-.02, -.034], [.015, -.034], [-.01, -.12], [-.046, -.12]], .032, M.metal);
    K.ext([[-.1, .028], [-.28, .022], [-.29, -.07], [-.26, -.075], [-.2, -.02], [-.1, -.03]], .034, M.paint);
    K.box(.034, .09, .012, -.29, -.024, M.rubber);
    return { sy: rt + .028, rail: [rt, -.05, .12], iron: ['peep', -.06, 'post', .3], muzzle: .37, bv: .012, mag: { type: 'side', u: .1, v: -.03, len: .1, d: .036, w: .022, ang: 0 }, grip: [0, -.08, .25], fore: [.24, -.01], stock: [-.29, -.024], laser: [.3, -.01] };
  },
  volt: (K, M) => {
    K.ext([[-.12, -.042], [.14, -.042], [.22, -.016], [.245, .022], [.1, .038], [-.12, .036]], .054, M.poly);
    K.box(.056, .012, .24, .02, .042, M.metal);
    [0, 1, 2].forEach(i => K.ring(.026, .005, .06 + i * .045, -.002, M.glowAcc));
    K.cyl(.01, .1, .245, .008, M.metal); K.cyl(.016, .03, .335, .008, M.glowAcc);
    K.ext([[-.065, -.042], [-.026, -.042], [-.052, -.13], [-.088, -.13]], .032, M.metal);
    K.ext([[-.12, .03], [-.3, .016], [-.3, -.06], [-.12, -.032]], .032, M.poly);
    return { sy: .074, rail: [.048, -.06, .1], iron: ['ring', -.09, 'ring', .2], muzzle: .365, bv: .008, mag: { type: 'cell', u: .06, v: -.042, len: .06, d: .08, w: .036, ang: 0 }, grip: [-.06, -.085, .25], fore: [.17, -.03], stock: [-.3, -.02], laser: [.23, -.025], glow: '#b6ff3b' };
  },
  spitfire: (K, M) => {
    K.ext([[-.15, -.044], [.23, -.044], [.25, -.02], [.25, .038], [-.15, .038]], .06, M.poly);
    K.box(.002, .05, .2, .05, -.003, M.dark, .0305);
    const rt = K.rail(-.14, .36, .038, .03, M.dark);
    K.ext([[.25, -.032], [.48, -.024], [.48, .024], [.25, .032]], .05, M.paint);
    K.slots(.28, 6, .032, .002, .016, .018, .025, M.dark);
    K.cyl(.013, .3, .48, .004, M.metal); K.cyl(.021, .075, .76, .004, M.dark);
    [-1, 1].forEach(s => K.box(.01, .01, .2, .6, -.05, M.metal, s * .016));
    K.ext([[-.075, -.044], [-.035, -.044], [-.06, -.14], [-.1, -.14]], .036, M.metal);
    K.ext([[-.15, .032], [-.4, .016], [-.405, -.095], [-.35, -.1], [-.22, -.044], [-.15, -.044]], .044, M.poly);
    return { sy: rt + .03, rail: [rt, -.07, .16], iron: ['notch', -.06, 'post', .56], muzzle: .835, bv: .004, mag: { type: 'drum', u: .1, v: -.044, len: .1, d: .13, w: .1, ang: 0 }, grip: [-.07, -.09, .25], fore: [.36, -.03], stock: [-.405, -.04], laser: null };
  },
  devotion: (K, M) => {
    K.ext([[-.15, -.046], [.22, -.046], [.25, -.02], [.25, .04], [-.15, .04]], .064, M.poly);
    K.box(.07, .05, .1, .08, -.004, M.paint); [0, 1, 2, 3].forEach(i => K.ring(.03, .004, .2 + i * .045, .0, M.glowAcc));
    const rt = K.rail(-.14, .34, .04, .03, M.dark);
    K.ext([[.25, -.036], [.42, -.028], [.42, .028], [.25, .036]], .056, M.metal);
    K.cyl(.012, .28, .42, .0, M.metal); K.cyl(.024, .06, .64, .0, M.dark);
    K.ext([[-.075, -.046], [-.035, -.046], [-.06, -.145], [-.1, -.145]], .036, M.metal);
    K.ext([[-.15, .034], [-.4, .02], [-.405, -.09], [-.35, -.095], [-.22, -.046]], .046, M.poly);
    return { sy: rt + .03, rail: [rt, -.07, .16], iron: ['notch', -.06, 'post', .5], muzzle: .7, bv: .0, mag: { type: 'cell', u: .1, v: -.046, len: .11, d: .09, w: .05, ang: 0 }, grip: [-.07, -.095, .25], fore: [.33, -.036], stock: [-.405, -.03], laser: null, glow: '#ffb33a' };
  },
  wingman: (K, M) => {
    K.ext([[-.06, -.022], [.08, -.022], [.08, .036], [-.06, .036]], .04, M.metal);
    const cy = K.cyl(.033, .062, -.004, .004, M.poly, 0, null, 6);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; K.box(.008, .008, .064, .027, .004 + Math.sin(a) * .022, M.dark, Math.cos(a) * .022); }
    K.ext([[.08, -.012], [.29, -.012], [.29, .028], [.08, .036]], .03, M.paint);
    K.cyl(.012, .21, .08, .012, M.metal); K.box(.012, .012, .2, .18, .036, M.dark);
    K.ext([[-.06, -.022], [-.02, -.022], [-.055, -.14], [-.1, -.14], [-.088, -.06]], .036, M.poly);
    K.box(.012, .03, .04, -.015, -.036, M.dark);
    return { sy: .066, rail: [.044, .1, .06], iron: ['dots', -.05, 'post', .27], muzzle: .3, bv: .012, mag: { type: 'none' }, grip: [-.065, -.085, .35], fore: null, stock: null, laser: null, glow: '#ffd23a' };
  },
  p2020: (K, M) => {
    K.ext([[-.05, -.004], [.13, -.004], [.135, .012], [.13, .036], [-.05, .036]], .03, M.poly);
    K.slots(-.04, 5, .007, .018, .02, .003, .015, M.dark);
    K.ext([[-.04, -.022], [.12, -.022], [.12, -.004], [-.04, -.004]], .028, M.dark);
    K.cyl(.007, .02, .13, .016, M.metal);
    K.ext([[-.042, -.022], [.0, -.022], [-.025, -.12], [-.066, -.12]], .03, M.paint);
    K.box(.01, .024, .036, .02, -.032, M.dark);
    return { sy: .052, rail: [.036, .05, .06], iron: ['notch', -.04, 'post', .12], muzzle: .15, bv: .016, mag: { type: 'grip', u: -.03, v: -.12, len: .02, d: .04, w: .028, ang: .25 }, grip: [-.032, -.075, .35], fore: null, stock: null, laser: [.08, -.03], glow: '#3aff7a' };
  },
  re45: (K, M) => {
    K.ext([[-.06, -.004], [.14, -.004], [.15, .014], [.14, .04], [-.06, .04]], .034, M.poly);
    K.box(.036, .012, .12, .05, .042, M.metal); K.slots(.07, 4, .016, .018, .014, .008, .017, M.dark);
    K.ext([[-.05, -.026], [.13, -.026], [.13, -.004], [-.05, -.004]], .03, M.dark);
    K.cyl(.008, .03, .14, .018, M.metal);
    K.ext([[-.052, -.026], [-.008, -.026], [-.034, -.125], [-.076, -.125]], .032, M.paint);
    return { sy: .06, rail: [.048, .05, .06], iron: ['dots', -.045, 'post', .13], muzzle: .17, bv: .018, mag: { type: 'grip', u: -.04, v: -.125, len: .03, d: .042, w: .03, ang: .25 }, grip: [-.042, -.08, .35], fore: null, stock: null, laser: [.09, -.034], glow: '#ff7a3a' };
  },
  g7: (K, M) => {
    K.ext([[-.14, -.04], [.2, -.04], [.22, -.02], [.22, .03], [-.14, .034]], .048, M.metal);
    const rt = K.rail(-.13, .32, .034, .028, M.dark);
    K.ext([[.22, -.032], [.5, -.024], [.5, .022], [.22, .028]], .044, M.poly);
    K.slots(.25, 6, .04, -.004, .01, .026, .022, M.dark);
    K.cyl(.011, .32, .5, .004, M.metal); K.cyl(.017, .06, .8, .004, M.paint);
    K.ext([[-.07, -.04], [-.03, -.04], [-.055, -.13], [-.095, -.13]], .034, M.poly);
    K.ext([[-.14, .03], [-.22, .04], [-.42, .03], [-.43, -.088], [-.36, -.1], [-.24, -.052], [-.14, -.04]], .042, M.poly);
    K.box(.044, .12, .012, -.43, -.03, M.rubber);
    return { sy: rt + .03, rail: [rt, -.07, .16], iron: ['peep', -.1, 'ring', .62], muzzle: .86, bv: .004, mag: { type: 'box', u: .1, v: -.04, len: .09, d: .06, w: .03, ang: .05, curve: .01 }, grip: [-.065, -.085, .25], fore: [.38, -.032], stock: [-.43, -.03], laser: null };
  },
  rep3030: (K, M) => {
    K.ext([[-.12, -.042], [.12, -.042], [.14, -.02], [.14, .03], [-.12, .03]], .046, M.metal);
    K.cyl(.011, .5, .14, .01, M.metal); K.cyl(.009, .4, .14, -.016, M.metal);
    K.ext([[.14, -.034], [.42, -.03], [.42, .0], [.14, .0]], .046, M.poly);
    K.ext([[-.02, -.042], [.09, -.042], [.12, -.075], [.06, -.1], [-.02, -.09], [.02, -.06]], .01, M.metal);
    K.ext([[-.12, .024], [-.25, .01], [-.44, -.04], [-.45, -.12], [-.39, -.13], [-.2, -.06], [-.12, -.042]], .044, M.poly);
    K.box(.046, .1, .012, -.45, -.08, M.rubber);
    return { sy: .056, rail: [.03, -.06, .12], iron: ['buck', -.02, 'bead', .6], muzzle: .64, bv: .01, mag: { type: 'none' }, grip: [-.13, -.05, .55], fore: [.3, -.034], stock: [-.45, -.08], laser: null, glow: '#ffd23a' };
  },
  longbow: (K, M) => {
    K.ext([[-.14, -.042], [.2, -.042], [.22, -.02], [.22, .03], [-.14, .035]], .052, M.metal);
    const rt = K.rail(-.13, .33, .035, .03, M.dark);
    K.ext([[.22, -.032], [.52, -.026], [.52, .02], [.22, .028]], .042, M.poly);
    K.cyl(.012, .38, .52, .004, M.metal); K.cyl(.019, .075, .9, .004, M.paint);
    K.ext([[-.075, -.042], [-.034, -.042], [-.06, -.135], [-.1, -.135]], .036, M.poly);
    K.ext([[-.14, .035], [-.24, .046], [-.43, .03], [-.44, -.092], [-.37, -.104], [-.25, -.052], [-.14, -.042]], .044, M.poly);
    K.box(.012, .012, .05, .02, .04, M.metal, .035); K.sph(.012, .0, .04, M.metal, .06);
    return { sy: rt + .03, rail: [rt, -.05, .18], iron: ['peep', -.1, 'ring', .62], muzzle: .975, bv: .004, mag: { type: 'box', u: .1, v: -.042, len: .07, d: .07, w: .034, ang: 0, curve: 0 }, grip: [-.07, -.085, .25], fore: [.36, -.032], stock: [-.44, -.03], laser: null };
  },
  sentinel: (K, M) => {
    K.ext([[-.15, -.04], [.18, -.04], [.2, -.018], [.2, .034], [-.15, .034]], .05, M.metal);
    const rt = K.rail(-.14, .3, .034, .03, M.dark);
    K.cyl(.014, .6, .2, .008, M.metal); K.ext([[.2, -.04], [.44, -.03], [.44, .0], [.2, -.006]], .05, M.poly);
    K.cyl(.02, .07, .8, .008, M.paint); K.ring(.02, .003, .84, .008, M.glowAcc);
    K.box(.012, .012, .05, .0, .036, M.metal, .035); K.sph(.013, -.02, .036, M.metal, .062);
    K.ext([[-.08, -.04], [-.036, -.04], [-.062, -.135], [-.104, -.135]], .036, M.poly);
    K.ext([[-.15, .034], [-.46, .026], [-.47, -.1], [-.4, -.11], [-.26, -.06], [-.15, -.04]], .046, M.poly);
    return { sy: rt + .03, rail: [rt, -.07, .18], iron: ['peep', -.11, 'ring', .64], muzzle: .87, bv: .008, mag: { type: 'box', u: .09, v: -.04, len: .06, d: .06, w: .034, ang: 0, curve: 0 }, grip: [-.075, -.085, .25], fore: [.32, -.03], stock: [-.47, -.04], laser: null, glow: '#6bb0e0' };
  },
  kraber: (K, M) => {
    K.ext([[-.16, -.046], [.22, -.046], [.245, -.02], [.245, .04], [-.16, .04]], .062, M.poly);
    const rt = K.rail(-.15, .38, .04, .03, M.dark);
    K.cyl(.017, .56, .245, .01, M.metal); for (let i = 0; i < 5; i++) K.box(.04, .004, .08, .32 + i * .1, .01, M.dark);
    K.ext([[.78, -.022], [.9, -.022], [.9, .046], [.78, .046]], .064, M.paint); K.box(.068, .01, .1, .84, .012, M.dark);
    K.ext([[.03, -.046], [.12, -.046], [.12, -.12], [.03, -.12]], .05, M.metal);
    K.box(.012, .012, .06, -.04, .03, M.metal, .04); K.sph(.012, -.04, .03, M.metal, .07);
    K.ext([[-.08, -.046], [-.04, -.046], [-.065, -.14], [-.105, -.14]], .036, M.dark);
    K.ext([[-.16, .035], [-.46, .03], [-.47, -.1], [-.4, -.11], [-.26, -.06], [-.16, -.046]], .05, M.poly);
    return { sy: rt + .04, rail: [rt, -.04, .18], iron: null, muzzle: .92, bv: .01, mag: { type: 'none' }, grip: [-.075, -.09, .25], fore: [.07, -.1], stock: [-.47, -.04], laser: null };
  },
  pk: (K, M) => {
    K.ext([[-.12, -.042], [.14, -.042], [.14, .036], [-.12, .036]], .052, M.metal);
    K.ext([[.14, -.006], [.56, -.006], [.56, .03], [.14, .03]], .074, M.poly);
    K.box(.076, .006, .42, .35, .034, M.paint);
    K.cyl(.012, .38, .16, -.026, M.metal);
    K.ext([[.18, -.062], [.34, -.062], [.34, -.03], [.18, -.03]], .058, M.dark);
    K.ext([[-.05, -.042], [-.02, -.042], [-.01, -.1], [-.08, -.12], [-.11, -.08], [-.06, -.07]], .012, M.metal);
    K.ext([[-.12, .03], [-.36, .0], [-.37, -.1], [-.3, -.1], [-.18, -.05], [-.12, -.042]], .046, M.poly);
    return { sy: .066, rail: [.038, -.06, .1], iron: ['wide', -.06, 'bead', .54], muzzle: .58, bv: .012, mag: { type: 'none' }, grip: [-.075, -.07, .35], fore: [.26, -.06], stock: [-.37, -.05], laser: null, glow: '#ff6a3a' };
  },
  eva: (K, M) => {
    K.ext([[-.12, -.046], [.2, -.046], [.24, -.02], [.24, .036], [-.12, .036]], .058, M.poly);
    const rt = K.rail(-.11, .3, .036, .03, M.dark);
    K.cyl(.021, .26, .24, .006, M.metal); K.cyl(.025, .05, .46, .006, M.paint);
    K.ext([[.24, -.04], [.42, -.03], [.42, -.01], [.24, -.01]], .052, M.metal);
    K.ext([[-.065, -.046], [-.026, -.046], [-.052, -.14], [-.088, -.14]], .034, M.metal);
    K.ext([[-.12, .03], [-.34, .01], [-.35, -.1], [-.3, -.1], [-.2, -.05], [-.12, -.046]], .046, M.poly);
    return { sy: rt + .03, rail: [rt, -.06, .14], iron: ['peep', -.08, 'ring', .45], muzzle: .51, bv: .006, mag: { type: 'box', u: .09, v: -.046, len: .08, d: .09, w: .05, ang: 0, curve: 0 }, grip: [-.065, -.09, .25], fore: [.32, -.04], stock: [-.35, -.05], laser: null };
  },
  mastiff: (K, M) => {
    K.ext([[-.12, -.046], [.16, -.046], [.18, -.02], [.18, .04], [-.12, .04]], .062, M.poly);
    K.ext([[.18, -.004], [.52, .002], [.52, .036], [.18, .04]], .082, M.metal);
    K.box(.086, .01, .32, .35, .04, M.paint);
    K.ext([[.18, -.07], [.4, -.066], [.4, -.008], [.18, -.008]], .06, M.poly);
    K.ext([[-.065, -.046], [-.026, -.046], [-.052, -.14], [-.09, -.14]], .036, M.metal);
    K.ext([[-.12, .034], [-.34, .006], [-.35, -.1], [-.29, -.1], [-.18, -.05], [-.12, -.046]], .048, M.poly);
    return { sy: .074, rail: [.044, -.06, .12], iron: ['wide', -.07, 'bead', .5], muzzle: .54, bv: .02, mag: { type: 'none' }, grip: [-.065, -.09, .25], fore: [.29, -.07], stock: [-.35, -.05], laser: null, glow: '#ffcf5a' };
  },
  trainer: (K, M) => GUNS.p2020(K, M), beam: (K, M) => GUNS.p2020(K, M)
};

// ---- optics (housings only; the reticle is drawn as a cached overlay when aiming)
function opticModel(K, key, rail, M) {
  const [ry, u0, len] = rail, uc = u0 + len / 2, o = OPTICS[key];
  const glass = GM.mat(0x9fd8ff, .05, .2, { transparent: true, opacity: .12, depthWrite: false });
  const rar = GM.mat(new THREE.Color(RAR[o.rar] || '#999').getHex(), .5, .2, { emissive: new THREE.Color(RAR[o.rar] || '#999').getHex(), emissiveIntensity: .25 });
  const body = M.dark, mount = (u, h) => { K.box(.03, h, .026, u, ry + h / 2, M.metal); K.box(.036, .006, .03, u, ry + .003, M.metal); };
  if (key === 'holo' || key === 'vholo' || key === 'dthreat') {
    const w = key === 'vholo' ? .056 : .048, h = key === 'vholo' ? .044 : .038, cy = ry + .03, l = .05;
    K.ext([[uc - .035, ry], [uc + .035, ry], [uc + .03, ry + .012], [uc - .035, ry + .012]], .038, body);
    if (key === 'vholo') { // hexagonal window
      for (let i = 0; i < 4; i++) { const hx = K.ring(h * .55, .004, uc - l / 2 + i * l / 3, cy, body, 0, 6); hx.rotation.z = Math.PI / 6; }
      K.box(.04, .008, l, uc, cy - h * .55, body);
      K.cyl(.007, .014, uc - .01, cy, rar, w / 2 + .006).rotation.set(0, 0, Math.PI / 2);
    } else {
      K.box(w, .007, l, uc, cy + h / 2, body); K.box(w - .01, .006, l * .6, uc + .006, cy + h / 2 + .006, body);
      K.box(.007, h, l, uc, cy, body, -w / 2); K.box(.007, h, l, uc, cy, body, w / 2);
      if (key === 'dthreat') { K.box(w, .012, l, uc, cy - h / 2, body); K.box(.012, .02, .03, uc - .015, cy + h / 2 + .006, rar, w / 2 - .006); }
    }
    K.box(w - .007, h - .007, .002, uc + l / 2 - .004, cy, key === 'dthreat' ? GM.mat(0xff5a4a, .1, .2, { transparent: true, opacity: .1, depthWrite: false }) : glass);
    K.box(.01, .004, .012, uc - l / 2 + .006, ry + .012, rar);
    return { sy: cy, u: uc };
  }
  if (key === 'hcog' || key === 'bruiser') {
    const r = key === 'bruiser' ? .023 : .02, l = key === 'bruiser' ? .085 : .06, cy = ry + .032;
    mount(uc, .02);
    K.tube(r, l, uc - l / 2, cy, body); K.ring(r, .004, uc - l / 2, cy, body); K.ring(r + .0025, .0045, uc + l / 2, cy, body);
    K.cyl(r + .004, .012, uc + l / 2, cy, body, 0, r + .004, 24).material = body;
    K.box(.012, .008, .016, uc, cy + r + .003, body); K.ring(r + .0015, .0025, uc, cy, rar);
    return { sy: cy, u: uc };
  }
  if (key === 'ranger' || key === 'aog') {
    // hollow prism-style body so you look through it, not at it
    const l = key === 'aog' ? .1 : .09, cy = ry + .032, r = .019;
    mount(uc, .014);
    K.tube(r, l, uc - l / 2, cy, body); K.ring(r + .001, .004, uc - l / 2, cy, body); K.ring(r + .003, .005, uc + l / 2, cy, body);
    K.box(.044, .014, l, uc, cy + r + .005, body); K.box(.044, .012, l * .8, uc, cy - r - .004, body);
    [-1, 1].forEach(s => K.box(.006, r * 2, l * .8, uc, cy, body, s * (r + .003)));
    K.box(.006, .006, l * .6, uc, cy + r + .015, rar);
    if (key === 'aog') K.cyl(.006, .016, uc, cy, M.metal, .028).rotation.set(0, 0, Math.PI / 2);
    return { sy: cy, u: uc };
  }
  // sniper scopes
  const big = key !== 's6', r = .02, l = big ? .21 : .17, cy = ry + .04;
  mount(uc - l * .25, .03); mount(uc + l * .25, .03);
  if (key === 's410') { K.box(.05, .05, l, uc, cy, body); K.box(.052, .012, l * .5, uc + .02, cy + .028, rar); K.cyl(.024, .03, uc + l / 2, cy, body); }
  else {
    K.cyl(r, l, uc - l / 2, cy, body); K.cyl(r + .012, .045, uc + l / 2 - .025, cy, body, 0, r + .002); K.cyl(r + .006, .035, uc - l / 2, cy, body, 0, r + .01);
    K.cyl(.009, .02, uc, cy + r + .008, M.metal); K.cyl(.009, .02, uc, cy, M.metal, r + .008).rotation.set(0, 0, Math.PI / 2);
    K.ring(r + .0015, .003, uc + l * .2, cy, rar);
  }
  return { sy: cy, u: uc };
}

// ---- visible attachments (rarity-coloured bands, like the real thing reads at a glance)
const rarMat = lv => GM.mat(new THREE.Color(RAR[lv]).getHex(), .45, .25, { emissive: new THREE.Color(RAR[lv]).getHex(), emissiveIntensity: .2 });
function magModel(K, mg, lv, M, glowAcc) {
  if (!mg || mg.type === 'none') return;
  const L = mg.len * (1 + lv * .12), u = mg.u, v = mg.v, d = mg.d, a = mg.ang || 0, cv = mg.curve || 0;
  const pt = (t, side) => [u + side * d / 2 + Math.sin(a) * -t * L + cv * t * t * 2, v - Math.cos(a) * t * L];
  if (mg.type === 'box' || mg.type === 'grip') {
    const pts = [pt(0, -1), pt(0, 1), pt(.5, 1), pt(1, 1), pt(1, -1), pt(.5, -1)];
    K.ext([pts[0], pts[1], ['q', pts[2][0], pts[2][1], pts[3][0], pts[3][1]], pts[4], ['q', pts[5][0], pts[5][1], pts[0][0], pts[0][1]]], mg.w, mg.type === 'grip' ? M.dark : M.metal);
    const e = pt(1, 0); K.box(mg.w + .004, .01, d + .006, e[0], e[1] - .003, lv ? rarMat(lv) : M.dark).rotation.x = -a;
    if (lv) { const m = pt(.55, 0); K.box(mg.w + .002, .006, d + .002, m[0], m[1], rarMat(lv)).rotation.x = -a; }
  } else if (mg.type === 'cell') {
    K.box(mg.w, L, d, u, v - L / 2, M.metal); K.box(mg.w + .002, .006, d * .8, u, v - L * .3, glowAcc); K.box(mg.w + .002, .006, d * .8, u, v - L * .6, glowAcc);
    K.box(mg.w + .004, .01, d + .004, u, v - L - .004, lv ? rarMat(lv) : M.dark);
  } else if (mg.type === 'drum') {
    K.box(mg.w * (1 + lv * .06), L, d, u, v - L / 2, M.metal); K.box(mg.w * (1 + lv * .06) + .004, .01, d + .004, u, v - L - .004, lv ? rarMat(lv) : M.dark);
    K.box(.002, L * .7, d * .7, u, v - L / 2, M.dark, mg.w * (1 + lv * .06) / 2 + .001);
  } else if (mg.type === 'side') {
    const o = K.box(mg.w, d, L, u, v, M.metal, -.04 - L / 2); o.rotation.y = Math.PI / 2; if (lv) { const b = K.box(.006, d + .004, mg.w + .004, u, v, rarMat(lv), -.04 - L + .004); b.rotation.y = Math.PI / 2; }
  }
}
function buildGunModel(key, cfg) {
  cfg = cfg || {};
  const opticKey = cfg.optic, d = WEAPONS[key];
  const g = new THREE.Group(), K = gunKit(g), sk = GUN_SKIN[key] || GUN_SKIN.r301;
  const accCol = new THREE.Color(AMMO[d.am] || '#999');
  const M = { poly: GM.mat(sk[0], .62, .12), metal: GM.mat(sk[1], .42, .6), paint: GM.mat(sk[2], .5, .25), dark: GM.mat(0x121316, .55, .4), rubber: GM.mat(0x0d0e10, .9, 0), acc: GM.mat(accCol.getHex(), .45, .2), glowAcc: GM.glowMat(accCol.getHex()) };
  const spec = GUNS[key](K, M);
  const sightM = GM.mat(0x151619, .5, .35), glow = spec.glow ? GM.glowMat(new THREE.Color(spec.glow).getHex()) : null;
  if (spec.glow) M.glowAcc = glow;
  magModel(K, spec.mag, d.mag.length > 1 ? (cfg.mag || 0) : 0, M, M.glowAcc);
  let sy = spec.sy, rearU = spec.iron ? spec.iron[1] : spec.rail[1];
  const useOptic = opticKey && opticKey !== 'iron';
  if (useOptic) { const o = opticModel(K, opticKey, spec.rail, M); sy = o.sy; rearU = o.u - .04; }
  else if (spec.iron) { ironRear(K, spec.iron[0], spec.iron[1], sy, sightM, glow); ironFront(K, spec.iron[2], spec.iron[3], sy, sightM, glow); }
  // barrel stabilizer
  let muz = spec.muzzle;
  if (d.barrel && cfg.barrel) { const r = .017, l = .055; K.cyl(r, l, muz, spec.bv, M.dark, 0, null, 8); K.ring(r + .001, .003, muz + .01, spec.bv, rarMat(cfg.barrel)); K.slots(muz + .02, 2, .016, spec.bv, .008, .008, r, M.metal); muz += l; }
  // laser sight
  let laserAt = null;
  if (d.laser && cfg.laser && spec.laser) { const [lu, lv] = spec.laser; K.box(.024, .022, .05, lu, lv - .012, M.dark); K.box(.026, .004, .02, lu - .006, lv - .004, rarMat(cfg.laser)); K.cyl(.004, .004, lu + .025, lv - .016, GM.glowMat(0xff2020)); laserAt = [lu + .03, lv - .016]; }
  // stock band
  if (d.stock && cfg.stock && spec.stock) { const [su, sv] = spec.stock; K.box(.05, .03, .016, su + .02, sv + .02, rarMat(cfg.stock)); }
  // shotgun bolt
  if (d.bolt && cfg.bolt) K.box(.006, .02, .05, .02, .004, rarMat(cfg.bolt), .032);
  // hop-up chip
  if (cfg.hop) K.box(.004, .012, .022, -.06, .0, rarMat(4), .03);
  const out = mergeByMaterial(g);
  return { g: out, sy, rearU, muzzleU: muz, bv: spec.bv, frontU: spec.iron ? spec.iron[3] : .3, spec, laserAt };
}
// merge every mesh that shares a material into one draw call
function mergeByMaterial(g) {
  g.updateMatrixWorld(true);
  const buckets = new Map();
  g.traverse(o => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    (buckets.get(o.material) || buckets.set(o.material, []).get(o.material)).push(geo);
    o.geometry.dispose();
  });
  const out = new THREE.Group();
  buckets.forEach((geos, m) => {
    let n = 0; geos.forEach(x => n += x.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o3 = 0, o2 = 0;
    geos.forEach(x => { pos.set(x.attributes.position.array, o3); nor.set(x.attributes.normal.array, o3); uv.set(x.attributes.uv.array, o2); o3 += x.attributes.position.count * 3; o2 += x.attributes.position.count * 2; x.dispose(); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = false; mesh.receiveShadow = false; if (m.transparent) mesh.renderOrder = 2; out.add(mesh);
  });
  return out;
}

// ================= DUMMY RIG =================
const RIG = (() => {
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
  return {
    pelvis: cap(.12, .14), abdomen: cap(.115, .1), chest: cap(.15, .12), shoulder: new THREE.SphereGeometry(.075, 14, 10),
    upper: cap(.052, .2), fore: cap(.046, .18), hand: new THREE.SphereGeometry(.044, 10, 8), thigh: cap(.072, .28), shin: cap(.06, .3),
    foot: new THREE.BoxGeometry(.11, .07, .22), knee: new THREE.SphereGeometry(.062, 10, 8), neck: new THREE.CylinderGeometry(.05, .06, .09, 12),
    head: new THREE.SphereGeometry(.13, 24, 18), visor: new THREE.CylinderGeometry(.128, .128, .07, 24, 1, true, -1.15, 2.3),
    plate: new THREE.BoxGeometry(.3, .26, .06), belt: new THREE.CylinderGeometry(.135, .135, .05, 20), ear: new THREE.CylinderGeometry(.035, .035, .03, 12),
    target: new THREE.CircleGeometry(.07, 24), targetRing: new THREE.RingGeometry(.035, .05, 24)
  };
})();
const rigDark = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: .55, metalness: .35 });
const rigVisor = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: .1, metalness: .8, emissive: 0x220606, side: THREE.DoubleSide });
const rigWhite = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: .6 });
const rigRed = new THREE.MeshBasicMaterial({ color: 0xe0393a });
function buildRig(mat) {
  const root = new THREE.Group();
  const M = (geo, m, x, y, z, p) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (p || root).add(o); return o; };
  const grp = (p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };
  const hips = grp(root, 0, .95, 0);
  const pel = M(RIG.pelvis, mat, 0, 0, 0, hips); pel.rotation.z = Math.PI / 2; pel.scale.set(1, 1, .85);
  M(RIG.belt, rigDark, 0, .07, 0, hips).scale.set(1.12, 1, .82);
  const torso = grp(hips, 0, .08, 0);
  M(RIG.abdomen, mat, 0, .1, 0, torso).scale.set(1, 1, .8);
  const ch = M(RIG.chest, mat, 0, .32, 0, torso); ch.scale.set(1.35, 1, .8);
  M(RIG.plate, rigDark, 0, .33, .095, torso);
  M(RIG.target, rigWhite, 0, .34, .127, torso); M(RIG.targetRing, rigRed, 0, .34, .128, torso);
  M(RIG.neck, rigDark, 0, .5, 0, torso);
  const head = grp(torso, 0, .62, 0);
  M(RIG.head, mat, 0, 0, 0, head).scale.set(.95, 1.06, 1);
  const vz = M(RIG.visor, rigVisor, 0, .01, 0, head); vz.scale.set(1.04, 1, 1.05);
  M(RIG.ear, rigDark, .125, 0, 0, head).rotation.z = Math.PI / 2; M(RIG.ear, rigDark, -.125, 0, 0, head).rotation.z = Math.PI / 2;
  const arms = [-1, 1].map(s => {
    const sh = grp(torso, s * .25, .43, 0); M(RIG.shoulder, rigDark, 0, 0, 0, sh);
    M(RIG.upper, mat, 0, -.15, 0, sh); const el = grp(sh, 0, -.29, 0); M(RIG.knee, rigDark, 0, 0, 0, el).scale.setScalar(.75);
    M(RIG.fore, mat, 0, -.13, 0, el); M(RIG.hand, rigDark, 0, -.26, 0, el);
    sh.rotation.set(-.25, 0, s * .12); el.rotation.x = -.7; return { sh, el };
  });
  const legs = [-1, 1].map(s => {
    const hp = grp(hips, s * .095, -.05, 0); M(RIG.thigh, mat, 0, -.2, 0, hp);
    const kn = grp(hp, 0, -.42, 0); M(RIG.knee, rigDark, 0, 0, .02, kn); M(RIG.shin, rigDark, 0, -.2, 0, kn);
    const ft = M(RIG.foot, rigDark, 0, -.43, .04, kn); return { hp, kn, ft };
  });
  return { root, hips, torso, head, arms, legs, phase: Math.random() * 6 };
}
// pose: c = crouch 0..1, vx = lateral speed (local), air = airborne
function poseRig(R, c, vx, dt, air) {
  const spd = Math.abs(vx); R.phase += dt * (3 + spd * 2.2) * (spd > .3 ? 1 : 0);
  const sw = spd > .3 ? Math.sin(R.phase * 2) : 0, amp = Math.min(1, spd / 4);
  const bend = c * 1.25 + (air ? .5 : 0);
  R.hips.position.y = .95 - c * .33 - (air ? .05 : 0) + Math.abs(sw) * .02 * amp;
  R.torso.rotation.x = c * .35;
  R.legs.forEach((L, i) => {
    const s = i ? 1 : -1;
    L.hp.rotation.x = -bend + (air ? -.2 * s : 0);
    L.kn.rotation.x = bend * 1.6;
    L.hp.rotation.z = s * .05 + sw * .32 * amp * s * Math.sign(vx || 1) * .5 + (sw * s > 0 ? .1 * amp : 0);
    L.ft.rotation.x = -bend * .35;
  });
  if (R.aim) R.arms.forEach((A, i) => { const s = i ? 1 : -1; A.sh.rotation.set(-1.32 - c * .1, 0, s * -.32 + (i ? 0 : .1)); A.el.rotation.x = i ? -.25 : -.5; });
  else R.arms.forEach((A, i) => { const s = i ? 1 : -1; A.sh.rotation.x = -.25 - c * .2 + sw * .08 * s * amp; A.sh.rotation.z = s * (.12 + (air ? .4 : 0)); });
  return R.hips.position.y;
}
// ================= FX =================
const FX = { nums: [], marks: [], toast: null };
const tracerMax = 400, trPos = new Float32Array(tracerMax * 6), trCol = new Float32Array(tracerMax * 6);
const trGeo = new THREE.BufferGeometry();
trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3));
const tracers = new THREE.LineSegments(trGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
tracers.frustumCulled = false; scene.add(tracers);
const puffTex = canvasTex(64, 64, (c, w) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(.4, 'rgba(230,200,160,.5)'); g.addColorStop(1, 'rgba(200,170,130,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
const flashTex = canvasTex(128, 128, (c, w) => { c.translate(64, 64); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); const g = c.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(1, 'rgba(255,150,40,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -7); c.lineTo(62, 0); c.lineTo(0, 7); c.fill(); } const r = c.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = r; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); });
const puffs = [];
for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); puffs.push({ s, t: 0 }); }
let puffI = 0;
function puff(p, size, col) { const o = puffs[puffI++ % puffs.length]; o.s.position.copy(p); o.s.scale.setScalar(size); o.s.material.color.set(col || 0xffffff); o.s.material.opacity = 1; o.s.visible = true; o.t = 0; o.size = size; }
function updFx(dt) {
  puffs.forEach(o => { if (!o.s.visible) return; o.t += dt; o.s.scale.setScalar(o.size * (1 + o.t * 3)); o.s.material.opacity = Math.max(0, 1 - o.t / 0.45); if (o.t > 0.45) o.s.visible = false; });
  FX.nums.forEach(n => n.t += dt); FX.nums = FX.nums.filter(n => n.t < 1.1);
  FX.marks.forEach(m => m.t += dt); FX.marks = FX.marks.filter(m => m.t < 0.22);
}
function addNum(tgt, pos, val, col, head) {
  if (!S.dmgNums) return;
  if (S.stackNums) { const n = FX.nums.find(n => n.tgt === tgt && n.t < 0.9); if (n) { n.val += val; n.t = 0; n.pos.copy(pos); n.col = col; n.head = n.head || head; n.bump = 1; return; } }
  FX.nums.push({ tgt, pos: pos.clone(), val, col, head, t: 0, bump: 1, ox: rand(-14, 14) });
}
function mark(col, head, kill) { if (S.hitmarkers) FX.marks.push({ t: 0, col, head, kill }); }
function toast(txt, col) { const el = $('toast'); el.textContent = txt; el.style.color = col || ''; el.style.opacity = 1; clearTimeout(FX.toast); FX.toast = setTimeout(() => el.style.opacity = 0, 900); }

// ================= TARGETS =================
let TARGETS = [], COLLIDERS = [];
const DRILLROOT = new THREE.Group(); scene.add(DRILLROOT);
function segSphere(p0, d, c, r) {
  const mx = p0.x - c.x, my = p0.y - c.y, mz = p0.z - c.z;
  const a = d.x * d.x + d.y * d.y + d.z * d.z, b = mx * d.x + my * d.y + mz * d.z, cc = mx * mx + my * my + mz * mz - r * r;
  if (cc < 0) return 0; const disc = b * b - a * cc; if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a; return t >= 0 && t <= 1 ? t : null;
}
function segBox(p0, d, mn, mx) {
  let t0 = 0, t1 = 1;
  for (const ax of ['x', 'y', 'z']) {
    if (Math.abs(d[ax]) < 1e-9) { if (p0[ax] < mn[ax] || p0[ax] > mx[ax]) return null; continue; }
    let a = (mn[ax] - p0[ax]) / d[ax], b = (mx[ax] - p0[ax]) / d[ax]; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return null;
  }
  return t0;
}
const _mn = new V3(), _mx = new V3(), _c = new V3();

const dumGeo = {
  leg: new THREE.BoxGeometry(.17, .9, .19), pelvis: new THREE.BoxGeometry(.42, .16, .25), torso: new THREE.BoxGeometry(.5, .52, .29),
  plate: new THREE.BoxGeometry(.38, .3, .05), arm: new THREE.BoxGeometry(.12, .52, .14), neck: new THREE.CylinderGeometry(.06, .07, .1, 10),
  head: new THREE.SphereGeometry(.14, 22, 16), visor: new THREE.BoxGeometry(.21, .055, .07), base: new THREE.CylinderGeometry(.32, .36, .05, 20)
};
const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: .5, metalness: .3 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: .15, metalness: .6, emissive: 0x3a0909 });
function makeDummy(x, z, opt) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xe3823a, roughness: .5, metalness: .08, emissive: 0x000000 });
  const g = new THREE.Group(), rig = buildRig(mat), body = rig.root; g.add(body);
  DRILLROOT.add(g);
  const sh = opt && opt.shield != null ? opt.shield : S.dummyShield;
  const d = {
    kind: 'dummy', g, body, rig, mat, hipsY: .95, flashCol: new THREE.Color(1, 1, 1), pos: new V3(x, 0, z), home: new V3(x, 0, z), y: 0, vy: 0, vx: 0, vz: 0, crouch: 0, crouchT: rand(1, 3), wantCrouch: 0,
    maxSh: sh, sh, hp: 100, alive: true, downT: 0, flash: 0, first: null, ai: (opt && opt.ai) || { type: 'static' }, dir: Math.random() < .5 ? -1 : 1, dirT: rand(.3, .8), lastHit: -9,
    respawn: opt && opt.respawn != null ? opt.respawn : 1.1, onRespawn: opt && opt.onRespawn, hidden: false, dmgTaken: 0,
    test(p0, d3) {
      if (!this.alive || this.hidden) return null;
      const px = this.pos.x, py = this.y + this.pos.y, pz = this.pos.z, hy = this.hipsY;
      const headY = hy + .08 + .62 * Math.cos(this.crouch * .35);
      const ht = segSphere(p0, d3, _c.set(px, py + headY, pz), .145);
      let best = ht != null ? { t: ht, part: 'head' } : null;
      const tt = segBox(p0, d3, _mn.set(px - .37, py + hy - .12, pz - .17), _mx.set(px + .37, py + headY - .12, pz + .17));
      if (tt != null && (!best || tt < best.t - .002)) best = { t: tt, part: 'body' };
      const lt = segBox(p0, d3, _mn.set(px - .2, py, pz - .13), _mx.set(px + .2, py + hy - .12, pz + .13));
      if (lt != null && (!best || lt < best.t - .002)) best = { t: lt, part: 'leg' };
      return best;
    },
    hit(part, point, w) {
      if (!this.alive) return;
      const raw = Math.round(w.dmg * (part === 'head' ? w.head : part === 'leg' ? w.leg : 1));
      const s0 = this.sh, toS = Math.min(this.sh, raw); this.sh -= toS;
      const toH = Math.min(this.hp, raw - toS); this.hp -= toH;
      const dealt = toS + toH, col = toS > 0 ? shieldCol(this.maxSh) : '#ffffff';
      if (this.first === null) this.first = RUN ? RUN.el : 0;
      this.flash = 1; this.flashCol.set(toS > 0 ? shieldCol(this.maxSh) : '#ffffff'); this.lastHit = RUN ? RUN.el : 0; this.dmgTaken += dealt;
      addNum(this, point, dealt, col, part === 'head');
      SND.hit(part === 'head' ? 'head' : toS > 0 ? 'shield' : 'body');
      if (s0 > 0 && this.sh <= 0) { SND.brk(); const cc = new THREE.Color(shieldCol(this.maxSh)).getHex(); for (let i = 0; i < 4; i++) puff(new V3(this.pos.x + rand(-.3, .3), this.pos.y + this.y + this.hipsY + rand(.1, .6), this.pos.z + rand(-.1, .2)), .45, cc); }
      const killed = this.hp <= 0;
      mark(killed ? '#e0393a' : col, part === 'head', killed);
      if (RUN) { RUN.st.dmg += dealt; if (part === 'head') RUN.st.heads++; RUN.dps.push([RUN.el, dealt]); }
      if (killed) {
        this.alive = false; this.downT = 0; SND.kill();
        if (RUN) { RUN.st.kills++; RUN.st.ttk.push(RUN.el - this.first); }
        RUN && RUN.def.onKill && RUN.def.onKill(RUN, this);
      }
    },
    reset() { this.sh = this.maxSh; this.hp = 100; this.alive = true; this.first = null; this.downT = 0; this.g.rotation.set(0, 0, 0); this.g.visible = true; this.y = 0; this.vy = 0; },
    update(dt) {
      if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 9); this.mat.emissive.copy(this.flashCol).multiplyScalar(this.flash * .8); }
      else if (THREAT && this.alive) this.mat.emissive.setRGB(.85, .06, .04);
      else if (this.mat.emissive.r > 0) this.mat.emissive.setRGB(0, 0, 0);
      if (!this.alive) {
        this.downT += dt; const k = Math.min(1, this.downT / .35);
        this.body.rotation.x = -k * 1.45; this.body.position.y = -k * .12; this._dt = 0;
        if (this.downT > this.respawn) { this.body.rotation.x = 0; this.body.position.y = 0; this.reset(); this.onRespawn && this.onRespawn(this); }
        this.sync(); return;
      }
      this._dt = dt; aiStep(this, dt); this.sync();
    },
    sync() {
      this.hipsY = poseRig(this.rig, this.crouch, Math.hypot(this.vx, this.vz || 0) * Math.sign(this.vx || 1), this._dt || 0, this.y > .02);
      this.g.position.set(this.pos.x, this.pos.y + this.y, this.pos.z);
      this.g.rotation.y = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
      this.g.visible = !this.hidden;
    },
    remove() { DRILLROOT.remove(this.g); this.mat.dispose(); }
  };
  if (opt && opt.armed) armDummy(d, opt.armed);
  d.sync(); TARGETS.push(d); return d;
}
function armDummy(d, key) {
  const info = buildGunModel(key, { optic: 'iron', mag: 2, barrel: 0 }), w = WEAPONS[key];
  const gg = new THREE.Group(); gg.add(info.g); info.g.rotation.y = Math.PI; gg.position.set(-.1, .34, .2);
  info.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  d.rig.torso.add(gg); d.rig.aim = true; d.gun = gg;
  const muz = new THREE.Object3D(); muz.position.set(0, info.bv, info.muzzleU); info.g.add(muz);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); fl.scale.setScalar(.35); fl.visible = false; muz.add(fl);
  Object.assign(d, { wkey: key, w, muz, fl, magSize: w.mag[Math.min(2, w.mag.length - 1)], seeT: 0, cool: rand(.2, .5), rlT: 0, burst: 0, flT: 0, healT: 0, lastShot: -9 });
  d.ammo = d.magSize;
}
function aiStep(d, dt) {
  const a = d.ai, sm = S.dummySpeed;
  if (a.type === 'static') return;
  if (a.type === 'strafe' || a.type === 'cqb' || a.type === 'runner') {
    d.dirT -= dt;
    if (d.dirT <= 0) {
      const r = Math.random();
      d.dir = r < (a.stopP || .08) ? 0 : (d.dir === 0 ? (Math.random() < .5 ? -1 : 1) : (r < .82 ? -d.dir : d.dir));
      const [tn, tx] = strafeTimes(a.tmin, a.tmax); d.dirT = rand(tn, tx) / Math.sqrt(sm);
      if (a.type === 'cqb') d.zdir = Math.random() < .5 ? -1 : Math.random() < .5 ? 1 : 0;
    }
    const sp = a.speed * sm * (a.type === 'runner' || S.botStrafe ? 1 : 0);
    d.vx = lerp(d.vx, d.dir * sp, Math.min(1, dt * (a.accel || 12)));
    d.pos.x += d.vx * dt;
    if (d.pos.x < d.home.x - a.range) { d.pos.x = d.home.x - a.range; d.dir = 1; }
    if (d.pos.x > d.home.x + a.range) { d.pos.x = d.home.x + a.range; d.dir = -1; }
    if (a.type === 'cqb') {
      d.vz = lerp(d.vz, (d.zdir || 0) * sp * .5, Math.min(1, dt * 8)); d.pos.z += d.vz * dt;
      d.pos.z = clamp(d.pos.z, d.home.z - 3, d.home.z + 3);
    }
    if (a.crouchP) { d.crouchT -= dt; if (d.crouchT <= 0) { d.wantCrouch = d.wantCrouch ? 0 : (Math.random() < a.crouchP * S.botCrouch / .3 ? 1 : 0); d.crouchT = d.wantCrouch ? rand(.15, .45) : rand(.4, 2.2); } }
    d.crouch = lerp(d.crouch, d.wantCrouch, Math.min(1, dt * 16));
    if (a.jumpP && S.botJump && d.y <= 0 && Math.random() < a.jumpP * dt) d.vy = 5;
    if (d.y > 0 || d.vy > 0) { d.vy -= 16 * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
  }
  if (a.type === 'peek') a.step(d, dt);
  if (a.type === 'duel') duelStep(d, dt);
}
// strafe timing by the Bot strafe setting: 0 off, 1 wide, 2 ADAD, 3 jitter
function strafeTimes(tmin, tmax) { const st = S.botStrafe; return st === 1 ? [tmin * 2.2, tmax * 2] : st === 3 ? [tmin * .45, tmax * .5] : [tmin, tmax]; }
function pushOut(p, r, h) { // keep a point (feet) outside wall boxes
  for (const c of COLLIDERS) {
    if (p.y > c.mx.y || p.y + h < c.mn.y) continue;
    const x0 = c.mn.x - r, x1 = c.mx.x + r, z0 = c.mn.z - r, z1 = c.mx.z + r;
    if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
    const dx = Math.min(p.x - x0, x1 - p.x), dz = Math.min(p.z - z0, z1 - p.z);
    if (dx < dz) p.x = p.x - x0 < x1 - p.x ? x0 : x1; else p.z = p.z - z0 < z1 - p.z ? z0 : z1;
  }
}
const _los = new V3(), _lo = new V3();
function losClear(a, b) { _los.copy(b).sub(a); for (const c of COLLIDERS) { const t = segBox(a, _los, c.mn, c.mx); if (t != null && t < .98) return false; } return true; }
const EFF = { 'Assault rifle': 26, SMG: 13, LMG: 26, Marksman: 45, Pistol: 13, Sniper: 70, Shotgun: 7 };
const PREF = { 'Assault rifle': 15, SMG: 9, LMG: 16, Marksman: 24, Pistol: 10, Sniper: 26, Shotgun: 6 };
function duelStep(d, dt) {
  const R = RUN, w = d.w, sm = S.dummySpeed, a = d.ai;
  if (!R || R.phase !== 'fight') { d.vx = lerp(d.vx, 0, Math.min(1, dt * 8)); d.vz = lerp(d.vz || 0, 0, Math.min(1, dt * 8)); return; }
  const cam = camera.position, dx = cam.x - d.pos.x, dz = cam.z - d.pos.z, dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist, fz = dz / dist, sx = -fz, sz = fx; // forward toward player, strafe axis
  // movement: hold preferred range, ADAD across it
  d.dirT -= dt;
  if (d.dirT <= 0) { const [tn, tx] = strafeTimes(.22, .75); d.dir = S.botStrafe ? (Math.random() < .12 ? 0 : d.dir === 0 ? pick([-1, 1]) : (Math.random() < .8 ? -d.dir : d.dir)) : 0; d.dirT = rand(tn, tx) / Math.sqrt(sm); }
  const pref = d.rlT > 0 ? PREF[w.cls] + 6 : PREF[w.cls], fwd = Math.abs(dist - pref) > 2 ? Math.sign(dist - pref) : 0;
  const sp = 4.4 * sm;
  const tvx = (sx * d.dir * (S.botStrafe ? 1 : 0) + fx * fwd * .7) * sp, tvz = (sz * d.dir * (S.botStrafe ? 1 : 0) + fz * fwd * .7) * sp;
  d.vx = lerp(d.vx, tvx, Math.min(1, dt * 12)); d.vz = lerp(d.vz || 0, tvz, Math.min(1, dt * 12));
  d.pos.x += d.vx * dt; d.pos.z += d.vz * dt;
  d.pos.x = clamp(d.pos.x, -11, 11); d.pos.z = clamp(d.pos.z, -31, -3); pushOut(d.pos, .35, 1.7);
  if (S.botCrouch) { d.crouchT -= dt; if (d.crouchT <= 0) { d.wantCrouch = d.wantCrouch ? 0 : (Math.random() < S.botCrouch ? 1 : 0); d.crouchT = d.wantCrouch ? rand(.15, .4) : rand(.4, 1.8); } } else d.wantCrouch = 0;
  d.crouch = lerp(d.crouch, d.wantCrouch, Math.min(1, dt * 16));
  if (S.botJump && d.y <= 0 && d.dir && Math.random() < .25 * dt) d.vy = 5;
  if (d.y > 0 || d.vy > 0) { d.vy -= 16 * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
  // heal: pop cells when left alone
  if (S.botHeal && d.sh < d.maxSh && R.el - d.lastHit > 4 && R.el - d.lastShot > 1.2) { d.healT += dt; if (d.healT > 1.5) { d.healT = 0; d.sh = Math.min(d.maxSh, d.sh + 25); SND.pop(); } } else d.healT = 0;
  // shooting
  d.flT = Math.max(0, d.flT - dt); d.fl.visible = d.flT > 0;
  if (d.rlT > 0) { d.rlT -= dt; if (d.rlT <= 0) d.ammo = d.magSize; return; }
  _lo.set(d.pos.x, d.pos.y + d.y + d.hipsY + .55, d.pos.z);
  const see = losClear(_lo, cam);
  d.seeT = see ? d.seeT + dt : Math.max(0, d.seeT - dt * 2);
  d.cool -= dt;
  if (!see || d.seeT < S.botReact / 1000 || d.cool > 0) return;
  if (d.ammo <= 0) { d.rlT = w.rl[0]; return; }
  botFire(d, dist);
  const rpm = w.rpm * (w.spin ? .8 : 1);
  if (w.mode === 'burst') { d.burst = (d.burst || 0) + 1; if (d.burst >= w.burst) { d.burst = 0; d.cool = w.bdelay; } else d.cool = 60 / rpm; }
  else d.cool = 60 / rpm * (w.mode === 'semi' ? rand(1.1, 1.6) : 1);
  // short pauses between sprays so it feels human
  if (w.mode === 'auto' && Math.random() < .04) d.cool += rand(.15, .4);
}
const _bm = new V3(), _bt = new V3(), _side = new V3();
const BTR = [];
function botFire(d, dist) {
  const w = d.w, R = RUN; d.ammo--; d.lastShot = R.el; d.flT = .05; d.fl.material.rotation = Math.random() * 6;
  d.muz.updateWorldMatrix(true, false); _bm.setFromMatrixPosition(d.muz.matrixWorld);
  const eff = EFF[w.cls] || 20, rangeK = clamp(1.15 - Math.max(0, dist - eff) / eff * .7, .25, 1.1);
  const move = 1 - Math.min(.45, pSpeed() / 5 * .4) - (P.ground ? 0 : .15);
  const p = clamp(S.botAcc / 100 * rangeK * move, .02, .97);
  const pel = w.pel || 1; let total = 0, head = false;
  for (let i = 0; i < pel; i++) {
    const hit = Math.random() < p * (pel > 1 ? .9 : 1);
    if (hit) { const hd = Math.random() < S.botAcc / 100 * .22; total += w.dmg * (hd ? w.head : 1); head = head || hd; }
    if (i < 3) {
      _bt.copy(camera.position); _bt.y -= hit ? rand(.15, .5) : rand(-.3, .6);
      if (!hit) { _side.set(-(camera.position.z - _bm.z), 0, camera.position.x - _bm.x).normalize(); _bt.addScaledVector(_side, rand(.5, 1.4) * pick([-1, 1])); }
      BTR.push({ a: _bm.clone(), b: _bt.clone(), t: 0, dur: Math.max(.03, _bm.distanceTo(_bt) / Math.max(200, w.vel || 400)), col: trCol0(w.am) });
    }
  }
  SND.botShot(w, dist);
  if (total > 0) playerHit(Math.round(total), d, head);
}
function updBotTracers(dt) {
  for (let i = BTR.length - 1; i >= 0; i--) {
    const t = BTR[i]; t.t += dt; const k = t.t / t.dur;
    if (k > 1.15) { BTR.splice(i, 1); continue; }
    _ba.copy(t.a).lerp(t.b, clamp(k - .25, 0, 1)); _bp.copy(t.a).lerp(t.b, clamp(k, 0, 1));
    if (S.tracers) pushTracer(_ba, _bp, t.col, 1.4);
  }
}
// ---- player health (duel)
function playerHit(dmg, from, head) {
  const pl = RUN && RUN.pl; if (!pl || pl.hp <= 0) return;
  const toS = Math.min(pl.sh, dmg); pl.sh -= toS; const toH = Math.min(pl.hp, dmg - toS); pl.hp -= toH;
  pl.taken += toS + toH; RUN.taken = (RUN.taken || 0) + toS + toH;
  pl.hurt = Math.min(1, pl.hurt + .35 + (toH > 0 ? .25 : 0)); pl.dirs.push({ x: from.pos.x, z: from.pos.z, t: 0 });
  SND.hurt(toS > 0, head);
  if (toS > 0 && pl.sh <= 0) SND.brk();
  if (pl.hp <= 0) RUN.def.onPlayerDown && RUN.def.onPlayerDown(RUN);
}

const ballGeo = new THREE.SphereGeometry(1, 28, 20);
function makeBall(pos, r, opt) {
  const m = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: (opt && opt.color) || 0xff3b3b, roughness: .25, metalness: .05, emissive: (opt && opt.color) || 0xff3b3b, emissiveIntensity: .25 }));
  m.position.copy(pos); m.scale.setScalar(0.001); m.castShadow = true; DRILLROOT.add(m);
  const b = {
    kind: 'ball', mesh: m, pos: m.position, r, born: RUN ? RUN.el : 0, age: 0, alive: true, vel: new V3(), data: opt || {},
    test(p0, d3) { return this.alive ? (t => t == null ? null : { t, part: 'body' })(segSphere(p0, d3, this.pos, this.r)) : null; },
    hit(part, point, w) { if (!this.alive) return; RUN && RUN.def.onHit && RUN.def.onHit(RUN, this, point); },
    update(dt) { this.age += dt; const s = this.r * Math.min(1, this.age * 14); this.mesh.scale.setScalar(Math.max(.001, s)); },
    remove() { this.alive = false; DRILLROOT.remove(this.mesh); this.mesh.material.dispose(); TARGETS = TARGETS.filter(t => t !== this); }
  };
  TARGETS.push(b); return b;
}
function makeWall(x, y, z, w, h, d, col) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col || 0x5c6168, roughness: .8 }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; DRILLROOT.add(m);
  COLLIDERS.push({ mn: new V3(x - w / 2, y - h / 2, z - d / 2), mx: new V3(x + w / 2, y + h / 2, z + d / 2) });
  return m;
}
function clearDrill() {
  TARGETS.forEach(t => t.remove && t.kind === 'dummy' && t.remove());
  TARGETS.forEach(t => t.kind === 'ball' && t.mesh && DRILLROOT.remove(t.mesh));
  TARGETS = []; COLLIDERS = []; BULLETS.length = 0; if (typeof BTR !== 'undefined') BTR.length = 0;
  while (DRILLROOT.children.length) { const c = DRILLROOT.children.pop(); c.traverse && c.traverse(o => { if (o.material && o.material.dispose && o.material !== darkMat && o.material !== visorMat) o.material.dispose(); }); }
  FX.nums = []; FX.marks = [];
}

// ================= WEAPONS =================
const WS = { slot: 0, slots: [], adsT: 0, punchP: 0, punchY: 0, recov: 0, swapT: 0, swapDur: .45, zi: 0, flash: 0, kick: 0, last: -9, clickT: 0, spin: 0, charge: 0, sway: 0 };
function mkSlot(cfg) {
  const def = WEAPONS[cfg.w]; cfg = normSlot(cfg); const mi = def.mag.length > 1 ? cfg.mag : 0;
  const magSize = def.mag[Math.min(mi, def.mag.length - 1)];
  return { cfg, def, ammo: magSize, magSize, reloadT: 0, reloadDur: 0, cool: 0, burst: 0, burstT: 0, idx: 0, over: 0, opt: OPTICS[cfg.optic] || OPTICS.iron };
}
function equip(override) {
  WS.slots = override ? [mkSlot({ w: override, optic: 'iron' })] : LO.map(mkSlot);
  WS.slot = 0; WS.adsT = 0; WS.recov = 0; WS.zi = 0; WS.swapT = 0; WS.spin = 0; WS.charge = 0; IN.adsToggle = false;
  buildViewmodel();
}
const cur = () => WS.slots[WS.slot];
const stockLv = s => s.def.stock ? s.cfg.stock : 0;
function swapTo(i) {
  if (i === WS.slot || i >= WS.slots.length) return;
  const s = cur(); s.reloadT = 0; if (s.burst || s.cool > 5) s.cool = .2; s.burst = 0;
  WS.slot = i; const n = cur(); WS.swapDur = .45 * (n.def.stock === 1 ? STOCK_SWAP[stockLv(n)] : 1); WS.swapT = WS.swapDur;
  WS.zi = 0; WS.recov = 0; WS.spin = 0; WS.charge = 0; buildViewmodel(); SND.reload();
}
function onWheel(dir) {
  if (!RUN || RUN.state !== 'run') return;
  const s = cur();
  if (WS.adsT > .5 && s.opt.z.length > 1) { WS.zi = (WS.zi + 1) % s.opt.z.length; SND.ui(); return; }
  if (WS.slots.length > 1) swapTo((WS.slot + 1) % WS.slots.length);
}
function startReload(s) {
  if (s.reloadT > 0 || s.def.inf || (s.ammo >= s.magSize && !S.infAmmo)) return;
  const lv = s.def.mag.length > 1 ? s.cfg.mag : 0;
  // Boosted Loader: reloading with 1-3 rounds left overloads the next magazine
  s.over = s.cfg.hop === 'boost' && s.ammo > 0 && s.ammo <= Math.max(2, Math.round(s.magSize * .3)) ? Math.round(s.magSize * .5) : 0;
  s.reloadDur = (s.ammo > 0 ? s.def.rl[0] : s.def.rl[1]) * MAG_RL[lv] * (s.over ? .8 : 1); s.reloadT = s.reloadDur; if (s.burst || s.cool > 5) s.cool = 0; s.burst = 0; SND.reload();
}
function onKey(code) {
  if (!RUN) return;
  if (code === 'KeyT') { restartDrill(); return; }
  if (RUN.state !== 'run') return;
  if (code === 'KeyR') startReload(cur());
  if (code === 'Digit1') swapTo(0);
  if (code === 'Digit2') swapTo(1);
}
const curZoom = s => s.opt.z[Math.min(WS.zi, s.opt.z.length - 1)];
function fovs() {
  const s = cur(), hip = vfovFromApex(S.fov), z = curZoom(s);
  const ads = 2 * Math.atan(Math.tan(hip * D2R / 2) / z) * R2D;
  return { hip, ads, z };
}
function spreadDeg(s) {
  const d = s.def; if (d.hitscan) return 0;
  const st = d.stock === 1 ? STOCK_HIP[stockLv(s)] : 1, la = d.laser ? LASER[s.cfg.laser] : 1;
  const hip = d.hip * st * la, ads = d.adsSpread || (d.cls === 'Sniper' || d.cls === 'Marksman' ? 0.05 : 0.02);
  let v = lerp(hip, ads, WS.adsT);
  v += (1 - WS.adsT * .7) * Math.min(1, pSpeed() / 5) * .7 + (P.ground ? 0 : 1.8);
  return v * (1 - P.crouch * .15);
}
// effective fire rate including shotgun bolts and Devotion spin-up
function rpmOf(s) {
  const d = s.def; let r = d.rpm * (d.bolt ? BOLT[s.cfg.bolt] : 1);
  if (d.spin) r *= lerp(.45, 1, WS.spin);
  return r;
}
const BULLETS = [];
const _f = new V3(), _r = new V3(), _u = new V3(), _d = new V3(), _p1 = new V3(), _seg = new V3();
function fire(s) {
  const d = s.def;
  if (!d.inf && !S.infAmmo) s.ammo--;
  WS.last = RUN.el;
  camera.updateMatrixWorld();
  camera.getWorldDirection(_f);
  _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const pel = d.pel || 1, sp = spreadDeg(s) * D2R, mo = vmMuzzleWorld();
  for (let i = 0; i < pel; i++) {
    let ox = 0, oy = 0;
    if (pel > 1) {
      if (d.pelLine) { ox = ((i / (pel - 1)) - .5) * 2 * sp * 1.25; oy = rand(-.08, .08) * sp; }
      else if (i > 0) { const a = (i / (pel - 1)) * Math.PI * 2 + (d.pel === 11 ? 0 : rand(0, .3)), rr = sp * (i % 2 ? 1 : .55) * (d.pel === 11 ? 1 : rand(.6, 1)); ox = Math.cos(a) * rr; oy = Math.sin(a) * rr; }
    }
    else if (sp > 0) { const a = Math.random() * Math.PI * 2, rr = sp * Math.sqrt(Math.random()); ox = Math.cos(a) * rr; oy = Math.sin(a) * rr; }
    _d.copy(_f).addScaledVector(_r, Math.tan(ox)).addScaledVector(_u, Math.tan(oy)).normalize();
    RUN.st.shots += 1 / pel;
    if (d.hitscan) { hitscan(camera.position, _d, d); }
    else BULLETS.push({ p: camera.position.clone(), v: _d.clone().multiplyScalar(d.vel), life: 2.5, w: d, slot: s, pel, tr: S.tracers ? 1 : 0, o: mo.clone(), age: 0 });
  }
  // recoil
  const [rp, ry] = PAT[d.pat](s.idx);
  const bl = d.barrel ? BARREL[s.cfg.barrel] : 1;
  const m = bl * lerp(.75, 1, WS.adsT) * (1 - P.crouch * .12);
  const jp = (Math.random() - .5) * .05, jy = (Math.random() - .5) * .05;
  const kp = (rp * m + jp) * D2R, ky = (ry * m + jy) * D2R;
  P.pitch = clamp(P.pitch + kp, -89 * D2R, 89 * D2R); P.yaw -= ky;
  if (d.ret) WS.recov += kp * d.ret;
  WS.punchP += kp * .18; WS.punchY -= ky * .18;
  s.idx++;
  WS.kick = 1; WS.flash = d.hitscan ? 0 : 1;
  SND.shot(d);
  RUN.def.onShot && RUN.def.onShot(RUN, s);
}
function hitscan(o, dir, w) {
  _seg.copy(dir).multiplyScalar(1500);
  let best = null, bt = 1;
  for (const t of TARGETS) { const h = t.test(o, _seg); if (h && h.t < bt) { bt = h.t; best = [t, h]; } }
  for (const c of COLLIDERS) { const t = segBox(o, _seg, c.mn, c.mx); if (t != null && t < bt) { bt = t; best = null; } }
  if (best) registerHit(best[0], best[1].part, o.clone().addScaledVector(_seg, best[1].t), w, 1, null);
  else RUN.def.onMiss && RUN.def.onMiss(RUN);
}
// damage after hop-ups: returns a weapon-like object the target reads dmg/head/leg from
function dmgProfile(w, slot, t) {
  if (!slot || !slot.cfg.hop) return w;
  const h = slot.cfg.hop;
  if (h === 'hammer' && t && t.sh <= 0) return Object.assign({}, w, { dmg: w.dmg * 1.5 });
  if (h === 'skull') return Object.assign({}, w, { head: w.head + .35 });
  return w;
}
function registerHit(t, part, point, w, pel, slot) {
  RUN.st.hits += 1 / pel;
  t.hit(part, point, dmgProfile(w, slot, t));
}
const TRC = {}; // tracer colours per ammo type, computed once
const trCol0 = am => TRC[am] || (TRC[am] = new THREE.Color(AMMO[am] || '#ffcc88'));
const _bp = new V3(), _ba = new V3(), _prev = new V3();
let trN = 0;
function pushTracer(a, b, col, k) {
  if (trN >= tracerMax) return;
  trPos[trN * 6] = a.x; trPos[trN * 6 + 1] = a.y; trPos[trN * 6 + 2] = a.z; trPos[trN * 6 + 3] = b.x; trPos[trN * 6 + 4] = b.y; trPos[trN * 6 + 5] = b.z;
  trCol[trN * 6] = col.r * .3 * k; trCol[trN * 6 + 1] = col.g * .3 * k; trCol[trN * 6 + 2] = col.b * .3 * k; trCol[trN * 6 + 3] = col.r * 1.2 * k; trCol[trN * 6 + 4] = col.g * 1.1 * k; trCol[trN * 6 + 5] = col.b * k; trN++;
}
function updBullets(dt) {
  trN = 0;
  for (let i = BULLETS.length - 1; i >= 0; i--) {
    const b = BULLETS[i]; b.age += dt;
    const p0 = b.p; b.v.y -= 9.81 * dt;
    _seg.copy(b.v).multiplyScalar(dt);
    let best = null, bt = 1, world = false;
    for (const t of TARGETS) { const h = t.test(p0, _seg); if (h && h.t < bt) { bt = h.t; best = [t, h]; } }
    for (const c of COLLIDERS) { const t = segBox(p0, _seg, c.mn, c.mx); if (t != null && t < bt) { bt = t; best = null; world = true; } }
    if (p0.y + _seg.y < 0) { const t = p0.y / (p0.y - (p0.y + _seg.y)); if (t < bt) { bt = t; best = null; world = true; } }
    if (best) {
      const pt = _bp.copy(p0).addScaledVector(_seg, bt);
      registerHit(best[0], best[1].part, pt, b.w, b.pel, b.slot); BULLETS.splice(i, 1); continue;
    }
    if (world) { const pt = _bp.copy(p0).addScaledVector(_seg, bt); puff(pt, .35, 0xe8d6bc); RUN.def.onWorld && RUN.def.onWorld(RUN, pt); BULLETS.splice(i, 1); continue; }
    _prev.copy(p0); p0.add(_seg); b.life -= dt;
    if (b.life <= 0) { BULLETS.splice(i, 1); continue; }
    if (b.tr) {
      if (b.age < .05) _ba.copy(b.o).lerp(_prev, b.age / .05); else _ba.copy(_prev).addScaledVector(b.v, -.012);
      pushTracer(_ba, p0, trCol0(b.w.am), 1);
    }
  }
  updBotTracers(dt);
  trGeo.setDrawRange(0, trN * 2); trGeo.attributes.position.needsUpdate = true; trGeo.attributes.color.needsUpdate = true;
}

function updWeapon(dt, allowFire) {
  const s = cur(); if (!s) return;
  const d = s.def;
  s.cool -= dt;
  if (WS.swapT > 0) WS.swapT -= dt;
  if (s.reloadT > 0) { s.reloadT -= dt; if (s.reloadT <= 0) { s.reloadT = 0; s.ammo = s.magSize + (s.over || 0); s.over = 0; RUN.def.onReload && RUN.def.onReload(RUN); } }
  // ADS
  const st = d.stock === 1 ? STOCK_ADS[stockLv(s)] : d.stock === 2 ? SSTOCK_ADS[stockLv(s)] : 1;
  const want = adsHeld() && WS.swapT <= 0 ? 1 : 0;
  WS.adsT = clamp(WS.adsT + (want ? 1 : -1.4) * dt / (d.ads * st), 0, 1);
  if (IN.click) { WS.clickT = .14; IN.click = false; }
  WS.clickT -= dt;
  const rpm = rpmOf(s);
  if (RUN.el - WS.last > .22 + 60 / rpm) s.idx = 0;
  // Devotion spin-up / HAVOC charge (Turbocharger skips both)
  const turbo = s.cfg.hop === 'turbo', trig = allowFire && IN.L && s.ammo > 0 && s.reloadT <= 0 && WS.swapT <= 0;
  if (d.spin) WS.spin = trig ? Math.min(1, WS.spin + dt / (turbo ? d.spin * .35 : d.spin)) : Math.max(0, WS.spin - dt * 1.5);
  if (d.charge) WS.charge = trig ? WS.charge + dt : 0;
  const charged = !d.charge || turbo || WS.charge >= d.charge || RUN.el - WS.last < .15;
  if (allowFire && s.reloadT <= 0 && WS.swapT <= 0) {
    if (s.burst > 0) { s.burstT -= dt; if (s.burstT <= 0 && s.ammo > 0) { fire(s); s.burst--; s.burstT = 60 / rpm; if (!s.burst) s.cool = d.bdelay; } else if (s.ammo <= 0) s.burst = 0; }
    else {
      const wants = d.mode === 'auto' ? IN.L : WS.clickT > 0;
      if (wants && s.cool <= 0) {
        if (s.ammo > 0) {
          if (charged) {
            WS.clickT = 0;
            if (d.mode === 'burst') { fire(s); s.burst = d.burst - 1; s.burstT = 60 / rpm; s.cool = 99; }
            else { fire(s); s.cool = 60 / rpm; }
          }
        } else { WS.clickT = 0; SND.click(); startReload(s); }
      }
    }
    if (s.ammo <= 0 && s.burst <= 0 && !d.inf && s.cool <= .05) startReload(s);
  }
  // recoil recovery for semi weapons
  if (WS.recov > 0 && RUN.el - WS.last > .06) { const r = WS.recov * Math.min(1, dt * 10); WS.recov -= r; P.pitch -= r; }
  WS.punchP = lerp(WS.punchP, 0, Math.min(1, dt * 16)); WS.punchY = lerp(WS.punchY, 0, Math.min(1, dt * 16));
  WS.kick = Math.max(0, WS.kick - dt * 12); WS.flash = Math.max(0, WS.flash - dt * 22);
  // scope sway on snipers (reduced by sniper stock), only when zoomed 4x+
  WS.sway += dt;
  const f = fovs(), e = WS.adsT * WS.adsT * (3 - 2 * WS.adsT);
  const swayA = (d.stock === 2 && f.z >= 4 && e > .9) ? .045 * SSTOCK_SWAY[stockLv(s)] * D2R * (1 - P.crouch * .5) : 0;
  WS.swayP = Math.sin(WS.sway * 1.3) * swayA; WS.swayY = Math.sin(WS.sway * .9 + 1) * swayA * 1.4;
  // camera fov + sens scaling
  const vf = lerp(f.hip, f.ads, e);
  // while aiming, clip the stock/receiver right under the eye so the sight picture stays clean
  const nr = lerp(.02, s.opt.scope ? .02 : .085, e);
  if (Math.abs(camera.fov - vf) > .01 || Math.abs(camera.near - nr) > .001) { camera.fov = vf; camera.near = nr; camera.updateProjectionMatrix(); }
  const zr = Math.tan(f.ads * D2R / 2) / Math.tan(f.hip * D2R / 2);
  const om = S.perOptic ? (S.optic[zoomBucket(f.z)] || 1) : S.adsMult;
  aimScale = WS.adsT > .5 ? zr * om : 1;
  THREAT = !!(s.opt.threat && WS.adsT > .6);
  updViewmodel(dt);
}
let THREAT = false;

// ================= VIEWMODEL =================
const VM = new THREE.Group(); camera.add(VM);
const vmFill = new THREE.PointLight(0xfff4e8, 1.4, 2.5, 1.5); vmFill.position.set(.15, .25, .1); camera.add(vmFill);
const vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const vmLight = new THREE.PointLight(0xffb060, 0, 6, 2); camera.add(vmLight); vmLight.position.set(.2, -.1, -.8);
const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
laserBeam.geometry.rotateX(Math.PI / 2); laserBeam.geometry.translate(0, 0, -.5); laserBeam.scale.z = 18;
let vmMuz = new THREE.Object3D(), vmGun = null;
const GS = .5;
let vmInfo = null;
// gloved hands: simple shapes, viewmodel only
const HAND = (() => {
  const glove = new THREE.MeshStandardMaterial({ color: 0x1e2023, roughness: .85, metalness: .05 });
  const knuck = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: .6, metalness: .2 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: .95 });
  const cuff = new THREE.MeshStandardMaterial({ color: 0xe0393a, roughness: .6 });
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  const G = { palm: new THREE.BoxGeometry(.05, .085, .045), finger: cap(.0095, .04), thumb: cap(.011, .035), arm: cap(.03, .2), cuff: new THREE.CylinderGeometry(.033, .033, .026, 14), knuck: new THREE.BoxGeometry(.03, .012, .05) };
  function make(left) {
    const h = new THREE.Group(), s = left ? -1 : 1;
    const add = (geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); h.add(o); return o; };
    add(G.palm, glove, s * .03, 0, 0);
    add(G.knuck, knuck, s * .052, .008, 0, 0, 0, 0);
    for (let i = 0; i < 4; i++) add(G.finger, glove, -s * .004, .03 - i * .021, -.028, 0, 0, Math.PI / 2 * s * .2).rotation.set(Math.PI / 2, 0, 0);
    add(G.thumb, glove, -s * .012, .035, .012, .6, 0, s * .9);
    // forearm runs down and back toward the camera so it leaves the bottom of the screen
    add(G.cuff, cuff, s * .03, -.06, .035, -.75, 0, 0);
    add(G.arm, sleeve, s * .03, -.13, .12, -.75, 0, 0);
    return h;
  }
  return { make };
})();
let handR = null, handL = null;
function buildViewmodel() {
  if (vmGun) { VM.remove(vmGun); vmGun.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
  const s = cur();
  vmInfo = buildGunModel(s.cfg.w, s.cfg);
  vmGun = new THREE.Group(); const inner = new THREE.Group(); inner.add(vmInfo.g); inner.scale.setScalar(GS); vmGun.add(inner); VM.add(vmGun);
  vmMuz = new THREE.Object3D(); vmMuz.position.set(0, vmInfo.bv * GS, -vmInfo.muzzleU * GS); vmGun.add(vmMuz);
  vmFlash.scale.setScalar(.09); vmMuz.add(vmFlash);
  if (vmInfo.laserAt) { laserBeam.position.set(0, vmInfo.laserAt[1] * GS, -vmInfo.laserAt[0] * GS); vmGun.add(laserBeam); }
  const sp = vmInfo.spec;
  if (S.hands && sp.grip) {
    handR = HAND.make(false); handR.position.set(0, sp.grip[1] * GS, -sp.grip[0] * GS); handR.rotation.x = -(sp.grip[2] || .25); handR.scale.setScalar(GS * 1.15); vmGun.add(handR);
    if (sp.fore) { handL = HAND.make(true); handL.position.set(-.004, (sp.fore[1] - .02) * GS, -sp.fore[0] * GS); handL.rotation.set(.2, -.15, -.35); handL.scale.setScalar(GS * 1.15); vmGun.add(handL); }
    else { handL = HAND.make(true); handL.position.set(-.012, (sp.grip[1] - .01) * GS, -(sp.grip[0] + .01) * GS); handL.rotation.set(-.2, .2, -.3); handL.scale.setScalar(GS * 1.15); vmGun.add(handL); }
  }
  VM.visible = S.viewmodel;
}
const _mw = new V3();
const vmMuzzleWorld = () => { vmMuz.updateWorldMatrix(true, false); return _mw.setFromMatrixPosition(vmMuz.matrixWorld); };
function updViewmodel(dt) {
  const s = cur(); if (!vmGun) return;
  const e = WS.adsT * WS.adsT * (3 - 2 * WS.adsT);
  const sw = WS.swapT > 0 ? Math.sin(WS.swapT / WS.swapDur * Math.PI) : 0;
  const rl = s.reloadT > 0 ? Math.sin(Math.min(1, (s.reloadDur - s.reloadT) / s.reloadDur) * Math.PI) : 0;
  const spd = Math.min(1, pSpeed() / 5) * (1 - e);
  const bx = Math.sin(P.bob) * .012 * spd, by = Math.abs(Math.cos(P.bob)) * .01 * spd;
  const er = s.opt.scope ? .1 : (s.cfg.optic && s.cfg.optic !== 'iron') ? .13 : .12;
  const adsY = -vmInfo.sy * GS, adsZ = -er + vmInfo.rearU * GS;
  const idle = Math.sin(WS.sway * 1.6) * .0015 * (1 - e);
  vmGun.position.set(lerp(.13, 0, e) + bx * .5, lerp(-.12, adsY, e) - sw * .14 - rl * .05 + by * .5 + idle, lerp(-.34, adsZ, e) + WS.kick * .022 * (1 - e * .5));
  vmGun.rotation.set(WS.kick * .06 * (1 - e * .6) + rl * .5, lerp(.05, 0, e), -rl * .3 - (1 - e) * .04);
  VM.visible = S.viewmodel && !(s.opt.scope && WS.adsT > .85);
  vmFlash.visible = WS.flash > 0; vmFlash.material.rotation = Math.random() * 6; vmFlash.material.opacity = WS.flash;
  vmLight.intensity = WS.flash * 4;
  laserBeam.visible = WS.adsT < .4 && s.reloadT <= 0;
}
// ================= DRILLS =================
const EYE = new V3(0, 1.74, 2);
const acc = R => R.st.shots ? R.st.hits / R.st.shots : 0;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sz = () => S.targetSize;
const fmtS = v => v ? v.toFixed(2) + 's' : '–';
const dmgScore = R => Math.round(R.st.dmg + R.st.kills * 100);
const DRILLS = [
  {
    id: 'gridshot', n: 'Gridshot', cat: 'Flick', w: 'trainer', ic: 'grid',
    desc: 'Three targets on a wall, always on screen. Flick between them as fast as you can stay accurate.',
    xl: 'Hits / sec', x: R => R.el > .5 ? (R.st.hits / R.el).toFixed(2) : '–',
    score: R => Math.round(R.st.hits * 100 * acc(R)),
    setup(R) { R.used = []; for (let i = 0; i < 3; i++) this.spawn(R); },
    spawn(R) { let c; do { c = Math.floor(Math.random() * 25); } while (R.used.includes(c)); R.used.push(c); const b = makeBall(new V3(((c % 5) - 2) * 1.05, EYE.y + (Math.floor(c / 5) - 2) * .85, -8), .32 * sz(), { cell: c }); },
    onHit(R, b, p) { R.used = R.used.filter(c => c !== b.data.cell); b.remove(); puff(p, .5, 0xff8a7a); SND.pop(); mark('#fff'); this.spawn(R); },
    tip: R => acc(R) < .8 ? 'Accuracy is dragging your score down. Score multiplies by accuracy, so slow down until you are above 85%.' : (R.st.hits / R.el) < 2 ? 'Accurate but slow. Commit to each flick instead of correcting at the end.' : 'Strong run. Drop target size to Small to keep progressing.'
  },
  {
    id: 'micro', n: 'Microflick', cat: 'Flick', w: 'trainer', ic: 'dot',
    desc: 'Small targets pop up near your crosshair and vanish quickly. Trains the tiny, fast corrections you make in fights.',
    xl: 'Reaction', x: R => R.st.react.length ? Math.round(avg(R.st.react) * 1000) + 'ms' : '–',
    score: R => Math.round(R.pts * (.4 + .6 * acc(R))),
    setup(R) { R.pts = 0; R.wait = .4; R.cur = null; R.timeouts = 0; },
    tick(R, dt) {
      if (R.cur && R.cur.age > 1.25 / Math.sqrt(S.dummySpeed)) { puff(R.cur.pos, .3, 0x888888); R.cur.remove(); R.cur = null; R.timeouts++; R.wait = .2; }
      if (!R.cur) { R.wait -= dt; if (R.wait <= 0) { const r = .17 * sz(); R.cur = makeBall(new V3(rand(-2.8, 2.8), EYE.y + rand(-1.3, 1.5), -10), r); } }
    },
    onHit(R, b, p) { const a = b.age; R.st.react.push(a); R.pts += 100 + Math.max(0, 1 - a / 1.25) * 150; b.remove(); R.cur = null; R.wait = rand(.15, .4); puff(p, .35, 0xff8a7a); SND.pop(); mark('#fff'); },
    rows: R => [['Timed out', R.timeouts]],
    tip: R => avg(R.st.react) > .6 ? 'Reaction time is high. Keep your crosshair centred and relaxed so you can move any direction instantly.' : acc(R) < .75 ? 'Fast but sloppy. Small targets reward a controlled final micro-adjustment.' : 'Sharp. Try Small targets or a faster Dummy speed in Settings.'
  },
  {
    id: 'track', n: 'Sphere Track', cat: 'Track', w: 'beam', ic: 'orbit',
    desc: 'Hold fire and keep the beam on a sphere that weaves around smoothly. Pure smooth-tracking practice.',
    xl: 'On target', x: R => R.st.shots ? Math.round(acc(R) * 100) + '%' : '–',
    score: R => Math.round(R.st.hits * 10),
    setup(R) { R.b = makeBall(new V3(0, EYE.y + .5, -11), .36 * sz(), { color: 0x34c6ff }); R.wp = new V3(); R.wpT = 0; R.hot = 0; },
    tick(R, dt) {
      const b = R.b; R.wpT -= dt;
      if (R.wpT <= 0) { R.wp.set(rand(-5.5, 5.5), rand(.9, 4.2), rand(-13, -9)); R.wpT = rand(.5, 1.4) / S.dummySpeed; }
      const want = R.wp.clone().sub(b.pos); const dist = want.length(); want.normalize().multiplyScalar(Math.min(4.2 * S.dummySpeed, dist * 3));
      b.vel.lerp(want, Math.min(1, dt * 3.2)); b.pos.addScaledVector(b.vel, dt);
      R.hot = Math.max(0, R.hot - dt * 6); b.mesh.material.emissiveIntensity = .25 + R.hot * .9;
    },
    onHit(R) { R.hot = 1; if (Math.random() < .25) SND.hit('body'); },
    tip: R => acc(R) < .5 ? 'Under 50% on target. Track with your whole arm and watch the sphere, not your crosshair.' : acc(R) < .75 ? 'Decent. You are probably losing it on direction changes. React to the turn, do not predict it.' : 'Excellent tracking. Raise Dummy speed in Settings.'
  },
  {
    id: 'strafe', n: 'Strafe Duel', cat: 'Combat', ic: 'strafe',
    desc: 'A dummy ADADs and crouch-spams 13m away with your chosen shield. Laser it with your loadout and keep your TTK low.',
    xl: 'Avg TTK', x: R => fmtS(avg(R.st.ttk)), score: dmgScore, move: 1,
    setup(R) { makeDummy(0, -13, { ai: { type: 'strafe', speed: 4.6, tmin: .22, tmax: .85, crouchP: .3, range: 5 }, respawn: 1 }); },
    rows: R => [['Knocks', R.st.kills], ['Fastest TTK', fmtS(Math.min(...R.st.ttk, Infinity) === Infinity ? 0 : Math.min(...R.st.ttk))]],
    tip: R => acc(R) < .4 ? 'Less than 40% of shots landed. Match the dummy\'s strafe speed first, then pull down for recoil.' : (R.st.heads / Math.max(1, R.st.hits)) < .12 ? 'Body shots only. Raise your crosshair to neck height and the recoil will carry you into the head.' : 'Clean. Try a Red shield or Fast dummy speed.'
  },
  {
    id: 'cqb', n: 'Close Quarters', cat: 'Combat', ic: 'burst',
    desc: 'Up close and chaotic: the dummy strafes, jumps, crouches and pushes in and out. Hipfire and ADS both work.',
    xl: 'Avg TTK', x: R => fmtS(avg(R.st.ttk)), score: dmgScore, move: 1,
    setup(R) { makeDummy(0, -5.5, { ai: { type: 'cqb', speed: 5.6, tmin: .2, tmax: .6, crouchP: .45, jumpP: .45, range: 4, accel: 16 }, respawn: .9 }); },
    rows: R => [['Knocks', R.st.kills]],
    tip: R => acc(R) < .35 ? 'Close range punishes over-flicking. Keep the crosshair at chest height and let the target come to you.' : 'Good. SMG players should try hipfire only for a run to see the difference.'
  },
  {
    id: 'recoil', n: 'Recoil Control', cat: 'Recoil', ic: 'spray',
    desc: 'Spray full magazines at a target board 20m away. Your holes stay up so you can see your pattern, and they clear when you start a new spray.',
    xl: 'Grouping', x: R => R.grp ? Math.round(R.grp * 100) + 'cm' : '–',
    score: R => Math.round(R.pts),
    setup(R) {
      R.pts = 0; R.holes = []; R.grp = 0; R.allGrp = [];
      const tex = canvasTex(512, 512, (c, w) => { c.fillStyle = '#f4efe6'; c.fillRect(0, 0, w, w); for (let i = 10; i >= 1; i--) { c.beginPath(); c.arc(256, 256, i * 23, 0, 7); c.fillStyle = i % 2 ? '#f4efe6' : '#e9dfcf'; c.fill(); c.strokeStyle = '#a8998a'; c.lineWidth = 2; c.stroke(); } c.fillStyle = '#e0393a'; c.beginPath(); c.arc(256, 256, 23, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(256, 0); c.lineTo(256, 512); c.moveTo(0, 256); c.lineTo(512, 256); c.stroke(); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
      m.position.set(0, EYE.y, -18); m.castShadow = true; DRILLROOT.add(m); R.board = m;
      makeWall(0, EYE.y, -18.06, 2.7, 2.7, .1, 0x3a3e44); makeWall(0, (EYE.y - 1.3) / 2, -18.1, .15, EYE.y - 1.3, .15, 0x3a3e44);
      R.hg = new THREE.Group(); DRILLROOT.add(R.hg);
      const self = this;
      TARGETS.push({ kind: 'board', test(p0, d) { if (Math.abs(d.z) < 1e-6) return null; const t = (-18 + .002 - p0.z) / d.z; if (t < 0 || t > 1) return null; const x = p0.x + d.x * t, y = p0.y + d.y * t; return Math.abs(x) < 1.3 && Math.abs(y - EYE.y) < 1.3 ? { t, part: 'body' } : null; }, hit(part, p) { self.hole(R, p); }, update() { } });
    },
    hole(R, p) {
      const dx = p.x, dy = p.y - EYE.y, r = Math.hypot(dx, dy); R.pts += Math.max(0, 10 - Math.floor(r / .115));
      R.holes.push([dx, dy]);
      const h = new THREE.Mesh(new THREE.CircleGeometry(.022, 10), new THREE.MeshBasicMaterial({ color: R.holes.length === 1 ? 0x2f6bff : 0x111111 }));
      h.position.set(dx, p.y, -18 + .004); R.hg.add(h);
      if (R.holes.length > 3) { const mx = avg(R.holes.map(h => h[0])), my = avg(R.holes.map(h => h[1])); R.grp = avg(R.holes.map(h => Math.hypot(h[0] - mx, h[1] - my))); }
    },
    onShot(R, s) { if (R.lastShot != null && R.el - R.lastShot > .8) R.clearNext = true; R.lastShot = R.el; if (R.clearNext) { R.clearNext = false; while (R.hg.children.length) R.hg.remove(R.hg.children[0]); if (R.holes.length > 3) R.allGrp.push(R.grp); R.holes = []; } },
    onReload(R) { R.clearNext = true; },
    rows: R => [['Avg grouping', R.allGrp.length ? Math.round(avg(R.allGrp) * 100) + 'cm' : (R.grp ? Math.round(R.grp * 100) + 'cm' : '–')], ['Mags', R.allGrp.length + (R.holes.length ? 1 : 0)]],
    tip: R => (R.allGrp.length ? avg(R.allGrp) : R.grp) > .35 ? 'Wide spread. Start pulling down the moment you fire, not after the kick shows up, and follow the horizontal drift in the pattern preview.' : 'Tight grouping. Try it without a barrel attachment to train raw control.'
  },
  {
    id: 'squad', n: 'Squad Wipe', cat: 'Combat', ic: 'three', move: 1,
    desc: 'Three dummies with mixed shields spread across the range. Knock the whole squad, then the next one drops in. Trains target switching.',
    xl: 'Squads', x: R => R.waves, score: R => Math.round(R.st.dmg + R.waves * 300),
    setup(R) { R.waves = 0; R.wt = []; R.next = 0; this.wave(R); },
    wave(R) {
      TARGETS.filter(t => t.kind === 'dummy').forEach(t => t.remove()); TARGETS = TARGETS.filter(t => t.kind !== 'dummy');
      R.ws = R.el; const xs = [-9, 0, 9].sort(() => Math.random() - .5);
      xs.forEach((x, i) => makeDummy(x + rand(-2, 2), -rand(12, 30), { shield: pick([50, 75, 100]), ai: { type: 'strafe', speed: 3.8, tmin: .3, tmax: 1, crouchP: .2, range: 3 }, respawn: 999 }));
    },
    tick(R, dt) { if (R.next > 0) { R.next -= dt; if (R.next <= 0) this.wave(R); } },
    onKill(R) { if (TARGETS.filter(t => t.kind === 'dummy' && t.alive).length === 0) { R.waves++; R.wt.push(R.el - R.ws); toast('Squad wiped  ' + (R.el - R.ws).toFixed(1) + 's'); R.next = .9; } },
    rows: R => [['Avg wipe time', fmtS(avg(R.wt))], ['Knocks', R.st.kills]],
    tip: R => avg(R.wt) > 6 ? 'Slow wipes usually mean slow switches. Go for the closest or lowest-shield target first.' : 'Quick wipes. Mix in a Wingman to practise one-clip flicks between targets.'
  },
  {
    id: 'peek', n: 'Peek Shots', cat: 'Flick', ic: 'peek',
    desc: 'Dummies peek out from cover 18 to 36m away for under a second. Pre-aim the edges and punish every peek.',
    xl: 'Knocks', x: R => R.st.kills, score: R => Math.round(R.st.dmg + R.st.kills * 150),
    setup(R) {
      R.walls = [[-7, -18], [5, -22], [-2, -28], [9, -33], [-10, -36]].map(([x, z]) => { makeWall(x, 1.25, z, 2.4, 2.5, .6, 0x6b6157); return { x, z }; });
      const mk = () => { const d = makeDummy(0, 0, { shield: 50, respawn: .8, onRespawn: d => this.place(d) }); d.ai = { type: 'peek', step: (d, dt) => this.step(d, dt) }; this.place(d); };
      mk(); mk();
    },
    place(d) {
      const free = RUN.walls.filter(w => !TARGETS.some(t => t !== d && t.kind === 'dummy' && t.wall === w)); const w = pick(free.length ? free : RUN.walls);
      d.wall = w; d.side = Math.random() < .5 ? -1 : 1; d.pos.set(w.x + d.side * .5, 0, w.z - .9); d.home.copy(d.pos); d.ps = 'wait'; d.pt = rand(.3, 1.2); d.hidden = false;
    },
    step(d, dt) {
      const sm = Math.sqrt(S.dummySpeed), out = d.wall.x + d.side * 1.85, inn = d.wall.x + d.side * .5;
      d.pt -= dt;
      if (d.ps === 'wait' && d.pt <= 0) { d.ps = 'out'; if (Math.random() < .3) d.wantCrouch = 1; else d.wantCrouch = 0; }
      if (d.ps === 'out') { d.pos.x = lerp(d.pos.x, out, Math.min(1, dt * 11 * sm)); if (Math.abs(d.pos.x - out) < .05) { d.ps = 'hold'; d.pt = rand(.55, 1.1) / sm; } }
      if (d.ps === 'hold' && d.pt <= 0) d.ps = 'in';
      if (d.ps === 'in') { d.pos.x = lerp(d.pos.x, inn, Math.min(1, dt * 11 * sm)); if (Math.abs(d.pos.x - inn) < .05) { d.ps = 'wait'; d.pt = rand(.5, 1.6); if (Math.random() < .35) { d.side = -d.side; d.pos.x = d.wall.x + d.side * .5; } } }
      d.crouch = lerp(d.crouch, d.wantCrouch, Math.min(1, dt * 14));
    },
    rows: R => [['Damage', Math.round(R.st.dmg)]],
    tip: R => R.st.kills < 10 ? 'Hold your crosshair on the edge of cover at head height, so a peek only needs a tiny adjustment.' : 'Nice punishes. Try it with a Longbow or Wingman for one-shot pressure.'
  },
  {
    id: 'long', n: 'Long Range', cat: 'Combat', ic: 'scope', move: 1,
    desc: 'Dummies run laterally at 90 to 200m. Bullets have travel time and drop, so lead your shots. Best with a marksman or sniper.',
    xl: 'Knocks', x: R => R.st.kills, score: R => Math.round(R.st.dmg + R.st.kills * 150),
    setup(R) { [[-10, -90], [12, -140], [-4, -200]].forEach(([x, z]) => makeDummy(x, z, { shield: 75, ai: { type: 'runner', speed: 5.4, tmin: 1.6, tmax: 3.8, range: 16, stopP: .18, accel: 6 }, respawn: 1.2 })); },
    rows: R => [['Headshots', R.st.heads]],
    tip: R => acc(R) < .3 ? 'Most shots missed. At 140m a running target needs roughly a body-width of lead; check the distance signs and adjust.' : 'Good long-range work. Switch to iron sights on a Longbow for a real challenge.'
  },
  {
    id: 'duel', n: '1v1 Duel', cat: 'Duel', ic: 'duel', move: 1, dur: Infinity,
    desc: 'A bot with its own gun strafes, crouch-spams, uses cover, heals and shoots back. First to win the set number of rounds. Tune it in Settings > Bots.',
    xl: 'Rounds', x: R => R.won + ' – ' + R.lost,
    score: R => Math.max(0, Math.round(R.won * 1000 + R.st.dmg - (R.taken || 0) * .5)),
    setup(R) {
      R.won = 0; R.lost = 0; R.taken = 0; R.roundT = []; R.phase = 'fight';
      [[-5, 1.25, -9, 3, 2.5, .6], [5.5, 1.25, -13, 3, 2.5, .6], [0, .55, -16, 4, 1.1, .6], [-7.5, 1.25, -20, 2.4, 2.5, 2.4], [7, 1.25, -23, 2.4, 2.5, 2.4], [-1.5, 1.25, -26, 3, 2.5, .6]]
        .forEach(([x, y, z, w, h, dd]) => makeWall(x, y, z, w, h, dd, 0x6b6157));
      this.spawn(R, true);
    },
    spawn(R, first) {
      TARGETS.filter(t => t.kind === 'dummy').forEach(t => t.remove()); TARGETS = TARGETS.filter(t => t.kind !== 'dummy');
      const pool = PLAYABLE.filter(k => k !== 'kraber'), key = S.botWeapon === 'match' ? LO[0].w : WEAPONS[S.botWeapon] ? S.botWeapon : pick(pool);
      const rng = S.duelRange === 'mixed' ? pick(['close', 'mid', 'long']) : S.duelRange, z = rng === 'close' ? -10 : rng === 'long' ? -29 : -19;
      const d = makeDummy(rand(-4, 4), z, { armed: key, shield: S.dummyShield, ai: { type: 'duel' }, respawn: 999 });
      R.bot = d; R.botW = WEAPONS[key].n;
      R.pl = { hp: 100, sh: S.playerShield, maxSh: S.playerShield, hurt: 0, dirs: [], taken: 0 };
      P.pos.set(0, .12, 4); P.vel.set(0, 0, 0); P.yaw = 0; P.pitch = 0;
      WS.slots.forEach(s => { s.ammo = s.magSize; s.reloadT = 0; s.burst = 0; s.cool = 0; });
      R.phase = 'fight'; R.rs = R.el; hudCache = {};
      if (!first) toast('Round ' + (R.won + R.lost + 1) + ' · bot has ' + R.botW, '#e8e8e8');
    },
    tick(R, dt) {
      if (R.pl) { R.pl.hurt = Math.max(0, R.pl.hurt - dt * 1.6); R.pl.dirs.forEach(x => x.t += dt); R.pl.dirs = R.pl.dirs.filter(x => x.t < 1.2); }
      if (R.phase === 'between') { R.bt -= dt; if (R.bt <= 0) { if (R.won >= S.duelRounds || R.lost >= S.duelRounds) endRun(); else this.spawn(R); } }
    },
    onKill(R, d) { if (R.phase !== 'fight') return; R.won++; R.roundT.push(R.el - R.rs); R.phase = 'between'; R.bt = 1.8; toast(R.won >= S.duelRounds ? 'You win the set ' + R.won + '–' + R.lost : 'Round won  ' + R.won + '–' + R.lost, '#f0c23b'); },
    onPlayerDown(R) { if (R.phase !== 'fight') return; R.lost++; R.phase = 'between'; R.bt = 1.8; toast(R.lost >= S.duelRounds ? 'Bot takes the set ' + R.lost + '–' + R.won : 'Knocked  ' + R.won + '–' + R.lost, '#ff5a4f'); },
    rows: R => [['Result', (R.won >= S.duelRounds ? 'Won ' : R.lost >= S.duelRounds ? 'Lost ' : 'Left at ') + R.won + '–' + R.lost], ['Damage taken', Math.round(R.taken || 0)], ['Avg round win', fmtS(avg(R.roundT))], ['Last bot gun', R.botW || '–']],
    tip: R => R.lost > R.won ? ((R.st.hits / Math.max(1, R.st.shots)) < .35 ? 'You are losing the aim duel. Strafe while you shoot and keep your crosshair at chest height so the bot has to track you too.' : 'Your aim holds up, so it is positioning. Fight from cover edges and reload behind walls, the bot punishes open reloads.') : R.won >= S.duelRounds ? 'Set won. Bump the bot to Hard or Pred in Settings > Bots.' : 'Close fights. Watch the bot shield bar and push the moment it breaks.'
  },
  {
    id: 'free', n: 'Firing Range', cat: 'Sandbox', ic: 'range', move: 1, dur: Infinity,
    desc: 'No timer. Dummies at 10, 15, 25, 50 and 100m, some static, some strafing. Test loadouts, sens and recoil at your own pace.',
    xl: 'DPS', x: R => { const t = R.el - 2; return Math.round(R.dps.filter(d => d[0] > t).reduce((s, d) => s + d[1], 0) / 2); }, score: R => Math.round(R.st.dmg),
    setup(R) {
      makeDummy(-3, -8, { respawn: 1 }); makeDummy(3, -13, { respawn: 1, ai: { type: 'strafe', speed: 4.2, tmin: .3, tmax: .9, range: 3 } });
      makeDummy(-1, -23, { respawn: 1, ai: { type: 'strafe', speed: 4.6, tmin: .25, tmax: .8, crouchP: .35, range: 4 } });
      makeDummy(-6, -48, { respawn: 1 }); makeDummy(8, -98, { respawn: 1, ai: { type: 'runner', speed: 5, tmin: 2, tmax: 4, range: 12, stopP: .2, accel: 6 } });
    },
    rows: R => [['Knocks', R.st.kills], ['Time', Math.round(R.el) + 's']],
    tip: () => 'Use the Loadout tab to compare weapons here. Press T to reset the range.'
  }
];
const DRILL = id => DRILLS.find(d => d.id === id);

// ================= RUN LIFECYCLE =================
let RUN = null;
function openDrill(id, fast) {
  const def = DRILL(id); clearDrill();
  RUN = { def, state: 'ready', el: 0, dur: def.dur || S.drillTime, cnt: 0, st: { shots: 0, hits: 0, heads: 0, dmg: 0, kills: 0, ttk: [], react: [] }, dps: [] };
  P.pos.set(0, .12, 2); P.vel.set(0, 0, 0); P.yaw = 0; P.pitch = 0; P.crouch = 0;
  P.canMove = !!def.move; P.bounds = def.id === 'free' ? [-12, 12, -2.5, 7.5] : def.id === 'duel' ? [-11.5, 11.5, -31, 7] : [-11, 11, -2, 7];
  equip(def.w);
  def.setup(RUN);
  showScreen(null); $('hud').classList.add('show'); hudCache = {}; $('hDrill').textContent = def.n; $('hXl').textContent = def.xl;
  if (fast && locked) beginCount();
  else showReady();
}
function showReady() {
  const d = RUN.def; RUN.state = 'ready';
  $('rCat').textContent = d.cat; $('rName').textContent = d.n; $('rDesc').textContent = d.desc;
  const ws = d.w ? [WEAPONS[d.w].n] : LO.map(l => WEAPONS[l.w].n + ' · ' + (OPTICS[l.optic] || OPTICS.iron).n);
  $('rWl').innerHTML = ws.map(w => `<span>${esc(w)}</span>`).join('') + `<span>${RUN.dur === Infinity ? 'No timer' : RUN.dur + 's'}</span>`;
  showScreen('ready');
}
function beginCount() { RUN.state = 'count'; RUN.cnt = 1.8; showScreen(null); SND.beep(); }
function restartDrill() { if (RUN) openDrill(RUN.def.id, true); }
function onUnlock() {
  if (!RUN) return;
  if (RUN.state === 'run' || RUN.state === 'count') { RUN.prev = RUN.state; RUN.state = 'pause'; buildQuick(); showScreen('pause'); }
}
function onLock() {
  if (!RUN) return;
  if (RUN.state === 'ready') beginCount();
  else if (RUN.state === 'pause') { RUN.state = RUN.prev || 'run'; showScreen(null); }
}
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === glc) onLock(); });
function clearHurt() { $('hurt').style.opacity = 0; $('hPl').style.display = 'none'; hudCache = {}; }
function quitToMenu() { clearHurt(); if (document.pointerLockElement) document.exitPointerLock(); clearDrill(); RUN = null; $('hud').classList.remove('show'); setupShowcase(); showScreen('menu'); renderMenu(); }

function endRun() {
  const R = RUN; R.state = 'done'; clearHurt(); if (document.pointerLockElement) document.exitPointerLock();
  const d = R.def, score = d.score(R), id = d.id;
  const prev = PB[id], nb = d.id !== 'free' && R.el > 3 && (!prev || score > prev.score);
  const a = Math.round(acc(R) * 100);
  const wname = d.w ? WEAPONS[d.w].n : WEAPONS[(LO[WS.slot] || LO[0]).w].n;
  if (d.id !== 'free' || R.el > 10) {
    (HIST[id] = HIST[id] || []).push({ s: score, a, t: Date.now(), w: wname, x: String(d.x(R)) });
    if (HIST[id].length > 40) HIST[id].splice(0, HIST[id].length - 40);
  }
  if (nb) PB[id] = { s: score, score, a, t: Date.now(), w: wname };
  LIFE.shots += Math.round(R.st.shots); LIFE.hits += Math.round(R.st.hits); LIFE.kills += R.st.kills; LIFE.runs++; LIFE.secs += Math.round(R.el); LIFE.dmg += Math.round(R.st.dmg);
  save();
  $('xCat').textContent = d.cat + ' · ' + (d.w ? 'Trainer' : wname); $('xName').textContent = d.n; $('xScore').textContent = score.toLocaleString();
  $('xPb').style.display = nb ? '' : 'none';
  $('xDelta').textContent = nb ? (prev ? '+' + (score - prev.score).toLocaleString() + ' over your old best' : 'First run logged') : prev ? 'Best ' + prev.score.toLocaleString() + ' · ' + Math.round(score / prev.score * 100) + '% of it' : '';
  const rows = [['Accuracy', a + '%'], ['Hits', Math.round(R.st.hits) + ' / ' + Math.round(R.st.shots)], [d.xl, d.x(R)]];
  if (!d.w) rows.push(['Damage', Math.round(R.st.dmg).toLocaleString()], ['Headshots', R.st.hits ? Math.round(R.st.heads / R.st.hits * 100) + '%' : '0%']);
  (d.rows ? d.rows(R) : []).forEach(r => rows.push(r));
  $('xGrid').innerHTML = rows.slice(0, 8).map(r => `<div><small>${esc(r[0])}</small><b>${esc(r[1])}</b></div>`).join('');
  spark($('xSpark'), (HIST[id] || []).slice(-20).map(h => h.s));
  $('xTip').textContent = d.tip(R);
  $('hud').classList.remove('show');
  showScreen('results');
}
function spark(svg, vals) {
  const W = svg.clientWidth || 600, H = 70; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (vals.length < 2) { svg.innerHTML = `<text x="0" y="40" fill="#98a0aa" font-size="13" font-family="B">Your score history will chart here after a couple of runs.</text>`; return; }
  const mx = Math.max(...vals), mn = Math.min(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => [i / (vals.length - 1) * (W - 10) + 5, H - 12 - (v - mn) / r * (H - 26)]);
  svg.innerHTML = `<polyline fill="none" stroke="#e0393a" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p => p.join(',')).join(' ')}"/>` +
    pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 4.5 : 2.5}" fill="${i === pts.length - 1 ? '#fff' : '#e0393a'}"/>`).join('') +
    `<text x="5" y="${H - 1}" fill="#98a0aa" font-size="12" font-family="B">Last ${vals.length} runs</text><text x="${W - 5}" y="12" fill="#98a0aa" font-size="12" text-anchor="end" font-family="B">Best ${mx.toLocaleString()}</text>`;
}

// ================= MENU SHOWCASE =================
let showT = 0;
function setupShowcase() {
  clearDrill();
  makeDummy(-2.5, -9, {}); makeDummy(2.2, -14, { ai: { type: 'strafe', speed: 3, tmin: .4, tmax: 1.2, range: 2.5, crouchP: .2 } });
  makeDummy(6, -24, { shield: 125, ai: { type: 'strafe', speed: 3.5, tmin: .4, tmax: 1, range: 3 } }); makeDummy(-7, -32, { shield: 75 });
  P.pos.set(0, .12, 3.5); P.vel.set(0, 0, 0); P.pitch = -2 * D2R; WS.adsT = 0; WS.punchP = WS.punchY = 0;
  VM.visible = false; camera.fov = vfovFromApex(S.fov); camera.near = .02; camera.updateProjectionMatrix();
}
// ================= OVERLAY DRAWING =================
const _pv = new V3();
function proj(v) { _pv.copy(v).project(camera); return { x: (_pv.x + 1) / 2 * VW, y: (1 - _pv.y) / 2 * VH, ok: _pv.z < 1 && _pv.z > -1 }; }
function lineSeg(c, x1, y1, x2, y2) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
function drawUI() {
  const c = ui; c.clearRect(0, 0, VW, VH);
  if (!RUN || !['run', 'count', 'pause'].includes(RUN.state)) { setScopeMask(0, false); return; }
  const s = cur(), cx = VW / 2, cy = VH / 2, k = VH / 1000;
  // dummy bars
  if (S.bars) for (const t of TARGETS) {
    if (t.kind !== 'dummy' || !t.alive || t.hidden) continue;
    const p = proj(_c.set(t.pos.x, t.pos.y + t.y + t.hipsY + 1.0, t.pos.z)); if (!p.ok) continue;
    const dist = camera.position.distanceTo(t.pos), w = clamp(1100 / dist, 34, 120) * k * 1.2, h = Math.max(3, w * .07);
    const segs = t.maxSh / 25, gap = 2, sw = (w - (segs - 1) * gap) / Math.max(1, segs), x0 = p.x - w / 2;
    if (segs) for (let i = 0; i < segs; i++) { const f = clamp((t.sh - i * 25) / 25, 0, 1); c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x0 + i * (sw + gap), p.y - h * 2.6, sw, h); c.fillStyle = shieldCol(t.maxSh); c.fillRect(x0 + i * (sw + gap), p.y - h * 2.6, sw * f, h); }
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x0, p.y - h * 1.2, w, h * .8); c.fillStyle = t.hp < 40 ? '#ff6a5a' : '#f2f2f2'; c.fillRect(x0, p.y - h * 1.2, w * t.hp / 100, h * .8);
  }
  // damage numbers
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const n of FX.nums) {
    const p = proj(n.pos); if (!p.ok) continue;
    n.bump = Math.max(0, (n.bump || 0) - .08);
    const a = n.t < .7 ? 1 : 1 - (n.t - .7) / .4, fs = (n.head ? 30 : 24) * (1 + n.bump * .35) * Math.max(.8, k);
    c.globalAlpha = Math.max(0, a); c.font = `700 ${fs}px BC, sans-serif`; c.lineWidth = 4; c.strokeStyle = n.head ? '#5a0d0d' : 'rgba(0,0,0,.8)';
    const y = p.y - 26 * k - n.t * 34 * k, x = p.x + (n.ox || 0) * k;
    c.strokeText(n.val, x, y); c.fillStyle = n.col; c.fillText(n.val, x, y);
    if (n.head) { c.font = `600 ${12 * Math.max(.8, k)}px B, sans-serif`; c.fillStyle = '#ffd34d'; c.strokeText('HEAD', x, y - fs * .7); c.fillText('HEAD', x, y - fs * .7); }
    c.globalAlpha = 1;
  }
  if (RUN.pl) for (const d of RUN.pl.dirs) {
    const ang = Math.atan2(d.x - camera.position.x, -(d.z - camera.position.z)) + P.yaw, a = 1 - d.t / 1.2, r = Math.min(VW, VH) * .17;
    c.globalAlpha = a; c.strokeStyle = '#ff3a2a'; c.lineWidth = 7 * k; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, r, ang - Math.PI / 2 - .32, ang - Math.PI / 2 + .32); c.stroke(); c.lineCap = 'butt'; c.globalAlpha = 1;
  }
  if (!s) return;
  const e = clamp((WS.adsT - .45) / .4, 0, 1);
  // scope mask is a GPU-composited DOM layer (cheap), reticles are cached bitmaps (no per-frame blur)
  setScopeMask(s.opt.scope ? e : 0, s.opt.threat);
  if (e > 0 && s.opt.ret !== 'iron') { const rc = getRet(s.opt.ret, k), h = rc.css / 2; c.globalAlpha = e; c.drawImage(rc.cv, cx - h, cy - h, rc.css, rc.css); c.globalAlpha = 1; }
  const ha = 1 - clamp(WS.adsT * 2.2, 0, 1);
  if (ha > 0) { c.globalAlpha = ha; crosshair(c, s, cx, cy); c.globalAlpha = 1; }
  // hitmarkers
  for (const m of FX.marks) {
    const a = 1 - m.t / .22, sc = (m.head ? 1.35 : 1) * (1 + (1 - a) * .25), r0 = 7 * sc, r1 = 15 * sc;
    c.globalAlpha = a; c.lineCap = 'round';
    for (const pass of [0, 1]) {
      c.strokeStyle = pass ? m.col : 'rgba(0,0,0,.6)'; c.lineWidth = pass ? (m.kill ? 3.2 : 2.4) : 4.5; c.beginPath();
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dy]) => lineSeg(c, cx + dx * r0, cy + dy * r0, cx + dx * r1, cy + dy * r1)); c.stroke();
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }
}
function crosshair(c, s, cx, cy) {
  const z = S.xhSize, col = S.xhColor, spread = spreadDeg(s);
  const gap = Math.max(4 * z, Math.tan(spread * D2R) / Math.tan(camera.fov * D2R / 2) * VH / 2);
  const style = S.xhStyle === 'apex' ? (s.def.cls === 'Shotgun' ? 'circle' : s.def.cls === 'Trainer' ? 'dot' : 'lines') : S.xhStyle;
  const draw = (col, lw) => {
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.beginPath();
    if (style === 'lines' || style === 'cross') { const L = 8 * z, g = style === 'cross' ? 4 * z : gap; lineSeg(c, cx - g - L, cy, cx - g, cy); lineSeg(c, cx + g, cy, cx + g + L, cy); lineSeg(c, cx, cy - g - L, cx, cy - g); lineSeg(c, cx, cy + g, cx, cy + g + L); c.stroke(); }
    if (style === 'circle') { c.arc(cx, cy, Math.max(10 * z, gap), 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 1.6 * z, 0, 7); c.fill(); }
    if (style === 'dot') { c.arc(cx, cy, 2.6 * z, 0, 7); c.fill(); }
  };
  if (S.xhOutline) draw('rgba(0,0,0,.85)', 4);
  draw(col, 2);
  if (style === 'dot' && S.xhOutline) { c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, 2.6 * z + .6, 0, 7); c.stroke(); }
}
const RETC = new Map();
function getRet(type, k) {
  const big = type === 'sniper' || type === 'sniperThreat';
  const css = Math.ceil(big ? VH * .92 : 300 * k), key = type + '|' + css + '|' + UIDPR;
  let r = RETC.get(key); if (r) return r;
  const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(css * UIDPR);
  const c = cv.getContext('2d'); c.scale(UIDPR, UIDPR);
  reticle(c, type, css / 2, css / 2, k, big ? VH * .45 : 0);
  r = { cv, css }; RETC.set(key, r); return r;
}
function reticle(c, type, cx, cy, k, R) {
  const red = '#ff2a2a'; c.save(); c.shadowColor = 'rgba(255,40,40,.8)'; c.shadowBlur = 6; c.strokeStyle = red; c.fillStyle = red; c.lineWidth = 2;
  if (type === 'holo') {
    c.beginPath(); c.arc(cx, cy, 30 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 2.6 * k, 0, 7); c.fill();
    c.beginPath(); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2; lineSeg(c, cx + Math.cos(a) * 30 * k, cy + Math.sin(a) * 30 * k, cx + Math.cos(a) * 38 * k, cy + Math.sin(a) * 38 * k); }); c.stroke();
  } else if (type === 'vholo') {
    c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; const x = cx + Math.cos(a) * 32 * k, y = cy + Math.sin(a) * 32 * k; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.beginPath(); lineSeg(c, cx - 9 * k, cy + 7 * k, cx, cy); lineSeg(c, cx, cy, cx + 9 * k, cy + 7 * k); c.stroke();
  } else if (type === 'hcog') {
    c.beginPath(); c.arc(cx, cy, 2.6 * k, 0, 7); c.fill();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(cx, cy, 22 * k, i * Math.PI / 2 + .35, i * Math.PI / 2 + Math.PI / 2 - .35); c.stroke(); }
  } else if (type === 'threat') {
    c.beginPath(); c.arc(cx, cy, 26 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 2.2 * k, 0, 7); c.fill();
    c.lineWidth = 1.4; c.beginPath(); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + Math.PI / 4; lineSeg(c, cx + Math.cos(a) * 14 * k, cy + Math.sin(a) * 14 * k, cx + Math.cos(a) * 20 * k, cy + Math.sin(a) * 20 * k); }); c.stroke();
  } else if (type === 'bruiser' || type === 'ranger' || type === 'aog') {
    c.lineWidth = 2.2; c.beginPath(); lineSeg(c, cx - 12 * k, cy + 10 * k, cx, cy); lineSeg(c, cx, cy, cx + 12 * k, cy + 10 * k); c.stroke();
    c.beginPath(); lineSeg(c, cx - 70 * k, cy, cx - 24 * k, cy); lineSeg(c, cx + 24 * k, cy, cx + 70 * k, cy); c.stroke();
    if (type !== 'bruiser') { c.lineWidth = 1.4; c.beginPath(); lineSeg(c, cx, cy + 18 * k, cx, cy + 120 * k); [36, 60, 88].forEach((y, i) => lineSeg(c, cx - (10 - i * 2) * k, cy + y * k, cx + (10 - i * 2) * k, cy + y * k)); c.stroke(); }
  } else if (type === 'sniper' || type === 'sniperThreat') {
    const th = type === 'sniperThreat', ink = th ? '#d8241f' : '#0a0a0a';
    c.shadowBlur = th ? 4 : 0; c.strokeStyle = ink; c.fillStyle = ink; const r = R;
    c.lineWidth = 1.4; c.beginPath(); lineSeg(c, cx - r, cy, cx + r, cy); lineSeg(c, cx, cy - r, cx, cy + r); c.stroke();
    c.lineWidth = 6 * k; c.beginPath(); lineSeg(c, cx - r, cy, cx - r * .35, cy); lineSeg(c, cx + r * .35, cy, cx + r, cy); lineSeg(c, cx, cy + r * .35, cx, cy + r); c.stroke();
    for (let i = 1; i <= 5; i++) { c.beginPath(); c.arc(cx, cy + i * r * .06, 2.4 * k, 0, 7); c.fill(); c.beginPath(); c.arc(cx + i * r * .06, cy, 2 * k, 0, 7); c.arc(cx - i * r * .06, cy, 2 * k, 0, 7); c.fill(); }
    c.fillStyle = red; c.shadowColor = 'rgba(255,40,40,.8)'; c.shadowBlur = 5; c.beginPath(); c.arc(cx, cy, 2 * k, 0, 7); c.fill();
  }
  c.restore();
}
let scopeA = -1, scopeT = null;
function setScopeMask(a, threat) {
  const el = $('scope'), q = Math.round(a * 50) / 50;
  if (q !== scopeA) { scopeA = q; el.style.opacity = q; el.style.display = q > 0 ? 'block' : 'none'; }
  const t = !!threat; if (t !== scopeT) { scopeT = t; el.classList.toggle('threat', t); }
}

// ================= HUD =================
let fpsT = 0, fpsN = 0, fpsV = 0;
const hudEl = { pl: $('hPl'), sh: $('hSh'), hp: $('hHp'), t: $('hTime'), s: $('hScore'), a: $('hAcc'), x: $('hX'), am: $('hAmmo'), wn: $('hWname'), pips: $('hPips'), sl: $('hSlots'), rl: $('hRl'), cnt: $('cnt'), fps: $('fps'), keys: $('hKeys') };
let hudCache = {};
const setT = (el, v, key) => { if (hudCache[key] !== v) { hudCache[key] = v; el.textContent = v; } };
function hud() {
  if (!RUN) return;
  const R = RUN, d = R.def, s = cur();
  setT(hudEl.t, R.pl ? R.won + ' – ' + R.lost : R.dur === Infinity ? '∞' : Math.max(0, R.dur - R.el).toFixed(1), 't');
  if (R.pl) {
    const pl = R.pl, k = pl.sh + '/' + pl.hp + '/' + pl.maxSh;
    if (hudCache.pl !== k) { hudCache.pl = k; hudEl.pl.style.display = 'block'; hudEl.sh.style.width = (pl.maxSh ? pl.sh / pl.maxSh * 100 : 0) + '%'; hudEl.sh.style.background = shieldCol(pl.maxSh); hudEl.hp.style.width = pl.hp + '%'; hudEl.hp.style.background = pl.hp < 40 ? '#ff6a5a' : '#f2f2f2'; hudEl.pl.querySelector('.shb').style.display = pl.maxSh ? '' : 'none'; }
    const hv = Math.round(pl.hurt * 20) / 20; if (hudCache.hurt !== hv) { hudCache.hurt = hv; $('hurt').style.opacity = hv; }
  } else if (hudCache.pl !== 'off') { hudCache.pl = 'off'; hudEl.pl.style.display = 'none'; $('hurt').style.opacity = 0; }
  setT(hudEl.s, d.score(R).toLocaleString(), 's');
  setT(hudEl.a, R.st.shots ? Math.round(acc(R) * 100) + '%' : '–', 'a');
  setT(hudEl.x, String(d.x(R)), 'x');
  setT(hudEl.fps, S.showFps ? fpsV + ' fps' : '', 'f');
  if (s) {
    const am = s.def.inf ? '∞' : String(s.ammo), key = am + '/' + s.magSize + s.reloadT + S.infAmmo;
    if (hudCache.am !== key) { hudCache.am = key; hudEl.am.innerHTML = s.def.inf ? '∞' : S.infAmmo ? `${s.ammo}<span> / ∞</span>` : `${s.ammo}<span> / ${s.magSize}</span>`; hudEl.am.style.color = s.reloadT > 0 ? '#ff6a5a' : s.ammo <= Math.ceil(s.magSize * .25) ? '#ffd34d' : ''; }
    setT(hudEl.wn, s.def.n + (s.opt.z.length > 1 ? '  ' + curZoom(s) + 'x' : ''), 'wn');
    const pk = WS.slot + s.def.n + WS.slots.length;
    if (hudCache.pk !== pk) {
      hudCache.pk = pk;
      const lv = slotLevels(s.cfg);
      hudEl.pips.innerHTML = lv.map(l => `<i style="background:${RAR[l]}"></i>`).join('');
      hudEl.sl.innerHTML = WS.slots.length > 1 ? WS.slots.map((x, i) => `<span class="${i === WS.slot ? 'on' : ''}">${i + 1}  ${esc(x.def.n.split(' ')[0])}</span>`).join('') : '';
      hudEl.keys.innerHTML = (d.w ? '' : '<kbd>R</kbd> reload &nbsp; ' + (WS.slots.length > 1 ? '<kbd>1</kbd><kbd>2</kbd> swap &nbsp; ' : '')) + (d.move ? '<kbd>WASD</kbd> move &nbsp; ' : '') + '<kbd>T</kbd> restart &nbsp; <kbd>Esc</kbd> pause';
    }
    hudEl.rl.style.display = s.reloadT > 0 ? 'block' : 'none';
    if (s.reloadT > 0) hudEl.rl.firstChild.style.width = ((1 - s.reloadT / s.reloadDur) * 100) + '%';
  }
  if (R.state === 'count') { hudEl.cnt.style.display = 'block'; setT(hudEl.cnt, String(Math.ceil(R.cnt / .6)), 'c'); }
  else hudEl.cnt.style.display = 'none';
}

// ================= MAIN LOOP =================
let last = performance.now(), lastBeep = 0, frameNo = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt > .1) dt = .1; if (dt <= 0) dt = .0001;
  fpsT += dt; fpsN++; if (fpsT > .5) { fpsV = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  try {
    if (RUN) {
      const st = RUN.state;
      if (st === 'count') {
        const b = Math.ceil(RUN.cnt / .6); RUN.cnt -= dt; const b2 = Math.ceil(RUN.cnt / .6);
        if (b2 !== b && b2 > 0) SND.beep();
        updatePlayer(dt); updWeapon(dt, false); TARGETS.forEach(t => t.update && t.update(dt));
        if (RUN.cnt <= 0) { RUN.state = 'run'; SND.beep(true); IN.click = false; }
      } else if (st === 'run') {
        RUN.el += dt;
        updatePlayer(dt); updWeapon(dt, true);
        RUN.def.tick && RUN.def.tick(RUN, dt);
        TARGETS.forEach(t => t.update && t.update(dt));
        updBullets(dt);
        if (RUN.el >= RUN.dur) endRun();
      }
    } else {
      showT += dt;
      camera.position.set(Math.sin(showT * .07) * 1.2, 1.75, 3.5);
      camera.rotation.set(-.035, Math.sin(showT * .11) * .2 + .05, 0);
      TARGETS.forEach(t => t.update && t.update(dt));
    }
    updFx(dt);
  } catch (err) { console.error(err); }
  frameNo++;
  if (renderer.shadowMap.enabled && frameNo % Q().every === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  drawUI(); hud();
}

// ================= SCREENS / MENUS =================
function showScreen(n) { ['menu', 'ready', 'pause', 'results'].forEach(x => $(x).classList.toggle('show', x === n)); }
let tab = 'drills', cat = 'All', loSlot = 0;
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.tab; SND.ui(); renderMenu(); });
function renderMenu() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + tab));
  renderKit(); renderSensbox();
  if (tab === 'drills') renderCards(); if (tab === 'loadout') renderLoadout(); if (tab === 'settings') renderSettings(); if (tab === 'stats') renderStats();
}
function renderKit() {
  $('kit').innerHTML = '<div class="lab">Loadout</div>' + LO.map((l, i) => {
    const d = WEAPONS[l.w], o = OPTICS[l.optic] || OPTICS.iron, lv = slotLevels(l);
    return `<div class="kitw glass" data-i="${i}"><i style="background:${AMMO[d.am]}"></i><div><div class="n">${esc(d.n)}</div><div class="a">${esc(o.n)}${lv.length ? ' · ' + lv.map(x => `<span style="color:${RAR[x]}">●</span>`).join('') : ''}</div></div></div>`;
  }).join('');
}
$('kit').addEventListener('click', e => { const k = e.target.closest('.kitw'); if (!k) return; loSlot = +k.dataset.i; tab = 'loadout'; renderMenu(); });
function renderSensbox() { $('sensbox').innerHTML = `Sens <b>${S.sens}</b> · <b>${S.dpi}</b> DPI · <b>${cm360().toFixed(1)}</b> cm/360 · FOV <b>${S.fov}</b>`; }
$('freeBtn').onclick = () => { audioInit(); openDrill('free'); };

const ICONS = {
  grid: '<circle cx="12" cy="14" r="5"/><circle cx="32" cy="10" r="5"/><circle cx="26" cy="32" r="5"/>',
  dot: '<circle cx="22" cy="22" r="14" fill="none" stroke-dasharray="4 5"/><circle cx="29" cy="15" r="4"/>',
  orbit: '<path d="M6 30 C14 6, 30 40, 38 12" fill="none"/><circle cx="38" cy="12" r="5"/>',
  strafe: '<path d="M10 22h24M10 22l5-5M10 22l5 5M34 22l-5-5M34 22l-5 5" fill="none"/><circle cx="22" cy="10" r="4"/>',
  burst: '<path d="M22 4v8M22 32v8M4 22h8M32 22h8M9 9l6 6M35 35l-6-6M35 9l-6 6M9 35l6-6" fill="none"/><circle cx="22" cy="22" r="4"/>',
  spray: '<circle cx="22" cy="24" r="16" fill="none"/><circle cx="22" cy="24" r="3"/><circle cx="24" cy="17" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="26" cy="8" r="2"/>',
  three: '<circle cx="9" cy="22" r="4"/><circle cx="22" cy="14" r="4"/><circle cx="35" cy="24" r="4"/><path d="M9 22L22 14L35 24" fill="none" stroke-dasharray="3 3"/>',
  peek: '<rect x="6" y="8" width="16" height="30" rx="2"/><circle cx="29" cy="16" r="4"/><path d="M26 22h7v14h-7" fill="none"/>',
  scope: '<circle cx="22" cy="22" r="15" fill="none"/><path d="M22 4v12M22 28v12M4 22h12M28 22h12" fill="none"/>',
  range: '<path d="M4 38L18 14L26 26L32 18L40 38Z" fill="none"/><circle cx="32" cy="8" r="3"/>',
  duel: '<path d="M8 36L26 18M18 8l18 18M36 36L18 18M26 8L8 26" fill="none"/>'
};
const CATCOL = { Flick: '#e0393a', Track: '#34c6ff', Combat: '#f0c23b', Duel: '#ff7a3a', Recoil: '#a44cf0', Sandbox: '#3fae95' };
function renderCards() {
  const cats = ['All', 'Duel', 'Flick', 'Track', 'Combat', 'Recoil', 'Sandbox'];
  $('cats').innerHTML = cats.map(c => `<button class="${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
  $('cards').innerHTML = DRILLS.filter(d => cat === 'All' || d.cat === cat).map(d => {
    const pb = PB[d.id], runs = (HIST[d.id] || []).length, col = CATCOL[d.cat];
    return `<div class="card glass cut" data-id="${d.id}" tabindex="0"><span class="cat" style="color:${col}">${d.cat}</span>
      <svg class="ic" viewBox="0 0 44 44" fill="${col}" stroke="${col}" stroke-width="2.4" stroke-linecap="round">${ICONS[d.ic]}</svg>
      <h3>${esc(d.n)}</h3><p>${esc(d.desc)}</p>
      <div class="ft"><span>${d.w ? 'Trainer weapon' : 'Your loadout'}${runs ? ' · ' + runs + ' runs' : ''}</span><span>${pb ? 'Best <b>' + pb.score.toLocaleString() + '</b>' : 'No runs yet'}</span></div></div>`;
  }).join('');
}
$('cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; renderCards(); } });
$('cards').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) { audioInit(); SND.ui(); openDrill(c.dataset.id); } });
$('cards').addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest('.card'); if (c) openDrill(c.dataset.id); } });

// ---- loadout
function effRpm(d, l) { const r = d.rpm * (d.bolt && l ? BOLT[l.bolt || 0] : 1); return d.mode === 'burst' ? d.burst * 60 / ((d.burst - 1) * 60 / r + d.bdelay + 60 / r) : r; }
function wstats(l) {
  const d = WEAPONS[l.w], pel = d.pel || 1, mi = d.mag.length > 1 ? (l.mag || 0) : 0, rpm = effRpm(d, l);
  const adsM = d.stock === 1 ? STOCK_ADS[l.stock || 0] : d.stock === 2 ? SSTOCK_ADS[l.stock || 0] : 1;
  return {
    body: d.dmg * pel, head: Math.round(d.dmg * (d.head + (l.hop === 'skull' ? .35 : 0))) * pel, rpm: Math.round(rpm), dps: Math.round(d.dmg * pel * rpm / 60),
    mag: d.mag[mi], rl: d.rl[0] * MAG_RL[mi], vel: d.vel, ads: Math.round(d.ads * adsM * 1000),
    hip: d.hip * (d.stock === 1 ? STOCK_HIP[l.stock || 0] : 1) * (d.laser ? LASER[l.laser || 0] : 1)
  };
}
const MAXS = (() => { const m = { body: 0, head: 0, rpm: 0, dps: 0, mag: 0, rl: 0, vel: 0, ads: 0 }; PLAYABLE.forEach(k => { const s = wstats({ w: k, mag: 3, stock: 0, bolt: 3 }); for (const x in m) m[x] = Math.max(m[x], s[x]); }); return m; })();
function slotLevels(l) { const d = WEAPONS[l.w], lv = []; if (d.barrel) lv.push(l.barrel || 0); if (d.laser) lv.push(l.laser || 0); if (d.mag.length > 1) lv.push(l.mag || 0); if (d.stock) lv.push(l.stock || 0); if (d.bolt) lv.push(l.bolt || 0); return lv; }
function setWeapon(k) {
  const old = LO[loSlot], d = WEAPONS[k];
  LO[loSlot] = normSlot({ w: k, barrel: old.barrel || 3, laser: old.laser || 3, mag: old.mag != null ? old.mag : 3, stock: old.stock || 3, bolt: old.bolt || 3, hop: '', optic: d.opt.includes(old.optic) ? old.optic : d.opt.includes('hcog') ? 'hcog' : d.opt[0] });
  save(); renderLoadout(); renderKit();
}
const ATT = [
  ['barrel', 'Barrel', d => d.barrel, 'Barrel stabilizer: less recoil'],
  ['laser', 'Laser sight', d => d.laser, 'Tighter hipfire'],
  ['mag', 'Magazine', d => d.mag.length > 1, 'More rounds, faster reload'],
  ['stock', 'Stock', d => d.stock, null],
  ['bolt', 'Shotgun bolt', d => d.bolt, 'Faster fire rate']
];
function renderLoadout() {
  $('slots').innerHTML = LO.map((l, i) => `<button class="slot glass ${i === loSlot ? 'on' : ''}" data-i="${i}"><small>${i ? 'Secondary · key 2' : 'Primary · key 1'}</small><span>${esc(WEAPONS[l.w].n)}</span></button>`).join('');
  const l = LO[loSlot];
  $('wlist').innerHTML = CLASSES.map(c => `<h4>${c}</h4>` + PLAYABLE.filter(k => WEAPONS[k].cls === c).map(k => `<button class="wbtn ${k === l.w ? 'on' : ''}" data-w="${k}"><i style="background:${AMMO[WEAPONS[k].am]}"></i>${esc(WEAPONS[k].n)}</button>`).join('')).join('');
  const d = WEAPONS[l.w], st = wstats(l);
  const bars = [['Body damage', st.body, MAXS.body, st.body + (d.pel ? ' (' + d.pel + '×' + d.dmg + ')' : '')], ['Headshot', st.head, MAXS.head, st.head], ['Fire rate', st.rpm, MAXS.rpm, st.rpm + ' rpm'], ['Body DPS', st.dps, MAXS.dps, st.dps], ['Magazine', st.mag, 60, st.mag], ['Reload', 4.5 - st.rl, 4.5, st.rl.toFixed(2) + 's'], ['Hipfire', 7 - st.hip, 7, st.hip.toFixed(1) + '°'], ['ADS speed', 400 - st.ads, 400, st.ads + ' ms']];
  const tiers = key => `<div class="tiers" data-k="${key}">` + [0, 1, 2, 3].map(i => `<button class="${(l[key] || 0) === i ? 'on' : ''}" data-v="${i}" style="--c:${RAR[i]}">${RARN[i]}</button>`).join('') + '</div>';
  const attRows = ATT.filter(a => a[2](d)).map(([k, n, , hint]) => `<div class="row"><span>${k === 'stock' && d.stock === 2 ? 'Sniper stock' : n}</span><div>${tiers(k)}<div class="hint">${esc(k === 'stock' ? (d.stock === 2 ? 'Faster ADS, less scope sway' : 'Faster ADS and swap, tighter hipfire') : hint)}</div></div></div>`).join('');
  const hopRow = d.hop.length ? `<div class="row"><span>Hop-up</span><div><div class="tiers" data-k="hop"><button class="${!l.hop ? 'on' : ''}" data-v="" style="--c:#7b828c">None</button>${d.hop.map(h => `<button class="${l.hop === h ? 'on' : ''}" data-v="${h}" style="--c:${RAR[4]}">${esc(HOPS[h].n)}</button>`).join('')}</div><div class="hint">${esc(l.hop ? HOPS[l.hop].d : 'Gold hop-ups change how the gun works.')}</div></div></div>` : '';
  const noSlots = ['barrel', 'laser', 'stock'].filter(k => !d[k]).map(k => k === 'laser' ? 'laser' : k).join(', ');
  $('wdet').innerHTML = `<div>
    <h3>${esc(d.n)}</h3><div class="wsub">${d.cls} · ${d.mode === 'auto' ? 'Automatic' : d.mode === 'burst' ? d.burst + '-round burst' : 'Single fire'}${d.spin ? ' · spins up' : ''}${d.charge ? ' · charge-up' : ''}<span class="ammo-tag" style="background:${AMMO[d.am]}">${d.am}</span></div>
    <div class="bars">${bars.map(b => `<div class="bar"><span>${b[0]}</span><div><i style="width:${clamp(b[1] / b[2] * 100, 4, 100)}%"></i></div><b>${b[3]}</b></div>`).join('')}</div>
    <div class="att">
      <div class="row"><span>Optic</span><div class="tiers" data-k="optic">${d.opt.map(o => `<button class="${l.optic === o ? 'on' : ''}" data-v="${o}" style="--c:${RAR[OPTICS[o].rar] || '#e8e8e8'}">${esc(OPTICS[o].n)}</button>`).join('')}</div></div>
      ${attRows}${hopRow}
      ${d.fixed ? '<div class="hint">Care package weapon: fixed optic, no attachments.</div>' : ''}
    </div></div>
    <div class="rec"><div><h3 style="font-size:24px">Recoil pattern</h3><canvas id="recCv"></canvas><small id="recTxt"></small></div><div><h3 style="font-size:24px">Your build</h3><canvas id="gunCv" style="aspect-ratio:4/3"></canvas></div></div>`;
  drawRecoil(l); drawGunPreview(l);
}
$('slots').addEventListener('click', e => { const b = e.target.closest('.slot'); if (b) { loSlot = +b.dataset.i; renderLoadout(); } });
$('wlist').addEventListener('click', e => { const b = e.target.closest('.wbtn'); if (b) { SND.ui(); setWeapon(b.dataset.w); } });
$('wdet').addEventListener('click', e => {
  const b = e.target.closest('.tiers button'); if (!b || b.disabled) return;
  const k = b.parentElement.dataset.k; LO[loSlot][k] = (k === 'optic' || k === 'hop') ? b.dataset.v : +b.dataset.v; LO[loSlot] = normSlot(LO[loSlot]); SND.ui(); save(); renderLoadout(); renderKit();
});
// side-on preview of the gun with its attachments (one small shared WebGL canvas)
let PV = null;
function drawGunPreview(l) {
  const cv = $('gunCv'); if (!cv) return;
  try {
    if (!PV) {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xe8eeff, 0x40342a, 2)); const dl = new THREE.DirectionalLight(0xffffff, 2.4); dl.position.set(1, 1.5, 1.2); sc.add(dl);
      const cam = new THREE.PerspectiveCamera(26, 4 / 3, .05, 20); PV = { r, sc, cam, g: null };
    }
    const W = cv.clientWidth || 280, H = Math.round(W * .75), dpr = Math.min(2, devicePixelRatio || 1);
    PV.r.setPixelRatio(dpr); PV.r.setSize(W, H, false);
    if (PV.g) { PV.sc.remove(PV.g); PV.g.traverse(o => o.geometry && o.geometry.dispose()); }
    const info = buildGunModel(l.w, l); PV.g = info.g; PV.sc.add(PV.g);
    const box = new THREE.Box3().setFromObject(PV.g), c = box.getCenter(new V3()), s = box.getSize(new V3()), len = Math.max(s.z, s.y * 1.6);
    PV.g.position.sub(c); PV.g.rotation.y = 0;
    PV.cam.aspect = W / H; PV.cam.position.set(-len * 2.2, len * .35, -len * .55); PV.cam.lookAt(0, 0, 0); PV.cam.updateProjectionMatrix();
    PV.r.render(PV.sc, PV.cam);
    cv.width = W * dpr; cv.height = H * dpr; const c2 = cv.getContext('2d'); c2.clearRect(0, 0, cv.width, cv.height); c2.drawImage(PV.r.domElement, 0, 0, cv.width, cv.height);
  } catch (e) { console.warn(e); }
}
function drawRecoil(l) {
  const cv = $('recCv'); if (!cv) return; const d = WEAPONS[l.w];
  const W = cv.clientWidth || 280, H = cv.clientHeight || 373, dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const n = d.mode === 'semi' ? 1 : Math.min(wstats(l).mag, 40), bl = d.barrel ? BARREL[l.barrel || 0] : 1;
  const pts = [[0, 0]]; let x = 0, y = 0;
  for (let i = 0; i < n; i++) { const [p, yy] = PAT[d.pat](i); x += yy * bl; y += p * bl; pts.push([x, y]); }
  const maxY = Math.max(4, ...pts.map(p => p[1])), maxX = Math.max(1.5, ...pts.map(p => Math.abs(p[0])));
  const sc = Math.min((H - 40) / maxY, (W / 2 - 20) / maxX), ox = W / 2, oy = H - 22;
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1;
  for (let g = 0; g <= maxY; g += 1) { c.beginPath(); c.moveTo(10, oy - g * sc); c.lineTo(W - 10, oy - g * sc); c.stroke(); }
  c.beginPath(); c.moveTo(ox, 10); c.lineTo(ox, H - 10); c.stroke();
  c.strokeStyle = 'rgba(224,57,58,.55)'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(ox + p[0] * sc, oy - p[1] * sc) : c.moveTo(ox, oy)); c.stroke();
  pts.forEach((p, i) => { const t = i / pts.length; c.fillStyle = `hsl(${lerp(50, 0, t)},90%,${lerp(70, 55, t)}%)`; c.beginPath(); c.arc(ox + p[0] * sc, oy - p[1] * sc, i ? 3.2 : 4.5, 0, 7); c.fill(); });
  c.fillStyle = '#98a0aa'; c.font = '12px B, sans-serif'; c.fillText('1° grid · shots go up', 10, H - 6);
  let txt;
  if (d.mode === 'semi') txt = `About ${(PAT[d.pat](0)[0] * bl).toFixed(1)}° of kick per shot, ${d.ret ? 'most of which settles back' : ''}. Reset your aim between shots.`;
  else {
    const third = Math.max(1, Math.floor(n / 3)), ph = [0, 1, 2].map(j => { let s = 0; for (let i = j * third; i < Math.min(n, (j + 1) * third); i++) s += PAT[d.pat](i)[1]; return s * bl; });
    const dirs = ph.map(v => Math.abs(v) < .25 ? '' : v > 0 ? 'left' : 'right');
    const parts = []; dirs.forEach(dd => { if (dd && parts[parts.length - 1] !== dd) parts.push(dd); });
    txt = `To control it, pull down${parts.length ? ' and drift ' + parts.join(', then ') : ' and stay centred'}. Barrel ${d.barrel ? RARN[l.barrel || 0] : 'n/a'}.`;
  }
  $('recTxt').textContent = txt;
}

// ---- settings
const SET_SCHEMA = [
  ['Mouse', [
    { k: 'sens', l: 'Sensitivity', t: 'num', min: .1, max: 10, step: .01, hint: 'Same number as Apex\'s Mouse Sensitivity.' },
    { k: 'dpi', l: 'Mouse DPI', t: 'num', min: 100, max: 6400, step: 50 },
    { k: 'adsMult', l: 'ADS multiplier', t: 'num', min: .2, max: 3, step: .05, show: () => !S.perOptic },
    { k: 'perOptic', l: 'Per-optic ADS', t: 'tog' },
    ...ZB.map(z => ({ k: 'optic.' + z, l: z + 'x optic', t: 'num', min: .2, max: 3, step: .05, show: () => S.perOptic })),
    { k: 'adsMode', l: 'Aim down sights', t: 'seg', o: [['hold', 'Hold'], ['toggle', 'Toggle']] },
    { k: 'rawInput', l: 'Raw input', t: 'tog', hint: 'Ignores Windows mouse acceleration, like Apex.' },
    { k: 'invertY', l: 'Invert Y', t: 'tog' }
  ]],
  ['Display', [
    { k: 'fov', l: 'Field of view', t: 'num', min: 70, max: 110, step: 1, hint: 'Same as Apex\'s FOV slider.' },
    { k: 'quality', l: 'Graphics', t: 'seg', o: [['perf', 'Performance'], ['balanced', 'Balanced'], ['quality', 'Quality']], hint: 'Performance gives the highest FPS, especially when scoped in.' },
    { k: 'renderScale', l: 'Render scale', t: 'seg', o: [[.6, '60%'], [.8, '80%'], [1, '100%'], [1.25, '125%']] },
    { k: 'shadows', l: 'Shadows', t: 'tog' }, { k: 'showFps', l: 'FPS counter', t: 'tog' },
    { k: 'tracers', l: 'Bullet tracers', t: 'tog' }, { k: 'viewmodel', l: 'Show weapon', t: 'tog' }, { k: 'hands', l: 'Show hands', t: 'tog' }
  ]],
  ['Crosshair', [
    { k: 'xhStyle', l: 'Style', t: 'seg', o: [['apex', 'Apex'], ['cross', 'Cross'], ['dot', 'Dot'], ['circle', 'Circle']] },
    { k: 'xhColor', l: 'Colour', t: 'col', o: ['#7dfc6a', '#ffffff', '#ff3b3b', '#3ff2ff', '#ffe14d', '#ff4dff'] },
    { k: 'xhSize', l: 'Size', t: 'num', min: .5, max: 2.5, step: .1 }, { k: 'xhOutline', l: 'Outline', t: 'tog' }
  ]],
  ['Bots', [
    { k: 'botDiff', l: 'Difficulty', t: 'seg', o: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['pred', 'Pred'], ['custom', 'Custom']], hint: 'Presets fill in the sliders below. Changing a slider switches to Custom.' },
    { k: 'dummyShield', l: 'Bot shield', t: 'seg', o: SHIELDS.map(s => [s.v, s.n]) },
    { k: 'dummySpeed', l: 'Bot speed', t: 'seg', o: [[.7, 'Slow'], [1, 'Normal'], [1.3, 'Fast'], [1.65, 'Octane']] },
    { k: 'botStrafe', l: 'Strafing', t: 'seg', o: [[0, 'Off'], [1, 'Wide'], [2, 'ADAD'], [3, 'Jitter']] },
    { k: 'botCrouch', l: 'Crouch spam', t: 'seg', o: [[0, 'Off'], [.3, 'Some'], [.6, 'Lots']] },
    { k: 'botJump', l: 'Jumping', t: 'tog' },
    { k: 'botAcc', l: 'Bot accuracy %', t: 'num', min: 5, max: 90, step: 1, hint: '1v1 only. Your strafing and range lower it further.' },
    { k: 'botReact', l: 'Reaction ms', t: 'num', min: 100, max: 900, step: 10, hint: '1v1 only. How long you must be visible before it shoots.' },
    { k: 'botHeal', l: 'Bot heals', t: 'tog', hint: '1v1 only. Pops shield cells if you stop pressuring it.' }
  ]],
  ['1v1 Duel', [
    { k: 'botWeapon', l: 'Bot weapon', t: 'sel', o: () => [['random', 'Random each round'], ['match', 'Same as your primary']].concat(PLAYABLE.filter(k => k !== 'kraber').map(k => [k, WEAPONS[k].n])) },
    { k: 'duelRange', l: 'Start range', t: 'seg', o: [['close', 'Close'], ['mid', 'Mid'], ['long', 'Long'], ['mixed', 'Mixed']] },
    { k: 'duelRounds', l: 'First to', t: 'seg', o: [[3, '3'], [5, '5'], [7, '7']] },
    { k: 'playerShield', l: 'Your shield', t: 'seg', o: SHIELDS.map(s => [s.v, s.n]) }
  ]],
  ['Targets', [
    { k: 'targetSize', l: 'Target size', t: 'seg', o: [[.75, 'Small'], [1, 'Medium'], [1.3, 'Large']] },
    { k: 'drillTime', l: 'Drill length', t: 'seg', o: [[30, '30s'], [60, '60s'], [90, '90s'], [120, '120s']] },
    { k: 'infAmmo', l: 'Unlimited ammo', t: 'tog', hint: 'Never reload. R still reloads if you want to practise it.' },
    { k: 'playerMove', l: 'Allow movement', t: 'tog', hint: 'WASD, Space and C in combat drills.' }
  ]],
  ['Feedback', [
    { k: 'dmgNums', l: 'Damage numbers', t: 'tog' }, { k: 'stackNums', l: 'Stack numbers', t: 'tog' },
    { k: 'hitmarkers', l: 'Hit markers', t: 'tog' }, { k: 'bars', l: 'Shield bars', t: 'tog' }
  ]],
  ['Audio', [
    { k: 'volume', l: 'Master volume', t: 'num', min: 0, max: 1, step: .05 }, { k: 'gunVol', l: 'Gun volume', t: 'num', min: 0, max: 1, step: .05 },
    { k: 'hitsound', l: 'Hit sound', t: 'seg', o: [['apex', 'Apex'], ['click', 'Click'], ['off', 'Off']] }
  ]]
];
const getS = k => k.startsWith('optic.') ? S.optic[k.slice(6)] : S[k];
function setS(k, v) {
  if (k.startsWith('optic.')) S.optic[k.slice(6)] = v; else S[k] = v;
  if (k === 'botDiff' && BOT_PRESETS[v]) Object.assign(S, BOT_PRESETS[v]);
  if (['botAcc', 'botReact', 'botStrafe', 'botCrouch'].includes(k)) { const p = BOT_PRESETS[S.botDiff]; if (p && p[k] !== v) S.botDiff = 'custom'; }
  if (k === 'renderScale' || k === 'quality') resize();
  if (k === 'quality') { const n = Q().sm; sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.needsUpdate = true; }
  if (k === 'shadows') { renderer.shadowMap.enabled = v; renderer.shadowMap.needsUpdate = true; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
  if ((k === 'volume') && AU.master) AU.master.gain.value = v;
  if (k === 'fov' && !RUN) { camera.fov = vfovFromApex(v); camera.updateProjectionMatrix(); }
  save(); renderSensbox(); updCalc();
}
function ctlHTML(it) {
  const v = getS(it.k);
  if (it.t === 'num') return `<input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-k="${it.k}"><input type="number" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-k="${it.k}">`;
  if (it.t === 'tog') return `<button class="tog ${v ? 'on' : ''}" data-k="${it.k}" aria-pressed="${!!v}" aria-label="${esc(it.l)}"></button>`;
  if (it.t === 'seg') return `<div class="seg" data-k="${it.k}">${it.o.map(o => `<button class="${o[0] === v ? 'on' : ''}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  if (it.t === 'sel') return `<select data-k="${it.k}" class="sel">${it.o().map(o => `<option value="${esc(o[0])}" ${o[0] === v ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  if (it.t === 'col') return `<div class="seg" data-k="${it.k}">${it.o.map(o => `<button class="sw ${o === v ? 'on' : ''}" data-v="${o}" style="background:${o}" aria-label="${o}"></button>`).join('')}</div>`;
}
function rowsHTML(items) { return items.filter(it => !it.show || it.show()).map(it => `<div class="srow"><label>${esc(it.l)}</label><div class="ctl">${ctlHTML(it)}</div></div>${it.hint ? `<p class="hint" style="margin:-6px 0 6px 140px">${esc(it.hint)}</p>` : ''}`).join(''); }
function renderSettings() {
  $('sets').innerHTML = SET_SCHEMA.map(([n, items]) => `<div class="sec glass">
    <h3>${n}</h3>${rowsHTML(items)}${n === 'Mouse' ? '<div class="calc" id="calc"></div>' : ''}</div>`).join('') +
    `<div class="sec glass"><h3>Controls</h3><div class="keys">
    <kbd>Left click</kbd><span>Fire</span><kbd>Right click</kbd><span>Aim down sights</span><kbd>R</kbd><span>Reload</span>
    <kbd>1</kbd><span>Primary</span><kbd>2</kbd><span>Secondary</span><kbd>Scroll</kbd><span>Swap weapon, or zoom a variable optic while aiming</span>
    <kbd>W A S D</kbd><span>Move (combat drills)</span><kbd>Space</kbd><span>Jump</span><kbd>C</kbd><span>Crouch (Left Ctrl in the desktop app)</span>
    <kbd>T</kbd><span>Restart drill</span><kbd>Esc</kbd><span>Pause</span></div></div>`;
  updCalc();
}
function updCalc() {
  const el = $('calc'); if (!el) return;
  const hip = vfovFromApex(S.fov), bits = [1, 2, 3, 4, 6, 8].map(z => { const ads = 2 * Math.atan(Math.tan(hip * D2R / 2) / (z === 1 ? 1.2 : z)) * R2D, zr = Math.tan(ads * D2R / 2) / Math.tan(hip * D2R / 2), m = S.perOptic ? S.optic[z] : S.adsMult; return `${z}x <b>${(cm360() / (zr * m)).toFixed(0)}</b>`; });
  el.innerHTML = `Hipfire <b>${cm360().toFixed(1)} cm/360</b> &nbsp;·&nbsp; ${(S.sens * S.dpi).toFixed(0)} eDPI<br>ADS cm/360: ${bits.join(' · ')}`;
}
function bindSettings(root, rerender) {
  root.addEventListener('change', e => { const i = e.target; if (i.tagName === 'SELECT' && i.dataset.k) { setS(i.dataset.k, i.value); SND.ui(); } });
  root.addEventListener('input', e => { const i = e.target; if (!i.dataset.k || i.tagName !== 'INPUT') return; const v = +i.value; if (isNaN(v)) return; setS(i.dataset.k, v); root.querySelectorAll(`input[data-k="${i.dataset.k}"]`).forEach(x => { if (x !== i) x.value = v; }); });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('tog')) { const k = b.dataset.k; setS(k, !getS(k)); SND.ui(); rerender(); return; }
    const seg = b.closest('.seg'); if (seg) { const k = seg.dataset.k, raw = b.dataset.v, v = isNaN(+raw) ? raw : +raw; setS(k, v); SND.ui(); rerender(); }
  });
}
bindSettings($('sets'), renderSettings);
$('resetSet').onclick = () => { Object.assign(S, JSON.parse(JSON.stringify(DEFAULTS))); setS('renderScale', S.renderScale); setS('shadows', S.shadows); renderSettings(); };

// ---- stats
function renderStats() {
  const a = LIFE.shots ? Math.round(LIFE.hits / LIFE.shots * 100) : 0;
  $('life').innerHTML = [['Runs', LIFE.runs], ['Time trained', Math.floor(LIFE.secs / 60) + 'm'], ['Shots fired', LIFE.shots.toLocaleString()], ['Accuracy', a + '%'], ['Knocks', LIFE.kills.toLocaleString()], ['Damage', LIFE.dmg.toLocaleString()]].map(x => `<div class="glass"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
  $('stbl').innerHTML = '<thead><tr><th>Drill</th><th style="text-align:right">Best</th><th style="text-align:right">Best acc</th><th style="text-align:right">Runs</th><th>Recent</th><th>Last weapon</th></tr></thead><tbody>' + DRILLS.map(d => {
    const h = HIST[d.id] || [], pb = PB[d.id], v = h.slice(-12).map(x => x.s), mx = Math.max(1, ...v), mn = Math.min(...v, mx);
    const sp = v.length > 1 ? `<svg width="120" height="26" viewBox="0 0 120 26"><polyline fill="none" stroke="#e0393a" stroke-width="2" points="${v.map((s, i) => (i / (v.length - 1) * 116 + 2) + ',' + (24 - (s - mn) / ((mx - mn) || 1) * 20)).join(' ')}"/></svg>` : '<span style="color:#98a0aa">–</span>';
    return `<tr><td><b>${esc(d.n)}</b></td><td class="n">${pb ? pb.score.toLocaleString() : '–'}</td><td class="n">${pb ? pb.a + '%' : '–'}</td><td class="n">${h.length}</td><td>${sp}</td><td>${h.length ? esc(h[h.length - 1].w) : '–'}</td></tr>`;
  }).join('') + '</tbody>';
}
let clearArm = false;
$('clearStats').onclick = e => {
  if (!clearArm) { clearArm = true; e.target.textContent = 'Click again to confirm'; setTimeout(() => { clearArm = false; e.target.textContent = 'Clear history'; }, 3000); return; }
  for (const k in PB) delete PB[k]; for (const k in HIST) delete HIST[k]; Object.assign(LIFE, { shots: 0, hits: 0, kills: 0, runs: 0, secs: 0, dmg: 0 }); save(); clearArm = false; e.target.textContent = 'Clear history'; renderStats();
};

// ---- overlays
$('ready').addEventListener('click', e => { if (e.target.closest('#rBack')) return; lockPointer(); });
$('rBack').onclick = () => quitToMenu();
$('pResume').onclick = () => lockPointer();
$('pRestart').onclick = () => { const id = RUN.def.id; openDrill(id); lockPointer(); };
$('pLoadout').onclick = () => { tab = 'loadout'; quitToMenu(); };
$('pQuit').onclick = () => quitToMenu();
$('xRetry').onclick = () => { const id = RUN.def.id; openDrill(id); lockPointer(); };
$('xMenu').onclick = () => quitToMenu();
const QUICK = [SET_SCHEMA[0][1][0], SET_SCHEMA[0][1][2], SET_SCHEMA[1][1][0]];
function buildQuick() { $('pQuick').innerHTML = rowsHTML(QUICK.map(q => Object.assign({}, q, { show: null, hint: null }))); }
bindSettings($('pQuick'), buildQuick);
addEventListener('keydown', e => {
  if (locked) return;
  if (e.key === 'Escape' && RUN && (RUN.state === 'ready' || RUN.state === 'done')) quitToMenu();
  if (e.key === 'Enter' && RUN && RUN.state === 'done') $('xRetry').click();
});

// ================= DESKTOP UPDATER =================
if (window.cometApp) {
  const el = $('upd'); el.hidden = false;
  window.cometApp.onStatus(st => {
    const v = st.version ? 'v' + esc(st.version) : '';
    const dot = c => `<i style="background:${c}"></i>`;
    if (st.state === 'checking') el.innerHTML = dot('#7b828c') + v + ' · checking for updates…';
    else if (st.state === 'downloading') el.innerHTML = dot('#3b8df0') + 'Downloading v' + esc(st.latest) + '…';
    else if (st.state === 'ready') { el.innerHTML = dot('#f0c23b') + `<span>v${esc(st.latest)} is ready</span><button id="updGo">Update now</button>`; $('updGo').onclick = () => { if (!RUN) window.cometApp.apply(); }; }
    else if (st.state === 'offline') el.innerHTML = dot('#7b828c') + v + ' · offline, using this version';
    else el.innerHTML = dot('#3fae95') + v + ' · up to date';
  });
}

// ================= BOOT =================
resize();
renderer.shadowMap.enabled = S.shadows;
setupShowcase();
renderMenu();
requestAnimationFrame(frame);
window.__comet = { IN, S, LO, PLAYABLE, WEAPONS, openDrill, get RUN() { return RUN; }, P, WS, TARGETS: () => TARGETS, fire: () => fire(cur()), endRun, onLock, beginCount };
})();
