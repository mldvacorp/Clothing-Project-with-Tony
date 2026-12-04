// Body measurements, size recommendations and on-device photo measuring.
//
// Privacy: photos are read into an in-memory canvas, measured in the browser,
// and discarded. Only the resulting numbers are saved (localStorage). Nothing is uploaded.

const BODY_STORE = 'dressup.body.v1';
const MP_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task';

// Body measurements the drawn mannequin represents.
const BASE_BODY = { height: 168, chest: 88, waist: 70, hips: 96 };

// Generic size chart: the BODY measurements (cm) each size is cut for.
const SIZES = [
  { name: 'XS', chest: 82, waist: 64, hips: 88 },
  { name: 'S', chest: 88, waist: 70, hips: 94 },
  { name: 'M', chest: 94, waist: 76, hips: 100 },
  { name: 'L', chest: 102, waist: 84, hips: 108 },
  { name: 'XL', chest: 110, waist: 92, hips: 116 },
  { name: 'XXL', chest: 118, waist: 100, hips: 124 },
];
const SIZES_MEN = [
  { name: 'XS', chest: 86, waist: 72, hips: 88 },
  { name: 'S', chest: 92, waist: 78, hips: 94 },
  { name: 'M', chest: 100, waist: 86, hips: 100 },
  { name: 'L', chest: 108, waist: 94, hips: 106 },
  { name: 'XL', chest: 116, waist: 104, hips: 112 },
  { name: 'XXL', chest: 124, waist: 114, hips: 118 },
];
const sizeChart = (body) => (body && body.cut === 'men' ? SIZES_MEN : SIZES);
// Preferred fit shifts which size is picked (cm of extra room the wearer wants).
const PREF_EASE = { snug: -2, regular: 0, loose: 3 };

// Body types: torso half-widths (shoulder, waist, hip) for the picker icon, and how each
// type shifts chest / waist / hips (cm) away from the average for a given height and weight.
const SHAPES = [
  { key: 'hourglass', label: 'Hourglass', icon: [20, 11, 20], adj: [1, -4, 1] },
  { key: 'pear', label: 'Pear', icon: [15, 12, 21], adj: [-3, -1, 4] },
  { key: 'apple', label: 'Apple', icon: [17, 19, 17], adj: [1, 6, -2] },
  { key: 'rectangle', label: 'Rectangle', icon: [17, 15, 17], adj: [0, 3, -1] },
  { key: 'inverted', label: 'Inverted triangle', icon: [22, 13, 15], adj: [4, 0, -4] },
];
const BUILDS = { slim: [0, 0, 0], average: [0, 0, 0], athletic: [3, -4, 0], curvy: [2, -2, 3], full: [0, 2, 1] };
const shapeLabel = (k) => SHAPES.find((s) => s.key === k)?.label;

// Which body type the measurements point to.
function guessShape(b) {
  if (!b.chest || !b.waist || !b.hips) return null;
  const d = b.chest - b.hips;
  if (b.waist >= 0.95 * Math.max(b.chest, b.hips)) return 'apple';
  if (d >= 6) return 'inverted';
  if (d <= -6) return 'pear';
  return b.waist <= 0.78 * Math.min(b.chest, b.hips) ? 'hourglass' : 'rectangle';
}

// Rough chest / waist / hips from height and weight, nudged by build and body type.
// A starting point only: a tape measure or the photo step is more accurate.
function estimateBody({ height, weight, cut, build, shape }) {
  const bmi = weight / (height / 100) ** 2;
  const base = cut === 'men' ? [2.0 * bmi + 50, 2.5 * bmi + 25, 1.6 * bmi + 60] : [1.9 * bmi + 47, 2.2 * bmi + 22, 1.9 * bmi + 55];
  const k = height / 168; // girths scale a little with height
  const a = SHAPES.find((s) => s.key === shape)?.adj || [0, 0, 0], b = BUILDS[build] || [0, 0, 0];
  const [chest, waist, hips] = base.map((v, i) => Math.round(v * (0.5 + 0.5 * k) + a[i] + b[i]));
  return { chest, waist, hips };
}

// How far (cm) body may be above (tight) or below (loose) the chart before we flag it.
const FIT_RULES = { fitted: { tight: 2, loose: -4 }, regular: { tight: 3, loose: -7 }, relaxed: { tight: 6, loose: -14 } };
const ITEM_FIT = {
  'top-tee': { zones: ['chest'], style: 'regular' },
  'top-tank': { zones: ['chest'], style: 'fitted' },
  'top-crop': { zones: ['chest'], style: 'fitted' },
  'top-sweater': { zones: ['chest'], style: 'relaxed' },
  'top-shirt': { zones: ['chest', 'waist'], style: 'regular' },
  'top-stripe': { zones: ['chest'], style: 'regular' },
  'bot-jeans': { zones: ['waist', 'hips'], style: 'regular', inseam: 81 },
  'bot-shorts': { zones: ['waist', 'hips'], style: 'regular' },
  'bot-skirt': { zones: ['waist', 'hips'], style: 'fitted' },
  'bot-maxi': { zones: ['waist'], style: 'relaxed' },
  'bot-leggings': { zones: ['waist', 'hips'], style: 'fitted', inseam: 76, stretch: true },
  'bot-wide': { zones: ['waist', 'hips'], style: 'relaxed', inseam: 82 },
  'dress-sun': { zones: ['chest', 'waist'], style: 'relaxed' },
  'dress-party': { zones: ['chest', 'waist', 'hips'], style: 'fitted' },
  'dress-gown': { zones: ['chest', 'waist'], style: 'fitted' },
  'dress-shirt': { zones: ['chest', 'waist', 'hips'], style: 'regular' },
  'out-denim': { zones: ['chest'], style: 'regular', layer: 3 },
  'out-coat': { zones: ['chest', 'hips'], style: 'relaxed', layer: 4 },
  'out-cardigan': { zones: ['chest'], style: 'relaxed', layer: 2 },
  'out-blazer': { zones: ['chest', 'waist'], style: 'fitted', layer: 2 },
};
const ZONE_LABEL = { chest: 'Chest', waist: 'Waist', hips: 'Hips' };

function loadBody() { try { return JSON.parse(localStorage.getItem(BODY_STORE)); } catch { return null; } }
function saveBody(b) { if (b) localStorage.setItem(BODY_STORE, JSON.stringify(b)); else localStorage.removeItem(BODY_STORE); }

// ---------- Size recommendation ----------
function recommend(itemId, body) {
  const item = byId[itemId];
  if (item.slot === 'shoes') {
    if (!body.foot) return { note: 'Add your foot length to get a shoe size' };
    return { size: `EU ${Math.round((body.foot + 1.5) * 1.5)}`, zones: [] };
  }
  const fit = ITEM_FIT[itemId];
  if (!fit) return null;
  const extra = fit.layer || 0; // outerwear goes over other clothes
  const rule = FIT_RULES[fit.style];
  const ease = PREF_EASE[body.pref] || 0;
  let best = null;
  for (const s of sizeChart(body)) {
    // Being squeezed is worse than a bit of room, so tight costs double.
    const cost = fit.zones.reduce((sum, z) => { const d = body[z] + extra + ease - s[z]; return sum + (d > 0 ? 2 * d : -d); }, 0);
    if (!best || cost < best.cost) best = { s, cost };
  }
  const zones = fit.zones.map((z) => {
    const d = body[z] + extra - best.s[z];
    const status = d > rule.tight ? 'tight' : d < rule.loose ? 'loose' : 'good';
    return { zone: z, status, diff: Math.round(d) };
  });
  let note = '';
  if (fit.inseam && body.inseam) {
    const d = Math.round(fit.inseam - body.inseam);
    if (d > 3 && !fit.stretch) note = `About ${d} cm long in the leg, so it will bunch or need hemming`;
    else if (d < -3) note = `About ${-d} cm short in the leg`;
    else note = 'Leg length fits';
  }
  return { size: best.s.name, zones, note, style: fit.style };
}

// Transform that reshapes the mannequin (and everything it wears) to the body.
function morph(body) {
  if (!body) return { sx: 1, sy: 1 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sx = clamp((body.chest / BASE_BODY.chest + body.waist / BASE_BODY.waist + body.hips / BASE_BODY.hips) / 3, 0.8, 1.35);
  const sy = clamp(body.height / BASE_BODY.height, 0.85, 1.15);
  return { sx, sy };
}
const FOOT_Y = 565;
function morphAttr(m) { return `transform="translate(150 ${FOOT_Y}) scale(${m.sx} ${m.sy}) translate(-150 -${FOOT_Y})"`; }

// Coloured fit tags drawn next to the figure for one item.
function fitOverlay(rec, m) {
  if (!rec || !rec.zones || !rec.zones.length) return '';
  const Y = { chest: 195, waist: 258, hips: 305 };
  const C = { good: '#2a9d8f', tight: '#e63946', loose: '#4a6fa5' };
  const W = { good: 'good', tight: 'tight', loose: 'loose' };
  return rec.zones.map(({ zone, status }) => {
    const y = FOOT_Y - (FOOT_Y - Y[zone]) * m.sy;
    const xEdge = 150 + 38 * m.sx;
    return `<g font-family="system-ui,sans-serif" font-size="10">
      <line x1="${xEdge}" y1="${y}" x2="232" y2="${y}" stroke="${C[status]}" stroke-width="1.2" stroke-dasharray="2 2"/>
      <circle cx="${xEdge}" cy="${y}" r="2.5" fill="${C[status]}"/>
      <rect x="232" y="${y - 9}" width="64" height="18" rx="9" fill="${C[status]}"/>
      <text x="264" y="${y + 3.5}" fill="#fff" text-anchor="middle">${ZONE_LABEL[zone]} · ${W[status]}</text></g>`;
  }).join('');
}

// ---------- Photo measuring (runs entirely on this device) ----------
let landmarkerPromise = null;
function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await import(`${MP_URL}/vision_bundle.mjs`);
      const files = await vision.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
      const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL_URL, delegate }, runningMode: 'IMAGE', numPoses: 1, outputSegmentationMasks: true });
      try { return await vision.PoseLandmarker.createFromOptions(files, opts('GPU')); }
      catch { return await vision.PoseLandmarker.createFromOptions(files, opts('CPU')); }
    })();
    landmarkerPromise.catch(() => { landmarkerPromise = null; });
  }
  return landmarkerPromise;
}

async function fileToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv;
  } finally { URL.revokeObjectURL(url); }
}

// Detect pose + body silhouette and find head-top / floor in pixels.
async function analyse(canvas) {
  const lm = await getLandmarker();
  const res = lm.detect(canvas);
  if (!res.landmarks.length || !res.segmentationMasks?.length) throw new Error('No person found in the photo.');
  const maskObj = res.segmentationMasks[0];
  const w = maskObj.width, h = maskObj.height;
  const mask = new Float32Array(maskObj.getAsFloat32Array());
  maskObj.close();
  const P = res.landmarks[0].map((p) => ({ x: p.x * w, y: p.y * h, v: p.visibility ?? 1 }));
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[(y | 0) * w + (x | 0)] > 0.5;

  const xs = P.map((p) => p.x);
  const x0 = Math.max(0, Math.min(...xs) - 0.1 * w), x1 = Math.min(w, Math.max(...xs) + 0.1 * w);
  const rowHas = (y) => { for (let x = x0; x < x1; x++) if (on(x, y)) return true; return false; };
  let top = 0;
  while (top < h && !rowHas(top)) top++;
  const feetY = Math.max(P[29].y, P[30].y, P[31].y, P[32].y);
  let bottom = Math.min(h - 1, Math.round(feetY + 0.04 * h));
  while (bottom > feetY - 0.02 * h && !rowHas(bottom)) bottom--;
  if (feetY > h * 1.02 || P[29].v < 0.3 && P[30].v < 0.3) throw new Error('Feet are not visible. The whole body, head to feet, must be in the photo.');
  if (top <= 1) throw new Error('The top of the head is cut off. Step back so there is space above your head.');

  // Width of the body segment through row y, starting near x = cx.
  const span = (y, cx) => {
    y = Math.round(y);
    let c = Math.round(cx);
    if (!on(c, y)) { let k = 1; while (k < 40 && !on(c + k, y) && !on(c - k, y)) k++; if (k === 40) return null; c = on(c + k, y) ? c + k : c - k; }
    let l = c, r = c, gap = 0;
    for (let x = c; x > 0; x--) { if (on(x, y)) { l = x; gap = 0; } else if (++gap > 2) break; }
    gap = 0;
    for (let x = c; x < w; x++) { if (on(x, y)) { r = x; gap = 0; } else if (++gap > 2) break; }
    return { l, r, w: r - l + 1 };
  };
  return { canvas, mask, w, h, P, top, bottom, span, on };
}

// Ramanujan's ellipse perimeter: a torso cross-section is roughly an ellipse.
function ellipse(width, depth) {
  const a = width / 2, b = depth / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

async function measureFromPhotos(frontFile, sideFile, heightCm) {
  const F = await analyse(await fileToCanvas(frontFile));
  const S = await analyse(await fileToCanvas(sideFile));
  const fH = F.bottom - F.top, sH = S.bottom - S.top;
  const fk = heightCm / fH, sk = heightCm / sH; // cm per pixel
  const P = F.P;
  const cx = (P[11].x + P[12].x + P[23].x + P[24].x) / 4;
  const sh = (P[11].y + P[12].y) / 2, hip = (P[23].y + P[24].y) / 2, torso = hip - sh;
  if (torso <= 0) throw new Error('Could not find your shoulders and hips. Stand upright and face the camera.');

  // If an arm touches the torso, the silhouette row includes it. Trim each edge back to
  // the inner side of the arm, found from the shoulder-elbow-wrist landmarks.
  const shoulderW = Math.abs(P[11].x - P[12].x);
  const armHalf = 0.13 * shoulderW;
  const armX = (a, e, wr, y) => {
    const seg = y <= P[e].y ? [P[a], P[e]] : [P[e], P[wr]];
    const t = (y - seg[0].y) / ((seg[1].y - seg[0].y) || 1);
    return seg[0].x + (seg[1].x - seg[0].x) * Math.max(0, Math.min(1, t));
  };
  const trim = (s, y) => {
    if (!s) return s;
    const xa = armX(11, 13, 15, y), xb = armX(12, 14, 16, y);
    const [lx, rx] = xa < xb ? [xa, xb] : [xb, xa];
    let { l, r } = s;
    if (l <= lx + armHalf && lx > l - armHalf) l = Math.max(l, lx + armHalf);
    if (r >= rx - armHalf && rx < r + armHalf) r = Math.min(r, rx - armHalf);
    return { l, r, w: r - l + 1 };
  };
  const widthAt = (y) => trim(F.span(y, cx), y);
  const rows = {};
  rows.chest = sh + 0.32 * torso;
  // Waist: narrowest point between ribs and hip bones. Hips: widest point around the hip joint.
  let best = null;
  for (let t = 0.55; t <= 0.85; t += 0.01) { const s = widthAt(sh + t * torso); if (s && (!best || s.w < best.w)) best = { w: s.w, y: sh + t * torso }; }
  rows.waist = best ? best.y : sh + 0.68 * torso;
  best = null;
  for (let t = 0.88; t <= 1.12; t += 0.01) { const s = widthAt(sh + t * torso); if (s && (!best || s.w > best.w)) best = { w: s.w, y: sh + t * torso }; }
  rows.hips = best ? best.y : hip;

  // Same heights in the side photo, matched as a fraction of body height.
  const scx = (S.P[11].x + S.P[12].x + S.P[23].x + S.P[24].x) / 4;
  const toSide = (y) => S.top + ((y - F.top) / fH) * sH;
  const out = { height: heightCm, source: 'photo' };
  const lines = { front: [], side: [] };
  for (const z of ['chest', 'waist', 'hips']) {
    const a = widthAt(rows[z]), b = S.span(toSide(rows[z]), scx);
    if (!a || !b) throw new Error(`Could not measure the ${z}. Use a plain background and keep your arms a little away from your body.`);
    out[z] = Math.round(ellipse(a.w * fk, b.w * sk));
    lines.front.push({ y: rows[z], ...a, z });
    lines.side.push({ y: toSide(rows[z]), ...b, z });
  }

  // Inseam: from the crotch (first gap between the legs) down to the floor.
  // The line between the legs runs midway between the knees and the ankles.
  const legX = (P[25].x + P[26].x + P[27].x + P[28].x) / 4;
  let crotch = Math.round(hip - 0.1 * torso);
  const gapNear = (y) => { const d = Math.max(4, 0.03 * F.w); for (let x = legX - d; x <= legX + d; x++) if (!F.on(x, y)) return true; return false; };
  while (crotch < F.bottom && !gapNear(crotch)) crotch++;
  // No visible gap (legs together or loose trousers): the crotch sits just below the hip joints.
  if (crotch >= F.bottom - 0.3 * fH) crotch = Math.round(hip + 0.1 * torso);
  const inseam = (F.bottom - crotch) * fk;
  if (inseam > 0.35 * heightCm && inseam < 0.56 * heightCm) {
    out.inseam = Math.round(inseam);
    lines.front.push({ y: crotch, l: legX - 15, r: legX + 15, z: 'crotch' });
  }

  // Foot length from the side photo (heel to toe tip).
  const foot = Math.max(Math.abs(S.P[29].x - S.P[31].x), Math.abs(S.P[30].x - S.P[32].x)) * sk;
  if (foot > 18 && foot < 34) out.foot = Math.round(foot + 1); // landmark sits just inside the toe tip

  const warn = [];
  if (out.waist > out.chest + 25 || out.waist < out.chest - 45) warn.push('waist');
  if (out.hips < out.waist - 10) warn.push('hips');
  return { body: out, previews: [drawPreview(F, lines.front, F.top, F.bottom), drawPreview(S, lines.side, S.top, S.bottom)], warn };
}

// Small preview showing what was detected, so the user can sanity-check it.
function drawPreview(A, lines, top, bottom) {
  const cv = document.createElement('canvas');
  cv.width = A.w; cv.height = A.h;
  const g = cv.getContext('2d');
  g.drawImage(A.canvas, 0, 0);
  const tint = g.getImageData(0, 0, A.w, A.h);
  for (let i = 0; i < A.mask.length; i++) if (A.mask[i] > 0.5) { tint.data[i * 4] = tint.data[i * 4] * 0.6 + 217 * 0.4; tint.data[i * 4 + 1] *= 0.6; tint.data[i * 4 + 2] = tint.data[i * 4 + 2] * 0.6 + 123 * 0.4; }
  g.putImageData(tint, 0, 0);
  g.lineWidth = Math.max(2, A.w / 250);
  g.strokeStyle = '#ffd36e';
  g.beginPath(); g.moveTo(A.w * 0.1, top); g.lineTo(A.w * 0.9, top); g.moveTo(A.w * 0.1, bottom); g.lineTo(A.w * 0.9, bottom); g.stroke();
  g.strokeStyle = '#2a9d8f';
  for (const l of lines) { g.beginPath(); g.moveTo(l.l, l.y); g.lineTo(l.r, l.y); g.stroke(); }
  A.canvas.width = A.canvas.height = 0; // free the original photo pixels
  return cv;
}

// ---------- Dialog UI ----------
const FIELDS = [
  ['height', 'Height', true], ['chest', 'Chest / bust', true], ['waist', 'Waist', true],
  ['hips', 'Hips', true], ['inseam', 'Inside leg', false], ['foot', 'Foot length', false],
];
let unit = 'cm';
const IN = 2.54, LB = 0.45359;
let shapeSel = null; // chosen body type, or null to pick it from the measurements

function openBodyDialog() {
  const dlg = document.getElementById('body-dialog');
  showStep(loadBody() ? 'form' : 'intro');
  fillForm(loadBody() || {});
  dlg.showModal();
}

function showStep(name) {
  document.querySelectorAll('#body-dialog .step').forEach((s) => (s.hidden = s.dataset.step !== name));
}

function fillForm(b) {
  for (const [k] of FIELDS) {
    const v = b[k];
    document.getElementById('m-' + k).value = v ? (unit === 'in' ? (v / IN).toFixed(1) : Math.round(v)) : '';
  }
  document.querySelectorAll('.unit-label').forEach((e) => (e.textContent = unit));
  const el = (id) => document.getElementById(id);
  el('p-cut').value = b.cut || 'women';
  el('p-pref').value = b.pref || 'regular';
  el('p-build').value = b.build || 'average';
  el('p-weight').value = b.weight ? (unit === 'in' ? (b.weight / LB).toFixed(1) : Math.round(b.weight * 10) / 10) : '';
  document.querySelectorAll('.weight-label').forEach((e) => (e.textContent = unit === 'in' ? 'lb' : 'kg'));
  shapeSel = b.shape || null;
  syncShapes();
}
// Sizing, fit preference, build, weight (kg) and body type from the "About you" fields.
function readProfile() {
  const el = (id) => document.getElementById(id);
  const p = { cut: el('p-cut').value, pref: el('p-pref').value, build: el('p-build').value };
  const w = parseFloat(el('p-weight').value);
  if (w > 0) p.weight = Math.round((unit === 'in' ? w * LB : w) * 10) / 10;
  if (shapeSel) p.shape = shapeSel;
  return p;
}
function readLengths() {
  const raw = {};
  for (const [k] of FIELDS) { const v = parseFloat(document.getElementById('m-' + k).value); if (v) raw[k] = unit === 'in' ? v * IN : v; }
  return raw;
}
function syncShapes() {
  const guess = guessShape(readLengths());
  document.querySelectorAll('#p-shape button').forEach((b) => b.classList.toggle('on', b.dataset.key === (shapeSel || guess)));
  const hint = document.getElementById('shape-hint');
  if (hint) hint.textContent = shapeSel ? '' : guess ? '(picked from your measurements; tap to change)' : '(pick the closest)';
}
function readForm() {
  const b = {};
  for (const [k, , req] of FIELDS) {
    const raw = parseFloat(document.getElementById('m-' + k).value);
    if (!raw) { if (req) return null; continue; }
    b[k] = Math.round(unit === 'in' ? raw * IN : raw);
  }
  Object.assign(b, readProfile());
  if (!b.shape) b.shape = guessShape(b);
  return b;
}

function initBodyUI(onChange) {
  const $ = (id) => document.getElementById(id);
  const dlg = $('body-dialog');
  const consentOk = () => $('c-age').checked && $('c-photos').checked;
  const syncConsent = () => { $('go-photos').disabled = !consentOk(); };
  $('c-age').onchange = $('c-photos').onchange = syncConsent;
  syncConsent();

  // Body type picker
  $('p-shape').innerHTML = SHAPES.map(({ key, label, icon: [s, w, h] }) => `<button type="button" data-key="${key}">
    <svg viewBox="0 0 50 52"><path d="M${25 - s},6 L${25 + s},6 L${25 + w},26 L${25 + h},46 L${25 - h},46 L${25 - w},26 Z" fill="#e9b6c5" stroke="#d9577b" stroke-width="1.5" stroke-linejoin="round"/></svg>${label}</button>`).join('');
  $('p-shape').querySelectorAll('button').forEach((b) => (b.onclick = () => { shapeSel = shapeSel === b.dataset.key ? null : b.dataset.key; syncShapes(); }));
  for (const k of ['chest', 'waist', 'hips']) $('m-' + k).addEventListener('input', syncShapes);

  $('estimate').onclick = () => {
    const p = readProfile(), height = readLengths().height;
    if (!height || !p.weight) return ($('form-note').textContent = 'Enter your height and body weight first, then tap Estimate.');
    const est = estimateBody({ ...p, height });
    for (const k of ['chest', 'waist', 'hips']) $('m-' + k).value = unit === 'in' ? (est[k] / IN).toFixed(1) : est[k];
    syncShapes();
    $('form-note').textContent = 'Estimated from your height, weight, build and body type. This is a rough starting point: correct any number you know, or use the photo step for a closer result.';
  };

  $('go-photos').onclick = () => { showStep('photos'); $('photo-error').textContent = ''; };
  $('go-manual').onclick = () => { showStep('form'); $('form-note').textContent = 'Measure over light clothing with a soft tape.'; };
  $('back-intro').onclick = () => showStep('intro');
  $('remeasure').onclick = () => showStep('intro');
  dlg.querySelectorAll('.close').forEach((b) => (b.onclick = () => { clearPhotos(); dlg.close(); }));

  const clearPhotos = () => { $('photo-front').value = ''; $('photo-side').value = ''; $('previews').innerHTML = ''; };

  $('measure').onclick = async () => {
    const h = parseFloat($('photo-height').value);
    const f = $('photo-front').files[0], s = $('photo-side').files[0];
    const err = $('photo-error');
    if (!(h > 100 && h < 230)) return (err.textContent = 'Enter your height in cm (100–230).');
    if (!f || !s) return (err.textContent = 'Add both a front photo and a side photo.');
    err.textContent = '';
    $('measure').disabled = true;
    $('measure').textContent = 'Measuring on your device…';
    try {
      const { body, previews, warn } = await measureFromPhotos(f, s, h);
      unit = 'cm'; $('unit').value = 'cm';
      fillForm({ ...readProfile(), ...body });
      $('previews').innerHTML = '';
      previews.forEach((p) => $('previews').appendChild(p));
      $('form-note').textContent = 'Estimated from your photos (usually within a few cm). Check the lines, correct any number that looks off, then save. Your photos are deleted when you save or close.'
        + (warn.length ? ` Please double-check: ${warn.join(', ')}.` : '');
      clearPhotoInputs();
      showStep('form');
    } catch (e) {
      err.textContent = e.message.includes('fetch') || e.message.includes('import') ? 'Could not load the body-measuring model. Check your connection and try again.' : e.message;
    } finally {
      $('measure').disabled = false;
      $('measure').textContent = 'Measure me';
    }
  };
  const clearPhotoInputs = () => { $('photo-front').value = ''; $('photo-side').value = ''; };

  $('unit').onchange = (e) => { const raw = { ...readProfile(), ...readLengths() }; unit = e.target.value; fillForm(raw); };

  $('save-body').onclick = () => {
    const b = readForm();
    if (!b) return ($('form-note').textContent = 'Height, chest, waist and hips are required.');
    b.updated = new Date().toISOString().slice(0, 10);
    saveBody(b);
    $('previews').innerHTML = '';
    dlg.close();
    onChange();
  };
  $('delete-body').onclick = () => { saveBody(null); fillForm({}); $('previews').innerHTML = ''; dlg.close(); onChange(); };
}
