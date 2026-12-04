// DEMO CATALOG: fictional brands, products and prices, for prototyping only.
// In production this comes from retailer and affiliate product feeds (see README).

const TIERS = {
  luxury: { name: 'Luxury', blurb: 'Designer houses from Paris, Milan, New York and London', sizes: ['IT 38', 'IT 40', 'IT 42', 'IT 44', 'IT 46', 'IT 48'], sizesM: ['IT 44', 'IT 46', 'IT 48', 'IT 50', 'IT 52', 'IT 54'] },
  mid: { name: 'Mid-range', blurb: 'Premium high-street and contemporary labels', sizes: ['US 2', 'US 4-6', 'US 8-10', 'US 12-14', 'US 16', 'US 18'], sizesM: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  value: { name: 'Value', blurb: 'Big-box and off-price stores', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], sizesM: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
};

// Body measurements (cm) each size is cut for. Brands differ, so in production each
// brand's own chart replaces this.
const SIZE_CHART = [
  { chest: 82, waist: 64, hips: 88 }, { chest: 88, waist: 70, hips: 94 }, { chest: 94, waist: 76, hips: 100 },
  { chest: 102, waist: 84, hips: 108 }, { chest: 110, waist: 92, hips: 116 }, { chest: 118, waist: 100, hips: 124 },
];

// Menswear sizes: cut straighter, with less difference between chest, waist and hips.
const SIZE_CHART_M = [
  { chest: 86, waist: 72, hips: 88 }, { chest: 92, waist: 78, hips: 94 }, { chest: 98, waist: 84, hips: 100 },
  { chest: 104, waist: 90, hips: 106 }, { chest: 112, waist: 98, hips: 113 }, { chest: 120, waist: 108, hips: 120 },
];

const SLOT_OF = { top: 'top', pants: 'bottom', skirt: 'bottom', dress: 'dress', outer: 'outer', shoes: 'shoes', bag: 'bag', belt: 'belt', hat: 'hat', glasses: 'glasses', jewelry: 'jewelry' };

// dept: 'w' womenswear, 'm' menswear, 'u' worn by anyone.
const UNISEX = new Set(['md-sneakers', 'vl-sneakers', 'md-belt', 'vl-belt', 'vl-tote', 'vl-bucket', 'lx-shades']);
const P = (id, tier, brand, name, price, sale, g, color, tags, retailer) => ({ id, tier, brand, name, price, sale, g, color, tags, retailer, slot: SLOT_OF[g.kind], dept: UNISEX.has(id) ? 'u' : 'w' });
const PM = (...a) => ({ ...P(...a), dept: 'm' });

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
  // ================= Menswear =================
  // ---------------- Luxury ----------------
  PM('mlx-blazer', 'luxury', 'Orsini', 'Wool-silk tailored blazer', 2900, null, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'regular' }, '#23283a', ['tailoring']),
  PM('mlx-shirt', 'luxury', 'Halden & Rowe', 'Striped poplin shirt', 620, null, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', buttons: true, fit: 'regular', pattern: 'stripe' }, '#2f4b8f', ['preppy', 'stripes']),
  PM('mlx-knit', 'luxury', 'Maison Aurèle', 'Cashmere crew-neck sweater', 1150, null, { kind: 'top', neck: 'crew', sleeve: 'long', length: 'hip', fit: 'regular' }, '#6b3fa0', ['purple', 'color-pop', 'preppy']),
  PM('mlx-polo', 'luxury', 'Vellani', 'Knitted silk polo', 890, 640, { kind: 'top', neck: 'collar', sleeve: 'short', length: 'hip', fit: 'fitted' }, '#1f4fbf', ['cobalt', 'color-pop', 'preppy']),
  PM('mlx-trousers', 'luxury', 'Kensal', 'Pleated wide wool trousers', 980, null, { kind: 'pants', rise: 'high', leg: 'wide', length: 'full', fit: 'regular' }, '#8a8478', ['wide-leg', 'tailoring']),
  PM('mlx-jeans', 'luxury', 'Halden & Rowe', 'Selvedge straight jeans', 560, null, { kind: 'pants', rise: 'mid', leg: 'straight', length: 'full', fit: 'regular', pattern: 'denim' }, '#34496e', ['denim']),
  PM('mlx-coat', 'luxury', 'Maison Aurèle', 'Double-faced wool overcoat', 4200, 3150, { kind: 'outer', style: 'coat', length: 'knee', fit: 'relaxed' }, '#b08a5b', ['tailoring', 'oversized']),
  PM('mlx-loafers', 'luxury', 'Kensal', 'Penny loafers', 890, null, { kind: 'shoes', style: 'loafer' }, '#4a2c20', ['preppy', 'tailoring']),
  PM('mlx-boots', 'luxury', 'Orsini', 'Suede chelsea boots', 1100, null, { kind: 'shoes', style: 'boot-ankle' }, '#6a5440', []),
  PM('mlx-belt', 'luxury', 'Orsini', 'Calfskin belt', 480, null, { kind: 'belt', style: 'belt' }, '#2a1a12', ['belted']),

  // ---------------- Mid-range ----------------
  PM('mmd-blazer', 'mid', 'Northline', 'Unstructured cotton blazer', 169, 129, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'regular' }, '#3d4a5c', ['tailoring']),
  PM('mmd-oxford', 'mid', 'Cobalt & Co.', 'Oxford button-down shirt', 59, null, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', buttons: true, fit: 'regular' }, '#a9c8ea', ['preppy']),
  PM('mmd-rugby', 'mid', 'Linden', 'Striped rugby shirt', 75, null, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', fit: 'relaxed', pattern: 'stripe' }, '#c8202f', ['preppy', 'stripes', 'red', 'color-pop']),
  PM('mmd-tee', 'mid', 'Atelier Nine', 'Heavyweight boxy tee', 35, null, { kind: 'top', neck: 'crew', sleeve: 'short', length: 'hip', fit: 'oversized' }, '#f4d03f', ['yellow', 'color-pop', 'oversized']),
  PM('mmd-chinos', 'mid', 'Northline', 'Straight chinos', 69, null, { kind: 'pants', rise: 'mid', leg: 'straight', length: 'full', fit: 'regular' }, '#c8b48c', ['preppy']),
  PM('mmd-jeans', 'mid', 'Cobalt & Co.', 'Relaxed wide jeans', 89, 69, { kind: 'pants', rise: 'mid', leg: 'wide', length: 'full', fit: 'relaxed', pattern: 'denim' }, '#5d7fb5', ['denim', 'wide-leg']),
  PM('mmd-cardigan', 'mid', 'Linden', 'Lambswool cardigan', 95, null, { kind: 'outer', style: 'cardigan', length: 'hip', fit: 'regular' }, '#2f7d4f', ['preppy', 'green', 'color-pop']),
  PM('mmd-jacket', 'mid', 'Atelier Nine', 'Suede-look bomber jacket', 139, null, { kind: 'outer', style: 'jacket', length: 'hip', fit: 'regular' }, '#7a5a3c', []),
  PM('mmd-loafers', 'mid', 'Rue Verde', 'Leather loafers', 110, null, { kind: 'shoes', style: 'loafer' }, '#3a2a22', ['preppy', 'tailoring']),
  PM('mmd-cap', 'mid', 'Northline', 'Cotton baseball cap', 28, null, { kind: 'hat', style: 'cap' }, '#1f4fbf', ['sporty', 'cobalt']),
  PM('mmd-shades', 'mid', 'Rue Verde', 'Round sunglasses', 65, null, { kind: 'glasses', style: 'round' }, '#1b1b1b', []),

  // ---------------- Value ----------------
  PM('mvl-tee', 'value', 'Everyday Basics', 'Crew-neck tee', 6, null, { kind: 'top', neck: 'crew', sleeve: 'short', length: 'hip', fit: 'regular' }, '#fafafa', ['minimal'], 'Big-box store'),
  PM('mvl-polo', 'value', 'Value Closet', 'Piqué polo shirt', 12, null, { kind: 'top', neck: 'collar', sleeve: 'short', length: 'hip', fit: 'regular' }, '#6b3fa0', ['preppy', 'purple', 'color-pop'], 'Big-box store'),
  PM('mvl-shirt', 'value', 'Rack Finds', 'Striped button-down shirt', 17, 12.99, { kind: 'top', neck: 'collar', sleeve: 'long', length: 'hip', buttons: true, fit: 'regular', pattern: 'stripe' }, '#2f4b8f', ['preppy', 'stripes'], 'Off-price store'),
  PM('mvl-hoodie', 'value', 'ThreadSaver', 'Fleece sweatshirt', 15, null, { kind: 'top', neck: 'crew', sleeve: 'long', length: 'hip', fit: 'relaxed' }, '#c8202f', ['sporty', 'red', 'color-pop'], 'Big-box store'),
  PM('mvl-jeans', 'value', 'ThreadSaver', 'Loose-fit jeans', 20, null, { kind: 'pants', rise: 'mid', leg: 'wide', length: 'full', fit: 'relaxed', pattern: 'denim' }, '#6f8fbf', ['denim', 'wide-leg'], 'Big-box store'),
  PM('mvl-chinos', 'value', 'Everyday Basics', 'Slim chinos', 18, null, { kind: 'pants', rise: 'mid', leg: 'skinny', length: 'full', fit: 'fitted' }, '#2a2f3a', ['minimal'], 'Big-box store'),
  PM('mvl-shorts', 'value', 'Value Closet', 'Cotton shorts', 11, null, { kind: 'pants', rise: 'mid', leg: 'straight', length: 'short', fit: 'regular' }, '#c8b48c', ['sporty'], 'Big-box store'),
  PM('mvl-blazer', 'value', 'Rack Finds', 'Stretch blazer', 35, 26, { kind: 'outer', style: 'blazer', length: 'jacket', fit: 'regular' }, '#1d1d22', ['tailoring'], 'Off-price store'),
  PM('mvl-boots', 'value', 'Rack Finds', 'Lace-up ankle boots', 30, null, { kind: 'shoes', style: 'boot-ankle' }, '#4a3426', [], 'Off-price store'),
  PM('mvl-beanie', 'value', 'Value Closet', 'Knit beanie', 6, null, { kind: 'hat', style: 'beanie' }, '#f4d03f', ['yellow', 'color-pop'], 'Big-box store'),
];
// Real products imported from retailer feeds (catalog-tools/import-feed.mjs).
for (const p of window.REAL_PRODUCTS || []) CATALOG.push(p);
// Photo-only wardrobe: once there are products with a real photo, the drawn demo pieces are left
// out, so everything in the wardrobe and on the model is a photo. Set to false to show them again.
const PHOTO_ONLY = true;
if (PHOTO_ONLY && CATALOG.some((p) => p.image)) for (let i = CATALOG.length - 1; i >= 0; i--) if (!CATALOG[i].image) CATALOG.splice(i, 1);
const PRODUCT = Object.fromEntries(CATALOG.map((p) => [p.id, p]));
// A product's sizes: the brand's own chart when the feed import had one, else the generic chart.
const chartOf = (p) => p.chart || (p.dept === 'm' ? SIZE_CHART_M : SIZE_CHART);
const sizeLabels = (p) => (p.chart ? p.chart.map((c) => c.label) : p.dept === 'm' ? TIERS[p.tier].sizesM : TIERS[p.tier].sizes);
const inDept = (p, dept) => (p.dept || 'w') === dept || p.dept === 'u';
const money = (v) => (v >= 100 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2).replace(/\.00$/, '')}`);
const priceOf = (p) => p.sale ?? p.price;
