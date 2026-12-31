"""Compare game distributions with six full English seasons, without rewriting any baseline.

Run python3 -B scripts/qa/soccerCareerLeagueBalance.py --cache DIR from the repo root.
Supply the same football-data.co.uk CSV files as clubManagerEnglishScores.py.
Example: mmz4281/2021/E0.csv is 2020-E0.csv in the cache. E1 is the Championship.
"""
import argparse
import csv
import json
from pathlib import Path
from statistics import mean, pstdev
import subprocess

from clubManagerEnglishScores import results


def archive(cache, division, size):
    data = []
    # Two source rows show more shots on target than shots. Keep their
    # score and corner count. Flag both shot columns as unavailable.
    anomalies = {
        'E0': {('15/08/2021', 'Newcastle', 'West Ham', (17, 8), (3, 9))},
        'E1': {('10/11/2024', 'Burnley', 'Swansea', (2, 9), (7, 4))},
    }[division]
    observed = set()
    for year in range(2020, 2026):
        table = results(cache, year, division)
        expected = sum(int(g) for row in table['grid'] for g in row)
        start = len(data)
        with (cache / f'{year}-{division}.csv').open(encoding='latin1', newline='') as source:
            for row in csv.DictReader(source):
                if not row['HomeTeam']:
                    continue
                assert row['AwayTeam'] and row['HomeTeam'] != row['AwayTeam']
                home, away = int(row['FTHG']), int(row['FTAG'])
                shots, targets, corners = [
                    (int(row['H' + column]), int(row['A' + column])) for column in ('S', 'ST', 'C')
                ]
                # An own goal need not have an accompanying shot on target.
                assert min(*shots, *targets, *corners) >= 0
                if any(t > s for t, s in zip(targets, shots)):
                    key = (row['Date'], row['HomeTeam'], row['AwayTeam'], shots, targets)
                    assert key in anomalies and key not in observed, key
                    observed.add(key)
                    data.append([None, None, home + away, sum(corners)])
                else:
                    data.append([sum(shots), sum(targets), home + away, sum(corners)])
        assert len(data) - start == size * (size - 1)
        assert sum(row[2] for row in data[start:]) == expected
    assert observed == anomalies, 'Check whether the source has corrected its shot counts'
    return data


def compare(cache, sample):
    for league, division, size in [('Premier League', 'E0', 20), ('Championship', 'E1', 24)]:
        real = archive(cache, division, size)
        simulated = sample[league]
        assert len(simulated) == 2 * size * (size - 1)
        for s, t, g, c in simulated:
            assert 0 <= g <= t <= s and c >= 0
        print(f'{league}, {len(real)} recorded, {len(simulated)} simulated')
        for column, name in enumerate(['Shots', 'On target', 'Goals', 'Corners']):
            values = [[row[column] for row in group if row[column] is not None] for group in (real, simulated)]
            print(name, *(f'{mean(v):.2f} (SD {pstdev(v):.2f}, n={len(v)})' for v in values))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    parser.add_argument('--holdout', action='store_true', help='Use the second set of 44 career seeds.')
    args = parser.parse_args()
    command = ['node', 'scripts/qa/soccerCareerLeagueShots.mjs', '--balance']
    if args.holdout:
        command.append('--holdout')
    output = subprocess.check_output(command, text=True)
    simulations = json.loads(output.splitlines()[-1])
    for league, original in simulations['original'].items():
        sample = simulations['sample'][league]
        assert [row[2] for row in original] == [row[2] for row in sample]
    for name in ('original', 'sample'):
        print(name)
        compare(args.cache, simulations[name])
