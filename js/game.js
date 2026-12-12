// =====================================================================
//  EYE EXPLORER — a 3D adventure inside the human eye (for curious kids)
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONDITIONS, GROUPS, FIRST_AID, STICKERS, STICKER_FACTS, IRIS_COLORS, HATS } from './data.js';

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
save.stars = save.stars || 0; save.badges = save.badges || {}; save.best = typeof save.best === 'number' ? save.best : 0;
function persist() { try { localStorage.setItem('eyeExplorer', JSON.stringify(save)); } catch (e) {} }
function refreshStars() {
  $('#starCount').textContent = save.stars;
  const lv = $('#lvNum'); if (lv) { lv.textContent = levelOf(save.stars); $('#lvRing').style.setProperty('--p', (levelProgress() * 100).toFixed(0)); }
  $$('[data-badge]').forEach((el) => el.classList.toggle('on', !!save.badges[el.dataset.badge]));
}
function addStars(n) {
  if (n <= 0) return;
  const before = levelOf(save.stars);
  save.stars += n; persist(); refreshStars();
  const after = levelOf(save.stars);
  if (after > before) setTimeout(() => levelUp(after), 600);
  const p = $('#starPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
  sfx.star();
}
// ---- levels: every star is 1 XP
const LEVELS = [0, 8, 20, 36, 56, 80, 110, 145, 185, 230, 280];
const levelOf = (xp) => { let l = 1; for (let i = 1; i < LEVELS.length; i++) if (xp >= LEVELS[i]) l = i + 1; return l; };
function levelProgress() { const l = levelOf(save.stars), a = LEVELS[l - 1] ?? 0, b = LEVELS[l] ?? a + 60; return clamp((save.stars - a) / (b - a)); }
function award(badge, stars, msg) {
  const first = !save.badges[badge];
  save.badges[badge] = true; persist();
  addStars(stars);
  toast(first ? `🏅 New badge! +${stars} ⭐` : (msg || `+${stars} ⭐`)); eye.react('happy');
  confetti(first ? 220 : 120);
  setTimeout(() => prizeBox.open(), 1500);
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

// ---------------------------------------------------------------- player name + Ollie the Owl (helper mascot)
const urlName = new URLSearchParams(location.search).get('name');
if (urlName) { save.name = urlName.slice(0, 16); persist(); }
const playerName = () => save.name || 'Yusef';
const mascot = (() => {
  const el = document.createElement('div'); el.id = 'mascot';
  el.innerHTML = `
  <div class="m-bubble" id="mBubble"><span id="mText"></span><button id="mNext" class="m-next">👍</button></div>
  <svg class="m-owl" viewBox="0 0 120 130" aria-label="Ollie the owl">
    <defs>
      <radialGradient id="ob" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#b79bff"/><stop offset="1" stop-color="#6a3cff"/></radialGradient>
      <radialGradient id="obel" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#ffd98a"/></radialGradient>
      <radialGradient id="oir" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7fe8c8"/><stop offset=".7" stop-color="#2fa8e0"/><stop offset="1" stop-color="#1d4fa8"/></radialGradient>
    </defs>
    <g class="m-body">
      <path class="m-tuft" d="M30 30 L22 6 L44 24 Z" fill="#5a2fd6"/><path class="m-tuft r" d="M90 30 L98 6 L76 24 Z" fill="#5a2fd6"/>
      <g class="m-wing l"><ellipse cx="18" cy="78" rx="13" ry="26" fill="#5a2fd6"/></g>
      <g class="m-wing r"><ellipse cx="102" cy="78" rx="13" ry="26" fill="#5a2fd6"/></g>
      <ellipse cx="60" cy="72" rx="46" ry="52" fill="url(#ob)"/>
      <ellipse cx="60" cy="92" rx="28" ry="28" fill="url(#obel)"/>
      <path d="M44 88 q4 5 8 0 q4 5 8 0 q4 5 8 0 q4 5 8 0 M48 100 q4 5 8 0 q4 5 8 0 q4 5 8 0" stroke="#f2b54a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <g class="m-eye"><circle cx="40" cy="52" r="19" fill="#fff"/><g class="m-pup"><circle cx="40" cy="52" r="10.5" fill="url(#oir)"/><circle cx="40" cy="52" r="5.4" fill="#0b0b14"/><circle cx="36.5" cy="48.5" r="2.6" fill="#fff"/></g><rect class="m-lid" x="19" y="31" width="42" height="0" rx="8" fill="#6a3cff"/></g>
      <g class="m-eye"><circle cx="80" cy="52" r="19" fill="#fff"/><g class="m-pup"><circle cx="80" cy="52" r="10.5" fill="url(#oir)"/><circle cx="80" cy="52" r="5.4" fill="#0b0b14"/><circle cx="76.5" cy="48.5" r="2.6" fill="#fff"/></g><rect class="m-lid" x="59" y="31" width="42" height="0" rx="8" fill="#6a3cff"/></g>
      <path class="m-beak t" d="M53 66 L67 66 L60 76 Z" fill="#ff9a2e"/><path class="m-beak b" d="M55 72 L65 72 L60 80 Z" fill="#e5781a"/>
      <circle cx="26" cy="70" r="6" fill="#ff7aa8" opacity=".55"/><circle cx="94" cy="70" r="6" fill="#ff7aa8" opacity=".55"/>
      <path d="M48 122 l-6 6 M48 122 l0 7 M48 122 l6 6 M72 122 l-6 6 M72 122 l0 7 M72 122 l6 6" stroke="#ff9a2e" stroke-width="4" stroke-linecap="round"/>
      <path d="M50 108 l10 5 l10 -5 l0 9 l-10 -5 l-10 5 z" fill="#ff4f8b"/>
    </g>
  </svg>`;
  document.getElementById('ui').appendChild(el);
  const bubble = el.querySelector('#mBubble'), text = el.querySelector('#mText'), owl = el.querySelector('.m-owl');
  const pups = [...el.querySelectorAll('.m-pup')], lids = [...el.querySelectorAll('.m-lid')];
  let hideT = 0, typeT = 0, lastSay = 0, onNext = null, idleT = 0, curMsg = '';
  const N = () => playerName();
  const lines = {
    hello: [() => `Hi ${N()}! I’m Ollie the owl! 🦉 Let’s play!`],
    praise: [() => `${N()}, you’re SO smart! 🧠`, () => `Great job, ${N()}! 🌟`, () => `WOW! ${N()} is an eye genius! 🤓`, () => `High five, ${N()}! ✋`, () => `You’re on fire, ${N()}! 🔥`, () => `${N()}, you’re amazing! 🎉`, () => `Hoo-ray for ${N()}! 🦉`],
    diagnose: [() => `Correct, Doctor ${N()}! 🩺`, () => `You found it, ${N()}! 🔍`, () => `Super doctor brain! 🧠`],
    heal: [() => `You helped them feel better, ${N()}! 💖`, () => `Best doctor EVER! 🏆`, () => `All better! Great job, ${N()}! ✨`],
    bigwin: [() => `${N()}, you’re a SUPERSTAR! 🌟🌟🌟`, () => `Look at you go, ${N()}! 🚀`],
    oops: [() => `Oopsie! Try again, ${N()}! 💪`, () => `So close! You’ve got this! 🙌`, () => `Hmm, almost! Think again! 🤔`],
    jokes: ['Why did the eye go to school? To be a PUPIL! 😂', 'What do you call a deer with no eyes? No eye-deer! 🦌😂', 'I’m an owl. I always ask: WHOOO wants to play? 🦉', 'My eyes are so big, they can’t even roll! 🙄😂', 'Eye see you! 👀 Hee hee!', 'What did the eye say to the other eye? Between you and me, something smells! 👃😂', 'Owls can turn their heads almost all the way around! Can you? 🔄'],
    idle: [() => `Psst, ${N()}! Tap me for a joke! 🦉`, () => `${N()}, want to zap some sun rays? ☀️`, () => `Let’s go, ${N()}! Pick something fun! 🎮`, () => `Hoo hoo! I’m bored! Let’s play, ${N()}! 🥱`],
  };
  const pickLine = (k) => { const l = pick(lines[k]); return typeof l === 'function' ? l() : l; };
  function say(msg, opts = {}) {
    const now = performance.now();
    if (!opts.force && now - lastSay < 1800 && !opts.next) return;
    lastSay = now; idleT = 0;
    clearInterval(typeT); clearTimeout(hideT);
    text.textContent = ''; bubble.classList.add('show'); el.classList.add('talk');
    const chars = [...msg]; let i = 0; curMsg = msg;
    if (modeName !== 'home' || opts.instant) { text.textContent = msg; typeT = 0; setTimeout(() => el.classList.remove('talk'), 600); }
    else typeT = setInterval(() => { text.textContent += chars[i++] || ''; if (i >= chars.length) { clearInterval(typeT); el.classList.remove('talk'); } }, 24);
    onNext = opts.next || null; el.classList.toggle('has-next', !!opts.next);
    if (opts.speak !== false) speak(msg);
    if (!opts.next) hideT = setTimeout(() => bubble.classList.remove('show'), opts.ms || Math.max(3200, msg.length * 75));
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
  }
  function cheer(kind = 'praise') { say(pickLine(lines[kind] ? kind : 'praise'), { force: true }); if (eye.root.visible) eye.react(kind === 'oops' ? 'sad' : 'happy'); }
  bubble.addEventListener('click', () => { if (typeT) { clearInterval(typeT); typeT = 0; text.textContent = curMsg; el.classList.remove('talk'); } });
  el.querySelector('#mNext').onclick = (e) => { e.stopPropagation(); audio(); sfx.click(); const f = onNext; onNext = null; el.classList.remove('has-next'); bubble.classList.remove('show'); if (f) f(); };
  owl.addEventListener('click', () => { audio(); if (onNext) return; sfx.boing(); el.classList.add('spin'); setTimeout(() => el.classList.remove('spin'), 700); say(pickLine('jokes'), { force: true }); });
  // blinking + eyes follow the pointer (desktop) or wander (mobile)
  let look = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    if (MOBILE) return; const r = owl.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1;
    look = { x: (dx / d) * Math.min(6, d / 30), y: (dy / d) * Math.min(5, d / 30) };
  });
  window.addEventListener('pointerdown', () => { idleT = 0; });
  function tick(dt, time) {
    if (MOBILE) look = { x: Math.sin(time * 0.7) * 4, y: Math.sin(time * 1.1) * 2 };
    pups.forEach((p) => p.setAttribute('transform', `translate(${look.x.toFixed(1)},${look.y.toFixed(1)})`));
    const bl = (time % 3.7) < 0.14 ? 38 : 0; lids.forEach((l) => l.setAttribute('height', bl));
    idleT += dt;
    if (idleT > 45 && !onNext && modeName === 'home') { idleT = 0; say(pickLine('idle')); }
  }
  return { say, cheer, tick, el, line: pickLine, hide: () => { if (typeT) { clearInterval(typeT); typeT = 0; } bubble.classList.remove('show'); } };
})();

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
  if (!confettiParts.length && !fx.dirty) return;
  fx.dirty = confettiParts.length > 0;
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
function toast(html, ms = 2400) {
  const t = $('#toast'); t.innerHTML = html; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function bodyFlash(cls, ms = 350) { document.body.classList.remove(cls); void document.body.offsetWidth; document.body.classList.add(cls); setTimeout(() => document.body.classList.remove(cls), ms); }

// ---------------------------------------------------------------- renderer & scene
// ---- automatic device mode: phones/tablets get "mobile", laptops/desktops get "desktop"
const DEVICE = (() => {
  const forced = new URLSearchParams(location.search).get('mode');
  if (forced === 'mobile' || forced === 'desktop') return forced;
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const fine = window.matchMedia && matchMedia('(any-pointer: fine)').matches;
  return mobileUA || (coarse && !fine) ? 'mobile' : 'desktop';
})();
const MOBILE = DEVICE === 'mobile';
document.body.dataset.device = DEVICE;
// quality tiers; the adaptive governor below can step down further if frames get slow
const Q = { maxPR: MOBILE ? 1.75 : 2, minPR: 1, sparkles: MOBILE ? 110 : 260, seg: MOBILE ? 64 : 96 };
let pixelRatio = Math.min(window.devicePixelRatio || 1, Q.maxPR);
const haptic = (ms) => { if (MOBILE && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !(MOBILE && (window.devicePixelRatio || 1) >= 2.5), alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(pixelRatio);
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
controls.minDistance = 1.8; controls.maxDistance = 12; controls.rotateSpeed = 0.8; controls.enabled = false;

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
function makeIrisTex(stops = ['#ffcf5a', '#7fe8c8', '#2fa8e0', '#1d4fa8', '#0b1f4a'], stars = false) {
  return canvasTex(512, 512, (g, w) => {
    const cx = w / 2, R = w / 2;
    const grd = g.createRadialGradient(cx, cx, R * 0.25, cx, cx, R);
    [0, 0.3, 0.58, 0.88, 1].forEach((o, i) => grd.addColorStop(o, stops[i]));
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cx, R, 0, TAU); g.fill();
    // radial stroma fibres
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * TAU, r0 = R * rand(0.28, 0.42), r1 = R * rand(0.6, 0.96);
      g.strokeStyle = Math.random() < 0.6 ? `rgba(255,255,255,${rand(0.06, 0.28)})` : `rgba(0,0,0,${rand(0.08, 0.22)})`; g.lineWidth = rand(0.8, 3);
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
      const a2 = a + rand(-0.12, 0.12); g.quadraticCurveTo(cx + Math.cos(a + 0.06) * (r0 + r1) / 2, cx + Math.sin(a + 0.06) * (r0 + r1) / 2, cx + Math.cos(a2) * r1, cx + Math.sin(a2) * r1); g.stroke();
    }
    // crypts (little dark pockets)
    for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = R * rand(0.45, 0.8); g.fillStyle = `rgba(0,0,0,${rand(0.12, 0.3)})`; g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cx + Math.sin(a) * r, rand(4, 10), rand(2, 5), a, 0, TAU); g.fill(); }
    // collarette: the wavy ring around the pupil zone
    g.strokeStyle = 'rgba(255,240,200,.55)'; g.lineWidth = 3.5; g.beginPath();
    for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU, r = R * (0.47 + Math.sin(a * 18) * 0.02 + rand(-0.008, 0.008)); const x = cx + Math.cos(a) * r, y = cx + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    if (stars) for (let i = 0; i < 90; i++) { const a = Math.random() * TAU, r = R * rand(0.3, 0.9); g.fillStyle = `rgba(255,255,255,${rand(0.4, 1)})`; g.beginPath(); g.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, rand(0.8, 2.6), 0, TAU); g.fill(); }
    g.lineWidth = R * 0.09; g.strokeStyle = 'rgba(6,14,40,.8)'; g.beginPath(); g.arc(cx, cx, R * 0.955, 0, TAU); g.stroke();
    // pupillary ruff
    g.lineWidth = 6; g.strokeStyle = 'rgba(60,30,10,.7)'; g.beginPath(); g.arc(cx, cx, R * 0.27, 0, TAU); g.stroke();
  });
}
const irisTex = makeIrisTex();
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
const SPN = Q.sparkles, spPos = new Float32Array(SPN * 3), spCol = new Float32Array(SPN * 3), spSpeed = new Float32Array(SPN);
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

// condition textures (pink-eye veins, red spot, scratch, tear drop)
const veinsTex = canvasTex(1024, 512, (g, w, h) => {
  for (let i = 0; i < 70; i++) {
    let x = rand(0, w), y = h * rand(0.35, 0.7); g.strokeStyle = `rgba(${rand(200, 235) | 0},${rand(30, 60) | 0},${rand(40, 70) | 0},${rand(0.5, 0.85)})`; g.lineWidth = rand(2, 4.5);
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 16; k++) { x += rand(-16, 16); y -= rand(8, 20); g.lineTo(x, y); if (Math.random() < 0.15) { g.moveTo(x, y); } if (y < h * 0.02) break; }
    g.stroke();
  }
  const grd = g.createLinearGradient(0, 0, 0, h * 0.5); grd.addColorStop(0, 'rgba(255,90,110,.45)'); grd.addColorStop(1, 'rgba(255,90,110,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h * 0.5);
});
const patchTex = canvasTex(1024, 512, (g, w, h) => {
  const cx = w * 0.12, cy = h * 0.2;
  for (let i = 0; i < 14; i++) {
    const r = rand(25, 60), x = cx + rand(-45, 45), y = cy + rand(-25, 25);
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(205,20,35,.95)'); grd.addColorStop(0.7, 'rgba(215,30,45,.7)'); grd.addColorStop(1, 'rgba(220,40,50,0)');
    g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, TAU); g.fill();
  }
});
const scratchTex = canvasTex(256, 256, (g) => {
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round'; g.shadowColor = '#cfefff'; g.shadowBlur = 6;
  for (let i = 0; i < 4; i++) { g.lineWidth = rand(2, 4); g.beginPath(); let x = 70 + i * 14, y = 80 + i * 10; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(12, 20); y += rand(4, 14); g.lineTo(x, y); } g.stroke(); }
});
const tearTex = canvasTex(64, 64, (g) => {
  const grd = g.createRadialGradient(28, 38, 2, 32, 36, 22); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.4, '#bfefff'); grd.addColorStop(1, 'rgba(90,190,255,.85)');
  g.fillStyle = grd; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(44, 26, 54, 36, 54, 44); g.arc(32, 44, 22, 0, Math.PI); g.bezierCurveTo(10, 36, 20, 26, 32, 6); g.fill();
});
const FX_KEYS = ['pink', 'veins', 'patch', 'scratch', 'tears', 'swell', 'bruise', 'stye', 'squint', 'turn', 'hyphema', 'speck', 'puffy'];

// =====================================================================
//  THE EYE
// =====================================================================
function makeEye(cute = false) {
  const root = new THREE.Group();
  const ball = new THREE.Group(); root.add(ball);
  const mats = {};
  const phys = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ clippingPlanes: CLIP, side: THREE.DoubleSide }, o));

  // sclera (white of the eye) – a sphere with a hole at the front (pole along +z)
  const sg = new THREE.SphereGeometry(1, Q.seg, Q.seg * 2 / 3, 0, TAU, 0.36, Math.PI - 0.36); sg.rotateX(Math.PI / 2);
  mats.sclera = phys({ map: scleraTex, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, emissive: 0x000000 });
  const sclera = new THREE.Mesh(sg, mats.sclera); ball.add(sclera);

  // choroid (dark blood layer)
  const cg = new THREE.SphereGeometry(0.978, Q.seg, Q.seg * 2 / 3, 0, TAU, 0.5, Math.PI - 0.5); cg.rotateX(Math.PI / 2);
  mats.choroid = phys({ color: 0x6e2236, roughness: 0.7 });
  const choroid = new THREE.Mesh(cg, mats.choroid); ball.add(choroid);

  // retina
  const rg = new THREE.SphereGeometry(0.957, Q.seg, Q.seg * 2 / 3, 0, TAU, 1.05, Math.PI - 1.05); rg.rotateX(Math.PI / 2);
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
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.345, 96, 1), mats.iris); iris.position.z = 0.875; ball.add(iris);
  mats.pupil = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.7, envMapIntensity: 0.15, side: THREE.DoubleSide, clippingPlanes: CLIP, emissive: 0x000000 });
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mats.pupil); pupil.position.z = 0.877; pupil.scale.setScalar(0.135); ball.add(pupil);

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
  // soft, curly lashes: thin tubes that sweep out and curl up
  const lashGeo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.02, 0.1), new THREE.Vector3(0, 0.1, 0.15)), 8, 0.02, 5);
  for (let i = 0; i < 9; i++) {
    const phi = lerp(0.5, Math.PI - 0.5, i / 8), len = 0.75 + 0.35 * Math.sin((i / 8) * Math.PI);
    const p = new THREE.Vector3(-Math.cos(phi), 0, Math.sin(phi)).multiplyScalar(1.055);
    const l = new THREE.Mesh(lashGeo, lashMat); l.position.copy(p); l.rotation.y = Math.atan2(p.x, p.z); l.scale.setScalar(len);
    upperPivot.add(l);
  }

  // ---- condition visuals (Eye Clinic)
  const overlay = (tex, sc) => {
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, clippingPlanes: CLIP, polygonOffset: true, polygonOffsetFactor: -1 });
    const me = new THREE.Mesh(sg, m); me.scale.setScalar(sc); me.visible = false; ball.add(me); return m;
  };
  mats.veins = overlay(veinsTex, 1.002); mats.patch = overlay(patchTex, 1.003);
  mats.scratch = new THREE.MeshBasicMaterial({ map: scratchTex, transparent: true, opacity: 0, depthWrite: false });
  const scratchM = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mats.scratch); scratchM.position.set(0, 0.02, 1.085); scratchM.visible = false; ball.add(scratchM);
  const speck = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.9 }));
  speck.position.set(0.3, -0.36, 0.89); speck.visible = false; ball.add(speck);
  const hs = new THREE.Shape(); hs.absarc(0, 0, 0.335, -Math.PI + 0.55, -0.55, false); hs.closePath();
  mats.hyphema = new THREE.MeshBasicMaterial({ color: 0xc41a2e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const hyph = new THREE.Mesh(new THREE.ShapeGeometry(hs, 24), mats.hyphema); hyph.position.z = 0.879; hyph.visible = false; ball.add(hyph);
  const styeG = new THREE.Group();
  const styeBump = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xff5a5a, roughness: 0.35, clearcoat: 0.6 }));
  const styeHead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0xffe9a8, roughness: 0.3 }));
  styeHead.position.set(0, -0.03, 0.08); styeG.add(styeBump, styeHead);
  styeG.position.set(-Math.cos(1.2) * 1.08, -0.02, Math.sin(1.2) * 1.08); styeG.scale.setScalar(0.001); styeG.visible = false; upperPivot.add(styeG);
  const tears = [];
  for (let i = 0; i < 5; i++) { const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: tearTex, transparent: true, depthWrite: false, opacity: 0 })); t.scale.set(0.16, 0.2, 1); t.userData.t = i / 5; t.visible = false; root.add(t); tears.push(t); }
  const lidBase = new THREE.Color(0xffa58a), lidBruise = new THREE.Color(0x8a5ab0), lidPink = new THREE.Color(0xff7f8f);
  const scleraBase = new THREE.Color(0xffffff), scleraPink = new THREE.Color(0xffc2c4);
  const turnQ = new THREE.Quaternion();
  const fx = {}, fxT = {}; FX_KEYS.forEach((k) => { fx[k] = 0; fxT[k] = 0; });

  const eye = {
    root, ball, lids, mats, upperPivot, lowerPivot, fx, fxT,
    meshes: { sclera, choroid, retina, macula, nerve, vitreous, lens, iris, pupil, cornea, disc },
    pupilR: 0.135, pupilTarget: 0.135, cloud: 0, cloudShown: -1, burn: 0, red: 0,
    lidOpen: 1, blinkT: -1, lookTarget: null, highlight: null, hiT: 0,
  };
  const baseLens = new THREE.Color(0xcff4ff), cloudyLens = new THREE.Color(0xf3e2a8);
  const pupilDark = new THREE.Color(0x050508), pupilMilky = new THREE.Color(0xb8bfc4);
  const tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const hiColor = new THREE.Color(0x4fc8ff);

  eye.setFx = (obj = {}) => { for (const k of FX_KEYS) fxT[k] = obj[k] || 0; };
  eye.clearFx = (instant) => { for (const k of FX_KEYS) { fxT[k] = 0; if (instant) fx[k] = 0; } eye.fxWasOn = true; };
  eye.blink = () => { if (eye.blinkT < 0) { eye.blinkT = 0; } };
  eye.isClosed = () => eye.lidOpen < 0.35;
  eye.update = (dt, time) => {
    // pupil size
    eye.pupilR = lerp(eye.pupilR, eye.pupilTarget, 1 - Math.exp(-dt * 5));
    if (Math.abs(eye.pupilR - (pupil.userData.r || 0)) > 0.001) { pupil.userData.r = eye.pupilR; pupil.scale.setScalar(eye.pupilR); }
    // cloudy lens (cataract) + milky pupil
    if (Math.abs(eye.cloud - eye.cloudShown) > 0.003) {
      const c = eye.cloud; eye.cloudShown = c;
      mats.lens.color.copy(baseLens).lerp(cloudyLens, c);
      mats.lens.opacity = lerp(0.45, 0.97, c); mats.lens.roughness = lerp(0.08, 0.7, c);
      mats.pupil.color.copy(pupilDark).lerp(pupilMilky, c * 0.85);
    }
    mats.burn.opacity = clamp(eye.burn) * 0.97;
    const rd = Math.max(eye.red, fx.pink * 0.35); mats.sclera.emissive.setRGB(0.4 * rd, 0.02 * rd, 0.03 * rd);
    // blinking
    if (eye.blinkT >= 0) {
      eye.blinkT += dt; const T = 0.32;
      eye.lidOpen = eye.blinkT < T / 2 ? 1 - eye.blinkT / (T / 2) : clamp((eye.blinkT - T / 2) / (T / 2));
      if (eye.blinkHold && eye.blinkT > T / 2 && eye.blinkT < T / 2 + eye.blinkHold) eye.lidOpen = 0;
      if (eye.blinkT > T + (eye.blinkHold || 0)) { eye.blinkT = -1; eye.lidOpen = 1; eye.blinkHold = 0; }
      else if (eye.blinkHold && eye.blinkT > T / 2 + eye.blinkHold) eye.lidOpen = clamp((eye.blinkT - T / 2 - eye.blinkHold) / (T / 2));
    }
    nerve.visible = disc.visible = !lids.visible;
    // conditions ease toward their targets
    let anyFx = false;
    for (const k of FX_KEYS) { fx[k] = lerp(fx[k], fxT[k], 1 - Math.exp(-dt * 4)); if (fx[k] > 0.004) anyFx = true; }
    if (anyFx || eye.fxWasOn) {
      eye.fxWasOn = anyFx;
      mats.veins.opacity = fx.veins; mats.veins.visible = fx.veins > 0.01;
      mats.patch.opacity = fx.patch; mats.patch.visible = fx.patch > 0.01;
      for (const m of ball.children) if (m.material === mats.veins || m.material === mats.patch) m.visible = m.material.opacity > 0.01;
      mats.sclera.color.copy(scleraBase).lerp(scleraPink, fx.pink * 0.9);
      mats.scratch.opacity = fx.scratch; scratchM.visible = fx.scratch > 0.01;
      speck.visible = fx.speck > 0.3; mats.hyphema.opacity = fx.hyphema * 0.88; hyph.visible = fx.hyphema > 0.01;
      styeG.visible = fx.stye > 0.01; styeG.scale.setScalar(Math.max(0.001, fx.stye) * (1 + Math.sin(time * 3) * 0.04));
      mats.lid.color.copy(lidBase).lerp(lidPink, Math.max(fx.pink * 0.35, fx.puffy * 0.4)).lerp(lidBruise, fx.bruise * 0.85);
      const sw = 1 + fx.swell * 0.1 + fx.puffy * 0.06; lids.scale.set(sw, sw, sw);
      lowerPivot.scale.setScalar(1 + fx.puffy * 0.05);
      // tears roll down from the lower lid
      tears.forEach((t, i) => {
        t.visible = fx.tears > 0.05;
        if (!t.visible) return;
        t.userData.t = (t.userData.t + dt * 0.45) % 1; const k = t.userData.t;
        t.position.set((i % 2 ? 0.35 : -0.15) + i * 0.04, -0.55 - k * 1.3, 0.9 - k * 0.15);
        t.material.opacity = fx.tears * Math.sin(k * Math.PI);
      });
    }
    eye.pupilTarget = eye.pupilTarget; // (pupil handled above)
    const lidMax = 1 - 0.45 * fx.squint - 0.25 * fx.swell;
    upperPivot.rotation.x = lerp(0, -1.18, eye.lidOpen * lidMax);
    lowerPivot.rotation.x = lerp(0, 0.92, eye.lidOpen * (1 - 0.3 * fx.squint - 0.3 * fx.swell));
    // looking around
    if (eye.lookTarget) {
      tmpV.copy(eye.lookTarget); root.worldToLocal(tmpV);
      tmpM.lookAt(tmpV, zero, up); tmpQ.setFromRotationMatrix(tmpM);
    } else tmpQ.identity();
    if (fx.turn > 0.01) { turnQ.setFromAxisAngle(up, fx.turn * 0.45 * (eye.turnDir || 1)); tmpQ.premultiply(turnQ); }
    ball.quaternion.slerp(tmpQ, 1 - Math.exp(-dt * (eye.lookTarget ? 8 : 4)));
    // highlight pulse
    for (const m of Object.values(mats)) if (m.emissive && m.userData.hi) { m.emissive.setRGB(0, 0, 0); m.userData.hi = false; }
    if (eye.highlight) {
      const k = 0.35 + 0.3 * Math.sin(time * 6);
      for (const m of eye.highlight) { m.userData.hi = true; m.emissive.copy(hiColor).multiplyScalar(k); }
    }
    if (mats.macula.userData.hi === false) { mats.macula.emissive.set(0x7a5200); }
    if (mats.retina.userData.hi === false) { mats.retina.emissive.set(0x401000); }
  };
  // Ivy's cute face bits: a bouncy brow and rosy cheeks, plus little emotional reactions
  if (cute) {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x4a2a6a, roughness: 0.6 });
    const brow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.45, 0, 0), new THREE.Vector3(0, 0.16, 0.05), new THREE.Vector3(0.45, 0, 0)), 20, 0.045, 8), browMat);
    brow.position.set(0, 1.24, 0.5); brow.rotation.x = -0.35; lids.add(brow);
    const blushTex = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,110,150,.75)'); r.addColorStop(1, 'rgba(255,110,150,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const blush = [-1, 1].map((sx) => { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: blushTex, transparent: true, depthWrite: false, opacity: 0.55 })); b.scale.set(0.5, 0.3, 1); b.position.set(sx * 0.82, -0.72, 0.62); lids.add(b); return b; });
    let mood = 0, moodK = 'none';
    eye.react = (k) => { moodK = k; mood = 1; if (k === 'happy') { eye.pupilTarget = 0.2; setTimeout(() => (eye.pupilTarget = 0.135), 600); } if (k === 'wow') eye.blink(); };
    const baseUpdate = eye.update;
    eye.update = (dt, time) => {
      baseUpdate(dt, time);
      mood = Math.max(0, mood - dt * 0.8);
      const m = easeInOut(mood);
      brow.position.y = 1.24 + (moodK === 'happy' || moodK === 'wow' ? 0.14 : -0.06) * m + Math.sin(time * 2) * 0.01;
      brow.rotation.z = moodK === 'sad' ? 0.18 * m * Math.sin(time * 6) : 0;
      blush.forEach((b) => { b.material.opacity = 0.45 + (moodK === 'happy' ? 0.45 : 0) * m; });
      if (moodK === 'happy' && m > 0) root.scale.y = root.scale.x * (1 + Math.sin(time * 18) * 0.03 * m);
    };
  } else eye.react = () => {};
  return eye;
}
const eye = makeEye(true);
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
  eye.cloud = 0; eye.burn = 0; eye.red = 0; eye.pupilTarget = 0.135; eye.clearFx(true);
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
  // UV "glue": two neighbouring DNA letters get stuck together and the ladder kinks
  const gooGeo = new THREE.SphereGeometry(0.2, 14, 10); gooGeo.scale(1, 1.8, 1);
  const gooMat = new THREE.MeshPhysicalMaterial({ color: 0xff3d6e, emissive: 0x801030, roughness: 0.3, clearcoat: 1 });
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
    const glue = new THREE.Mesh(gooGeo, gooMat); glue.scale.setScalar(0.001); glue.visible = false; rung.add(glue);
    rungs.push({ halves, broken: 0, target: 0, fix: 0, grp: rung, y0: y, tilt: k % 2 ? -1 : 1, glue });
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
      const b = rg.broken;
      rg.grp.rotation.x = rg.tilt * b * 0.42; rg.grp.position.y = rg.y0 - rg.tilt * b * 0.1;
      rg.glue.scale.setScalar(0.001 + b * (1 + Math.sin(time * 6) * 0.08)); rg.glue.visible = b > 0.05;
      for (const h of rg.halves) {
        h.piv.position.setY(Math.sin(time * 14 + h.dir.x * 9) * 0.015 * b);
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
const _ts = new THREE.Vector3();
function toScreen(v3) { const p = _ts.copy(v3).project(camera); return { x: viewRect.x + ((p.x + 1) / 2) * viewRect.w, y: viewRect.y + ((1 - p.y) / 2) * viewRect.h, z: p.z }; }
const raycaster = new THREE.Raycaster();

// =====================================================================
//  MODES
// =====================================================================
const modes = {};
let mode = null, modeName = '';
const titles = { home: '', explore: '🔬 Explore', trip: '💡 Light Trip', blaster: '☀️ Sun Blaster', time: '⏳ Time Machine', quiz: '❓ Quiz', clinic: '🩺 Eye Clinic', aid: '🚑 First Aid Hero', puzzle: '🧩 Build an Eye', prizes: '🎁 Prizes' };
const INTROS = {
  explore: () => `Tap the glowing bubbles to find 9 eye parts! 🔍`,
  trip: () => `Tap the glowing part to move the light! 💡`,
  blaster: () => `Zap the purple rays, ${playerName()}! ⚡`,
  time: () => `Press Play, then tap 🕶️ when the sun pops up! ⏳`,
  clinic: () => modes.clinic.tab === 'doc' ? `Find what’s wrong, Doctor ${playerName()}! 🩺` : `Tap a button to see what happens to eyes! 🩺`,
  aid: () => `Pick the SAFE thing to do! 🚑`,
  puzzle: () => `Drag each part to its ? spot! 🧩`,
  quiz: () => `Answer and win stars, ${playerName()}! ⭐`,
  prizes: () => `Dress up Ivy and see your stickers! 🎁`,
  home: () => pick([`Pick a game, ${playerName()}! 🎮`, `What should we play, ${playerName()}? 🤩`]),
};
const HATLESS = new Set(['explore', 'trip', 'time', 'puzzle', 'blaster']);
function go(name) {
  if (mode && mode.exit) mode.exit();
  if (modeName === 'home' && name !== 'home') mascot.hide();
  stopSpeak(); killTweens();
  $$('.screen').forEach((s) => s.classList.remove('active'));
  $('#s-' + name).classList.add('active');
  document.body.dataset.mode = name; document.body.classList.remove('dark');
  $('#modeTitle').textContent = MOBILE && innerWidth < 600 ? (titles[name] || '').split(' ')[0] : (titles[name] || '');
  modeName = name; mode = modes[name];
  resetEye(); controls.enabled = false; eye.root.visible = true;
  hats.holder.visible = !HATLESS.has(name);
  measureView();
  mode.enter();
  measureView();
  if (!touring && INTROS[name]) setTimeout(() => { if (modeName === name) mascot.say(INTROS[name](), { force: true }); }, 450);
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
    if (MOBILE && eye.lookTarget) { homeLook.x *= 1 - Math.min(1, dt * 3); homeLook.y *= 1 - Math.min(1, dt * 3); homeLook.z = 3; eye.lookTarget.copy(homeLook); }
  },
};

// ---------------------------------------------------------------- EXPLORE
const PARTS = [
  { id: 'cornea', name: 'Cornea', emoji: '🪟', pos: [0.3, 0.36, 0.98], inside: false, mats: ['cornea'],
    text: '🪟 Clear front window. It does most of the light bending!',
    fun: 'No blood in it! It gets air straight from outside 🌬️' },
  { id: 'iris', name: 'Iris', emoji: '🌈', pos: [0.38, -0.28, 0.85], inside: false, mats: ['iris'],
    text: '🌈 The colored ring. Its muscles make the pupil big or small.',
    fun: 'No two irises match. Not even twins! 👯' },
  { id: 'pupil', name: 'Pupil', emoji: '⚫', pos: [0.02, 0.0, 1.18], inside: false, mats: ['pupil'],
    text: '⚫ A hole that lets light in!',
    fun: 'Tap 🌙 Lights off and watch it grow! 👀' },
  { id: 'lens', name: 'Lens', emoji: '🔍', pos: [0, 0.12, 0.66], inside: true, mats: ['lens'],
    text: '🔍 Squishy focus lens. Muscles change its shape for near or far.',
    fun: 'It is clear like glass. Old age (and sun) can make it cloudy ☁️' },
  { id: 'vitreous', name: 'Vitreous Jelly', emoji: '🫧', pos: [0, 0.4, -0.15], inside: true, mats: ['vitreous'],
    text: '🫧 Clear jelly that keeps your eye round, like air in a ball!',
    fun: 'It is about 99% water! 💧' },
  { id: 'retina', name: 'Retina', emoji: '🎬', pos: [0, 0.64, -0.66], inside: true, mats: ['retina'],
    text: '🎬 The movie screen at the back. It catches light!',
    fun: 'Rods see in the dark 🌙. Cones see colors 🎨.' },
  { id: 'macula', name: 'Macula', emoji: '⭐', pos: [-0.05, 0.02, -0.84], inside: true, mats: ['macula'],
    text: '⭐ The super-sharp spot. You read and see faces with it.',
    fun: 'Staring at the sun can hurt this spot. Never do it! ☀️🚫' },
  { id: 'nerve', name: 'Optic Nerve', emoji: '🔌', pos: [-0.3, 0.32, -1.8], inside: false, mats: ['nerve'],
    text: '🔌 A cable that zaps the picture to your brain!',
    fun: 'Where it plugs in, there is a blind spot! 🙈' },
  { id: 'sclera', name: 'Sclera', emoji: '🛡️', pos: [0, -0.8, 0.72], inside: false, mats: ['sclera'],
    text: '🛡️ The tough white wall. A helmet for your eye!',
    fun: '6 tiny muscles pull on it to move your eye 👀' },
];
const hotspots = new THREE.Group(); eye.ball.add(hotspots);
const _wp = new THREE.Vector3();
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
    const d0 = this.dist(), v0 = new THREE.Vector3(2.2, 0.8, 3.0).normalize();
    camera.position.set(3.4, 1.4, 4.6).normalize().multiplyScalar(d0 * 1.5); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0);
    camTo(v0.multiplyScalar(d0).toArray(), [0, 0, 0], 1.4);
    controls.enabled = true; controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
  },
  exit() { hotspots.visible = false; controls.autoRotate = false; document.body.classList.remove('card-open'); document.body.classList.remove('dark'); keyLight.intensity = 2.2; hemi.intensity = 1.1; },
  dist() { // keep the whole eye on screen, even on a narrow phone
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(3.8, 3.0 / (2 * tf * Math.min(1, aspect)));
  },
  toggleCut() {
    this.open = !this.open; sfx.whoosh(); if (this.open) mascot.say('Whoa! Look inside the eye! 😮');
    controls.autoRotate = false;
    const d = this.dist(); if (this.open) { setCut(0, 1.1); camTo(new THREE.Vector3(3.3, 0.7, 0.9).normalize().multiplyScalar(d).toArray(), [-0.1, 0, -0.1], 1.3); $('#cutBtn').textContent = '🔒 Close it up'; }
    else { setCut(1, 1.1); camTo(new THREE.Vector3(2.2, 0.8, 3.0).normalize().multiplyScalar(d).toArray(), [0, 0, 0], 1.3); $('#cutBtn').textContent = '✂️ Peek Inside!'; }
  },
  toggleLight() {
    this.dark = !this.dark; sfx.click();
    document.body.classList.toggle('dark', this.dark);
    eye.pupilTarget = this.dark ? 0.29 : 0.135;
    keyLight.intensity = this.dark ? 0.7 : 2.2; hemi.intensity = this.dark ? 0.5 : 1.1;
    $('#lightBtn').textContent = this.dark ? '💡 Lights on' : '🌙 Lights off';
    mascot.say(this.dark ? 'Dark! The pupil grows BIG to catch light! ⚫' : 'Bright! The pupil gets tiny! •', { force: true });
  },
  select(p) {
    this.sel = p; sfx.pop(); controls.autoRotate = false;
    $('#exploreHint').style.display = 'none';
    eye.highlight = p.mats.map((k) => eye.mats[k]);
    $('#icEmoji').textContent = p.emoji; $('#icName').textContent = p.name; $('#icText').textContent = p.text; $('#icFun').textContent = p.fun;
    const card = $('#infoCard'); card.classList.remove('show'); void card.offsetWidth; card.classList.add('show'); this.cardT = performance.now(); document.body.classList.add('card-open');
    speak(p.name + '! ' + p.text);
    if (MOBILE) $('#exploreHint').style.display = 'none';
    if (p.inside && !this.open) this.toggleCut();
    const wp = new THREE.Vector3(...p.pos);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const tgt = wp.clone().multiplyScalar(0.5);
    const pos = tgt.clone().addScaledVector(dir, this.dist() * 0.95);
    camTo(pos.toArray(), tgt.toArray(), 0.9);
    burst(wp, 0x9fe8ff, 14, 1.2, 0.12);
  },
  confirm() {
    const p = this.sel; $('#infoCard').classList.remove('show'); document.body.classList.remove('card-open'); eye.highlight = null; stopSpeak();
    { const d = this.dist(), v = this.open ? [3.3, 0.7, 0.9] : [2.2, 0.8, 3.0]; camTo(new THREE.Vector3(...v).normalize().multiplyScalar(d).toArray(), this.open ? [-0.1, 0, -0.1] : [0, 0, 0], 0.9); }
    if (!p) return;
    if (!this.found.has(p.id)) {
      this.found.add(p.id); p.sprite.material.map = hsFound[p.id]; sfx.star();
      const s = toScreen(p.sprite.getWorldPosition(new THREE.Vector3())); floatText(s.x, s.y, '+1 ⭐', '#ffe36e');
      $('#foundN').textContent = this.found.size;
      if (this.found.size === PARTS.length) { sfx.win(); award('explore', 5); mascot.cheer('bigwin'); }
      else { addStars(1); if (this.found.size % 3 === 0) mascot.cheer('praise'); }
    }
    this.sel = null;
  },
  tap(x, y) {
    // only the bubbles are tappable: pick the nearest visible bubble within a finger-sized radius
    const R = MOBILE ? 46 : 34; let best = null, bd = R;
    for (const p of PARTS) {
      if (p.inside && !this.open) continue;
      const sp = toScreen(p.sprite.getWorldPosition(_wp)); if (sp.z > 1) continue;
      const d = Math.hypot(sp.x - x, sp.y - y); if (d < bd) { bd = d; best = p; }
    }
    if (best) this.select(best);
  },
  update(dt, time) {
    for (const p of PARTS) {
      const show = !p.inside || this.open; p.sprite.visible = show;
      const k = camera.position.distanceTo(controls.target) / 3.8 * (MOBILE ? 1.1 : 1);
      const s = (0.2 + Math.sin(time * 4 + p.pos[1] * 5) * 0.015 + (this.sel === p ? 0.06 : 0)) * k;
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
  const bg = new THREE.SphereGeometry(1, MOBILE ? 72 : 128, MOBILE ? 54 : 96); const pa = bg.attributes.position; const v = new THREE.Vector3();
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
    { e: '🌷', t: 'Light bounces off the flower and zooms to your eye! ✨', cap: 1, hl: [], at: [0, 0.1, 1.12] },
    { e: '🪟', t: 'The <b>CORNEA</b> window bends the light the most!', cap: 2, hl: ['cornea'], at: [0, 0, 0.98] },
    { e: '⚫', t: 'Light zips through the <b>PUPIL</b> hole!', cap: 2.6, hl: ['pupil', 'iris'], at: [0, 0, 0.6] },
    { e: '🔍', t: 'Cornea + <b>LENS</b> focus it… and flip it <b>upside down</b>! 🙃', cap: 3.4, hl: ['lens'], at: [0, -0.3, -0.88] },
    { e: '🎬', t: 'It lands on the <b>RETINA</b> screen. Upside down! 🙃', cap: 4, hl: ['retina', 'macula'], at: [-0.3, 0, -1.7] },
    { e: '⚡', t: 'The <b>OPTIC NERVE</b> zaps it to your brain! ⚡', cap: 4, hl: ['nerve'], zap: true, at: [-0.3, 0.25, -3.0] },
    { e: '🧠', t: 'Your <b>BRAIN</b> flips it back. You SEE it! 🎉', cap: 4, hl: [], zap: true, brain: true, at: null },
  ];
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex('👆', 128), transparent: true, depthTest: false }));
  marker.renderOrder = 12; grp.add(marker);
  const mHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe36e, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
  mHalo.renderOrder = 11; grp.add(mHalo);
  return { grp, brain, retImg, brainImg, light, zaps, lightPaths, nervePath, along, steps, flower, marker, mHalo };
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
  exit() { trip.grp.visible = false; this.chal = null; document.body.classList.remove('ollie-off'); },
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
    speak(s.t.replace(/<[^>]+>/g, '')); sfx.whoosh();
  },
  next() {
    sfx.click();
    if (this.step < trip.steps.length - 1) { this.step++; this.show(); } else this.startChallenge();
  },
  back() { if (this.step > 0) { this.step--; sfx.click(); this.show(); } },
  tap(x, y) {
    if (this.chal) return;
    const at = trip.steps[this.step].at; if (!at) return;
    const sp = toScreen(tmpV3.set(...at)); if (Math.hypot(sp.x - x, sp.y - y) < (MOBILE ? 70 : 56)) { burst(tmpV3.set(...at), 0xffe36e, 12, 1.2, 0.12); haptic(15); this.next(); }
  },
  startChallenge() {
    const order = ['Cornea 🪟', 'Pupil ⚫', 'Lens 🔍', 'Retina 🎬', 'Optic Nerve 🔌', 'Brain 🧠'];
    this.chal = { order, i: 0, t: 0, miss: 0 }; document.body.classList.add('ollie-off');
    $('#chalTime').textContent = '0.0';
    $('#chalOrder').innerHTML = '';
    $('#chalRow').innerHTML = shuffle(order).map((n) => { const e = n.split(' ').pop(), w = n.slice(0, -e.length - 1); return `<button class="btn chal-b" data-n="${n}"><i>${e}</i><small>${w}</small></button>`; }).join('');
    $('#tripChal').classList.add('show');
    speak('Tap the parts in light order!');
    $$('#chalRow .btn').forEach((b) => b.addEventListener('click', () => this.chalTap(b)));
  },
  chalTap(b) {
    const c = this.chal; if (!c) return;
    if (b.dataset.n === c.order[c.i]) {
      b.classList.add('ok'); sfx.pop(); c.i++;
      $('#chalOrder').insertAdjacentHTML('beforeend', `<span>${c.i}. ${b.dataset.n}</span>`);
      const r = b.getBoundingClientRect(); confetti(25, r.left + r.width / 2, r.top);
      if (c.i === c.order.length) {
        const secs = c.t, stars = secs < 10 && !c.miss ? 5 : secs < 20 ? 4 : 3;
        this.chal = null; document.body.classList.remove('ollie-off'); sfx.win(); mascot.say(`${secs.toFixed(1)} seconds! ${secs < 10 ? 'Lightning fast' : 'Great job'}, ${playerName()}! ⚡`, { force: true });
        if (!save.bestTrip || secs < save.bestTrip) { save.bestTrip = +secs.toFixed(1); persist(); }
        setTimeout(() => { $('#tripChal').classList.remove('show'); award('trip', stars); this.step = 0; this.show(); }, 1300);
      }
    } else { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); sfx.wrong(); c.miss++; c.t += 2; haptic(40); floatText(b.getBoundingClientRect().left + 40, b.getBoundingClientRect().top, '+2s', '#ff8f8f'); }
  },
  update(dt, time) {
    const s = trip.steps[this.step];
    if (this.chal) { this.chal.t += dt; $('#chalTime').textContent = this.chal.t.toFixed(1); }
    const mk = trip.marker, mh = trip.mHalo; mk.visible = mh.visible = !!s.at && !this.chal;
    if (s.at) { mk.position.set(s.at[0], s.at[1] + 0.22 + Math.abs(Math.sin(time * 5)) * 0.08, s.at[2]); mk.scale.setScalar(0.5); mh.position.set(...s.at); mh.scale.setScalar(0.8 + Math.sin(time * 6) * 0.12); }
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
  const powerDefs = { glasses: { e: '🕶️', c: '#c7b8ff' }, hat: { e: '🧢', c: '#bfe9ff' }, drop: { e: '🛠️', c: '#b8fff0' } };
  for (const k in powerDefs) powerDefs[k].tex = emojiTex(powerDefs[k].e, 128, { bubble: powerDefs[k].c, ring: '#fff' });
  // sunglasses on the eye
  const shades = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x5a2fd6, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false });
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0xff3d8b, roughness: 0.3, clearcoat: 1 });
  const gl = new THREE.Mesh(new THREE.CircleGeometry(0.82, 48), lensMat); shades.add(gl);
  const gf = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 14, 56), frameMat); shades.add(gf);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 10), frameMat); arm.rotation.x = Math.PI / 2; arm.position.set(sx * 0.9, 0.1, -0.55); shades.add(arm); }
  const shine2 = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); shine2.position.set(-0.3, 0.32, 0.04); shine2.scale.set(1, 0.5, 1); shades.add(shine2);
  shades.position.set(0, 0.05, 1.3); shades.visible = false;
  // hat brim shade
  const hat = new THREE.Group();
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x3d8bff, roughness: 0.5, sheen: 1 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 16, 0, TAU, 0, Math.PI / 2), capMat); hat.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32, 1, false, -Math.PI / 2, Math.PI), capMat); brim.position.set(0, 0, 0.3); brim.scale.set(1.1, 1, 1.5); hat.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffd23f })); btn.position.y = 0.62; hat.add(btn);
  hat.position.set(0.12, 0.9, 0.05); hat.rotation.set(0.25, 0, -0.22); hat.visible = false;
  return { grp, sun, sunRays, boltTex, powerDefs, shades, hat };
})();
eye.root.add(blast.shades, blast.hat);
const dnaFace = (n) => n <= 1 ? '😄' : n <= 4 ? '🙂' : n <= 8 ? '😐' : n <= 12 ? '😟' : '😵';
const SUN_POS = new THREE.Vector3(0, 2.15, -1.2);
const _rp = new THREE.Vector3(), _rprev = new THREE.Vector3(), _rlook = new THREE.Vector3();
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
  },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(7.4, 4.6 / (2 * tf * aspect));
    camera.position.set(0, 0.1, dist); controls.target.set(0, 0.1, 0); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  exit() { blast.grp.visible = false; this.cleanup(); blast.shades.visible = false; blast.hat.visible = false; this.running = false; },
  cleanup() {
    (this.rays || []).forEach((r) => { blast.grp.remove(r.obj); (this.pool || (this.pool = [])).push(r.obj); }); (this.powers || []).forEach((p) => blast.grp.remove(p.obj));
    this.rays = []; this.powers = []; this.combo = 0; this.lastZap = 0;
    this.shield = 0; this.shade = 0; this.blinkCd = 0; this.spawnT = 0; this.powerT = 4; this.repairT = 4; this.level = 1;
    $('#powers').innerHTML = '';
  },
  start() {
    this.cleanup(); this.hp = 100; this.score = 0; this.time = 60; this.running = true; this.elapsed = 0; this.warned = false;
    eye.cloud = 0; eye.red = 0; dna.setBreaks(0);
    $('#blStart').classList.remove('show'); $('#blEnd').classList.remove('show');
    sfx.power(); this.banner('GO! 🚀'); this.updateHud();
  },
  banner(t) { const b = $('#levelBanner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); },
  updateHud() {
    $('#hpBar').style.width = this.hp + '%';
    $('#hpBar').style.backgroundPosition = `${this.hp}% 0`;
    $('#score').textContent = this.score; $('#timer').textContent = Math.ceil(this.time);
    $('#blBreaks').textContent = dnaFace(dna.breaks);
  },
  spawnRay() {
    const pool = this.pool || (this.pool = []);
    let s = pool.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blast.boltTex, transparent: true, depthWrite: false }));
      s.scale.set(0.48, 0.96, 1);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb44dff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(2.2, 1.1, 1); s.add(glow);
    }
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
    if (p.kind === 'glasses') { this.shield = 8; floatText(s.x, s.y, '🕶️ UV SHIELD!', '#c7b8ff'); mascot.say('Sunglasses block UV! 😎', { force: true }); }
    if (p.kind === 'hat') { this.shade = 8; floatText(s.x, s.y, '🧢 SHADE!', '#bfe9ff'); mascot.say('A hat makes shade! 🧢', { force: true }); }
    if (p.kind === 'drop') { this.hp = Math.min(100, this.hp + 15); dna.repairOne(); dna.repairOne(); floatText(s.x, s.y, '🛠️ Repair crew! +15 ❤️', '#7fffd4'); }
    this.score += 25; this.updateHud();
  },
  tap(x, y) {
    if (!this.running) return;
    const R = Math.max(MOBILE ? 64 : 48, Math.min(innerWidth, innerHeight) * (MOBILE ? 0.11 : 0.075));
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
    r.dead = true; sfx.zap(); if (byTap) haptic(12);
    burst(r.obj.position, 0xd28cff, 14, 2.6, 0.22); burst(r.obj.position, 0xffffff, 6, 1.5, 0.15);
    const now = performance.now();
    this.combo = now - this.lastZap < 1400 ? this.combo + 1 : 1; this.lastZap = now;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 3));
    const pts = 10 * mult; this.score += pts;
    if (byTap) { const s = toScreen(r.obj.position); floatText(s.x, s.y, '+' + pts, mult > 1 ? '#ffe36e' : '#fff'); }
    if (this.combo === 9) mascot.cheer('praise');
    if (this.combo >= 3 && this.combo % 3 === 0) { const c = $('#combo'); c.textContent = `🔥 COMBO x${mult}!`; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); sfx.star(); }
    this.updateHud();
  },
  hit(r) {
    if (!this.running) return;
    r.dead = true;
    this.hp = Math.max(0, this.hp - 5); this.combo = 0;
    if (this.hp <= 40 && !this.warned) { this.warned = true; mascot.say(`Quick, ${playerName()}! Tap 😑 BLINK!`, { force: true }); }
    eye.cloud = clamp((100 - this.hp) / 100 * 0.75); eye.red = clamp((100 - this.hp) / 100);
    dna.setBreaks(dna.breaks + 1);
    sfx.hurt(); haptic([40, 30, 60]); bodyFlash('shake', 320); bodyFlash('flash', 420);
    const box = $('#blDnaBox'); box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
    const s = toScreen(r.obj.position); floatText(s.x, s.y, pick(['Ouch! 😣', 'DNA stuck! 🧬', 'Zapped! ⚡']), '#ff8fa8');
    burst(r.obj.position, 0xff4f6d, 16, 2, 0.25);
    this.updateHud();
    if (this.hp <= 0) this.end();
  },
  end() {
    this.running = false;
    this.cleanup(); $$('.float').forEach((d) => d.remove());
    const st = 1 + (this.score >= 400 ? 1 : 0) + (this.hp >= 50 ? 1 : 0);
    const best = this.score > save.best; if (best) { save.best = this.score; persist(); }
    $('#blEndTitle').textContent = this.hp > 0 ? (st === 3 ? 'SUPER SUN BLASTER! 🏆' : 'You protected Ivy! 🎉') : 'Ivy needs a rest! 😴';
    $('#blEndStars').innerHTML = [0, 1, 2].map((i) => `<span>${i < st ? '⭐' : '☆'}</span>`).join('');
    $('#blEndText').innerHTML = `🎯 <b>${this.score}</b>${best ? ' 🆕 Best!' : ` · best ${save.best}`}<br>🧬 DNA ${dnaFace(dna.breaks)} · ❤️ ${this.hp}%`;
    $('#blEnd').classList.add('show');
    if (this.hp > 0) { sfx.win(); award('blaster', st, `+${st} ⭐`); mascot.cheer(st === 3 ? 'bigwin' : 'praise'); }
    else { sfx.wrong(); addStars(1); mascot.say(`Phew! Try again, ${playerName()}! Use 😑 and 🕶️! 💪`, { force: true }); }
  },
  update(dt, time) {
    blast.sunRays.material.rotation += dt * 0.5;
    const pulse = 1 + Math.sin(time * 3) * 0.04;
    blast.sun.scale.setScalar(2.1 * pulse * (this.shade > 0 ? 0.85 : 1)); blast.sunRays.scale.setScalar(3.2 * pulse);
    blast.sun.material.opacity = this.shade > 0 ? 0.7 : 1;
    eye.root.position.y = EYE_POS.y + Math.sin(time * 2) * 0.03;
    // eye anxiously follows the nearest ray
    const near = this.rays.filter((r) => !r.dead).sort((a, b) => b.t - a.t)[0];
    eye.lookTarget = _rlook.copy(near ? near.obj.position : SUN_POS).lerp(camera.position, 0.55);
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
    if (this.spawnT <= 0) { this.spawnRay(); if (this.level >= 3 && Math.random() < 0.35) this.spawnRay(); this.spawnT = Math.max(0.8, 1.4 - this.level * 0.15) * rand(0.8, 1.2); }
    this.powerT -= dt; if (this.powerT <= 0) { this.spawnPower(); this.powerT = rand(6, 9); }
    // body repair crew (fixes some DNA, but slowly!)
    this.repairT -= dt;
    if (this.repairT <= 0) { this.repairT = 5; if (dna.repairOne()) { const b = $('#blDnaBox').getBoundingClientRect(); floatText(b.left + b.width / 2, b.top + 20, '🛠️ Fixed!', '#7fffd4'); this.updateHud(); } }
    // rays
    const slow = this.shade > 0 ? 0.5 : 1;
    for (const r of this.rays) {
      if (r.dead) continue;
      r.t += dt * r.speed * slow;
      const p = r.curve.getPoint(Math.min(1, r.t), _rp); _rprev.copy(r.obj.position); const prev = _rprev; r.obj.position.copy(p);
      const a = toScreen(prev), b = toScreen(p); r.obj.material.rotation = Math.atan2(-(b.y - a.y), b.x - a.x) - Math.PI / 2;
      r.obj.children[0].material.rotation = r.obj.material.rotation + Math.PI / 2;
      const dEye = p.distanceTo(eye.root.position);
      if (this.shield > 0 && dEye < 1.55) { this.zap(r, false); sfx.bounce(); const s = toScreen(p); floatText(s.x, s.y, 'Blocked! 🕶️', '#c7b8ff'); continue; }
      if (eye.isClosed() && dEye < 1.3) { this.zap(r, false); const s = toScreen(p); floatText(s.x, s.y, 'Quick rest! 😑', '#ffe36e'); continue; }
      if (r.t >= 1) this.hit(r);
      if (!this.running) return;
    }
    this.rays = this.rays.filter((r) => { if (r.dead) { blast.grp.remove(r.obj); this.pool.push(r.obj); } return !r.dead; });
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
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 2.3, 24, 1, true), beamMat); outer.rotation.x = Math.PI / 2; outer.position.z = 2.2; grp.add(outer);
  // inside: lens focuses the light into a tiny burning point on the macula
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.01, 1.62, 24, 1, true), beamMat); inner.rotation.x = Math.PI / 2; inner.position.set(-0.025, 0, -0.1); grp.add(inner);
  const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a2a, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending }));
  hot.position.set(-0.05, 0, -0.9); hot.scale.setScalar(0.5); hot.renderOrder = 9; grp.add(hot);
  return { grp, sunSpr, sunCore, beamMat, hot };
})();
// what-you-see picture: a FAR layer and a NEAR layer so near/far-sightedness can blur just one
const SW = 400, SH = 260;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const farLayer = document.createElement('canvas'); farLayer.width = SW; farLayer.height = SH;
const nearLayer = document.createElement('canvas'); nearLayer.width = SW; nearLayer.height = SH;
(() => {
  const g = farLayer.getContext('2d'), W = SW, H = SH;
  let grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#5cc8ff'); grd.addColorStop(0.65, '#bfeaff'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  ['#ff2d3d', '#ff9a2e', '#ffd23f', '#22c55e', '#47c6ff', '#8b5cff'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(120, 200, 150 - i * 9, Math.PI, TAU); g.stroke(); });
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(345, 48, 28, 0, TAU); g.fill();
  g.fillStyle = '#fff'; [[250, 40], [60, 55]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 16, 0, TAU); g.arc(x + 18, y - 8, 20, 0, TAU); g.arc(x + 38, y, 16, 0, TAU); g.fill(); });
  g.fillStyle = '#4fd36b'; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(110, 150, 220, 200); g.quadraticCurveTo(320, 160, 400, 190); g.lineTo(400, 260); g.lineTo(0, 260); g.fill();
  g.fillStyle = '#2fb350'; g.fillRect(0, 225, W, 35);
  g.fillStyle = '#fff3d6'; g.fillRect(250, 140, 80, 62); g.fillStyle = '#e11d2e'; g.beginPath(); g.moveTo(240, 142); g.lineTo(290, 102); g.lineTo(340, 142); g.fill();
  g.fillStyle = '#8b5cff'; g.fillRect(280, 170, 20, 32); g.fillStyle = '#47c6ff'; g.fillRect(258, 152, 16, 14); g.fillRect(306, 152, 16, 14);
  // far sign
  g.fillStyle = '#fff'; g.fillRect(150, 112, 80, 30); g.strokeStyle = '#6a3cff'; g.lineWidth = 3; g.strokeRect(150, 112, 80, 30);
  g.fillStyle = '#6a3cff'; g.font = 'bold 18px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PARK', 190, 128);
  g.fillStyle = '#7a4a1e'; g.fillRect(187, 142, 6, 40);
  g.font = '26px ' + EMOJI_FONT; g.fillText('🦋', 210, 70); g.fillText('🌳', 30, 180);
})();
(() => {
  const g = nearLayer.getContext('2d');
  // a book held up close
  g.save(); g.translate(78, 210); g.rotate(-0.08);
  g.fillStyle = '#ff5f6d'; g.fillRect(-62, -42, 124, 84); g.fillStyle = '#fff'; g.fillRect(-56, -36, 112, 72);
  g.fillStyle = '#1d1340'; g.font = 'bold 15px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('I CAN READ', 0, -16); g.font = '11px Fredoka, sans-serif'; g.fillText('the cat sat on', 0, 4); g.fillText('a big red mat', 0, 20);
  g.restore();
  g.font = '50px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🐶', 230, 222); g.fillText('🍎', 360, 228);
})();
const tmpCv = document.createElement('canvas'); tmpCv.width = SW; tmpCv.height = SH; const tctx = tmpCv.getContext('2d');
const smallCv = document.createElement('canvas'); const sctx = smallCv.getContext('2d');
const CAN_FILTER = (() => { try { const c = document.createElement('canvas').getContext('2d'); if (!('filter' in c)) return false; c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; } catch (e) { return false; } })();
function blurDraw(ctx, src, px, dx = 0, dy = 0) {
  if (px < 0.3) { ctx.drawImage(src, dx, dy); return; }
  if (CAN_FILTER) { ctx.filter = `blur(${px.toFixed(1)}px)`; ctx.drawImage(src, dx, dy); ctx.filter = 'none'; return; }
  const f = 1 + px * 1.4; smallCv.width = Math.max(4, Math.round(SW / f)); smallCv.height = Math.max(3, Math.round(SH / f));
  sctx.clearRect(0, 0, smallCv.width, smallCv.height); sctx.drawImage(src, 0, 0, smallCv.width, smallCv.height);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(smallCv, dx, dy, SW, SH);
}
// o: {blur, cloud, spot, tunnel, cb, floaters, farBlur, nearBlur, double, wash}
function drawSight(ctx, o = {}, time = 0) {
  const W = SW, H = SH, cloud = o.cloud || 0, base = (o.blur || 0) * 7 + cloud * 9;
  ctx.clearRect(0, 0, W, H);
  const layer = (c) => {
    blurDraw(c, farLayer, base + (o.farBlur || 0) * 6);
    blurDraw(c, nearLayer, base + (o.nearBlur || 0) * 6);
  };
  layer(ctx);
  if (o.double) { tctx.clearRect(0, 0, W, H); layer(tctx); ctx.globalAlpha = 0.45 * o.double; ctx.drawImage(tmpCv, 10 * o.double, 4 * o.double); ctx.globalAlpha = 1; }
  if (cloud > 0) {
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(255,${Math.round(235 - cloud * 50)},${Math.round(190 - cloud * 120)},${cloud * 0.8})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(255,250,235,${cloud * 0.5})`; ctx.fillRect(0, 0, W, H);
    if (cloud > 0.2) { const grd = ctx.createRadialGradient(345, 48, 10, 345, 48, 60 + cloud * 160); grd.addColorStop(0, `rgba(255,255,230,${cloud * 0.8})`); grd.addColorStop(1, 'rgba(255,255,230,0)'); ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H); }
  }
  if (o.cb) { // red-green color blindness (deuteranopia-style simulation)
    const im = ctx.getImageData(0, 0, W, H), d = im.data, k = o.cb;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const nr = 0.625 * r + 0.375 * g, ng = 0.7 * r + 0.3 * g, nb = 0.3 * g + 0.7 * b;
      d[i] = r + (nr - r) * k; d[i + 1] = g + (ng - g) * k; d[i + 2] = b + (nb - b) * k;
    }
    ctx.putImageData(im, 0, 0);
  }
  if (o.wash) { // watery, wobbly tears
    for (let i = 0; i < 6; i++) {
      const x = (i * 83 + time * 30) % (W + 80) - 40, y = 40 + ((i * 57) % 180) + Math.sin(time * 2 + i) * 10;
      const grd = ctx.createRadialGradient(x, y, 0, x, y, 60); grd.addColorStop(0, `rgba(210,240,255,${0.45 * o.wash})`); grd.addColorStop(1, 'rgba(210,240,255,0)');
      ctx.fillStyle = grd; ctx.fillRect(x - 60, y - 60, 120, 120);
    }
  }
  if (o.tunnel) { const grd = ctx.createRadialGradient(W / 2, H / 2, 40 + (1 - o.tunnel) * 160, W / 2, H / 2, 150 + (1 - o.tunnel) * 160); grd.addColorStop(0, 'rgba(10,8,20,0)'); grd.addColorStop(1, `rgba(10,8,20,${0.97 * o.tunnel})`); ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H); }
  const spot = o.spot || 0;
  if (spot > 0.02) {
    const r = 30 + spot * 70; const grd = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r * 1.4);
    grd.addColorStop(0, `rgba(25,12,8,${Math.min(0.95, spot)})`); grd.addColorStop(0.55, `rgba(40,20,10,${spot * 0.6})`); grd.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
  }
  if (o.floaters) {
    ctx.strokeStyle = `rgba(30,25,40,${0.45 * o.floaters})`; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const cx = 80 + i * 60 + Math.sin(time * 0.6 + i * 2) * 40, cy = 70 + (i % 3) * 50 + Math.cos(time * 0.5 + i) * 30;
      ctx.lineWidth = 3 + (i % 2) * 2; ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let k = 1; k < 6; k++) ctx.lineTo(cx + k * 9, cy + Math.sin(k * 1.4 + i + time) * 8);
      ctx.stroke(); ctx.beginPath(); ctx.arc(cx - 8, cy + 6, 4, 0, TAU); ctx.fill();
    }
  }
}
const visionCv = $('#visionCv'), vctx = visionCv.getContext('2d');
function drawVision(cloud, retina) { drawSight(vctx, { cloud, spot: retina }); }
const HAB = { protect: 0.12, some: 0.5, never: 1 };
modes.time = {
  habit: 'protect', stared: false, playing: false, busy: false, lastFact: '',
  enter() {
    eye.lids.visible = false; tm.grp.visible = true; clipPlane.constant = 0;
    tm.sunSpr.visible = false; tm.sunCore.visible = false; tm.beamMat.opacity = 0; tm.hot.material.opacity = 0;
    dna.attach($('#tmDnaBox'));
    this.stared = false; this.playing = false; this.busy = false; this.lastFact = ''; this.visited = new Set(); this.game = null; this.ageF = undefined; $('#sunPop').classList.remove('show');
    $('#age').value = 7; this.setHabit('protect', true);
    camera.position.set(2.7, 0.9, 1.9); controls.target.set(0, 0, -0.1); camera.lookAt(controls.target);
    controls.enabled = true;
    this.recalc();
  },
  exit() { tm.grp.visible = false; this.playing = false; $('#sunPop').classList.remove('show'); },
  setHabit(h, silent) {
    this.habit = h; this.stareFresh = false; if (!silent) { this.playing = false; $('#playTime').textContent = '▶ Play the years'; $('#sunPop').classList.remove('show'); if (this.game) this.game.pop = 0; } $$('#habit button').forEach((b) => b.classList.toggle('on', b.dataset.h === h));
    if (!silent) { sfx.click(); this.recalc(true); }
  },
  habitF() {
    if (this.habit !== 'game') return HAB[this.habit];
    const g = this.game, n = g.hit + g.miss; return n ? (g.hit * 0.12 + g.miss * 1) / n : 0.12;
  },
  calc() {
    const age = +$('#age').value, f = this.habitF();
    const dose = Math.max(0, age - 5) * f;
    // getting older is the MAIN cause of a cloudy lens; extra sun makes it come sooner
    const aging = smooth(45, 85, age) * 0.55;
    const cloud = clamp(aging + (1 - Math.exp(-dose / 45)) * 0.22);
    const dnaDmg = clamp(1 - Math.exp(-dose / 22));
    const breaks = Math.round(dnaDmg * 10);
    const retina = this.stared ? 0.85 : 0; // the retina burn comes only from staring at the sun
    return { age, cloud, breaks, retina, f };
  },
  fact(s) {
    if (this.stared && this.stareFresh) return '🔍 Lens = magnifying glass → retina spot hurt! 🚫☀️ <b>Pretend only. Real eyes can get hurt!</b>';
    if (s.cloud > 0.62) return '☁️ Cloudy lens = <b>cataract</b>. Doctors can swap in a new clear lens! 👩‍⚕️';
    if (s.breaks >= 6) return '🧬 UV makes DNA bits <b>stick together</b>. Repair helpers 🛠️ can’t keep up!';
    if (s.age >= 60 && s.f < 0.2) return '👵 Old lenses get a bit cloudy anyway. Sun-safe eyes stay clearer for longer! 😎';
    if (s.cloud > 0.28) return '🔬 Lens proteins start to clump. The world looks foggy…';
    if (s.f < 0.2 && s.age > 30) return '😎 Sunglasses + hat = neat proteins and happy DNA!';
    if (this.stared) return '🎬 The sun spot on the retina stays. Never stare at the sun!';
    if (this.playing) return '☀️ Tap 🕶️ every time it gets SUNNY!';
    return '✨ Young eye: clear lens, happy DNA! Press ▶ Play!';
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
    if (s.age >= 80 && this.habit !== 'game' && !this.visited.has(this.habit)) { this.visited.add(this.habit); if (this.visited.size >= 2) award('time', 3); }
  },
  play() {
    if (this.busy) return;
    if (this.playing) { this.playing = false; $('#playTime').textContent = '▶ Play the years'; return; }
    if (+$('#age').value >= 80 || this.habit !== 'game') { $('#age').value = 7; this.stared = false; this.game = { hit: 0, miss: 0, next: 7 + rand(3, 5), pop: 0 }; }
    this.habit = 'game'; $$('#habit button').forEach((b) => b.classList.remove('on'));
    this.playing = true; this.lastTick = +$('#age').value; this.ageF = +$('#age').value; $('#playTime').textContent = '⏸ Pause';
    sfx.whoosh();
  },
  stare() {
    if (this.busy) return; this.busy = true; this.playing = false; $('#playTime').textContent = '▶ Play the years';
    controls.enabled = false;
    camTo([3.3, 0.7, 0.2], [0, 0, -0.15], 1.0); $('#sunPop').classList.remove('show'); if (this.game) this.game.pop = 0;
    tm.sunSpr.visible = true; tm.sunCore.visible = true;
    mascot.say('Pretend only! Watch the light… 😮', { force: true });
    tween(1.0, (k) => { tm.sunSpr.scale.setScalar(1.6 * k); tm.sunCore.scale.setScalar(Math.max(0.01, k)); });
    setTimeout(() => {
      sfx.sizzle();
      tween(2.2, (k) => {
        tm.beamMat.opacity = Math.min(0.55, k * 1.2);
        tm.hot.material.opacity = clamp(k * 1.6); tm.hot.scale.setScalar(0.3 + Math.sin(k * 40) * 0.05 + k * 0.3);
        eye.burn = smooth(0.3, 1, k);
        if (Math.random() < 0.3) burst(new THREE.Vector3(-0.05, rand(-0.05, 0.05), -0.88), 0xff7a2a, 2, 0.8, 0.1);
      }, () => {
        this.stared = true; this.stareFresh = true; this.recalc(true);
        tween(0.8, (k) => { tm.beamMat.opacity = 0.55 * (1 - k); tm.hot.material.opacity = 1 - k; tm.sunSpr.scale.setScalar(1.6 * (1 - k) + 0.001); tm.sunCore.scale.setScalar(Math.max(0.01, 1 - k)); },
          () => { tm.sunSpr.visible = false; tm.sunCore.visible = false; this.busy = false; controls.enabled = true; camTo([2.7, 0.9, 1.9], [0, 0, -0.1], 1.2); });
        toast('⚠️ Never stare at the sun!');
      });
    }, 1100);
  },
  reset() { if (this.busy) return; sfx.click(); this.stared = false; this.playing = false; this.game = null; this.ageF = undefined; $('#sunPop').classList.remove('show'); if (this.habit === 'game') this.setHabit('protect', true); $('#playTime').textContent = '▶ Play the years'; $('#age').value = 7; this.recalc(true); },
  sunTap() {
    const g = this.game; if (!g || !g.pop) return;
    g.pop = 0; g.hit++; $('#sunPop').classList.remove('show'); sfx.star(); haptic(15);
    const r = $('#sunPop').getBoundingClientRect(); floatText(r.left + r.width / 2, r.top, pick(['Protected! 😎', 'Nice! 🕶️', 'UV blocked! 🛡️']), '#5ff7c4');
    this.recalc(false);
  },
  sunMiss() {
    const g = this.game; g.pop = 0; g.miss++; $('#sunPop').classList.remove('show'); sfx.hurt(); haptic([30, 20, 30]);
    bodyFlash('flash', 420); const r = $('#sunPop').getBoundingClientRect(); floatText(r.left + r.width / 2, r.top, 'Too slow! ☀️😣', '#ff8fa8');
    this.recalc(false);
  },
  finishGame() {
    const g = this.game, n = g.hit + g.miss, ratio = n ? g.hit / n : 1;
    const st = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    sfx.win(); this.lastFact = ''; this.recalc(true);
    if (st === 3) { award('time', 3, `😎 ${g.hit}/${n} sunny days protected!`); mascot.cheer('bigwin'); }
    else { addStars(st); mascot.say(`${g.hit}/${n} sunny days safe! Try for all of them, ${playerName()}! 🕶️`, { force: true }); }
  },
  update(dt, time) {
    if (this.playing && this.game && this.game.pop) {
      this.game.pop -= dt; $('#sunPop').style.setProperty('--t', clamp(this.game.pop / 1.8));
      if (this.game.pop <= 0) this.sunMiss();
    } else if (this.playing) {
      const el = $('#age'); let a = (this.ageF ?? +el.value) + dt * 6; this.ageF = a;
      if (this.game && a >= this.game.next && a < 78) {
        this.game.next = a + rand(4, 7); this.game.pop = 1.8; sfx.power();
        const sp = $('#sunPop'); sp.classList.remove('show'); void sp.offsetWidth; sp.classList.add('show'); mascot.hide();
      }
      if (a >= 80) { a = 80; this.playing = false; $('#playTime').textContent = '▶ Play the years'; el.value = 80; if (this.game && this.habit === 'game') this.finishGame(); else sfx.win(); }
      el.value = a;
      if (Math.floor(a / 5) !== Math.floor(this.lastTick / 5)) { sfx.tick(); const r = el.getBoundingClientRect(); floatText(r.left + ((a - 7) / 73) * r.width, r.top - 10, '🎂', '#fff'); }
      this.lastTick = a; this.recalc(false);
      if (!this.playing && !this.game) { this.lastFact = ''; this.recalc(true); }
    }
    tm.sunCore.rotation.y += dt;
  },
};

// ---------------------------------------------------------------- EYE CLINIC (conditions & injuries)
const BOTH_EYES = new Set(['pink', 'allergy', 'dry', 'cataract']);
const SKINS = [0xf6cfae, 0xe8b48c, 0xc98d62, 0x9c6644, 0x6e4530, 0xffdcc4];
const HAIRS = [0x3a2416, 0x1c1410, 0xc98a3a, 0xf2d27a, 0xb5482a, 0x5a3a8a, 0x2f6fd6];
const clinicFace = (() => {
  const grp = new THREE.Group(); grp.visible = false; world.add(grp);
  const skin = new THREE.MeshPhysicalMaterial({ color: SKINS[0], roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0xffd6d6) });
  const head = new THREE.Mesh(new THREE.SphereGeometry(3, 64, 48), skin); head.scale.set(1.05, 1.1, 0.55); head.position.set(0, -0.4, -1.35); grp.add(head);
  const hairMat = new THREE.MeshPhysicalMaterial({ color: HAIRS[0], roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffffff) });
  const hair = new THREE.Mesh(new THREE.SphereGeometry(3.12, 64, 32, 0, TAU, 0, 1.05), hairMat); hair.scale.set(1.06, 1.12, 0.6); hair.position.set(0, -0.35, -1.38); hair.rotation.x = -0.18; grp.add(hair);
  for (const sx of [-1, 1]) { const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), hairMat); tuft.position.set(sx * 0.7, 2.55, -0.25); tuft.scale.set(1.4, 0.7, 0.8); grp.add(tuft); }
  const browMat = new THREE.MeshStandardMaterial({ color: HAIRS[0], roughness: 0.7 });
  const brows = [-1, 1].map((sx) => {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.55, 0, 0), new THREE.Vector3(0, 0.22, 0.1), new THREE.Vector3(0.55, 0, 0));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.08, 8), browMat); m.position.set(sx * 1.15, 1.32, 0.55); grp.add(m); return m;
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), skin); nose.position.set(0, -0.85, 0.55); nose.scale.set(1, 0.85, 1); grp.add(nose);
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x9a2a3a, roughness: 0.5 });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 12, 32, Math.PI), mouthMat); mouth.position.set(0, -1.45, 0.44); grp.add(mouth);
  const cheekMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a9a, transparent: true, opacity: 0.45, depthWrite: false });
  for (const sx of [-1, 1]) { const c = new THREE.Sprite(cheekMat); c.position.set(sx * 1.65, -0.95, 0.4); c.scale.setScalar(1.1); grp.add(c); }
  const bruise = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x6a3a9a, transparent: true, opacity: 0, depthWrite: false })); bruise.position.set(-1.15, 0.05, 0.3); bruise.scale.set(3.0, 2.6, 1); grp.add(bruise);
  const eyes = [makeEye(), makeEye()];
  eyes.forEach((e, i) => { e.root.position.set(i === 0 ? -1.15 : 1.15, 0.12, 0); e.root.scale.setScalar(0.82); e.turnDir = i === 0 ? 1 : -1; grp.add(e.root); });
  return { grp, eyes, skin, hairMat, browMat, mouth, bruise, brows, nose };
})();
function setPatientLook() {
  clinicFace.skin.color.set(pick(SKINS));
  const h = pick(HAIRS); clinicFace.hairMat.color.set(h); clinicFace.browMat.color.set(h === 0xf2d27a ? 0xa8742a : h);
}
const clVision = $('#clVision'), clvctx = clVision.getContext('2d');
modes.clinic = {
  tab: 'lab', cond: null, group: 'sick', vis: {}, visT: {}, happy: 0,
  enter() {
    clinicFace.grp.visible = true; eye.root.visible = false;
    camera.position.set(0, 0.05, 7); controls.target.set(0, 0.05, 0); camera.lookAt(controls.target);
    this.fit(); this.happy = 1; this.vis = {}; this.visT = {};
    setPatientLook(); clinicFace.grp.position.set(0, 0, 0); clinicFace.grp.scale.setScalar(1);
    clinicFace.eyes.forEach((e) => { e.clearFx(true); e.cloud = 0; e.lookTarget = null; });
    this.setTab(this.tab, true);
    this.renderGroups();
  },
  exit() { clinicFace.grp.visible = false; eye.root.visible = true; document.body.classList.remove('doc-on'); },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max((MOBILE ? 4.6 : 5.6) / (2 * tf), (MOBILE ? 5.2 : 6.0) / (2 * tf * aspect));
    camera.position.set(0, -0.1, dist); controls.target.set(0, -0.15, 0); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  setTab(t, silent) {
    this.tab = t; document.body.classList.toggle('doc-on', t === 'doc'); if (t !== 'doc') $('#clVisionBox').style.top = ''; $$('#clTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    $('#clLab').style.display = t === 'lab' ? '' : 'none'; $('#clDoc').style.display = t === 'doc' ? '' : 'none';
    if (!silent) sfx.click();
    if (t === 'lab') { this.show(this.cond || CONDITIONS[0], true); if (!silent) mascot.say(`Tap a button to see what happens to the eye!`); }
    else { this.startDoctor(); if (!silent) { mascot.say(`Find what’s wrong, Doctor ${playerName()}! 🩺`, { force: true, speak: !MOBILE }); if (MOBILE) toast(`🩺 Find what’s wrong, Doctor ${playerName()}!`, 1600); } }
  },
  renderGroups() {
    $('#clGroups').innerHTML = GROUPS.map((g) => `<button data-g="${g.id}" class="${g.id === this.group ? 'on' : ''}">${g.e} ${g.name}</button>`).join('');
    $$('#clGroups button').forEach((b) => (b.onclick = () => { this.group = b.dataset.g; sfx.click(); this.renderGroups(); this.show(CONDITIONS.find((c) => c.group === this.group)); }));
    this.renderChips();
  },
  renderChips() {
    $('#clChips').innerHTML = CONDITIONS.filter((c) => c.group === this.group).map((c) => `<button data-c="${c.id}" class="${this.cond && this.cond.id === c.id ? 'on' : ''}"><i>${c.e}</i>${c.name}</button>`).join('');
    $$('#clChips button').forEach((b) => (b.onclick = () => { this.show(CONDITIONS.find((c) => c.id === b.dataset.c)); }));
  },
  applyCond(c) {
    const [a, b] = clinicFace.eyes;
    a.setFx(c ? c.fx : {}); b.setFx(c && BOTH_EYES.has(c.id) ? c.fx : {});
    a.cloud = c && c.fx.cloud ? c.fx.cloud : 0; b.cloud = c && BOTH_EYES.has(c.id) && c.fx.cloud ? c.fx.cloud : 0;
    this.visT = Object.assign({}, c ? c.vis : {});
    this.happy = c ? 0 : 1;
  },
  show(c, silent) {
    if (!c) return;
    if (c.group !== this.group) { this.group = c.group; this.renderGroups(); }
    this.cond = c; this.applyCond(c); this.renderChips();
    $('#clE').textContent = c.e; $('#clName').textContent = c.name; $('#clSci').textContent = c.sci; $('#clWhat').textContent = c.what;
    this.openInfo('help', true);
    const card = $('#clCard'); card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    if (!silent) { sfx.pop(); speak(c.name + '. ' + c.what); this.seen = (this.seen || new Set()).add(c.id); if (this.seen.size === 6) award('clinic', 3); }
  },
  openInfo(k, silent) {
    const c = this.cond; if (!c) return;
    $$('#clInfoTabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    let html = '';
    if (k === 'feel') html = `<div class="cl-feel">😣 ${c.feel}</div>`;
    if (k === 'help') html = c.help.map((h) => `<div class="cl-help">${h}</div>`).join('');
    if (k === 'doctor') html = `<div class="cl-doc">🚨 ${c.doctor}<br><b>Always tell a grown-up!</b></div>`;
    $('#clMore').innerHTML = html;
    if (!silent) { sfx.click(); speak(k === 'feel' ? 'It feels ' + c.feel : k === 'help' ? c.help.join('. ') : c.doctor + '. Always tell a grown-up!'); }
  },
  // ----- Be the Doctor game
  startDoctor() {
    const pool = shuffle(CONDITIONS.filter((c) => c.id !== 'colorblind' || true));
    this.doc = { list: pool.slice(0, 5), i: 0, streak: 0, score: 0, stage: 0 };
    $('#docEnd').classList.remove('show');
    this.nextPatient(true);
  },
  nextPatient(first) {
    const d = this.doc; if (d.i >= d.list.length) return this.endDoctor();
    const c = d.list[d.i]; d.cur = c; d.stage = 0; d.tries = 0;
    $('#docN').textContent = d.i + 1; $('#docStreak').textContent = d.streak;
    // patient walks in from the side
    setPatientLook(); this.applyCond(null); this.happy = 0;
    const g = clinicFace.grp; g.position.x = 9;
    tween(0.7, (k) => { g.position.x = 9 * (1 - k); g.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.3; }, () => { this.applyCond(c); this.happy = 0; }, easeInOut);
    if (!first) sfx.whoosh();
    const sightOnly = !Object.keys(c.fx).length;
    const say = sightOnly ? `“Doctor! ${c.feel}!” 👀 Look at what I see!` : `“Doctor! ${c.feel}!” 😢`;
    $('#docSay').textContent = say; speak(say.replace(/[“”]/g, ''));
    $('#clVisionBox').classList.toggle('hint', sightOnly);
    this.askDiagnosis();
  },
  placeVision() {
    const v = $('#clVisionBox'); if (MOBILE || this.tab !== 'doc' || innerWidth / innerHeight < 1.25) { v.style.top = ''; return; }
    requestAnimationFrame(() => { const r = $('#clDoc').getBoundingClientRect(); v.style.top = Math.min(innerHeight - v.offsetHeight - 16, r.bottom + 16) + 'px'; });
  },
  askDiagnosis() {
    const d = this.doc, c = d.cur;
    const ALIKE = [['black', 'hit', 'redspot'], ['pink', 'allergy', 'dry'], ['scratch', 'dust'], ['myopia', 'hyperopia', 'astig'], ['cataract', 'amd', 'glaucoma', 'myopia', 'hyperopia']];
    const near = new Set(ALIKE.filter((g) => g.includes(c.id)).flat());
    const red = (k) => Math.max(k.fx.pink || 0, k.fx.veins || 0, k.fx.patch || 0), wet = (k) => k.fx.tears || 0;
    const looksSame = (x) => (red(c) > 0.3 && red(x) > 0.3) || (wet(c) > 0.5 && wet(x) > 0.5) || (c.fx.swell > 0.4 && x.fx.swell > 0.4);
    const pool = shuffle(CONDITIONS.filter((x) => x.id !== c.id && x.group !== c.group && !near.has(x.id) && !looksSame(x)));
    const wrong = []; for (const x of pool) { if (wrong.length < 2 && !wrong.some((w) => w.group === x.group)) wrong.push(x); }
    $('#docQ').textContent = '🔍 What is it?';
    $('#docOpts').innerHTML = shuffle([c, ...wrong]).map((x) => `<button class="btn" data-c="${x.id}"><i>${x.e}</i>${x.name}</button>`).join('');
    $$('#docOpts .btn').forEach((b) => (b.onclick = () => this.pickDiagnosis(b)));
    this.placeVision();
  },
  pickDiagnosis(b) {
    const d = this.doc;
    if (b.dataset.c === d.cur.id) {
      b.classList.add('right'); sfx.star(); haptic(20); d.score += d.tries ? 1 : 2;
      const r = b.getBoundingClientRect(); confetti(30, r.left + r.width / 2, r.top);
      mascot.cheer('diagnose');
      setTimeout(() => this.askTreatment(), 650);
    } else { b.classList.add('wrong'); b.disabled = true; d.tries++; sfx.wrong(); haptic([30, 40, 30]); mascot.say(pick(['Hmm, look again! 🔍', 'Not that one. Peek at the eye! 👀', 'So close! Try another! 💪'])); }
  },
  askTreatment() {
    const d = this.doc, c = d.cur; d.stage = 1; d.tries = 0;
    const myths = shuffle(FIRST_AID.flatMap((f) => f.bad.map(([e, t]) => e + ' ' + t))).slice(0, 2);
    $('#docQ').textContent = '💊 How do we help?';
    $('#docOpts').innerHTML = shuffle([[c.help[0], 1], ...myths.map((m) => [m, 0])]).map(([t, ok]) => `<button class="btn wide" data-ok="${ok}">${t}</button>`).join('');
    $$('#docOpts .btn').forEach((b) => (b.onclick = () => this.pickTreatment(b)));
    speak('How do we help?');
  },
  pickTreatment(b) {
    const d = this.doc;
    if (b.dataset.ok === '1') {
      b.classList.add('right'); d.score += d.tries ? 1 : 2; d.streak++; sfx.win(); haptic(30);
      $$('#docOpts .btn').forEach((x) => (x.disabled = true));
      // heal!
      this.applyCond(null); this.happy = 1;
      clinicFace.eyes.forEach((e) => burst(e.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, 1)), 0x9fffd4, 20, 2.2, 0.25));
      const r = b.getBoundingClientRect(); confetti(70, r.left + r.width / 2, r.top);
      $('#docSay').textContent = `“Thank you, Doctor ${playerName()}! 🥰”`;
      $('#docStreak').textContent = d.streak;
      if (d.cur.doctor) setTimeout(() => toast('🚨 ' + d.cur.doctor.split(':')[0]), 300);
      mascot.cheer('heal');
      setTimeout(() => { d.i++; this.nextPatient(); }, 2300);
    } else { b.classList.add('wrong'); b.disabled = true; d.tries++; d.streak = 0; $('#docStreak').textContent = 0; sfx.wrong(); haptic([30, 40, 30]); mascot.say('Uh-oh, that won’t help! Try again! 🙃'); }
  },
  endDoctor() {
    const d = this.doc; const st = d.score >= 18 ? 3 : d.score >= 12 ? 2 : 1;
    $('#docEndStars').innerHTML = [0, 1, 2].map((i) => `<span>${i < st ? '⭐' : '☆'}</span>`).join('');
    $('#docEnd').classList.add('show'); sfx.win();
    award('doctor', st);
    mascot.cheer('bigwin');
  },
  tap(x, y) {
    raycaster.setFromCamera(toNDC(x, y), camera);
    for (const e of clinicFace.eyes) if (raycaster.intersectObject(e.root, true).length) { e.blink(); sfx.boing(); return; }
  },
  update(dt, time) {
    const f = clinicFace;
    f.eyes.forEach((e) => { e.update(dt, time); });
    // eyes look at the camera / pointer
    const tgt = this.look || camera.position;
    f.eyes.forEach((e) => { e.lookTarget = tgt; });
    if (Math.random() < dt * 0.35) { f.eyes.forEach((e) => e.blink()); }
    f.bruise.material.opacity = f.eyes[0].fx.bruise * 0.75;
    this.happyS = lerp(this.happyS || 0, this.happy, 1 - Math.exp(-dt * 5));
    f.mouth.rotation.z = lerp(0, Math.PI, this.happyS); f.mouth.position.y = -1.45 + (this.happyS - 0.5) * 0.15;
    f.brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (1 - this.happyS) * 0.25; });
    // vision preview
    let changed = false;
    const keys = new Set([...Object.keys(this.vis), ...Object.keys(this.visT)]);
    for (const k of keys) { const v = lerp(this.vis[k] || 0, this.visT[k] || 0, 1 - Math.exp(-dt * 4)); if (Math.abs(v - (this.vis[k] || 0)) > 0.002) changed = true; this.vis[k] = v; }
    if (changed || this.vis.floaters > 0.01 || this.vis.wash > 0.01 || !this.drawn) { drawSight(clvctx, this.vis, time); this.drawn = true; }
  },
  pointer(x, y) {
    if (MOBILE) return;
    const n = toNDC(x, y); this.look = new THREE.Vector3(n.x * 4, n.y * 3, 6);
  },
};

// ---------------------------------------------------------------- PRIZES: prize box, level-ups, sticker book, Ivy's wardrobe
save.stickers = save.stickers || {}; save.look = save.look || { iris: 'blue', hat: 'none' };
document.body.appendChild($('#prizeBox')); document.body.appendChild($('#levelUp'));
const prizeBox = (() => {
  let taps = 0, busy = false, queue = 0;
  const ov = $('#prizeBox'), box = $('#pbBox'), res = $('#pbResult');
  const gameBusy = () => (modeName === 'blaster' && modes.blaster.running) || (modeName === 'time' && modes.time.playing) || (modeName === 'trip' && modes.trip.chal);
  function open() {
    if (window.__qa && window.__qa.noPrize) return;
    if (gameBusy()) { setTimeout(open, 1500); return; } // never interrupt a running game
    if (busy) { queue++; return; }
    busy = true; taps = 0; ov.classList.add('show'); document.body.classList.add('prize-open'); res.classList.remove('show'); box.className = 'pb-box';
    $('#pbHint').textContent = 'Tap the box 3 times! 👆'; sfx.power(); haptic(30);
    mascot.say(`A prize box for ${playerName()}! Tap it! 🎁`, { force: true });
  }
  function tapBox() {
    if (!busy || res.classList.contains('show')) return;
    taps++; audio(); haptic(15 * taps);
    box.classList.remove('wig'); void box.offsetWidth; box.classList.add('wig', 'lv' + taps);
    tone(400 + taps * 220, 0.12, 'triangle', 0.14, 800 + taps * 300);
    const r = box.getBoundingClientRect(); confetti((MOBILE ? 4 : 3) * taps, r.left + r.width / 2, r.top + r.height / 2);
    $('#pbHint').textContent = taps === 1 ? 'Again! 💥' : 'One more!! 🤩';
    if (taps >= 3) reveal();
  }
  function reveal() {
    const owned = save.stickers;
    const roll = Math.random(); const rar = roll < 0.12 ? 3 : roll < 0.4 ? 2 : 1;
    let pool = STICKERS.filter((x) => !owned[x.id] && x.r === rar);
    if (!pool.length) pool = STICKERS.filter((x) => !owned[x.id]);
    const st = pool.length ? pick(pool) : null;
    box.classList.add('burst'); sfx.win(); confetti(MOBILE ? 30 : 20); $('#pbHint').textContent = '';
    if (st) { owned[st.id] = 1; persist(); }
    else addStars(5);
    const rn = st ? ['', 'Cool!', 'RARE!', 'SUPER RARE!!'][st.r] : 'BONUS!';
    $('#pbE').textContent = st ? st.e : '⭐'; $('#pbName').textContent = st ? st.n : '+5 bonus stars';
    $('#pbRare').textContent = rn; $('#pbRare').className = 'rar r' + (st ? st.r : 3);
    $('#pbFact').textContent = st && STICKER_FACTS[st.id] ? STICKER_FACTS[st.id] : 'You collected every sticker! WOW!';
    setTimeout(() => { res.classList.add('show'); speak((st ? `${rn} You got ${st.n}! ` : '') + $('#pbFact').textContent); }, 380);
  }
  function close() { ov.classList.remove('show'); document.body.classList.remove('prize-open'); busy = false; sfx.click(); if (queue > 0) { queue--; setTimeout(open, 400); } }
  box.addEventListener('pointerdown', tapBox);
  $('#pbOk').onclick = close;
  return { open };
})();
function levelUp(lv) {
  sfx.win(); confetti(260); haptic([30, 50, 30, 50, 80]);
  const unlocks = [...IRIS_COLORS.filter((c) => c.lvl === lv).map((c) => '👁️ ' + c.n), ...HATS.filter((h) => h.lvl === lv).map((h) => h.e + ' ' + h.n)];
  const b = $('#levelUp'); $('#luNum').textContent = lv; $('#luUnlock').textContent = unlocks.length ? 'Unlocked: ' + unlocks.join(' + ') : 'Keep going!';
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 3200);
  mascot.say(`LEVEL ${lv}! ${playerName()}, you’re leveling up! 🚀`, { force: true });
}
// hats for Ivy
const hats = (() => {
  const g = {};
  const stripe = canvasTex(128, 128, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ff5fa2' : '#ffd23f'; c.fillRect(0, i * 16, 128, 16); } c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(rand(0, 128), rand(0, 128), 4, 0, TAU); c.fill(); } });
  const party = new THREE.Group(); const pc = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 32), new THREE.MeshPhysicalMaterial({ map: stripe, roughness: 0.4, clearcoat: 0.6 })); pc.position.y = 0.55; party.add(pc);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshStandardMaterial({ color: 0x47c6ff })); pom.position.y = 1.12; party.add(pom); party.rotation.z = -0.25; g.party = party;
  const cap = new THREE.Group(); const capMat = new THREE.MeshPhysicalMaterial({ color: 0xff4f6d, roughness: 0.5, sheen: 1 });
  cap.add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 16, 0, TAU, 0, Math.PI / 2), capMat));
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32, 1, false, -Math.PI / 2, Math.PI), capMat); brim.position.z = 0.35; brim.scale.set(1, 1, 1.4); cap.add(brim); g.cap = cap;
  const crown = new THREE.Group(); const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc72e, metalness: 0.8, roughness: 0.2, clearcoat: 1 });
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.32, 32, 1, true), gold));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 8), gold); sp.position.set(Math.cos(a) * 0.52, 0.3, Math.sin(a) * 0.52); crown.add(sp); const gem = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshPhysicalMaterial({ color: [0xff3d6e, 0x3dc8ff, 0x5dff9e][i % 3], roughness: 0, clearcoat: 1 })); gem.position.set(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56); crown.add(gem); }
  crown.position.y = 0.1; g.crown = crown;
  const wiz = new THREE.Group(); const wm = new THREE.MeshPhysicalMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#4b2bbf'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ffe36e'; c.font = '22px serif'; for (let i = 0; i < 9; i++) c.fillText('★', rand(0, 110), rand(20, 128)); }), roughness: 0.5 });
  const wc = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 32), wm); wc.position.y = 0.75; wc.rotation.z = 0.15; wiz.add(wc);
  const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.05, 40), wm); wiz.add(wb); g.wizard = wiz;
  const holder = new THREE.Group(); holder.position.set(0, 0.92, -0.05); eye.root.add(holder);
  for (const k in g) { g[k].visible = false; holder.add(g[k]); }
  function set(id) { for (const k in g) g[k].visible = k === id; }
  return { set, holder };
})();
function applyLook() {
  const ic = IRIS_COLORS.find((c) => c.id === save.look.iris) || IRIS_COLORS[0];
  if (eye.mats.iris.userData.lookId !== ic.id) {
    if (eye.mats.iris.map !== irisTex) eye.mats.iris.map.dispose();
    eye.mats.iris.map = ic.id === 'blue' ? irisTex : makeIrisTex(ic.stops, ic.stars); eye.mats.iris.needsUpdate = true; eye.mats.iris.userData.lookId = ic.id;
  }
  hats.set(save.look.hat);
}
modes.prizes = {
  enter() {
    camera.position.set(0, 0.3, 4.8); controls.target.set(0, 0.2, 0); camera.lookAt(controls.target);
    this.render();
  },
  render() {
    const lv = levelOf(save.stars);
    $('#stickerCount').textContent = `${Object.keys(save.stickers).length}/${STICKERS.length}`;
    $('#stickerGrid').innerHTML = STICKERS.map((st) => save.stickers[st.id] ? `<button class="sticker r${st.r}" data-s="${st.id}"><i>${st.e}</i><span>${st.n}</span></button>` : `<div class="sticker locked"><i>❓</i></div>`).join('');
    $$('#stickerGrid .sticker[data-s]').forEach((b) => (b.onclick = () => { const st = STICKERS.find((x) => x.id === b.dataset.s); sfx.pop(); mascot.say(STICKER_FACTS[st.id] || `${st.n}! Nice sticker, ${playerName()}!`, { force: true }); }));
    $('#irisRow').innerHTML = IRIS_COLORS.map((c) => `<button class="swatch ${save.look.iris === c.id ? 'on' : ''} ${lv < c.lvl ? 'lock' : ''}" data-i="${c.id}" style="background:radial-gradient(circle,#000 22%,${c.stops[1]} 24%,${c.stops[2]} 55%,${c.stops[4]} 100%)" title="${c.n}">${lv < c.lvl ? `<b>🔒${c.lvl}</b>` : ''}</button>`).join('');
    $('#hatRow').innerHTML = HATS.map((h) => `<button class="hatb ${save.look.hat === h.id ? 'on' : ''} ${lv < h.lvl ? 'lock' : ''}" data-h="${h.id}">${h.e}${lv < h.lvl ? `<b>🔒${h.lvl}</b>` : ''}</button>`).join('');
    $$('#irisRow .swatch').forEach((b) => (b.onclick = () => this.pickIris(b.dataset.i)));
    $$('#hatRow .hatb').forEach((b) => (b.onclick = () => this.pickHat(b.dataset.h)));
  },
  pickIris(id) {
    const c = IRIS_COLORS.find((x) => x.id === id);
    if (levelOf(save.stars) < c.lvl) { sfx.wrong(); mascot.say(`Reach level ${c.lvl} to unlock ${c.n}! 🔒`, { force: true }); return; }
    save.look.iris = id; persist(); applyLook(); sfx.power(); eye.blink(); burst(new THREE.Vector3(0, 0, 1.2), 0xffffff, 20, 2, 0.2); this.render();
    mascot.say(pick([`Ooh, ${c.n}! So pretty! 😍`, `Ivy LOVES it, ${playerName()}! 💖`]), { force: true });
  },
  pickHat(id) {
    const h = HATS.find((x) => x.id === id);
    if (levelOf(save.stars) < h.lvl) { sfx.wrong(); mascot.say(`Reach level ${h.lvl} to unlock the ${h.n}! 🔒`, { force: true }); return; }
    save.look.hat = id; persist(); applyLook(); sfx.boing(); this.render(); if (MOBILE) mascot.hide(); else if (id !== 'none') mascot.say(pick(['Looking cool, Ivy! 😎', 'Ooh, fancy hat! 🎩', 'Ivy loves it! 💖']), { force: true });
    tween(0.5, (k) => hats.holder.scale.setScalar(0.4 + easeOutBack(k) * 0.6));
  },
  update(dt, time) {
    eye.root.rotation.y = Math.sin(time * 0.6) * 0.35; eye.root.position.y = Math.sin(time * 1.5) * 0.06;
    eye.lookTarget = _rlook.set(Math.sin(time * 0.8) * 1.2, 0.3, 3);
    if (Math.random() < dt * 0.3) eye.blink();
  },
};

// ---------------------------------------------------------------- FIRST AID HERO
const AID_FX = { '🌪️': { speck: 1, tears: 1, pink: 0.3, squint: 0.3 }, '⚽': { bruise: 1, swell: 0.7 }, '🧴': { pink: 0.5, tears: 1, squint: 0.5 }, '🔴': { stye: 1 },
  '🌸': { puffy: 1, pink: 0.5, tears: 0.8, swell: 0.4 }, '🎮': { squint: 0.4, pink: 0.25 }, '🩷': { pink: 0.7, veins: 0.45, tears: 0.4 }, '🚨': { tears: 0.6, squint: 0.4 }, '🏖️': { squint: 0.5 }, '✨': {} };
const _look = new THREE.Vector3();
modes.aid = {
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(4.6, 3.4 / (2 * tf * Math.min(1, aspect)), 3.2 / (2 * tf));
    camera.position.set(0, 0.15, d); controls.target.set(0, 0.1, 0); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  enter() {
    this.fit();
    this.qs = shuffle(FIRST_AID).slice(0, 6); this.i = 0; this.score = 0; this.streak = 0; this.timer = 0;
    $('#aidEnd').classList.remove('show'); this.show();
  },
  show() {
    const q = this.qs[this.i];
    $('#aidNum').textContent = `${this.i + 1}/${this.qs.length}`; $('#aidStreak').textContent = this.streak;
    $('#aidE').textContent = q.e; $('#aidS').textContent = q.s; $('#aidWhy').classList.remove('show'); $('#aidStamp').className = 'aid-stamp';
    const opts = shuffle([[...q.good, 1], ...q.bad.map((b) => [...b, 0])]);
    $('#aidOpts').innerHTML = opts.map(([e, t, ok], i) => `<button class="btn" data-ok="${ok}"><i>${e}</i><span>${t}</span>${MOBILE ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('');
    $$('#aidOpts .btn').forEach((b) => (b.onclick = () => this.answer(b)));
    eye.setFx(AID_FX[q.e] || {}); eye.pupilTarget = 0.135;
    this.timer = 1; this.locked = false;
    const c = $('#aidCard'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    speak(q.s);
  },
  answer(b) {
    if (this.locked) return; this.locked = true;
    const q = this.qs[this.i], ok = b.dataset.ok === '1';
    $$('#aidOpts .btn').forEach((x) => { x.disabled = true; if (x.dataset.ok === '1') x.classList.add('right'); });
    if (ok) {
      const bonus = this.timer > 0.5 ? 2 : 1; this.score += 1 + bonus; this.streak++;
      sfx.win(); haptic(25); eye.clearFx(); eye.pupilTarget = 0.2; eye.blink();
      const r = b.getBoundingClientRect(); confetti(60, r.left + r.width / 2, r.top); floatText(r.left + r.width / 2, r.top, bonus > 1 ? '⚡ FAST! +3' : '+2', '#ffe36e');
      $('#aidStamp').className = 'aid-stamp ok show'; $('#aidStamp').textContent = 'SAFE! ✅';
      if (this.streak >= 2) mascot.cheer(this.streak >= 4 ? 'bigwin' : 'praise');
    } else {
      b.classList.add('wrong'); this.streak = 0; sfx.wrong(); haptic([30, 40, 30]);
      $('#aidStamp').className = 'aid-stamp no show'; $('#aidStamp').textContent = 'OOPS! ❌';
      mascot.cheer('oops');
    }
    $('#aidStreak').textContent = this.streak;
    $('#aidWhy').textContent = '💡 ' + q.why; $('#aidWhy').classList.add('show'); setTimeout(() => $('#aidWhy').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    speak(q.why);
    setTimeout(() => { if (modeName !== 'aid') return; this.i++; if (this.i < this.qs.length) this.show(); else this.end(); }, ok ? 2200 : 3200);
  },
  end() {
    eye.clearFx(); const st = this.score >= 15 ? 3 : this.score >= 10 ? 2 : 1;
    $('#aidEndStars').innerHTML = [0, 1, 2].map((i) => `<span>${i < st ? '⭐' : '☆'}</span>`).join('');
    $('#aidEnd').classList.add('show'); award('aid', st); mascot.cheer('bigwin');
  },
  update(dt, time) {
    if (!this.locked) { this.timer = Math.max(0, this.timer - dt / 14); $('#aidTimer').style.width = (this.timer * 100).toFixed(1) + '%'; }
    eye.root.position.y = Math.sin(time * 1.6) * 0.05;
    eye.lookTarget = _look.set(Math.sin(time * 0.7) * 1.2, -0.6, 3);
    if (Math.random() < dt * 0.25) eye.blink();
  },
};

// ---------------------------------------------------------------- BUILD-AN-EYE PUZZLE
// slot spots, spread apart so the front parts don't overlap on small screens
const PZ_POS = { cornea: [0, 0.78, 1.12], iris: [0, -0.72, 0.9], lens: [0, 0.05, 0.6], vitreous: [0, 0.45, -0.2], retina: [0, -0.75, -0.62], nerve: [-0.3, 0.35, -1.8] };
const PUZZLE_PARTS = [
  { id: 'cornea', meshes: ['cornea'] }, { id: 'iris', meshes: ['iris', 'pupil'] }, { id: 'lens', meshes: ['lens'] },
  { id: 'vitreous', meshes: ['vitreous'] }, { id: 'retina', meshes: ['retina', 'macula'] }, { id: 'nerve', meshes: ['nerve', 'disc'] },
];
modes.puzzle = {
  enter() {
    eye.lids.visible = false; clipPlane.constant = 0;
    this.fit();
    this.placed = new Set(); this.sel = null; this.mistakes = 0;
    PUZZLE_PARTS.forEach((pp) => pp.meshes.forEach((m) => { eye.meshes[m].visible = false; }));
    const parts = PUZZLE_PARTS.map((pp) => PARTS.find((p) => p.id === pp.id));
    $('#pzSlots').innerHTML = parts.map((p) => `<div class="pz-slot" data-p="${p.id}">?</div>`).join('');
    $('#pzChips').innerHTML = shuffle(parts).map((p) => `<button class="pz-chip" data-p="${p.id}"><i>${p.emoji}</i>${p.name}</button>`).join('');
    $$('#pzChips .pz-chip').forEach((c) => this.bindDrag(c));
    $$('#pzSlots .pz-slot').forEach((sl) => sl.addEventListener('click', () => { if (this.sel) this.tryPlace(this.sel, sl.dataset.p, sl); }));
    $('#pzEnd').classList.remove('show'); $('#pzSlots').style.opacity = 1; this.spin = 0;
  },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(3.0 / (2 * tf), (MOBILE ? 3.65 : 3.9) / (2 * tf * aspect));
    const dir = new THREE.Vector3(3.4, 0.6, 0.75).normalize();
    controls.target.set(-0.35, 0, -0.35); camera.position.copy(controls.target).addScaledVector(dir, dist); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  exit() { PUZZLE_PARTS.forEach((pp) => pp.meshes.forEach((m) => { eye.meshes[m].visible = true; eye.meshes[m].scale.copy(eye.meshes[m].userData.baseScale || eye.meshes[m].scale); })); $('#pzGhost').style.display = 'none'; },
  bindDrag(chip) {
    let drag = null;
    chip.addEventListener('pointerdown', (e) => {
      if (chip.classList.contains('done')) return;
      audio(); sfx.click(); e.preventDefault();
      $$('#pzChips .pz-chip').forEach((c) => c.classList.toggle('sel', c === chip)); this.sel = chip.dataset.p;
      const g = $('#pzGhost'); g.innerHTML = chip.innerHTML; g.style.display = 'block'; g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      drag = { id: e.pointerId, moved: false, x: e.clientX, y: e.clientY };
      chip.setPointerCapture(e.pointerId);
    });
    chip.addEventListener('pointermove', (e) => {
      if (!drag) return; const g = $('#pzGhost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) drag.moved = true;
      $$('#pzSlots .pz-slot').forEach((sl) => { const r = sl.getBoundingClientRect(); sl.classList.toggle('over', Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width); });
    });
    const end = (e) => {
      if (!drag) return; const was = drag; drag = null; $('#pzGhost').style.display = 'none';
      $$('#pzSlots .pz-slot').forEach((sl) => sl.classList.remove('over'));
      if (!was.moved) { mascot.say('Now tap the ? where it goes! 👆'); return; }
      let best = null, bd = 1e9;
      $$('#pzSlots .pz-slot').forEach((sl) => { const r = sl.getBoundingClientRect(); const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)); if (d < bd) { bd = d; best = sl; } });
      if (best && bd < Math.max(70, best.getBoundingClientRect().width * 1.4)) this.tryPlace(chip.dataset.p, best.dataset.p, best);
    };
    chip.addEventListener('pointerup', end); chip.addEventListener('pointercancel', end);
  },
  tryPlace(id, slotId, slotEl) {
    const p = PARTS.find((x) => x.id === id);
    if (this.placed.has(slotId)) return;
    if (id === slotId) {
      this.placed.add(id); this.sel = null; sfx.star(); haptic(25);
      slotEl.classList.add('ok'); slotEl.textContent = p.emoji;
      const chip = $(`#pzChips .pz-chip[data-p="${id}"]`); chip.classList.add('done'); chip.classList.remove('sel');
      const pp = PUZZLE_PARTS.find((x) => x.id === id);
      pp.meshes.forEach((m) => { const me = eye.meshes[m]; me.userData.baseScale = me.userData.baseScale || me.scale.clone(); const bs = me.userData.baseScale; me.visible = true; tween(0.6, (k) => me.scale.copy(bs).multiplyScalar(Math.max(0.01, easeOutBack(k)))); });
      burst(new THREE.Vector3(...p.pos), 0x9fffd4, 18, 1.6, 0.16);
      const r = slotEl.getBoundingClientRect(); floatText(r.left + r.width / 2, r.top, p.name + '! ✨', '#7fffd4');
      speak(p.name + '!');
      if (this.placed.size === PUZZLE_PARTS.length) this.done();
      else if (this.placed.size % 2 === 0) mascot.cheer('praise');
    } else {
      this.mistakes++; sfx.wrong(); haptic([30, 40, 30]); slotEl.classList.remove('bad'); void slotEl.offsetWidth; slotEl.classList.add('bad');
      mascot.say(pick([`Hmm, not there! Where does the ${p.name} go? 🤔`, 'Try another spot! 💪', 'Almost! Look at the shape! 👀']));
    }
  },
  done() {
    sfx.win(); confetti(200); this.spin = 2.5; setCut(1, 0.8); $('#pzSlots').style.opacity = 0;
    const st = this.mistakes <= 1 ? 3 : this.mistakes <= 4 ? 2 : 1;
    setTimeout(() => { $('#pzEndStars').innerHTML = [0, 1, 2].map((i) => `<span>${i < st ? '⭐' : '☆'}</span>`).join(''); $('#pzEnd').classList.add('show'); award('puzzle', st); mascot.cheer('bigwin'); }, 1600);
  },
  update(dt, time) {
    if (this.spin > 0) { this.spin -= dt; eye.root.rotation.y += dt * 2.5; }
    // keep the "?" slots glued to where each part belongs
    for (const sl of $$('#pzSlots .pz-slot')) {
      const p = PARTS.find((x) => x.id === sl.dataset.p);
      const sp = toScreen(eye.ball.localToWorld(_look.set(...(PZ_POS[p.id] || p.pos))));
      sl.style.transform = `translate(${(sp.x).toFixed(0)}px,${(sp.y).toFixed(0)}px) translate(-50%,-50%)`;
    }
  },
};

// ---------------------------------------------------------------- QUIZ
const pickOops = () => mascot.line('oops');
const QUESTIONS = [
  { q: 'Which part is the COLORED part?', a: [['🌈', 'Iris', 1], ['🎬', 'Retina', 0], ['🔌', 'Optic nerve', 0]], ex: '🌈 The iris! Blue, green, brown or hazel.' },
  { q: 'What does the pupil do in BRIGHT light?', a: [['🤏', 'Gets tiny', 1], ['🎈', 'Gets huge', 0], ['💤', 'Falls asleep', 0]], ex: '🤏 It shrinks to let in less light.' },
  { q: 'Where does the picture land?', a: [['🎬', 'Retina', 1], ['🪟', 'Cornea', 0], ['👃', 'Nose', 0]], ex: '🎬 On the retina, the movie screen!' },
  { q: 'What carries the picture to your brain?', a: [['🚂', 'A tiny train', 0], ['🔌', 'Optic nerve', 1], ['🫧', 'Vitreous jelly', 0]], ex: '🔌 The optic nerve, a cable of wires!' },
  { q: 'Is it OK to stare at the sun?', a: [['👍', 'Yes, it is fine', 0], ['🚫', 'NO, never!', 1], ['🤔', 'Only on Mondays', 0]], ex: '🚫 It can hurt the retina fast, even if it doesn’t hurt.' },
  { q: 'What protects eyes from UV?', a: [['🕶️', 'Sunglasses and a hat', 1], ['🍭', 'Eating candy', 0], ['📺', 'Watching TV', 0]], ex: '😎 UV sunglasses + a hat with a brim!' },
  { q: 'Lens proteins clump. What happens?', a: [['☁️', 'The lens gets cloudy', 1], ['🌟', 'X-ray vision', 0], ['🎵', 'Your eye sings', 0]], ex: '☁️ Cloudy lens = cataract.' },
  { q: 'Cornea + lens flip the picture. Who flips it back?', a: [['🧠', 'Your brain', 1], ['👂', 'Your ear', 0], ['🦶', 'Your foot', 0]], ex: '🧠 Your clever brain!' },
  { q: 'What does UV hurt inside eye cells?', a: [['🧬', 'DNA', 1], ['🦴', 'Bones', 0], ['🍕', 'Pizza', 0]], ex: '🧬 UV makes DNA bits stick together.' },
  { q: 'What helps you see in the DARK?', a: [['🌙', 'Rods', 1], ['🎨', 'Cones', 0], ['🪥', 'Toothbrush', 0]], ex: '🌙 Rods! Cones see colors.' },
  { q: 'Your eye gets a scratch. Rub it?', a: [['🙅', 'No! Tell a grown-up', 1], ['👊', 'Rub it hard', 0], ['🧂', 'Add salt', 0]], ex: '🙅 Never rub. Blink and get help!' },
  { q: 'Which part bends light the MOST?', a: [['🪟', 'Cornea', 1], ['🛡️', 'Sclera', 0], ['🫧', 'Jelly', 0]], ex: '🪟 The cornea does most of the bending!' },
];
modes.quiz = {
  enter() {
    this.fit();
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
    setTimeout(() => { $('#qNext').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
    if (ok && this.score % 2 === 0 && !MOBILE) setTimeout(() => mascot.cheer('praise'), 1600); else if (!ok && !MOBILE) mascot.say(`Now you know, ${playerName()}! 🧠`, { force: true, speak: false });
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
    mascot.say(this.score >= 5 ? `${playerName()}, you’re an EYE GENIUS! 🏆` : `${this.score} right! Let’s play again! 💪`, { force: true });
  },
  fit() {
    const aspect = viewRect.w / viewRect.h, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(4.4, 3.3 / (2 * tf * Math.min(1, aspect)), 3.1 / (2 * tf));
    camera.position.set(0, 0.1, d); controls.target.set(0, 0.1, 0); camera.lookAt(controls.target);
  },
  resize() { this.fit(); },
  click() { if (this.i >= this.qs.length) this.enter(); else this.next(); },
  update(dt, time) {
    eye.root.position.y = Math.sin(time * 1.6) * 0.05;
    (eye.lookTarget || (eye.lookTarget = new THREE.Vector3())).set(Math.sin(time * 0.7) * 1.5, Math.sin(time * 1.1) * 0.6 - 0.3, 3);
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
// desktop keyboard play (phones never see these hints)
const HOME_KEYS = ['explore', 'trip', 'blaster', 'time', 'clinic', 'aid', 'puzzle', 'quiz', 'prizes'];
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  audio();
  if (e.code === 'Escape' && modeName !== 'home') { go('home'); return; }
  if (modeName === 'home' && /^Digit[1-9]$/.test(e.code) && !touring) { sfx.click(); go(HOME_KEYS[+e.code.slice(5) - 1]); return; }
  if (modeName === 'aid' && /^Digit[1-3]$/.test(e.code)) { const b = $$('#aidOpts .btn')[+e.code.slice(5) - 1]; if (b && !b.disabled) b.click(); }
  if (modeName === 'clinic' && /^Digit[1-3]$/.test(e.code) && modes.clinic.tab === 'doc') { const b = $$('#docOpts .btn')[+e.code.slice(5) - 1]; if (b && !b.disabled) b.click(); }
  if (modeName === 'blaster' && e.code === 'Space') { e.preventDefault(); if (modes.blaster.running) modes.blaster.blink(); else if ($('#blStart').classList.contains('show') || $('#blEnd').classList.contains('show')) modes.blaster.start(); return; }
  if (modeName === 'trip' && !$('#tripChal').classList.contains('show')) {
    if (e.code === 'ArrowRight' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); modes.trip.next(); }
    if (e.code === 'ArrowLeft') modes.trip.back();
  }
  if (modeName === 'quiz' && /^Digit[1-3]$/.test(e.code)) { const b = $$('#qAns .btn')[+e.code.slice(5) - 1]; if (b) b.click(); }
  if (modeName === 'quiz' && (e.code === 'Enter' || e.code === 'Space') && $('#qNext').classList.contains('show')) { e.preventDefault(); modes.quiz.click(); }
  if (modes[modeName] && modes[modeName].key) modes[modeName].key(e);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (b) { audio(); sfx.click(); go(b.dataset.go); }
});
$('#homeBtn').onclick = () => { sfx.click(); go('home'); };
$('#soundBtn').onclick = () => { muted = !muted; $('#soundBtn').textContent = muted ? '🔇' : '🔊'; $('#soundBtn').classList.toggle('off', muted); if (muted) stopSpeak(); else sfx.click(); };
$('#voiceBtn').onclick = () => { voiceOn = !voiceOn; $('#voiceBtn').classList.toggle('off', !voiceOn); if (!voiceOn) stopSpeak(); else { sfx.click(); speak('Hi! I will read things out loud for you!'); } };
$('#cutBtn').onclick = () => modes.explore.toggleCut();
$('#lightBtn').onclick = () => modes.explore.toggleLight();
$('#icOk').onclick = () => { if (performance.now() - (modes.explore.cardT || 0) < 350) return; modes.explore.confirm(); };
$('#icSay').onclick = () => { const p = modes.explore.sel; if (p) speak(p.name + '! ' + p.text + ' ' + p.fun); };
$('#tripNext').onclick = () => modes.trip.next();
$('#tripBack').onclick = () => modes.trip.back();
$('#blGo').onclick = () => modes.blaster.start();
$('#blAgain').onclick = () => modes.blaster.start();
$('#blinkBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); modes.blaster.blink(); });
$('#age').addEventListener('input', () => { const m = modes.time; m.ageF = undefined; m.stareFresh = false; m.playing = false; $('#playTime').textContent = '▶ Play the years'; m.recalc(false); });
$('#age').addEventListener('change', () => { modes.time.lastFact = ''; modes.time.recalc(true); });
$$('#habit button').forEach((b) => (b.onclick = () => modes.time.setHabit(b.dataset.h)));
$('#playTime').onclick = () => modes.time.play();
$('#sunPop').onclick = () => modes.time.sunTap();
$('#stareBtn').onclick = () => modes.time.stare();
$('#tmReset').onclick = () => modes.time.reset();
$('#qNext').onclick = () => modes.quiz.click();
$$('#clTabs button').forEach((b) => (b.onclick = () => modes.clinic.setTab(b.dataset.tab)));
new ResizeObserver(() => modes.clinic.placeVision()).observe($('#clDoc'));
$$('#clInfoTabs button').forEach((b) => (b.onclick = () => modes.clinic.openInfo(b.dataset.k)));
$('#clSay').onclick = () => { const c = modes.clinic.cond; if (c) speak(c.name + '. ' + c.what); };
$('#docAgain').onclick = () => { $('#docEnd').classList.remove('show'); modes.clinic.startDoctor(); };
$('#aidAgain').onclick = () => modes.aid.enter();
$('#pzAgain').onclick = () => { go('puzzle'); };
$('#icGift').onclick = () => { sfx.pop(); $('#icFun').classList.add('show'); $('#icGift').style.display = 'none'; const p = modes.explore.sel; if (p) speak(p.fun); };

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
// adaptive quality governor: if frames are slow, render fewer pixels; if fast, restore
const perf = { acc: 0, n: 0, cool: 2 };
function governQuality(rawDt) {
  perf.acc += rawDt; perf.n++; perf.cool -= rawDt;
  if (perf.n < 45 || perf.cool > 0) return;
  const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
  let pr = pixelRatio;
  if (avg > 1 / 45 && pr > Q.minPR) pr = Math.max(Q.minPR, pr - 0.25);
  else if (avg < 1 / 58 && pr < Math.min(devicePixelRatio || 1, Q.maxPR)) pr = Math.min(Math.min(devicePixelRatio || 1, Q.maxPR), pr + 0.25);
  if (pr !== pixelRatio) { pixelRatio = pr; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); perf.cool = 3; }
}
let hidden = false, insetT = 0;
document.addEventListener('visibilitychange', () => { hidden = document.hidden; clock.getDelta(); if (hidden) stopSpeak(); });
function frame() {
  requestAnimationFrame(frame);
  if (hidden) return;
  const rawDt = clock.getDelta(); governQuality(rawDt);
  const dt = Math.min(0.05, rawDt); time += dt;
  updateTweens(dt);
  if (mode && mode.update) mode.update(dt, time);
  eye.update(dt, time);
  updateBursts(dt);
  mascot.tick(dt, time);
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
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear();
  const vx = viewRect.x, vy = innerHeight - viewRect.y - viewRect.h;
  renderer.setViewport(vx, vy, viewRect.w, viewRect.h); renderer.setScissor(vx, vy, viewRect.w, viewRect.h); renderer.setScissorTest(true);
  const aspect = viewRect.w / viewRect.h;
  if (Math.abs(camera.aspect - aspect) > 1e-3) { camera.aspect = aspect; camera.updateProjectionMatrix(); if (mode && mode.resize) mode.resize(); }
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  insetT += dt; if (!MOBILE || insetT > 1 / 30) { insetT = 0; if (busyDNA) dna.render(); if (modeName === 'time') prot.render(); }
  drawConfetti(dt);
}

// ---------------------------------------------------------------- first-visit tour (Ollie shows Yusef around)
let touring = false;
function spotlight(el) {
  const sp = $('#spot');
  if (!el) { sp.classList.remove('show'); return; }
  const r = el.getBoundingClientRect(); sp.classList.add('show');
  Object.assign(sp.style, { left: r.left - 8 + 'px', top: r.top - 8 + 'px', width: r.width + 16 + 'px', height: r.height + 16 + 'px' });
}
function startTour() {
  touring = true; document.body.classList.add('touring');
  const N = playerName();
  const steps = [
    [null, `Hi ${N}! 👋 I’m Ollie the owl! I’ll show you around!`],
    ['[data-go="explore"]', 'Look INSIDE an eye! 🔬'],
    ['[data-go="blaster"]', 'Zap the sun’s UV rays! ⚡'],
    ['[data-go="clinic"]', 'Be an eye DOCTOR! 🩺'],
    ['.cards', 'Lots more games! Tap ANY picture! 🎮'],
    ['#starPill', 'Win stars → open prizes! 🎁'],
    ['.m-owl', `Tap me anytime for a joke! 🦉 Ready, ${N}? Let’s GO!`],
  ];
  let i = 0, tourT = 0;
  const skip = () => { clearTimeout(tourT); i = steps.length; step(); };
  const step = () => {
    if (i >= steps.length) { touring = false; document.body.classList.remove('touring'); spotlight(null); save.toured = 1; persist(); mascot.say(`Pick anything, ${N}! 🎮`, { force: true }); return; }
    const [sel, msg] = steps[i++]; spotlight(sel ? $(sel) : null);
    clearTimeout(tourT);
    if (i === 1) { mascot.say(msg + ' 👍', { force: true, next: step }); return; } // first tap starts the quick tour
    mascot.say(msg, { force: true, next: skip, speak: true });
    tourT = setTimeout(step, i === steps.length ? 3000 : 1900);
  };
  step();
}

applyLook();
refreshStars();
go('home');
setTimeout(() => {
  if (!save.toured) startTour();
  else mascot.say(pick([`Welcome back, ${playerName()}! 🎉`, `Yay, ${playerName()} is back! 🦉`, `Hi ${playerName()}! Ready to play? 🚀`]), { force: true });
}, 1300);
frame();
setTimeout(() => $('#loading').classList.add('hide'), 350);
setTimeout(() => $('#loading').remove(), 1200);
window.__eye = { go, modes, eye, camera, parts: PARTS };
// test hooks used by the automated QA script
window.__qa = {
  nextBubble() { const m = modes.explore; for (const p of PARTS) { if (m.found.has(p.id)) continue; if (p.inside && !m.open) { m.toggleCut(); return null; } const s = toScreen(p.sprite.getWorldPosition(new THREE.Vector3())); return { x: s.x, y: s.y }; } return null; },
  tripMarker() { const st = trip.steps[modes.trip.step]; if (!st.at) return null; const s = toScreen(new THREE.Vector3(...st.at)); return { x: s.x, y: s.y }; },
  ray() { const r = (modes.blaster.rays || []).filter((r) => !r.dead).sort((a, b) => b.t - a.t)[0]; if (!r) return null; const s = toScreen(r.obj.position); return { x: s.x, y: s.y }; },
  puzzleSolveOne() { const c = $('#pzChips .pz-chip:not(.done)'); if (!c) return false; const id = c.dataset.p; modes.puzzle.sel = id; $(`#pzSlots .pz-slot[data-p="${id}"]`).click(); return true; },
};
