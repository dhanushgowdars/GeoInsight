"""Download a small Overture Maps extract (step 1 of 3). Needs: pyarrow shapely.

usage: fetch_overture.py OUT_DIR SITE XMIN YMIN XMAX YMAX [type,type]
Data: Overture Maps 2026-12-16.0 (ODbL / CDLA-Permissive; includes OpenStreetMap data)."""
import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, os,sys,json
from shapely import wkb
from shapely.geometry import mapping, box
f=fs.S3FileSystem(anonymous=True,region='us-west-2',**({'proxy_options':os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else {}),**({'tls_ca_file_path':os.environ['SSL_CERT_FILE']} if os.environ.get('SSL_CERT_FILE') else {}))
OUT=sys.argv.pop(1)
site,x0,y0,x1,y1=sys.argv[1],*map(float,sys.argv[2:6])
R='overturemaps-us-west-2/release/2026-12-16.0/'
cols={'transportation/segment':['id','geometry','class','subtype','names'],'buildings/building':['id','geometry'],'base/water':['id','geometry','class','subtype','names'],'base/land_use':['id','geometry','class','subtype','names'],'base/land':['id','geometry','class','subtype','names'],'divisions/division':['id','geometry','subtype','names'],'base/land_cover':['id','geometry','subtype']}
for k,c in [(k,c) for k,c in cols.items() if len(sys.argv)<7 or k.split('/')[1] in sys.argv[6].split(',')]:
  t,ty=k.split('/')
  d=ds.dataset(f'{R}theme={t}/type={ty}',filesystem=f,format='parquet')
  m=(pc.field('bbox','xmin')<x1)&(pc.field('bbox','xmax')>x0)&(pc.field('bbox','ymin')<y1)&(pc.field('bbox','ymax')>y0)
  rows=d.to_table(columns=c,filter=m).to_pylist()
  fe=[]
  for r in rows:
    g=wkb.loads(r.pop('geometry'));n=(r.pop('names',None)or{}).get('primary')
    fe.append(dict(type='Feature',properties={**{a:b for a,b in r.items()},'name':n},geometry=mapping(g)))
  json.dump(dict(type='FeatureCollection',features=fe),open(f'{OUT}/{site}_{ty}.json','w'))
  from collections import Counter
  print(site,ty,len(fe),Counter((x['properties'].get('subtype'),x['properties'].get('class')) for x in fe).most_common(12),[x['properties']['name'] for x in fe if x['properties']['name']][:12],flush=True)
