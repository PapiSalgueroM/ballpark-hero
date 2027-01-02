"""Compare the early Bundesliga rounds, cup opener and European qualifying legs.

Run from the repo root. Only the dates and pairings are read. No scores
from either domestic source affect the career simulation.
"""
import argparse
import ast
import csv
from datetime import datetime
import gzip
import io
import json
import re
from pathlib import Path
from urllib.request import urlopen

from germanCupOpeningDates import dfb, kicker

NAMES = {
    'Aachen': 'Alemannia Aachen', 'Bielefeld': 'Arminia Bielefeld',
    'Cottbus': 'Energie Cottbus', 'Duisburg': 'MSV Duisburg', 'Ein Frankfurt': 'Frankfurt',
    'FC Koln': 'Koln', 'Hannover': 'Hannover 96', 'Hansa Rostock': 'FC Hansa Rostock',
    'Hertha': 'Hertha Berlin', "M'gladbach": 'Gladbach', 'TSG 1899 Hoffenheim': 'Hoffenheim',
    '1899 Hoffenheim': 'Hoffenheim', 'St Pauli': 'St. Pauli',
    'Fortuna Dusseldorf': 'Fortuna Düsseldorf', 'Alem. Waldalgesheim': 'SV Alemannia Waldalgesheim',
    '1. FC Dynamo Dresden': 'Dynamo Dresden',
    '1. FC G. Egestorf/Langreder': '1. FC Germania Egestorf/Langreder',
    'Anker Wismar': 'FC Anker Wismar',
    'BFC Preussen': 'BFC Preussen 1894',
    'FC Rielasingen-Arlen': '1. FC Rielasingen-Arlen',
    'Kieler SV Holstein': 'Holstein Kiel',
    'Leher TS': 'Leher TS Bremerhaven',
    'Magdeburger SV Preussen': 'MSV 90 Preußen',
    'SC Preußen Münster': 'Preußen Münster',
    'SC Wiedenbrück': 'SC Wiedenbrück 2000',
    'SG Dynamo Dresden': 'Dynamo Dresden',
    'SV 07 Elversberg': 'Elversberg',
    'SV Roßbach/Wied': 'SV Roßbach/Verscheid',
    'SV Wacker Burghausen': 'Wacker Burghausen',
    'USC Paloma': 'Uhlenhorster SC Paloma',
    'Victoria Hamburg': 'SC Victoria Hamburg',
    'Ingolstadt': 'FC Ingolstadt 04', 'RB Leipzig': 'Leipzig', 'Rot-Weiß Erfurt': 'FC Rot-Weiß Erfurt',
}


def pair(home, away):
    return NAMES.get(home, home), NAMES.get(away, away)


def openings(season, year, members, read):
    primary = read(f'dfb-long-{year}', f'https://datencenter.dfb.de/datencenter/dfb-pokal/{year}-{year+1}/1-runde')
    secondary = read(f'cup-{year}', f'https://www.kicker.de/dfb-pokal/spieltag/{season}/1')
    # The DFB uses the first team's badge and alt text for Rostock II.
    # Distinguish the reserve team by its team link, never by its opponent.
    if year in (2005, 2006):
        primary, count = re.subn(rb'(/teams/hansa-rostock-ii\?[^"]+">Hansa Rostock</a>\s*'
                                 rb'<img alt="Vereinslogo Hansa Rostock)"', rb'\1 II"', primary)
        if count != 1:
            raise ValueError((year, 'missing reserve team link'))
    source = Path('src/data/soccerGermanCup.ts').read_text(encoding='utf-8')
    field = ast.literal_eval(source.split(f'  {year}: ', 1)[1].split('\n  ],', 1)[0] + ']')
    # Both clubs appear under different names in later editions of the draw.
    names = {'SVN Zweibrücken': 'SV Niederauerbach', 'Lüneburger SK Hansa': 'FC Hansa Lüneburg'} if year == 2008 else {}
    sources = []
    for provider, raw in ((dfb, primary), (kicker, secondary)):
        rows = [(tuple(names.get(c, c) for c in pair(*teams)), day) for teams, day in provider(raw, year)]
        if len(rows) != 32:
            raise ValueError((year, 'missing cup games'))
        sources.append(rows)
    dates = {}
    for name in members:
        scheduled, = [tuple(p) for p in field if name in p]
        for rows in sources:
            if [p for p, _ in rows if name in p] != [scheduled]:
                raise ValueError((year, name, scheduled, [p for p, _ in rows if name in p]))
        days = {dict(rows)[scheduled] for rows in sources}
        if len(days) != 1:
            raise ValueError((year, scheduled, days))
        dates[name] = (days.pop(), *scheduled)
    return dates


def league_archive(year, read):
    short = f'{year % 100:02}{(year + 1) % 100:02}'
    block = read(f'data-{year}', f'https://www.football-data.co.uk/mmz4281/{short}/D1.csv')
    fixtures = []
    for row in csv.DictReader(io.StringIO(block.decode('latin1'))):
        if row.get('Date'):
            fmt = '%d/%m/%Y' if len(row['Date'].split('/')[-1]) == 4 else '%d/%m/%y'
            day = datetime.strptime(row['Date'], fmt).date().isoformat()
            fixtures.append((day, *pair(row['HomeTeam'], row['AwayTeam'])))
    if len(fixtures) != 306 or len(set(fixtures)) != 306:
        raise ValueError((year, 'incomplete league', len(fixtures)))
    return fixtures


def league(season, year, read):
    fixtures = sorted(league_archive(year, read))
    # Football-Data sorts by date. Both sources list this match on 22 October,
    # but kicker assigns it to matchday four. Keep all nine games in that round.
    if year == 2008:
        delayed = ('2008-10-22', 'Frankfurt', 'Karlsruhe')
        fixtures.remove(delayed)
        fixtures.insert(35, delayed)
    for n in range(1, 5):
        key = f'kicker-{year}' + (f'-{n}' if n > 1 else '')
        raw = read(key, f'https://www.kicker.de/bundesliga/spieltag/{season}/{n}')
        games = sorted((d, *pair(*teams)) for teams, d in kicker(raw, year))
        if len(games) != 9 or len({name for _, home, away in games for name in (home, away)}) != 18:
            raise ValueError((year, n, 'incomplete matchday'))
        recorded = fixtures[9 * (n - 1):9 * n]
        if games != recorded:
            raise ValueError((year, n, 'league sources differ', sorted(set(games) ^ set(recorded))))
        yield games


def check(row, read, all_clubs=False):
    year, entrant = row['year'], row['qualifying']['club']
    season = f'{year}-{str(year + 1)[-2:]}'
    rounds = list(league(season, year, read))
    members = sorted(club for _, home, away in rounds[0] for club in (home, away))
    if any(sorted(c for _, a, b in games for c in (a, b)) != members for games in rounds):
        raise ValueError((year, 'different clubs between league rounds'))
    cups = openings(season, year, members, read)
    schedules = {}
    for club in members:
        days = [day for games in rounds for day, home, away in games if club in (home, away)]
        if days != sorted(days) or len(set(days + [cups[club][0]])) != 5:
            raise ValueError((year, club, 'conflicting domestic dates', days, cups[club]))
        schedules[club] = days
    cup, league_days = cups[entrant], schedules[entrant]
    fixtures = row['qualifying']['legs']
    if (len(fixtures) != 2 or entrant not in fixtures[0][1:3]
            or fixtures[0][1:3] != fixtures[1][1:3][::-1]):
        raise ValueError((year, 'invalid qualifying pair'))
    legs = [datetime.strptime(leg[0], '%Y-%m-%d').date().isoformat() for leg in fixtures]
    if any(not stamp.startswith(f'{year}-08-') for stamp in legs):
        raise ValueError((year, 'qualifying outside August'))
    all_days = [*league_days, cup[0], *legs]
    if (league_days != sorted(league_days) or len(set(all_days)) != len(all_days)
            or legs != sorted(legs) or legs[1] > league_days[-1] or cup[0] > league_days[-1]):
        raise ValueError((year, 'conflicting or incomplete dates', all_days))

    def slot(stamp):
        return sum(day < stamp for day in league_days)

    if all_clubs:
        return {'year': year, 'clubs': {name: {'leagueDates': schedules[name], 'cup': cups[name]} for name in members}}
    return {'year': year, 'club': entrant, 'leagueDates': league_days, 'cup': cup,
            'afterLeague': {'cup': slot(cup[0]), 'qualifying': [slot(day) for day in legs]}}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--all-clubs', action='store_true')
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / (key + '.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    fields = json.loads(Path('scripts/data/germanOpeningFields.json').read_text())
    rows = [check(row, source, args.all_clubs) for row in fields if 'qualifying' in row]
    if [row['year'] for row in rows] != list(range(2005, 2018)):
        raise ValueError('Incomplete qualifying calendar')
    print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in rows) + '\n]')
