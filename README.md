# 日本铁路互动地图 · Japan Interactive Rail Map

Japan edition of [ChinaRailMap](https://github.com/yanjinrong1/ChinaRailMap), retaining its Leaflet / MapLibre workspace, sidebar, map tools, draggable legend, mobile sheet and language switch.

## Implemented

- All 9,048 N02 station groups and the national railway network load immediately. Stations use white circles with black outlines, at every zoom level.
- 606 physical lines / passenger systems. Independent Tokyo and Kansai passenger systems have separate identities and parallel rendering on shared geometry. Tokyo includes JY, JK, JU/JT, JC, JB, JA and JO; Kansai includes JR Kyoto/Biwako, Kobe and Takarazuka.
- Search or click an origin and destination to compute the shortest geographic rail distance, with station-group transfers. Equal-distance alternatives prefer fewer line changes. Results show the itinerary, interchange stations, distance and source station sequence. Reverse and clear controls retain the previous project's behavior.
- JR East symbol is provisional branding. Colors reference official JR East / JR West passenger maps; web HEX values and references are available in `public-japan/japan/colors.json` and the information panel. Unverified lines remain gray and Shinkansen uses reference blue. These are not claimed to be official published RGB standards.

## Data and limits

Source: MLIT National Land Numerical Information **N02-22**, dated **2022-12-31**, [official download page](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-v3_1.html). N02 contains legal physical line names, not a complete passenger service database. The importer builds same-line endpoint topology, projects stations to their own operator/line, and permits transfers only inside the source's N02_005g group. Crossings alone do not create transfers. All imported stations attach to the graph; geographically separate railways remain disconnected.

This is a geographic routing prototype. There are **no timetables, live operating checks, fares or journey-time estimates**. Historical closed lines remain visible. Transfers involving different station names or separate N02 groups (including some long station-complex passages), and through-running beyond the explicitly overlaid systems, need a reviewed transfer/service dataset. Geometric distance can favor extra transfers or a short Shinkansen segment. Route station sequences describe graph anchors, not validated train stopping patterns. Parallel offsets are a display convention, not surveyed track positions. Color coverage outside the mapped systems is intentionally incomplete.

Original China source files and assets remain in Git for reference; the Japan Vite configuration deploys only `public-japan/`.

## Development

Node.js 22 or newer:

```sh
npm ci
npm run dev
npm test
npm run build
```

The map toolbar includes a developer mode in `npm run dev`. It starts off and
can be toggled with the `</>` button. It shows pointer or map-center coordinates,
renders railway strokes at 1.5 px, and marks the platform pins and straight
approach control points in the service diagram. Hover over a marker for its
coordinates and line name.

`npm run build` excludes the toolbar control, developer overlay, and their
assets. For a private build that includes the tool, use
`VITE_RAIL_DEVELOPER_MODE=1 npm run build`.

In developer mode, switch to the service diagram and choose **Edit track**.
Small blue dots show track samples. Click anywhere along a line to place a
square control point, then drag it to bend the track smoothly on both sides. Click a previously moved handle and choose **Remove control point**
to undo that point's effect. Click a station to edit its purple center handle
or the two ends of its platform bar. Station edits change the displayed symbol
and transfer anchor. Track geometry can be adjusted separately.

**Export diff** downloads only the line and station controls changed in this
session. Merge the JSON into `src/japan-diagram-edits.json` using
`mergeDiagramEdits` in `src/japan-diagram-edits.js`. Both development and
standard builds read that tracked file.

For direct local writes, start `RAIL_DEV_WRITE=1 npm run dev` and open the dev
server via localhost. **Save to project** merges your diff into the tracked file.
The private Sites build supports exporting changes.

## Reproduce N02 import

```sh
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements-japan.txt
curl -L --fail https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-22/N02-22_GML.zip -o /tmp/N02-22_GML.zip
unzip /tmp/N02-22_GML.zip 'UTF-8/*.geojson' -d /tmp/N02-22
.venv/bin/python scripts/build-japan-network.py /tmp/N02-22/UTF-8
node scripts/export-japan-colors.mjs
npm test
npm run build
```

Runtime assets are committed to make the Sites deployment self-contained. Attribution and terms: `public-japan/DATA-SOURCES.txt`.
