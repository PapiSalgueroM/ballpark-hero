"""Audit the 2005/06 Coupe de France and any collisions with Ligue 1 dates."""
from datetime import date, timedelta
from itertools import product
import json
from pathlib import Path
import re
import sys

from coupe2020 import content


# Bracket order, then the two home/away names in RSSSF, France and Germany.
# French and German tables also specify the division on the day.
FIELD = [
    ('Calais', 'Calais', 'Calais RUFC', 'Calais RUFC', 'CFA'),
    ('Brest', 'Brest', 'Stade Brestois', 'Stade Brest', 'L2'),
    ('Nantes', 'Nantes', 'FC Nantes', 'FC Nantes', 'L1'),
    ('Dijon', 'Dijon', 'Dijon FCO', 'FCO Dijon', 'L2'),
    ('Lyon-Duchère', 'Lyon Duchere', 'AS Lyon Duchère', 'AS Lyon-Duchère', 'CFA'),
    ('PSG', 'Paris SG', 'Paris SG', 'Paris Saint-Germain', 'L1'),
    ('Vitré', 'Vitre', 'AS Vitré', 'AS Vitré', 'CFA'),
    ('Lille', 'Lille', 'Lille OSC', 'OSC Lille', 'L1'),
    ('Lyon', 'Lyon', 'Olympique lyonnais', 'Olympique Lyon', 'L1'),
    ('Bastia', 'Bastia', 'SC Bastia', 'SC Bastia', 'L2'),
    ('Marseille', 'Marseille', 'Olympique de Marseille', 'Olympique Marseille', 'L1'),
    ('Sochaux', 'Sochaux', 'FC Sochaux', 'FC Sochaux', 'L1'),
    ('Colmar', 'Colmar', 'Sports réunis Colmar', 'SR Colmar', 'CFA2'),
    ('Rennes', 'Rennes', 'Stade rennais', 'Stade Rennes', 'L1'),
    ('Montpellier', 'Montpellier', 'Montpellier HSC', 'HSC Montpellier', 'L2'),
    ('Bordeaux', 'Bordeaux', 'Girondins de Bordeaux', 'Girondins Bordeaux', 'L1'),
]
DATES = [
    ['0322', '0321', '0314', '0322', '0321', '0322', '0321', '0322'],
    ['0412', '0411', '0411', '0412'], ['0420', '0420'], ['0429'],
]


def check(league, cup, fixtures):
    text = (league / '2006.html').read_text('latin1').split('Cup 2005/06')[1]
    block = text.split('1/8 Finals')[1].split('Super Cup Final')[0]
    fr = content(cup / 'fr').split('Huitièmes de finale[modifier')[-1]
    rules = content(cup / 'de')
    de = rules.split('Achtelfinale[Bearbeiten')[-1]
    en = content(cup / 'cup').split('Round of 16[edit]')[-1]
    assert '14, 21 et 22 mars 2006' in fr and '14. und 22. März 2006' in de
    assert 'mindestens zwei Spielniveaus' in rules and 'bekamen automatisch Heimrecht' in rules
    assert '(1) Ligue 1(2) Ligue 2 und National(3) CFA und CFA 2' in rules
    assert 'nach Verlängerung kam es zu einem Elfmeterschießen' in rules
    assert '29 April 2006VenueStade de France, Saint-Denis' in content(cup / 'final')
    assert '29 avril 2006 Paris Saint-Germain FC 2 - 1 Olympique de Marseille Stade de France, Saint-Denis' in fr
    assert '29. April 2006 im Stade de France von Saint-Denis' in de
    assert 'Paris Saint-Germain – Olympique Marseille 2:1 (1:0)' in de
    assert 'Lyon-Duchère AS 0-3 Paris SG Stade de Gerland Mardi 14 mars 2006' in content(cup / 'paris')
    assert "SR Colmar (CFA2) 1 – 4 Stade rennais FC Stade de l'Ill, Mulhouse mardi 21 mars 2006" in content(cup / 'rennes')
    assert '12 April 2006 Calais (4)0–1 Nantes (2) Lens' in en and 'Stadium: Stade Félix-Bollaert' in en
    # The English quarter-final labels Nantes as second tier. Cross-check
    # its actual membership and division in both other season tables.
    top = {name for name, *_, level in FIELD if level == 'L1'}
    assert len(top) == 8 and {c for _, _, h, a in fixtures for c in (h, a)} & {r[0] for r in FIELD} == top
    names = {r[1]: r[0] for r in FIELD}
    names.update({'Paris Saint-Germain': 'PSG', 'Olympique de Marseille': 'Marseille'})
    sides = {name: (f'{f} ({level})', f'{g} {level}') for name, _, f, g, level in FIELD}
    rounds = [[] for _ in DATES]
    day = None
    pos = 0
    extras = []
    for line in block.splitlines():
        if not line.strip():
            continue
        if line.startswith(('Quarterfinals', 'Semifinals', 'Final')):
            pos += 1
            day = None
        stamp = re.search(r'\[(Mar|Apr) (\d+)\]', line)
        if stamp:
            day = date(2006, 3 if stamp[1] == 'Mar' else 4, int(stamp[2]))
        if stamp or line.startswith('Quarterfinals'):
            continue
        home, hg, ag, away, extra = re.fullmatch(r'(.+?)\s+(\d+)-(\d+)\s+(.+?)(\s+\[aet\])?', line.strip()).groups()
        h, a = names[home], names[away]
        assert hg != ag and day is not None
        if pos < 3:
            assert f'{sides[h][0]}{hg} - {ag}{sides[a][0]}' + ('*' if extra else '') in fr
            assert f'{sides[h][1]} – {sides[a][1]} {hg}:{ag}' + (' n. V.' if extra else '') in de
        else:
            assert (h, a, hg, ag) == ('PSG', 'Marseille', '2', '1')
        if extra:
            extras.append((h, a))
        rounds[pos].append([day.isoformat(), h, a, h if int(hg) > int(ag) else a])
    assert extras == [('Calais', 'Brest'), ('Rennes', 'Montpellier')]
    assert fr.split('Demi-finale')[0].count(')*') == 2 and de.split('Finale[')[0].count('n. V.') == 2
    entrants = [r[0] for r in FIELD]
    for ties, days in zip(rounds, DATES):
        assert len(ties) == len(days)
        winners = []
        for i, when in enumerate(days):
            left, right = entrants[2*i:2*i+2]
            game, = [t for t in ties if t[1:3] == [left, right]]
            assert game[0].replace('-', '') == '2006' + when
            winners.append(game[-1])
        entrants = winners
    assert entrants == ['PSG']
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
            d = date.fromisoformat('2006-' + stamp[:2] + '-' + stamp[2:])
            for pair in product(left, right):
                if not free(d, pair):
                    conflicts.append((d, pair))
            next_round.append(left + right)
        choices = next_round
    # Only Sochaux has a Sunday game before the Tuesday quarter-final.
    # The last scheduled league game before this final is on 23 April.
    assert len(conflicts) == 36
    assert {pair for day, pair in conflicts if day == date(2006, 4, 11)} == {
        ('Lyon', 'Sochaux'), ('Bastia', 'Sochaux')}
    final = date(2006, 4, 29)
    assert {pair for day, pair in conflicts if day == final} == {
        (a[0], b[0]) for a, b in product(FIELD[:8], FIELD[8:])
        if a[0] in ('Nantes', 'Lille') or b[0] in ('Lyon', 'Sochaux', 'Bordeaux')}
    # The nearest common earlier date for all conflicting finals is
    # Wednesday 26 April. This is a possible calendar for alternate winners.
    for d, pair in conflicts:
        if d == final:
            assert not free(d - timedelta(days=1), pair)
            assert free(d - timedelta(days=3), pair)
        else:
            assert free(d + timedelta(days=1), pair)
    assert any(not free(final - timedelta(days=2), pair) for day, pair in conflicts if day == final)
    print('15 ties checked. 2 possible quarter-final and 34 possible final conflicts.', file=sys.stderr)


if __name__ == '__main__':
    root, reports, days = map(Path, sys.argv[1:])
    print(json.dumps(check(root, reports, json.loads(days.read_text())), ensure_ascii=False))
