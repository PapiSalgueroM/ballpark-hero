"""Compare Bundesliga sides' first Champions League group games to the cup and league.

Use --fetch or --source with YEAR-open and YEAR-data files for the league,
and gzipped YEAR-rsssf-CL.gz and YEAR-kicker-CL.gz for the group stage.
No scores enter the calendar.
"""
import argparse
import gzip
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupLeagueWindows import league_windows
from germanCupOpeningDates import club, kicker

NAMES = {
    'FC København': 'FC Kopenhagen', 'Shakhtar Donetsk': 'Schachtar Donezk',
    'Sporting CP (Lisboa)': 'Sporting Lissabon', 'Club Brugge KV': 'Club Brügge',
    'Internazionale': 'Inter Mailand', 'BSC Young Boys (Bern)': 'BSC Young Boys',
    'Paris Saint-Germain FC': 'Paris St. Germain', '1.FC Union Berlin': 'Union Berlin',
}


def verify(year, read):
    season = f'{year}-{str(year + 1)[-2:]}'
    slots = league_windows(year, read, 6)
    events = list(kicker(read('kicker-CL.gz', f'https://www.kicker.de/champions-league/spieltag/{season}/1'), year))
    if len(events) != 16 or len({c for pair, _ in events for c in pair}) != 32:
        raise ValueError((year, 'missing first matchday teams'))
    days = sorted({stamp for _, stamp in events})
    data = read('rsssf-CL.gz', f'https://www.rsssf.org/ec/ec{season.replace("-", "")}.html')
    text = data.decode('utf-16' if data.startswith(b'\xff\xfe') else 'latin1')
    teams = {'Bayern Munich', 'Leipzig', 'Dortmund'}
    teams.update({'Frankfurt', 'Leverkusen'} if year == 2022 else {'Union Berlin'})
    actual = sorted((pair, day) for pair, day in events if teams.intersection(pair))
    independent = []
    for row in text.splitlines():
        game = re.fullmatch(r'Sep +(\d+): +(.+?) +\(\d+\) \d+ +(.+?) +\(\d+\) \d+ *', row)
        if game:
            day = f'{year}-09-{int(game[1]):02}'
            pair = tuple(NAMES.get(name, club(name)) for name in game.groups()[1:])
            if day in days and teams.intersection(pair):
                independent.append((pair, day))
    if sorted(independent) != actual or len(actual) != len(teams):
        raise ValueError((year, 'European fixtures differ', actual, independent))
    if len(days) != 2 or not teams.issubset({c for pair, _ in actual for c in pair}):
        raise ValueError((year, 'wrong first matchday field'))
    ties = json.loads(Path('scripts/data/germanCupOpeningDatesEarly.json').read_text())[str(year)]

    def window(date):
        for n in range(1, len(slots)):
            if slots[n - 1][1] < date < slots[n][0]:
                return n
        raise ValueError((year, 'match outside the expected league windows', date))

    league = {window(day) for day in days}
    cup = sorted((away, date, window(date)) for _, away, date in ties if away in ('Bayern Munich', 'Leipzig'))
    europe_round, cup_round = {2022: (5, 4), 2023: (4, 5)}[year]
    expected = [('Bayern Munich', cup_round), ('Leipzig', cup_round)]
    if league != {europe_round} or [(name, n) for name, _, n in cup] != expected:
        raise ValueError((year, 'unexpected windows', league, cup))
    print(year, len(actual), 'German clubs', days, 'after matchday', min(league), 'and cup', cup)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--fetch', action='store_true')
    source.add_argument('--source', type=Path)
    args = parser.parse_args()
    for year in (2022, 2023):
        def read(key, url):
            if args.source:
                data = (args.source / f'{year}-{key}').read_bytes()
                return gzip.decompress(data) if key.endswith('.gz') else data
            with urlopen(url, timeout=30) as response:
                return response.read()

        verify(year, read)
