"""Compile JR East GTFS to lazy service-day assets. Run with Python 3 from the project root."""
import csv
import io
import json
import math
import re
import subprocess
import zipfile
from collections import defaultdict, Counter
from functools import lru_cache
from heapq import heappush, heappop
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT/'data/gtfs'
OUT = ROOT/'public-japan/japan/simulation'
# Physical diagram corridors. The first choice resolves parallel tracks.
LINES = {
'003':[435,592,432,389], '004':[408,449,588,435], '023':[601,641,607,602,423,415],
'101':[433,597,385,16,355,18,607,601], '102':[607,611,464,457,400,433],
'103':[422,391], '116':[429,406,353,411,424], '213':[415,423,602,601,607,405],
'214':[405,415,423,602], '215':[415,606,410], '216':[434,393,396,602],
'217':[395], '220':[393,396,602,599,437,423,601], '221':[437,393,396,602,599,601],
'222':[602,601,415,423,393,437,607], '223':[598,429,406,599,602,411,424,496,495],
'228':[407], '229':[443,412,411,409], '230':[424,406,264], '232':[388,411],
'233':[450,388], '236':[399,409,400,597], '237':[453,411,611,409],
'238':[400,409,597,411,453,399,607], '240':[410,606,612,597],
'241':[439,611], '242':[386,611], '243':[413,410,612], '246':[414,410],
'247':[612,574,410,444,420], '248':[612,417,1,448], '250':[445],
'251':[448,612,387], '252':[447,389,440], '254':[402,389], '255':[387,440,411,389],
'256':[451,387], '258':[389,432,387,435], '259':[428,389], '261':[444,411,612],
'262':[427,409], '264':[420], '265':[419,612,389], '266':[417,612,420],
'267':[394,417], '268':[452,612], '269':[425], '274':[392,1,389],
'275':[398,389], '277':[441], '278':[426,298], '280':[430,298],
'295':[597,611,400,433,606], '296':[409,508,411], '608':[391,596],
'623':[596], '624':[396,446,393,437], '628':[600,421,384,609,304,593,607],
'641':[613,376,204], '642':[606,410,415], '652':[416,397,598],
'659':[599], '661':[431], '703':[438,416], '705':[442,400],
'706':[421,442], '708':[446,396,597,598,600], '979':[179,612], '980':[404],
'chuo-rapid':[598,416,397,429,496,495], 'shonan-shinjuku':[607,400,433,611,411],
}

def dist(a,b):
    return math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*math.cos(math.radians((a[0]+b[0])/2)))

def interpolate(a,b,f):
    return tuple(a[i]+f*(b[i]-a[i]) for i in (0,1))

def cell(p):
    return int(p[0]*100),int(p[1]*100)

class Railway:
    def __init__(self, routes):
        self.paths = {}
        self.grid = defaultdict(list)
        self.positions = {}
        counts = Counter()
        use = set(sum(LINES.values(),[]))
        for line, points in routes:
            if line not in use or not points: continue
            key = line, counts[line]
            counts[line] += 1
            self.paths[key] = points
            lengths = [0]
            for i,p in enumerate(points):
                if i:
                    prev=points[i-1]
                    count=1+int(dist(prev,p)/300)
                    for k in range(count):
                        self.grid[cell(interpolate(prev,p,k/count))].append((key,i-1))
                if i: lengths.append(lengths[-1]+dist(points[i-1],p))
            self.positions[key] = lengths

    @lru_cache(None)
    def near(self, point):
        y,x = cell(point)
        candidates = {}
        for j in range(y-1,y+2):
            for k in range(x-1,x+2):
                for key,i in self.grid[j,k]:
                    a,b=self.paths[key][i:i+2]
                    dy,dx=b[0]-a[0],b[1]-a[1]
                    f=max(0,min(1,((point[0]-a[0])*dy+(point[1]-a[1])*dx*.66)/(dy*dy+dx*dx*.66 or 1)))
                    d = dist(point,interpolate(a,b,f))
                    i=round(i+f,4)
                    if d < 900 and (key not in candidates or candidates[key][0]>d):
                        candidates[key] = d,i
        return candidates

    def endpoint(self,part,start):
        line,k,a,b=part
        path=self.paths[line,k]
        i=a if start else b
        n=int(i)
        return interpolate(path[n],path[min(n+1,len(path)-1)],i-n)

    def length(self,parts):
        meters=0
        last=None
        for line,k,a,b in parts:
            path=self.paths[line,k]
            lengths=self.positions[line,k]
            def point(i):
                n=int(i)
                return interpolate(path[n],path[min(n+1,len(path)-1)],i-n)
            if last is not None: meters+=dist(last,point(a))
            last=point(b)
            meters+=abs(lengths[int(a)]+dist(path[int(a)],point(a))
                        -lengths[int(b)]-dist(path[int(b)],point(b)))
        return round(meters,3)

    def build(self, lines, stops):
        # Cut polylines at stations and at branch ends, retaining vertex indices
        # so the client can reuse the map without duplicating national geometry.
        self.edges = defaultdict(list)
        cuts = defaultdict(set)
        anchors = defaultdict(list)
        for key,points in self.paths.items():
            if key[0] not in lines: continue
            for i in [0,len(points)-1]:
                cuts[key].add(i)
                for other,(d,j) in self.near(tuple(points[i][:2])).items():
                    if other[0] in lines and other!=key and d<180:
                        cuts[other].add(j)
                        self.connect((key,i),(other,j),d+50)
        for stop,point in stops.items():
            near = [(d,key,i) for key,(d,i) in self.near(point).items() if key[0] in lines]
            for d,key,i in near:
                if d>max(350,min(near)[0]+90): continue
                cuts[key].add(i)
                anchors[stop].append(((key,i),d))
                for node,delta in anchors[stop][:-1]:
                    if node[0]!=key and delta+d<650:
                        self.connect(node,(key,i),delta+d+300)
        for key,indices in cuts.items():
            order=sorted(indices)
            at=self.positions[key]
            def position(i):
                n=int(i)
                return at[n]+(i-n)*(at[n+1]-at[n]) if n+1<len(at) else at[n]
            for i,j in zip(order,order[1:]):
                self.connect((key,i),(key,j),(position(j)-position(i))*(1+.025*lines.index(key[0])))
        self.anchors=anchors
        self.route.cache_clear()

    def connect(self,a,b,cost):
        self.edges[a].append((b,cost))
        self.edges[b].append((a,cost))

    @lru_cache(None)
    def route(self,a,b):
        goal=dict(self.anchors[b])
        queue=[]
        for node,d in self.anchors[a]: heappush(queue,(d,node,()))
        seen=set()
        while queue:
            cost,node,parts=heappop(queue)
            if node in seen: continue
            seen.add(node)
            if node in goal and parts: return parts
            key,i=node
            for nxt,w in self.edges[node]:
                if nxt in seen: continue
                path=parts
                if nxt[0]==key:
                    if parts and parts[-1][:2]==key and parts[-1][3]==i:
                        path=parts[:-1]+((*key,parts[-1][2],nxt[1]),)
                    else: path=parts+((*key,i,nxt[1]),)
                heappush(queue,(cost+w,nxt,path))
        return ()

def table(z,name):
    return csv.DictReader(io.TextIOWrapper(z.open(name+'.txt'),encoding='utf-8-sig'))

def clock(value):
    h,m,_=map(int,value.split(':'))
    return h*60+m

def read_feed(group,stops):
    sheets=json.loads((DATA/'sources'/f'jreast-{group}-2026-12.json').read_text())
    names={(s['day'],s['direction'],i):t for s in sheets for i,t in enumerate(s['trains'])}
    bynumber={(day,d,t[0]):t for (day,d,i),t in names.items()}
    visits=defaultdict(list)
    exceptions=defaultdict(set)
    with zipfile.ZipFile(DATA/f'jreast-{group}-2026-12.zip') as z:
        for row in table(z,'stops'):
            stops[row['stop_id']]=(row['stop_name'],(float(row['stop_lat']),float(row['stop_lon'])))
        for row in table(z,'stop_times'):

            stop=row['stop_id']

            visits[row['trip_id']].append((stop,clock(row['arrival_time']),clock(row['departure_time'])))
        if 'calendar_dates.txt' in z.namelist():
            for row in table(z,'calendar_dates'):
                if row['service_id'].startswith('except-') and row['exception_type']=='1':continue
                exceptions[row['service_id']].add(int(row['date'][-2:]))
        for t in table(z,'trips'):
            tid=t['trip_id']
            number=t['trip_short_name']
            day='holiday' if 'holiday' in tid else 'weekday'
            direction='down' if '-down-' in tid else 'up'
            col=re.search(r'-(?:weekday|holiday)-(\d+)-',tid)
            src=names[day,direction,int(col[1])] if col else bynumber.get((day,direction,number))
            name=src[1] if src else '普通'

            if group!='023' and '成田エクスプレス' in name: continue
            service=t['service_id']
            dates=sorted(exceptions[service]) if service not in ('weekday','holiday') else []
            mask=tuple(dates if service.startswith('dates-') or service.endswith('-changed') else [-d for d in dates])
            v=visits[tid]
            # Keiyo has its own underground Tokyo platform in the map data.
            if group in ('220','221') and ('わかしお' in name or 'さざなみ' in name):
                v=[('003785' if i=='003766' else i,a,d) for i,a,d in v]
            if mask and not any((d % 7 >= 5 or d >= 30)==(day=='holiday') and
                                (d in mask if mask[0]>0 else -d not in mask) for d in range(1,32)):
                continue  # an alternative timetable replaces the entire month
            yield [group,day,number,name,mask,v]

def combine(a,b):
    """Join overlapping timetable extracts in either direction, never by number alone."""
    def matches(x,y):
        return x[0]==y[0] and max(x[1],y[1])-min(x[2],y[2])<=9

    for i,x in enumerate(a):
        if not matches(x,b[0]):continue
        if len(a)-i>=len(b):
            remaining=iter(a[i:])
            if all(any(matches(z,w) for w in remaining) for z in b):
                return a
        if i==len(a)-1:
            if x[1]<=b[0][2]:
                return a[:i]+[(x[0],x[1],max(x[2],b[0][2]))]+b[1:]
            continue
        # One timetable may print only major stations on a shared stretch.
        # Require both ends and the same ordered stops in the denser table.
        for j,y in enumerate(b[1:],1):
            if not matches(y,a[-1]):continue
            dense,sparse=sorted([a[i:],b[:j+1]],key=len,reverse=True)
            it=iter(dense)
            if not all(any(matches(z,w) for w in it) for z in sparse):continue
            first=(x[0],min(x[1],b[0][1]),max(x[2],b[0][2]))
            last=(y[0],min(a[-1][1],y[1]),max(a[-1][2],y[2]))
            return a[:i]+[first]+dense[1:-1]+[last]+b[j+1:]


def compatible_days(trips):
    # Cut only through services with dissimilar calendars into disjoint sets.
    by_number=defaultdict(list)
    for row in trips:
        by_number[row[1],row[2]].append(row)
    for rows in by_number.values():
        masks={r[4] for r in rows}
        if len(masks)==1 or len({r[0] for r in rows})==1:
            yield from rows
            continue
        days=defaultdict(list)
        for d in range(1,32):
            if (d%7>=5 or d>=30)!=(rows[0][1]=='holiday'):continue
            active=tuple(i for i,(_,_,_,_,mask,_) in enumerate(rows)
                         if not mask or (d in mask if mask[0]>0 else -d not in mask))
            days[active].append(d)
        for active,dates in days.items():
            for i in active:
                yield [*rows[i][:4],tuple(dates),rows[i][5]]

def through(trips):
    buckets=defaultdict(list)
    for group,day,num,name,mask,v in trips:
        rows=buckets[day,num,mask]
        if any(v==other[2] and name==other[1] and group in other[0] for other in rows):continue
        if name.startswith('寝台特急 サンライズ'):
            name='寝台特急 サンライズ出雲・瀬戸'
            if any(v==other[2] and name==other[1] for other in rows):continue
        sources=[group]
        for row in rows[:]:
            groups,other,visits=row
            if group in groups or group=='023' or '023' in groups: continue
            merged=combine(visits,v) or combine(v,visits)
            if not merged: continue
            if any(a[2]>b[1] for a,b in zip(merged,merged[1:])): continue
            sources+=groups
            if len(other)>len(name): name=other
            rows.remove(row)
            v=merged
        rows.append((sources,name,v))
    nex=defaultdict(list)
    for (day,num,mask),rows in buckets.items():
        for groups,name,v in rows:
            trip=[groups,day,num,name,mask,v,{}]
            if groups==['023']: nex[day,name].append(trip)
            else: yield trip
    for pair in nex.values():
        if len(pair)==1:
            yield pair[0]
            continue
        assert len(pair)==2
        primary,branch=sorted(pair,key=lambda x:x[2])
        trunk,side=primary[5],branch[5]
        tokyo='003766'
        if trunk[0][0]==tokyo or trunk[-1][0]==tokyo:
            # Same consist, new train number at Tokyo. There is no terminal dwell here.
            first,last=(primary,branch) if trunk[-1][0]==tokyo else (branch,primary)
            first[6]['renumber']=[last[2],last[5][0][2]]
            first[5]=combine(first[5],last[5])
            assert first[5]
            yield first
        else:
            arrival,departure=next((a,d) for stop,a,d in trunk if stop==tokyo)
            if side[0][0]==tokyo:
                branch[6]['split']=arrival
                primary[6]['branch']=[arrival,branch[2],'新宿']
            else:
                assert side[-1][0]==tokyo and side[-1][1]<=departure
                branch[6]['join']=[departure,primary[2],'東京','成田空港']
            yield primary
            yield branch

def couple(trips,stops):
    # Use the published parent number and junction, never assume all trains
    # with a common name split. 258 repeats the full Komachi trunk from 003.
    partners={}
    for g in ('003','223','101','258'):
        for sheet in json.loads((DATA/'sources'/f'jreast-{g}-2026-12.json').read_text()):
            notes=next(r['cells'] for r in sheet['additional_rows'] if r['label']=='記事')
            for t,note in zip(sheet['trains'],notes):
                match=re.search(r'([^ ]+)－([^ ]+)間は(\d+[BM])〔[^〕]+〕に併結',note)
                if not match:continue
                down=sheet['direction']=='down'
                partners[g,sheet['day'],t[0]]=match[3],match[2 if down else 1],down

    by_number=defaultdict(list)
    for trip in trips:by_number[trip[1],trip[2]].append(trip)
    for trip in trips[:]:
        groups,day,num,name,mask,v,flags=trip
        info=next((partners[g,day,num] for g in groups if (g,day,num) in partners),None)
        if not info:
            # A standalone Tsubasa changes number at Fukushima.
            if '003' in groups and 'つばさ' in name and num.endswith('B'):
                for side in by_number[day,num[:-1]+'M']:
                    if side[3]!=name or side[4]!=mask or side not in trips:continue
                    first,last=(trip,side) if v[0][1]<side[5][0][1] else (side,trip)
                    if first[5][-1][0]!=last[5][0][0]:continue
                    merged=combine(first[5],last[5])
                    if not merged:continue
                    first[6]['renumber']=[last[2],last[5][0][2]]
                    first[5]=merged
                    trips.remove(last)
                    break
            continue
        partner,junction,down=info
        split=next((i for i,x in enumerate(v) if stops[x[0]][0]==junction),None)
        if split is None:continue
        for main in by_number[day,partner]:
            if not set(main[0]).intersection(groups+['003'] if '258' in groups else groups):continue
            stop=next((x for x in main[5] if stops[x[0]][0]==junction),None)
            if not stop or abs(stop[1]-v[split][1])>25:continue
            _,arrival,departure=stop
            if down:
                trip[5]=v[split:]
                flags['split']=min(arrival,v[split][2])
                main[6]['branch']=[arrival,num,stops[v[-1][0]][0]]
            else:
                trip[5]=v[:split+1]
                flags['join']=[departure,partner,junction,stops[main[5][-1][0]][0]]
            assert len(trip[5])>=2
        if not flags: print('Unpaired',day,num,partner)

def dump(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')

def generate():
    OUT.mkdir(exist_ok=True)
    groups={p.name[7:-12] for p in DATA.glob('jreast-*-2026-12.zip')}
    assert groups==set(LINES)|{'630'},groups.symmetric_difference(LINES)
    network=json.loads((ROOT/'public-japan/japan/network.json').read_text())
    stops={a['id']:(a['name'],(a['lat'],a['lng'])) for a in network['stations']}
    routes=json.loads(subprocess.check_output(['node',ROOT/'scripts/jr-geometry.mjs']))
    railway=Railway(routes)
    services=[trip for g in LINES for trip in read_feed(g,stops)]
    trips=list(through(compatible_days(services)))
    couple(trips,stops)
    links={}
    index=defaultdict(dict)
    files=defaultdict(list)
    priority=['003','004','023','102','shonan-shinjuku','223','240','295','chuo-rapid']
    for groups,day,num,name,mask,v,flags in trips:
        group=next((g for g in priority if g in groups),groups[0])
        files[group,day].append((groups,num,name,mask,v,flags))
    for g,lines in LINES.items():
        coords={i:stops[i][1] for group,day,_,_,_,v in services if g==group for i,_,_ in v}
        if g=='102': coords['002592']=stops['002592'][1] # Kurihashi: JR / Tobu handoff
        railway.build(lines,coords)
        for group,day,_,_,_,v in services:
            if group!=g:continue
            for (a,*_),(b,*_) in zip(v,v[1:]):
                parts=railway.route(a,b)
                assert parts,(g,a,b)
                links[g,a,b]=parts
    # Force the JR Utsunomiya corridor north of Omiya to the Tobu connection.
    kurihashi='002592'
    nikko={kurihashi:stops[kurihashi][1]}
    for g,a,b in list(links):
        if g=='102' and {stops[a][0],stops[b][0]}=={'大宮','栃木'}:
            nikko.update({a:stops[a][1],b:stops[b][1]})
            railway.build([611,464],nikko)
            links[g,a,b]=railway.route(a,kurihashi)+railway.route(kurihashi,b)
            assert {p[0] for p in links[g,a,b]}=={611,464}
    for (group,day),records in sorted(files.items()):
        routes={}
        rows=[]
        for groups,num,name,mask,v,flags in records:
            legs=[]
            # The up N'EX table prints arrival-only clocks west of Tokyo.
            # Preserve those as arrivals instead of subtracting an inferred dwell.
            if group=='023' and stops[v[-1][0]][0] in ('新宿','大船'):
                flags['arrivals']=[j for j,(i,_,_) in enumerate(v[1:])
                                   if stops[i][0] in ('品川','渋谷','武蔵小杉','横浜','戸塚')]
            sections=[next(links[g,a[0],b[0]] for g in [group,*groups] if (g,a[0],b[0]) in links)
                      for a,b in zip(v,v[1:])]
            for j,parts in enumerate(sections):
                a=v[j][0]
                b,arr,leave=v[j+1]
                # At fragment seams use a single station position. A final
                # point from the outgoing fragment closes the platform gap.
                if j+1<len(sections):
                    head=sections[j+1][0]
                    gap=dist(railway.endpoint(parts[-1],False),railway.endpoint(head,True))
                    if gap>0.01:
                        assert gap<700,(group,num,stops[b],gap)
                        parts+=((*head[:3],head[2]),)
                key=(stops[a][0],stops[b][0],parts)
                legs.extend([routes.setdefault(key,len(routes)),arr,leave])
                for line,k,i,j in parts:
                    span=index[group].setdefault((line,k),[i,i])
                    span[:]=min(span[0],i,j),max(span[1],i,j)
            rows.append([num,name,mask,v[0][2],legs,flags])
        table_rows=[[a,b,parts,railway.length(parts)] for a,b,parts in routes]
        assert all(r[3]>0 for r in table_rows)
        dump(OUT/f'jr-{group}-{day}.json',{'routes':table_rows,'trains':rows})
    dump(ROOT/'src/jr-index.json',{g:[[line,k,int(a),math.ceil(b)] for (line,k),(a,b) in spans.items()] for g,spans in index.items()})
    print(len(services),'source rows;',len(trips),'simulated services;',len(files),'slices')
    assert set(LINES)=={g for trip in trips for g in trip[0]}
    print('Fully merged into other slices:',set(LINES)-set(index))

if __name__=='__main__':
    generate()
