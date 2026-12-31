"""Compare Premier League scoring with goal minutes and independent full and half-time scores.

Pass extracted player-scores v679 CSVs in --events and 2020-E0.csv through
2025-E0.csv from football-data.co.uk in --cache. No network or database writes.
Generate each sample with soccerCareerEnglishOpenings.mjs --clock and repeat
with --holdout. The older JSONs can optionally be supplied in --previous.
"""
import argparse
import csv
import datetime
import json
from pathlib import Path
from statistics import fmean

CLUBS = {
    '1003': 'Leicester', '1010': 'Watford', '1031': 'Luton', '11': 'Arsenal',
    '1123': 'Norwich', '1132': 'Burnley', '1148': 'Brentford', '1237': 'Brighton',
    '148': 'Tottenham', '180': 'Southampton', '281': 'Man City', '289': 'Sunderland',
    '29': 'Everton', '31': 'Liverpool', '350': 'Sheffield United', '379': 'West Ham',
    '399': 'Leeds', '405': 'Aston Villa', '543': 'Wolves', '631': 'Chelsea',
    '677': 'Ipswich', '703': "Nott'm Forest", '762': 'Newcastle', '873': 'Crystal Palace',
    '931': 'Fulham', '984': 'West Brom', '985': 'Man United', '989': 'Bournemouth',
}


def rows(folder, name):
    with (folder / (name + '.csv')).open(encoding='utf-8-sig', newline='') as f:
        yield from csv.DictReader(f)


def results(goals):
    return [sum(m <= end and side == team for m, side in goals)
            for end in (45, 90) for team in (1, -1)]


def matches(cache, folder):
    scores = {}
    for year in range(2020, 2026):
        with (cache / f'{year}-E0.csv').open(encoding='latin1', newline='') as f:
            for r in csv.DictReader(f):
                if not r['HomeTeam']:
                    continue
                date = datetime.datetime.strptime(r['Date'], '%d/%m/%Y').date().isoformat()
                key = date, r['HomeTeam'], r['AwayTeam']
                assert key not in scores
                scores[key] = [int(r[z]) for z in ['HTHG', 'HTAG', 'FTHG', 'FTAG']]
    dates = {}
    for r in rows(folder, 'appearances'):
        if r['competition_id'] == 'GB1' and '2020-09' <= r['date'] < '2026-06':
            assert dates.setdefault(r['game_id'], r['date']) == r['date']
    assert len(dates) == len(scores) == 2280
    field = {}
    for r in rows(folder, 'club_games'):
        game = r['game_id']
        if game in dates and r['hosting'] == 'Home':
            h, a = r['club_id'], r['opponent_id']
            ref = scores.pop((dates[game], CLUBS[h], CLUBS[a]))
            assert ref[2:] == [int(r['own_goals']), int(r['opponent_goals'])]
            assert game not in field
            field[game] = (h, a, ref, [])
    assert not scores
    seen = set()
    for r in rows(folder, 'game_events'):
        if r['type'] == 'Goals' and r['game_id'] in field:
            assert r['game_event_id'] not in seen
            seen.add(r['game_event_id'])
            h, a, _, goals = field[r['game_id']]
            minute = int(r['minute'])
            assert r['club_id'] in (h, a) and 1 <= minute <= 90
            goals.append([minute, 1 if r['club_id'] == h else -1])
    assert len(seen) == 6585
    for _, _, ref, goals in field.values():
        assert results(goals) == ref
    return [sorted(g) for _, _, _, g in field.values()]


def metrics(label, games):
    # Count a fixture once per interval with a one-goal lead at the start.
    # An equaliser followed by another goal need not leave the teams level.
    def gap(g, t):
        return sum(side for m, side in g if m <= t)

    final = [gap(g, 90) for g in games]
    rate = fmean(map(len, games))
    draws = fmean(d == 0 for d in final)
    print(label, len(games), 'goals', round(rate, 4), 'draws', round(draws, 4))
    values = []
    for start in (45, 60, 75):
        group = []
        for g, end in zip(games, final, strict=True):
            lead = gap(g, start)
            if abs(lead) == 1:
                window = [side for m, side in g if start < m <= start + 15]
                group.append((window.count(lead), window.count(-lead), gap(g, start + 15) == 0, end * lead > 0))
        print(start, len(group), 'leader, chasing, tied after 15, held at FT',
              [round(fmean(col), 4) for col in zip(*group)])
        if start < 75:
            values.extend(group)
    return [draws, *(fmean(col) for col in zip(*values))]


def compare(sample, previous, observed):
    data = json.loads(sample.read_text())
    assert len(data) == 128
    if previous:
        prior = [{k: v for k, v in s.items() if k != 'events'} for s in data if s['model'] != 'revised']
        assert prior == json.loads(previous.read_text())
        print('Unchanged fixtures', sum(len(s['pairs']) for s in prior))
    paired = []
    for model in ('current', 'revised'):
        seasons = [s for s in data if s['league'] == 'Premier League' and s['model'] == model]
        assert len(seasons) == len({s['club'] for s in seasons}) == 20
        paired.append(seasons)
        for s in seasons:
            assert len(s['events']) == len(s['halves']) == 342
            for goals, row in zip(s['events'], s['halves'], strict=True):
                assert results(goals) == row
        games = [g for s in seasons for g in s['events']]
        all_scores = [p[:2] for s in seasons for p in s['pairs']]
        assert len(all_scores) == 7600
        print('All matches', model, 'goals', round(fmean(map(sum, all_scores)), 4),
              'draws', round(fmean(h == a for h, a in all_scores), 4))
        stats = metrics(model, games)
        if model == 'current':
            old = stats
    for a, b in zip(*paired, strict=True):
        for key in ('club', 'position', 'year', 'rehab', 'strengths', 'starts', 'sub', 'none'):
            assert a[key] == b[key]
        for x, y in zip(a['pairs'], b['pairs'], strict=True):
            assert x[2:] == y[2:]
        for x, y in zip(a['events'], b['events'], strict=True):
            assert [g for g in x if g[0] <= 45] == [g for g in y if g[0] <= 45]
    print('Draws, leader, chasing, tied, held', [round(m, 4) for m in stats])
    for i in (0, 2, 3):
        assert abs(stats[i] - observed[i]) < abs(old[i] - observed[i]), (i, old, stats, observed)
    return paired[0]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache', type=Path, required=True)
    p.add_argument('--events', type=Path, required=True)
    p.add_argument('--openings', type=Path, nargs=2, required=True)
    p.add_argument('--previous', type=Path, nargs=2)
    args = p.parse_args()
    observed = metrics('Observed', matches(args.cache, args.events))
    print('Draws, leader, chasing, tied, held', [round(m, 4) for m in observed])
    samples = [compare(f, args.previous[i] if args.previous else None, observed) for i, f in enumerate(args.openings)]
    assert samples[0] != samples[1]


if __name__ == '__main__':
    main()
