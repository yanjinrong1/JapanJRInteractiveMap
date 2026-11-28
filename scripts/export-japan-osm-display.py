#!/usr/bin/env python3
"""Export independently loadable OSM track display tiles from the Japan SQLite build."""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import sqlite3
from contextlib import closing

COLORS = {
    'default': '#8594a2', 'private': '#bea2e9', 'metro': '#7197b0', 'shinkansen': '#5d88ce',
    'rapid': '#f15a22', 'local': '#ffd400', 'yamanote': '#80c241',
    'keihin': '#00b2e5', 'tohoku': '#f68b1e', 'freight': '#00ac9a',
}
TILE_SCALE = 2
PRECISION = 100000


def group(mode, name):
    if mode in ('private', 'metro', 'shinkansen'):
        return mode
    for key, needles in (
        ('local', ('中央緩行', '総武緩行', '中央・総武')), ('rapid', ('中央本線', 'JR中央線')),
        ('freight', ('山手貨物', '湘南新宿', '埼京')), ('yamanote', ('山手線',)),
        ('keihin', ('京浜東北',)), ('tohoku', ('東北本線', '上野東京')),
    ):
        if any(needle in name for needle in needles):
            return key
    return 'default'


def encoded(points):
    out = []
    for lon, lat in points:
        xy = round(lat * PRECISION), round(lon * PRECISION)
        if not out or xy != tuple(out[-2:]):
            out.extend(xy)
    return out


def overview_points(line):
    # Decimate intermediate points below the national view's visual resolution.
    keep = line[:2]
    for i in range(2, len(line) - 2, 2):
        point = line[i:i+2]
        if math.hypot(point[0] - keep[-2], point[1] - keep[-1]) >= 75:
            keep.extend(point)
    return keep + line[-2:]


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('database', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    overview = defaultdict(list)
    tiles = defaultdict(lambda: defaultdict(list))
    anchors = defaultdict(list)
    with closing(sqlite3.connect(args.database)) as db:
        snapshot = json.loads(db.execute("SELECT value FROM metadata WHERE key='source_timestamp'").fetchone()[0])
        for mode, name, coordinates in db.execute('SELECT mode, name, coordinates_json FROM track ORDER BY osm_id'):
            line = encoded(json.loads(coordinates))
            if len(line) < 4:
                continue
            color = COLORS[group(mode, name or '')]
            overview[color].append(overview_points(line))
            west, east = min(line[1::2]), max(line[1::2])
            south, north = min(line[::2]), max(line[::2])
            for x in range(west * TILE_SCALE // PRECISION, east * TILE_SCALE // PRECISION + 1):
                for y in range(south * TILE_SCALE // PRECISION, north * TILE_SCALE // PRECISION + 1):
                    tiles[f'{x}-{y}'][color].append(line)
        for name, operator, lon, lat in db.execute('SELECT name, operator, lon, lat FROM station ORDER BY osm_id'):
            if name:
                anchors[name].append([round(lat, 6), round(lon, 6), operator or ''])
    for tile, tracks in tiles.items():
        write(args.output / f'{tile}.json', tracks)
    write(args.output / 'overview.json', {
        'snapshot': snapshot, 'precision': PRECISION, 'tileScale': TILE_SCALE,
        'tiles': sorted(tiles), 'tracks': overview, 'stations': anchors,
        'license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors',
        'source': 'https://github.com/Maar10Herr/japan-rail-water-atlas',
    })


if __name__ == '__main__':
    main()
