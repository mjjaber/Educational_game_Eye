// =====================================================================
//  EYE EXPLORER — a 3D adventure inside the human eye (for curious kids)
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------------------------------------------------------------- helpers
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const easeInOut = (k) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

// ---------------------------------------------------------------- save data
let save = {};
try { save = JSON.parse(localStorage.getItem('eyeExplorer') || '{}'); } catch (e) { save = {}; }
save.stars = save.stars || 0; save.badges = save.badges || {}; save.best = save.best || 0;
function persist() { try { localStorage.setItem('eyeExplorer', JSON.stringify(save)); } catch (e) {} }
function refreshStars() {
  $('#starCount').textContent = save.stars;
  $$('[data-badge]').forEach((el) => el.classList.toggle('on', !!save.badges[el.dataset.badge]));
}
function addStars(n) {
  if (n <= 0) return;
  save.stars += n; persist(); refreshStars();
  const p = $('#starPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
  sfx.star();
}
function award(badge, stars, msg) {
  const first = !save.badges[badge];
  save.badges[badge] = true; persist();
  addStars(stars);
  toast(first ? `🏅 New badge! +${stars} ⭐` : (msg || `+${stars} ⭐`));
  confetti(first ? 220 : 120);
}

// ---------------------------------------------------------------- audio
let actx = null, muted = false, voiceOn = true;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(f, d = 0.12, type = 'sine', v = 0.15, f2 = null, delay = 0) {
  const a = audio(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.03);
}
function noise(d = 0.4, v = 0.12, freq = 1200) {
  const a = audio(); if (!a || muted) return;
  const len = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = v;
  s.connect(f).connect(g).connect(a.destination); s.start();
}
const sfx = {
  click: () => tone(520, 0.08, 'triangle', 0.12, 820),
  pop: () => { tone(700, 0.07, 'square', 0.06, 1500); tone(1300, 0.09, 'sine', 0.09, 2200, 0.03); },
  zap: () => { tone(1600, 0.14, 'sawtooth', 0.05, 260); tone(2400, 0.06, 'sine', 0.06, 3000); },
  hurt: () => { tone(200, 0.28, 'sawtooth', 0.1, 70); noise(0.2, 0.08, 400); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, null, i * 0.09)),
  star: () => [988, 1319, 1760].forEach((f, i) => tone(f, 0.14, 'sine', 0.1, null, i * 0.06)),
  wrong: () => { tone(320, 0.15, 'square', 0.06, 220); tone(240, 0.22, 'square', 0.06, 150, 0.12); },
  power: () => [400, 600, 800, 1000, 1300, 1600].forEach((f, i) => tone(f, 0.1, 'triangle', 0.09, null, i * 0.04)),
  tick: () => tone(1500, 0.04, 'square', 0.04),
  whoosh: () => noise(0.35, 0.1, 900),
  blink: () => tone(300, 0.1, 'sine', 0.12, 600),
  boing: () => tone(220, 0.35, 'sine', 0.18, 660),
  sizzle: () => { noise(1.4, 0.09, 3000); tone(90, 1.2, 'sawtooth', 0.04, 60); },
  bounce: () => tone(900, 0.1, 'triangle', 0.1, 1800),
};
function speak(txt) {
  if (!voiceOn || muted || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const clean = txt.replace(/<[^>]+>/g, '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean);
    u.rate = 0.95; u.pitch = 1.25; u.lang = 'en-US';
    speechSynthesis.speak(u);
  } catch (e) {}
}
function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) {} }

// ---------------------------------------------------------------- 2D fx (confetti, floating text, toast)
const fx = $('#fx'), fxc = fx.getContext('2d');
let confettiParts = [];
function confetti(n = 140, x = null, y = null) {
  const W = innerWidth, H = innerHeight;
  const cols = ['#ff5fa2', '#ffd23f', '#3ee6b0', '#47c6ff', '#8b5cff', '#ff8a3d', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const fromPoint = x !== null;
    confettiParts.push({
      x: fromPoint ? x : rand(0, W), y: fromPoint ? y : rand(-H * 0.2, -10),
      vx: fromPoint ? rand(-6, 6) : rand(-1.5, 1.5), vy: fromPoint ? rand(-11, -3) : rand(2, 6),
      r: rand(5, 11), rot: rand(0, TAU), vr: rand(-0.3, 0.3), c: pick(cols), shape: Math.random() < 0.25 ? 'star' : 'rect', life: 1,
    });
  }
}
function drawConfetti(dt) {
  const W = innerWidth, H = innerHeight;
  if (fx.width !== W || fx.height !== H) { fx.width = W; fx.height = H; }
  fxc.clearRect(0, 0, W, H);
  confettiParts = confettiParts.filter((p) => p.y < H + 30 && p.life > 0);
  for (const p of confettiParts) {
    p.vy += 0.18 * dt * 60; p.vx *= 0.99; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.rot += p.vr;
    fxc.save(); fxc.translate(p.x, p.y); fxc.rotate(p.rot); fxc.fillStyle = p.c;
    if (p.shape === 'star') { fxc.font = `${p.r * 2.4}px serif`; fxc.fillText('⭐', -p.r, p.r); }
    else fxc.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66);
    fxc.restore();
  }
}
function floatText(x, y, text, color = '#fff') {
  const d = document.createElement('div'); d.className = 'float'; d.textContent = text;
  d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = color;
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}
let toastTimer = 0;
function toast(html) {
  const t = $('#toast'); t.innerHTML = html; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
function bodyFlash(cls, ms = 350) { document.body.classList.remove(cls); void document.body.offsetWidth; document.body.classList.add(cls); setTimeout(() => document.body.classList.remove(cls), ms); }

// ---------------------------------------------------------------- renderer & scene
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;
renderer.autoClear = false;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
camera.position.set(0, 0, 5.5);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
controls.minDistance = 1.8; controls.maxDistance = 9; controls.rotateSpeed = 0.8; controls.enabled = false;

const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x6a4ca8, 1.1); scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2); keyLight.position.set(3, 4, 5); scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x88ccff, 1.4); rimLight.position.set(-4, 2, -3); scene.add(rimLight);
const warmLight = new THREE.PointLight(0xffb070, 6, 12); warmLight.position.set(0, -2, 3); scene.add(warmLight);

const world = new THREE.Group(); scene.add(world);

// clipping plane used for the "cut-open" view.  Everything with x > constant is hidden.
const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 50);
const CLIP = [clipPlane];

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const irisTex = canvasTex(512, 512, (g, w) => {
  const cx = w / 2, R = w / 2;
  const grd = g.createRadialGradient(cx, cx, R * 0.25, cx, cx, R);
  grd.addColorStop(0, '#ffcf5a'); grd.addColorStop(0.3, '#7fe8c8'); grd.addColorStop(0.58, '#2fa8e0'); grd.addColorStop(0.88, '#1d4fa8'); grd.addColorStop(1, '#0b1f4a');
  g.fillStyle = grd; g.beginPath(); g.arc(cx, cx, R, 0, TAU); g.fill();
  for (let i = 0; i < 320; i++) {
    const a = Math.random() * TAU, r0 = R * rand(0.3, 0.45), r1 = R * rand(0.6, 0.95);
    g.strokeStyle = `hsla(${rand(165, 215)},85%,${rand(55, 88)}%,${rand(0.15, 0.5)})`; g.lineWidth = rand(1, 3.5);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    const a2 = a + rand(-0.1, 0.1); g.quadraticCurveTo(cx + Math.cos(a + 0.05) * (r0 + r1) / 2, cx + Math.sin(a + 0.05) * (r0 + r1) / 2, cx + Math.cos(a2) * r1, cx + Math.sin(a2) * r1); g.stroke();
  }
  for (let i = 0; i < 50; i++) { const a = Math.random() * TAU, r = R * rand(0.35, 0.6); g.fillStyle = `rgba(255,${rand(180, 230)},90,${rand(0.3, 0.7)})`; g.beginPath(); g.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, rand(2, 6), 0, TAU); g.fill(); }
  g.lineWidth = R * 0.09; g.strokeStyle = 'rgba(6,18,52,.85)'; g.beginPath(); g.arc(cx, cx, R * 0.955, 0, TAU); g.stroke();
});
const scleraTex = canvasTex(1024, 512, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#f4fbff'); grd.addColorStop(0.5, '#fffaf6'); grd.addColorStop(1, '#ffeeee');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    let x = rand(0, w), y = h * rand(0.45, 0.65); g.strokeStyle = `rgba(214,60,70,${rand(0.25, 0.5)})`; g.lineWidth = rand(1.5, 3);
    g.beginPath(); g.moveTo(x, y);
    const steps = 14; for (let s = 0; s < steps; s++) { x += rand(-14, 14); y -= rand(10, 22); g.lineTo(x, y); g.lineWidth *= 0.92; if (y < h * 0.12) break; }
    g.stroke();
  }
});
const retinaTex = canvasTex(1024, 512, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffb07a'); grd.addColorStop(1, '#e8503b');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  const branch = (x, y, a, len, wdt, depth) => {
    if (depth <= 0 || wdt < 0.6) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.strokeStyle = depth % 2 ? '#a3161e' : '#c22a2a'; g.lineWidth = wdt; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo((x + x2) / 2 + rand(-10, 10), (y + y2) / 2 + rand(-10, 10), x2, y2); g.stroke();
    branch(x2, y2, a + rand(-0.5, -0.15), len * 0.8, wdt * 0.72, depth - 1);
    branch(x2, y2, a + rand(0.15, 0.5), len * 0.8, wdt * 0.72, depth - 1);
  };
  for (let i = 0; i < 9; i++) branch(rand(0, w), h, -Math.PI / 2 + rand(-0.4, 0.4), rand(60, 100), 7, 6);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,220,180,${rand(0.05, 0.15)})`; g.fillRect(rand(0, w), rand(0, h), 2, 2); }
});
const glowTex = canvasTex(128, 128, (g, w) => {
  const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.7)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, w);
});
function emojiTex(emoji, size = 128, opts = {}) {
  return canvasTex(size, size, (g, w) => {
    if (opts.bubble) {
      const grd = g.createRadialGradient(w * 0.4, w * 0.35, 4, w / 2, w / 2, w / 2);
      grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, opts.bubble);
      g.fillStyle = grd; g.beginPath(); g.arc(w / 2, w / 2, w * 0.44, 0, TAU); g.fill();
      g.lineWidth = w * 0.06; g.strokeStyle = opts.ring || '#ffffff'; g.stroke();
    }
    g.font = `${w * (opts.scale || 0.56)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (opts.flip) { g.translate(w / 2, w / 2); g.scale(1, -1); g.translate(-w / 2, -w / 2); }
    g.fillText(emoji, w / 2, w / 2 + w * 0.04);
  });
}

// ---------------------------------------------------------------- sparkles background
const sparkGeo = new THREE.BufferGeometry();
const SPN = 260, spPos = new Float32Array(SPN * 3), spCol = new Float32Array(SPN * 3), spSpeed = new Float32Array(SPN);
const spPal = [0xffffff, 0xffe36e, 0x8ef3ff, 0xff9fd0, 0xb7a3ff].map((c) => new THREE.Color(c));
for (let i = 0; i < SPN; i++) {
  spPos[i * 3] = rand(-14, 14); spPos[i * 3 + 1] = rand(-9, 9); spPos[i * 3 + 2] = rand(-14, -3);
  const c = pick(spPal); spCol.set([c.r, c.g, c.b], i * 3); spSpeed[i] = rand(0.1, 0.45);
}
sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
const sparkles = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.16, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
scene.add(sparkles);

// ---------------------------------------------------------------- burst particles (pool of sprites)
const burstPool = [];
const bursts = new THREE.Group(); scene.add(bursts);
function burst(pos, color = 0xffe36e, n = 12, speed = 2.2, size = 0.22) {
  for (let i = 0; i < n; i++) {
    let s = burstPool.pop();
    if (!s) s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.material.color.set(color); s.material.opacity = 1; s.position.copy(pos); s.scale.setScalar(size);
    const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1.2));
    s.userData = { v, life: rand(0.5, 0.9), max: 0, size };
    s.userData.max = s.userData.life;
    bursts.add(s);
  }
}
function updateBursts(dt) {
  for (let i = bursts.children.length - 1; i >= 0; i--) {
    const s = bursts.children[i], u = s.userData;
    u.life -= dt; s.position.addScaledVector(u.v, dt); u.v.multiplyScalar(0.94);
    const k = u.life / u.max; s.material.opacity = k; s.scale.setScalar(u.size * (0.5 + k));
    if (u.life <= 0) { bursts.remove(s); burstPool.push(s); }
  }
}

// ---------------------------------------------------------------- tweens
let tweens = [];
function tween(dur, fn, done, ease = easeInOut) { const tw = { t: 0, dur, fn, done, ease }; tweens.push(tw); return tw; }
function updateTweens(dt) {
  const list = tweens.slice();
  for (const tw of list) {
    tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(tw.ease(k));
    if (k >= 1) { tweens = tweens.filter((x) => x !== tw); tw.done && tw.done(); }
  }
}
function camTo(pos, target, dur = 1.2) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
  return tween(dur, (k) => { camera.position.lerpVectors(p0, p1, k); controls.target.lerpVectors(t0, t1, k); camera.lookAt(controls.target); });
}
function killTweens() { tweens = []; }

// =====================================================================
//  THE EYE
// =====================================================================
function makeEye() {
  const root = new THREE.Group();
  const ball = new THREE.Group(); root.add(ball);
  const mats = {};
  const phys = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ clippingPlanes: CLIP, side: THREE.DoubleSide }, o));

  // sclera (white of the eye) – a sphere with a hole at the front (pole along +z)
  const sg = new THREE.SphereGeometry(1, 96, 64, 0, TAU, 0.36, Math.PI - 0.36); sg.rotateX(Math.PI / 2);
  mats.sclera = phys({ map: scleraTex, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, emissive: 0x000000 });
  const sclera = new THREE.Mesh(sg, mats.sclera); ball.add(sclera);

  // choroid (dark blood layer)
  const cg = new THREE.SphereGeometry(0.978, 96, 64, 0, TAU, 0.5, Math.PI - 0.5); cg.rotateX(Math.PI / 2);
  mats.choroid = phys({ color: 0x6e2236, roughness: 0.7 });
  const choroid = new THREE.Mesh(cg, mats.choroid); ball.add(choroid);

  // retina
  const rg = new THREE.SphereGeometry(0.957, 96, 64, 0, TAU, 1.05, Math.PI - 1.05); rg.rotateX(Math.PI / 2);
  mats.retina = phys({ map: retinaTex, roughness: 0.55, emissive: 0x401000, emissiveIntensity: 0.5 });
  const retina = new THREE.Mesh(rg, mats.retina); ball.add(retina);

  // macula + burn spot
  mats.macula = new THREE.MeshStandardMaterial({ color: 0xffd54a, emissive: 0x7a5200, emissiveIntensity: 0.6, side: THREE.DoubleSide, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -2 });
  const macula = new THREE.Mesh(new THREE.CircleGeometry(0.12, 40), mats.macula); macula.position.set(-0.05, 0, -0.948); ball.add(macula);
  mats.burn = new THREE.MeshBasicMaterial({ color: 0x1e0703, transparent: true, opacity: 0, side: THREE.DoubleSide, clippingPlanes: CLIP, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const burnSpot = new THREE.Mesh(new THREE.CircleGeometry(0.085, 40), mats.burn); burnSpot.position.set(-0.05, 0, -0.944); ball.add(burnSpot);

  // optic disc + optic nerve
  const discDir = new THREE.Vector3(-0.3, 0, -0.93).normalize();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0x554422, side: THREE.DoubleSide, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -2 }));
  disc.position.copy(discDir).multiplyScalar(0.95); disc.lookAt(0, 0, 0); ball.add(disc);
  const ng = new THREE.CylinderGeometry(0.15, 0.18, 1.15, 32); ng.rotateX(Math.PI / 2);
  mats.nerve = phys({ color: 0xffd27a, roughness: 0.45, clearcoat: 0.5, emissive: 0x000000 });
  const nerve = new THREE.Mesh(ng, mats.nerve); nerve.position.set(-0.3, 0, -1.5); ball.add(nerve);

  // vitreous jelly
  mats.vitreous = phys({ color: 0x9fe9ff, transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false, side: THREE.FrontSide, emissive: 0x000000 });
  const vitreous = new THREE.Mesh(new THREE.SphereGeometry(0.93, 64, 48), mats.vitreous);
  vitreous.scale.set(0.95, 0.95, 0.82); vitreous.position.z = -0.2; ball.add(vitreous);

  // ciliary body + zonules (they hold the lens)
  mats.ciliary = phys({ color: 0x8a3b4a, roughness: 0.6 });
  const cil = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 18, 72), mats.ciliary); cil.position.z = 0.72; ball.add(cil);
  const zp = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; zp.push(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.72, Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0.72 + (i % 2 ? 0.04 : -0.04)); }
  const zg = new THREE.BufferGeometry(); zg.setAttribute('position', new THREE.Float32BufferAttribute(zp, 3));
  ball.add(new THREE.LineSegments(zg, new THREE.LineBasicMaterial({ color: 0xffe9d0, transparent: true, opacity: 0.6, clippingPlanes: CLIP })));

  // lens
  mats.lens = phys({ color: 0xcff4ff, transparent: true, opacity: 0.5, roughness: 0.08, clearcoat: 1, depthWrite: false, envMapIntensity: 1.6, emissive: 0x000000 });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.27, 48, 32), mats.lens); lens.scale.set(1, 1, 0.52); lens.position.z = 0.72; ball.add(lens);

  // iris (ring) + pupil
  mats.iris = new THREE.MeshStandardMaterial({ map: irisTex, roughness: 0.42, side: THREE.DoubleSide, clippingPlanes: CLIP, emissive: 0x000000 });
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.345, 96, 1), mats.iris); iris.position.z = 0.875; ball.add(iris);
  mats.pupil = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.15, side: THREE.DoubleSide, clippingPlanes: CLIP, emissive: 0x000000 });
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mats.pupil); pupil.position.z = 0.871; pupil.scale.setScalar(0.135); ball.add(pupil);

  // cornea (clear dome)
  const cog = new THREE.SphereGeometry(0.5, 64, 24, 0, TAU, 0, 0.78); cog.rotateX(Math.PI / 2);
  mats.cornea = phys({ color: 0xdff8ff, transparent: true, opacity: 0.22, roughness: 0, clearcoat: 1, clearcoatRoughness: 0, depthWrite: false, envMapIntensity: 3, emissive: 0x000000 });
  const cornea = new THREE.Mesh(cog, mats.cornea); cornea.position.z = 0.58; ball.add(cornea);
  // little shine highlight
  const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  shine.scale.setScalar(0.14); shine.position.set(0.12, 0.16, 1.07); ball.add(shine);

  // eyelids (not part of the ball, so the eye can look around under them)
  const lids = new THREE.Group(); root.add(lids);
  mats.lid = new THREE.MeshPhysicalMaterial({ color: 0xffa58a, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xffc6d6), side: THREE.DoubleSide, clearcoat: 0.3 });
  const upperPivot = new THREE.Group(), lowerPivot = new THREE.Group(); lids.add(upperPivot, lowerPivot);
  upperPivot.add(new THREE.Mesh(new THREE.SphereGeometry(1.065, 64, 32, 0, Math.PI, 0, Math.PI / 2), mats.lid));
  lowerPivot.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 64, 32, 0, Math.PI, Math.PI / 2, Math.PI / 2), mats.lid));
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x2a1530, roughness: 0.6 });
  const lashGeo = new THREE.ConeGeometry(0.03, 0.15, 6); lashGeo.translate(0, 0.075, 0);
  for (let i = 0; i < 11; i++) {
    const phi = lerp(0.35, Math.PI - 0.35, i / 10);
    const p = new THREE.Vector3(-Math.cos(phi), 0, Math.sin(phi)).multiplyScalar(1.06);
    const dir = p.clone().normalize().add(new THREE.Vector3(0, 0.9, 0)).normalize();
    const l = new THREE.Mesh(lashGeo, lashMat); l.position.copy(p); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    upperPivot.add(l);
  }

  const eye = {
    root, ball, lids, mats, upperPivot, lowerPivot,
    meshes: { sclera, choroid, retina, macula, nerve, vitreous, lens, iris, pupil, cornea, disc },
    pupilR: 0.135, pupilTarget: 0.135, cloud: 0, cloudShown: -1, burn: 0, red: 0,
    lidOpen: 1, blinkT: -1, lookTarget: null, highlight: null, hiT: 0,
  };
  const baseLens = new THREE.Color(0xcff4ff), cloudyLens = new THREE.Color(0xf3e2a8);
  const pupilDark = new THREE.Color(0x050508), pupilMilky = new THREE.Color(0xb8bfc4);
  const tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const hiColor = new THREE.Color(0x4fc8ff);

  eye.blink = () => { if (eye.blinkT < 0) { eye.blinkT = 0; } };
  eye.isClosed = () => eye.lidOpen < 0.35;
  eye.update = (dt, time) => {
    // pupil size
    eye.pupilR = lerp(eye.pupilR, eye.pupilTarget, 1 - Math.exp(-dt * 5));
    if (Math.abs(eye.pupilR - (iris.userData.r || 0)) > 0.002) {
      iris.geometry.dispose(); iris.geometry = new THREE.RingGeometry(eye.pupilR, 0.345, 96, 1); iris.userData.r = eye.pupilR;
      pupil.scale.setScalar(eye.pupilR + 0.006);
    }
    // cloudy lens (cataract) + milky pupil
    if (Math.abs(eye.cloud - eye.cloudShown) > 0.003) {
      const c = eye.cloud; eye.cloudShown = c;
      mats.lens.color.copy(baseLens).lerp(cloudyLens, c);
      mats.lens.opacity = lerp(0.45, 0.97, c); mats.lens.roughness = lerp(0.08, 0.7, c);
      mats.pupil.color.copy(pupilDark).lerp(pupilMilky, c * 0.85);
    }
    mats.burn.opacity = clamp(eye.burn) * 0.97;
    mats.sclera.emissive.setRGB(0.4 * eye.red, 0.02 * eye.red, 0.03 * eye.red);
    // blinking
    if (eye.blinkT >= 0) {
      eye.blinkT += dt; const T = 0.32;
      eye.lidOpen = eye.blinkT < T / 2 ? 1 - eye.blinkT / (T / 2) : clamp((eye.blinkT - T / 2) / (T / 2));
      if (eye.blinkHold && eye.blinkT > T / 2 && eye.blinkT < T / 2 + eye.blinkHold) eye.lidOpen = 0;
      if (eye.blinkT > T + (eye.blinkHold || 0)) { eye.blinkT = -1; eye.lidOpen = 1; eye.blinkHold = 0; }
      else if (eye.blinkHold && eye.blinkT > T / 2 + eye.blinkHold) eye.lidOpen = clamp((eye.blinkT - T / 2 - eye.blinkHold) / (T / 2));
    }
    nerve.visible = disc.visible = !lids.visible;
    upperPivot.rotation.x = lerp(0, -1.18, eye.lidOpen);
    lowerPivot.rotation.x = lerp(0, 0.92, eye.lidOpen);
    // looking around
    if (eye.lookTarget) {
      tmpV.copy(eye.lookTarget); root.worldToLocal(tmpV);
      tmpM.lookAt(tmpV, zero, up); tmpQ.setFromRotationMatrix(tmpM);
      ball.quaternion.slerp(tmpQ, 1 - Math.exp(-dt * 8));
    } else ball.quaternion.slerp(tmpQ.identity(), 1 - Math.exp(-dt * 4));
    // highlight pulse
    for (const m of Object.values(mats)) if (m.emissive && m.userData.hi) { m.emissive.setRGB(0, 0, 0); m.userData.hi = false; }
    if (eye.highlight) {
      const k = 0.35 + 0.3 * Math.sin(time * 6);
      for (const m of eye.highlight) { m.userData.hi = true; m.emissive.copy(hiColor).multiplyScalar(k); }
    }
    if (mats.macula.userData.hi === false) { mats.macula.emissive.set(0x7a5200); }
    if (mats.retina.userData.hi === false) { mats.retina.emissive.set(0x401000); }
  };
  return eye;
}
const eye = makeEye();
world.add(eye.root);

function setCut(target, dur = 1.0) {
  // target: 0 = cut in half, 1 = whole eye
  const from = clipPlane.constant > 2 ? 1.12 : clipPlane.constant;
  const to = target === 0 ? 0 : 1.12;
  if (dur <= 0) { clipPlane.constant = target === 0 ? 0 : 50; return; }
  tween(dur, (k) => { clipPlane.constant = lerp(from, to, k); }, () => { if (target !== 0) clipPlane.constant = 50; });
}
function resetEye() {
  eye.root.position.set(0, 0, 0); eye.root.rotation.set(0, 0, 0); eye.root.scale.setScalar(1);
  eye.ball.quaternion.identity(); eye.lookTarget = null; eye.highlight = null;
  eye.lids.visible = true; eye.lidOpen = 1; eye.blinkT = -1;
  eye.cloud = 0; eye.burn = 0; eye.red = 0; eye.pupilTarget = 0.135;
  world.rotation.set(0, 0, 0);
  clipPlane.constant = 50;
}

// =====================================================================
//  DNA helix (rendered in its own little canvas)
// =====================================================================
const dna = (() => {
  const cv = document.createElement('canvas'); cv.className = 'dna-canvas';
  let r = null; const sc = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50); cam.position.set(0, 0, 9.2);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x664488, 1.4)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(2, 3, 4); sc.add(dl);
  const g = new THREE.Group(); sc.add(g);
  const N = 16, turns = 1.6, R = 0.85, H = 5.2;
  const strandMat = [new THREE.MeshPhysicalMaterial({ color: 0x6ec6ff, clearcoat: 1, roughness: 0.25 }), new THREE.MeshPhysicalMaterial({ color: 0xff8fd6, clearcoat: 1, roughness: 0.25 })];
  for (let s = 0; s < 2; s++) {
    const pts = [];
    for (let i = 0; i <= 120; i++) { const a = (i / 120) * turns * TAU + s * Math.PI; pts.push(new THREE.Vector3(R * Math.cos(a), -H / 2 + (H * i) / 120, R * Math.sin(a))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.1, 12), strandMat[s]));
  }
  const baseCols = [[0xffd23f, 0x3ee6b0], [0xff8a3d, 0x8b5cff], [0x3ee6b0, 0xffd23f], [0x8b5cff, 0xff8a3d]];
  const rungs = []; const halfGeo = new THREE.CylinderGeometry(0.085, 0.085, R, 12); halfGeo.translate(0, R / 2, 0);
  const knob = new THREE.SphereGeometry(0.12, 12, 10);
  for (let k = 0; k < N; k++) {
    const a = ((k + 0.5) / N) * turns * TAU, y = -H / 2 + (H * (k + 0.5)) / N;
    const pair = pick(baseCols); const rung = new THREE.Group(); rung.position.set(0, y, 0); g.add(rung);
    const halves = [];
    for (let s = 0; s < 2; s++) {
      const m = new THREE.MeshPhysicalMaterial({ color: pair[s], roughness: 0.3, clearcoat: 0.6, emissive: 0x000000 });
      const h = new THREE.Mesh(halfGeo, m);
      const dir = new THREE.Vector3(Math.cos(a + s * Math.PI), 0, Math.sin(a + s * Math.PI));
      const piv = new THREE.Group(); piv.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      // half goes from the strand (outside) toward the centre
      h.rotation.z = Math.PI; h.position.set(0, R, 0);
      piv.add(h); const kb = new THREE.Mesh(knob, m); kb.position.set(0, 0.03, 0); piv.add(kb);
      rung.add(piv); halves.push({ piv, h, m, base: new THREE.Color(pair[s]), dir });
    }
    rungs.push({ halves, broken: 0, target: 0, fix: 0 });
  }
  const order = shuffle([...Array(N).keys()]);
  let breaks = 0;
  const red = new THREE.Color(0xff2a3c), green = new THREE.Color(0x5dff9e);
  function setBreaks(n) {
    n = Math.max(0, Math.min(N, Math.round(n)));
    breaks = n; order.forEach((idx, i) => { rungs[idx].target = i < n ? 1 : 0; });
  }
  function repairOne() {
    if (breaks <= 0) return false;
    const idx = order[breaks - 1]; rungs[idx].fix = 1; setBreaks(breaks - 1); return true;
  }
  function update(dt, time) {
    g.rotation.y += dt * 0.6;
    for (const rg of rungs) {
      rg.broken = lerp(rg.broken, rg.target, 1 - Math.exp(-dt * 6));
      rg.fix = Math.max(0, rg.fix - dt * 1.2);
      for (const h of rg.halves) {
        const b = rg.broken;
        h.h.position.y = R + b * 0.05; h.h.scale.y = 1 - b * 0.35;
        h.piv.position.copy(h.dir).multiplyScalar(b * 0.1).setY(Math.sin(time * 20 + h.dir.x * 9) * 0.02 * b);
        h.m.color.copy(h.base).lerp(red, b * 0.85);
        h.m.emissive.copy(red).multiplyScalar(b * (0.25 + 0.25 * Math.sin(time * 10))).add(green.clone().multiplyScalar(rg.fix * 0.8));
      }
    }
  }
  function attach(el) { if (cv.parentElement !== el) el.prepend(cv); }
  function render() {
    if (!cv.isConnected || cv.offsetParent === null) return;
    if (!r) { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0, 0); }
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.floor(w * r.getPixelRatio()) || cv.height !== Math.floor(h * r.getPixelRatio())) { r.setSize(w, h, false); }
    cam.aspect = w / h; cam.position.z = w / h < 0.8 ? 9.2 / Math.max(0.55, w / h / 0.8) : 9.2; cam.updateProjectionMatrix();
    r.render(sc, cam);
  }
  return { setBreaks, repairOne, update, attach, render, get breaks() { return breaks; }, N };
})();

// =====================================================================
//  Lens proteins (crystallins) – tidy & clear vs clumped & cloudy
// =====================================================================
const prot = (() => {
  const cv = $('#protCv'); let r = null;
  const sc = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50); cam.position.set(0, 0.4, 8);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x553388, 1.3)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 4, 5); sc.add(dl);
  sc.environment = envTex;
  const g = new THREE.Group(); sc.add(g);
  const geo = new THREE.IcosahedronGeometry(0.26, 2);
  const items = [];
  const clumps = [new THREE.Vector3(-0.9, 0.5, 0.2), new THREE.Vector3(0.8, -0.3, 0.4), new THREE.Vector3(0.1, 0.9, -0.6)];
  const clear = new THREE.Color(0x9fe6ff), cloudy = new THREE.Color(0xd9a640);
  let i = 0;
  for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) {
    const home = new THREE.Vector3((x - 1.5) * 0.75, (y - 1) * 0.75, (z - 1) * 0.75);
    const c = clumps[i % 3];
    const clumpPos = c.clone().add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(0.15, 0.48)));
    const m = new THREE.MeshPhysicalMaterial({ color: clear, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(home); g.add(mesh);
    items.push({ mesh, m, home, clumpPos, th: rand(0, 0.85), ph: rand(0, TAU) });
    i++;
  }
  // a beam of light shining through
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamIn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3, 20, 1, true), beamMat); beamIn.rotation.z = Math.PI / 2; beamIn.position.x = -3.2; sc.add(beamIn);
  const beamOutMat = beamMat.clone();
  const beamOut = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3, 20, 1, true), beamOutMat); beamOut.rotation.z = Math.PI / 2; beamOut.position.x = 3.2; sc.add(beamOut);
  let amount = 0;
  function update(dt, time) {
    g.rotation.y = Math.sin(time * 0.4) * 0.5;
    for (const it of items) {
      const k = smooth(it.th, it.th + 0.25, amount);
      it.mesh.position.lerpVectors(it.home, it.clumpPos, k);
      const j = 0.04 + k * 0.02; it.mesh.position.x += Math.sin(time * 3 + it.ph) * j; it.mesh.position.y += Math.cos(time * 2.6 + it.ph) * j;
      it.m.color.copy(clear).lerp(cloudy, k); it.mesh.scale.setScalar(1 + k * 0.35);
    }
    beamOutMat.opacity = 0.35 * (1 - amount * 0.9);
  }
  function render() {
    if (!cv || cv.offsetParent === null) return;
    if (!r) { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0, 0); }
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.floor(w * r.getPixelRatio())) r.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); cam.lookAt(0, 0, 0);
    r.render(sc, cam);
  }
  return { update, render, set amount(v) { amount = v; }, get amount() { return amount; } };
})();

// =====================================================================
//  View rectangle / picking helpers
// =====================================================================
const viewEl = $('#view');
let viewRect = { x: 0, y: 0, w: innerWidth, h: innerHeight };
function measureView() {
  const r = viewEl.getBoundingClientRect();
  viewRect = { x: r.left, y: r.top, w: Math.max(1, r.width), h: Math.max(1, r.height) };
}
new ResizeObserver(measureView).observe(viewEl);
function toNDC(cx, cy) { return new THREE.Vector2(((cx - viewRect.x) / viewRect.w) * 2 - 1, -((cy - viewRect.y) / viewRect.h) * 2 + 1); }
function toScreen(v3) { const p = v3.clone().project(camera); return { x: viewRect.x + ((p.x + 1) / 2) * viewRect.w, y: viewRect.y + ((1 - p.y) / 2) * viewRect.h, z: p.z }; }
const raycaster = new THREE.Raycaster();

// =====================================================================
//  MODES
// =====================================================================
const modes = {};
let mode = null, modeName = '';
const titles = { home: '', explore: '🔬 Explore the Eye', trip: '💡 Light Trip', blaster: '☀️ Sun Blaster', time: '⏳ Time Machine', quiz: '❓ Eye Quiz' };
function go(name) {
  if (mode && mode.exit) mode.exit();
  stopSpeak(); killTweens();
  $$('.screen').forEach((s) => s.classList.remove('active'));
  $('#s-' + name).classList.add('active');
  document.body.dataset.mode = name; document.body.classList.remove('dark');
  $('#modeTitle').textContent = titles[name] || '';
  modeName = name; mode = modes[name];
  resetEye(); controls.enabled = false;
  measureView();
  mode.enter();
  measureView();
}

// ---------------------------------------------------------------- HOME
const homeLook = new THREE.Vector3(0, 0, 3);
modes.home = {
  nextBlink: 2,
  enter() {
    camera.position.set(0, 0, 4.6); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0);
    eye.lookTarget = homeLook.clone();
    eye.root.scale.setScalar(0.001);
    tween(0.9, (k) => eye.root.scale.setScalar(Math.max(0.001, k)), null, easeOutBack);
  },
  pointer(x, y) {
    const n = toNDC(x, y);
    const v = new THREE.Vector3(n.x, n.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const t = (2.2 - camera.position.z) / v.z; // plane z = 2.2
    homeLook.copy(camera.position).addScaledVector(v, t);
    eye.lookTarget = homeLook.clone();
  },
  tap(x, y) {
    raycaster.setFromCamera(toNDC(x, y), camera);
    if (raycaster.intersectObject(eye.root, true).length) {
      sfx.boing(); eye.blink();
      eye.pupilTarget = 0.26; setTimeout(() => (eye.pupilTarget = 0.135), 600);
      const lines = ["Hee hee, that tickles! 😆", "I'm Ivy! I help you SEE everything! 🌈", "Did you know? You blink about 15 times every minute! 😉",
        "Let's go on an adventure inside me! 🚀", "Light goes in through my pupil — that black circle! ⚫", "Psst... never stare at the sun, OK? 😎"];
      const l = pick(lines); const b = $('#homeBubble'); b.innerHTML = l; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); speak(l);
      tween(0.5, (k) => { eye.root.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.15); });
    }
  },
  update(dt, time) {
    eye.root.position.y = Math.sin(time * 1.6) * 0.06;
    eye.root.rotation.z = Math.sin(time * 0.9) * 0.05;
    this.nextBlink -= dt; if (this.nextBlink < 0) { eye.blink(); this.nextBlink = rand(1.8, 4.5); }
  },
};

// ---------------------------------------------------------------- EXPLORE
const PARTS = [
  { id: 'cornea', name: 'Cornea', emoji: '🪟', pos: [0, 0.3, 1.1], inside: false, mats: ['cornea'],
    text: 'The cornea is the clear, curvy window at the very front of your eye. It bends light so it can come inside!',
    fun: 'Fun fact: the cornea has no blood vessels. It gets oxygen straight from the air! 🌬️' },
  { id: 'iris', name: 'Iris', emoji: '🌈', pos: [0, -0.26, 0.98], inside: false, mats: ['iris'],
    text: 'The iris is the colored part of your eye. It is a ring of tiny muscles that make the pupil bigger or smaller.',
    fun: 'No two irises are exactly the same, not even in twins! 👯' },
  { id: 'pupil', name: 'Pupil', emoji: '⚫', pos: [0.02, 0.0, 1.18], inside: false, mats: ['pupil'],
    text: 'The pupil looks black, but it is really a HOLE that lets light in. It gets tiny in bright light and big in the dark.',
    fun: 'Try it! Press the 🌙 Lights button and watch the pupil change size! 👀' },
  { id: 'lens', name: 'Lens', emoji: '🔍', pos: [0, 0.12, 0.66], inside: true, mats: ['lens'],
    text: 'The lens is like a squishy magnifying glass. Tiny muscles squeeze it to focus on things near and far.',
    fun: 'It is made of super-neat, see-through proteins called crystallins. Too much sun can make them clump and go cloudy! ☁️' },
  { id: 'vitreous', name: 'Vitreous Jelly', emoji: '🫧', pos: [0, 0.4, -0.15], inside: true, mats: ['vitreous'],
    text: 'Your eyeball is filled with clear jelly called the vitreous. It keeps your eye round, like air in a ball!',
    fun: 'It is about 99 percent water! 💧' },
  { id: 'retina', name: 'Retina', emoji: '🎬', pos: [0, 0.64, -0.66], inside: true, mats: ['retina'],
    text: 'The retina is the movie screen at the back of your eye. It has over 100 million light catchers called rods and cones!',
    fun: 'Rods help you see in the dark 🌙. Cones see colors 🎨.' },
  { id: 'macula', name: 'Macula', emoji: '⭐', pos: [-0.05, 0.02, -0.84], inside: true, mats: ['macula'],
    text: 'The macula is a tiny, super-sharp spot in the middle of the retina. You use it to read and to see faces.',
    fun: 'Staring at the sun can burn this spot. That is why we NEVER stare at the sun! ☀️🚫' },
  { id: 'nerve', name: 'Optic Nerve', emoji: '🔌', pos: [-0.3, 0.32, -1.8], inside: false, mats: ['nerve'],
    text: 'The optic nerve is a cable made of about a million tiny wires. It zaps the picture to your brain super fast!',
    fun: 'Where the nerve leaves the eye there are no light catchers. That is your blind spot! 🙈' },
  { id: 'sclera', name: 'Sclera', emoji: '🛡️', pos: [0, -0.8, 0.72], inside: false, mats: ['sclera'],
    text: 'The sclera is the tough white wall of your eye. It protects everything inside, like a helmet!',
    fun: 'Six little muscles hold on to it so your eye can look all around! 👀' },
];
const hotspots = new THREE.Group(); eye.ball.add(hotspots);
const hsTex = {}; const hsFound = {};
PARTS.forEach((p) => {
  hsTex[p.id] = emojiTex(p.emoji, 128, { bubble: '#bfe9ff', ring: '#ffffff' });
  hsFound[p.id] = emojiTex(p.emoji, 128, { bubble: '#ffe36e', ring: '#ff9a2e' });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hsTex[p.id], depthTest: false, transparent: true }));
  s.position.set(...p.pos); s.scale.setScalar(0.2); s.renderOrder = 10; s.userData.part = p;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8fe3ff, depthTest: false, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(1.8); halo.renderOrder = 9; s.add(halo);
  p.sprite = s; hotspots.add(s);
});
hotspots.visible = false;

modes.explore = {
  open: false, found: new Set(), dark: false, sel: null,
  enter() {
    eye.lids.visible = false; hotspots.visible = true;
    this.open = false; this.sel = null; this.found = new Set(); this.dark = false;
    $('#foundN').textContent = 0; $('#cutBtn').textContent = '✂️ Peek Inside!'; $('#lightBtn').textContent = '🌙 Lights off';
    $('#infoCard').classList.remove('show'); $('#exploreHint').style.display = '';
    PARTS.forEach((p) => { p.sprite.material.map = hsTex[p.id]; });
    camera.position.set(3.4, 1.4, 4.6); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0);
    camTo([2.2, 0.8, 3.0], [0, 0, 0], 1.4);
    controls.enabled = true; controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
    setTimeout(() => modeName === 'explore' && speak('Tap the glowing bubbles to discover the parts of the eye!'), 500);
  },
  exit() { hotspots.visible = false; controls.autoRotate = false; document.body.classList.remove('dark'); keyLight.intensity = 2.2; hemi.intensity = 1.1; },
  toggleCut() {
    this.open = !this.open; sfx.whoosh();
    controls.autoRotate = false;
    if (this.open) { setCut(0, 1.1); camTo([3.3, 0.7, 0.9], [-0.1, 0, -0.1], 1.3); $('#cutBtn').textContent = '🔒 Close it up'; speak('Whoa! Now we can see inside the eye!'); }
    else { setCut(1, 1.1); camTo([2.2, 0.8, 3.0], [0, 0, 0], 1.3); $('#cutBtn').textContent = '✂️ Peek Inside!'; }
  },
  toggleLight() {
    this.dark = !this.dark; sfx.click();
    document.body.classList.toggle('dark', this.dark);
    eye.pupilTarget = this.dark ? 0.29 : 0.135;
    keyLight.intensity = this.dark ? 0.7 : 2.2; hemi.intensity = this.dark ? 0.5 : 1.1;
    $('#lightBtn').textContent = this.dark ? '💡 Lights on' : '🌙 Lights off';
    speak(this.dark ? 'In the dark, the pupil opens wide to catch more light!' : 'In bright light, the pupil gets tiny to protect the eye!');
  },
  select(p) {
    this.sel = p; sfx.pop(); controls.autoRotate = false;
    $('#exploreHint').style.display = 'none';
    eye.highlight = p.mats.map((k) => eye.mats[k]);
    $('#icEmoji').textContent = p.emoji; $('#icName').textContent = p.name; $('#icText').textContent = p.text; $('#icFun').textContent = p.fun;
    const card = $('#infoCard'); card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
    speak(p.name + '! ' + p.text);
    if (p.inside && !this.open) this.toggleCut();
    const wp = new THREE.Vector3(...p.pos);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const tgt = wp.clone().multiplyScalar(0.5);
    const pos = tgt.clone().addScaledVector(dir, 2.6);
    camTo(pos.toArray(), tgt.toArray(), 0.9);
    burst(wp, 0x9fe8ff, 14, 1.2, 0.12);
  },
  confirm() {
    const p = this.sel; $('#infoCard').classList.remove('show'); eye.highlight = null; stopSpeak();
    if (!p) return;
    if (!this.found.has(p.id)) {
      this.found.add(p.id); p.sprite.material.map = hsFound[p.id]; sfx.star();
      const s = toScreen(p.sprite.getWorldPosition(new THREE.Vector3())); floatText(s.x, s.y, '+1 ⭐', '#ffe36e');
      $('#foundN').textContent = this.found.size;
      if (this.found.size === PARTS.length) { sfx.win(); award('explore', 5); speak('Amazing! You found every part of the eye! You are an eye expert!'); }
      else addStars(1);
    }
    this.sel = null;
  },
  tap(x, y) {
    raycaster.setFromCamera(toNDC(x, y), camera);
    const vis = PARTS.filter((p) => !p.inside || this.open).map((p) => p.sprite);
    const hs = raycaster.intersectObjects(vis, false);
    if (hs.length) { this.select(hs[0].object.userData.part); return; }
    // tap directly on a part of the eye
    const meshMap = new Map(PARTS.flatMap((p) => p.mats.map((k) => [eye.meshes[k], p])));
    const hits = raycaster.intersectObjects([...meshMap.keys()], false)
      .filter((h) => clipPlane.constant > 2 || h.point.x <= clipPlane.constant + 0.001)
      .filter((h) => !meshMap.get(h.object).inside || this.open);
    if (!hits.length) return;
    const solid = hits.find((h) => !['vitreous', 'cornea'].includes(meshMap.get(h.object).id));
    this.select(meshMap.get((solid || hits[0]).object));
  },
  update(dt, time) {
    for (const p of PARTS) {
      const show = !p.inside || this.open; p.sprite.visible = show;
      const s = 0.2 + Math.sin(time * 4 + p.pos[1] * 5) * 0.015 + (this.sel === p ? 0.06 : 0);
      p.sprite.scale.setScalar(s);
      p.sprite.children[0].material.opacity = this.found.has(p.id) ? 0.12 : 0.28 + 0.18 * Math.sin(time * 5 + p.pos[2]);
    }
  },
};

// ---------------------------------------------------------------- LIGHT TRIP
const trip = (() => {
  const grp = new THREE.Group(); grp.visible = false; world.add(grp);
  // flower (the thing we look at)
  const flower = new THREE.Group(); flower.position.set(0, 0, 2.75); grp.add(flower);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.1, 12), new THREE.MeshStandardMaterial({ color: 0x2fbf5a, roughness: 0.5 })); stem.position.y = -0.15; flower.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), stem.material); leaf.scale.set(1.4, 0.4, 0.7); leaf.position.set(0.15, -0.3, 0); leaf.rotation.z = 0.5; flower.add(leaf);
  const head = new THREE.Group(); head.position.y = 0.48; flower.add(head);
  const centre = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0xffd23f, roughness: 0.4, clearcoat: 1 })); head.add(centre);
  const petalMat = new THREE.MeshPhysicalMaterial({ color: 0xff5fa2, roughness: 0.35, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color(0xffc0e0) });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), petalMat); p.scale.set(0.75, 1.25, 0.4); p.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, -0.02); p.rotation.z = a - Math.PI / 2; head.add(p); }
  flower.rotation.y = Math.PI / 2 - 0.45;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.25, 20), new THREE.MeshPhysicalMaterial({ color: 0xff8a3d, roughness: 0.5 })); pot.position.y = -0.75; flower.add(pot);
  // brain
  const bg = new THREE.SphereGeometry(1, 128, 96); const pa = bg.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const n = 0.055 * Math.sin(v.x * 11 + v.y * 4) * Math.sin(v.y * 10 + v.z * 6) + 0.035 * Math.sin(v.z * 17 + v.x * 5);
    const groove = 1 - 0.14 * Math.exp(-v.x * v.x * 60) * (v.y > -0.2 ? 1 : 0);
    v.multiplyScalar((1 + n) * groove); pa.setXYZ(i, v.x, v.y, v.z);
  }
  bg.computeVertexNormals();
  const brain = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: 0xff9ec4, roughness: 0.45, clearcoat: 0.8, sheen: 1, sheenColor: new THREE.Color(0xffd0e6), emissive: 0x000000 }));
  brain.scale.set(0.7, 0.6, 0.85); brain.position.set(-0.3, 0.25, -3.0); grp.add(brain);
  // retina image (upside down) + brain image (right side up)
  const retImg = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('🌷', 128, { flip: true, scale: 0.8 }), transparent: true, depthTest: false, opacity: 0 }));
  retImg.scale.setScalar(0.34); retImg.position.set(0.02, 0, -0.86); retImg.renderOrder = 8; grp.add(retImg);
  const brainImg = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('🌷', 128, { scale: 0.8 }), transparent: true, depthTest: false, opacity: 0 }));
  brainImg.scale.setScalar(0.6); brainImg.position.set(-0.3, 1.15, -3.0); brainImg.renderOrder = 8; grp.add(brainImg);

  // light paths
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lightPaths = [
    [V(0, 0.48, 2.7), V(0, 0.2, 1.07), V(0, 0.11, 0.87), V(0, 0.03, 0.6), V(0, -0.33, -0.88)],
    [V(0, 0.15, 2.7), V(0, 0.06, 1.08), V(0, 0.03, 0.87), V(0, 0.01, 0.6), V(0, -0.1, -0.93)],
    [V(0, -0.6, 2.7), V(0, -0.2, 1.07), V(0, -0.11, 0.87), V(0, -0.03, 0.6), V(0, 0.33, -0.88)],
  ].map((pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, L }; });
  const nervePath = (() => { const pts = [V(0, 0, -0.92), V(-0.3, 0, -0.95), V(-0.3, 0, -1.6), V(-0.3, 0.02, -2.08), V(-0.3, 0.2, -2.6)]; const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, L }; })();
  function along(path, d, out) {
    const { pts, L } = path; d = clamp(d, 0, L[L.length - 1]);
    let i = 1; while (i < L.length - 1 && L[i] < d) i++;
    const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return out.lerpVectors(pts[i - 1], pts[i], k);
  }
  function makePoints(n, color, size) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: glowTex, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    pts.renderOrder = 7; grp.add(pts);
    return { pts, geo, n, data: Array.from({ length: n }, (_, i) => ({ path: i % 3, d: -rand(0, 3), jx: rand(-0.04, 0.04), jy: rand(-0.04, 0.04) })) };
  }
  const light = makePoints(260, 0xfff2a8, 0.14);
  const zaps = makePoints(90, 0x6ff3ff, 0.16);
  // cap = how far along (in node index) light may travel at each step
  const steps = [
    { e: '🌷', t: 'Light bounces off the flower and zooms toward your eye at super speed! ✨', cap: 1, hl: [] },
    { e: '🪟', t: 'First stop: the <b>CORNEA</b>! This clear window <b>bends</b> the light inward.', cap: 2, hl: ['cornea'] },
    { e: '⚫', t: 'Next, the light squeezes through the <b>PUPIL</b>, the hole in the middle of the colorful <b>iris</b>.', cap: 2.6, hl: ['pupil', 'iris'] },
    { e: '🔍', t: 'The <b>LENS</b> focuses the light... and flips the picture <b>upside down</b>! 🙃', cap: 3.4, hl: ['lens'] },
    { e: '🎬', t: 'The picture lands on the <b>RETINA</b>, the movie screen at the back. Look, it is upside down!', cap: 4, hl: ['retina', 'macula'] },
    { e: '⚡', t: 'Rods and cones turn light into electric zaps! The <b>OPTIC NERVE</b> sends them to your brain.', cap: 4, hl: ['nerve'], zap: true },
    { e: '🧠', t: 'Your <b>BRAIN</b> flips the picture right-side up. Now you SEE the flower! 🎉', cap: 4, hl: [], zap: true, brain: true },
  ];
  return { grp, brain, retImg, brainImg, light, zaps, lightPaths, nervePath, along, steps, flower };
})();
const tmpV3 = new THREE.Vector3();
modes.trip = {
  step: 0, cap: 1, chal: null,
  enter() {
    eye.lids.visible = false; trip.grp.visible = true; clipPlane.constant = 0;
    this.step = 0; this.cap = 1; this.retinaOn = 0; this.brainOn = 0;
    trip.light.data.forEach((p) => (p.d = -rand(0, 3))); trip.zaps.data.forEach((p) => (p.d = -rand(0, 2)));
    $('#tripChal').classList.remove('show');
    $('#tripDots').innerHTML = trip.steps.map(() => '<i></i>').join('');
    this.fit(); this.show();
  },
  exit() { trip.grp.visible = false; },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needW = aspect < 1 ? 7.0 : 7.6, needH = 3.0;
    const dist = Math.max(needH / (2 * tf), needW / (2 * tf * aspect));
    camera.position.set(dist, 0.5, -0.3); controls.target.set(0, 0, -0.3); camera.lookAt(controls.target);
  },
  show() {
    const s = trip.steps[this.step];
    const cap = $('#tripCap'); cap.innerHTML = `<span class="cap-emoji">${s.e}</span><span>${s.t}</span>`;
    cap.classList.remove('pop'); void cap.offsetWidth; cap.classList.add('pop');
    $$('#tripDots i').forEach((d, i) => { d.className = i === this.step ? 'on' : i < this.step ? 'done' : ''; });
    eye.highlight = s.hl.map((k) => eye.mats[k]).filter(Boolean);
    if (!eye.highlight.length) eye.highlight = null;
    $('#tripNext').textContent = this.step === trip.steps.length - 1 ? 'Challenge! ⚡' : 'Next ▶';
    $('#tripBack').style.visibility = this.step === 0 ? 'hidden' : 'visible';
    speak(s.t); sfx.whoosh();
  },
  next() {
    sfx.click();
    if (this.step < trip.steps.length - 1) { this.step++; this.show(); } else this.startChallenge();
  },
  back() { if (this.step > 0) { this.step--; sfx.click(); this.show(); } },
  startChallenge() {
    const order = ['Cornea 🪟', 'Pupil ⚫', 'Lens 🔍', 'Retina 🎬', 'Optic Nerve 🔌', 'Brain 🧠'];
    this.chal = { order, i: 0 };
    $('#chalOrder').innerHTML = '';
    $('#chalRow').innerHTML = shuffle(order).map((n) => `<button class="btn" data-n="${n}">${n}</button>`).join('');
    $('#tripChal').classList.add('show');
    speak('Speed challenge! Tap the parts in the order the light travels!');
    $$('#chalRow .btn').forEach((b) => b.addEventListener('click', () => this.chalTap(b)));
  },
  chalTap(b) {
    const c = this.chal; if (!c) return;
    if (b.dataset.n === c.order[c.i]) {
      b.classList.add('ok'); sfx.pop(); c.i++;
      $('#chalOrder').insertAdjacentHTML('beforeend', `<span>${c.i}. ${b.dataset.n}</span>`);
      const r = b.getBoundingClientRect(); confetti(25, r.left + r.width / 2, r.top);
      if (c.i === c.order.length) {
        this.chal = null; sfx.win(); speak('You did it! You know how eyes see!');
        setTimeout(() => { $('#tripChal').classList.remove('show'); award('trip', 4); this.step = 0; this.show(); }, 1200);
      }
    } else { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); sfx.wrong(); }
  },
  update(dt, time) {
    const s = trip.steps[this.step];
    this.cap = lerp(this.cap, s.cap, 1 - Math.exp(-dt * 3));
    // light particles
    const lp = trip.light, pos = lp.geo.attributes.position;
    lp.data.forEach((p, i) => {
      const path = trip.lightPaths[p.path];
      const capIdx = Math.min(this.cap, path.pts.length - 1), fi = Math.floor(capIdx), fk = capIdx - fi;
      const capD = fi >= path.L.length - 1 ? path.L[path.L.length - 1] : lerp(path.L[fi], path.L[fi + 1], fk);
      p.d += dt * 1.5;
      if (p.d > capD + 0.15) p.d = -rand(0, 0.6);
      if (p.d < 0) { pos.setXYZ(i, 0, -99, 0); return; }
      trip.along(path, Math.min(p.d, capD), tmpV3);
      const fade = p.d > capD ? 0 : 1;
      pos.setXYZ(i, tmpV3.x + p.jx * 3, tmpV3.y + p.jy, tmpV3.z + (fade ? 0 : -99));
    });
    pos.needsUpdate = true;
    // retina image & nerve zaps & brain
    this.retinaOn = lerp(this.retinaOn, this.step >= 4 ? 1 : 0, 1 - Math.exp(-dt * 3));
    trip.retImg.material.opacity = this.retinaOn; trip.retImg.scale.setScalar(0.34 * (0.6 + 0.4 * this.retinaOn) + Math.sin(time * 4) * 0.01);
    const zp = trip.zaps, zpos = zp.geo.attributes.position, total = trip.nervePath.L[trip.nervePath.L.length - 1];
    zp.data.forEach((p, i) => {
      if (!s.zap) { zpos.setXYZ(i, 0, -99, 0); return; }
      p.d += dt * 2.2; if (p.d > total) p.d = -rand(0, 1);
      if (p.d < 0) { zpos.setXYZ(i, 0, -99, 0); return; }
      trip.along(trip.nervePath, p.d, tmpV3); zpos.setXYZ(i, tmpV3.x + p.jx * 2, tmpV3.y + p.jy * 2 + Math.sin(time * 30 + i) * 0.02, tmpV3.z);
    });
    zpos.needsUpdate = true;
    this.brainOn = lerp(this.brainOn, s.brain ? 1 : 0, 1 - Math.exp(-dt * 3));
    trip.brainImg.material.opacity = this.brainOn; trip.brainImg.position.y = 1.15 + Math.sin(time * 3) * 0.06;
    trip.brainImg.material.rotation = (1 - this.brainOn) * Math.PI;
    trip.brain.material.emissive.setRGB(0.25, 0.05, 0.3).multiplyScalar((s.zap ? 0.5 + 0.5 * Math.sin(time * 12) : 0) + this.brainOn * 0.5);
    trip.brain.scale.set(0.7, 0.6, 0.85).multiplyScalar(1 + (s.zap ? Math.sin(time * 8) * 0.02 : 0));
    trip.flower.rotation.z = Math.sin(time * 1.5) * 0.06;
  },
  resize() { this.fit(); },
};

// ---------------------------------------------------------------- SUN BLASTER
const blast = (() => {
  const grp = new THREE.Group(); grp.visible = false; world.add(grp);
  const sunTex = canvasTex(512, 512, (g, w) => {
    const c = w / 2;
    let grd = g.createRadialGradient(c, c, 60, c, c, c); grd.addColorStop(0, 'rgba(255,240,150,1)'); grd.addColorStop(0.4, 'rgba(255,200,60,.55)'); grd.addColorStop(1, 'rgba(255,150,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
    grd = g.createRadialGradient(c - 40, c - 50, 20, c, c, 150); grd.addColorStop(0, '#fff7b0'); grd.addColorStop(0.6, '#ffd23f'); grd.addColorStop(1, '#ff9a1f');
    g.fillStyle = grd; g.beginPath(); g.arc(c, c, 150, 0, TAU); g.fill();
    // sunglasses-less silly face
    g.fillStyle = '#5a2a00';
    g.beginPath(); g.ellipse(c - 52, c - 20, 18, 26, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(c + 52, c - 20, 18, 26, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c - 46, c - 30, 7, 0, TAU); g.fill(); g.beginPath(); g.arc(c + 58, c - 30, 7, 0, TAU); g.fill();
    g.strokeStyle = '#5a2a00'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(c - 80, c - 70); g.lineTo(c - 30, c - 58); g.stroke(); g.beginPath(); g.moveTo(c + 80, c - 70); g.lineTo(c + 30, c - 58); g.stroke();
    g.beginPath(); g.arc(c, c + 25, 55, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = 'rgba(255,90,120,.55)'; g.beginPath(); g.ellipse(c - 90, c + 20, 22, 13, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(c + 90, c + 20, 22, 13, 0, 0, TAU); g.fill();
  });
  const raysTex = canvasTex(512, 512, (g, w) => {
    const c = w / 2; g.fillStyle = 'rgba(255,214,80,.9)';
    for (let i = 0; i < 14; i++) { g.save(); g.translate(c, c); g.rotate((i / 14) * TAU); g.beginPath(); g.moveTo(-22, 160); g.lineTo(0, 250); g.lineTo(22, 160); g.fill(); g.restore(); }
  });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false }));
  const sunRays = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex, transparent: true, depthWrite: false }));
  sun.renderOrder = 2; sunRays.renderOrder = 1;
  grp.add(sunRays, sun);
  const boltTex = canvasTex(64, 128, (g) => {
    g.shadowColor = '#d78cff'; g.shadowBlur = 14; g.fillStyle = '#b44dff'; g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(38, 6); g.lineTo(14, 66); g.lineTo(32, 66); g.lineTo(22, 122); g.lineTo(52, 50); g.lineTo(34, 50); g.lineTo(46, 6); g.closePath(); g.fill(); g.stroke();
  });
  const powerDefs = { glasses: { e: '🕶️', c: '#c7b8ff' }, hat: { e: '🧢', c: '#bfe9ff' }, drop: { e: '💧', c: '#b8fff0' } };
  for (const k in powerDefs) powerDefs[k].tex = emojiTex(powerDefs[k].e, 128, { bubble: powerDefs[k].c, ring: '#fff' });
  // sunglasses on the eye
  const shades = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1030, roughness: 0.05, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.88 });
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0xff3d8b, roughness: 0.3, clearcoat: 1 });
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.06, 48), lensMat); gl.rotation.x = Math.PI / 2; shades.add(gl);
  const gf = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 14, 56), frameMat); shades.add(gf);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 10), frameMat); arm.rotation.x = Math.PI / 2; arm.position.set(sx * 0.9, 0.1, -0.55); shades.add(arm); }
  const shine2 = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); shine2.position.set(-0.3, 0.32, 0.04); shine2.scale.set(1, 0.5, 1); shades.add(shine2);
  shades.position.set(0, 0.05, 1.3); shades.visible = false;
  // hat brim shade
  const hat = new THREE.Group();
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x3d8bff, roughness: 0.5, sheen: 1 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.25, 40, 20, 0, TAU, 0, Math.PI / 2), capMat); hat.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 40, 1, false, -Math.PI / 2, Math.PI), capMat); brim.position.set(0, 0, 0.6); brim.scale.set(1.2, 1, 1.4); hat.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffd23f })); btn.position.y = 1.25; hat.add(btn);
  hat.position.set(0, 0.85, 0); hat.visible = false;
  return { grp, sun, sunRays, boltTex, powerDefs, shades, hat };
})();
eye.root.add(blast.shades, blast.hat);
const SUN_POS = new THREE.Vector3(0, 2.15, -1.2);
const EYE_POS = new THREE.Vector3(0, -0.95, 0);
modes.blaster = {
  enter() {
    blast.grp.visible = true; this.running = false; this.cleanup();
    this.fit();
    eye.root.position.copy(EYE_POS); eye.root.scale.setScalar(0.92);
    eye.lookTarget = SUN_POS.clone().lerp(camera.position, 0.55); eye.pupilTarget = 0.1;
    dna.attach($('#blDnaBox')); dna.setBreaks(0);
    $('#blStart').classList.add('show'); $('#blEnd').classList.remove('show');
    this.hp = 100; this.score = 0; this.time = 60; this.updateHud();
    blast.sun.position.copy(SUN_POS); blast.sunRays.position.copy(SUN_POS);
    speak('Silly Sun is shooting UV rays! Tap them to protect Ivy!');
  },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(7.4, 4.6 / (2 * tf * aspect));
    camera.position.set(0, 0.1, dist); controls.target.set(0, 0.1, 0); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  exit() { blast.grp.visible = false; this.cleanup(); blast.shades.visible = false; blast.hat.visible = false; this.running = false; },
  cleanup() {
    (this.rays || []).forEach((r) => blast.grp.remove(r.obj)); (this.powers || []).forEach((p) => blast.grp.remove(p.obj));
    this.rays = []; this.powers = []; this.combo = 0; this.lastZap = 0;
    this.shield = 0; this.shade = 0; this.blinkCd = 0; this.spawnT = 0; this.powerT = 4; this.repairT = 4; this.level = 1;
    $('#powers').innerHTML = '';
  },
  start() {
    this.cleanup(); this.hp = 100; this.score = 0; this.time = 60; this.running = true; this.elapsed = 0;
    eye.cloud = 0; eye.red = 0; dna.setBreaks(0);
    $('#blStart').classList.remove('show'); $('#blEnd').classList.remove('show');
    sfx.power(); this.banner('GO! 🚀'); this.updateHud();
  },
  banner(t) { const b = $('#levelBanner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); },
  updateHud() {
    $('#hpBar').style.width = this.hp + '%';
    $('#hpBar').style.backgroundPosition = `${this.hp}% 0`;
    $('#score').textContent = this.score; $('#timer').textContent = Math.ceil(this.time);
    $('#blBreaks').textContent = dna.breaks;
  },
  spawnRay() {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blast.boltTex, transparent: true, depthWrite: false }));
    s.scale.set(0.24, 0.48, 1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb44dff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(3, 1.5, 1); s.add(glow);
    const start = SUN_POS.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.4, 0.1), 0.3));
    const wide = Math.random() < 0.5 ? rand(-2.4, 2.4) : 0;
    const mid = start.clone().lerp(EYE_POS, 0.5).add(new THREE.Vector3(wide, rand(-0.3, 0.3), rand(0, 0.8)));
    const end = EYE_POS.clone().add(new THREE.Vector3(rand(-0.25, 0.25), rand(-0.1, 0.3), 0.6));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const speed = (0.16 + this.level * 0.045) * rand(0.85, 1.2);
    s.position.copy(start); blast.grp.add(s);
    this.rays.push({ obj: s, curve, t: 0, speed, dead: false });
  },
  spawnPower() {
    const kinds = this.hp < 60 ? ['glasses', 'hat', 'drop', 'drop'] : ['glasses', 'hat', 'drop'];
    const k = pick(kinds); const d = blast.powerDefs[k];
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.tex, transparent: true, depthWrite: false })); s.scale.setScalar(0.75);
    const fromLeft = Math.random() < 0.5; const y = rand(-0.2, 1.2);
    s.position.set(fromLeft ? -4.5 : 4.5, y, 0.8); blast.grp.add(s);
    this.powers.push({ obj: s, kind: k, vx: (fromLeft ? 1 : -1) * rand(0.9, 1.3), y0: y, ph: rand(0, TAU) });
  },
  blink() {
    if (!this.running || this.blinkCd > 0) return;
    eye.blinkHold = 0.45; eye.blink(); sfx.blink(); this.blinkCd = 2.2;
    $('#blinkBtn').classList.add('cool');
  },
  collectPower(p) {
    sfx.power(); const s = toScreen(p.obj.position);
    burst(p.obj.position, 0xffffff, 18, 2.5, 0.25);
    if (p.kind === 'glasses') { this.shield = 8; floatText(s.x, s.y, '🕶️ UV SHIELD!', '#c7b8ff'); speak('Sunglasses! They block UV rays!'); }
    if (p.kind === 'hat') { this.shade = 8; floatText(s.x, s.y, '🧢 SHADE!', '#bfe9ff'); speak('A hat gives your eyes shade!'); }
    if (p.kind === 'drop') { this.hp = Math.min(100, this.hp + 15); dna.repairOne(); floatText(s.x, s.y, '💧 +15 ❤️', '#7fffd4'); }
    this.score += 25; this.updateHud();
  },
  tap(x, y) {
    if (!this.running) return;
    const R = Math.max(46, Math.min(innerWidth, innerHeight) * 0.075);
    for (const p of this.powers) { const s = toScreen(p.obj.position); if (Math.hypot(s.x - x, s.y - y) < R * 1.2) { this.collectPower(p); p.dead = true; return; } }
    let best = null, bd = R;
    for (const r of this.rays) { if (r.dead) continue; const s = toScreen(r.obj.position); const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = r; } }
    if (best) this.zap(best, true);
    else { // tapped the eye? blink!
      raycaster.setFromCamera(toNDC(x, y), camera);
      if (raycaster.intersectObject(eye.ball, true).length) this.blink();
    }
  },
  zap(r, byTap) {
    r.dead = true; sfx.zap();
    burst(r.obj.position, 0xd28cff, 14, 2.6, 0.22); burst(r.obj.position, 0xffffff, 6, 1.5, 0.15);
    const now = performance.now();
    this.combo = now - this.lastZap < 1400 ? this.combo + 1 : 1; this.lastZap = now;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 3));
    const pts = 10 * mult; this.score += pts;
    if (byTap) { const s = toScreen(r.obj.position); floatText(s.x, s.y, '+' + pts, mult > 1 ? '#ffe36e' : '#fff'); }
    if (this.combo >= 3 && this.combo % 3 === 0) { const c = $('#combo'); c.textContent = `🔥 COMBO x${mult}!`; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); sfx.star(); }
    this.updateHud();
  },
  hit(r) {
    r.dead = true;
    this.hp = Math.max(0, this.hp - 9); this.combo = 0;
    eye.cloud = clamp((100 - this.hp) / 100 * 0.75); eye.red = clamp((100 - this.hp) / 100);
    dna.setBreaks(dna.breaks + (Math.random() < 0.5 ? 2 : 1));
    sfx.hurt(); bodyFlash('shake', 320); bodyFlash('flash', 420);
    const box = $('#blDnaBox'); box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
    const s = toScreen(r.obj.position); floatText(s.x, s.y, pick(['Ouch! 😣', 'DNA snap! 🧬', 'Zapped! ⚡']), '#ff8fa8');
    burst(r.obj.position, 0xff4f6d, 16, 2, 0.25);
    this.updateHud();
    if (this.hp <= 0) this.end();
  },
  end() {
    this.running = false;
    for (const r of this.rays) blast.grp.remove(r.obj); this.rays = [];
    const st = 1 + (this.score >= 400 ? 1 : 0) + (this.hp >= 50 ? 1 : 0);
    const best = this.score > save.best; if (best) { save.best = this.score; persist(); }
    $('#blEndTitle').textContent = this.hp > 0 ? (st === 3 ? 'SUPER SUN BLASTER! 🏆' : 'You protected Ivy! 🎉') : 'Ivy needs a rest! 😴';
    $('#blEndStars').innerHTML = [0, 1, 2].map((i) => `<span>${i < st ? '⭐' : '☆'}</span>`).join('');
    $('#blEndText').innerHTML = `Score: <b>${this.score}</b>${best ? ' 🆕 Best ever!' : ` (best: ${save.best})`}<br>DNA breaks left: <b>${dna.breaks}</b> 🧬 · Eye health: <b>${this.hp}%</b>`;
    $('#blEnd').classList.add('show');
    if (this.hp > 0) sfx.win(); else sfx.wrong();
    award('blaster', st, `+${st} ⭐`);
    speak(this.hp > 0 ? 'Great job! Remember: never stare at the sun, and wear sunglasses and a hat!' : 'Too many UV rays! In real life, always wear sunglasses and a hat when it is sunny!');
  },
  update(dt, time) {
    blast.sunRays.material.rotation += dt * 0.5;
    const pulse = 1 + Math.sin(time * 3) * 0.04;
    blast.sun.scale.setScalar(2.1 * pulse * (this.shade > 0 ? 0.85 : 1)); blast.sunRays.scale.setScalar(3.2 * pulse);
    blast.sun.material.opacity = this.shade > 0 ? 0.7 : 1;
    eye.root.position.y = EYE_POS.y + Math.sin(time * 2) * 0.03;
    // eye anxiously follows the nearest ray
    const near = this.rays.filter((r) => !r.dead).sort((a, b) => b.t - a.t)[0];
    eye.lookTarget = (near ? near.obj.position.clone() : SUN_POS.clone()).lerp(camera.position, 0.55);
    blast.shades.visible = this.shield > 0; blast.hat.visible = this.shade > 0;
    if (blast.shades.visible) blast.shades.scale.setScalar(this.shield < 1.5 ? (Math.sin(time * 20) > 0 ? 1 : 0.001) : 1);
    if (!this.running) return;
    this.elapsed += dt; this.time -= dt;
    const lvl = 1 + Math.floor(this.elapsed / 15);
    if (lvl !== this.level) { this.level = lvl; this.banner(`LEVEL ${lvl}! ⚡`); sfx.power(); }
    this.shield = Math.max(0, this.shield - dt); this.shade = Math.max(0, this.shade - dt);
    this.blinkCd = Math.max(0, this.blinkCd - dt); if (this.blinkCd === 0) $('#blinkBtn').classList.remove('cool');
    // spawns
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnRay(); if (this.level >= 3 && Math.random() < 0.35) this.spawnRay(); this.spawnT = Math.max(0.42, 1.25 - this.level * 0.18) * rand(0.7, 1.2); }
    this.powerT -= dt; if (this.powerT <= 0) { this.spawnPower(); this.powerT = rand(6, 9); }
    // body repair crew (fixes some DNA, but slowly!)
    this.repairT -= dt;
    if (this.repairT <= 0) { this.repairT = 5; if (dna.repairOne()) { const b = $('#blDnaBox').getBoundingClientRect(); floatText(b.left + b.width / 2, b.top + 20, '🛠️ Fixed!', '#7fffd4'); this.updateHud(); } }
    // rays
    const slow = this.shade > 0 ? 0.5 : 1;
    for (const r of this.rays) {
      if (r.dead) continue;
      r.t += dt * r.speed * slow;
      const p = r.curve.getPoint(Math.min(1, r.t)); const prev = r.obj.position.clone(); r.obj.position.copy(p);
      const a = toScreen(prev), b = toScreen(p); r.obj.material.rotation = Math.atan2(-(b.y - a.y), b.x - a.x) - Math.PI / 2;
      r.obj.children[0].material.rotation = r.obj.material.rotation + Math.PI / 2;
      const dEye = p.distanceTo(eye.root.position);
      if (this.shield > 0 && dEye < 1.55) { this.zap(r, false); sfx.bounce(); const s = toScreen(p); floatText(s.x, s.y, 'Blocked! 🕶️', '#c7b8ff'); continue; }
      if (eye.isClosed() && dEye < 1.3) { this.zap(r, false); const s = toScreen(p); floatText(s.x, s.y, 'Blink block! 😑', '#ffe36e'); continue; }
      if (r.t >= 1) this.hit(r);
    }
    this.rays = this.rays.filter((r) => { if (r.dead) blast.grp.remove(r.obj); return !r.dead; });
    // power-ups
    for (const p of this.powers) {
      p.obj.position.x += p.vx * dt; p.obj.position.y = p.y0 + Math.sin(time * 3 + p.ph) * 0.2;
      p.obj.material.rotation = Math.sin(time * 4 + p.ph) * 0.2;
      if (Math.abs(p.obj.position.x) > 5) p.dead = true;
    }
    this.powers = this.powers.filter((p) => { if (p.dead) blast.grp.remove(p.obj); return !p.dead; });
    const pw = []; if (this.shield > 0) pw.push(`🕶️ ${Math.ceil(this.shield)}s`); if (this.shade > 0) pw.push(`🧢 ${Math.ceil(this.shade)}s`);
    const html = pw.map((t) => `<div class="pw">${t}</div>`).join(''); if ($('#powers').innerHTML !== html) $('#powers').innerHTML = html;
    if (Math.ceil(this.time) !== +$('#timer').textContent) { this.updateHud(); if (this.time <= 5 && this.time > 0) sfx.tick(); }
    if (this.time <= 0) { this.time = 0; this.end(); }
  },
};

// ---------------------------------------------------------------- TIME MACHINE
const tm = (() => {
  const grp = new THREE.Group(); grp.visible = false; world.add(grp);
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sunSpr.position.set(0, 0, 3.4); sunSpr.scale.setScalar(1.6); grp.add(sunSpr);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f })); sunCore.position.copy(sunSpr.position); grp.add(sunCore);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff09a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // outside: wide beam from sun to cornea
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.3, 24, 1, true), beamMat); outer.rotation.x = Math.PI / 2; outer.position.z = 2.2; grp.add(outer);
  // inside: lens focuses the light into a tiny burning point on the macula
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.01, 1.62, 24, 1, true), beamMat); inner.rotation.x = Math.PI / 2; inner.position.set(-0.025, 0, -0.1); grp.add(inner);
  const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a2a, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending }));
  hot.position.set(-0.05, 0, -0.9); hot.scale.setScalar(0.5); hot.renderOrder = 9; grp.add(hot);
  return { grp, sunSpr, sunCore, beamMat, hot };
})();
// what-you-see picture
const visionCv = $('#visionCv'), vctx = visionCv.getContext('2d');
const baseScene = document.createElement('canvas'); baseScene.width = 400; baseScene.height = 260;
(() => {
  const g = baseScene.getContext('2d'), W = 400, H = 260;
  let grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#5cc8ff'); grd.addColorStop(0.65, '#bfeaff'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // rainbow
  ['#ff4f6d', '#ff9a2e', '#ffd23f', '#3ee6b0', '#47c6ff', '#8b5cff'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(120, 200, 150 - i * 9, Math.PI, TAU); g.stroke(); });
  // sun
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(345, 48, 28, 0, TAU); g.fill();
  // clouds
  g.fillStyle = '#fff'; [[250, 40], [60, 55]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 16, 0, TAU); g.arc(x + 18, y - 8, 20, 0, TAU); g.arc(x + 38, y, 16, 0, TAU); g.fill(); });
  // hills
  g.fillStyle = '#4fd36b'; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(110, 150, 220, 200); g.quadraticCurveTo(320, 160, 400, 190); g.lineTo(400, 260); g.lineTo(0, 260); g.fill();
  g.fillStyle = '#2fb350'; g.fillRect(0, 225, W, 35);
  // house
  g.fillStyle = '#fff3d6'; g.fillRect(250, 140, 80, 62); g.fillStyle = '#ff5f6d'; g.beginPath(); g.moveTo(240, 142); g.lineTo(290, 102); g.lineTo(340, 142); g.fill();
  g.fillStyle = '#8b5cff'; g.fillRect(280, 170, 20, 32); g.fillStyle = '#47c6ff'; g.fillRect(258, 152, 16, 14); g.fillRect(306, 152, 16, 14);
  // sign with text (to test reading)
  g.fillStyle = '#fff'; g.fillRect(40, 92, 150, 46); g.strokeStyle = '#6a3cff'; g.lineWidth = 4; g.strokeRect(40, 92, 150, 46);
  g.fillStyle = '#6a3cff'; g.font = 'bold 30px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HELLO!', 115, 116);
  g.fillStyle = '#7a4a1e'; g.fillRect(110, 138, 8, 60);
  // friends
  g.font = '44px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText('🐶', 200, 212); g.fillText('🌻', 365, 212); g.font = '30px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText('🦋', 210, 70);
})();
const smallCv = document.createElement('canvas'); const sctx = smallCv.getContext('2d');
function drawVision(cloud, retina, time) {
  const W = 400, H = 260;
  if ('filter' in vctx) {
    vctx.clearRect(0, 0, W, H); vctx.filter = `blur(${(cloud * 9).toFixed(1)}px)`;
    vctx.drawImage(baseScene, 0, 0); vctx.filter = 'none';
  } else {
  const f = 1 + cloud * 14;
  smallCv.width = Math.max(8, Math.round(W / f)); smallCv.height = Math.max(6, Math.round(H / f));
  sctx.imageSmoothingEnabled = true; sctx.drawImage(baseScene, 0, 0, smallCv.width, smallCv.height);
  vctx.imageSmoothingEnabled = true; vctx.clearRect(0, 0, W, H); vctx.drawImage(smallCv, 0, 0, W, H);
  }
  // yellow-brown tint + haze from clumped lens proteins
  vctx.globalCompositeOperation = 'multiply'; vctx.fillStyle = `rgba(255,${Math.round(235 - cloud * 50)},${Math.round(190 - cloud * 120)},${cloud * 0.8})`; vctx.fillRect(0, 0, W, H);
  vctx.globalCompositeOperation = 'source-over'; vctx.fillStyle = `rgba(255,250,235,${cloud * 0.5})`; vctx.fillRect(0, 0, W, H);
  // glare around the sun
  if (cloud > 0.2) { const grd = vctx.createRadialGradient(345, 48, 10, 345, 48, 60 + cloud * 160); grd.addColorStop(0, `rgba(255,255,230,${cloud * 0.8})`); grd.addColorStop(1, 'rgba(255,255,230,0)'); vctx.fillStyle = grd; vctx.fillRect(0, 0, W, H); }
  // dark blurry spot in the middle (damaged macula)
  if (retina > 0.02) {
    const r = 30 + retina * 70; const grd = vctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r * 1.4);
    grd.addColorStop(0, `rgba(25,12,8,${Math.min(0.95, retina)})`); grd.addColorStop(0.55, `rgba(40,20,10,${retina * 0.6})`); grd.addColorStop(1, 'rgba(40,20,10,0)');
    vctx.fillStyle = grd; vctx.fillRect(0, 0, W, H);
  }
}
const HAB = { protect: 0.12, some: 0.5, never: 1 };
modes.time = {
  habit: 'protect', stared: false, playing: false, busy: false, lastFact: '',
  enter() {
    eye.lids.visible = false; tm.grp.visible = true; clipPlane.constant = 0;
    tm.sunSpr.visible = false; tm.sunCore.visible = false; tm.beamMat.opacity = 0; tm.hot.material.opacity = 0;
    dna.attach($('#tmDnaBox'));
    this.stared = false; this.playing = false; this.busy = false; this.lastFact = ''; this.visited = new Set();
    $('#age').value = 7; this.setHabit('protect', true);
    camera.position.set(2.7, 0.9, 1.9); controls.target.set(0, 0, -0.1); camera.lookAt(controls.target);
    controls.enabled = true;
    this.recalc();
    setTimeout(() => modeName === 'time' && speak('Welcome to the time machine! Move the slider to grow older, and see what the sun does to your eyes.'), 400);
  },
  exit() { tm.grp.visible = false; this.playing = false; },
  setHabit(h, silent) {
    this.habit = h; $$('#habit button').forEach((b) => b.classList.toggle('on', b.dataset.h === h));
    if (!silent) { sfx.click(); this.recalc(true); }
  },
  calc() {
    const age = +$('#age').value, f = HAB[this.habit];
    const dose = Math.max(0, age - 5) * f;
    const aging = smooth(45, 90, age) * 0.25;
    const cloud = clamp((1 - Math.exp(-dose / 38)) * 0.85 + aging);
    const dnaDmg = clamp(1 - Math.exp(-dose / 22));
    const breaks = Math.round(dnaDmg * 10) + (this.stared ? 4 : 0);
    const retina = clamp(smooth(50, 88, age) * (0.2 + 0.8 * f) * 0.55 + (this.stared ? 0.85 : 0));
    return { age, cloud, breaks, retina, f };
  },
  fact(s) {
    if (this.stared) return '😱 The lens focused the sunlight like a magnifying glass and <b>burned a spot</b> on the macula! Doctors call it solar retinopathy. NEVER look straight at the sun, not even for a few seconds!';
    if (s.cloud > 0.62) return '☁️ So many lens proteins clumped together that the lens is cloudy. This is called a <b>CATARACT</b>. Good news: eye doctors can swap it for a brand-new clear lens! 👩‍⚕️';
    if (s.breaks >= 6) return '🧬 UV rays <b>snap the DNA</b> inside eye cells. Your body has tiny repair helpers 🛠️, but too much sun is too much work for them!';
    if (s.cloud > 0.28) return '🔬 UV rays keep bumping the lens proteins (called <b>crystallins</b>). Some are starting to clump together, and the world looks a bit foggy...';
    if (s.f < 0.2 && s.age > 30) return '😎 Super job! Sunglasses and a hat block most UV rays. The proteins stay neat, the DNA stays happy, and the lens stays clear!';
    return '✨ A young, healthy eye: neat proteins, a crystal-clear lens and happy DNA! Move the slider or press ▶ to travel through time!';
  },
  recalc(speakIt) {
    const s = this.calc(); this.state = s;
    $('#ageVal').textContent = s.age;
    eye.cloud = s.cloud; eye.burn = this.stared ? 1 : clamp((s.retina - 0.3) * 0.8);
    prot.amount = s.cloud; dna.setBreaks(s.breaks);
    $('#tmBreaks').textContent = dna.breaks;
    $('#mCloud').style.width = Math.round(s.cloud * 100) + '%'; $('#mRet').style.width = Math.round(s.retina * 100) + '%';
    drawVision(s.cloud, s.retina);
    const f = this.fact(s);
    if (f !== this.lastFact) { this.lastFact = f; const el = $('#tmFact'); el.innerHTML = f; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); if (speakIt && !this.playing) speak(f); }
    if (s.age >= 80 && !this.visited.has(this.habit)) { this.visited.add(this.habit); if (this.visited.size >= 2) award('time', 3); }
  },
  play() {
    if (this.busy) return;
    if (this.playing) { this.playing = false; $('#playTime').textContent = '▶ Play the years'; return; }
    if (+$('#age').value >= 80) $('#age').value = 7;
    this.playing = true; this.lastTick = +$('#age').value; $('#playTime').textContent = '⏸ Pause';
    sfx.whoosh();
  },
  stare() {
    if (this.busy) return; this.busy = true; this.playing = false; $('#playTime').textContent = '▶ Play the years';
    controls.enabled = false;
    camTo([3.4, 0.6, 0.9], [0, 0, 0.6], 1.0);
    tm.sunSpr.visible = true; tm.sunCore.visible = true;
    speak('Uh oh! Let us pretend Ivy stares at the sun. Watch the light!');
    tween(1.0, (k) => { tm.sunSpr.scale.setScalar(1.6 * k); tm.sunCore.scale.setScalar(Math.max(0.01, k)); });
    setTimeout(() => {
      sfx.sizzle();
      tween(2.2, (k) => {
        tm.beamMat.opacity = Math.min(0.55, k * 1.2);
        tm.hot.material.opacity = clamp(k * 1.6); tm.hot.scale.setScalar(0.3 + Math.sin(k * 40) * 0.05 + k * 0.3);
        eye.burn = smooth(0.3, 1, k);
        if (Math.random() < 0.3) burst(new THREE.Vector3(-0.05, rand(-0.05, 0.05), -0.88), 0xff7a2a, 2, 0.8, 0.1);
      }, () => {
        this.stared = true; this.recalc(true);
        tween(0.8, (k) => { tm.beamMat.opacity = 0.55 * (1 - k); tm.hot.material.opacity = 1 - k; tm.sunSpr.scale.setScalar(1.6 * (1 - k) + 0.001); tm.sunCore.scale.setScalar(Math.max(0.01, 1 - k)); },
          () => { tm.sunSpr.visible = false; tm.sunCore.visible = false; this.busy = false; controls.enabled = true; camTo([2.7, 0.9, 1.9], [0, 0, -0.1], 1.2); });
        toast('⚠️ Never stare at the sun!');
      });
    }, 1100);
  },
  reset() { if (this.busy) return; sfx.click(); this.stared = false; this.playing = false; $('#playTime').textContent = '▶ Play the years'; $('#age').value = 7; this.recalc(true); },
  update(dt, time) {
    if (this.playing) {
      const el = $('#age'); let a = +el.value + dt * 9;
      if (a >= 80) { a = 80; this.playing = false; $('#playTime').textContent = '▶ Play the years'; sfx.win(); }
      el.value = a;
      if (Math.floor(a / 5) !== Math.floor(this.lastTick / 5)) { sfx.tick(); const r = el.getBoundingClientRect(); floatText(r.left + ((a - 7) / 73) * r.width, r.top - 10, '🎂', '#fff'); }
      this.lastTick = a; this.recalc(false);
      if (!this.playing) { this.lastFact = ''; this.recalc(true); }
    }
    tm.sunCore.rotation.y += dt;
  },
};

// ---------------------------------------------------------------- QUIZ
const QUESTIONS = [
  { q: 'Which part is the COLORED part of your eye?', a: [['🌈', 'Iris', 1], ['🎬', 'Retina', 0], ['🔌', 'Optic nerve', 0]], ex: 'The iris is the colorful ring. It can be blue, green, brown or hazel!' },
  { q: 'What does the pupil do in BRIGHT light?', a: [['🤏', 'Gets tiny', 1], ['🎈', 'Gets huge', 0], ['💤', 'Falls asleep', 0]], ex: 'In bright light the pupil shrinks to let in less light and protect the eye.' },
  { q: 'Where does the picture land inside your eye?', a: [['🎬', 'Retina', 1], ['🪟', 'Cornea', 0], ['👃', 'Nose', 0]], ex: 'The retina is like a movie screen at the back of the eye.' },
  { q: 'What carries the picture to your brain?', a: [['🚂', 'A tiny train', 0], ['🔌', 'Optic nerve', 1], ['🫧', 'Vitreous jelly', 0]], ex: 'The optic nerve is a cable of about a million wires!' },
  { q: 'Is it OK to stare at the sun?', a: [['👍', 'Yes, it is fine', 0], ['🚫', 'NO, never!', 1], ['🤔', 'Only on Mondays', 0]], ex: 'Never! The lens focuses sunlight and can burn the retina in seconds.' },
  { q: 'What protects your eyes from UV rays?', a: [['🕶️', 'Sunglasses and a hat', 1], ['🍭', 'Eating candy', 0], ['📺', 'Watching TV', 0]], ex: 'UV-blocking sunglasses and a hat with a brim keep UV rays out.' },
  { q: 'What happens when lens proteins clump together?', a: [['☁️', 'The lens gets cloudy', 1], ['🌟', 'You get X-ray vision', 0], ['🎵', 'Your eye sings', 0]], ex: 'Clumped crystallin proteins make the lens cloudy. That is called a cataract.' },
  { q: 'The lens flips the picture upside down. Who flips it back?', a: [['🧠', 'Your brain', 1], ['👂', 'Your ear', 0], ['🦶', 'Your foot', 0]], ex: 'Your clever brain turns the picture right-side up!' },
  { q: 'What do UV rays damage inside eye cells?', a: [['🧬', 'DNA', 1], ['🦴', 'Bones', 0], ['🍕', 'Pizza', 0]], ex: 'UV rays can snap DNA. Cells have repair helpers, but too much sun is too much work.' },
  { q: 'What helps you see in the DARK?', a: [['🌙', 'Rods', 1], ['🎨', 'Cones', 0], ['🪥', 'Toothbrush', 0]], ex: 'Rods work in dim light. Cones see colors in bright light.' },
];
modes.quiz = {
  enter() {
    camera.position.set(0, 0, 4.4); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0);
    this.qs = shuffle(QUESTIONS).slice(0, 6); this.i = 0; this.score = 0; this.nextBlink = 2;
    this.show();
  },
  show() {
    const q = this.qs[this.i];
    $('#qNum').textContent = `${this.i + 1}/${this.qs.length}`; $('#qBar').style.width = (this.i / this.qs.length) * 100 + '%';
    $('#qScore').textContent = this.score; $('#qText').textContent = q.q;
    $('#qExplain').classList.remove('show'); $('#qNext').classList.remove('show');
    const box = $('#qAns'); box.classList.remove('locked');
    box.innerHTML = shuffle(q.a).map(([e, t, ok]) => `<button class="btn" data-ok="${ok}"><i>${e}</i>${t}</button>`).join('');
    $$('#qAns .btn').forEach((b) => b.addEventListener('click', () => this.answer(b)));
    speak(q.q);
  },
  answer(b) {
    const box = $('#qAns'); if (box.classList.contains('locked')) return; box.classList.add('locked');
    const q = this.qs[this.i]; const ok = b.dataset.ok === '1';
    if (ok) { b.classList.add('right'); this.score++; sfx.win(); const r = b.getBoundingClientRect(); confetti(40, r.left + r.width / 2, r.top); eye.pupilTarget = 0.24; eye.blink(); }
    else { b.classList.add('wrong'); sfx.wrong(); $$('#qAns .btn').forEach((x) => x.dataset.ok === '1' && x.classList.add('right')); }
    setTimeout(() => (eye.pupilTarget = 0.135), 700);
    $('#qScore').textContent = this.score;
    const ex = $('#qExplain'); ex.innerHTML = (ok ? '🎉 <b>Yes!</b> ' : '💡 <b>Almost!</b> ') + q.ex; ex.classList.add('show');
    speak((ok ? 'Yes! ' : 'Almost! ') + q.ex);
    $('#qNext').textContent = this.i === this.qs.length - 1 ? 'Finish 🏁' : 'Next ▶'; $('#qNext').classList.add('show');
  },
  next() {
    sfx.click();
    if (this.i < this.qs.length - 1) { this.i++; this.show(); return; }
    $('#qBar').style.width = '100%';
    const st = this.score >= 6 ? 3 : this.score >= 4 ? 2 : 1;
    $('#qText').textContent = this.score >= 5 ? '🏆 Eye Genius!' : this.score >= 3 ? '🌟 Great job!' : '👍 Nice try!';
    $('#qAns').innerHTML = `<div style="grid-column:1/-1;text-align:center;font-size:26px;font-weight:600">You got <b>${this.score}</b> of ${this.qs.length} right!<br><span style="font-size:54px">${'⭐'.repeat(st)}</span></div>`;
    $('#qExplain').classList.remove('show');
    $('#qNext').textContent = 'Play again 🔁'; $('#qNext').classList.add('show');
    this.i = this.qs.length; award('quiz', st);
    speak(`You got ${this.score} out of ${this.qs.length} right!`);
  },
  click() { if (this.i >= this.qs.length) this.enter(); else this.next(); },
  update(dt, time) {
    eye.root.position.y = Math.sin(time * 1.6) * 0.05;
    eye.lookTarget = new THREE.Vector3(Math.sin(time * 0.7) * 1.5, Math.sin(time * 1.1) * 0.6 - 0.3, 3);
    this.nextBlink -= dt; if (this.nextBlink < 0) { eye.blink(); this.nextBlink = rand(2, 5); }
  },
};

// =====================================================================
//  INPUT & UI WIRING
// =====================================================================
let downPos = null;
canvas.addEventListener('pointerdown', (e) => {
  audio(); downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (modeName === 'blaster') mode.tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (moved < 10 && modeName !== 'blaster' && mode.tap) mode.tap(e.clientX, e.clientY);
  downPos = null;
});
window.addEventListener('pointermove', (e) => { if (mode && mode.pointer) mode.pointer(e.clientX, e.clientY); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && modeName === 'blaster') { e.preventDefault(); if (modes.blaster.running) modes.blaster.blink(); else if ($('#blStart').classList.contains('show')) modes.blaster.start(); }
  if (e.code === 'Escape' && modeName !== 'home') go('home');
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (b) { audio(); sfx.click(); go(b.dataset.go); }
});
$('#homeBtn').onclick = () => { sfx.click(); go('home'); };
$('#soundBtn').onclick = () => { muted = !muted; $('#soundBtn').textContent = muted ? '🔇' : '🔊'; $('#soundBtn').classList.toggle('off', muted); if (muted) stopSpeak(); else sfx.click(); };
$('#voiceBtn').onclick = () => { voiceOn = !voiceOn; $('#voiceBtn').classList.toggle('off', !voiceOn); if (!voiceOn) stopSpeak(); else { sfx.click(); speak('Hi! I will read things out loud for you!'); } };
$('#cutBtn').onclick = () => modes.explore.toggleCut();
$('#lightBtn').onclick = () => modes.explore.toggleLight();
$('#icOk').onclick = () => modes.explore.confirm();
$('#icSay').onclick = () => { const p = modes.explore.sel; if (p) speak(p.name + '! ' + p.text + ' ' + p.fun); };
$('#tripNext').onclick = () => modes.trip.next();
$('#tripBack').onclick = () => modes.trip.back();
$('#blGo').onclick = () => modes.blaster.start();
$('#blAgain').onclick = () => modes.blaster.start();
$('#blinkBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); modes.blaster.blink(); });
$('#age').addEventListener('input', () => { const m = modes.time; m.playing = false; $('#playTime').textContent = '▶ Play the years'; m.recalc(false); });
$('#age').addEventListener('change', () => { modes.time.lastFact = ''; modes.time.recalc(true); });
$$('#habit button').forEach((b) => (b.onclick = () => modes.time.setHabit(b.dataset.h)));
$('#playTime').onclick = () => modes.time.play();
$('#stareBtn').onclick = () => modes.time.stare();
$('#tmReset').onclick = () => modes.time.reset();
$('#qNext').onclick = () => modes.quiz.click();

// =====================================================================
//  RESIZE & MAIN LOOP
// =====================================================================
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  measureView();
  if (mode && mode.resize) mode.resize();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let time = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta()); time += dt;
  updateTweens(dt);
  if (mode && mode.update) mode.update(dt, time);
  eye.update(dt, time);
  updateBursts(dt);
  // drifting sparkles
  const sp = sparkGeo.attributes.position;
  for (let i = 0; i < SPN; i++) { let y = sp.getY(i) + spSpeed[i] * dt; if (y > 9) y = -9; sp.setY(i, y); }
  sp.needsUpdate = true;
  sparkles.material.size = 0.14 + Math.sin(time * 2) * 0.03;
  if (controls.enabled) controls.update();
  const busyDNA = modeName === 'blaster' || modeName === 'time';
  if (busyDNA) dna.update(dt, time);
  if (modeName === 'time') prot.update(dt, time);
  // main render (into the #view rectangle)
  const pr = renderer.getPixelRatio();
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear();
  const vx = viewRect.x, vy = innerHeight - viewRect.y - viewRect.h;
  renderer.setViewport(vx, vy, viewRect.w, viewRect.h); renderer.setScissor(vx, vy, viewRect.w, viewRect.h); renderer.setScissorTest(true);
  const aspect = viewRect.w / viewRect.h;
  if (Math.abs(camera.aspect - aspect) > 1e-3) { camera.aspect = aspect; camera.updateProjectionMatrix(); if (mode && mode.resize) mode.resize(); }
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  if (busyDNA) dna.render();
  if (modeName === 'time') prot.render();
  drawConfetti(dt);
  void pr;
}

refreshStars();
go('home');
frame();
setTimeout(() => $('#loading').classList.add('hide'), 350);
setTimeout(() => $('#loading').remove(), 1200);
window.__eye = { go, modes, eye, camera };
