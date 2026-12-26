#!/usr/bin/env python3
"""Downloads the real roads, buildings, water and land use around DHA Margalla Orchard from Overture Maps
(open data, made from OpenStreetMap and others; ODbL: credit them) as ov_<type>.jsonl, for bake.py.
Usage: python3 fetch_map.py segment building water land_use land   (needs: pip install pyarrow shapely requests)"""
import requests,re,io,sys,json,struct,time
import pyarrow.parquet as pq, pyarrow.compute as pc, shapely
from concurrent.futures import ThreadPoolExecutor
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'; REL='release/2026-12-16.0/'
W,S,E,N=73.105,33.605,73.235,33.725
ss=requests.Session(); ss.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=32,max_retries=4))
def rng(u,a,b): r=ss.get(u,headers={'Range':f'bytes={a}-{b}'},timeout=60); r.raise_for_status(); return r.content
class F(io.RawIOBase):
    def __init__(s,u,n,tail): s.u,s.n,s.p,s.t=u,n,0,tail
    def seekable(s): return True
    def readable(s): return True
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def tell(s): return s.p
    def read(s,k=-1):
        if k<0: k=s.n-s.p
        if k==0: return b''
        a=s.p; s.p+=k; o=s.n-len(s.t)
        return s.t[a-o:a-o+k] if a>=o else rng(s.u,a,a+k-1)
def ls(prefix):
    out=[];tok=''
    while 1:
        x=ss.get(B,params={'list-type':2,'prefix':prefix,**({'continuation-token':tok} if tok else {})},timeout=30).text
        out+=[(k,int(z)) for k,z in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x) if k.endswith('.parquet')]
        m=re.search(r'<NextContinuationToken>([^<]+)',x)
        if not m: return out
        tok=m[1]
def foot(kz):
    k,z=kz; t=rng(B+k,max(0,z-65536),z-1); n=struct.unpack('<I',t[-8:-4])[0]+8
    if n>len(t): t=rng(B+k,z-n,z-1)
    f=F(B+k,z,t); m=pq.ParquetFile(f).metadata
    names=[m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)] if m.num_row_groups else []
    ix={c:names.index('bbox.'+c) for c in ('xmin','xmax','ymin','ymax')}; hit=[]
    for g in range(m.num_row_groups):
        r=m.row_group(g); st=lambda c:r.column(ix[c]).statistics
        if st('xmin').min<=E and st('xmax').max>=W and st('ymin').min<=N and st('ymax').max>=S: hit.append(g)
    return k,z,t,hit
def get(theme,typ,cols):
    t0=time.time(); fs=ls(f'{REL}theme={theme}/type={typ}/')
    with ThreadPoolExecutor(24) as ex: H=[h for h in ex.map(foot,fs) if h[3]]
    print(typ,'files',len(fs),'hit',[(h[0][-20:],len(h[3])) for h in H],round(time.time()-t0),'s',flush=True)
    jobs=[(h,g) for h in H for g in h[3]]
    def rd(j):
        (k,z,t,_),g=j; T=pq.ParquetFile(F(B+k,z,t),pre_buffer=True).read_row_group(g,columns=cols+['geometry','bbox'])
        b=T['bbox'].combine_chunks(); q=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),E),pc.greater_equal(b.field('xmax'),W)),pc.and_(pc.less_equal(b.field('ymin'),N),pc.greater_equal(b.field('ymax'),S)))
        return T.filter(q).to_pylist()
    n=0
    with ThreadPoolExecutor(6) as ex, open(f'ov_{typ}.jsonl','w') as o:
        for rows in ex.map(rd,jobs):
            for r in rows:
                g=shapely.from_wkb(r.pop('geometry')); r.pop('bbox'); r['g']=json.loads(shapely.to_geojson(g)); o.write(json.dumps(r,default=str)+'\n'); n+=1
    print(typ,n,'rows',round(time.time()-t0),'s',flush=True)
C={'segment':('transportation',['subtype','class','names']),'building':('buildings',['height','num_floors','class']),'water':('base',['subtype','class','names']),'land_use':('base',['subtype','class','names']),'land':('base',['subtype','class'])}
for t in sys.argv[1:]: get(C[t][0],t,C[t][1])
