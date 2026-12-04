// Turns retailer product feeds into the app's catalogue (data/products.js + .json).
//
// Input: product feeds in Google Merchant Center format (CSV, TSV or JSON), the format
// retailers and affiliate networks publish. Only use feeds you are licensed to use
// (an affiliate network, a brand partnership, or a licensed product-data provider):
// product photos and descriptions belong to the retailer.
//
// Run:  node catalog-tools/import-feed.mjs feeds/*.csv
// Config: catalog-tools/feed-config.json (brand -> budget tier, retailer names, size charts).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const config = JSON.parse(fs.readFileSync(path.join(here, 'feed-config.json'), 'utf8'));

// ---------- Reading feeds ----------
function parseDelimited(text) {
  const delim = text.split('\n', 1)[0].includes('\t') ? '\t' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== '')) rows.push(row);
  const head = rows.shift().map((h) => h.trim().toLowerCase().replace(/^g:/, ''));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
function readFeed(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  if (file.endsWith('.json')) {
    const j = JSON.parse(text);
    return (Array.isArray(j) ? j : j.items || j.products || []).map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase().replace(/^g:/, ''), v])));
  }
  return parseDelimited(text);
}

// ---------- Understanding a product from its title and category ----------
const has = (s, ...words) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(s));

function garmentOf(text) {
  const fit = has(text, 'oversize', 'boxy') ? 'oversized' : has(text, 'relaxed', 'loose', 'wide') ? 'relaxed' : has(text, 'slim', 'fitted', 'skinny', 'bodycon', 'stretch') ? 'fitted' : 'regular';
  const pattern = has(text, 'stripe') ? 'stripe' : has(text, 'gingham', 'check', 'plaid', 'tartan') ? 'gingham' : has(text, 'floral', 'flower') ? 'floral'
    : has(text, 'polka', 'dot') ? 'polka' : has(text, 'leopard', 'animal print') ? 'leopard' : has(text, 'sequin', 'metallic', 'lam[eé]', 'satin') ? 'metallic'
    : has(text, 'lace') ? 'lace' : has(text, 'denim', 'jean') ? 'denim' : undefined;
  const length = (o) => (has(text, 'mini') ? o.mini : has(text, 'maxi', 'long') ? o.maxi : has(text, 'midi') ? o.midi : o.def);
  const sleeve = has(text, 'sleeveless', 'tank', 'cami', 'strappy', 'halter') ? undefined : has(text, 'short sleeve', 't-shirt', 'tee', 'polo') ? 'short' : 'long';
  const neck = has(text, 'v-neck', 'v neck', 'wrap') ? 'v' : has(text, 'turtle', 'high neck', 'mock neck') ? 'turtle' : has(text, 'square') ? 'square'
    : has(text, 'scoop', 'round') ? 'scoop' : has(text, 'blouse', 'polo', 'collar', 'button') || (has(text, 'shirt') && !has(text, 't-shirt', 'tee', 'sweatshirt')) ? 'collar' : has(text, 'cami', 'strap', 'slip') ? 'strap' : 'crew';
  const g = (o) => (pattern && !o.pattern ? { ...o, pattern } : o);

  if (has(text, 'sunglass', 'glasses')) return { kind: 'glasses', style: has(text, 'round') ? 'round' : 'cat' };
  if (has(text, 'earring', 'hoop')) return { kind: 'jewelry', style: 'hoops' };
  if (has(text, 'necklace', 'pendant', 'pearl')) return { kind: 'jewelry', style: has(text, 'pearl') ? 'pearls' : 'pendant' };
  if (has(text, 'belts?\\b')) return { kind: 'belt', style: 'belt' };
  if (has(text, 'hats?\\b', 'caps?\\b', 'beanie', 'beret')) return { kind: 'hat', style: has(text, 'bucket') ? 'bucket' : has(text, 'beanie', 'beret') ? 'beanie' : has(text, 'cap') ? 'cap' : 'wide' };
  if (has(text, 'bags?\\b', 'tote', 'clutch', 'purse', 'handbag')) return { kind: 'bag', style: has(text, 'tote', 'shopper') ? 'tote' : has(text, 'clutch') ? 'clutch' : 'crossbody' };
  if (has(text, 'boot', 'sneaker', 'trainer', 'shoe', 'heel', 'pump', 'loafer', 'sandal', 'mule', 'flats?\\b', 'ballet', 'slingback')) {
    const style = has(text, 'knee', 'tall boot', 'high boot') ? 'boot-knee' : has(text, 'boot') ? 'boot-ankle' : has(text, 'sneaker', 'trainer') ? 'sneaker'
      : has(text, 'loafer', 'moccasin') ? 'loafer' : has(text, 'sandal') ? 'sandal' : has(text, 'heel', 'pump', 'slingback', 'stiletto') ? 'pump' : 'flat';
    return { kind: 'shoes', style };
  }
  if (has(text, 'dress', 'gown')) return g({ kind: 'dress', neck, sleeve: sleeve === 'long' && has(text, 'slip', 'strap') ? undefined : sleeve, fit,
    shape: has(text, 'slip', 'satin') ? 'slip' : has(text, 'bodycon', 'pencil', 'sheath') ? 'pencil' : has(text, 'full', 'skater', 'tiered') ? 'full' : 'aline',
    length: length({ mini: 'mini', maxi: 'maxi', midi: 'midi', def: 'knee' }) });
  if (has(text, 'skirt')) return g({ kind: 'skirt', rise: 'high', fit, shape: has(text, 'pencil') ? 'pencil' : has(text, 'pleat') ? 'pleated' : has(text, 'satin', 'slip') ? 'slip' : 'aline',
    length: length({ mini: 'mini', maxi: 'maxi', midi: 'midi', def: 'knee' }), ...(has(text, 'fringe') ? { fringe: true } : {}) });
  if (has(text, 'jean', 'trouser', 'pant', 'chino', 'legging', 'jogger', 'culotte', 'shorts\\b')) {
    const leg = has(text, 'skinny', 'legging', 'slim') ? 'skinny' : has(text, 'flare', 'bootcut') ? 'flare' : has(text, 'barrel', 'balloon') ? 'barrel'
      : has(text, 'wide', 'palazzo', 'culotte', 'baggy') ? 'wide' : 'straight';
    return g({ kind: 'pants', rise: has(text, 'low rise', 'low-rise', 'low waist') ? 'low' : has(text, 'high rise', 'high-rise', 'high waist') ? 'high' : 'mid', leg, fit,
      length: has(text, 'shorts\\b') ? 'short' : has(text, 'crop', 'ankle', 'culotte') ? 'ankle' : 'full' });
  }
  if (has(text, 'blazer', 'jacket', 'coat', 'trench', 'cardigan', 'parka', 'puffer', 'gilet', 'bomber')) {
    const style = has(text, 'trench') ? 'trench' : has(text, 'coat', 'parka', 'puffer') ? 'coat' : has(text, 'cardigan') ? 'cardigan' : has(text, 'blazer') ? 'blazer' : 'jacket';
    return g({ kind: 'outer', style, fit, length: style === 'coat' || style === 'trench' ? 'long' : 'jacket' });
  }
  if (has(text, 'shirt', 'blouse', 'tops?\\b', 'tees?\\b', 't-shirt', 'tank', 'cami', 'sweater', 'jumper', 'knit', 'sweatshirt', 'hoodie', 'polo', 'bodysuit', 'vest', 'corset', 'bustier')) {
    return g({ kind: 'top', neck, sleeve, fit: has(text, 'bodysuit', 'corset', 'bustier') ? 'fitted' : fit,
      length: has(text, 'crop') ? 'crop' : has(text, 'tunic', 'longline') ? 'tunic' : 'hip', ...(has(text, 'peplum') ? { peplum: true } : {}),
      ...(has(text, 'sheer', 'mesh', 'organza', 'tulle') ? { sheer: true } : {}) });
  }
  return null; // not something the app can show on the body
}

const COLORS = {
  black: '#151515', white: '#f7f6f2', ecru: '#efe6d2', ivory: '#f3eddc', cream: '#efe4cc', beige: '#d9c4a3', sand: '#d2bd96', camel: '#b98b55', tan: '#b48a5a',
  brown: '#5b3a29', chocolate: '#4a2c20', khaki: '#8f8a5c', olive: '#6b6b3a', green: '#2f7d4f', emerald: '#167a5a', mint: '#a8dcc0', navy: '#1d2a4d',
  blue: '#2c5fb8', cobalt: '#1f4fbf', 'light blue': '#a9c8ea', sky: '#9cc7ec', denim: '#5878a6', grey: '#8a8a8a', gray: '#8a8a8a', charcoal: '#3b3b3f',
  silver: '#c9ced8', gold: '#d4af37', red: '#c8202f', burgundy: '#6d1a2b', wine: '#6d1a2b', pink: '#f2a7c3', fuchsia: '#d6247a', purple: '#6b3fa0',
  lilac: '#b9a2d6', lavender: '#b9a2d6', yellow: '#f4d03f', lemon: '#f5e663', orange: '#ef7d2d', coral: '#f08070', multicolour: '#b05a7a', multicolor: '#b05a7a',
};
function colorOf(name) {
  const n = (name || '').toLowerCase();
  const key = Object.keys(COLORS).sort((a, b) => b.length - a.length).find((k) => n.includes(k));
  return { hex: key ? COLORS[key] : '#9a9a9a', key };
}

// Trend tags the app scores against (see trends.js and the trend engine's TAGS).
function tagsOf(text, g, colorKey) {
  const t = [];
  const add = (cond, ...tags) => cond && t.push(...tags);
  add(['purple', 'lilac', 'lavender'].includes(colorKey), 'purple', 'color-pop');
  add(['cobalt', 'blue'].includes(colorKey), 'cobalt');
  add(['red', 'fuchsia', 'pink', 'orange', 'yellow', 'lemon', 'coral', 'green', 'emerald'].includes(colorKey), 'color-pop', ...(colorKey && ['red', 'pink', 'orange', 'yellow', 'green'].includes(colorKey) ? [colorKey] : []));
  add(['black', 'white', 'ecru', 'beige', 'sand', 'camel', 'grey', 'gray', 'ivory', 'cream'].includes(colorKey), 'neutral');
  add(g.peplum, 'peplum');
  add(g.kind === 'skirt', 'skirts');
  add(g.kind === 'skirt' && g.shape === 'pencil', 'pencil-skirt');
  add(g.rise === 'low', 'low-rise');
  add(g.leg === 'wide', 'wide-leg');
  add(g.kind === 'belt', 'belted');
  add(g.pattern === 'floral', 'florals');
  add(g.pattern === 'stripe', 'stripes');
  add(g.pattern === 'metallic', 'metallic');
  add(g.pattern === 'lace', 'lace');
  add(g.pattern === 'denim', 'denim');
  add(g.sheer, 'sheer');
  add(g.fringe, 'fringe', 'boho');
  add(g.style === 'blazer' || has(text, 'tailored', 'suit'), 'tailoring');
  add(g.fit === 'fitted' && ['dress', 'top', 'skirt'].includes(g.kind), 'body-skimming');
  add(g.fit === 'oversized', 'oversized');
  add(has(text, 'preppy', 'polo', 'rugby', 'cable knit', 'pleated skirt'), 'preppy');
  add(has(text, 'sport', 'track', 'jogger', 'sneaker', 'trainer'), 'sporty');
  add(has(text, 'boho', 'crochet', 'peasant'), 'boho');
  add(has(text, 'print') && has(text, 'mix', 'clash', 'patchwork'), 'clash-print');
  return [...new Set(t)];
}

const SLOT_OF = { top: 'top', pants: 'bottom', skirt: 'bottom', dress: 'dress', outer: 'outer', shoes: 'shoes', bag: 'bag', belt: 'belt', hat: 'hat', glasses: 'glasses', jewelry: 'jewelry' };
const priceNum = (s) => { const m = String(s || '').replace(',', '.').match(/[\d.]+/); return m ? parseFloat(m[0]) : null; };

function tierOf(brand, price) {
  const b = config.brands?.[brand];
  if (b?.tier) return b.tier;
  const t = config.priceTiers;
  return price >= t.luxuryFrom ? 'luxury' : price >= t.midFrom ? 'mid' : 'value';
}

// Size chart: the brand's own chart (filled in from its published size guide) if given,
// else the app's generic chart. Labels the product isn't sold in are left out.
function chartOf(brand, gender, sizes) {
  const charts = config.brands?.[brand]?.sizeCharts;
  const chart = charts?.[gender === 'male' ? 'men' : 'women'] || null;
  if (!chart) return null;
  const sold = new Set(sizes.map((s) => s.toUpperCase()));
  const c = sizes.length ? chart.filter((r) => sold.has(r.label.toUpperCase())) : chart;
  return c.length >= 2 ? c : chart;
}

// ---------- Main ----------
const files = process.argv.slice(2);
if (!files.length) { console.error('Usage: node catalog-tools/import-feed.mjs <feed.csv|feed.tsv|feed.json> ...'); process.exit(1); }
const groups = new Map();
let rows = 0;
for (const f of files) for (const r of readFeed(f)) {
  rows++;
  if (r.availability && !/in.?stock|preorder/i.test(r.availability)) continue;
  const key = `${r.brand}|${r.item_group_id || r.id}`;
  if (!groups.has(key)) groups.set(key, { ...r, sizes: [] });
  if (r.size) for (const s of String(r.size).split(/[,/|]/).map((x) => x.trim()).filter(Boolean)) groups.get(key).sizes.push(s);
}

const products = [], skipped = [];
for (const r of groups.values()) {
  const text = [r.title, r.product_type, r.google_product_category, r.pattern, r.material].filter(Boolean).join(' ');
  const g = garmentOf(text);
  const price = priceNum(r.price), sale = priceNum(r.sale_price);
  if (!g || !price || !r.link) { skipped.push(r.title || r.id); continue; }
  const color = colorOf(r.color || r.title);
  const sizes = [...new Set(r.sizes)];
  const retailer = config.brands?.[r.brand]?.retailer || r.brand;
  products.push({
    id: `rp-${String(r.brand).toLowerCase().replace(/\W+/g, '')}-${String(r.item_group_id || r.id).replace(/\W+/g, '')}`,
    tier: tierOf(r.brand, sale ?? price), brand: r.brand, retailer, name: r.title, price, sale: sale && sale < price ? sale : null,
    g, color: color.hex, tags: tagsOf(text, g, color.key), slot: SLOT_OF[g.kind],
    link: r.link, image: r.image_link || null, gender: r.gender || null, sizes,
    dept: /^(male|men)/i.test(r.gender || '') ? 'm' : /unisex/i.test(r.gender || '') ? 'u' : 'w',
    chart: ['top', 'pants', 'skirt', 'dress', 'outer'].includes(g.kind) ? chartOf(r.brand, r.gender, sizes) : null,
  });
}

const out = { importedAt: new Date().toISOString().slice(0, 10), sources: files.map((f) => path.basename(f)), products };
fs.writeFileSync(path.join(root, 'data', 'products.json'), JSON.stringify(out, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'data', 'products.js'), `// Generated by catalog-tools/import-feed.mjs from retailer product feeds.\nwindow.REAL_PRODUCTS = ${JSON.stringify(products)};\n`);
console.log(`${rows} feed rows -> ${products.length} products (${skipped.length} skipped: not clothing the app can show, or missing price/link).`);
if (skipped.length) console.log('Skipped:', skipped.slice(0, 15).join('; ') + (skipped.length > 15 ? ' ...' : ''));
