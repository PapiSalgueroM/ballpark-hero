"""Check 2025-26 Championship inputs and the preceding seasons used for calibration.

Use the same CSV cache as clubManagerEnglishScores.py. This never rewrites the sources.
"""
import argparse
import csv
import math
import json
from pathlib import Path
from statistics import fmean, linear_regression, pvariance

from clubManagerEnglishScores import grid_totals, results


def opening(cache):
    history = {}
    totals = [0, 0]
    signals = []
    for year in range(2020, 2026):
        rows = {}
        for division in ['E0', 'E1', 'E2']:
            field = results(cache, year, division)
            for club, (wins, draws, losses, gf, ga) in grid_totals(field).items():
                assert club not in rows
                assert wins + draws + losses == (38 if division == 'E0' else 46)
                rows[club] = (division, gf - ga)
            if division == 'E1':
                for line in field['grid']:
                    for side in [0, 1]:
                        totals[side] += sum(map(int, line[side::2]))
        history[year] = rows
        gd = [v / 46 for d, v in rows.values() if d == 'E1']
        signals.append(pvariance(gd) - 2.5 / 46)
    print('Goals per home and away match', [g / (6 * 552) for g in totals])
    print('Estimated team GD spread', math.sqrt(fmean(signals)))
    residuals = []
    for previous in ['E0', 'E1', 'E2']:
        pairs = []
        for y in range(2021, 2026):
            for club, (d, diff) in history[y].items():
                if d == 'E1':
                    prior, gd = history[y - 1][club]
                    if prior == previous:
                        pairs.append((gd / (38 if previous == 'E0' else 46), diff / 46))
        x, y = zip(*pairs)
        slope, intercept = linear_regression(x, y)
        print(previous, len(pairs), fmean(x), fmean(y), slope)
        residuals.extend(b - (slope * a + intercept) for a, b in pairs)
    print('Estimated season effect', math.sqrt(pvariance(residuals) - 2.5 / 46))
    lines = [
        '// Completed 2025-26 goal differences. E0, E1 and E2 are the top three English divisions.',
        '// Check with scripts/qa/soccerCareerChampionshipRates.py and the football-data.co.uk CSVs.',
        'export const championshipForm = [',
    ]
    for name, (level, gd) in sorted(history[2025].items()):
        # Keep all possible arrivals from the Premier League and all returning
        # Championship teams. Only three League One sides joined this division.
        if level == 'E2' and name not in ('Bolton Wanderers', 'Cardiff City', 'Lincoln City'):
            continue
        lines.append(f"  ['{name}', '{level}', {gd}],")
    assert len(lines) == 50
    return '\n'.join(lines + ['] as const;', ''])


def half_time(rows):
    for gap in range(3):
        sample = [(a, b) for h, v, a, b in rows if min(2, abs(h - v)) == gap]
        draws = sum(a == b for a, b in sample)
        print('Half-time gap', gap if gap < 2 else '2+', 'draws', draws, 'of', len(sample), round(draws / len(sample), 4))


def compare(sample):
    """Measure complete league tables before disciplinary deductions."""
    groups = {}
    assert len(sample) == 108
    for s in sample:
        key = (s['league'], s['model'])
        groups.setdefault(key, []).append(s)
    assert set(groups) == {(l, m) for l, models in [
        ('Premier League', ['current', 'v1', 'v2']), ('Championship', ['current', 'original'])
    ] for m in models}
    for (league, model), seasons in groups.items():
        size = 20 if league == 'Premier League' else 24
        assert len(seasons) == len({s['club'] for s in seasons}) == size
        assert {s['position'] for s in seasons} == {'CM', 'ST', 'CB', 'GK'}
        spreads = []
        margins = []
        games = []
        for s in seasons:
            assert len(s['strengths']) == size
            assert s['starts'] + s['sub'] + s['none'] == (size - 1) * 2
            pairs = {(h, a) for h in range(size) for a in range(size) if h != a}
            points, gd = [0] * size, [0] * size
            for home, away, own, h_rate, a_rate, h, a in s['pairs']:
                pairs.remove((h, a))
                if home == away:
                    points[h] += 1
                    points[a] += 1
                else:
                    points[h if home > away else a] += 3
                gd[h] += home - away
                gd[a] += away - home
                assert h_rate > 0 and a_rate > 0
            assert not pairs and sum(gd) == 0
            spreads.append(math.sqrt(pvariance(points)))
            margins.append(math.sqrt(pvariance(gd)))
            games.extend(s['pairs'])
        owned = [p for p in games if p[2]]
        assert len(owned) == size * 2 * (size - 1)
        print(league, model, len(games), 'goals/home/away/draw/scoreless/own games/points SD/GD SD',
              *(round(n, 4) for n in (fmean(r[0] + r[1] for r in games),
                fmean(r[0] for r in games), fmean(r[1] for r in games),
                fmean(r[0] == r[1] for r in games), fmean(r[0] == r[1] == 0 for r in games),
                fmean(r[0] + r[1] for r in owned), fmean(spreads), fmean(margins))))
        if league == 'Premier League' and model == 'current':
            replay = [match for s in seasons for match in s['halves']]
            assert len(replay) == 6840
            half_time(replay)
        print('Rehab, starts, substitute, absent, personal goals',
              *(sum(s[k] for s in seasons) for k in ['rehab', 'starts', 'sub', 'none', 'personal']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True, type=Path)
    parser.add_argument('--openings', type=Path, nargs='+', help='JSON from soccerCareerEnglishOpenings.mjs')
    args = parser.parse_args()
    expected = opening(args.cache)
    assert Path('src/data/soccerCareerChampionshipForm.ts').read_text() == expected
    print('Matched the 47 recorded goal differences.')
    archived = []
    for year in range(2020, 2026):
        with (args.cache / f'{year}-E0.csv').open(encoding='latin1', newline='') as source:
            for row in csv.DictReader(source):
                if row['HomeTeam']:
                    archived.append([int(row[k]) for k in ('HTHG', 'HTAG', 'FTHG', 'FTAG')])
    assert len(archived) == 2280
    half_time(archived)
    for path in args.openings or []:
        compare(json.loads(path.read_text()))
