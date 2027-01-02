"""Rebuild the 2018-22 European chronology for the German matchday checks.

Use --fetch or --source DIR with files named cl-STAGE-YEAR.gz for all DFB
groups and knockout rounds, group_stage-YEAR.gz and knockout_phase-YEAR.gz,
plus uefa-2030150.gz, uefa-2029469.gz and uefa-2032674.gz. No match scores
enter the output. This is a QA reference, separate from the career engine.
"""
import argparse
from collections import Counter
from datetime import date
import gzip
import html
import json
from pathlib import Path
import re
import subprocess
import sys

from germanEuropeanDraw import pots
from germanEuropeanWindows2008 import STAGES, independent, official, uefa_day
from testGermanCupWindows import changed


def check(year, read):
    groups = [game for g in 'abcdefgh' for game in official(year, 'gruppe-' + g, read)]
    rounds = [official(year, stage, read) for stage in STAGES]
    knockout = list(independent(year, 'knockout_phase', read))
    if year == 2019:
        # The neutral final in Lisbon is the sole reversal. UEFA lists
        # Paris first. Keep both expectations, including the DFB ordering.
        link = 'https://www.uefa.com/uefachampionsleague/match/2030150/'
        raw = read('uefa-2030150', link)
        title = html.unescape(re.search('<title>(.*?)</title>', raw.decode())[1])
        day = uefa_day('2030150', read)
        if not re.search(r'Paris .+ Bayern München .*2019/20 Final', title) or day != '2020-08-23':
            raise ValueError('Unexpected UEFA final')
        if rounds[-1] != [(day, 'Bayern Munich', 'Paris Saint-Germain')] or (
                knockout[-1] != (day, 'Paris Saint-Germain', 'Bayern Munich')):
            raise ValueError('Unexpected order in Lisbon')
        rounds[-1] = [knockout[-1]]
    if Counter(knockout) != Counter(sum(rounds, [])):
        raise ValueError(('Different knockout fixtures', year))
    # pots() compares the group fixtures in both directions with the
    # independent list and validates each side against all six flags.
    field = pots(year, read)
    archive = 'bundesligaFixtures2022' if year >= 2022 else 'bundesligaFixtures2018'
    league = json.loads(Path(f'src/data/{archive}.json').read_text())[str(year)]
    clubs = league['clubs']
    matches = [(d, clubs[h], clubs[a]) for r in league['rounds'] for d, h, a in r]
    if len(matches) != 306 or len(set(matches)) != 306:
        raise ValueError(('League incomplete', year))

    def window(stage, games):
        days = sorted({day for day, _, _ in games})
        participants = [team for _, h, a in games for team in (h, a)]
        if len(set(participants)) != 2 * len(games):
            raise ValueError(('Side played twice', year, stage))
        actual = {team: day for day, h, a in games for team in (h, a) if team in clubs}
        counts = {c: sum(d < days[0] and c in (a, b) for d, a, b in matches) for c in clubs}
        common = Counter(counts.values()).most_common(1)[0][0]
        exceptions = {club: n for club, n in counts.items() if n != common}
        close = [[d, h, a] for d, h, a in matches
                 if any(abs((date.fromisoformat(d) - date.fromisoformat(t)).days) < 2 for t in days)]
        return dict(round=stage, games=len(games), dates=days, actual=actual, afterLeague=common,
                    exceptions=exceptions, conflicts=close)

    records = [window(f'Group {i+1}', sorted(groups)[i*16:(i+1)*16]) for i in range(6)]
    for i, games in enumerate(rounds):
        stage = ['Last 16', 'Quarter-final', 'Semi-final', 'Final'][i]
        if i == 3 or (year == 2019 and i > 0):
            records.append(window(stage, games))
            continue
        # The return legs in March and August 2020 belong to different
        # first-leg weeks. Match each pair and keep its own return week.
        half = len(games) // 2
        first, second = sorted(games)[:half], sorted(games)[half:]
        if {(h, a) for _, h, a in first} != {(a, h) for _, h, a in second}:
            raise ValueError(('Missing return', year, stage))
        size = 4 if i == 0 else half
        for leg, fixtures in enumerate([first, second], 1):
            for j in range(0, half, size):
                records.append(window(stage + ' leg ' + str(leg), fixtures[j:j+size]))
    if sum(r['games'] for r in records) != (119 if year == 2019 else 125):
        raise ValueError(('Incomplete European calendar', year))
    return dict(pots=field, windows=records)

def audit(year, source):
    pages = {}

    def read(key, url):
        if key not in pages:
            if source:
                pages[key] = gzip.decompress((source / (key + '.gz')).read_bytes())
            else:
                pages[key] = subprocess.check_output(['curl', '-fsSL', '--max-time', '40', url])
        return pages[key]

    data = check(year, read)
    if len(pages) != (15 if year in (2019, 2020, 2021) else 14):
        raise AssertionError(('Missing source', year))

    def reject(key, altered, verify):
        if pages[key] == altered:
            raise AssertionError(('Changed source not found', key))
        try:
            verify(year, lambda k, url: altered if k == key else pages[k])
        except ValueError:
            return
        raise AssertionError(('Changed source accepted', key))

    for key, raw in pages.items():
        if key.startswith('uefa-'):
            actual = uefa_day(key[5:], read).encode()
            reject(key, raw.replace(actual, b'2000-01-01'), check)
        else:
            reject(key, changed(key, raw), check)
    key = f'group_stage-{year}'
    intro, marker, draw = pages[key].partition(b'Pot 1 (by association rank)')
    if not marker:
        raise AssertionError(('Missing first pot', year))
    reject(key, intro + marker + draw.replace(b'alt="Germany"', b'alt="Portugal"', 1), pots)
    reject(key, intro + marker + draw.replace(b'Pot 2', b'Pot 3', 1), pots)
    print(year, 'checked all dates and teams, rejected', len(pages), 'altered dates and two draw changes', file=sys.stderr)
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    args = parser.parse_args()
    rows = []
    for y in range(2018, 2022):
        data = audit(y, args.source)
        field = json.dumps(data['pots'], ensure_ascii=False, separators=(',', ':'))
        records = ',\n      '.join(json.dumps(w, ensure_ascii=False) for w in data['windows'])
        rows.append(f'  "{y}": {{\n    "pots": {field},\n    "windows": [\n      {records}\n    ]\n  }}')
    print('{\n' + ',\n'.join(rows) + '\n}')
