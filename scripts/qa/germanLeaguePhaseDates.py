"""Audit only. Check 2024 and 2025 per-club dates before enabling the new format.

Run --fetch or give --source DIR (germanCupSeasonWindows --league-phase)
and --extra DIR (kicker2 through kicker6, europe9 through europe13,
KEY-YEAR.gz). Dates in alternate schedules apply only if the simulated
club qualifies. They never change the archive of matches actually played.
"""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import re
import subprocess
import sys

from buildGermanEurope2018 import read
from germanCalendars2022 import domestic, near
from germanCupOpeningDates import kicker
from germanCupSeasonWindows import european_dates
from germanLeague2022 import calendar


def verify(year, source, extra):
    pages = {}

    def load(key, url):
        if key not in pages:
            if source:
                if key.startswith('dfb'):
                    path = source / f'{year}-official-{key[3:]}.gz'
                elif key.startswith(('kicker', 'europe')):
                    path = extra / f'{key}-{year}.gz'
                else:
                    path = source / f'{year}-{key}'
                raw = path.read_bytes()
                pages[key] = gzip.decompress(raw) if path.suffix == '.gz' else raw
            else:
                pages[key] = subprocess.check_output(['curl', '-fsSL', '--max-time', '45', url])
        return pages[key]

    field, record = calendar(year, load, read('scripts/data/germanCupOpeningDates.json')[str(year)])
    if record != next(s for s in read('scripts/data/germanLeague2022.json') if s['year'] == year):
        raise ValueError(('League data changed', year))
    cup = domestic(year, field, load)
    group, knockout, german, legs = european_dates(year, load)
    rounds = [18] * 8 + legs
    season = f'{year}-{str(year+1)[2:]}'
    for i in range(1, 14):
        name = f'champions-league-{i}.gz' if i <= 8 else f'europe{i}'
        load(name, f'https://www.kicker.de/champions-league/spieltag/{season}/{i}')

    def compare(data):
        entries, field36, pairs, home = [], set(), set(), Counter()
        for i in range(1, 14):
            key = f'champions-league-{i}.gz' if i <= 8 else f'europe{i}'
            games = sorted(kicker(data[key], year + int(i > 6)), key=lambda g: g[1])
            clubs = {c for pair, _ in games for c in pair}
            if i == 1:
                field36 = clubs
            if i <= 8:
                if len(games) != 18 or len(clubs) != 36 or clubs != field36:
                    raise ValueError(('Incomplete league phase', year, i))
                pairs.update(frozenset(pair) for pair, _ in games)
                home.update(p[0] for p, _ in games)
            else:
                n = [8, 8, 4, 2, 1][i - 9]
                if not clubs <= field36 or len(clubs) != 2*n or len(games) != (1 if i == 13 else 2*n):
                    raise ValueError(('Incomplete knockout round', year, i))
                if i < 13 and sorted(p for p, _ in games[:n]) != sorted(p[::-1] for p, _ in games[n:]):
                    raise ValueError(('Return legs differ', year, i))
            entries.extend(games)
        if len(pairs) != 144 or home != Counter({c: 4 for c in field36}):
            raise ValueError(('Unbalanced league phase', year))
        if [day for _, day in entries] != sorted(group) + sorted(knockout):
            raise ValueError(('European dates differ', year))
        entrants = {team for _, team in german}
        local = [(d, c) for p, d in entries[:144] for c in p if c in entrants]
        if sorted(local) != sorted(german):
            raise ValueError(('European entrants differ', year))
        return entries

    entries = compare(pages)
    for key, page in pages.items():
        if not key.startswith(('champions-league-', 'europe', 'kicker')):
            continue
        altered = re.sub(rb'("startDate"\s*:\s*")\d{4}-\d\d-\d\d', rb'\g<1>2000-01-01', page, count=1)
        if altered == page:
            raise AssertionError(('No match changed', key))
        try:
            if key.startswith('kicker'):
                domestic(year, field, lambda k, _: altered if k == key else pages[k])
            else:
                compare({**pages, key: altered})
        except ValueError:
            continue
        raise AssertionError(('Changed fixture accepted', year, key))

    clubs = field['clubs']
    dates = {c: sorted(d for r in field['rounds'] for d, a, b in r if i in (a, b)) for i, c in enumerate(clubs)}
    moves = []
    # Matchday eight must start together for the entire field. A club
    # playing on 27 January cannot take part the next evening. Try the
    # Wednesday already used for the other postponed Bundesliga game.
    if year == 2025:
        for day, a, b in field['rounds'][15]:
            if day != '2026-01-27':
                continue
            for team in (clubs[a], clubs[b]):
                if any(near(d, '2026-03-04') for d in dates[team]):
                    raise ValueError(('No room to move postponed game', team))
                dates[team].remove(day)
                dates[team].append('2026-03-04')
            moves.append([clubs[a], clubs[b]])
        if moves != [['St. Pauli', 'Leipzig'], ['Werder Bremen', 'Hoffenheim']]:
            raise ValueError(('Changed postponements', moves))

    expected = read('scripts/data/germanCupLeaguePhaseWindows.json')[str(year)]
    windows = []
    for index, n in enumerate(rounds):
        games, entries = entries[:n], entries[n:]
        days = sorted({d for _, d in games})
        cutoffs = {}
        restricted = {}
        for c in clubs:
            allowed = [d for d in days if not any(near(d, other) for other in dates[c])]
            if not allowed or any(c in p and d not in allowed for p, d in games):
                raise ValueError(('European conflict', year, index, c, days))
            if allowed != days:
                restricted[c] = allowed
            played = {sum(d < slot for d in dates[c]) for slot in allowed}
            if len(played) != 1:
                raise ValueError(('League cutoff varies', year, c, index))
            count, = played
            if count != expected['europe'][index]:
                cutoffs[c] = count
        actual = {c: d for p, d in games for c in p if c in clubs} if index < 8 else {}
        windows.append(dict(dates=days, exceptions=cutoffs, restricted=restricted, actual=actual))
    if entries or len(windows) != 17 or len(windows[7]['dates']) != 1:
        raise ValueError(('European rounds incomplete', year))
    for slot in cup:
        for c in slot.get('pair', clubs):
            if c not in clubs:
                continue
            allowed = [d for d in slot['dates'] if d not in slot.get('unavailable', {}).get(c, [])]
            if not allowed or any(near(d, other) for d in allowed for other in dates[c]):
                raise ValueError(('Domestic conflict', year, c, slot))
            if any(near(d, day) for d in allowed for w in windows for day in w['dates']):
                raise ValueError(('European and domestic overlap', year, c, slot))
        # Additional cutoffs apply only to an entrant whose postponed game moved.
        alternate = {c: sum(d < slot['dates'][0] for d in ds) for c, ds in dates.items()
                     if c in slot.get('pair', clubs) and sum(d < slot['dates'][0] for d in ds)
                     != slot['exceptions'].get(c, slot['afterLeague'])}
        if alternate:
            slot['ifQualified'] = alternate
    print(year, '189 European fixtures, 31 later cup ties, 18 changed dates rejected', file=sys.stderr)
    return dict(cup=cup, europe=windows, conditionalMoves=moves)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--extra', type=Path)
    args = parser.parse_args()
    if bool(args.source) != bool(args.extra):
        parser.error('Use --extra with --source')
    result = {y: verify(y, args.source, args.extra) for y in (2024, 2025)}
    print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
