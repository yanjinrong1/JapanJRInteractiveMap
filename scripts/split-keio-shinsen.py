"""Separate the Hatsudai/Hatagaya branch from the non-stop Keio main line."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public-japan/japan'
n=json.loads((root/'network.json').read_text())
line=next((l for l in n['lines'] if l['name']=='京王新線'),None)
if line is None:
 line={'id':len(n['lines']),'name':'京王新線','operator':'京王電鉄','category':'4','service':True}
 n['lines'].append(line)
lid=line['id']
terminal=next((i for i,s in enumerate(n['stations']) if s['id']=='keio-shinsen-shinjuku'),None)
if terminal is None:
 terminal=len(n['stations']);n['stations'].append({'id':'keio-shinsen-shinjuku','name':'新線新宿','lat':35.68843,'lng':139.69862,'lines':[lid]})
find=lambda name:next(i for i,s in enumerate(n['stations']) if s['name']==name and (48 in s['lines'] or lid in s['lines']))
shinjuku,hatsudai,hatagaya,sasazuka=map(find,['新宿','初台','幡ヶ谷','笹塚'])
n['edges']=[e for e in n['edges'] if e['line']!=lid and not(e['line']==48 and (e['a'] in [hatsudai,hatagaya] or e['b'] in [hatsudai,hatagaya]))]
# Original N02 edge geometries and surveyed edge distances.
for a,b,km,path in [(terminal,hatsudai,1.2377,[[1767,True],[1781,True],[1769,True]]),(hatsudai,hatagaya,1.0921,[[1770,True],[1768,True],[1789,True]]),(hatagaya,sasazuka,1.0178,[[1790,True],[1788,True],[1779,False],[1791,True]])]:
 n['edges'].append({'a':a,'b':b,'line':lid,'km':km,'path':path})
for i,s in enumerate(n['stations']):
 if i in [hatsudai,hatagaya]:s['lines']=[v for v in s['lines'] if v!=48]
 if i in [terminal,hatsudai,hatagaya,sasazuka] and lid not in s['lines']:s['lines'].append(lid)
n['metadata']['lineCount']=len(n['lines']);n['metadata']['edgeCount']=len(n['edges']);n['metadata']['stationCount']=len(n['stations'])
(root/'network.json').write_text(json.dumps(n,ensure_ascii=False,separators=(',',':')))
print('Separated Keio main line and Keio New Line',lid)
