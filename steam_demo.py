import re
import struct
import subprocess
import tempfile
from pathlib import Path
from datetime import datetime
import os
import bz2
import urllib.request

ALPHABET = 'ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789'


def decode(code):
    if not re.fullmatch(r'CSGO(?:-[a-zA-Z0-9]{5}){5}', code):
        raise ValueError('bad_code')
    try:
        n = sum(ALPHABET.index(c)*57**i for i,c in enumerate(code[5:].replace('-','')))
        ids = struct.unpack('<QQH', n.to_bytes(18,'big'))
    except (ValueError, OverflowError):
        raise ValueError('bad_code') from None
    if not ids[0] or not ids[1]:
        raise ValueError('bad_code')
    return ids


def fields(data):
    pos = 0
    def varint():
        nonlocal pos
        value = 0
        for offset in range(0,70,7):
            if pos >= len(data):
                raise ValueError('short_info')
            byte = data[pos]
            pos += 1
            value |= (byte & 127) << offset
            if byte < 128:
                return value
        raise ValueError('bad_info')
    while pos < len(data):
        key = varint()
        kind = key & 7
        if kind == 0:
            yield key >> 3, varint()
        else:
            width = varint() if kind == 2 else {1:8,5:4}.get(kind)
            if width is None or pos+width > len(data):
                raise ValueError('bad_info')
            yield key >> 3, data[pos:pos+width]
            pos += width


def playing():
    if os.name == 'nt':
        result = subprocess.run(['tasklist.exe','/FI','IMAGENAME eq cs2.exe','/NH'],
                                capture_output=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
        return b'cs2.exe' in result.stdout.lower()
    return subprocess.run(['pgrep','-x','cs2'],capture_output=True).returncode != 1


def lookup(code, boiler, cache):
    mid, reservation, port = decode(code)
    target = cache / f'{mid}.info'
    if not target.exists():
        if playing():
            raise ValueError('waiting_cs2_exit')
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            out = Path(tmp).resolve()/'gc.bin'
            out.touch()
            exe = Path(boiler).resolve()
            result = subprocess.run([str(exe),str(out),str(mid),str(reservation),str(port)],
                                    cwd=exe.parent, capture_output=True, timeout=60,
                                    creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            if result.returncode:
                raise ValueError(f'gc_exit_{result.returncode}')
            matches = [v for k,v in fields(out.read_bytes()) if k==4 and dict(fields(v)).get(1)==mid]
            if len(matches)!=1:
                raise ValueError('gc_not_found')
            raw = matches[0]
    else:
        raw = target.read_bytes()
    info = dict(fields(raw))
    last = dict(fields(info.get(5) or info.get(4,b'')))
    url = last.get(3,b'').decode('ascii')
    if info.get(1)!=mid or last.get(1)!=reservation or not re.fullmatch(
            rf'https?://replay[0-9]+\.valve\.net/730/0*{reservation}_[0-9]+\.dem\.bz2',url):
        raise ValueError('missing_or_mismatched_demo')
    target.write_bytes(raw)
    return url, datetime.fromtimestamp(info[2]).date().isoformat()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None


def download(url, target):
    opener = urllib.request.build_opener(NoRedirect)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        path = Path(tmp)/'download.dem'
        with opener.open(url,timeout=40) as response, bz2.open(response,'rb') as src, path.open('wb') as dst:
            while chunk := src.read(1024*1024):
                if dst.tell()==0 and not chunk.startswith(b'PBDEMS2\0'):
                    raise ValueError('invalid_demo')
                dst.write(chunk)
                if dst.tell()>3*1024**3:
                    raise ValueError('demo_too_large')
            if not dst.tell():
                raise ValueError('empty_demo')
        path.replace(target)
