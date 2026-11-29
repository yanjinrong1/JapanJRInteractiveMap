# Japan railway geography

`japan-rail-geography.zip` is a geometry-only GTFS-format archive generated from the nationwide diagram. It contains the standard `agency.txt`, `routes.txt`, `stops.txt` and `shapes.txt` tables. The supplemental `route_shapes.txt` and `route_stops.txt` link routes to shapes and station groups. Stop links are unordered and can include infrastructure-backed lines where verified stopping patterns are unavailable.

The N02-22 input has no passenger timetable. The archive contains no trips, calendars, frequencies or stop times, and cannot be loaded as a complete GTFS Schedule feed. The fallback agency URLs point to the geographic data source. Track references and the schematic transformations do not establish operational connectivity.

From the checkout root:

```sh
node scripts/build-japan-diagram.mjs
python scripts/export-japan-gtfs.py
```

Sources: [MLIT N02-22](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-v3_1.html) and the documented passenger service mappings in `scripts/build-japan-network.py`. Geometry is the shared geographic spine, before the browser adds parallel screen-space offsets.

Shape continuity follows consecutive N02 route segments and explicit same-route
station connections. Corridor matching adjusts geographic samples and parallel
line positions but does not determine connectivity or split a through line.

The Shonan–Shinjuku service includes two patterns in the extension tables
`route_patterns.txt` and `pattern_stops.txt`. Both patterns use one JS route
and share the same geographic shapes through the central corridor.
