"""Read the in-game award when round_mvp events are absent from a demo."""
def fill_mvps(parser, rounds):
    field = 'CCSPlayerController.m_iMVPs'
    ticks = [t for r in rounds for t in (r['t'], r['end']+32)]
    try:
        table = parser.parse_ticks([field], ticks=ticks)
    except (ValueError, RuntimeError, KeyError):
        return
    if field not in table:
        return
    counts = {(int(t),str(s)):int(n) for t,s,n in
              table[['tick','steamid',field]].dropna().itertuples(index=False,name=None)}
    for r in rounds:
        if 'mvp' in r or not r['win']:
            continue
        winners = [s for s in r['stats'] if (r['t'],s) in counts and
                   counts.get((r['end']+32,s)) == counts[r['t'],s]+1]
        if len(winners)==1:
            # The counter identifies the round, without an exact award timestamp.
            r['mvp']=[r['end']-r['t'],winners[0],0]
