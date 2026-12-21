import unittest
from unittest.mock import patch
from copy import deepcopy
from journal import merge, brief, load, DATA
from csstats import parse, resolve
from steam_demo import decode, fields, lookup
from tempfile import TemporaryDirectory
from pathlib import Path

class Intake(unittest.TestCase):
    def test_batch(self):
        codes='ABCDE-FGHJK-LMNOP-QRSTU-VWXYA ABCDE-FGHJK-LMNOP-QRSTU-VWXYB'
        prefix='steam://rungame/730/76561202255233023/+csgo_download_match%20CSGO-'
        msg='разбери игру '+' '.join(prefix+c for c in codes.split())
        self.assertEqual(parse(msg+' '+msg),[('steam','CSGO-'+c) for c in codes.split()])
        self.assertEqual(decode('CSGO-'+codes.split()[0]),(10973681302127019014,15615543850789621991,29924))

    def test_markdown_and_watch(self):
        url='https://csstats.gg/match/123'
        player='https://csstats.gg/player/76561199833864850'
        self.assertEqual(parse(f'[{url}]({url}) {player} {url}/watch/abcdef'),
                         [('match','123'),('player','76561199833864850')])

    def test_host(self):
        self.assertEqual(parse('https://csstats.gg.evil.com/match/1 https://notcsstats.gg/match/1 https://example.org/?to=https://csstats.gg/match/9'),[])

    def test_redirect(self):
        code='CSGO-ABCDE-FGHJK-LMNOP-QRSTU-VWXYA'
        with patch('csstats.read',side_effect=['/match/123/watch/'+'a'*64,'steam://example/%20'+code]):
            self.assertEqual(resolve('match','123'),code)

    def test_busy(self):
        with TemporaryDirectory() as tmp, patch('steam_demo.playing',return_value=True), patch('steam_demo.subprocess.run') as cmd:
            with self.assertRaisesRegex(ValueError,'waiting_cs2_exit'):
                lookup('CSGO-ABCDE-FGHJK-LMNOP-QRSTU-VWXYA','unused',Path(tmp))
            cmd.assert_not_called()

    def test_bad_input(self):
        with self.assertRaises(ValueError):
            decode('CSGO-00000-00000-00000-00000-00000')
        with self.assertRaises(ValueError):
            list(fields(bytes([8,128])))

    def test_upgrade(self):
        old=load(DATA/'3860557467410760253.json')
        new=deepcopy(old)
        old.pop('v')
        old['order']=2
        new['notes']=[]
        self.assertEqual(merge(old,new)['notes'],old['notes'])
        self.assertEqual(new['order'],2)
        new['rounds'][0]['win']=False
        with self.assertRaises(ValueError):
            merge(old,new)

    def test_summary(self):
        m=load(DATA/'3860557467410760253.json')
        output=brief(m,{s:s[-4:] for s in m['players']},True)
        self.assertIn('13:7',output)
        self.assertIn('00:19+usp_silencer@LongA',output)
        self.assertLess(len(output),800)
