"""Read 2025/26 French season sources locally. See docs/FRENCH-SEASONS.md.

Default output is the scoreless schedule. Use --clock for the game and --results only for table tests.
"""
import ast
from collections import Counter, defaultdict
import csv
from datetime import date
from itertools import permutations
import json
from pathlib import Path
import re
import sys

from french2020 import match_date, plain, team
from french2023 import clock
from frenchTransition import NAMES, audit


def check(folder):
    audited = audit(folder, 2025, 1)
    table = audited['table']
    order = list(table)
    code = Path('src/data/ligue1Seasons.ts').read_text()
    assert order == ast.literal_eval(re.search(r'^  2025: (\[.+\]),', code, re.M)[1])
    assert order[-3:] == ['Nice', 'Nantes', 'Metz']
    assert all(row[7] == 0 for row in table.values())

    # Paris FC joined PSG in the top flight. A short name in this
    # particular source means Paris FC, never the defending champions.
    def bdf_club(name):
        return 'Paris FC' if name == 'Paris' else team(name)

    games = {}
    rows = (folder / 'bdf.html').read_text()
    for n, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", rows, re.S):
        if 'p.php?id=' not in row:
            continue
        d, h, score, a = [plain(col) for col in row.split('</td>')[:4]]
        pair = bdf_club(h), bdf_club(a)
        assert pair not in games
        goals = list(map(int, score.split()))
        assert goals == audited['scores']['|'.join(pair)]
        games[pair] = match_date(d).isoformat(), int(n), goals
    assert games.keys() == set(permutations(order, 2))

    names = {**NAMES, 'Stade Rennais FC 1901': 'Rennes', 'Stade Brestois 29': 'Brest',
             'AS Monaco FC': 'Monaco', 'Racing Club de Lens': 'Lens', 'Paris Saint-Germain FC': 'PSG'}
    seen = set()
    for match in json.loads((folder / 'stats').read_text())['matches']:
        pair = names[match['team1']], names[match['team2']]
        assert pair not in seen
        seen.add(pair)
        day, number, goals = games[pair]
        assert (match['date'], match['round']) == (day, f'Matchday {number}')
        if pair == ('Nantes', 'Toulouse'):
            assert match['status'] == 'canceled' and 'score' not in match
        else:
            result = match['score']
            assert (result['ft'] if isinstance(result, dict) else result) == goals
    assert seen == games.keys()

    # The score at abandonment is the only one compatible with both
    # published records. Do not invent an administrative win or a replay.
    assert games['Nantes', 'Toulouse'] == ('2026-05-17', 34, [0, 0])
    report = json.loads((folder / 'event-746714.json').read_text())
    game = report['header']['competitions'][0]
    assert game['date'] == '2026-05-17T19:00Z' and game['status']['type']['name'] == 'STATUS_ABANDONED'
    assert report['commentary'][-1]['text'] == 'Match abandoned due to crowd, Nantes 0, Toulouse 0.'
    assert table['Nantes'] == [34, 5, 9, 20, 29, 52, 24, 0]
    assert table['Toulouse'] == [34, 12, 9, 13, 47, 46, 45, 0]

    played = defaultdict(set)
    schedule = []
    with (folder / '2526-F1.csv').open(encoding='utf-8-sig') as file:
        for row in csv.DictReader(file):
            pair = team(row['HomeTeam']), team(row['AwayTeam'])
            day, number, _ = games.pop(pair)
            assert match_date(row['Date']).isoformat() == day
            for club in pair:
                assert day not in played[club]
                played[club].add(day)
            schedule.append((day, number, *pair))
    schedule.sort()
    assert not games and all(len(days) == 34 for days in played.values())
    assert Counter(g[1] for g in schedule) == Counter({n: 9 for n in range(1, 35)})
    assert schedule[0][0] == '2025-08-15' and schedule[-1][0] == '2026-05-17'
    middle = {n: sorted(d for d, r, *_ in schedule if r == n)[4] for n in range(1, 35)}
    delayed = [g for g in schedule if abs((date.fromisoformat(g[0]) - date.fromisoformat(middle[g[1]])).days) > 3]
    assert delayed == [('2026-04-22', 26, 'PSG', 'Nantes'), ('2026-05-13', 29, 'Brest', 'Strasbourg'),
                       ('2026-05-13', 29, 'Lens', 'PSG')]
    print('306 fixtures, all 18 table rows, three late games. Nantes 0-0 Toulouse counted once.', file=sys.stderr)
    scores = [[club, table[club], [audited['scores'].get(club + '|' + other) for other in order]] for club in order]
    return schedule, scores


if __name__ == '__main__':
    assert len(sys.argv) == 2 or sys.argv[2:] in (['--results'], ['--clock'])
    calendar, matrix = check(Path(sys.argv[1]))
    if sys.argv[-1] == '--clock':
        print(json.dumps(clock(calendar, 2025), ensure_ascii=False, indent=2))
    else:
        print(json.dumps(matrix if len(sys.argv) == 3 else calendar, ensure_ascii=False))
