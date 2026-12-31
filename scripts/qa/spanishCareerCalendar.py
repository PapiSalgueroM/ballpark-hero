"""Compare independent fixture archives. Run with a local source folder, pass --write to regenerate."""
import argparse
import csv
from datetime import date, datetime
from hashlib import sha256
from itertools import permutations
import json
from pathlib import Path
import re

# Each year is the opening year. Filenames follow the two archive URLs.
YEARS = range(2005, 2026)
NAMES = {
    'Alavés': 'Alaves', 'Almeria': 'Almería', 'Athletic': 'Athletic Bilbao', 'Ath Bilbao': 'Athletic Bilbao',
    'Atlético': 'Atletico Madrid', 'Ath Madrid': 'Atletico Madrid', 'Betis': 'Real Betis', 'Cadiz': 'Cádiz',
    'Celta': 'Celta Vigo', 'Espanol': 'Espanyol', 'Hércules': 'Hercules', 'La Coruna': 'Deportivo',
    'Madrid': 'Real Madrid', 'Málaga': 'Malaga', 'Racing': 'Racing Santander', 'Santander': 'Racing Santander',
    'Rayo': 'Rayo Vallecano', 'Vallecano': 'Rayo Vallecano', 'Sociedad': 'Real Sociedad',
    'Sp Gijon': 'Sporting Gijón', 'Sporting': 'Sporting Gijón', 'Valladolid': 'Real Valladolid',
    'celta': 'Celta Vigo', 'Real': 'Real Madrid', 'Villareal': 'Villarreal', 'Xérez': 'Xerez',
    'Gimnástic': 'Gimnàstic de Tarragona', 'Gimnastic': 'Gimnàstic de Tarragona', 'Gimnàstic': 'Gimnàstic de Tarragona', 'Leganes': 'Leganés',
    'Recreativo': 'Recreativo Huelva', 'Recreativo de Huelva': 'Recreativo Huelva', 'Murcia': 'Real Murcia',
    'Cordoba': 'Córdoba', 'Oviedo': 'Real Oviedo',
    'Zaragoza': 'Real Zaragoza', 'Athletic Club': 'Athletic Bilbao', 'Atlético de Madrid': 'Atletico Madrid',
    'Celta de Vigo': 'Celta Vigo', 'Deportivo de La Coruña': 'Deportivo', 'Racing de Santander': 'Racing Santander',
    'Sporting de Gijón': 'Sporting Gijón',
}


def pair(a, b):
    return NAMES.get(a, a), NAMES.get(b, b)


def season(folder, year):
    key = f'{year % 100:02}{(year + 1) % 100:02}'
    # https://www.football-data.co.uk/mmz4281/{key}/SP1.csv
    source = folder / f'{key}.csv'
    actual = {}
    with source.open(encoding='latin-1') as f:
        for row in csv.DictReader(f):
            if not row['HomeTeam']:
                continue
            fixture = pair(row['HomeTeam'], row['AwayTeam'])
            assert fixture not in actual
            day = datetime.strptime(row['Date'], '%d/%m/%y' if len(row['Date']) == 8 else '%d/%m/%Y')
            actual[fixture] = (day.date(), int(row['FTHG']), int(row['FTAG']))
    names = sorted({team for match in actual for team in match})
    assert len(names) == 20 and set(actual) == set(permutations(names, 2))
    # https://www.bdfutbol.com/en/t/t{year}-{next}.html
    third = folder / f'{year}-{key[2:]}.bdf'
    page = third.read_text(encoding='utf-8')
    index = dict(re.findall(r'SE\[(\d+)\]="\d+\|([^"]+)"', page))
    bdf = {}
    matchdays = {}
    for number, raw in re.findall(r'SP\[(\d+)\]\.push\((\{[^}]+\})\)', page):
        m = json.loads(raw)
        fixture = pair(index[m['a1']], index[m['a2']])
        assert fixture not in matchdays
        matchdays[fixture] = int(number)
        result = (datetime.strptime(m['d'], '%d/%m/%Y').date(), int(m['g1']), int(m['g2']))
        bdf[fixture] = result
    assert matchdays.keys() == actual.keys()
    # https://www.rsssf.org/tabless/span{year+1}.html (two digits before 2010)
    archive = folder / f'{year + 1}.html'
    text = archive.read_text(encoding='cp1252').replace('–', '-').replace('Roudn 18', 'Round 18')
    final = re.search(r'^Final \[([A-Za-z]{3}) (\d+),?', text, re.M)
    assert final, year
    final_year = year + (2 if year == 2019 else 1)
    final_date = date(final_year, datetime.strptime(final[1], '%b').month, int(final[2]))
    if year == 2019:
        assert 'Final [Apr 3, 2021' in text
    scheduled = {}
    number = day = None
    # Two editions list the table and cup without the individual league matches.
    has_rounds = year not in {2011, 2025}
    for line in text.splitlines() if has_rounds else []:
        if ' abd ' in line:
            continue
        line = re.sub(r'  +(trouble; result stood|fan due to cardiac arrest)\]', '', line)
        if m := re.match(r'^Round (\d+)\b', line):
            number = int(m[1])
            day = None
        if not number:
            continue
        if m := re.match(r'^(?:Round \d+ +)?\[([A-Z][a-z]{2}) (\d+)', line):
            month = datetime.strptime(m[1], '%b').month
            day = date(year + (month <= 7), month, int(m[2]))
        if m := re.match(r'^([A-Z][^0-9]*?) +(\d+)-(\d+) +(.+?)\s*$', line):
            fixture = pair(m[1], m[4].split(' [')[0].strip())
            assert fixture in actual and fixture not in scheduled and day, (year, line, fixture)
            # Repeated headings in 2005 and 2008. April 2021 used weekend order.
            expected = {31: 33, 32: 31, 33: 32}.get(number, number) if year == 2020 else number
            if year == 2005 and number == 18 and len(scheduled) >= 370:
                expected = 38
            if year == 2008 and number == 3 and len(scheduled) >= 30:
                expected = 4
            assert matchdays[fixture] == expected, (year, fixture, expected, matchdays[fixture])
            scheduled[fixture] = (day, int(m[2]), int(m[3]))
            if len(scheduled) == 380:
                break
    assert not has_rounds or scheduled.keys() == actual.keys()

    # Preserve the published within-day ordering used by the first four
    # calendar editions. BDFutbol supplies round numbers even on late games.
    rounds = [[] for _ in range(38)]
    differences = 0
    for fixture in scheduled or bdf:
        results = [actual[fixture], bdf[fixture]]
        if has_rounds:
            results.append(scheduled[fixture])
        assert len({r[1:] for r in results}) == 1, (year, fixture, results)
        days = [r[0] for r in results]
        used = max(days, key=days.count)
        if len(set(days)) > 1:
            differences += 1
            # Suspended 20 November during play. Count once on completion.
            if year == 2011 and fixture == ('Granada', 'Mallorca'):
                assert days == [date(2011, 12, 7), date(2011, 11, 20)]
                used = days[0]
            else:
                assert days.count(used) >= 2, (year, fixture, days)
            print(year, fixture, used.isoformat(), [d.isoformat() for d in days])
        assert year == used.year - (used.month <= 7)
        h, a = (chr(97 + names.index(team)) for team in fixture)
        rounds[matchdays[fixture] - 1].append(f'{used:%m%d}{h}{a}')
    for i, games in enumerate(rounds):
        assert sorted(''.join(g[-2:] for g in games)) == list('abcdefghijklmnopqrst'), (year, i + 1, games)
    assert differences == {2005: 7, 2007: 2, 2008: 15, 2010: 8, 2011: 1, 2017: 3, 2018: 4, 2019: 6,
                           2020: 1, 2021: 3, 2023: 3, 2024: 10}.get(year, 0), (year, differences)
    print(year, len(actual), final_date, *(sha256(f.read_bytes()).hexdigest() for f in (archive, source)))
    return {'clubs': names, 'rounds': [' '.join(games) for games in rounds], 'final': final_date.isoformat()}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    data = {year: season(args.folder, year) for year in YEARS}
    output = Path(__file__).resolve().parents[2] / 'src/data/spanishCareerCalendar.json'
    content = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    if args.write:
        output.write_text(content, encoding='utf-8')
    else:
        assert output.read_text(encoding='utf-8') == content, output
