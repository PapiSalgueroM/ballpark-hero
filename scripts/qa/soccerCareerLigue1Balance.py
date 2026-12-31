"""Reconcile Ligue 1 2020/21 through 2025/26 with an optional live career trial.

Save each https://www.football-data.co.uk/mmz4281/YYZZ/F1.csv as YYZZ.csv
in --cache. Use --trial with JSON from soccerCareerLigue1Shots.mjs. Add
--calibrated for new careers. The same audit can measure old saves.
"""
import csv
import hashlib
import json
from argparse import ArgumentParser
from datetime import datetime
from pathlib import Path
from statistics import mean, pstdev

parser = ArgumentParser()
parser.add_argument('--cache', type=Path, required=True)
parser.add_argument('--trial', type=Path)
parser.add_argument('--calibrated', action='store_true')
args = parser.parse_args()
if args.calibrated and not args.trial:
    parser.error('--calibrated requires --trial')

names = {'Paris SG': 'PSG', 'Ajaccio': 'AC Ajaccio', 'Nimes': 'Nîmes', 'St Etienne': 'Saint-Étienne'}
aliases = {'montpellier': 'Montpellier', 'metz': 'Metz', 'saint-etienne': 'Saint-Étienne',
           'bordeaux': 'Bordeaux', 'reims': 'Reims', 'nimes': 'Nîmes', 'dijon': 'Dijon',
           'clermont': 'Clermont', 'ajaccio-ac': 'AC Ajaccio'}
deductions = {2021: ('Lyon', 'Nice'), 2023: ('Montpellier',)}
short = {('2025-03-16', 'Montpellier', 'Saint-Étienne'): (0, 2), ('2026-05-17', 'Nantes', 'Toulouse'): (0, 0)}
standings = json.loads(Path('scripts/data/leagueSeasons/ligue-1.json').read_text())['seasons']
source = Path('src/test/fixtures')
years = list(range(2020, 2026))


def results(year, order):
    """Check against the independent score fixtures, including stopped matches."""
    if year <= 2021:
        records = json.loads((source / f'french{year}.json').read_text())
        return {(h, a): ((hg, ag), date, rnd) for date, rnd, h, a, hg, ag in records}, {}
    if year <= 2023:
        rows = json.loads((source / 'frenchTransition.json').read_text())[f'{year}-1']
    else:
        rows = json.loads((source / f'french{year}.json').read_text())
    assert [team for team, _, _ in rows] == order
    scores = {}
    for h, _, matches in rows:
        assert len(matches) == len(order)
        for a, score in zip(order, matches):
            assert (score is None) == (a == h)
            if h != a:
                scores[h, a] = (tuple(score), None, None)
    return scores, {team: stats for team, stats, _ in rows}


def check_season(year):
    path = args.cache / f'{year % 100:02}{(year + 1) % 100:02}.csv'
    raw = path.read_bytes()
    with path.open(encoding='utf-8-sig' if raw.startswith(b'\xef\xbb\xbf') else 'latin1') as stream:
        rows = [row for row in csv.DictReader(stream) if row.get('HomeTeam')]
    calendar = Path('src/data/frenchCareerCalendar' + (str(year) if year > 2020 else '') + '.json')
    data = json.loads(calendar.read_text())[str(year)]
    clubs = data['clubs']
    n = 20 if year < 2023 else 18
    assert len(clubs) == len(set(clubs)) == n and len(rows) == n * (n - 1)
    official = next(s for s in standings if s['startYear'] == year)['clubs']
    order = [c['canon'] or aliases[c['key']] for c in official]
    assert [c['pos'] for c in official] == list(range(1, n + 1))
    assert set(order) == set(clubs)
    scores, stats = results(year, order)
    slots = [(clubs[ord(g[4]) - 97], clubs[ord(g[5]) - 97], g[:4], rnd)
             for rnd, games in enumerate(data['rounds'], 1) for g in games.split()]
    fixtures = {(h, a): (date, rnd) for h, a, date, rnd in slots}
    assert len(fixtures) == len(slots) == len(scores) == len(rows)
    table = {name: [0] * 8 for name in clubs}
    sample = []
    for row in rows:
        assert row['Div'] == 'F1'
        pair = tuple(names.get(row[k], row[k]) for k in ('HomeTeam', 'AwayTeam'))
        date = datetime.strptime(row['Date'], '%d/%m/%Y').date()
        stamp = date.isoformat()
        mmdd, rnd = fixtures.pop(pair)
        assert (mmdd, year + int(date.month < 7)) == (date.strftime('%m%d'), date.year)
        score = tuple(int(row[k]) for k in ('FTHG', 'FTAG'))
        actual, day, matchday = scores[pair]
        assert score == actual, (year, pair, actual, score)
        if day:
            assert (stamp, rnd) == (day, matchday), (pair, stamp, rnd, day, matchday)
        for i, team in enumerate(pair):
            a, b = score[i], score[1 - i]
            line = table[team]
            line[0] += 1
            line[1 if a > b else 2 if a == b else 3] += 1
            line[4] += a
            line[5] += b
            line[6] += 3 if a > b else int(a == b)
        key = (stamp, *pair)
        if key in short:
            assert score == short[key]
            continue
        shots, target, corners = [[int(row[side + k]) for side in 'HA'] for k in ('S', 'ST', 'C')]
        assert all(0 <= t <= s for s, t in zip(shots, target)) and min(corners) >= 0
        sample.append((sum(shots), sum(target), sum(score), sum(corners), *score))
    assert not fixtures
    assert len(sample) == len(rows) - int(year >= 2024)
    for club in deductions.get(year, ()):
        table[club][6] -= 1
        table[club][7] = -1
    if stats:
        assert table == stats, year

    def key(team):
        _, _, _, _, gf, ga, pts, _ = table[team]
        return pts, gf - ga

    def rank(team):
        tied = [c for c in clubs if c != team and key(c) == key(team)]
        head = [0, 0, 0, 0]
        for other in tied:
            h, a = scores[team, other][0]
            x, y = scores[other, team][0]
            head[0] += (3 if h > a else int(h == a)) + (3 if y > x else int(y == x))
            head[1] += h + y - a - x
            head[2] += h + y
            head[3] += y
        return (*key(team), *head, table[team][4])

    if year == 2023:
        # Metz and Lorient were level until away goals in their two meetings.
        assert rank('Metz')[:-2] == rank('Lorient')[:-2]
        assert (rank('Metz')[-2], rank('Lorient')[-2]) == (3, 2)
    assert sorted(clubs, key=rank, reverse=True) == order, year
    print(year, len(rows), 'results,', n, 'places,', len(sample), 'full games', hashlib.sha256(raw).hexdigest())
    return sample


real = {y: check_season(y) for y in years}
assert sum(map(len, real.values())) == 2056
trial = json.loads(args.trial.read_text()) if args.trial else None
if trial is not None:
    assert set(trial) == set(map(str, years))
    for y in years:
        n = 20 if y < 2023 else 18
        matches = trial[str(y)]['matches']
        assert len(matches) == n * (n - 1) * 2
        assert all(0 <= target <= shots and goals >= 0 and corners >= 0 for shots, target, goals, corners in matches)
        assert len(trial[str(y)]['goals']) == 2

for group in (years[:3], years[3:], years):
    print(group[0], 'through', group[-1], 'shots, on target, goals, corners, home goals, away goals')
    recorded = list(zip(*(row for y in group for row in real[y])))
    reference = list(map(mean, recorded))
    print('Recorded', len(recorded[0]), [round(x, 4) for x in reference], 'shot SD', round(pstdev(recorded[0]), 3))
    if trial is not None:
        simulated = list(zip(*(row for y in group for row in trial[str(y)]['matches'])))
        games = sum(n * n * (n - 1) for n in (20 if y < 2023 else 18 for y in group))
        # Every club played a separate season, including all AI vs AI fixtures.
        venue = [sum(values) / games for values in zip(*(trial[str(y)]['goals'] for y in group))]
        values = list(map(mean, simulated)) + venue
        print('Simulated', len(simulated[0]), 'live,', games, 'league', [round(x, 4) for x in values],
              'shot SD', round(pstdev(simulated[0]), 3))
        if args.calibrated:
            for observed, expected in zip(values, reference):
                assert abs(observed / expected - 1) <= .05, (group, observed, expected)
            assert abs(pstdev(simulated[0]) / pstdev(recorded[0]) - 1) <= .10
