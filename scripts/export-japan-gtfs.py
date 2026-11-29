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


def main():
    network = read('network.json')
    diagram = read('diagram.json')
    identities = {line['id']: line for line in read('colors.json')['lines']}
    by_line = {}
    for line, _, _, points in diagram['routes']:
        by_line.setdefault(line, []).append(points)
    lines = [line for line in network['lines'] if line['id'] in by_line]
    operators = {operator: f'jp-agency-{i}' for i, operator in enumerate(sorted({line['operator'] for line in lines}))}
    shapes = []
    shape_rows = []
    for line, sections in sorted(by_line.items()):
        for i, path in enumerate(sections):
            shape = f'{route_id(line)}-shape-{i}'
            shapes.append((route_id(line), shape))
            shape_rows.extend((shape, lat, lng, seq) for seq, (lat, lng, _) in enumerate(path, 1))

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
              ((route_id(line['id']), operators[line['operator']], identities[line['id']]['code'], line['name'],
                route_type(line), identities[line['id']]['diagramColor'].lstrip('#').upper()) for line in lines))
        table(archive, 'stops.txt', ('stop_id','stop_name','stop_lat','stop_lon'),
              ((station['id'],station['name'],station['lat'],station['lng']) for station in network['stations']))
        table(archive, 'shapes.txt', ('shape_id','shape_pt_lat','shape_pt_lon','shape_pt_sequence'), shape_rows)
        table(archive, 'route_shapes.txt', ('route_id','shape_id'), shapes)
        table(archive, 'route_stops.txt', ('route_id','stop_id'), stop_links)
        patterns = [(line, pattern) for line in lines for pattern in line.get('patterns', [])]
        if patterns:
            table(archive, 'route_patterns.txt', ('route_id','pattern_id','pattern_name'),
                  ((route_id(line['id']), pattern['id'], pattern['name']) for line, pattern in patterns))
            table(archive, 'pattern_stops.txt', ('pattern_id','stop_id','stop_sequence'),
                  ((pattern['id'], stop, sequence) for _, pattern in patterns
                   for sequence, stop in enumerate(pattern['stops'], 1)))
    print(f'{len(lines)} routes, {len(network["stations"])} stations, {len(shapes)} shape parts')


if __name__ == '__main__':
    main()
