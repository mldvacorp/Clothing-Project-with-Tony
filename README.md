# Dress Up Studio

A dress-up and fit app. Shoppers get an avatar with **their real body shape**, try on clothes at **their budget** (Luxury, Mid-range or Value), see **which size fits and how it fits**, and get outfits built from **the latest runway trends** in Paris, Milan, New York and London.

![The same body in three sizes](docs/size-fit.png)

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

## What's inside

### 1. A realistic body built from measurements (`figure.js`)
- The avatar is built from the person's **height, chest, waist, hips and inside leg** (and a female or male body shape). Proportions follow standard anthropometric ratios: head about 13% of height, shoulders at about 81.5%, waist at about 62%, and so on.
- Front widths come from each circumference, treating the cross-section as an ellipse with typical width-to-depth ratios from body-scan studies. So a pear, hourglass, apple or rectangle body is drawn with that real shape, not just a stretched figure.
- The body type is classified with the FFIT method (hourglass, pear, inverted triangle, apple or rectangle) and comes with styling tips.
- There are 8 skin tones and 6 hair styles, and the avatar always wears a neutral base layer.

### 2. Clothes that fit the body (`garments.js`)
- Every garment is described by its parameters (neckline, sleeve, length, rise, leg shape, skirt shape, fit, fabric pattern) and **built around that person's body edges**.
- The chosen size sets the **ease** (garment minus body, in cm) in each area. Too small is drawn skin-tight with strain lines. Too big hangs loose with drape folds. Relaxed fits hang straight from the bust. Switching a size (for example US 2, US 8-10 or US 18) visibly changes the fit.
- Each worn item gets a **recommended size ★** and a tight / good / loose check for chest, waist and hips, plus a trouser-length note and an EU shoe size.
- Subscribers enter **height and weight and add a full-body photo** (a side photo is optional and makes chest, waist and hips more accurate). The photo is measured on the device (MediaPipe pose and body outline, never uploaded). Weight sets how deep the body is front to back when there is no side photo. Measurements can also be typed in. See *Privacy* below.

### 2b. Try clothes on your own photo (`photo-body.js`)
- **The photo is required.** A new subscriber lands on "Let's create your profile" (height, weight, photo) and cannot close or skip it; there is no typed-measurements route into the app. A profile is measurements plus the photo, so deleting the photo brings the welcome screen back. Measurements can still be corrected after the photo. Subscribers must confirm they are 18 or older, so under-18s cannot use the app.
- If the subscriber agrees, the front photo is cut out from its background and becomes their model: clothes are drawn on the real photo, following the real outline found in it (row by row), with the real arms and hands kept in front. A **My photo / Model** switch is on the stage.
- Best results: fitted clothes or underwear, facing the camera, arms a little away from the body. Loose clothes in the photo show around the edges of the new clothes.

### 3. Three shopper tiers (`catalog.js`)
- **Luxury**: designer houses (IT sizes). **Mid-range**: premium high-street labels (US sizes). **Value**: big-box and off-price stores (S/M/L).
- Offers (sale prices), an outfit total, and **"Get the look"**: every trend priced as a full outfit at each tier.
- ⚠️ The catalog is **demo data**: the brands, products and prices are fictional.

### 3b. Womenswear and menswear
- A **Women / Men** switch sits next to the budget selector. It follows the body type the shopper entered until they choose themselves. Each product has a department (`dept`: `w`, `m`, or `u` for items anyone wears, such as sneakers and belts).
- Menswear has its own demo catalogue at all three budgets, its own size chart and labels (IT 44–54 for luxury, XS–XXL otherwise), and trend looks built only from men's pieces. The men's model has a male build, face and short hair.
- Feed imports read the feed's `gender` column to set the department.

### 3c. Layout and outfit boards
- Dark studio layout: a large stage on the left with **Save look** under it, and one side panel on the right with Male / Female, budget, the outfit grid, fold-out wardrobe sections, Size & fit, Wearing, Runway trends and an optional stage background.
- The **outfit grid** at the top of the side panel shows whole outfits as flat-lay cards: clothes on the left, shoes, bag and accessories on the right. One tap puts the outfit on the subscriber.
- It lists the subscriber's saved outfits (the ＋ card saves what they are wearing) and one outfit per runway trend for their budget and department.
- Pieces with a real product photo show the photo; demo pieces are drawn.

### 4. AI trend engine (`trend-engine/`, `data/trends.json`)
- `trend-engine/update-trends.mjs` uses **Claude (claude-opus-5-5) with web search** to research the latest Paris, Milan, New York and London shows and how the trends are reaching retail. It turns the research into structured data: trends, momentum, colours, matching catalog tags, a tip per budget tier, and sources.
- Every source URL is checked against the actual web search results. Trends without a verified source are dropped, and a weak run keeps the previous data.
- The app ranks products by trend (🔥 Trending tab) and builds outfits from a trend for the chosen budget (**✨ Style me**, or **Wear it** on a trend).
- `.github/workflows/update-trends.yml` runs the engine every Monday and daily during fashion-week months, then commits the new data. **Setup:** add an `ANTHROPIC_API_KEY` repository secret (Settings → Secrets and variables → Actions).
- Local run: `cd trend-engine && npm install && node update-trends.mjs`. Sign in first with `ant auth login`, or set `ANTHROPIC_API_KEY`.
- The included `data/trends.json` is a **starting set compiled by hand** from public SS27 coverage, with sources. The first engine run replaces it.

### 5. Real products from retailer feeds (`catalog-tools/`)
- `node catalog-tools/import-feed.mjs feeds/*.csv` reads product feeds in **Google Merchant Center format** (CSV, TSV or JSON): title, link, image_link, price, sale_price, brand, color, size, gender, product_type. Variants are grouped into one product with its sizes; out-of-stock rows are dropped.
- Each product is understood from its title and category (dress, pencil skirt, wide-leg jeans, blazer, knee boots...), so it can be drawn on the body in its colour and pattern, tagged for the runway trends, and given a budget tier.
- In the app, imported products show their **real product photo**, real price and sale price, the brand's own size labels, and a **Shop at <brand>** link. The search box finds a brand (for example "Zara") or an item.
- `catalog-tools/feed-config.json` sets each brand's tier and its **size chart, copied from the brand's published size guide**, so size advice matches that brand's sizing.
- `catalog-tools/sample-feed.csv` is a small example feed with a made-up brand.
- **Getting feeds:** only use feeds you are licensed to use. Retailers publish them through affiliate networks, brand partnerships or licensed product-data providers. Zara has no public product feed; its creator programme is at ambassadors.zara.com. Copying a retailer's site (scraping) is usually against its terms.

### 5b. Photo garments worn on the stage (`data/studio-products.js`)
- A product with a `cut` record (a transparent cut-out photo plus anchor points for the shoulder seams or waistband and the hem) is worn as **the photo itself**: `photoGarment()` in `garments.js` scales the cut-out onto the body, and the chosen size widens or narrows it.
- Six sample pieces are included (T-shirt, hoodie, biker jacket, jeans, wide trousers, trench coat). They are AI-generated on Higgsfield with no brand; the names and prices are placeholders.
- The stage background is white by default; other colours are under Background.
- **Studio mannequins** (`data/mannequins.js`, `mannequin-body.js`): until a subscriber has their own photo, and in the Model view, the stage shows a female or male mannequin photo (AI-generated on Higgsfield), with clothes placed from landmarks measured on each picture. Small product thumbnails still use the drawn model.

### 5c. Fitted pictures on the mannequin (`data/fitted-looks.js`, `looks/`)
- On the studio mannequin, each combination of a top (or jacket) and a bottom is shown as a **picture generated by an AI try-on model (FASHN `tryon-v1.6`)**, so the clothes wrap the body with real folds. The pictures are made ahead of time (about 6 seconds each) and stored in `looks/<dept>/<product ids>.webp`, so the app shows them instantly and needs no server.
- Limits found in testing: the model dresses one upper piece, so a jacket replaces the top under it; long coats work as a one-piece on the bare mannequin but not over trousers. Both mannequins have pictures. The male pictures are generated from an image of the white male mannequin wearing a T-shirt, so his undressed state shows that T-shirt.

### 6. AI virtual try-on with real product photos (`tryon.js`, `tryon-server/`)
- With a saved photo and an item that has a real product photo, the **✨ AI try-on** button on the stage creates a picture of the subscriber wearing the actual product. Tops, bottoms, dresses and jackets are put on one at a time, each result feeding the next. Shoes and accessories are not in the picture.
- The browser can't hold the provider's API key, so `tryon-server/server.mjs` (plain Node, no packages) serves the app and relays try-on requests. It keeps photos in memory only, never logs them, limits requests per hour, and serves only the app's own files.
- Run: `TRYON_PROVIDER=fashn FASHN_API_KEY=... node tryon-server/server.mjs`, then open http://localhost:8787. Test without a provider: `TRYON_PROVIDER=mock node tryon-server/server.mjs` (returns the photo unchanged).
- Providers live in `tryon-server/providers.mjs`. The FASHN connection was written without access to its docs and **has not been run against the live service**: check the field names and status path against docs.fashn.ai first (each can be overridden with an environment variable). Another provider is one more `start` / `status` pair.
- **Consent:** this is the only feature where the photo leaves the device. The app asks first, names the provider, and suggests a photo in fitted clothes. Before launch, sign a data-processing agreement with the provider and put its name and retention terms in your privacy policy.

## Going to production

- **Real products:** connect retailer and affiliate feeds instead of `catalog.js`. Many designer and mid-range retailers offer feeds through affiliate networks (e.g. Rakuten, CJ, Impact); Walmart has an affiliate API; Burlington sells partly online. **Ross is in-store only**, so it can't be linked online. Map each product to a garment template (`g`) and tags. That part can also be automated with Claude.
- **Brand size charts:** replace the generic `SIZE_CHART` with each brand's chart and garment measurements.
- **Accuracy:** test the photo measuring against tape measurements on real people before relying on it.

## Privacy

- Photos are measured and shown **only in the browser**. The one exception is AI try-on (section 6), which sends the photo to the try-on provider after the subscriber agrees. If the subscriber chooses *Use my front photo as my model*, a cut-out of it is kept **on this device only** (IndexedDB); "Delete my photo" (Me tab) or "Delete my measurements" removes it. Otherwise photos are discarded after measuring. Measurements are kept in `localStorage`.
- Users must confirm they are 18+ and give consent before the photo step. Fitted clothes are enough; underwear is not required.
- Let users **choose** their budget tier. Never label people by income.

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | Page and styles |
| `figure.js` | Body model, skin, face, hair, body-shape classification |
| `garments.js` | Clothing drawn on the body, fabric patterns, fit visuals |
| `catalog.js` | Demo products, tiers, size chart |
| `trends.js` | Trend scoring, trend looks, size recommendation |
| `body.js` | Measurement dialog and on-device photo measuring |
| `catalog-tools/` | Feed importer, brand tiers and size charts, sample feed |
| `tryon.js`, `tryon-server/` | AI try-on client, relay server and provider connections |
| `photo-body.js` | Photo cut-out, saved on the device, and the body geometry that lets clothes follow the photo |
| `app.js` | App state and UI |
| `data/trends.json` (`.js`) | Current trends, written by the trend engine |
| `trend-engine/` | AI trend research script |

## Hosting without outside network access

Some hosts block requests to other sites. Set `window.DRESSUP_CONFIG` in a
script tag before `figure.js` to run from local files only:

```html
<script>window.DRESSUP_CONFIG = {
  mediapipe: 'vendor/mp',            // folder with vision_bundle.mjs and wasm/
  poseModel: 'vendor/pose.b64.txt',  // .task file, or its base64 as .txt
  noDownloads: true,                 // PNG opens as a picture to save by hand
  noTryOnServer: true                // don't look for the try-on server
};</script>
```
