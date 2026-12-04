import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
from body import shape

def smoothstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def seg_dist(P,a,b):
    ab=b-a; t=np.clip((P-a)@ab/(ab@ab),0,1); return np.linalg.norm(P-(a+t[:,None]*ab),axis=1)
def pose_arms(V,J,deg):
    """Lower the arms toward the body by rotating about the shoulder joints."""
    V=V.copy()
    for side,sg in (('l',1),('r',-1)):
        s=J[side+'-shoulder']; e=J[side+'-elbow']; h=J[side+'-hand']; ax=(e-s)/np.linalg.norm(e-s)
        tip=h+(h-e)*.9
        t=(V-s)@ax
        d=np.minimum(seg_dist(V,s,e),seg_dist(V,e,tip))
        w=smoothstep(-.3,1.1,t)*smoothstep(1.5,.95,d)*(sg*V[:,0]>0)
        a=np.radians(deg)*sg; c,si=np.cos(a),np.sin(a)
        r=V-s; rot=np.stack([c*r[:,0]+si*r[:,1],-si*r[:,0]+c*r[:,1],r[:,2]],1)+s
        V=V+(rot-V)*w[:,None]
    return V
def egg_head(V,J,used):
    """Replace the face with a smooth featureless mannequin head."""
    V=V.copy(); top=V[used][:,1].max(); chin=J['jaw'][1]-CHIN
    hgt=top-chin
    hv=used[(V[used,1]>chin-.5)&(np.abs(V[used,0])<1.6)]
    P=V[hv]
    c=np.array([0,chin+hgt*.5,J['head'][2]+.22]); r=np.array([hgt*.36,hgt*.5,hgt*.43])
    d=(P-c)/r; u=d/np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6)
    tp=1-.26*np.clip(-u[:,1],0,1)**1.6
    E=c+u*r*np.stack([tp,np.ones_like(tp),tp],1)
    w=smoothstep(chin-.12,chin+.42,P[:,1])[:,None]
    V[hv]=P+(E-P)*w
    nrm=(E-c)/r**2; nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)
    return V,(hv,nrm,w[:,0])
CHIN=.55
HEAD_SMOOTH=5
def laplace(V,F,it,lam=.5,mask=None):
    n=len(V); 
    import scipy.sparse as sp
    r=[];c=[]
    for f in F:
        k=len(f)
        for i in range(k): r+=[f[i],f[(i+1)%k]]; c+=[f[(i+1)%k],f[i]]
    A=sp.coo_matrix((np.ones(len(r)),(r,c)),(n,n)).tocsr(); A.data[:]=1
    deg=np.maximum(np.array(A.sum(1)).ravel(),1)
    V=V.copy()
    for _ in range(it):
        avg=A@V/deg[:,None]; d=(avg-V)*lam
        if mask is not None: d*=mask[:,None]
        V+=d
    return V
def subdivide(V,F):
    """One Catmull-Clark step (quads/tris -> quads)."""
    V=np.asarray(V); n=len(V); fp=np.array([V[f].mean(0) for f in F])
    edges={}; 
    for fi,f in enumerate(F):
        k=len(f)
        for i in range(k):
            e=tuple(sorted((f[i],f[(i+1)%k]))); edges.setdefault(e,[]).append(fi)
    ek=list(edges); eidx={e:n+i for i,e in enumerate(ek)}
    ep=np.array([(V[a]+V[b]+fp[fs].sum(0))/(2+len(fs)) if len(fs)==2 else (V[a]+V[b])/2 for (a,b),fs in edges.items()])
    Fs=np.zeros((n,3));Rs=np.zeros((n,3));cnt=np.zeros(n);ecnt=np.zeros(n)
    for fi,f in enumerate(F):
        for v in f: Fs[v]+=fp[fi]; cnt[v]+=1
    for (a,b) in ek:
        m=(V[a]+V[b])/2; Rs[a]+=m;Rs[b]+=m;ecnt[a]+=1;ecnt[b]+=1
    cnt_=np.maximum(cnt,1)[:,None]; ec=np.maximum(ecnt,1)[:,None]
    nv=(Fs/cnt_+2*Rs/ec+(cnt_-3)*V)/cnt_
    nv[cnt==0]=V[cnt==0]
    allV=np.vstack([nv,ep,fp]); fo=n+len(ek); NF=[]
    for fi,f in enumerate(F):
        k=len(f)
        for i in range(k):
            a=f[i]; NF.append([a,eidx[tuple(sorted((a,f[(i+1)%k])))],fo+fi,eidx[tuple(sorted((f[i-1],a)))]])
    return allV,NF

def render(V,F,H=2000,W=1074,ss=2,ymin=None,ymax=None,color=(.93,.92,.90),head=None):
    Hs,Ws=H*ss,W*ss
    T=[]
    for f in F:
        for i in range(1,len(f)-1): T.append([f[0],f[i],f[i+1]])
    T=np.array(T)
    fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    vn=np.zeros_like(V)
    for i in range(3): np.add.at(vn,T[:,i],fn)
    vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9)
    if head is not None:
        hv,hn,hw=head; vn[hv]=vn[hv]*(1-hw[:,None])+hn*hw[:,None]; vn[hv]/=np.maximum(np.linalg.norm(vn[hv],axis=1,keepdims=True),1e-9)
    # camera: straight on, mild perspective
    dist=60.0; cy=(ymin+ymax)/2
    scale=Hs*.90/(ymax-ymin)
    z=dist-V[:,2]; px=Ws/2+V[:,0]*scale*dist/z; py=Hs*.5-(V[:,1]-cy)*scale*dist/z
    zb=np.full((Hs,Ws),1e9); nb=np.zeros((Hs,Ws,3)); 
    P=np.stack([px,py],1)
    for t in T:
        a,b,c=P[t]; 
        x0=int(max(min(a[0],b[0],c[0]),0)); x1=int(min(max(a[0],b[0],c[0])+1,Ws-1)); y0=int(max(min(a[1],b[1],c[1]),0)); y1=int(min(max(a[1],b[1],c[1])+1,Hs-1))
        if x1<x0 or y1<y0: continue
        den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den)<1e-9: continue
        xs=np.arange(x0,x1+1)+.5; ys=np.arange(y0,y1+1)+.5; X,Y=np.meshgrid(xs,ys)
        w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den; w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den; w2=1-w0-w1
        m=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
        if not m.any(): continue
        zz=w0*z[t[0]]+w1*z[t[1]]+w2*z[t[2]]
        sub=zb[y0:y1+1,x0:x1+1]; m&=zz<sub
        sub[m]=zz[m]
        nn=w0[...,None]*vn[t[0]]+w1[...,None]*vn[t[1]]+w2[...,None]*vn[t[2]]
        nb[y0:y1+1,x0:x1+1][m]=nn[m]
    mask=zb<1e8
    N=nb/np.maximum(np.linalg.norm(nb,axis=2,keepdims=True),1e-9)
    N[...,2]=np.abs(N[...,2])  # we only see front faces
    def L(v): v=np.array(v,float); return v/np.linalg.norm(v)
    # Studio lighting: the body reflects large softboxes, like a lacquered fibreglass mannequin in a photo studio.
    def box(Dv,d,wx,wy,soft=4):
        d=L(d); up=np.array([0,1.,0]); rx=L(np.cross(up,d)); ry=np.cross(d,rx)
        f=np.clip(Dv@d,1e-3,1); u=(Dv@rx)/f; v=(Dv@ry)/f
        return np.exp(-(np.abs(u)/wx)**soft-(np.abs(v)/wy)**soft)*(Dv@d>0)
    def env(Dv,rough=1.0):
        e=.16+.10*np.clip(Dv[...,1],-1,1)
        e=e+1.25*box(Dv,[-.75,.25,.6],.30*rough,.95*rough)+.75*box(Dv,[.85,.15,.5],.16*rough,.9*rough)+.9*box(Dv,[0,1,.35],.7*rough,.45*rough)+.35*box(Dv,[.1,.1,1],.9*rough,1.2*rough,2)
        return e
    Rv=2*N[...,2:3]*N-np.array([0,0,1.])
    ndv=np.clip(N[...,2],0,1); fres=.045+.955*(1-ndv)**5
    diffuse=.50+.26*np.clip(N@L([-.5,.45,.75]),0,1)+.13*np.clip(N@L([.7,.2,.6]),0,1)+.10*np.clip(N[...,1],0,1)+.08*ndv
    dz=np.where(mask,zb,zb[mask].max()); ao=np.zeros_like(dz)
    for s_,wg in ((6*ss,.5),(18*ss,.35),(45*ss,.25)):
        ao+=wg*np.clip((dz-ndi.gaussian_filter(dz,s_))/(.05*s_/ss),0,1)
    occ=1-.5*ao
    spec=env(Rv,1.8)*(fres*.55+.012)+env(Rv,3.0)*.035
    img=np.clip((diffuse*occ)[...,None]*np.array(color)+(spec*(.5+.5*occ))[...,None],0,1)
    img=img**(1/1.08)
    out=np.ones((Hs,Ws,3))
    # soft contact shadow on the floor under the feet
    ys=np.where(mask.any(1))[0]; yb=ys.max(); band=mask[yb-int(.035*Hs):yb+1].any(0).astype(float)
    sh=np.zeros((Hs,Ws)); y0=max(yb-int(.012*Hs),0); sh[y0:min(yb+int(.006*Hs),Hs)]=band
    sh=ndi.gaussian_filter(sh,[.006*Hs,.02*Ws]); out*=(1-.30*np.clip(sh/max(sh.max(),1e-6),0,1))[...,None]
    a=ndi.gaussian_filter(mask.astype(float),.7)
    out=out*(1-a[...,None])+img*a[...,None]
    im=Image.fromarray((out*255).astype(np.uint8)).resize((W,H),Image.LANCZOS)
    return im
M_='measure/measure-'
SOFT={'stomach/stomach-tone-decr':.8,'neck/neck-double-incr':.5,M_+'upperarm-circ-incr':.5,M_+'thigh-circ-incr':.4,M_+'waist-circ-incr':.8,M_+'hips-circ-incr':.6,M_+'bust-circ-incr':.4}
THIN={M_+'waist-circ-decr':.5,M_+'thigh-circ-decr':.4,M_+'upperarm-circ-decr':.4,M_+'hips-circ-decr':.3}
FAT_F=FAT_M=SOFT
# weight, muscle, share of the heavy-body (or, negative, thin-body) extras, how far the arms are lowered
BODIES={'slim':(.0,.42,-1.0,26),'lean':(.27,.48,-.4,26),'regular':(.5,.5,0,25),'full':(1.05,.35,.5,22),'plus':(1.75,.3,1.0,17)}
def build(sex,body):
    wgt,mus,ex,arm=BODIES[body]
    V,F,J=shape(sex,wgt,mus,{k:v*abs(ex) for k,v in (SOFT if ex>0 else THIN).items()} if ex else None)
    used=np.array(sorted({i for f in F for i in f}))
    V=pose_arms(V,J,arm)
    # mannequin finish: smooth away small anatomical detail, but keep fingers and toes crisp
    keep=np.ones(len(V))
    for j in ('l-hand','r-hand'): keep*=smoothstep(.5,1.3,np.linalg.norm(V-J[j],axis=1))
    keep*=smoothstep(J['l-ankle'][1],J['l-ankle'][1]+.8,V[:,1])
    V=laplace(V,F,4,.5,keep)
    # a real human head, smoothed into an abstract mannequin face (brow, nose and chin stay, details go)
    hm=smoothstep(J['neck'][1]+.25,J['neck'][1]+.7,V[:,1])*(np.abs(V[:,0])<1.6)
    V=laplace(V,F,HEAD_SMOOTH,.5,hm)
    return V,F,J,None
def frame(sex):
    V,F,J,_=build(sex,'regular'); U=np.array(sorted({i for f in F for i in f}))
    return V[U][:,1].min(),V[U][:,1].max()
if __name__=='__main__':
    import sys
    small='--small' in sys.argv; names=[a for a in sys.argv[1:] if a[0]!='-']
    for nm in names:
        sex,body=nm.split('-'); y0,y1=frame(sex)
        V,F,J,head=build(sex,body)
        kw=dict(H=640,W=344,ss=2) if small else {}
        render(V,F,ymin=y0,ymax=y1,head=head,**kw).save(nm+'.png'); print(nm,flush=True)
