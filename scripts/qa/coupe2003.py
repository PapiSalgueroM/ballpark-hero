"""Audit the last 16 of the 2002/03 French Cup. See FRENCH-SEASONS.md."""
from datetime import date
from itertools import product
import json
from pathlib import Path
import re
import sys

from coupe2020 import content

# Display, RSSSF, French, German, level. Adjacent winners meet in the next round.
FIELD = [
    ('Angoulême', 'AS Angoulême Charente', 'AS Angoulême-Charente 92', 'FC Angoulême', 3),
    ('Guingamp', 'EA Guingamp', 'EA Guingamp', 'EA Guingamp', 1),
    ('Bourg-Péronnas', 'FC Bourg-Péronnas', 'FC Bourg-Péronnas', 'FC Bourg-Péronnas', 4),
    ('Auxerre', 'AJ Auxerre', 'AJ Auxerre', 'AJ Auxerre', 1),
    ('Schiltigheim', 'SC Schiltigheim', 'SC Schiltigheim', 'SC Schiltigheim', 5),
    ('Toulouse', 'Toulouse FC', 'Toulouse FC', 'FC Toulouse', 2),
    ('Libourne', 'FC Libourne-St-Seurin', 'FC Libourne-Saint-Seurin', 'FC Libourne-Saint-Seurin', 4),
    ('Rennes', 'Stade Rennais', 'Stade rennais', 'Stade Rennes', 1),
    ('Martigues', 'FC Martigues', 'FC Martigues', 'FC Martigues', 3),
    ('Metz', 'FC Metz', 'FC Metz', 'FC Metz', 2),
    ('Laval', 'Stade Lavallois', 'Stade lavallois', 'Stade Laval', 2),
    ('PSG', 'Paris-Saint-Germain FC', 'Paris SG', 'Paris Saint-Germain', 1),
    ('Bordeaux', 'FC Girondins Bordeaux', 'Girondins de Bordeaux', 'Girondins Bordeaux', 1),
    ('Wasquehal', 'ES Wasquehal', 'ES Wasquehal', 'ES Wasquehal', 2),
    ('Lorient', 'FC Lorient', 'FC Lorient', 'FC Lorient', 2),
    ('Lille', 'Lille OSC', 'Lille OSC', 'OSC Lille', 1),
]
DATES = [
    ['0215', '0215', '0215', '0215', '0215', '0216', '0216', '0216'],
    ['0316', '0315', '0315', '0315'], ['0426', '0427'], ['0531'],
]


def check(league, cup, fixtures):
    raw = (league / '2003.html').read_text('latin1').split('8th finals\n[Feb 15]')[-1]
    fr = content(cup / 'fr').split('Huitièmes de finale[modifier')[-1]
    de = content(cup / 'de').split('Achtelfinale[Bearbeiten')[-1]
    en = content(cup / 'cup').split('Round of 16[edit]')[-1]
    assert 'Final [May 31, 20:45]\nPARIS-SAINT-GERMAIN FC (1) - AJ AUXERRE (1) : 1-2 (1-0)' in raw
    assert 'Stade de France, Saint-Denis' in raw
    assert 'AJ Auxerre - Paris Saint-Germain FC Score 2-1 (0-1) Date 31 mai 2003 Stade Stade de France, Saint-Denis' in fr
    assert '31. Mai 2003 im Stade de France von Saint-Denis' in de and 'AJ Auxerre – Paris Saint-Germain 2:1 (0:1)' in de
    assert '31 May 200320:45 Paris Saint-Germain1–2Auxerre' in en and 'Stade de France, Saint-Denis' in en
    assert 'Angoulême (Nat.) 0–0 (a.e.t.)(3–2 p) Guingamp (L1)' in en
    for label, venue in [
        ('15 March 2003 Schiltigheim (5)1–2 Rennes (1) Strasbourg', 'Stade de la Meinau'),
        ('15 March 2003 Bordeaux (1) 2–0Lorient (2)', 'Stade Chaban-Delmas'),
        ('15 March 2003 Martigues (3)0–1 Paris Saint-Germain (1)', 'Stade Francis Turcan'),
        ('16 March 2003 Angoulême (3)0–0 (a.e.t.) (2–4 p) Auxerre (1) Poitiers', 'Stade de la Pépinière'),
        ('26 April 2003 Auxerre (1) 2–1Rennes (1)', "Stade de l'Abbé Deschamps"),
        ('27 April 2003 Paris Saint-Germain (1) 2–0Bordeaux (1)', 'Parc des Princes'),
    ]:
        assert en.count(label) == 1 and 'Stadium: ' + venue in en.split(label)[1][:210]

    def names(i, tiers):
        return {row[1] + f' ({row[4]})': f'{row[i]} {tiers[row[4] - 1]}' for row in FIELD}

    teams = {rss + f' ({n})': name for name, rss, _, _, n in FIELD}
    french = names(2, ['(L1)', '(L2)', '(Nat.)', '(CFA)', '(CFA2)'])
    german = names(3, ['L1', 'L2', 'D3', 'CFA', 'CFA2'])
    games, kicks, notes = {}, {}, {}
    stamp = '0215'
    for row in raw.split('Final [May 31')[0].splitlines():
        if row.startswith('['):
            stamp = {'[Feb 16]': '0216', '[Mar 15]': '0315', '[Mar 16]': '0316',
                     '[Apr 26]': '0426', '[Apr 27]': '0427'}[row.strip()]
        if not row or row.startswith((' ', '[', 'Quarter-finals', 'Semifinals')):
            continue
        match = re.fullmatch(r'(.+? \(\d\)) +(\d+)-(\d+) (.+? \(\d\))(?: +\[(.+)\])?', row.rstrip())
        assert match, row
        h, hg, ag, a, note = match.groups()
        pair = teams[h], teams[a]
        assert pair not in games
        french_line = f'{french[h]}{hg} - {ag}{french[a]}'
        german_line = f'{german[h]} – {german[a]} {hg}:{ag}'
        if note:
            notes[pair] = note
        if hg == ag:
            penalty = re.search(r'aet; (\d+)-(\d+) on penalties', note)
            assert penalty
            hg, ag = kicks[pair] = tuple(map(int, penalty.groups()))
            french_line += f' {hg}-{ag} *'
            german_line += f' n. V. ({hg}:{ag} i. E.)'
        assert french_line in fr and german_line in de, pair
        games[pair] = stamp, pair[int(ag) > int(hg)]
    assert len(games) == 14 and kicks == {('Angoulême', 'Guingamp'): (3, 2), ('Angoulême', 'Auxerre'): (2, 4)}
    assert notes == {('Angoulême', 'Guingamp'): 'aet; 3-2 on penalties', ('Bourg-Péronnas', 'Auxerre'): 'in Lyon',
                     ('Schiltigheim', 'Rennes'): 'in Strasbourg', ('Angoulême', 'Auxerre'): 'in Buxerolles; aet; 2-4 on penalties'}
    # Neutral final. The French and German tables put Auxerre first.
    games['Auxerre', 'PSG'] = '0531', 'Auxerre'
    assert len(fixtures) == 380
    choices = [[row[0]] for row in FIELD]
    actual = [row[0] for row in FIELD]
    rounds, clashes = [], {}

    def free(pair, day):
        return all(abs((day - date.fromisoformat(d)).days) >= 3 for d, _, h, a in fixtures if h in pair or a in pair)

    for stamps in DATES:
        ties, winners, following = [], [], []
        for i, stamp in enumerate(stamps):
            d = date(2003, int(stamp[:2]), int(stamp[2:]))
            pair = tuple(actual[2*i:2*i+2])
            recorded, winner = games[pair]
            assert recorded == stamp and free(pair, d)
            ties.append([d.isoformat(), *pair, winner])
            winners.append(winner)
            left, right = choices[2*i:2*i+2]
            for option in product(left, right):
                if not free(option, d):
                    clashes[option] = stamp
            following.append(left + right)
        rounds.append(ties)
        choices, actual = following, winners
    assert actual == ['Auxerre']
    assert clashes == {('Guingamp', 'Auxerre'): '0316', ('Guingamp', 'Bourg-Péronnas'): '0316',
                       ('Bordeaux', 'Lille'): '0315', ('Wasquehal', 'Lille'): '0315'}
    for pair in clashes:
        assert free(pair, date(2003, 3, 11 if 'Lille' in pair else 15))
    return rounds


if __name__ == '__main__':
    root, sources, dates = map(Path, sys.argv[1:])
    print(json.dumps(check(root, sources, json.loads(dates.read_text())), ensure_ascii=False))
