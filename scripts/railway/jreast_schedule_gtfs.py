"""Shared export for the JR East December 2026 timetable feeds."""
import csv
import io
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

AGENCY = 'jreast'
START, END = '20261201', '20261231'
HOLIDAY_EXCEPTIONS = ('20261230', '20261231')
NON_STOP = (None, 'レ', '＝', '・', 'bypass')
PATTERNS = {'weekday': (1, 1, 1, 1, 1, 0, 0), 'holiday': (0, 0, 0, 0, 0, 1, 1), 'daily': (1,) * 7}


def write_table(archive, name, header, rows):
    stream = io.StringIO(newline='')
    writer = csv.writer(stream, lineterminator='\n')
    writer.writerow(header.split(','))
    writer.writerows(rows)
    entry = ZipInfo(name)
    entry.compress_type = ZIP_DEFLATED
    archive.writestr(entry, stream.getvalue().encode('utf-8'))


def minutes_on_service_day(clock):
    hour, minute = int(clock[:2]), int(clock[2:])
    if hour >= 24 or minute >= 60 or len(clock) != 4:
        raise ValueError(f'Invalid source clock {clock}')
    # All 00:xx–03:xx clocks in these regular tables belong to late-night trips.
    return (hour + 24 * (hour < 4)) * 60 + minute


def time_string(minutes):
    hour, minute = divmod(minutes, 60)
    return f'{hour:02d}:{minute:02d}:00'


def write_schedule(target, route_id, line_code, line_name, color, stops, trip_rows, time_rows, patterns,
                   extra_calendar_dates=()):
    with ZipFile(target, 'w') as archive:
        write_table(archive, 'agency.txt', 'agency_id,agency_name,agency_url,agency_timezone,agency_lang',
                    [(AGENCY, 'JR東日本', 'https://www.jreast.co.jp/', 'Asia/Tokyo', 'ja')])
        write_table(archive, 'routes.txt', 'route_id,agency_id,route_short_name,route_long_name,route_type,route_color',
                    [(route_id, AGENCY, line_code, line_name, 2, color)])
        write_table(archive, 'stops.txt', 'stop_id,stop_name,stop_lat,stop_lon',
                    ((stop['id'], name, stop['lat'], stop['lng']) for name, stop in stops.items()))
        write_table(archive, 'trips.txt', 'route_id,service_id,trip_id,trip_headsign,trip_short_name,direction_id', trip_rows)
        write_table(archive, 'stop_times.txt', 'trip_id,arrival_time,departure_time,stop_id,stop_sequence,timepoint', time_rows)
        write_table(archive, 'calendar.txt', 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
                    ((service, *pattern, START, END) for service, pattern in patterns.items()))
        year_end = [(service, day, kind) for day in HOLIDAY_EXCEPTIONS for service, kind in [('weekday', 2), ('holiday', 1)]]
        write_table(archive, 'calendar_dates.txt', 'service_id,date,exception_type', [*year_end, *extra_calendar_dates])
        write_table(archive, 'feed_info.txt', 'feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date,feed_version',
                    [('Japan Interactive Rail Map', 'https://github.com/yanjinrong1/JapanJRInteractiveMap', 'ja', START, END, '2026-12')])
