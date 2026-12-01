#!/usr/bin/env python3
"""Build a GTFS Schedule feed from the December 2026 Chūō Rapid line tables."""

import csv
import io
import json
from collections import Counter
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'data/gtfs/jreast-chuo-rapid-2026-12.zip'
SOURCE = TARGET.parent / 'sources/jreast-chuo-rapid-2026-12.json'
NETWORK = ROOT / 'public-japan/japan/network.json'
AGENCY = 'jreast'
ROUTE = 'jp-598'
START, END = '20261201', '20261231'
HOLIDAY_EXCEPTIONS = ('20261230', '20261231')
STATION_ALIAS = {'阿佐ケ谷': '阿佐ヶ谷'}
NON_STOP = (None, 'レ', '＝', '・')
PATTERNS = {'weekday': (1, 1, 1, 1, 1, 0, 0), 'holiday': (0, 0, 0, 0, 0, 1, 1), 'daily': (1,) * 7}


def write_table(archive, name, header, rows):
    stream = io.StringIO(newline='')
    writer = csv.writer(stream, lineterminator='\n')
    writer.writerow(header.split(','))
    writer.writerows(rows)
    entry = ZipInfo(name)
    entry.compress_type = ZIP_DEFLATED
    archive.writestr(entry, stream.getvalue().encode('utf-8'))


def stops_for_corridor(network, names):
    by_name = {name: [] for name in names}
    # The service overlay covers Tokyo, and the physical line covers the
    # corridor west of Tachikawa.
    line_ids = {line['id'] for line in network['lines'] if line['operator'] == '東日本旅客鉄道'
                and line['name'] in {'中央線', '中央線快速'}}
    for stop in network['stations']:
        if line_ids.intersection(stop['lines']) and stop['name'] in by_name:
            by_name[stop['name']].append(stop)
    if any(len(matches) != 1 for matches in by_name.values()):
        raise ValueError('A JR East Chūō Line stop is missing or ambiguous')
    return {name: matches[0] for name, matches in by_name.items()}


def minutes_on_service_day(clock):
    hour, minute = int(clock[:2]), int(clock[2:])
    if hour >= 24 or minute >= 60 or len(clock) != 4:
        raise ValueError(f'Invalid source clock {clock}')
    # All 00:xx–03:xx clocks in these regular tables belong to late-night trips.
    return (hour + 24 * (hour < 4)) * 60 + minute


def time_string(minutes):
    hour, minute = divmod(minutes, 60)
    return f'{hour:02d}:{minute:02d}:00'


def main():
    pages = json.loads(SOURCE.read_text(encoding='utf-8'))
    network = json.loads(NETWORK.read_text(encoding='utf-8'))
    expected = {(day, direction) for day in ('weekday', 'holiday') for direction in ('down', 'up')}
    if len(pages) != 4 or {(p['day'], p['direction']) for p in pages} != expected:
        raise ValueError('Expected the four weekday/holiday and up/down source tables')
    directions = {p['direction']: p['stations'] for p in pages}
    if (len(directions['down']) != 24 or directions['down'][0] != '東京' or directions['down'][-1] != '高尾'
            or directions['up'] != directions['down'][::-1]):
        raise ValueError('Unexpected corridor or station order')
    corridor = [STATION_ALIAS.get(name, name) for name in directions['down']]
    stops = stops_for_corridor(network, corridor)

    trip_rows, time_rows = [], []
    daily = {}
    trip_ids = set()
    for page in pages:
        day, direction = page['day'], page['direction']
        if page['stations'] != directions[direction]:
            raise ValueError(f"Mismatched station rows in {page['url']}")
        names = corridor if direction == 'down' else corridor[::-1]
        for number, train_name, operating_days, destination, clocks in page['trains']:
            if operating_days not in {'全日', '平日' if day == 'weekday' else '土休日'}:
                raise ValueError(f'Unmapped operating days: {number} {operating_days}')
            service = 'daily' if operating_days == '全日' else day
            if service == 'daily':
                key = direction, number
                value = train_name, destination, clocks
                if key in daily:
                    previous_day, previous_value = daily[key]
                    if previous_day == day or value != previous_value:
                        raise ValueError(f'Conflicting daily trip {number}')
                    daily[key] = None, value
                    continue
                daily[key] = day, value

            trip_id = f'{ROUTE}-{direction}-{service}-{number}'
            if len(clocks) != len(names) or trip_id in trip_ids:
                raise ValueError(f'Invalid trip columns: {trip_id}')
            visits = [(name, minutes_on_service_day(clock)) for name, clock in zip(names, clocks) if clock not in NON_STOP]
            if len(visits) < 2 or any(a[1] > b[1] for a, b in zip(visits, visits[1:])):
                raise ValueError(f'Invalid stop sequence: {trip_id}')
            trip_ids.add(trip_id)
            headsign = destination.rsplit(maxsplit=1)[0] if destination else visits[-1][0]
            trip_rows.append((ROUTE, service, trip_id, headsign, number, 0 if direction == 'down' else 1))
            for sequence, (name, minutes) in enumerate(visits, 1):
                time = time_string(minutes)
                time_rows.append((trip_id, time, time, stops[name]['id'], sequence, 1))

    if any(day is not None for day, _ in daily.values()):
        raise ValueError('A daily trip did not appear on both source tables')

    with ZipFile(TARGET, 'w') as archive:
        write_table(archive, 'agency.txt', 'agency_id,agency_name,agency_url,agency_timezone,agency_lang',
                    [(AGENCY, 'JR東日本', 'https://www.jreast.co.jp/', 'Asia/Tokyo', 'ja')])
        write_table(archive, 'routes.txt', 'route_id,agency_id,route_short_name,route_long_name,route_type,route_color',
                    [(ROUTE, AGENCY, 'JC', '中央線（快速）', 2, 'F15A22')])
        write_table(archive, 'stops.txt', 'stop_id,stop_name,stop_lat,stop_lon',
                    ((stop['id'], name, stop['lat'], stop['lng']) for name, stop in stops.items()))
        write_table(archive, 'trips.txt', 'route_id,service_id,trip_id,trip_headsign,trip_short_name,direction_id', trip_rows)
        write_table(archive, 'stop_times.txt', 'trip_id,arrival_time,departure_time,stop_id,stop_sequence,timepoint', time_rows)
        write_table(archive, 'calendar.txt', 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
                    ((service, *pattern, START, END) for service, pattern in PATTERNS.items()))
        write_table(archive, 'calendar_dates.txt', 'service_id,date,exception_type',
                    ((service, day, kind) for day in HOLIDAY_EXCEPTIONS for service, kind in [('weekday', 2), ('holiday', 1)]))
        write_table(archive, 'feed_info.txt', 'feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date,feed_version',
                    [('Japan Interactive Rail Map', 'https://github.com/yanjinrong1/JapanJRInteractiveMap', 'ja', START, END, '2026-12')])

    print(f'{len(stops)} stations, {len(trip_rows)} trips, {len(time_rows)} stop times')
    print(dict(Counter((trip[1], trip[-1]) for trip in trip_rows)))


if __name__ == '__main__':
    main()
