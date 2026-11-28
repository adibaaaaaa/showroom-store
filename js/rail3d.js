/* 01 · THE RAIL — a real 3D clothes rail (Three.js).
   Desktop: garments hang side-on; move along the rail and the nearest pieces turn to face you.
            Click one and it slides into a product view.
   Mobile:  one piece faces you, its neighbours hang side-on at the edges. Swipe along the rail, tap to open.
   Every garment is the product's own front photo on a softly curved surface, with its back photo
   (or a shaded mirror of the front) on the reverse, so it turns like a real piece of clothing. */
import * as THREE from './vendor/three.module.min.js';

await window.shopReady;
const { Store, Cart } = window;
const UI = window.ShopUI;
const D = Store.data;
const money = (n) => Store.money(n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const section = document.querySelector('[data-rail3d]');
const canvas = section.querySelector('canvas');
const labelEl = section.querySelector('[data-r3-label]');
const hintEl = section.querySelector('[data-r3-hint]');
const panel = section.querySelector('[data-r3-detail]');
const countEl = section.querySelector('[data-r3-count]');
const srList = section.querySelector('[data-r3-list]');

const products = D.products.filter(p => p.onRail !== false && p.front);
countEl.textContent = String(products.length).padStart(2, '0');
srList.innerHTML = products.map((p, i) => `<li><button type="button" data-i="${i}">${esc(p.name)}, ${esc((p.colors[0] || {}).name || '')}, ${money(p.price)}</button></li>`).join('');

/* ---------- WebGL or fallback ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }
if (!renderer || !products.length) {
  section.classList.add('r3-fallback');
  const strip = document.createElement('div'); strip.className = 'r3-strip';
  strip.innerHTML = products.map(p => `<button type="button" data-id="${p.id}"><img src="${esc(p.front)}" alt="${esc(p.name)}"><span>${esc(p.name)} · ${money(p.price)}</span></button>`).join('');
  strip.addEventListener('click', e => { const b = e.target.closest('button'); if (b) UI.openProduct(b.dataset.id); });
  section.appendChild(strip);
  throw new Error('rail3d: WebGL unavailable, showing image strip');
}

let needsRender = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const WALL = new THREE.Color('#bfc2c6');
scene.background = WALL;
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight('#ffffff', '#8d9096', 2.1));
const key = new THREE.DirectionalLight('#ffffff', 2.4);
key.position.set(-2.5, 3.5, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 1024);
key.shadow.camera.left = -9; key.shadow.camera.right = 9; key.shadow.camera.top = 2; key.shadow.camera.bottom = -3;
key.shadow.camera.near = 1; key.shadow.camera.far = 20;
key.shadow.radius = 6; key.shadow.bias = -0.0008;
scene.add(key);
const fill = new THREE.DirectionalLight('#eef2ff', 0.7);
fill.position.set(4, 1, 3);
scene.add(fill);

/* ---------- wall + rail ---------- */
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 20), new THREE.MeshStandardMaterial({ color: WALL, roughness: 1 }));
wall.position.set(0, -2, -0.62);
wall.receiveShadow = true;
scene.add(wall);

const SPACING_DESK = 0.6, SPACING_MOB = 0.72;
let spacing = SPACING_DESK;
const steel = new THREE.MeshStandardMaterial({ color: '#d9dadc', metalness: 0.85, roughness: 0.28 });
const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1, 24), steel);
railBar.rotation.z = Math.PI / 2;
railBar.castShadow = true;
scene.add(railBar);

/* ---------- garments ---------- */
const loader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url) {
  if (!url) return null;
  if (!texCache.has(url)) {
    const t = loader.load(url, () => { needsRender = true; });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texCache.set(url, t);
  }
  return texCache.get(url);
}
function imgSize(url) {
  return new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([1, 1.1]); im.src = url; });
}

// a softly curved surface: bulges toward the viewer in the middle, curls back at the edges
function garmentGeometry(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 28, 6);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2), y = pos.getY(i) / (h / 2);
    const bulge = 0.085 * w * (1 - x * x) * (0.75 + 0.25 * (1 - Math.abs(y)));
    pos.setZ(i, bulge);
  }
  g.computeVertexNormals();
  return g;
}

const woodMat = new THREE.MeshStandardMaterial({ color: '#c8a27a', roughness: 0.55 });
const hookMat = new THREE.MeshStandardMaterial({ color: '#9b9b9b', metalness: 0.9, roughness: 0.3 });
const hookGeo = (() => {
  const pts = [[-0.035, 0.005], [-0.03, 0.038], [0, 0.052], [0.028, 0.036], [0.03, 0.006], [0.012, -0.022], [0, -0.05], [0, -0.1]]
    .map(([x, y]) => new THREE.Vector3(x, y, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0045, 8, false);
})();
const neckGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.07, 16);
const armGeo = new THREE.BoxGeometry(0.42, 0.034, 0.03);

function tagTexture(p) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fbfaf8'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#d0cdc7'; g.beginPath(); g.arc(24, 64, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8a8780'; g.font = '500 26px Inter, Arial, sans-serif'; g.textBaseline = 'middle';
  const name = p.name.length > 14 ? p.name.slice(0, 13) + '…' : p.name;
  g.fillText(name, 44, 42);
  g.fillStyle = '#121212'; g.font = '700 34px Inter, Arial, sans-serif';
  g.fillText(money(p.price), 44, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const REST = 1.02; // radians: how far a piece is turned when hanging side-on
const items = [];
const railGroup = new THREE.Group();
scene.add(railGroup);

async function buildItem(p, i) {
  const [iw, ih] = await imgSize(p.front);
  const W = 1, H = Math.min(1.85, W * ih / iw);
  const pivot = new THREE.Group();          // hangs from the rail, sways
  const turn = new THREE.Group();           // turns to face you
  pivot.add(turn); railGroup.add(pivot);

  const hook = new THREE.Mesh(hookGeo, hookMat); hook.castShadow = true; pivot.add(hook);
  const neck = new THREE.Mesh(neckGeo, woodMat); neck.position.y = -0.13; neck.castShadow = true; turn.add(neck);
  const armL = new THREE.Mesh(armGeo, woodMat); armL.position.set(-0.19, -0.2, -0.02); armL.rotation.z = 0.32;
  const armR = armL.clone(); armR.position.x = 0.19; armR.rotation.z = -0.32;
  turn.add(armL, armR);

  const geo = garmentGeometry(W, H);
  const mk = (map, mirror) => {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.92, metalness: 0, color: mirror ? '#c9c9c9' : '#ffffff' });
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
    return mesh;
  };
  const front = mk(tex(p.front), false);
  const backUrl = p.back || p.front;
  const back = mk(tex(backUrl), !p.back);
  back.rotation.y = Math.PI;
  if (!p.back) back.scale.x = -1;          // mirrored front reads as the back of the garment
  const top = -0.17;
  front.position.y = back.position.y = top - H / 2;
  turn.add(front, back);

  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: tagTexture(p) }));
  tag.position.set(0.12, -0.075, 0.03); tag.rotation.z = -0.12 + (i % 3) * 0.08;
  pivot.add(tag);

  const it = { p, i, pivot, turn, front, back, H, tag,
    x: i * spacing, rot: REST, z: 0, s: 1, dim: 1, flip: 0, colorName: (p.colors[0] || {}).name || '' };
  items[i] = it;
  needsRender = true;
  return it;
}
await Promise.all(products.map(buildItem));
section.classList.add('r3-ready');

/* ---------- state ---------- */
const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
let mobile = false;
let focus = 0, focusTarget = 0;      // fractional index the rail is looking at
let active = 0, activeTarget = 0;    // 0 = everything side-on, 1 = pieces near focus face you
let detail = -1;                     // index open in the product view
let flipTarget = 0;                  // 0 front, 1 back (product view)
const cam = { x: 0, y: -0.9, z: 6, tx: 0, ty: -0.9, tz: 6 };

function layoutConstants() {
  const w = section.clientWidth, h = section.clientHeight;
  mobile = w < 760;
  spacing = mobile ? SPACING_MOB : SPACING_DESK;
  section.classList.toggle('r3-mobile', mobile);
  hintEl.textContent = mobile ? 'Swipe along the rail · tap to open' : 'Move along the rail · they turn · click to open';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.75));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const span = (products.length - 1) * spacing;
  railBar.scale.y = span + 30; railBar.position.set(span / 2, 0, 0);
  frame();
  needsRender = true;
}
// world-space size visible at the garment plane for a camera distance
const visH = (dist) => 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
function frame() {
  const span = (products.length - 1) * spacing;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  if (detail >= 0) {
    const it = items[detail];
    const gh = it.H + 0.4;
    if (mobile) {
      // garment in the top ~46% of the screen, panel below
      const dist = Math.max(gh / (0.46 * 2 * tan), (1.25) / (2 * tan * camera.aspect));
      cam.tz = dist; const vh = visH(dist);
      cam.tx = it.x;
      const centerY = -0.17 - it.H / 2 + 0.02;
      cam.ty = centerY - (0.5 - 0.25) * vh;         // garment centre at 25% from top
    } else {
      const dist = gh / (0.82 * 2 * tan);
      cam.tz = dist; const vh = visH(dist), vw = vh * camera.aspect;
      cam.tx = it.x + (0.5 - 0.3) * vw;             // garment centre at 30% from the left
      cam.ty = -0.17 - it.H / 2 + 0.06;
    }
    return;
  }
  const tallest = Math.max(...items.map(t => t.H));
  if (mobile) {
    const dist = Math.max(1.85 / (2 * tan * camera.aspect), (tallest + 0.55) / (0.78 * 2 * tan));
    cam.tz = dist;
    cam.tx = focus * spacing;
    const vh = visH(dist);
    cam.ty = -vh / 2 + vh * 0.2 + 0.02;             // rail ~20% from the top
  } else {
    const byW = (span + 1.6) / (2 * tan * camera.aspect);
    const byH = (tallest + 0.6) / (0.8 * 2 * tan);
    const dist = Math.max(byW, byH);
    cam.tz = dist; cam.tx = span / 2;
    const vh = visH(dist);
    cam.ty = -vh / 2 + vh * 0.2;                    // rail ~20% from the top
  }
}

/* ---------- pointer: desktop moves along the rail, mobile swipes ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), railPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
function worldXAt(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(railPlane, hit) ? hit.clone() : null;
}
function pickItem(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const meshes = items.flatMap(t => [t.front, t.back]);
  const h = ray.intersectObjects(meshes, false)[0];
  return h ? items.find(t => t.front === h.object || t.back === h.object) : null;
}

let drag = null;
canvas.addEventListener('pointermove', e => {
  if (detail >= 0) return;
  if (!mobile && e.pointerType === 'mouse') {
    const w = worldXAt(e.clientX, e.clientY); if (!w) return;
    const inBand = w.y < 0.15 && w.y > -2.3;
    activeTarget = inBand ? 1 : 0;
    focusTarget = THREE.MathUtils.clamp(w.x / spacing, -0.4, products.length - 0.6);
    canvas.style.cursor = inBand ? 'pointer' : 'default';
    needsRender = true;
  }
  if (drag) {
    const dx = e.clientX - drag.x;
    if (drag.mouseOnly) { drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y)); return; }
    drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y));
    const pxPerUnit = section.clientWidth / (visH(cam.z) * camera.aspect);
    focusTarget = THREE.MathUtils.clamp(drag.f0 - dx / (pxPerUnit * spacing), -0.3, products.length - 0.7);
    drag.vx = e.clientX - drag.lastX; drag.lastX = e.clientX;
    needsRender = true;
  }
});
canvas.addEventListener('pointerleave', e => { if (!mobile && e.pointerType === 'mouse' && detail < 0) { activeTarget = 0; needsRender = true; } });
canvas.addEventListener('pointerdown', e => {
  if (detail >= 0) return;
  // mouse on desktop: hover drives the rail, a click opens. Touch (or a narrow screen): swipe + tap.
  const mouseOnly = e.pointerType === 'mouse' && !mobile;
  drag = { x: e.clientX, y: e.clientY, lastX: e.clientX, vx: 0, f0: focusTarget, moved: 0, t: performance.now(), mouseOnly };
});
window.addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag; drag = null;
  const tap = d.moved < 8 && performance.now() - d.t < 450;
  if (d.mouseOnly) {
    if (tap) { const it = pickItem(e.clientX, e.clientY) || items[Math.round(focus)]; if (it && active > 0.3) openDetail(it.i); }
    return;
  }
  if (tap) {
    const it = pickItem(e.clientX, e.clientY);
    if (it && it.i === Math.round(focusTarget)) openDetail(it.i);
    else if (it) focusTarget = it.i;
  } else {
    // flick: carry a little momentum, then settle on a piece
    const pxPerUnit = section.clientWidth / (visH(cam.z) * camera.aspect);
    focusTarget = THREE.MathUtils.clamp(Math.round(focusTarget - (d.vx * 6) / (pxPerUnit * spacing)), 0, products.length - 1);
  }
  needsRender = true;
});
canvas.addEventListener('pointercancel', () => { drag = null; focusTarget = Math.round(focusTarget); });

// keyboard + screen reader list
section.addEventListener('keydown', e => {
  if (detail >= 0) { if (e.key === 'Escape') closeDetail(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault(); activeTarget = 1;
    focusTarget = THREE.MathUtils.clamp(Math.round(focusTarget) + (e.key === 'ArrowRight' ? 1 : -1), 0, products.length - 1);
    needsRender = true;
  } else if (e.key === 'Enter') openDetail(Math.round(focusTarget));
});
srList.addEventListener('click', e => { const b = e.target.closest('button'); if (b) openDetail(+b.dataset.i); });

/* ---------- product view ---------- */
let sel = null;
function openDetail(i) {
  const it = items[i]; if (!it) return;
  detail = i; focusTarget = i; activeTarget = 1; flipTarget = 0;
  const p = it.p;
  sel = { color: it.colorName, size: p.sizes[Math.min(1, p.sizes.length - 1)] || p.sizes[0] || '', qty: 1 };
  renderPanel();
  section.classList.add('r3-open');
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('in'));
  labelEl.classList.remove('show');
  frame(); needsRender = true;
}
function closeDetail() {
  if (detail < 0) return;
  panel.classList.remove('in');
  section.classList.remove('r3-open');
  setTimeout(() => { if (detail < 0) panel.hidden = true; }, 350);
  const was = detail; detail = -1; flipTarget = 0;
  focusTarget = was; activeTarget = mobile ? 1 : 0;
  frame(); needsRender = true;
}
function renderPanel() {
  const it = items[detail], p = it.p;
  const total = p.price * sel.qty;
  panel.innerHTML = `
    <div class="r3-info">
      <span class="r3-eyebrow">${String(detail + 1).padStart(2, '0')} / ${String(products.length).padStart(2, '0')} · ${esc(p.category || '')}</span>
      <h2>${esc(p.name)}</h2>
      <p class="r3-desc">${esc(p.desc || '')}</p>
      <div class="r3-price">${money(p.price)}</div>
      <div class="r3-row">
        <div class="r3-turn"><button type="button" data-flip="0" class="${flipTarget ? '' : 'on'}">Front</button><button type="button" data-flip="1" class="${flipTarget ? 'on' : ''}">Back</button></div>
      </div>
      ${p.colors.length > 1 || p.colors[0] ? `<div class="r3-label-sm">Colour <b>${esc(sel.color)}</b></div>
      <div class="r3-swatches">${p.colors.map(c => `<button type="button" class="${c.name === sel.color ? 'on' : ''}" style="--c:${esc(c.hex)}" data-color="${esc(c.name)}" title="${esc(c.name)}"></button>`).join('')}</div>` : ''}
      <div class="r3-label-sm">Size</div>
      <div class="r3-sizes">${p.sizes.map(s => `<button type="button" class="${s === sel.size ? 'on' : ''}" data-size="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="r3-buy">
        <div class="r3-qty"><button type="button" data-q="-1" aria-label="Fewer">−</button><span>${sel.qty}</span><button type="button" data-q="1" aria-label="More">+</button></div>
        <button type="button" class="r3-add" data-add><span>Add to bag</span><span>${money(total)}</span></button>
      </div>
      <button type="button" class="r3-more" data-more>Full product details</button>
    </div>`;
}
section.querySelector('.r3-back').addEventListener('click', () => closeDetail());
panel.addEventListener('click', e => {
  const t = e.target;
  const it = items[detail]; if (!it) return;
  const f = t.closest('[data-flip]'); if (f) { flipTarget = +f.dataset.flip; renderPanel(); needsRender = true; return; }
  const c = t.closest('[data-color]');
  if (c) {
    sel.color = c.dataset.color;
    const col = it.p.colors.find(x => x.name === sel.color);
    if (col && col.image) {
      it.front.material.map = tex(col.image); it.front.material.needsUpdate = true;
      it.front.customDepthMaterial.map = it.front.material.map;
      const b = col.back || col.image;
      it.back.material.map = tex(b); it.back.material.color.set(col.back ? '#ffffff' : '#c9c9c9'); it.back.material.needsUpdate = true;
      it.back.scale.x = col.back ? 1 : -1;
    }
    it.colorName = sel.color;
    renderPanel(); needsRender = true; return;
  }
  const s = t.closest('[data-size]'); if (s) { sel.size = s.dataset.size; renderPanel(); return; }
  const q = t.closest('[data-q]'); if (q) { sel.qty = Math.max(1, Math.min(20, sel.qty + +q.dataset.q)); renderPanel(); return; }
  if (t.closest('[data-add]')) {
    UI.addToCart({ productId: it.p.id, color: sel.color, size: sel.size, qty: sel.qty });
    const btn = panel.querySelector('[data-add]');
    btn.classList.add('done'); btn.firstElementChild.textContent = 'Added — view bag';
    btn.removeAttribute('data-add'); btn.setAttribute('data-view', '');
    return;
  }
  if (t.closest('[data-view]')) { UI.openCart(); return; }
  if (t.closest('[data-more]')) { UI.openProduct(it.p.id); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && detail >= 0 && !document.querySelector('[data-modal]:not([hidden])')) closeDetail(); });

/* ---------- animation ---------- */
const tmp = new THREE.Vector3();
let last = performance.now(), visible = true;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!visible || document.hidden) return;

  if (mobile && detail < 0) activeTarget = 1;
  focus = damp(focus, focusTarget, drag ? 22 : 7, dt);
  active = damp(active, activeTarget, 6, dt);
  if (mobile && detail < 0) cam.tx = focus * spacing;
  cam.x = damp(cam.x, cam.tx, 5, dt); cam.y = damp(cam.y, cam.ty, 5, dt); cam.z = damp(cam.z, cam.tz, 5, dt);
  camera.position.set(cam.x, cam.y, cam.z);
  camera.lookAt(cam.x, cam.y, 0);

  const t = now / 1000;

  for (const it of items) {
    if (!it) continue;
    const d = it.i - focus;
    const near = Math.exp(-(d * d) / (mobile ? 0.22 : 0.3)) * active;     // how much this piece faces you
    const isDetail = detail === it.i;
    const push = Math.tanh(d * 1.7) * (mobile ? 0.34 : 0.3) * active;    // neighbours make room
    const tx = it.i * spacing + push;
    const trot = isDetail ? 0 : REST * (1 - near);
    const tz = isDetail ? 0.25 : near * 0.16;
    const ts = isDetail ? (mobile ? 1.0 : 1.08) : 1 + near * 0.05;
    const tdim = detail >= 0 && !isDetail ? 0.42 : 1;
    const tflip = isDetail ? flipTarget : 0;
    it.x = damp(it.x, tx, 8, dt); it.rot = damp(it.rot, trot, 7, dt); it.z = damp(it.z, tz, 7, dt);
    it.s = damp(it.s, ts, 7, dt); it.dim = damp(it.dim, tdim, 6, dt); it.flip = damp(it.flip, tflip, 6, dt);
    it.pivot.position.set(it.x, 0, it.z);
    it.pivot.scale.setScalar(it.s);
    it.turn.rotation.y = it.rot + it.flip * Math.PI;
    // a hanging garment sways a little, less when it is facing you
    it.pivot.rotation.z = Math.sin(t * 0.8 + it.i * 1.7) * 0.012 * (1 - near * 0.7);
    it.turn.rotation.x = Math.sin(t * 0.6 + it.i) * 0.01;
    const c = it.dim;
    it.front.material.color.setScalar(c);
    it.back.material.color.setScalar(c * (it.back.scale.x < 0 ? 0.79 : 1));
    it.tag.material.color.setScalar(Math.max(c, 0.6));
  }

  // orange name/price label under the piece facing you
  const fi = Math.round(focus), fit = items[fi];
  const showLabel = detail < 0 && fit && active > 0.55 && Math.abs(fi - focus) < 0.35;
  if (showLabel) {
    tmp.set(fit.x, -0.17 - fit.H * fit.s - 0.12, fit.z).project(camera);
    const r = canvas.getBoundingClientRect();
    const x = (tmp.x * 0.5 + 0.5) * r.width, y = (-tmp.y * 0.5 + 0.5) * r.height;
    if (labelEl.dataset.i !== String(fi)) {
      labelEl.dataset.i = fi;
      labelEl.innerHTML = `<span>${esc(fit.p.name)}</span><b>${money(fit.p.price)}</b>`;
    }
    labelEl.style.transform = `translate(${x}px, ${Math.min(y, r.height - 64)}px) translateX(-50%)`;
    labelEl.classList.add('show');
  } else labelEl.classList.remove('show');

  // garments sway continuously, so render every visible frame (paused when off-screen or tab hidden)
  renderer.render(scene, camera); needsRender = false;
}

/* ---------- size + visibility ---------- */
new ResizeObserver(() => layoutConstants()).observe(section);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' }).observe(section);
layoutConstants();
cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz;
if (mobile) { focus = focusTarget = 0; active = activeTarget = 1; }
requestAnimationFrame(tick);
