"""python scripts/import-keikyu.py schedule_all.pdf (PyMuPDF, fonttools)."""
import collections, csv, hashlib, io, json, math, re, subprocess, sys, zipfile
from pathlib import Path
import fitz
from fontTools.cffLib import CFFFontSet
from fontTools.pens.recordingPen import RecordingPen

ROOT=Path(__file__).resolve().parents[1]
URL='https://www.keikyu.co.jp/ride/kakueki/pdf/schedule_all.pdf'
# The train grades are font subsets with different encodings on each page.
# Match the outlines to the symbols in the weekday legend (printed page 1).
grades={169:'通勤特急',151:'ウィング',182:'エアポート快特',148:'快特',161:'特急',140:'アクセス特急',128:'急行',143:'快速'}
def extract(doc):
    for i in [*range(6,76),*range(78,144)]:
        page=doc[i]
        cells=collections.defaultdict(list)
        headers=[]
        def put(x,y,c):
            if c=='号' and x<170:headers.append(y)
            if x>76:
                cells[round((x-(85.75 if i%2 else 99.92))/15.59055)].append((round(y,2),x,c))
        for block in page.get_text('rawdict')['blocks']:
            for line in block.get('lines',[]):
                for span in line['spans']:
                    for ch in span['chars']:
                        c=ch['c']
                        if ord(c)>32 and c!='…':
                            a,b,x,_=ch['bbox']
                            put((a+x)/2,ch['origin'][1],c)
        fonts={}
        for ref,ext,_,name,*_ in page.get_fonts():
            if ext!='cff' or 'EdiF' not in name:continue
            f=CFFFontSet()
            f.decompile(io.BytesIO(doc.extract_font(ref)[3]),None)
            t=f[0]
            for gid,key in enumerate(t.charset):
                pen=RecordingPen()
                t.CharStrings[key].draw(pen)
                fonts[name.split('+')[-1],gid]=len(pen.value)
        for span in page.get_texttrace():
            if 'EdiF' in span['font'] and 12<span['size']<13:
                for _,gid,(x,y),_ in span['chars']:
                    n=fonts[span['font'],gid]
                    put(x+6.375,y,grades.get(n,'?'+str(n)))
        shift=min(headers)
        yield i,shift,{j:sorted(v) for j,v in cells.items() if 0<=j<25}

def grid(names,ys):
    names=names.split()
    assert len(names)==len(ys),(len(names),len(ys))
    return list(zip(names,ys))

D=grid('''泉岳寺 品川 品川 北品川 新馬場 青物横丁 鮫洲 鮫洲 立会川 大森海岸 平和島 平和島 大森町 梅屋敷 京急蒲田 京急蒲田
糀谷 大鳥居 穴守稲荷 天空橋 羽田空港第3ターミナル 羽田空港第1・第2ターミナル
雑色 六郷土手 京急川崎 京急川崎 八丁畷 鶴見市場 京急鶴見 花月総持寺 生麦 生麦 京急新子安 子安 神奈川新町 神奈川新町 京急東神奈川 神奈川 横浜 横浜 戸部 日ノ出町 黄金町 南太田 南太田 井土ヶ谷 弘明寺 上大岡 上大岡 屏風浦 杉田 京急富岡 能見台 金沢文庫 金沢文庫 金沢八景 金沢八景 六浦 神武寺 逗子・葉山 追浜 京急田浦 安針塚 逸見 逸見 汐入 横須賀中央 県立大学 堀ノ内 堀ノ内 京急大津 馬堀海岸 浦賀 新大津 北久里浜 京急久里浜 京急久里浜 YRP野比 京急長沢 津久井浜 三浦海岸 三崎口''',
[133.2,139.6,147.3,153.7,160.1,166.5,172.8,180.7,187,193.4,199.8,207.6,214,220.3,226.7,242.3,248.7,255.1,261.4,267.8,274.2,280.6,288.4,294.7,301.1,308.9,315.3,321.7,328.1,334.4,340.8,348.6,355,361.4,367.7,375.5,381.9,388.3,394.7,402.5,408.8,415.2,421.6,428,435.8,442.1,448.5,454.9,462.7,469.1,475.4,481.8,488.2,494.6,502.4,508.8,516.5,522.9,529.3,535.7,543.5,549.9,556.2,562.6,570.4,576.8,583.2,589.5,595.9,603.7,610.1,616.5,622.9,638.4,644.8,651.2,659,665.4,671.8,678.1,684.5,690.9])
U=grid('''三崎口 三浦海岸 津久井浜 京急長沢 YRP野比 京急久里浜 京急久里浜 北久里浜 新大津 浦賀 馬堀海岸 京急大津 堀ノ内 堀ノ内 県立大学 横須賀中央 汐入 逸見 逸見 安針塚 京急田浦 追浜 逗子・葉山 神武寺 六浦 金沢八景 金沢八景 金沢文庫 金沢文庫 能見台 京急富岡 京急富岡 杉田 屏風浦 上大岡 上大岡 弘明寺 井土ヶ谷 南太田 南太田 黄金町 日ノ出町 戸部 横浜 横浜 神奈川 京急東神奈川 神奈川新町 神奈川新町 子安 京急新子安 生麦 花月総持寺 京急鶴見 京急鶴見 鶴見市場 八丁畷 京急川崎 京急川崎 六郷土手 雑色 羽田空港第1・第2ターミナル 羽田空港第3ターミナル 天空橋 穴守稲荷 大鳥居 糀谷 京急蒲田 京急蒲田 梅屋敷 大森町 平和島 平和島 大森海岸 立会川 鮫洲 鮫洲 青物横丁 新馬場 北品川 品川 品川 泉岳寺''',
[95.6,102,108.4,114.7,121.1,127.5,135.3,141.7,148.1,163.6,170,176.4,182.8,190.6,196.9,203.3,209.7,216.1,223.9,230.2,236.6,243,250.8,257.2,263.6,269.9,277.7,284.1,291.9,298.3,304.7,312.5,318.8,325.2,331.6,339.4,345.8,352.1,358.5,366.3,372.7,379.1,385.4,391.8,399.6,406,412.4,418.8,426.6,432.9,439.3,445.7,452.1,458.4,466.2,472.6,479,485.4,493.2,499.6,505.9,513.7,520.1,526.5,532.9,539.2,545.6,552,567.6,574,580.3,586.7,594.5,600.9,607.3,613.6,621.4,627.8,634.2,640.6,647,654.7,661.1])
N=grid('''成田空港 空港第2ビル 印旛日本医大 印西牧の原 千葉ニュータウン中央 新鎌ヶ谷 東松戸 京成高砂 京成高砂 青砥 京成立石 四ツ木 八広 京成曳舟 押上 押上 本所吾妻橋 浅草 蔵前 浅草橋 東日本橋 人形町 日本橋 宝町 東銀座 新橋 大門 三田 泉岳寺 西馬込''',
[111.9,118.3,124.7,131,137.4,143.8,150.2,156.6,164.3,170.7,177.1,183.5,189.9,196.2,202.6,210.4,216.8,223.2,229.6,235.9,242.3,248.7,255.1,261.4,267.8,274.2,280.6,286.9,293.3,299.7])
S=list(zip([a for a,_ in N][::-1],[503.1,509.5,515.9,522.2,528.6,535,541.4,547.7,554.1,560.5,566.9,573.2,579.6,586,592.4,608,614.4,620.7,627.1,633.5,639.9,646.2,654,660.4,666.8,673.2,679.5,685.9,692.3,698.7]))
DA='京急川崎 港町 鈴木町 川崎大師 東門前 大師橋 小島新田'.split()
def parse(pages):
    for i,shift,cells in pages:
        day='weekday' if i<76 else 'holiday'
        small=i in [64,65,132,133]
        north=66<=i<=75 or i>=134
        up=36<=i<=63 or 106<=i<=131
        dy=shift-(135.29 if small else 63 if north else 37.5 if up else 38.91)
        for j,col in sorted(cells.items()):
            if j<(6 if i in [6,36,78,106] else 2 if i in [66,134] else 0):continue
            chars=[(y-dy,c)for y,x,c in col]
            def text(row):
                return ''.join(c for y,c in chars if abs(y-row)<.35)
            def number(row):
                return re.sub('[^A-Z0-9]','',text(row))
            def kind(row):
                return next((c for y,c in chars if abs(y-row)<.45 and len(c)>1),'普通')
            def trip(key,direction,num,grade,rows,other=''):
                stops=[]
                for station,y in rows:
                    t=text(y)
                    if re.fullmatch('[0-9]{3,4}',t):
                        h,m=divmod(int(t),100)
                        clock=(h+24*(h<3))*60+m
                        if stops and stops[-1][0]==station:stops[-1][2]=clock
                        else:stops.append([station,clock,clock])
                if not stops:return
                if grade=='ウィング':
                    grade='モーニング・ウィング' if direction else 'イブニング・ウィング'
                assert not grade.startswith('?') and num and len(stops)>1,(i,j,grade,num,stops)
                yield dict(day=day,key=key,d=direction,num=num,type=grade,v=stops,other=other,ref=[i,j])
            if small:
                for b in range(8):
                    r=135.29+73.701*b
                    yield from trip('daishi',i%2,number(r),'普通',zip(DA[::-1] if i%2 else DA,[r+7.8+6.378*k for k in range(7)]))
            elif north:
                yield from trip('link',0,number(63),kind(70),N,number(307.5))
                yield from trip('link',1,number(495.3) or number(397.5),kind(599.4),S,number(397.5))
            elif up:
                yield from trip('main',1,number(37.5),kind(44.53),U,number(668.9))
            else:
                yield from trip('main',0,number(82.85) or number(38.92),kind(89.88),D,number(38.92))

EXTRA=['京成佐倉','宗吾参道','京成成田','芝山千代田']
def extends(pages,trips):
    # The main table header also gives departure/arrival beyond Takasago.
    lookup={i:(shift,c)for i,shift,c in pages}
    endpoints={}
    for a in trips:
        if a['key']!='main' or not a['other']:continue
        i,j=a['ref']
        shift,c=lookup[i]
        y=shift+(653.4 if a['d'] else 15.59)
        station=''.join(b for h,x,b in c[j] if abs(h-y)<.35)
        if station not in EXTRA:continue
        t=''.join(b for h,x,b in c[j] if abs(h-y-6.38)<.35)
        h,m=divmod(int(t),100)
        t=h*60+m+1440*(h<3)
        endpoints[a['day'],a['d'],a['other']]=[station,t,t]
    for a in trips:
        if a['key']=='link':
            end=endpoints.pop((a['day'],a['d'],a['num']),None)
            if end:
                assert a['v'][-a['d']][0]=='京成高砂'
                a['v'].insert(len(a['v']) if a['d'] else 0,end)
    assert not endpoints,endpoints

def chain(trips):
    starts=collections.defaultdict(list)
    for i,a in enumerate(trips):
        starts[a['day'],a['v'][0][0]].append(i)
    after={}
    before=set()
    for i,a in enumerate(trips):
        station,arr,dep=a['v'][-1]
        for j in starts[a['day'],station]:
            b=trips[j]
            if a['key']=='daishi' or b['key']=='daishi':continue
            if station=='京急蒲田':
                # The airport reversal is printed twice, with two train numbers.
                join=a['d']!=b['d'] and a['v'][-1]==b['v'][0] and (
                     ('羽田' in a['v'][0][0])!=('羽田' in b['v'][-1][0]))
            else:
                # A connection to/from Nishi-magome in the same column is
                # a transfer. A matching number and direction are essential.
                join=a['num']==b['num'] and a['d']==b['d'] and 0<=b['v'][0][1]-dep<=10
            if join:
                assert i not in after and j not in before,(i,j)
                after[i]=j
                before.add(j)
    print('Joins',collections.Counter(trips[i]['v'][-1][0] for i in after))
    for i in range(len(trips)):
        if i in before:continue
        parts=[trips[i]]
        while i in after:
            i=after[i]
            parts.append(trips[i])
        yield parts

def combine(parts):
    v=[]
    for a in parts:
        start=0
        if v:
            assert v[-1][0]==a['v'][0][0]
            v[-1][2]=a['v'][0][2]
            start=1
        v.extend(row[:] for row in a['v'][start:])
    assert all(x[1]<=x[2] and x[2]<y[1] for x,y in zip(v,v[1:])),v
    return v

def hhmm(t):
    return f'{t//60:02d}{t%60:02d}'

def write_sheets(trips):
    for key in ('main','daishi','link'):
        sheets=[]
        for day in ('weekday','holiday'):
            for d in (0,1):
                if key=='main': names=[s for s,_ in (U if d else D)]
                if key=='link':
                    names=EXTRA[::-1]+[s for s,_ in N]
                    if d:names.reverse()
                if key=='daishi':names=DA[::-1] if d else DA
                events=['着' if i==len(names)-1 or n==names[i+1] else '発' for i,n in enumerate(names)]
                rows=[]
                for a in trips:
                    if (a['key'],a['day'],a['d'])!=(key,day,d):continue
                    v=a['v']
                    clocks=['']*len(names)
                    for n,arr,dep in v:
                        i=names.index(n)
                        if names.count(n)==2:
                            if n!=v[0][0] or arr!=dep:clocks[i]=hhmm(arr)
                            if n!=v[-1][0] or arr!=dep:clocks[i+1]=hhmm(dep)
                        else:clocks[i]=hhmm(dep)
                    rows.append([a['num'],a['type'],'',v[-1][0],clocks,v[0][0]])
                sheets.append(dict(day=day,direction='up' if d else 'down',stations=names,events=events,
                                   trains=rows,url=URL,line='keikyu'))
        dump(ROOT/f'data/gtfs/sources/keikyu-{key}.json',sheets)

def dump(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')

LINES=[68,69,70,71,72,378,60,65,528,583,64,199]
def stations():
    net=json.loads((ROOT/'public-japan/japan/network.json').read_text())
    return {s['name']:s for s in net['stations'] if set(s['lines']).intersection(LINES)}

def route_lines(a,b,kind):
    if {a,b}=={'三浦海岸','横須賀中央'}:return [68,72]
    if {a,b}=={'品川','羽田空港第3ターミナル'}:return [72,69]
    if '芝山千代田' in (a,b):return [65,64,199]
    if {a,b}=={'青砥','京成高砂'}:return [65]
    if a in ('成田空港','空港第2ビル') or b in ('成田空港','空港第2ビル'):
        return [583] if kind=='アクセス特急' else [65]
    return [line for line in LINES if line in stops[a]['lines'] and line in stops[b]['lines']
            and (line!=528 or kind!='アクセス特急')]

def simulate(chains,geo):
    import runpy
    jr=runpy.run_path(str(ROOT/'scripts/build-jr-simulation.py'))
    jr['LINES'].clear()
    jr['LINES']['kk']=LINES
    railway=jr['Railway'](geo)
    needed=collections.defaultdict(set)
    for parts in chains:
        for a in parts:
            for x,y in zip(a['v'],a['v'][1:]):
                needed[tuple(route_lines(x[0],y[0],a['type']))].add((x[0],y[0]))
    links={}
    for lines,pairs in needed.items():
        assert lines,pairs
        coords={s:(stops[s]['lat'],stops[s]['lng']) for pair in pairs for s in pair}
        railway.build(list(lines),coords)
        for a,b in pairs:
            path=railway.route(a,b)
            assert path,(a,b,lines)
            links[lines,a,b]=path
    spans={}
    for day in ('weekday','holiday'):
        routes={}
        trains=[]
        for parts in chains:
            head=parts[0]
            if head['day']!=day:continue
            v=combine(parts)
            changes=service_parts(parts)
            flags={'changes':changes[1:]}
            legs=[]
            for a in parts:
                for x,y in zip(a['v'],a['v'][1:]):
                    s,t=x[0],y[0]
                    path=links[tuple(route_lines(s,t,a['type'])),s,t]
                    key=(s,t,path)
                    idx=routes.setdefault(key,len(routes))
                    for l,k,i,j in path:
                        span=spans.setdefault((l,k),[i,i])
                        span[:]=min(i,j,span[0]),max(i,j,span[1])
                    legs.extend([idx,*v[len(legs)//3+1][1:]])
            trains.append([head['num'],changes[0][2],[],v[0][2],legs,flags])
        rows=[[s,t,path,railway.length(path)] for s,t,path in routes]
        print(day,len(trains),len(routes))
        dump(ROOT/f'public-japan/japan/simulation/keikyu-{day}.json',dict(routes=rows,trains=trains))
    dump(ROOT/'src/keikyu-index.json',[[l,k,int(a),math.ceil(b)]for (l,k),(a,b) in spans.items()])

def service_parts(parts):
    """Return the operating number and grade at each change, keyed by stop index."""
    changes=[]
    at=0
    for a in parts:
        for i,(station,_,_) in enumerate(a['v'][:-1]):
            kind=a['type']
            if a['key']=='link':
                # The grade row refers to Keisei. On Asakusa use the
                # printed stopping pattern, including airport express runs.
                names=[s for s,_,_ in a['v']]
                if (i>=names.index('押上'))!=bool(a['d']):
                    kind='普通' if '蔵前' in names else 'エアポート快特'
            if not changes or changes[-1][1:]!=[a['num'],kind]:
                changes.append([at,a['num'],kind])
            at+=1
    return changes

def export(chains):
    def clock(t):return f'{t//60:02d}:{t%60:02d}:00'
    used=set()
    trips=[]
    times=[]
    changes=[]
    sources=[]
    routes={'main':'京急本線','air':'京急空港線','zushi':'京急逗子線','kuri':'京急久里浜線',
            'daishi':'京急大師線','link':'都営浅草線・京成押上線ほか（連絡表掲載分）'}
    for i,parts in enumerate(chains):
        v=combine(parts)
        names={s for s,_,_ in v}
        route='main'
        if parts[0]['key']=='daishi':route='daishi'
        elif all(a['key']=='link' for a in parts):route='link'
        elif any('羽田空港' in s for s in names):route='air'
        elif '逗子・葉山' in names:route='zushi'
        elif names.intersection({'京急久里浜','三崎口','三浦海岸'}):route='kuri'
        trip=f'KK{i+1:04d}'
        a=parts[0]
        trips.append([route,a['day'],trip,v[-1][0],a['num'],a['d']])
        for j,(s,arr,dep) in enumerate(v,1):
            used.add(s)
            times.append([trip,clock(arr),clock(dep),stops[s]['id'],j])
        for idx,num,kind in service_parts(parts):
            changes.append([trip,idx+1,num,kind])
        for part in parts:
            page,col=part['ref']
            sources.append([trip,page+1,col+1,part['num'],part['type']])
    with zipfile.ZipFile(ROOT/'data/gtfs/keikyu-2026-12.zip','w') as z:
        def write(name,header,rows):
            buf=io.StringIO()
            writer=csv.writer(buf)
            writer.writerow(header.split())
            writer.writerows(rows)
            z.writestr(zipfile.ZipInfo(name+'.txt'),buf.getvalue(),compress_type=zipfile.ZIP_DEFLATED)
        write('agency','agency_id agency_name agency_url agency_timezone',
              [['KK','京浜急行電鉄','https://www.keikyu.co.jp/','Asia/Tokyo']])
        write('routes','route_id agency_id route_long_name route_type',
              [[k,'KK',v,2] for k,v in routes.items()])
        write('stops','stop_id stop_name stop_lat stop_lon',
              [[stops[s]['id'],s,stops[s]['lat'],stops[s]['lng']] for s in sorted(used)])
        write('calendar','service_id monday tuesday wednesday thursday friday saturday sunday start_date end_date',
              [['weekday',1,1,1,1,1,0,0,20261201,20261231],['holiday',0,0,0,0,0,1,1,20261201,20261231]])
        write('calendar_dates','service_id date exception_type',
              [[s,d,t]for d in (20261230,20261231)for s,t in [('weekday',2),('holiday',1)]])
        write('trips','route_id service_id trip_id trip_headsign trip_short_name direction_id',trips)
        write('stop_times','trip_id arrival_time departure_time stop_id stop_sequence',times)
        write('train_changes','trip_id stop_sequence train_number train_type',changes)
        write('source_columns','trip_id pdf_page column_number train_number train_type',sources)
    print(len(used),'stations',len(times),'stop times',len(trips),'trips')

if __name__=='__main__':
    pdf=Path(sys.argv[1])
    if hashlib.sha256(pdf.read_bytes()).hexdigest()!='801b16e0ba04910265f3ea14f7fafc61c570b548043b8c4ddb2a7b8e739b3e98':
        raise SystemExit('Expected the 2026-11-21 schedule_all.pdf. Review row coordinates before changing editions.')
    with fitz.open(pdf) as doc: pages=list(extract(doc))
    trips=list(parse(pages))
    extends(pages,trips)
    chains=list(chain(trips))
    assert sum(map(len,chains))==len(trips)==3510
    stops=stations()
    simulate(chains,json.loads(subprocess.check_output(['node',ROOT/'scripts/jr-geometry.mjs'])))
    export(chains)
    write_sheets(trips)
