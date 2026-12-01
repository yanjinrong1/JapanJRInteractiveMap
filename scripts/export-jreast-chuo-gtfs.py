#!/usr/bin/env python3
"""Build a GTFS Schedule feed from the December 2026 Chūō Rapid line tables."""

import json
from collections import Counter
from pathlib import Path
from railway.jreast_schedule_gtfs import NON_STOP, PATTERNS, minutes_on_service_day, time_string, write_schedule


ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'data/gtfs/jreast-chuo-rapid-2026-12.zip'
SOURCE = TARGET.parent / 'sources/jreast-chuo-rapid-2026-12.json'
NETWORK = ROOT / 'public-japan/japan/network.json'
ROUTE = 'jp-598'
STATION_ALIAS = {'阿佐ケ谷': '阿佐ヶ谷'}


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

    write_schedule(TARGET, ROUTE, 'JC', '中央線（快速）', 'F15A22', stops, trip_rows, time_rows, PATTERNS)

    print(f'{len(stops)} stations, {len(trip_rows)} trips, {len(time_rows)} stop times')
    print(dict(Counter((trip[1], trip[-1]) for trip in trip_rows)))


if __name__ == '__main__':
    main()
