import os, io, base64
from PIL import Image
from run import data_url, tryon
G='../g/'; OUT='/home/user/Clothing-Project-with-Tony/looks/w/'; os.makedirs(OUT, exist_ok=True); os.makedirs('raw', exist_ok=True)
tops={'st-tee':'tee','st-hoodie':'hoodie','st-biker':'biker'}; bottoms={'st-jeans':'jeans','st-trousers':'trousers'}
person=data_url('female.png')
def save(raw, key):
    Image.open(raw).convert('RGB').save(OUT+key+'.webp','WEBP',quality=90,method=6)
def run(src_person, garment, cat, key):
    raw='raw/'+key+'.png'
    if not os.path.exists(raw):
        ok=tryon(src_person, data_url(G+garment+'.png'), cat, raw, {'garment_photo_type':'flat-lay'})
        if not ok: print('FAILED', key); return None
    save(raw, key); return raw
for tid,t in tops.items():
    r=run(person, t, 'tops', tid)
    if not r: continue
    for bid,b in bottoms.items():
        run(data_url(r), b, 'bottoms', '+'.join(sorted([tid,bid])))
for bid,b in bottoms.items(): run(person, b, 'bottoms', bid)
run(person, 'trench', 'one-pieces', 'st-trench')
# bare mannequin in the same framing as the results
ref=Image.open('raw/st-tee.png'); im=Image.open('female.png').convert('RGBA')
bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); bg.convert('RGB').resize(ref.size,Image.LANCZOS).save(OUT+'bare.webp','WEBP',quality=90)
print(sorted(os.listdir(OUT)), ref.size)
