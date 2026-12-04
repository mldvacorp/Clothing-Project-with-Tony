// Trend scoring, trend-driven looks and size recommendation.
// Trends come from data/trends.json, written by the AI trend engine (trend-engine/).

const MOMENTUM_W = { emerging: 0.8, rising: 1, peak: 1.1, fading: 0.5 };

function hexDist(a, b) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

function trendScore(p, t) {
  let s = 3 * p.tags.filter((x) => t.tags.includes(x)).length;
  if ((t.colors || []).some((c) => hexDist(c.hex, p.color) < 70)) s += 2;
  return s * (MOMENTUM_W[t.momentum] || 1);
}
function totalTrendScore(p) { return (window.TRENDS?.trends || []).reduce((s, t) => s + trendScore(p, t), 0); }
function trendsFor(p) { return (window.TRENDS?.trends || []).filter((t) => trendScore(p, t) >= 3); }

// ---------- Sizes ----------
// Ease = garment measurement minus body measurement (cm), per zone.
function zonesFor(p) {
  const k = p.g.kind;
  if (k === 'top') return p.g.fit === 'fitted' ? ['chest', 'waist'] : ['chest'];
  if (k === 'pants' || k === 'skirt') return ['waist', 'hips'];
  if (k === 'dress') return p.g.shape === 'aline' || p.g.shape === 'full' ? ['chest', 'waist'] : ['chest', 'waist', 'hips'];
  if (k === 'outer') return ['chest'];
  return [];
}
function easeFor(p, sizeIdx, body) {
  const ch = chartOf(p)[Math.min(sizeIdx, chartOf(p).length - 1)], fit = p.g.fit || 'regular', k = p.g.kind;
  const layer = k === 'outer' ? 3 : 0;
  const top = { chest: ch.chest + FIT_EASE[fit] - body.chest - layer, waist: ch.waist + FIT_EASE[fit] + 4 - body.waist - layer, hips: ch.hips + FIT_EASE[fit] - body.hips - layer };
  if (k === 'pants' || k === 'skirt') return { chest: 20, waist: ch.waist + WAIST_EASE[fit] - body.waist, hips: ch.hips + FIT_EASE[fit] * 0.6 - body.hips };
  if (k === 'dress') return { ...top, waist: ch.waist + WAIST_EASE[fit] + 1 - body.waist, hips: p.g.shape === 'pencil' || p.g.shape === 'slip' ? ch.hips + FIT_EASE[fit] * 0.6 - body.hips : 20 };
  return top;
}
function zoneStatus(p, zone, e) {
  const fit = p.g.fit || 'regular';
  const ideal = zone === 'waist' && (p.g.kind === 'pants' || p.g.kind === 'skirt' || p.g.kind === 'dress') ? WAIST_EASE[fit] : FIT_EASE[fit] * (zone === 'hips' && p.g.kind !== 'top' ? 0.6 : 1);
  if (e < (fit === 'fitted' ? -1.5 : 0)) return 'tight';
  if (e > ideal + 9) return 'loose';
  return 'good';
}
function recommendSize(p, body) {
  if (p.slot === 'shoes') return { shoe: body.foot ? `EU ${Math.round((body.foot + 1.5) * 1.5)}` : null };
  const zones = zonesFor(p);
  if (!zones.length) return { oneSize: true };
  const fit = p.g.fit || 'regular';
  let best = 0, bestCost = Infinity;
  chartOf(p).forEach((_, i) => {
    const e = easeFor(p, i, body);
    const cost = zones.reduce((s, z) => {
      const ideal = z === 'waist' && p.g.kind !== 'top' && p.g.kind !== 'outer' ? WAIST_EASE[fit] : FIT_EASE[fit] * (z === 'hips' && p.g.kind !== 'top' ? 0.6 : 1);
      return s + (e[z] < 0 ? -3 * e[z] : Math.abs(e[z] - ideal) * 0.5);
    }, 0);
    if (cost < bestCost) { bestCost = cost; best = i; }
  });
  return { size: best };
}
function fitReport(p, sizeIdx, body) {
  const e = easeFor(p, sizeIdx, body);
  const zones = zonesFor(p).map((z) => ({ zone: z, status: zoneStatus(p, z, e[z]) }));
  let note = '';
  if (p.g.kind === 'pants' && body.inseam && p.g.length === 'full' && !p.chart) {
    const inseam = { 0: 76, 1: 78, 2: 79, 3: 80, 4: 80, 5: 81 }[sizeIdx];
    const d = Math.round(inseam - body.inseam);
    note = d > 4 ? `About ${d} cm long in the leg, so it will need hemming` : d < -3 ? `About ${-d} cm short in the leg. Look for a tall length` : 'Leg length fits';
  }
  return { ease: e, zones, note };
}

// ---------- Trend looks ----------
function buildLook(trend, tier, body, dept = 'w') {
  const pool = CATALOG.filter((p) => (tier === 'all' || p.tier === tier) && inDept(p, dept));
  const best = (slot, min = 0) => {
    const c = pool.filter((p) => p.slot === slot).map((p) => ({ p, s: trendScore(p, trend) })).sort((a, b) => b.s - a.s || priceOf(a.p) - priceOf(b.p));
    if (c.length && c[0].s >= min && c[0].s > 0) return c[0];
    if (min > 0) return null;
    // Nothing in this slot matches the trend: fall back to the most on-trend piece overall.
    const any = pool.filter((p) => p.slot === slot).sort((a, b) => totalTrendScore(b) - totalTrendScore(a) || priceOf(a) - priceOf(b));
    return any.length ? { p: any[0], s: 0 } : null;
  };
  const worn = {};
  const put = (c) => { if (c) worn[c.p.slot] = { pid: c.p.id, size: recommendSize(c.p, body).size ?? 2 }; };
  const dress = best('dress'), top = best('top'), bottom = best('bottom');
  if (dress && dress.s > Math.max(top?.s || 0, bottom?.s || 0)) put(dress);
  else { put(top || best('top', -1)); put(bottom || best('bottom', -1)); }
  put(best('shoes', -1));
  put(best('outer', 2)); put(best('belt', 2)); put(best('bag', 2)); put(best('jewelry', 2)); put(best('hat', 2.5)); put(best('glasses', 2.5));
  return worn;
}
const lookPrice = (worn) => Object.values(worn).reduce((s, w) => s + priceOf(PRODUCT[w.pid]), 0);
