"""CS2 demo -> one public, deduplicated JSON record. No network calls."""
import argparse, datetime, hashlib, json, math, re, collections
from pathlib import Path
from demoparser2 import DemoParser
import pandas as pd

cli=argparse.ArgumentParser()
cli.add_argument('demo',type=Path)
cli.add_argument('--order',type=int,help='Chronological position within session')
cli.add_argument('--mode',choices=['MM','Premier','FACEIT','Wingman'],required=True)
cli.add_argument('--session',required=True,help='YYYY-MM-DD or YYYY-MM-DD-02')
cli.add_argument('--id',help='Stable match ID, e.g. FACEIT UUID')
cli.add_argument('--out',type=Path,default=Path('data'))
a=cli.parse_args()
datetime.date.fromisoformat(a.session[:10])
team=json.loads(Path('team.json').read_text('utf8'))
ids={p['id'] for p in team['players'] if p['id']}
with a.demo.open('rb') as file:
    digest=hashlib.file_digest(file,'sha256').hexdigest()
info=Path(str(a.demo)+'.info')
mid=a.id
if not mid and info.exists():
    head=info.read_bytes()[:12]
    if head[0]==8:
        n=0
        for i,v in enumerate(head[1:]):
            n|=(v&127)<<(7*i)
            if v<128:
                mid=str(n)
                break
mid=mid or digest[:24]
assert re.fullmatch('[a-zA-Z0-9_-]{1,80}',mid)
a.out.mkdir(exist_ok=True,parents=True)
for old in a.out.glob('*.json'):
    obj=json.loads(old.read_text('utf8'))
    if obj['id']==mid or obj['hash']==digest:
        raise SystemExit('Already imported: '+old.name)
p=DemoParser(str(a.demo.resolve()))
fields=['X','Y','last_place_name','team_num','yaw','velocity_X','velocity_Y']
def event(name):
    return pd.DataFrame(p.parse_event(name,player=fields if name in ['bomb_planted','player_hurt','player_death','weapon_fire','player_blind'] else []))
starts=event('round_freeze_end')
ends=event('round_end')
if not len(ends) or len(starts)!=len(ends) or (starts.tick>=ends.tick).any():
    raise ValueError('Incomplete demo or restarts: inspect round boundaries')
events={e:event(e) for e in ['player_death','player_hurt','weapon_fire','player_blind','bomb_planted']}
effects={'smokegrenade_detonate':('smoke','smokegrenade_expired'), 'inferno_startburn':('fire','inferno_expire'),
         'flashbang_detonate':('flash',None), 'hegrenade_detonate':('HE',None)}
available=set(p.list_game_events())
for key in list(effects)+['smokegrenade_expired','inferno_expire','bomb_defused','bomb_exploded']:
    events[key]=event(key) if key in available else pd.DataFrame()
ticks=[t for start,end in zip(starts.tick,ends.tick) for t in range(int(start),int(end)+1,32)]
pos=p.parse_ticks(['X','Y','yaw','health','team_num','active_weapon_name','Z','last_place_name'],ticks=ticks)
pos['last_place_name']=pos.last_place_name.fillna('')
pos['active_weapon_name']=pos.active_weapon_name.fillna('')
pos=pos.dropna().copy()
pos['sid']=pos.steamid.astype(str)
pos=pos[pos.team_num.isin([2,3])]
known=sorted(ids&set(pos.sid))
if not known:raise ValueError('No roster member')
labels={s:(s if s in ids else 'P'+str(i+1)) for i,s in enumerate(sorted(set(pos.sid)))}
def tag(s):return labels.get(str(s),'?')
res=dict(id=mid,hash=digest,session=a.session,mode=a.mode,map=p.parse_header()['map_name'],rounds=[],players=known,notes=[],sources=[])
utils={'hegrenade','incgrenade','molotov','smokegrenade','flashbang','decoy'}
if a.order is not None:res['order']=a.order
res['ranks']={}
if 'rank_update' in p.list_game_events():
    for x in event('rank_update').itertuples():
        if str(x.user_steamid) in known:
            res['ranks'][str(x.user_steamid)]={'before':int(x.rank_old),'after':int(x.rank_new)}
for i,row in ends.iterrows():
    t=int(starts.tick[i]);end=int(row.tick)
    def sub(e):
        v=events[e]
        return list(v[v.tick.between(t,end)].itertuples()) if len(v) else []
    frames=pos[pos.tick.between(t,end)]
    first=frames.drop_duplicates('sid')
    parties={tag(x.sid):int(x.team_num) for x in first.itertuples()}
    winner={'CT':3,'T':2}.get(row.winner)
    if not winner:raise ValueError('Unsupported result')
    side=parties.get(known[0]) or next((parties[s] for s in known if s in parties),None)
    if side is None:raise ValueError('No team at round start')
    if any(parties[s]!=side for s in known if s in parties):raise ValueError('Roster on opposite teams')
    allies=[s for s in known if s in parties]
    stats={s:collections.Counter() for s in parties}
    rd=dict(t=t,end=end,win=winner==side,side='T' if side==2 else 'CT',reason=row.reason,stats=stats,teams=parties,log=[],frames=[],plant=False)
    res['rounds'].append(rd)
    def log(x,kind,s,target='',item='',xy=None):
        rd['log'].append([int(x.tick)-t,kind,s,target,item,xy])
    for tick,g in frames.groupby('tick'):
        rd['frames'].append([int(tick)-t,[[tag(x.sid),round(x.X),round(x.Y),round(x.yaw),int(x.health),str(x.active_weapon_name),round(x.Z),str(x.last_place_name)] for x in g.itertuples() if x.health>0]])
    for x in sub('bomb_planted'):
        rd['plant']=True
        log(x,'C4',tag(x.user_steamid),xy=[round(x.user_X),round(x.user_Y)] if pd.notna(x.user_X) and pd.notna(x.user_Y) else None)
    for key,label in [('bomb_defused','DEF'),('bomb_exploded','BOOM')]:
        for x in sub(key):log(x,label,tag(x.user_steamid))
    rd['effects']=[]
    for key,(kind,expire) in effects.items():
        stops=sub(expire) if expire else []
        for x in sub(key):
            if not (pd.notna(x.x) and pd.notna(x.y)):continue
            stop=next((v.tick for v in stops if v.tick>x.tick and v.entityid==x.entityid),end if expire else x.tick+40)
            rd['effects'].append([int(x.tick)-t,int(min(end,stop))-t,kind,round(x.x),round(x.y)])
    dead=set();kills=[];last={};clutch=set();hp=collections.defaultdict(lambda:100)
    for x in sub('player_death'):
        s,v=tag(x.attacker_steamid),tag(x.user_steamid)
        alive=[k for k in parties if k not in dead]
        adv=sum(parties[k]==side for k in alive)*2-len(alive)
        dead.add(v)
        xy=[round(x.user_X),round(x.user_Y)] if pd.notna(x.user_X) and pd.notna(x.user_Y) else None
        log(x,'K',s,v,x.weapon,xy)
        if v in stats:
            stats[v]['d']+=1
            if adv>=2:stats[v]['ahead']+=1
            near=frames[(frames.tick==t+32*((x.tick-t)//32))&(frames.team_num==side)&(frames.health>0)&(frames.sid!=str(x.user_steamid))]
            if len(near) and xy:
                stats[v]['near']+=round(min(math.hypot(y.X-xy[0],y.Y-xy[1]) for y in near.itertuples()))
                stats[v]['sample']+=1
        live=[k for k in parties if k not in dead]
        own=[k for k in live if parties[k]==side]
        if len(own)==1 and len(live)>1 and own[0] in stats and not clutch:
            clutch.add(own[0])
            z=stats[own[0]]
            z['clutch']=1;z['clutchwin']=int(rd['win']);z['opp']=len(live)-1
        if s not in parties or v not in parties or parties[s]==parties[v]:continue
        if not kills and v in stats:stats[v]['fd']+=1
        if s in stats:
            z=stats[s];z['k']+=1;z['gun/'+x.weapon]+=1
            z['hs']+=int(bool(x.headshot))
            if not kills:z['op']+=1
            for tick,k,u in reversed(kills):
                if x.tick-tick>320:break
                if k==v:
                    z['tr']+=1;z['trade/'+u]+=1
                    if u in stats:stats[u]['traded']=1
                    break
        assist=tag(x.assister_steamid)
        if assist in stats and parties[assist]==parties[s]:stats[assist]['a']+=1
        kills.append((x.tick,s,v))
    shots={}
    hits={(tag(x.attacker_steamid),x.tick,x.weapon) for x in sub('player_hurt') if x.attacker_team_num!=x.user_team_num}
    for x in sub('weapon_fire'):
        s=tag(x.user_steamid);gun=x.weapon.removeprefix('weapon_')
        if gun in utils:log(x,'G',s,'',gun)
        if s not in stats:continue
        z=stats[s]
        if gun in utils:z['util/'+gun]+=1
        elif 'knife' not in gun:
            if s not in shots or x.tick-shots[s][0]>32 or shots[s][1]!=gun:
                z['burst']+=1
                z['firsthit']+=int((s,x.tick,gun) in hits or (s,x.tick+1,gun) in hits)
            shots[s]=(x.tick,gun)
            z['shots']+=1;z['shot/'+gun]+=1
            if math.hypot(x.user_velocity_X,x.user_velocity_Y)>80:z['moving']+=1
    for x in sub('player_hurt'):
        s,v=tag(x.attacker_steamid),tag(x.user_steamid)
        dmg=max(0,hp[v]-int(x.health));hp[v]=int(x.health)
        if s not in stats or v not in parties or parties[v]==parties[s]:continue
        z=stats[s];z['damage']+=dmg
        if x.weapon in ['hegrenade','inferno']:z['ud']+=dmg;continue
        if s in last and last[s][0]!=v and 0<x.tick-last[s][1]<=128:
            z['switch']+=1;z['angle']+=round(abs((x.attacker_yaw-last[s][2]+180)%360-180))
            z['delay']+=int(x.tick-last[s][1])
        last[s]=(v,x.tick,x.attacker_yaw)
    for x in sub('player_blind'):
        s,v=tag(x.attacker_steamid),tag(x.user_steamid)
        if s in stats:
            stats[s]['self' if s==v else 'ally' if x.user_team_num==x.attacker_team_num else 'enemy']+=1
            if x.blind_duration>=2 and v in parties and parties[s]!=parties[v]:
                stats[s]['goodflash']+=1
            if x.blind_duration>=2 and x.user_team_num==x.attacker_team_num and s!=v:
                stats[s]['badflash']+=1
                if s in allies:rd.setdefault('teamFlashes',[]).append([int(x.tick)-t,s,round(float(x.blind_duration),2)])
    for s,z in stats.items():
        z['n']=1;z['multi']=int(z['k']>=2)
        z['kast']=int(bool(z['k'] or z['a'] or not z['d'] or z['traded']))
        z['survive']=int(not z['d'])
        z['win']=int(rd['win'])
    for s,z in stats.items():
        total=res.setdefault('lobby',{}).setdefault(s,collections.Counter())
        total.update({key:z[key] for key in ('n','k','d','damage','a','op','fd','tr','survive','multi','ud','goodflash','badflash')})
    rd['stats']={s:stats[s] for s in allies}
    rd['log'].sort(key=lambda y:y[0])
path=a.out/(mid+'.json')
path.write_text(json.dumps(res,ensure_ascii=False,allow_nan=False,separators=(',',':')),'utf8')
print(path,res['map'],known,len(res['rounds']))

