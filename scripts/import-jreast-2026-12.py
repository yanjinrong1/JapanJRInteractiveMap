#!/usr/bin/env python3
"""Normalize the JR East December 2026 digital timetable pages and export GTFS.

The raw, line-numbered page snapshots under data/gtfs/sources are the audit
source. This importer turns their four weekday/holiday, up/down tables into a
normalized source JSON and one self-contained GTFS Schedule archive per JR
East timetable group.
"""

import csv
import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/gtfs"
RAW = DATA / "sources/jreast-2026-12-raw"
NETWORK = ROOT / "public-japan/japan/network.json"
START, END = "20261201", "20261231"
HOLIDAY_EXCEPTIONS = ("20261230", "20261231")

# Timetable group numbers discovered from JR East's digital timetable index.
# 102 supplements the curated Shonan–Shinjuku feed with limited expresses.
# 699 is Tobu Railway and is deliberately excluded.
GROUPS = [
    "003", "004", "023", "101", "102", "103", "116", "213", "214", "215", "216",
    "217", "220", "221", "222", "223", "228", "229", "230", "232", "233", "236",
    "237", "238", "240", "241", "242", "243", "246", "247", "248", "250", "251", "252",
    "254", "255", "256", "258", "259", "261", "262", "264", "265", "266",
    "267", "268", "269", "274", "275", "277", "278", "280", "295", "296",
    "608", "623", "624", "628", "630", "641", "642", "652", "658", "659", "661",
    "703", "705", "706", "708", "979", "980",
]
EXISTING_GROUPS = {"658"}
BRT_GROUPS = {"267", "269"}
DAY_SHEETS = {"1": "weekday", "2": "holiday"}
ALIASES = {
    "阿佐ケ谷": "阿佐ヶ谷", "茅ケ崎": "茅ヶ崎", "保土ケ谷": "保土ヶ谷",
    "新青森": "新青森", "文挾": "文挟", "ケ": "ヶ",
}
# Newer stations absent from the map's older N02 stop extract use coordinates
# from the local OpenStreetMap snapshot (Echizen-Takefu: node 11729154181) or
# the published station location (Maegata).
FALLBACK_STOPS = {
    "越前たけふ": {
        "id": "jreast-extra-echizen-takefu", "name": "越前たけふ",
        "lat": 35.89588, "lng": 136.19907, "lines": [449],
    },
    "上所": {
        "id": "jreast-extra-kamitokoro", "name": "上所",
        "lat": 37.90696, "lng": 139.045242, "lines": [],
    },
    "前潟": {
        "id": "jreast-extra-maegata", "name": "前潟",
        "lat": 39.7128028, "lng": 141.101000, "lines": [],
    },
    "幕張豊砂": {
        "id": "jreast-extra-makuharitoyosuna", "name": "幕張豊砂",
        "lat": 35.657877, "lng": 140.027359, "lines": [],
    },
}
NON_STOP = {"", "レ", "・", "＝", "=", "||", "|", "bypass"}


def norm_name(value):
    value = unicodedata.normalize("NFKC", value or "").strip()
    value = value.replace("ケ", "ヶ").replace("駅", "")
    return re.sub(r"\s+", "", value)


def split_cells(value):
    # In JR East's text tables the double pipe is a vertical no-stop mark,
    # while single pipes delimit table columns.
    return [cell.strip() for cell in re.split(r"(?<!\|)\|(?!\|)", value)]


def read_raw(group, direction, day):
    suffix = "1" if day == "weekday" else "2"
    key = f"{group}{direction[0]}{suffix}"
    path = RAW / f"{key}.txt"
    if not path.exists():
        raise FileNotFoundError(path)
    lines = {}
    # Captures can wrap inside a clock (e.g. 2 + 254). Only L<n>: starts a row.
    for line in re.split(r"\n(?=L\d+:)", path.read_text(encoding="utf-8")):
        line = line.replace("\n", "")
        match = re.match(r"^L(\d+): ?(.*)$", line)
        if match:
            lines[int(match.group(1))] = match.group(2)
    return key, path, lines


def normalized_cell(value):
    value = (value or "").strip()
    if value in NON_STOP:
        return "bypass" if value in {"||", "|", "＝", "=", "bypass"} else (value or None)
    button = re.match(r"^\[Button:\s*(.*?)\]", value)
    if button:
        label = button.group(1).strip()
        if re.fullmatch(r"\d{1,4}", label):
            return label.zfill(4)
        if label in {"レ", "＝", "||"}:
            return "レ" if label == "レ" else "bypass"
    # Times in these rows are printed as HHMM. Do not mistake a day or
    # platform number later in an explanatory note for a timetable value.
    match = re.match(r"^(\d{1,2}:\d{2}|\d{3,4})\b", value)
    if match:
        token = match.group(1)
        if ":" in token:
            hour, minute = token.split(":")
            return f"{int(hour):02d}{minute}"
        return token.zfill(4)
    return value or None


def parse_page(group, direction, day):
    key, path, lines = read_raw(group, direction, day)
    header_index = next((index for index, value in lines.items()
                         if "|" in value and split_cells(value)[0] == "列車番号"), None)
    if header_index is None:
        raise ValueError(f"No 列車番号 row in {path}")
    table = [(index, split_cells(value)) for index, value in sorted(lines.items()) if "|" in value]
    header = next(cells for index, cells in table if index == header_index)
    numbers = header[2:]
    count = len(numbers)
    names = [""] * count
    operating_days = [""] * count
    destinations = [""] * count
    station_rows = []
    extra_rows = []
    overflow = []

    for index, cells in table:
        if index <= header_index:
            continue
        label = cells[0] if cells else ""
        event = cells[1] if len(cells) > 1 else ""
        values = cells[2:]
        if label in {"列車名", "列車種別"}:
            names = (values + [""] * count)[:count]
            extra_rows.append({"label": label, "event": event, "cells": values})
            continue
        if label in {"運転日", "運行日"}:
            operating_days = (values + [""] * count)[:count]
            extra_rows.append({"label": label, "event": event, "cells": values})
            continue
        if label in {"行先", "行き先", "終着"}:
            destinations = (values + [""] * count)[:count]
            extra_rows.append({"label": label, "event": event, "cells": values})
            continue
        if event in {"発", "着", "着発", "通過"} and label:
            trimmed = list(values)
            while len(trimmed) > count and not trimmed[-1].strip():
                trimmed.pop()
            if len(trimmed) > count:
                overflow.append({"line": index, "station": label, "extra_cells": len(trimmed) - count})
                trimmed = trimmed[:count]
            trimmed += [""] * max(0, count - len(trimmed))
            station_rows.append({
                "station": label,
                "event": event,
                "cells": [normalized_cell(v) for v in trimmed],
                "source_line": index,
            })
        elif label or any(values):
            extra_rows.append({"label": label, "event": event, "cells": values, "source_line": index})

    if group == "101":
        # The combined column shows only Atami. Complete the Shuzenji branch
        # using JR East's individual train pages, preserving the existing columns.
        izu = json.loads((RAW / "izu.json").read_text())
        extra = {}
        for col, name in enumerate(names):
            service = izu.get(name.replace(" ", ""))
            if not service or not any(row["station"] == "熱海" and cell_time(row["cells"][col])
                                      for row in station_rows):
                continue
            if not any("併結" in row["cells"][col] for row in extra_rows
                       if row["label"] == "記事" and len(row["cells"]) > col):
                continue
            for station, event, time in service["events"]:
                extra.setdefault((station, event), [None] * count)[col] = time
        rows = [{"station": name, "event": event, "cells": cells, "source_line": None}
                for (name, event), cells in extra.items()]
        i = next(i for i, row in enumerate(station_rows)
                 if row["station"] == "熱海" and row["event"] == ("発" if direction == "down" else "着"))
        if direction == "down":
            i += 1
        station_rows[i:i] = rows
    if not station_rows:
        raise ValueError(f"No station/event rows in {path}")
    # Store one column per published train. Column index disambiguates cases
    # where a timetable legitimately repeats a train number.
    trains = []
    for column, number in enumerate(numbers):
        clocks = [row["cells"][column] for row in station_rows]
        visited = [row["station"] for row, value in zip(station_rows, clocks) if value and value not in NON_STOP]
        trains.append([
            number.strip(),
            names[column].strip() if column < len(names) else "",
            operating_days[column].strip() if column < len(operating_days) else "",
            destinations[column].strip() if column < len(destinations) else "",
            clocks,
            column,
            visited[0] if visited else "",
        ])

    title = lines.get(2, "").lstrip("# ").replace("時刻表", "").strip()
    corridor = lines.get(6, "").lstrip("# ").strip()
    return {
        "url": f"https://timetables.jreast.co.jp/2612/timetable-v/{key}.html",
        "page_id": key,
        "direction": direction,
        "day": day,
        "title": title,
        "corridor": corridor,
        "source_columns": count,
        "stations": [row["station"] for row in station_rows],
        "events": [row["event"] for row in station_rows],
        "trains": trains,
        "table_rows": station_rows,
        "additional_rows": extra_rows,
        "overflow_rows": overflow,
        "raw_snapshot": str(path.relative_to(ROOT)),
    }


def line_candidates(network, title, station_names):
    jr_lines = [line for line in network["lines"] if line.get("operator") == "東日本旅客鉄道"]
    norm_title = norm_name(title)
    route_names = {line["id"]: norm_name(line["name"]) for line in jr_lines}
    direct = set()
    for line in jr_lines:
        name = route_names[line["id"]]
        if name and (name in norm_title or name.replace("本", "") in norm_title):
            direct.add(line["id"])
    by_name = {}
    for station in network["stations"]:
        by_name.setdefault(norm_name(station["name"]), []).append(station)
    scores = Counter()
    unique_names = {norm_name(name) for name in station_names}
    for name in unique_names:
        for station in by_name.get(name, []):
            for line_id in station["lines"]:
                if line_id in route_names:
                    scores[line_id] += 1
    # Composite timetable groups span more than one physical line. Include
    # lines named in the table heading and any JR East segment that covers at
    # least four distinct timetable stops.
    selected = set(direct)
    selected.update(line_id for line_id, score in scores.items() if score >= 4)
    if not selected and scores:
        selected.add(max(scores, key=scores.get))
    return selected, by_name


def resolve_station(name, by_name, target_lines, network):
    key = norm_name(name)
    candidates = by_name.get(key, [])
    if not candidates:
        alias = ALIASES.get(name, name)
        candidates = by_name.get(norm_name(alias), [])
    if not candidates:
        return FALLBACK_STOPS.get(name)
    def rank(station):
        overlap = len(set(station["lines"]) & target_lines)
        return (overlap > 0, overlap, len(station["lines"]), station["id"])
    return max(candidates, key=rank)


def service_dates_text(text):
    """Return explicitly listed December dates, or None if not date-limited."""
    dates = set()
    # Match the month first: consuming the previous month's text greedily
    # used to swallow the "12" in e.g. 11月20日・12月6・25～30日.
    for match in re.finditer(r"12月([0-9・、,～〜-]+)日", text):
        block = match[1]
        previous = text[:match.start()]
        following = text[match.end():]
        for part in re.split(r"[・,、]", block):
            bounds = re.split(r"[～〜-]", part)
            if not bounds or not all(x.isdigit() for x in bounds):
                continue
            first, last = int(bounds[0]), int(bounds[-1])
            if part == block.split("・")[0] and (previous.endswith("日～") or following.startswith("まで")):
                first = 1
            if part == block.split("・")[-1] and re.match(r"～[12]月|から", following):
                last = 31
            dates.update(range(max(1, first), min(31, last) + 1))
    return dates or None


def pattern_for(day):
    return (1, 1, 1, 1, 1, 0, 0) if day == "weekday" else (0, 0, 0, 0, 0, 1, 1)


def cell_time(value):
    if value in NON_STOP or value is None:
        return None
    match = re.match(r"^(\d{4})$", str(value))
    if not match or int(match.group(1)[2:]) >= 60:
        return None
    return match.group(1)


def minutes(clock):
    hour, minute = int(clock[:2]), int(clock[2:])
    if minute >= 60 or hour >= 48:
        raise ValueError(f"Invalid source clock: {clock}")
    if hour < 4:
        hour += 24
    return hour * 60 + minute


def visits_for_column(page, column):
    visits = []
    for row in page["table_rows"]:
        clock = cell_time(row["cells"][column])
        if not clock:
            continue
        now = minutes(clock)
        station, event = row["station"], row["event"]
        if event == "着" and visits and visits[-1]["station"] == station and visits[-1]["event"] == "発":
            # A rare arrival-after-departure repeated row indicates a loop; do
            # not merge it with the previous visit.
            visits.append({"station": station, "arrival": now, "departure": now, "event": event})
        elif event == "発" and visits and visits[-1]["station"] == station and visits[-1]["event"] == "着":
            visits[-1]["departure"] = now
            visits[-1]["event"] = "着発"
        else:
            visits.append({"station": station, "arrival": now, "departure": now, "event": event})
    return visits


def write_table(archive, filename, header, rows):
    stream = __import__("io").StringIO(newline="")
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(header.split(","))
    writer.writerows(rows)
    entry = ZipInfo(filename)
    entry.compress_type = ZIP_DEFLATED
    archive.writestr(entry, stream.getvalue().encode("utf-8"))


def export_group(group, pages, network):
    primary = pages[0]
    station_names = [name for page in pages for name in page["stations"]]
    target_lines, by_name = line_candidates(network, primary["corridor"], station_names)
    # Avoid remote namesakes on branches with fewer than four timetable stops.
    target_lines.update({"242": [436], "628": [384], "641": [376]}.get(group, []))
    line_by_id = {line["id"]: line for line in network["lines"]}
    title = re.sub(r"\s+(下り|上り|南行|北行|外回り|内回り).*$", "", primary["title"]).strip()
    corridor_key = norm_name(primary["corridor"])
    named_lines = [line_by_id[line_id] for line_id in target_lines if line_id in line_by_id
                   and norm_name(line_by_id[line_id]["name"]) in corridor_key]
    route_code = next((line["code"] for line in named_lines if line.get("code")), title)
    color_line = next((line for line in named_lines if line.get("color")), None)
    color = (color_line["color"].lstrip("#") if color_line else "666666").upper()

    stop_matches = {}
    unresolved = set()
    for name in station_names:
        stop = resolve_station(name, by_name, target_lines, network)
        if stop:
            stop_matches[name] = stop
        else:
            unresolved.add(name)

    trip_rows, stop_time_rows, calendar_dates = [], [], []
    service_patterns = {"weekday": pattern_for("weekday"), "holiday": pattern_for("holiday")}
    services = set(service_patterns)
    trip_ids = set()
    trip_count_by_day = Counter()
    seen_fingerprints = set()
    records = []
    # A sheet's day type defines the service calendar. Daily trains are listed
    # on both sheets, but the weekday and holiday calendars do not overlap.
    for page in pages:
        day = page["day"]
        for train in page["trains"]:
            number, train_name, operation, destination, clocks, column, _origin = train
            if not number:
                continue
            # In these combined pages the conventional rail services use D
            # train numbers; K/F numbers identify the BRT service family.
            if group in BRT_GROUPS and number.endswith(("K", "F")):
                continue
            op = operation.strip()
            # For the 223 supplement, these periods cover every corresponding
            # operating day in the December snapshot (including Dec 30–31).
            if group == "223" and op in {
                "◆ 2月28日までの土曜・休日と12月30日～1月3日運転",
                "◆ 2月26日まで＜除く、土曜・休日と12月30日～1月11日＞運転",
            }:
                op = "全日"
            if "運休" in op and any(word in op for word in ("土曜", "土休日", "休日")):
                # A holiday cancellation note is attached to a weekday train
                # column on JR East's tables; the weekday schedule still runs.
                if day == "holiday":
                    continue
            else:
                if "平日" in op and day == "holiday" and "土休日" not in op and "休日" not in op:
                    continue
                if ("土休日" in op or "土曜・休日" in op or op == "休日") and day == "weekday":
                    continue
            date_list = service_dates_text(op)
            is_time_variant = "時変" in op or "臨停" in op
            is_limited_run = "◆" in op and "運転" in op
            # A time-variant or seasonal column whose dates are outside
            # December is not a December service. Keep its ordinary timetable
            # column, if present, and omit this date-limited column.
            if (is_time_variant or is_limited_run) and not date_list:
                continue
            visits = visits_for_column(page, column)
            # The timetable combines the rail portions with the two BRT
            # corridors. BRT stop schedules are outside this request; discard
            # a bus trip as a whole instead of silently shortening it to only
            # the handful of rail stations that also appear in the source.
            if group in BRT_GROUPS and any(visit["station"] in unresolved for visit in visits):
                continue
            valid = []
            for visit in visits:
                stop = stop_matches.get(visit["station"])
                if stop:
                    valid.append((visit, stop))
            if len(valid) < 2:
                continue
            if any(a[0]["departure"] > b[0]["arrival"] for a, b in zip(valid, valid[1:])):
                # A late-night value after 03:59 is an actual next-day time in
                # some source tables; lift it forward to preserve the order.
                adjusted = []
                previous = -1
                for visit, stop in valid:
                    while visit["arrival"] < previous and visit["arrival"] < 24 * 60:
                        visit["arrival"] += 24 * 60
                        visit["departure"] += 24 * 60
                    previous = visit["departure"]
                    adjusted.append((visit, stop))
                valid = adjusted
            if any(a[0]["departure"] > b[0]["arrival"] for a, b in zip(valid, valid[1:])):
                continue
            records.append({
                "page": page, "day": day, "column": column, "number": number,
                "train_name": train_name, "operation": op, "destination": destination,
                "valid": valid, "dates": date_list or set(),
                "time_variant": is_time_variant, "limited_run": is_limited_run,
                "service": day, "excluded_dates": set(),
            })

    # Match each date-specific 時変 timetable to its ordinary column. The
    # ordinary service is removed on the variant dates so the feed does not
    # show two trains with the same number at different times on one day.
    for variant in (record for record in records if record["time_variant"]):
        candidates = [record for record in records
                      if record is not variant and not record["time_variant"]
                      and record["day"] == variant["day"]
                      and record["page"]["direction"] == variant["page"]["direction"]
                      and record["number"] == variant["number"]
                      and record["train_name"] == variant["train_name"]]
        if candidates:
            variant_stops = {stop["id"] for _visit, stop in variant["valid"]}
            base = max(candidates, key=lambda record: len(variant_stops & {
                stop["id"] for _visit, stop in record["valid"]
            }))
            base["excluded_dates"].update(variant["dates"])

    # Nested date variants (e.g. Hayabusa 34 on Dec 29–30) override a
    # broader holiday column. Two independent extra stops can both apply.
    variants = [r for r in records if r["time_variant"]]
    for specific in variants:
        for broad in variants:
            if (specific["dates"] < broad["dates"] and specific["page"] is broad["page"]
                    and specific["number"] == broad["number"] and specific["train_name"] == broad["train_name"]):
                broad["excluded_dates"].update(specific["dates"])
                if "臨停" in specific["operation"] and "臨停" in broad["operation"]:
                    stops = {stop["id"] for _, stop in specific["valid"]}
                    specific["valid"].extend((v, stop) for v, stop in broad["valid"] if stop["id"] not in stops)
                    specific["valid"].sort(key=lambda pair: pair[0]["arrival"])

    for record in records:
        page, day, column = record["page"], record["day"], record["column"]
        number, train_name = record["number"], record["train_name"]
        valid = record["valid"]
        op = record["operation"]
        date_list = record["dates"]
        if record["time_variant"] or record["limited_run"]:
            service = f"dates-{group}-{page['direction']}-{day}-{column}"
            applicable = {d for d in date_list - record["excluded_dates"]
                          if (d % 7 >= 5 or d >= 30) == (day == "holiday")}
            if not applicable:
                continue
            service_patterns[service] = (0, 0, 0, 0, 0, 0, 0)
            services.add(service)
            for date in sorted(applicable):
                if 1 <= date <= 31:
                    calendar_dates.append((service, f"202612{date:02d}", 1))
        elif record["excluded_dates"] or ("運休" in op and date_list):
            service = f"except-{group}-{page['direction']}-{day}-{column}"
            service_patterns[service] = pattern_for(day)
            services.add(service)
            for date in sorted(record["excluded_dates"]):
                if 1 <= date <= 31:
                    calendar_dates.append((service, f"202612{date:02d}", 2))
            # A date-specific 運休 note cancels this service on the listed
            # days; retain the normal service on other matching weekdays.
            if "運休" in op:
                for date in sorted(date_list):
                    if 1 <= date <= 31:
                        calendar_dates.append((service, f"202612{date:02d}", 2))
        else:
            service = day
        record["service"] = service
        fingerprint = (page["direction"], number, train_name,
                       tuple((stop["id"], v["arrival"], v["departure"]) for v, stop in valid), service)
        if fingerprint in seen_fingerprints:
            continue
        seen_fingerprints.add(fingerprint)
        trip_id = f"jreast-{group}-{page['direction']}-{day}-{column:03d}-{re.sub(r'[^A-Za-z0-9]+', '', number) or 'train'}"
        if trip_id in trip_ids:
            raise ValueError(f"Duplicate trip id {trip_id}")
        trip_ids.add(trip_id)
        destination = record["destination"]
        headsign = destination.rsplit(maxsplit=1)[0] if destination else valid[-1][0]["station"]
        trip_rows.append((f"jreast-{group}", service, trip_id, headsign, number, 0 if page["direction"] == "down" else 1))
        for sequence, (visit, stop) in enumerate(valid, 1):
            stop_time_rows.append((trip_id, format_time(visit["arrival"]), format_time(visit["departure"]), stop["id"], sequence, 1))
        trip_count_by_day[(day, page["direction"])] += 1

    # In December 2026, JR East uses the holiday timetable on the 30th and 31st.
    exclusions = {(service, date) for service, date, kind in calendar_dates if kind == 2}
    for service in sorted(services):
        if service.startswith("dates-"):
            continue
        for date in HOLIDAY_EXCEPTIONS:
            if (service, date) not in exclusions:
                calendar_dates.append((service, date, 1 if "holiday" in service else 2))
    used_ids = {row[3] for row in stop_time_rows}
    used_stops = {stop["id"]: stop for stop in stop_matches.values() if stop["id"] in used_ids}
    stop_names = {stop["id"]: stop["name"] for stop in used_stops.values()}
    stop_rows = [(sid, stop_names[sid], used_stops[sid]["lat"], used_stops[sid]["lng"])
                 for sid in sorted(used_stops)]
    target = DATA / f"jreast-{group}-2026-12.zip"
    with ZipFile(target, "w") as archive:
        write_table(archive, "agency.txt", "agency_id,agency_name,agency_url,agency_timezone,agency_lang",
                    [("jreast", "JR東日本", "https://www.jreast.co.jp/", "Asia/Tokyo", "ja")])
        write_table(archive, "routes.txt", "route_id,agency_id,route_short_name,route_long_name,route_type,route_color",
                    [(f"jreast-{group}", "jreast", route_code, title, 2, color)])
        write_table(archive, "stops.txt", "stop_id,stop_name,stop_lat,stop_lon", stop_rows)
        write_table(archive, "trips.txt", "route_id,service_id,trip_id,trip_headsign,trip_short_name,direction_id", trip_rows)
        write_table(archive, "stop_times.txt", "trip_id,arrival_time,departure_time,stop_id,stop_sequence,timepoint", stop_time_rows)
        calendar = []
        for service in sorted(services):
            calendar.append((service, *service_patterns[service], START, END))
        write_table(archive, "calendar.txt", "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date", calendar)
        unique_calendar_dates = sorted(set(calendar_dates))
        write_table(archive, "calendar_dates.txt", "service_id,date,exception_type", unique_calendar_dates)
        write_table(archive, "feed_info.txt", "feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date,feed_version",
                    [("Japan Interactive Rail Map", "https://github.com/yanjinrong1/JapanJRInteractiveMap", "ja", START, END, "2026-12")])
    return {
        "group": group,
        "title": title,
        "route_code": route_code,
        "raw_pages": len(pages),
        "stops": len(used_stops),
        "trips": len(trip_rows),
        "stop_times": len(stop_time_rows),
        "trips_by_day_direction": {f"{d}-{r}": n for (d, r), n in sorted(trip_count_by_day.items())},
        "unmatched_station_names": [] if group in BRT_GROUPS else sorted(unresolved),
        "excluded_brt_station_names": sorted(unresolved) if group in BRT_GROUPS else [],
        "raw_cell_overflows": sum(len(page["overflow_rows"]) for page in pages),
        "feed": str(target.relative_to(ROOT)),
    }


def format_time(value):
    hour, minute = divmod(value, 60)
    return f"{hour:02d}:{minute:02d}:00"


def raw_capture_gaps():
    gaps = []
    for path in sorted(RAW.glob("*.txt")):
        indices = [int(match.group(1)) for line in path.read_text(encoding="utf-8").splitlines()
                   if (match := re.match(r"^L(\d+):", line))]
        if indices:
            missing = sorted(set(range(max(indices) + 1)) - set(indices))
            if missing:
                gaps.append({"page_id": path.stem, "line_numbers": missing})
    return gaps


def main():
    network = json.loads(NETWORK.read_text(encoding="utf-8"))
    reports = []
    incomplete = []
    for group in GROUPS:
        if group in EXISTING_GROUPS:
            continue
        pages = []
        expected = {(day, direction) for day in ("weekday", "holiday") for direction in ("down", "up")}
        try:
            for day, direction in sorted(expected):
                pages.append(parse_page(group, direction, day))
            if {(p["day"], p["direction"]) for p in pages} != expected:
                raise ValueError("four-sheet coverage mismatch")
            source = DATA / "sources" / f"jreast-{group}-2026-12.json"
            source.write_text(json.dumps(pages, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
            reports.append(export_group(group, pages, network))
        except Exception as error:
            incomplete.append({"group": group, "error": str(error)})
            continue
    report = {
        "source": "JR East digital timetable, December 2026",
        "source_index": "https://timetables.jreast.co.jp/2612/",
        "route_audit": "https://ja.wikipedia.org/wiki/東日本旅客鉄道#路線",
        "generated_at": "2026-12-01",
        "capture_integrity": {
            "new_groups": len(reports),
            "expected_sheets_per_group": 4,
            "captured_pages": sum(r["raw_pages"] for r in reports),
            "raw_line_number_gaps": raw_capture_gaps(),
        },
        "route_coverage_audit": {
            "reference": "https://ja.wikipedia.org/wiki/東日本旅客鉄道#路線",
            "method": "Processed every JR East digital timetable group identified from the December 2026 index; see complete_groups for the exact line titles and four source sheets per group.",
            "preexisting_feeds": ["102", "658"],
            "out_of_scope": ["BRT-only train trips (combined groups 267 and 269); conventional rail trips in these tables are kept", "freight-only railway sections without passenger timetable service"],
        },
        "complete_groups": reports,
        "incomplete_groups": incomplete,
        "excluded": [
            {"group": "699", "reason": "Tobu Railway, not JR East"},
            {"groups": ["267", "269"], "reason": "BRT schedules are out of scope; the conventional rail trips in those combined timetable pages are retained"},
        ],
        "already_imported": ["102", "658"],
    }
    report_path = DATA / "sources" / "jreast-2026-12-import-report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"groups_exported": len(reports), "trip_total": sum(r["trips"] for r in reports),
                      "stop_time_total": sum(r["stop_times"] for r in reports),
                      "unmatched_groups": len(incomplete), "incomplete": incomplete}, ensure_ascii=False, indent=2))
    if incomplete:
        sys.exit(2)


if __name__ == "__main__":
    main()
