#!/usr/bin/env python3
"""Write GTFS-format rail geography without inventing trips or departure times."""
import csv
import io
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public-japan/japan'
TARGET = ROOT / 'data/gtfs/japan-rail-geography.zip'
FALLBACK_COLORS = ('#7762b0','#26a597','#b26961','#4086b3','#ad733c','#a55485','#55884f','#766942')
N02_URL = 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-v3_1.html'


def read(name):
    return json.loads((DATA / name).read_text())


def route_id(line_id):
    return f'jp-{line_id}'


def table(archive, name, columns, rows):
    out = io.StringIO(newline='')
    writer = csv.writer(out, lineterminator='\n')
    writer.writerow(columns)
    writer.writerows(rows)
    entry = ZipInfo(name)
    entry.compress_type = ZIP_DEFLATED
    archive.writestr(entry, out.getvalue().encode('utf-8'))


def chains(sections):
    """Join consecutive sections of each line. Leave real branches as separate shapes."""
    nodes = {}
    for i, section in enumerate(sections):
        for end, point in enumerate((section[0], section[-1])):
            nodes.setdefault(tuple(point), []).append((i, end))
    used = set()
    terminals = [(i, end) for members in nodes.values() if len(members) != 2 for i, end in members]
    for index, end in terminals + [(i, 0) for i in range(len(sections))]:
        if index in used:
            continue
        path = []
        while index not in used:
            used.add(index)
            section = sections[index][::-1] if end else sections[index]
            path.extend(section[1:] if path else section)
            incident = nodes[tuple(path[-1])]
            if len(incident) != 2:
                break
            next_step = next(((candidate, side) for candidate, side in incident if candidate not in used), None)
            if not next_step:
                break
            index, end = next_step
        yield path


def main():
    network = read('network.json')
    diagram = read('diagram.json')
    source_colors = {row['id']: row['color'] for row in read('colors.json')['lines']}
    source_colors.update({354: '#246bb4', 435: '#15a38a', 408: '#6d79bd', 449: '#385d92', 588: '#385d92'})
    by_line = {}
    for lines, points in diagram['corridors']:
        for line in lines:
            by_line.setdefault(line, []).append(points)
    lines = [line for line in network['lines'] if line['id'] in by_line]
    operators = {operator: f'jp-agency-{i}' for i, operator in enumerate(sorted({line['operator'] for line in lines}))}
    shapes = []
    shape_rows = []
    for line, sections in sorted(by_line.items()):
        for i, path in enumerate(chains(sections)):
            shape = f'{route_id(line)}-shape-{i}'
            shapes.append((route_id(line), shape))
            shape_rows.extend((shape, lat, lng, seq) for seq, (lat, lng) in enumerate(path, 1))

    def route_color(line):
        color = source_colors[line['id']]
        if color == '#7e8994':
            value = 0
            for char in line['operator'] + ':' + line['name']:
                value = (value * 31 + ord(char)) & 0xffffffff
            color = FALLBACK_COLORS[value % len(FALLBACK_COLORS)]
        return color.lstrip('#').upper()

    def route_type(line):
        if ('地下鉄' in line['operator'] or line['operator'] in {
            '札幌市', '仙台市', '東京都', '横浜市', '名古屋市', '京都市', '神戸市', '福岡市', '大阪市高速電気軌道'
        }) and not any(prefix in line['name'] for prefix in ('荒川', '日暮里・舎人', '上野懸垂', '海岸線支線')):
            return 1
        if 'モノレール' in line['operator'] or 'モノレール' in line['name']:
            return 12
        if 'ケーブル' in line['name'] or '鋼索' in line['name'] or '登山ケーブル' in line['operator']:
            return 7
        if '軌道' in line['name'] or '市電' in line['name'] or line['operator'] == '広島電鉄':
            return 0
        return 2

    stop_links = sorted({(route_id(line), station['id']) for station in network['stations']
                         for line in station['lines'] if line in by_line})
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(TARGET, 'w') as archive:
        table(archive, 'agency.txt', ('agency_id','agency_name','agency_url','agency_timezone','agency_lang'),
              ((identifier, operator, N02_URL, 'Asia/Tokyo', 'ja') for operator, identifier in operators.items()))
        table(archive, 'routes.txt', ('route_id','agency_id','route_short_name','route_long_name','route_type','route_color'),
              ((route_id(line['id']), operators[line['operator']], line.get('code',''), line['name'],
                route_type(line), route_color(line)) for line in lines))
        table(archive, 'stops.txt', ('stop_id','stop_name','stop_lat','stop_lon'),
              ((station['id'],station['name'],station['lat'],station['lng']) for station in network['stations']))
        table(archive, 'shapes.txt', ('shape_id','shape_pt_lat','shape_pt_lon','shape_pt_sequence'), shape_rows)
        table(archive, 'route_shapes.txt', ('route_id','shape_id'), shapes)
        table(archive, 'route_stops.txt', ('route_id','stop_id'), stop_links)
    print(f'{len(lines)} routes, {len(network["stations"])} stations, {len(shapes)} shape parts')


if __name__ == '__main__':
    main()
