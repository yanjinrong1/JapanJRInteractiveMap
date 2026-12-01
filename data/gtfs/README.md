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

## JR East Chūō Rapid · December 2026

[`jreast-chuo-rapid-2026-12.zip`](jreast-chuo-rapid-2026-12.zip) is a standalone
GTFS Schedule feed for the 24 stations from Tokyo to Takao. It contains 1,086
trip records and 19,780 stop times, with service dates from December 1 to 31,
2026. The daily down train `449T` is published on both sheets and is stored once.

| Schedule | Down | Up |
| --- | ---: | ---: |
| Weekday | 294 | 287 |
| Saturday and holidays | 255 | 251 |

Counts by schedule include `449T` on both applicable day types. The feed
includes Rapid, Chūō Special Rapid, Ōme Special Rapid, commuter services, and
Holiday Rapid Okutama. The Musashino service and limited express trains in the
same tables are outside the JC feed. Through trains retain their published
destination when available. Stop times cover Tokyo–Takao only.

December 30 and 31 use the holiday schedule. The separately announced New
Year's Eve overnight extras were published with approximate endpoint times and
are outside this feed. Stops shown as passing or outside the itinerary are
omitted. Where the source shows one time per stop, both GTFS time fields use
that value. Late-night times use the GTFS service-day notation after `24:00:00`.

JR East source tables: [weekday down](https://timetables.jreast.co.jp/2612/timetable-v/658d1.html),
[weekday up](https://timetables.jreast.co.jp/2612/timetable-v/658u1.html),
[holiday down](https://timetables.jreast.co.jp/2612/timetable-v/658d2.html),
[holiday up](https://timetables.jreast.co.jp/2612/timetable-v/658u2.html).
See [JR East's winter timetable notice](https://www.jreast.co.jp/press/2026/20261022_ho.pdf#page=8)
for the year-end dates. The archive reuses the station IDs from the Japan map.
Its normalized source data is in `sources/jreast-chuo-rapid-2026-12.json`.
That snapshot preserves the source's pass-through, bypass, and out-of-trip
markers for the website. The GTFS export skips those cells as non-stops.

```sh
python scripts/export-jreast-chuo-gtfs.py
```

## JR East Shōnan–Shinjuku · December 2026

[`jreast-shonan-shinjuku-2026-12.zip`](jreast-shonan-shinjuku-2026-12.zip)
contains 263 trip records and 4,123 stop times at 20 timed stations. The
weekday sheets have 67 southbound and 67 northbound trains, and the holiday
sheets have 64 in each direction. The extra trip record is the northbound
`2828Y` schedule variant, active only on December 3, 4, 11, 18, 24, 25, 28 and
29. Its underlying regular trip is excluded on those dates. December 30 and
31 use the holiday calendars.

This feed covers the four linked line sheets (Ōmiya–Shinjuku–Ōfuna and their
published rows for Oyama, Kumagaya, Fujisawa and Kamakura). It retains the
published origin and through destination in the timetable; stop times outside
the sheets are not extrapolated. The source's Shinagawa bypass row is
retained in the website table. The feed contains the JS regular passenger
services, and excludes limited express and date variants outside December.
Separate arrival and departure times at Shinjuku are retained in GTFS.

JR East source sheets: [weekday southbound](https://timetables.jreast.co.jp/2612/timetable-v/102d1.html),
[weekday northbound](https://timetables.jreast.co.jp/2612/timetable-v/102u1.html),
[holiday southbound](https://timetables.jreast.co.jp/2612/timetable-v/102d2.html),
[holiday northbound](https://timetables.jreast.co.jp/2612/timetable-v/102u2.html).

```sh
python scripts/export-jreast-shonan-gtfs.py
```
