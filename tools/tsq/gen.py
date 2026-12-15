import json, math, random
from shapely.geometry import Polygon, Point
B=json.load(open('tsq_m.json')); D=json.load(open('/home/claude/nyc3d/tsq_osm_backup.json'))
CE,CN,AZD=42.0,106.0,24.0
NEAR=300
osm=[(Polygon(b['p']).buffer(0),b) for b in D['buildings'] if len(b['p'])>=3]
random.seed(5)
buildings=[]; walls=[]
for b in B:
    if len(b['fp'])<3: continue
    fp=Polygon(b['fp']).buffer(0)
    if fp.area<2: continue
    c=fp.representative_point()
    m=None
    for p,ob in osm:
        if p.contains(c): m=ob; break
    if m and m['k']=='red': continue   # the TKTS steps are drawn from OpenStreetMap
    k=m['k'] if m else ('glass' if b['h']>70 else random.choice(['stone','brick','stone']))
    v=m['v'] if m else round(random.random(),2)
    rec={'k':k,'v':v,'h':round(b['h'],1)}
    if m and m.get('name'): rec['name']=m['name']
    d=c.distance(Point(CE,CN))
    if d<NEAR:
        bi=len(buildings); rec['lod2']=1
        g=fp.simplify(0.8)
        if g.geom_type=='Polygon':
            pts=list(g.exterior.coords)[:-1]
            if not Polygon(pts).exterior.is_ccw: pts=pts[::-1]
            rec['fp']=[[round(x,1),round(y,1)] for x,y in pts]
        for a,cc,y0,y1 in b['walls']:
            if math.dist(a,cc)<0.6: continue
            walls.append([round(a[0],2),round(a[1],2),round(cc[0],2),round(cc[1],2),round(y0,2),round(y1,2),bi])
    else:
        g=fp.simplify(0.5)
        if g.geom_type!='Polygon': continue
        pts=list(g.exterior.coords)[:-1]
        if not Polygon(pts).exterior.is_ccw: pts=pts[::-1]
        rec['p']=[[round(x,1),round(y,1)] for x,y in pts]
    buildings.append(rec)
# keep the TKTS steps from OpenStreetMap
for p,ob in osm:
    if ob['k']=='red': buildings.append(ob)
print(len(buildings),'buildings',len(walls),'walls', sum(1 for b in buildings if 'p' in b),'prisms')
# the screens: walls round the square that face it, from the first floor up
AZ=math.radians(AZD); AL=(math.sin(AZ),math.cos(AZ))
spine=[[-74.6,-169.4],[100,225]]
A,Bp=spine
def near(x,y):
    ax,ay=Bp[0]-A[0],Bp[1]-A[1]; t=max(-0.1,min(1.1,((x-A[0])*ax+(y-A[1])*ay)/(ax*ax+ay*ay)))
    px,py=A[0]+ax*t,A[1]+ay*t; return math.hypot(x-px,y-py),(px,py),t
screens=[]
ballB=None
for w in walls:
    ax,ay,bx,by,y0,y1,bi=w
    L=math.hypot(bx-ax,by-ay)
    if L<4 or y0>1 or y1<10: continue
    mx,my=(ax+bx)/2,(ay+by)/2; dist,(px,py),t=near(mx,my)
    if dist>95 or t<-0.08 or t>1.08: continue
    nx,ny=(by-ay)/L,-(bx-ax)/L
    vx,vy=px-mx,py-my; vl=math.hypot(vx,vy) or 1
    if (nx*vx+ny*vy)/vl<0.2: continue
    top=min(y1-1.5,5.5+max(9,min(28,L*0.85)))
    if top-5.5<6: continue
    screens.append({'a':[ax,ay],'b':[bx,by],'y0':5.5,'y1':round(top,1),'c':len(screens)%7})
# One Times Square is wrapped in screens nearly to the top
bx0,by0=D['ball']
for w in walls:
    ax,ay,bx,by,y0,y1,bi=w
    if math.hypot((ax+bx)/2-bx0,(ay+by)/2-by0)<22 and y1>40 and math.hypot(bx-ax,by-ay)>3:
        screens.append({'a':[ax,ay],'b':[bx,by],'y0':round(max(6,y0+1),1),'y1':round(min(y1-4,92),1),'c':len(screens)%7})
print(len(screens),'screens')
out=dict(D); out['buildings']=buildings; out['walls']=walls; out['screens']=screens; out['court']={'e':CE,'n':CN,'az':AZD}
json.dump(out,open('/home/claude/hoopdreams1/src/data/tsq.json','w'),separators=(',',':'))
import os;print(os.path.getsize('/home/claude/hoopdreams1/src/data/tsq.json')//1024,'KB')
