"""Validate journal and compile standalone HTML. Run after closing each session."""
import argparse, datetime, json, re, shutil
from pathlib import Path
from urllib.parse import urlparse
args=argparse.ArgumentParser()
args.add_argument('--data',type=Path,default=Path('data'))
args.add_argument('--out',type=Path,default=Path('docs'))
a=args.parse_args()
def read(path):
    return json.loads(Path(path).read_text('utf8'))
def check(x,msg):
    if not x:raise ValueError(msg)
def url(x):
    check(x.startswith('https://') and urlparse(x).hostname and not any(c.isspace() for c in x),'Use public HTTPS URLs')
db=read('team.json')
ids=[p['id'] for p in db['players'] if p['id']]
check(ids and len(ids)==len(set(ids)) and all(re.fullmatch(r'\d{17}',s) for s in ids),'Roster IDs')
for p in db['players']:
    if p['avatar']:url(p['avatar'])
for b in db.get('opponents',{}).values():
    check(b['match'].isdigit() and len(b['adr']) in (1,2,3,4,5) and all(type(v) in (float,int) and v>=0 for v in b['adr']),'Opponent data')
db['matches']=[]
seen=set()
for path in sorted(a.data.glob('*.json')):
    m=read(path)
    check(re.fullmatch(r'[A-Za-z0-9_-]{1,80}',m['id']) and path.stem==m['id'] and m['hash'] not in seen,'Duplicate or invalid ID')
    seen.add(m['hash'])
    check(re.fullmatch(r'\d{4}-\d\d-\d\d(-\d\d)?',m['session']),'Session format')
    datetime.date.fromisoformat(m['session'][:10])
    check(m['mode'] in ['MM','Premier','Wingman','FACEIT'],'Unknown mode')
    check(m['rounds'] and m['players'] and set(m['players'])<=set(ids),'Roster mismatch')
    for r in m['rounds']:
        check((r.get('tracks') if m.get('v')==2 else r.get('frames')) and r['end']>r['t'] and set(r['stats'])<=set(m['players']),'Round structure')
        if m.get('v')==2:
            check(m.get('step') and isinstance(m.get('guns'),list) and isinstance(m.get('places'),list),'Track header')
            for rows in r['tracks'].values():
                check(rows and len(rows[0])==11 and all(isinstance(v,(int,float)) for v in rows[0]),'Track key')
                for row in rows[1:]:check(0<len(row) and row[0]>0 and all(isinstance(v,(int,float)) for v in row),'Track delta')
            for h in r.get('hurts',[]):
                check(len(h)==5 and h[0]>=0 and h[1] in r['teams'] and h[2] in r['teams'],'Hurt event')
            for g in r.get('grenades',[]):
                check(len(g)>=10 and g[1] in r['teams'] and 0<=g[2]<=r['end']-r['t'],'Grenade path')
            if 'mvp' in r:check(0<=r['mvp'][0]<=r['end']-r['t'] and r['mvp'][1] in r['teams'],'MVP')
        if 'teamFlashes' in r:
            for tick,player,seconds in r['teamFlashes']:
                check(type(tick)==int and 0<=tick<=r['end']-r['t'] and player in r['stats'] and type(seconds) in (float,int) and seconds>=2,'Flash event')
            for player,x in r['stats'].items():
                check(sum(ev[1]==player for ev in r['teamFlashes'])==x.get('badflash',0),'Flash totals')
        for s in r['stats'].values():
            check(s['n']==1 and all(type(v)==int and v>=0 for v in s.values()),'Stats')
    lobby=m['lobby']
    check(set(lobby)==set().union(*(r['teams'] for r in m['rounds'])) and set(m['players'])<=set(lobby),'Lobby coverage')
    for key,x in lobby.items():
        check(key in m['players'] or re.fullmatch('P[0-9]+',key),'Anonymous lobby ID')
        check(set(x)==set('n k d damage a op fd tr survive multi ud goodflash badflash'.split()) and all(type(v)==int and v>=0 for v in x.values()),'Lobby fields')
        check(x['n']==sum(key in r['teams'] for r in m['rounds']),'Round count')
        if key in m['players']:
            check(all(v==sum(r['stats'].get(key,{}).get(k,0) for r in m['rounds']) for k,v in x.items()),'Lobby totals')
    for n in m['notes']:
        check(n['player'] in m['players'] and 1<=n['round']<=len(m['rounds']) and n['ru'] and n['en'],'Incomplete review')
    for source in m['sources']:url(source['url'])
    db['matches'].append(m)
db['matches'].sort(key=lambda m:(m['session'],m.get('order',0),m['id']),reverse=True)
def js(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<',r'\u003c').replace('\u2028',r'\u2028').replace('\u2029',r'\u2029')
REPLAY=('tracks','frames','effects','hurts','grenades')
light=[];replays={}
for m in db['matches']:
    light.append({**m,'rounds':[{k:v for k,v in r.items() if k not in REPLAY} for r in m['rounds']]})
    replays[m['id']]={'rounds':[{k:v for k,v in r.items() if k in REPLAY} for r in m['rounds']]}
a.out.mkdir(exist_ok=True,parents=True)
for sub in ('assets','data','replays'):(a.out/sub).mkdir(exist_ok=True)
(a.out/'assets'/'style.css').write_text(Path('site/style.css').read_text('utf8'),encoding='utf8',newline='\n')
(a.out/'assets'/'app.js').write_text(Path('site/app.js').read_text('utf8'),encoding='utf8',newline='\n')
shutil.copytree(Path('site/radars'),a.out/'assets'/'radars',dirs_exist_ok=True)
for asset in ('roster.webp','oswald-bold.ttf','oswald-OFL.txt'):
    shutil.copyfile(Path('site')/asset,a.out/'assets'/asset)
(a.out/'data'/'index.js').write_text('window.JOURNAL_DB='+js({**db,'matches':light})+';',encoding='utf8',newline='\n')
for old in (a.out/'replays').glob('*.js'):
    if old.stem not in replays:old.unlink()
for mid,blob in replays.items():
    (a.out/'replays'/(mid+'.js')).write_text('(window.JOURNAL_REPLAYS=window.JOURNAL_REPLAYS||{})['+json.dumps(mid)+']='+js(blob)+';',encoding='utf8',newline='\n')
(a.out/'index.html').write_text(Path('site/template.html').read_text('utf8'),encoding='utf8',newline='\n')
(a.out/'.nojekyll').touch()
print(len(db['matches']),'matches built in',a.out)

