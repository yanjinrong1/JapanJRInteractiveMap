"""Convert the 2025-03-15 Kobe Electric Railway PDFs (PyMuPDF 1.26.6)."""
import csv
import io
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data/gtfs'
URL = 'https://www.shintetsu.co.jp/railway/timetbl/table/250315/'
# A star marks a pair of arrival/departure rows.
COMMON = '新開地 湊川* 長田 丸山 鵯越 鈴蘭台* '
ROWS = {
    'ari': COMMON + '北鈴蘭台 山の街 箕谷 谷上* 花山 大池 神鉄六甲 唐櫃台 有馬口* 有馬温泉 五社 岡場* 田尾寺* 二郎 道場南口* 神鉄道場 横山* 三田本町 三田',
    'ao': COMMON + '鈴蘭台西口 西鈴蘭台* 藍那* 木津 木幡 栄 押部谷* 緑が丘 広野ゴルフ場前* 志染* 恵比須 三木上の丸 三木* 大村 樫山* 市場 小野* 葉多 粟生',
    'kou': 'ウッディタウン中央 南ウッディタウン* フラワータウン* 横山* 三田本町 三田',
}
FIRST = {'hei_ao':112, 'kyu_ao':130, 'hei_ari':130, 'kyu_ari_up':146,
         'kyu_ari_down':114, 'kou_up':211, 'kou_down':523}


def extract(cache, day, line, direction):
    prefix = 'hei' if day == 'weekday' else 'kyu'
    key = f'{prefix}_{line}'
    filename = key + ('' if line == 'kou' else '_' + direction) + '.pdf'
    path = cache / filename
    if not path.exists():
        urllib.request.urlretrieve(URL + filename, path)
    layout = f'kou_{direction}' if line == 'kou' else key
    first = FIRST[layout if layout in FIRST else f'{layout}_{direction}']
    names = ROWS[line].split()
    if direction == 'up':
        names.reverse()
    stations, events, trains = [], [], []
    for name in names:
        if name.endswith('*'):
            stations.append(name[:-1])
            events.append('着')
        stations.append(name.rstrip('*'))
        events.append('発')
    events[-1] = '着'
    with fitz.open(path) as pdf:
        for page in pdf:
            # Column widths vary by page. Cluster the actual clock centres.
            words = [((a+c)/2, round(((b+d)/2-first)/18.12), s.strip().replace(';', ':'))
                     for a,b,c,d,s,*_ in page.get_text('words')]
            columns = {}
            for x,y,s in sorted(words):
                if not re.fullmatch(r'\d{1,2}:\d\d', s) or not 0 <= y < len(stations):
                    continue
                center = next((k for k in columns if abs(k-x)<5), x)
                clocks = columns.setdefault(center, ['']*len(stations))
                assert not clocks[y], (filename,page.number,x,y)
                clocks[y] = s.replace(':','').zfill(4)
            # Every printed time in this table must round-trip into one cell.
            expected = sum(bool(re.search(r'\d[:;]\d', s)) for _,y,s in words
                           if line != 'kou' or (y < 12 if direction == 'up' else y >= -3))
            assert sum(bool(v) for col in columns.values() for v in col) == expected
            for x, clocks in columns.items():
                kind = ''.join(s for u,y,s in sorted(words) if y == -1 and abs(u-x)<24)
                assert kind in {'普通', '準急', '急行', '特快速'}
                times = [v for v in clocks if v]
                assert len(times)>=2 and times == sorted(times), (filename,page.number,x,times)
                start, end = clocks.index(times[0]), len(clocks)-1-clocks[::-1].index(times[-1])
                for i in range(start+1,end):
                    if not clocks[i]:
                        clocks[i] = 'bypass' if stations[i]=='有馬温泉' else 'レ'
                trains.append(['',kind,'',stations[end],clocks,stations[start]])
    return dict(day=day, direction=direction, url=URL+filename, stations=stations,
                events=events, trains=trains)


LINES = {'ari':226, 'ao':222, 'kou':223}


def stop_times(sheet, clocks):
    stops = {}
    for name, clock in zip(sheet['stations'], clocks):
        if clock.isdigit():
            stops.setdefault(name, []).append(clock[:2]+':'+clock[2:]+':00')
    for seq, (name, times) in enumerate(stops.items(), 1):
        yield times[0], times[-1], name, seq


def export(cache):
    network = json.loads((ROOT/'public-japan/japan/network.json').read_text())
    colors = json.loads((ROOT/'public-japan/japan/colors.json').read_text())['lines']
    stations = {s['name']:s for s in network['stations'] if set(s['lines']).intersection(range(222,227))}
    trips, times, routes = [], [], {}
    for line, lid in LINES.items():
        sheets = [extract(cache, day, line, direction) for day in ['weekday','holiday']
                  for direction in ['up','down']]
        for sheet in sheets:
            sheet['line'] = lid
            key = f"{line}-{sheet['day']}-{sheet['direction']}"
            print(key, len(sheet['trains']))
            for i, (_, kind, _, dest, clocks, _) in enumerate(sheet['trains']):
                trip = f'{key}-{i+1}'
                route = f'{line}-{kind}'
                title = '有馬・三田線' if line == 'ari' else colors[lid]['name']
                routes[route] = (route, title+' '+kind, 2, colors[lid]['diagramColor'][1:].upper(),
                                 'FFFFFF' if lid == 226 else '000000')
                trips.append((route,sheet['day'],trip,dest,int(sheet['direction']=='up')))
                for arr, dep, name, seq in stop_times(sheet, clocks):
                    times.append((trip,arr,dep,stations[name]['id'],seq))
        (DATA/f'sources/shintetsu-{line}.json').write_text(
            json.dumps(sheets, ensure_ascii=False, separators=(',',':'))+'\n')

    with zipfile.ZipFile(DATA/'shintetsu-20250315.zip','w') as archive:
        def table(name, header, rows):
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(header.split())
            writer.writerows(rows)
            archive.writestr(zipfile.ZipInfo(name+'.txt'), buf.getvalue(), zipfile.ZIP_DEFLATED)
        table('agency','agency_name agency_url agency_timezone',
              [('神戸電鉄','https://www.shintetsu.co.jp/','Asia/Tokyo')])
        table('stops','stop_id stop_name stop_lat stop_lon',
              [(s['id'],s['name'],s['lat'],s['lng']) for s in stations.values()])
        table('routes','route_id route_long_name route_type route_color route_text_color',routes.values())
        table('trips','route_id service_id trip_id trip_headsign direction_id',trips)
        table('stop_times','trip_id arrival_time departure_time stop_id stop_sequence',times)
        table('calendar','service_id monday tuesday wednesday thursday friday saturday sunday start_date end_date',
              [('weekday',1,1,1,1,1,0,0,20261201,20261231),('holiday',0,0,0,0,0,1,1,20261201,20261231)])
        table('calendar_dates','service_id date exception_type',
              [(service,date,code) for date in (20261230,20261231)
               for service,code in [('weekday',2),('holiday',1)]])


if __name__ == '__main__':
    cache = Path(sys.argv[1] if len(sys.argv)>1 else '.cache/shintetsu-250315')
    cache.mkdir(exist_ok=True, parents=True)
    export(cache)
