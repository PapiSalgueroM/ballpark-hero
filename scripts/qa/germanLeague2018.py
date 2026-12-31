"""Verify the four Bundesliga calendars between the old qualifier and newer DFB cup routes.

Run from the repository root with --fetch, or --source DIR containing
data, openliga, dfb-long and cup gzip files named KEY-YEAR.gz.
Only the date, pairing and scheduled round are used. No historical scores.
"""
import argparse
import ast
from datetime import date
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess

from germanCupOpeningDates import compare, dfb, kicker
from germanQualifyingCalendar import pair
from germanQualifyingLeague import matches


# Spellings in the existing game draws for these four editions.
NAMES = {
    'Wormatia Worms': 'VfR Wormatia Worms', '1. CfR Pforzheim': '1.CfR Pforzheim',
    'SSV Ulm 1846 Fußball': 'Ulm', 'TuS RW Koblenz': 'TuS Rot-Weiß Koblenz',
    'SSV Jeddeloh II': 'SSV Jeddeloh', 'KFC Uerdingen 05': 'KFC Uerdingen',
    'SC Wiedenbrück 2000': 'SC Wiedenbrück', 'Union Fürstenwalde': 'FSV Union Fürstenwalde',
    'SpVgg Oberfranken Bayreuth': 'SpVgg Bayreuth',
}


def calendar(year, read):
    rounds = matches(year, read)
    clubs = sorted(c for _, home, away in rounds[0] for c in (home, away))
    source = Path('src/data/soccerGermanCup.ts').read_text(encoding='utf-8')
    fixtures = ast.literal_eval(source.split(f'  {year}: ', 1)[1].split('\n  ],', 1)[0] + ']')
    season = f'{year}-{(year + 1) % 100:02d}'
    slug = '2018-2019' if year == 2018 else season
    official = read(f'dfb-long-{year}', f'https://datencenter.dfb.de/datencenter/dfb-pokal/{slug}/1-runde')
    other = read(f'cup-{year}', f'https://www.kicker.de/dfb-pokal/spieltag/{season}/1')

    def rows(provider, body):
        return [(tuple(NAMES.get(c, c) for c in pair(*names)), day) for names, day in provider(body, year)]

    opening = compare([tuple(p) for p in fixtures], rows(dfb, official), rows(kicker, other))
    first = {name: day for home, away, day in opening for name in (home, away)}
    details = []
    for club in clubs:
        days = [day for group in rounds for day, h, a in group if club in (h, a)]
        if len(set(days)) != 34 or club not in first or first[club] in days:
            raise ValueError((year, club, 'missing or conflicting date'))
        if any(abs((date.fromisoformat(d) - date.fromisoformat(first[club])).days) < 2 for d in days):
            raise ValueError((year, club, 'cup on consecutive days'))
        played = sorted(days)
        if days != played or first[club] > played[0]:
            details.append(dict(club=club, cupAfter=sum(d < first[club] for d in played),
                                delayed=[[i + 1, day, played.index(day) + 1]
                                         for i, day in enumerate(days) if played[i] < day]))
    fixtures = [[[day, clubs.index(h), clubs.index(a)] for day, h, a in group] for group in rounds]
    schedule = dict(clubs=clubs, cup=[first[c] for c in clubs], rounds=fixtures)
    digest = hashlib.sha256(json.dumps([rounds, opening], separators=(',', ':')).encode()).hexdigest()
    return schedule, dict(year=year, sha256=digest, exceptions=details)


def check_dates(year, pages):
    # Change a single date in each source independently. Use a valid
    # date in the same season so these exercise the cross-source checks.
    for key, body in pages.items():
        if key.startswith('data-'):
            fake = re.sub(rb'D1,\d\d/\d\d/', b'D1,01/07/', body, count=1)
        elif key.startswith('openliga-'):
            rows = json.loads(body)
            rows[0]['matchDateTime'] = f'{year}-07-01T21:00:00'
            fake = json.dumps(rows).encode()
        elif key.startswith('dfb-long-'):
            fake = re.sub(rb'\d\d\.\d\d\.(\d{4} \d\d:\d\d Uhr)', rb'01.07.\1', body, count=1)
        else:
            fake = re.sub(rb'("startDate"\s*:\s*"\d{4})-\d\d-\d\d', rb'\1-07-01', body, count=1)
        if fake == body:
            raise AssertionError(('Missing control', key))
        try:
            calendar(year, lambda k, url: fake if k == key else pages[k])
        except ValueError:
            continue
        raise AssertionError(('Accepted changed date', key))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--check', action='store_true', help='Verify the stored record and altered-date controls')
    parser.add_argument('--fixtures', action='store_true', help='Emit checked dates and pairings without scores')
    args = parser.parse_args()
    pages = {}

    def read(key, url):
        if args.source:
            pages[key] = gzip.decompress((args.source / (key + '.gz')).read_bytes())
        else:
            pages[key] = subprocess.check_output(['curl', '-fsSL', '--max-time', '45', url])
        return pages[key]

    records = []
    editions = {}
    for y in range(2018, 2022):
        pages.clear()
        editions[y], record = calendar(y, read)
        records.append(record)
        if args.check:
            if len(pages) != 4:
                raise AssertionError(('Missing source', y))
            check_dates(y, pages)
    if args.check or args.fixtures:
        if records != json.loads(Path('scripts/data/germanLeague2018.json').read_text()):
            raise AssertionError('Check the schedule against the archived league and cup draws')
        if args.fixtures:
            print('{')
            for y, field in editions.items():
                meta = dict(clubs=field['clubs'], cup=field['cup'])
                print(f'  "{y}": ' + json.dumps(meta, ensure_ascii=False)[:-1] + ', "rounds": [')
                print(',\n'.join('    ' + json.dumps(group, separators=(',', ':')) for group in field['rounds']))
                print('  ]}' + (',' if y < 2021 else ''))
            print('}')
            raise SystemExit()
        print('Matched 1,224 league fixtures and 128 opening ties. Rejected 16 changed dates.')
        raise SystemExit()
    print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in records) + '\n]')
