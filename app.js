const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const STORE = 'dressup.looks.v1';

const DEFAULT = () => ({ skin: SKINS[1], worn: { hair: { id: 'hair-long', color: '#4a3226' } } });
let state = DEFAULT();
let activeTab = 0;
let colorSlot = 'hair';

function render(look, uid = '') {
  const parts = [];
  const hair = look.worn.hair;
  if (hair && byId[hair.id].back) parts.push(byId[hair.id].back(hair.color));
  parts.push(body(look.skin, !look.worn.dress));
  for (const slot of LAYERS) {
    const w = look.worn[slot];
    if (w) parts.push(byId[w.id].draw(w.color));
  }
  let svg = parts.join('');
  if (uid) svg = svg.replace(/stripeclip/g, 'stripeclip' + uid); // unique clip ids per <svg>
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
  state = { skin: state.skin, worn };
  update();
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);

function renderTabs() {
  $('tabs').innerHTML = '';
  TABS.forEach((t, i) => {
    const b = document.createElement('button');
    b.textContent = t.label;
    b.className = i === activeTab ? 'active' : '';
    b.onclick = () => { activeTab = i; renderTabs(); renderItems(); };
    $('tabs').appendChild(b);
  });
}

function renderItems() {
  const box = $('items');
  box.innerHTML = '';
  for (const item of ITEMS.filter((i) => TABS[activeTab].slots.includes(i.slot))) {
    const b = document.createElement('button');
    b.className = 'item';
    b.dataset.id = item.id;
    const thumb = { skin: '#f1e4da', worn: { [item.slot]: { id: item.id, color: item.color } } };
    b.innerHTML = `<svg viewBox="${item.vb}" xmlns="http://www.w3.org/2000/svg">${render(thumb, 't' + item.id)}</svg><span>${item.name}</span>`;
    b.onclick = () => wear(item);
    box.appendChild(b);
  }
  markWorn();
}

function markWorn() {
  document.querySelectorAll('.item').forEach((el) => {
    const it = byId[el.dataset.id];
    el.classList.toggle('on', state.worn[it.slot]?.id === it.id);
  });
}

function renderSwatches() {
  $('skin').innerHTML = '';
  for (const c of SKINS) {
    const b = document.createElement('button');
    b.className = 'swatch' + (state.skin === c ? ' on' : '');
    b.style.background = c;
    b.title = 'Skin tone';
    b.onclick = () => { state.skin = c; update(); };
    $('skin').appendChild(b);
  }
  const cur = colorSlot === 'skin' ? state.skin : state.worn[colorSlot]?.color;
  $('color-target').textContent = state.worn[colorSlot] ? `${SLOTS.find((s) => s.key === colorSlot).label} — ${byId[state.worn[colorSlot].id].name}` : 'pick an item';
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
  box.innerHTML = looks.length ? '' : '<p class="muted">No saved looks yet.</p>';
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

function update() {
  $('figure').innerHTML = render(state, 'main');
  markWorn();
  renderSwatches();
  renderWorn();
}

function downloadPNG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 600" width="600" height="1200">
    <defs><radialGradient id="bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f6e8ef"/><stop offset="1" stop-color="#eedbe5"/></radialGradient></defs>
    <rect width="300" height="600" fill="url(#bg)"/>${render(state, 'png')}</svg>`;
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = 600; cv.height = 1200;
    cv.getContext('2d').drawImage(img, 0, 0);
    const a = document.createElement('a');
    a.download = 'my-outfit.png';
    a.href = cv.toDataURL('image/png');
    a.click();
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

$('btn-random').onclick = randomize;
$('btn-reset').onclick = () => { state = { skin: state.skin, worn: {} }; colorSlot = 'hair'; update(); };
$('btn-save').onclick = () => { const l = loadLooks(); l.unshift(structuredClone(state)); saveLooks(l.slice(0, 24)); renderLooks(); };
$('btn-png').onclick = downloadPNG;
$('custom-color').oninput = (e) => setColor(e.target.value);

renderTabs();
renderItems();
renderLooks();
update();
