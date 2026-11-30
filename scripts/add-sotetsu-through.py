import json,heapq
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public-japan/japan';n=json.loads((root/'network.json').read_text())
l=next((l for l in n['lines'] if l['name']=='JR相鉄線直通'),None)
if l is None:
 l={'id':len(n['lines']),'name':'JR相鉄線直通','operator':'東日本旅客鉄道','category':'2','service':True,'code':'JA','color':'#14a676'};n['lines'].append(l)
id=l['id'];
for s in n['stations']:s['lines']=[v for v in s['lines'] if v!=id]
n['edges']=[e for e in n['edges'] if e['line']!=id]
def station(name):return next(i for i,s in enumerate(n['stations']) if s['name']==name and any(x in s['lines'] for x in [600,607,433,593]))
adj={}
for e in n['edges']:
 if e['line'] not in [607,433,593]:continue
 for a,b,f in [(e['a'],e['b'],True),(e['b'],e['a'],False)]:adj.setdefault(a,[]).append((b,e,f))
for an,bn in zip(['大崎','西大井','武蔵小杉'],['西大井','武蔵小杉','羽沢横浜国大']):
 a,b=station(an),station(bn);q=[(0,a,[])];best={a:0}
 while q:
  d,v,path=heapq.heappop(q)
  if d>best[v]:continue
  if v==b:break
  for w,e,f in adj.get(v,[]):
   if d+e['km']>=best.get(w,1e9):continue
   best[w]=d+e['km'];p=e['path'] if f else [[i,not f] for i,f in e['path'][::-1]];heapq.heappush(q,(best[w],w,path+p))
 else:raise ValueError((an,bn))
 n['edges'].append({'a':a,'b':b,'line':id,'km':d,'path':path})
 for i in [a,b]:
  if id not in n['stations'][i]['lines']:n['stations'][i]['lines'].append(id)
n['metadata']['lineCount']=len(n['lines']);n['metadata']['edgeCount']=len(n['edges']);(root/'network.json').write_text(json.dumps(n,ensure_ascii=False,separators=(',',':')))
print(id)
