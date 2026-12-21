"""Resolve public CSStats pages without following redirects or launching Steam."""
import re
import urllib.request
from urllib.error import HTTPError
from urllib.parse import unquote
from steam_demo import NoRedirect

WATCH = re.compile(r'https://csstats\.gg/match/([0-9]+)/watch/[a-f0-9]{64}')
CODE = re.compile(r'(?<![A-Za-z0-9-])CSGO(?:-[a-zA-Z0-9]{5}){5}(?![a-zA-Z0-9-])')
LINK = re.compile(r'(?<![\w/=])https://csstats\.gg/(player|match)/([0-9]{1,20})(?=[/?#\s)\]>,."\']|$)')


def parse(text):
    return list(dict.fromkeys((m[1],m[2]) if m[1] else ('steam',m[0])
                              for m in re.finditer(LINK.pattern+'|'+CODE.pattern,unquote(text))))


def read(address):
    try:
        with urllib.request.build_opener(NoRedirect).open(address,timeout=12) as response:
            return response.read(4*1024**2).decode('utf8','replace')
    except HTTPError as exc:
        if exc.code in (301,302,303,307,308):
            return exc.headers.get('Location','')
        raise ValueError(f'csstats_http_{exc.code}') from None


def resolve(kind, value, watch=None):
    if kind not in ('match','player') or not value.isdecimal():
        raise ValueError('invalid_link')
    url = f'https://csstats.gg/{kind}/{value}'
    if not watch:
        html = read(url)
        if kind == 'player':
            return list(dict.fromkeys(re.findall(r'/match/([0-9]+)\b',html)))[:10]
        link = re.search(r'/match/'+value+r'/watch/[a-f0-9]{64}',html)
        if not link:
            raise ValueError('watch_unavailable')
        watch = 'https://csstats.gg'+link[0]
    if not WATCH.fullmatch(watch) or WATCH.fullmatch(watch)[1]!=value:
        raise ValueError('invalid_watch')
    codes = set(CODE.findall(unquote(read(watch))))
    if len(codes)!=1:
        raise ValueError('need_share_code')
    return codes.pop()
