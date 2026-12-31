"""Reconcile the 2024/25 Ligue 1 calendar. Use the local files from FRENCH-SEASONS.md.

The default output contains only dates, round numbers and clubs. The optional
--results output is a separate matrix for table replays in tests. Use --clock for the game.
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
from frenchTransition import audit as check_totals


def check(folder):
    audited = check_totals(folder, 2024, 1)
    table = audited['table']
    order = list(table)
    code = Path('src/data/ligue1Seasons.ts').read_text()
    assert order == ast.literal_eval(re.search(r'^  2024: (\[.+\]),', code, re.M)[1])
    assert order[-4:] == ['Le Havre', 'Reims', 'Saint-Étienne', 'Montpellier']
    assert all(stats[7] == 0 for stats in table.values())
    text = (folder / '2025.html').read_text(encoding='latin1').split('\nRound 1\n', 1)[1].split('Final Table:', 1)[0]
    assert text.count('abandoned at 0-2') == 1 and text.count('crowd trouble; result stood') == 1
    number = 1
    games = {}
    for line in text.splitlines():
        if line.startswith('Round '):
            number = int(line.split()[1])
        when = re.search(r'\[([A-Z][a-z]+) (\d+)\]', line)
        if when:
            month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split().index(when[1]) + 1
            stamp = date(2024 if month >= 8 else 2025, month, int(when[2]))
        score = re.match(r'^([A-Za-z -]+?)\s+(\d+)-(\d+)\s+([A-Za-z-]+(?: [A-Za-z-]+)?)', line)
        if not score:
            continue
        home, x, y, away = score.groups()
        pair = team(home.strip()), team(away.strip())
        assert pair not in games and audited['scores']['|'.join(pair)] == [int(x), int(y)], pair
        games[pair] = stamp, number, int(x), int(y)
    assert games.keys() == set(permutations(order, 2))
    # RSSSF lists two consecutive 26 October headings. Football-Data,
    # BDFutbol and the timestamp on the match report all agree on Friday.
    assert games['Rennes', 'Le Havre'] == (date(2024, 10, 26), 9, 1, 0)
    [friday] = [e for e in json.loads((folder / 'oct25.json').read_text())['events'] if e['id'] == '706498']
    assert friday['date'] == '2024-10-25T18:45Z'
    assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in friday['competitions'][0]['competitors']} == {
        'home': ('Stade Rennais', '1'), 'away': ('Le Havre AC', '0')}
    games['Rennes', 'Le Havre'] = date.fromisoformat(friday['date'][:10]), 9, 1, 0
    assert games['Montpellier', 'Saint-Étienne'] == (date(2025, 3, 16), 26, 0, 2)
    report = json.loads((folder / 'event-706656.json').read_text())
    match = report['header']['competitions'][0]
    assert match['date'] == '2025-03-16T16:15Z'
    assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in match['competitors']} == {
        'home': ('Montpellier', '0'), 'away': ('Saint-Étienne', '2')}
    assert report['commentary'][-1]['text'] == 'Match abandoned due to crowd, Montpellier 0, Saint-Etienne 2.'
    bdf = {}
    for n, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", (folder / 'bdf.html').read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        d, h, result, a = [plain(col) for col in row.split('</td>')[:4]]
        pair = team(h), team(a)
        assert pair not in bdf
        bdf[pair] = match_date(d), int(n), *map(int, result.split())
        assert games[pair] == bdf[pair], (pair, games[pair], bdf[pair])
    assert games == bdf
    dates = defaultdict(set)
    calendar = []
    with (folder / '2425-F1.csv').open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            pair = team(row['HomeTeam']), team(row['AwayTeam'])
            day, n, *_ = games.pop(pair)
            assert day == match_date(row['Date'])
            for club in pair:
                assert day not in dates[club]
                dates[club].add(day)
            calendar.append((day.isoformat(), n, *pair))
    calendar.sort()
    assert not games and len(calendar) == 306 and all(len(days) == 34 for days in dates.values())
    assert Counter(g[1] for g in calendar) == Counter({n: 9 for n in range(1, 35)})
    assert calendar[0][0] == '2024-08-16' and calendar[-1][0] == '2025-05-17'
    # A round split across two windows can have an early fixture or a late one.
    # Compare each date with the middle of the nine match dates in that round.
    middle = {n: sorted(d for d, r, *_ in calendar if r == n)[4] for n in range(1, 35)}
    split = [g for g in calendar if abs((date.fromisoformat(g[0]) - date.fromisoformat(middle[g[1]])).days) > 3]
    assert split == [('2024-12-18', 16, 'Monaco', 'PSG'), ('2025-04-22', 29, 'Nantes', 'PSG')], split
    assert [g[1] for g in calendar if 'PSG' in g][28:30] == [30, 29]
    print('306 games. Monaco vs PSG early, Nantes vs PSG late. Montpellier 0-2 Saint-Étienne counted once. 18 club records matched.', file=sys.stderr)
    matrix = [[club, table[club], [audited['scores'].get(club + '|' + other) for other in order]] for club in order]
    return calendar, matrix


if __name__ == '__main__':
    assert len(sys.argv) == 2 or sys.argv[2:] in (['--results'], ['--clock'])
    schedule, scores = check(Path(sys.argv[1]))
    if sys.argv[-1] == '--clock':
        print(json.dumps(clock(schedule, 2024), ensure_ascii=False, indent=2))
    else:
        print(json.dumps(scores if len(sys.argv) == 3 else schedule, ensure_ascii=False))
