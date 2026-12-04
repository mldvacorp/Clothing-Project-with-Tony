import sys, json, base64, io, time, urllib.request, urllib.error
from PIL import Image
API='https://api.fashn.ai/v1'
def call(path, body=None):
    req=urllib.request.Request(API+path, data=json.dumps(body).encode() if body else None, headers={'content-type':'application/json','authorization':'Bearer proxy-injected'}, method='POST' if body else 'GET')
    try:
        with urllib.request.urlopen(req, timeout=60) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:600]
def data_url(path, maxh=1400, bg='white'):
    im=Image.open(path).convert('RGBA'); im.thumbnail((maxh,maxh))
    b=Image.new('RGBA',im.size,bg); b.alpha_composite(im)
    buf=io.BytesIO(); b.convert('RGB').save(buf,'JPEG',quality=92)
    return 'data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()
def tryon(person, garment, category, out, extra=None):
    inputs={'model_image':person,'garment_image':garment,'category':category,'return_base64':True,'output_format':'png'}
    inputs.update(extra or {})
    code,j=call('/run',{'model_name':'tryon-v1.6','inputs':inputs})
    print('run',code, (json.dumps(j)[:300] if isinstance(j,dict) else j))
    if code>=300 or not isinstance(j,dict) or not j.get('id'): return None
    for i in range(60):
        time.sleep(3)
        code,s=call('/status/'+j['id'])
        if not isinstance(s,dict): print('status',code,s); return None
        if s.get('status') in ('completed','failed','canceled'):
            if s['status']!='completed': print('ended',json.dumps(s)[:400]); return None
            o=s['output'][0]
            print('done after',(i+1)*3,'s; output kind',o[:30])
            if o.startswith('data:'): open(out,'wb').write(base64.b64decode(o.split(',',1)[1]))
            else: open(out,'wb').write(urllib.request.urlopen(o,timeout=60).read())
            return o
    print('timeout'); return None
if __name__=='__main__':
    person=data_url(sys.argv[1]); garment=data_url(sys.argv[2])
    tryon(person, garment, sys.argv[3], sys.argv[4], {'garment_photo_type':'flat-lay'})
