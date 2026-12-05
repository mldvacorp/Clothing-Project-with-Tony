import numpy as np, json, os
from PIL import Image
from scipy import ndimage as ndi
R='studio-tools/shoes-fitted/'; boxes=json.load(open(R+'boxes.json'))
TARGET={'sh-aerobic-sneaker':(238,238,236),'sh-kitten-pump':(25,25,28),'sh-penny-loafer':(25,25,28),'sh-jazz-flat':(25,25,28),
 'sh-boat-shoe':(140,85,50),'sh-moc-derby':(60,40,32),'sh-three-eye-derby':(25,25,28),'sh-suede-clog':(165,140,120),'sh-canvas-plimsoll':(30,30,32)}
DEPT={'w':['sh-aerobic-sneaker','sh-kitten-pump','sh-penny-loafer','sh-jazz-flat'],'m':['sh-boat-shoe','sh-moc-derby','sh-three-eye-derby','sh-suede-clog','sh-canvas-plimsoll']}
S=0.864; LINE=165; FEATHER=16     # the feet area starts this many rows above the lowest point of the body
def score(gen,bare,target,white):
    g=gen.astype(float); body=bare.min(-1)<238; ys=np.where(body.any(1))[0]; bottom=ys[-1]
    zone=np.zeros(body.shape,bool); zone[bottom-95:]=True      # the foot itself
    nonwhite=(g.min(-1)<236)&zone
    if nonwhite.sum()<1500: return 999
    xs=np.where(body[bottom-150:bottom].any(0))[0]; cx=int((xs[0]+xs[-1])//2)
    d=np.linalg.norm(g-np.array(target,float),axis=-1)
    if white:   # white shoes: judge by how light the foot area is, shadows aside
        col=255-np.percentile(g[nonwhite].mean(-1),60)
    else: col=np.median(d[nonwhite])
    L=nonwhite[:,:cx].sum(); Rr=nonwhite[:,cx:].sum(); asym=abs(L-Rr)/max(L+Rr,1)
    return col+200*asym
FORCE={('w-plus','sh-aerobic-sneaker'):'b',('w-full','sh-penny-loafer'):None,('w-plus','sh-penny-loafer'):None,('w-plus','sh-jazz-flat'):None,
 ('m-slim','sh-suede-clog'):'b',('m-regular','sh-suede-clog'):'a',('m-lean','sh-three-eye-derby'):'a',('m-full','sh-three-eye-derby'):'b',('m-full','sh-boat-shoe'):'b',
 ('w-full','sh-aerobic-sneaker'):'c',('w-regular','sh-jazz-flat'):'c',('w-lean','sh-kitten-pump'):'a',('w-regular','sh-penny-loafer'):'b'}
meta={}; sheet=[]
for d in 'wm':
    for body in ['slim','lean','regular','full','plus']:
        name=f'{d}-{body}'; box=boxes[name]
        full=Image.open(f'studio-tools/mannequins/bodies/{name}.png').convert('RGB'); bare=np.array(full.crop(box))
        bm=bare.min(-1)<238; bottom=np.where(bm.any(1))[0][-1]; line=bottom-LINE
        alpha=np.clip((np.arange(512)-line)/FEATHER,0,1)[:,None]*np.ones((1,768))
        folder='looks/'+(d if body=='regular' else name)+'/shoes'; os.makedirs(folder,exist_ok=True)
        for f in os.listdir(folder): os.remove(f'{folder}/{f}')
        def save(arr,fn):
            im=Image.fromarray(np.dstack([arr,(alpha*255).astype(np.uint8)]),'RGBA').crop((0,int(line),768,512))
            im=im.resize((round(768*S),round((512-int(line))*S)),Image.LANCZOS); im.save(f'{folder}/{fn}.webp','WEBP',quality=90)
        save(bare,'none')
        ids=[]
        for sid in DEPT[d]:
            cand=[]
            for v in 'abc':
                p=f'{R}{name}/{sid}-{v}.png'
                if os.path.exists(p):
                    gen=np.array(Image.open(p).convert('RGB')); cand.append((score(gen,bare,TARGET[sid],sid=='sh-aerobic-sneaker'),v,gen))
            sc,v,gen=min(cand,key=lambda c:c[0])
            ok=sc<115
            if (name,sid) in FORCE:
                fv=FORCE[(name,sid)]; ok=fv is not None
                if ok: sc,v,gen=[c for c in cand if c[1]==fv][0]
            if ok: save(gen,sid); ids.append(sid)
            sheet.append((f'{name} {sid[3:]} {v} {sc:.0f}{"" if ok else " X"}',Image.fromarray(gen).crop((120,512-300,648,512))))
        meta[name]={'x':round(box[0]*S,1),'y':round((box[1]+int(line))*S,1),'w':round(768*S,1),'h':round((512-int(line))*S,1),'ids':ids}
print({k:len(v['ids']) for k,v in meta.items()})
json.dump(meta,open('/tmp/claude-0/s/622586831000/scratchpad/shoe/meta.json','w'))
from PIL import ImageDraw
cols=9; cw,ch=264,150
s=Image.new('RGB',(cw*cols,(ch+14)*((len(sheet)+cols-1)//cols)),'white'); dr=ImageDraw.Draw(s)
for i,(lab,im) in enumerate(sheet):
    x,y=(i%cols)*cw,(i//cols)*(ch+14); s.paste(im.resize((cw,ch)),(x,y+14)); dr.text((x+3,y+1),lab,fill=(200,0,0) if lab.endswith('X') else (0,0,0))
s.save('/tmp/claude-0/s/622586831000/scratchpad/shoe/picked.png')
