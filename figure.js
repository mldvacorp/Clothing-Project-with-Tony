// Realistic, measurement-driven human figure (front view).
// Everything is in centimetres scaled by S svg-units/cm, standing on FLOOR.
// Proportions follow standard anthropometric ratios of stature; widths come from
// the person's own circumferences, so the silhouette matches their real shape.

const S = 3;          // svg units per cm
const FLOOR = 585;    // y of the floor
const CX = 150;       // body centre line

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;

// Catmull-Rom spline through points, as cubic Bezier segments (no leading M).
function curveThrough(pts, k = 1) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${r1(p1[0] + ((p2[0] - p0[0]) / 6) * k)},${r1(p1[1] + ((p2[1] - p0[1]) / 6) * k)} ${r1(p2[0] - ((p3[0] - p1[0]) / 6) * k)},${r1(p2[1] - ((p3[1] - p1[1]) / 6) * k)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d;
}
const M = (p) => `M${r1(p[0])},${r1(p[1])}`;
const Lto = (p) => ` L${r1(p[0])},${r1(p[1])}`;
function smoothPath(pts, close = true) { return M(pts[0]) + curveThrough(pts) + (close ? ' Z' : ''); }
function interp(keys, y) {
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (y <= keys[i][0]) {
      const t = (y - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      const s = (1 - Math.cos(Math.PI * t)) / 2; // ease between keypoints, no kinks
      return lerp(keys[i - 1][1], keys[i][1], s);
    }
  }
  return keys[keys.length - 1][1];
}

function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('');
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(clamp(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt, 0, 255));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

// Front width of a body cross-section from its circumference, treating it as an
// ellipse with width:depth ratio k (typical ratios from body-scan studies).
function frontWidth(circ, k) { return (2 * circ) / (Math.PI * Math.sqrt(2 * (1 + 1 / (k * k)))); }

const DEFAULT_BODY = { sex: 'f', height: 168, chest: 88, waist: 70, hips: 96 };
const DEFAULT_BODY_M = { sex: 'm', height: 178, chest: 98, waist: 84, hips: 98 };

function buildBody(meas) {
  const m = { ...DEFAULT_BODY, ...(meas || {}) };
  const f = m.sex !== 'm';
  const H = m.height, C = m.chest, W = m.waist, HP = m.hips;
  const cm = (v) => v * S;
  const Y = (fr) => FLOOR - fr * H * S;

  const chestW = frontWidth(C, f ? 1.3 : 1.35);
  const waistW = frontWidth(W, f ? 1.35 : 1.28);
  const hipW = frontWidth(HP, f ? 1.4 : 1.38);
  const shoulderW = Math.max(chestW + 4, f ? 0.155 * H + 0.15 * C : 0.17 * H + 0.16 * C);
  const neckW = (f ? 0.064 : 0.074) * H + (C - 88) * 0.03;
  const crotchF = clamp((m.inseam || H * 0.455) / H, 0.42, 0.49);

  const L = {
    top: Y(1), chin: Y(0.87), neck: Y(0.835), shoulder: Y(0.815), armpit: Y(0.752), bust: Y(0.72),
    underbust: Y(0.688), waist: Y(f ? 0.625 : 0.605), highHip: Y(0.578), hip: Y(Math.max(crotchF + 0.045, 0.515)),
    crotch: Y(crotchF), thigh: Y(crotchF - 0.08), knee: Y(0.285), calf: Y(0.205), ankle: Y(0.045), floor: FLOOR,
  };

  // Torso half-widths (cm) at key heights.
  const bust = f ? Math.max(0, (C - W - 12) * 0.05) : 0;
  const torsoKeys = [
    [L.neck, neckW / 2],
    [lerp(L.neck, L.shoulder, 0.55), lerp(neckW / 2, shoulderW / 2, 0.5)],
    [L.shoulder, shoulderW / 2 - 2.2],
    [L.shoulder + cm(3), shoulderW / 2 - 1.2],
    [L.armpit, chestW / 2 + 0.6],
    [L.bust, chestW / 2 + bust],
    [L.underbust, lerp(chestW, waistW, 0.45) / 2],
    [L.waist, waistW / 2],
    [L.highHip, lerp(waistW, hipW, 0.65) / 2],
    [L.hip, hipW / 2],
    [L.crotch, (hipW / 2) * 0.985],
  ];

  // Legs: centre line from hip socket to ankle, widths shrinking down the leg.
  const crotchC = hipW / 4, ankleC = Math.max(4.4, hipW * 0.19);
  const legKeys = [
    [L.crotch, hipW / 2], [L.thigh, hipW * 0.42], [lerp(L.thigh, L.knee, 0.55), hipW * 0.34],
    [L.knee, Math.max(8.5, hipW * 0.27)], [L.calf, hipW * 0.3], [lerp(L.calf, L.ankle, 0.6), hipW * 0.2], [L.ankle, 6 + (hipW - 35) * 0.06],
  ];
  const legCenter = (y) => lerp(crotchC, ankleC, clamp((y - L.crotch) / (L.ankle - L.crotch), 0, 1));
  const legHalf = (y) => interp(legKeys, y) / 2;
  // Calf muscle sits a little to the outside of the leg's centre line.
  const calfShift = (y) => Math.max(0, 1 - Math.abs(y - L.calf) / cm(10)) * 0.5;
  function leg(side, y) {
    const c = legCenter(y), h = legHalf(y), sh = calfShift(y);
    const outer = CX + side * cm(c + h + sh);
    let inner = CX + side * cm(Math.max(0.15, c - h + sh * 0.3));
    return { outer, inner, c: CX + side * cm(c) };
  }
  // Half-width of the whole silhouette at height y (torso, or the legs below the crotch).
  function half(y) {
    if (y <= L.crotch) return cm(interp(torsoKeys, y));
    return cm(legCenter(y) + legHalf(y) + calfShift(y));
  }

  // Arms hang in a relaxed A-pose.
  const armTopW = 0.1 * C * (f ? 0.98 : 1.08) + (HP - C) * 0.02;
  const armWs = [[0, armTopW * 1.02], [0.18, armTopW], [0.45, armTopW * 0.8], [0.56, armTopW * 0.72], [0.66, armTopW * 0.8], [1, armTopW * 0.56]];
  const theta = ((f ? 9 : 8) + Math.max(0, (HP - 100) * 0.12)) * (Math.PI / 180);
  const armLen = 0.332 * H, upperFrac = 0.56;
  function armGeom(side) {
    const J = [CX + side * cm(shoulderW / 2 - armTopW * 0.5), L.shoulder + cm(0.026 * H)];
    const d1 = [side * Math.sin(theta), Math.cos(theta)];
    const d2 = [side * Math.sin(theta - 0.04), Math.cos(theta - 0.04)];
    const E = [J[0] + d1[0] * cm(armLen * upperFrac), J[1] + d1[1] * cm(armLen * upperFrac)];
    const Wr = [E[0] + d2[0] * cm(armLen * (1 - upperFrac)), E[1] + d2[1] * cm(armLen * (1 - upperFrac))];
    return { J, E, Wr, d1, d2 };
  }
  const arms = { '-1': armGeom(-1), '1': armGeom(1) };
  // Point t (0 shoulder .. 1 wrist) along an arm, with its width and outward normal.
  function armPoint(side, t) {
    const a = arms[side];
    const [P, Q, d] = t <= upperFrac ? [a.J, a.E, a.d1] : [a.E, a.Wr, a.d2];
    const u = t <= upperFrac ? t / upperFrac : (t - upperFrac) / (1 - upperFrac);
    const n = [side * d[1], -side * d[0]]; // points away from the body
    return { x: lerp(P[0], Q[0], u), y: lerp(P[1], Q[1], u), w: cm(interp(armWs.map(([k, v]) => [k, v]), t)), n, d };
  }

  const headH = 0.13 * H, headW = 0.088 * H * (f ? 1 : 1.05);
  const head = { cx: CX, top: L.top, h: cm(headH), w: cm(headW), chin: L.top + cm(headH) };
  const foot = (side) => ({ ax: leg(side, L.ankle).c, ankleW: cm(legHalf(L.ankle) * 2), footW: cm(0.056 * H), len: cm(0.15 * H) });

  return { m, sex: f ? 'f' : 'm', H, L, cm, half, leg, legCenter, legHalf, armPoint, arms, head, foot, torsoKeys,
    widths: { chestW, waistW, hipW, shoulderW, neckW, armTopW } };
}

// Outline of torso + legs as one closed path, and the shading pieces.
function bodyPaths(B) {
  const { L, cm } = B;
  const outerLeft = B.torsoKeys.map(([y, h]) => [CX - cm(h), y]);
  const legYs = [B.L.thigh, lerp(L.thigh, L.knee, 0.55), L.knee, L.calf, lerp(L.calf, L.ankle, 0.6), L.ankle];
  const side = (s) => {
    const outer = legYs.map((y) => [B.leg(s, y).outer, y]);
    const inner = legYs.map((y) => [B.leg(s, y).inner, y]).reverse();
    const ft = B.foot(s);
    const footPts = [
      [ft.ax + s * ft.ankleW * 0.55, L.ankle + cm(3)],
      [ft.ax + s * ft.footW * 0.62, FLOOR - cm(1.2)],
      [ft.ax + s * ft.footW * 0.1, FLOOR + cm(0.6)],
      [ft.ax - s * ft.footW * 0.5, FLOOR - cm(0.6)],
      [ft.ax - s * ft.ankleW * 0.5, L.ankle + cm(3)],
    ];
    return { outer, inner, footPts };
  };
  const Ls = side(-1), Rs = side(1);
  const crotch = [CX, L.crotch + cm(0.6)];
  const mirror = (pts) => pts.map(([x, y]) => [2 * CX - x, y]);

  let d = M(outerLeft[0]) + curveThrough([...outerLeft, ...Ls.outer]);
  d += curveThrough([Ls.outer[Ls.outer.length - 1], ...Ls.footPts], 0.8);
  d += curveThrough([Ls.footPts[Ls.footPts.length - 1], ...Ls.inner, crotch]);
  d += curveThrough([crotch, ...Rs.inner.slice().reverse()]);
  const rFoot = Rs.footPts.slice().reverse();
  d += curveThrough([Rs.inner[0], ...rFoot], 0.8);
  d += curveThrough([rFoot[rFoot.length - 1], ...Rs.outer.slice().reverse(), ...mirror(outerLeft).reverse()]);
  d += ' Z';

  const torso = M(outerLeft[0]) + curveThrough(outerLeft) + Lto([CX, L.crotch + cm(2)]) + Lto(mirror(outerLeft)[outerLeft.length - 1])
    + curveThrough(mirror(outerLeft).reverse()) + ' Z';
  const legShape = (s) => {
    const o = s === -1 ? Ls : Rs;
    return M([B.leg(s, L.crotch).outer, L.crotch]) + curveThrough([[B.leg(s, L.crotch).outer, L.crotch], ...o.outer]) + Lto(o.inner[0])
      + curveThrough([...o.inner, [CX + s * cm(0.2), L.crotch]]) + ' Z';
  };
  return { outline: d, torso, legs: [legShape(-1), legShape(1)], feet: [Ls.footPts, Rs.footPts] };
}

function armPath(B, side, tEnd = 1, extra = 0, cap = true) {
  const n = 9, outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * tEnd, p = B.armPoint(side, t), w = p.w / 2 + extra;
    outer.push([p.x + p.n[0] * w, p.y + p.n[1] * w]);
    inner.push([p.x - p.n[0] * w, p.y - p.n[1] * w]);
  }
  // Rounded shoulder cap (deltoid): an arc from the inner to the outer side over the top.
  const p0 = B.armPoint(side, 0), r = p0.w / 2 + extra, capPts = [];
  for (let a = 150; a >= 30; a -= 30) {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180) * 0.85;
    capPts.push([p0.x + p0.n[0] * r * c - p0.d[0] * r * s, p0.y + p0.n[1] * r * c - p0.d[1] * r * s]);
  }
  const pts = cap ? [...capPts, ...outer, ...inner.reverse()] : [...outer, ...inner.reverse()];
  return smoothPath(pts);
}

function handPath(B, side) {
  const a = B.arms[side], p = B.armPoint(side, 1), d = a.d2, n = [side * d[1], -side * d[0]];
  const len = B.cm(0.105 * B.H), w = p.w * 0.62;
  const at = (s, o) => [a.Wr[0] + d[0] * len * s + n[0] * o, a.Wr[1] + d[1] * len * s + n[1] * o];
  return smoothPath([at(0, w * 0.85), at(0.4, w * 1.05), at(0.8, w * 0.8), at(1, 0), at(0.85, -w * 0.75), at(0.45, -w * 1.15), at(0.1, -w * 0.95)]);
}

// Shared gradients: soft cylindrical shading for skin and fabric, hair sheen.
function figureDefs(uid, skin) {
  return `<defs>
  <linearGradient id="${uid}sh" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".24"/><stop offset=".2" stop-color="#000" stop-opacity="0"/>
    <stop offset=".48" stop-color="#fff" stop-opacity=".09"/><stop offset=".8" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
  <radialGradient id="${uid}hd" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${shade(skin, 0.08)}"/><stop offset=".7" stop-color="${skin}"/><stop offset="1" stop-color="${shade(skin, -0.18)}"/></radialGradient>
  <linearGradient id="${uid}hair" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
  </defs>`;
}

function drawBodySkin(B, skin, uid) {
  const P = bodyPaths(B), edge = shade(skin, -0.3);
  return `<path d="${P.outline}" fill="${skin}"/>
  <path d="${P.torso}" fill="url(#${uid}sh)"/>${P.legs.map((l) => `<path d="${l}" fill="url(#${uid}sh)"/>`).join('')}
  <path d="${P.outline}" fill="none" stroke="${edge}" stroke-width="0.9" stroke-linejoin="round"/>
  ${kneeHints(B, edge)}`;
}
function kneeHints(B, c) {
  return [-1, 1].map((s) => { const k = B.leg(s, B.L.knee); return `<path d="M${r1(k.c - B.cm(1.6))},${r1(B.L.knee + B.cm(1))} q${B.cm(1.6)},${B.cm(1.2)} ${B.cm(3.2)},0" stroke="${c}" stroke-opacity=".35" fill="none" stroke-width=".8"/>`; }).join('');
}

// Neutral fitted base layer so the figure is never bare.
function drawBaseLayer(B, uid) {
  const { L, cm } = B, c = '#e9e2da', e = '#cfc5bb';
  const top = L.armpit - cm(1), bottom = L.underbust + cm(1);
  const bra = [];
  for (let i = 0; i <= 6; i++) { const y = lerp(top, bottom, i / 6); bra.push([CX - B.half(y) - 0.3, y]); }
  const braR = bra.map(([x, y]) => [2 * CX - x, y]).reverse();
  const braPath = M(bra[0]) + curveThrough(bra) + Lto(braR[0]) + curveThrough(braR) + ` Q${CX},${r1(top + cm(3))} ${r1(bra[0][0])},${r1(bra[0][1])} Z`;
  const bt = L.highHip + cm(1);
  const briefs = [];
  for (let i = 0; i <= 5; i++) { const y = lerp(bt, L.crotch, i / 5); briefs.push([CX - B.half(y) - 0.3, y]); }
  const legOpen = [B.leg(-1, L.crotch + cm(3)).outer, L.crotch + cm(3)];
  const BR = briefs.map(([x, y]) => [2 * CX - x, y]).reverse();
  const brPath = M(briefs[0]) + curveThrough(briefs) + Lto(legOpen) + ` Q${r1(CX - cm(4))},${r1(L.crotch - cm(1))} ${CX},${r1(L.crotch + cm(1.5))}`
    + ` Q${r1(CX + cm(4))},${r1(L.crotch - cm(1))} ${r1(2 * CX - legOpen[0])},${r1(legOpen[1])}` + Lto(BR[0]) + curveThrough(BR) + ' Z';
  if (B.sex === 'm') return `<g><path d="${brPath}" fill="${c}" stroke="${e}" stroke-width=".8"/></g>`;
  return `<g><path d="${braPath}" fill="${c}" stroke="${e}" stroke-width=".8"/><path d="${braPath}" fill="url(#${uid}sh)" opacity=".6"/>
    ${[-1, 1].map((s) => `<path d="M${r1(CX + s * B.half(top) * 0.6)},${r1(top + cm(1))} L${r1(CX + s * (cm(B.widths.neckW / 2) + cm(3)))},${r1(lerp(L.neck, L.shoulder, 0.6))}" stroke="${e}" stroke-width="1.6"/>`).join('')}
    <path d="${brPath}" fill="${c}" stroke="${e}" stroke-width=".8"/></g>`;
}

function drawArms(B, skin, uid) {
  const edge = shade(skin, -0.3);
  return [-1, 1].map((s) => `<path d="${armPath(B, s)}" fill="${skin}"/><path d="${armPath(B, s)}" fill="url(#${uid}sh)"/>
    <path d="${armPath(B, s)}" fill="none" stroke="${edge}" stroke-width=".9"/>
    <path d="${handPath(B, s)}" fill="${skin}" stroke="${edge}" stroke-width=".9"/>`).join('');
}

function drawHeadAndNeck(B, skin, uid, eyeColor = '#4b3621') {
  const { head: h, L, cm } = B, edge = shade(skin, -0.3);
  const T = h.top, w = h.w, H = h.h, cx = h.cx;
  const nw = cm(B.widths.neckW) / 2;
  const neck = `M${r1(cx - nw * 0.82)},${r1(T + H * 0.72)} C${r1(cx - nw * 0.85)},${r1(T + H * 0.95)} ${r1(cx - nw)},${r1(L.neck - cm(1.5))} ${r1(cx - nw * 1.25)},${r1(L.neck + cm(0.5))}
    L${r1(cx + nw * 1.25)},${r1(L.neck + cm(0.5))} C${r1(cx + nw)},${r1(L.neck - cm(1.5))} ${r1(cx + nw * 0.85)},${r1(T + H * 0.95)} ${r1(cx + nw * 0.82)},${r1(T + H * 0.72)} Z`;
  const face = (s) => `C${r1(cx + s * w * 0.56)},${r1(T)} ${r1(cx + s * w * 0.5)},${r1(T + H * 0.18)} ${r1(cx + s * w * 0.5)},${r1(T + H * 0.45)}
    C${r1(cx + s * w * 0.5)},${r1(T + H * 0.64)} ${r1(cx + s * w * 0.44)},${r1(T + H * 0.74)} ${r1(cx + s * w * 0.36)},${r1(T + H * 0.82)}
    C${r1(cx + s * w * 0.27)},${r1(T + H * 0.92)} ${r1(cx + s * w * 0.13)},${r1(T + H)} ${r1(cx)},${r1(T + H)}`;
  const headPath = `M${r1(cx)},${r1(T)} ${face(1)} ` + `C${r1(cx - w * 0.13)},${r1(T + H)} ${r1(cx - w * 0.27)},${r1(T + H * 0.92)} ${r1(cx - w * 0.36)},${r1(T + H * 0.82)}
    C${r1(cx - w * 0.44)},${r1(T + H * 0.74)} ${r1(cx - w * 0.5)},${r1(T + H * 0.64)} ${r1(cx - w * 0.5)},${r1(T + H * 0.45)}
    C${r1(cx - w * 0.5)},${r1(T + H * 0.18)} ${r1(cx - w * 0.56)},${r1(T)} ${r1(cx)},${r1(T)} Z`;
  const ey = T + H * 0.5, ex = w * 0.2, ew = w * 0.1, eh = w * 0.045;
  const eye = (s) => {
    const x = cx + s * ex;
    return `<path d="M${r1(x - ew)},${r1(ey)} Q${r1(x)},${r1(ey - eh * 1.5)} ${r1(x + ew)},${r1(ey)} Q${r1(x)},${r1(ey + eh * 1.1)} ${r1(x - ew)},${r1(ey)} Z" fill="#fbf8f4"/>
      <circle cx="${r1(x)}" cy="${r1(ey - eh * 0.05)}" r="${r1(eh * 0.95)}" fill="${eyeColor}"/><circle cx="${r1(x)}" cy="${r1(ey - eh * 0.05)}" r="${r1(eh * 0.45)}" fill="#1a1412"/>
      <circle cx="${r1(x + eh * 0.3)}" cy="${r1(ey - eh * 0.4)}" r="${r1(eh * 0.22)}" fill="#fff" opacity=".9"/>
      <path d="M${r1(x - ew * 1.05)},${r1(ey + 0.2)} Q${r1(x)},${r1(ey - eh * 1.6)} ${r1(x + ew * 1.1)},${r1(ey - 0.3)}" stroke="#2a1d18" stroke-width="${r1(eh * (B.sex === 'm' ? 0.2 : 0.38))}" fill="none" stroke-linecap="round"/>
      <path d="M${r1(x - ew * 0.95)},${r1(ey - eh * 2.6)} Q${r1(x - ew * 0.1)},${r1(ey - eh * 3.6)} ${r1(x + ew * 1.1)},${r1(ey - eh * 2.7)}" stroke="${shade(skin, -0.62)}" stroke-width="${r1(eh * 0.55)}" fill="none" stroke-linecap="round"/>`;
  };
  const ny = T + H * 0.7, my = T + H * 0.82, mw = w * 0.17;
  const male = B.sex === 'm';
  const lip = mix(skin, '#b8566a', male ? 0.2 : 0.45), lipDark = mix(skin, '#6e2a35', 0.6);
  const ear = (s) => `<path d="M${r1(cx + s * w * 0.49)},${r1(ey - H * 0.04)} C${r1(cx + s * w * 0.6)},${r1(ey - H * 0.08)} ${r1(cx + s * w * 0.6)},${r1(ey + H * 0.14)} ${r1(cx + s * w * 0.47)},${r1(ey + H * 0.16)} Z" fill="${skin}" stroke="${edge}" stroke-width=".8"/>`;
  return `<path d="${neck}" fill="${skin}"/><path d="${neck}" fill="url(#${uid}sh)"/>
    <path d="M${r1(cx - nw * 0.7)},${r1(T + H * 0.95)} Q${r1(cx)},${r1(T + H * 1.06)} ${r1(cx + nw * 0.7)},${r1(T + H * 0.95)}" stroke="${edge}" stroke-opacity=".35" fill="none"/>
    <path d="M${r1(cx - nw * 1.3)},${r1(L.neck + cm(2.2))} q${r1(nw * 0.9)},${r1(-cm(0.9))} ${r1(nw * 1.1)},0 M${r1(cx + nw * 1.3)},${r1(L.neck + cm(2.2))} q${r1(-nw * 0.9)},${r1(-cm(0.9))} ${r1(-nw * 1.1)},0" stroke="${edge}" stroke-opacity=".4" fill="none"/>
    ${ear(-1)}${ear(1)}
    <path d="${headPath}" fill="url(#${uid}hd)" stroke="${edge}" stroke-width=".9"/>
    ${eye(-1)}${eye(1)}
    <path d="M${r1(cx - w * 0.02)},${r1(ey + H * 0.02)} Q${r1(cx - w * 0.06)},${r1(ny - H * 0.05)} ${r1(cx - w * 0.07)},${r1(ny)}" stroke="${shade(skin, -0.22)}" fill="none" stroke-width=".9"/>
    <path d="M${r1(cx - w * 0.09)},${r1(ny)} Q${r1(cx)},${r1(ny + H * 0.04)} ${r1(cx + w * 0.09)},${r1(ny)}" stroke="${shade(skin, -0.35)}" fill="none" stroke-width="1"/>
    <path d="M${r1(cx - mw)},${r1(my)} Q${r1(cx - mw * 0.4)},${r1(my - H * 0.035)} ${r1(cx)},${r1(my - H * 0.015)} Q${r1(cx + mw * 0.4)},${r1(my - H * 0.035)} ${r1(cx + mw)},${r1(my)} Z" fill="${lip}"/>
    <path d="M${r1(cx - mw)},${r1(my)} Q${r1(cx)},${r1(my + H * 0.055)} ${r1(cx + mw)},${r1(my)} Z" fill="${shade(lip, 0.08)}"/>
    <path d="M${r1(cx - mw)},${r1(my)} Q${r1(cx)},${r1(my + H * 0.008)} ${r1(cx + mw)},${r1(my)}" stroke="${lipDark}" fill="none" stroke-width=".9"/>
    ${male ? '' : `<ellipse cx="${r1(cx - w * 0.28)}" cy="${r1(T + H * 0.66)}" rx="${r1(w * 0.09)}" ry="${r1(w * 0.05)}" fill="#e0707a" opacity=".12"/>
    <ellipse cx="${r1(cx + w * 0.28)}" cy="${r1(T + H * 0.66)}" rx="${r1(w * 0.09)}" ry="${r1(w * 0.05)}" fill="#e0707a" opacity=".12"/>`}`;
}

// ---------- Hair (drawn relative to the head) ----------
const HAIR_STYLES = {
  long: { name: 'Long', back: true }, bob: { name: 'Bob', back: true }, pixie: { name: 'Short' },
  bun: { name: 'Top bun' }, pony: { name: 'Ponytail', back: true }, curly: { name: 'Curly', back: true },
};
function drawHair(B, style, color, uid, layer) {
  const { cx, top: T, w, h: H } = B.head, cm = B.cm;
  const o = (s, a, b) => `${r1(cx + s * w * a)},${r1(T + H * b)}`;
  const fill = `fill="${color}" stroke="${shade(color, -0.35)}" stroke-width=".8"`;
  const sheen = (d) => `<path d="${d}" fill="url(#${uid}hair)"/>`;
  const strands = (pts) => `<path d="${pts}" stroke="${shade(color, -0.3)}" stroke-opacity=".5" fill="none" stroke-width=".7"/>`;
  const cap = `M${o(-1, 0.53, 0.5)} C${o(-1, 0.62, 0.08)} ${o(-1, 0.25, -0.08)} ${o(0, 0, -0.07)} C${o(1, 0.3, -0.08)} ${o(1, 0.62, 0.06)} ${o(1, 0.53, 0.5)}
    C${o(1, 0.5, 0.3)} ${o(1, 0.42, 0.16)} ${o(1, 0.18, 0.16)} C${o(0, 0, 0.2)} ${o(-1, 0.1, 0.22)} ${o(-1, 0.3, 0.2)} C${o(-1, 0.45, 0.24)} ${o(-1, 0.5, 0.35)} ${o(-1, 0.53, 0.5)} Z`;
  if (style === 'long' || style === 'pony' || style === 'bob' || style === 'curly') {
    if (layer === 'back') {
      if (style === 'long') {
        const d = `M${o(-1, 0.6, 0.15)} C${o(-1, 0.75, 0.8)} ${o(-1, 0.85, 1.6)} ${o(-1, 0.72, 2.25)} L${o(1, 0.72, 2.25)} C${o(1, 0.85, 1.6)} ${o(1, 0.75, 0.8)} ${o(1, 0.6, 0.15)} Z`;
        return `<path d="${d}" ${fill}/>${sheen(d)}`;
      }
      if (style === 'bob') { const d = `M${o(-1, 0.6, 0.2)} C${o(-1, 0.72, 0.7)} ${o(-1, 0.72, 1.0)} ${o(-1, 0.62, 1.08)} L${o(1, 0.62, 1.08)} C${o(1, 0.72, 1.0)} ${o(1, 0.72, 0.7)} ${o(1, 0.6, 0.2)} Z`; return `<path d="${d}" ${fill}/>${sheen(d)}`; }
      if (style === 'pony') { const d = `M${o(0, 0, 0.1)} C${o(1, 0.9, 0.1)} ${o(1, 0.85, 1.4)} ${o(1, 0.55, 2.0)} C${o(1, 0.62, 1.3)} ${o(1, 0.5, 0.6)} ${o(0, 0, 0.3)} Z`; return `<path d="${d}" ${fill}/>${sheen(d)}`; }
      if (style === 'curly') return [[-0.55, 0.3], [-0.68, 0.7], [-0.62, 1.1], [-0.4, 1.35], [0.55, 0.3], [0.68, 0.7], [0.62, 1.1], [0.4, 1.35], [0, -0.05], [-0.35, 0.02], [0.35, 0.02]]
        .map(([a, b]) => `<circle cx="${r1(cx + a * w)}" cy="${r1(T + b * H)}" r="${r1(w * 0.27)}" ${fill}/>`).join('');
    }
    if (layer === 'front') {
      if (style === 'curly') return [[-0.36, 0.05], [-0.12, -0.04], [0.12, -0.04], [0.36, 0.05], [-0.5, 0.25], [0.5, 0.25]].map(([a, b]) => `<circle cx="${r1(cx + a * w)}" cy="${r1(T + b * H)}" r="${r1(w * 0.2)}" ${fill}/>`).join('');
      const e1 = style === 'bob' ? 1.06 : 1.5, e2 = style === 'bob' ? 1.04 : 1.45;
      const side = style === 'pony' ? '' : `<path d="M${o(-1, 0.52, 0.3)} C${o(-1, 0.58, 0.7)} ${o(-1, 0.55, 1.0)} ${o(-1, 0.6, e1)} L${o(-1, 0.44, e2)} C${o(-1, 0.45, 0.9)} ${o(-1, 0.46, 0.6)} ${o(-1, 0.4, 0.3)} Z" ${fill}/>
        <path d="M${o(1, 0.52, 0.3)} C${o(1, 0.58, 0.7)} ${o(1, 0.55, 1.0)} ${o(1, 0.6, e1)} L${o(1, 0.44, e2)} C${o(1, 0.45, 0.9)} ${o(1, 0.46, 0.6)} ${o(1, 0.4, 0.3)} Z" ${fill}/>`;
      return `<path d="${cap}" ${fill}/>${sheen(cap)}${side}${strands(`M${o(-1, 0.05, -0.04)} Q${o(-1, 0.3, 0.05)} ${o(-1, 0.45, 0.4)} M${o(1, 0.05, -0.04)} Q${o(1, 0.3, 0.05)} ${o(1, 0.45, 0.4)}`)}`;
    }
    return '';
  }
  if (layer !== 'front') return '';
  if (style === 'bun') return `<ellipse cx="${r1(cx)}" cy="${r1(T - H * 0.08)}" rx="${r1(w * 0.26)}" ry="${r1(w * 0.22)}" ${fill}/><path d="${cap}" ${fill}/>${sheen(cap)}`;
  // pixie / short crop
  const d = `M${o(-1, 0.52, 0.48)} C${o(-1, 0.62, 0.05)} ${o(-1, 0.28, -0.1)} ${o(0, 0, -0.09)} C${o(1, 0.3, -0.1)} ${o(1, 0.62, 0.05)} ${o(1, 0.52, 0.48)}
    C${o(1, 0.5, 0.3)} ${o(1, 0.36, 0.15)} ${o(1, 0.1, 0.17)} C${o(-1, 0.1, 0.12)} ${o(-1, 0.42, 0.18)} ${o(-1, 0.52, 0.48)} Z`;
  return `<path d="${d}" ${fill}/>${sheen(d)}`;
}

// ---------- Body shape (FFIT-style classification from bust, waist, hips) ----------
function bodyShape(m) {
  const b = m.chest, w = m.waist, h = m.hips, d = 3.6 * 2.54; // 3.6 inch difference, as in the FFIT method
  if (h - b >= d) return 'pear';
  if (b - h >= d) return 'inverted';
  if (w >= b - 2 && w >= h - 6) return 'apple';
  if (b - w >= 9 * 2.54 || h - w >= 10 * 2.54) return 'hourglass';
  return 'rectangle';
}
const SHAPE_INFO = {
  hourglass: { name: 'Hourglass', tip: 'Defined waist: belted pieces, wrap dresses and body-skimming tailoring follow your curves.' },
  pear: { name: 'Pear', tip: 'Hips wider than shoulders: structured shoulders, bright tops and A-line or pencil skirts balance you.' },
  inverted: { name: 'Inverted triangle', tip: 'Shoulders wider than hips: wide-leg trousers, full skirts and V-necks balance you.' },
  apple: { name: 'Apple / round', tip: 'Fuller middle: V-necks, straight relaxed layers and long open jackets elongate you.' },
  rectangle: { name: 'Rectangle', tip: 'Straight up and down: peplums, belts and volume at the hem create curves.' },
};
