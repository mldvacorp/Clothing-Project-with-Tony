// Clothes drawn around the body. Each garment is described by a few parameters
// (neckline, sleeve, length, leg shape...) and is built from the body's own edges,
// so it fits this person. "ease" (garment minus body, in cm) comes from the chosen
// size: negative ease is drawn skin-tight with strain lines, a lot of ease hangs loose.

const FIT_EASE = { fitted: 4, regular: 10, relaxed: 18, oversized: 28 };
const WAIST_EASE = { fitted: 1, regular: 3, relaxed: 6, oversized: 10 };
const DRAPE = { fitted: 0, regular: 0.35, relaxed: 0.75, oversized: 1 };

const offFor = (e) => (e <= 0 ? 0.12 : 0.25 + e * 0.16); // cm added per side

// ---------- Fabric patterns ----------
function patternDef(id, pattern, c) {
  const lt = shade(c, 0.7), dk = shade(c, -0.25);
  switch (pattern) {
    case 'stripe': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="10" height="9"><rect width="10" height="9" fill="#f7f4ee"/><rect width="10" height="4" fill="${c}"/></pattern>`;
    case 'gingham': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill="#fff"/><rect width="5" height="10" fill="${c}" opacity=".5"/><rect width="10" height="5" fill="${c}" opacity=".5"/></pattern>`;
    case 'floral': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="22" height="22"><rect width="22" height="22" fill="${c}"/>
      ${[[5, 6, '#fff'], [16, 15, lt], [15, 4, shade(c, -0.35)]].map(([x, y, fc]) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + 2.2 * Math.cos((a * Math.PI) / 180)).toFixed(1)}" cy="${(y + 2.2 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" r="1.7" fill="${fc}" opacity=".9"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.2" fill="#f2c14e"/>`).join('')}
      <path d="M2,17 q3,-3 6,0" stroke="${shade(c, -0.4)}" fill="none" stroke-width=".8"/></pattern>`;
    case 'denim': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="4" height="4"><rect width="4" height="4" fill="${c}"/><path d="M0,4 L4,0" stroke="${shade(c, 0.18)}" stroke-width=".7"/></pattern>`;
    case 'polka': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="12" height="12"><rect width="12" height="12" fill="${c}"/><circle cx="3" cy="3" r="1.6" fill="#fff"/><circle cx="9" cy="9" r="1.6" fill="#fff"/></pattern>`;
    case 'lace': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="8" height="8"><rect width="8" height="8" fill="${c}" opacity=".45"/><circle cx="4" cy="4" r="2.4" fill="none" stroke="${c}" stroke-width="1.1"/><circle cx="0" cy="0" r="1.2" fill="${c}"/><circle cx="8" cy="8" r="1.2" fill="${c}"/></pattern>`;
    case 'metallic': return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, -0.25)}"/><stop offset=".3" stop-color="${shade(c, 0.55)}"/><stop offset=".5" stop-color="${c}"/><stop offset=".7" stop-color="${shade(c, 0.6)}"/><stop offset="1" stop-color="${dk}"/></linearGradient>`;
    case 'leopard': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="16" height="16"><rect width="16" height="16" fill="${c}"/>${[[3, 4], [11, 3], [7, 10], [14, 12], [2, 13]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.6" fill="none" stroke="#2a1d18" stroke-width="1.2"/>`).join('')}</pattern>`;
    default: return '';
  }
}

// ---------- Geometry helpers ----------
function sideRun(B, y0, y1, offAt, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n); pts.push([CX - B.half(y) - B.cm(offAt(y)), y]); }
  return pts;
}
const mirrorPts = (pts) => pts.map(([x, y]) => [2 * CX - x, y]);
function closedPiece(topEdge, leftSide, hem) {
  // topEdge: left->right; leftSide: top->bottom (left side); hem: left->right along the bottom
  const rightSide = mirrorPts(leftSide); // top -> bottom on the right
  return M(topEdge[0]) + curveThrough(topEdge, 0.9) + Lto(rightSide[0]) + curveThrough(rightSide) + Lto(hem[hem.length - 1])
    + curveThrough(hem.slice().reverse()) + Lto(leftSide[leftSide.length - 1]) + curveThrough(leftSide.slice().reverse()) + ' Z';
}

// Ease profile down the torso, from the chosen size.
function easeAt(B, ease, y) {
  const { L } = B;
  return interp([[L.armpit, ease.chest], [L.bust, ease.chest], [L.waist, ease.waist], [L.hip, ease.hips], [L.crotch, ease.hips]], y);
}

// Neckline / shoulder line, left -> right.
function topEdge(B, g, off, sleeveless) {
  const { L, cm } = B, nW = cm(B.widths.neckW) / 2;
  const sh = [CX - B.half(L.shoulder) - cm(off) - cm(0.6), L.shoulder + cm(0.8)];
  const strapX = CX - nW - cm(3.2);
  const slopeY = (x) => lerp(L.neck, L.shoulder, clamp((CX - nW - x) / (CX - nW - sh[0]), 0, 1));
  const arm = [CX - B.half(L.armpit) - cm(off), L.armpit + cm(1)];
  let start = sleeveless ? [arm, [strapX - cm(0.6), slopeY(strapX) + cm(3)], [strapX, slopeY(strapX)]] : [sh];
  let neck;
  const np = [CX - nW - cm(0.8), L.neck - cm(0.2)];
  switch (g.neck) {
    case 'v': neck = [np, [CX, L.bust - cm(2)]]; break;
    case 'scoop': neck = [[CX - nW - cm(2), L.neck + cm(0.5)], [CX - nW * 0.8, L.armpit - cm(4)], [CX, L.armpit - cm(1.5)]]; break;
    case 'square': neck = [[CX - nW - cm(2.5), L.neck + cm(1)], [CX - nW - cm(2.5), L.armpit - cm(2)], [CX, L.armpit - cm(2)]]; break;
    case 'turtle': neck = [np, [CX - nW * 0.95, L.neck - cm(4.5)], [CX, L.neck - cm(4.8)]]; break;
    case 'strap': {
      const ty = L.armpit + cm(0.5);
      start = [arm];
      neck = [[CX - B.half(ty) * 0.55, ty - cm(1.5)], [CX, ty + cm(1)]];
      break;
    }
    case 'collar': case 'crew': default: neck = [np, [CX - nW * 0.55, L.neck + cm(1.3)], [CX, L.neck + cm(1.8)]];
  }
  const left = [...start, ...neck];
  const right = mirrorPts(left.slice(0, -1)).reverse();
  return [...left, ...right];
}

function strainLines(B, y, color, w = 0.45) {
  const c = shade(color, -0.35), h = B.half(y);
  return [-1, 1].map((s) => [0, 1, 2].map((i) => {
    const yy = y + B.cm(i * 1.6 - 1.6);
    return `<path d="M${r1(CX + s * h)},${r1(yy)} Q${r1(CX + s * h * 0.75)},${r1(yy - B.cm(0.8))} ${r1(CX + s * h * (1 - w))},${r1(yy + B.cm(0.4))}" stroke="${c}" stroke-opacity=".45" fill="none" stroke-width="1"/>`;
  }).join('')).join('');
}
function drapeFolds(B, y0, y1, color, spread) {
  const c = shade(color, -0.3);
  return [-0.55, -0.15, 0.35].map((k) => `<path d="M${r1(CX + B.half(y0) * k)},${r1(y0)} Q${r1(CX + B.half(y0) * k + spread)},${r1((y0 + y1) / 2)} ${r1(CX + B.half(y1) * k * 1.1)},${r1(y1)}" stroke="${c}" stroke-opacity=".3" fill="none" stroke-width="1"/>`).join('');
}

// ---------- Torso garments ----------
function lengthY(B, len) {
  const { L, cm } = B;
  return { crop: L.underbust + cm(2), waist: L.waist + cm(2), hip: L.hip, tunic: L.crotch + cm(5), jacket: L.hip + cm(3), mid: L.crotch + cm(10), knee: L.knee + cm(2), long: L.calf }[len] || L.hip;
}

function drawTop(B, g, paint, color, ease, uid) {
  const { L, cm } = B, fit = g.fit || 'regular', drape = DRAPE[fit];
  const sleeveless = !g.sleeve;
  const hemY = lengthY(B, g.length || 'hip');
  const peplumStart = L.waist + cm(1);
  const bustHalf = B.half(L.bust) + cm(offFor(ease.chest));
  const off = (y) => {
    let o = offFor(easeAt(B, ease, y));
    // Loose garments hang straight down from the bust instead of following the waist.
    if (y > L.bust && drape > 0) o = Math.max(o, (lerp(B.half(y), bustHalf, drape) - B.half(y)) / S);
    if (g.peplum && y > peplumStart) o += Math.pow((y - peplumStart) / (hemY - peplumStart), 0.7) * 5;
    return o;
  };
  const yTop = sleeveless ? L.armpit + cm(1) : L.shoulder + cm(0.8);
  const left = sideRun(B, yTop, hemY, off);
  const top = topEdge(B, g, off(L.armpit), sleeveless);
  left[0] = top[0]; // side seam starts exactly at the shoulder/armhole point
  const hx = B.half(hemY) + cm(off(hemY));
  const hem = g.peplum
    ? Array.from({ length: 9 }, (_, i) => [CX - hx + (2 * hx * i) / 8, hemY + (i % 2 ? cm(1.2) : 0)])
    : [[CX - hx, hemY], [CX, hemY + cm(0.6)], [CX + hx, hemY]];
  let s = `<path d="${closedPiece(top, left, hem)}" fill="${paint}" ${g.sheer ? 'fill-opacity=".55"' : ''} stroke="${shade(color, -0.35)}" stroke-width=".9"/>`;
  s += `<path d="${closedPiece(top, left, hem)}" fill="url(#${uid}sh)"/>`;
  if (g.neck === 'collar') s += collar(B, color);
  if (g.buttons) s += `<line x1="${CX}" y1="${r1(L.neck + cm(2))}" x2="${CX}" y2="${r1(hemY)}" stroke="${shade(color, -0.3)}" stroke-width=".8"/>` + [0.15, 0.35, 0.55, 0.75].map((t) => `<circle cx="${CX}" cy="${r1(lerp(L.neck + cm(3), hemY, t))}" r="1.3" fill="#fff" stroke="${shade(color, -0.4)}" stroke-width=".5"/>`).join('');
  if (g.peplum) s += `<path d="M${r1(CX - B.half(peplumStart) - cm(off(peplumStart)))},${r1(peplumStart)} L${r1(CX + B.half(peplumStart) + cm(off(peplumStart)))},${r1(peplumStart)}" stroke="${shade(color, -0.3)}" stroke-width="1"/>`;
  if (ease.chest < 1) s += strainLines(B, L.bust, color);
  if (ease.waist < 0 && hemY > L.waist) s += strainLines(B, L.waist, color, 0.35);
  if (drape >= 0.75) s += drapeFolds(B, L.bust + cm(3), hemY - cm(2), color, cm(1));
  if (g.fringe) s += fringe(B, hemY, hx, color);
  return s;
}

function collar(B, color) {
  const { L, cm } = B, nW = cm(B.widths.neckW) / 2;
  const flap = (s) => `<path d="M${r1(CX + s * (nW + cm(0.8)))},${r1(L.neck - cm(0.8))} L${r1(CX + s * (nW + cm(2.6)))},${r1(L.neck + cm(4))} L${r1(CX + s * cm(0.4))},${r1(L.neck + cm(2.4))} Z" fill="${shade(color, 0.12)}" stroke="${shade(color, -0.35)}" stroke-width=".8"/>`;
  return flap(-1) + flap(1);
}
function fringe(B, y, hx, color) {
  const c = shade(color, -0.12);
  let s = '';
  for (let x = CX - hx + 2; x < CX + hx - 1; x += 3.2) s += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x + 0.6)}" y2="${r1(y + B.cm(9))}" stroke="${c}" stroke-width="1.3"/>`;
  return s;
}

function drawSleeves(B, g, paint, color, ease, uid, extraCm = 0) {
  if (!g.sleeve) return '';
  const tEnd = { short: 0.28, elbow: 0.52, three: 0.76, long: 0.97 }[g.sleeve] || 0.97;
  const extra = B.cm(0.25 + Math.max(0, ease.chest) * 0.05 + extraCm);
  return [-1, 1].map((sd) => {
    const d = armPath(B, sd, tEnd, extra);
    const p = B.armPoint(sd, tEnd), w = p.w / 2 + extra;
    return `<path d="${d}" fill="${paint}" ${g.sheer ? 'fill-opacity=".55"' : ''} stroke="${shade(color, -0.35)}" stroke-width=".9"/><path d="${d}" fill="url(#${uid}sh)"/>
      ${tEnd > 0.9 ? `<line x1="${r1(p.x - p.n[0] * w)}" y1="${r1(p.y - p.n[1] * w - B.cm(2))}" x2="${r1(p.x + p.n[0] * w)}" y2="${r1(p.y + p.n[1] * w - B.cm(2))}" stroke="${shade(color, -0.3)}" stroke-width=".8"/>` : ''}`;
  }).join('');
}

// ---------- Bottoms ----------
function riseY(B, rise) {
  const { L, cm } = B;
  return { low: lerp(L.highHip, L.hip, 0.75), mid: L.highHip - cm(1), high: L.waist }[rise] || L.highHip;
}
function hemYBottom(B, len) {
  const { L, cm } = B;
  return { mini: L.crotch + cm(8), short: L.crotch + cm(5), knee: L.knee + cm(2), midi: lerp(L.knee, L.ankle, 0.45), maxi: L.ankle + cm(1), ankle: L.ankle - cm(2), full: FLOOR - cm(2) }[len] || L.knee;
}

function drawPants(B, g, paint, color, ease, uid) {
  const { L, cm } = B, fit = g.fit || 'regular';
  const top = riseY(B, g.rise);
  const hemY = hemYBottom(B, g.length || 'full');
  const hipOff = offFor(ease.hips), waistOff = offFor(ease.waist);
  const torsoOff = (y) => lerp(waistOff, hipOff, clamp((y - L.waist) / (L.hip - L.waist), 0, 1));
  // Target half-width of each trouser leg at the hem.
  const hemHalf = { skinny: 0, straight: 9.5, wide: 15, flare: 13.5, barrel: 11 }[g.leg || 'straight'];
  const legOff = (y) => {
    const t = clamp((y - L.crotch) / (hemY - L.crotch), 0, 1);
    const base = hipOff * 0.8 + (fit === 'relaxed' ? 1.2 : 0.4);
    const own = B.legHalf(y);
    let target = own + base;
    if (g.leg === 'flare') { const k = clamp((y - L.knee) / (hemY - L.knee), 0, 1); target = Math.max(own + base, lerp(own + base, hemHalf, k)); }
    else if (g.leg === 'barrel') target = own + base + Math.sin(Math.PI * t) * 3 + t * 1;
    else if (hemHalf) target = Math.max(own + base, lerp(B.legHalf(L.crotch) * 0.9 + base, hemHalf, t));
    return cm(target);
  };
  const tor = sideRun(B, top, L.crotch, torsoOff, 6);
  const legPts = (s) => {
    const ys = Array.from({ length: 9 }, (_, i) => lerp(L.crotch, hemY, i / 8));
    const outer = ys.map((y) => [CX + s * cm(B.legCenter(y)) + s * legOff(y), y]);
    const inner = ys.map((y) => [CX + s * Math.max(cm(0.15), cm(B.legCenter(y)) - legOff(y)), y]);
    return { outer, inner };
  };
  const lL = legPts(-1), rL = legPts(1);
  const crotch = [CX, L.crotch + cm(1.2)];
  const topR = mirrorPts(tor).reverse();
  let d = M(tor[0]) + curveThrough([...tor, ...lL.outer.slice(1)]) + Lto(lL.inner[lL.inner.length - 1]) + curveThrough([...lL.inner.slice().reverse(), crotch])
    + curveThrough([crotch, ...rL.inner]) + Lto(rL.outer[rL.outer.length - 1]) + curveThrough([...rL.outer.slice().reverse().slice(0, -1), ...topR]) + ' Z';
  let s = `<path d="${d}" fill="${paint}" stroke="${shade(color, -0.35)}" stroke-width=".9"/><path d="${d}" fill="url(#${uid}sh)"/>`;
  const wb = B.half(top) + cm(torsoOff(top));
  s += `<path d="M${r1(CX - wb)},${r1(top + cm(3))} L${r1(CX + wb)},${r1(top + cm(3))}" stroke="${shade(color, -0.3)}" stroke-width=".8"/>`;
  s += `<path d="M${CX},${r1(top + cm(3))} L${CX},${r1(L.crotch - cm(2))}" stroke="${shade(color, -0.3)}" stroke-width=".8"/>`;
  if (g.pattern === 'denim') s += [-1, 1].map((sd) => `<path d="M${r1(CX + sd * wb * 0.85)},${r1(top + cm(3))} q${r1(-sd * cm(3))},${r1(cm(5))} ${r1(-sd * cm(6))},${r1(cm(6))}" stroke="#e0b25a" fill="none" stroke-width=".8"/>`).join('');
  if (ease.hips < 0) s += [-1, 1].map((sd) => `<path d="M${r1(CX + sd * cm(1))},${r1(L.crotch - cm(1))} l${r1(sd * cm(5))},${r1(-cm(2))} M${r1(CX + sd * cm(1))},${r1(L.crotch + cm(1))} l${r1(sd * cm(5))},${r1(-cm(1.5))}" stroke="${shade(color, -0.4)}" stroke-opacity=".5" stroke-width="1"/>`).join('');
  if (g.leg === 'wide' || g.leg === 'straight') s += [-1, 1].map((sd) => `<path d="M${r1(CX + sd * cm(B.legCenter(L.crotch + cm(6))))},${r1(L.crotch + cm(6))} L${r1(CX + sd * cm(B.legCenter(hemY)))},${r1(hemY)}" stroke="${shade(color, -0.2)}" stroke-opacity=".5" stroke-width=".8"/>`).join('');
  return s;
}

function drawSkirt(B, g, paint, color, ease, uid, fromY) {
  const { L, cm } = B;
  const top = fromY || riseY(B, g.rise || 'high');
  const hemY = hemYBottom(B, g.length || 'knee');
  const hipOff = offFor(ease.hips), waistOff = offFor(ease.waist);
  const hipHalf = B.half(L.hip) + cm(hipOff);
  const shapeFlare = { pencil: -0.06, aline: 0.45, pleated: 0.55, slip: 0.12, full: 0.9 }[g.shape || 'aline'];
  const off = (y) => {
    if (y <= L.hip) return lerp(waistOff, hipOff, clamp((y - L.waist) / (L.hip - L.waist), 0, 1));
    const t = (y - L.hip) / (hemY - L.hip);
    const w = Math.max(B.half(y) + cm(0.3), hipHalf * (1 + shapeFlare * t));
    return (w - B.half(y)) / S;
  };
  const left = sideRun(B, top, hemY, off, 16);
  const hx = B.half(hemY) + cm(off(hemY));
  const topEdgePts = [left[0], [CX, top + cm(0.3)], mirrorPts([left[0]])[0]];
  const hem = [[CX - hx, hemY], [CX, hemY + cm(1)], [CX + hx, hemY]];
  const d = closedPiece(topEdgePts, left, hem);
  let s = `<path d="${d}" fill="${paint}" ${g.sheer ? 'fill-opacity=".6"' : ''} stroke="${shade(color, -0.35)}" stroke-width=".9"/><path d="${d}" fill="url(#${uid}sh)"/>`;
  if (g.shape === 'pleated' || g.shape === 'full') s += [-0.6, -0.3, 0, 0.3, 0.6].map((k) => `<path d="M${r1(CX + B.half(L.hip) * k * 0.8)},${r1(L.hip - cm(2))} L${r1(CX + hx * k)},${r1(hemY)}" stroke="${shade(color, -0.25)}" stroke-opacity=".6" stroke-width=".9"/>`).join('');
  if (g.shape === 'pencil') s += `<path d="M${CX},${r1(hemY)} l0,${r1(-cm(8))}" stroke="${shade(color, -0.3)}" stroke-width=".9"/>`;
  if (g.shape === 'slip') s += drapeFolds(B, L.hip, hemY, color, cm(1.2));
  if (!fromY) s += `<path d="M${r1(left[0][0])},${r1(top + cm(2.5))} L${r1(2 * CX - left[0][0])},${r1(top + cm(2.5))}" stroke="${shade(color, -0.3)}" stroke-width=".8"/>`;
  if (ease.hips < 0) s += strainLines(B, L.hip, color, 0.4);
  if (g.fringe) s += fringe(B, hemY, hx, color);
  return s;
}

function drawDress(B, g, paint, color, ease, uid) {
  const { L, cm } = B;
  const seam = g.shape === 'shift' ? null : L.waist + cm(1);
  if (!seam) return drawTop(B, { ...g, length: g.length === 'mini' ? 'tunic' : 'mid' }, paint, color, ease, uid);
  return drawSkirt(B, { ...g, shape: g.shape || 'aline' }, paint, color, ease, uid, seam - cm(1))
    + drawTop(B, { ...g, length: 'waist', peplum: false, fringe: false }, paint, color, ease, uid)
    + `<path d="M${r1(CX - B.half(seam) - cm(offFor(ease.waist)))},${r1(seam)} L${r1(CX + B.half(seam) + cm(offFor(ease.waist)))},${r1(seam)}" stroke="${shade(color, -0.3)}" stroke-width=".9"/>`
    + (g.neck === 'strap' ? straps(B, color) : '');
}
function straps(B, color) {
  const { L, cm } = B, ty = L.armpit + cm(0.5), nW = cm(B.widths.neckW) / 2;
  return [-1, 1].map((s) => `<path d="M${r1(CX + s * B.half(ty) * 0.6)},${r1(ty - cm(1))} L${r1(CX + s * (nW + cm(2.4)))},${r1(lerp(L.neck, L.shoulder, 0.4))}" stroke="${color}" stroke-width="2"/>`).join('');
}

// ---------- Outerwear (worn open) ----------
function drawOuter(B, g, paint, color, ease, uid) {
  const { L, cm } = B, nW = cm(B.widths.neckW) / 2;
  const hemY = lengthY(B, g.length || 'jacket');
  const fit = g.fit || 'regular', drape = DRAPE[fit];
  const chestHalf = B.half(L.bust) + cm(offFor(ease.chest) + 0.6);
  const off = (y) => {
    let o = offFor(easeAt(B, ease, Math.min(y, L.crotch))) + 0.6;
    if (y > L.bust) o = Math.max(o, (lerp(B.half(y), chestHalf, Math.max(drape, g.style === 'blazer' ? 0 : 0.5)) - B.half(y)) / S);
    if (y > L.hip && hemY > L.crotch) o = Math.max(o, (B.half(L.hip) + cm(offFor(ease.hips) + 1) + (y - L.hip) * 0.12 - B.half(y)) / S);
    return o;
  };
  const panel = (s) => {
    const sideP = sideRun(B, L.shoulder + cm(0.8), hemY, off, 16);
    const open = (y) => cm(lerp(1.2, g.style === 'blazer' ? 2.5 : 5, clamp((y - L.bust) / (hemY - L.bust), 0, 1)));
    const front = [[CX - nW - cm(0.6), L.neck - cm(0.3)], [CX - cm(1.6), L.bust], [CX - cm(1.2) - open(L.waist), L.waist], [CX - open(hemY), hemY]];
    const sh = [CX - B.half(L.shoulder) - cm(off(L.shoulder)) - cm(0.8), L.shoulder + cm(0.8)];
    let pts = [sh, ...front];
    let d = M(sh) + Lto(front[0]) + curveThrough(front) + Lto([sideP[sideP.length - 1][0], hemY]) + curveThrough(sideP.slice().reverse()) + ' Z';
    if (s === 1) d = d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m0, x, y) => `${r1(2 * CX - parseFloat(x))},${y}`);
    return d;
  };
  let s = '';
  for (const sd of [-1, 1]) {
    const d = panel(sd);
    s += `<path d="${d}" fill="${paint}" stroke="${shade(color, -0.4)}" stroke-width=".9"/><path d="${d}" fill="url(#${uid}sh)"/>`;
  }
  if (g.style !== 'cardigan') {
    const lapel = `M${r1(CX - nW - cm(0.6))},${r1(L.neck - cm(0.3))} L${r1(CX - cm(1.6))},${r1(L.bust)} L${r1(CX - nW - cm(4))},${r1(L.armpit - cm(1))} L${r1(CX - nW - cm(2.5))},${r1(L.neck + cm(1.5))} Z`;
    const lapR = lapel.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m0, x, y) => `${r1(2 * CX - parseFloat(x))},${y}`);
    s += `<path d="${lapel}" fill="${shade(color, -0.08)}" stroke="${shade(color, -0.4)}" stroke-width=".8"/><path d="${lapR}" fill="${shade(color, -0.08)}" stroke="${shade(color, -0.4)}" stroke-width=".8"/>`;
  } else {
    s += [0.2, 0.4, 0.6, 0.8].map((t) => `<circle cx="${r1(CX - B.cm(1.8))}" cy="${r1(lerp(L.bust, hemY, t))}" r="1.4" fill="${shade(color, -0.4)}"/>`).join('');
  }
  if (g.style === 'trench' || g.belt) {
    const y = L.waist, x = B.half(y) + cm(off(y));
    s += `<rect x="${r1(CX - x)}" y="${r1(y - cm(1.5))}" width="${r1(2 * x)}" height="${r1(cm(3))}" fill="${shade(color, -0.12)}" stroke="${shade(color, -0.4)}" stroke-width=".7"/>`;
  }
  if (g.style === 'blazer' || g.style === 'jacket') s += [-1, 1].map((sd) => `<path d="M${r1(CX + sd * B.half(L.hip) * 0.55)},${r1(L.hip - cm(3))} l${r1(sd * cm(5))},0" stroke="${shade(color, -0.4)}" stroke-width="1"/>`).join('');
  return s;
}

// ---------- Shoes ----------
function drawShoes(B, g, paint, color) {
  const { L, cm } = B, e = shade(color, -0.4);
  return [-1, 1].map((s) => {
    const f = B.foot(s), ax = f.ax, aw = f.ankleW, fw = f.footW;
    const P = (dx, y) => `${r1(ax + s * dx)},${r1(y)}`;
    switch (g.style) {
      case 'boot-knee': case 'boot-ankle': {
        const ty = g.style === 'boot-knee' ? L.knee + cm(3) : L.ankle - cm(11);
        const wAt = (y) => cm(B.legHalf(y)) + cm(0.8);
        const pts = [[ax - s * wAt(ty), ty], [ax - s * wAt(lerp(ty, L.ankle, 0.5)), lerp(ty, L.ankle, 0.5)], [ax - s * (aw * 0.62), L.ankle], [ax - s * fw * 0.55, FLOOR - cm(1)], [ax + s * fw * 0.1, FLOOR + cm(0.9)], [ax + s * fw * 0.68, FLOOR - cm(1.3)], [ax + s * aw * 0.62, L.ankle], [ax + s * wAt(lerp(ty, L.ankle, 0.5)), lerp(ty, L.ankle, 0.5)], [ax + s * wAt(ty), ty]];
        return `<path d="${smoothPath(pts)}" fill="${paint}" stroke="${e}" stroke-width=".9"/><rect x="${r1(ax - fw * 0.6)}" y="${r1(FLOOR - cm(0.2))}" width="${r1(fw * 1.25)}" height="${r1(cm(1.2))}" rx="2" fill="${shade(color, -0.45)}"/>`;
      }
      case 'pump': case 'flat': case 'loafer': {
        const top = FLOOR - cm(g.style === 'pump' ? 3 : 3.6);
        const pts = [[ax - s * fw * 0.5, top + cm(1)], [ax - s * fw * 0.56, FLOOR - cm(0.4)], [ax + s * fw * 0.15, FLOOR + cm(g.style === 'pump' ? 1.6 : 0.8)], [ax + s * fw * 0.7, FLOOR - cm(0.6)], [ax + s * fw * 0.6, top + cm(0.6)], [ax + s * fw * 0.05, top - cm(0.4)]];
        let x = `<path d="${smoothPath(pts)}" fill="${paint}" stroke="${e}" stroke-width=".9"/>`;
        if (g.style === 'loafer') x += `<path d="M${P(-fw * 0.3, top + cm(1.2))} L${P(fw * 0.45, top + cm(1))}" stroke="${shade(color, -0.45)}" stroke-width="1.6"/>`;
        if (g.style === 'flat') x += `<circle cx="${r1(ax + s * fw * 0.05)}" cy="${r1(top + cm(0.4))}" r="2" fill="${shade(color, -0.3)}"/>`;
        return x;
      }
      case 'sandal':
        return `<path d="M${P(-fw * 0.55, FLOOR - cm(0.3))} L${P(fw * 0.7, FLOOR - cm(0.3))}" stroke="${shade(color, -0.3)}" stroke-width="3" stroke-linecap="round"/>
          <path d="M${P(-fw * 0.45, FLOOR - cm(2.2))} L${P(fw * 0.55, FLOOR - cm(2))} M${P(-aw * 0.6, L.ankle + cm(1))} L${P(aw * 0.6, L.ankle + cm(1))}" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
      default: { // sneaker
        const pts = [[ax - s * aw * 0.66, L.ankle + cm(0.5)], [ax - s * fw * 0.62, FLOOR - cm(1.5)], [ax + s * fw * 0.1, FLOOR + cm(0.8)], [ax + s * fw * 0.75, FLOOR - cm(1.8)], [ax + s * aw * 0.66, L.ankle + cm(0.5)]];
        return `<path d="${smoothPath(pts)}" fill="${paint}" stroke="${e}" stroke-width=".9"/>
          <rect x="${r1(ax - fw * 0.66)}" y="${r1(FLOOR - cm(1))}" width="${r1(fw * 1.38)}" height="${r1(cm(2))}" rx="3" fill="#f4f1ec" stroke="#c9c2b8" stroke-width=".7"/>
          ${[0, 1, 2].map((i) => `<line x1="${r1(ax - aw * 0.3)}" y1="${r1(L.ankle + cm(2 + i * 1.5))}" x2="${r1(ax + aw * 0.3)}" y2="${r1(L.ankle + cm(2 + i * 1.5))}" stroke="${shade(color, -0.4)}" stroke-width=".9"/>`).join('')}`;
      }
    }
  }).join('');
}

// ---------- Accessories ----------
function drawBelt(B, g, paint, color, under) {
  const { L, cm } = B, y = L.waist, h = g.style === 'cummerbund' ? cm(8) : cm(3);
  const x = B.half(y) + cm(1 + under);
  let s = `<rect x="${r1(CX - x)}" y="${r1(y - h / 2)}" width="${r1(2 * x)}" height="${r1(h)}" rx="1.5" fill="${paint}" stroke="${shade(color, -0.4)}" stroke-width=".8"/>`;
  if (g.style === 'cummerbund') s += [-1, 0, 1].map((k) => `<line x1="${r1(CX - x)}" y1="${r1(y + k * h * 0.25)}" x2="${r1(CX + x)}" y2="${r1(y + k * h * 0.25)}" stroke="${shade(color, -0.35)}" stroke-width=".7"/>`).join('');
  else s += `<rect x="${r1(CX - cm(2))}" y="${r1(y - cm(2))}" width="${r1(cm(4))}" height="${r1(cm(4))}" rx="2" fill="none" stroke="#c9a44c" stroke-width="2"/>`;
  return s;
}
function drawBag(B, g, paint, color) {
  const { L, cm } = B, e = shade(color, -0.4);
  if (g.style === 'tote') {
    const h = B.arms['1'].Wr;
    const x = h[0] - cm(2), y = h[1] + cm(4);
    return `<path d="M${r1(x + cm(4))},${r1(y)} Q${r1(h[0])},${r1(h[1] - cm(6))} ${r1(x + cm(14))},${r1(y)}" stroke="${e}" stroke-width="2" fill="none"/>
      <path d="M${r1(x)},${r1(y)} L${r1(x + cm(18))},${r1(y)} L${r1(x + cm(19.5))},${r1(y + cm(22))} L${r1(x - cm(1.5))},${r1(y + cm(22))} Z" fill="${paint}" stroke="${e}" stroke-width=".9"/>`;
  }
  if (g.style === 'clutch') {
    const h = B.arms['-1'].Wr;
    return `<rect x="${r1(h[0] - cm(9))}" y="${r1(h[1] + cm(1))}" width="${r1(cm(13))}" height="${r1(cm(8))}" rx="3" fill="${paint}" stroke="${e}" stroke-width=".9"/><path d="M${r1(h[0] - cm(9))},${r1(h[1] + cm(4))} L${r1(h[0] + cm(4))},${r1(h[1] + cm(4))}" stroke="${e}"/>`;
  }
  // crossbody
  const sx = CX + B.half(L.shoulder) * 0.55, bx = CX - B.half(L.hip) - cm(4), by = L.hip - cm(2);
  return `<path d="M${r1(sx)},${r1(L.shoulder)} L${r1(bx + cm(8))},${r1(by)}" stroke="${e}" stroke-width="1.8"/>
    <rect x="${r1(bx)}" y="${r1(by)}" width="${r1(cm(16))}" height="${r1(cm(12))}" rx="4" fill="${paint}" stroke="${e}" stroke-width=".9"/>
    <path d="M${r1(bx)},${r1(by + cm(5))} Q${r1(bx + cm(8))},${r1(by + cm(8))} ${r1(bx + cm(16))},${r1(by + cm(5))}" stroke="${e}" fill="none"/><circle cx="${r1(bx + cm(8))}" cy="${r1(by + cm(6.8))}" r="1.6" fill="#c9a44c"/>`;
}
function drawHat(B, g, paint, color) {
  const { cx, top: T, w, h: H } = B.head, e = shade(color, -0.4);
  switch (g.style) {
    case 'wide': return `<ellipse cx="${cx}" cy="${r1(T + H * 0.2)}" rx="${r1(w * 1.25)}" ry="${r1(H * 0.12)}" fill="${paint}" stroke="${e}" stroke-width=".9"/>
      <path d="M${r1(cx - w * 0.52)},${r1(T + H * 0.2)} Q${r1(cx - w * 0.55)},${r1(T - H * 0.22)} ${cx},${r1(T - H * 0.22)} Q${r1(cx + w * 0.55)},${r1(T - H * 0.22)} ${r1(cx + w * 0.52)},${r1(T + H * 0.2)} Z" fill="${paint}" stroke="${e}" stroke-width=".9"/>
      <path d="M${r1(cx - w * 0.53)},${r1(T + H * 0.1)} Q${cx},${r1(T + H * 0.15)} ${r1(cx + w * 0.53)},${r1(T + H * 0.1)}" stroke="${shade(color, -0.5)}" stroke-width="${r1(H * 0.06)}" fill="none"/>`;
    case 'bucket': return `<path d="M${r1(cx - w * 0.75)},${r1(T + H * 0.3)} L${r1(cx - w * 0.52)},${r1(T + H * 0.12)} Q${r1(cx - w * 0.5)},${r1(T - H * 0.18)} ${cx},${r1(T - H * 0.18)} Q${r1(cx + w * 0.5)},${r1(T - H * 0.18)} ${r1(cx + w * 0.52)},${r1(T + H * 0.12)} L${r1(cx + w * 0.75)},${r1(T + H * 0.3)} Q${cx},${r1(T + H * 0.38)} ${r1(cx - w * 0.75)},${r1(T + H * 0.3)} Z" fill="${paint}" stroke="${e}" stroke-width=".9"/>`;
    case 'beanie': return `<path d="M${r1(cx - w * 0.56)},${r1(T + H * 0.28)} Q${r1(cx - w * 0.6)},${r1(T - H * 0.2)} ${cx},${r1(T - H * 0.2)} Q${r1(cx + w * 0.6)},${r1(T - H * 0.2)} ${r1(cx + w * 0.56)},${r1(T + H * 0.28)} Z" fill="${paint}" stroke="${e}" stroke-width=".9"/><rect x="${r1(cx - w * 0.58)}" y="${r1(T + H * 0.16)}" width="${r1(w * 1.16)}" height="${r1(H * 0.15)}" rx="4" fill="${shade(color, -0.1)}" stroke="${e}" stroke-width=".8"/>`;
    default: return `<path d="M${r1(cx - w * 0.54)},${r1(T + H * 0.22)} Q${r1(cx - w * 0.56)},${r1(T - H * 0.15)} ${cx},${r1(T - H * 0.15)} Q${r1(cx + w * 0.56)},${r1(T - H * 0.15)} ${r1(cx + w * 0.54)},${r1(T + H * 0.22)} Z" fill="${paint}" stroke="${e}" stroke-width=".9"/>
      <path d="M${cx},${r1(T + H * 0.2)} Q${r1(cx + w * 0.7)},${r1(T + H * 0.14)} ${r1(cx + w * 0.95)},${r1(T + H * 0.27)} Q${r1(cx + w * 0.6)},${r1(T + H * 0.3)} ${cx},${r1(T + H * 0.26)} Z" fill="${shade(color, -0.15)}" stroke="${e}" stroke-width=".8"/>`;
  }
}
function drawGlasses(B, g, color) {
  const { cx, top: T, w, h: H } = B.head, ey = T + H * 0.5, ex = w * 0.2, r = w * 0.13;
  if (g.style === 'cat') return [-1, 1].map((s) => `<path d="M${r1(cx + s * (ex - r))},${r1(ey - r * 0.5)} L${r1(cx + s * (ex + r * 1.15))},${r1(ey - r * 0.95)} Q${r1(cx + s * (ex + r))},${r1(ey + r * 0.95)} ${r1(cx + s * ex)},${r1(ey + r * 0.8)} Q${r1(cx + s * (ex - r * 1.05))},${r1(ey + r * 0.7)} ${r1(cx + s * (ex - r))},${r1(ey - r * 0.5)} Z" fill="${color}" fill-opacity=".85" stroke="${shade(color, -0.3)}" stroke-width="1"/>`).join('')
    + `<path d="M${r1(cx - ex + r)},${r1(ey - r * 0.3)} Q${cx},${r1(ey - r * 0.6)} ${r1(cx + ex - r)},${r1(ey - r * 0.3)}" stroke="${color}" stroke-width="1.2" fill="none"/>`;
  return [-1, 1].map((s) => `<circle cx="${r1(cx + s * ex)}" cy="${r1(ey)}" r="${r1(r)}" fill="rgba(255,255,255,.15)" stroke="${color}" stroke-width="1.3"/>`).join('')
    + `<path d="M${r1(cx - ex + r)},${r1(ey)} Q${cx},${r1(ey - r * 0.4)} ${r1(cx + ex - r)},${r1(ey)}" stroke="${color}" stroke-width="1.2" fill="none"/>`;
}
function drawJewelry(B, g, color) {
  const { L, cm } = B, nW = cm(B.widths.neckW) / 2;
  if (g.style === 'pearls') return Array.from({ length: 15 }, (_, i) => { const t = i / 14; return `<circle cx="${r1(CX - nW * 1.2 + 2 * nW * 1.2 * t)}" cy="${r1(L.neck + cm(1) + Math.sin(Math.PI * t) * cm(4))}" r="${r1(cm(0.45))}" fill="${color}" stroke="${shade(color, -0.3)}" stroke-width=".4"/>`; }).join('');
  if (g.style === 'hoops') { const { cx, top: T, w, h: H } = B.head; return [-1, 1].map((s) => `<circle cx="${r1(cx + s * w * 0.52)}" cy="${r1(T + H * 0.74)}" r="${r1(w * 0.09)}" fill="none" stroke="${color}" stroke-width="1.4"/>`).join(''); }
  return `<path d="M${r1(CX - nW * 1.1)},${r1(L.neck + cm(0.5))} Q${CX},${r1(L.neck + cm(9))} ${r1(CX + nW * 1.1)},${r1(L.neck + cm(0.5))}" stroke="${color}" stroke-width="1.1" fill="none"/><circle cx="${CX}" cy="${r1(L.neck + cm(5))}" r="${r1(cm(0.8))}" fill="${color}"/>`;
}

// ---------- Photo garments ----------
// A product with a `cut` record is worn as its own photo: the cut-out is scaled so its shoulder
// seams (or waistband) and hem land on this body, with the chosen size's ease added to the width.
function photoGarment(B, p, ease, underOuter, uid = '') {
  const { L, cm } = B, c = p.cut, pants = p.g.kind === 'pants';
  const [xl, xr, ya] = pants ? c.waist : c.sh;
  const yTop = pants ? riseY(B, p.g.rise) : L.shoulder + cm(0.5);
  const off = cm(offFor(pants ? ease.waist : ease.chest)) + (pants ? 0 : cm(p.g.fit === 'oversized' ? 3 : 1));
  const halfW = B.half(pants ? yTop : L.shoulder) + off;
  const hemY = pants ? hemYBottom(B, p.g.length) : ({ waist: L.waist + cm(2), highHip: L.highHip + cm(3), hip: L.hip, tunic: L.crotch + cm(5), knee: L.knee, calf: lerp(L.knee, L.calf, 0.7) }[c.to] || L.hip);
  const sx = (2 * halfW) / (xr - xl), sy = (hemY - yTop) / (c.hem - ya);
  const img = `<image href="${p.image}" x="${r1(CX - sx * (xl + xr) / 2)}" y="${r1(yTop - sy * ya)}" width="${r1(sx * c.w)}" height="${r1(sy * c.h)}" preserveAspectRatio="none"/>`;
  if (!underOuter) return img;
  // Under a jacket or coat only the body of the top shows, so its sleeves don't stick out past the jacket's.
  const w = B.half(L.armpit) + cm(0.5);
  return `<clipPath id="${uid}ut"><rect x="${r1(CX - w)}" y="0" width="${r1(2 * w)}" height="${FLOOR}"/></clipPath><g clip-path="url(#${uid}ut)">${img}</g>`;
}
