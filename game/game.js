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

const OPTICS = {
  iron: { n: 'Iron sights', z: [1.1], ret: 'iron' },
  holo: { n: '1x Holo', z: [1.1], ret: 'holo' },
  hcog: { n: '1x HCOG Classic', z: [1.2], ret: 'hcog' },
  vholo: { n: '1x–2x Variable Holo', z: [1.1, 2], ret: 'holo' },
  bruiser: { n: '2x HCOG Bruiser', z: [2], ret: 'bruiser' },
  ranger: { n: '3x HCOG Ranger', z: [3], ret: 'ranger', scope: 1 },
  aog: { n: '2x–4x Variable AOG', z: [2, 4], ret: 'aog', scope: 1 },
  s6: { n: '6x Sniper', z: [6], ret: 'sniper', scope: 1 },
  s48: { n: '4x–8x Variable Sniper', z: [4, 8], ret: 'sniper', scope: 1 }
};
const ZB = [1, 2, 3, 4, 6, 8];
const zoomBucket = z => ZB.reduce((b, x) => Math.abs(x - z) < Math.abs(b - z) ? x : b, 1);

const BARREL = [1, 0.9, 0.85, 0.8, 0.8];          // recoil multiplier by level
const STOCK_ADS = [1, 0.87, 0.82, 0.76, 0.76];     // ADS time multiplier
const STOCK_HIP = [1, 0.95, 0.9, 0.85, 0.85];      // hipfire spread
const MAG_RL = [1, 0.97, 0.94, 0.9, 0.9];           // reload time

// Recoil patterns: degrees per shot [pitch up, yaw right]
const PAT = {
  r301: i => [i < 5 ? 0.42 : 0.27, (i < 8 ? 0.06 : -0.05) + 0.03 * Math.sin(i * 1.3)],
  flatline: i => [i < 4 ? 0.62 : 0.34, i < 4 ? 0.05 : i < 13 ? -0.26 : 0.24],
  hemlok: i => [0.52, 0.05 * Math.sin(i * 2.1)],
  r99: i => [0.34, i < 6 ? 0.16 : i < 12 ? -0.2 : (Math.floor(i / 3) % 2 ? 0.14 : -0.1)],
  car: i => [0.35, i < 8 ? -0.13 : 0.11],
  volt: i => [i < 6 ? 0.37 : 0.29, 0.05],
  spitfire: i => [i < 10 ? 0.4 : 0.22, i < 10 ? 0.02 : 0.12 * Math.sin(i * 0.6)],
  wingman: () => [2.3, rand(-0.35, 0.35)],
  p2020: () => [0.9, rand(-0.2, 0.2)],
  longbow: () => [2.8, rand(-0.25, 0.25)],
  kraber: () => [4.6, rand(-0.4, 0.4)],
  pk: () => [3.8, rand(-0.4, 0.4)],
  eva: () => [1.6, rand(-0.3, 0.3)],
  trainer: () => [0, 0]
};

// approximate Apex values
const WEAPONS = {
  r301: { n: 'R-301 Carbine', cls: 'Assault rifle', am: 'Light', dmg: 14, head: 1.75, leg: 0.8, rpm: 810, mode: 'auto', mag: [18, 20, 25, 28], rl: [2.4, 3.2], vel: 740, ads: 0.22, hip: 2.4, pat: 'r301', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser', 'ranger', 'aog'], barrel: 1, stock: 1, snd: [190, 0.1, 4200, 1] },
  flatline: { n: 'VK-47 Flatline', cls: 'Assault rifle', am: 'Heavy', dmg: 19, head: 1.75, leg: 0.8, rpm: 600, mode: 'auto', mag: [20, 25, 28, 30], rl: [2.4, 3.1], vel: 700, ads: 0.24, hip: 2.6, pat: 'flatline', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser', 'ranger', 'aog'], barrel: 0, stock: 1, snd: [130, 0.14, 3200, 1.2] },
  hemlok: { n: 'Hemlok Burst AR', cls: 'Assault rifle', am: 'Heavy', dmg: 20, head: 1.75, leg: 0.8, rpm: 930, mode: 'burst', burst: 3, bdelay: 0.3, mag: [18, 21, 24, 27], rl: [2.4, 2.85], vel: 720, ads: 0.24, hip: 2.6, pat: 'hemlok', ret: 0.35, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser', 'ranger', 'aog'], barrel: 1, stock: 1, snd: [140, 0.12, 3400, 1.1] },
  r99: { n: 'R-99 SMG', cls: 'SMG', am: 'Light', dmg: 11, head: 1.5, leg: 0.9, rpm: 1080, mode: 'auto', mag: [20, 22, 24, 27], rl: [1.8, 2.45], vel: 520, ads: 0.18, hip: 1.7, pat: 'r99', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser'], barrel: 1, stock: 1, snd: [240, 0.07, 5000, 0.8] },
  car: { n: 'C.A.R. SMG', cls: 'SMG', am: 'Light', dmg: 13, head: 1.5, leg: 0.9, rpm: 930, mode: 'auto', mag: [19, 21, 23, 26], rl: [1.7, 2.13], vel: 520, ads: 0.18, hip: 1.7, pat: 'car', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser'], barrel: 0, stock: 1, snd: [220, 0.08, 4600, 0.85] },
  volt: { n: 'Volt SMG', cls: 'SMG', am: 'Energy', dmg: 15, head: 1.5, leg: 0.9, rpm: 720, mode: 'auto', mag: [19, 21, 23, 26], rl: [1.44, 2.03], vel: 560, ads: 0.19, hip: 1.6, pat: 'volt', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser'], barrel: 0, stock: 1, snd: [320, 0.09, 6200, 0.7], energy: 1 },
  spitfire: { n: 'M600 Spitfire', cls: 'LMG', am: 'Light', dmg: 19, head: 1.5, leg: 0.8, rpm: 540, mode: 'auto', mag: [35, 40, 45, 50], rl: [3.4, 4.2], vel: 700, ads: 0.3, hip: 2.2, pat: 'spitfire', ret: 0, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser', 'ranger', 'aog'], barrel: 1, stock: 1, snd: [120, 0.15, 3000, 1.3] },
  wingman: { n: 'Wingman', cls: 'Pistol', am: 'Sniper', dmg: 45, head: 2.15, leg: 0.9, rpm: 156, mode: 'semi', mag: [6, 7, 8, 9], rl: [2.1, 2.1], vel: 600, ads: 0.17, hip: 1.4, pat: 'wingman', ret: 0.85, opt: ['iron', 'holo', 'hcog', 'vholo', 'bruiser'], barrel: 0, stock: 0, snd: [110, 0.2, 2600, 1.4] },
  p2020: { n: 'P2020', cls: 'Pistol', am: 'Light', dmg: 18, head: 1.5, leg: 0.9, rpm: 420, mode: 'semi', mag: [10, 12, 14, 16], rl: [1.25, 1.25], vel: 480, ads: 0.15, hip: 1.2, pat: 'p2020', ret: 0.8, opt: ['iron', 'holo', 'hcog', 'vholo'], barrel: 0, stock: 0, snd: [260, 0.08, 5200, 0.7] },
  longbow: { n: 'Longbow DMR', cls: 'Sniper', am: 'Sniper', dmg: 55, head: 2.15, leg: 0.8, rpm: 78, mode: 'semi', mag: [6, 8, 10, 12], rl: [2.66, 3.66], vel: 950, ads: 0.3, hip: 6, pat: 'longbow', ret: 0.9, opt: ['iron', 'hcog', 'bruiser', 'ranger', 'aog', 's6', 's48'], barrel: 1, stock: 1, snd: [90, 0.32, 2200, 1.6] },
  kraber: { n: 'Kraber .50-Cal', cls: 'Sniper', am: 'Care package', dmg: 145, head: 2, leg: 0.8, rpm: 33, mode: 'semi', mag: [4], rl: [3.2, 4.3], vel: 1300, ads: 0.34, hip: 7, pat: 'kraber', ret: 0.9, opt: ['s48'], barrel: 0, stock: 0, fixed: 1, snd: [70, 0.5, 1800, 2] },
  pk: { n: 'Peacekeeper', cls: 'Shotgun', am: 'Shotgun', dmg: 10, pel: 11, head: 1.25, leg: 0.9, rpm: 60, mode: 'semi', mag: [5], rl: [2.6, 2.6], vel: 330, ads: 0.2, hip: 3.4, adsSpread: 2.1, pat: 'pk', ret: 0.9, opt: ['iron', 'holo', 'hcog'], barrel: 0, stock: 1, snd: [80, 0.28, 2000, 1.8] },
  eva: { n: 'EVA-8 Auto', cls: 'Shotgun', am: 'Shotgun', dmg: 6, pel: 8, head: 1.25, leg: 0.9, rpm: 120, mode: 'auto', mag: [8], rl: [2.6, 2.9], vel: 330, ads: 0.2, hip: 3.6, adsSpread: 2.6, pat: 'eva', ret: 0.85, opt: ['iron', 'holo', 'hcog'], barrel: 0, stock: 1, snd: [100, 0.2, 2400, 1.5] },
  trainer: { n: 'Trainer', cls: 'Trainer', am: 'Trainer', dmg: 0, head: 1, leg: 1, rpm: 900, mode: 'semi', mag: [999], rl: [0.1, 0.1], vel: 0, ads: 0.15, hip: 0, pat: 'trainer', ret: 0, opt: ['iron'], hitscan: 1, snd: [600, 0.04, 8000, 0.25], inf: 1 },
  beam: { n: 'Trainer beam', cls: 'Trainer', am: 'Trainer', dmg: 0, head: 1, leg: 1, rpm: 1200, mode: 'auto', mag: [999], rl: [0.1, 0.1], vel: 0, ads: 0.15, hip: 0, pat: 'trainer', ret: 0, opt: ['iron'], hitscan: 1, beam: 1, snd: [0, 0, 0, 0], inf: 1 }
};
const CLASSES = ['Assault rifle', 'SMG', 'LMG', 'Pistol', 'Sniper', 'Shotgun'];
const PLAYABLE = Object.keys(WEAPONS).filter(k => WEAPONS[k].cls !== 'Trainer');

// ================= SETTINGS / STORAGE =================
const DEFAULTS = {
  sens: 1.6, dpi: 800, adsMult: 1, perOptic: false, optic: { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 8: 1 },
  rawInput: true, invertY: false, adsMode: 'hold', fov: 104,
  renderScale: 1, shadows: true, showFps: true, tracers: true, viewmodel: true,
  xhStyle: 'apex', xhColor: '#7dfc6a', xhSize: 1, xhOutline: true,
  dmgNums: true, stackNums: true, hitmarkers: true, bars: true,
  dummyShield: 100, dummySpeed: 1, infAmmo: false, targetSize: 1, drillTime: 60, playerMove: true,
  volume: 0.6, gunVol: 0.7, hitsound: 'apex'
};
const KEY = 'cometAim.v2';
let DB = {};
try { DB = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { DB = {}; }
const S = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), DB.settings || {});
S.optic = Object.assign({}, DEFAULTS.optic, S.optic || {});
const defLoadout = () => [{ w: 'r301', barrel: 3, mag: 3, stock: 3, optic: 'hcog' }, { w: 'wingman', mag: 3, optic: 'iron' }];
let LO = Array.isArray(DB.loadout) && DB.loadout.length === 2 ? DB.loadout : defLoadout();
LO = LO.map((s, i) => (s && WEAPONS[s.w] && PLAYABLE.includes(s.w)) ? s : defLoadout()[i]);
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
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd9c2a0, 160, 900);
const camera = new THREE.PerspectiveCamera(70, 1, 0.02, 3000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let VW = 1, VH = 1, UIDPR = 1;
function resize() {
  VW = innerWidth; VH = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * S.renderScale);
  renderer.setSize(VW, VH, false);
  UIDPR = Math.min(devicePixelRatio || 1, 2);
  uic.width = VW * UIDPR; uic.height = VH * UIDPR;
  ui.setTransform(UIDPR, 0, 0, UIDPR, 0, 0);
  camera.aspect = VW / VH; camera.updateProjectionMatrix();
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
sun.shadow.mapSize.set(2048, 2048);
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
  const spd = Math.hypot(P.vel.x, P.vel.z);
  P.bob += spd * dt * 1.9;
  const eye = lerp(1.62, 1.05, P.crouch);
  camera.position.set(P.pos.x, P.pos.y + eye + Math.sin(P.bob * 2) * 0.02 * Math.min(1, spd / 5) * (1 - WS.adsT), P.pos.z);
  camera.rotation.set(P.pitch + WS.punchP, P.yaw + WS.punchY, 0);
}
const pSpeed = () => Math.hypot(P.vel.x, P.vel.z);
// ================= GUN MODELS =================
// Gun-local frame: u = forward (toward muzzle, maps to -z), v = up, origin near the trigger.
const GM = (() => {
  const mats = {};
  const mat = (c, r, m, extra) => { const k = c + '|' + r + '|' + m + '|' + (extra ? JSON.stringify(extra) : ''); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, extra || {}))); };
  const glowMat = c => mat(c, .4, 0, { emissive: c, emissiveIntensity: 2.2 });
  return { mat, glowMat };
})();
function gunKit(g) {
  const ext = (pts, w, m, x) => {
    const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 6 });
    geo.rotateY(Math.PI / 2); geo.translate(-w / 2 + (x || 0), 0, 0);
    const o = new THREE.Mesh(geo, m); g.add(o); return o;
  };
  const cyl = (r, len, u0, v, m, x, r2, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, len, seg || 16), m); o.rotation.x = Math.PI / 2; o.position.set(x || 0, v, -(u0 + len / 2)); g.add(o); return o; };
  const tube = (r, len, u0, v, m, x) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20, 1, true), m); o.material.side = THREE.DoubleSide; o.rotation.x = Math.PI / 2; o.position.set(x || 0, v, -(u0 + len / 2)); g.add(o); return o; };
  const box = (w, h, l, u, v, m, x, rx) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x || 0, v, -u); if (rx) o.rotation.x = rx; g.add(o); return o; };
  const ring = (r, t, u, v, m, x) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24), m); o.position.set(x || 0, v, -u); g.add(o); return o; };
  const sph = (r, u, v, m, x) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); o.position.set(x || 0, v, -u); g.add(o); return o; };
  return { ext, cyl, tube, box, ring, sph };
}
// Iron sight builders. sy = sight line height.
function ironRear(K, type, u, sy, m, glow) {
  if (type === 'peep') { K.box(.02, sy - .02, .012, u, (sy + .02) / 2 - .005, m); K.ring(.0115, .0042, u, sy, m); K.box(.006, .01, .01, u, sy - .02, m, .016); K.box(.006, .01, .01, u, sy - .02, m, -.016); }
  else if (type === 'notch') { [-1, 1].forEach(s => K.box(.011, .02, .01, u, sy - .002, m, s * .0105)); K.box(.034, .008, .012, u, sy - .016, m); if (glow) [-1, 1].forEach(s => K.sph(.0022, u - .006, sy + .002, glow, s * .0105)); }
  else if (type === 'wide') { K.box(.05, .006, .01, u, sy - .014, m); [-1, 1].forEach(s => K.box(.008, .028, .01, u, sy, m, s * .022)); K.ring(.0075, .0022, u, sy, m); }
  else if (type === 'leaf') { K.box(.026, .022, .006, u, sy - .008, m); }
}
function ironFront(K, type, u, sy, m, glow) {
  K.box(.004, .022, .004, u, sy - .011, m);
  if (glow) K.sph(.0028, u + .002, sy - .001, glow);
  if (type === 'hood') { K.ring(.012, .0028, u, sy - .004, m); K.box(.026, .01, .01, u, sy - .02, m); }
  else if (type === 'wing') { [-1, 1].forEach(s => K.box(.004, .026, .012, u, sy - .008, m, s * .012)); K.box(.03, .008, .012, u, sy - .022, m); }
  else if (type === 'ring') { K.ring(.016, .003, u, sy - .002, m); K.box(.006, .02, .01, u, sy - .026, m); }
  else if (type === 'bead') { K.box(.016, .01, .03, u, sy - .016, m); }
}
// Weapon specs
const GUNS = {
  r301: (K, M) => {
    K.ext([[-.12, -.03], [.16, -.03], [.2, -.012], [.2, .03], [-.12, .03]], .042, M.a);
    K.box(.044, .012, .3, .03, .036, M.b);
    for (let i = 0; i < 9; i++) K.box(.046, .006, .012, -.1 + i * .034, .045, M.a);
    K.ext([[.2, -.025], [.42, -.025], [.42, .018], [.2, .024]], .038, M.b);
    for (let i = 0; i < 4; i++) K.box(.04, .008, .03, .25 + i * .045, -.004, M.acc);
    K.cyl(.009, .2, .42, .002, M.a); K.cyl(.014, .05, .6, .002, M.a);
    K.ext([[.02, -.03], [.075, -.03], [.07, -.16], [.03, -.16]], .028, M.b);
    K.ext([[-.06, -.03], [-.025, -.03], [-.045, -.12], [-.08, -.12]], .03, M.a);
    K.ext([[-.12, .02], [-.32, .0], [-.33, -.07], [-.3, -.075], [-.28, -.02], [-.15, -.02], [-.12, -.03]], .03, M.a);
    K.box(.034, .05, .02, -.33, -.035, M.b);
    return { sy: .072, rail: [.042, -.06, .12], iron: ['peep', -.08, 'wing', .4], muzzle: .66 };
  },
  flatline: (K, M) => {
    K.ext([[-.13, -.035], [.18, -.035], [.18, .032], [-.13, .036]], .046, M.a);
    K.box(.04, .02, .25, .02, .044, M.b);
    K.ext([[.18, -.03], [.38, -.022], [.38, .02], [.18, .028]], .044, M.b);
    for (let i = 0; i < 5; i++) K.box(.048, .02, .012, .21 + i * .035, 0, M.a);
    K.cyl(.011, .2, .38, .006, M.a); K.cyl(.016, .05, .58, .006, M.acc);
    K.cyl(.006, .14, .38, -.016, M.a);
    K.ext([[.03, -.035], [.09, -.035], [.13, -.12], [.15, -.19], [.1, -.2], [.08, -.13], [.04, -.06]], .032, M.b);
    K.ext([[-.06, -.035], [-.025, -.035], [-.05, -.13], [-.085, -.13]], .032, M.a);
    K.ext([[-.13, .03], [-.36, .01], [-.37, -.08], [-.32, -.085], [-.2, -.03], [-.13, -.035]], .036, M.b);
    return { sy: .07, rail: [.054, -.06, .1], iron: ['notch', .12, 'hood', .5], muzzle: .63 };
  },
  hemlok: (K, M) => {
    K.ext([[-.12, -.035], [.12, -.035], [.16, -.05], [.4, -.05], [.4, .03], [-.12, .035]], .05, M.a);
    K.box(.052, .03, .26, .27, -.005, M.b); [0, 1, 2].forEach(i => K.box(.054, .01, .04, .2 + i * .07, .02, M.acc));
    K.box(.04, .014, .26, .02, .042, M.b);
    K.cyl(.013, .14, .4, .005, M.a); K.cyl(.02, .06, .54, .005, M.a);
    K.ext([[.03, -.035], [.085, -.035], [.095, -.16], [.04, -.16]], .032, M.b);
    K.ext([[-.06, -.035], [-.025, -.035], [-.05, -.12], [-.085, -.12]], .032, M.a);
    K.ext([[-.12, .032], [-.34, .02], [-.35, -.08], [-.2, -.06], [-.12, -.035]], .04, M.a);
    return { sy: .075, rail: [.05, -.06, .1], iron: ['peep', -.08, 'ring', .38], muzzle: .6 };
  },
  r99: (K, M) => {
    K.ext([[-.1, -.03], [.2, -.03], [.22, 0], [.22, .03], [-.1, .03]], .044, M.a);
    K.box(.046, .012, .26, .05, .036, M.b);
    K.cyl(.011, .08, .22, .008, M.a); K.cyl(.016, .04, .3, .008, M.b);
    K.ext([[.1, -.03], [.15, -.03], [.15, -.24], [.1, -.24]], .03, M.acc);
    K.box(.03, .01, .05, .125, -.24, M.a);
    K.ext([[-.02, -.03], [.015, -.03], [-.01, -.12], [-.045, -.12]], .03, M.a);
    K.ext([[-.1, .02], [-.26, .015], [-.26, -.06], [-.24, -.06], [-.24, .0], [-.1, -.01]], .022, M.b);
    return { sy: .07, rail: [.042, -.04, .1], iron: ['notch', -.06, 'post', .2], muzzle: .34, glow: '#ff3a3a' };
  },
  car: (K, M) => {
    K.ext([[-.1, -.032], [.16, -.032], [.2, -.01], [.2, .03], [-.1, .03]], .044, M.a);
    K.box(.046, .012, .26, .04, .036, M.b);
    K.box(.048, .04, .1, .12, -.005, M.light);
    K.cyl(.01, .1, .2, .006, M.a); K.cyl(.015, .035, .3, .006, M.a);
    K.ext([[-.02, -.032], [.02, -.032], [-.01, -.22], [-.05, -.22]], .032, M.acc);
    K.ext([[-.1, .02], [-.28, .01], [-.29, -.06], [-.27, -.065], [-.25, -.01], [-.1, -.02]], .028, M.light);
    return { sy: .07, rail: [.042, -.04, .1], iron: ['peep', -.07, 'wing', .18], muzzle: .335 };
  },
  volt: (K, M) => {
    K.ext([[-.12, -.04], [.14, -.04], [.22, -.015], [.24, .02], [.1, .035], [-.12, .035]], .05, M.light);
    K.box(.052, .012, .24, .02, .04, M.a);
    [0, 1, 2].forEach(i => { K.ring(.024, .005, .06 + i * .045, -.002, M.glowAcc); });
    K.cyl(.01, .1, .24, .008, M.a); K.cyl(.015, .03, .33, .008, M.glowAcc);
    K.box(.034, .04, .08, .06, -.06, M.a); K.box(.036, .008, .07, .06, -.04, M.glowAcc);
    K.ext([[-.06, -.04], [-.025, -.04], [-.05, -.13], [-.085, -.13]], .032, M.a);
    K.ext([[-.12, .03], [-.3, .015], [-.3, -.06], [-.12, -.03]], .03, M.light);
    return { sy: .074, rail: [.046, -.06, .1], iron: ['peep', -.09, 'ring', .2], muzzle: .36, glow: '#b6ff3b' };
  },
  spitfire: (K, M) => {
    K.ext([[-.14, -.04], [.22, -.04], [.24, -.02], [.24, .035], [-.14, .035]], .056, M.a);
    K.box(.05, .014, .3, .04, .042, M.b);
    K.ext([[.24, -.03], [.46, -.02], [.46, .02], [.24, .03]], .046, M.b);
    for (let i = 0; i < 6; i++) K.box(.05, .006, .022, .27 + i * .032, .022, M.a);
    K.cyl(.013, .3, .46, .004, M.a); K.cyl(.02, .07, .74, .004, M.a);
    K.box(.012, .012, .2, .58, -.045, M.a, .015); K.box(.012, .012, .2, .58, -.045, M.a, -.015);
    K.ext([[.03, -.04], [.16, -.04], [.16, -.12], [.03, -.12]], .1, M.acc, -.03);
    K.ext([[-.07, -.04], [-.03, -.04], [-.055, -.13], [-.095, -.13]], .034, M.a);
    K.ext([[-.14, .03], [-.38, .015], [-.39, -.09], [-.34, -.095], [-.2, -.04], [-.14, -.04]], .04, M.b);
    return { sy: .08, rail: [.05, -.06, .14], iron: ['notch', -.06, 'post', .55], muzzle: .81 };
  },
  wingman: (K, M) => {
    K.ext([[-.06, -.02], [.08, -.02], [.08, .035], [-.06, .035]], .04, M.a);
    K.cyl(.032, .06, .0, .0, M.b, 0, null, 6);
    K.ext([[.08, -.01], [.28, -.01], [.28, .03], [.08, .035]], .03, M.light);
    K.cyl(.012, .21, .08, .014, M.a); K.box(.034, .012, .2, .18, .038, M.a);
    K.ext([[-.06, -.02], [-.02, -.02], [-.06, -.14], [-.1, -.14], [-.085, -.06]], .036, M.acc);
    K.box(.012, .03, .04, -.015, -.035, M.a);
    return { sy: .06, rail: [.044, .1, .06], iron: ['notch', -.05, 'post', .27], muzzle: .3, glow: '#ffd23a' };
  },
  p2020: (K, M) => {
    K.ext([[-.05, -.005], [.13, -.005], [.13, .035], [-.05, .035]], .03, M.light);
    K.ext([[-.04, -.02], [.12, -.02], [.12, -.005], [-.04, -.005]], .028, M.a);
    K.cyl(.007, .02, .13, .016, M.a);
    K.ext([[-.04, -.02], [.0, -.02], [-.025, -.12], [-.065, -.12]], .03, M.acc);
    K.box(.01, .025, .035, .02, -.03, M.a);
    return { sy: .05, rail: [.036, .05, .06], iron: ['notch', -.04, 'post', .12], muzzle: .15, glow: '#3aff7a' };
  },
  longbow: (K, M) => {
    K.ext([[-.14, -.04], [.2, -.04], [.22, -.02], [.22, .03], [-.14, .035]], .05, M.a);
    K.box(.046, .014, .3, .03, .04, M.b);
    K.ext([[.22, -.03], [.5, -.024], [.5, .02], [.22, .028]], .04, M.light);
    K.cyl(.012, .38, .5, .004, M.a); K.cyl(.018, .07, .88, .004, M.acc);
    K.ext([[.02, -.04], [.11, -.04], [.105, -.14], [.025, -.14]], .04, M.b);
    K.ext([[-.07, -.04], [-.03, -.04], [-.055, -.13], [-.095, -.13]], .034, M.a);
    K.ext([[-.14, .035], [-.24, .045], [-.42, .03], [-.43, -.09], [-.36, -.1], [-.24, -.05], [-.14, -.04]], .042, M.light);
    return { sy: .074, rail: [.05, -.04, .16], iron: ['peep', -.1, 'ring', .6], muzzle: .95 };
  },
  kraber: (K, M) => {
    K.ext([[-.16, -.045], [.22, -.045], [.24, -.02], [.24, .04], [-.16, .04]], .06, M.a);
    K.box(.05, .016, .34, .03, .048, M.b);
    K.cyl(.017, .56, .24, .01, M.a); for (let i = 0; i < 5; i++) K.box(.04, .004, .08, .32 + i * .1, .01, M.b);
    K.ext([[.78, -.02], [.9, -.02], [.9, .045], [.78, .045]], .06, M.acc); K.box(.064, .01, .1, .84, .012, M.a);
    K.ext([[.03, -.045], [.12, -.045], [.12, -.12], [.03, -.12]], .05, M.b);
    K.box(.012, .012, .06, -.04, .03, M.light, .04); K.sph(.012, -.04, .03, M.light, .07);
    K.ext([[-.08, -.045], [-.04, -.045], [-.065, -.14], [-.105, -.14]], .036, M.a);
    K.ext([[-.16, .035], [-.46, .03], [-.47, -.1], [-.4, -.11], [-.26, -.06], [-.16, -.045]], .05, M.acc);
    return { sy: .1, rail: [.056, -.04, .18], iron: null, muzzle: .92 };
  },
  pk: (K, M) => {
    K.ext([[-.12, -.04], [.14, -.04], [.14, .035], [-.12, .035]], .05, M.b);
    K.ext([[.14, -.005], [.56, -.005], [.56, .03], [.14, .03]], .07, M.a);
    K.box(.072, .006, .42, .35, .034, M.light);
    K.cyl(.012, .38, .16, -.025, M.a);
    K.ext([[.18, -.06], [.34, -.06], [.34, -.03], [.18, -.03]], .056, M.acc);
    K.ext([[-.05, -.04], [-.02, -.04], [-.01, -.1], [-.08, -.12], [-.11, -.08], [-.06, -.07]], .012, M.light);
    K.ext([[-.12, .03], [-.36, .0], [-.37, -.1], [-.3, -.1], [-.18, -.05], [-.12, -.04]], .045, M.acc);
    return { sy: .066, rail: [.05, -.06, .1], iron: ['wide', -.06, 'bead', .54], muzzle: .58, glow: '#ff6a3a' };
  },
  eva: (K, M) => {
    K.ext([[-.12, -.045], [.2, -.045], [.24, -.02], [.24, .035], [-.12, .035]], .056, M.a);
    K.box(.05, .014, .26, .04, .042, M.b);
    K.cyl(.02, .26, .24, .005, M.a); K.cyl(.024, .05, .46, .005, M.acc);
    K.ext([[.24, -.04], [.42, -.03], [.42, -.01], [.24, -.01]], .05, M.b);
    K.ext([[.03, -.045], [.13, -.045], [.12, -.15], [.04, -.15]], .05, M.acc);
    K.ext([[-.06, -.045], [-.025, -.045], [-.05, -.14], [-.085, -.14]], .034, M.a);
    K.ext([[-.12, .03], [-.34, .01], [-.35, -.1], [-.3, -.1], [-.2, -.05], [-.12, -.045]], .045, M.b);
    return { sy: .074, rail: [.05, -.06, .12], iron: ['peep', -.08, 'ring', .45], muzzle: .51 };
  },
  trainer: (K, M) => GUNS.p2020(K, M), beam: (K, M) => GUNS.p2020(K, M)
};
const GUN_SKIN = {
  r301: [0x2d3137, 0x8b929b], flatline: [0x3b3f36, 0x262924], hemlok: [0x6e6556, 0x2e2f30], r99: [0x2a2c30, 0x585e66],
  car: [0x24262a, 0xb9bcc0], volt: [0xd9dcdf, 0x2b2e33], spitfire: [0x33372f, 0x52594a], wingman: [0x1f2124, 0xa9adb3],
  p2020: [0x8a7a5e, 0x26282b], longbow: [0x2b3442, 0x6b7380], kraber: [0x151618, 0x2f3236], pk: [0x4b3d31, 0x2b2c2e],
  eva: [0x3a3e45, 0x23252a], trainer: [0x2c3036, 0x6b7380], beam: [0x2c3036, 0x6b7380]
};
function opticModel(K, key, rail, M) {
  const [ry, u0, len] = rail, uc = u0 + len / 2, glass = GM.mat(0x9fd8ff, .05, .2, { transparent: true, opacity: .14, depthWrite: false });
  if (key === 'holo' || key === 'vholo') {
    const w = key === 'vholo' ? .05 : .044, h = .036, cy = ry + .034;
    K.box(.034, .012, .05, uc, ry + .006, M.a);
    K.box(w, .006, .045, uc, cy + h / 2, M.a); K.box(w, .01, .045, uc, cy - h / 2, M.a);
    K.box(.006, h, .045, uc, cy, M.a, -w / 2); K.box(.006, h, .045, uc, cy, M.a, w / 2);
    K.box(w - .006, h - .006, .002, uc + .015, cy, glass);
    return { sy: cy, u: uc };
  }
  if (key === 'hcog' || key === 'bruiser') {
    const r = key === 'bruiser' ? .022 : .019, l = key === 'bruiser' ? .08 : .055, cy = ry + .03;
    K.box(.026, .014, .04, uc, ry + .007, M.a);
    K.tube(r, l, uc - l / 2, cy, M.a); K.ring(r, .0035, uc - l / 2, cy, M.a); K.ring(r + .002, .004, uc + l / 2, cy, M.a);
    K.box(.002, .002, .002, uc, cy, glass);
    return { sy: cy, u: uc };
  }
  const big = key === 's6' || key === 's48', r = big ? .022 : .019, l = big ? .2 : .13, cy = ry + .036;
  K.box(.026, .02, .03, uc - l * .25, ry + .01, M.a); K.box(.026, .02, .03, uc + l * .25, ry + .01, M.a);
  K.cyl(r, l, uc - l / 2, cy, M.a); K.cyl(r + .008, .04, uc + l / 2 - .02, cy, M.a, 0, r + .004); K.cyl(r + .004, .035, uc - l / 2, cy, M.a, 0, r + .008);
  K.cyl(.008, .02, uc, cy + r + .006, M.a); K.box(.002, .002, .002, uc, cy, glass);
  return { sy: cy, u: uc };
}
function buildGunModel(key, opticKey) {
  const g = new THREE.Group(), K = gunKit(g), skin = GUN_SKIN[key] || GUN_SKIN.r301, d = WEAPONS[key];
  const accCol = new THREE.Color(AMMO[d.am] || '#999');
  const M = { a: GM.mat(skin[0], .5, .45), b: GM.mat(skin[1], .6, .25), light: GM.mat(skin[1], .55, .3), acc: GM.mat(accCol.getHex(), .45, .2), glowAcc: GM.glowMat(accCol.getHex()) };
  const spec = GUNS[key](K, M);
  const sightM = GM.mat(0x141518, .5, .3), glow = spec.glow ? GM.glowMat(new THREE.Color(spec.glow).getHex()) : null;
  let sy = spec.sy, rearU = spec.iron ? spec.iron[1] : spec.rail[1];
  const useOptic = opticKey && opticKey !== 'iron';
  if (useOptic) { const o = opticModel(K, opticKey, spec.rail, M); sy = o.sy; rearU = o.u - .04; }
  else if (spec.iron) { ironRear(K, spec.iron[0], spec.iron[1], sy, sightM, glow); ironFront(K, spec.iron[2], spec.iron[3], sy, sightM, glow); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { g, sy, rearU, muzzleU: spec.muzzle, frontU: spec.iron ? spec.iron[3] : .3 };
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
  R.arms.forEach((A, i) => { const s = i ? 1 : -1; A.sh.rotation.x = -.25 - c * .2 + sw * .08 * s * amp; A.sh.rotation.z = s * (.12 + (air ? .4 : 0)); });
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
  d.sync(); TARGETS.push(d); return d;
}
function aiStep(d, dt) {
  const a = d.ai, sm = S.dummySpeed;
  if (a.type === 'static') return;
  if (a.type === 'strafe' || a.type === 'cqb' || a.type === 'runner') {
    d.dirT -= dt;
    if (d.dirT <= 0) {
      const r = Math.random();
      d.dir = r < (a.stopP || .08) ? 0 : (d.dir === 0 ? (Math.random() < .5 ? -1 : 1) : (r < .82 ? -d.dir : d.dir));
      d.dirT = rand(a.tmin, a.tmax) / Math.sqrt(sm);
      if (a.type === 'cqb') d.zdir = Math.random() < .5 ? -1 : Math.random() < .5 ? 1 : 0;
    }
    const sp = a.speed * sm;
    d.vx = lerp(d.vx, d.dir * sp, Math.min(1, dt * (a.accel || 12)));
    d.pos.x += d.vx * dt;
    if (d.pos.x < d.home.x - a.range) { d.pos.x = d.home.x - a.range; d.dir = 1; }
    if (d.pos.x > d.home.x + a.range) { d.pos.x = d.home.x + a.range; d.dir = -1; }
    if (a.type === 'cqb') {
      d.vz = lerp(d.vz, (d.zdir || 0) * sp * .5, Math.min(1, dt * 8)); d.pos.z += d.vz * dt;
      d.pos.z = clamp(d.pos.z, d.home.z - 3, d.home.z + 3);
    }
    if (a.crouchP) { d.crouchT -= dt; if (d.crouchT <= 0) { d.wantCrouch = d.wantCrouch ? 0 : (Math.random() < a.crouchP ? 1 : 0); d.crouchT = d.wantCrouch ? rand(.15, .45) : rand(.4, 2.2); } }
    d.crouch = lerp(d.crouch, d.wantCrouch, Math.min(1, dt * 16));
    if (a.jumpP && d.y <= 0 && Math.random() < a.jumpP * dt) d.vy = 5;
    if (d.y > 0 || d.vy > 0) { d.vy -= 16 * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
  }
  if (a.type === 'peek') a.step(d, dt);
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
  TARGETS = []; COLLIDERS = []; BULLETS.length = 0;
  while (DRILLROOT.children.length) { const c = DRILLROOT.children.pop(); c.traverse && c.traverse(o => { if (o.material && o.material.dispose && o.material !== darkMat && o.material !== visorMat) o.material.dispose(); }); }
  FX.nums = []; FX.marks = [];
}

// ================= WEAPONS =================
const WS = { slot: 0, slots: [], adsT: 0, punchP: 0, punchY: 0, recov: 0, swapT: 0, zi: 0, flash: 0, kick: 0, last: -9, clickT: 0 };
function mkSlot(cfg) {
  const def = WEAPONS[cfg.w]; const mi = def.mag.length > 1 ? (cfg.mag || 0) : 0;
  const magSize = def.mag[Math.min(mi, def.mag.length - 1)];
  return { cfg, def, ammo: magSize, magSize, reloadT: 0, reloadDur: 0, cool: 0, burst: 0, burstT: 0, idx: 0, opt: OPTICS[cfg.optic] || OPTICS.iron };
}
function equip(override) {
  WS.slots = override ? [mkSlot({ w: override, optic: 'iron' })] : LO.map(mkSlot);
  WS.slot = 0; WS.adsT = 0; WS.recov = 0; WS.zi = 0; WS.swapT = 0; IN.adsToggle = false;
  buildViewmodel();
}
const cur = () => WS.slots[WS.slot];
function swapTo(i) {
  if (i === WS.slot || i >= WS.slots.length) return;
  const s = cur(); s.reloadT = 0; if (s.burst || s.cool > 5) s.cool = .2; s.burst = 0;
  WS.slot = i; WS.swapT = .45; WS.zi = 0; WS.recov = 0; buildViewmodel(); SND.reload();
}
function onWheel(dir) {
  if (!RUN || RUN.state !== 'run') return;
  const s = cur();
  if (WS.adsT > .5 && s.opt.z.length > 1) { WS.zi = (WS.zi + 1) % s.opt.z.length; SND.ui(); return; }
  if (WS.slots.length > 1) swapTo((WS.slot + 1) % WS.slots.length);
}
function startReload(s) {
  if (s.reloadT > 0 || s.def.inf || (s.ammo >= s.magSize && !S.infAmmo)) return;
  const lv = s.def.mag.length > 1 ? (s.cfg.mag || 0) : 0;
  s.reloadDur = (s.ammo > 0 ? s.def.rl[0] : s.def.rl[1]) * MAG_RL[lv]; s.reloadT = s.reloadDur; if (s.burst || s.cool > 5) s.cool = 0; s.burst = 0; SND.reload();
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
  const st = d.stock ? STOCK_HIP[s.cfg.stock || 0] : 1;
  const hip = d.hip * st, ads = d.adsSpread || (d.cls === 'Sniper' ? 0.05 : 0.02);
  let v = lerp(hip, ads, WS.adsT);
  v += (1 - WS.adsT * .7) * Math.min(1, pSpeed() / 5) * .7 + (P.ground ? 0 : 1.8);
  return v * (1 - P.crouch * .15);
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
  const pel = d.pel || 1, sp = spreadDeg(s) * D2R;
  for (let i = 0; i < pel; i++) {
    let ox = 0, oy = 0;
    if (pel > 1) { if (i > 0) { const a = (i / (pel - 1)) * Math.PI * 2 + (d.pel === 11 ? 0 : rand(0, .3)), rr = sp * (i % 2 ? 1 : .55) * (d.pel === 11 ? 1 : rand(.6, 1)); ox = Math.cos(a) * rr; oy = Math.sin(a) * rr; } }
    else if (sp > 0) { const a = Math.random() * Math.PI * 2, rr = sp * Math.sqrt(Math.random()); ox = Math.cos(a) * rr; oy = Math.sin(a) * rr; }
    _d.copy(_f).addScaledVector(_r, Math.tan(ox)).addScaledVector(_u, Math.tan(oy)).normalize();
    RUN.st.shots += 1 / pel * (d.pel ? 1 : 1) * (pel > 1 ? 1 : 1);
    if (d.hitscan) { hitscan(camera.position, _d, d); }
    else BULLETS.push({ p: camera.position.clone(), v: _d.clone().multiplyScalar(d.vel), life: 2.5, w: d, pel, tr: S.tracers ? 1 : 0, o: vmMuzzleWorld().clone(), age: 0 });
  }
  if (pel > 1) RUN.st.shots += 0; // shots counted per pellet fraction above (pel x 1/pel = 1 per trigger pull)
  // recoil
  const [rp, ry] = PAT[d.pat](s.idx);
  const bl = d.barrel ? BARREL[s.cfg.barrel || 0] : 1;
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
  if (best) registerHit(best[0], best[1].part, o.clone().addScaledVector(_seg, best[1].t), w, 1);
  else RUN.def.onMiss && RUN.def.onMiss(RUN);
}
function registerHit(t, part, point, w, pel) {
  RUN.st.hits += 1 / pel;
  t.hit(part, point, w);
}
function updBullets(dt) {
  let n = 0;
  for (let i = BULLETS.length - 1; i >= 0; i--) {
    const b = BULLETS[i]; b.age += dt;
    const p0 = b.p; b.v.y -= 9.81 * dt;
    _seg.copy(b.v).multiplyScalar(dt);
    let best = null, bt = 1, world = false;
    for (const t of TARGETS) { const h = t.test(p0, _seg); if (h && h.t < bt) { bt = h.t; best = [t, h]; } }
    for (const c of COLLIDERS) { const t = segBox(p0, _seg, c.mn, c.mx); if (t != null && t < bt) { bt = t; best = null; world = true; } }
    if (p0.y + _seg.y < 0) { const t = p0.y / (p0.y - (p0.y + _seg.y)); if (t < bt) { bt = t; best = null; world = true; } }
    if (best) {
      const pt = p0.clone().addScaledVector(_seg, bt);
      registerHit(best[0], best[1].part, pt, b.w, b.pel); BULLETS.splice(i, 1); continue;
    }
    if (world) { const pt = p0.clone().addScaledVector(_seg, bt); puff(pt, .35, 0xe8d6bc); RUN.def.onWorld && RUN.def.onWorld(RUN, pt); BULLETS.splice(i, 1); continue; }
    const prev = p0.clone(); p0.add(_seg); b.life -= dt;
    if (b.life <= 0) { BULLETS.splice(i, 1); continue; }
    if (b.tr && n < tracerMax) {
      const a = b.age < .05 ? b.o.clone().lerp(prev, b.age / .05) : prev.clone().addScaledVector(b.v, -.012);
      trPos.set([a.x, a.y, a.z, p0.x, p0.y, p0.z], n * 6);
      const c = new THREE.Color(AMMO[b.w.am] || '#ffcc88');
      trCol.set([c.r * .3, c.g * .3, c.b * .3, c.r * 1.2, c.g * 1.1, c.b], n * 6); n++;
    }
  }
  trGeo.setDrawRange(0, n * 2); trGeo.attributes.position.needsUpdate = true; trGeo.attributes.color.needsUpdate = true;
}

function updWeapon(dt, allowFire) {
  const s = cur(); if (!s) return;
  const d = s.def;
  s.cool -= dt;
  if (WS.swapT > 0) WS.swapT -= dt;
  if (s.reloadT > 0) { s.reloadT -= dt; if (s.reloadT <= 0) { s.reloadT = 0; s.ammo = s.magSize; RUN.def.onReload && RUN.def.onReload(RUN); } }
  // ADS
  const st = d.stock ? STOCK_ADS[s.cfg.stock || 0] : 1;
  const want = adsHeld() && WS.swapT <= 0 ? 1 : 0;
  WS.adsT = clamp(WS.adsT + (want ? 1 : -1.4) * dt / (d.ads * st), 0, 1);
  if (IN.click) { WS.clickT = .14; IN.click = false; }
  WS.clickT -= dt;
  if (RUN.el - WS.last > .22 + 60 / d.rpm) s.idx = 0;
  if (allowFire && s.reloadT <= 0 && WS.swapT <= 0) {
    if (s.burst > 0) { s.burstT -= dt; if (s.burstT <= 0 && s.ammo > 0) { fire(s); s.burst--; s.burstT = 60 / d.rpm; if (!s.burst) s.cool = d.bdelay; } else if (s.ammo <= 0) s.burst = 0; }
    else {
      const wants = d.mode === 'auto' ? IN.L : WS.clickT > 0;
      if (wants && s.cool <= 0) {
        if (s.ammo > 0) {
          WS.clickT = 0;
          if (d.mode === 'burst') { fire(s); s.burst = d.burst - 1; s.burstT = 60 / d.rpm; s.cool = 99; }
          else { fire(s); s.cool = 60 / d.rpm; }
        } else { WS.clickT = 0; SND.click(); startReload(s); }
      }
    }
    if (s.ammo <= 0 && s.burst <= 0 && !d.inf && s.cool <= .05) startReload(s);
  }
  // recoil recovery for semi weapons
  if (WS.recov > 0 && RUN.el - WS.last > .06) { const r = WS.recov * Math.min(1, dt * 10); WS.recov -= r; P.pitch -= r; }
  WS.punchP = lerp(WS.punchP, 0, Math.min(1, dt * 16)); WS.punchY = lerp(WS.punchY, 0, Math.min(1, dt * 16));
  WS.kick = Math.max(0, WS.kick - dt * 12); WS.flash = Math.max(0, WS.flash - dt * 22);
  // camera fov + sens scaling
  const f = fovs(), e = WS.adsT * WS.adsT * (3 - 2 * WS.adsT);
  const vf = lerp(f.hip, f.ads, e);
  if (Math.abs(camera.fov - vf) > .01) { camera.fov = vf; camera.updateProjectionMatrix(); }
  const zr = Math.tan(f.ads * D2R / 2) / Math.tan(f.hip * D2R / 2);
  const om = S.perOptic ? (S.optic[zoomBucket(f.z)] || 1) : S.adsMult;
  aimScale = WS.adsT > .5 ? zr * om : 1;
  updViewmodel(dt);
}

// ================= VIEWMODEL =================
const VM = new THREE.Group(); camera.add(VM);
const vmFill = new THREE.PointLight(0xfff4e8, 1.4, 2.5, 1.5); vmFill.position.set(.15, .25, .1); camera.add(vmFill);
const vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const vmLight = new THREE.PointLight(0xffb060, 0, 6, 2); camera.add(vmLight); vmLight.position.set(.2, -.1, -.8);
let vmMuz = new THREE.Object3D(), vmGun = null;
const GS = .5;
let vmInfo = null;
function buildViewmodel() {
  if (vmGun) VM.remove(vmGun);
  const s = cur();
  vmInfo = buildGunModel(s.cfg.w, s.cfg.optic);
  vmGun = new THREE.Group(); vmGun.add(vmInfo.g); vmInfo.g.scale.setScalar(GS); VM.add(vmGun);
  vmMuz = new THREE.Object3D(); vmMuz.position.set(0, .006 * GS, -vmInfo.muzzleU * GS); vmGun.add(vmMuz);
  vmFlash.scale.setScalar(.09); vmMuz.add(vmFlash);
  VM.visible = S.viewmodel;
}
const vmMuzzleWorld = () => { vmMuz.updateWorldMatrix(true, false); return new V3().setFromMatrixPosition(vmMuz.matrixWorld); };
function updViewmodel(dt) {
  const s = cur(); if (!vmGun) return;
  const e = WS.adsT * WS.adsT * (3 - 2 * WS.adsT);
  const sw = WS.swapT > 0 ? Math.sin(WS.swapT / .45 * Math.PI) : 0;
  const rl = s.reloadT > 0 ? Math.sin(Math.min(1, (s.reloadDur - s.reloadT) / s.reloadDur) * Math.PI) : 0;
  const spd = Math.min(1, pSpeed() / 5) * (1 - e);
  const bx = Math.sin(P.bob) * .012 * spd, by = Math.abs(Math.cos(P.bob)) * .01 * spd;
  const er = s.opt.scope ? .1 : (s.cfg.optic && s.cfg.optic !== 'iron') ? .13 : .1;
  const adsY = -vmInfo.sy * GS, adsZ = -er + vmInfo.rearU * GS;
  vmGun.position.set(lerp(.13, 0, e) + bx * .5, lerp(-.12, adsY, e) - sw * .14 - rl * .05 + by * .5, lerp(-.34, adsZ, e) + WS.kick * .022 * (1 - e * .5));
  vmGun.rotation.set(WS.kick * .06 * (1 - e * .6) + rl * .5, lerp(.05, 0, e), -rl * .3 - (1 - e) * .04 + lerp(.0, 0, e));
  VM.visible = S.viewmodel && !(s.opt.scope && WS.adsT > .85);
  vmFlash.visible = WS.flash > 0; vmFlash.material.rotation = Math.random() * 6; vmFlash.material.opacity = WS.flash;
  vmLight.intensity = WS.flash * 4;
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
  P.canMove = !!def.move; P.bounds = def.id === 'free' ? [-12, 12, -2.5, 7.5] : [-11, 11, -2, 7];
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
function quitToMenu() { if (document.pointerLockElement) document.exitPointerLock(); clearDrill(); RUN = null; $('hud').classList.remove('show'); setupShowcase(); showScreen('menu'); renderMenu(); }

function endRun() {
  const R = RUN; R.state = 'done'; if (document.pointerLockElement) document.exitPointerLock();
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
  VM.visible = false; camera.fov = vfovFromApex(S.fov); camera.updateProjectionMatrix();
}
// ================= OVERLAY DRAWING =================
const _pv = new V3();
function proj(v) { _pv.copy(v).project(camera); return { x: (_pv.x + 1) / 2 * VW, y: (1 - _pv.y) / 2 * VH, ok: _pv.z < 1 && _pv.z > -1 }; }
function lineSeg(c, x1, y1, x2, y2) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
function drawUI() {
  const c = ui; c.clearRect(0, 0, VW, VH);
  if (!RUN || !['run', 'count', 'pause'].includes(RUN.state)) return;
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
  if (!s) return;
  const e = clamp((WS.adsT - .45) / .4, 0, 1);
  // scope vignette
  if (s.opt.scope && e > 0) {
    const r = VH * .45; c.globalAlpha = e; c.fillStyle = '#050505'; c.beginPath(); c.rect(0, 0, VW, VH); c.arc(cx, cy, r, 0, Math.PI * 2, true); c.fill('evenodd');
    const g = c.createRadialGradient(cx, cy, r * .82, cx, cy, r); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
    c.strokeStyle = '#1b1d20'; c.lineWidth = 10 * k; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); c.globalAlpha = 1;
  }
  if (e > 0 && s.opt.ret !== 'iron') { c.globalAlpha = e; reticle(c, s.opt.ret, cx, cy, k); c.globalAlpha = 1; }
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
function reticle(c, type, cx, cy, k) {
  const red = '#ff2a2a'; c.save(); c.shadowColor = 'rgba(255,40,40,.8)'; c.shadowBlur = 6; c.strokeStyle = red; c.fillStyle = red; c.lineWidth = 2;
  if (type === 'iron') {
    c.shadowBlur = 0; c.fillStyle = '#16181b';
    c.fillRect(cx - 3 * k, cy, 6 * k, 70 * k); c.fillRect(cx - 52 * k, cy + 6 * k, 38 * k, 12 * k); c.fillRect(cx + 14 * k, cy + 6 * k, 38 * k, 12 * k);
    c.fillStyle = '#ffffff'; c.fillRect(cx - 1.2 * k, cy - 1.2 * k, 2.4 * k, 4 * k);
  }
  if (type === 'holo') {
    c.beginPath(); c.arc(cx, cy, 30 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 2.6 * k, 0, 7); c.fill();
    c.beginPath(); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2; lineSeg(c, cx + Math.cos(a) * 30 * k, cy + Math.sin(a) * 30 * k, cx + Math.cos(a) * 38 * k, cy + Math.sin(a) * 38 * k); }); c.stroke();
  } else if (type === 'hcog') {
    c.beginPath(); c.arc(cx, cy, 2.6 * k, 0, 7); c.fill();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(cx, cy, 22 * k, i * Math.PI / 2 + .35, i * Math.PI / 2 + Math.PI / 2 - .35); c.stroke(); }
  } else if (type === 'bruiser' || type === 'ranger' || type === 'aog') {
    c.lineWidth = 2.2; c.beginPath(); lineSeg(c, cx - 12 * k, cy + 10 * k, cx, cy); lineSeg(c, cx, cy, cx + 12 * k, cy + 10 * k); c.stroke();
    c.beginPath(); lineSeg(c, cx - 70 * k, cy, cx - 24 * k, cy); lineSeg(c, cx + 24 * k, cy, cx + 70 * k, cy); c.stroke();
    if (type !== 'bruiser') { c.lineWidth = 1.4; c.beginPath(); lineSeg(c, cx, cy + 18 * k, cx, cy + 120 * k); [36, 60, 88].forEach((y, i) => lineSeg(c, cx - (10 - i * 2) * k, cy + y * k, cx + (10 - i * 2) * k, cy + y * k)); c.stroke(); }
  } else if (type === 'sniper') {
    c.shadowBlur = 0; c.strokeStyle = '#0a0a0a'; c.fillStyle = '#0a0a0a'; const r = VH * .45;
    c.lineWidth = 1.4; c.beginPath(); lineSeg(c, cx - r, cy, cx + r, cy); lineSeg(c, cx, cy - r, cx, cy + r); c.stroke();
    c.lineWidth = 6 * k; c.beginPath(); lineSeg(c, cx - r, cy, cx - r * .35, cy); lineSeg(c, cx + r * .35, cy, cx + r, cy); lineSeg(c, cx, cy + r * .35, cx, cy + r); c.stroke();
    for (let i = 1; i <= 5; i++) { c.beginPath(); c.arc(cx, cy + i * r * .06, 2.4 * k, 0, 7); c.fill(); c.beginPath(); c.arc(cx + i * r * .06, cy, 2 * k, 0, 7); c.arc(cx - i * r * .06, cy, 2 * k, 0, 7); c.fill(); }
    c.fillStyle = red; c.shadowColor = 'rgba(255,40,40,.8)'; c.shadowBlur = 5; c.beginPath(); c.arc(cx, cy, 2 * k, 0, 7); c.fill();
  }
  c.restore();
}

// ================= HUD =================
let fpsT = 0, fpsN = 0, fpsV = 0;
const hudEl = { t: $('hTime'), s: $('hScore'), a: $('hAcc'), x: $('hX'), am: $('hAmmo'), wn: $('hWname'), pips: $('hPips'), sl: $('hSlots'), rl: $('hRl'), cnt: $('cnt'), fps: $('fps'), keys: $('hKeys') };
let hudCache = {};
const setT = (el, v, key) => { if (hudCache[key] !== v) { hudCache[key] = v; el.textContent = v; } };
function hud() {
  if (!RUN) return;
  const R = RUN, d = R.def, s = cur();
  setT(hudEl.t, R.dur === Infinity ? '∞' : Math.max(0, R.dur - R.el).toFixed(1), 't');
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
      const c = s.cfg, lv = [];
      if (s.def.barrel) lv.push(c.barrel || 0); if (s.def.mag.length > 1) lv.push(c.mag || 0); if (s.def.stock) lv.push(c.stock || 0);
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
let last = performance.now(), lastBeep = 0;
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
    const d = WEAPONS[l.w], o = OPTICS[l.optic] || OPTICS.iron, lv = [];
    if (d.barrel) lv.push(l.barrel || 0); if (d.mag.length > 1) lv.push(l.mag || 0); if (d.stock) lv.push(l.stock || 0);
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
  range: '<path d="M4 38L18 14L26 26L32 18L40 38Z" fill="none"/><circle cx="32" cy="8" r="3"/>'
};
const CATCOL = { Flick: '#e0393a', Track: '#34c6ff', Combat: '#f0c23b', Recoil: '#a44cf0', Sandbox: '#3fae95' };
function renderCards() {
  const cats = ['All', 'Flick', 'Track', 'Combat', 'Recoil', 'Sandbox'];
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
function effRpm(d) { return d.mode === 'burst' ? d.burst * 60 / ((d.burst - 1) * 60 / d.rpm + d.bdelay + 60 / d.rpm) : d.rpm; }
function wstats(l) {
  const d = WEAPONS[l.w], pel = d.pel || 1, mi = d.mag.length > 1 ? (l.mag || 0) : 0;
  return {
    body: d.dmg * pel, head: Math.round(d.dmg * d.head) * pel, rpm: Math.round(effRpm(d)), dps: Math.round(d.dmg * pel * effRpm(d) / 60),
    mag: d.mag[mi], rl: d.rl[0] * MAG_RL[mi], vel: d.vel, ads: Math.round(d.ads * (d.stock ? STOCK_ADS[l.stock || 0] : 1) * 1000)
  };
}
const MAXS = (() => { const m = { body: 0, head: 0, rpm: 0, dps: 0, mag: 0, rl: 0, vel: 0, ads: 0 }; PLAYABLE.forEach(k => { const s = wstats({ w: k, mag: 3, stock: 0 }); for (const x in m) m[x] = Math.max(m[x], s[x]); }); return m; })();
function setWeapon(k) {
  const d = WEAPONS[k], old = LO[loSlot];
  LO[loSlot] = { w: k, barrel: d.barrel ? (old.barrel != null ? old.barrel : 3) : 0, mag: d.mag.length > 1 ? (old.mag != null ? old.mag : 3) : 0, stock: d.stock ? (old.stock != null ? old.stock : 3) : 0, optic: d.opt.includes(old.optic) ? old.optic : d.opt.includes('hcog') ? 'hcog' : d.opt[0] };
  save(); renderLoadout(); renderKit();
}
function renderLoadout() {
  $('slots').innerHTML = LO.map((l, i) => `<button class="slot glass ${i === loSlot ? 'on' : ''}" data-i="${i}"><small>${i ? 'Secondary · key 2' : 'Primary · key 1'}</small><span>${esc(WEAPONS[l.w].n)}</span></button>`).join('');
  const l = LO[loSlot];
  $('wlist').innerHTML = CLASSES.map(c => `<h4>${c}</h4>` + PLAYABLE.filter(k => WEAPONS[k].cls === c).map(k => `<button class="wbtn ${k === l.w ? 'on' : ''}" data-w="${k}"><i style="background:${AMMO[WEAPONS[k].am]}"></i>${esc(WEAPONS[k].n)}</button>`).join('')).join('');
  const d = WEAPONS[l.w], st = wstats(l);
  const bars = [['Body damage', st.body, MAXS.body, st.body + (d.pel ? ' (' + d.pel + '×' + d.dmg + ')' : '')], ['Headshot', st.head, MAXS.head, st.head], ['Fire rate', st.rpm, MAXS.rpm, st.rpm + ' rpm'], ['Body DPS', st.dps, MAXS.dps, st.dps], ['Magazine', st.mag, 60, st.mag], ['Reload', 4.5 - st.rl, 4.5, st.rl.toFixed(2) + 's'], ['Velocity', st.vel, MAXS.vel, st.vel + ' m/s'], ['ADS speed', 400 - st.ads, 400, st.ads + ' ms']];
  const tiers = (key, n, ok) => `<div class="tiers" data-k="${key}">` + [...Array(n)].map((_, i) => `<button ${ok ? '' : 'disabled'} class="${(l[key] || 0) === i ? 'on' : ''}" data-v="${i}" style="--c:${RAR[i]}">${RARN[i]}</button>`).join('') + '</div>';
  $('wdet').innerHTML = `<div>
    <h3>${esc(d.n)}</h3><div class="wsub">${d.cls} · ${d.mode === 'auto' ? 'Automatic' : d.mode === 'burst' ? '3-round burst' : 'Single fire'}<span class="ammo-tag" style="background:${AMMO[d.am]}">${d.am}</span></div>
    <div class="bars">${bars.map(b => `<div class="bar"><span>${b[0]}</span><div><i style="width:${clamp(b[1] / b[2] * 100, 4, 100)}%"></i></div><b>${b[3]}</b></div>`).join('')}</div>
    <div class="att">
      <div class="row"><span>Optic</span><div class="tiers" data-k="optic">${d.opt.map(o => `<button class="${l.optic === o ? 'on' : ''}" data-v="${o}" style="--c:#e8e8e8">${esc(OPTICS[o].n)}</button>`).join('')}</div></div>
      <div class="row"><span>Barrel</span>${d.barrel ? tiers('barrel', 4, 1) : '<span class="hint">No barrel slot</span>'}</div>
      <div class="row"><span>Magazine</span>${d.mag.length > 1 ? tiers('mag', 4, 1) : '<span class="hint">Fixed magazine</span>'}</div>
      <div class="row"><span>Stock</span>${d.stock ? tiers('stock', 4, 1) : '<span class="hint">No stock slot</span>'}</div>
    </div></div>
    <div class="rec"><h3 style="font-size:24px">Recoil pattern</h3><canvas id="recCv"></canvas><small id="recTxt"></small></div>`;
  drawRecoil(l);
}
$('slots').addEventListener('click', e => { const b = e.target.closest('.slot'); if (b) { loSlot = +b.dataset.i; renderLoadout(); } });
$('wlist').addEventListener('click', e => { const b = e.target.closest('.wbtn'); if (b) { SND.ui(); setWeapon(b.dataset.w); } });
$('wdet').addEventListener('click', e => {
  const b = e.target.closest('.tiers button'); if (!b || b.disabled) return;
  const k = b.parentElement.dataset.k; LO[loSlot][k] = k === 'optic' ? b.dataset.v : +b.dataset.v; SND.ui(); save(); renderLoadout(); renderKit();
});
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
    { k: 'renderScale', l: 'Render scale', t: 'seg', o: [[.6, '60%'], [.8, '80%'], [1, '100%'], [1.25, '125%']] },
    { k: 'shadows', l: 'Shadows', t: 'tog' }, { k: 'showFps', l: 'FPS counter', t: 'tog' },
    { k: 'tracers', l: 'Bullet tracers', t: 'tog' }, { k: 'viewmodel', l: 'Show weapon', t: 'tog' }
  ]],
  ['Crosshair', [
    { k: 'xhStyle', l: 'Style', t: 'seg', o: [['apex', 'Apex'], ['cross', 'Cross'], ['dot', 'Dot'], ['circle', 'Circle']] },
    { k: 'xhColor', l: 'Colour', t: 'col', o: ['#7dfc6a', '#ffffff', '#ff3b3b', '#3ff2ff', '#ffe14d', '#ff4dff'] },
    { k: 'xhSize', l: 'Size', t: 'num', min: .5, max: 2.5, step: .1 }, { k: 'xhOutline', l: 'Outline', t: 'tog' }
  ]],
  ['Targets', [
    { k: 'dummyShield', l: 'Dummy shield', t: 'seg', o: SHIELDS.map(s => [s.v, s.n]) },
    { k: 'dummySpeed', l: 'Target speed', t: 'seg', o: [[.7, 'Slow'], [1, 'Normal'], [1.3, 'Fast'], [1.65, 'Octane']] },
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
  if (k === 'renderScale') resize();
  if (k === 'shadows') { renderer.shadowMap.enabled = v; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
  if ((k === 'volume') && AU.master) AU.master.gain.value = v;
  if (k === 'fov' && !RUN) { camera.fov = vfovFromApex(v); camera.updateProjectionMatrix(); }
  save(); renderSensbox(); updCalc();
}
function ctlHTML(it) {
  const v = getS(it.k);
  if (it.t === 'num') return `<input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-k="${it.k}"><input type="number" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-k="${it.k}">`;
  if (it.t === 'tog') return `<button class="tog ${v ? 'on' : ''}" data-k="${it.k}" aria-pressed="${!!v}" aria-label="${esc(it.l)}"></button>`;
  if (it.t === 'seg') return `<div class="seg" data-k="${it.k}">${it.o.map(o => `<button class="${o[0] === v ? 'on' : ''}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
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
window.__comet = { IN, S, LO, openDrill, get RUN() { return RUN; }, P, WS, TARGETS: () => TARGETS, fire: () => fire(cur()), endRun, onLock, beginCount };
})();
