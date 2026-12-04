// DEMO CATALOG: fictional brands, products and prices, for prototyping only.
// In production this comes from retailer and affiliate product feeds (see README).

const TIERS = {
  luxury: { name: 'Luxury', blurb: 'Designer houses from Paris, Milan, New York and London', sizes: ['IT 38', 'IT 40', 'IT 42', 'IT 44', 'IT 46', 'IT 48'] },
  mid: { name: 'Mid-range', blurb: 'Premium high-street and contemporary labels', sizes: ['US 2', 'US 4-6', 'US 8-10', 'US 12-14', 'US 16', 'US 18'] },
  value: { name: 'Value', blurb: 'Big-box and off-price stores', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
};

// Body measurements (cm) each size is cut for. Brands differ, so in production each
// brand's own chart replaces this.
const SIZE_CHART = [
  { chest: 82, waist: 64, hips: 88 }, { chest: 88, waist: 70, hips: 94 }, { chest: 94, waist: 76, hips: 100 },
  { chest: 102, waist: 84, hips: 108 }, { chest: 110, waist: 92, hips: 116 }, { chest: 118, waist: 100, hips: 124 },
];

const SLOT_OF = { top: 'top', pants: 'bottom', skirt: 'bottom', dress: 'dress', outer: 'outer', shoes: 'shoes', bag: 'bag', belt: 'belt', hat: 'hat', glasses: 'glasses', jewelry: 'jewelry' };

const P = (id, tier, brand, name, price, sale, g, color, tags, retailer) => ({ id, tier, brand, name, price, sale, g, color, tags, retailer, slot: SLOT_OF[g.kind] });

const CATALOG = [
  // ---------------- Luxury ----------------
  P('lx-peplum', 'luxury', 'Vellani', 'Silk peplum top', 1450, null, { kind: 'top', neck: 'square', length: 'tunic', peplum: true, fit: 'fitted' }, '#6b3fa0', ['peplum', 'purple', 'color-pop']),
  P('lx-slip', 'luxury', 'Maison Aurèle', 'Liquid metal slip dress', 3200, null, { kind: 'dress', neck: 'strap', shape: 'slip', length: 'midi', fit: 'fitted', pattern: 'metallic' }, '#c9ced8', ['metallic', 'body-skimming']),
  P('lx-pencil', 'luxury', 'Kensal', 'Wool pencil skirt', 980, 690, { kind: 'skirt', rise: 'high', shape: 'pencil', length: 'knee', fit: 'fitted' }, '#1f4fbf', ['pencil-skirt', 'cobalt', 'skirts', 'tailoring']),
  P('lx-blazer', 'luxury', 'Orsini', 'Sculpted tailored blazer', 2600, null, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'fitted' }, '#26262e', ['tailoring', 'body-skimming']),
  P('lx-fringe', 'luxury', 'Halden & Rowe', 'Fringed suede midi skirt', 1150, null, { kind: 'skirt', rise: 'high', shape: 'aline', length: 'midi', fringe: true, fit: 'regular' }, '#c9ab84', ['fringe', 'boho', 'skirts']),
  P('lx-lace', 'luxury', 'Maison Aurèle', 'Sheer lace blouse', 1890, null, { kind: 'top', neck: 'crew', sleeve: 'long', length: 'hip', fit: 'regular', sheer: true, pattern: 'lace' }, '#1b1b1f', ['sheer', 'lace']),
  P('lx-clash', 'luxury', 'Vellani', 'Clash-print floral dress', 2450, null, { kind: 'dress', neck: 'v', sleeve: 'short', shape: 'aline', length: 'midi', fit: 'regular', pattern: 'floral' }, '#d7263d', ['clash-print', 'florals', 'red', 'color-pop']),
  P('lx-lowrise', 'luxury', 'Kensal', 'Low-rise wide trousers', 1100, null, { kind: 'pants', rise: 'low', leg: 'wide', length: 'full', fit: 'regular' }, '#e9e2d0', ['low-rise', 'wide-leg', 'tailoring']),
  P('lx-cumber', 'luxury', 'Orsini', 'Satin cummerbund', 540, null, { kind: 'belt', style: 'cummerbund' }, '#141416', ['cummerbund', 'belted']),
  P('lx-shirt', 'luxury', 'Halden & Rowe', 'Striped poplin shirt', 690, null, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', buttons: true, fit: 'relaxed', pattern: 'stripe' }, '#2f4b8f', ['preppy', 'stripes']),
  P('lx-trench', 'luxury', 'Maison Aurèle', 'Belted gabardine trench', 3900, 2900, { kind: 'outer', style: 'trench', length: 'knee', fit: 'relaxed' }, '#c2a27a', ['belted', 'tailoring']),
  P('lx-pumps', 'luxury', 'Vellani', 'Lemon patent pumps', 1050, null, { kind: 'shoes', style: 'pump' }, '#f0dc5a', ['yellow', 'color-pop']),
  P('lx-boots', 'luxury', 'Kensal', 'Knee-high leather boots', 1650, null, { kind: 'shoes', style: 'boot-knee' }, '#3a2a22', ['tailoring']),
  P('lx-tote', 'luxury', 'Orsini', 'Top-handle leather tote', 3100, null, { kind: 'bag', style: 'tote' }, '#6b3fa0', ['purple']),
  P('lx-shades', 'luxury', 'Maison Aurèle', 'Cat-eye sunglasses', 520, null, { kind: 'glasses', style: 'cat' }, '#1b1b1b', []),
  P('lx-pearls', 'luxury', 'Halden & Rowe', 'Baroque pearl collar', 880, null, { kind: 'jewelry', style: 'pearls' }, '#f4efe4', ['preppy']),

  // ---------------- Mid-range ----------------
  P('md-peplum', 'mid', 'Atelier Nine', 'Peplum knit top', 89, 69, { kind: 'top', neck: 'crew', sleeve: 'short', length: 'tunic', peplum: true, fit: 'fitted' }, '#2952c8', ['peplum', 'cobalt', 'color-pop']),
  P('md-slipskirt', 'mid', 'Rue Verde', 'Satin slip skirt', 78, null, { kind: 'skirt', rise: 'mid', shape: 'slip', length: 'midi', fit: 'regular' }, '#f0dc6e', ['yellow', 'skirts', 'color-pop']),
  P('md-pencil', 'mid', 'Northline', 'Stretch pencil skirt', 65, null, { kind: 'skirt', rise: 'high', shape: 'pencil', length: 'knee', fit: 'fitted' }, '#1d1d1f', ['pencil-skirt', 'skirts', 'tailoring']),
  P('md-jeans', 'mid', 'Cobalt & Co.', 'Low-rise straight jeans', 98, null, { kind: 'pants', rise: 'low', leg: 'straight', length: 'full', fit: 'regular', pattern: 'denim' }, '#5d7fb5', ['low-rise', 'denim']),
  P('md-organza', 'mid', 'Linden', 'Sheer organza blouse', 72, null, { kind: 'top', neck: 'crew', sleeve: 'long', length: 'hip', fit: 'relaxed', sheer: true }, '#b9a3e3', ['sheer', 'purple']),
  P('md-shirtdress', 'mid', 'Atelier Nine', 'Belted shirt dress', 129, null, { kind: 'dress', neck: 'collar', sleeve: 'elbow', shape: 'aline', length: 'midi', buttons: true, fit: 'regular' }, '#d33a3a', ['red', 'belted', 'color-pop']),
  P('md-floral', 'mid', 'Rue Verde', 'Floral strappy midi dress', 110, 79, { kind: 'dress', neck: 'strap', shape: 'aline', length: 'midi', fit: 'regular', pattern: 'floral' }, '#f08aa6', ['florals', 'pink', 'boho']),
  P('md-blazer', 'mid', 'Northline', 'Single-breasted blazer', 149, null, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'regular' }, '#b08968', ['tailoring']),
  P('md-stripe', 'mid', 'Cobalt & Co.', 'Breton striped tee', 35, null, { kind: 'top', neck: 'crew', sleeve: 'three', length: 'hip', fit: 'regular', pattern: 'stripe' }, '#1f2f5c', ['stripes', 'preppy']),
  P('md-cardigan', 'mid', 'Linden', 'Fine-knit cardigan', 68, null, { kind: 'outer', style: 'cardigan', length: 'hip', fit: 'relaxed' }, '#7a4fb0', ['preppy', 'purple']),
  P('md-wide', 'mid', 'Linden', 'Pleated wide-leg trousers', 88, null, { kind: 'pants', rise: 'high', leg: 'wide', length: 'full', fit: 'regular' }, '#efe6d4', ['wide-leg', 'tailoring']),
  P('md-flats', 'mid', 'Atelier Nine', 'Metallic ballet flats', 59, null, { kind: 'shoes', style: 'flat', pattern: 'metallic' }, '#c9ced8', ['metallic']),
  P('md-belt', 'mid', 'Rue Verde', 'Wide leather belt', 39, null, { kind: 'belt', style: 'belt' }, '#5a3a29', ['belted']),
  P('md-sneakers', 'mid', 'Northline', 'Leather court sneakers', 85, null, { kind: 'shoes', style: 'sneaker' }, '#f7f5f0', ['sporty']),
  P('md-crossbody', 'mid', 'Cobalt & Co.', 'Mini crossbody bag', 79, 59, { kind: 'bag', style: 'crossbody' }, '#e2563b', ['orange', 'color-pop']),
  P('md-sunhat', 'mid', 'Linden', 'Wide-brim straw hat', 45, null, { kind: 'hat', style: 'wide' }, '#e2cf9a', ['boho']),

  // ---------------- Value ----------------
  P('vl-peplum', 'value', 'Everyday Basics', 'Square-neck peplum top', 16, null, { kind: 'top', neck: 'square', length: 'tunic', peplum: true, fit: 'regular' }, '#7d4cc2', ['peplum', 'purple', 'color-pop'], 'Big-box store'),
  P('vl-tank', 'value', 'Value Closet', 'Ribbed tank', 6, null, { kind: 'top', neck: 'scoop', length: 'hip', fit: 'fitted' }, '#fafafa', ['minimal'], 'Big-box store'),
  P('vl-pencil', 'value', 'Rack Finds', 'Ponte pencil skirt', 14, 9.99, { kind: 'skirt', rise: 'high', shape: 'pencil', length: 'knee', fit: 'fitted' }, '#2a55c4', ['pencil-skirt', 'cobalt', 'skirts'], 'Off-price store'),
  P('vl-jeans', 'value', 'ThreadSaver', 'Low-rise baggy jeans', 19, null, { kind: 'pants', rise: 'low', leg: 'wide', length: 'full', fit: 'relaxed', pattern: 'denim' }, '#6f8fbf', ['low-rise', 'denim', 'wide-leg'], 'Big-box store'),
  P('vl-sundress', 'value', 'Everyday Basics', 'Floral sundress', 22, null, { kind: 'dress', neck: 'strap', shape: 'aline', length: 'midi', fit: 'relaxed', pattern: 'floral' }, '#f2c94c', ['florals', 'yellow', 'boho'], 'Big-box store'),
  P('vl-mesh', 'value', 'Rack Finds', 'Sheer mesh top', 12, null, { kind: 'top', neck: 'crew', sleeve: 'long', length: 'hip', fit: 'fitted', sheer: true }, '#1b1b1f', ['sheer'], 'Off-price store'),
  P('vl-shirt', 'value', 'Value Closet', 'Striped oxford shirt', 15, null, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', buttons: true, fit: 'relaxed', pattern: 'stripe' }, '#2f4b8f', ['preppy', 'stripes'], 'Big-box store'),
  P('vl-blazer', 'value', 'ThreadSaver', 'Stretch blazer', 29, 22, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'regular' }, '#1d1d22', ['tailoring'], 'Off-price store'),
  P('vl-wide', 'value', 'Everyday Basics', 'Pull-on wide-leg pants', 18, null, { kind: 'pants', rise: 'high', leg: 'wide', length: 'full', fit: 'relaxed' }, '#d8c9b0', ['wide-leg'], 'Big-box store'),
  P('vl-reddress', 'value', 'Rack Finds', 'Red V-neck midi dress', 24, null, { kind: 'dress', neck: 'v', sleeve: 'short', shape: 'aline', length: 'midi', fit: 'regular' }, '#c1121f', ['red', 'color-pop'], 'Off-price store'),
  P('vl-metallic', 'value', 'ThreadSaver', 'Metallic mini skirt', 15, null, { kind: 'skirt', rise: 'high', shape: 'aline', length: 'mini', fit: 'regular', pattern: 'metallic' }, '#d4af37', ['metallic', 'skirts'], 'Off-price store'),
  P('vl-belt', 'value', 'Value Closet', 'Faux-leather belt', 7, null, { kind: 'belt', style: 'belt' }, '#151515', ['belted'], 'Big-box store'),
  P('vl-sneakers', 'value', 'Everyday Basics', 'Canvas sneakers', 20, null, { kind: 'shoes', style: 'sneaker' }, '#ffffff', ['sporty'], 'Big-box store'),
  P('vl-boots', 'value', 'Rack Finds', 'Ankle boots', 27, null, { kind: 'shoes', style: 'boot-ankle' }, '#3a2a22', [], 'Off-price store'),
  P('vl-sandals', 'value', 'Value Closet', 'Strappy sandals', 13, null, { kind: 'shoes', style: 'sandal' }, '#c68b59', ['boho'], 'Big-box store'),
  P('vl-tote', 'value', 'Value Closet', 'Canvas tote', 12, null, { kind: 'bag', style: 'tote' }, '#e9d8a6', [], 'Big-box store'),
  P('vl-bucket', 'value', 'Rack Finds', 'Bucket hat', 9, null, { kind: 'hat', style: 'bucket' }, '#e63946', ['red', 'color-pop'], 'Off-price store'),
  P('vl-hoops', 'value', 'Rack Finds', 'Gold-tone hoops', 8, null, { kind: 'jewelry', style: 'hoops' }, '#d4af37', ['metallic'], 'Off-price store'),
];
// Real products imported from retailer feeds (catalog-tools/import-feed.mjs).
for (const p of window.REAL_PRODUCTS || []) CATALOG.push(p);
const PRODUCT = Object.fromEntries(CATALOG.map((p) => [p.id, p]));
// A product's sizes: the brand's own chart when the feed import had one, else the generic chart.
const chartOf = (p) => p.chart || SIZE_CHART;
const sizeLabels = (p) => (p.chart ? p.chart.map((c) => c.label) : TIERS[p.tier].sizes);
const money = (v) => (v >= 100 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2).replace(/\.00$/, '')}`);
const priceOf = (p) => p.sale ?? p.price;
