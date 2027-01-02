"""Verify the 2005-06 to 2007-08 German cup and European knockout dates independently.

Run with --fetch or --source DIR from the repo root. The first two cup
rounds and the groups have separate archives. No score enters game data.
"""
import argparse
from datetime import date, datetime
import gzip
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupOpeningDates import dfb, kicker
from germanGroupWindows import ALIASES, LATER_NAMES, domestic_pair


def pages(year=2005):
    edition = f'{year}-{(year + 1) % 100:02d}'
    results = edition.replace('-', '')
    for n, stage in enumerate(['achtelfinale', 'viertelfinale', 'halbfinale', 'finale'], 3):
        yield f'dfb{n}', f'https://datencenter.dfb.de/datencenter/dfb-pokal/{year}-{year + 1}/' + stage
        yield f'cup{n}', f'https://www.kicker.de/dfb-pokal/spieltag/{edition}/{n}'
    for n in range(7, 11):
        yield f'cl{n}', f'https://www.kicker.de/champions-league/spieltag/{edition}/{n}'
    yield 'rsssf', f'https://www.rsssf.org/ec/ec{results}.html'


def opposite_legs(raw, year=2005):
    # RSSSF prints one line per tie, with a trailing letter for the
    # exceptions to the dates in each round heading.
    text = raw.decode('latin-1')
    names = {**ALIASES, 'SL Benfica (Lisboa)': 'Benfica Lissabon'}

    if year >= 2006:
        names.update(LATER_NAMES)

    def days(value):
        stamps = value.replace(' and ', '|').split('|')
        return [datetime.strptime(f'{year + 1} ' + (s if ' ' in s else stamps[0][:4] + s),
                                  '%Y %b %d').date().isoformat() for s in stamps]

    for key, size in [('c8f', 8), ('cqf', 4), ('csf', 2), ('ccf', 1)]:
        block = re.split(r'<a name="' + key + '"', text, flags=re.I)[1]
        block = re.split(r'<a name=', block, flags=re.I)[0]
        heading = re.search(r'<i>\(([^)]+)\)', block)
        dates = {'': days(heading[1].split(',')[0])}
        dates.update({k: days(v) for k, v in re.findall(r'^([xy]) (\w+ \d+ and (?:\w+ )?\d+) *$', block, re.M)})
        for key_date, first, last in re.findall(r'^([xy]) 1st leg (\w+ \d+), 2nd leg (\w+ \d+)', block, re.M):
            dates[key_date] = days(first + ' and ' + last)
        rows = []
        for line in block.splitlines():
            match = re.match(r'^(\S.+?)\s+[A-Z][a-z]{2}  (.+?)\s+[A-Z][a-z]{2} +\d+-\d+.*?([xy]?) *(?:\d+-\d+p)? *$', line)
            if not match:
                continue
            h, a, marker = match.groups()
            home, away = names.get(h, h), names.get(a, a)
            when = dates[marker]
            rows.append((when[0], home, away))
            if size > 1:
                rows.append((when[1], away, home))
        if len(rows) != (size * 2 if size > 1 else 1):
            raise ValueError(('Unexpected European tie count', key, len(rows)))
        yield sorted(rows)


def check_alternatives(field, records):
    """Test hypothetical cup runs without modifying the archived matches."""
    clubs = field['clubs']
    league = [(date.fromisoformat(day), clubs[h], clubs[a], i)
              for i, r in enumerate(field['rounds'], 1) for day, h, a in r]
    reserved = {date.fromisoformat(d) for r in records for d in r['dates']}
    cases = [
        ('Pokal Semi-final', 'Frankfurt', 'Energie Cottbus', '2008-03-20', '2008-03-22', 25, 24),
        ('Pokal Final', 'Nurnberg', 'Wolfsburg', '2008-04-20', '2008-04-12', 28, 29),
    ]
    for stage, home, away, before, after, number, expected in cases:
        window, = [r for r in records if r['round'] == stage]
        if window['adjacent'] != [[before, home, away]]:
            raise ValueError(('Unexpected adjacent league match', stage))
        original = date.fromisoformat(before), home, away, number
        target = date.fromisoformat(after)
        if target not in {day for day, _, _, i in league if i == number}:
            raise ValueError(('Not the same league round', target))
        alternate = list(league)
        alternate[league.index(original)] = target, home, away, number
        for team in clubs:
            days = {day for day, h, a, _ in alternate if team in (h, a)}
            if len(days) != 34:
                raise ValueError(('Duplicate match date', team))
            if team in (home, away):
                gap = min(abs((target - other).days) for other in (days - {target}) | reserved)
                count = sum(day < date.fromisoformat(window['dates'][0]) for day in days)
                if gap < 3 or count != expected:
                    raise ValueError(('Conflicting alternative', team, gap, count))


def check(read, year=2005):
    urls = dict(pages(year))
    sources = {key: read(key, url) for key, url in urls.items()}
    field = json.loads(Path('src/data/bundesligaFixtures.json').read_text())[str(year)]
    league = [(day, field['clubs'][a], field['clubs'][b]) for r in field['rounds'] for day, a, b in r]
    if len(set(league)) != 306:
        raise ValueError('Incomplete league')
    records = []

    def window(label, rows):
        dates = sorted({day for day, _, _ in rows})
        start, end = dates[0], dates[-1]
        counts = {club: sum(d < start and club in (a, b) for d, a, b in league) for club in field['clubs']}
        prior = set(counts.values())
        clashes = [[day, h, a] for day, h, a in league if start <= day <= end]
        # The two clubs still due to play in this window have an
        # independent, later window to use if they make the last 16.
        detail = {}
        if year == 2007:
            common = max(prior, key=lambda n: list(counts.values()).count(n))
            exceptions = {c: n for c, n in counts.items() if n != common}
            expected = {
                'Last 16 leg 2': {'Energie Cottbus': 21, 'Stuttgart': 21},
                'Later second leg': {'Energie Cottbus': 22, 'Stuttgart': 22},
                'Pokal Final': {'Nurnberg': 28, 'Wolfsburg': 28},
            }
            if exceptions != expected.get(label, {}):
                raise ValueError(('Changed postponement', label, exceptions))
            adjacent = [[d, a, b] for d, a, b in league if d < start or d > end
                        if min(abs((date.fromisoformat(d) - date.fromisoformat(t)).days) for t in dates) == 1]
            detail = dict(exceptions=exceptions, adjacent=adjacent)
        elif year == 2005 and label == 'Last 16 leg 2':
            if clashes != [['2006-03-07', 'Kaiserslautern', 'Stuttgart']] or prior != {23, 24}:
                raise ValueError('Changed March fixture')
        elif len(prior) != 1 or clashes:
            raise ValueError(('Ambiguous league checkpoint', label, prior))
        if (date.fromisoformat(end) - date.fromisoformat(start)).days > 1:
            raise ValueError(('Unexpected match window', label))
        records.append(dict(round=label, games=len(rows), dates=dates, afterLeague=max(prior), clashes=clashes, **detail))

    for i, label in enumerate(['Last 16', 'Quarter-final', 'Semi-final', 'Final'], 3):
        y = year if i == 3 and year <= 2006 else year + 1
        official = sorted((d, *domestic_pair(*p)) for p, d in dfb(sources['dfb' + str(i)], y))
        other = sorted((d, *domestic_pair(*p)) for p, d in kicker(sources['cup' + str(i)], y))
        if official != other or len(official) != 2 ** (6 - i) or len({c for _, h, a in official for c in (h, a)}) != 2 * len(official):
            raise ValueError(('DFB-Pokal pair or date mismatch', i))
        window('Pokal ' + label, official)

    for n, (label, rows) in enumerate(zip(['Last 16', 'Quarter-final', 'Semi-final', 'Final'],
                                          opposite_legs(sources['rsssf'], year), strict=True), 7):
        actual = sorted((d, *p) for p, d in kicker(sources['cl' + str(n)], year + 1))
        count = 1 if n == 10 else 2 ** (11 - n)
        if rows != actual or len(set(rows)) != count:
            raise ValueError(('European pair or date mismatch', label, set(rows) ^ set(actual)))
        if n == 10:
            window(label, rows)
            continue
        first, second = rows[:count // 2], rows[count // 2:]
        if {(h, a) for _, h, a in first} != {(a, h) for _, h, a in second}:
            raise ValueError(('Incorrect return leg', label))
        window(label + ' leg 1', first)
        if year in (2005, 2007) and n == 7:
            late = ('2006-03-14', 'Inter Mailand', 'Ajax Amsterdam') if year == 2005 else (
                '2008-03-11', 'Inter Mailand', 'FC Liverpool')
            if second[-1] != late:
                raise ValueError('Unexpected late second leg')
            window('Later second leg', second[-1:])
            second = second[:-1]
        window(label + ' leg 2', second)
    if year == 2007:
        check_alternatives(field, records)
    return sorted(records, key=lambda r: r['dates'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    parser.add_argument('--year', type=int, choices=(2005, 2006, 2007), default=2005)
    args = parser.parse_args()

    def read(key, url):
        if args.source:
            return gzip.decompress((args.source / (f'{key}-{args.year}.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in check(read, args.year)) + '\n]')
