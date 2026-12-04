// Fitted pictures: each outfit generated on the studio mannequin by FASHN's open try-on model (VTON v1.5), run on a local GPU, so
// the clothes wrap the body with real folds instead of lying flat over it. One picture per
// combination of a top (or jacket) and a bottom; "bare" is the undressed mannequin in the same
// framing. Regenerate when garments or mannequins change. Departments without pictures fall back
// to placing the flat garment photos on the mannequin.
window.FITTED = {
 "w": {
  "base": "looks/w/",
  "w": 463,
  "h": 864,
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
  "w": 463,
  "h": 864,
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
