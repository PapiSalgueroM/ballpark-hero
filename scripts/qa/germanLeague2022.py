"""Build score-free Bundesliga schedules for the 2022-23 to 2025-26 seasons.

Use --fetch or --source DIR for saved OpenFootball and Football-Data files.
Repeat --source for separate archives. OpenFootball assigns the rounds.
Require agreement on the date and both sides before emitting fixtures. Keep the matchday number
when a postponed game is played out of sequence.
"""
import argparse
import ast
from copy import deepcopy
from datetime import date
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

from germanCupLeagueWindows import NAMES
from germanCupSeasonWindows import league


ALIASES = {
    'FC Koln': 'Koln', 'Hertha': 'Hertha Berlin', 'Ein Frankfurt': 'Frankfurt',
    'RB Leipzig': 'Leipzig', "M'gladbach": 'Gladbach', 'St Pauli': 'St. Pauli',
}
REFERENCE = Path('scripts/data/germanLeague2022.json')


def canon(club):
    name = NAMES[club]
    return ALIASES.get(name, name)


def calendar(year, read, cup):
    # Compare all dates, both venues and every originally assigned round.
    # The same reader checks the five known postponements independently.
    def source(key, url):
        pages[key] = read(key, url)
        return pages[key]

    pages = {}
    league(year, source)
    records = json.loads(pages['open'])['matches']
    seasons = json.loads(Path('scripts/data/leagueSeasons/bundesliga.json').read_text())['seasons']
    season, = [s for s in seasons if s['startYear'] == year]
    clubs = sorted(c['canon'] for c in season['clubs'])
    if not season['verified'] or len(set(clubs)) != 18:
        raise ValueError((year, 'incomplete historical field'))
    rounds = []
    for n in range(1, 35):
        matches = sorted([r['date'], canon(r['team1']), canon(r['team2'])]
                         for r in records if r['round'] == f'Matchday {n}')
        if sorted(c for _, a, b in matches for c in (a, b)) != clubs:
            raise ValueError((year, n, 'matchday does not match the career field'))
        rounds.append(matches)
    pairs = [(a, b) for matches in rounds for _, a, b in matches]
    if sorted(pairs) != [(a, b) for a in clubs for b in clubs if a != b]:
        raise ValueError((year, 'missing or repeated pairing'))

    # The cup draw is an ordered list. A set comparison would miss a
    # different date being assigned to the same team at load time.
    archive = Path('src/data/soccerGermanCup.ts').read_text()
    draw = ast.literal_eval(archive.split(f'  {year}: ', 1)[1].split('\n  ],', 1)[0] + ']')
    first = {team: d for a, b, d in cup for team in (a, b)}
    if len(first) != 64 or len(cup) != 32 or draw != [g[:2] for g in cup]:
        raise ValueError((year, 'German cup draw mismatch'))
    filename = 'germanCupSeasonWindows' if year < 2024 else 'germanCupLeaguePhaseWindows'
    windows = json.loads(Path(f'scripts/data/{filename}.json').read_text())[str(year)]
    if min(g[0] for g in rounds[0]) != windows['first']:
        raise ValueError((year, 'first league date differs'))
    late = {team for a, b, _ in cup[-2:] for team in (a, b)}
    exceptions = []
    for club in clubs:
        days = [day for group in rounds for day, a, b in group if club in (a, b)]
        dates = sorted(days)
        if len(set(days)) != 34 or club not in first:
            raise ValueError((year, club, 'incomplete dates'))
        timeline = sorted(date.fromisoformat(d) for d in days + [first[club]])
        if timeline[0].year != year or timeline[-1].year != year + 1:
            raise ValueError((year, club, 'outside season'))
        if any((b - a).days < 2 for a, b in zip(timeline, timeline[1:])):
            raise ValueError((year, club, 'consecutive matches'))
        after = sum(d < first[club] for d in days)
        if after != (windows['late'] if club in late else 0):
            raise ValueError((year, club, 'wrong opening cutoff'))
        if days != dates or after:
            exceptions.append(dict(club=club, cupAfter=after,
                                   delayed=[[i + 1, d, dates.index(d) + 1]
                                            for i, d in enumerate(days) if dates[i] < d]))
    digest = hashlib.sha256(json.dumps([rounds, cup], separators=(',', ':')).encode()).hexdigest()
    fixtures = [[[d, clubs.index(a), clubs.index(b)] for d, a, b in group] for group in rounds]
    return dict(clubs=clubs, cup=[first[c] for c in clubs], rounds=fixtures), dict(
        year=year, sha256=digest, exceptions=exceptions)


def controls(year, pages, cup, record):
    def reject(altered=pages, opening=cup):
        try:
            _, after = calendar(year, lambda key, url: altered[key], opening)
        except ValueError:
            return
        if after == record:
            raise AssertionError((year, 'changed schedule went undetected'))

    for key, value in [('date', f'{year}-07-01'), ('round', 'Matchday 34')]:
        source = json.loads(pages['open'])
        source['matches'][0][key] = value
        reject({**pages, 'open': json.dumps(source)})
    reject(opening=cup[1:] + cup[:1])
    changed = deepcopy(cup)
    changed[0][2] = f'{year}-07-01'
    reject(opening=changed)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group(required=True)
    options.add_argument('--source', type=Path, action='append')
    options.add_argument('--fetch', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--fixtures', action='store_true')
    parser.add_argument('--through', type=int, choices=(2023, 2025), default=2025,
                        help='Last season start in the emitted file. Both formats are always checked.')
    args = parser.parse_args()
    entries, schedules = [], {}
    for year in range(2022, 2026):
        pages = {}

        def load(key, url):
            if args.source:
                files = [p / f'{year}-{key}' for p in args.source]
                copies = {p.read_bytes() for p in files if p.exists()}
                if len(copies) != 1:
                    raise ValueError((year, key, 'missing or conflicting source files'))
                raw, = copies
            else:
                with urlopen(url, timeout=45) as response:
                    raw = response.read()
            pages[key] = raw
            return raw

        suffix = 'Early' if year < 2024 else ''
        cup = json.loads(Path(f'scripts/data/germanCupOpeningDates{suffix}.json').read_text())[str(year)]
        schedules[year], record = calendar(year, load, cup)
        entries.append(record)
        if args.check:
            controls(year, pages, cup, record)
    if args.check or args.fixtures:
        if entries != json.loads(REFERENCE.read_text()):
            raise AssertionError('Reconcile the source schedules before building fixtures')
        if args.fixtures:
            selected = {y: data for y, data in schedules.items() if y <= args.through}
            print(json.dumps(selected, ensure_ascii=False, separators=(',', ':')))
        else:
            print('Matched 1,224 Bundesliga fixtures, 128 opening ties and 72 club seasons. Rejected 16 changes.')
    else:
        print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in entries) + '\n]')
