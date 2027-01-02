"""Verify both leg dates, teams and scores for the 15 Spanish slots.

Run from the project root. Use --source with the same offline pages as
germanOpeningFields.py or --fetch to read the published match reports.
"""
import argparse
from ast import literal_eval
from datetime import date
import gzip
from html import unescape
import json
from pathlib import Path
import re
from urllib.request import urlopen


NAMES = {
    'Red Bull Salzburg': ('RB Salzburg',), 'Valencia': ('FC Valencia', 'Valencia CF'),
    'Hamburg': ('Hamburger SV',), 'Osasuna': ('CA Osasuna', 'CA Osasuna (Pamplona)'),
    'Sevilla': ('FC Sevilla', 'Sevilla FC'), 'AEK Athens': ('AEK Athen', 'AEK (Athinai)'),
    'Elfsborg': ('IF Elfsborg', 'IF Elfsborg (Borås)'), 'Barcelona': ('FC Barcelona',),
    'Wisła Kraków': ('Wisla Krakau', 'Wisla Kraków'), 'Schalke 04': ('FC Schalke 04',),
    'Atletico Madrid': ('Atlético Madrid',), 'Braga': ('Sporting Braga', 'SC Braga'),
    'Odense': ('Odense BK', 'OB (Odense)'), 'Villarreal': ('FC Villarreal', 'Villarreal CF'),
    'Malaga': ('FC Malaga', 'Málaga CF'), 'Lyon': ('Olympique Lyon', 'Olympique Lyonnais'),
    'Real Sociedad': ('Real Sociedad San Sebastian',), 'Napoli': ('SSC Neapel',),
    'Monaco': ('AS Monaco',), 'İstanbul Başakşehir': ('Istanbul Basaksehir FK',),
}
ALIASES = {name: team for team, names in NAMES.items() for name in names}


def club(name):
    return ALIASES.get(name, name)


def fixtures(page, year):
    page_text = page.decode()
    start = 0
    for script in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', page_text, re.S):
        if '"SportsEvent"' not in script[1]:
            continue
        data = json.loads(script[1])
        day = date.fromisoformat(data['startDate'][:10])
        home, away = (club(data[key]['name']) for key in ('homeTeam', 'awayTeam'))
        cell, start = page_text[start:script.start()], script.end()
        scores = re.findall(r'__scoreHolder__score">(\d+)</div>', cell)
        if day.year != year or data['@type'] != 'SportsEvent' or len(scores) < 2 or cell.count('scoreBoard__scoreHolder "') != 1:
            raise ValueError((day, home, away, 'ambiguous match'))
        yield day.isoformat(), home, away, int(scores[0]), int(scores[1])


def reports(page):
    text = unescape(re.sub('<[^>]+>', ' ', page.decode('latin-1')))
    for line in text.splitlines():
        match = re.match(r'^(.+?) ([A-Z][a-z]{2}) (.+?) ([A-Z][a-z]{2}) (\d+)-(\d+) (\d+)-(\d+) ', ' '.join(line.split()))
        if match and 'Esp' in (match[2], match[4]):
            # RSSSF prints both scores in the order of the first leg.
            yield club(match[1]), club(match[3]), int(match[5]), int(match[6]), int(match[8]), int(match[7])


def check(read):
    ts = Path('src/lib/soccerEuropeanQualifying.ts').read_text()
    slots = dict((key, literal_eval(value.replace('true', 'True').replace('false', 'False')))
                 for key, value in re.findall(r"^  '(20\d\d-[34])': (\[.*\]),$", ts, re.M))
    js = Path('scripts/qa/spanishSeasons.mjs').read_text()
    samples = literal_eval(js.split('const examples = ', 1)[1].split(';', 1)[0])
    if len(samples) != 15 or len(slots) != 15:
        raise ValueError('Incomplete slot list')
    for year in range(2006, 2018):
        stage = 3 if year < 2009 else 4
        season = f'{year}-{str(year + 1)[-2:]}'
        root = 'https://www.kicker.de/champions-league-qualifikation/spieltag'
        games = list(fixtures(read(f'qual-{year}-{stage}', f'{root}/{season}/{stage}'), year))
        url = f'https://www.rsssf.org/ec/ec{season.replace("-", "")}.html'
        results = list(reports(read(f'rsssf-{year}', url)))
        for draw, rank, home, away, first, second, winner in samples:
            if draw != year:
                continue
            rival, _, host, opening, closing = slots.pop(f'{year}-{rank}')
            played = sorted(row for row in games if set(row[1:3]) == {home, away})
            expected = [(f'{year}-{opening}', home, away, *first), (f'{year}-{closing}', away, home, *second)]
            if played != expected or opening >= closing or (away if host else home) != rival:
                raise ValueError((year, rank, played, expected, rival))
            if results.count((home, away, *first, *second)) != 1:
                raise ValueError((year, rank, 'RSSSF mismatch', home, away))
            print(year, rank, rival, played[0][0], played[1][0], 'advanced', winner)
    if slots:
        raise ValueError(slots)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / (key + '.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    check(source)
