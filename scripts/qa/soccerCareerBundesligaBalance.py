"""Check the 2020/21 to 2025/26 Bundesliga sources and optional trial.

Save https://www.football-data.co.uk/mmz4281/YYZZ/D1.csv as YYZZ.csv
for each year in --cache, for example 2021.csv for 2020/21. Pass the JSON
from soccerCareerBundesligaShots.mjs via --trial, adding --calibrated when
checking the new model. The default also accepts legacy controls.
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
if not __debug__:
    parser.error('Run without -O to enable assertions')

base = Path('src/data')
data = {}
for name in ['bundesligaFixtures2018', 'bundesligaFixtures2022']:
    data.update(json.loads((base / f'{name}.json').read_text()))
for year in (2024, 2025):
    data[str(year)] = json.loads((base / f'germanDraw{year}.json').read_text())['league']
tables = json.loads(Path('scripts/data/leagueSeasons/bundesliga.json').read_text())['seasons']
names = {
    "M'gladbach": 'Gladbach', 'Bielefeld': 'Arminia Bielefeld', 'Hertha': 'Hertha Berlin',
    'Ein Frankfurt': 'Frankfurt', 'FC Koln': 'Koln', 'RB Leipzig': 'Leipzig', 'St Pauli': 'St. Pauli',
}
fields = [('HS', 'AS'), ('HST', 'AST'), ('FTHG', 'FTAG'), ('HC', 'AC'),
          ('HF', 'AF'), ('HY', 'AY'), ('HR', 'AR')]
event_keys = [key for pair in fields for key in pair if not key.startswith('FT')]
labels = ['Shots', 'On target', 'Goals', 'Corners', 'Fouls', 'Yellows', 'Reds']


def check_season(year):
    path = args.cache / f'{year % 100:02}{(year + 1) % 100:02}.csv'
    season = data[str(year)]
    clubs = season['clubs']
    with path.open(encoding='utf-8-sig' if year >= 2024 else 'latin1') as source:
        rows = [row for row in csv.DictReader(source) if row.get('HomeTeam')]
    table = {club: [0, 0, 0] for club in clubs}
    events = {(clubs[h], clubs[a]): date for games in season['rounds'] for date, h, a in games}
    assert len(clubs) == len(set(clubs)) == 18 and len(rows) == len(events) == 306
    goals = 0
    sample = []
    for row in rows:
        assert row['Div'] == 'D1'
        teams = tuple(names.get(row[key], row[key]) for key in ['HomeTeam', 'AwayTeam'])
        date = datetime.strptime(row['Date'], '%d/%m/%Y').date().isoformat()
        assert events.pop(teams) == date, (teams, date)
        score = tuple(int(row[key]) for key in ('FTHG', 'FTAG'))
        assert min(score) >= 0
        goals += sum(score)
        assert row['FTR'] == ('H' if score[0] > score[1] else 'A' if score[0] < score[1] else 'D')
        for i, club in enumerate(teams):
            a, b = score[i], score[1 - i]
            table[club][0] += 3 if a > b else 1 if a == b else 0
            table[club][1] += a - b
            table[club][2] += a

        # RSSSF tablesd/duit2025.html records a 0-2 award without match stats.
        if teams == ('Union Berlin', 'Bochum') and date == '2024-12-14':
            assert score == (0, 2) and all(row[key] == '' for key in event_keys)
            print('Table only', date, teams, 'awarded')
            continue
        assert all(row[key].isdigit() for key in event_keys), (teams, date)
        for side in 'HA':
            assert int(row[side + 'ST']) <= int(row[side + 'S'])
            # Goals can include own goals. Never rewrite a source total.
            if int(row['FT' + side + 'G']) > int(row[side + 'ST']):
                print('Goals above shots on target', teams, date, side)
        # RSSSF tablesd/duit2022.html records this match as abandoned.
        if teams == ('Bochum', 'Gladbach') and date == '2022-03-18':
            assert score == (0, 2)
            print('Table only', date, teams, 'abandoned')
            continue
        sample.append([int(row[h]) + int(row[a]) for h, a in fields])

    actual = sorted(table, key=table.get, reverse=True)
    tab = next(s for s in tables if s['startYear'] == year)
    assert [c['canon'] for c in tab['clubs']] == actual
    assert len({tuple(v) for v in table.values()}) == 18
    assert not events and goals == [928, 954, 971, 985, 959, 990][year - 2020]
    print(year, '306 fixtures, 18 positions matched,', goals, 'goals', hashlib.sha256(path.read_bytes()).hexdigest())
    return sample


def report(sample):
    for label, group in zip(labels, zip(*sample)):
        print(label, len(group), round(mean(group), 3), round(pstdev(group), 3))


real = [row for year in range(2020, 2026) for row in check_season(year)]
assert len(real) == 1834
report(real)
if args.trial:
    trial = json.loads(args.trial.read_text())
    assert list(map(int, trial)) == list(range(2020, 2026))
    assert all(len(s['matches']) == 612 and s['decisions'] > 0 for s in trial.values())
    sim = [m for s in trial.values() for m in s['matches']]
    assert all(type(n) is int for m in sim for n in m)
    assert all(0 <= goals <= on <= shots and corners >= 0 for shots, on, goals, corners in sim)
    print('Simulated', len(sim), 'matches', sum(s['decisions'] for s in trial.values()), 'decisions')
    report(sim)
    if args.calibrated:
        # Aggregate means only. Keep dispersion visible in the report.
        for label, expected, observed in zip(labels, zip(*real), zip(*sim)):
            assert abs(mean(observed) / mean(expected) - 1) < 0.05, label
