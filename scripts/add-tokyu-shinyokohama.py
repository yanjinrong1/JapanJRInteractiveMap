"""Add the post-N02 Tokyu extension with station-constrained OSM snapshot geometry."""
import json,math,heapq
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public-japan/japan';n=json.loads((root/'network.json').read_text());g=json.loads((root/'geometry.json').read_text())
l=next((l for l in n['lines'] if l['name']=='東急新横浜線'),None)
if l is None:
 l={'id':len(n['lines']),'name':'東急新横浜線','operator':'東急電鉄','category':'4','service':True,'code':'SH','color':'#890c85'};n['lines'].append(l)
lid=l['id']
s=next((i for i,s in enumerate(n['stations']) if s['name']=='新綱島'),None)
if s is None:
 s=len(n['stations']);n['stations'].append({'id':'tokyu-shin-tsunashima','name':'新綱島','lat':35.53535,'lng':139.63456,'lines':[lid]})
a=next(i for i,s in enumerate(n['stations']) if s['name']=='日吉' and 365 in s['lines']);b=next(i for i,s in enumerate(n['stations']) if s['name']=='新横浜')
nodes=[];cells={};adj={}
def meters(a,b):return math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*87500)
def node(p):
 cell=(int(p[0]*111320//3),int(p[1]*87500//3))
 for x in [-1,0,1]:
  for y in [-1,0,1]:
   for i in cells.get((cell[0]+x,cell[1]+y),[]):
    if meters(p,nodes[i])<3:return i
 i=len(nodes);nodes.append(p);cells.setdefault(cell,[]).append(i);return i
for tracks in json.loads((root/'osm-2026-10-24/279-71.json').read_text()).values():
 for track in tracks:
  ps=list(zip([x/1e5 for x in track[::2]],[x/1e5 for x in track[1::2]]))
  for p,q in zip(ps,ps[1:]):
   if not all(35.474<x[0]<35.562 and 139.575<x[1]<139.66 for x in [p,q]):continue
   u,v=node(p),node(q)
   if u!=v:
    d=meters(p,q);adj.setdefault(u,[]).append((v,d));adj.setdefault(v,[]).append((u,d))
n['edges']=[e for e in n['edges'] if e['line']!=lid]
hazawa=next(i for i,s in enumerate(n['stations']) if s['name']=='羽沢横浜国大')
for start,end in [(a,s),(s,b),(b,hazawa)]:
 origin=[n['stations'][start]['lat'],n['stations'][start]['lng']];dest=[n['stations'][end]['lat'],n['stations'][end]['lng']]
 starts=sorted(range(len(nodes)),key=lambda i:meters(nodes[i],origin))[:30];ends=set(sorted(range(len(nodes)),key=lambda i:meters(nodes[i],dest))[:30]);q=[(meters(nodes[i],origin),i,[]) for i in starts];heapq.heapify(q);best={i:meters(nodes[i],origin) for i in starts}
 while q:
  d,v,path=heapq.heappop(q)
  if d>best[v]:continue
  if v in ends:break
  for w,length in adj.get(v,[]):
   if d+length>=best.get(w,1e12):continue
   best[w]=d+length;heapq.heappush(q,(d+length,w,path+[v]))
 else:raise ValueError('OSM extension path missing')
 ps=[origin]+[nodes[i] for i in path+[v]]+[dest];key=f'tokyu-sh-{start}-{end}';index=next((i for i,s in enumerate(g) if s.get('serviceGeometry')==key),len(g));segment={'line':lid,'points':ps,'serviceGeometry':key,'source':'OSM geometry snapshot 2026-10-24; station-constrained inferred path'}
 if index==len(g):g.append(segment)
 else:g[index]=segment
 n['edges'].append({'a':start,'b':end,'line':lid,'km':sum(meters(p,q) for p,q in zip(ps,ps[1:]))/1000,'path':[[index,True]]})
 for i in [start,end]:
  if lid not in n['stations'][i]['lines']:n['stations'][i]['lines'].append(lid)
# Legal Tokaido freight geometry remains available for routing, not as JT stops.
for station in n['stations']:
 if (station['name'] in ['西大井','武蔵小杉','新川崎','羽沢横浜国大'] and any(i in station['lines'] for i in [601,609])) or (596 in station['lines'] and 597 not in station['lines']):station['lines']=[i for i in station['lines'] if i!=433]
for edge in n['edges']:
 if edge['line']==433 and any(433 not in n['stations'][i]['lines'] for i in [edge['a'],edge['b']]):edge['passenger']=False
n['metadata']['stationCount']=len(n['stations']);n['metadata']['lineCount']=len(n['lines']);n['metadata']['edgeCount']=len(n['edges'])
(root/'network.json').write_text(json.dumps(n,ensure_ascii=False,separators=(',',':')));(root/'geometry.json').write_text(json.dumps(g,ensure_ascii=False,separators=(',',':')))
print('Tokyu SH',lid)
