import os, json, sys, pyarrow.fs as pafs, pyarrow.dataset as ds, pyarrow.compute as pc
from shapely import wkb
REL='2026-11-18.0'
W,S,E,N=-74.2450,-13.1850,-74.2000,-13.1400
p=os.environ.get('HTTPS_PROXY')
fs=pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=p)
def get(theme,typ,cols):
    d=ds.dataset(f'overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}/', filesystem=fs, format='parquet')
    f=(ds.field('bbox','xmin')<E)&(ds.field('bbox','xmax')>W)&(ds.field('bbox','ymin')<N)&(ds.field('bbox','ymax')>S)
    t=d.to_table(columns=cols, filter=f); print(theme,typ,t.num_rows, file=sys.stderr); return t.to_pylist()
out=sys.argv[1]
for theme,typ,cols in [('transportation','segment',['id','names','subtype','class','connectors','speed_limits','road_flags','access_restrictions','sources','geometry']),
                       ('transportation','connector',['id','geometry']),
                       ('buildings','building',['id','height','num_floors','class','sources','geometry']),
                       ('base','infrastructure',['id','names','subtype','class','sources','geometry']),
                       ('base','land_use',['id','names','subtype','class','sources','geometry'])]:
    rows=get(theme,typ,cols)
    feats=[]
    for r in rows:
        g=wkb.loads(r.pop('geometry'))
        feats.append({'type':'Feature','geometry':g.__geo_interface__,'properties':r})
    json.dump({'type':'FeatureCollection','features':feats}, open(f'{out}/{theme}_{typ}.geojson','w'), default=str)
