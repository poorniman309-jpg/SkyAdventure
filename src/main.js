import * as THREE from "three";
import "./style.css";
import { authEnabled, watchAuth, logIn, signUp, logOut, resetPass, friendlyError } from "./auth.js";
import { localBest, saveLocalBest, submitScore, topScores } from "./scores.js";

// ==========================================
// TEMPLE DASH - ESCAPE THE JUNGLE TEMPLE
// Complete replacement for main.js (style.css unchanged)
// ==========================================

const app = document.querySelector("#app");

app.innerHTML = `
<div id="game">
  <div class="hud">
    <div class="hud-left">
      <div class="player-card">
        <div class="avatar">🏃‍♀️</div>
        <div class="hearts" id="hearts">❤️ ❤️ ❤️</div>
      </div>
      <div class="stat">🪙 <span id="score">0</span></div>
      <div class="stat">📍 <span id="distance">0</span> m</div>
      <div class="stat">⏱ <span id="timer">00:00</span></div>
    </div>
    <div class="monster-status">
      <span>👹 MONSTER DISTANCE</span>
      <div class="monster-bar"><div id="monsterBar"></div></div>
    </div>
    <div class="hud-right">
      <div class="speed-card">⚡ SPEED <span id="speed">1.0x</span></div>
      <button id="pauseButton" class="icon-button">Ⅱ</button>
    </div>
  </div>
  <div class="side-panels">
  <div class="mission">
    🗝 Collect golden keys to open the temple portal
    <span id="keys">0 / 5</span>
  </div>
  <div class="power-panel">
    <span>POWER-UPS</span>
    <div id="powerStatus">⚡ 0 🛡 0 🧲 0</div>
  </div>
  </div>
  <div id="message" class="message">Run! The temple guardian is coming!</div>
  <div class="mobile-controls">
    <div class="left-controls">
      <button data-action="jump">⬆<small>JUMP</small></button>
      <button data-action="slide">⬇<small>SLIDE</small></button>
    </div>
    <button data-action="dash" class="dash-button">⚡<small>DASH</small></button>
  </div>
  <div id="overlay" class="overlay">
    <div class="menu-card">
      <h1 id="overlayTitle">TEMPLE DASH</h1>
      <p id="overlayText">Escape the guardian. Collect 5 golden keys. Open the lost temple portal.<br>
      Arrows / A D = lanes · Space = jump · S = slide · Shift = dash</p>
      <div id="scoreBoard" class="score-board"></div>
      <div id="authBox" class="auth-box">
        <div id="authForm">
          <input id="authEmail" type="email" placeholder="Email" autocomplete="email">
          <input id="authPass" type="password" placeholder="Password (6+ characters)" autocomplete="current-password">
          <div class="auth-row">
            <button id="loginBtn" class="auth-btn">LOG IN</button>
            <button id="signupBtn" class="auth-btn">SIGN UP</button>
          </div>
          <button id="forgotBtn" class="auth-link">Forgot password?</button>
          <button id="guestBtn" class="auth-link">Play as guest</button>
        </div>
        <div id="authError" class="auth-error"></div>
        <div id="authUser" class="auth-user"></div>
      </div>
      <button id="startButton">START ADVENTURE</button>
    </div>
  </div>
</div>
`;

const game = document.querySelector("#game");
const $ = (id) => document.getElementById(id);

// ==========================================
// SCENE, CAMERA, RENDERER
// ==========================================

const MIST = 0xbcd9b0;
const scene = new THREE.Scene();
scene.background = canvasTex((g, n) => {
  const gr = g.createLinearGradient(0, 0, 0, n);
  gr.addColorStop(0, "#5fa59e");
  gr.addColorStop(0.5, "#bcd9b0");
  gr.addColorStop(1, "#ece6b8");
  g.fillStyle = gr;
  g.fillRect(0, 0, n, n);
});
scene.fog = new THREE.FogExp2(MIST, 0.0062);

const camera = new THREE.PerspectiveCamera(
  62, window.innerWidth / window.innerHeight, 0.1, 600
);
camera.position.set(0, 6.6, 16.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.cssText = "position:absolute;inset:0;z-index:0";
game.prepend(renderer.domElement);

// Lighting: dappled jungle sun
scene.add(new THREE.HemisphereLight(0xd8f2e0, 0x3d4a2c, 2.0));

const sun = new THREE.DirectionalLight(0xffe0a8, 3.2);
sun.position.set(-20, 40, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35 });
scene.add(sun);

// ==========================================
// HELPERS AND SHARED ASSETS
// ==========================================

const mat = (color, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function mesh(geo, material, x, y, z, parent = scene, shadow = false) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const geoCache = new Map();
const box = (w, h, d) => {
  const k = `${w},${h},${d}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(k);
};

function canvasTex(draw, rx = 1, ry = 1, size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const rnd = (a, b) => a + Math.random() * (b - a);

function stoneMap(r, gr, b, moss, rx, ry) {
  return canvasTex((g, n) => {
    g.fillStyle = `rgb(${r * 0.4 | 0},${gr * 0.4 | 0},${b * 0.4 | 0})`;   // dark seams
    g.fillRect(0, 0, n, n);
    const rows = 4, h = n / rows;
    for (let i = 0; i < rows; i++) {
      let x = -rnd(0, 50);
      while (x < n) {
        const w = rnd(55, 110), v = rnd(-22, 22);
        g.fillStyle = `rgb(${r + v | 0},${gr + v | 0},${b + v * 0.8 | 0})`;
        g.fillRect(x + 3, i * h + 3, w - 6, h - 6);
        x += w;
      }
    }
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.09)" : "rgba(255,255,255,.07)";
      g.fillRect(rnd(0, n), rnd(0, n), 2, 2);
    }
    g.strokeStyle = "rgba(0,0,0,.35)";
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      let x = rnd(0, n), y = rnd(0, n);
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) g.lineTo((x += rnd(-14, 14)), (y += rnd(4, 16)));
      g.stroke();
    }
    for (let i = 0; i < moss; i++) {
      const x = rnd(0, n), y = rnd(0, n), rad = rnd(18, 50);
      const gd = g.createRadialGradient(x, y, 2, x, y, rad);
      gd.addColorStop(0, "rgba(70,125,45,.75)");
      gd.addColorStop(1, "rgba(70,125,45,0)");
      g.fillStyle = gd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, rx, ry);
}

function barkMap() {
  return canvasTex((g, n) => {
    g.fillStyle = "#4e3320";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = Math.random() < 0.6 ? "rgba(20,10,4,.45)" : "rgba(140,100,60,.35)";
      g.lineWidth = rnd(1, 5);
      g.beginPath();
      let x = rnd(0, n);
      g.moveTo(x, 0);
      for (let y = 0; y <= n; y += 32) g.lineTo((x += rnd(-5, 5)), y);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {            // moss on bark
      g.fillStyle = "rgba(70,120,45,.35)";
      g.beginPath();
      g.arc(rnd(0, n), rnd(0, n), rnd(4, 16), 0, 7);
      g.fill();
    }
  }, 2, 2);
}

function leafMap(rx = 1, ry = 1) {
  return canvasTex((g, n) => {
    g.fillStyle = "#2f6f33";
    g.fillRect(0, 0, n, n);
    const cols = ["#1f5a2b", "#3b8a3f", "#58a247", "#2a6b30", "#8cc05a"];
    for (let i = 0; i < 520; i++) {
      g.fillStyle = cols[i % cols.length];
      g.globalAlpha = rnd(0.3, 0.8);
      g.beginPath();
      g.ellipse(rnd(0, n), rnd(0, n), rnd(3, 11), rnd(2, 6), rnd(0, 3), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, rx, ry);
}

function jitter(geo, amt) {
  const p = geo.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
    if (!seen.has(k)) seen.set(k, [rnd(-amt, amt), rnd(-amt, amt), rnd(-amt, amt)]);
    const o = seen.get(k);
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

const texMat = (map, rough = 0.9, extra = {}) =>
  new THREE.MeshStandardMaterial({ map, roughness: rough, ...extra });

const leafTex = leafMap();

const M = {
  path: texMat(stoneMap(150, 144, 122, 6, 3, 6), 0.95),
  wall: texMat(stoneMap(118, 116, 96, 10, 5, 2), 0.95),
  stone: texMat(stoneMap(155, 148, 126, 7, 1, 1), 0.92),
  dark: texMat(stoneMap(92, 88, 74, 4, 1, 1), 0.95),
  pathDark: mat(0x5d5848),
  moss: mat(0x3a6b34),
  mossPatch: new THREE.MeshStandardMaterial({
    color: 0x4c8a38, roughness: 1, transparent: true, opacity: 0.75,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
  }),
  wood: texMat(barkMap(), 0.95),
  bark: texMat(barkMap(), 0.95),
  vine: mat(0x2f6b2a),
  leaf: [
    texMat(leafTex, 0.9, { flatShading: true, color: 0xffffff }),
    texMat(leafTex, 0.9, { flatShading: true, color: 0xcfe9a0 }),
    texMat(leafTex, 0.9, { flatShading: true, color: 0x9fd08a })
  ],
  floor: texMat(leafMap(60, 120), 1),
  water: new THREE.MeshStandardMaterial({
    color: 0x2a8f86, roughness: 0.15, metalness: 0.1, transparent: true,
    opacity: 0.88, emissive: 0x0b4a48, emissiveIntensity: 0.5
  }),
  gold: new THREE.MeshStandardMaterial({
    color: 0xffc42e, metalness: 0.85, roughness: 0.2,
    emissive: 0x995000, emissiveIntensity: 0.45
  }),
  flame: new THREE.MeshStandardMaterial({
    color: 0xffb52e, emissive: 0xff7900, emissiveIntensity: 3
  }),
  eye: new THREE.MeshStandardMaterial({
    color: 0xffd060, emissive: 0xffa000, emissiveIntensity: 2.5
  }),
  powers: {
    speed: new THREE.MeshStandardMaterial({ color: 0x22ddff, emissive: 0x087799, emissiveIntensity: 1.5 }),
    shield: new THREE.MeshStandardMaterial({ color: 0x9fb4ff, emissive: 0x3344cc, emissiveIntensity: 1.5 }),
    magnet: new THREE.MeshStandardMaterial({ color: 0xff55cc, emissive: 0xaa1177, emissiveIntensity: 1.5 })
  }
};

const leafGeos = [0, 1, 2].map(() => jitter(new THREE.IcosahedronGeometry(2.2, 1), 0.38));

const G = {
  trunk: new THREE.CylinderGeometry(0.28, 0.85, 7, 8),
  root: new THREE.ConeGeometry(0.4, 2.6, 6),
  rootArc: new THREE.TorusGeometry(1.4, 0.24, 6, 12, Math.PI),
  rock: jitter(new THREE.DodecahedronGeometry(0.6, 0), 0.12),
  moss: new THREE.CircleGeometry(1, 12),
  vine: new THREE.CylinderGeometry(0.045, 0.03, 1, 5),
  coin: new THREE.TorusGeometry(0.42, 0.13, 8, 20),
  power: new THREE.OctahedronGeometry(0.65),
  pillar: new THREE.CylinderGeometry(0.6, 0.75, 1, 10),
  flame: new THREE.SphereGeometry(0.28, 8, 8),
  keyRing: new THREE.TorusGeometry(0.3, 0.1, 8, 16)
};

// ==========================================
// STATIC BACKDROP: JUNGLE FLOOR, HILLS, DISTANT TEMPLE
// ==========================================

const jungleFloor = mesh(new THREE.PlaneGeometry(500, 900), M.floor, 0, -5.4, -250);
jungleFloor.rotation.x = -Math.PI / 2;

const river = mesh(new THREE.PlaneGeometry(20, 900), M.water, 0, -5.15, -250);
river.rotation.x = -Math.PI / 2;

// soft sun shafts
const rayMat = new THREE.MeshBasicMaterial({
  color: 0xfff0b0, transparent: true, opacity: 0.07, side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending, depthWrite: false
});
for (let i = 0; i < 6; i++) {
  const side = i % 2 ? 1 : -1;
  const ray = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + (i % 3) * 1.5, 45), rayMat);
  ray.position.set(side * (5 + i * 1.3), 11, -12 - i * 9);
  ray.rotation.set(0, side * 0.5, side * 0.35);
  scene.add(ray);
}

// drifting pollen / dust motes
const MOTES = 140;
const motePos = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3] = rnd(-14, 14);
  motePos[i * 3 + 1] = rnd(0.5, 9);
  motePos[i * 3 + 2] = rnd(-70, 15);
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
  color: 0xfff2b0, size: 0.14, transparent: true, opacity: 0.7, depthWrite: false
}));
motes.frustumCulled = false;
scene.add(motes);

function updateMotes(delta) {
  for (let i = 0; i < MOTES; i++) {
    motePos[i * 3 + 2] += gameSpeed * delta;
    motePos[i * 3 + 1] += Math.sin(runTime * 0.8 + i) * delta * 0.3;
    if (motePos[i * 3 + 2] > 16) motePos[i * 3 + 2] -= 85;
  }
  moteGeo.attributes.position.needsUpdate = true;
}

const hillMat = mat(0x3f6a4c);
for (let i = 0; i < 16; i++) {
  const s = 18 + Math.random() * 26;
  const side = i % 2 ? 1 : -1;
  mesh(new THREE.ConeGeometry(s, s * 2, 8), hillMat,
    side * (45 + Math.random() * 120), -5, -150 - Math.random() * 250);
}

const farTemple = new THREE.Group();
farTemple.position.set(0, -5, -330);
scene.add(farTemple);
mesh(box(70, 22, 30), M.dark, 0, 11, 0, farTemple);
mesh(box(46, 16, 24), M.stone, 0, 30, 0, farTemple);
mesh(new THREE.ConeGeometry(26, 14, 4), M.dark, 0, 45, 0, farTemple).rotation.y = Math.PI / 4;
const farPortal = mesh(new THREE.TorusGeometry(9, 1.4, 10, 36), M.gold, 0, 14, 16, farTemple);
mesh(new THREE.CircleGeometry(8, 36), M.flame, 0, 14, 15.5, farTemple);

// ==========================================
// HERO
// ==========================================

const H = {
  skin: mat(0xe5ad89), jacket: mat(0xa51f24), dark: mat(0x65171c),
  pants: mat(0x263449), boots: mat(0x493022), hair: mat(0x29170f),
  hairLight: mat(0x56301b), pack: mat(0x65452b),
  white: mat(0xffffff), black: mat(0x241811)
};

const hero = new THREE.Group();
scene.add(hero);
hero.position.set(0, 0, 5);

const part = (g, m, x, y, z, p = hero) => mesh(g, m, x, y, z, p, true);

const torso = part(new THREE.CapsuleGeometry(0.38, 0.72, 6, 12), H.jacket, 0, 1.65, 0);
torso.rotation.x = -0.12;
part(new THREE.CylinderGeometry(0.37, 0.32, 0.35, 12), H.dark, 0, 1.25, 0);
part(new THREE.CylinderGeometry(0.13, 0.15, 0.25, 10), H.skin, 0, 2.18, 0);

const head = new THREE.Group();
head.position.set(0, 2.48, 0);
hero.add(head);
part(new THREE.SphereGeometry(0.36, 20, 16), H.skin, 0, 0, -0.02, head);
part(new THREE.SphereGeometry(0.39, 16, 12), H.hair, 0, 0.12, 0.04, head);
part(new THREE.SphereGeometry(0.25, 12, 10), H.hairLight, 0, 0.17, -0.27, head).scale.set(1.3, 0.7, 0.6);

const ponytail = part(new THREE.CapsuleGeometry(0.13, 0.55, 4, 8), H.hairLight, 0.12, -0.2, 0.45, head);
ponytail.rotation.set(-0.65, 0, -0.25);

for (const s of [-1, 1]) {
  part(new THREE.SphereGeometry(0.055, 10, 8), H.white, s * 0.13, -0.01, -0.34, head);
  part(new THREE.SphereGeometry(0.028, 8, 8), H.black, s * 0.13, -0.01, -0.39, head);
}

part(new THREE.BoxGeometry(0.58, 0.72, 0.32), H.pack, 0, 1.55, 0.37).rotation.x = -0.08;
part(new THREE.BoxGeometry(0.62, 0.15, 0.36), M.wood, 0, 1.94, 0.37);

const capeGroup = new THREE.Group();
capeGroup.position.set(0, 1.9, 0.35);
hero.add(capeGroup);
mesh(new THREE.BoxGeometry(0.9, 1.35, 0.09), H.dark, 0, -0.65, 0, capeGroup, true).rotation.x = -0.2;

const heroArms = [];
const heroLegs = [];

for (const s of [-1, 1]) {
  const arm = new THREE.Group();
  arm.position.set(s * 0.45, 1.92, 0);
  hero.add(arm);
  part(new THREE.CapsuleGeometry(0.14, 0.42, 4, 8), H.jacket, 0, -0.28, 0, arm);
  part(new THREE.CapsuleGeometry(0.12, 0.35, 4, 8), H.skin, 0, -0.68, -0.02, arm);
  part(new THREE.SphereGeometry(0.14, 10, 8), H.skin, 0, -0.95, -0.02, arm);
  heroArms.push(arm);

  const leg = new THREE.Group();
  leg.position.set(s * 0.2, 1.15, 0);
  hero.add(leg);
  part(new THREE.CapsuleGeometry(0.19, 0.48, 4, 8), H.pants, 0, -0.32, 0, leg);
  part(new THREE.CapsuleGeometry(0.14, 0.38, 4, 8), H.pants, 0, -0.75, -0.02, leg);
  part(new THREE.BoxGeometry(0.34, 0.2, 0.52), H.boots, 0, -1.02, -0.13, leg);
  heroLegs.push(leg);
}

// ==========================================
// GUARDIAN WOLF MONSTER
// ==========================================

const W = {
  fur: mat(0x29272b), dark: mat(0x171519), muzzle: mat(0x353138),
  ear: mat(0x8b252b), mouth: mat(0x650b17), teeth: mat(0xf1e5c9),
  eye: new THREE.MeshStandardMaterial({ color: 0xff1200, emissive: 0xff0000, emissiveIntensity: 4 })
};

const monster = new THREE.Group();
scene.add(monster);
monster.scale.setScalar(0.55);
monster.position.set(0, 0, 14);

mesh(new THREE.SphereGeometry(1.2, 18, 14), W.fur, 0, 1.65, 0, monster, true).scale.set(1.2, 0.9, 1.65);
mesh(new THREE.SphereGeometry(0.9, 14, 12), W.dark, 0, 1.8, -0.85, monster, true).scale.set(1.05, 1.2, 0.85);
mesh(new THREE.CylinderGeometry(0.5, 0.72, 1.2, 12), W.fur, 0, 2.1, -1.1, monster, true).rotation.x = Math.PI / 4;

const wolfHead = new THREE.Group();
wolfHead.position.set(0, 2.65, -1.55);
monster.add(wolfHead);
mesh(new THREE.SphereGeometry(0.78, 18, 14), W.fur, 0, 0, 0, wolfHead, true);
mesh(new THREE.CapsuleGeometry(0.27, 0.65, 4, 8), W.muzzle, 0, -0.3, -0.62, wolfHead, true).rotation.x = Math.PI / 2;
mesh(new THREE.SphereGeometry(0.21, 12, 10), W.dark, 0, -0.18, -1.08, wolfHead);
mesh(new THREE.SphereGeometry(0.38, 12, 10), W.mouth, 0, -0.56, -0.63, wolfHead).scale.set(1, 0.65, 0.8);

for (let i = 0; i < 4; i++) {
  mesh(new THREE.ConeGeometry(0.07, 0.22, 6), W.teeth,
    (i % 2 ? 1 : -1) * (0.12 + (i >> 1) * 0.1), -0.48, -0.91, wolfHead).rotation.x = Math.PI;
}

for (const s of [-1, 1]) {
  mesh(new THREE.SphereGeometry(0.19, 12, 10), W.dark, s * 0.34, 0.15, -0.58, wolfHead);
  mesh(new THREE.SphereGeometry(0.105, 12, 10), W.eye, s * 0.34, 0.15, -0.74, wolfHead);
  mesh(new THREE.BoxGeometry(0.4, 0.13, 0.18), W.dark, s * 0.34, 0.39, -0.62, wolfHead).rotation.z = s * -0.2;
  mesh(new THREE.ConeGeometry(0.34, 0.95, 8), W.dark, s * 0.56, 0.85, 0.03, wolfHead, true).rotation.z = s * -0.25;
  mesh(new THREE.ConeGeometry(0.16, 0.55, 6), W.ear, s * 0.56, 0.86, -0.08, wolfHead).rotation.z = s * -0.25;
}

const monsterLegs = [];
for (const [s, z] of [[-1, -0.8], [1, -0.8], [-1, 1], [1, 1]]) {
  const leg = new THREE.Group();
  leg.position.set(s * 0.75, 1.05, z);
  monster.add(leg);
  mesh(new THREE.CapsuleGeometry(0.25, 0.6, 4, 8), W.fur, 0, -0.35, 0, leg, true);
  mesh(new THREE.CapsuleGeometry(0.19, 0.48, 4, 8), W.dark, 0, -0.85, -0.04, leg);
  mesh(new THREE.SphereGeometry(0.3, 10, 8), W.dark, 0, -1.15, -0.18, leg).scale.set(1, 0.65, 1.25);
  monsterLegs.push(leg);
}

const tailGroup = new THREE.Group();
tailGroup.position.set(0, 2, 1.4);
monster.add(tailGroup);
mesh(new THREE.CapsuleGeometry(0.18, 1.1, 4, 8), W.fur, 0, 0, 0.55, tailGroup).rotation.x = -0.8;

// ==========================================
// TEMPLE PATH: CHUNKS, DECOR, OBSTACLES, PICKUPS
// ==========================================

const L = 24;           // chunk length
const GAP = 5;          // gap length
const AHEAD = 8;        // chunks kept ahead
const LANES = [-3, 0, 3];
const BASE_SPEED = 18;
const chunks = [];

let chunkId = 0;
let sinceKey = 0;

function addVines(parent, x, y, z, n) {
  for (let i = 0; i < n; i++) {
    const len = rnd(1.5, 4);
    const v = mesh(G.vine, M.vine, x + rnd(-1.5, 1.5), y - len / 2, z + rnd(-1, 1), parent);
    v.scale.y = len;
  }
}

function addTree(parent, x, z, s, near = true) {
  const t = new THREE.Group();
  t.position.set(x, -5.2, z);
  t.scale.setScalar(s);
  t.rotation.y = rnd(0, 6.3);
  parent.add(t);

  mesh(G.trunk, M.bark, 0, 3.5, 0, t).rotation.z = rnd(-0.07, 0.07);

  for (let i = 0; i < (near ? 4 : 2); i++) {
    const c = mesh(leafGeos[i % 3], M.leaf[i % 3], rnd(-2, 2), 7 + rnd(0, 2.5), rnd(-2, 2), t);
    c.scale.set(rnd(1, 1.5), rnd(0.8, 1.1), rnd(1, 1.5));
    c.rotation.y = rnd(0, 6);
  }

  if (near) {
    for (let i = 0; i < 3; i++) {          // flared roots
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 3) * Math.PI * 2 + rnd(0, 1);
      t.add(pivot);
      mesh(G.root, M.bark, 0.8, 0.35, 0, pivot).rotation.z = -1.1;
    }
    addVines(t, 0, 8.5, 0, 2);
  }
}

function addOverhang(parent, side) {
  const c = mesh(leafGeos[Math.floor(rnd(0, 3))], M.leaf[Math.floor(rnd(0, 3))],
    side * rnd(6.5, 9), rnd(9.5, 12), rnd(-L / 2, L / 2), parent);
  c.scale.set(rnd(2, 3), rnd(0.6, 0.9), rnd(2, 3));
  c.rotation.y = rnd(0, 6);
  addVines(parent, c.position.x, c.position.y - 0.8, c.position.z, 2);
}

function addRuinPillar(parent, x, z) {
  const h = 5.5 + Math.random() * 4;
  mesh(G.pillar, M.stone, x, -5.2 + h / 2, z, parent).scale.y = h;
  mesh(box(1.7, 0.5, 1.7), M.dark, x, -5.2 + h + 0.25, z, parent);
  mesh(box(1.5, 0.12, 1.5), M.moss, x, -5.2 + h + 0.55, z, parent);
}

function addTotem(parent, side, z) {
  const x = side * 6.3;
  mesh(box(1.5, 6.2, 1.5), M.stone, x, -2.1, z, parent);
  mesh(box(1.9, 1.9, 1.9), M.dark, x, 1.95, z, parent);
  mesh(box(2.1, 0.3, 2.1), M.moss, x, 3.05, z, parent);
  for (const dz of [-0.45, 0.45]) {
    mesh(G.flame, M.eye, x - side * 0.97, 2.15, z + dz, parent).scale.setScalar(0.5);
  }
  mesh(box(0.1, 0.35, 0.9), M.pathDark, x - side * 0.97, 1.5, z, parent);
}

function addPathRoot(parent, side, z) {
  const r = mesh(G.rootArc, M.bark, side * 4.5, -0.05, z, parent);
  r.scale.set(1, 0.3, 1);
  r.rotation.y = rnd(-0.5, 0.5);
}

function addArch(parent, z) {
  for (const s of [-1, 1]) {
    mesh(box(1.5, 9.5, 1.5), M.stone, s * 5.6, 4.5, z, parent);
    mesh(G.flame, M.flame, s * 4.6, 2.6, z, parent).userData.flicker = true;
  }
  mesh(box(13.5, 1.3, 1.6), M.dark, 0, 9.3, z, parent);
  mesh(box(12, 0.15, 1.4), M.moss, 0, 10.0, z, parent);
  for (let i = 0; i < 5; i++) {
    const len = rnd(1.5, 4.5);
    const v = mesh(G.vine, M.vine, rnd(-5.5, 5.5), 8.6 - len / 2, z + 0.5, parent);
    v.scale.y = len;
  }
}

function dressPath(chunk, zc, len) {
  for (let i = 0; i < 2; i++) {
    const m = mesh(G.moss, M.mossPatch, rnd(-3.8, 3.8), -0.03, zc + rnd(-len / 2 + 1, len / 2 - 1), chunk);
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(rnd(0.6, 1.6));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {          // ferns / bushes on the rim
      const b = mesh(leafGeos[i % 3], M.leaf[i % 3], s * rnd(4.5, 5.3), 0.85, zc + rnd(-len / 2, len / 2), chunk);
      b.scale.set(rnd(0.25, 0.45), rnd(0.18, 0.3), rnd(0.25, 0.45));
      b.rotation.y = rnd(0, 6);
    }
    for (let i = 0; i < 3; i++) {          // fallen rocks
      const r = mesh(G.rock, M.stone, s * rnd(4.4, 5.0), 0.9, zc + rnd(-len / 2, len / 2), chunk);
      r.scale.set(rnd(0.6, 1.2), rnd(0.5, 0.9), rnd(0.6, 1.2));
      r.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    }
  }
}

function segment(chunk, zc, len) {
  mesh(box(9, 0.7, len), M.path, 0, -0.4, zc, chunk);
  for (const s of [-1, 1]) {
    mesh(box(0.5, 5.6, len), M.wall, s * 4.7, -2.2, zc, chunk);
    mesh(box(0.7, 0.3, len), M.stone, s * 4.7, 0.75, zc, chunk);
  }
  dressPath(chunk, zc, len);
}

function addItem(chunk, obj) {
  chunk.add(obj);
  chunk.userData.items.push(obj);
  return obj;
}

function makeCoin(chunk, x, y, z) {
  const c = new THREE.Mesh(G.coin, M.gold);
  c.position.set(x, y, z);
  c.userData = { type: "coin", baseY: y };
  return addItem(chunk, c);
}

function makeKey(chunk, x, z) {
  const k = new THREE.Group();
  k.position.set(x, 1.8, z);
  mesh(G.keyRing, M.gold, 0, 0.55, 0, k);
  mesh(box(0.14, 0.9, 0.14), M.gold, 0, -0.1, 0, k);
  mesh(box(0.4, 0.14, 0.14), M.gold, 0.2, -0.45, 0, k);
  mesh(box(0.3, 0.14, 0.14), M.gold, 0.15, -0.2, 0, k);
  k.scale.setScalar(1.3);
  k.userData = { type: "key", baseY: 1.8 };
  return addItem(chunk, k);
}

function makePower(chunk, x, z) {
  const kind = ["speed", "shield", "magnet"][Math.floor(Math.random() * 3)];
  const p = new THREE.Mesh(G.power, M.powers[kind]);
  p.position.set(x, 1.8, z);
  p.userData = { type: "power", kind, baseY: 1.8 };
  return addItem(chunk, p);
}

function makeBlock(chunk, x, z) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  mesh(box(1.9, 1.2, 1.2), M.stone, 0, 0.55, 0, b, true);
  mesh(box(2.0, 0.2, 1.3), M.dark, 0, 1.2, 0, b, true);
  mesh(box(1.5, 0.1, 0.9), M.moss, 0, 1.35, 0, b);
  b.userData = { type: "block" };
  return addItem(chunk, b);
}

function makeBeam(chunk, z) {
  const b = new THREE.Group();
  b.position.set(0, 0, z);
  for (const s of [-1, 1]) mesh(box(0.7, 2.8, 0.7), M.stone, s * 4.2, 1.3, 0, b, true);
  mesh(box(9.2, 0.6, 0.8), M.wood, 0, 2.4, 0, b, true);
  mesh(box(9.0, 0.12, 0.6), M.moss, 0, 2.75, 0, b);
  b.userData = { type: "beam" };
  return addItem(chunk, b);
}

function fillSlot(chunk, z, gap) {
  const lane = LANES[Math.floor(Math.random() * 3)];
  const r = Math.random();

  if (sinceKey >= 4 && keys < 5 && Math.abs(z) < 1) {
    makeKey(chunk, lane, z);
    sinceKey = 0;
  } else if (r < 0.34) {
    if (Math.random() < 0.55) makeBlock(chunk, lane, z);
    else makeBeam(chunk, z);
  } else if (r < 0.74) {
    for (const dz of [-2, 0, 2]) makeCoin(chunk, lane, 1.5, z + dz);
  } else if (r < 0.84) {
    makePower(chunk, lane, z);
  }
}

function createChunk(z, safe = false) {
  const chunk = new THREE.Group();
  chunk.position.z = z;
  chunk.userData.items = [];
  scene.add(chunk);

  const id = chunkId++;
  const gap = !safe && Math.random() < 0.2;
  chunk.userData.gap = gap;

  if (!gap) {
    segment(chunk, 0, L);
  } else {
    const len = (L - GAP) / 2;
    segment(chunk, -L / 2 + len / 2, len);
    segment(chunk, L / 2 - len / 2, len);
    const lane = LANES[Math.floor(Math.random() * 3)];
    for (const dz of [-1.6, 0, 1.6]) makeCoin(chunk, lane, 2.6 + (dz === 0 ? 0.5 : 0), dz);
  }

  // Dense jungle, overgrowth and ruins on both sides
  for (const s of [-1, 1]) {
    addTree(chunk, s * rnd(8, 12), rnd(-L / 2, L / 2), rnd(1.2, 2.0), true);
    addTree(chunk, s * rnd(15, 26), rnd(-L / 2, L / 2), rnd(1.6, 2.4), false);
    addOverhang(chunk, s);
    if (Math.random() < 0.4) addRuinPillar(chunk, s * rnd(6.4, 7.6), rnd(-L / 2 + 2, L / 2 - 2));
    if (Math.random() < 0.3) addTotem(chunk, s, rnd(-L / 2 + 3, L / 2 - 3));
    if (Math.random() < 0.45) addPathRoot(chunk, s, rnd(-L / 2 + 2, L / 2 - 2));
  }
  if (id % 4 === 0) addArch(chunk, -L / 2 + 1);

  if (!safe) {
    sinceKey++;
    for (const z0 of gap ? [-8.5, 8.5] : [-8, 0, 8]) fillSlot(chunk, z0, gap);
  }

  chunks.push(chunk);
  return chunk;
}

function removeChunk(chunk) {
  scene.remove(chunk);   // geometries and materials are shared, so nothing to dispose
}

// ==========================================
// GAME STATE
// ==========================================

const GRAVITY = 25;
const JUMP_POWER = 11;

let started = false, paused = false, ended = false;
let hearts = 3, coins = 0, keys = 0;
let distance = 0, elapsed = 0, runTime = 0;
let gameSpeed = BASE_SPEED;
let monsterDist = 9;
let lane = 1;
let isJumping = false, jumpVel = 0;
let slideT = 0, dashT = 0, invuln = 0;
const power = { speed: 0, shield: 0, magnet: 0 };

const clock = new THREE.Clock();
let msgTimer;

function say(text, ms = 2200) {
  const m = $("message");
  m.textContent = text;
  m.style.transition = "opacity 0.4s";
  m.style.opacity = 1;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => (m.style.opacity = 0), ms);
}

function score() {
  return Math.floor(distance + coins * 10 + keys * 100);
}

// ==========================================
// PLAYER ACTIONS
// ==========================================

function jump() {
  if (!started || paused || ended || isJumping) return;
  isJumping = true;
  jumpVel = JUMP_POWER;
  slideT = 0;
}

function slide() {
  if (!started || paused || ended) return;
  if (isJumping) jumpVel = -20;   // fast fall into slide
  slideT = 0.7;
}

function dash() {
  if (!started || paused || ended) return;
  dashT = 1.2;
}

function moveLane(dir) {
  if (!started || paused || ended) return;
  lane = Math.max(0, Math.min(2, lane + dir));
}

document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;   // let people type in the login form
  const k = e.code;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();

  if (k === "Space" || k === "ArrowUp" || k === "KeyW") jump();
  else if (k === "ArrowDown" || k === "KeyS") slide();
  else if (k === "ArrowLeft" || k === "KeyA") moveLane(-1);
  else if (k === "ArrowRight" || k === "KeyD") moveLane(1);
  else if (k === "ShiftLeft" || k === "ShiftRight") dash();
  else if (k === "KeyP" || k === "Escape") togglePause();
});

// Touch: buttons + swipe
document.querySelectorAll("[data-action]").forEach((b) => {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const a = b.dataset.action;
    if (a === "jump") jump();
    if (a === "slide") slide();
    if (a === "dash") dash();
  });
});

let touchStart = null;
game.addEventListener("touchstart", (e) => {
  if (e.target.closest("button")) return;
  touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });

game.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const dx = e.changedTouches[0].clientX - touchStart.x;
  const dy = e.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) jump();
  else slide();
}, { passive: true });

// ==========================================
// DAMAGE, PICKUPS, END STATES
// ==========================================

function showHearts() {
  $("hearts").textContent =
    Array.from({ length: 3 }, (_, i) => (i < hearts ? "❤️" : "🖤")).join(" ");
}

function hurt(reason) {
  if (invuln > 0 || ended) return;

  if (power.shield > 0) {
    power.shield = 0;
    invuln = 1;
    say("🛡 Shield absorbed the hit!");
    return;
  }

  hearts--;
  invuln = 1.8;
  monsterDist = Math.max(2.5, monsterDist - 2.5);
  showHearts();
  say(reason + " The guardian is closing in!");

  if (hearts <= 0) endGame(false);
}

function collect(item) {
  const t = item.userData.type;
  item.visible = false;
  item.userData.done = true;

  if (t === "coin") coins++;

  if (t === "key") {
    keys++;
    $("keys").textContent = `${keys} / 5`;
    say(`🗝 Key ${keys} of 5!`);
    if (keys >= 5) endGame(true);
  }

  if (t === "power") {
    const k = item.userData.kind;
    power[k] = k === "shield" ? 10 : k === "speed" ? 6 : 8;
    say({ speed: "⚡ Speed boost!", shield: "🛡 Shield on!", magnet: "🧲 Coin magnet!" }[k]);
  }
}

function endGame(won) {
  if (ended) return;
  ended = true;

  $("overlayTitle").textContent = won ? "PORTAL OPENED!" : "GAME OVER";
  $("overlayText").textContent = won
    ? `You found the lost crystal and escaped! Score ${score()}`
    : `The guardian caught you. Score ${score()} · ${Math.floor(distance)} m · ${keys}/5 keys`;
  $("startButton").textContent = won ? "PLAY AGAIN" : "RUN AGAIN";
  $("overlay").style.display = "flex";
  renderAuth();

  const final = score();
  saveLocalBest(final);
  refreshBoard(final);
  if (currentUser) submitScore(currentUser, final).then(() => refreshBoard(final)).catch(() => {});
}

// ==========================================
// START, PAUSE, RESET
// ==========================================

function resetRun() {
  chunks.forEach(removeChunk);
  chunks.length = 0;

  hearts = 3; coins = 0; keys = 0;
  distance = 0; elapsed = 0; runTime = 0;
  monsterDist = 9; lane = 1;
  isJumping = false; jumpVel = 0;
  slideT = 0; dashT = 0; invuln = 0; sinceKey = 0;
  power.speed = power.shield = power.magnet = 0;
  ended = false;

  hero.position.set(0, 0, 5);
  hero.scale.set(1, 1, 1);
  hero.visible = true;
  monster.position.set(0, 0, 5 + monsterDist);

  for (let i = -1; i < AHEAD; i++) createChunk(-i * L, i <= 1);

  $("keys").textContent = "0 / 5";
  showHearts();
}

function startGame() {
  resetRun();
  started = true;
  paused = false;
  $("overlay").style.display = "none";
  $("pauseButton").textContent = "Ⅱ";
  say("Run! The temple guardian is coming!", 3000);
  clock.getDelta();
}

function togglePause() {
  if (!started || ended) return;
  paused = !paused;
  $("pauseButton").textContent = paused ? "▶" : "Ⅱ";
  $("pauseButton").blur();
  $("overlayTitle").textContent = paused ? "PAUSED" : "TEMPLE DASH";
  $("overlayText").textContent = "Take a breath. The jungle will wait.";
  $("startButton").textContent = "RESUME";
  $("overlay").style.display = paused ? "flex" : "none";
  renderAuth();
  clock.getDelta();
}

$("startButton").addEventListener("click", () => {
  if (started && paused) togglePause();
  else startGame();
  $("startButton").blur();
});
$("pauseButton").addEventListener("click", togglePause);

// ==========================================
// EMAIL LOGIN (Firebase Authentication)
// ==========================================

let currentUser = null;
let guest = false;

function authMsg(text, ok = false) {
  const el = $("authError");
  el.textContent = text || "";
  el.style.color = ok ? "#9be28f" : "";
}

function renderAuth() {
  const midRun = started && !ended;
  const signedIn = !!currentUser;
  const canPlay = !authEnabled || signedIn || guest || midRun;

  $("authBox").style.display = midRun || !authEnabled ? "none" : "block";
  $("authForm").style.display = signedIn || guest ? "none" : "block";
  $("startButton").style.display = canPlay ? "block" : "none";
  $("scoreBoard").style.display = midRun ? "none" : "block";

  const box = $("authUser");
  box.textContent = "";
  if (signedIn || guest) {
    const label = document.createElement("span");
    label.textContent = signedIn ? `Signed in as ${currentUser.email}` : "Playing as guest";
    const btn = document.createElement("button");
    btn.className = "auth-link";
    btn.textContent = signedIn ? "Log out" : "Log in";
    btn.onclick = async () => {
      if (signedIn) await logOut();
      guest = false;
      authMsg("");
      renderAuth();
    };
    box.append(label, btn);
  }
}

async function refreshBoard(lastScore) {
  const el = $("scoreBoard");
  el.textContent = "";
  const line = document.createElement("div");
  line.className = "board-line";
  line.textContent = (lastScore !== undefined ? `Score ${lastScore} · ` : "") + `Best ${localBest()}`;
  el.append(line);
  try {
    const rows = await topScores(5);
    if (!rows.length) return;
    const title = document.createElement("div");
    title.className = "board-title";
    title.textContent = "Top runners";
    const list = document.createElement("ol");
    rows.forEach((r) => {
      const li = document.createElement("li");
      li.textContent = `${r.name}: ${r.best}`;   // textContent keeps names safe
      list.append(li);
    });
    el.append(title, list);
  } catch { /* offline or rules not set yet: local best still shows */ }
}

async function authAction(fn) {
  const email = $("authEmail").value.trim();
  const pass = $("authPass").value;
  if (!email || !pass) return authMsg("Enter your email and password.");

  document.querySelectorAll(".auth-btn").forEach((b) => (b.disabled = true));
  authMsg("");
  try {
    await fn(email, pass);
    $("authPass").value = "";
  } catch (err) {
    authMsg(friendlyError(err));
  } finally {
    document.querySelectorAll(".auth-btn").forEach((b) => (b.disabled = false));
  }
}

$("loginBtn").addEventListener("click", () => authAction(logIn));
$("signupBtn").addEventListener("click", () => authAction(signUp));
$("guestBtn").addEventListener("click", () => { guest = true; renderAuth(); });
$("authPass").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("loginBtn").click();
});
$("forgotBtn").addEventListener("click", async () => {
  const email = $("authEmail").value.trim();
  if (!email) return authMsg("Type your email first, then tap Forgot password.");
  try {
    await resetPass(email);
    authMsg("Reset link sent. Check your inbox.", true);
  } catch (err) {
    authMsg(friendlyError(err));
  }
});

watchAuth((user) => {
  currentUser = user;
  if (user) guest = false;
  renderAuth();
  refreshBoard();
});

// ==========================================
// UPDATE LOGIC
// ==========================================

function updateWorld(delta) {
  updateMotes(delta);
  chunks.forEach((c) => (c.position.z += gameSpeed * delta));

  while (chunks[0] && chunks[0].position.z > 50) removeChunk(chunks.shift());

  while (chunks[chunks.length - 1].position.z > -L * (AHEAD - 1)) {
    createChunk(chunks[chunks.length - 1].position.z - L);
  }
}

function updateCollisions(delta) {
  const hz = hero.position.z;
  const hx = hero.position.x;
  const sliding = slideT > 0;

  for (const chunk of chunks) {
    const cz = chunk.position.z;

    // gap check
    if (chunk.userData.gap) {
      const local = hz - cz;
      if (Math.abs(local) < GAP / 2 - 0.3 && hero.position.y < 0.3) {
        hurt("You fell into a gap!");
        if (!ended) { isJumping = true; jumpVel = 13; }
      }
    }

    for (const item of chunk.userData.items) {
      const u = item.userData;
      if (u.done) continue;

      const dz = cz + item.position.z - hz;
      const magnetic = power.magnet > 0 && (u.type === "coin") && Math.abs(dz) < 11;

      if (magnetic) {
        item.position.x += (hx - item.position.x) * Math.min(1, delta * 9);
        item.position.y += (hero.position.y + 1.4 - item.position.y) * Math.min(1, delta * 9);
        u.baseY = item.position.y;
      }

      if (Math.abs(dz) > 1.6) continue;
      const dx = Math.abs(item.position.x - hx);

      if (u.type === "coin" || u.type === "key" || u.type === "power") {
        if (dx < 1.3 || magnetic) collect(item);
      } else if (u.type === "block") {
        if (dx < 1.4 && Math.abs(dz) < 1.1 && hero.position.y < 1.1 && !u.hit) {
          u.hit = true;
          hurt("You tripped on a stone block!");
        }
      } else if (u.type === "beam") {
        if (Math.abs(dz) < 0.8 && !sliding && !u.hit) {
          u.hit = true;
          hurt("You hit the temple beam!");
        }
      }
    }
  }
}

function animateItems() {
  for (const chunk of chunks) {
    const cz = chunk.position.z;
    if (cz < -L * 5 || cz > 40) continue;
    for (const item of chunk.userData.items) {
      const u = item.userData;
      if (u.done) continue;
      if (u.type === "coin" || u.type === "key") {
        item.rotation.y = runTime * 3;
        item.position.y = u.baseY + Math.sin(runTime * 3 + item.position.x) * 0.12;
      } else if (u.type === "power") {
        item.rotation.y = runTime * 2;
        item.rotation.x = runTime;
      }
    }
    chunk.children.forEach((c) => {
      if (c.userData.flicker) c.scale.setScalar(1 + Math.sin(runTime * 14 + c.position.x) * 0.15);
    });
  }
}

function animateHero(t) {
  const cycle = t * 13;
  const air = isJumping;
  const sliding = slideT > 0;

  heroLegs.forEach((leg, i) => {
    leg.rotation.x = air ? (i ? -0.7 : 0.5) : sliding ? 1.0 : Math.sin(cycle + i * Math.PI) * 0.85;
  });
  heroArms.forEach((arm, i) => {
    arm.rotation.x = air ? -2.2 : Math.sin(cycle + i * Math.PI + Math.PI) * 0.7;
    arm.rotation.z = (i === 0 ? -1 : 1) * 0.12;
  });

  torso.position.y = 1.65 + (air ? 0 : Math.abs(Math.sin(cycle)) * 0.06);
  head.rotation.z = Math.sin(t * 4) * 0.025;
  ponytail.rotation.x = -0.65 + Math.sin(t * 12) * 0.18;
  capeGroup.rotation.x = air ? 0.5 : Math.sin(t * 9) * 0.12;
}

function animateMonster(t) {
  const cycle = t * 11;
  monsterLegs.forEach((leg, i) => {
    leg.rotation.x = Math.sin(cycle + (i % 2) * Math.PI + (i > 1 ? Math.PI / 2 : 0)) * 0.65;
  });
  monster.position.y = Math.abs(Math.sin(cycle * 2)) * 0.12;
  wolfHead.rotation.x = Math.sin(t * 7) * 0.06;
  tailGroup.rotation.x = -0.12 + Math.sin(t * 5) * 0.22;
  tailGroup.rotation.z = Math.sin(t * 4) * 0.18;
}

function updateHUD() {
  $("score").textContent = coins;
  $("distance").textContent = Math.floor(distance);

  const m = Math.floor(elapsed / 60);
  const s = Math.floor(elapsed % 60);
  $("timer").textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  $("speed").textContent = (gameSpeed / BASE_SPEED).toFixed(1) + "x";

  const f = (v) => (v > 0 ? Math.ceil(v) + "s" : "0");
  $("powerStatus").textContent = `⚡ ${f(Math.max(power.speed, dashT))} 🛡 ${f(power.shield)} 🧲 ${f(power.magnet)}`;

  $("monsterBar").style.width = Math.max(5, Math.min(100, ((11 - monsterDist) / 9) * 100)) + "%";
}

function update(delta) {
  elapsed += delta;
  runTime += delta;

  // timers
  invuln = Math.max(0, invuln - delta);
  slideT = Math.max(0, slideT - delta);
  dashT = Math.max(0, dashT - delta);
  for (const k in power) power[k] = Math.max(0, power[k] - delta);

  // speed ramps up over distance
  const boost = power.speed > 0 || dashT > 0 ? 1.5 : 1;
  gameSpeed = (BASE_SPEED + Math.min(distance * 0.004, 12)) * boost;
  distance += gameSpeed * delta * 0.5;

  // lane + jump
  hero.position.x += (LANES[lane] - hero.position.x) * Math.min(1, delta * 14);

  if (isJumping) {
    hero.position.y += jumpVel * delta;
    jumpVel -= GRAVITY * delta;
    if (hero.position.y <= 0) {
      hero.position.y = 0;
      jumpVel = 0;
      isJumping = false;
    }
  }

  hero.scale.y += ((slideT > 0 ? 0.55 : 1) - hero.scale.y) * Math.min(1, delta * 20);
  hero.visible = invuln <= 0 || Math.floor(runTime * 14) % 2 === 0;

  updateWorld(delta);
  updateCollisions(delta);
  animateItems();
  animateHero(runTime);

  // monster chases, recovers slowly after a hit
  monsterDist = Math.min(9, monsterDist + delta * 0.35);
  monster.position.z = hero.position.z + monsterDist;
  monster.position.x += (hero.position.x - monster.position.x) * Math.min(1, delta * 2);
  animateMonster(runTime);

  // camera follows lane smoothly
  camera.position.x += (hero.position.x * 0.45 - camera.position.x) * Math.min(1, delta * 4);
  camera.lookAt(hero.position.x * 0.3, 1.8, -10);

  updateHUD();
}

// ==========================================
// MAIN LOOP
// ==========================================

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  if (started && !paused && !ended) update(delta);
  else if (!started) {
    // idle menu: monster and hero breathe while waiting
    const t = clock.elapsedTime;
    animateHero(t);
    animateMonster(t);
  }

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==========================================
// INITIALIZE
// ==========================================

resetRun();
camera.lookAt(0, 1.8, -10);
animate();

console.log("Temple Dash is ready!");
