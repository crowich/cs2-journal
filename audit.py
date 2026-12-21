"""Private, compact K/D/A cross-check against the last round_end tick."""
def audit(demo, match, names):
    from demoparser2 import DemoParser
    parser = DemoParser(str(demo.resolve()))
    rounds = match['rounds']
    end = rounds[-1]['end']
    table = parser.parse_ticks(['kills_total','deaths_total','assists_total'],ticks=[end])
    scoreboard = {str(x.steamid):(x.kills_total,x.deaths_total,x.assists_total)
                  for x in table.itertuples()}
    deaths = parser.parse_event('player_death')
    lines = []
    for sid in match['players']:
        local = tuple(match['lobby'][sid][k] for k in 'kda')
        if sid not in scoreboard:
            lines.append(f'{names[sid]} missing scoreboard')
            continue
        if local == scoreboard[sid]:
            continue
        outside = []
        for x in deaths.itertuples():
            if x.tick>end or any(r['t']<=x.tick<=r['end'] for r in rounds):
                continue
            for key,player in zip('KDA',(x.attacker_steamid,x.user_steamid,x.assister_steamid)):
                if str(player)==sid:
                    i=sum(r['end']<x.tick for r in rounds)
                    if i:
                        outside.append(f"{key} R{i}+{(x.tick-rounds[i-1]['end'])/64:.2f}s")
        lines.append(f"{names[sid]} scoreboard {'/'.join(map(str,scoreboard[sid]))} outside: {', '.join(outside) or 'check manually'}")
    return '\n'.join(lines) or 'scoreboard OK'
