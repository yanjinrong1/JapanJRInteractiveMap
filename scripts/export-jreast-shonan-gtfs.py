#!/usr/bin/env python3
"""Build the December 2026 Shōnan–Shinjuku GTFS from the four JR line sheets."""

import json
from collections import Counter
from datetime import date
from pathlib import Path

from railway.jreast_schedule_gtfs import HOLIDAY_EXCEPTIONS, NON_STOP, PATTERNS, minutes_on_service_day, time_string, write_schedule


ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'data/gtfs/jreast-shonan-shinjuku-2026-12.zip'
SOURCE = TARGET.parent / 'sources/jreast-shonan-shinjuku-2026-12.json'
NETWORK = ROOT / 'public-japan/japan/network.json'
ROUTE = 'jp-607'
STATION_ALIAS = {'保土ケ谷': '保土ヶ谷'}


def timed_visits(stations, events, clocks):
    # The line sheets publish separate arrival and departure rows at some stations.
    visits = []
    for name, event, clock in zip(stations, events, clocks, strict=True):
        if clock in NON_STOP:
            continue
        minutes = minutes_on_service_day(clock)
        name = STATION_ALIAS.get(name, name)
        if visits and visits[-1][0] == name:
            if event != '発' or minutes < visits[-1][2]:
                raise ValueError(f'Invalid arrival/departure pair: {name}, {clock}')
            visits[-1][2] = minutes
        else:
            visits.append([name, minutes, minutes])
    return visits


def main():
    pages = json.loads(SOURCE.read_text(encoding='utf-8'))
    network = json.loads(NETWORK.read_text(encoding='utf-8'))
    expected = {(day, direction) for day in ('weekday', 'holiday') for direction in ('down', 'up')}
    if len(pages) != 4 or {(p['day'], p['direction']) for p in pages} != expected:
        raise ValueError('Expected the four weekday/holiday and up/down source tables')
    stops = {}
    for station in network['stations']:
        if 607 in station['lines']:
            if station['name'] in stops:
                raise ValueError(f'Ambiguous Shōnan–Shinjuku stop: {station["name"]}')
            stops[station['name']] = station

    used_stops = set()
    trip_rows, time_rows = [], []
    trip_ids = set()
    patterns = {day: PATTERNS[day] for day in ('weekday', 'holiday')}
    exceptions = []
    for page in pages:
        day, direction = page['day'], page['direction']
        changes = {train[0]: train[6] for train in page['trains'] if len(train) > 6}
        variant_services = {}
        for number, dates in changes.items():
            regular, changed = (f'{day}-{direction}-{number}-{suffix}' for suffix in ('regular', 'changed'))
            patterns[regular] = PATTERNS[day]
            for service_date in dates:
                parsed = date.fromisoformat(service_date)
                holiday = parsed.weekday() >= 5 or service_date in HOLIDAY_EXCEPTIONS
                if parsed.year != 2026 or parsed.month != 12 or holiday != (day == 'holiday'):
                    raise ValueError(f'Unexpected amendment date: {number}, {service_date}')
                exceptions.extend([(regular, service_date, 2), (changed, service_date, 1)])
            exceptions.extend((regular, value, 2 if day == 'weekday' else 1) for value in HOLIDAY_EXCEPTIONS)
            variant_services[number] = regular, changed
        for number, _, operating_days, destination, clocks, _, *change_dates in page['trains']:
            if operating_days not in {'全日', '平日' if day == 'weekday' else '土休日'}:
                raise ValueError(f'Unmapped operating days: {number} {operating_days}')
            # Keep the two sheets' variants independent when an all-days train
            # publishes different intermediate clocks on weekdays and holidays.
            regular, changed = variant_services.get(number, (day, day))
            service = changed if change_dates else regular
            trip_id = f'{ROUTE}-{direction}-{day}-{number}' + ('-changed' if change_dates else '')
            visits = timed_visits(page['stations'], page['events'], clocks)
            if (trip_id in trip_ids or len(visits) < 2 or len({v[0] for v in visits}) != len(visits)
                    or any(a[2] > b[1] for a, b in zip(visits, visits[1:]))):
                raise ValueError(f'Invalid stop sequence: {trip_id}')
            trip_ids.add(trip_id)
            headsign = destination.rsplit(maxsplit=1)[0] if destination else visits[-1][0]
            trip_rows.append((ROUTE, service, trip_id, headsign, number, 0 if direction == 'down' else 1))
            for sequence, (name, arrival, departure) in enumerate(visits, 1):
                used_stops.add(name)
                time_rows.append((trip_id, time_string(arrival), time_string(departure), stops[name]['id'], sequence, 1))

    used = {name: stops[name] for name in sorted(used_stops)}
    write_schedule(TARGET, ROUTE, 'JS', '湘南新宿ライン', 'E21F26', used, trip_rows, time_rows, patterns, exceptions)
    print(f'{len(used)} stations, {len(trip_rows)} trips, {len(time_rows)} stop times')
    print(dict(Counter((trip[1], trip[-1]) for trip in trip_rows)))


if __name__ == '__main__':
    main()
