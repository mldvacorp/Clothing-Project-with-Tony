// "My photo" mode: the subscriber's own photo is the model, and clothes are drawn on it.
//
// The photo is cut out from its background on this device and kept only in this
// browser (IndexedDB), and only if the subscriber chooses to keep it. Nothing is uploaded.
// Alongside the picture we keep the body geometry found in it (pose landmarks and the
// silhouette's edges row by row), so garments follow the real outline of the body.

const PHOTO_DB = 'dressup-photo', PHOTO_KEY = 'me';
let MY_PHOTO = null; // { url, geo }

function photoDb() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(PHOTO_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photo');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function photoTx(mode, fn) {
  const db = await photoDb();
  return new Promise((ok, fail) => {
    const tx = db.transaction('photo', mode), req = fn(tx.objectStore('photo'));
    tx.oncomplete = () => { db.close(); ok(req?.result); };
    tx.onerror = () => { db.close(); fail(tx.error); };
  });
}
async function loadPhoto() { try { MY_PHOTO = (await photoTx('readonly', (s) => s.get(PHOTO_KEY))) || null; } catch { MY_PHOTO = null; } return MY_PHOTO; }
async function savePhoto(p) { await photoTx('readwrite', (s) => s.put(p, PHOTO_KEY)); MY_PHOTO = p; }
async function deletePhoto() { try { await photoTx('readwrite', (s) => s.delete(PHOTO_KEY)); } catch {} MY_PHOTO = null; }

// ---------- From an analysed photo (see body.js analyse) to a cut-out + geometry ----------
function makePhotoModel(F, widthAt) {
  const P = F.P, bodyH = F.bottom - F.top;
  const cx = (P[11].x + P[12].x + P[23].x + P[24].x) / 4;
  const shY = (P[11].y + P[12].y) / 2, hipY = (P[23].y + P[24].y) / 2;

  // Crop around the person, then scale so the picture is at most 1100 px tall.
  let minX = F.w, maxX = 0;
  for (let y = F.top; y <= F.bottom; y += 2) for (let x = 0; x < F.w; x += 2) if (F.on(x, y)) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  const pad = 0.03 * bodyH;
  const x0 = Math.max(0, Math.floor(minX - pad)), x1 = Math.min(F.w, Math.ceil(maxX + pad));
  const y0 = Math.max(0, Math.floor(F.top - pad)), y1 = Math.min(F.h, Math.ceil(F.bottom + pad));
  const sc = Math.min(1, 1100 / (y1 - y0));
  const cw = Math.round((x1 - x0) * sc), ch = Math.round((y1 - y0) * sc);

  // Full-resolution crop with the background made transparent (soft mask edge).
  const full = document.createElement('canvas');
  full.width = x1 - x0; full.height = y1 - y0;
  const g = full.getContext('2d');
  g.drawImage(F.canvas, -x0, -y0);
  const im = g.getImageData(0, 0, full.width, full.height);
  for (let y = 0; y < full.height; y++) for (let x = 0; x < full.width; x++) {
    const m = F.mask[(y + y0) * F.w + (x + x0)];
    im.data[(y * full.width + x) * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (m - 0.55) / 0.35))) // tight edge: no fringe of the old background;
  }
  g.putImageData(im, 0, 0);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  const og = out.getContext('2d');
  og.imageSmoothingQuality = 'high';
  og.drawImage(full, 0, 0, cw, ch);
  let url = out.toDataURL('image/webp', 0.9);
  if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/png');
  full.width = full.height = out.width = out.height = 0;

  const T = (x, y) => [(x - x0) * sc, (y - y0) * sc];
  const lm = P.map((p) => T(p.x, p.y).map((v) => Math.round(v * 10) / 10));

  // Leg line for each screen side: hip -> knee -> ankle landmarks.
  const legIdx = { '-1': P[24].x < P[23].x ? [24, 26, 28] : [23, 25, 27], '1': P[24].x < P[23].x ? [23, 25, 27] : [24, 26, 28] };
  const legLineX = (side, y) => {
    const [a, b, c] = legIdx[side].map((i) => P[i]);
    const [p, q] = y <= b.y ? [a, b] : [b, c];
    const t = Math.max(0, Math.min(1.3, (y - p.y) / ((q.y - p.y) || 1)));
    return p.x + (q.x - p.x) * t;
  };
  const segments = (y) => {
    const s = [];
    let st = -1;
    for (let x = 0; x <= F.w; x++) {
      const v = x < F.w && F.on(x, y);
      if (v && st < 0) st = x;
      if (!v && st >= 0) { if (x - st > 2) s.push([st, x - 1]); st = -1; }
    }
    return s;
  };
  // Edges of one leg in row y: the segment holding that leg's line. When both legs
  // are in one segment (thighs touching), split it at the body's centre.
  const legSpan = (side, y, segs) => {
    const lx = legLineX(side, y);
    let seg = segs.find(([l, r]) => lx >= l - 3 && lx <= r + 3);
    if (!seg) return null;
    let [l, r] = seg;
    if (l < cx && r > cx) { if (side < 0) r = cx; else l = cx; }
    return [l, r];
  };

  // Silhouette rows from the shoulders to the ankles.
  const ankleY = (P[27].y + P[28].y) / 2;
  const step = bodyH / 260, rows = [];
  for (let y = shY - 0.02 * bodyH; y <= ankleY; y += step) {
    const t = widthAt(y), segs = y > hipY ? segments(Math.round(y)) : null;
    const L = segs ? legSpan(-1, y, segs) : null, R = segs ? legSpan(1, y, segs) : null;
    const pt = (x) => Math.round((x - x0) * sc * 10) / 10;
    rows.push([Math.round((y - y0) * sc * 10) / 10, t ? pt(t.l) : null, t ? pt(t.r + 1) : null,
      L ? pt(L[0]) : null, L ? pt(L[1] + 1) : null, R ? pt(R[0]) : null, R ? pt(R[1] + 1) : null]);
  }

  // Arm thickness, measured across the arm at the upper arm and the forearm.
  const armIdx = { '-1': P[12].x < P[11].x ? [12, 14, 16] : [11, 13, 15], '1': P[12].x < P[11].x ? [11, 13, 15] : [12, 14, 16] };
  const across = (a, b, t) => {
    const px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    const walk = (s) => { let d = 0; while (d < 0.08 * bodyH && F.on(px + s * nx * d, py + s * ny * d)) d++; return d; };
    const o = walk(1), i = walk(-1);
    return Math.min(o, i) * 2 * sc; // the smaller side is free of the torso if the arm touches it
  };
  const arms = {};
  for (const s of ['-1', '1']) {
    const [sh, el, wr] = armIdx[s].map((i) => P[i]);
    arms[s] = { idx: armIdx[s], upper: across(sh, el, 0.45), fore: across(el, wr, 0.4) };
  }

  const crotch = F.crotch ? (F.crotch - y0) * sc : null;
  return {
    url,
    geo: {
      w: cw, h: ch, top: (F.top - y0) * sc, bottom: (F.bottom - y0) * sc, cx: (cx - x0) * sc,
      lm, rows, crotch, arms, legIdx,
    },
  };
}

// ---------- A body object (same interface as buildBody) that follows the photo ----------
function buildPhotoBody(meas, photo) {
  const M0 = buildBody(meas), B = buildBody(meas);
  const g = photo.geo, H = B.H, cm = B.cm;
  const k = cm(H) / (g.bottom - g.top); // svg units per photo pixel
  const X = (x) => CX + (x - g.cx) * k, Y = (y) => FLOOR - (g.bottom - y) * k, toPx = (y) => g.bottom - (FLOOR - y) / k;
  const lm = (i) => [X(g.lm[i][0]), Y(g.lm[i][1])];
  const midY = (a, b) => (lm(a)[1] + lm(b)[1]) / 2;

  // Map the model's heights onto the photo through matching body landmarks.
  const anchors = [[M0.L.top, Y(g.top)], [M0.L.shoulder, midY(11, 12)], [FLOOR - cm(0.53 * H), midY(23, 24)],
    [M0.L.knee, midY(25, 26)], [M0.L.ankle, midY(27, 28)], [FLOOR, FLOOR]].filter((a, i, arr) => i === 0 || a[1] > arr[i - 1][1]);
  const pw = (pairs, v) => {
    if (v <= pairs[0][0]) return pairs[0][1] + (v - pairs[0][0]) * ((pairs[1][1] - pairs[0][1]) / (pairs[1][0] - pairs[0][0]));
    for (let i = 1; i < pairs.length; i++) if (v <= pairs[i][0] || i === pairs.length - 1) {
      const [a, b] = [pairs[i - 1], pairs[i]];
      return a[1] + ((v - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
    }
  };
  const toPhoto = (y) => pw(anchors, y), toModel = (y) => pw(anchors.map(([a, b]) => [b, a]), y);
  for (const key of Object.keys(B.L)) B.L[key] = toPhoto(M0.L[key]);
  if (g.crotch) B.L.crotch = clamp(Y(g.crotch), B.L.hip + cm(2), B.L.knee - cm(15));
  B.L.thigh = Math.max(B.L.thigh, B.L.crotch + cm(4));

  // Head: the eyes sit halfway down the head.
  const eyeY = midY(2, 5), earW = Math.abs(lm(7)[0] - lm(8)[0]);
  const top = Y(g.top), hh = clamp(2 * (eyeY - top), cm(0.1 * H), cm(0.16 * H));
  B.head = { cx: lm(0)[0], top, h: hh, w: earW > cm(8) ? earW * 1.08 : M0.head.w, chin: top + hh };
  B.L.chin = B.head.chin;
  B.L.neck = Math.max(B.L.neck, lerp(B.head.chin, B.L.shoulder, 0.35));

  // Silhouette rows (photo px) -> widths in svg units, averaged over a few rows.
  const r0 = g.rows[0][0], rStep = (g.rows[g.rows.length - 1][0] - r0) / (g.rows.length - 1);
  // Median over ~5% of body height, so hands resting on the hips don't dent the outline.
  const rowsNear = (y) => { const i = Math.round((toPx(y) - r0) / rStep); const out = []; for (let j = i - 7; j <= i + 7; j++) if (g.rows[j]) out.push(g.rows[j]); return out; };
  const avg = (vals) => { const v = vals.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return v.length >= 3 ? v[v.length >> 1] : null; };
  const torsoHalf = (y) => avg(rowsNear(y).map((r) => (r[1] != null ? ((r[2] - r[1]) / 2) * k : null)));
  const legPart = (y) => {
    const rs = rowsNear(y);
    const c = avg(rs.flatMap((r) => [r[3] != null ? Math.abs((r[3] + r[4]) / 2 - g.cx) : null, r[5] != null ? Math.abs((r[5] + r[6]) / 2 - g.cx) : null]));
    const h = avg(rs.flatMap((r) => [r[3] != null ? (r[4] - r[3]) / 2 : null, r[5] != null ? (r[6] - r[5]) / 2 : null]));
    return c == null || h == null ? null : { c: (c * k) / cm(1), h: (h * k) / cm(1) };
  };
  const sane = (v, ref) => v != null && v > ref * 0.55 && v < ref * 1.7;

  // Between shoulders and armpits the arms join the outline, so use the model there,
  // scaled to match the photo at the armpit.
  const pit = torsoHalf(B.L.armpit), pitM = M0.half(M0.L.armpit);
  const upperK = sane(pit, pitM) ? clamp(pit / pitM, 0.75, 1.35) : 1;
  B.legCenter = (y) => { const p = y > B.L.crotch ? legPart(y) : null; const ref = M0.legCenter(toModel(y)); return p && sane(p.c + 2, ref + 2) ? p.c : ref; };
  B.legHalf = (y) => { const p = y > B.L.crotch ? legPart(y) : null; const ref = M0.legHalf(toModel(y)); return p && sane(p.h, ref) ? p.h : ref; };
  const torsoAt = (y) => { const ref = M0.half(toModel(y)), t = torsoHalf(y); return sane(t, ref) ? t : ref; };
  const hipHalf = torsoAt(B.L.hip), crotchHalf = Math.min(torsoAt(B.L.crotch), hipHalf), blend = cm(8);
  B.half = (y) => {
    if (y < B.L.armpit) return M0.half(toModel(y)) * lerp(1, upperK, clamp((y - B.L.neck) / (B.L.armpit - B.L.neck), 0, 1));
    if (y <= B.L.hip) return torsoAt(y);
    if (y <= B.L.crotch) return Math.min(torsoAt(y), hipHalf); // below the hips the body only narrows
    const legs = cm(B.legCenter(y) + B.legHalf(y));
    return y < B.L.crotch + blend ? lerp(crotchHalf, legs, (y - B.L.crotch) / blend) : legs;
  };

  // Arms from the shoulder, elbow and wrist landmarks, thickness from the photo.
  const armK = {};
  for (const s of ['-1', '1']) {
    const a = g.arms[s], [i0, i1, i2] = a.idx;
    const J = lm(i0), E = lm(i1), Wr = lm(i2);
    J[1] += cm(1.2); J[0] -= +s * cm(0.8);
    const unit = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    B.arms[s] = { J, E, Wr, d1: unit(J, E), d2: unit(E, Wr), up: Math.hypot(E[0] - J[0], E[1] - J[1]), lo: Math.hypot(Wr[0] - E[0], Wr[1] - E[1]) };
    const mu = M0.armPoint(+s, 0.3).w, mf = M0.armPoint(+s, 0.75).w;
    armK[s] = [a.upper * k > 0 ? clamp((a.upper * k) / mu, 0.75, 1.4) : 1, a.fore * k > 0 ? clamp((a.fore * k) / mf, 0.75, 1.4) : 1];
  }
  B.armPoint = (side, t) => {
    const a = B.arms[side], uf = a.up / (a.up + a.lo);
    const [P, Q, d] = t <= uf ? [a.J, a.E, a.d1] : [a.E, a.Wr, a.d2];
    const u = t <= uf ? t / uf : (t - uf) / (1 - uf);
    const n = [side * d[1], -side * d[0]];
    const sk = lerp(armK[side][0], armK[side][1], clamp((t - 0.3) / 0.45, 0, 1));
    return { x: lerp(P[0], Q[0], u), y: lerp(P[1], Q[1], u), w: M0.armPoint(side, t).w * sk, n, d };
  };

  const ankleX = { '-1': lm(g.legIdx['-1'][2])[0], '1': lm(g.legIdx['1'][2])[0] };
  B.foot = (side) => ({ ...M0.foot(side), ax: ankleX[side], ankleW: cm(B.legHalf(B.L.ankle) * 2) });

  // Hands, as polygons around the hand landmarks (wrist, pinky, index, thumb).
  const hands = {};
  for (const s of ['-1', '1']) {
    const wr = g.arms[s].idx[2], ids = wr === 15 ? [15, 17, 19, 21] : [16, 18, 20, 22];
    const pts = ids.map(lm), c = pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
    const grow = (p, f) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f];
    hands[s] = pts.map((p) => grow(p, 1.6));
  }
  B.photo = { url: photo.url, x: X(0), y: Y(0), w: g.w * k, h: g.h * k, hands };
  return B;
}

// The photo itself, and the arms/hands cut from it to sit on top of the clothes.
function photoImage(B) {
  const p = B.photo;
  return `<image href="${p.url}" x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}" preserveAspectRatio="none"/>`;
}
function photoArms(B, uid) {
  const parts = [-1, 1].map((s) => {
    const n = 8, outer = [], inner = [];
    for (let i = 0; i <= n; i++) {
      const t = 0.14 + (i / n) * 0.86, q = B.armPoint(s, t), w = q.w / 2 + B.cm(0.6);
      outer.push([q.x + q.n[0] * w, q.y + q.n[1] * w]);
      inner.push([q.x - q.n[0] * w, q.y - q.n[1] * w]);
    }
    return `<path d="${smoothPath([...outer, ...inner.reverse()])}"/><path d="${smoothPath(B.photo.hands[s])}"/>`;
  }).join('');
  return `<defs><clipPath id="${uid}arms">${parts}</clipPath></defs><g clip-path="url(#${uid}arms)">${photoImage(B)}</g>`;
}
