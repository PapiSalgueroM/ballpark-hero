"""Compare DFB and independent first-round dates to the game's ordered home and away pairs.

Run from the repository root. Pass a directory of downloaded YEAR-dfb.html and
YEAR-rsssf.html files or use --fetch. With --earlier, use YEAR-kicker instead
of YEAR-rsssf.html to verify 2022-23 and 2023-24, including September ties.
Output contains only teams and local dates. No historical result enters the game.
"""
import argparse
import ast
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
from urllib.request import urlopen

# Exact aliases seen in the source documents. In particular, preserve the
# distinction between Lok Leipzig and Leipzig and the two Lübeck teams.
ALIASES = {
    "TSV 1860 München": "1860 München", "SpVgg Unterhaching": "Unterhaching",
    "1. FC Kaan-Marienborn": "1. FC Kaan-Marienborn 07", "BSV SW Rehden": "BSV Rehden",
    "BW Lohne": "Blau-Weiß Lohne", "Bayer 04 Leverkusen": "Leverkusen",
    "Bor. Mönchengladbach": "Gladbach", "FC Teutonia Ottensen": "Teutonia 05 Ottensen",
    "FV Engers": "FV Engers 07", "SV Straelen": "SV 19 Straelen",
    "SpVgg Bayreuth": "SpVgg Oberfranken Bayreuth", "Rostocker FC": "Rostocker FC 1895",
    "FC St. Pauli": "St. Pauli", "Sankt Pauli": "St. Pauli",
    "FC Würzburger Kickers": "Würzburger Kickers", "TSG Hoffenheim": "Hoffenheim",
    "SV Wehen Wiesbaden": "Wehen Wiesbaden", "1. FSV Mainz 05": "Mainz",
    "SSV Ulm 1846 Fussball": "Ulm", "Ulm 1846": "Ulm",
    "FC Bayern München": "Bayern Munich", "Bayern München": "Bayern Munich",
    "SpVgg Greuther Fürth": "Greuther Furth", "Schott Mainz": "TSV Schott Mainz",
    "Borussia Mönchengladbach": "Gladbach", "Borussia M'gladbach": "Gladbach",
    "1. FC Union Berlin": "Union Berlin", "VfL Osnabrück": "Osnabrück", "SC Freiburg": "Freiburg",
    "VfR Aalen": "Aalen", "FC Schalke 04": "Schalke 04", "FC Ingolstadt": "FC Ingolstadt 04",
    "Ingolstadt 04": "FC Ingolstadt 04", "1. FC Kaiserslautern": "Kaiserslautern",
    "RB Leipzig": "Leipzig", "1. FC Heidenheim": "Heidenheim",
    "Phönix Lübeck": "1. FC Phönix Lübeck",
    "Borussia Dortmund": "Dortmund", "Hannover": "Hannover 96", "1. FC Saarbrücken": "Saarbrücken",
    "1. FC Nürnberg": "Nurnberg", "Nürnberg": "Nurnberg",
    "Viktoria 1889 Berlin": "FC Viktoria 1889 Berlin", "FC Augsburg": "Augsburg",
    "VfV 06 Hildesheim": "VfV Borussia 06 Hildesheim", "SV Elversberg": "Elversberg",
    "SV Sandhausen": "Sandhausen", "1. FC Köln": "Koln", "Köln": "Koln",
    "SC Paderborn 07": "Paderborn", "Teutonia Ottensen": "Teutonia 05 Ottensen",
    "SV Darmstadt 98": "Darmstadt", "Darmstadt 98": "Darmstadt",
    "Hansa Rostock": "FC Hansa Rostock", "Hertha BSC": "Hertha Berlin", "VfL Bochum": "Bochum",
    "Meppen": "SV Meppen", "Hamburger SV": "Hamburg", "Karlsruher SC": "Karlsruhe",
    "1. FC Magdeburg": "Magdeburg", "VfL Wolfsburg": "Wolfsburg",
    "Eintracht Braunschweig": "Braunschweig", "Eintracht Frankfurt": "Frankfurt",
    "VfB Stuttgart": "Stuttgart", "FC Carl Zeiss Jena": "Carl Zeiss Jena",
    "Bayer Leverkusen": "Leverkusen", "Sonnenhof Großaspach": "SG Sonnenhof Großaspach",
    "FC Gütersloh 2000": "FC Gütersloh", "BFC Dynamo (Berlin)": "BFC Dynamo",
    "Viktoria Köln": "FC Viktoria Köln", "Engers": "FV Engers 07",
    "Lok Leipzig": "1. FC Lok Leipzig", "Eintracht 1949 Potsdam": "RSV Eintracht 1949",
    "Schweinfurt": "1. FC Schweinfurt 05",
}


def club(name):
    clean = unescape(name.strip())
    return ALIASES.get(clean, clean)


def dfb(source, year):
    # The data-liveticker-time value is the beginning of pre-match
    # coverage. Take the visible local match date instead.
    rows = re.split(r'(\d{2}\.\d{2}\.\d{4}) \d{2}:\d{2} Uhr', source.decode('utf-8'))
    for stamp, row in zip(rows[1::2], rows[2::2]):
        day, month, season = map(int, stamp.split('.'))
        if season != year:
            raise ValueError(stamp)
        home, away = re.findall(r'alt="Vereinslogo ([^"]+)"', row)
        yield (club(home), club(away)), date(year, month, day).isoformat()


def rsssf(source, year):
    section = source.decode('latin1').split('name="dfbpokal"', 1)[1].split('Round 1', 1)[1].split('Round 2', 1)[0]
    stamp = None
    for line in section.splitlines():
        header = re.fullmatch(r'\[Aug (\d+)\]', line.strip())
        if header:
            stamp = date(year, 8, int(header[1])).isoformat()
        elif line.strip():
            if not stamp:
                raise ValueError(line)
            home, away = re.split(r'\s+\d+-\d+\s+', line.split('[')[0])
            yield (club(home), club(away)), stamp


def kicker(source, year):
    for body in re.findall(r'<script type="application/ld\+json">(.*?)</script>', source.decode('utf-8'), re.S):
        if '"SportsEvent"' not in body:
            continue
        event = json.loads(body)
        stamp = date.fromisoformat(event['startDate'][:10])
        if event['@type'] != 'SportsEvent' or stamp.year != year:
            raise ValueError(event.get('name'))
        yield (club(event['homeTeam']['name']), club(event['awayTeam']['name'])), stamp.isoformat()


def compare(fixtures, official, independent):
    if len(fixtures) != 32 or len({c for pair in fixtures for c in pair}) != 64:
        raise ValueError('Invalid opening field')
    for rows in (official, independent):
        if len(rows) != 32 or set(dict(rows)) != set(fixtures):
            raise ValueError(('Incorrect pairs', set(dict(rows)) ^ set(fixtures)))
    dates = dict(official)
    if dates != dict(independent):
        raise ValueError('The sources disagree on a match date')
    return [[home, away, dates[(home, away)]] for home, away in fixtures]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument('--source', type=Path)
    inputs.add_argument('--fetch', action='store_true')
    parser.add_argument('--earlier', action='store_true')
    args = parser.parse_args()
    source = Path('src/data/soccerGermanCup.ts').read_text(encoding='utf-8')
    output = {}
    for year in ((2022, 2023) if args.earlier else (2024, 2025)):
        def read(provider, url):
            if args.source:
                suffix = '' if provider == 'kicker' else '.html'
                return (args.source / f'{year}-{provider}{suffix}').read_bytes()
            with urlopen(url, timeout=30) as response:
                return response.read()

        season = f'{year}-{str(year+1)[2:]}'
        slug = '2023-2024' if year == 2023 else season
        first = read('dfb', f'https://datencenter.dfb.de/datencenter/dfb-pokal/{slug}/1-runde')
        if args.earlier:
            second = read('kicker', f'https://www.kicker.de/dfb-pokal/spieltag/{season}/1')
        else:
            second = read('rsssf', f'https://www.rsssf.org/tablesd/duit{year+1}.html')
        pairs = ast.literal_eval(source.split(f'  {year}: ', 1)[1].split('\n  ],', 1)[0] + ']')
        fixtures = [tuple(pair) for pair in pairs]
        official = list(dfb(first, year))
        secondary = list(kicker(second, year) if args.earlier else rsssf(second, year))
        output[year] = compare(fixtures, official, secondary)
        # A displaced game or reversed venue must fail even if all 64 clubs remain.
        pair, day = official[-1]
        for fault in [(pair, official[0][1]), (pair[::-1], day)]:
            try:
                compare(fixtures, official[:-1] + [fault], secondary)
            except ValueError:
                continue
            raise AssertionError(fault)
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
