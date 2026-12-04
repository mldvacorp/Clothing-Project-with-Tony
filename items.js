// All clothing art is hand-drawn SVG on a 300x600 canvas.
// Each item: { id, slot, name, color, draw(c) -> svg string, back?(c), vb? }

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(Math.max(0, Math.min(255, amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const O = (c) => `stroke="${shade(c, -0.28)}" stroke-width="1.6" stroke-linejoin="round"`;

// Point a fraction t of the way down an arm (side -1 = left, 1 = right).
function armPt(side, t) {
  const x0 = side < 0 ? 110 : 190, x1 = side < 0 ? 90 : 210;
  return [x0 + (x1 - x0) * t, 158 + 162 * t];
}
function sleeves(c, t, w = 28) {
  let s = '';
  for (const side of [-1, 1]) {
    const [x, y] = armPt(side, t);
    const sx = side < 0 ? 113 : 187;
    s += `<line x1="${sx}" y1="157" x2="${x}" y2="${y}" stroke="${shade(c, -0.28)}" stroke-width="${w + 3}" stroke-linecap="round"/>`;
    s += `<line x1="${sx}" y1="157" x2="${x}" y2="${y}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return s;
}
function cuffs(c, t, w = 28) {
  let s = '';
  for (const side of [-1, 1]) {
    const [x, y] = armPt(side, t);
    s += `<line x1="${x - w / 2}" y1="${y - 6}" x2="${x + w / 2}" y2="${y - 6}" stroke="${shade(c, -0.18)}" stroke-width="2"/>`;
  }
  return s;
}

// Store-style mannequin (woman or man): smooth, faceless, shaded. Uses the same joints
// as the cartoon figure, so every clothing item fits it unchanged.
function mannequin(c, man) {
  const d = shade(c, -0.26), l = shade(c, 0.3), e = shade(c, -0.14);
  const aw = man ? 24 : 20, lw = man ? 30 : 26;
  const limb = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${d}" stroke-width="${w + 2.5}"/>
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>
    <line x1="${x1 - 2}" y1="${y1 + 8}" x2="${x2 - 2}" y2="${y2 - 8}" stroke="${l}" stroke-width="${w * 0.28}" opacity=".55"/>`;
  const torso = man
    ? 'M104,153 Q150,140 196,153 Q188,205 184,262 Q187,290 189,312 Q187,334 168,338 L150,326 L132,338 Q113,334 111,312 Q113,290 116,262 Q112,205 104,153 Z'
    : 'M108,153 Q150,142 192,153 Q190,205 179,256 Q187,284 193,312 Q191,334 168,338 L150,326 L132,338 Q109,334 107,312 Q113,284 121,256 Q110,205 108,153 Z';
  const chest = man
    ? 'M121,200 Q136,211 149,203 M151,203 Q164,211 179,200'
    : 'M127,203 Q138,217 148,205 M152,205 Q162,217 173,203';
  return `
  <defs><linearGradient id="mqg" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="${e}"/><stop offset=".3" stop-color="${l}"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.2)}"/>
  </linearGradient></defs>
  <ellipse cx="150" cy="567" rx="74" ry="9" fill="#b9aeb6"/><ellipse cx="150" cy="565" rx="74" ry="9" fill="#ddd5da"/>
  <g stroke-linecap="round">
    ${limb(110, 158, 90, 320, aw)}${limb(190, 158, 210, 320, aw)}
    ${limb(132, 300, 128, 545, lw)}${limb(168, 300, 172, 545, lw)}
  </g>
  <ellipse cx="89" cy="327" rx="${aw / 2}" ry="14" fill="${c}" stroke="${d}" stroke-width="1.3"/>
  <ellipse cx="211" cy="327" rx="${aw / 2}" ry="14" fill="${c}" stroke="${d}" stroke-width="1.3"/>
  <ellipse cx="124" cy="552" rx="${man ? 21 : 19}" ry="9" fill="${c}" stroke="${d}" stroke-width="1.3"/>
  <ellipse cx="176" cy="552" rx="${man ? 21 : 19}" ry="9" fill="${c}" stroke="${d}" stroke-width="1.3"/>
  <path d="${torso}" fill="url(#mqg)" stroke="${d}" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="${chest}" stroke="${d}" stroke-width="1.6" fill="none" opacity=".3" stroke-linecap="round"/>
  <path d="M${man ? 117 : 121},258 Q150,264 ${man ? 183 : 179},258" stroke="${d}" stroke-width="1.2" fill="none" opacity=".35"/>
  
  <rect x="${man ? 137 : 140}" y="108" width="${man ? 26 : 20}" height="46" rx="7" fill="url(#mqg)" stroke="${d}" stroke-width="1.3"/>
  <path d="M${man ? 119 : 120},${man ? 76 : 78} Q${man ? 118 : 120},40 150,40 Q${man ? 182 : 180},40 ${man ? 181 : 180},${man ? 76 : 78} Q${man ? 180 : 178},${man ? 112 : 108} 150,${man ? 122 : 120} Q${man ? 120 : 122},${man ? 112 : 108} ${man ? 119 : 120},${man ? 76 : 78} Z" fill="url(#mqg)" stroke="${d}" stroke-width="1.4"/>
  <path d="M150,76 L147,95 Q150,98 153,95" stroke="${d}" stroke-width="1.3" fill="none" opacity=".4" stroke-linecap="round"/>
  <path d="M131,80 Q138,76 144,80 M156,80 Q162,76 169,80" stroke="${d}" stroke-width="1.4" fill="none" opacity=".28" stroke-linecap="round"/>
  <path d="M143,106 Q150,109 157,106" stroke="${d}" stroke-width="1.3" fill="none" opacity=".3" stroke-linecap="round"/>`;
}

function body(skin, baseTop = true, figure = 'classic') {
  if (figure === 'woman' || figure === 'man') return mannequin(skin, figure === 'man');
  const d = shade(skin, -0.22);
  return `
  <ellipse cx="150" cy="565" rx="80" ry="10" fill="rgba(80,40,60,.12)"/>
  <g stroke-linecap="round">
    <line x1="110" y1="158" x2="90" y2="320" stroke="${d}" stroke-width="24"/>
    <line x1="190" y1="158" x2="210" y2="320" stroke="${d}" stroke-width="24"/>
    <line x1="110" y1="158" x2="90" y2="320" stroke="${skin}" stroke-width="21"/>
    <line x1="190" y1="158" x2="210" y2="320" stroke="${skin}" stroke-width="21"/>
    <line x1="132" y1="300" x2="128" y2="545" stroke="${d}" stroke-width="31"/>
    <line x1="168" y1="300" x2="172" y2="545" stroke="${d}" stroke-width="31"/>
    <line x1="132" y1="300" x2="128" y2="545" stroke="${skin}" stroke-width="28"/>
    <line x1="168" y1="300" x2="172" y2="545" stroke="${skin}" stroke-width="28"/>
  </g>
  <circle cx="89" cy="326" r="12" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <circle cx="211" cy="326" r="12" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="124" cy="552" rx="19" ry="9" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="176" cy="552" rx="19" ry="9" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <path d="M108,150 Q150,140 192,150 L182,260 Q186,285 190,310 L110,310 Q114,285 118,260 Z" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <!-- base layer so the figure is never bare -->
  ${baseTop ? '<path d="M120,156 L134,153 Q150,170 166,153 L180,156 L182,258 L118,258 Z" fill="#efe9e4" stroke="#d8d0c9" stroke-width="1.2"/>' : ''}
  <path d="M118,256 L182,256 L189,312 L190,340 L154,340 L150,322 L146,340 L110,340 L111,312 Z" fill="#efe9e4" stroke="#d8d0c9" stroke-width="1.2"/>
  <rect x="140" y="110" width="20" height="44" rx="6" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="116" cy="88" rx="6" ry="9" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="184" cy="88" rx="6" ry="9" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="150" cy="82" rx="34" ry="40" fill="${skin}" stroke="${d}" stroke-width="1.5"/>
  <ellipse cx="137" cy="88" rx="4" ry="5.5" fill="#2b2530"/>
  <ellipse cx="163" cy="88" rx="4" ry="5.5" fill="#2b2530"/>
  <circle cx="138.5" cy="86" r="1.4" fill="#fff"/><circle cx="164.5" cy="86" r="1.4" fill="#fff"/>
  <path d="M130,77 Q137,73 143,76 M157,76 Q163,73 170,77" stroke="${shade(skin, -0.55)}" stroke-width="2" fill="none" stroke-linecap="round"/>
  <circle cx="128" cy="100" r="6" fill="#ff8fa3" opacity=".25"/><circle cx="172" cy="100" r="6" fill="#ff8fa3" opacity=".25"/>
  <path d="M141,104 Q150,112 159,104" stroke="#b24a5a" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
}

const VB = {
  hair: '85 0 130 150', top: '68 135 164 200', bottom: '78 245 144 310', dress: '60 135 180 410',
  outer: '62 135 176 310', shoes: '95 455 110 110', head: '70 0 160 140', neck: '110 120 80 80', bag: '70 140 160 200',
};

const ITEMS = [
  // ---------- Hair ----------
  { id: 'hair-long', slot: 'hair', name: 'Long', color: '#4a3226', vb: VB.hair,
    back: (c) => `<path d="M112,80 Q108,38 150,36 Q192,38 188,80 L198,228 Q150,246 102,228 Z" fill="${shade(c, -0.12)}" ${O(c)}/>`,
    draw: (c) => `<path d="M113,96 Q106,36 150,36 Q194,36 187,96 Q184,66 166,58 Q148,72 124,66 Q116,76 113,96 Z" fill="${c}" ${O(c)}/>` },
  { id: 'hair-bob', slot: 'hair', name: 'Bob', color: '#1f1a1c', vb: VB.hair,
    back: (c) => `<path d="M108,74 Q108,34 150,34 Q192,34 192,74 L194,128 Q150,140 106,128 Z" fill="${shade(c, -0.1)}" ${O(c)}/>`,
    draw: (c) => `<path d="M110,100 Q104,34 150,34 Q196,34 190,100 L186,70 Q150,60 114,70 Z" fill="${c}" ${O(c)}/>` },
  { id: 'hair-short', slot: 'hair', name: 'Short', color: '#6b4630', vb: VB.hair,
    draw: (c) => `<path d="M113,88 Q108,32 150,32 Q192,32 187,88 Q186,62 170,57 Q150,66 130,57 Q115,62 113,88 Z" fill="${c}" ${O(c)}/>` },
  { id: 'hair-bun', slot: 'hair', name: 'Top bun', color: '#c98a4b', vb: VB.hair,
    draw: (c) => `<circle cx="150" cy="26" r="19" fill="${c}" ${O(c)}/><path d="M114,86 Q110,40 150,40 Q190,40 186,86 Q182,58 150,54 Q118,58 114,86 Z" fill="${c}" ${O(c)}/>` },
  { id: 'hair-pony', slot: 'hair', name: 'Ponytail', color: '#e2b96f', vb: '85 0 150 260',
    back: (c) => `<path d="M178,52 Q222,70 214,150 Q210,200 196,236 Q200,180 192,130 Q186,90 170,66 Z" fill="${shade(c, -0.1)}" ${O(c)}/>`,
    draw: (c) => `<path d="M114,88 Q110,38 150,38 Q190,38 186,88 Q182,58 150,52 Q118,58 114,88 Z" fill="${c}" ${O(c)}/><circle cx="182" cy="58" r="6" fill="#d9577b"/>` },
  { id: 'hair-curly', slot: 'hair', name: 'Curly', color: '#2e1d16', vb: '75 0 150 170',
    back: (c) => [[112,60],[106,90],[110,122],[122,146],[188,60],[194,90],[190,122],[178,146],[150,40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="22" fill="${shade(c, -0.1)}" ${O(c)}/>`).join(''),
    draw: (c) => [[122,52],[140,42],[160,42],[178,52],[116,72],[184,72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${c}" ${O(c)}/>`).join('') },

  // ---------- Tops ----------
  { id: 'top-tee', slot: 'top', name: 'T-shirt', color: '#ffffff', vb: VB.top,
    draw: (c) => sleeves(c, 0.33) + `<path d="M110,150 L136,146 Q150,160 164,146 L190,150 L184,215 L185,292 L115,292 L116,215 Z" fill="${c}" ${O(c)}/>` },
  { id: 'top-tank', slot: 'top', name: 'Tank top', color: '#f4a3b5', vb: VB.top,
    draw: (c) => `<path d="M118,152 L132,149 Q150,172 168,149 L182,152 L185,292 L115,292 Z" fill="${c}" ${O(c)}/>` },
  { id: 'top-crop', slot: 'top', name: 'Crop top', color: '#a7d8de', vb: VB.top,
    draw: (c) => sleeves(c, 0.22) + `<path d="M110,150 L136,146 Q150,160 164,146 L190,150 L184,232 Q150,238 116,232 Z" fill="${c}" ${O(c)}/>` },
  { id: 'top-sweater', slot: 'top', name: 'Sweater', color: '#c8b6e2', vb: VB.top,
    draw: (c) => sleeves(c, 0.93, 30) + cuffs(c, 0.93, 30) + `<path d="M108,150 L138,146 Q150,156 162,146 L192,150 L186,215 L188,302 L112,302 L114,215 Z" fill="${c}" ${O(c)}/>
      <path d="M113,292 L187,292" stroke="${shade(c, -0.18)}" stroke-width="2"/><path d="M138,147 Q150,160 162,147" stroke="${shade(c, -0.2)}" stroke-width="4" fill="none"/>` },
  { id: 'top-shirt', slot: 'top', name: 'Button shirt', color: '#8fb3e0', vb: VB.top,
    draw: (c) => sleeves(c, 0.9, 27) + cuffs(c, 0.9, 27) + `<path d="M110,150 L138,146 L150,170 L162,146 L190,150 L184,215 L185,296 L115,296 L116,215 Z" fill="${c}" ${O(c)}/>
      <path d="M138,144 L150,170 L132,166 Z M162,144 L150,170 L168,166 Z" fill="${shade(c, 0.35)}" ${O(c)}/>
      <line x1="150" y1="170" x2="150" y2="296" stroke="${shade(c, -0.2)}" stroke-width="1.5"/>
      ${[190, 215, 240, 265].map((y) => `<circle cx="150" cy="${y}" r="2.4" fill="#fff" stroke="${shade(c, -0.3)}"/>`).join('')}` },
  { id: 'top-stripe', slot: 'top', name: 'Striped tee', color: '#2f3e66', vb: VB.top,
    draw: (c) => sleeves(c, 0.33) + `<clipPath id="stripeclip"><path d="M110,150 L136,146 Q150,160 164,146 L190,150 L184,215 L185,292 L115,292 L116,215 Z"/></clipPath>
      <path d="M110,150 L136,146 Q150,160 164,146 L190,150 L184,215 L185,292 L115,292 L116,215 Z" fill="#fff"/>
      <g clip-path="url(#stripeclip)">${[160, 180, 200, 220, 240, 260, 280].map((y) => `<rect x="100" y="${y}" width="100" height="9" fill="${c}"/>`).join('')}</g>
      <path d="M110,150 L136,146 Q150,160 164,146 L190,150 L184,215 L185,292 L115,292 L116,215 Z" fill="none" ${O(c)}/>` },

  // ---------- Bottoms ----------
  { id: 'bot-jeans', slot: 'bottom', name: 'Jeans', color: '#4a6fa5', vb: VB.bottom,
    draw: (c) => `<path d="M118,258 L182,258 L190,312 L189,540 L155,540 L150,330 L145,540 L111,540 L110,312 Z" fill="${c}" ${O(c)}/>
      <rect x="117" y="258" width="66" height="10" fill="${shade(c, -0.15)}"/><path d="M150,268 L150,322" stroke="${shade(c, -0.3)}" stroke-width="1.5"/>
      <path d="M120,280 Q130,290 140,280 M160,280 Q170,290 180,280" stroke="#e0b25a" stroke-width="1.2" fill="none"/>` },
  { id: 'bot-shorts', slot: 'bottom', name: 'Shorts', color: '#d9c7a3', vb: VB.bottom,
    draw: (c) => `<path d="M118,258 L182,258 L191,312 L192,372 L154,372 L150,330 L146,372 L108,372 L109,312 Z" fill="${c}" ${O(c)}/><rect x="117" y="258" width="66" height="9" fill="${shade(c, -0.15)}"/>` },
  { id: 'bot-skirt', slot: 'bottom', name: 'Mini skirt', color: '#e5566f', vb: VB.bottom,
    draw: (c) => `<path d="M118,256 L182,256 L208,395 Q150,408 92,395 Z" fill="${c}" ${O(c)}/>
      <path d="M134,262 L124,400 M150,262 L150,404 M166,262 L176,400" stroke="${shade(c, -0.18)}" stroke-width="1.5"/>` },
  { id: 'bot-maxi', slot: 'bottom', name: 'Maxi skirt', color: '#7aa874', vb: VB.bottom,
    draw: (c) => `<path d="M118,256 L182,256 L215,520 Q150,535 85,520 Z" fill="${c}" ${O(c)}/>
      <path d="M136,262 L118,526 M164,262 L182,526" stroke="${shade(c, -0.15)}" stroke-width="1.5"/>` },
  { id: 'bot-leggings', slot: 'bottom', name: 'Leggings', color: '#2b2b33', vb: VB.bottom,
    draw: (c) => `<path d="M118,258 L182,258 L188,312 L186,545 L158,545 L151,330 L149,330 L142,545 L114,545 L112,312 Z" fill="${c}" ${O(c)}/>` },
  { id: 'bot-wide', slot: 'bottom', name: 'Wide pants', color: '#b08968', vb: VB.bottom,
    draw: (c) => `<path d="M118,258 L182,258 L194,312 L204,545 L156,545 L150,330 L144,545 L96,545 L106,312 Z" fill="${c}" ${O(c)}/>
      <rect x="117" y="258" width="66" height="10" fill="${shade(c, -0.15)}"/><path d="M128,272 L122,545 M172,272 L178,545" stroke="${shade(c, -0.12)}" stroke-width="1.5"/>` },

  // ---------- Dresses ----------
  { id: 'dress-sun', slot: 'dress', name: 'Sundress', color: '#ffd36e', vb: VB.dress,
    draw: (c) => `<path d="M128,150 L132,175 M172,150 L168,175" stroke="${c}" stroke-width="4"/>
      <path d="M120,172 Q150,184 180,172 L182,258 L212,420 Q150,436 88,420 L118,258 Z" fill="${c}" ${O(c)}/>
      ${[[120,300],[160,330],[140,380],[185,390],[110,400],[175,280],[132,268]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" opacity=".85"/>`).join('')}` },
  { id: 'dress-party', slot: 'dress', name: 'Party dress', color: '#9b5de5', vb: VB.dress,
    draw: (c) => sleeves(c, 0.15, 26) + `<path d="M110,150 L136,146 Q150,166 164,146 L190,150 L182,258 L202,380 Q150,392 98,380 L118,258 Z" fill="${c}" ${O(c)}/>
      <rect x="118" y="252" width="64" height="10" rx="3" fill="${shade(c, -0.25)}"/>` },
  { id: 'dress-gown', slot: 'dress', name: 'Gown', color: '#c1121f', vb: VB.dress,
    draw: (c) => `<path d="M118,160 Q134,150 150,166 Q166,150 182,160 L182,258 L232,540 Q150,558 68,540 L118,258 Z" fill="${c}" ${O(c)}/>
      <path d="M140,270 Q120,400 100,540 M160,270 Q180,400 200,540" stroke="${shade(c, -0.2)}" stroke-width="1.5" fill="none"/>` },
  { id: 'dress-shirt', slot: 'dress', name: 'Shirt dress', color: '#5e8c6a', vb: VB.dress,
    draw: (c) => sleeves(c, 0.5, 27) + `<path d="M110,150 L138,146 L150,168 L162,146 L190,150 L184,258 L196,420 L104,420 L116,258 Z" fill="${c}" ${O(c)}/>
      <path d="M138,144 L150,168 L132,164 Z M162,144 L150,168 L168,164 Z" fill="${shade(c, 0.3)}" ${O(c)}/>
      <rect x="116" y="252" width="68" height="8" fill="${shade(c, -0.3)}"/><line x1="150" y1="168" x2="150" y2="420" stroke="${shade(c, -0.2)}" stroke-width="1.5"/>` },

  // ---------- Outerwear ----------
  { id: 'out-denim', slot: 'outer', name: 'Denim jacket', color: '#6c8ebf', vb: VB.outer,
    draw: (c) => sleeves(c, 0.92, 32) + cuffs(c, 0.92, 32) + `<path d="M104,148 L138,146 L146,306 L110,306 Z" fill="${c}" ${O(c)}/><path d="M196,148 L162,146 L154,306 L190,306 Z" fill="${c}" ${O(c)}/>
      <path d="M138,144 L144,186 L124,160 Z M162,144 L156,186 L176,160 Z" fill="${shade(c, -0.12)}" ${O(c)}/>
      <rect x="117" y="200" width="20" height="16" rx="2" fill="none" stroke="#e0b25a"/><rect x="163" y="200" width="20" height="16" rx="2" fill="none" stroke="#e0b25a"/>` },
  { id: 'out-coat', slot: 'outer', name: 'Long coat', color: '#c9a27e', vb: VB.outer,
    draw: (c) => sleeves(c, 0.93, 33) + `<path d="M104,148 L138,146 L148,430 L98,430 L108,300 Z" fill="${c}" ${O(c)}/><path d="M196,148 L162,146 L152,430 L202,430 L192,300 Z" fill="${c}" ${O(c)}/>
      <path d="M138,144 L146,200 L120,164 Z M162,144 L154,200 L180,164 Z" fill="${shade(c, -0.15)}" ${O(c)}/>
      <rect x="112" y="256" width="76" height="9" fill="${shade(c, -0.25)}"/>` },
  { id: 'out-cardigan', slot: 'outer', name: 'Cardigan', color: '#f2e8cf', vb: VB.outer,
    draw: (c) => sleeves(c, 0.9, 30) + cuffs(c, 0.9, 30) + `<path d="M106,148 L136,146 L146,308 L112,308 Z" fill="${c}" ${O(c)}/><path d="M194,148 L164,146 L154,308 L188,308 Z" fill="${c}" ${O(c)}/>
      ${[200, 230, 260, 290].map((y) => `<circle cx="143" cy="${y}" r="2.6" fill="${shade(c, -0.35)}"/>`).join('')}` },
  { id: 'out-blazer', slot: 'outer', name: 'Blazer', color: '#22223b', vb: VB.outer,
    draw: (c) => sleeves(c, 0.9, 31) + `<path d="M104,148 L138,146 L148,320 L108,320 Z" fill="${c}" ${O(c)}/><path d="M196,148 L162,146 L152,320 L192,320 Z" fill="${c}" ${O(c)}/>
      <path d="M138,144 L148,240 L122,170 Z M162,144 L152,240 L178,170 Z" fill="${shade(c, 0.12)}" ${O(c)}/><circle cx="146" cy="270" r="3" fill="#d4af37"/>` },

  // ---------- Shoes ----------
  { id: 'shoe-sneaker', slot: 'shoes', name: 'Sneakers', color: '#ffffff', vb: VB.shoes,
    draw: (c) => [118, 182].map((x) => `<path d="M${x - 22},556 Q${x - 22},536 ${x - 6},536 L${x + 6},538 Q${x + 22},544 ${x + 22},556 Z" fill="${c}" ${O(c)}/>
      <rect x="${x - 23}" y="553" width="46" height="7" rx="3" fill="#ddd" stroke="#bbb"/>`).join('') },
  { id: 'shoe-boots', slot: 'shoes', name: 'Boots', color: '#5a3a29', vb: VB.shoes,
    draw: (c) => [[127, -1], [173, 1]].map(([x, s]) => `<path d="M${x - 16},470 L${x + 16},470 L${x + 16},540 Q${x + 16 + s * 10},542 ${x + s * 22},556 L${x - s * 18},560 L${x - 16},540 Z" fill="${c}" ${O(c)}/>
      <rect x="${x - 18}" y="556" width="36" height="5" fill="${shade(c, -0.4)}"/>`).join('') },
  { id: 'shoe-heels', slot: 'shoes', name: 'Heels', color: '#111111', vb: VB.shoes,
    draw: (c) => [[124, -1], [176, 1]].map(([x, s]) => `<path d="M${x - 18},552 Q${x},538 ${x + 18},552 L${x + 16},558 L${x - 16},558 Z" fill="${c}" ${O(c)}/>
      <rect x="${x - s * 14 - 2}" y="556" width="4" height="12" fill="${c}"/>`).join('') },
  { id: 'shoe-sandals', slot: 'shoes', name: 'Sandals', color: '#c68b59', vb: VB.shoes,
    draw: (c) => [124, 176].map((x) => `<rect x="${x - 20}" y="557" width="40" height="5" rx="2" fill="${c}" ${O(c)}/>
      <path d="M${x - 14},556 L${x},546 L${x + 14},556 M${x - 12},548 L${x + 12},548" stroke="${c}" stroke-width="3" fill="none"/>`).join('') },

  // ---------- Hats ----------
  { id: 'hat-beanie', slot: 'hat', name: 'Beanie', color: '#e76f51', vb: VB.head,
    draw: (c) => `<circle cx="150" cy="20" r="10" fill="${shade(c, 0.3)}" ${O(c)}/><path d="M113,72 Q114,26 150,26 Q186,26 187,72 Z" fill="${c}" ${O(c)}/>
      <rect x="110" y="62" width="80" height="16" rx="7" fill="${shade(c, -0.15)}" ${O(c)}/>` },
  { id: 'hat-cap', slot: 'hat', name: 'Cap', color: '#264653', vb: VB.head,
    draw: (c) => `<path d="M114,66 Q116,30 150,30 Q184,30 186,66 Z" fill="${c}" ${O(c)}/><path d="M150,66 Q190,58 216,70 Q190,76 150,72 Z" fill="${shade(c, -0.15)}" ${O(c)}/>
      <circle cx="150" cy="31" r="3" fill="${shade(c, -0.3)}"/>` },
  { id: 'hat-sun', slot: 'hat', name: 'Sun hat', color: '#e9d8a6', vb: VB.head,
    draw: (c) => `<ellipse cx="150" cy="58" rx="74" ry="15" fill="${c}" ${O(c)}/><path d="M118,58 Q118,20 150,20 Q182,20 182,58 Z" fill="${c}" ${O(c)}/>
      <path d="M118,50 Q150,56 182,50 L182,58 Q150,64 118,58 Z" fill="#d9577b"/>` },
  { id: 'hat-bow', slot: 'hat', name: 'Hair bow', color: '#ff6b9a', vb: VB.head,
    draw: (c) => `<path d="M168,44 L148,30 L150,58 Z M168,44 L190,32 L186,58 Z" fill="${c}" ${O(c)}/><circle cx="168" cy="44" r="6" fill="${shade(c, -0.15)}" ${O(c)}/>` },

  // ---------- Accessories ----------
  { id: 'acc-glasses', slot: 'glasses', name: 'Glasses', color: '#3d2c2e', vb: VB.head,
    draw: (c) => `<g fill="rgba(255,255,255,.25)" stroke="${c}" stroke-width="2.6"><circle cx="136" cy="88" r="11"/><circle cx="164" cy="88" r="11"/></g>
      <path d="M147,87 Q150,84 153,87 M125,86 L117,84 M175,86 L183,84" stroke="${c}" stroke-width="2.4" fill="none"/>` },
  { id: 'acc-shades', slot: 'glasses', name: 'Sunglasses', color: '#1b1b1b', vb: VB.head,
    draw: (c) => `<path d="M122,82 L148,82 L146,96 Q136,100 126,96 Z M152,82 L178,82 L174,96 Q164,100 154,96 Z" fill="${c}" stroke="${c}" stroke-width="2"/>
      <path d="M148,84 L152,84 M122,82 L116,84 M178,82 L184,84" stroke="${c}" stroke-width="2.4"/>
      <path d="M128,86 L134,86" stroke="rgba(255,255,255,.5)" stroke-width="2"/>` },
  { id: 'acc-necklace', slot: 'necklace', name: 'Pendant', color: '#d4af37', vb: VB.neck,
    draw: (c) => `<path d="M138,148 Q150,176 162,148" stroke="${c}" stroke-width="1.8" fill="none"/><path d="M150,168 L156,176 L150,184 L144,176 Z" fill="${c}" ${O(c)}/>` },
  { id: 'acc-pearls', slot: 'necklace', name: 'Pearls', color: '#f7f3ea', vb: VB.neck,
    draw: (c) => Array.from({ length: 11 }, (_, i) => { const t = i / 10; const x = 136 + 28 * t; const y = 150 + 22 * 4 * t * (1 - t); return `<circle cx="${x}" cy="${y}" r="3" fill="${c}" ${O(c)}/>`; }).join('') },
  { id: 'acc-scarf', slot: 'necklace', name: 'Scarf', color: '#e63946', vb: VB.neck,
    draw: (c) => `<path d="M132,142 Q150,160 168,142 L172,158 Q150,176 128,158 Z" fill="${c}" ${O(c)}/><path d="M156,160 L168,160 L170,214 L158,214 Z" fill="${shade(c, -0.1)}" ${O(c)}/>` },
  { id: 'acc-bag', slot: 'bag', name: 'Crossbody', color: '#8d5524', vb: VB.bag,
    draw: (c) => `<line x1="184" y1="152" x2="126" y2="286" stroke="${shade(c, -0.2)}" stroke-width="3"/>
      <rect x="98" y="280" width="46" height="36" rx="7" fill="${c}" ${O(c)}/><path d="M98,292 Q121,302 144,292" stroke="${shade(c, -0.3)}" fill="none"/><circle cx="121" cy="298" r="2.5" fill="#d4af37"/>` },
  { id: 'acc-tote', slot: 'bag', name: 'Tote', color: '#f1faee', vb: VB.bag,
    draw: (c) => `<path d="M202,300 Q210,270 220,300" stroke="${shade(c, -0.35)}" stroke-width="3" fill="none"/>
      <path d="M192,300 L232,300 L236,352 L188,352 Z" fill="${c}" ${O(c)}/><text x="212" y="332" font-size="10" text-anchor="middle" fill="${shade(c, -0.5)}" font-family="sans-serif">♥</text>` },
];

const SLOTS = [
  { key: 'hair', label: 'Hair' }, { key: 'top', label: 'Top' }, { key: 'bottom', label: 'Bottom' },
  { key: 'dress', label: 'Dress' }, { key: 'outer', label: 'Outerwear' }, { key: 'shoes', label: 'Shoes' },
  { key: 'hat', label: 'Hat' }, { key: 'glasses', label: 'Glasses' }, { key: 'necklace', label: 'Neck' }, { key: 'bag', label: 'Bag' },
];
const TABS = [
  { label: 'Hair', slots: ['hair'] }, { label: 'Tops', slots: ['top'] }, { label: 'Bottoms', slots: ['bottom'] },
  { label: 'Dresses', slots: ['dress'] }, { label: 'Outerwear', slots: ['outer'] }, { label: 'Shoes', slots: ['shoes'] },
  { label: 'Accessories', slots: ['hat', 'glasses', 'necklace', 'bag'] },
];
// Back-to-front draw order (hair back layer is drawn before the body).
const LAYERS = ['shoes', 'bottom', 'top', 'dress', 'outer', 'necklace', 'bag', 'hair', 'glasses', 'hat'];
const SKINS = ['#fde3cf', '#f5cfa8', '#e8b48a', '#c98b5e', '#9a6340', '#6b4128'];
const PALETTE = ['#ffffff', '#f1faee', '#e9d8a6', '#ffd36e', '#f4a261', '#e76f51', '#e63946', '#c1121f', '#ff6b9a', '#f4a3b5',
  '#c8b6e2', '#9b5de5', '#8fb3e0', '#4a6fa5', '#264653', '#2a9d8f', '#7aa874', '#5e8c6a', '#b08968', '#5a3a29', '#8a8492', '#2b2b33', '#111111', '#d4af37'];
