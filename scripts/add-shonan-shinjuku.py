"""Add the two Shonan-Shinjuku patterns using N02 passenger and freight geometry."""
import heapq
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'public-japan/japan'
network = json.loads((ROOT / 'network.json').read_text())
geometry = json.loads((ROOT / 'geometry.json').read_text())
name = '湘南新宿ライン'
line = next((line for line in network['lines'] if line['name'] == name), None)
if line is None:
    line = {'id': len(network['lines']), 'name': name, 'operator': '東日本旅客鉄道',
            'category': '2', 'service': True, 'code': 'JS', 'color': '#e21f26',
            'source': 'jr-east', 'sourceUrl': 'https://www.jreast.co.jp/map/pdf/map_tokyo.pdf'}
    network['lines'].append(line)
line_id = line['id']
network['edges'] = [edge for edge in network['edges'] if edge['line'] != line_id]
for station in network['stations']:
    station['lines'] = [value for value in station['lines'] if value != line_id]

def station_id(name):
    candidates = [i for i, station in enumerate(network['stations']) if station['name'] == name
                  and any(value in {390, 400, 403, 409, 433, 436, 453, 595, 597, 600, 601} for value in station['lines'])]
    if len(candidates) != 1:
        raise ValueError(('ambiguous station', name, candidates))
    return candidates[0]

def meters(a, b):
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 87500)

def coordinate(station):
    return [network['stations'][station]['lat'], network['stations'][station]['lng']]

adjacency = {}
for edge in network['edges']:
    adjacency.setdefault(edge['a'], []).append((edge['b'], edge, True))
    adjacency.setdefault(edge['b'], []).append((edge['a'], edge, False))

def station_route(start, end, allowed):
    heap = [(0, start, [])]
    best = {start: 0}
    while heap:
        distance, current, path = heapq.heappop(heap)
        if distance > best[current]:
            continue
        if current == end:
            return distance, path
        for target, edge, forward in adjacency.get(current, []):
            if edge['line'] not in allowed:
                continue
            total = distance + edge['km']
            if total >= best.get(target, float('inf')):
                continue
            best[target] = total
            steps = edge['path'] if forward else [[raw, not direction] for raw, direction in reversed(edge['path'])]
            heapq.heappush(heap, (total, target, path + steps))
    raise ValueError(('missing service path', network['stations'][start]['name'], network['stations'][end]['name']))

# Snapshot rail ways omit node IDs, so only nearby vertices are joined. A
# directed-edge search forbids reversing at geometric crossings (the N02
# shortest path previously made a hairpin at both freight junctions).
def freight_route(start, end, bounds):
    nodes, cells, graph = [], {}, {}
    def node(point):
        column, row = int(point[1] * 87500 // 3), int(point[0] * 111320 // 3)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for index in cells.get((column + dx, row + dy), []):
                    if meters(nodes[index], point) < 3:
                        return index
        index = len(nodes)
        nodes.append(point)
        cells.setdefault((column, row), []).append(index)
        return index
    for x in range(int(bounds[1]*2), int(bounds[3]*2)+1):
        for y in range(int(bounds[0]*2), int(bounds[2]*2)+1):
            tile = ROOT / 'osm-2026-10-24' / f'{x}-{y}.json'
            if not tile.exists():
                continue
            for tracks in json.loads(tile.read_text()).values():
                for track in tracks:
                    points = [[track[i]/100000, track[i+1]/100000] for i in range(0,len(track),2)]
                    for a,b in zip(points,points[1:]):
                        if not all(bounds[0]<=p[0]<=bounds[2] and bounds[1]<=p[1]<=bounds[3] for p in (a,b)):
                            continue
                        left,right=node(a),node(b)
                        if left==right:
                            continue
                        length=meters(a,b)
                        graph.setdefault(left,{})[right]=length
                        graph.setdefault(right,{})[left]=length
    origin,destination=coordinate(start),coordinate(end)
    gate, radius = ([35.745,139.754],250) if origin[0]>35.7 else ([35.6138,139.732],90)
    starts=[i for i in range(len(nodes)) if meters(nodes[i],origin)<80]
    ends={i for i in range(len(nodes)) if meters(nodes[i],destination)<80}
    heap=[(meters(nodes[i],origin),-1,i,False) for i in starts]
    heapq.heapify(heap)
    best={(-1,i,False):meters(nodes[i],origin) for i in starts}
    previous={}
    result=None
    while heap:
        distance,before,current,passed=heapq.heappop(heap)
        state=(before,current,passed)
        if distance>best[state]:
            continue
        if current in ends and passed:
            result=state
            break
        for target,length in graph.get(current,{}).items():
            if target==before:
                continue
            cosine=1
            if before>=0:
                a,b,c=nodes[before],nodes[current],nodes[target]
                u=((b[0]-a[0])*111320,(b[1]-a[1])*87500)
                v=((c[0]-b[0])*111320,(c[1]-b[1])*87500)
                cosine=sum(x*y for x,y in zip(u,v))/(math.hypot(*u)*math.hypot(*v))
                if cosine<-.4:
                    continue
            total=distance+length+2*(1-cosine)
            next_state=(current,target,passed or meters(nodes[target],gate)<radius)
            if total>=best.get(next_state,float('inf')):
                continue
            best[next_state]=total
            previous[next_state]=state
            heapq.heappush(heap,(total,*next_state))
    if result is None:
        raise ValueError(('missing directed freight approach',start,end))
    points=[]
    while result in previous:
        points.append(nodes[result[1]])
        result=previous[result]
    points.append(nodes[result[1]])
    points.reverse()
    points=[origin,*points,destination]
    key=f'freight-{start}-{end}'
    index=next((i for i,g in enumerate(geometry) if g.get('serviceGeometry')==key),len(geometry))
    segment={'line':line_id,'points':points,'serviceGeometry':key,
             'source':'OSM geometry snapshot 2026-10-24; direction-constrained freight approach'}
    if index==len(geometry):
        geometry.append(segment)
    else:
        geometry[index]=segment
    return sum(meters(a,b) for a,b in zip(points,points[1:]))/1000,[[index,True]]

north_takasaki = '前橋 新前橋 井野 高崎問屋町 高崎 倉賀野 新町 神保原 本庄 岡部 深谷 籠原 熊谷 行田 吹上 北鴻巣 鴻巣 北本 桶川 北上尾 上尾 宮原 大宮'.split()
north_utsunomiya = '宇都宮 雀宮 石橋 自治医大 小金井 小山 間々田 野木 古河 栗橋 東鷲宮 久喜 新白岡 白岡 蓮田 東大宮 土呂 大宮'.split()
common = '大宮 浦和 赤羽 池袋 新宿 渋谷 恵比寿 大崎 西大井 武蔵小杉 新川崎 横浜 保土ヶ谷 東戸塚 戸塚 大船'.split()
south_odawara = '大船 藤沢 辻堂 茅ヶ崎 平塚 大磯 二宮 国府津 鴨宮 小田原'.split()
south_zushi = '大船 北鎌倉 鎌倉 逗子'.split()
sections = [(north_takasaki, {453, 409, 400}), (north_utsunomiya, {436}),
            (common, {436, 403, 433, 601, 600, 597}), (south_odawara, {433}), (south_zushi, {601, 390})]
seen = set()
for names, allowed in sections:
    for a, b in zip(names, names[1:]):
        start, end = station_id(a), station_id(b)
        key = tuple(sorted((start, end)))
        if key in seen:
            continue
        seen.add(key)
        if (a, b) == ('赤羽', '池袋'):
            distance, path = freight_route(start, end, (35.72, 139.70, 35.79, 139.775))
        elif (a, b) == ('大崎', '西大井'):
            distance, path = freight_route(start, end, (35.59, 139.70, 35.624, 139.745))
        else:
            distance, path = station_route(start, end, allowed)
        network['edges'].append({'a': start, 'b': end, 'line': line_id, 'km': round(distance, 4), 'path': path})
        for station in (start, end):
            if line_id not in network['stations'][station]['lines']:
                network['stations'][station]['lines'].append(line_id)
line['patterns'] = [
    {'id': 'takasaki-tokaido', 'name': '前橋–小田原',
     'stops': [network['stations'][station_id(name)]['id'] for name in north_takasaki + [stop for stop in common[1:] if stop not in {'西大井', '新川崎', '保土ヶ谷', '東戸塚'}] + south_odawara[1:]]},
    {'id': 'utsunomiya-yokosuka', 'name': '宇都宮–逗子',
     'stops': [network['stations'][station_id(name)]['id'] for name in north_utsunomiya + common[1:] + south_zushi[1:]]}
]
network['metadata']['lineCount'] = len(network['lines'])
network['metadata']['edgeCount'] = len(network['edges'])
(ROOT / 'network.json').write_text(json.dumps(network, ensure_ascii=False, separators=(',', ':')))
(ROOT / 'geometry.json').write_text(json.dumps(geometry, ensure_ascii=False, separators=(',', ':')))
print(f'Shonan-Shinjuku {line_id}: {len(seen)} unique sections, two patterns')
