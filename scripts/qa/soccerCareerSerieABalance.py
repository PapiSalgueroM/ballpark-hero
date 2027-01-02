"""Compare Serie A schedules, results and rankings for the live match model.

Use the gzip cache prepared for italianCareerCalendar.py (b2020.gz to
b2025.gz) as --archive. Save the six football-data.co.uk/mmz4281/YYZZ/I1.csv
files in --cache as YYZZ.csv. Optionally supply a --trial output from
soccerCareerSerieAShots.mjs. Use --calibrated for the new model.
"""
import csv
import gzip
import hashlib
import json
import re
import subprocess
from argparse import ArgumentParser
from datetime import datetime
from pathlib import Path
from statistics import mean, pstdev

from italianCareerCalendar import EXCEPTIONS, name, plain

parser = ArgumentParser()
parser.add_argument('--cache', type=Path, required=True)
parser.add_argument('--archive', type=Path, required=True)
parser.add_argument('--trial', type=Path)
parser.add_argument('--calibrated', action='store_true')
parser.add_argument('--project', action='store_true', help='Replay the results with the actual table logic')
args = parser.parse_args()
if args.calibrated and not args.trial:
    parser.error('--calibrated requires --trial')

calendar = json.loads(Path('src/data/italianCareerCalendar.json').read_text())
orders = json.loads(Path('scripts/data/leagueSeasons/serie-a.json').read_text())['seasons']
years = list(range(2020, 2026))
projection = {}


def reference(year):
    path = args.archive / f'b{year}.gz'
    with gzip.open(path, 'rt', encoding='utf8') as src:
        page = src.read()
    results = {}
    for rnd, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", page, re.S):
        if 'p.php?id=' not in row:
            continue
        day, h, score, a = [plain(c) for c in row.split('</td>')[:4]]
        pair = (name(h), name(a))
        assert pair not in results
        results[pair] = (int(rnd), datetime.strptime(day, '%d/%m/%Y').date().isoformat(),
                         tuple(map(int, score.split())))
    table = {}
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', page, re.S):
        if 'p.php?id=' in row:
            continue
        line = re.fullmatch(r'(\d+) (.+?) (-?\d+)\** 38 ((?:\d+ ){6,7}\d+)', plain(row))
        if line:
            assert int(line[1]) == len(table) + 1
            table[name(line[2])] = [int(line[3]), *map(int, line[4].split()[:5])]
    assert len(results) == 380 and len(table) == 20
    print(year, 'BDFutbol SHA256', hashlib.sha256(path.read_bytes()).hexdigest())
    return results, table


def check_season(year):
    path = args.cache / f'{year % 100:02}{(year + 1) % 100:02}.csv'
    with path.open(encoding='utf-8-sig' if path.read_bytes().startswith(b'\xef\xbb\xbf') else 'latin1') as stream:
        rows = [r for r in csv.DictReader(stream) if r.get('HomeTeam')]
    data = calendar[str(year)]
    clubs = data['clubs']
    expected, final = reference(year)
    slots = [(clubs[ord(g[4]) - 97], clubs[ord(g[5]) - 97], g[:4], rnd)
             for rnd, games in enumerate(data['rounds'], 1) for g in games.split()]
    fixtures = {(h, a): (date, rnd) for h, a, date, rnd in slots}
    assert len(fixtures) == len(rows) == len(slots) == 380
    table = {c: [0] * 6 for c in clubs}
    scores, sample, unusual = {}, [], 0
    for r in rows:
        assert r['Div'] == 'I1'
        pair = (name(r['HomeTeam']), name(r['AwayTeam']))
        date = datetime.strptime(r['Date'], '%d/%m/%Y').date()
        mmdd, rnd = fixtures.pop(pair)
        ref_round, start, score = expected.pop(pair)
        assert date.year == year + int(date.month < 7)
        assert (mmdd, rnd) == (date.strftime('%m%d'), ref_round)
        if start != date.isoformat():
            assert EXCEPTIONS[(year, *pair)] == (start, date.isoformat(), 'finish')
        played = (int(r['FTHG']), int(r['FTAG']))
        if year == 2020 and pair == ('Hellas Verona', 'Roma'):
            # The result was awarded after the full 0-0 match. No extra shots or goals.
            assert played == (0, 0) and score == (3, 0)
        else:
            assert score == played, (year, pair, score, played)
        scores[pair] = score
        for i, club in enumerate(pair):
            a, b = score[i], score[1 - i]
            line = table[club]
            line[0] += 3 if a > b else int(a == b)
            line[1 if a > b else 2 if a == b else 3] += 1
            line[4] += a
            line[5] += b
        shots, target, corners = [[int(r[h + k]) for h in 'HA'] for k in ('S', 'ST', 'C')]
        assert min(corners) >= 0 and all(0 <= t <= s for s, t in zip(shots, target))
        unusual += sum(g > t for g, t in zip(played, target))
        sample.append((sum(shots), sum(target), sum(played), sum(corners), *played))
    assert not fixtures and not expected
    if year == 2022:
        table['Juventus'][0] -= 10
    assert table == final, [(c, table[c], final[c]) for c in table if table[c] != final[c]]

    def rank(c):
        pts, _, _, _, gf, ga = table[c]
        meetings = [(score[i], score[1-i]) for pair, score in scores.items()
                    for i, team in enumerate(pair) if team == c and table[pair[1-i]][0] == pts]
        return (pts, sum(3 if a > b else int(a == b) for a, b in meetings),
                sum(a - b for a, b in meetings), gf - ga, gf)

    positions = sorted(clubs, key=rank, reverse=True)
    published = next(s['clubs'] for s in orders if s['startYear'] == year)
    assert positions == list(final)
    assert positions == [c['canon'] or re.sub('^(AC|FC|UC|US) | (Calcio|FC)$', '', c['printed'][0]) for c in published]
    if year == 2022:
        # One extra match on June 11 decided the drop. Keep it out of regular season rates.
        assert positions[16:18] == ['Spezia', 'Hellas Verona']
        assert table['Spezia'][0] == table['Hellas Verona'][0] == 31
        positions[16:18] = ['Hellas Verona', 'Spezia']
    if year < 2025:
        assert calendar[str(year + 1)]['prior'] == positions
    print(year, '380 fixtures, 20 places, goals above shots on target', unusual, hashlib.sha256(path.read_bytes()).hexdigest())
    if args.project:
        projection[year] = dict(clubs=clubs, table=table, order=positions,
                                scores={'|'.join(pair): score for pair, score in scores.items()})
    return sample


real = {y: check_season(y) for y in years}
if args.project:
    subprocess.run(['node', 'scripts/qa/soccerCareerSerieATables.mjs'], input=json.dumps(projection),
                   check=True, text=True)
trial = json.loads(args.trial.read_text()) if args.trial else None
if trial is not None:
    assert set(trial) == set(map(str, years))
    for y in years:
        matches = trial[str(y)]['matches']
        assert len(matches) == 760
        assert all(0 <= target <= shots and goals >= 0 and corners >= 0 for shots, target, goals, corners in matches)
        assert len(trial[str(y)]['goals']) == 2

for group in (years[:2], years[2:], years):
    print(group[0], 'through', group[-1], 'shots, on target, goals, corners, home goals, away goals')
    recorded = list(zip(*(row for y in group for row in real[y])))
    reference_means = list(map(mean, recorded))
    print('Recorded', len(recorded[0]), [round(x, 4) for x in reference_means], 'shot SD', round(pstdev(recorded[0]), 3))
    if trial is not None:
        simulated = list(zip(*(row for y in group for row in trial[str(y)]['matches'])))
        games = len(group) * 380 * 20
        venue = [sum(values) / games for values in zip(*(trial[str(y)]['goals'] for y in group))]
        values = list(map(mean, simulated)) + venue
        print('Simulated', len(simulated[0]), 'live,', games, 'league', [round(x, 4) for x in values],
              'shot SD', round(pstdev(simulated[0]), 3))
        if args.calibrated:
            for observed, expected in zip(values, reference_means):
                assert abs(observed / expected - 1) <= .05, (group, observed, expected)
            assert abs(pstdev(simulated[0]) / pstdev(recorded[0]) - 1) <= .10
