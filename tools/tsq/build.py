import json, math
from pyproj import Transformer
t=Transformer.from_crs(2263,4326,always_xy=True)
LAT0,LON0=40.75795,-73.9856; C=math.cos(math.radians(LAT0)); FT=0.3048
raw=json.load(open('tsq_raw.json'))
def loc(x,y):
    lon,lat=t.transform(x,y); return ((lon-LON0)*111320*C,(lat-LAT0)*111320)
blds=[]
for b in raw:
    g=[p for k,ps in b['surf'] if k=='GroundSurface' for p in ps]
    allz=[p[2] for k,ps in b['surf'] for p in ps]
    gz=min(p[2] for p in g) if g else min(allz)
    walls=[]
    for k,ps in b['surf']:
        if k!='WallSurface': continue
        q=ps[:-1] if ps[0]==ps[-1] else ps
        zs=[p[2] for p in q]; z0,z1=min(zs),max(zs)
        if z1-z0<0.5: continue
        # the wall's horizontal extent: the two farthest-apart plan points
        xy=[loc(p[0],p[1]) for p in q]
        best=(0,0,1)
        for i in range(len(xy)):
            for j in range(i+1,len(xy)):
                d=math.dist(xy[i],xy[j])
                if d>best[0]: best=(d,i,j)
        if best[0]<0.3: continue
        a,c=xy[best[1]],xy[best[2]]
        # outward normal (Newell), so a→c runs with the outside on the right: normal = (dy, -dx)
        nx=ny=0
        for i in range(len(q)):
            p,r=q[i],q[(i+1)%len(q)]
            nx+=(p[1]-r[1])*(p[2]+r[2]); ny+=(p[2]-r[2])*(p[0]+r[0])
        dx,dy=c[0]-a[0],c[1]-a[1]
        if dy*nx-dx*ny<0: a,c=c,a
        walls.append([a,c,(z0-gz)*FT,(z1-gz)*FT])
    fp=[loc(p[0],p[1]) for p in g] if g else []
    blds.append({'name':b['name'],'walls':walls,'fp':fp,'h':(max(allz)-gz)*FT})
json.dump(blds,open('tsq_loc.json','w'))
print(len(blds), sum(len(b['walls']) for b in blds))
