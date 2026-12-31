"""Compare Germany's 2008-09 to 2017-18 domestic dates after round one.

The DFB records and the independent RSSSF German season archives list all
31 pairings. Use --fetch or --source DIR for local copies of each page.
"""
import argparse
from collections import Counter
from datetime import date, datetime
import gzip
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupOpeningDates import club, dfb
from germanGroupWindows import domestic_pair


NAMES = {
    'Schweinfurt 05': '1. FC Schweinfurt 05',
    'Reutlingen': 'SSV Reutlingen', 'Wormatia Worms': 'VfR Wormatia Worms', 'Chemnitz': 'Chemnitzer FC',
    'FSV Mainz 05': 'Mainz', 'B. Mönchengladbach': 'Gladbach', 'Greuther Fürth': 'Greuther Furth',
    'Schalke': 'Schalke 04', 'RW Oberhausen': 'Rot-Weiß Oberhausen', 'Lübeck': 'VfB Lübeck',
    'Ahlen': 'Rot Weiss Ahlen', 'Koblenz': 'TuS Koblenz',
}
STAGES = ['2-runde', 'achtelfinale', 'viertelfinale', 'halbfinale', 'finale']


def independent(year, raw):
    def name(value):
        text = value.strip()
        return NAMES.get(text, club(text))

    text = raw.decode('latin-1').split('DFB Pokal')[-1].split('Round 2')[1]
    text = text.split('Second Level')[0].split('</pre>')[0]
    day = None
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        if year >= 2010 and line.startswith('(') and day and day[5:7] == '05':
            continue  # scorer notes under the final
        if line in ('1/8 Finals', 'Quarterfinals', 'Semifinals'):
            day = None
            continue
        header = re.fullmatch(r'(?:Final )?\[([A-Z][a-z]{2}) (\d+)(?:, Berlin)?\]', line)
        if header:
            month, number = header.groups()
            calendar_year = year if month in ('Sep', 'Oct', 'Dec') else year + 1
            day = datetime.strptime(f'{calendar_year} {month} {number}', '%Y %b %d').date().isoformat()
            continue
        if not day:
            raise ValueError('Missing day')
        home, away = re.split(r'\s+\d+-\d+\s+', line.split('[')[0])
        yield day, *domestic_pair(name(home), name(away))


def check(year, read):
    archive = 'duit09' if year == 2008 else f'duit{year + 1}'
    alternative = sorted(independent(year, read('cup-rsssf', f'https://www.rsssf.org/tablesd/{archive}.html')))
    field = json.loads(Path('src/data/bundesligaFixtures.json').read_text())[str(year)]
    league = [(day, field['clubs'][a], field['clubs'][b]) for r in field['rounds'] for day, a, b in r]
    if len(league) != 306 or len(set(league)) != 306:
        raise ValueError('Incomplete league')
    official = []
    records = []
    for index, stage in enumerate(STAGES, 2):
        url = f'https://datencenter.dfb.de/datencenter/dfb-pokal/{year}-{year + 1}/{stage}'
        raw = read(f'dfb{index}', url)
        if year == 2010 and index == 3:
            # Six games in December and two delayed until January.
            games = re.split(rb'(?=\d{2}\.\d{2}\.\d{4} \d{2}:\d{2} Uhr)', raw)[1:]
            matches = sorted((d, *domestic_pair(*p)) for game in games for p, d in dfb(game, int(game[6:10])))
            if Counter(d for d, _, _ in matches) != {'2010-12-21': 2, '2010-12-22': 4, '2011-01-19': 2}:
                raise ValueError('Unexpected winter draw')
        else:
            calendar_year = year if index == 2 or (index == 3 and year not in (2008, 2014, 2016)) else year + 1
            matches = sorted((d, *domestic_pair(*p)) for p, d in dfb(raw, calendar_year))
        if len(matches) != 2 ** (6 - index) or len({t for _, a, b in matches for t in (a, b)}) != 2 * len(matches):
            raise ValueError(('Incomplete draw', index))
        official.extend(matches)
        if year == 2010 and index == 3:
            windows = matches[:6], matches[6:]
            if windows[1] != [('2011-01-19', 'Kickers Offenbach', 'Nurnberg'),
                              ('2011-01-19', 'TuS Koblenz', 'Kaiserslautern')]:
                raise ValueError('Unexpected delayed round of 16')
        elif year == 2016 and index == 4:
            # Lotte v Dortmund took place two weeks after the other ties.
            if matches[-1] != ('2017-03-14', 'Sportfreunde Lotte', 'Dortmund'):
                raise ValueError('Unexpected delayed quarter-final')
            windows = matches[:3], matches[3:]
        else:
            windows = (matches,)
        for window in windows:
            dates = sorted({d for d, _, _ in window})
            if len(dates) > 2 or (date.fromisoformat(dates[-1]) - date.fromisoformat(dates[0])).days > 1:
                raise ValueError(('Unexpected cup window', dates))
            before = {c: sum(d < dates[0] and c in (a, b) for d, a, b in league) for c in field['clubs']}
            count = max(before.values(), key=list(before.values()).count)
            exceptions = {c: n for c, n in before.items() if n != count}
            close = [[d, h, a] for d, h, a in league
                     if min(abs((date.fromisoformat(d) - date.fromisoformat(t)).days) for t in dates) < 2]
            records.append(dict(round=index, games=len(window), dates=dates, afterLeague=count,
                                exceptions=exceptions, conflicts=close))
    # Two neutral finals in Berlin have the sides listed in reverse
    # order. Require both exact entries before checking the other ties.
    if year in (2016, 2017):
        day, a, b = ('2017-05-27', 'Frankfurt', 'Dortmund') if year == 2016 else ('2018-05-19', 'Bayern Munich', 'Frankfurt')
        if official[-1] != (day, a, b) or alternative[-1] != (day, b, a):
            raise ValueError('Unexpected Berlin final')
        official, alternative = official[:-1], alternative[:-1]
    if official != alternative:
        raise ValueError(('Teams or dates differ', year, set(official) ^ set(alternative)))
    return records


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start', type=int, default=2008, choices=range(2008, 2018, 2),
                        help='First year of the two seasons to check')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    def read(key, url):
        if args.source:
            return gzip.decompress((args.source / f'{key}-{year}.gz').read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    output = {}
    for year in range(args.start, args.start + 2):
        output[year] = check(year, read)
    print(json.dumps(output, indent=2, ensure_ascii=False))
