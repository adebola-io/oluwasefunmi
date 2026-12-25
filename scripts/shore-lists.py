"""Which trees and houses stand by the water: only those can be seen in it.
   python3 scripts/shore-lists.py <public/cities> <the scenes folder>      needs numpy, scipy, opencv
Writes <city>/shore.js."""
import sys,json,gzip,numpy as np,cv2
from scipy import ndimage as nd
src,out=sys.argv[1:3]; CELL=2.
def water(tri,R):
    n=int(2*R/CELL); im=np.zeros((n,n),np.uint8); p=((tri+R)/CELL*16).round().astype(np.int32)
    for q in p: cv2.fillConvexPoly(im,q,1,shift=4)
    return im==0
def lagos(at):
    m=json.load(open(at+'/meta.json')); b=gzip.open(at+'/full/city.pack').read(); L=m['land']; v=np.frombuffer(b,np.float32,L['n']*3,L['v']).reshape(-1,3); t=np.frombuffer(b,np.uint16,L['k'],L['i']).reshape(-1,3)
    get=lambda k,w: np.frombuffer(b,np.int16,m[k]['n']*w,m[k]['o']).reshape(-1,w)
    return v,v[t],{'houses':(get('houses',8),lambda a:a[:,4]*.01,45,(36,-30)),'trees':(get('trees',4),lambda a:a[:,2]*.01,45,(36,-30))},m
def sydney(at):
    m=json.load(open(at+'/meta.json')); u=np.frombuffer(gzip.open(at+'/first/scene.pack').read(),np.uint8); T=[]; V=[]
    for c in m['land']:
        n=c['n']; a=u[c['v']:c['v']+n*6].reshape(2,3,n).astype(np.int64); q=(np.cumsum(a[0]|a[1]<<8,1)&0xffff).astype(np.uint16).astype(np.int16).T; v=q/32767*c['s']+np.array(c['mid'])
        n=c['k']; a=u[c['i']:c['i']+n*4].reshape(4,n).astype(np.int64); z=a[0]|a[1]<<8|a[2]<<16|a[3]<<24; t=np.cumsum(np.where(z&1,-((z+1)//2),z//2)).reshape(-1,3); V.append(v); T.append(v[t])
    M=m['trees']; tr=np.frombuffer(u.tobytes(),np.int16,M['n']*4,M['o']).reshape(-1,4)
    return np.concatenate(V),np.concatenate(T),{'trees':(tr,lambda a:a[:,2]*.01,45,(-60,48))},m
for name,f in (('lagos',lagos),('sydney',sydney)):
    v,T,S,m=f(f'{src}/{name}' if '--packs' not in sys.argv else f'{src}/{name}/packs'); print(name,'land z',v[:,2].min().round(2),np.percentile(v[:,2],[1,50,99]).round(2),'reach',np.abs(v[:,:2]).max().round())
    up=T[T[:,:,2].max(1)>.15]; R=min(4400.,float(np.abs(v[:,:2]).max())); w=water(up[:,:,:2],R); lab,n=nd.label(w); size=np.bincount(lab.ravel()); size[0]=0; w=(size*CELL*CELL>4000)[lab]; D=nd.distance_transform_edt(~w)*CELL; print(' water share',w.mean().round(3))
    cv2.imwrite(f'/tmp/x/w-{name}.png',cv2.resize(w[::-1].astype(np.uint8)*255,(900,900),interpolation=cv2.INTER_AREA)); res={}
    for k,(a,hf,near,c) in S.items():
        xy=a[:,:2]/7.; h=hf(a); ij=((xy+R)/CELL).astype(int); ok=((ij>=0)&(ij<w.shape[0])).all(1); d=np.full(len(a),1e9); d[ok]=D[ij[ok,1],ij[ok,0]]
        far=np.hypot(xy[:,0]-c[0],xy[:,1]-c[1]); seen=h/np.maximum(300,far)   # as big as it can look from the places people look from
        for lim in (25,45,70): print('  ',k,len(a),'within',lim,'m:',(d<lim).sum(),'and big enough',((d<lim)&(seen>.0018)&(h>1.5)).sum())
        pick=np.where((d<near)&(seen>.0018)&(h>1.5))[0]; pick=pick[np.argsort(-seen[pick]*np.where(d[pick]<20,1.6,1.),kind='stable')]; res[k]=pick
    b36=lambda n: (b36(n//36) if n>35 else '')+'0123456789abcdefghijklmnopqrstuvwxyz'[n%36]
    pack=lambda a: '.'.join(b36(int(x)) for x in np.diff(np.sort(a),prepend=0))
    MAIN={'houses':500,'trees':1500 if name=='lagos' else 1000}
    with open(f'{out}/{name}/shore.js','w') as o:
        o.write("// Which trees and houses stand by the water, made by scripts/shore-lists.py: only those can be seen in it.\n// Each is a place in the city's own list, written as the step from the one before. The first list holds the ones that show most.\n")
        for k,v in res.items(): o.write(f"export const {k} = [\n  \"{pack(v[:MAIN[k]])}\",\n  \"{pack(v[MAIN[k]:])}\",\n];\n"); print('  ',k,len(v))
