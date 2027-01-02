"""Check the French Cup in 2003/04 against three reports and Ligue 1 dates."""
from datetime import date
from itertools import product
import json
from pathlib import Path
import re
import sys

from coupe2020 import content

# Display, RSSSF, French and German labels, division. Bracket order.
FIELD = [
    ('Nantes', 'FC Nantes', 'FC Nantes', 'FC Nantes', 1),
    ('Brest', 'Stade Brest', 'Stade Brestois', 'Stade Brest', 3),
    ('Toulouse', 'Toulouse FC', 'Toulouse FC', 'FC Toulouse', 1),
    ('Rennes', 'Rennes', 'Stade rennais', 'Stade Rennes', 1),
    ('Brive', 'ESA Brive', 'ESA Brive', 'ESA Brive', 4),
    ('Auxerre', 'AJ Auxerre', 'AJ Auxerre', 'AJ Auxerre', 1),
    ('Bayonne', 'Bayonne', 'Aviron Bayonnais', 'Aviron Bayonne', 4),
    ('PSG', 'Paris-Saint-Germain', 'Paris SG', 'Paris Saint-Germain', 1),
    ('Monaco', 'AS Monaco', 'AS Monaco', 'AS Monaco', 1),
    ('Lyon', 'Olympique Lyon', 'Olympique lyonnais', 'Olympique Lyon', 1),
    ('Châteauroux', 'LB Châteauroux', 'LB Châteauroux', 'LB Châteauroux', 2),
    ('Créteil', 'Créteil', 'US Créteil-Lusitanos', 'US Créteil', 2),
    ('Amiens', 'Amiens', 'Amiens SC', 'SC Amiens', 2),
    ('Caen', 'Caen', 'SM Caen', 'SM Caen', 2),
    ('Dijon', 'Dijon FC', 'Dijon FCO', 'FCO Dijon', 3),
    ('Reims', 'Stade de Reims', 'Stade de Reims', 'Stade Reims', 3),
]
DATES = [
    ['0211', '0211', '0210', '0210', '0211', '0211', '0211', '0211'],
    ['0317', '0316', '0317', '0316'], ['0428', '0428'], ['0529'],
]


def check(league, cup, fixtures):
    raw = (league / '2004.html').read_text('latin1').split('1/8 Finals\n')[1]
    fr = content(cup / 'fr').split('Huitièmes de finale[modifier')[-1]
    rules = content(cup / 'de')
    de = rules.split('Achtelfinale[Bearbeiten')[-1]
    en = content(cup / 'cup').split('Round of 16[edit]')[-1]
    final = content(cup / 'final')
    assert 'mindestens zwei Spielniveaus' in rules and 'bekamen automatisch Heimrecht' in rules
    assert '(1) Ligue 1(2) Ligue 2 und National(3) CFA und CFA 2' in rules
    assert 'nach Verlängerung kam es zu einem Elfmeterschießen' in rules
    assert '10./11. Februar 2004' in de and '16./17. März 2004' in de and '28. April 2004' in de
    # Bayonne retained the first spot in the draw. Germany lists PSG first at its own ground.
    assert 'Bayonne (CFA) 0–2 Paris Saint-Germain (L1)' in en and 'Bayonne A 2–0' in final
    assert 'le match s\'est finalement déroulé au Parc des Princes à Paris' in fr
    assert 'Bayonne gegen Paris SG' in rules and 'Paris Saint-Germain L1 – Aviron Bayonne CFA 2:0' in de
    assert '16 March 2004 Brive (4)1–2 Paris Saint-Germain (1) Brive-la-Gaillarde' in en
    assert 'Stadium: Stade Amédée-Domenech' in en
    assert '16 March 2004 Amiens (2)0–1 Dijon (3)' in en and 'Stadium: Stade de la Licorne' in en
    assert '17 March 2004 Nantes (1) 3–2Rennes (1)' in en and en.count('Stadium: Stade de la Beaujoire') == 2
    assert '17 March 2004 Monaco (1)0–1 Châteauroux (2)' in en and 'Stadium: Stade Louis II' in en
    assert '28 April 2004 Nantes (1)1–1 (a.e.t.) (3–4 p) Paris Saint-Germain (1)' in en
    assert '28 April 2004 Châteauroux (2) 2–0Dijon (3)' in en and 'Stadium: Stade Gaston Petit' in en
    assert '29 May 2004VenueStade de France, Saint-Denis' in final
    assert 'Paris Saint-Germain FC - LB Châteauroux Score 1-0 (0-0) Date 29 mai 2004 Stade Stade de France, Saint-Denis' in fr
    assert '29. Mai 2004 im Stade de France von Saint-Denis' in de and 'Paris Saint-Germain – LB Châteauroux 1:0 (0:0)' in de
    assert 'Final [May 29, 20:45]\nPARIS-SAINT-GERMAIN FC (L1) \x96 LB CHÂTEAUROUX (L2) : 1-0 (0-0)' in raw
    labels = {row[1]: row for row in FIELD}
    labels['Paris Saint-Germain'] = labels['Paris-Saint-Germain']
    fr_level = ['', 'L1', 'L2', 'Nat.', 'CFA']
    de_level = ['', 'L1', 'L2', 'D3', 'CFA']
    rounds = [[], [], [], [['2004-05-29', 'PSG', 'Châteauroux', 'PSG']]]
    phase = 0
    kicks = {}
    day = None
    for line in raw.split('Final [May 29')[0].splitlines():
        if line.startswith(('Quarterfinals', 'Semifinals')):
            phase += 1
            day = None
        when = re.search(r'\[(Feb|Mar|Apr) (\d+)\]', line)
        if when:
            day = date(2004, ['Feb', 'Mar', 'Apr'].index(when[1]) + 2, int(when[2]))
        m = re.fullmatch(r'(.+?) +(\d)-(\d) (.+?)(?: +\[(.+)\])?', line.strip())
        if not m:
            continue
        h, _, fh, dh, th = labels[m[1]]
        a, _, fa, da, ta = labels[m[4]]
        hg, ag = int(m[2]), int(m[3])
        paris = (h, a) == ('Bayonne', 'PSG')
        note = '[2],[3]' if paris else ''
        f = f'{fh} ({fr_level[th]}){hg} - {ag}{note}{fa} ({fr_level[ta]})'
        g = f'{dh} {de_level[th]} – {da} {de_level[ta]} {hg}:{ag}'
        assert f in fr and (paris or g in de), (f, g)
        if hg == ag:
            p = re.fullmatch(r'aet, (\d)-(\d) pen', m[5] or '')
            assert p and f + f' {p[1]}-{p[2]} *' in fr and g + f' n. V. ({p[1]}:{p[2]} i. E.)' in de
            kicks[h, a] = (hg, ag) = (int(p[1]), int(p[2]))
        else:
            assert m[5] == ('in Paris' if paris else None)
        rounds[phase].append([day.isoformat(), h, a, h if hg > ag else a])
    assert kicks == {('Dijon', 'Reims'): (4, 2), ('Toulouse', 'Rennes'): (6, 7), ('Nantes', 'PSG'): (3, 4)}
    entrants = [row[0] for row in FIELD]
    for ties, days in zip(rounds, DATES):
        assert len(ties) == len(days)
        winners = []
        for i, stamp in enumerate(days):
            game, = [t for t in ties if t[1:3] == entrants[2*i:2*i+2]]
            assert game[0].replace('-', '') == '2004' + stamp
            winners.append(game[-1])
        entrants = winners
    assert entrants == ['PSG']
    check_gaps(fixtures, rounds)
    return [sorted(ties) for ties in rounds]


def check_gaps(fixtures, rounds):
    assert len(fixtures) == 380

    def free(day, pair):
        return all(abs((day - date.fromisoformat(d)).days) >= 3
                   for d, _, h, a in fixtures if h in pair or a in pair)

    for ties in rounds:
        for d, home, away, _ in ties:
            assert free(date.fromisoformat(d), (home, away))
    choices = [[row[0]] for row in FIELD]
    conflicts = {}
    for days in DATES:
        next_round = []
        for i, stamp in enumerate(days):
            left, right = choices[2*i:2*i+2]
            d = date.fromisoformat('2004-' + stamp[:2] + '-' + stamp[2:])
            for pair in product(left, right):
                if not free(d, pair):
                    conflicts.setdefault(stamp, set()).add(pair)
            next_round.append(left + right)
        choices = next_round
    assert conflicts == {
        '0316': {('Auxerre', 'Bayonne'), ('Auxerre', 'PSG')},
        '0317': {('Nantes', 'Toulouse'), ('Brest', 'Toulouse')},
        '0428': {('Monaco', c) for c in ['Amiens', 'Caen', 'Dijon', 'Reims']},
    }
    for stamp, pairs in conflicts.items():
        for pair in pairs:
            if 'Toulouse' in pair:
                assert all(not free(date(2004, 3, d), pair) for d in range(14, 20))
            assert free({'0316': date(2004, 3, 17), '0317': date(2004, 3, 10), '0428': date(2004, 4, 27)}[stamp], pair)
    print('15 ties checked. Four possible quarter-final and four semi-final conflicts.', file=sys.stderr)


if __name__ == '__main__':
    root, reports, days = map(Path, sys.argv[1:])
    print(json.dumps(check(root, reports, json.loads(days.read_text())), ensure_ascii=False))
