"""Compare six La Liga seasons with live Soccer Career matches.

Use the SP1.csv links in docs/LA-LIGA.md. Save each file under its edition
in the cache, e.g. 2021.csv for 2020-21. Run from the project root.
"""
import argparse
import csv
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
from statistics import mean, pstdev
import subprocess

from spanishCareerCalendar import pair


def archive(folder):
    calendar = json.loads(Path('src/data/spanishCareerCalendar.json').read_text(encoding='utf-8'))
    result = []
    for year, goals in enumerate([953, 951, 955, 1005, 995, 1024], 2020):
        source = folder / f'{year % 100:02}{(year + 1) % 100:02}.csv'
        season = calendar[str(year)]
        names = season['clubs']
        fixtures = {(names[ord(m[4]) - 97], names[ord(m[5]) - 97]): m[:4]
                    for group in season['rounds'] for m in group.split()}
        assert len(fixtures) == 380
        rows = []
        with source.open(encoding='utf-8-sig' if year >= 2024 else 'latin1', newline='') as file:
            for row in csv.DictReader(file):
                if not row['HomeTeam']:
                    continue
                assert row['Div'] == 'SP1'
                clubs = pair(row['HomeTeam'], row['AwayTeam'])
                day = datetime.strptime(row['Date'], '%d/%m/%Y')
                assert day.year - (day.month <= 7) == year
                assert fixtures.pop(clubs) == day.strftime('%m%d'), (year, clubs)
                for side in 'HA':
                    assert 0 <= int(row[side + 'ST']) <= int(row[side + 'S'])
                    assert int(row[side + 'C']) >= 0
                rows.append([int(row[h]) + int(row[a]) for h, a in
                             [('HS', 'AS'), ('HST', 'AST'), ('FTHG', 'FTAG'), ('HC', 'AC')]])
        assert not fixtures and len(rows) == 380
        assert sum(row[2] for row in rows) == goals
        print(year, '380 fixtures', goals, 'goals', sha256(source.read_bytes()).hexdigest())
        result.extend(rows)
    return result


def compare(real, trial):
    assert sorted(map(int, trial)) == list(range(2020, 2026))
    simulated = []
    for season in trial.values():
        assert len(season['matches']) == 760 and season['decisions'] > 0
        for shots, targets, goals, corners in season['matches']:
            assert 0 <= goals <= targets <= shots and corners >= 0
        simulated.extend(season['matches'])
    print(len(real), 'recorded,', len(simulated), 'simulated,', sum(s['decisions'] for s in trial.values()), 'decisions')
    for column, name in enumerate(['Shots', 'On target', 'Goals', 'Corners']):
        values = [[row[column] for row in group] for group in (real, simulated)]
        print(name, *(f'{mean(v):.2f} (SD {pstdev(v):.2f})' for v in values))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    inputs = parser.add_mutually_exclusive_group()
    parser.add_argument('--calibrated', action='store_true', help='Use the new La Liga shot model.')
    inputs.add_argument('--holdout', action='store_true', help='Start the other 120 careers.')
    inputs.add_argument('--trial', type=Path, help='Use output saved from soccerCareerLaLigaShots.mjs.')
    args = parser.parse_args()
    real = archive(args.cache)
    if args.trial:
        if args.calibrated:
            parser.error('The trial file already contains its match totals. Run --calibrated without --trial.')
        trial = json.loads(args.trial.read_text())
    else:
        command = ['node', 'scripts/qa/soccerCareerLaLigaShots.mjs']
        if args.calibrated:
            command.append('--calibrated')
        if args.holdout:
            command.append('--holdout')
        trial = json.loads(subprocess.check_output(command, text=True))
    compare(real, trial)
