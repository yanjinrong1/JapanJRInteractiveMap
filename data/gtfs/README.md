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

## JR East route timetables · December 2026

`jreast-<group>-2026-12.zip` contains the remaining feeds captured from the
[JR East digital timetable index](https://timetables.jreast.co.jp/2612/).
The 70 numbered feeds plus the two curated Chuo Rapid and Shonan–Shinjuku
feeds contain 27,819 timetable trip records and 413,951 stop times. The 102
supplement adds only limited expresses omitted from the curated service.
The 023 N’EX feed takes precedence over the partial columns in 213 for simulation.
The 223 and 101 sheets include Fuji Excursion and Shuzenji branch calls from
individual JR East train pages. The Nikko and Kinugawa through services in
102 include the Tobu stops. Individual source links accompany the extra rows
in the raw snapshots or `izu.json`.

The source snapshots are preserved in `sources/jreast-2026-12-raw/` and
normalized per group in `sources/jreast-<group>-2026-12.json`. The importer
and its result summary are `scripts/import-jreast-2026-12.py` and
`sources/jreast-2026-12-import-report.json`. The report lists every captured
group, sheet count, matched stops, trips, and source-line gaps. Route coverage
was checked against the [JR East route list](https://ja.wikipedia.org/wiki/東日本旅客鉄道#路線);
combined route pages remain grouped as published. Group 699 is excluded
because it is Tobu Railway. BRT-only trips are omitted from the combined
groups 267 and 269, while their conventional rail trips are retained, as
requested. Freight-only corridors without passenger timetable service are
outside these feeds.

The raw capture contains 280 pages for the 70 new groups. Six Shinkansen
snapshots have a single missing source line (line 12); it is a blank line in
the JR East page text, not a timetable row. All four sheets are present for
every new group, and there are no unmatched in-scope stops or over-wide table
rows. The GTFS feeds use the map's existing station IDs; newer stations that
were not in the older map extract are added locally using the source OSM
snapshot or the published station location.

To recreate the new feeds:

```sh
python scripts/import-jreast-2026-12.py
npm run data:jr-simulation
```

## Kobe Electric Railway (Shintetsu) · 250315

[Operator timetable](https://www.shintetsu.co.jp/railway/schedule/) ·
[GTFS Schedule](shintetsu-20250315.zip) · 47 stops, 654 weekday trips and
635 Saturday/holiday trips. The website and simulator share the three
`sources/shintetsu-*.json` files. Each sheet records its PDF URL.

Run `python scripts/export-shintetsu.py` with PyMuPDF 1.26.6. The optional
first argument is a PDF cache directory (default `.cache/shintetsu-250315`).
The extractor uses the row layout of the ten PDFs under `table/250315/`.
It normalizes seven clocks printed with a semicolon in the holiday tables.
Review the row layout when changing editions.

Routes distinguish branch and service class. Local services share the red KB line color.
Other route colors follow the service class in the operator PDFs. Through trains keep a single
trip across junctions. The Kobe Kosoku section is included in the Arima/Sanda
and Ao tables. Station IDs and coordinates come from the project network.
Trip IDs are internal because the source has no public train numbers.
A single published clock supplies both GTFS times. The site preserves separate
arrival and departure rows and distinguishes skipped stops from other branches.
The calendar applies these templates to December 2026, using the project's
weekend and December 30–31 convention. This is a simulation snapshot, not an
operator-issued calendar for that month.

## JR East simulation

Run `npm run data:jr-simulation` after changing a GTFS feed or diagram
geometry. It reads the rendered route definitions via Node and writes the
viewport index in `src/jr-index.json` and static day files under
`public-japan/japan/simulation/`. The Yamanote and Shintetsu files still
come from the Vite plugin. Timetables use the December 2026 service calendar.
Only service-day slices covering the viewport are fetched.

A route stores the two stop names, a sequence of [line ID, fragment ordinal,
start vertex, end vertex] and metres. Fractional indices project to segments.
A train stores the published number, name, day mask, first departure, a flat
list of [route index, arrival, departure] triples, and coupling metadata.
Times are service-day minutes. A positive day mask lists inclusions, a negative
mask records exceptions, and an empty list runs on every day of that sheet.

### Keikyu, December 2026

[Official all-line PDF](https://www.keikyu.co.jp/ride/kakueki/pdf/schedule_all.pdf), effective 2026-11-21. Run `python3 scripts/import-keikyu.py schedule_all.pdf` with PyMuPDF, fonttools and the project's Node dependencies. The importer checks the PDF digest because the publisher reuses the URL and the parser uses edition-specific row positions. It regenerates the ZIP, three timetable sources, both simulation days and the spatial index.

The 3,510 source columns yield 2,585 trips. Each through trip uses one primary route. The extra files `source_columns.txt` and `train_changes.txt` map trips to PDF pages/columns and record the number and grade effective on departure from each change stop. The calendar assumes weekend service on December 30–31. The connecting timetable is partial. Missing times on Asakusa, Keisei and connecting routes do not establish nonstop service. Do not count these trips again when importing full operator feeds.
