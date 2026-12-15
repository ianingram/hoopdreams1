import re, json, math, sys
from pyproj import Transformer
t=Transformer.from_crs(2263,4326,always_xy=True); tf=Transformer.from_crs(4326,2263,always_xy=True)
LAT0,LON0=40.75795,-73.9856
X0,Y0=tf.transform(LON0,LAT0)
R=float(sys.argv[1]) if len(sys.argv)>1 else 650
RF=R/0.3048
FT=0.3048
def loc(x,y):
    lon,lat=t.transform(x,y)
    return ((lon-LON0)*111320*math.cos(math.radians(LAT0)), (lat-LAT0)*111320)
out=[]
buf=[];inb=False;keep=False
bre=re.compile(r'<(bldg:(?:GroundSurface|WallSurface|RoofSurface))[ >]')
pos=re.compile(r'<gml:posList[^>]*>([^<]*)</gml:posList>')
cur=None;kind=None
with open('DA_WISE_GMLs/DA12_3D_Buildings_Merged.gml') as f:
    for line in f:
        if '<bldg:Building ' in line:
            cur={'surf':[]};kind=None;continue
        if cur is None: continue
        if '<gml:name>' in line and 'name' not in cur: cur['name']=line.split('>')[1].split('<')[0]
        m=bre.search(line)
        if m: kind=m.group(1).split(':')[1]; continue
        if '<gml:posList' in line:
            s=line
            while '</gml:posList>' not in s: s+=next(f)
            v=list(map(float,pos.search(s).group(1).split()))
            pts=[(v[i],v[i+1],v[i+2]) for i in range(0,len(v),3)]
            cur['surf'].append((kind,pts)); continue
        if '</bldg:Building>' in line:
            pts=[p for k,ps in cur['surf'] for p in ps]
            if pts:
                cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts)
                if math.hypot(cx-X0,cy-Y0)<RF: out.append(cur)
            cur=None
print(len(out),'buildings')
from collections import Counter
c=Counter(k for b in out for k,_ in b['surf']);print(c)
nv=Counter(len(ps) for b in out for k,ps in b['surf'] if k=='WallSurface');print(sorted(nv.items())[:12])
json.dump([{'name':b.get('name'),'surf':[(k,[(round(p[0],2),round(p[1],2),round(p[2],2)) for p in ps]) for k,ps in b['surf']]} for b in out],open('tsq_raw.json','w'))
