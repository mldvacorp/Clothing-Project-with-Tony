// Body measurements, size recommendations and on-device photo measuring.
//
// Privacy: photos are read into an in-memory canvas and measured in the browser.
// The numbers are saved on this device (localStorage). If the subscriber chooses to use
// their photo as their model, a cut-out of the front photo is kept on this device too
// (IndexedDB, see photo-body.js). Nothing is uploaded.

const BODY_STORE = 'dressup.body.v1';
// Where the measuring model loads from. A host that blocks outside addresses can ship the
// files with the app and point window.DRESSUP_CONFIG at them (see README).
const CFG = window.DRESSUP_CONFIG || {};
const MP_URL = CFG.mediapipe ? new URL(CFG.mediapipe, document.baseURI).href.replace(/\/$/, '') : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL_URL = CFG.poseModel ? new URL(CFG.poseModel, document.baseURI).href : 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task';

function loadBody() { try { return JSON.parse(localStorage.getItem(BODY_STORE)); } catch { return null; } }
function saveBody(b) { if (b) localStorage.setItem(BODY_STORE, JSON.stringify(b)); else localStorage.removeItem(BODY_STORE); }

// ---------- Photo measuring (runs entirely on this device) ----------
let landmarkerPromise = null;
function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await import(`${MP_URL}/vision_bundle.mjs`);
      const files = await vision.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
      const model = /\.txt$/.test(MODEL_URL)
        ? { modelAssetBuffer: Uint8Array.from(atob((await (await fetch(MODEL_URL)).text()).trim()), (c) => c.charCodeAt(0)) }
        : { modelAssetPath: MODEL_URL };
      const opts = (delegate) => ({ baseOptions: { ...model, delegate }, runningMode: 'IMAGE', numPoses: 1, outputSegmentationMasks: true });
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
  keepPersonOnly(mask, w, h, (P[11].x + P[12].x + P[23].x + P[24].x) / 4, (P[11].y + P[12].y + P[23].y + P[24].y) / 4);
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

// The mask can also cover other people or objects. Keep only the region joined to
// the measured person's torso (flood fill from its centre).
function keepPersonOnly(mask, w, h, cx, cy) {
  let sx = Math.round(cx), sy = Math.round(cy);
  if (!(mask[sy * w + sx] > 0.5)) return;
  const seen = new Uint8Array(w * h), q = new Int32Array(w * h);
  let head = 0, tail = 0;
  q[tail++] = sy * w + sx; seen[sy * w + sx] = 1;
  while (head < tail) {
    const i = q[head++], x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j >= 0 && j < w * h && !seen[j] && mask[j] > 0.5) { seen[j] = 1; q[tail++] = j; }
    }
  }
  for (let i = 0; i < mask.length; i++) if (!seen[i] && mask[i] > 0.5) mask[i] = 0;
}

// Ramanujan's ellipse perimeter: a torso cross-section is roughly an ellipse.
function ellipse(width, depth) {
  const a = width / 2, b = depth / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

// Typical width:depth ratios of the body's cross-sections (body-scan studies), used when
// there is no side photo. Heavier bodies are deeper for their width, so weight adjusts them.
const DEPTH_RATIO = { f: { chest: 1.3, waist: 1.35, hips: 1.4 }, m: { chest: 1.35, waist: 1.28, hips: 1.38 } };

async function measureFromPhotos(frontFile, sideFile, heightCm, weightKg, sex, keepPhoto) {
  const F = await analyse(await fileToCanvas(frontFile));
  const S = sideFile ? await analyse(await fileToCanvas(sideFile)) : null;
  const fH = F.bottom - F.top, sH = S ? S.bottom - S.top : 0;
  const fk = heightCm / fH, sk = S ? heightCm / sH : 0; // cm per pixel
  const bmi = weightKg ? weightKg / (heightCm / 100) ** 2 : 22;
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
  // When the arm touches, its outer edge is still clear, so step in by one arm's thickness.
  const armD = 0.055 * fH;
  let touching = 0;
  const trim = (s, y) => {
    if (!s) return s;
    const xa = armX(11, 13, 15, y), xb = armX(12, 14, 16, y);
    const [lx, rx] = xa < xb ? [xa, xb] : [xb, xa];
    let { l, r } = s;
    if (l <= lx + armHalf && lx > l - armHalf) { l += armD; touching++; }
    if (r >= rx - armHalf && rx < r + armHalf) { r -= armD; touching++; }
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

  // Depth: from the side photo at the same heights (matched as a fraction of body
  // height), or estimated from the front width, body type and weight.
  const scx = S ? (S.P[11].x + S.P[12].x + S.P[23].x + S.P[24].x) / 4 : 0;
  const toSide = (y) => S.top + ((y - F.top) / fH) * sH;
  const out = { height: heightCm, source: 'photo', sex };
  if (weightKg) out.weight = Math.round(weightKg);
  const lines = { front: [], side: [] };
  for (const z of ['chest', 'waist', 'hips']) {
    const a = widthAt(rows[z]), b = S ? S.span(toSide(rows[z]), scx) : null;
    if (!a || (S && !b)) throw new Error(`Could not measure the ${z}. Use a plain background and keep your arms a little away from your body.`);
    let depth;
    if (b) depth = b.w * sk;
    else {
      const adj = clamp(1 - (z === 'waist' ? 0.022 : 0.014) * (bmi - 22), 0.72, 1.12);
      depth = (a.w * fk) / (DEPTH_RATIO[sex === 'm' ? 'm' : 'f'][z] * adj);
    }
    out[z] = Math.round(ellipse(a.w * fk, depth));
    lines.front.push({ y: rows[z], ...a, z });
    if (b) lines.side.push({ y: toSide(rows[z]), ...b, z });
  }

  // Inseam: from the crotch (first gap between the legs) down to the floor.
  // The line between the legs runs midway between the knees and the ankles.
  const legX = (P[25].x + P[26].x + P[27].x + P[28].x) / 4;
  let crotch = Math.round(hip - 0.1 * torso);
  const gapNear = (y) => { const d = Math.max(4, 0.03 * F.w); for (let x = legX - d; x <= legX + d; x++) if (!F.on(x, y)) return true; return false; };
  const lowest = hip + 0.35 * torso;
  while (crotch < lowest && !gapNear(crotch)) crotch++;
  // No visible gap (thighs touching, or loose trousers): use the usual drop below the hip joints.
  if (crotch >= lowest) crotch = Math.round(hip + 0.22 * torso);
  const inseam = (F.bottom - crotch) * fk;
  if (inseam > 0.35 * heightCm && inseam < 0.56 * heightCm) {
    out.inseam = Math.round(inseam);
    F.crotch = crotch;
    lines.front.push({ y: crotch, l: legX - 15, r: legX + 15, z: 'crotch' });
  }

  // Foot length from the side photo (heel to toe tip).
  if (S) {
    const foot = Math.max(Math.abs(S.P[29].x - S.P[31].x), Math.abs(S.P[30].x - S.P[32].x)) * sk;
    if (foot > 18 && foot < 34) out.foot = Math.round(foot + 1); // landmark sits just inside the toe tip
  }

  const warn = [];
  if (touching > 40) warn.push('chest (your arms were touching your body; hold them a little away for a better result)');
  if (out.waist > out.chest + 25 || out.waist < out.chest - 45) warn.push('waist');
  if (out.hips < out.waist - 10) warn.push('hips');
  const photo = keepPhoto ? makePhotoModel(F, widthAt) : null;
  const previews = [drawPreview(F, lines.front, F.top, F.bottom)];
  if (S) previews.push(drawPreview(S, lines.side, S.top, S.bottom));
  return { body: out, previews, warn, photo };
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
  ['height', 'Height', true], ['weight', 'Weight', false], ['chest', 'Chest / bust', true], ['waist', 'Waist', true],
  ['hips', 'Hips', true], ['inseam', 'Inside leg', false], ['foot', 'Foot length', false],
];
let unit = 'cm';
const IN = 2.54, LB = 0.45359;
const per = (k) => (k === 'weight' ? LB : IN); // metric units per imperial unit
let pendingPhoto = null; // cut-out made by the last measuring, kept only if saved

// welcome: the first screen a new subscriber sees, before they have a profile.
// A full profile is measurements plus the subscriber's photo. A visitor without one sees the welcome
// screen and chooses: add a photo, or skip it and use the studio mannequins. The choice is remembered.
const profileComplete = () => !!(loadBody() && MY_PHOTO);
const MANNEQUIN_KEY = 'dressup.mannequin.v1';
const usesMannequins = () => { try { return localStorage.getItem(MANNEQUIN_KEY) === '1'; } catch { return false; } };
const chooseMannequins = () => { try { localStorage.setItem(MANNEQUIN_KEY, '1'); } catch { /* still works for this visit */ } };
let photoRequired = false; // nothing forces the photo any more; kept so the save step can still ask for one
function openBodyDialog() {
  const dlg = document.getElementById('body-dialog');
  const welcome = !profileComplete();
  document.getElementById('intro-title').textContent = welcome ? 'Welcome. How do you want to try clothes on?' : 'Find your size';
  dlg.querySelectorAll('#keep-photo-row, #delete-body').forEach((e) => (e.hidden = welcome));
  dlg.querySelectorAll('.close, #go-manual').forEach((e) => (e.hidden = false));
  document.getElementById('go-mannequin').hidden = !welcome;
  if (welcome) document.getElementById('keep-photo').checked = true;
  showStep(welcome || !loadBody() ? 'intro' : 'form');
  fillForm(loadBody() || {});
  dlg.showModal();
}

function showStep(name) {
  document.querySelectorAll('#body-dialog .step').forEach((s) => (s.hidden = s.dataset.step !== name));
}

function fillForm(b) {
  document.getElementById('m-sex').value = b.sex || 'f';
  for (const [k] of FIELDS) {
    const v = b[k];
    document.getElementById('m-' + k).value = v ? (unit === 'in' ? (v / per(k)).toFixed(k === 'weight' ? 0 : 1) : Math.round(v)) : '';
  }
  document.querySelectorAll('.unit-label').forEach((e) => (e.textContent = unit));
  document.querySelectorAll('.wunit-label').forEach((e) => (e.textContent = unit === 'in' ? 'lb' : 'kg'));
}
function readForm() {
  const b = { sex: document.getElementById('m-sex').value };
  for (const [k, , req] of FIELDS) {
    const raw = parseFloat(document.getElementById('m-' + k).value);
    if (!raw) { if (req) return null; continue; }
    b[k] = Math.round(unit === 'in' ? raw * per(k) : raw);
  }
  return b;
}

function initBodyUI(onChange) {
  const $ = (id) => document.getElementById(id);
  const dlg = $('body-dialog');
  const consentOk = () => $('c-age').checked && $('c-photos').checked;
  const syncConsent = () => { $('go-photos').disabled = !consentOk(); };
  $('c-age').onchange = $('c-photos').onchange = syncConsent;
  syncConsent();

  $('go-photos').onclick = () => {
    const b = loadBody();
    if (b) { $('photo-sex').value = b.sex || 'f'; $('photo-height').value ||= b.height; if (b.weight) $('photo-weight').value ||= b.weight; }
    showStep('photos'); $('photo-error').textContent = '';
  };
  $('go-manual').onclick = () => { showStep('form'); $('form-note').textContent = 'Measure over light clothing with a soft tape.'; };
  $('back-intro').onclick = () => showStep('intro');
  // While the photo is required, Escape must not close the welcome screen.
  dlg.addEventListener('cancel', (e) => { if (photoRequired) e.preventDefault(); });
  // Closing the welcome screen without adding a photo means: use the mannequins.
  dlg.addEventListener('close', () => { if (!profileComplete()) chooseMannequins(); });
  $('go-mannequin').onclick = () => { clearPhotos(); chooseMannequins(); dlg.close(); };
  $('remeasure').onclick = () => showStep('intro');
  dlg.querySelectorAll('.close').forEach((b) => (b.onclick = () => { clearPhotos(); dlg.close(); }));

  const clearPhotos = () => { $('photo-front').value = ''; $('photo-side').value = ''; $('previews').innerHTML = ''; pendingPhoto = null; };

  $('measure').onclick = async () => {
    const h = parseFloat($('photo-height').value), wt = parseFloat($('photo-weight').value) || null;
    const f = $('photo-front').files[0], s = $('photo-side').files[0];
    const err = $('photo-error');
    if (!(h > 100 && h < 230)) return (err.textContent = 'Enter your height in cm (100–230).');
    if (wt !== null && !(wt > 30 && wt < 300)) return (err.textContent = 'Enter your weight in kg (30–300), or leave it empty.');
    if (!f) return (err.textContent = 'Add a front photo of your whole body.');
    err.textContent = '';
    $('measure').disabled = true;
    $('measure').textContent = 'Measuring on your device…';
    try {
      const { body, previews, warn, photo } = await measureFromPhotos(f, s, h, wt, $('photo-sex').value, $('keep-photo').checked);
      pendingPhoto = photo;
      unit = 'cm'; $('unit').value = 'cm';
      fillForm(body);
      $('previews').innerHTML = '';
      previews.forEach((p) => $('previews').appendChild(p));
      $('form-note').textContent = `Estimated from your photo${s ? 's' : ''} (usually within a few cm${s ? '' : '; a side photo makes chest, waist and hips more accurate'}). Check the lines, correct any number that looks off, then save. `
        + (photo ? 'Your cut-out photo will be your model, kept only on this device. ' : 'Your photos are deleted when you save or close. ')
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

  $('unit').onchange = (e) => { const b = readForm() || {}; const raw = {}; for (const [k] of FIELDS) { const v = parseFloat($('m-' + k).value); if (v) raw[k] = unit === 'in' ? v * per(k) : v; } unit = e.target.value; fillForm(raw); };

  $('save-body').onclick = async () => {
    const b = readForm();
    if (!b) return ($('form-note').textContent = 'Height, chest, waist and hips are required.');
    if (photoRequired && !pendingPhoto) return ($('form-note').textContent = 'Your photo is needed to create your profile. Press "Measure again" and add it.');
    b.updated = new Date().toISOString().slice(0, 10);
    const photo = pendingPhoto;
    if (photo) {
      try { await savePhoto(photo); }
      catch { return ($('form-note').textContent = 'Your photo could not be kept on this device, so your profile was not saved. This can happen in a private browsing window: open the app in a normal window and try again.'); }
    }
    saveBody(b);
    clearPhotos();
    dlg.close();
    onChange();
  };
  $('delete-body').onclick = async () => { saveBody(null); await deletePhoto(); fillForm({}); clearPhotos(); dlg.close(); onChange(); openBodyDialog(); };
}
