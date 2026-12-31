"""Compare the 2004/05 French cup from the last 16 with the Ligue 1 calendar."""
from datetime import date
from itertools import product
import json
from pathlib import Path
import re
import sys

from coupe2020 import content

# Bracket order, with the display names and the names printed by each source.
FIELD = [
    ('Boulogne', 'Boulogne', 'US Boulogne', 'US Boulogne', 4),
    ('Nantes', 'Nantes', 'FC Nantes', 'FC Nantes', 1),
    ('Auxerre', 'Auxerre', 'AJ Auxerre', 'AJ Auxerre', 1),
    ('PSG', 'Paris Saint-Germain', 'Paris SG', 'Paris Saint-Germain', 1),
    ('Nîmes', 'Nîmes Olympique', 'Nîmes Olympique', 'Olympique Nîmes', 3),
    ('Nice', 'Nice', 'OGC Nice', 'OGC Nizza', 1),
    ('Albi', 'Albi', 'US Albi', 'US Albi', 4),
    ('Sochaux', 'Sochaux', 'FC Sochaux', 'FC Sochaux', 1),
    ('Rennes', 'Rennes', 'Stade rennais', 'Stade Rennes', 1),
    ('Monaco', 'Monaco', 'AS Monaco', 'AS Monaco', 1),
    ('Clermont', 'Clermont Foot', 'Clermont Foot', 'Clermont Foot', 2),
    ('Lyon', 'Lyon', 'Olympique lyonnais', 'Olympique Lyon', 1),
    ('Sedan', 'Sedan', 'CS Sedan-Ardennes', 'CS Sedan', 2),
    ('Quevilly', 'Quévilly US', 'US Quevilly', 'US Quevilly', 4),
    ('Lille', 'Lille', 'Lille OSC', 'OSC Lille', 1),
    ('Grenoble', 'Grenoble', 'Grenoble Foot', 'Grenoble Foot', 2),
]
DATES = [
    ['0316', '0302', '0301', '0302', '0302', '0301', '0301', '0302'],
    ['0420', '0420', '0419', '0419'], ['0510', '0511'], ['0604'],
]


def check(league, cup, fixtures):
    raw = (league / '2005.html').read_text('latin1').split('Coupe de France 2004/05')[1]
    block = raw.split('1/8 Finals')[1].split('Coupe de la Ligue 2004/05')[0]
    fr = content(cup / 'fr').split('Huitièmes de finale[modifier')[-1]
    rules = content(cup / 'de')
    de = rules.split('Achtelfinale[Bearbeiten')[-1]
    en = content(cup / 'cup').split('Round of 16[edit]')[-1]
    final = content(cup / 'final')
    assert 'mindestens zwei Spielniveaus' in rules and 'bekamen automatisch Heimrecht' in rules
    assert '(1) Ligue 1(2) Ligue 2 und National(3) CFA und CFA 2' in rules
    assert 'nach Verlängerung kam es zu einem Elfmeterschießen' in rules
    # The English summary has 1-0. The French, German and RSSSF records agree on 3-2.
    # The French introduction misses the later date. Germany explicitly includes it.
    assert 'Boulogne (CFA) 1–0 Nantes (L1)' in en and '1./2. bzw. 16. März 2005' in de
    assert 'les 1er et 2 mars 2005' in fr
    # Germany omits the extra-time marker for Rennes. Verify all three other records.
    assert 'Rennes (L1) 0–1 (a.e.t.) Monaco (L1)' in en
    assert 'Lille (L1) 1–3 (a.e.t.) Grenoble (L2)' in en
    assert 'Clermont (L2) 1–1 (a.e.t.)(4–3 p) Lyon (L1)' in en
    assert '4 June 2005VenueStade de France, Saint-Denis' in final
    assert 'AJ Auxerre - CS Sedan-Ardennes Score 2-1 (1-0) Date 4 juin 2005 Stade Stade de France, Saint-Denis' in fr
    assert '4. Juni 2005 im Stade de France von Saint-Denis' in de and 'AJ Auxerre – CS Sedan 2:1 (1:0)' in de
    assert '20 April 2005 Boulogne (4)1–2 (a.e.t.) Auxerre (1) Lens' in en
    assert 'Stadium: Stade Felix-Bollaert' in en
    assert '77 617 spectateurs' in fr and '77.617 Zuschauern' in de and 'Attendance78,357' in final

    top = {c for _, _, home, away in fixtures for c in (home, away)}
    assert len(fixtures) == 380 and len(top) == 20
    assert all((name in top) == (tier == 1) for name, _, _, _, tier in FIELD)
    labels = {row[1]: row for row in FIELD}
    fr_level = ['', 'L1', 'L2', 'Nat.', 'CFA']
    de_level = ['', 'L1', 'L2', 'D3', 'CFA']
    rounds = [[], [], [], []]
    extra = []
    phase = 0
    for line in block.splitlines():
        if not line.strip():
            continue
        if line.strip() in ('Quarterfinals', 'Semifinals'):
            phase += 1
            continue
        if line.startswith('Final '):
            assert line.strip() == 'Final [Jun 4, stade de France]'
            phase += 1
        when = re.search(r'\[(Mar|Apr|May|Jun) (\d+)', line)
        if when:
            day = date(2005, ['Mar', 'Apr', 'May', 'Jun'].index(when[1]) + 3, int(when[2]))
            continue
        m = re.fullmatch(r'(.+?) \((\d)\) +(\d)-(\d) (.+?) \((\d)\)(?: +(\[.+\]))?', line.strip())
        assert m, line
        h, _, fh, dh, th = labels[m[1]]
        a, _, fa, da, ta = labels[m[5]]
        assert (th, ta) == (int(m[2]), int(m[6]))
        hg, ag = int(m[3]), int(m[4])
        if phase == 3:
            assert (h, a, hg, ag) == ('Auxerre', 'Sedan', 2, 1)
        else:
            f = f'{fh} ({fr_level[th]}){hg} - {ag}{fa} ({fr_level[ta]})'
            g = f'{dh} {de_level[th]} – {da} {de_level[ta]} {hg}:{ag}'
            assert f in fr and g in de, (f, g)
            if hg == ag:
                assert (h, a, m[7]) == ('Clermont', 'Lyon', '[aet, 4-3 pen]')
                assert f + ' 4-3 **' in fr and g + ' n. V. (4:3 i. E.)' in de
            else:
                assert m[7] in (None, '[aet]')
                assert (f + '*' in fr) == bool(m[7])
                assert (g + ' n. V.' in de) == (bool(m[7]) and h != 'Rennes')
        if m[7]:
            extra.append((h, a))
        rounds[phase].append([day.isoformat(), h, a, h if hg >= ag else a])
    assert extra == [('Clermont', 'Lyon'), ('Rennes', 'Monaco'), ('Lille', 'Grenoble'),
                     ('Sedan', 'Grenoble'), ('Monaco', 'Clermont'), ('Nîmes', 'Sochaux'), ('Boulogne', 'Auxerre')]
    entrants = [r[0] for r in FIELD]
    for ties, days in zip(rounds, DATES):
        assert len(ties) == len(days)
        winners = []
        for i, when in enumerate(days):
            left, right = entrants[2*i:2*i+2]
            game, = [t for t in ties if t[1:3] == [left, right]]
            assert game[0].replace('-', '') == '2005' + when
            winners.append(game[-1])
        entrants = winners
    assert entrants == ['Auxerre']
    check_gaps(fixtures, rounds)
    return [sorted(ties) for ties in rounds]


def check_gaps(fixtures, rounds):
    def free(day, pair):
        return all(abs((day - date.fromisoformat(d)).days) >= 3
                   for d, _, h, a in fixtures if h in pair or a in pair)

    for ties in rounds:
        for d, home, away, _ in ties:
            assert free(date.fromisoformat(d), (home, away))
    choices = [[row[0]] for row in FIELD]
    conflicts = []
    for days in DATES:
        next_round = []
        for i, stamp in enumerate(days):
            left, right = choices[2*i:2*i+2]
            d = date.fromisoformat('2005-' + stamp[:2] + '-' + stamp[2:])
            for pair in product(left, right):
                if not free(d, pair):
                    conflicts.append((d, pair))
            next_round.append(left + right)
        choices = next_round
    assert len(conflicts) == 6, conflicts
    assert {pair for day, pair in conflicts if day == date(2005, 4, 19)} == {
        ('Rennes', 'Lyon'), ('Monaco', 'Lyon')}
    assert {pair for day, pair in conflicts if day == date(2005, 4, 20)} == {
        ('Boulogne', 'PSG'), ('Nantes', 'PSG'), ('Nice', 'Albi'), ('Nice', 'Sochaux')}
    # PSG play on the 17th and the 22nd. No date between works.
    for _, pair in conflicts:
        if 'PSG' in pair:
            assert all(not free(date(2005, 4, d), pair) for d in range(17, 23))
            assert free(date(2005, 4, 13), pair)
        else:
            assert free(date(2005, 4, 20 if 'Lyon' in pair else 19), pair)
    print('15 ties checked. Six possible quarter-final conflicts with Ligue 1.', file=sys.stderr)


if __name__ == '__main__':
    root, reports, days = map(Path, sys.argv[1:])
    print(json.dumps(check(root, reports, json.loads(days.read_text())), ensure_ascii=False))
