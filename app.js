const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const STORE = 'dressup.looks.v1';

const DEFAULT = () => ({ figure: 'woman', skin: SKINS[1], worn: {} });
let state = DEFAULT();
let activeTab = 0;
let colorSlot = 'hair';

function render(look, uid = '', opts = {}) {
  const hair = look.worn.hair;
  const back = hair && byId[hair.id].back ? byId[hair.id].back(hair.color) : '';
  const clothes = LAYERS.map((slot) => { const w = look.worn[slot]; return w ? byId[w.id].draw(w.color) : ''; }).join('');
  const fit = MANNEQUIN_FIT[look.figure];
  const step = opts.step || (uid === 'main' || uid === 'png' ? 5 : 15);
  let svg = fit
    ? warpToFigure(back, fit, uid + 'b', step) + body(look.skin, true, look.figure) + warpToFigure(clothes, fit, uid + 'c', step)
    : back + body(look.skin, !look.worn.dress, look.figure) + clothes;
  if (opts.morph) {
    // Body widens with the measurements; the head only follows height. Split at the neck.
    const m = opts.morph, NECK = 135;
    svg = `<g ${morphAttr({ sx: 1, sy: m.sy })}><clipPath id="hd${uid}"><rect x="-200" y="-300" width="700" height="${300 + NECK}"/></clipPath><g clip-path="url(#hd${uid})">${svg}</g></g>`
      + `<g ${morphAttr(m)}><clipPath id="bd${uid}"><rect x="-200" y="${NECK}" width="700" height="700"/></clipPath><g clip-path="url(#bd${uid})">${svg}</g></g>`;
  }
  if (opts.overlay) svg += opts.overlay;
  if (uid) svg = svg.replace(/id="stripeclip"|url\(#stripeclip\)/g, (m) => m.replace('stripeclip', 'stripeclip' + uid)); // unique clip ids per <svg>
  return svg;
}

function wear(item) {
  const cur = state.worn[item.slot];
  if (cur && cur.id === item.id) {
    delete state.worn[item.slot];
  } else {
    state.worn[item.slot] = { id: item.id, color: cur ? cur.color : item.color };
    if (cur && byId[cur.id].color === cur.color) state.worn[item.slot].color = item.color; // keep custom colors only
    if (item.slot === 'dress') { delete state.worn.top; delete state.worn.bottom; }
    if (item.slot === 'top' || item.slot === 'bottom') delete state.worn.dress;
  }
  colorSlot = item.slot;
  update();
}

function setColor(c) {
  if (colorSlot === 'skin') state.skin = c;
  else if (state.worn[colorSlot]) state.worn[colorSlot].color = c;
  update();
}

function randomize() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const ofSlot = (s) => ITEMS.filter((i) => i.slot === s);
  const color = (i) => (Math.random() < 0.5 ? i.color : pick(PALETTE));
  const worn = {};
  const put = (s) => { const i = pick(ofSlot(s)); worn[s] = { id: i.id, color: color(i) }; };
  const hairColors = ['#1f1a1c', '#2e1d16', '#4a3226', '#6b4630', '#c98a4b', '#e2b96f', '#b5523b', '#ff6b9a', '#8fb3e0'];
  const h = pick(ofSlot('hair')); worn.hair = { id: h.id, color: pick(hairColors) };
  if (Math.random() < 0.3) put('dress'); else { put('top'); put('bottom'); }
  put('shoes');
  for (const [s, p] of [['outer', 0.35], ['hat', 0.3], ['glasses', 0.3], ['necklace', 0.4], ['bag', 0.35]]) if (Math.random() < p) put(s);
  state = { figure: state.figure, skin: state.skin, worn };
  update();
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);

// Product-style picture of one item (no body), for the wardrobe cards.
function itemArt(item, color, uid) {
  const art = (item.back ? item.back(color) : '') + item.draw(color);
  return art.replace(/id="stripeclip"|url\(#stripeclip\)/g, (m) => m.replace('stripeclip', 'stripeclip' + uid));
}

const CATS = [
  { label: 'Outerwear', icon: '🧥', slots: ['outer'] }, { label: 'Tops', icon: '👚', slots: ['top'] },
  { label: 'Sets', icon: '👗', slots: ['dress'] }, { label: 'Bottoms', icon: '👖', slots: ['bottom'] },
  { label: 'Shoes', icon: '👟', slots: ['shoes'] }, { label: 'Accessories', icon: '🕶', slots: ['hat', 'glasses', 'necklace', 'bag'] },
  { label: 'Hair', icon: '💇', slots: ['hair'] },
];
function renderCats() {
  const box = $('cats');
  box.innerHTML = '';
  for (const cat of CATS) {
    const d = document.createElement('details');
    d.className = 'acc';
    d.innerHTML = `<summary><span>${cat.icon} ${cat.label}</span></summary><div class="acc-body"><div class="items"></div></div>`;
    for (const item of ITEMS.filter((i) => cat.slots.includes(i.slot))) {
      const b = document.createElement('button');
      b.className = 'item';
      b.dataset.id = item.id;
      b.title = item.name;
      b.innerHTML = `<svg viewBox="${item.vb}" xmlns="http://www.w3.org/2000/svg">${itemArt(item, item.color, 't' + item.id)}</svg><span>${item.name}</span>`;
      b.onclick = () => wear(item);
      d.querySelector('.items').appendChild(b);
    }
    box.appendChild(d);
  }
}

// Ready-made outfits shown as cards at the top of the wardrobe.
const PRESETS = [
  [['top-tee', '#ffffff'], ['bot-jeans', '#2f3e66'], ['shoe-sneaker', '#ffffff'], ['acc-bag', '#8d5524']],
  [['top-sweater', '#f2e8cf'], ['bot-skirt', '#8a8492'], ['shoe-boots', '#111111'], ['acc-shades', '#1b1b1b']],
  [['dress-party', '#111111'], ['shoe-heels', '#111111'], ['acc-pearls', '#f7f3ea']],
  [['top-shirt', '#ffffff'], ['bot-wide', '#2b2b33'], ['out-blazer', '#22223b'], ['shoe-heels', '#111111']],
  [['top-crop', '#a7d8de'], ['bot-shorts', '#d9c7a3'], ['shoe-sandals', '#c68b59'], ['hat-sun', '#e9d8a6']],
  [['top-stripe', '#2f3e66'], ['bot-leggings', '#2b2b33'], ['out-denim', '#6c8ebf'], ['shoe-sneaker', '#ffffff']],
  [['dress-sun', '#ffd36e'], ['shoe-sandals', '#c68b59'], ['acc-tote', '#f1faee']],
  [['top-tank', '#f4a3b5'], ['bot-maxi', '#ff6b9a'], ['out-cardigan', '#f2e8cf'], ['shoe-heels', '#e63946']],
  [['dress-gown', '#c1121f'], ['shoe-heels', '#111111'], ['acc-necklace', '#d4af37']],
].map((p) => Object.fromEntries(p.map(([id, color]) => [byId[id].slot, { id, color }])));
function renderPresets() {
  const box = $('presets');
  box.innerHTML = '';
  PRESETS.forEach((worn, i) => {
    const b = document.createElement('button');
    b.className = 'preset';
    b.title = Object.values(worn).map((w) => byId[w.id].name).join(', ');
    const art = LAYERS.map((slot) => (worn[slot] ? itemArt(byId[worn[slot].id], worn[slot].color, 'p' + i + slot) : '')).join('');
    b.innerHTML = `<svg viewBox="50 20 200 560" xmlns="http://www.w3.org/2000/svg">${art}</svg>`;
    b.onclick = () => { state = { figure: state.figure, skin: state.skin, worn: structuredClone(worn) }; colorSlot = worn.dress ? 'dress' : 'top'; update(); };
    box.appendChild(b);
  });
}

const BACKGROUNDS = [['Dark', '#14171b'], ['Graphite', '#3a3e46'], ['Studio grey', '#c9ccd1'], ['White', '#ffffff'], ['Blush', '#f6e8ef']];
let stageBg = BACKGROUNDS[0][1];
function renderBgPick() {
  $('bg-pick').innerHTML = '';
  for (const [label, c] of BACKGROUNDS) {
    const b = document.createElement('button');
    b.className = 'swatch' + (stageBg === c ? ' on' : '');
    b.style.background = c;
    b.title = label;
    b.onclick = () => { stageBg = c; renderBgPick(); };
    $('bg-pick').appendChild(b);
  }
  $('stage').style.background = stageBg;
}

function markWorn() {
  document.querySelectorAll('.item').forEach((el) => {
    const it = byId[el.dataset.id];
    el.classList.toggle('on', state.worn[it.slot]?.id === it.id);
  });
}

function renderSwatches() {
  const cur = colorSlot === 'skin' ? state.skin : state.worn[colorSlot]?.color;
  $('color-target').textContent = state.worn[colorSlot] ? byId[state.worn[colorSlot].id].name : 'pick an item first';
  $('palette').innerHTML = '';
  for (const c of PALETTE) {
    const b = document.createElement('button');
    b.className = 'swatch' + (cur === c ? ' on' : '');
    b.style.background = c;
    b.title = c;
    b.disabled = !state.worn[colorSlot];
    b.onclick = () => setColor(c);
    $('palette').appendChild(b);
  }
  $('custom-color').value = cur || '#ffffff';
  $('custom-color').disabled = !state.worn[colorSlot];
}

function renderWorn() {
  const ul = $('worn');
  ul.innerHTML = '';
  const entries = SLOTS.filter((s) => state.worn[s.key]);
  if (!entries.length) ul.innerHTML = '<li class="muted">Nothing yet — pick something!</li>';
  for (const s of entries) {
    const w = state.worn[s.key];
    const li = document.createElement('li');
    li.className = colorSlot === s.key ? 'on' : '';
    li.innerHTML = `<span class="dot" style="background:${w.color}"></span>${byId[w.id].name}<button class="x" title="Remove">✕</button>`;
    li.onclick = () => { colorSlot = s.key; update(); };
    li.querySelector('.x').onclick = (e) => { e.stopPropagation(); delete state.worn[s.key]; update(); };
    ul.appendChild(li);
  }
}

function loadLooks() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } }
function saveLooks(l) { localStorage.setItem(STORE, JSON.stringify(l)); }

function renderLooks() {
  const looks = loadLooks();
  const box = $('looks');
  box.innerHTML = '';
  looks.forEach((look, i) => {
    const d = document.createElement('div');
    d.className = 'look';
    d.title = 'Wear this look';
    d.innerHTML = `<svg viewBox="40 0 220 590" xmlns="http://www.w3.org/2000/svg">${render(look, 'l' + i)}</svg><button class="del" title="Delete">✕</button>`;
    d.onclick = () => { state = structuredClone(look); update(); };
    d.querySelector('.del').onclick = (e) => { e.stopPropagation(); looks.splice(i, 1); saveLooks(looks); renderLooks(); };
    box.appendChild(d);
  });
}

// ---------- Size & fit ----------
let shapeToBody = true;

function stageOpts() {
  const body = loadBody();
  if (!body) return {};
  const m = shapeToBody ? morph(body) : { sx: 1, sy: 1 };
  // Show fit tags for the selected item, or the first worn item that has sizing.
  const slot = state.worn[colorSlot] && recommend(state.worn[colorSlot].id, body)?.zones?.length ? colorSlot
    : ['dress', 'top', 'bottom', 'outer'].find((s) => state.worn[s]);
  const overlay = slot ? fitOverlay(recommend(state.worn[slot].id, body), m) : '';
  return { morph: m, overlay };
}

function renderFit() {
  const box = $('fit');
  const body = loadBody();
  if (!body) {
    box.innerHTML = '<p class="fit-summary">Add your measurements to get your size in every item and see how it fits.</p><button class="fit-cta">📏 Find my size</button>';
    box.querySelector('button').onclick = openBodyDialog;
    return;
  }
  const rows = SLOTS.filter((s) => state.worn[s.key]).map((s) => ({ s, rec: recommend(state.worn[s.key].id, body) })).filter((r) => r.rec);
  box.innerHTML = `<p class="fit-summary">${body.height} cm · chest ${body.chest} · waist ${body.waist} · hips ${body.hips}${body.weight ? ` · ${body.weight} kg` : ''} <button id="edit-body">Edit</button></p>
    <p class="fit-profile">${[body.cut === 'men' ? "Men's sizing" : "Women's sizing", shapeLabel(body.shape), body.build && body.build !== 'average' ? body.build + ' build' : '', (body.pref || 'regular') + ' fit'].filter(Boolean).join(' · ')}</p>
    <label class="toggle"><input type="checkbox" id="shape" ${shapeToBody ? 'checked' : ''}/> Shape the avatar to my body</label>
    <ul class="recs">${rows.length ? rows.map(({ s, rec }) => `<li data-slot="${s.key}" class="${colorSlot === s.key ? 'on' : ''}">
      ${byId[state.worn[s.key].id].name}${rec.size ? `<span class="size">${rec.size}</span>` : ''}
      ${rec.zones?.length ? `<div class="tags">${rec.zones.map((z) => `<span class="tag ${z.status}">${ZONE_LABEL[z.zone]} ${z.status}</span>`).join('')}</div>` : ''}
      ${rec.note ? `<span class="note">${rec.note}</span>` : ''}</li>`).join('') : '<li class="muted">Put on some clothes to see your sizes.</li>'}</ul>`;
  $('edit-body').onclick = openBodyDialog;
  $('shape').onchange = (e) => { shapeToBody = e.target.checked; update(); };
  box.querySelectorAll('.recs li[data-slot]').forEach((li) => (li.onclick = () => { colorSlot = li.dataset.slot; update(); }));
}

const FIGURES = [['man', 'Male'], ['woman', 'Female']];
function renderFigurePick() {
  $('figure-pick').innerHTML = '';
  for (const [key, label] of FIGURES) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = (state.figure || 'classic') === key ? 'on' : '';
    b.onclick = () => { state.figure = key; update(); };
    $('figure-pick').appendChild(b);
  }
}

function update() {
  renderFigurePick();
  const opts = stageOpts();
  const sy = opts.morph?.sy || 1;
  const top = Math.min(0, Math.floor(FOOT_Y - FOOT_Y * sy - 10));
  $('figure').setAttribute('viewBox', `0 ${top} 300 ${600 - top}`);
  $('figure').innerHTML = render(state, 'main', opts);
  renderFit();
  markWorn();
  renderSwatches();
  renderWorn();
  $('worn-count').textContent = Object.keys(state.worn).length || '';
}

function downloadPNG() {
  const m = stageOpts().morph;
  const top = Math.min(0, Math.floor(FOOT_Y - FOOT_Y * (m?.sy || 1) - 10));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} 300 ${600 - top}" width="600" height="${Math.round((600 - top) * 2)}">
    <rect y="${top}" width="300" height="${600 - top}" fill="${stageBg}"/>${render(state, 'png', { morph: m })}</svg>`;
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = 600; cv.height = Math.round((600 - top) * 2);
    cv.getContext('2d').drawImage(img, 0, 0);
    const a = document.createElement('a');
    a.download = 'my-outfit.png';
    a.href = cv.toDataURL('image/png');
    a.click();
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

$('btn-random').onclick = randomize;
$('btn-reset').onclick = () => { state = { figure: state.figure, skin: state.skin, worn: {} }; colorSlot = 'hair'; update(); };
$('btn-save').onclick = () => { const l = loadLooks(); l.unshift(structuredClone(state)); saveLooks(l.slice(0, 24)); renderLooks(); };
$('btn-png').onclick = downloadPNG;
$('btn-body').onclick = openBodyDialog;
initBodyUI(update);
$('custom-color').oninput = (e) => setColor(e.target.value);

renderCats();
renderPresets();
renderBgPick();
renderLooks();
update();
