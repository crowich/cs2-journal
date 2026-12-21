"""Validate journal and compile standalone HTML. Run after closing each session."""
import argparse, datetime, json, re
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
    check(path.stem==m['id'] and m['hash'] not in seen,'Duplicate or invalid ID')
    seen.add(m['hash'])
    check(re.fullmatch(r'\d{4}-\d\d-\d\d(-\d\d)?',m['session']),'Session format')
    datetime.date.fromisoformat(m['session'][:10])
    check(m['mode'] in ['MM','Premier','Wingman','FACEIT'],'Unknown mode')
    check(m['rounds'] and m['players'] and set(m['players'])<=set(ids),'Roster mismatch')
    for r in m['rounds']:
        check(r['frames'] and r['end']>r['t'] and set(r['stats'])<=set(m['players']),'Round structure')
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
data=json.dumps(db,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<',r'\u003c')
page=Path('site/template.html').read_text('utf8').replace('__JS__',Path('site/app.js').read_text('utf8')).replace('__DATA__',data)
a.out.mkdir(exist_ok=True,parents=True)
(a.out/'index.html').write_text(page,encoding='utf8',newline='\n')
(a.out/'.nojekyll').touch()
print(len(db['matches']),'matches built in',a.out)

