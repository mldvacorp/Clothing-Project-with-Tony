// Fitted pictures: each outfit generated on the studio mannequin by FASHN try-on models: most by the hosted v1.6 (about 700 x 1300), and the
// biker jacket, trench coat and hoodie-with-trousers pictures by the open v1.5 on a local GPU (463 x 864, softer), so
// the clothes wrap the body with real folds instead of lying flat over it. One picture per
// combination of a top (or jacket) and a bottom; "bare" is the undressed mannequin in the same
// framing. Regenerate when garments or mannequins change. Departments without pictures fall back
// to placing the flat garment photos on the mannequin.
window.FITTED = {
 "w": {
  "base": "looks/w/",
  "w": 696,
  "h": 1296,
  "keys": [
   "bare",
   "st-biker",
   "st-biker+st-jeans",
   "st-biker+st-trousers",
   "st-hoodie",
   "st-hoodie+st-jeans",
   "st-hoodie+st-trousers",
   "st-jeans",
   "st-jeans+st-tee",
   "st-tee",
   "st-tee+st-trousers",
   "st-trench",
   "st-trousers"
  ]
 },
 "m": {
  "base": "looks/m/",
  "w": 695,
  "h": 1296,
  "keys": [
   "bare",
   "st-hoodie",
   "st-hoodie+st-jeans",
   "st-jeans",
   "st-jeans+st-tee",
   "st-tee"
  ]
 }
};
