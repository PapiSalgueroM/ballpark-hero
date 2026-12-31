"""Check the 2022/23 Ligue 1 schedule and the World Cup break.

Supply the four local sources listed in docs/FRENCH-SEASONS.md.
Use --clock for the compact production draw. Neither output contains scores.
"""
from collections import Counter, defaultdict
import ast
import csv
from itertools import permutations
import json
from pathlib import Path
import re
import sys

from french2020 import archive, match_date, plain, team


def name(s):
    return 'AC Ajaccio' if s == 'Ajaccio' else team(s)


def audit(rss, results, report, replay):
    code = Path('src/data/ligue1Seasons.ts').read_text()
    order = ast.literal_eval(re.search(r'^  2022: (\[.+\]),', code, re.M)[1])
    table = json.loads(Path('src/test/fixtures/frenchTransition.json').read_text())['2022-1']
    assert [t[0] for t in table] == order
    assert order[-4:] == ['Auxerre', 'AC Ajaccio', 'Troyes', 'Angers']
    source = {(name(h), name(a)): row for (h, a), row in archive(rss, 2022).items()}
    assert source.keys() == set(permutations(order, 2))
    checks = {}
    for number, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", report.read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        key = name(home), name(away)
        assert key not in checks
        checks[key] = match_date(stamp), int(number), *map(int, score.split())
    assert checks.keys() == source.keys()
    # RSSSF prints this game under its original weekend. BDFutbol,
    # Football-Data and ESPN record the actual match after round six.
    key = ('Lorient', 'Lyon')
    event, = [e for e in json.loads(replay.read_text())['events'] if e['id'] == '639626']
    assert event['date'][:10] == '2022-09-07'
    sides = event['competitions'][0]['competitors']
    assert {s['homeAway']: (s['team']['displayName'], s['score']) for s in sides} == {
        'home': ('Lorient', '3'), 'away': ('Lyon', '1')}
    assert source[key] == (match_date('14/08/2022'), 2, 3, 1)
    source[key] = match_date('07/09/2022'), 2, 3, 1
    seen = defaultdict(set)
    calendar = []
    with results.open(encoding='latin1') as f:
        for row in csv.DictReader(f):
            key = name(row['HomeTeam']), name(row['AwayTeam'])
            played, number, h, a = source.pop(key)
            assert checks[key] == (played, number, h, a), (key, checks[key], played, number, h, a)
            assert (match_date(row['Date']), int(row['FTHG']), int(row['FTAG'])) == (played, h, a)
            assert table[order.index(key[0])][2][order.index(key[1])] == [h, a]
            for club in key:
                assert played not in seen[club]
                seen[club].add(played)
            calendar.append((played.isoformat(), number, *key))
    assert not source and all(len(days) == 38 for days in seen.values())
    assert Counter(r for _, r, *_ in calendar) == Counter({i: 10 for i in range(1, 39)})
    calendar.sort()
    assert calendar[0][0] == '2022-08-05' and calendar[-1][0] == '2023-06-03'
    assert calendar[149][:2] == ('2022-11-13', 15) and calendar[150][:2] == ('2022-12-28', 16)
    for club in order:
        expected = list(range(1, 39))
        if club in ('Lorient', 'Lyon'):
            expected.insert(5, expected.pop(1))
        assert [r for _, r, h, a in calendar if club in (h, a)] == expected, club
    print('380 dates, scores and pairings. Lorient vs Lyon was round 2 on 7 September after round 6. World Cup break after 13 November through 27 December.', file=sys.stderr)
    return calendar


def clock(fixtures):
    clubs = sorted({home for _, _, home, _ in fixtures})
    slots = {name: chr(97 + i) for i, name in enumerate(clubs)}
    rounds = []
    for number in range(1, 39):
        games = [(day, h, a) for day, r, h, a in fixtures if r == number]
        rounds.append(' '.join(day[5:7] + day[8:] + slots[h] + slots[a] for day, h, a in games))
    # Both cup finalists played round 33 in midweek. They kept their
    # round order, unlike the September game from round two.
    delayed = ['2022-09-07', '2023-05-02', '2023-05-03']
    assert [g for g in fixtures if g[0] in delayed] == [
        ('2022-09-07', 2, 'Lorient', 'Lyon'),
        ('2023-05-02', 33, 'Toulouse', 'Lens'),
        ('2023-05-03', 33, 'Brest', 'Nantes'),
    ]
    return {2022: dict(clubs=clubs, rounds=rounds, rescheduled=delayed)}


if __name__ == '__main__':
    compact = sys.argv[-1] == '--clock'
    rows = audit(*map(Path, sys.argv[1:-1] if compact else sys.argv[1:]))
    print(json.dumps(clock(rows) if compact else rows, ensure_ascii=False, indent=2 if compact else None))
