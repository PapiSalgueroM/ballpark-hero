"""Check 2021/22 before enabling dated play. See docs/FRENCH-SEASONS.md.

Inputs are RSSSF, Football-Data, BDFutbol and the two LFP rulings in date order.
Only the completed replay counts toward the table. Report abandoned games
separately. The live game never reads the archived scores.
"""
import ast
import csv
import html
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from itertools import permutations
from pathlib import Path

from french2020 import match_date, plain, team


def archive(path):
    text = path.read_text(encoding='latin1')
    header, rounds = text.split('\nRound 1\n', 1)
    assert 'Nice 1 point deducted for incidents round 3' in header
    assert 'Lyon 1 point deducted for incidents round 14' in header
    final = re.findall(r'^\s*\d+\..+?\s+38\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)-(\d+)\s+(\d+)', header, re.M)
    assert len(final) == 20
    games = {}
    stopped = {}
    replayed = {}
    number = 1
    for line in rounds.split('Final Table:', 1)[0].splitlines():
        day = re.search(r'\[([A-Z][a-z]+) (\d+)\]', line)
        if day:
            month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split().index(day[1]) + 1
            played = date(2021 if month >= 8 else 2022, month, int(day[2]))
        if line.startswith('Round '):
            number = int(line.split()[1])
        if ' abd ' in line:
            home, _, away = line.split()[:3]
            assert (home, away) not in stopped
            stopped[home, away] = number, played.isoformat()
            continue
        m = re.fullmatch(r'(\S+)\s+(\d+)-(\d+)\s+(\S+)(\s+\[replay\])?', line.strip())
        if m:
            pair = team(m[1]), team(m[4])
            assert pair not in games, pair
            if m[5]:
                assert pair in stopped and stopped[pair][0] == number, pair
                replayed[pair] = played.isoformat()
            games[pair] = played, number, int(m[2]), int(m[3])
    assert len(games) == 380
    assert stopped == {('Nice', 'Marseille'): (3, '2021-08-22'), ('Lyon', 'Marseille'): (14, '2021-11-21')}
    assert replayed == {('Nice', 'Marseille'): '2021-10-27', ('Lyon', 'Marseille'): '2022-02-01'}
    return games, [list(map(int, row)) for row in final]


def audit(rss, results, report, nice, lyon, scores=False):
    def decision(path):
        return ' '.join(html.unescape(re.sub('<[^>]*>', ' ', path.read_text())).split())

    september = decision(nice)
    december = decision(lyon)
    assert '8 SEPTEMBRE 2021' in september and '8 DÉCEMBRE 2021' in december
    assert 'Deux points de pénalité à l’OGC Nice dont un point avec sursis.' in september
    assert 'Le match OGC Nice – Olympique de Marseille est donné à rejouer.' in september
    assert 'Un point de pénalité à l’Olympique Lyonnais.' in december
    assert 'Olympique Lyonnais – Olympique de Marseille est donné à rejouer à huis clos total au Groupama Stadium.' in december
    games, final = archive(rss)
    checks = {}
    for number, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", report.read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        pair = team(home), team(away)
        assert pair not in checks
        checks[pair] = match_date(stamp), int(number), *map(int, score.split())
    assert checks.keys() == games.keys()
    code = Path('src/data/ligue1Seasons.ts').read_text()
    order = ast.literal_eval(re.search(r'^  2021: (\[.+\]),', code, re.M)[1])
    assert set(permutations(order, 2)) == checks.keys()
    days = defaultdict(set)
    standings = {club: [0] * 6 for club in order}
    fixtures = []
    with results.open(encoding='latin1') as src:
        for row in csv.DictReader(src):
            pair = team(row['HomeTeam']), team(row['AwayTeam'])
            assert pair in games, pair
            original, number, home, away = games.pop(pair)
            played = match_date(row['Date'])
            assert (home, away) == (int(row['FTHG']), int(row['FTAG'])), pair
            assert checks[pair] == (played, number, home, away), (pair, checks[pair], played)
            assert original == played, (pair, original, played)
            for club, gf, ga in [(pair[0], home, away), (pair[1], away, home)]:
                assert played not in days[club], (club, played)
                days[club].add(played)
                record = standings[club]
                record[0 if gf > ga else 1 if gf == ga else 2] += 1
                record[3] += gf
                record[4] += ga
                record[5] += 3 if gf > ga else int(gf == ga)
            game = (played.isoformat(), number, *pair)
            fixtures.append((*game, home, away) if scores else game)
    assert not games and all(len(dates) == 38 for dates in days.values())
    assert Counter(r for _, r, *_ in fixtures) == Counter({i: 10 for i in range(1, 39)})
    for n in range(1, 39):
        assert sorted(name for _, r, h, a, *_ in fixtures if r == n for name in (h, a)) == sorted(order)
    for club in ('Nice', 'Lyon'):
        standings[club][5] -= 1
    assert sorted(order, key=lambda c: (-standings[c][5], standings[c][4] - standings[c][3])) == order
    for club, row in zip(order, final):
        assert standings[club] == row, (club, standings[club], row)
    print('380 completed fixtures. Both abandoned games excluded. Nice 66 and Lyon 61 after deductions. All 20 table rows match.', file=sys.stderr)
    return sorted(fixtures)


def clock(fixtures):
    clubs = sorted({club for _, _, home, away in fixtures for club in (home, away)})
    slots = {club: chr(97 + i) for i, club in enumerate(clubs)}
    rounds = []
    delayed = []
    for number in range(1, 39):
        games = [(day, h, a) for day, r, h, a in fixtures if r == number]
        rounds.append(' '.join(day[5:7] + day[8:] + slots[h] + slots[a] for day, h, a in games))
        for day, h, a in games:
            if (date.fromisoformat(day) - date.fromisoformat(games[0][0])).days > 2:
                delayed.append((day, h, a))
    assert len(delayed) == 8
    days = sorted({day for day, _, _ in delayed})
    assert days == ['2021-10-27', '2022-01-19', '2022-01-26', '2022-02-01', '2022-05-11']
    assert all((d, h, a) in delayed for d, _, h, a in fixtures if d in days)
    return {2021: dict(clubs=clubs, rounds=rounds, rescheduled=days)}


if __name__ == '__main__':
    emit = sys.argv[-1] == '--clock'
    replay = sys.argv[-1] == '--results'
    rows = audit(*map(Path, sys.argv[1:-1] if emit or replay else sys.argv[1:]), scores=replay)
    if replay:
        print('[\n  ' + ',\n  '.join(json.dumps(game, ensure_ascii=False) for game in rows) + '\n]')
    else:
        print(json.dumps(clock(rows) if emit else rows, ensure_ascii=False, indent=2 if emit else None))
