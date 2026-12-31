"""Check the last two Champions League group years against the local league.

Use --fetch or --source DIR (European and kickerN-YEAR.gz files) plus
--cups DIR (YEAR-official-N.gz files). --runtime emits only calendar data.
No score, winner or knockout opponent from Europe goes into the simulator.
"""
import argparse
from collections import Counter
from datetime import date
import gzip
import json
from pathlib import Path
import re
import subprocess
import sys

from buildGermanEurope2018 import check_mutations, prepare, read
from buildGermanMatchWindows import slot
from germanCup2018 import STAGES, cross_check, dfb, domestic_pair
from germanEuropeanWindows2018 import audit
from testGermanCupWindows import changed


def near(first, second):
    return abs((date.fromisoformat(first) - date.fromisoformat(second)).days) < 2


def domestic(year, field, load):
    """Check both ends of the tie and the date, even for spread-out rounds."""
    clubs = field['clubs']
    days = {c: [d for r in field['rounds'] for d, a, b in r if i in (a, b)] for i, c in enumerate(clubs)}
    early = 'Early' if year < 2024 else ''
    opening = read(f'scripts/data/germanCupOpeningDates{early}.json')[str(year)]
    late = opening[-1][2]
    format_name = 'Season' if year < 2024 else 'LeaguePhase'
    expected = read(f'scripts/data/germanCup{format_name}Windows.json')[str(year)]
    for team in clubs:
        if any(near(d, late) for d in days[team]) or sum(d < late for d in days[team]) != expected['late']:
            raise ValueError(('Unsafe alternate Supercup slot', year, team))

    rows = []
    for index, stage in enumerate(STAGES, 2):
        slug = '2023-2024' if year == 2023 else f'{year}-{str(year + 1)[-2:]}'
        url = f'https://datencenter.dfb.de/datencenter/dfb-pokal/{slug}/{stage}'
        raw = load(f'dfb{index}', url)
        parts = re.split(rb'(?=\d{2}\.\d{2}\.\d{4} \d{2}:\d{2} Uhr)', raw)[1:]
        games = sorted((d, *domestic_pair(*p)) for part in parts for p, d in dfb(part, int(part[6:10])))
        if len(games) != 2 ** (6-index) or len({c for _, a, b in games for c in (a, b)}) != 2*len(games):
            raise ValueError(('Incomplete draw', year, index))
        cross_check(year, index, games, load)
        # Default to the first midweek. A later date needs the original
        # pairing, including the rearranged Saarbrücken quarter-final.
        groups = []
        for game in games:
            if not groups or not near(game[0], groups[-1][0][0]):
                groups.append([])
            groups[-1].append(game)

        def window(matches, pair=None):
            dates = sorted({d for d, _, _ in matches})
            counts = {club: sum(d < dates[0] for d in games) for club, games in days.items()}
            common = Counter(counts.values()).most_common(1)[0][0]
            exceptions = {c: n for c, n in counts.items() if n != common}
            # The 6 February tie belongs only to Leverkusen and Stuttgart.
            # Mainz and Union play each other the next day.
            unavailable = {c: [day for day in dates if any(near(day, d) for d in days[c])]
                           for c in clubs if pair is None or c in pair}
            restricted = {c: ds for c, ds in unavailable.items() if ds}
            if restricted:
                # The Thursday semi-final ran the day before Leipzig
                # played Union. Only Wednesday works for either of them.
                if (year, index) != (2025, 5) or restricted != {
                        'Leipzig': ['2026-04-23'], 'Union Berlin': ['2026-04-23']}:
                    raise ValueError(('Clash with league fixtures', year, dates))
                if any(d in restricted.get(c, []) for d, a, b in matches for c in (a, b)):
                    raise ValueError(('Clash in original draw', year, index))
            row = dict(round=index, dates=dates, afterLeague=common, exceptions=exceptions)
            if restricted:
                row['unavailable'] = restricted
            return row

        first = window(groups[0])
        if first['afterLeague'] != expected['later'][index-2]:
            raise ValueError(('Changed default cup cutoff', year, index))
        rows.append(first)
        for group in groups[1:]:
            for fixture in group:
                rows.append(dict(window([fixture], fixture[1:]), pair=list(fixture[1:])))
    if sum('pair' in r for r in rows) != (4 if year == 2022 else 2):
        raise ValueError(('Unexpected extra dates', year))
    return rows


def verify(year, source, cups):
    field = read('src/data/bundesligaFixtures2022.json')[str(year)]
    european = audit(year, source)
    pages = {}

    def load(key, url):
        if key not in pages:
            if source:
                path = (cups / f'{year}-official-{key[3:]}.gz' if key.startswith('dfb')
                        else source / f'{key}-{year}.gz')
                pages[key] = gzip.decompress(path.read_bytes())
            else:
                pages[key] = subprocess.check_output(['curl', '-fsSL', '--max-time', '40', url])
        return pages[key]

    cup = domestic(year, field, load)
    for key, page in pages.items():
        altered = (changed(key, page) if key.startswith('dfb') else
                   re.sub(rb'("startDate"\s*:\s*")\d{4}-\d\d-\d\d', rb'\g<1>2000-01-01', page, count=1))
        if altered == page:
            raise AssertionError(('No fixture changed', key))
        try:
            domestic(year, field, lambda k, _: altered if k == key else pages[k])
        except ValueError:
            continue
        raise AssertionError(('Bad cup date accepted', year, key))
    windows = european['windows']
    entrants = read('src/data/germanChampionsLeagueEntries.json')[str(year)]
    if any(sorted(w['actual']) != entrants for w in windows[:6]):
        raise ValueError(('Group entrants changed', year))
    data = prepare(year, european, field, cup)
    check_mutations(year, european, field, cup)
    # An alternate Supercup participant uses the Wednesday of the late
    # round, which must still leave a free day before a European game.
    late = read('scripts/data/germanCupOpeningDatesEarly.json')[str(year)][-1][2]
    if near(late, windows[0]['dates'][0]):
        raise ValueError(('Late cup tie clashes with group game', year))
    dates = [dict(round=w['round'], **slot(w),
                  **{k: w[k] for k in ('exceptions', 'pair') if w.get(k)}) for w in cup]
    print(year, 'checked 31 domestic and 125 European fixtures, 18 clubs,',
          len(pages), 'cup mutations and eight calendar mutations', file=sys.stderr)
    return dict(european, cup=cup), dict(data, domestic=dates)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--cups', type=Path)
    parser.add_argument('--runtime', action='store_true')
    args = parser.parse_args()
    if bool(args.source) != bool(args.cups):
        parser.error('Include --cups with --source')
    rows = {y: verify(y, args.source, args.cups)[int(args.runtime)] for y in (2022, 2023)}
    print(json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
