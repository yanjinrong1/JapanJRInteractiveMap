"""Build a station graph from official N02 GeoJSON. Requires shapely >=2."""
import json,math,heapq,sys,collections,hashlib
from pathlib import Path
from shapely.geometry import shape,Point,LineString
from shapely.ops import substring
from shapely.strtree import STRtree
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/japan-n02/UTF-8')
features=json.load(open(SOURCE/'N02-22_RailroadSection.geojson'))['features']
station_features=json.load(open(SOURCE/'N02-22_Station.geojson'))['features']
lines=[]; line_ids={}; geoms=[]; members=collections.defaultdict(list)
for f in features:
 p=f['properties']; key=(p['N02_004'],p['N02_003'])
 if key not in line_ids:
  line_ids[key]=len(lines);lines.append({'id':len(lines),'name':key[1],'operator':key[0],'category':p['N02_002']})
 lid=line_ids[key];idx=len(geoms);geoms.append(shape(f['geometry']));members[lid].append(idx)
trees={lid:STRtree([geoms[i] for i in ids]) for lid,ids in members.items()}
cuts={i:[(0,None),(g.length,None)] for i,g in enumerate(geoms)}
stations=[]; by_group={}; attached=collections.defaultdict(set);missed=[]
for f in station_features:
 p=f['properties'];g=shape(f['geometry']);pt=g.interpolate(.5,normalized=True);group=p['N02_005g']
 if group not in by_group:
  by_group[group]=len(stations);stations.append({'id':group,'name':p['N02_005'],'lat':round(pt.y,6),'lng':round(pt.x,6),'lines':[]})
 sid=by_group[group];lid=line_ids[(p['N02_004'],p['N02_003'])]
 if lid not in stations[sid]['lines']:stations[sid]['lines'].append(lid)
 # Snap only to this operator and physical line; never to a crossing railway.
 local=trees[lid].nearest(pt);idx=members[lid][int(local)];rail=geoms[idx]
 if pt.distance(rail)>.003:missed.append([group,lid,pt.distance(rail)]);continue
 cuts[idx].append((rail.project(pt),sid))
# Connect branch endpoints to an interior point on the same line, within ~2 m.
for lid,ids in members.items():
 tree=trees[lid]
 for idx in ids:
  for coord in (geoms[idx].coords[0],geoms[idx].coords[-1]):
   pt=Point(coord)
   for near in tree.query(pt.buffer(.000025)):
    other=ids[int(near)]
    if other!=idx and pt.distance(geoms[other])<.000018:cuts[other].append((geoms[other].project(pt),None))
nodes=[];node_ids={};raw=[];adj=collections.defaultdict(list);station_nodes=collections.defaultdict(set);node_stations=collections.defaultdict(set)
def node(lid,p):
 key=(lid,round(p[0],5),round(p[1],5))
 if key not in node_ids:node_ids[key]=len(nodes);nodes.append([p[1],p[0]])
 return node_ids[key]
def km(a,b):
 rad=math.pi/180;dl=(b[0]-a[0])*rad;dn=(b[1]-a[1])*rad;v=math.sin(dl/2)**2+math.cos(a[0]*rad)*math.cos(b[0]*rad)*math.sin(dn/2)**2
 return 12742*math.asin(min(1,math.sqrt(v)))
seen=set()
for lid,ids in members.items():
 for idx in ids:
  rail=geoms[idx];points=sorted(cuts[idx],key=lambda x:x[0]);unique=[]
  for pos,sid in points:
   p=rail.interpolate(pos);nid=node(lid,(p.x,p.y))
   if sid is not None:station_nodes[sid].add(nid);node_stations[nid].add(sid)
   if not unique or pos-unique[-1][0]>1e-9:unique.append((pos,nid))
  for (p,a),(q,b) in zip(unique,unique[1:]):
   if a==b:continue
   coords=[[round(y,5),round(x,5)] for x,y,*_ in substring(rail,p,q).coords]
   dist=sum(km(x,y) for x,y in zip(coords,coords[1:]));key=(lid,min(a,b),max(a,b),round(dist,3))
   if key in seen:continue
   seen.add(key);eid=len(raw);raw.append([a,b,lid,round(dist,5),coords]);adj[a].append((b,eid,dist));adj[b].append((a,eid,dist))
# Trace along one physical line only, stopping at the next station.
edges=[];edge_keys=set()
for sid,starts in station_nodes.items():
 heap=[(0,n,[]) for n in starts];heapq.heapify(heap);best={n:0 for n in starts}
 while heap:
  dist,n,path=heapq.heappop(heap)
  if dist>best[n]+1e-8:continue
  targets=node_stations[n]-{sid}
  if targets:
   for target in targets:
    lid=raw[path[0][0]][2];key=(min(sid,target),max(sid,target),lid)
    if key not in edge_keys:
     edge_keys.add(key);edges.append({'a':sid,'b':target,'line':lid,'km':round(dist,4),'path':path})
   continue
  for nxt,eid,weight in adj[n]:
   nd=dist+weight
   if nd<best.get(nxt,float('inf')):
    best[nxt]=nd;heapq.heappush(heap,(nd,nxt,path+[[eid,raw[eid][0]==n]]))
geometry=[{'line':r[2],'points':r[4]} for r in raw]
# Service overlays follow the N02 geometry, rather than inventing straight tracks.
baseadj=collections.defaultdict(list)
for i,e in enumerate(edges):baseadj[e['a']].append((e['b'],i));baseadj[e['b']].append((e['a'],i))
def service(name,code,color,names,allowed,operator="東日本旅客鉄道"):
 lid=len(lines);line={'id':lid,'name':name,'operator':operator,'category':'2','code':code,'color':color,'source':'jr-east','service':True};new=[]
 def find(n):
  found=[i for i,s in enumerate(stations) if s['name']==n and any(lines[l]['operator']==operator and lines[l]['name'] in allowed for l in s['lines'])]
  return found[0] if found else None
 for a,b in zip(names,names[1:]):
  start,end=find(a),find(b)
  if start is None or end is None:raise ValueError((name,a,b))
  heap=[(0,start,[])];best={start:0};route=None
  while heap:
   d,n,path=heapq.heappop(heap)
   if d>best[n]+1e-8:continue
   if n==end:route=(d,path);break
   for nxt,eid in baseadj[n]:
    e=edges[eid];l=lines[e['line']]
    if l['operator']!=operator or l['name'] not in allowed:continue
    nd=d+e['km']
    if nd<best.get(nxt,float('inf')):best[nxt]=nd;heapq.heappush(heap,(nd,nxt,path+[(eid,n==e['a'])]))
  if route is None:raise ValueError(('disconnected service',name,a,b))
  d,path=route;segments=[]
  for eid,forward in path:
   p=edges[eid]['path'];segments+=p if forward else [[g,not f] for g,f in p[::-1]]
  new.append({'a':start,'b':end,'line':lid,'km':round(d,4),'path':segments})
  for sid in [start,end]:
   if lid not in stations[sid]['lines']:stations[sid]['lines'].append(lid)
 lines.append(line);edges.extend(new)
service('山手線','JY','#80c241','東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大崎 五反田 目黒 恵比寿 渋谷 原宿 代々木 新宿 新大久保 高田馬場 目白 池袋 大塚 巣鴨 駒込 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田 東京'.split(),{'東海道線','東北線','山手線'})
service('京浜東北線・根岸線','JK','#00b2e5','大宮 さいたま新都心 与野 北浦和 浦和 南浦和 蕨 西川口 川口 赤羽 東十条 王子 上中里 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田 東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大井町 大森 蒲田 川崎 鶴見 新子安 東神奈川 横浜 桜木町 関内 石川町 山手 根岸 磯子 新杉田 洋光台 港南台 本郷台 大船'.split(),{'東北線','東海道線','根岸線'})
service('上野東京ライン','JU / JT','#f68b1e','大宮 浦和 赤羽 尾久 上野 東京 新橋 品川 川崎 横浜 戸塚 大船'.split(),{'東北線','東海道線'})
service('中央線快速','JC','#f15a22','東京 神田 御茶ノ水 四ツ谷 新宿 中野 高円寺 阿佐ヶ谷 荻窪 西荻窪 吉祥寺 三鷹 武蔵境 東小金井 武蔵小金井 国分寺 西国分寺 国立 立川'.split(),{'東北線','中央線','山手線'})
service('中央・総武線各駅停車','JB','#ffd400','三鷹 吉祥寺 西荻窪 荻窪 阿佐ヶ谷 高円寺 中野 東中野 大久保 新宿 代々木 千駄ヶ谷 信濃町 四ツ谷 市ヶ谷 飯田橋 水道橋 御茶ノ水 秋葉原 浅草橋 両国 錦糸町 亀戸 平井 新小岩 小岩 市川 本八幡 下総中山 西船橋 船橋 東船橋 津田沼 幕張本郷 幕張 新検見川 稲毛 西千葉 千葉'.split(),{'中央線','山手線','総武線'})
service('埼京線','JA','#00ac9a','大宮 北与野 与野本町 南与野 中浦和 武蔵浦和 北戸田 戸田 戸田公園 浮間舟渡 北赤羽 赤羽 十条 板橋 池袋 新宿 渋谷 恵比寿 大崎'.split(),{'東北線','赤羽線','山手線'})
service('横須賀線','JO','#007ac0','東京 新橋 品川 西大井 武蔵小杉 新川崎 横浜 保土ヶ谷 東戸塚 戸塚 大船 北鎌倉 鎌倉 逗子 東逗子 田浦 横須賀 衣笠 久里浜'.split(),{'総武線','東海道線','横須賀線'})
service('総武線快速','JO','#007ac0','東京 新日本橋 馬喰町 錦糸町 新小岩 市川 船橋 津田沼 稲毛 千葉'.split(),{'総武線'})
service('JR京都線・琵琶湖線','JR-A','#0072bc','米原 彦根 近江八幡 野洲 草津 大津 京都 高槻 茨木 新大阪 大阪'.split(),{'東海道線'},'西日本旅客鉄道')
service('JR神戸線','JR-A','#0072bc','大阪 塚本 尼崎 立花 甲子園口 西宮 さくら夙川 芦屋 甲南山手 摂津本山 住吉 六甲道 摩耶 灘 三ノ宮 元町 神戸 兵庫 新長田 鷹取 須磨海浜公園 須磨 塩屋 垂水 舞子 朝霧 明石 西明石 大久保 魚住 土山 東加古川 加古川 宝殿 曽根 ひめじ別所 御着 東姫路 姫路'.split(),{'東海道線','山陽線'},'西日本旅客鉄道')
service('JR宝塚線','JR-G','#ffba00','大阪 尼崎 塚口 猪名寺 伊丹 北伊丹 川西池田 中山寺 宝塚 生瀬 西宮名塩 武田尾 道場 三田 新三田'.split(),{'東海道線','福知山線'},'西日本旅客鉄道')
meta={'source':'国土交通省 国土数値情報 N02-22','asOf':'2022-12-31','sourceUrl':'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-v3_1.html','timetable':False,'unattached':missed,'stationCount':len(stations),'lineCount':len(lines),'edgeCount':len(edges),'method':'N02 same-line endpoint topology; station-only transfers; shortest geographic rail distance'}
out=ROOT/'public-japan/japan';out.mkdir(exist_ok=True)
for name,data in [('network',{'metadata':meta,'stations':stations,'lines':lines,'edges':edges}),('geometry',geometry)]:
 (out/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
print(json.dumps({**meta,'unattached':len(missed)},ensure_ascii=False))
