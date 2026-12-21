/* Shared realistic 3D scene for HVAC Module 1: a furnished room with a wall-mounted
   split AC, and the outdoor unit on its pad outside. Physically based materials,
   image-based lighting, soft shadows.
   mode 'entry' (screen 1): first-person walk into the room, tap the AC to switch it on.
   mode 'walk'  (screen 4): orbit the cut-away site and follow the refrigerant loop. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = {
  hot: new THREE.Color('#e5484d'),   // high-pressure hot gas
  warm: new THREE.Color('#f59e0b'),  // high-pressure warm liquid
  cold: new THREE.Color('#0ea5e9'),  // low-pressure cold mix
  cool: new THREE.Color('#6366f1')   // low-pressure cool vapor
};

/* The four stops, with what a technician's gauges would show (typical R-410A, 95°F day). */
export const STOPS = [
  { key: 'comp', name: 'Compressor', state: 'Hot gas, high pressure', psi: '≈ 365 psig', temp: '≈ 160°F leaving' },
  { key: 'cond', name: 'Condenser coil', state: 'Gas condenses to warm liquid', psi: '≈ 365 psig', temp: '≈ 110°F condensing' },
  { key: 'eev', name: 'Expansion valve', state: 'Pressure drops, cold mix', psi: '≈ 118 psig after', temp: '≈ 40°F' },
  { key: 'evap', name: 'Evaporator coil', state: 'Boils to cool vapor', psi: '≈ 118 psig', temp: '≈ 40°F boiling' }
];

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

/* small procedural textures so surfaces don't look flat */
function plasterTex() {
  return tex(512, 512, (g, w, h) => {
    g.fillStyle = '#f1ede7'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9000; k++) { const v = 228 + Math.random() * 24 | 0; g.fillStyle = 'rgba(' + v + ',' + (v - 3) + ',' + (v - 8) + ',.35)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  }, [3, 2]);
}
function rugTex() {
  return tex(512, 360, (g, w, h) => {
    g.fillStyle = '#e8dccb'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b5524b'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44);
    g.strokeStyle = '#3d4f63'; g.lineWidth = 4; g.strokeRect(42, 42, w - 84, h - 84);
    g.fillStyle = 'rgba(61,79,99,.35)';
    for (let x = 80; x < w - 60; x += 48) for (let y = 80; y < h - 60; y += 48) { g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 12, y); g.lineTo(x, y + 12); g.lineTo(x - 12, y); g.closePath(); g.fill(); }
    for (let k = 0; k < 5000; k++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.12 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1, 2); }
  });
}
function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t;
}
function noise(g, w, h, base, amt, n) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const a = Math.random() * amt; g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
const woodTex = () => tex(1024, 1024, (g, w, h) => {
  const rows = 8, ph = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r * 173) % 400;
    while (x < w) {
      const len = 260 + Math.random() * 260, l = 40 + Math.random() * 10, hue = 28 + Math.random() * 6;
      g.fillStyle = `hsl(${hue},38%,${l}%)`; g.fillRect(x, r * ph, len, ph);
      for (let k = 0; k < 14; k++) { g.strokeStyle = `hsla(${hue},40%,${l - 10}%,${0.15 + Math.random() * 0.2})`; g.lineWidth = 1 + Math.random() * 1.5; const y = r * ph + Math.random() * ph; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + 4, x + len * 0.6, y - 4, x + len, y + 2); g.stroke(); }
      g.fillStyle = 'rgba(40,24,10,.55)'; g.fillRect(x, r * ph, 2, ph); x += len;
    }
    g.fillStyle = 'rgba(40,24,10,.6)'; g.fillRect(0, r * ph, w, 2);
  }
}, [2.2, 1.8]);
const concreteTex = () => tex(256, 256, (g, w, h) => noise(g, w, h, '#b9b6ae', 0.08, 5000), [3, 3]);
const grassTex = () => tex(256, 256, (g, w, h) => { noise(g, w, h, '#7d9a55', 0.12, 9000); }, [10, 10]);
const skyTex = () => tex(512, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9cc9ef'); s.addColorStop(0.6, '#dcebf7'); s.addColorStop(1, '#eef4ea'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#6f9a5a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(i * 64 + 20, h * 0.78, 60, 70 + (i % 3) * 18, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#5c8648'; g.fillRect(0, h * 0.84, w, h * 0.16);
});
const ledTex = txt => tex(128, 64, (g, w, h) => { g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h); g.fillStyle = '#7dd3fc'; g.font = '700 40px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); });

export function mount(host, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const entry = opts.mode === 'entry';
  const W = () => host.clientWidth || 640, H = () => host.clientHeight || 360;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min((devicePixelRatio || 1) * (window.STAGE_SCALE || 1), 2.5));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.xr.enabled = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.setSize(W(), H());
  Object.assign(labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  host.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e7edf4');
  scene.fog = new THREE.Fog('#e7edf4', 14, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(entry ? 50 : 40, W() / H(), 0.05, 80);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.0; controls.maxDistance = 10;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.autoRotateSpeed = 0.5;
  controls.listenToKeyEvents(opts.keyTarget || host);
  if (entry) controls.enabled = false;
  controls.addEventListener('start', () => { if (opts.onLook) opts.onLook(); });

  /* light: soft sky, warm sun through the window, a little fill */
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9c2b6', entry ? 0.55 : 0.8));
  const sun = new THREE.DirectionalLight('#fff1dc', 2.6);
  sun.position.set(-4.5, 6.5, -7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.target.position.set(-1, 0, 0.5); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#dbe8ff', 0.6); fill.position.set(6, 5, 6); scene.add(fill);
  if (entry) { const lamp = new THREE.PointLight('#ffe2b8', 6, 6, 2); lamp.position.set(-2.2, 2.5, 0.4); scene.add(lamp); }

  const shells = []; // made see-through in X-ray view
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o));
  const add = (geo, m, x, y, z, o = {}) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = o.cast !== false; me.receiveShadow = true; (o.to || scene).add(me); return me; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 4, r);

  /* outside: lawn, patio, sky backdrop */
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(30, 64), std('#ffffff', { map: grassTex() })); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.01; lawn.receiveShadow = true; scene.add(lawn);
  add(B(3.6, 0.04, 4.2), std('#ffffff', { map: concreteTex() }), 1.86, 0.0, 0.3, { cast: false });
  const pad = add(RB(1.3, 0.1, 0.8, 0.02), std('#a9a69f', { map: concreteTex() }), 1.5, 0.05, 0.05);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: skyTex(), fog: false, toneMapped: false })); sky.position.set(-2.2, 2.6, -6.5); scene.add(sky);

  /* the room (inside is x < 0) */
  const plaster = plasterTex();
  const wallM = std('#f4f0ea', { roughness: 0.95, map: plaster, bumpMap: plaster, bumpScale: 0.6 });
  add(B(4.4, 0.04, 3.6), std('#ffffff', { map: woodTex(), roughness: 0.55 }), -2.2, 0.02, 0.3);
  // shared wall with the AC (x = 0)
  const wall = add(B(0.16, 2.8, 3.6), wallM.clone(), 0, 1.4, 0.3);
  wall.material.color.set('#ebe4d9');
  // in the walk-through the shared wall is a see-through cutaway, so both units show at once
  if (entry) shells.push(wall); else { wall.material.transparent = true; wall.material.opacity = 0.16; wall.material.depthWrite = false; wall.castShadow = false; }
  // back wall with a window (z = -1.5)
  const wz = -1.55, wy0 = 0.85, wy1 = 2.25, wx0 = -3.3, wx1 = -1.7;
  add(B(4.4 - (wx1 - (-4.4)) + 0, 2.8, 0.1), wallM, (wx1 + 0) / 2, 1.4, wz);            // right of window
  add(B(wx0 + 4.4, 2.8, 0.1), wallM, (-4.4 + wx0) / 2, 1.4, wz);                         // left of window
  add(B(wx1 - wx0, wy0, 0.1), wallM, (wx0 + wx1) / 2, wy0 / 2, wz);                      // below
  add(B(wx1 - wx0, 2.8 - wy1, 0.1), wallM, (wx0 + wx1) / 2, (2.8 + wy1) / 2, wz);        // above
  const frameM = std('#fafafa', { roughness: 0.4 });
  [[wx0, null], [wx1, null], [(wx0 + wx1) / 2, null]].forEach(([x]) => add(B(0.05, wy1 - wy0, 0.12), frameM, x, (wy0 + wy1) / 2, wz));
  [wy0, wy1].forEach(y => add(B(wx1 - wx0 + 0.05, 0.05, 0.12), frameM, (wx0 + wx1) / 2, y, wz));
  add(B(wx1 - wx0 + 0.2, 0.04, 0.22), frameM, (wx0 + wx1) / 2, wy0 - 0.02, wz + 0.08);  // sill
  const glass = new THREE.Mesh(B(wx1 - wx0, wy1 - wy0, 0.01), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transmission: 0.9, transparent: true, opacity: 0.25 }));
  glass.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, wz); scene.add(glass);
  // skirting boards
  add(B(4.4, 0.1, 0.02), frameM, -2.2, 0.05, -1.49, { cast: false });
  add(B(0.02, 0.1, 3.6), frameM, -0.09, 0.05, 0.3, { cast: false });
  if (entry) {
    add(B(4.6, 0.06, 3.8), std('#f7f5f1'), -2.2, 2.83, 0.3, { cast: true });               // ceiling
    add(B(0.1, 2.8, 3.6), wallM, -4.45, 1.4, 0.3);                                          // far wall
    const pendant = add(new THREE.CylinderGeometry(0.22, 0.28, 0.18, 32, 1, true), std('#f5efe6', { side: THREE.DoubleSide, roughness: 0.6 }), -2.2, 2.55, 0.4, { cast: false });
    pendant.material.emissive = new THREE.Color('#ffe8c7'); pendant.material.emissiveIntensity = 0.4;
  }
  if (entry) {
    // framed print on the back wall, floor lamp, side console
    const art = tex(512, 360, (g, w, h) => {
      const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f6e7d3'); s.addColorStop(1, '#e9d2b5'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c96f4a'; g.beginPath(); g.arc(w * 0.68, h * 0.38, 62, 0, 7); g.fill();
      g.fillStyle = '#5f7f73'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.3, h * 0.45, w * 0.62, h * 0.8); g.quadraticCurveTo(w * 0.82, h * 0.62, w, h * 0.78); g.lineTo(w, h); g.fill();
      g.fillStyle = '#3d5a51'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.45, h * 0.7, w, h * 0.92); g.lineTo(w, h); g.fill();
    });
    add(RB(0.86, 0.62, 0.035, 0.01), std('#2b2b2b', { roughness: 0.5 }), -0.95, 1.62, -1.48);
    const print = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.52), new THREE.MeshStandardMaterial({ map: art, roughness: 0.8 })); print.position.set(-0.95, 1.62, -1.46); scene.add(print);
    const brass = std('#b08d57', { metalness: 0.8, roughness: 0.35 });
    add(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 32), brass, -3.85, 0.05, -1.15);
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.45, 12), brass, -3.85, 0.78, -1.15);
    const shade = add(new THREE.CylinderGeometry(0.15, 0.22, 0.28, 32, 1, true), std('#f7efe2', { side: THREE.DoubleSide, roughness: 0.9, emissive: new THREE.Color('#ffe0b0'), emissiveIntensity: 0.55 }), -3.85, 1.55, -1.15, { cast: false });
    const lampL = new THREE.PointLight('#ffd9a6', 2.2, 3.5, 2); lampL.position.set(-3.85, 1.45, -1.1); scene.add(lampL); void shade;
    add(RB(0.9, 0.5, 0.36, 0.02), std('#efe9df', { roughness: 0.6 }), -0.62, 0.27, 1.55);
    add(new THREE.CylinderGeometry(0.07, 0.09, 0.24, 24), std('#2f6f8f', { roughness: 0.3 }), -0.82, 0.64, 1.55);
    add(RB(0.26, 0.04, 0.2, 0.01), std('#c96f4a', { roughness: 0.7 }), -0.45, 0.54, 1.55);
  }
  // rug, sofa, coffee table, plant
  add(RB(2.3, 0.015, 1.6, 0.006), std('#d7cfc2', { roughness: 1 }), -2.4, 0.05, -0.1, { cast: false });
  const fab = std('#55657a', { roughness: 1 }), fab2 = std('#6b7b90', { roughness: 1 });
  const sofa = new THREE.Group(); sofa.position.set(-2.5, 0, -1.08); scene.add(sofa);
  add(RB(1.9, 0.34, 0.8, 0.06), fab, 0, 0.27, 0, { to: sofa });
  add(RB(1.9, 0.5, 0.2, 0.06), fab, 0, 0.6, -0.3, { to: sofa });
  add(RB(0.18, 0.5, 0.8, 0.06), fab, -0.95, 0.42, 0, { to: sofa }); add(RB(0.18, 0.5, 0.8, 0.06), fab, 0.95, 0.42, 0, { to: sofa });
  add(RB(0.82, 0.14, 0.62, 0.06), fab2, -0.43, 0.5, 0.05, { to: sofa }); add(RB(0.82, 0.14, 0.62, 0.06), fab2, 0.43, 0.5, 0.05, { to: sofa });
  add(RB(0.42, 0.36, 0.12, 0.06), std('#d9a066', { roughness: 1 }), -0.6, 0.72, -0.16, { to: sofa });
  const woodDark = std('#5a3d29', { roughness: 0.5 });
  add(RB(1.0, 0.05, 0.55, 0.02), woodDark, -2.4, 0.42, 0.05);
  [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]].forEach(([x, z]) => add(B(0.04, 0.4, 0.04), woodDark, -2.4 + x, 0.2, 0.05 + z));
  add(new THREE.CylinderGeometry(0.16, 0.12, 0.36, 24), std('#e7e1d8', { roughness: 0.6 }), -0.55, 0.18, -1.15);
  const leaf = std('#3f7a3a', { roughness: 0.8 });
  for (let i = 0; i < 9; i++) { const l = add(new THREE.SphereGeometry(0.14 + (i % 3) * 0.03, 16, 12), leaf, -0.55 + Math.cos(i * 1.3) * 0.12, 0.5 + (i % 4) * 0.14, -1.15 + Math.sin(i * 1.3) * 0.12); l.scale.y = 1.3; }

  /* ---------- the lived-in living room ---------- */
  const oak = std('#ffffff', { map: woodTex(), roughness: 0.5 });
  const white = std('#fbfaf7', { roughness: 0.45 });
  // patterned rug on top of the plain one
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), std('#ffffff', { map: rugTex(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-2.4, 0.062, -0.1); rug.receiveShadow = true; scene.add(rug);
  // TV unit and wall-mounted TV under the AC
  add(RB(0.42, 0.46, 1.7, 0.02), oak, -0.32, 0.25, 0.15);
  [-0.42, 0.15, 0.72].forEach(z => add(B(0.005, 0.3, 0.5), std('#8a6a4c', { roughness: 0.6 }), -0.532, 0.26, z, { cast: false }));
  [-0.42, 0.15, 0.72].forEach(z => add(B(0.02, 0.015, 0.12), std('#c9a46a', { metalness: 0.8, roughness: 0.3 }), -0.54, 0.4, z, { cast: false }));
  add(RB(0.05, 0.64, 1.12, 0.012), std('#15181d', { roughness: 0.4 }), -0.115, 1.06, 0.15);
  const screenM = new THREE.MeshPhysicalMaterial({ color: '#0b0e13', roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, map: tex(256, 160, (g, w, h) => { const t = g.createLinearGradient(0, 0, w, h); t.addColorStop(0, '#1c2533'); t.addColorStop(0.5, '#0b0e13'); t.addColorStop(1, '#141a24'); g.fillStyle = t; g.fillRect(0, 0, w, h); }) });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.6), screenM); scr.position.set(-0.142, 1.06, 0.15); scr.rotation.y = -Math.PI / 2; scene.add(scr);
  // things on the TV unit
  add(new THREE.CylinderGeometry(0.06, 0.045, 0.22, 24), std('#d8cbb8', { roughness: 0.4 }), -0.32, 0.59, -0.5);
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), std('#7c8b5c'), -0.32 + (i - 1) * 0.02, 0.8, -0.5 + (i - 1) * 0.02, { cast: false });
  [['#c96f4a', 0.05], ['#2f6f8f', 0.04], ['#e9d9bf', 0.045]].forEach(([c, h], i) => add(RB(0.2, h, 0.28, 0.006), std(c, { roughness: 0.8 }), -0.34, 0.48 + i * 0.045 + h / 2, 0.7));
  // AC pipe cover: a short white duct from the unit into the wall, with its wall cap
  add(RB(0.07, 0.07, 0.3, 0.012), white, -0.125, 2.04, -0.53);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24), white, -0.09, 2.04, -0.7).rotation.z = Math.PI / 2;
  // window curtains, rod and a sheer
  const curtM = std('#efe5d6', { roughness: 1, side: THREE.DoubleSide });
  const curtain = x => {
    const g = new THREE.PlaneGeometry(0.5, 1.75, 30, 1), v = g.attributes.position;
    for (let k = 0; k < v.count; k++) v.setZ(k, Math.sin(v.getX(k) * 38) * 0.035);
    g.computeVertexNormals(); return add(g, curtM, x, 1.58, wz + 0.13);
  };
  curtain(wx0 - 0.22); curtain(wx1 + 0.22);
  const rod = add(new THREE.CylinderGeometry(0.014, 0.014, 2.3, 12), std('#b08d57', { metalness: 0.8, roughness: 0.35 }), (wx0 + wx1) / 2, 2.45, wz + 0.15, { cast: false }); rod.rotation.z = Math.PI / 2;
  const sheer = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0 + 0.1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, roughness: 1, side: THREE.DoubleSide }));
  sheer.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, wz + 0.1); scene.add(sheer);
  // soft daylight spilling in from the window
  const day = new THREE.SpotLight('#fff4e0', 9, 7, 0.7, 0.8, 1.6); day.position.set((wx0 + wx1) / 2, 2.3, wz - 0.6); day.target.position.set(-2.3, 0, 0.6); scene.add(day, day.target);
  // skirting on every wall
  add(B(0.02, 0.1, 3.6), white, -4.38, 0.05, 0.3, { cast: false });
  if (entry) {
    // cornice where the walls meet the ceiling, recessed downlights
    add(B(4.4, 0.07, 0.07), white, -2.2, 2.77, -1.47, { cast: false });
    add(B(0.07, 0.07, 3.6), white, -0.11, 2.77, 0.3, { cast: false });
    add(B(0.07, 0.07, 3.6), white, -4.37, 2.77, 0.3, { cast: false });
    [[-1.1, -0.6], [-3.3, -0.6], [-1.1, 1.2], [-3.3, 1.2]].forEach(([x, z]) => {
      const d = add(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 24), std('#ffffff', { emissive: new THREE.Color('#fff3df'), emissiveIntensity: 1.2 }), x, 2.795, z, { cast: false }); void d;
    });
    // bookshelf on the far wall
    const shelf = new THREE.Group(); shelf.position.set(-4.24, 0, 1.05); scene.add(shelf);
    add(RB(0.3, 1.8, 0.04, 0.008), oak, 0, 0.9, -0.45, { to: shelf }); add(RB(0.3, 1.8, 0.04, 0.008), oak, 0, 0.9, 0.45, { to: shelf });
    add(B(0.02, 1.8, 0.94), white, -0.14, 0.9, 0, { to: shelf, cast: false });
    const BOOK = ['#2f6f8f', '#c96f4a', '#e9d9bf', '#5f7f73', '#d9a066', '#3d4f63', '#b5524b', '#f1ece2'];
    [0.04, 0.46, 0.88, 1.3, 1.76].forEach((y, r) => {
      add(B(0.3, 0.03, 0.9), oak, 0, y, 0, { to: shelf });
      if (r === 4) return;
      let z = -0.4;
      for (let i = 0; z < 0.38; i++) { const t = 0.03 + ((i * 7 + r * 3) % 4) * 0.008, h = 0.24 + ((i * 5 + r) % 4) * 0.03; if (i === 6 + r) { z += 0.12; continue; } add(B(0.2, h, t), std(BOOK[(i + r * 3) % BOOK.length], { roughness: 0.8 }), -0.02, y + 0.015 + h / 2, z + t / 2, { to: shelf, cast: false }); z += t + 0.004; }
    });
    add(new THREE.SphereGeometry(0.07, 20, 14), std('#d8cbb8', { roughness: 0.4 }), -0.02, 1.38, 0.28, { to: shelf });
    // a throw over the sofa arm, a book and mug on the coffee table
    add(RB(0.3, 0.04, 0.7, 0.02), std('#c9b79c', { roughness: 1 }), -1.55, 0.69, -1.05);
    add(RB(0.28, 0.035, 0.2, 0.006), std('#2f6f8f', { roughness: 0.8 }), -2.6, 0.464, 0.1);
    add(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 20), std('#f4efe6', { roughness: 0.4 }), -2.15, 0.49, 0.15);
  }

  /* indoor unit: glossy wall-mounted head */
  const indoor = new THREE.Group(); indoor.position.set(-0.2, 2.15, 0.1); scene.add(indoor);
  const casingM = new THREE.MeshPhysicalMaterial({ color: '#f8f9fb', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: true });
  const casing = add(RB(0.22, 0.3, 0.98, 0.06), casingM, 0, 0, 0, { to: indoor }); shells.push(casing);
  add(B(0.004, 0.004, 0.9), std('#d5d9df'), -0.111, 0.035, 0, { to: indoor, cast: false });           // front panel seam
  add(B(0.05, 0.022, 0.88), std('#2a2f37', { roughness: 0.6 }), -0.085, -0.142, 0, { to: indoor, cast: false }); // air outlet
  const louverPivot = new THREE.Group(); louverPivot.position.set(-0.11, -0.128, 0); indoor.add(louverPivot);
  add(RB(0.07, 0.014, 0.86, 0.006), std('#eef0f3', { roughness: 0.35 }), -0.03, 0, 0, { to: louverPivot });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.036), new THREE.MeshBasicMaterial({ map: ledTex('--'), toneMapped: false }));
  led.position.set(-0.1115, -0.02, 0.33); led.rotation.y = -Math.PI / 2; indoor.add(led);
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.03), new THREE.MeshBasicMaterial({ map: tex(256, 48, (g, w, h) => { g.fillStyle = '#f8f9fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa3ae'; g.font = '700 28px Inter,sans-serif'; g.textBaseline = 'middle'; g.fillText('ATHENA AIR', 6, h / 2); }), transparent: true }));
  brand.position.set(-0.1115, 0.06, -0.33); brand.rotation.y = -Math.PI / 2; indoor.add(brand);
  const evapCoil = new THREE.Group(); indoor.add(evapCoil);
  for (let k = 0; k < 18; k++) add(B(0.12, 0.2, 0.006), std('#a9b8c6', { metalness: 0.7, roughness: 0.3 }), 0.02, 0.02, -0.4 + k * 0.047, { to: evapCoil, cast: false });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 20), std('#5f6b78'), -0.04, -0.05, 0, { to: indoor, cast: false }).rotation.x = Math.PI / 2;
  // line-set cover running down the outside wall
  add(RB(0.09, 2.0, 0.08, 0.02), std('#f1efe9', { roughness: 0.7 }), 0.13, 1.05, 0.44);

  /* outdoor unit: the course's realistic glTF, with a stand-in until it loads */
  const outdoor = new THREE.Group(); outdoor.position.set(1.5, 0.1, 0.05); scene.add(outdoor);
  const standIn = add(RB(0.88, 0.62, 0.34, 0.03), std('#e9ecef', { transparent: true }), 0, 0.31, 0, { to: outdoor }); shells.push(standIn);
  let fanNode = null;
  new GLTFLoader().load(opts.glb || 'assets/outdoor-unit.glb', g => {
    const m = g.scene; const box = new THREE.Box3().setFromObject(m);
    m.position.y = -box.min.y;
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); o.material.transparent = true; if (/Panel|Top|Grille|Base/.test(o.name || o.parent?.name || '')) shells.push(o); } if (o.name === 'Fan') fanNode = o; });
    outdoor.remove(standIn); shells.splice(shells.indexOf(standIn), 1); outdoor.add(m); applyXray();
  }, undefined, () => {});

  /* refrigerant loop path (world space). u runs 0..1 around the loop. */
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const pts = [
    P(1.77, 0.34, 0.12), P(1.77, 0.52, 0.12),
    P(1.62, 0.6, -0.08), P(1.15, 0.6, -0.1),
    P(1.12, 0.52, -0.1), P(1.55, 0.46, -0.12), P(1.12, 0.4, -0.12), P(1.55, 0.32, -0.12), P(1.12, 0.24, -0.12),
    P(1.6, 0.2, 0.02), P(1.72, 0.29, 0.14),
    P(1.96, 0.18, 0.1), P(2.02, 0.14, -0.3),
    P(0.12, 0.14, -0.32), P(0.1, 2.0, -0.32), P(-0.2, 2.1, -0.3),
    P(-0.22, 2.2, -0.2), P(-0.22, 2.06, 0.0), P(-0.22, 2.2, 0.2), P(-0.22, 2.06, 0.4),
    P(-0.2, 2.0, 0.5), P(0.1, 1.95, 0.48), P(0.12, 0.22, 0.4),
    P(1.9, 0.22, 0.38), P(2.0, 0.14, 0.12), P(1.8, 0.18, 0.12)
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1);
  const segU = { comp: 0.0, cond: 0.1, eev: 0.33, evap: 0.62 };
  const colorAt = u => {
    const c = new THREE.Color();
    if (u < 0.1) return c.copy(C.hot);
    if (u < 0.3) return c.copy(C.hot).lerp(C.warm, (u - 0.1) / 0.2);
    if (u < 0.35) return c.copy(C.warm);
    if (u < 0.62) return c.copy(C.cold);
    if (u < 0.8) return c.copy(C.cold).lerp(C.cool, (u - 0.62) / 0.18);
    return c.copy(C.cool);
  };
  const tube = new THREE.TubeGeometry(curve, 420, entry ? 0.018 : 0.03, 10, true);
  const cols = []; const pos = tube.attributes.position;
  for (let k = 0; k < pos.count; k++) { const seg = Math.floor(k / 11) / 420; const c = colorAt(seg % 1); cols.push(c.r, c.g, c.b); }
  const tubeMat = new THREE.MeshStandardMaterial({ color: '#c47a4a', metalness: 0.85, roughness: 0.3 });
  const pipe = new THREE.Mesh(tube, tubeMat); pipe.castShadow = true; scene.add(pipe);
  const sleeve = new THREE.TubeGeometry(curve, 420, entry ? 0.03 : 0.052, 10, true);
  sleeve.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: entry ? 0 : 0.42, depthWrite: false, toneMapped: false });
  scene.add(new THREE.Mesh(sleeve, glowMat));

  const N = 140;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(entry ? 0.022 : 0.036, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  const off = Array.from({ length: N }, (_, k) => k / N);
  const m4 = new THREE.Matrix4();
  for (let k = 0; k < N; k++) dots.setColorAt(k, colorAt(off[k]));
  dots.visible = !entry; scene.add(dots);

  // heat leaving the condenser, and room heat drawn into the evaporator
  const heat = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.045, color: '#f97316', transparent: true, opacity: 0.7, depthWrite: false }));
  const HN = 70, hp = new Float32Array(HN * 3), hs = Array.from({ length: HN }, () => Math.random());
  heat.geometry.setAttribute('position', new THREE.BufferAttribute(hp, 3)); heat.visible = !entry; scene.add(heat);
  // cool air from the indoor unit when it is switched on
  const air = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.035, color: '#7dd3fc', transparent: true, opacity: 0, depthWrite: false }));
  const AN = 120, ap = new Float32Array(AN * 3), as = Array.from({ length: AN }, () => Math.random());
  air.geometry.setAttribute('position', new THREE.BufferAttribute(ap, 3)); scene.add(air);

  /* stop markers */
  const stopObj = {};
  const tagStyle = el => Object.assign(el.style, { font: '700 12px Inter,sans-serif', padding: '4px 10px', borderRadius: '999px', background: 'rgba(255,255,255,.95)', border: '1.5px solid #1d4ed8', color: '#0f172a', whiteSpace: 'nowrap', transform: 'translateY(-24px)', boxShadow: '0 4px 12px rgba(15,23,42,.15)' });
  STOPS.forEach((s, k) => {
    const p = curve.getPointAt(segU[s.key] + 0.01);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 10, 40), new THREE.MeshBasicMaterial({ color: '#1d4ed8', toneMapped: false }));
    ring.position.copy(p); scene.add(ring);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.18), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(p); hit.userData.stop = k; scene.add(hit);
    const tag = document.createElement('div'); tag.textContent = (k + 1) + ' ' + s.name; tagStyle(tag); tag.className = 'tag3d';
    tag.style.pointerEvents = 'auto'; tag.style.cursor = 'pointer'; tag.addEventListener('click', () => { if (k <= upto && opts.onPick) opts.onPick(k); });
    const lab = new CSS2DObject(tag); lab.position.copy(p); scene.add(lab);
    stopObj[k] = { ring, hit, tag, lab, p };
  });
  let upto = 3, nextStop = -1;
  // the stop the learner should tap next: a pulsing ring and a "Tap here" label
  function setNext(k) { nextStop = k; Object.values(stopObj).forEach((o, i) => { const on = i === k; o.tag.classList.toggle('next', on); o.tag.textContent = (on ? 'Tap here · ' : '') + (i + 1) + ' ' + STOPS[i].name; }); }
  const showStops = v => Object.values(stopObj).forEach((o, k) => { o.ring.visible = v && k <= upto; o.lab.visible = v && k <= upto; o.hit.visible = k <= upto; });
  // show only the stops the learner has reached, plus the next one
  const upTo = n => { upto = n; showStops(true); };
  showStops(!entry && opts.stops !== false);

  /* short-lived callouts timed to the narration */
  const callPts = { indoor: P(-0.25, 2.4, 0.1), outdoor: P(1.5, 1.0, 0.05), lines: P(0.15, 1.2, 0.44) };
  const callouts = {};
  Object.entries(callPts).forEach(([k, p]) => { const el = document.createElement('div'); tagStyle(el); el.style.opacity = '0'; el.style.transition = 'opacity .5s'; el.style.borderColor = '#0f172a'; const o = new CSS2DObject(el); o.position.copy(p); scene.add(o); callouts[k] = el; });
  function callout(k, text, ms = 3500) { const el = callouts[k]; if (!el) return; el.textContent = text; el.style.opacity = '1'; clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = '0'; }, ms); }

  /* the "tap the AC" hotspot for the entry */
  let onBtn = null;
  if (entry) {
    onBtn = document.createElement('button'); onBtn.type = 'button'; onBtn.className = 'ac-hot'; onBtn.dataset.cue = 'air conditioner'; onBtn.dataset.cueLabel = 'Tap to switch on'; onBtn.setAttribute('aria-label', 'Switch on the air conditioner');
    onBtn.innerHTML = '<span class="pulse" aria-hidden="true"></span><span class="lbl">Switch on</span>';
    const o = new CSS2DObject(onBtn); o.position.set(-0.34, 2.12, 0.1); scene.add(o);
    onBtn.addEventListener('click', () => wake(true));
  }

  /* camera */
  const views = [
    { pos: P(2.9, 1.0, 1.6), tgt: P(1.75, 0.35, 0.1) },
    { pos: P(1.4, 1.3, -1.8), tgt: P(1.35, 0.4, -0.1) },
    { pos: P(2.6, 0.8, 1.2), tgt: P(1.72, 0.27, 0.12) },
    { pos: P(-1.7, 2.2, 1.4), tgt: P(-0.22, 2.05, 0.1) }
  ];
  const home = entry ? { pos: P(-2.35, 1.62, 1.05), tgt: P(-0.3, 1.9, 0.1) } : { pos: P(1.25, 1.95, 3.45), tgt: P(0.62, 1.12, 0.0) };
  const start = entry ? { pos: P(-4.15, 1.68, 1.85), tgt: P(-0.6, 1.62, 0.2) } : { pos: P(2.4, 3.4, 7.2), tgt: P(0.62, 1.12, 0.0) };
  camera.position.copy(start.pos); controls.target.copy(start.tgt);
  let tween = null;
  function fly(v, ms = 1400) { tween = { a: camera.position.clone(), b: v.pos.clone(), ta: controls.target.clone(), tb: v.tgt.clone(), t0: performance.now(), ms: reduce ? 1 : ms }; }
  fly(home, entry ? 4200 : 2200);

  let ride = false, rideU = 0, xray = false, flow = true, selected = -1, on = false, onT = 0;
  function applyXray() {
    shells.forEach(o => { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.transparent = true; m.opacity = xray ? 0.14 : 1; m.depthWrite = !xray; }); });
    glowMat.opacity = xray ? 0.6 : (entry ? 0 : 0.42);
  }
  function select(k) {
    selected = k;
    Object.entries(stopObj).forEach(([i, o]) => { const c = +i === k ? '#15803d' : '#1d4ed8'; o.ring.material.color.set(c); o.tag.style.borderColor = c; o.tag.style.background = +i === k ? '#ecfdf3' : 'rgba(255,255,255,.95)'; });
    if (k >= 0) fly(views[k]);
  }
  function wake(fromUser) {
    if (on) return; on = true; onT = 0;
    led.material.map = ledTex('24°'); led.material.needsUpdate = true;
    if (onBtn) onBtn.classList.add('gone');
    fly({ pos: P(-1.45, 1.72, 0.62), tgt: P(-0.25, 2.02, 0.1) }, 2600);
    if (fromUser && opts.onWake) opts.onWake();
  }

  /* ---------- floating 3D panels, VR-menu style ---------- */
  const VIEWS = {
    entry: home,
    wake: { pos: P(-1.45, 1.72, 0.62), tgt: P(-0.25, 2.02, 0.1) },
    objectives: { pos: P(-3.75, 1.55, 1.75), tgt: P(-1.6, 1.42, -0.95) },
    check: { pos: P(-0.9, 1.95, 5.7), tgt: P(-0.25, 1.15, 0.1) },
    room: { pos: P(-3.55, 1.6, 1.85), tgt: P(-0.6, 1.45, -0.2) },
    outside: { pos: P(3.5, 1.55, 2.7), tgt: P(1.4, 0.85, 0.05) }
  };
  const UP = new THREE.Vector3(0, 1, 0);
  function inView(v, x, y, d) {
    const f = new THREE.Vector3().subVectors(v.tgt, v.pos).normalize();
    const r = new THREE.Vector3().crossVectors(f, UP).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    return v.pos.clone().addScaledVector(f, d).addScaledVector(r, x).addScaledVector(u, y);
  }
  const boards = [];
  function board(o) {
    const W2 = 1024, H2 = Math.round(1024 * o.h / o.w);
    const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const grp = new THREE.Group(), inner = new THREE.Group(); grp.add(inner);
    const slabM = new THREE.MeshPhysicalMaterial({ color: o.tint || '#ffffff', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, opacity: 0 });
    const slab = new THREE.Mesh(new RoundedBoxGeometry(o.w, o.h, 0.035, 5, Math.min(0.04, o.h * 0.2)), slabM);
    slab.castShadow = true; inner.add(slab);
    const faceM = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), faceM); face.position.z = 0.0185; inner.add(face);
    const v = VIEWS[o.view] || VIEWS.objectives;
    grp.position.copy(inView(v, o.x || 0, o.y || 0, o.d || 2)); grp.lookAt(v.pos);
    scene.add(grp);
    const b = { grp, inner, slab, face, o, t, k: 0, goal: 0, at: 0, hover: 0, phase: Math.random() * 6, state: {},
      redraw(st) { b.state = Object.assign(b.state, st || {}); const g = cv.getContext('2d'); g.clearRect(0, 0, W2, H2); o.draw(g, W2, H2, b.state); t.needsUpdate = true; },
      show(delay) { b.at = performance.now() + (reduce ? 0 : (delay || 0)); b.goal = 1; },
      hide() { b.goal = 0; b.at = performance.now(); },
      pulse() { b.pop = performance.now(); } };
    slab.userData.board = b; face.userData.board = b;
    b.redraw(); boards.push(b); return b;
  }
  // clear only the panels a screen made (screens overlap for a moment during the fade), or all of them
  function clearBoards(list) { const gone = list ? boards.filter(b => list.indexOf(b) >= 0) : boards.slice(); gone.forEach(b => boards.splice(boards.indexOf(b), 1)); gone.forEach(b => { scene.remove(b.grp); b.slab.geometry.dispose(); b.slab.material.dispose(); b.face.geometry.dispose(); b.face.material.dispose(); b.t.dispose(); }); }
  function animBoards(now) {
    boards.forEach(b => {
      const want = now >= b.at ? b.goal : (b.goal ? 0 : b.k);
      b.k += (want - b.k) * (reduce ? 1 : 0.12);
      const e = b.k, pop = b.pop ? Math.max(0, 1 - (now - b.pop) / 450) : 0;
      b.slab.material.opacity = e; b.face.material.opacity = e;
      b.grp.visible = e > 0.01;
      b.hover += ((b === hovered ? 1 : 0) - b.hover) * 0.2;
      const sc = (0.86 + 0.14 * e) * (1 + 0.06 * Math.sin(pop * Math.PI)) * (1 + 0.03 * b.hover) * (b.o.attract && !reduce && e > 0.9 ? 1 + 0.03 * Math.sin(now / 280 + b.phase) : 1);
      b.inner.scale.setScalar(sc);
      b.inner.position.set(0, (1 - e) * -0.1 + (reduce ? 0 : Math.sin(now / 900 + b.phase) * 0.006), b.hover * 0.05);
    });
  }
  let hovered = null;
  function setView(name, ms) { const v = VIEWS[name]; if (v) fly(v, ms || 2000); }
  function setHeat(v) { dots.visible = v; heat.visible = v; }

  /* picking */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickBoards = () => boards.filter(b => b.o.onClick && b.goal === 1 && b.k > 0.6).map(b => b.slab);
  const hits = () => entry ? [casing] : Object.values(stopObj).filter((o, k) => k <= upto).map(o => o.hit);
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hb = ray.intersectObjects(pickBoards(), false)[0];
    if (hb) { hb.object.userData.board.o.onClick(hb.object.userData.board); return; }
    const h = ray.intersectObjects(hits(), false)[0];
    if (!h) return;
    if (entry) wake(true); else if (opts.onPick) opts.onPick(h.object.userData.stop);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hb = ray.intersectObjects(pickBoards(), false)[0];
    hovered = hb ? hb.object.userData.board : null;
    const overAC = entry && !on && ray.intersectObject(casing, false).length;
    renderer.domElement.style.cursor = hovered || overAC ? 'pointer' : '';
  });
  // entry: a gentle look-around that follows the pointer
  const look = new THREE.Vector2();
  if (entry) host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); look.set((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); });

  /* VR controllers: point and pull the trigger */
  const tmp = new THREE.Matrix4();
  [0, 1].forEach(n => {
    const ctl = renderer.xr.getController(n);
    ctl.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([P(0, 0, 0), P(0, 0, -4)]), new THREE.LineBasicMaterial({ color: '#1d4ed8' })));
    scene.add(ctl);
    ctl.addEventListener('select', () => {
      tmp.identity().extractRotation(ctl.matrixWorld);
      ray.ray.origin.setFromMatrixPosition(ctl.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp);
      const h = ray.intersectObjects(hits(), false)[0]; if (!h) return;
      if (entry) wake(true); else if (opts.onPick) opts.onPick(h.object.userData.stop);
    });
  });
  // In VR, stand the learner in the room, facing the AC wall
  renderer.xr.addEventListener('sessionstart', () => { scene.rotation.y = Math.PI / 2; scene.position.set(-0.4, 0, -2.0); opts.onXR && opts.onXR(true); });
  renderer.xr.addEventListener('sessionend', () => { scene.rotation.y = 0; scene.position.set(0, 0, 0); opts.onXR && opts.onXR(false); });

  /* loop */
  const clock = new THREE.Clock(); let t = 0;
  const v = new THREE.Vector3(), lookOff = new THREE.Vector3();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); if (flow && !reduce) t += dt * 0.045;
    if (tween) {
      const k = Math.min(1, (performance.now() - tween.t0) / tween.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.a, tween.b, e); controls.target.lerpVectors(tween.ta, tween.tb, e);
      if (entry && !reduce && k < 1) camera.position.y += Math.sin(k * Math.PI * 6) * 0.012 * (1 - k); // walking in
      if (k === 1) tween = null;
    }
    if (!entry || on) {
      for (let k = 0; k < N; k++) { const u = (off[k] + t) % 1; curve.getPointAt(u, v); m4.makeTranslation(v.x, v.y, v.z); dots.setMatrixAt(k, m4); dots.setColorAt(k, colorAt(u)); }
      dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
    }
    if (heat.visible) {
      for (let k = 0; k < HN; k++) {
        hs[k] = (hs[k] + dt * 0.35) % 1; const s = hs[k];
        if (k < HN / 2) { hp[k * 3] = 1.3 + (k % 7) * 0.05; hp[k * 3 + 1] = 0.27 + (k % 5) * 0.08; hp[k * 3 + 2] = -0.2 - s * 0.9; }
        else { hp[k * 3] = -0.6 + s * 0.4; hp[k * 3 + 1] = 1.7 + (k % 5) * 0.05 + s * 0.3; hp[k * 3 + 2] = -0.3 + (k % 9) * 0.08; }
      }
      heat.geometry.attributes.position.needsUpdate = true;
    }
    if (on) {
      onT = Math.min(1, onT + dt * 0.6);
      louverPivot.rotation.z = -0.75 * onT;
      air.material.opacity = 0.55 * onT;
      for (let k = 0; k < AN; k++) {
        as[k] = (as[k] + dt * (reduce ? 0 : 0.28)) % 1; const s = as[k];
        ap[k * 3] = -0.33 - s * 1.3; ap[k * 3 + 1] = 1.98 - s * s * 1.1 + Math.sin(k + s * 6) * 0.03; ap[k * 3 + 2] = 0.1 + ((k % 17) / 17 - 0.5) * 0.8 + Math.sin(k * 3 + s * 4) * 0.05;
      }
      air.geometry.attributes.position.needsUpdate = true;
    }
    if (fanNode && flow && (!entry || on)) fanNode.rotation.z += dt * 12;
    Object.values(stopObj).forEach((o, i) => { o.ring.lookAt(camera.position); o.ring.scale.setScalar(i === nextStop && !reduce ? 1 + 0.35 * Math.abs(Math.sin(performance.now() / 420)) : 1); });
    animBoards(performance.now());
    if (ride && !renderer.xr.isPresenting) {
      rideU = (rideU + dt * 0.03) % 1; const a = curve.getPointAt(rideU), b = curve.getPointAt((rideU + 0.02) % 1);
      camera.position.copy(a).add(P(0.25, 0.22, 0.35)); controls.target.copy(b);
    } else if (entry) {
      lookOff.set(0, -look.y * 0.25, -look.x * 0.5); camera.lookAt(v.copy(controls.target).add(lookOff));
    } else controls.update();
    renderer.render(scene, camera); labels.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  const ro = new ResizeObserver(() => { camera.aspect = W() / H(); camera.updateProjectionMatrix(); renderer.setSize(W(), H()); labels.setSize(W(), H()); });
  ro.observe(host);

  return {
    STOPS,
    select: k => select(k),
    home: () => fly(home),
    wake: () => wake(false),
    callout,
    setXray: on2 => { xray = on2; applyXray(); },
    setFlow: on2 => { flow = on2; },
    setRide: on2 => { ride = on2; if (!on2) fly(selected >= 0 ? views[selected] : home); },
    showStops,
    upTo, setNext,
    board, clearBoards, setView, setHeat, isOn: () => on,
    xrSupported: () => (navigator.xr && navigator.xr.isSessionSupported ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false)),
    exitVR: () => { const s = renderer.xr.getSession(); return s ? s.end() : Promise.resolve(); },
    inVR: () => renderer.xr.isPresenting,
    enterVR: async () => {
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      await renderer.xr.setSession(s); return s;
    },
    dispose: () => {
      renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose();
      const s = renderer.xr.getSession && renderer.xr.getSession(); if (s) s.end().catch(() => {});
      clearBoards(); envTex.dispose(); pmrem.dispose(); renderer.dispose(); host.innerHTML = '';
    }
  };
}
