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

## Files

- `index.html`: page layout
- `style.css`: styles
- `items.js`: the character and every clothing item, drawn as SVG
- `app.js`: game state, wardrobe UI, saving and export

## Adding clothes

Add an entry to `ITEMS` in `items.js`:

```js
{ id: 'top-hoodie', slot: 'top', name: 'Hoodie', color: '#888888', vb: VB.top,
  draw: (c) => `<path d="..." fill="${c}"/>` }
```

The figure is drawn on a 300 × 600 canvas. `draw(color)` returns SVG markup; an optional `back(color)` draws a layer behind the body (used for long hair).
