import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
IM='/tmp/claude-0/-home-user-Clothing-Project-with-Tony/bbae869c-fbd4-5ab6-98e3-5d02f0ccd75d/images/'
MQ='/tmp/claude-0/s/622586831000/scratchpad/mq3d/'
def load(d):
    im=Image.open(IM+('19.webp' if d=='w' else '18.webp')).convert('RGBA')
    bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im)
    a=np.array(im)[...,3]>128
    return np.array(bg.convert('RGB').crop((463,0,1537,2000))),a[:,463:1537]
def runs(row,mingap=6,minlen=5):
    d=np.diff(np.concatenate([[0],row.astype(np.int8),[0]])); s=list(np.where(d==1)[0]); e=list(np.where(d==-1)[0]); out=[]
    for a,b in zip(s,e):
        if out and a-out[-1][1]<mingap: out[-1][1]=b
        else: out.append([a,b])
    return [r for r in out if r[1]-r[0]>=minlen]
def parts(m,mingap=6):
    """Per row: (torso-or-legs width, mean arm width, leg gap), plus landmark rows."""
    H,W=m.shape; ys=np.where(m.any(1))[0]; top,bot=ys.min(),ys.max()
    hr=runs(m[top+int((bot-top)*.05)],mingap); c=(hr[0][0]+hr[-1][1])/2
    R=[runs(m[y],mingap) for y in range(H)]
    core=np.zeros(H); arm=np.zeros(H); gap=np.zeros(H); split=np.zeros(H,bool); narm=np.zeros(H,int)
    for y in range(top,bot+1):
        rs=R[y]
        if not rs: continue
        cen=[r for r in rs if r[0]<=c<=r[1]]
        if cen: co=[cen[0]]
        else:
            L=[r for r in rs if r[1]<c]; Rr=[r for r in rs if r[0]>c]; co=([L[-1]] if L else [])+([Rr[0]] if Rr else [])
            if len(co)==2: split[y]=True; gap[y]=co[1][0]-co[0][1]
        core[y]=sum(r[1]-r[0] for r in co)
        la=[r for r in rs if r[1]<co[0][0]]; ra=[r for r in rs if r[0]>co[-1][1]]
        ws=[x[-1][1]-x[0][0] for x in (la,ra) if x]; narm[y]=len(ws); arm[y]=np.mean(ws) if ws else 0
    sh=top+int((bot-top)*.17)
    armpit=next(y for y in range(sh,bot) if narm[y]==2 and all(narm[y+i]==2 for i in range(1,10)))
    hand=max(y for y in range(armpit,bot) if narm[y]>=1)
    crotch=next(y for y in range(armpit+50*(H//1000),bot) if split[y] and all(split[y+i] for i in range(1,10)))
    return dict(core=core,arm=arm,gap=gap,lm=np.array([top,armpit,crotch,bot],float),hand=hand,c=c,R=R)
def ratios(sex,body):
    """How much wider each part of the 3D body is than the regular 3D body, by normalised height."""
    a=parts(np.load(f'{MQ}mask-{sex}-{body}.npy'),3); b=parts(np.load(f'{MQ}mask-{sex}-regular.npy'),3)
    t=np.linspace(0,3,1500)   # 0 head top, 1 armpit, 2 crotch, 3 floor
    def samp(p,key,lm=None):
        lm=p['lm'] if lm is None else lm
        return np.interp(np.interp(t,[0,1,2,3],lm),np.arange(len(p[key])),p[key])
    core=samp(a,'core')/np.maximum(samp(b,'core'),1)
    # arms: normalise along the arm from armpit to fingertips
    ta=np.linspace(0,1,500)
    def sarm(p): y=p['lm'][1]+ta*(p['hand']-p['lm'][1]); return np.interp(y,np.arange(len(p['arm'])),p['arm'])
    arm=sarm(a)/np.maximum(sarm(b),1)
    core=np.clip(ndi.gaussian_filter1d(core,12),.7,2.2); arm=np.clip(ndi.gaussian_filter1d(arm,45),.72,1.65)
    # above the armpit the silhouette includes the arms, so take the shoulders and neck from the chest instead
    chest=core[np.argmin(np.abs(t-1.15))]; up=t<1.15
    sm=np.clip((t-.62)/(1.15-.62),0,1); sm=sm*sm*(3-2*sm)
    neck=np.exp(-((t-.72)/.09)**2)*(chest-1)*.55          # a fuller neck on heavier bodies
    core[up]=(1+(chest-1)*(.55*sm+.0)+neck)[up]
    core[t<.5]=1+(core[t<.5]-1)*.3
    arm[ta>.82]=1+(arm[ta>.82]-1)*.4        # hands barely change
    return t,core,ta,arm
GAP={'slim':1.12,'lean':1.05,'full':.8,'plus':.55}
def make(d,body):
    rgb,m=load(d); H,W,_=rgb.shape; sex='female' if d=='w' else 'male'
    m=ndi.binary_opening(m,iterations=2)
    p=parts(m); c=p['c']; lm=p['lm']; R=p['R']; armpit=int(lm[1]); hand=p['hand']
    t,core,ta,armr=ratios(sex,body)
    yn=np.interp(np.arange(H),lm,[0,1,2,3])
    ft=np.interp(yn,t,core); fa=np.interp(np.clip((np.arange(H)-armpit)/(hand-armpit),0,1),ta,armr)
    src_k=np.zeros((H,8)); dst_k=np.zeros((H,8)); gk=GAP[body]; fat=gk<1
    for y in range(H):
        rs=R[y]
        if not rs: src_k[y]=dst_k[y]=np.linspace(0,W,8); continue
        cen=[r for r in rs if r[0]<=c<=r[1]]
        if cen: co=[cen[0]]
        else:
            L=[r for r in rs if r[1]<c]; Rr=[r for r in rs if r[0]>c]; co=([L[-1]] if L else [])+([Rr[0]] if Rr else [])
        la=[r for r in rs if r[1]<co[0][0]]; ra=[r for r in rs if r[0]>co[-1][1]]
        f=ft[y]; a_=f+(fa[y]-f)*np.clip((y-armpit)/90,0,1)
        if len(co)==1: a,b=co[0]; a2=c-f*(c-a); b2=c+f*(b-c); ia=ib=ia2=ib2=c
        else:
            (a,ia),(ib,b)=co; g=1+(gk-1)*np.clip((lm[2]+(lm[3]-lm[2])*.45-y)/250,0,1)
            ia2=c-g*(c-ia); ib2=c+g*(ib-c); a2=ia2-f*(ia-a); b2=ib2+f*(b-ib)
        gf=.85 if fat else 1
        if la: pp,q=la[0][0],la[-1][1]; q2=a2-(a-q)*gf; p2=q2-a_*(q-pp)
        else: pp=q=a-1; p2=q2=a2-1
        if ra: u,v=ra[0][0],ra[-1][1]; u2=b2+(u-b)*gf; v2=u2+a_*(v-u)
        else: u=v=b+1; u2=v2=b2+1
        src_k[y]=[pp,q,a,ia,ib,b,u,v]; dst_k[y]=[p2,q2,a2,ia2,ib2,b2,u2,v2]
    off=ndi.gaussian_filter1d(dst_k-src_k,7,axis=0)
    xs=np.arange(W,dtype=float); mapx=np.zeros((H,W))
    for y in range(H):
        s=np.concatenate([[-1],src_k[y],[W]]); dd=s+np.concatenate([[0],off[y],[0]])
        dd=np.maximum.accumulate(dd+np.arange(10)*1e-3); s=np.maximum.accumulate(s+np.arange(10)*1e-3)
        mapx[y]=np.interp(xs,dd,s)
    yy=np.repeat(np.arange(H,dtype=float)[:,None],W,1)
    out=np.stack([ndi.map_coordinates(rgb[...,ch].astype(float),[yy,mapx],order=1,mode='nearest') for ch in range(3)],-1)
    mo=ndi.map_coordinates(m.astype(float),[yy,mapx],order=1)
    body_m=mo>.5; solid=ndi.binary_dilation(ndi.binary_opening(body_m,iterations=4),iterations=6); body_m&=solid
    if fat:
        # heavier bodies lose muscle definition: soften the shading inside the torso and limbs, keep the head
        k=1.0 if body=='plus' else .7
        inner=ndi.binary_erosion(body_m,iterations=8).astype(float); inner[:int(lm[0]+(lm[1]-lm[0])*.62)]=0
        w=ndi.gaussian_filter(inner,7)[...,None]*(.55+.4*k)
        fm=ndi.gaussian_filter(body_m.astype(float),22)[...,None]
        soft=np.stack([ndi.gaussian_filter(np.where(body_m,out[...,ch],0),22) for ch in range(3)],-1)/np.maximum(fm,1e-3)
        out=out*(1-w)+soft*w
    a=ndi.gaussian_filter(body_m.astype(float),.8)[...,None]
    out=255*(1-a)+out*a
    return Image.fromarray(out.clip(0,255).astype(np.uint8))
if __name__=='__main__':
    ims=[]
    for d in 'wm':
        for b in ['slim','lean','regular','full','plus']:
            im=Image.fromarray(load(d)[0]) if b=='regular' else make(d,b)
            im.save(f'{d}-{b}.png'); ims.append(im.resize((430,800),Image.LANCZOS))
    s=Image.new('RGB',(430*5,1620),'white')
    for i,im in enumerate(ims): s.paste(im,((i%5)*430,(i//5)*810+10))
    s.save('sheet.png')
