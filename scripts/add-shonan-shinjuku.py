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

# N02 station-to-station edges omit the junctions between legal lines.
# For the two freight approaches, traverse the original vertices themselves.
def freight_route(start, end, allowed, bounds):
    nodes, cells, graph = [], {}, {}
    def node(point):
        column, row = int(point[1] * 87500 // 12), int(point[0] * 111320 // 12)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for index in cells.get((column + dx, row + dy), []):
                    if meters(nodes[index], point) < 12:
                        return index
        index = len(nodes)
        nodes.append(point)
        cells.setdefault((column, row), []).append(index)
        return index
    for raw, segment in enumerate(geometry):
        if segment['line'] not in allowed or 'sourceSlice' in segment:
            continue
        points = segment['points']
        if not all(bounds[0] <= p[0] <= bounds[2] and bounds[1] <= p[1] <= bounds[3]
                   for p in (points[0], points[-1])):
            continue
        for index, (a, b) in enumerate(zip(points, points[1:])):
            left, right = node(a), node(b)
            length = meters(a, b)
            graph.setdefault(left, []).append((right, length, raw, index, True))
            graph.setdefault(right, []).append((left, length, raw, index, False))
    origin, destination = coordinate(start), coordinate(end)
    starts = [i for i, point in enumerate(nodes) if meters(point, origin) <= 200]
    ends = {i for i, point in enumerate(nodes) if meters(point, destination) <= 200}
    heap = [(meters(nodes[i], origin), i, []) for i in starts]
    heapq.heapify(heap)
    best = {i: meters(nodes[i], origin) for i in starts}
    result = None
    while heap:
        distance, current, path = heapq.heappop(heap)
        if distance > best[current]:
            continue
        if current in ends:
            result = path
            break
        for target, length, raw, index, forward in graph.get(current, []):
            total = distance + length
            if total >= best.get(target, float('inf')):
                continue
            best[target] = total
            heapq.heappush(heap, (total, target, path + [(raw, index, forward)]))
    if result is None:
        raise ValueError(('missing freight approach', start, end))
    groups = []
    for raw, index, forward in result:
        a, b = (index, index + 1) if forward else (index + 1, index)
        if groups and groups[-1][0] == raw and groups[-1][2] == a:
            groups[-1][2] = b
        else:
            groups.append([raw, a, b])
    slices = {tuple(segment['sourceSlice']): i for i, segment in enumerate(geometry) if 'sourceSlice' in segment}
    path, total = [], 0
    for raw, first, last in groups:
        low, high = sorted((first, last))
        original = geometry[raw]
        points = original['points'][low:high + 1]
        key = (raw, low, high)
        if low == 0 and high == len(original['points']) - 1:
            index = raw
        elif key in slices:
            index = slices[key]
        else:
            index = len(geometry)
            geometry.append({'line': original['line'], 'points': points, 'sourceSlice': list(key)})
            slices[key] = index
        path.append([index, first < last])
        total += sum(meters(a, b) for a, b in zip(points, points[1:])) / 1000
    return total, path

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
            distance, path = freight_route(start, end, {436, 403}, (35.72, 139.70, 35.79, 139.775))
        elif (a, b) == ('大崎', '西大井'):
            distance, path = freight_route(start, end, {403, 433}, (35.59, 139.70, 35.624, 139.745))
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
