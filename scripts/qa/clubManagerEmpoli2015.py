"""Audit Empoli with player-scores, the Serie A transfer CSV and BDFutbol.
Use the same three files and profile convention as clubManagerBologna2015.py
plus t2015-163025.html.gz, p629205, p629211, p629225 and the profiles below.
The result is an offline trial, never an edition or a save.
"""
import argparse
import csv
from collections import defaultdict
from html import unescape
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneParents import first_three
from clubManagerFrosinoneSources import trial_squad
from clubManagerRacing2005 import plain, read_gzip


PLAYERS = {
    27041: 163647, 27042: 163062, 27043: 146660, 27044: 259953, 27167: 305686, 27168: 391049,
    27169: 222330, 27172: 302497, 27179: 390117, 27180: 291522, 81979: 56921, 82055: 171307,
    82082: 22749, 82086: 165873, 82087: 163690, 82088: 111347, 82089: 84751, 82090: 163683,
    82091: 87884, 82093: 22285, 82096: 94936, 82151: 287635, 82192: 253857, 85051: 74956,
    86025: 356009, 90931: 80894, 90964: 88909, 94315: 3713, 96826: 28031, 97299: 34336,
    97385: 56912, 97408: 84921, 97571: 140559, 97657: 62716, 97787: 95438, 97905: 94305,
    97941: 181136, 98134: 166237,
}


def sheets(folder):
    def selected(file):
        with (folder / (file + '.csv')).open(encoding='utf-8-sig') as stream:
            cols = next(csv.reader([next(stream)]))
            yield from csv.DictReader((line for line in stream if '"749"' in line), fieldnames=cols)
    played, lists = defaultdict(set), defaultdict(dict)
    for r in selected('appearances'):
        if (r['competition_id'] == 'IT1' and r['player_club_id'] == '749'
                and '2015-08-20' <= r['date'] <= '2016-05-31'):
            played[r['game_id'], r['date']].add(int(r['player_id']))
    for r in selected('game_lineups'):
        key = r['game_id'], r['date']
        if key not in played or r['club_id'] != '749':
            continue
        pid = int(r['player_id'])
        assert pid not in lists[r['date']] and r['type'] in ('starting_lineup', 'substitutes')
        part = 'S' if r['type'] == 'starting_lineup' else 'U' if pid in played[key] else 'B'
        shirt = None if r['number'] == '-' else int(r['number'])
        lists[r['date']][pid] = part, shirt
    assert len(lists) == len(played) == 38
    for (_, day), players in played.items():
        assert {pid for pid, (part, _) in lists[day].items() if part != 'B'} == players
        assert sum(part == 'S' for part, _ in lists[day].values()) == 11
    return lists


# Archive paths use the same league report base as the parent-club audit.
REPORTS = [
    (1, 'EMPCHI', '20150827085513', '2015-08-23'),
    (2, 'MILEMP', '20150831144024', '2015-08-29'),
    (3, 'EMPNAP', '20150918133142', '2015-09-13'),
    (9, 'EMPGEN', '20151027180926', '2015-10-24'),
    (24, 'ATAEMP', '20160210044505', '2016-02-07'),
]


def check_reports(args, cards, totals):
    confirmed = {key: value for key, value in totals.items()}
    for number, game, stamp, day in REPORTS:
        raw = read_gzip(args.reports / f'{game}0.gz')
        assert f'/web/{stamp}/' in raw and f'/{number}/{game}' in raw
        assert '/'.join(day.split('-')[::-1]) in raw
        registered = {}
        for group in ('Formazione', 'Panchina'):
            table = raw.split(f'<h3>{group} Empoli</h3>')[1].split('</table>')[0]
            for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, re.S):
                cells = [' '.join(unescape(plain(c)).split()) for c in re.findall('<td[^>]*>(.*?)</td>', row, re.S)]
                if not cells:
                    continue
                shirt = int(cells[0])
                assert shirt not in registered
                role = 'S' if group == 'Formazione' else 'U' if 'title="Entra"' in row else 'B'
                registered[shirt] = cells[1], role, cells[-1]
        if number <= 3:
            assert registered[14][:2] == ('Assane Diousse', 'S')
            assert registered[6][:2] == ('Luca Bittante', 'B')
            assert registered[22][:2] == ('Alessandro Piu', 'B')
            expected = {14 if p == 287635 else n: role for p, (role, n) in cards[day].items()}
            assert len(expected) == len(cards[day])
            if number == 1:
                # The official substitution column is blank for Ronaldo.
                # Don't remove the appearance. Both other sources have it.
                assert expected[12] == 'U' and registered[12] == ('Ronaldo', 'B', '')
                expected[12] = 'B'
            assert expected == {n: role for n, (_, role, _) in registered.items()}
            continue
        pid, name, shirt, minute, match = {
            9: (95438, 'Marko Livaja', 39, 36, 629280),
            24: (28031, 'Marco Zambelli', 3, 19, 629438),
        }[number]
        assert registered[shirt] == (name, 'U', f"{minute}' (2T)")
        assert cards[day][pid] == ('B', shirt)
        key, = (k for k, p in PLAYERS.items() if p == pid)
        other = read_gzip(args.cache / f'p{match}.html.gz').split('<h2>Suplentes</h2>')[1]
        benches = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', other, re.S) if 'href="../j/j' in t]
        assert len(benches) == 2
        entry, = (r for r in re.findall(r'<tr\b[^>]*>(.*?)</tr>', benches[int(number == 24)], re.S)
                  if f'href="../j/j{key}.html"' in r)
        assert 'title="Entra"' in entry and int(plain(entry.split('</td>')[0])) == shirt
        apps, starts = confirmed[key]
        confirmed[key] = apps + 1, starts
        assert apps + 1 == (18 if pid == 95438 else 19)
    print('Five Serie A reports confirm shirts 14 and 6, Piu on the bench, Livaja on at 81 and Zambelli on at 64.')
    return confirmed


def audit(args):
    cards = sheets(args.records)
    ids = set(PLAYERS.values())
    assert len(PLAYERS) == len(ids) == 38 and set().union(*cards.values()) == ids
    for day, other in first_three(args.cache, 'Empoli', team_id=3025, players=PLAYERS):
        # The first two sheets repeat 6. In September the same starter
        # appears as 14, while the unused Bittante keeps 6.
        assert other[287635] == ('S', 6) and other[163062] == ('B', 6)
        assert cards[day][287635] == ('S', 6 if day < '2015-09-01' else 14)
        # The two providers differ on Piu as an unused substitute.
        # Record the disagreement and preserve both original sheets.
        diff = other.items() ^ cards[day].items()
        if day == '2015-08-29':
            assert diff == {(253857, ('B', 22))} and 253857 not in other
        elif day == '2015-09-13':
            assert diff == {(287635, ('S', 6)), (287635, ('S', 14))}
        else:
            assert not diff
    profiles = {int(p['player_id']): p for p in rows(args.records, 'players') if int(p['player_id']) in ids}
    shirts, totals, disagreement = {}, {}, {}
    for key, pid in PLAYERS.items():
        raw = read_gzip(args.cache / f'j{key}.html.gz')
        entries = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":3025,', raw)]
        row, = (r for r in entries if r.get('temp') == '2015-16' and r.get('categ') == '1ita')
        birth = '/'.join(profiles[pid]['date_of_birth'][:10].split('-')[::-1])
        if pid == 22285:
            # Same January age. Do not assign the disputed day to a player.
            assert birth == '27/12/1976' and '21/12/1976' in raw and 'Maurizio Pugliesi' in raw
        else:
            assert birth in raw, pid
        usage = {day: card[pid] for day, card in cards.items() if pid in card}
        observed = {num for part, num in usage.values()}
        if pid == 287635:
            assert observed == {6, 14} and row['d'] == 6
            assert {n for day, (_, n) in usage.items() if day >= '2015-09-01'} == {14}
            shirts[key] = 14
        elif pid == 391049:
            assert observed == {12, None} and row['d'] == 12
        else:
            assert observed == {row['d']}, (pid, observed, row['d'])
            shirts[key] = row['d']
        appearances = sum(part != 'B' for part, _ in usage.values())
        starts = sum(part == 'S' for part, _ in usage.values())
        assert starts == row['pt']
        totals[key] = appearances, starts
        if appearances != row['pj']:
            disagreement[pid] = (appearances, row['pj'])
    assert disagreement == {28031: (18, 19), 95438: (17, 18)}
    with args.transfers.open(encoding='utf-8-sig') as stream:
        moves = {(r['transfer_period'], r['player_name'], r['transfer_movement'], r['club_involved_name'])
                 for r in csv.DictReader(stream) if r['year'] == '2015' and r['club_name'] == 'Empoli FC'}
    assert {
        ('Summer', 'Joshua Brillante', 'out', 'Fiorentina'), ('Summer', 'Luca Martinelli', 'out', 'ACR Messina'),
        ('Summer', 'Franco Signorelli', 'out', 'Ternana'), ('Summer', 'Uros Cosic', 'in', 'Pescara'),
        ('Summer', 'Kastriot Dermaku', 'in', 'Melfi'), ('Summer', 'Marcel Büchel', 'in', 'Juventus'),
        ('Summer', 'Lukasz Skorupski', 'in', 'AS Roma'),
        ('Summer', 'Leandro Paredes', 'in', 'AS Roma'), ('Summer', 'Marko Livaja', 'in', 'Rubin Kazan'),
        ('Winter', 'Federico Barba', 'out', 'VfB Stuttgart'), ('Winter', 'Ronaldo', 'out', 'Lazio'),
        ('Winter', 'Kastriot Dermaku', 'out', 'Pavia'), ('Winter', 'Lorenzo Ariaudo', 'in', 'Sassuolo'),
    } <= moves
    with args.transfers.open(encoding='utf-8-sig') as stream:
        roma = {(r['transfer_period'], r['player_name'], r['club_involved_name'], r['fee'])
                for r in csv.DictReader(stream) if r['year'] == '2015' and r['club_name'] == 'AS Roma'
                and r['transfer_movement'] == 'out'}
    assert {('Summer', 'Lukasz Skorupski', 'Empoli', 'loan transfer'),
            ('Summer', 'Leandro Paredes', 'Empoli', 'loan transfer'),
            ('Summer', 'Daniele Verde', 'Frosinone', 'loan transfer'),
            ('Winter', 'Daniele Verde', 'Pescara', 'loan transfer')} <= roma
    # No blanket June recall. The keeper stays one season longer and
    # Verde has a second borrower between his two returns.
    with (args.records / 'transfers.csv').open(encoding='utf-8-sig') as stream:
        chain = sorted((r['transfer_date'], int(r['player_id']), int(r['from_club_id']), int(r['to_club_id']))
                       for r in csv.DictReader(stream) if r['player_id'] in ('80894', '166237', '256361')
                       and '2015-07-01' <= r['transfer_date'] <= '2017-06-30')
    assert chain == [
        ('2015-07-01', 80894, 12, 749), ('2015-07-01', 166237, 189, 12),
        ('2015-07-09', 256361, 12, 8970), ('2015-08-31', 166237, 12, 749),
        ('2016-01-05', 256361, 8970, 12), ('2016-01-27', 256361, 12, 2921),
        ('2016-06-30', 166237, 749, 12), ('2016-06-30', 256361, 2921, 12),
        ('2016-07-15', 256361, 12, 2331), ('2017-06-30', 80894, 749, 12),
        ('2017-06-30', 256361, 2331, 12),
    ]
    early = {pid for day, card in cards.items() if day < '2015-09-01' for pid in card}
    later = {pid for day, card in cards.items() if day >= '2015-09-01' for pid in card}
    assert early - later == {171307, 84751, 163690}
    spring = {pid for day, card in cards.items() if day < '2016-04-01' for pid in card}
    assert ids - spring == {391049, 222330, 305686, 302497, 356009, 390117, 291522}
    assert all(not totals[k][0] for k, pid in PLAYERS.items() if pid not in spring)
    eligible = spring - {171307, 84751, 163690, 84921}
    assert len(eligible) == 27
    # Check actual starts before the league opener. Do not manufacture
    # wingers to force an all-formations pass for a narrow squad.
    previous = set()
    with (args.records / 'game_lineups.csv').open(encoding='utf-8-sig') as stream:
        header = next(csv.reader([next(stream)]))
        for row in csv.DictReader((line for line in stream if '"2015-0' in line), fieldnames=header):
            if (row['date'] < '2015-08-22' and int(row['player_id']) in eligible and row['type'] == 'starting_lineup'):
                assert row['position'] not in ('Left Midfield', 'Right Midfield', 'Left Winger', 'Right Winger')
                previous.add((row['game_id'], row['player_id']))
    assert len(previous) == 167
    print('Earlier starts checked', len(previous))
    if args.reports:
        totals = check_reports(args, cards, totals)
    trial = trial_squad(args.records, eligible, cards, profiles, PLAYERS, shirts, totals, '749')
    assert len({p[1] for p in trial}) == len(trial)
    print('38 sheets, 38 profiles, 27 candidates, all starts matched. Disputed appearances', disagreement)
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(trial, stream, ensure_ascii=False)
        stream.write('\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'transfers', 'cache', 'trial'):
        parser.add_argument(arg, type=Path)
    parser.add_argument('--reports', type=Path, help='Five archived Serie A reports as <game>0.gz, plus BDFutbol p629280 and p629438 in the profile cache')
    audit(parser.parse_args())
