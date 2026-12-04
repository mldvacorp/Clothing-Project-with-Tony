// AI virtual try-on: puts the real product photo onto the subscriber's photo.
//
// Unlike everything else in the app, this cannot run on the device: the subscriber's photo
// and the product photo are sent through our server (tryon-server/) to an AI try-on
// provider. So it only runs after the subscriber agrees, each time they press the button
// for a new look, and the consent text names the provider.

const TRYON = { enabled: false, provider: null, test: false, busy: false, show: false, results: new Map() };
const TRYON_CONSENT = 'dressup.tryon.consent';
const TRYON_CATEGORY = { top: 'tops', outer: 'tops', bottom: 'bottoms', dress: 'one-pieces' };
const TRYON_ORDER = ['dress', 'top', 'bottom', 'outer'];

async function initTryOn() {
  if ((window.DRESSUP_CONFIG || {}).noTryOnServer) return;
  try {
    const r = await fetch('/api/tryon/config');
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) Object.assign(TRYON, await r.json());
  } catch { /* opened as a file, or hosted without the try-on server: the button stays hidden */ }
}

// The pieces of the current look that have a real product photo and can be tried on.
function tryOnPieces(worn) {
  return TRYON_ORDER.filter((s) => worn[s]).map((s) => ({ slot: s, p: PRODUCT[worn[s].pid] })).filter((x) => x.p && x.p.image && TRYON_CATEGORY[x.slot]);
}
const tryOnKey = (worn) => tryOnPieces(worn).map((x) => x.p.id).join('+');
const tryOnPicture = (worn) => (TRYON.show && MY_PHOTO ? TRYON.results.get(tryOnKey(worn)) || null : null);

// The saved cut-out has no background; the AI needs an ordinary photo, so put it on a plain wall.
async function personPhotoForTryOn() {
  const img = new Image();
  img.src = MY_PHOTO.url;
  await img.decode();
  const k = Math.min(1, 1024 / img.naturalHeight), pad = 0.08;
  const cv = document.createElement('canvas');
  cv.height = Math.round(img.naturalHeight * k);
  cv.width = Math.round(Math.max(img.naturalWidth * k * (1 + 2 * pad), cv.height * 0.6));
  const g = cv.getContext('2d');
  g.fillStyle = '#eceae6';
  g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(img, (cv.width - img.naturalWidth * k) / 2, 0, img.naturalWidth * k, cv.height);
  const url = cv.toDataURL('image/jpeg', 0.92);
  cv.width = cv.height = 0;
  return url;
}

async function tryOnOne(person, piece) {
  const post = await fetch('/api/tryon', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ person, garment: piece.p.image, category: TRYON_CATEGORY[piece.slot] }) });
  const started = await post.json().catch(() => ({}));
  if (!post.ok) throw new Error(started.error || 'The try-on service had a problem. Please try again.');
  for (let i = 0; i < 90; i++) { // up to about three minutes
    await new Promise((r) => setTimeout(r, i < 5 ? 1000 : 2000));
    const r = await fetch('/api/tryon/' + started.id);
    const st = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(st.error || 'The try-on service had a problem. Please try again.');
    if (st.status === 'done') return st.image;
    if (st.status === 'failed') throw new Error(st.error || 'The try-on did not work. Please try again.');
  }
  throw new Error('The try-on took too long. Please try again.');
}

// Pieces go on one at a time: each result becomes the photo for the next piece.
async function runTryOn(worn, onProgress) {
  const pieces = tryOnPieces(worn), key = tryOnKey(worn);
  let person = await personPhotoForTryOn();
  for (let i = 0; i < pieces.length; i++) {
    onProgress(`Creating your AI picture: ${pieces[i].p.name} (${i + 1} of ${pieces.length}). This takes up to a minute.`);
    person = await tryOnOne(person, pieces[i]);
  }
  TRYON.results.set(key, person);
  return person;
}

// Ask before the photo leaves the device. Agreement is remembered per provider.
function askTryOnConsent() {
  if (localStorage.getItem(TRYON_CONSENT) === TRYON.provider) return Promise.resolve(true);
  const dlg = document.getElementById('tryon-dialog');
  dlg.querySelectorAll('.tryon-provider').forEach((e) => (e.textContent = TRYON.provider));
  dlg.showModal();
  return new Promise((ok) => {
    const done = (v) => { dlg.close(); if (v) localStorage.setItem(TRYON_CONSENT, TRYON.provider); ok(v); };
    document.getElementById('tryon-agree').onclick = () => done(true);
    document.getElementById('tryon-cancel').onclick = () => done(false);
    dlg.oncancel = () => ok(false);
  });
}
