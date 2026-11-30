"""JH through geography over the Negishi corridor; preserve every JK stop."""
import json,heapq
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public-japan/japan';n=json.loads((root/'network.json').read_text())
# SH services use the Sotetsu Shin-Yokohama infrastructure south of Shin-Yokohama.
n['edges']=[e for e in n['edges'] if not e.get('shinyokohamaExtension')]
for edge in list(n['edges']):
 if edge['line']==610 and {n['stations'][edge['a']]['name'],n['stations'][edge['b']]['name']}=={'新横浜','羽沢横浜国大'}:
  n['edges'].append({**edge,'line':593,'shinyokohamaExtension':True})
  for i in [edge['a'],edge['b']]:
   if 593 not in n['stations'][i]['lines']:n['stations'][i]['lines'].append(593)
line=391;n['lines'][line]['service']=True;n['lines'][line]['throughExtension']='東神奈川–大船（根岸線経由）'
n['edges']=[e for e in n['edges'] if not(e['line']==line and e.get('negishiThrough'))]
for s in n['stations']:
 if s.get('jhThroughStop'):s['lines']=[x for x in s['lines'] if x!=line];s.pop('jhThroughStop',None)
start=next(i for i,s in enumerate(n['stations']) if s['name']=='東神奈川');end=next(i for i,s in enumerate(n['stations']) if s['name']=='大船')
adj={}
for e in n['edges']:
 if e['line'] not in [596,401]:continue
 for a,b,f in [(e['a'],e['b'],True),(e['b'],e['a'],False)]:adj.setdefault(a,[]).append((b,e,f))
heap=[(0,start,[])];best={start:0}
while heap:
 d,v,steps=heapq.heappop(heap)
 if d>best[v]:continue
 if v==end:break
 for w,e,f in adj.get(v,[]):
  if d+e['km']>=best.get(w,1e12):continue
  best[w]=d+e['km'];heapq.heappush(heap,(best[w],w,steps+[(v,w,e,f)]))
else:raise ValueError('Negishi through route missing')
for a,b,e,f in steps:
 path=e['path'] if f else [[i,not forward] for i,forward in e['path'][::-1]]
 n['edges'].append({'a':a,'b':b,'line':line,'km':e['km'],'path':path,'negishiThrough':True})
 for i in [a,b]:
  if line not in n['stations'][i]['lines']:n['stations'][i]['lines'].append(line);n['stations'][i]['jhThroughStop']=True
n['metadata']['edgeCount']=len(n['edges']);(root/'network.json').write_text(json.dumps(n,ensure_ascii=False,separators=(',',':')))
print('JH Negishi extension',len(steps),'legs')
