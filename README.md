# Dress Up Studio

A browser dress-up game: pick hair, tops, bottoms, dresses, outerwear, shoes and accessories for a character, recolor anything, and save or download your looks.

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Features

- 40+ hand-drawn SVG items across 10 slots (hair, top, bottom, dress, outerwear, shoes, hat, glasses, neck, bag)
- Click an item to wear it, click again to take it off; dresses replace top + bottom
- Recolor whatever you last picked from the palette or a custom color picker
- 6 skin tones
- 🎲 Randomize an outfit
- ♡ Save looks (stored in your browser) and click a saved look to wear it again
- ⤓ Download the current outfit as a PNG
- 📏 **My fit**: measure your body from a front photo and a side photo (or type in your measurements). Every item then gets a size recommendation and a tight / good / loose check for chest, waist and hips, a leg-length note for trousers, an EU shoe size, and the avatar takes on your shape.

- 🧍 **About you**: choose women's or men's sizing, your body type (hourglass, pear, apple, rectangle, inverted triangle), build, body weight and preferred fit (snug, regular, loose). Sizes follow the chosen chart and fit preference, and "Estimate for me" fills in chest, waist and hips from height, weight, build and body type when you have no tape measure.

- 🧍 **Models**: switch between a woman mannequin, a man mannequin (AI-generated photos in `mannequins.js`) and the original cartoon figure. The drawn clothes are bent onto each mannequin through its fit map (`MANNEQUIN_FIT` in `items.js`).

## Body measuring and privacy

- Photos are processed **only in the browser**, using [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (pose and body outline). They are never uploaded or saved, and are deleted as soon as the measurements are made.
- Only the numbers (height, chest, waist, hips, inside leg, foot length) are stored, in the browser's `localStorage`. "Delete my measurements" removes them.
- Users must confirm they are 18+ and consent before the photo step. Fitted clothes are enough; underwear is not required.
- Method: your height sets the scale. The front photo gives body widths and the side photo gives depths at the chest, waist and hips. Each circumference is estimated as an ellipse. Expect results within a few cm, so users can check and edit every value.
- The size chart (`SIZES`) and per-item fit data (`ITEM_FIT`) in `body.js` are generic placeholders. Replace them with each brand's real size charts.

## Files

- `index.html`: page layout
- `style.css`: styles
- `items.js`: the character and every clothing item, drawn as SVG
- `app.js`: game state, wardrobe UI, saving and export
- `body.js`: measurements, photo measuring, size recommendations and fit display

## Adding clothes

Add an entry to `ITEMS` in `items.js`:

```js
{ id: 'top-hoodie', slot: 'top', name: 'Hoodie', color: '#888888', vb: VB.top,
  draw: (c) => `<path d="..." fill="${c}"/>` }
```

The figure is drawn on a 300 × 600 canvas. `draw(color)` returns SVG markup; an optional `back(color)` draws a layer behind the body (used for long hair).
