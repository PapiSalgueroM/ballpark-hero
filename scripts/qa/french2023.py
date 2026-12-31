"""Check the 2023/24 Ligue 1 schedule against four sources and the LFP decision.

Use the local copies in docs/FRENCH-SEASONS.md. Write only dates, round
numbers and names. Add --clock for the compact in-game draw. The score fixture stays in the test directory.
"""
from collections import Counter, defaultdict
from datetime import date
from itertools import permutations
from pathlib import Path
import ast
import csv
import json
import re
import sys

from coupe2020 import content
from french2020 import match_date, plain, team


def schedule(rss):
    text = rss.read_text(encoding='latin1').split('\nRound 1\n', 1)[1].split('Final Table:', 1)[0]
    assert text.count('abandoned at 4-2') == 1 and text.count('replay behind closed doors') == 1
    games = {}
    number = 1
    for line in text.splitlines():
        if line.startswith('Round '):
            number = int(line.split()[1])
        when = re.search(r'\[([A-Z][a-z]+) (\d+)\]', line)
        if when:
            month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split().index(when[1]) + 1
            stamp = date(2023 if month >= 8 else 2024, month, int(when[2]))
        if 'abandoned at 4-2' in line:
            assert line.split()[:3] == ['Montpellier', 'abd', 'Clermont']
            assert (number, stamp) == (8, date(2023, 10, 8))
        result = re.fullmatch(r'([A-Za-z -]+?)\s+(\d+)-(\d+)\s+([A-Za-z -]+?)(?:\s+\[replay behind closed doors\])?', line.strip())
        if result:
            home, x, y, away = result.groups()
            pair = team(home.strip()), team(away.strip())
            assert pair not in games
            games[pair] = stamp, number, int(x), int(y)
    assert games['Montpellier', 'Clermont'] == (date(2023, 11, 29), 8, 1, 1)
    return games


def audit(rss, results, report, decision, september):
    ruling = content(decision)
    assert '25 octobre 2023' in ruling
    assert 'Montpellier Hérault SC – Clermont Foot 63 est donné à rejouer à huis clos' in ruling
    penalty = 'Retrait de deux points, dont un avec sursis, au classement sportif pour le Montpellier Hérault SC'
    assert 'La sanction prend effet immédiatement.' in ruling.split(penalty, 1)[1][:220]
    code = Path('src/data/ligue1Seasons.ts').read_text()
    order = ast.literal_eval(re.search(r'^  2023: (\[.+\]),', code, re.M)[1])
    table = json.loads(Path('src/test/fixtures/frenchTransition.json').read_text())['2023-1']
    assert len(order) == 18 and order == [t[0] for t in table]
    assert order[-3:] == ['Metz', 'Lorient', 'Clermont']
    assert [(n, v[-2:]) for n, v, _ in table if v[-1]] == [('Montpellier', [41, -1])]
    games = schedule(rss)
    assert games.keys() == set(permutations(order, 2))
    # BDFutbol lists Lens vs Metz a day later. RSSSF, Football-Data
    # and the kickoff timestamp on ESPN agree on the Saturday.
    event, = [e for e in json.loads(september.read_text())['events'] if e['id'] == '677257']
    assert event['date'] == '2023-09-16T19:00Z'
    assert {(s['homeAway'], s['team']['displayName'], s['score'])
            for s in event['competitions'][0]['competitors']} == {('home', 'Lens', '0'), ('away', 'Metz', '1')}
    assert games['Lens', 'Metz'] == (date(2023, 9, 16), 5, 0, 1)
    checked = set()
    for number, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", report.read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        pair = team(home), team(away)
        assert pair not in checked
        checked.add(pair)
        bdf = match_date(stamp), int(number), *map(int, score.split())
        if pair == ('Lens', 'Metz'):
            assert bdf == (date(2023, 9, 17), 5, 0, 1)
        else:
            assert games[pair] == bdf, (pair, games[pair], bdf)
    assert checked == games.keys()
    played = defaultdict(set)
    calendar = []
    with results.open(encoding='latin1') as f:
        for row in csv.DictReader(f):
            pair = team(row['HomeTeam']), team(row['AwayTeam'])
            stamp, number, x, y = games.pop(pair)
            assert (match_date(row['Date']), int(row['FTHG']), int(row['FTAG'])) == (stamp, x, y), pair
            assert table[order.index(pair[0])][2][order.index(pair[1])] == [x, y]
            for club in pair:
                assert stamp not in played[club]
                played[club].add(stamp)
            calendar.append((stamp.isoformat(), number, *pair))
    assert not games and len(calendar) == 306 and all(len(days) == 34 for days in played.values())
    assert Counter(r for _, r, *_ in calendar) == Counter({i: 9 for i in range(1, 35)})
    calendar.sort()
    assert calendar[0][0] == '2023-08-11' and calendar[-1][0] == '2024-05-19'
    delayed = [g for g in calendar if any(previous[1] > g[1] for previous in calendar if previous[0] < g[0])]
    assert delayed == [
        ('2023-11-29', 8, 'Montpellier', 'Clermont'), ('2023-12-06', 10, 'Marseille', 'Lyon'),
        ('2023-12-07', 12, 'Brest', 'Strasbourg'), ('2024-04-24', 29, 'Lorient', 'PSG'),
        ('2024-04-24', 29, 'Marseille', 'Nice'), ('2024-04-24', 29, 'Monaco', 'Lille'),
        ('2024-05-15', 32, 'Nice', 'PSG'), ('2024-05-15', 32, 'Reims', 'Marseille'),
    ], delayed
    print('306 matches, 18 clubs, 8 delayed games. Lens vs Metz on 16 September. Montpellier lost one point on 25 October. '
          'Only the replay on 29 November counts.', file=sys.stderr)
    return calendar


def clock(fixtures, year=2023):
    assert year in (2023, 2024, 2025)
    clubs = sorted({home for _, _, home, _ in fixtures})
    slots = {name: chr(97 + i) for i, name in enumerate(clubs)}
    rounds = [
        ' '.join(day[5:7] + day[8:] + slots[h] + slots[a] for day, r, h, a in fixtures if r == number)
        for number in range(1, 35)
    ]
    if year == 2025:
        dates = ['2026-04-22', '2026-05-13']
        assert [row[1:] for row in fixtures if row[0] in dates] == [
            (26, 'PSG', 'Nantes'), (29, 'Brest', 'Strasbourg'), (29, 'Lens', 'PSG')]
        return {year: dict(clubs=clubs, rounds=rounds, rescheduled=dates)}
    if year == 2024:
        dates = ['2024-12-18', '2025-04-22']
        assert [row[1:] for row in fixtures if row[0] in dates] == [(16, 'Monaco', 'PSG'), (29, 'Nantes', 'PSG')]
        return {year: dict(clubs=clubs, rounds=rounds, rescheduled=dates)}
    dates = sorted({day for day, number, *_ in fixtures
                    if any(d < day and n > number for d, n, *_ in fixtures)})
    assert sum(day in dates for day, *_ in fixtures) == 8
    return {2023: dict(clubs=clubs, rounds=rounds, rescheduled=dates)}


if __name__ == '__main__':
    compact = sys.argv[-1] == '--clock'
    rows = audit(*map(Path, sys.argv[1:-1] if compact else sys.argv[1:]))
    print(json.dumps(clock(rows) if compact else rows, ensure_ascii=False, indent=2 if compact else None))
