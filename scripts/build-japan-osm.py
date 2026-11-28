#!/usr/bin/env python3
"""Build a versioned Japanese rail SQLite database from OSM or a documented snapshot."""

import argparse
from collections import Counter
from contextlib import closing
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3
from tempfile import TemporaryDirectory
import unicodedata

TRACK_TYPES = {'rail', 'subway', 'light_rail', 'tram', 'monorail', 'narrow_gauge', 'funicular'}
SERVICE_TYPES = {'train', 'subway', 'light_rail', 'tram', 'monorail', 'funicular'}
FACILITY_TYPES = {'station', 'halt', 'tram_stop', 'stop', 'platform'}
ATLAS_REPO = 'https://github.com/Maar10Herr/japan-rail-water-atlas'
OSM_SOURCE = 'https://download.geofabrik.de/asia/japan.html'

SCHEMA = """
PRAGMA foreign_keys=ON;
PRAGMA user_version=1;
CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE track (
    osm_id INTEGER PRIMARY KEY, mode TEXT NOT NULL, name TEXT, operator TEXT,
    coordinates_json TEXT NOT NULL, tags_json TEXT NOT NULL
);
CREATE VIRTUAL TABLE track_bounds USING rtree(osm_id, west, east, south, north);
CREATE TABLE osm_node (osm_id INTEGER PRIMARY KEY, lon REAL NOT NULL, lat REAL NOT NULL, tags_json TEXT NOT NULL);
CREATE TABLE track_node (
    way_id INTEGER NOT NULL REFERENCES track, sequence INTEGER NOT NULL,
    node_id INTEGER NOT NULL REFERENCES osm_node, PRIMARY KEY (way_id, sequence)
) WITHOUT ROWID;
CREATE INDEX tracks_at_node ON track_node (node_id, way_id);
CREATE TABLE station (
    object_type TEXT NOT NULL, osm_id INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT,
    operator TEXT, lon REAL NOT NULL, lat REAL NOT NULL, tags_json TEXT NOT NULL,
    PRIMARY KEY (object_type, osm_id)
) WITHOUT ROWID;
CREATE INDEX station_by_name ON station (name);
CREATE INDEX station_by_longitude ON station (lon, lat);
CREATE TABLE relation (
    osm_id INTEGER PRIMARY KEY, kind TEXT NOT NULL, mode TEXT, name TEXT, operator TEXT, tags_json TEXT NOT NULL
);
CREATE TABLE relation_member (
    relation_id INTEGER NOT NULL REFERENCES relation, sequence INTEGER NOT NULL,
    object_type TEXT NOT NULL, osm_id INTEGER NOT NULL, role TEXT NOT NULL,
    PRIMARY KEY (relation_id, sequence)
) WITHOUT ROWID;
CREATE INDEX relations_with_member ON relation_member (object_type, osm_id);
CREATE VIEW service_tracks AS
    SELECT r.osm_id AS service_id, m.sequence, m.osm_id AS way_id, m.role
    FROM relation r JOIN relation_member m ON m.relation_id=r.osm_id
    JOIN track t ON m.object_type='w' AND t.osm_id=m.osm_id
    WHERE r.kind='passenger_route';
CREATE VIEW station_groups AS
    SELECT r.osm_id AS group_id, r.kind, m.sequence, m.object_type, m.osm_id, m.role
    FROM relation r JOIN relation_member m ON m.relation_id=r.osm_id
    WHERE r.kind IN ('stop_area', 'stop_area_group');
"""


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def sha256(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def put_track(db, osm_id, mode, name, operator, points, tags):
    if len(points) < 2:
        return False
    db.execute('INSERT INTO track VALUES (?, ?, ?, ?, ?, ?)',
               (osm_id, mode, name, operator, packed(points), packed(tags)))
    longitudes, latitudes = zip(*points)
    db.execute('INSERT INTO track_bounds VALUES (?, ?, ?, ?, ?)',
               (osm_id, min(longitudes), max(longitudes), min(latitudes), max(latitudes)))
    return True


def put_station(db, object_type, osm_id, kind, name, operator, point, tags):
    db.execute('INSERT INTO station VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
               (object_type, osm_id, kind, name, operator, *point, packed(tags)))


def read_gzip(path):
    with gzip.open(path, 'rt', encoding='utf-8') as source:
        return json.load(source)


def load_atlas(db, folder):
    ways_path = folder / 'network.geojson.gz'
    station_path = folder / 'atlas.json.gz'
    manifest_path = folder / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    hashes = {path.name: sha256(path) for path in (ways_path, station_path, manifest_path)}
    for path in (ways_path, station_path):
        if hashes[path.name] != manifest['files'][f'data/{path.name}']['sha256']:
            raise ValueError(f'Atlas checksum does not match its manifest: {path.name}')
    features = read_gzip(ways_path)['features']
    feature_modes = {'jr', 'private', 'metro', 'shinkansen', 'tram', 'guideway', 'monorail',
                     'light_rail', 'agtram', 'funicular', 'cable'}
    for feature in features:
        props = feature['properties']
        geometry = feature['geometry']
        if (props.get('source') != 'OpenStreetMap' or props.get('mode') not in feature_modes
                or geometry['type'] != 'LineString' or not re.fullmatch(r'w[0-9]+', props['id'])):
            continue
        put_track(db, int(props['id'][1:]), props['mode'], props.get('name'),
                  props.get('operator'), geometry['coordinates'], props)
    for station in read_gzip(station_path)['search']:
        if (station.get('mode') not in feature_modes or station.get('point_only')
                or station.get('name_source') != 'OpenStreetMap / ferry inventory'
                or not re.fullmatch(r'[nwr][0-9]+', station['id'])):
            continue
        object_type, osm_id = station['id'][0], int(station['id'][1:])
        put_station(db, object_type, osm_id, 'atlas_facility', station['n'],
                    station.get('o'), station['xy'], station)
    return {
        'input_kind': 'atlas_snapshot', 'source_url': ATLAS_REPO,
        'source_timestamp': manifest['baselines']['osm'],
        'inputs_sha256': hashes,
        'osm_node_topology': False, 'ordered_service_relations': False,
        'station_transfer_relations': False, 'production_ready': False,
    }


def facility_kind(tags):
    railway = tags.get('railway')
    public_transport = tags.get('public_transport')
    if railway in FACILITY_TYPES:
        return railway
    if public_transport in {'station', 'stop_position', 'platform'} and any(
        tags.get(mode) == 'yes' for mode in SERVICE_TYPES
    ):
        return public_transport
    return None


def load_pbf(db, path, source_url):
    import osmium

    node_ids = set()
    facility_tags = (
        *(('railway', tag) for tag in FACILITY_TYPES),
        ('public_transport', 'station'), ('public_transport', 'stop_position'), ('public_transport', 'platform'),
    )

    def relevant_ways():
        tags_to_keep = osmium.filter.TagFilter(
            *(('railway', tag) for tag in TRACK_TYPES), *facility_tags
        )
        for way in osmium.FileProcessor(str(path), osmium.osm.WAY).with_filter(tags_to_keep):
            tags = dict(way.tags)
            if tags.get('railway') in TRACK_TYPES or facility_kind(tags):
                yield way, tags

    for way, _ in relevant_ways():
        node_ids.update(node.ref for node in way.nodes)
    coordinates = {}
    selected_nodes = osmium.filter.IdFilter(node_ids)
    # Read chosen track nodes and station nodes in separate filtered passes.
    with osmium.io.Reader(str(path), osmium.osm.NODE) as reader:
        class Nodes(osmium.SimpleHandler):
            def node(self, node):
                point = (node.location.lon, node.location.lat)
                tags = dict(node.tags)
                coordinates[node.id] = point
                db.execute('INSERT INTO osm_node VALUES (?, ?, ?, ?)', (node.id, *point, packed(tags)))
        osmium.apply(reader, selected_nodes, Nodes())
    with osmium.io.Reader(str(path), osmium.osm.NODE) as reader:
        class Stations(osmium.SimpleHandler):
            def node(self, node):
                tags = dict(node.tags)
                kind = facility_kind(tags)
                if kind:
                    put_station(db, 'n', node.id, kind, tags.get('name'), tags.get('operator'),
                                (node.location.lon, node.location.lat), tags)
        osmium.apply(reader, osmium.filter.TagFilter(*facility_tags), Stations())

    missing_ways = 0
    for way, tags in relevant_ways():
        refs = [node.ref for node in way.nodes]
        if len(refs) < 2 or any(ref not in coordinates for ref in refs):
            if tags.get('railway') in TRACK_TYPES:
                missing_ways += 1
            continue
        points = [coordinates[ref] for ref in refs]
        if tags.get('railway') in TRACK_TYPES:
            put_track(db, way.id, tags['railway'], tags.get('name'), tags.get('operator'), points, tags)
            db.executemany('INSERT INTO track_node VALUES (?, ?, ?)',
                           ((way.id, sequence, ref) for sequence, ref in enumerate(refs)))
        kind = facility_kind(tags)
        if kind:
            unique = list(dict.fromkeys(points))
            center = tuple(sum(axis) / len(unique) for axis in zip(*unique))
            put_station(db, 'w', way.id, kind, tags.get('name'), tags.get('operator'), center, tags)

    relation_filter = osmium.filter.TagFilter(
        *(('route', mode) for mode in SERVICE_TYPES | {'railway', 'tracks'}),
        ('public_transport', 'stop_area'), ('public_transport', 'stop_area_group'),
        ('type', 'route_master'),
    )
    with osmium.io.Reader(str(path), osmium.osm.RELATION) as reader:
        class Relations(osmium.SimpleHandler):
            def relation(self, relation):
                tags = dict(relation.tags)
                mode = tags.get('route') or tags.get('route_master')
                kind = tags.get('public_transport')
                if kind not in {'stop_area', 'stop_area_group'}:
                    if tags.get('type') == 'route_master' and mode in SERVICE_TYPES:
                        kind = 'route_master'
                    elif mode in SERVICE_TYPES:
                        kind = 'passenger_route'
                    elif mode in {'railway', 'tracks'}:
                        kind = 'infrastructure_route'
                    else:
                        return
                db.execute('INSERT INTO relation VALUES (?, ?, ?, ?, ?, ?)',
                           (relation.id, kind, mode, tags.get('name'), tags.get('operator'), packed(tags)))
                db.executemany('INSERT INTO relation_member VALUES (?, ?, ?, ?, ?)',
                               ((relation.id, i, m.type, m.ref, m.role) for i, m in enumerate(relation.members)))
        osmium.apply(reader, relation_filter, Relations())
    with osmium.io.Reader(str(path)) as reader:
        timestamp = reader.header().get('osmosis_replication_timestamp')
    return {
        'input_kind': 'raw_osm', 'source_url': source_url,
        'source_timestamp': timestamp or None, 'inputs_sha256': {path.name: sha256(path)},
        'osm_node_topology': True, 'ordered_service_relations': True,
        'station_transfer_relations': True, 'production_ready': False,
        'tracks_skipped_missing_nodes': missing_ways,
    }


PILOTS = {
    'kanda': {
        'bounds': (139.7615, 35.6801, 139.7784, 35.702),
        'stations': ('東京', '神田', '秋葉原', '御茶ノ水'),
        'track_names': ('中央本線', '京浜東北線', '山手線', '銀座線'),
    },
    'shinjuku': {
        'bounds': (139.6906, 35.6795, 139.7131, 35.702),
        'stations': ('新宿', '新宿西口', '西武新宿', '代々木', '新宿三丁目'),
        'track_names': ('中央本線', '山手線', '山手貨物線', '小田急', '京王', '丸ノ内線'),
    },
    'matsuura': {
        'bounds': (129.62, 33.17, 129.75, 33.35),
        'stations': ('神田', '吉井', '清峰高校前'),
        'track_names': ('西九州線',),
    },
}


def audit(db, provenance):
    results = {}
    for key, pilot in PILOTS.items():
        west, south, east, north = pilot['bounds']
        tracks = db.execute(
            '''SELECT t.name FROM track t JOIN track_bounds b USING (osm_id)
               WHERE b.east>=? AND b.north>=? AND b.west<=? AND b.south<=?''',
            (west, south, east, north),
        ).fetchall()
        stations = db.execute(
            '''SELECT name, operator, lon, lat, object_type || osm_id FROM station
               WHERE lon BETWEEN ? AND ? AND lat BETWEEN ? AND ? ORDER BY name, operator, osm_id''',
            (west, east, south, north),
        ).fetchall()
        names = Counter(name for name, *_ in stations)
        results[key] = {
            'bounds': pilot['bounds'],
            'ways_in_bounds': len(tracks),
            'expected_track_name_matches': {
                target: sum(target in (name or '') for (name,) in tracks) for target in pilot['track_names']
            },
            'expected_station_object_counts': {name: names[name] for name in pilot['stations']},
            'expected_station_objects': [
                dict(zip(('name', 'operator', 'lon', 'lat', 'osm_id'), row))
                for row in stations if row[0] in pilot['stations']
            ],
        }
    return {
        'provenance': provenance,
        'counts': {table: db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
                   for table in ('track', 'osm_node', 'track_node', 'station', 'relation',
                                 'relation_member', 'service_tracks', 'station_groups')},
        'services_by_type': dict(db.execute('SELECT kind, COUNT(*) FROM relation GROUP BY kind')),
        'sqlite_integrity_check': db.execute('PRAGMA integrity_check').fetchone()[0],
        'pilots': results,
    }



def baseline_coverage(db, path):
    """Compare station identity by name and distance without creating transfers."""
    def normalize(name):
        return ''.join(unicodedata.normalize('NFKC', name).split())

    points_by_name = {}
    for name, lon, lat in db.execute("SELECT name, lon, lat FROM station WHERE name IS NOT NULL"):
        points_by_name.setdefault(normalize(name), []).append((lon, lat))
    stations = json.loads(path.read_text())['stations']
    counts = Counter()
    unmatched = []
    for station in stations:
        lon, lat = station['lng'], station['lat']
        east_meters = 111320 * math.cos(math.radians(lat))
        candidates = points_by_name.get(normalize(station['name']), [])
        nearest = min((math.hypot((x - lon) * east_meters, (y - lat) * 111320)
                       for x, y in candidates), default=math.inf)
        if nearest <= 250:
            counts['within_250m'] += 1
        elif nearest <= 500:
            counts['between_250_and_500m'] += 1
        else:
            counts['no_same_name_within_500m'] += 1
            unmatched.append({'id': station['id'], 'name': station['name'], 'lon': lon, 'lat': lat})
    return {
        'baseline_sha256': sha256(path),
        'baseline_station_groups': len(stations),
        'method': 'NFKC exact name and nearest OSM station object; coverage metric only',
        'counts': dict(counts),
        'unmatched_examples': unmatched[:25],
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--pbf', type=Path, help='Local Geofabrik OSM PBF or OSM XML (requires osmium)')
    source.add_argument('--atlas-dir', type=Path, help='Extracted Japan Rail & Water Atlas data directory')
    parser.add_argument('--source-url', default=OSM_SOURCE, help='Source URL for --pbf provenance')
    parser.add_argument('--output-dir', type=Path, required=True)
    parser.add_argument('--baseline-network', type=Path, help='Optional N02 network.json for the station coverage audit')
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output_dir) as temp:
        temp = Path(temp)
        with closing(sqlite3.connect(temp / 'japan-osm.sqlite3')) as db, db:
            db.executescript(SCHEMA)
            provenance = load_pbf(db, args.pbf, args.source_url) if args.pbf else load_atlas(db, args.atlas_dir)
            provenance.update(license='ODbL-1.0', attribution='© OpenStreetMap contributors',
                              license_url='https://www.openstreetmap.org/copyright', schema_version=1)
            db.executemany('INSERT INTO metadata VALUES (?, ?)',
                           ((key, packed(value)) for key, value in provenance.items()))
            report = audit(db, provenance)
            if args.baseline_network:
                report['baseline_station_coverage'] = baseline_coverage(db, args.baseline_network)
            if report['sqlite_integrity_check'] != 'ok' or db.execute('PRAGMA foreign_key_check').fetchone():
                raise RuntimeError('Database integrity check failed')
            if not report['counts']['track'] or not report['counts']['station']:
                raise RuntimeError('Input contains no supported rail tracks or stations')
            db.commit()
            db.execute('ANALYZE')
        (temp / 'audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
        for name in ('japan-osm.sqlite3', 'audit.json'):
            os.replace(temp / name, args.output_dir / name)
    print(json.dumps(report['counts'], ensure_ascii=False))


if __name__ == '__main__':
    main()
