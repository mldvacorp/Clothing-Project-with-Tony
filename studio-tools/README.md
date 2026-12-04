# Studio tools

Helpers used to build the photo wardrobe. None of this is loaded by the app.

- `garments/`: the garment cut-outs (transparent PNG), cut from the AI-generated sheet.
- `mannequins/female.png`: the grey female mannequin used as the try-on model.
- `fashn_tryon.py`: one FASHN try-on call (`tryon-v1.6`): mannequin picture + garment picture -> fitted picture.
  It sends a placeholder key; the real key must be supplied by the environment (a network secret for
  `api.fashn.ai`), never written into a file.
- `fashn_batch.py`: generates every top/jacket + bottom combination into `looks/w/`. The paths inside
  are the ones used in the session that made them; adjust before re-running.
- `preview.js`: used only on the private preview page. It stops the required-photo welcome screen from
  opening by itself and starts the mannequin dressed. To preview, add
  `<script src="preview.js"></script>` after `app.js` in a copy of `index.html`. Do not ship it.
