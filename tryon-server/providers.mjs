// Try-on providers. Each one has:
//   start({ person, garment, category }) -> a handle
//   status(handle) -> { status: 'working' | 'done' | 'failed', image?, error? }
// person is a data URL of the subscriber's photo; garment is the product photo's https URL;
// category is 'tops', 'bottoms' or 'one-pieces'. image is a URL or data URL of the result.

// ---- FASHN (fashn.ai) ----
// Written from FASHN's public API as documented at docs.fashn.ai (POST /v1/run with a
// model_name and an inputs object, then poll the status endpoint). The docs could not be
// opened from the build environment, so CHECK THESE AGAINST THE CURRENT DOCS BEFORE GOING
// LIVE: the input field names, the status path and the status words. They are kept in
// this one block, and can be overridden with environment variables, so a difference is a
// one-line fix.
const FASHN = {
  base: process.env.FASHN_BASE_URL || 'https://api.fashn.ai/v1',
  model: process.env.FASHN_MODEL || 'tryon-v1.6',
  personField: process.env.FASHN_PERSON_FIELD || 'model_image',
  garmentField: process.env.FASHN_GARMENT_FIELD || 'garment_image',
  statusPath: process.env.FASHN_STATUS_PATH || '/status/',
};
async function fashnCall(pathname, init = {}) {
  const key = process.env.FASHN_API_KEY;
  if (!key) throw Object.assign(new Error('FASHN_API_KEY is not set'), { public: 'AI try-on is not set up on this server.' });
  const r = await fetch(FASHN.base + pathname, { ...init, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j?.error?.message || j?.message || j?.error || r.statusText;
    throw Object.assign(new Error(`FASHN ${r.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`), r.status === 429 ? { public: 'The try-on service is busy. Please try again in a minute.' } : {});
  }
  return j;
}
const fashn = {
  label: 'FASHN',
  async start({ person, garment, category }) {
    const j = await fashnCall('/run', { method: 'POST', body: JSON.stringify({ model_name: FASHN.model, inputs: { [FASHN.personField]: person, [FASHN.garmentField]: garment, category } }) });
    if (!j.id) throw new Error(`FASHN: no run id in response (${JSON.stringify(j).slice(0, 200)})`);
    return { id: j.id };
  },
  async status({ id }) {
    const j = await fashnCall(FASHN.statusPath + encodeURIComponent(id));
    if (j.status === 'completed') { const image = Array.isArray(j.output) ? j.output[0] : j.output; return image ? { status: 'done', image } : { status: 'failed', error: 'No picture came back.' }; }
    if (['failed', 'canceled', 'cancelled', 'time_out', 'timeout'].includes(j.status)) return { status: 'failed', error: friendly(j.error) };
    return { status: 'working' };
  },
};
function friendly(err) {
  const name = (err?.name || '').toLowerCase(), msg = err?.message || '';
  if (name.includes('pose')) return 'Could not find a person in your photo. Use a clear, full-body photo.';
  if (name.includes('content') || name.includes('nsfw') || name.includes('moderation')) return 'The try-on service declined this photo. A photo in fitted clothes works best.';
  if (name.includes('image') || name.includes('load')) return 'The product photo could not be read by the try-on service.';
  return msg ? `The try-on did not work: ${msg}` : 'The try-on did not work. Please try again.';
}

// ---- Mock: for testing the whole flow without a provider or a key. ----
// "Finishes" after about a second and returns the person photo unchanged.
const mock = {
  label: 'Test mode (no real try-on)',
  async start({ person, garment }) { return { at: Date.now(), person, fail: /fail/.test(garment) }; },
  async status(h) {
    if (Date.now() - h.at < 1200) return { status: 'working' };
    return h.fail ? { status: 'failed', error: 'The try-on did not work. Please try again.' } : { status: 'done', image: h.person };
  },
};

export const providers = { fashn, mock };
