"""Recheck the German cup after its opening round in 2018-19 to 2021-22.

The league calendar counts a club's games in date order, even where the
printed round numbers run backwards. Use --fetch or --source DIR with
cup-rsssf, dfb2 to dfb6, kicker6-2019 and kicker2-2020 (KEY-YEAR.gz).
"""
import argparse
from collections import Counter
from datetime import date
import gzip
import json
from pathlib import Path
import re
import subprocess

from germanCupWindows2008 import STAGES, club, dfb, domestic_pair, independent


SPELLINGS = {
    'Chemie Leipzig': 'BSG Chemie Leipzig', 'Rödinghausen': 'SV Rödinghausen',
    'SSV Ulm 1846': 'Ulm', 'SSV Ulm 1846 Fußball': 'Ulm',
    'Weiche Flensburg 08': 'SC Weiche Flensburg 08', 'Verl': 'SC Verl',
    'Babelsberg 03': 'SV Babelsberg 03', 'Waldhof Mannheim': 'SV Waldhof Mannheim',
}


def cross_check(year, index, games, read):
    # Some second round fixtures crossed the new year. Parse the match
    # date on each event instead of assuming one year for the whole page.
    edition = f'{year}-{str(year + 1)[2:]}'
    url = f'https://www.kicker.de/dfb-pokal/spieltag/{edition}/{index}'
    body = read(f'kicker{index}', url).decode()
    other = []
    for text in re.findall(r'<script type="application/ld\+json">(.*?)</script>', body, re.S):
        if '"SportsEvent"' not in text:
            continue
        event = json.loads(text)
        if event['@type'] != 'SportsEvent':
            raise ValueError(('Unexpected event type', year, index))
        home, away = domestic_pair(*(club(event[t]['name']) for t in ('homeTeam', 'awayTeam')))
        other.append((event['startDate'][:10], SPELLINGS.get(home, home), SPELLINGS.get(away, away)))
    if sorted(other) != games:
        raise ValueError(('Check the whole round against Kicker', year, index))


def secondary(year, raw):
    if year == 2019:
        # One paragraph between the last quarter-final and the two semis.
        raw = re.sub(rb'NB: 1\.FC Saarbr[^[]+?undergoing renovation', b'', raw)
    if year == 2020:
        raw = raw.replace(b'Final [May 13, Olympiastadion, Berlin]', b'Final [May 13, Berlin]')
    games = [(day, SPELLINGS.get(h, h), SPELLINGS.get(a, a)) for day, h, a in independent(year, raw)]
    # Accept only these two specific disagreements. The DFB and Kicker
    # must agree on the entire round, including the rest of the dates.
    if year == 2019:
        i = games.index(('2020-07-04', 'Bayern Munich', 'Leverkusen'))
        games[i] = ('2020-07-04', 'Leverkusen', 'Bayern Munich')
    if year == 2020:
        i = games.index(('2020-12-22', 'Rot-Weiss Essen', 'Fortuna Düsseldorf'))
        games[i] = ('2020-12-23', 'Rot-Weiss Essen', 'Fortuna Düsseldorf')
    return sorted(games)


def check(year, read):
    field = json.loads(Path('src/data/bundesligaFixtures2018.json').read_text())[str(year)]
    league = [(day, field['clubs'][a], field['clubs'][b]) for r in field['rounds'] for day, a, b in r]
    if len(league) != 306 or len(set(league)) != 306:
        raise ValueError('Incomplete league')
    edition = '2018-2019' if year == 2018 else f'{year}-{str(year + 1)[2:]}'
    records = []
    actual = []
    for index, stage in enumerate(STAGES, 2):
        url = f'https://datencenter.dfb.de/datencenter/dfb-pokal/{edition}/{stage}'
        raw = read(f'dfb{index}', url)
        parts = re.split(rb'(?=\d{2}\.\d{2}\.\d{4} \d{2}:\d{2} Uhr)', raw)[1:]
        games = sorted((day, *domestic_pair(*pair)) for p in parts for pair, day in dfb(p, int(p[6:10])))
        if len(games) != 2 ** (6 - index) or len({t for _, a, b in games for t in (a, b)}) != 2 * len(games):
            raise ValueError(('Incomplete draw', year, index))
        if (year, index) in ((2019, 6), (2020, 2)):
            cross_check(year, index, games, read)
        actual.extend(games)
        windows = []
        for game in games:
            if not windows or (date.fromisoformat(game[0]) - date.fromisoformat(windows[-1][0][0])).days > 1:
                windows.append([])
            windows[-1].append(game)
        for n, window in enumerate(windows):
            days = sorted({d for d, _, _ in window})
            before = {team: sum(d < days[0] and team in (h, a) for d, h, a in league) for team in field['clubs']}
            count = Counter(before.values()).most_common(1)[0][0]
            exceptions = {team: k for team, k in before.items() if k != count}
            conflicts = [[d, h, a] for d, h, a in league
                         if any(abs((date.fromisoformat(t) - date.fromisoformat(d)).days) < 2 for t in days)]
            record = dict(round=index, games=len(window), dates=days, afterLeague=count,
                          exceptions=exceptions, conflicts=conflicts)
            if n:
                if len(days) != len(window) or exceptions:
                    raise ValueError(('Check each delayed pairing separately', year, index))
                record['delayed'] = [[h, a] for _, h, a in window]
            records.append(record)
    url = f'https://www.rsssf.org/tablesd/duit{year + 1}.html'
    alternate = secondary(year, read('cup-rsssf', url))
    if alternate != sorted(actual):
        raise ValueError(('Teams or dates differ', year, set(alternate) ^ set(actual)))
    return records


def runtime(windows):
    """Keep only kickoff windows and the pairings that require exceptions."""
    for row in windows:
        days = row['dates']
        base = dict(round=row['round'], after=row['afterLeague'])
        if 'delayed' in row:
            # Every postponed game in these editions has its own date.
            # check() verifies that each sorted pair has the matching day.
            for pair, day in zip(row['delayed'], days, strict=True):
                yield dict(base, day=day, days=1, pair=pair)
        else:
            if row['exceptions']:
                base['exceptions'] = row['exceptions']
            yield dict(base, day=days[0], days=len(days))


def altered(key, raw):
    if key.startswith('dfb'):
        return re.sub(rb'\d\d\.\d\d\.(\d{4} \d\d:\d\d Uhr)', rb'01.08.\1', raw, count=1)
    if key.startswith('kicker'):
        return re.sub(rb'("startDate"\s*:\s*"\d{4})-\d\d-\d\d', rb'\1-08-01', raw, count=1)
    intro, body = raw.rsplit(b'DFB Pokal', 1)
    opening, rest = body.split(b'Round 2', 1)
    return intro + b'DFB Pokal' + opening + b'Round 2' + re.sub(rb'\[(Oct|Dec) \d+\]', rb'[\1 1]', rest, count=1)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    parser.add_argument('--windows', action='store_true', help='Generate src/data/germanCupWindows2018.json')
    args = parser.parse_args()
    pages = {}

    def read(key, url):
        if args.source:
            pages[key] = gzip.decompress((args.source / f'{key}-{year}.gz').read_bytes())
        else:
            pages[key] = subprocess.check_output(['curl', '-fsSL', '--max-time', '40', url])
        return pages[key]

    out = []
    for year in range(2018, 2022):
        pages.clear()
        rows = check(year, read)
        if len(pages) != (7 if year in (2019, 2020) else 6) or sum(r['games'] for r in rows) != 31:
            raise AssertionError(('Incomplete archive', year))
        for key, raw in pages.items():
            fake = altered(key, raw)
            if fake == raw:
                raise AssertionError(('Missing date control', year, key))
            try:
                check(year, lambda k, url: fake if k == key else pages[k])
            except ValueError:
                continue
            raise AssertionError(('Accepted changed source date', year, key))
        if args.windows:
            rows = list(runtime(rows))
        out.append(f'  "{year}": [\n    ' + ',\n    '.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n  ]')
    print('{\n' + ',\n'.join(out) + '\n}')
