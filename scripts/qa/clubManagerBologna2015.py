"""Compare both sides of the Laribi and Duncan moves without altering a career.

The cache contains BOLSAS.html.gz, I1.csv and tita2015-16.html.gz from
clubManagerFrosinoneParents.py, plus the BDFutbol season pages for Bologna
and Sampdoria (3010, 3036), their first three match pages and each j<id>
profile below. Use the same names and compression as the parent audit.
"""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneParents import first_three
from clubManagerFrosinoneSources import trial_squad
from clubManagerRacing2005 import plain, read_gzip


PLAYERS = {
    'Bologna': {
        13757: 73083, 18029: 35703, 27063: 184528, 27064: 215616, 27065: 70689, 27066: 230611,
        27068: 355501, 27069: 339866, 82010: 167895, 82076: 110928, 82431: 57110, 85167: 197491,
        85286: 286949, 90967: 291266, 90971: 22140, 95845: 5868, 96396: 41994, 96717: 16137,
        96958: 22141, 96959: 7096, 97254: 60128, 97599: 84835, 97614: 88683, 97644: 82693,
        97649: 149526, 97658: 85066, 97799: 144779, 97986: 115989, 98124: 174488, 98172: 207715,
    },
    'Sampdoria': {
        206: 5962, 8671: 119228, 27016: 5017, 27017: 105456, 27018: 314965, 27019: 146799,
        27020: 312346, 27081: 257118, 82103: 44059, 82108: 136605, 82132: 227081, 82134: 168416,
        85269: 242550, 90945: 241527, 90993: 164759, 96445: 6793, 96966: 28833, 97097: 21859,
        97174: 48003, 97176: 37418, 97182: 33571, 97238: 16120, 97300: 20003, 97450: 72274,
        97465: 24316, 97584: 17735, 97860: 56790, 97861: 63186, 97971: 34283, 300125: 169533,
    },
}


def sheets(folder):
    def selected(file):
        with (folder / f'{file}.csv').open(encoding='utf-8-sig') as stream:
            cols = next(csv.reader([next(stream)]))
            yield from csv.DictReader((line for line in stream if '"1025"' in line or '"1038"' in line), fieldnames=cols)

    # Two midfielders named Fernando. Check distinct registrations even
    # though the two profiles have the same display name and position.
    fernandos = {('2577969', '51174', '281', '6'), ('2604002', '105456', '1038', '7')}
    with (folder / 'game_lineups.csv').open(encoding='utf-8-sig') as stream:
        cols = next(csv.reader([next(stream)]))
        rows = csv.DictReader((line for line in stream if '"Fernando"' in line), fieldnames=cols)
        assert {(r['game_id'], r['player_id'], r['club_id'], r['number']) for r in rows
                if r['game_id'] in {'2577969', '2604002'} and r['type'] == 'starting_lineup'} == fernandos
    played = defaultdict(set)
    for row in selected('appearances'):
        if (row['player_club_id'] in {'1025', '1038'} and row['competition_id'] == 'IT1'
                and '2015-08-21' <= row['date'] <= '2016-05-31'):
            played[row['player_club_id'], row['date'], row['game_id']].add(int(row['player_id']))
    cards = defaultdict(dict)
    for row in selected('game_lineups'):
        key = row['club_id'], row['date'], row['game_id']
        if key not in played:
            continue
        pid = int(row['player_id'])
        assert row['type'] in ('starting_lineup', 'substitutes')
        part = 'S' if row['type'] == 'starting_lineup' else 'U' if pid in played[key] else 'B'
        card = cards[key[:2]]
        assert pid not in card
        card[pid] = part, int(row['number'])
    assert len(played) == len(cards) == 76
    for key, appearances in played.items():
        card = cards[key[:2]]
        assert {pid for pid, (part, _) in card.items() if part != 'B'} == appearances
        assert sum(part == 'S' for part, _ in card.values()) == 11
    return cards


def bologna_bench(cache, card):
    # One extra unused number 33 in BDFutbol. The archived league bench
    # and the player-scores sheet agree on the ten other names by shirt.
    raw = read_gzip(cache / 'BOLSAS.html.gz')
    assert '/web/20150831143948/' in raw and '/2/BOLSAS' in raw and '29/08/2015' in raw
    table = raw.split('<h3>Panchina Bologna</h3>')[1].split('</table>')[0]
    numbers = [int(plain(cell)) for cell in re.findall(r'<tr\b[^>]*>\s*<td[^>]*>(.*?)</td>', table, re.S)]
    assert len(numbers) == 10 and 33 not in numbers and 'Brighi' not in table
    assert sorted(numbers) == sorted(shirt for part, shirt in card.values() if part != 'S')


def squad(folder, cache, cards, team, team_id, code):
    people = PLAYERS[team]
    ids = set(people.values())
    records = {day: card for (c, day), card in cards.items() if c == code}
    assert len(records) == 38 and len(ids) == 30
    assert not any({124911, 184894} & card.keys() for card in records.values())
    early = set()
    for date, sheet in first_three(cache, team, team_id=team_id, players=people):
        if team == 'Bologna' and date == '2015-08-29':
            brighi, = [pid for pid, fields in sheet.items() if fields == ('B', 33)]
            assert brighi not in records[date]
            bologna_bench(cache, records[date])
            del sheet[brighi]
        assert sheet == records[date], (team, date, set(sheet.items()) ^ set(records[date].items()))
        early.update(sheet)
    later = {184528: '2015-10-18', 73083: '2015-12-12'} if team == 'Bologna' else {33571: '2015-10-18'}
    assert ids - early == later.keys()
    assert {pid: min(day for day, card in records.items() if pid in card) for pid in later} == later

    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in ids}
    if team == 'Sampdoria':
        assert profiles[105456]['date_of_birth'][:10] == '1992-03-03'
        city, = (r for r in rows(folder, 'players') if r['player_id'] == '51174')
        assert city['name'] == profiles[105456]['name'] == 'Fernando' and city['date_of_birth'][:10] == '1987-07-25'
    shirts, totals = {}, {}
    national_sides = {}
    for key, pid in people.items():
        raw = read_gzip(cache / f'j{key}.html.gz')
        histories = [json.JSONDecoder().raw_decode(raw[m.start():])[0]
                     for m in re.finditer(r'\{"codieq":' + str(team_id) + ',', raw)]
        entry, = (r for r in histories if r['temp'] == '2015-16' and r.get('categ') == '1ita')
        assert '/'.join(profiles[pid]['date_of_birth'][:10].split('-')[::-1]) in raw, pid
        if pid == 24316:
            # The source has no citizenship here. Preserve the game's existing
            # national side for the same player without inferring it from birthplace.
            assert not profiles[pid]['country_of_citizenship'] and key == 97465
            assert profiles[pid]['name'] == 'Emiliano Viviano' and '01/12/1985' in raw
            data = Path(__file__).resolve().parents[2] / 'src/data'
            assert "'Emiliano Viviano': 'Italy'" in (data / 'nationalities/era2015.ts').read_text()
            assert "[97465, 1, 'Emiliano Viviano', 'GK', 'Italy'" in (data / 'clubManagerBologna2010.ts').read_text()
            national_sides[pid] = 'Italy'
        usage = [day[pid] for day in records.values() if pid in day]
        assert {shirt for _, shirt in usage} == {entry['d']}
        shirts[key] = entry['d']
        totals[key] = sum(part != 'B' for part, _ in usage), sum(part == 'S' for part, _ in usage)
        assert totals[key] == (entry['pj'], entry['pt'])
    assert len(set(shirts.values())) == 30
    # Wszołek was on the first two benches before departing for Verona.
    eligible = ids - {164759}
    print(team, len(early), 'early players', len(later), 'later', 'league appearances and starts',
          sum(n for n, _ in totals.values()), sum(n for _, n in totals.values()))
    return trial_squad(folder, eligible, records, profiles, people, shirts, totals, code, national_sides)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('records', type=Path)
    parser.add_argument('transfers', type=Path)
    parser.add_argument('cache', type=Path)
    parser.add_argument('trial', type=Path)
    args = parser.parse_args()
    with args.transfers.open(encoding='utf-8-sig') as stream:
        summer = {(r['club_name'], r['player_name'], r['transfer_movement'], r['club_involved_name'], r['fee'])
                  for r in csv.DictReader(stream) if r['year'] == '2015' and r['transfer_period'] == 'Summer'}
    assert {
        ('Bologna FC 1909', 'Karim Laribi', 'out', 'Sassuolo', 'End of loanJun 30, 2015'),
        ('UC Sampdoria', 'Alfred Duncan', 'out', 'Sassuolo', 'loan transfer'),
        ('Bologna FC 1909', 'Emil Krafth', 'in', 'Helsingborg', '€500Th.'),
        ('UC Sampdoria', 'Pawel Wszolek', 'out', 'Hellas Verona', 'loan transfer'),
        ('Hellas Verona', 'Pawel Wszolek', 'in', 'Sampdoria', 'loan transfer'),
        ('UC Sampdoria', 'Luca Rizzo', 'out', 'Bologna', 'loan transfer'),
    } <= summer
    matches = sheets(args.records)
    result = {team: squad(args.records, args.cache, matches, team, tid, code)
              for team, tid, code in [('Bologna', 3010, '1025'), ('Sampdoria', 3036, '1038')]}
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(result, stream, ensure_ascii=False)
