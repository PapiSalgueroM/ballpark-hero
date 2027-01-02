"""Cross-check German Champions League entries against the previous table.

Run from the repository root with --fetch, or --source for offline copies.
The saved output is a test fixture. Only a simulation decides a career tie.
"""
import argparse
from datetime import date
import gzip
from html import unescape
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupOpeningDates import club

ALIASES = {
    'FC Basel': 'Basel', 'SV Werder Bremen': 'Werder Bremen', 'CA Osasuna (Pamplona)': 'Osasuna',
    'CA Osasuna': 'Osasuna', 'Atletico Madrid': 'Atlético Madrid', 'FC Timisoara': 'Timișoara',
    'Sampdoria UC (Genova)': 'Sampdoria', 'Sampdoria Genua': 'Sampdoria', 'Dynamo Kiew': 'Dynamo Kyiv',
    'PAOK (Thessaloniki)': 'PAOK', 'FC København': 'Copenhagen', 'FC Kopenhagen': 'Copenhagen',
    'Lazio (Roma)': 'Lazio', 'Lazio Rom': 'Lazio', 'BSC Young Boys (Bern)': 'Young Boys',
    'BSC Young Boys': 'Young Boys', 'TSG 1899 Hoffenheim': 'Hoffenheim', 'FC Liverpool': 'Liverpool',
}


def team(name):
    name = club(name)
    return ALIASES.get(name, name)


def archived_groups():
    # The two existing score fixtures publish one JSON array per group.
    groups = {}
    for path in ('src/test/fixtures/soccerEuropeanGroups2010to2014.ts', 'scripts/qa/soccerEuropeanGroupScores.mjs'):
        for line in Path(path).read_text().splitlines():
            if not re.match(r'^\s*\[20\d\d,', line):
                continue
            year, letter, rows = json.loads(line.strip().rstrip(','))
            field = groups.setdefault(year, {})
            if letter in field or len(rows) != 4:
                raise ValueError((year, letter, 'duplicate or short group'))
            field[letter] = [team(r[0]) for r in rows]
    if set(groups) != set(range(2005, 2024)):
        raise ValueError('Incomplete archive')
    for year, rows in groups.items():
        names = {name for group in rows.values() for name in group}
        if set(rows) != set('ABCDEFGH') or len(names) != 32:
            raise ValueError((year, 'incomplete groups'))
        yield year, names


def rsssf(source, entrant):
    # Both scores are written from the first team's perspective.
    text = unescape(re.sub('<[^>]+>', ' ', source.decode('latin-1')))
    for line in text.splitlines():
        m = re.match(r'^(.+?) ([A-Z][a-z]{2}) (.+?) ([A-Z][a-z]{2}) (\d+)-(\d+) (\d+)-(\d+) ', ' '.join(line.split()))
        if m and 'Ger' in (m[2], m[4]) and team(m[1] if m[2] == 'Ger' else m[3]) == entrant:
            return [(team(m[1]), team(m[3]), int(m[5]), int(m[6])),
                    (team(m[3]), team(m[1]), int(m[8]), int(m[7]))]
    raise ValueError(('missing RSSSF tie', entrant))


def qualifying(year, entrant, read):
    season = f'{year}-{str(year + 1)[-2:]}'
    stage = 3 if year < 2009 else 4
    root = 'https://www.kicker.de/champions-league-qualifikation/spieltag'
    text = read(f'qual-{year}-{stage}', f'{root}/{season}/{stage}').decode()
    schedule, start = [], 0
    for script in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
        if '"SportsEvent"' not in script[1]:
            continue
        row = json.loads(script[1])
        home, away = (team(row[key]['name']) for key in ('homeTeam', 'awayTeam'))
        when = date.fromisoformat(row['startDate'][:10])
        cell, start = text[start:script.start()], script.end()
        if when.year != year or row['@type'] != 'SportsEvent':
            raise ValueError((year, 'wrong fixture page'))
        if entrant in (home, away):
            scores = re.findall(r'__scoreHolder__score">(\d+)</div>', cell)
            if len(scores) < 2 or cell.count('scoreBoard__scoreHolder "') != 1:
                raise ValueError((year, 'ambiguous score'))
            schedule.append((when.isoformat(), home, away, int(scores[0]), int(scores[1])))
    schedule.sort()
    url = f'https://www.rsssf.org/ec/ec{season.replace("-", "")}.html'
    legs = rsssf(read(f'rsssf-{year}', url), entrant)
    if [game[1:] for game in schedule] != legs or schedule[0][0] >= schedule[1][0]:
        raise ValueError((year, 'leg mismatch', schedule, legs))
    (_, a, b, x, y), (_, _, _, u, v) = schedule
    # When level, first team's away goals are v, second team's are y.
    if (x + v, v) == (y + u, y):
        raise ValueError((year, 'cannot establish winner'))
    winner = a if (x + v, v) > (y + u, y) else b
    return {'club': entrant, 'legs': schedule, 'winner': winner}


def check(read):
    seasons = json.loads(Path('scripts/data/leagueSeasons/bundesliga.json').read_text())['seasons']
    tables = {s['startYear']: {r['pos']: r.get('canon') for r in s['clubs']}
              for s in seasons if 2004 <= s['startYear'] <= 2025}
    groups = dict(archived_groups())
    recent = json.loads(Path('src/data/germanChampionsLeagueEntries.json').read_text())
    if set(recent) != {str(year) for year in range(2022, 2026)}:
        raise ValueError('Incomplete 2022 to 2025 entrant lists')
    for year in range(2005, 2026):
        places = 3 if year <= 2011 else 5 if year == 2024 else 4
        prior = [tables[year - 1][pos] for pos in range(1, places + 1)]
        if None in prior or len(set(prior)) != places:
            raise ValueError((year, 'incomplete league ledger'))
        path = qualifying(year, prior.pop(), read) if year < 2018 else None
        if year == 2022:
            prior.append('Frankfurt')  # Europa League winner
        expected = set(prior)
        if path and path['club'] == path['winner']:
            expected.add(path['club'])
        if year in groups and groups[year] & set(tables[year].values()) != expected:
            raise ValueError((year, 'group archive differs', expected, groups[year] & set(tables[year].values())))
        if year >= 2022 and recent[str(year)] != sorted(expected):
            raise ValueError((year, 'entry list differs from domestic ledger'))
        yield {'year': year, 'direct': prior, **({'qualifying': path} if path else {})}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / (key + '.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    rows = [json.dumps(row, ensure_ascii=False) for row in check(source)]
    print('[\n  ' + ',\n  '.join(rows) + '\n]')
