// Fitted pictures: each outfit generated on the studio mannequin by FASHN try-on models: most by the hosted v1.6 (about 700 x 1300), and the
// biker jacket, trench coat and hoodie-with-trousers pictures by the open v1.5 on a local GPU (463 x 864, softer), so
// the clothes wrap the body with real folds instead of lying flat over it. One picture per
// combination of a top (or jacket) and a bottom; "bare" is the undressed mannequin in the same
// framing. Regenerate when garments or mannequins change. Departments without pictures fall back
// to placing the flat garment photos on the mannequin.
// Each department has five body types (slim, lean, regular, full, plus), each with its own folder of pictures.
window.FITTED = {
 "w": {
  "regular": {
   "base": "looks/w/",
   "w": 696,
   "h": 1296,
   "keys": [
    "bare",
    "st-biker",
    "st-biker+st-jeans",
    "st-biker+st-trousers",
    "st-biker+tr-lace-skirt",
    "st-hoodie",
    "st-hoodie+st-jeans",
    "st-hoodie+st-trousers",
    "st-hoodie+tr-lace-skirt",
    "st-jeans",
    "st-jeans+st-tee",
    "st-jeans+tr-brown-crewneck",
    "st-jeans+tr-fairisle-sweater",
    "st-jeans+tr-sherpa-jacket",
    "st-tee",
    "st-tee+st-trousers",
    "st-tee+tr-lace-skirt",
    "st-trench",
    "st-trousers",
    "st-trousers+tr-brown-crewneck",
    "st-trousers+tr-fairisle-sweater",
    "st-trousers+tr-sherpa-jacket",
    "tr-brown-crewneck",
    "tr-brown-crewneck+tr-lace-skirt",
    "tr-camel-coat",
    "tr-fairisle-sweater",
    "tr-fairisle-sweater+tr-lace-skirt",
    "tr-lace-skirt",
    "tr-lace-skirt+tr-sherpa-jacket",
    "tr-sherpa-jacket",
    "tr-wrap-coat"
   ]
  },
  "slim": {
   "base": "looks/w-slim/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "lean": {
   "base": "looks/w-lean/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "full": {
   "base": "looks/w-full/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "plus": {
   "base": "looks/w-plus/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  }
 },
 "m": {
  "regular": {
   "base": "looks/m/",
   "w": 695,
   "h": 1296,
   "keys": [
    "bare",
    "st-hoodie",
    "st-hoodie+st-jeans",
    "st-hoodie+tr-corduroy-trousers",
    "st-hoodie+tr-fatigue-trousers",
    "st-jeans",
    "st-jeans+st-tee",
    "st-jeans+tr-brown-crewneck",
    "st-jeans+tr-fairisle-sweater",
    "st-jeans+tr-leather-blouson",
    "st-jeans+tr-peacoat",
    "st-jeans+tr-rugby-sweater",
    "st-jeans+tr-wool-bomber",
    "st-tee",
    "st-tee+tr-corduroy-trousers",
    "st-tee+tr-fatigue-trousers",
    "tr-brown-crewneck",
    "tr-brown-crewneck+tr-corduroy-trousers",
    "tr-brown-crewneck+tr-fatigue-trousers",
    "tr-corduroy-trousers",
    "tr-corduroy-trousers+tr-fairisle-sweater",
    "tr-corduroy-trousers+tr-leather-blouson",
    "tr-corduroy-trousers+tr-peacoat",
    "tr-corduroy-trousers+tr-rugby-sweater",
    "tr-corduroy-trousers+tr-wool-bomber",
    "tr-fairisle-sweater",
    "tr-fairisle-sweater+tr-fatigue-trousers",
    "tr-fatigue-trousers",
    "tr-fatigue-trousers+tr-leather-blouson",
    "tr-fatigue-trousers+tr-peacoat",
    "tr-fatigue-trousers+tr-rugby-sweater",
    "tr-fatigue-trousers+tr-wool-bomber",
    "tr-leather-blouson",
    "tr-peacoat",
    "tr-rugby-sweater",
    "tr-wool-bomber"
   ]
  },
  "slim": {
   "base": "looks/m-slim/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "lean": {
   "base": "looks/m-lean/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "full": {
   "base": "looks/m-full/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  },
  "plus": {
   "base": "looks/m-plus/",
   "w": 928,
   "h": 1728,
   "keys": [
    "bare"
   ]
  }
 }
};
