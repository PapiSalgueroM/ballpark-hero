"""Cross-check the two league rounds around the delayed German cup games.

Only compare the local dates and the two team names. No historic score or
betting data is used in the simulation. Run with --fetch or supply a folder
with YEAR-open and YEAR-data files containing the JSON and CSV respectively.
"""
import argparse
import csv
from datetime import datetime
import io
import json
from pathlib import Path
from urllib.request import urlopen

# Exact team labels from OpenFootball and Football-Data.
NAMES = {
    'SV Darmstadt 98': 'Darmstadt', 'FC Schalke 04': 'Schalke 04', 'Hertha BSC': 'Hertha',
    'Borussia Mönchengladbach': "M'gladbach", 'Bayer 04 Leverkusen': 'Leverkusen',
    'RB Leipzig': 'RB Leipzig', 'VfL Bochum 1848': 'Bochum', 'TSG 1899 Hoffenheim': 'Hoffenheim',
    'Holstein Kiel': 'Holstein Kiel', 'SC Freiburg': 'Freiburg', 'VfB Stuttgart': 'Stuttgart',
    'FC Augsburg': 'Augsburg', 'SV Werder Bremen': 'Werder Bremen', '1. FSV Mainz 05': 'Mainz',
    '1. FC Union Berlin': 'Union Berlin', 'Borussia Dortmund': 'Dortmund', 'Eintracht Frankfurt': 'Ein Frankfurt',
    'VfL Wolfsburg': 'Wolfsburg', 'FC Bayern München': 'Bayern Munich', 'FC St. Pauli 1910': 'St Pauli',
    '1. FC Heidenheim 1846': 'Heidenheim', '1. FC Köln': 'FC Koln', 'Hamburger SV': 'Hamburg',
}


def league_data(year, read):
    season = f'{year}-{str(year + 1)[-2:]}'
    short = str(year)[-2:] + str(year + 1)[-2:]
    matches = json.loads(read('open', f'https://raw.githubusercontent.com/openfootball/football.json/master/{season}/de.1.json'))['matches']
    csv_text = read('data', f'https://www.football-data.co.uk/mmz4281/{short}/D1.csv').decode('utf-8-sig')
    schedule = [(datetime.strptime(m['Date'], '%d/%m/%Y').date().isoformat(), m['HomeTeam'], m['AwayTeam'])
                for m in csv.DictReader(io.StringIO(csv_text)) if m.get('Date')]
    return matches, schedule


def league_windows(year, read, rounds):
    matches, schedule = league_data(year, read)
    first = sorted(schedule)[:9 * rounds]
    slots = []
    for n in range(1, rounds + 1):
        games = sorted((m['date'], NAMES[m['team1']], NAMES[m['team2']]) for m in matches if m['round'] == f'Matchday {n}')
        if len(games) != 9 or len({club for _, home, away in games for club in (home, away)}) != 18:
            raise ValueError((year, n, 'expected nine fixtures and eighteen teams'))
        if games != first[(n-1)*9:n*9]:
            raise ValueError((year, n, 'fixture dates or teams differ between sources'))
        slots.append((games[0][0], games[-1][0]))
    return slots


def check(year, read):
    late_after = {2022: 4, 2023: 5, 2024: 1, 2025: 1}[year]
    slots = league_windows(year, read, late_after + 1)
    suffix = 'Early' if year < 2024 else ''
    cup = json.loads(Path(f'scripts/data/germanCupOpeningDates{suffix}.json').read_text(encoding='utf-8'))[str(year)]
    before = [game for game in cup if game[2] < slots[0][0]]
    between = [game for game in cup if slots[-2][1] < game[2] < slots[-1][0]]
    if len(before) != 30 or len(between) != 2 or len(cup) != 32:
        raise ValueError((year, 'a cup game overlaps a league window'))
    print(year, slots, len(before), 'early ties and', between)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--fetch', action='store_true')
    source.add_argument('--source', type=Path)
    parser.add_argument('--earlier', action='store_true')
    args = parser.parse_args()
    for year in ((2022, 2023) if args.earlier else (2024, 2025)):
        def read(key, url):
            if args.source:
                return (args.source / f'{year}-{key}').read_bytes()
            with urlopen(url, timeout=30) as response:
                return response.read()

        check(year, read)
