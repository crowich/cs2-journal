"""Run from the repository root. Read plain player messages from stdin."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import subprocess
import sys
import shutil
import tempfile
import time
from urllib.parse import unquote

from audit import audit
from csstats import parse, resolve, WATCH
from steam_demo import decode, download, lookup, playing, fields

CACHE = Path('.journal')
DATA = Path('data')


def load(path):
    return json.loads(path.read_text('utf8'))


def location(m, r, player, tick):
    pos = None
    stamp = 0
    for row in r.get('tracks',{}).get(player,[]):
        stamp += row[0]*m['step']
        if stamp>tick:
            break
        if len(row)>8:
            pos = (pos or 0)+row[8]
    return m['places'][pos] if pos is not None else '?'


def brief(m, names, details=False):
    rounds=m['rounds']
    wins=sum(r['win'] for r in rounds)
    lines=[f"{m['id']} v{m.get('v',1)} {m['session']} {m['mode']} {m['map']} {wins}:{len(rounds)-wins}"]
    for s in m['players']:
        totals=Counter()
        candidates=[]
        for i,r in enumerate(rounds,1):
            a=r['stats'].get(s)
            if not a:
                continue
            totals.update(a)
            if details:
                candidates.append((i,r,a))
        n=totals['n']
        lines.append(f"{names[s]} {totals['k']}/{totals['d']}/{totals['a']} ADR {totals['damage']/n:.1f} KAST {totals['kast']}/{n} OP/FD {totals['op']}/{totals['fd']} TR {totals['tr']} flash≥2s enemy/ally {totals['goodflash']}/{totals['badflash']}")
        if details:
            kills=[c for c in candidates if c[2].get('k')]
            deaths=[c for c in candidates if c[2].get('d')]
            chosen=[]
            if kills:
                chosen.append(max(kills,key=lambda c:(c[1]['win'],c[2]['k'],c[2].get('damage',0))))
            if deaths:
                chosen.append(max(deaths,key=lambda c:(c not in chosen,not c[2].get('traded'),c[2].get('fd',0),not c[1]['win'],c[2].get('near',0))))
            for i,r,a in chosen:
                events=[]
                for t,kind,k,v,gun,_ in r['log']:
                    if kind=='K' and s in (k,v):
                        sec=t//64
                        events.append(f"{sec//60:02}:{sec%60:02}{'+' if k==s else '-'}{gun}@{location(m,r,s,t)}")
                lines.append(f" R{i} {r['side']} {'W' if r['win'] else 'L'} "+' '.join(events)+(' traded' if a.get('traded') else ''))
    return '\n'.join(lines)


def merge(old,new):
    if old:
        for key in ('id','hash','map','mode','session'):
            if old[key]!=new[key]:
                raise ValueError('conflict_'+key)
        if not set(old['players'])<=set(new['players']):
            raise ValueError('lost_player')
        def timeline(obj):
            return [(r['t'],r['end'],r['win'],r['side']) for r in obj['rounds']]
        if timeline(old)!=timeline(new):
            raise ValueError('round_conflict')
        for s in old['players']:
            for key in ('k','d','a'):
                if old['lobby'][s][key]!=new['lobby'][s][key]:
                    raise ValueError('score_conflict')
        for key in ('notes','sources','order'):
            if key in old:
                new[key]=old[key]
    return new


def review(staged,m,names):
    print('review',staged,brief(m,names,True))
    notes=staged.with_suffix('.notes.json')
    if not notes.exists():
        notes.write_text(json.dumps(m['notes'],ensure_ascii=False,indent=2),'utf8')
    pending=set(m['players'])
    for path in sorted(DATA.glob('*.json'),reverse=True):
        if not pending:
            break
        prev=load(path)
        if prev['mode']!=m['mode'] or (prev['session'],prev['id']) >= (m['session'],m['id']):
            continue
        for n in reversed(prev['notes']):
            sid=n['player']
            if sid in pending:
                print(names[sid],'prev',prev['session'],n['ru'][:200])
                pending.remove(sid)
    print('notes',notes,*(names[s]+'='+s for s in m['players']))


def run_job(code,args,names,seen):
    mid=str(decode(code)[0])
    if mid in seen:
        return
    seen.add(mid)
    path=DATA/(mid+'.json')
    old=load(path) if path.exists() else None
    if old and old.get('v')==2:
        print(brief(old,names,args.details))
        return
    staged=CACHE/'stage'/path.name
    if staged.exists():
        review(staged,merge(old,load(staged)),names)
        report=staged.with_suffix('.txt')
        if report.exists():
            print(report.read_text('utf8'))
        return
    session=old['session'] if old else args.session
    demo=CACHE/(mid+'.dem')
    for folder in args.demos:
        direct=folder/demo.name
        if direct.is_file():
            demo=direct
            break
        for f in folder.glob('match730_*.dem.info'):
            try:
                if next(fields(f.read_bytes()))==(1,int(mid)) and f.with_suffix('').is_file():
                    demo=f.with_suffix('')
                    break
            except (ValueError, StopIteration):
                continue
    if demo.exists() and not session:
        from datetime import datetime
        for info in (demo.with_suffix('.dem.info'),CACHE/(mid+'.info')):
            if info.exists():
                metadata=dict(fields(info.read_bytes()))
                if metadata.get(1)==int(mid) and metadata.get(2):
                    session=datetime.fromtimestamp(metadata[2]).date().isoformat()
                    break
    if not demo.exists() or not session:
        if not args.fetch:
            print(mid,'v1' if old else 'new','need_fetch' if not demo.exists() else 'need_session')
            return
        if not (CACHE/(mid+'.info')).exists() and not args.boiler:
            raise ValueError('set_CS2_BOILER')
        if not (CACHE/(mid+'.info')).exists() and args.wait:
            until=time.monotonic()+args.wait
            while playing() and time.monotonic()<until:
                time.sleep(min(10,max(0,until-time.monotonic())))
        url,date=lookup(code,args.boiler,CACHE)
        session=session or date
        if not demo.exists():
            download(url,demo)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        result=subprocess.run([sys.executable,'analyze.py',str(demo),'--mode',old['mode'] if old else args.mode,
                               '--session',session,'--id',mid,'--out',tmp],capture_output=True,text=True,
                              env={**os.environ,'RAYON_NUM_THREADS':'3','OMP_NUM_THREADS':'1'})
        if result.returncode:
            (CACHE/(mid+'.err')).write_text(result.stderr,'utf8')
            raise ValueError('need_mode' if 'need_mode' in result.stderr else 'see_local_err')
        new=merge(old,load(Path(tmp)/path.name))
        for other in DATA.glob('*.json'):
            if other!=path and load(other)['hash']==new['hash']:
                raise ValueError('duplicate_'+other.stem)
        staged=CACHE/'stage'/path.name
        staged.parent.mkdir(exist_ok=True)
        if staged.exists():
            new=merge(load(staged),new)
        report=audit(demo,new,names)
        staged.write_text(json.dumps(new,ensure_ascii=False,separators=(',',':')),'utf8')
        review(staged,new,names)
        staged.with_suffix('.txt').write_text(report,'utf8')
        print(report)


def apply_reviews(ids):
    # Build the entire proposed journal in isolation before touching public files.
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        data=Path(tmp)/'data'
        shutil.copytree(DATA,data)
        for mid in dict.fromkeys(ids):
            if not mid.isascii() or not mid.isdecimal():
                raise ValueError('invalid_id')
            name=mid+'.json'
            target=data/name
            old=load(target) if target.exists() else None
            if old and old.get('v')==2:
                raise ValueError('already_v2')
            m=merge(old,load(CACHE/'stage'/name))
            notes=(CACHE/'stage'/name).with_suffix('.notes.json')
            if notes.exists():
                for note in load(notes):
                    if note not in m['notes']:
                        m['notes'].append(note)
            if m.get('v')!=2 or m['id']!=mid:
                raise ValueError('invalid_stage')
            if any(sum(n['player']==s for n in m['notes'])<2 for s in m['players']):
                raise ValueError('missing_notes')
            target.write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),'utf8')
        subprocess.run([sys.executable,'build.py','--data',str(data),'--out',str(Path(tmp)/'docs')],check=True)
        for mid in dict.fromkeys(ids):
            name=mid+'.json'
            (data/name).replace(DATA/name)
        subprocess.run([sys.executable,'build.py'],check=True)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--apply',nargs='+',metavar='ID')
    cli.add_argument('text',nargs='?')
    cli.add_argument('--fetch',action='store_true')
    cli.add_argument('--wait',type=int,default=0,help='seconds to wait for CS2 to exit')
    cli.add_argument('--boiler',default=os.getenv('CS2_BOILER'))
    cli.add_argument('--demos',type=Path,action='append',default=[])
    cli.add_argument('--session')
    cli.add_argument('--mode',default='auto',choices=['auto','Premier','MM','Wingman'])
    cli.add_argument('--details',action='store_true')
    args=cli.parse_args()
    if hasattr(sys.stdout,'reconfigure'):
        sys.stdout.reconfigure(encoding='utf8')
    if args.apply:
        return apply_reviews(args.apply)
    text=args.text or sys.stdin.read()
    tasks=parse(text)
    if not tasks:
        cli.error('need CSGO code or CSStats link')
    team=load(Path('team.json'))
    names={p['id']:p['name'] for p in team['players']}
    linked={v['match']:k for k,v in team.get('opponents',{}).items()}
    CACHE.mkdir(exist_ok=True)
    config=CACHE/'config.json'
    if config.exists():
        cfg=load(config)
        args.demos.extend(map(Path,cfg.get('demos',[])))
    watches={m[1]:m[0] for m in WATCH.finditer(unquote(text))}
    seen=set()
    failed=False
    for kind,value in tasks:
        try:
            if kind=='player':
                games=[p.stem+':v'+str(m.get('v',1)) for p in sorted(DATA.glob('*.json')) if value in (m:=load(p))['players']]
                print(names.get(value,value),'local',len(games),*games)
                if args.fetch and len(tasks)==1:
                    print('choose_match',*resolve(kind,value))
                continue
            if kind=='match':
                mid=linked.get(value)
                if mid and (DATA/(mid+'.json')).exists():
                    m=load(DATA/(mid+'.json'))
                    if m.get('v')==2:
                        if mid not in seen:
                            print(brief(m,names,args.details))
                            seen.add(mid)
                        continue
                if not args.fetch:
                    print('CSStats',value,mid or 'unknown','need_fetch')
                    continue
                value=resolve(kind,value,watches.get(value))
                if mid and str(decode(value)[0])!=mid:
                    raise ValueError('conflicting_match_id')
            run_job(value,args,names,seen)
        except (ValueError,OSError,subprocess.SubprocessError,KeyError,RuntimeError,EOFError) as exc:
            failed=True
            error=str(exc) if isinstance(exc,ValueError) else type(exc).__name__
            print(kind,value[:10],error,'send CSGO code or .dem' if kind=='match' else '')
    return int(failed)


if __name__=='__main__':
    sys.exit(main())
