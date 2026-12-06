const STORE = 'dressup.looks.v2';
const PREFS = 'dressup.prefs.v1';
const $ = (id) => document.getElementById(id);

const SKINS = ['#f6dcc9', '#efc9a8', '#e0ad85', '#c98e62', '#a8714a', '#8a5636', '#6b3f27', '#4a2a1a'];
const HAIR_COLORS = ['#120c0a', '#2a1d18', '#4a3226', '#6b4630', '#a5713f', '#d6b06e', '#b5523b', '#8c8c8c', '#6b3fa0'];

const prefs = Object.assign({ tier: 'all', dept: null, view: 'photo', skin: SKINS[1], hair: { style: 'long', color: '#4a3226' } }, JSON.parse(localStorage.getItem(PREFS) || '{}'));
const savePrefs = () => localStorage.setItem(PREFS, JSON.stringify(prefs));

let worn = {};          // slot -> { pid, size }
let activeTab = 0;      // which wardrobe category is selected
let selectedSlot = null;

const myBody = () => loadBody() || (myDept() === 'm' ? DEFAULT_BODY_M : DEFAULT_BODY);
// Women's or men's clothes: the shopper's own choice, else from the body they entered.
function myDept() { return prefs.dept || (loadBody()?.sex === 'm' ? 'm' : 'w'); }

// ---------- Rendering ----------
const BOOTS = (p) => p.g.style && p.g.style.startsWith('boot');
// Boots go over skirts and skinny trousers, but under any other trouser leg.
const bootsOnTop = (shoe, bottom) => BOOTS(shoe) && !(bottom && bottom.p.g.kind === 'pants' && bottom.p.g.leg !== 'skinny');

// Main views use the subscriber's own photo when they kept one; thumbnails use the drawn model.
const photoView = () => !!(MY_PHOTO && loadBody() && prefs.view === 'photo');

function renderFigure(look, uid, opts = {}) {
  const body = opts.body || myBody();
  const usePhoto = opts.photo && photoView();
  // Main views without the subscriber's photo show the studio mannequin; small thumbnails keep the drawn model.
  const useMq = !usePhoto && opts.photo && !opts.flat && window.MANNEQUINS;
  const B = usePhoto ? buildPhotoBody(body, MY_PHOTO) : useMq ? buildMannequinBody(myDept()) : buildBody(body);
  const items = Object.entries(look.worn).map(([slot, w]) => ({ slot, w, p: PRODUCT[w.pid] })).filter((x) => x.p);
  const by = Object.fromEntries(items.map((x) => [x.slot, x]));
  let defs = figureDefs(uid, look.skin);
  const paint = {};
  for (const x of items) {
    const pat = x.p.g.pattern;
    if (pat) { defs += `<defs>${patternDef(uid + 'p' + x.slot, pat, x.p.color)}</defs>`; paint[x.slot] = `url(#${uid}p${x.slot})`; }
    else paint[x.slot] = x.p.color;
  }
  const ease = (x) => easeFor(x.p, x.w.size ?? 2, body);
  const draw = (slot, fn) => (by[slot] ? fn(by[slot]) : '');
  const out = [defs];
  if (opts.flat) { /* the clothes alone, laid flat: no body */ }
  else if (usePhoto) out.push(photoImage(B));
  else if (useMq) out.push(mannequinImage(B));
  else {
    if (look.hair) out.push(drawHair(B, look.hair.style, look.hair.color, uid, 'back'));
    out.push(drawBodySkin(B, look.skin, uid), drawBaseLayer(B, uid), drawHeadAndNeck(B, look.skin, uid));
  }
  out.push(draw('shoes', (x) => (bootsOnTop(x.p, by.bottom) ? '' : drawShoes(B, x.p.g, paint.shoes, x.p.color))));
  const photo = (x) => photoGarment(B, x.p, ease(x)); // products with a photo cut-out are worn as the photo
  out.push(draw('bottom', (x) => (x.p.cut ? photo(x) : (x.p.g.kind === 'pants' ? drawPants : drawSkirt)(B, x.p.g, paint.bottom, x.p.color, ease(x), uid))));
  out.push(draw('top', (x) => (x.p.cut ? '' : drawTop(B, x.p.g, paint.top, x.p.color, ease(x), uid))));
  out.push(draw('dress', (x) => drawDress(B, x.p.g, paint.dress, x.p.color, ease(x), uid)));
  out.push(draw('belt', (x) => drawBelt(B, x.p.g, paint.belt, x.p.color, 0)));
  out.push(draw('outer', (x) => (x.p.cut ? '' : drawOuter(B, x.p.g, paint.outer, x.p.color, ease(x), uid))));
  if (!opts.flat && !useMq) out.push(usePhoto ? photoArms(B, uid) : drawArms(B, look.skin, uid));
  out.push(draw('top', (x) => (x.p.cut ? photoGarment(B, x.p, ease(x), !!by.outer, uid) : drawSleeves(B, x.p.g, paint.top, x.p.color, ease(x), uid))));
  out.push(draw('dress', (x) => drawSleeves(B, x.p.g, paint.dress, x.p.color, ease(x), uid)));
  out.push(draw('outer', (x) => (x.p.cut ? photo(x) : drawSleeves(B, { ...x.p.g, sleeve: x.p.g.sleeve || 'long' }, paint.outer, x.p.color, ease(x), uid, 0.8))));
  out.push(draw('shoes', (x) => (bootsOnTop(x.p, by.bottom) ? drawShoes(B, x.p.g, paint.shoes, x.p.color) : '')));
  out.push(draw('jewelry', (x) => (x.p.g.style === 'hoops' ? '' : drawJewelry(B, x.p.g, x.p.color))));
  out.push(draw('bag', (x) => drawBag(B, x.p.g, paint.bag, x.p.color)));
  if (look.hair && !usePhoto && !useMq && !opts.flat) out.push(drawHair(B, look.hair.style, look.hair.color, uid, 'front'));
  out.push(draw('jewelry', (x) => (x.p.g.style === 'hoops' ? drawJewelry(B, x.p.g, x.p.color) : '')));
  out.push(draw('glasses', (x) => drawGlasses(B, x.p.g, x.p.color)));
  out.push(draw('hat', (x) => drawHat(B, x.p.g, paint.hat, x.p.color)));
  return { svg: out.join(''), B };
}

function figureViewBox(B, pad = 8) {
  const top = B.L.top - B.cm(B.head.h / B.cm(1) * 0.3) - pad;
  const h = FLOOR + 14 - top, w = Math.max(300, h * 0.55);
  return `${r1(CX - w / 2)} ${r1(top)} ${r1(w)} ${r1(h)}`;
}

// Square crop around the part of the body an item covers, for product thumbnails.
function cropFor(B, p) {
  const { L, cm } = B, k = p.g.kind;
  let y0, y1;
  if (k === 'top') { y0 = L.chin - cm(4); y1 = Math.max(lengthY(B, p.g.length || 'hip'), L.hip) + cm(6); }
  else if (k === 'outer') { y0 = L.chin - cm(4); y1 = lengthY(B, p.g.length || 'jacket') + cm(6); }
  else if (k === 'dress') { y0 = L.chin - cm(4); y1 = hemYBottom(B, p.g.length || 'midi') + cm(6); }
  else if (k === 'pants' || k === 'skirt') { y0 = L.waist - cm(6); y1 = hemYBottom(B, p.g.length || 'full') + cm(5); }
  else if (k === 'shoes') { y0 = p.g.style === 'boot-knee' ? L.knee - cm(6) : L.ankle - cm(14); y1 = FLOOR + cm(4); }
  else if (k === 'belt') { y0 = L.waist - cm(16); y1 = L.waist + cm(16); }
  else if (k === 'bag') { y0 = L.shoulder - cm(4); y1 = L.crotch + cm(22); }
  else if (k === 'jewelry' && p.g.style !== 'hoops') { y0 = L.chin - cm(6); y1 = L.bust; }
  else { y0 = L.top - cm(10); y1 = L.chin + cm(8); }
  const h = y1 - y0, w = Math.max(h, k === 'bag' ? cm(60) : 0);
  return `${r1(CX - w / 2)} ${r1(y0)} ${r1(w)} ${r1(h)}`;
}

// Until the shopper picks a hairstyle, the men's model gets a short cut.
const myHair = () => (prefs.hairChosen || myBody().sex !== 'm' ? prefs.hair : { ...prefs.hair, style: 'pixie' });
const currentLook = () => ({ worn, skin: prefs.skin, hair: myHair() });

// ---------- Wardrobe ----------
const TABS = [
  { label: 'All', filter: () => true },
  { label: 'Trending', filter: () => true, sort: 'trend' },
  { label: 'Offers', filter: (p) => p.sale },
  { label: 'Tops', filter: (p) => p.slot === 'top' },
  { label: 'Bottoms', filter: (p) => p.slot === 'bottom' },
  { label: 'Dresses', filter: (p) => p.slot === 'dress', dept: 'w' },
  { label: 'Outerwear', filter: (p) => p.slot === 'outer' },
  { label: 'Shoes', filter: (p) => p.slot === 'shoes' },
  { label: 'Accessories', filter: (p) => ['bag', 'belt', 'hat', 'glasses', 'jewelry'].includes(p.slot) },
  { label: 'Outfits', outfits: true },
  { label: 'Me', me: true },
];

function renderTiers() {
  $('tiers').innerHTML = '';
  for (const [k, label] of [['all', 'All'], ['luxury', 'Luxury'], ['mid', 'Mid-range'], ['value', 'Value']]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = k === 'all' ? 'Every price level' : TIERS[k].blurb;
    b.className = prefs.tier === k ? 'on' : '';
    b.onclick = () => { prefs.tier = k; savePrefs(); renderTiers(); renderItems(); renderTrends(); renderOutfits(); };
    $('tiers').appendChild(b);
  }
}

function renderDept() {
  $('dept').querySelectorAll('button').forEach((b) => {
    b.className = myDept() === b.dataset.d ? 'on' : '';
    b.onclick = () => {
      prefs.dept = b.dataset.d; savePrefs();
      if (TABS[activeTab]?.dept && TABS[activeTab].dept !== myDept()) activeTab = 0;
      update(); renderDept(); renderTabs(); renderItems(); renderTrends(); renderOutfits();
    };
  });
}

// Body type of the studio mannequin, slim to plus. Medium is the original mannequin.
const BODY_TYPES = [['slim', 'Slim'], ['lean', 'Lean'], ['regular', 'Medium'], ['full', 'Full'], ['plus', 'Plus']];
function renderBodies() {
  const box = $('bodies');
  box.innerHTML = '';
  for (const [key, label] of BODY_TYPES) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = (prefs.body || 'regular') === key ? 'on' : '';
    b.onclick = () => { prefs.body = key; savePrefs(); renderBodies(); update(); };
    box.appendChild(b);
  }
}

// The wardrobe categories are a row of chips; the grid below shows the selected one.
function renderTabs() {
  const nav = $('tabs');
  nav.innerHTML = '';
  TABS.forEach((t, i) => {
    if (t.dept && t.dept !== myDept()) return;
    const b = document.createElement('button');
    b.textContent = t.label;
    b.className = i === activeTab ? 'active' : '';
    b.setAttribute('aria-pressed', i === activeTab);
    b.onclick = () => { activeTab = i; renderTabs(); renderItems(); };
    nav.appendChild(b);
  });
}

function renderItems() {
  const box = $('items');
  box.innerHTML = '';
  const tab = TABS[activeTab];
  $('outfits').hidden = !tab?.outfits;
  box.hidden = !!tab?.outfits;
  $('items-count').textContent = '';
  if (!tab || tab.outfits) return;
  if (tab.me) return renderMe(box);
  const body = myBody();
  const q = $('search').value.trim().toLowerCase();
  let list = CATALOG.filter((p) => (prefs.tier === 'all' || p.tier === prefs.tier) && inDept(p, myDept()) && tab.filter(p)
    && (!q || `${p.brand} ${p.retailer || ''} ${p.name}`.toLowerCase().includes(q)));
  if (tab.sort === 'trend') list = list.map((p) => ({ p, s: totalTrendScore(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p);
  $('items-count').textContent = `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}`;
  if (!list.length) box.innerHTML = `<p class="muted">${q ? 'Nothing matches your search here.' : 'Nothing here for this budget yet.'}</p>`;
  for (const p of list) {
    const b = document.createElement('button');
    b.className = 'item' + (worn[p.slot]?.pid === p.id ? ' on' : '');
    const size = recommendSize(p, body).size ?? 2;
    const { svg, B } = renderFigure({ worn: { [p.slot]: { pid: p.id, size } }, skin: prefs.skin, hair: null }, 't' + p.id);
    const tr = trendsFor(p)[0];
    const pic = p.image ? `<img class="photo" src="${p.image}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '';
    b.innerHTML = `${pic}<svg viewBox="${cropFor(B, p)}" xmlns="http://www.w3.org/2000/svg"${pic ? ' style="display:none"' : ''}>${svg}</svg>
      <div class="badges">${prefs.tier === 'all' ? `<span class="badge tier-${p.tier}">${TIERS[p.tier].name}</span>` : ''}${p.sale ? `<span class="badge sale">−${Math.round((1 - p.sale / p.price) * 100)}%</span>` : ''}</div>
      <span class="brand">${p.brand}${p.retailer && p.retailer !== p.brand ? ' · ' + p.retailer : ''}</span><span class="pname">${p.name}</span>
      <span class="price">${money(priceOf(p))}${p.sale ? `<s>${money(p.price)}</s>` : ''}</span>${tr ? `<span class="trendline">${tr.name}</span>` : ''}`;
    b.onclick = () => wear(p);
    const img = b.querySelector('img.photo');
    const noPhoto = () => { img.remove(); b.querySelector('svg').style.display = ''; }; // no photo: show the drawing
    if (img) { img.onerror = noPhoto; if (img.complete && !img.naturalWidth && img.src) noPhoto(); }
    box.appendChild(b);
  }
}

// ---------- Outfit boards ----------
// One piece on its own: the real product photo when there is one, else the garment drawn flat.
let pieceN = 0;
function pieceHTML(p, size) {
  if (p.image) return `<img src="${p.image}" alt="${p.name}" loading="lazy" referrerpolicy="no-referrer">`;
  const { svg, B } = renderFigure({ worn: { [p.slot]: { pid: p.id, size: size ?? 2 } }, skin: prefs.skin, hair: null }, 'b' + pieceN++, { flat: true });
  return `<svg viewBox="${cropFor(B, p)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p.name}">${svg}</svg>`;
}
// A whole outfit laid out like a flat-lay: clothes on the left, shoes, bag and accessories on the right.
function boardHTML(look) {
  const w = look.worn, cell = (s) => (w[s] && PRODUCT[w[s].pid] ? `<div class="pc pc-${s}">${pieceHTML(PRODUCT[w[s].pid], w[s].size)}</div>` : '');
  const main = w.dress ? cell('dress') : cell('top') + cell('bottom');
  const side = ['outer', 'glasses', 'hat', 'jewelry', 'bag', 'belt', 'shoes'].map(cell).join('');
  return `<div class="board${side ? '' : ' solo'}"><div class="col main">${main}</div>${side ? `<div class="col side">${side}</div>` : ''}</div>`;
}
function wearLook(look, caption) {
  worn = structuredClone(look.worn);
  $('stage-caption').textContent = caption || '';
  update();
  renderItems();
}
function renderOutfits() {
  const box = $('outfits');
  box.innerHTML = '';
  pieceN = 0;
  const card = (html, title, onclick) => { const b = document.createElement('button'); b.className = 'item board-card'; b.innerHTML = html; b.title = title; b.onclick = onclick; box.appendChild(b); return b; };
  card('<div class="board add"><span>＋</span><small>Save what I\'m wearing</small></div>', 'Save the current outfit', () => { if (Object.keys(worn).length) saveCurrentLook(); else $('stage-caption').textContent = 'Put something on first, then save it as an outfit.'; });
  loadLooks().forEach((look, i) => {
    if (!Object.keys(look.worn).length || !Object.keys(look.worn).every((s) => PRODUCT[look.worn[s].pid] && inDept(PRODUCT[look.worn[s].pid], myDept()))) return;
    const b = card(`${boardHTML(look)}<span class="pname">My outfit</span><span class="price">${money(lookPrice(look.worn))}</span><span class="del" title="Delete">✕</span>`, 'Wear this outfit', () => wearLook(look));
    b.querySelector('.del').onclick = (e) => { e.stopPropagation(); const l = loadLooks(); l.splice(i, 1); saveLooks(l); renderLooks(); };
  });
  const body = myBody(), seen = new Set();
  for (const t of window.TRENDS?.trends || []) {
    const look = { worn: buildLook(t, prefs.tier, body, myDept()) };
    if (!Object.keys(look.worn).length) continue;
    // With a small wardrobe several trends give the same outfit: show each outfit once.
    // Compare outfits by what the stage will show: one upper piece, and nothing under a long coat.
    const up = look.worn.outer?.pid || look.worn.top?.pid, long = PRODUCT[up]?.g.length === 'long';
    const key = (window.FITTED && !photoView() ? [up, long ? null : look.worn.bottom?.pid].filter(Boolean) : Object.values(look.worn).map((w) => w.pid)).sort().join('+');
    if (seen.has(key)) continue;
    seen.add(key);
    card(`${boardHTML(look)}<span class="trendline">${t.name}</span><span class="price">${money(lookPrice(look.worn))}</span>`, 'Wear this outfit',
      () => wearLook(look, `✨ ${t.name}${prefs.tier !== 'all' ? ` · ${TIERS[prefs.tier].name}` : ''} · ${money(lookPrice(look.worn))}`));
  }
  // Zoom each drawn piece to its own outline, so small things such as sunglasses fill their space.
  box.querySelectorAll('.board svg').forEach((svg) => {
    const bb = svg.getBBox();
    if (bb.width && bb.height) { const m = Math.max(bb.width, bb.height) * 0.06; svg.setAttribute('viewBox', `${r1(bb.x - m)} ${r1(bb.y - m)} ${r1(bb.width + 2 * m)} ${r1(bb.height + 2 * m)}`); }
  });
}

// The hair colour of a style closest to a wanted one (same name if the style has it).
function closestHairColour(style, want) {
  if (!style) return '';
  if (style.colours.some((c) => c.id === want)) return want;
  const all = window.HAIR?.[myDept()]?.styles.flatMap((x) => x.colours) || [];
  const w = all.find((c) => c.id === want);
  if (!w) return style.colours[0].id;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const d = (a, b) => rgb(a).reduce((t, v, i) => t + (v - rgb(b)[i]) ** 2, 0);
  return style.colours.reduce((best, c) => (d(c.hex, w.hex) < d(best.hex, w.hex) ? c : best)).id;
}

// Hair colours a stylist would pair with the clothes being worn: a complementary or flattering contrast to
// the outfit's main colours (blue and green bring out copper and golden tones, warm reds and yellows sit well
// with deep browns, black and white suit bold or icy shades, beige and camel suit rich browns).
function suggestHairColours(style) {
  if (!style) return [];
  const pieces = ['dress', 'outer', 'top', 'bottom'].map((k) => PRODUCT[worn[k]?.pid]).filter(Boolean);
  if (!pieces.length) return [];
  const score = {};
  const add = (ids, w) => ids.forEach((id, i) => (score[id] = (score[id] || 0) + w * (1 - i * 0.15)));
  pieces.forEach((p, n) => {
    const hex = p.color || '#808080';
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
    let hue = 0;
    if (mx !== mn) hue = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
    hue = (hue * 60 + 360) % 360;
    const w = n === 0 ? 1.2 : 1;   // the first piece (dress, coat or top) counts a little more
    if (sat < 0.18 || l < 0.12 || l > 0.9) {
      if (l < 0.25) add(['platinum', 'silver-blonde', 'copper', 'golden-blonde', 'burgundy'], w);        // black
      else if (l > 0.8) add(['espresso', 'black', 'burgundy', 'mahogany', 'auburn'], w);                 // white, cream
      else if (r > b + 0.05) add(['espresso', 'dark-brown', 'golden-blonde', 'ash-brown', 'brown'], w);  // beige, camel
      else add(['burgundy', 'copper', 'platinum', 'espresso', 'rose-pink'], w);                         // grey
    } else if (hue < 20 || hue >= 340) add(['espresso', 'black', 'dark-brown', 'platinum', 'brown'], w); // red
    else if (hue < 50) add(['espresso', 'dark-brown', 'ash-brown', 'black', 'silver-blonde'], w);        // orange, rust
    else if (hue < 70) add(['espresso', 'mahogany', 'burgundy', 'dark-brown', 'brown'], w);             // yellow
    else if (hue < 170) add(['copper', 'auburn', 'ginger', 'strawberry', 'caramel'], w);                // green
    else if (hue < 250) add(['copper', 'golden-blonde', 'ginger', 'caramel', 'auburn'], w);             // blue
    else if (hue < 300) add(['golden-blonde', 'caramel', 'light-brown', 'platinum', 'copper'], w);      // purple
    else add(['espresso', 'brown', 'platinum', 'black', 'ash-brown'], w);                                // pink
  });
  return style.colours.filter((c) => score[c.id]).sort((a, b) => score[b.id] - score[a.id]).slice(0, 3);
}

// Where the chosen hairstyle sits on this body type's head, in the outfit picture's pixels.
function hairLayer(body) {
  const H = window.HAIR?.[myDept()], sel = prefs.mqHair;
  if (!H || !sel?.style || photoView()) return null;
  const st = H.styles.find((x) => x.id === sel.style);
  if (!st) return null;
  const c = st.colours.find((k) => k.id === sel.colour) || st.colours[0];
  const g = H.bodies[body] || H.bodies.regular;
  const [x, y, w, h] = c.box;
  // Three layers: the hair behind the head, the mannequin's own head (from the bare picture) and the hair itself.
  // Hair and hair-behind come from one picture strip per style; "row" is this colour's place in the strip.
  const [hx, hy, hw, hh] = g.head, [cw, ch] = st.cell, n = st.colours.length, [pw, ph] = c.size;
  return { src: `${H.base}${st.id}.webp`, back: `${H.base}back-${st.id}.webp`,
    strip: { cw, ch, n, row: c.row, pw, ph },
    head: { src: `${H.base}head-${body in H.bodies ? body : 'regular'}.webp`, x: hx, y: hy, w: hw, h: hh },
    x: g.cx + x * g.kx, y: g.cy + y * g.ky, w: w * g.kx, h: h * g.ky };
}

function renderMe(box) {
  const section = (title, note) => {
    const d = document.createElement('section');
    d.className = 'me-section';
    d.innerHTML = `<h3>${title}</h3>${note ? `<p class="me-note">${note}</p>` : ''}`;
    box.appendChild(d);
    return d;
  };
  const button = (label, onclick, kind = '') => { const b = document.createElement('button'); b.className = `me-btn ${kind}`; b.textContent = label; b.onclick = onclick; return b; };
  const again = () => { savePrefs(); update(); renderItems(); };

  // Hair for the studio mannequin: real hairstyles cut from the hairstyle sheet and laid over the outfit picture.
  const hair = window.HAIR?.[myDept()];
  if (!photoView()) {
    if (hair) {
      const cur = prefs.mqHair || {};
      const st = hair.styles.find((x) => x.id === cur.style);
      const s = section('Hair', 'Pick a hairstyle, then a colour. It stays on the mannequin with every outfit.');
      // Colours that go with what she is wearing right now
      const sug = suggestHairColours(st || hair.styles[0]);
      if (sug.length) {
        const p = document.createElement('p');
        p.className = 'me-note me-sug';
        p.innerHTML = `<b>Goes with this outfit:</b> ${sug.map((c) => `<button class="me-chip" data-c="${c.id}"><i style="background:${c.hex}"></i>${c.name}</button>`).join('')}`;
        p.querySelectorAll('button').forEach((b) => (b.onclick = () => {
          prefs.mqHair = { style: cur.style || (st || hair.styles[0]).id, colour: b.dataset.c }; again();
        }));
        s.appendChild(p);
      }
      const grid = document.createElement('div');
      grid.className = 'me-grid';
      const card = (id, name, img) => {
        const b = document.createElement('button');
        b.className = 'me-card' + ((cur.style || '') === id ? ' on' : '');
        // the card picture is one row of the style's strip of thumbnails
        b.innerHTML = `${img ? `<div class="me-thumb" style="background-image:url('${img.src}');background-size:100% ${img.n * 100}%;background-position:0 ${img.n > 1 ? (img.row / (img.n - 1)) * 100 : 0}%"></div>` : '<div class="me-none"><span>No hair</span></div>'}<span>${name}</span>`;
        b.onclick = () => {
          const target = hair.styles.find((x) => x.id === id);
          prefs.mqHair = id ? { style: id, colour: closestHairColour(target, cur.colour) } : {};
          again();
        };
        grid.appendChild(b);
      };
      card('', 'No hair', '');
      for (const x of hair.styles) {
        const c = x.colours.find((k) => k.id === cur.colour) || x.colours[0];
        card(x.id, x.name, { src: `${hair.base}thumbs-${x.id}.webp`, row: c.row, n: x.colours.length });
      }
      if (st) {
        const h = document.createElement('h4');
        h.className = 'me-sub';
        h.textContent = `${st.name} — colour`;
        s.appendChild(h);
        const colours = document.createElement('div');
        colours.className = 'me-colours';
        const sugIds = new Set(sug.map((c) => c.id));
        for (const c of st.colours) {
          const b = document.createElement('button');
          b.className = 'me-colour' + (c.id === (cur.colour || st.colours[0].id) ? ' on' : '') + (sugIds.has(c.id) ? ' sug' : '');
          b.title = sugIds.has(c.id) ? 'Goes with this outfit' : '';
          b.innerHTML = `<i style="background:${c.hex}"></i>${c.name}`;
          b.onclick = () => { prefs.mqHair = { style: st.id, colour: c.id }; again(); };
          colours.appendChild(b);
        }
        s.appendChild(colours);
      }
      s.appendChild(grid);
    } else {
      section('Hair', 'Hairstyles for this mannequin are coming soon.');
    }
  }

  const you = section('Your photo and size', loadBody()
    ? 'Your measurements are saved on this device and used for size advice.'
    : 'Add a photo to see clothes on your own body, or enter your measurements for size advice.');
  const row = document.createElement('div');
  row.className = 'me-row';
  row.appendChild(button(loadBody() ? 'Edit my measurements' : 'Add my photo and size', openBodyDialog, 'primary'));
  if (MY_PHOTO) row.appendChild(button('Delete my photo', async () => { await deletePhoto(); update(); renderItems(); renderLooks(); }, ''));
  you.appendChild(row);
}

function wear(p) {
  if (worn[p.slot]?.pid === p.id) delete worn[p.slot];
  else {
    worn[p.slot] = { pid: p.id, size: recommendSize(p, myBody()).size ?? 2 };
    if (p.slot === 'dress') { delete worn.top; delete worn.bottom; }
    if (p.slot === 'top' || p.slot === 'bottom') delete worn.dress;
    // The studio shows one upper piece with one lower piece: the piece just picked replaces what it cannot be worn with.
    if (window.FITTED && !photoView()) {
      if (p.slot === 'top') delete worn.outer;
      if (p.slot === 'outer') delete worn.top;
      if (p.slot === 'bottom' && PRODUCT[worn.outer?.pid]?.g.length === 'long') delete worn.outer;
    }
  }
  $('stage-caption').textContent = '';
  selectedSlot = p.slot;
  update();
  renderItems();
}

// ---------- Side panels ----------
const SLOT_ORDER = ['hat', 'glasses', 'jewelry', 'outer', 'top', 'dress', 'belt', 'bottom', 'bag', 'shoes'];

function renderFit() {
  const box = $('fit');
  const body = loadBody();
  if (!body) {
    box.innerHTML = '<p class="fit-summary">Your avatar is a standard size 8–10 (M). Add your height, weight and a photo to see clothes on your real body and get your size in every item.</p><button class="fit-cta">📸 Add my photo</button>';
    box.querySelector('button').onclick = openBodyDialog;
    return;
  }
  const shape = SHAPE_INFO[bodyShape(body)];
  const rows = SLOT_ORDER.filter((s) => worn[s]).map((s) => ({ s, p: PRODUCT[worn[s].pid], w: worn[s] }));
  box.innerHTML = `<p class="fit-summary">${body.height} cm${body.weight ? ` · ${body.weight} kg` : ""} · chest ${body.chest} · waist ${body.waist} · hips ${body.hips} <button id="edit-body">Edit</button></p>
    <div class="shape"><b>Body shape: ${shape.name}.</b> ${shape.tip}</div>
    <ul class="recs">${rows.map(({ s, p, w }) => {
      const rec = recommendSize(p, body);
      const shop = p.link ? ` <a class="shop" href="${p.link}" target="_blank" rel="noopener sponsored">Shop at ${p.retailer || p.brand} ↗</a>` : '';
      if (rec.shoe !== undefined) return `<li data-slot="${s}"><b>${p.name}</b>${shop}<span class="size">${rec.shoe || 'Add foot length'}</span></li>`;
      if (rec.oneSize) return `<li data-slot="${s}"><b>${p.name}</b>${shop}<span class="size">One size</span></li>`;
      const rep = fitReport(p, w.size, body);
      return `<li data-slot="${s}" class="${selectedSlot === s ? 'on' : ''}"><b>${p.name}</b>${shop}
        <div class="chips">${sizeLabels(p).map((lab, i) => `<button class="chip ${i === w.size ? 'on' : ''} ${i === rec.size ? 'rec' : ''}" data-size="${i}" title="${i === rec.size ? 'Recommended for you' : ''}">${lab}${i === rec.size ? ' ★' : ''}</button>`).join('')}</div>
        <div class="tags">${rep.zones.map((z) => `<span class="tag ${z.status}">${ZONE_LABEL[z.zone]} ${z.status}</span>`).join('')}</div>
        ${rep.note ? `<span class="note">${rep.note}</span>` : ''}</li>`;
    }).join('') || '<li class="muted">Put something on to see your size.</li>'}</ul>`;
  $('edit-body').onclick = openBodyDialog;
  box.querySelectorAll('.chip').forEach((c) => (c.onclick = (e) => {
    const s = e.target.closest('li').dataset.slot;
    worn[s].size = +e.target.dataset.size;
    selectedSlot = s;
    update();
  }));
}
const ZONE_LABEL = { chest: 'Chest', waist: 'Waist', hips: 'Hips' };

function renderWorn() {
  const ul = $('worn');
  const rows = SLOT_ORDER.filter((s) => worn[s]);
  $('total').textContent = rows.length ? money(lookPrice(worn)) : '';
  ul.innerHTML = rows.length ? '' : '<li class="muted">Nothing yet. Pick something, or press ✨ Style me.</li>';
  for (const s of rows) {
    const p = PRODUCT[worn[s].pid];
    const li = document.createElement('li');
    li.innerHTML = `<span class="dot" style="background:${p.color}"></span><span>${p.link ? `<a href="${p.link}" target="_blank" rel="noopener sponsored">${p.name}</a>` : p.name} <small class="muted">${p.brand}</small></span><span style="margin-left:auto">${money(priceOf(p))}</span><button class="x" title="Remove">✕</button>`;
    li.querySelector('.x').onclick = () => { delete worn[s]; update(); renderItems(); };
    ul.appendChild(li);
  }
}

function renderTrends() {
  const T = window.TRENDS;
  const box = $('trends');
  if (!T) { box.innerHTML = '<p class="muted">No trend data yet. Run the trend engine.</p>'; return; }
  $('trend-stamp').textContent = `${T.season}, updated ${T.generatedAt}`;
  const body = myBody();
  const tier = prefs.tier;
  box.innerHTML = `<p class="trends-summary">${T.summary}</p>` + T.trends.map((t, i) => {
    const prices = ['luxury', 'mid', 'value'].map((k) => `${TIERS[k].name} ${money(lookPrice(buildLook(t, k, body, myDept())))}`).join(' · ');
    return `<div class="trend"><div class="row1"><b>${t.name}</b><span class="mom">${t.momentum}</span><button data-i="${i}">Wear it</button></div>
      <div class="desc"><span class="dots">${(t.colors || []).map((c) => `<i title="${c.name}" style="background:${c.hex}"></i>`).join('')}</span> ${t.cities.join(', ')}. ${t.description}</div>
      <div class="prices">Get the look: ${prices}</div>
      ${tier !== 'all' && t.tierNotes?.[tier] ? `<div class="prices">💡 ${t.tierNotes[tier]}</div>` : ''}
      <details><summary>Sources</summary>${t.sources.map((s) => `<div><a href="${s.url}" target="_blank" rel="noopener">${s.title}</a></div>`).join('')}</details></div>`;
  }).join('');
  box.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = () => styleWithTrend(T.trends[+b.dataset.i])));
}

function styleWithTrend(t) {
  worn = buildLook(t, prefs.tier, myBody(), myDept());
  $('stage-caption').textContent = `✨ ${t.name}${prefs.tier !== 'all' ? ` · ${TIERS[prefs.tier].name}` : ''} · ${money(lookPrice(worn))}`;
  update();
  renderItems();
}
let styleIdx = 0;
function styleMe() {
  const ts = (window.TRENDS?.trends || []).slice().sort((a, b) => (MOMENTUM_W[b.momentum] || 1) - (MOMENTUM_W[a.momentum] || 1));
  if (!ts.length) return;
  styleWithTrend(ts[styleIdx++ % ts.length]);
}

// ---------- Saved looks ----------
function loadLooks() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } }
function saveLooks(l) { localStorage.setItem(STORE, JSON.stringify(l)); }
function renderLooks() { renderOutfits(); }

// Stage backgrounds (optional).
const BACKGROUNDS = ['#ffffff', '#f6ece8', '#dfe7ee', '#e9e2f2', '#c9b8a3', '#2b2c31', ''];
const stageBg = () => prefs.bg ?? '#ffffff'; // white unless the subscriber picks another ('' is the dark default look)
function renderBackgrounds() {
  const box = $('backgrounds');
  box.innerHTML = '';
  for (const c of BACKGROUNDS) {
    const b = document.createElement('button');
    b.className = 'swatch' + (stageBg() === c ? ' on' : '');
    b.style.background = c || 'linear-gradient(135deg, #4a4b52, #2f3035)';
    b.title = c ? c : 'Dark';
    b.onclick = () => { prefs.bg = c; savePrefs(); renderBackgrounds(); };
    box.appendChild(b);
  }
  $('stage').style.background = stageBg();
}

function renderViewToggle() {
  const box = $('view-toggle');
  box.hidden = !(MY_PHOTO && loadBody());
  const ai = !!tryOnPicture(worn);
  box.querySelectorAll('button').forEach((b) => {
    if (b.dataset.v === 'ai') {
      b.hidden = !TRYON.enabled;
      b.className = ai ? 'on' : '';
      b.disabled = TRYON.busy;
      b.onclick = startTryOn;
      return;
    }
    b.className = !ai && prefs.view === b.dataset.v ? 'on' : '';
    b.onclick = () => { TRYON.show = false; prefs.view = b.dataset.v; savePrefs(); update(); renderLooks(); renderItems(); };
  });
}

async function startTryOn() {
  const say = (t) => ($('stage-caption').textContent = t);
  if (!tryOnPieces(worn).length) return say('AI try-on needs an item with a real product photo. Put on a top, bottom, dress or jacket from a real brand.');
  TRYON.show = true;
  if (tryOnPicture(worn)) return update();
  if (!(await askTryOnConsent())) { TRYON.show = false; return; }
  const look = structuredClone(worn);
  TRYON.busy = true;
  renderViewToggle();
  try {
    await runTryOn(look, say);
    const skipped = Object.keys(look).filter((s) => !tryOnPieces(look).some((x) => x.slot === s)).length;
    say(`AI picture${TRYON.test ? ' (test mode: no real try-on)' : ''}.${skipped ? ' Shoes, accessories and items without a product photo are not in it.' : ''}`);
  } catch (e) {
    TRYON.show = false;
    say(e.message);
  } finally {
    TRYON.busy = false;
    update();
  }
}

// The pre-generated fitted picture for what is being worn on the studio mannequin, if there is one.
// A jacket or coat is shown in place of the top under it (the try-on model dresses one upper
// piece), and a long coat is shown on its own.
// Shoes and hats have no try-on picture yet: they are worn with the outfit and shown beside the mannequin.
const EXTRA_SLOTS = ['hat', 'shoes'];
function renderExtras() {
  const box = $('stage-extras');
  const shoeOnFeet = fittedPicture(worn)?.fittedShoe;
  const on = window.FITTED && !photoView() ? EXTRA_SLOTS.filter((s) => PRODUCT[worn[s]?.pid]?.image && !(s === 'shoes' && shoeOnFeet)) : [];
  box.hidden = !on.length;
  box.innerHTML = on.map((s) => { const p = PRODUCT[worn[s].pid]; return `<button class="extra" data-slot="${s}" title="Take off: ${p.name}"><img src="${p.image}" alt="${p.name}"><span>${p.name}</span></button>`; }).join('');
  box.querySelectorAll('.extra').forEach((b) => (b.onclick = () => { delete worn[b.dataset.slot]; update(); renderItems(); }));
}
// Keep what is worn to something the studio can show: pieces of this department only, one upper piece,
// and nothing under a long coat. Without this, switching Male/Female or stacking pieces left stale clothes on.
function tidyWorn() {
  if (!window.FITTED || photoView()) return;
  for (const s of Object.keys(worn)) {
    const p = PRODUCT[worn[s].pid];
    if (!p || !inDept(p, myDept()) || !['top', 'outer', 'bottom', ...EXTRA_SLOTS].includes(s)) delete worn[s];
  }
  if (worn.outer && worn.top) delete worn.top;
  if (PRODUCT[worn.outer?.pid]?.g.length === 'long') delete worn.bottom;
}
let stageLoad = 0;
function fittedPicture(look) {
  const all = window.FITTED?.[myDept()];
  if (!all || photoView()) return null;
  const body = all[prefs.body] ? prefs.body : 'regular';
  const upper = look.outer?.pid || look.top?.pid;
  const ids = PRODUCT[upper]?.g.length === 'long' ? [upper] : [upper, look.bottom?.pid].filter(Boolean);
  if (Object.keys(look).some((s) => !['top', 'outer', 'bottom', ...EXTRA_SLOTS].includes(s))) return null;
  const key = ids.sort().join('+') || 'bare';
  // Use this body type's picture; until it has been generated, show the regular body's and say so.
  for (const b of [body, 'regular']) {
    const F = all[b];
    if (F && F.keys.includes(key)) {
      // The feet area is drawn on top: the chosen shoes when they have been fitted to this body, bare feet otherwise.
      const sh = F.shoes, sid = look.shoes?.pid, fittedShoe = !!(sh && sid && sh.ids.includes(sid));
      const feet = sh ? { src: `${F.base}shoes/${fittedShoe ? sid : 'none'}.webp`, ...sh } : null;
      return { src: `${F.base}${key}.webp`, w: F.w, h: F.h, standIn: b !== body, feet, fittedShoe, hair: hairLayer(b) };
    }
  }
  return null;
}

function update() {
  tidyWorn();
  renderViewToggle();
  const pic = tryOnPicture(worn), fitted = pic ? null : fittedPicture(worn);
  if (fitted) {
    // Swap the picture only once it has loaded, so the stage never flashes empty or shows the wrong outfit.
    const mine = ++stageLoad, show = () => {
      if (mine !== stageLoad) return;
      $('figure').setAttribute('viewBox', `0 0 ${fitted.w} ${fitted.h}`);
      const feet = fitted.feet ? `<image href="${fitted.feet.src}" x="${fitted.feet.x}" y="${fitted.feet.y}" width="${fitted.feet.w}" height="${fitted.feet.h}"/>` : '';
      const hr = fitted.hair;
      // show one colour's cell of a strip (k = 1 for the hair, 0.5 for the half-size hair-behind strip)
      const at = (src, k) => {
        const t = hr.strip, cw = Math.floor(t.cw * k), ch = Math.floor(t.ch * k);
        return `<svg x="${hr.x.toFixed(1)}" y="${hr.y.toFixed(1)}" width="${hr.w.toFixed(1)}" height="${hr.h.toFixed(1)}" viewBox="0 ${t.row * ch} ${(t.pw * k).toFixed(1)} ${(t.ph * k).toFixed(1)}" preserveAspectRatio="none" overflow="hidden"><image href="${src}" width="${cw}" height="${ch * t.n}"/></svg>`;
      };
      const hair = hr ? at(hr.back, 0.5) + `<image href="${hr.head.src}" x="${hr.head.x}" y="${hr.head.y}" width="${hr.head.w}" height="${hr.head.h}"/>` + at(hr.src, 1) : '';
      $('figure').innerHTML = `<image href="${fitted.src}" x="0" y="0" width="${fitted.w}" height="${fitted.h}"/>${feet}${hair}`;
    };
    // Wait for the outfit, feet and hair pictures together.
    let waiting = 1 + !!fitted.feet + (fitted.hair ? 3 : 0);
    const ready = () => { if (--waiting <= 0) show(); };
    const pre = new Image();
    pre.onload = pre.onerror = ready;
    pre.src = fitted.src;
    if (fitted.feet) { const pf = new Image(); pf.onload = pf.onerror = ready; pf.src = fitted.feet.src; }
    if (fitted.hair) for (const src of [fitted.hair.src, fitted.hair.back, fitted.hair.head.src]) { const ph = new Image(); ph.onload = ph.onerror = ready; ph.src = src; }
    if (!$('figure').firstChild) show();
    const note = 'Shown on the medium body: this outfit has no picture for this body type yet.';
    if (fitted.standIn) $('stage-caption').textContent = note;
    else if ($('stage-caption').textContent === note) $('stage-caption').textContent = '';
  } else if (pic) {
    stageLoad++;
    $('figure').setAttribute('viewBox', '0 0 300 560');
    $('figure').innerHTML = `<image href="${pic}" x="0" y="0" width="300" height="560" preserveAspectRatio="xMidYMid meet"/>`;
  } else {
    stageLoad++;
    const { svg, B } = renderFigure(currentLook(), 'main', { photo: true });
    $('figure').setAttribute('viewBox', figureViewBox(B));
    $('figure').innerHTML = svg;
  }
  renderExtras();
  renderFit();
  renderWorn();
  $('worn-count').textContent = Object.keys(worn).length || '';
}

function downloadPNG() {
  const pic = tryOnPicture(worn);
  const ready = pic || fittedPicture(worn)?.src;
  if (ready) { const a = document.createElement('a'); a.href = ready; a.download = pic ? 'my-ai-try-on.jpg' : 'my-outfit.webp'; a.target = '_blank'; a.rel = 'noopener'; a.click(); return; }
  const { svg, B } = renderFigure(currentLook(), 'png', { photo: true });
  const vb = figureViewBox(B).split(' ').map(Number);
  const W = 800, H = Math.round((W * vb[3]) / vb[2]);
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${W}" height="${H}"><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="${prefs.bg || '#f6ece8'}"/>${svg}</svg>`;
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(img, 0, 0);
    const url = cv.toDataURL('image/png');
    if ((window.DRESSUP_CONFIG || {}).noDownloads) { // host blocks downloads: show the picture to save by hand
      $('png-img').src = url;
      $('png-dialog').showModal();
      return;
    }
    const a = document.createElement('a');
    a.download = 'my-outfit.png';
    a.href = url;
    a.click();
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(doc);
}

$('btn-style').onclick = styleMe;
$('search').oninput = () => { if (TABS[activeTab].outfits || TABS[activeTab].me) { activeTab = 0; renderTabs(); } renderItems(); };
$('btn-reset').onclick = () => { worn = {}; $('stage-caption').textContent = ''; update(); renderItems(); };
function saveCurrentLook() { const l = loadLooks(); l.unshift(structuredClone(currentLook())); saveLooks(l.slice(0, 24)); renderLooks(); }
$('btn-save').onclick = () => { if (Object.keys(worn).length) saveCurrentLook(); else $('stage-caption').textContent = 'Put something on first, then save the look.'; };
$('btn-png').onclick = downloadPNG;
$('btn-body').onclick = openBodyDialog;
initBodyUI(() => { if (MY_PHOTO) prefs.view = 'photo'; prefs.dept = null; savePrefs(); if (TABS[activeTab]?.dept && TABS[activeTab].dept !== myDept()) activeTab = 0; renderDept(); renderTabs(); update(); renderItems(); renderTrends(); renderLooks(); });

const realCount = (window.REAL_PRODUCTS || []).length;
if (realCount) $('catalog-note').textContent = PHOTO_ONLY ? `${realCount} photo products. Sample pieces are AI-generated placeholders, not real brands.` : `${realCount} real products from retailer feeds, plus demo items (made-up brands).`;
renderTiers();
renderDept();
renderBodies();
renderTabs();
renderItems();
renderTrends();
renderLooks();
renderBackgrounds();
update();
// A new visitor is asked once: add a photo, or use the studio mannequins.
loadPhoto().then((p) => { if (p) { update(); renderLooks(); renderItems(); } if (!profileComplete() && !usesMannequins()) openBodyDialog(); });
initTryOn().then(() => renderViewToggle());
