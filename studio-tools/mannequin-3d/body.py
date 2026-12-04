"""Build a mannequin body from the CC0 MakeHuman base mesh and its weight/muscle shapes."""
import numpy as np, os, functools
D=os.environ.get('MAKEHUMAN_DATA','makehuman/makehuman/data')+'/'
@functools.cache
def base():
    V=[];F=[];G={};g=None
    for line in open(D+'3dobjs/base.obj'):
        p=line.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            idx=[int(t.split('/')[0])-1 for t in p[1:]]
            if g.startswith('joint-'): G.setdefault(g,set()).update(idx)
            elif not g.startswith('helper-') or g in ('helper-l-eye','helper-r-eye'): F.append(idx)
    return np.array(V),F,{k:sorted(v) for k,v in G.items()}
@functools.cache
def target(name):
    idx=[];d=[]
    for line in open(D+'targets/'+name+'.target'):
        if line[0]=='#' or not line.strip(): continue
        p=line.split(); idx.append(int(p[0])); d.append([float(x) for x in p[1:4]])
    return np.array(idx,dtype=int),np.array(d,dtype=float).reshape(-1,3)
def shape(sex,weight,muscle,extras=None):
    """sex 'female'|'male'; weight and muscle 0..1 (0.5 = average)."""
    V,F,G=base(); V=V.copy()
    # weights above 1 push past the model's heaviest shape
    def lv(x): return {'min':max(0,1-2*x),'average':1-abs(2*x-1) if x<=1 else 0,'max':max(0,2*x-1) if x<=1 else x}
    for mn,mw in lv(muscle).items():
        for wn,ww in lv(weight).items():
            if mw*ww>0:
                i,d=target(f'macrodetails/universal-{sex}-young-{mn}muscle-{wn}weight'); V[i]+=d*mw*ww
    i,d=target(f'macrodetails/caucasian-{sex}-young'); V[i]+=d
    for name,amt in (extras or {}).items():
        i,d=target(name); V[i]+=d*amt
    J={k[6:]:V[v].mean(0) for k,v in G.items()}
    return V,F,J
