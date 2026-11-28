# Japan OSM railway database

`scripts/build-japan-osm.py` writes a standalone SQLite database and a JSON audit. The existing N02 application assets are independent of this build.

## Build from original OSM

Install Python 3.12 and pyosmium 4.3.2. Download the nationwide Japan PBF from [Geofabrik](https://download.geofabrik.de/asia/japan.html), then run from the repository:

```sh
python -m pip install osmium==4.3.2
python scripts/build-japan-osm.py \
  --pbf /path/to/japan-latest.osm.pbf \
  --baseline-network public-japan/japan/network.json \
  --output-dir /path/to/japan-osm-data
```

The build retains ordered OSM node IDs for ways, track tags such as bridge and tunnel, separately identified station objects, and ordered route, route master, stop area and stop area group members. A shared track node is a topology signal. A geometric crossing alone creates no connection. OSM route relations and station groups are evidence records and can contain gaps or direction variants.

## Build the geometry snapshot

Use the `data` directory from [Japan Rail & Water Atlas](https://github.com/Maar10Herr/japan-rail-water-atlas/tree/a96fb30c93b3614746432101a0dfdd1380065e57/data).

```sh
python scripts/build-japan-osm.py \
  --atlas-dir /path/to/japan-rail-water-atlas/data \
  --baseline-network public-japan/japan/network.json \
  --output-dir /path/to/japan-osm-data
```

Atlas mode checks the source manifests and imports OSM-attributed rail geometry and station objects. Its files omit original track node IDs and ordered OSM relations, so those tables are empty in this mode. Atlas mode is suitable for geometric comparison and station coverage review.

## Read the output

- `track` stores OSM ways and WGS84 coordinates in longitude/latitude order. `track_bounds` is its bounding-box index.
- `station` identifies each facility by OSM object type and ID. Station names are display fields.
- `track_node` preserves true OSM node identity and way order when importing raw OSM.
- `service_tracks` and `station_groups` expose imported relation membership.
- `audit.json` includes source checksums, SQLite integrity, and station and track checks in Kanda, Shinjuku and on the Matsuura Railway. The optional N02 comparison measures nearby exact-name matches and does not establish equivalent stops or validate transfers.

A production cutover needs the nationwide raw import and coverage checks for service continuity, stop order and passenger transfers. Sample routes should be checked with operator information, including through services at Shinjuku.

Rail data © OpenStreetMap contributors, licensed under the [Open Database License (ODbL 1.0)](https://www.openstreetmap.org/copyright). The geometry snapshot is derived from Japan Rail & Water Atlas. The published database records exact input hashes in its metadata.

## Export the map display

`scripts/export-japan-osm-display.py` takes the SQLite output and writes a national overview, local detail tiles and matching station coordinates. For this dated snapshot, the static assets are tracked at `public-japan/japan/osm-2026-10-24/`.

```sh
python scripts/export-japan-osm-display.py /path/to/japan-osm.sqlite3 public-japan/japan/osm-2026-10-24
```

The browser loads detailed rail ways for the current view and uses N02 for station selection, route calculation and highlighted route geometry.
