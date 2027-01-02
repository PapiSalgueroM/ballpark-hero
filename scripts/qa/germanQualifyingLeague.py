"""Compare the 34 league rounds around German qualifying, with no scores.

The first archive gives the round for every pair, even when a fixture
moved. Check the local dates separately and compare the opening month to
the stored domestic dates. Use --fetch or a folder of gzip source files.
"""
import argparse
from datetime import date
import gzip
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

from germanQualifyingCalendar import kicker, league_archive, pair


NAMES = {
    'Bayer 04 Leverkusen': 'Leverkusen', 'Borussia Dortmund': 'Dortmund', 'FC Schalke 04': 'Schalke 04',
    'VfB Stuttgart': 'Stuttgart', 'SC Paderborn 07': 'Paderborn', 'FC Bayern München': 'Bayern Munich',
    'Hertha BSC': 'Hertha Berlin', '1. FC Köln': 'Koln', 'Eintracht Braunschweig': 'Braunschweig',
    '1. FC Kaiserslautern': 'Kaiserslautern', '1. FC Nürnberg': 'Nurnberg', '1. FSV Mainz 05': 'Mainz',
    'DSC Arminia Bielefeld': 'Arminia Bielefeld', 'Borussia Mönchengladbach': 'Gladbach',
    'Eintracht Frankfurt': 'Frankfurt', 'FC Augsburg': 'Augsburg', 'FC St. Pauli': 'St. Pauli',
    'Hamburger SV': 'Hamburg', 'Hansa Rostock': 'FC Hansa Rostock', 'Karlsruher SC': 'Karlsruhe',
    'SC Freiburg': 'Freiburg', 'SpVgg Greuther Fürth': 'Greuther Furth', 'SV Darmstadt 98': 'Darmstadt',
    'TSG 1899 Hoffenheim': 'Hoffenheim', 'TSG Hoffenheim': 'Hoffenheim', 'VfL Bochum': 'Bochum',
    '1. FC Union Berlin': 'Union Berlin',
    'VfL Wolfsburg': 'Wolfsburg', 'SV Werder Bremen': 'Werder Bremen', 'RB Leipzig': 'Leipzig',
}


def matches(year, read):
    archive = league_archive(year, read)
    dates = {(home, away): day for day, home, away in archive}
    if len(dates) != 306:
        raise ValueError((year, 'duplicate pair'))
    games = json.loads(read(f'openliga-{year}', f'https://api.openligadb.de/getmatchdata/bl1/{year}'))
    rounds = [[] for _ in range(34)]
    playoffs = []
    disputed = set()
    for match in games:
        n = match['group']['groupOrderID']
        home, away = (NAMES.get(team, team) for team in (match['team1']['teamName'], match['team2']['teamName']))
        if n > 34:
            playoffs.append((n, home, away))
            continue
        if n < 1 or (home, away) not in dates:
            raise ValueError((year, n, home, away))
        day = date.fromisoformat(dates[home, away])
        reported = date.fromisoformat(match['matchDateTime'][:10])
        if not date(year, 7, 1) <= day <= date(year + 1, 6, 30):
            raise ValueError((year, day))
        if day != reported:
            # Eight matches in one round are one day late in OpenLigaDB.
            # Require a third source for the whole round, including the ninth.
            if year != 2006 or n != 28 or (reported - day).days != 1:
                raise ValueError((year, n, home, away, day, reported))
            disputed.add((home, away))
        rounds[n - 1].append((day.isoformat(), home, away))
    extra = [(35, 'Energie Cottbus', 'Nurnberg'), (36, 'Nurnberg', 'Energie Cottbus')] if year == 2008 else []
    if sorted(playoffs) != extra:
        raise ValueError((year, 'unexpected relegation playoff', playoffs))
    if year == 2006:
        raw = read('kicker-2006-28', 'https://www.kicker.de/bundesliga/spieltag/2006-07/28')
        checked = sorted((day, *pair(*clubs)) for clubs, day in kicker(raw, 2007))
        different = {(a, b) for _, a, b in checked} - {('Hertha Berlin', 'Arminia Bielefeld')}
        if len(different) != 8 or disputed != different or checked != sorted(rounds[27]):
            raise ValueError('Recheck the April 2007 dates')
    if sorted(archive) != sorted(match for group in rounds for match in group):
        raise ValueError((year, 'missing or repeated fixture'))
    teams = {home for home, _ in dates}
    if len(teams) != 18 or any(home == away for home, away in dates):
        raise ValueError((year, 'invalid field'))
    for n, group in enumerate(rounds, 1):
        if len(group) != 9 or {team for _, a, b in group for team in (a, b)} != teams:
            raise ValueError((year, n, 'incomplete round'))
        if n > 17 and {(away, home) for _, home, away in group} != {(a, b) for _, a, b in rounds[n - 18]}:
            raise ValueError((year, n, 'return round does not match'))
    return [sorted(group) for group in rounds]


def compare(field, read):
    year, clubs = field['year'], field['clubs']
    rounds = matches(year, read)
    if set(clubs) != {home for group in rounds for _, home, _ in group}:
        raise ValueError((year, 'different membership'))
    postponed = []
    for club, info in clubs.items():
        days = [day for group in rounds for day, home, away in group if club in (home, away)]
        if days[:4] != info['leagueDates'] or len(set(days)) != 34:
            raise ValueError((year, club, 'dates do not match'))
        for n, day in enumerate(days[:-1], 1):
            if day > days[n]:
                postponed.append((club, n, day))
    digest = hashlib.sha256(json.dumps(rounds, separators=(',', ':')).encode()).hexdigest()
    return {'year': year, 'rounds': len(rounds), 'sha256': digest, 'playedOutOfOrder': sorted(postponed)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--fixtures', action='store_true', help='Emit the checked game schedule without results')
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / (key + '.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    seasons = json.loads(Path('scripts/data/germanQualifyingDomesticDates.json').read_text())
    if [row['year'] for row in seasons] != list(range(2005, 2018)):
        raise ValueError('Missing season')
    if args.fixtures:
        reference = json.loads(Path('scripts/data/germanQualifyingLeague.json').read_text())
        if json.loads(json.dumps([compare(row, source) for row in seasons])) != reference:
            raise ValueError('Check dates, venues and round numbers against the original archive')
        # The historical league uses sorted clubs. Keep the index in the data
        # so old fixture lists never rely on the order of an updated roster.
        print('{')
        for field in seasons:
            year = field['year']
            clubs = sorted(field['clubs'])
            rounds = matches(year, source)
            digest = hashlib.sha256(json.dumps(rounds, separators=(',', ':')).encode()).hexdigest()
            if digest != reference[year - 2005]['sha256']:
                raise ValueError('Archive changed while building fixtures')
            meta = {'clubs': clubs, 'cup': [field['clubs'][c]['cup'][0] for c in clubs]}
            print(f'  "{year}": ' + json.dumps(meta, ensure_ascii=False)[:-1] + ', "rounds": [')
            groups = [[[day, clubs.index(a), clubs.index(b)] for day, a, b in group] for group in rounds]
            print(',\n'.join('    ' + json.dumps(group, separators=(',', ':')) for group in groups))
            print('  ]}' + (',' if year < 2017 else ''))
        print('}')
        raise SystemExit()
    rows = [compare(row, source) for row in seasons]
    print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in rows) + '\n]')
