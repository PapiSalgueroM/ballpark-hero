"""Check Bundesliga, DFB-Pokal and Champions League windows from 2022 to 2025.

Use --league-phase for the 36-team format in 2024 and 2025.

Run from the repository root. Use --fetch or supply a directory containing
YEAR-open, YEAR-data and the gzipped files named by read() below. Compare only
participants and dates. Never use a historical score to settle a simulated game.
"""
import argparse
from collections import Counter
from datetime import datetime
import gzip
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupLeagueWindows import league_data, NAMES
from germanCupOpeningDates import club, kicker


def league(year, read):
    games, csv = league_data(year, read)
    # Preserve the original matchday even when an individual game is postponed.
    rows = [(g['date'], NAMES[g['team1']], NAMES[g['team2']]) for g in games]
    if len(set(rows)) != 306 or sorted(rows) != sorted(csv):
        raise ValueError((year, 'league fixtures differ'))
    windows, postponed = [], []
    for n in range(1, 35):
        matches = sorted(row for row, g in zip(rows, games) if g['round'] == f'Matchday {n}')
        if len(matches) != 9 or len({c for _, h, a in matches for c in (h, a)}) != 18:
            raise ValueError((year, n, 'incorrect matchday'))
        first = datetime.fromisoformat(matches[0][0])
        regular = []
        for date, home, away in matches:
            if (datetime.fromisoformat(date) - first).days > 3:
                postponed.append((n, date, home, away))
            else:
                regular.append(date)
        windows.append((regular[0], regular[-1]))
    expected = [(13, '2024-01-24', 'Bayern Munich', 'Union Berlin'),
                (18, '2024-02-07', 'Mainz', 'Union Berlin')] if year == 2023 else []
    if year == 2025:
        expected = [(16, '2026-01-27', 'St Pauli', 'RB Leipzig'),
                    (16, '2026-01-27', 'Werder Bremen', 'Hoffenheim'),
                    (17, '2026-03-04', 'Hamburg', 'Leverkusen')]
    if postponed != expected:
        raise ValueError(('unreviewed change of date', postponed))

    def after(day):
        games = sum(last < day for _, last in windows)
        if not games or any(first <= day <= last for first, last in windows):
            raise ValueError(('competition overlaps a league round', day))
        return games

    return after


def domestic(year, read, after):
    slug = '2023-2024' if year == 2023 else f'{year}-{str(year + 1)[-2:]}'
    result = []
    for index, stage in enumerate(['2-runde', 'achtelfinale', 'viertelfinale', 'halbfinale', 'finale'], 2):
        url = f'https://datencenter.dfb.de/datencenter/dfb-pokal/{slug}/{stage}'
        text = read(f'official-{index}.gz', url).decode()
        days = [datetime.strptime(s, '%d.%m.%Y').date().isoformat()
                for s in re.findall(r'(\d{2}\.\d{2}\.\d{4}) \d{2}:\d{2} Uhr', text)]
        if len(days) != 2 ** (6 - index):
            raise ValueError((year, stage, days))
        if index == 2:
            season = f'{year}-{str(year+1)[-2:]}'
            other = read('dfb-pokal-2.gz', f'https://www.kicker.de/dfb-pokal/spieltag/{season}/2')
            if Counter(days) != Counter(d for _, d in kicker(other, year)):
                raise ValueError((year, 'second round dates differ'))
        result.append(min(map(after, days)))
    return result


def european_dates(year, read):
    season = f'{year}-{str(year+1)[-2:]}'
    data = read('official-euro.gz', f'https://raw.githubusercontent.com/openfootball/champions-league/master/{season}/cl.txt')
    # 2022 is grouped by club group. The following year is grouped by matchday.
    group, knockout, german = [], [], []
    modern = year >= 2024
    size, rounds = (36, 8) if modern else (32, 6)
    in_group = True
    stamp = None
    for row in data.decode().splitlines():
        if 'Round of 16' in row or (modern and row.startswith('▪ Playoffs,')):
            in_group = False
        heading = re.fullmatch(r'  (?:Tue|Wed|Thu|Sat) ([A-Z][a-z]+) (\d+)(?: \d{4})?', row)
        if heading:
            y = year if heading[1] in ('Sep', 'Oct', 'Nov', 'Dec') else year + 1
            stamp = datetime.strptime(f'{y} {heading[1]} {heading[2]}', '%Y %b %d').date().isoformat()
        if ' v ' not in row:
            continue
        (group if in_group else knockout).append(stamp)
        if in_group and '(GER)' in row:
            team = re.sub(r'^\s*(?:\d+:\d+ +)?', '', row.split(' (GER)')[0].split(' v ')[-1])
            german.append((stamp, 'Leverkusen' if team == 'Bayer Leverkusen' else club(team)))
    legs = ([8, 8] if modern else []) + [8, 8, 4, 4, 2, 2, 1]
    if len(group) != size * rounds // 2 or len(knockout) != sum(legs):
        raise ValueError((year, 'incomplete European season'))
    teams = {team for _, team in german}
    if len(teams) != (5 if year in (2022, 2024) else 4):
        raise ValueError((year, teams))
    # Check names separately from counts. A replacement can leave all
    # matchday windows intact and still award a place to the wrong club.
    entrants = json.loads(Path('src/data/germanChampionsLeagueEntries.json').read_text())[str(year)]
    if sorted(teams) != entrants or Counter(team for _, team in german) != Counter({c: rounds for c in entrants}):
        raise ValueError((year, 'German entrants differ', sorted(teams), entrants))
    return group, knockout, german, legs


def europe(year, read, after):
    season = f'{year}-{str(year+1)[-2:]}'
    modern = year >= 2024
    size, rounds = (36, 8) if modern else (32, 6)
    group, knockout, german, legs = european_dates(year, read)
    teams = {team for _, team in german}
    result, calendar, local = [], [], []
    for n in range(1, rounds + 1):
        url = f'https://www.kicker.de/champions-league/spieltag/{season}/{n}'
        source = 'kicker-CL.gz' if n == 1 and not modern else f'champions-league-{n}.gz'
        # League-phase games seven and eight take place the following January.
        events = list(kicker(read(source, url), year + int(n > 6)))
        slots = {after(day) for _, day in events}
        if len(events) != size // 2 or len(slots) != 1 or len({c for pair, _ in events for c in pair}) != size:
            raise ValueError((year, n, 'bad group matchday'))
        if {c for pair, _ in events for c in pair if c in teams} != teams:
            raise ValueError((year, n, 'missing German club'))
        result.extend(slots)
        calendar.extend(day for _, day in events)
        local.extend((day, c) for pair, day in events for c in pair if c in teams)
    if Counter(calendar) != Counter(group) or sorted(local) != sorted(german):
        raise ValueError((year, 'group match dates differ', set(local) ^ set(german)))
    for count in legs:
        result.append(min(map(after, sorted(knockout)[:count])))
        knockout = sorted(knockout)[count:]
    return result


def check(year, read):
    after = league(year, read)
    cup, club = domestic(year, read, after), europe(year, read, after)
    if set(cup).intersection(club) != {34} or sorted(set(club)) != club:
        raise ValueError((year, 'overlapping rounds'))
    base = Path('scripts/data')
    data = 'germanCupLeaguePhaseWindows.json' if year >= 2024 else 'germanCupSeasonWindows.json'
    opening = 'germanCupOpeningDates.json' if year >= 2024 else 'germanCupOpeningDatesEarly.json'
    fixture = json.loads((base / data).read_text())[str(year)]
    first = json.loads((base / opening).read_text())[str(year)]
    late = {after(d) for _, _, d in first if d >= fixture['first']}
    if late != {fixture['late']} or cup != fixture['later'] or club != fixture['europe']:
        raise ValueError((year, 'calendar disagrees with test data', late, cup, club))
    matches = 189 if year >= 2024 else 125
    print(year, f'306 league matches, 31 cup matches and {matches} European matches', cup, club)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group(required=True)
    options.add_argument('--source', type=Path)
    options.add_argument('--fetch', action='store_true')
    parser.add_argument('--league-phase', action='store_true')
    args = parser.parse_args()
    for year in ((2024, 2025) if args.league_phase else (2022, 2023)):
        def read(key, url):
            if args.source:
                raw = (args.source / f'{year}-{key}').read_bytes()
                return gzip.decompress(raw) if key.endswith('.gz') else raw
            with urlopen(url, timeout=30) as response:
                return response.read()

        check(year, read)
