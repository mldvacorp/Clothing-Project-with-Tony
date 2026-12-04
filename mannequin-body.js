// The default model is a studio mannequin photo, not a drawing. buildMannequinBody() returns a
// body object with the same interface as buildBody(), with its heights, widths and arms taken
// from the mannequin picture, so garments (photo cut-outs or drawn) land on the mannequin.

function buildMannequinBody(dept) {
  const q = window.MANNEQUINS[dept === 'm' ? 'm' : 'w'];
  const B = buildBody({ sex: q.sex, height: q.H, ...(q.sex === 'm' ? { chest: 100, waist: 84, hips: 98 } : { chest: 88, waist: 68, hips: 96 }) });
  const k = B.cm(q.H) / (q.bottom - q.top); // svg units per picture pixel
  const X = (x) => CX + (x - q.cx) * k, Y = (y) => FLOOR - (q.bottom - y) * k;
  for (const key of Object.keys(q.L)) B.L[key] = Y(q.L[key]);
  const table = q.half.map(([y, h]) => [Y(y), h * k]);
  B.half = (y) => interp(table, y);
  B.head = { cx: CX, top: B.L.top, h: B.L.chin - B.L.top, w: q.headW * k, chin: B.L.chin };
  for (const s of [-1, 1]) {
    // The measured joints are the arm on the left of the picture; the other arm is its mirror image.
    const [J, E, Wr] = q.arm.map(([x, y]) => [s < 0 ? X(x) : 2 * CX - X(x), Y(y)]);
    const unit = (p, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[0] - p[0]) / l, (r[1] - p[1]) / l]; };
    B.arms[s] = { J, E, Wr, d1: unit(J, E), d2: unit(E, Wr), up: Math.hypot(E[0] - J[0], E[1] - J[1]), lo: Math.hypot(Wr[0] - E[0], Wr[1] - E[1]) };
  }
  const model = buildBody(B.m);
  B.armPoint = (side, t) => {
    const a = B.arms[side], uf = a.up / (a.up + a.lo);
    const [P, Q, d] = t <= uf ? [a.J, a.E, a.d1] : [a.E, a.Wr, a.d2];
    const u = t <= uf ? t / uf : (t - uf) / (1 - uf);
    return { x: lerp(P[0], Q[0], u), y: lerp(P[1], Q[1], u), w: model.armPoint(side, t).w, n: [side * d[1], -side * d[0]], d };
  };
  const [x0, y0, x1, y1] = q.crop;
  B.mannequin = { src: q.src, x: X(x0), y: Y(y0), w: (x1 - x0) * k, h: (y1 - y0) * k };
  return B;
}
function mannequinImage(B) {
  const p = B.mannequin;
  return `<ellipse cx="${CX}" cy="${FLOOR + 2}" rx="${r1(B.cm(30))}" ry="6" fill="rgba(0,0,0,.10)"/><image href="${p.src}" x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}" preserveAspectRatio="none"/>`;
}
