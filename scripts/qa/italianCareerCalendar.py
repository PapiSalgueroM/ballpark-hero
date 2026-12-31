"""Rebuild the Italian player career calendar. Pass --write only to regenerate.
Save gzip copies of www.bdfutbol.com/es/t/tita2015-16.html as b2015.gz
and www.football-data.co.uk/mmz4281/1516/I1.csv as f2015.gz, etc.
Include 2004/05 for opening strength. Scores never go into the game.
"""
import argparse
import csv
from datetime import datetime
import gzip
from itertools import permutations
import json
from pathlib import Path
import re

NAMES = {'ChievoVerona': 'Chievo Verona', 'Chievo': 'Chievo Verona', 'Verona': 'Hellas Verona',
         'Inter': 'Inter Milan', 'Milan': 'AC Milan', 'Spal': 'SPAL'}

# Original day, second archive day, decision. For games stopped in progress
# use the day they finished. The sim plays one whole match on that day.
EXCEPTIONS = {
    (2005, 'Cagliari', 'Fiorentina'): ('2006-03-12', '2006-03-22', 'finish'),
    (2008, 'Roma', 'Sampdoria'): ('2008-10-29', '2009-01-14', 'finish'),
    (2010, 'Chievo Verona', 'Genoa'): ('2011-01-23', '2011-01-22', 'original'),
    (2011, 'Catania', 'Roma'): ('2012-01-14', '2012-02-08', 'finish'),
    (2011, 'Roma', 'Inter Milan'): ('2012-02-05', '2012-02-04', 'original'),
    (2012, 'AC Milan', 'Bologna'): ('2013-01-20', '2013-01-19', 'original'),
    (2023, 'Udinese', 'Roma'): ('2024-04-14', '2024-04-25', 'finish'),
    (2024, 'Fiorentina', 'Inter Milan'): ('2024-12-01', '2025-02-06', 'finish'),
}


def name(s):
    return NAMES.get(s, s)


def plain(s):
    return ' '.join(re.sub('<[^>]*>', ' ', s).split())


def season(folder, year):
    with gzip.open(folder / f'b{year}.gz', 'rt', encoding='utf8') as source:
        page = source.read()
    prior = []
    for t in re.findall(r'<tr[^>]*>(.*?)</tr>', page, re.S):
        if 'p.php?id=' in t:
            continue
        m = re.fullmatch(r'(\d+) (.+?) -?\d+\** 38 (?:\d+ ){6,7}\d+', plain(t))
        if m:
            assert int(m[1]) == len(prior) + 1, (year, m[0])
            prior.append(name(m[2]))
    assert len(prior) == len(set(prior)) == 20, (year, prior)
    # The league table in the archive excludes the survival playoff.
    if year == 2022:
        assert prior[16:18] == ['Spezia', 'Hellas Verona']
        prior[16:18] = ['Hellas Verona', 'Spezia']
    clubs = sorted(prior)
    dates = {}
    with gzip.open(folder / f'f{year}.gz', 'rt', encoding='latin1') as file:
        for row in csv.DictReader(file):
            if not row['HomeTeam']:
                continue
            pair = name(row['HomeTeam']), name(row['AwayTeam'])
            assert pair not in dates
            fmt = '%d/%m/%y' if len(row['Date']) == 8 else '%d/%m/%Y'
            dates[pair] = datetime.strptime(row['Date'], fmt).date().isoformat()
    assert dates.keys() == set(permutations(clubs, 2)), year
    rounds = [[] for _ in range(38)]
    changed = {}
    for n, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", page, re.S):
        if 'p.php?id=' not in row:
            continue
        d, h, _, a = [plain(col) for col in row.split('</td>')[:4]]
        pair = name(h), name(a)
        first = datetime.strptime(d, '%d/%m/%Y').date().isoformat()
        other = dates.pop(pair)
        key = (year, *pair)
        if first != other:
            assert EXCEPTIONS[key][:2] == (first, other), (key, first, other)
            changed[key] = EXCEPTIONS[key]
        day = other if key in changed and changed[key][2] == 'finish' else first
        assert f'{year}-08-01' <= day <= f'{year + 1}-08-02' and 1 <= int(n) <= 38
        # 2019/20 ran through the first weekend of August 2020.
        assert int(day[:4]) == year + int(day[5:7] < '08' or (year == 2019 and day[5:7] == '08' and n == '38'))
        rounds[int(n) - 1].append(day[5:7] + day[8:] + ''.join(chr(97 + clubs.index(c)) for c in pair))
    assert not dates and changed == {k: v for k, v in EXCEPTIONS.items() if k[0] == year}
    for games in rounds:
        assert sorted(''.join(g[4:] for g in games)) == list('abcdefghijklmnopqrst')
    return prior, clubs, [' '.join(sorted(games)) for games in rounds]


def main(folder, write):
    out = {}
    previous = None
    for year in range(2004, 2026):
        table, clubs, rounds = season(folder, year)
        if previous:
            out[year] = dict(clubs=clubs, rounds=rounds, prior=previous)
        previous = table
    dest = Path('src/data/italianCareerCalendar.json')
    result = json.dumps(out, ensure_ascii=False, indent=2) + '\n'
    if write:
        dest.write_text(result)
    assert dest.read_text() == result
    print('21 seasons, 420 club slots, 7980 fixtures, eight reviewed dates. Prior season strength only.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    main(args.folder, args.write)
