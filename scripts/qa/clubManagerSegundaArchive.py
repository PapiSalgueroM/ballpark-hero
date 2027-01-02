"""Cross-check Spanish second-tier results before linking historical Club Manager divisions.

Use --fetch or --source DIR with 0506.csv, 1011.csv, 1516.csv and 2021.csv
from Football-Data (Date, HomeTeam, AwayTeam, FTHG, FTAG), gzip RSSSF
pages 06.gz, 2011.gz, 2016.gz, 2021.gz and the Marca report decision.gz.
Reads only. This covers regular season results, not squads or play-offs.
"""

import argparse
from collections import defaultdict
import csv
from datetime import datetime
import gzip
import io
from pathlib import Path
import re
import subprocess


# RSSSF to Football-Data, including reserve sides and spelling changes.
TEAMS = {
    "Deportivo Alavés (Vitoria)": "Alaves",
    "Albacete Balompié": "Albacete",
    "AD Alcorcón": "Alcorcon",
    "UD Almería": "Almeria",
    "Bilbao Athletic": "Ath Bilbao B",
    "FC Barcelona B": "Barcelona B",
    "Real Betis Balompié (Sevilla)": "Betis",
    "FC Cartagena": "Cartagena",
    "CD Castellón": "Castellon",
    "RC Celta (Vigo)": "Celta",
    "Ciudad de Murcia": "Ciudad de Murcia",
    "Córdoba CF": "Cordoba",
    "SD Éibar": "Eibar",
    "Elche CF": "Elche",
    "RCD Espanyol (Barcelona)": "Espanol",
    "Racing de Ferrol": "Ferrol",
    "CF Fuenlabrada": "Fuenlabrada",
    "Club Gimnàstic de Tarragona": "Gimnastic",
    "Gimnástic de Tarragona": "Gimnastic",
    "Girona FC": "Girona",
    "Granada CF": "Granada",
    "Hércules CF (Alicante)": "Hercules",
    "SD Huesca": "Huesca",
    "UD Las Palmas": "Las Palmas",
    "CD Leganés": "Leganes",
    "Levante UD (Valencia)": "Levante",
    "UE Llagostera": "Llagostera",
    "UE Lleida": "Lleida",
    "UD Logroñés": "Logrones",
    "Lorca Deportiva": "Lorca",
    "CD Lugo": "Lugo",
    "Málaga CF": "Malaga",
    "Málaga CF B": "Malaga B",
    "RCD Mallorca (Palma de M.)": "Mallorca",
    "CD Mirandés": "Mirandes",
    "Real Murcia": "Murcia",
    "CD Numancia (Soria)": "Numancia",
    "CA Osasuna (Pamplona)": "Osasuna",
    "Real Oviedo": "Oviedo",
    "Polideportivo Ejido": "Poli Ejido",
    "SD Ponferradina": "Ponferradina",
    "Real Madrid CF Castilla": "Real Madrid B",
    "RC Recreativo de Huelva": "Recreativo",
    "Recreativo de Huelva": "Recreativo",
    "CE Sabadell": "Sabadell",
    "UD Salamanca": "Salamanca",
    "Sporting de Gijón": "Sp Gijon",
    "CD Tenerife": "Tenerife",
    "Real Valladolid": "Valladolid",
    "Rayo Vallecano": "Vallecano",
    "Villarreal CF B": "Villarreal B",
    "Xerez CD": "Xerez",
    "Real Zaragoza": "Zaragoza"
}
SEASONS = [(2005, '0506', '06'), (2010, '1011', '2011'), (2015, '1516', '2016'), (2020, '2021', '2021')]
RULING = 'https://www.marca.com/futbol/segunda-division/2020/10/14/5f872fb1268e3e7c668b4615.html'
TABLE_ROW = re.compile(r'^ *(\d+)\. *(.+?) +42 +(\d+) +(\d+) +(\d+) +(\d+)- *(\d+) +(\d+)(?: +.*)?$', re.M)


def standings(page):
    """Read the first 22-team final table. Some editions repeat it after the fixtures."""
    source = page.decode('latin-1').replace('\r', '')
    rows = TABLE_ROW.findall(source)[:22]
    if [int(r[0]) for r in rows] != list(range(1, 23)):
        raise ValueError('Expected all 22 Segunda places in order')
    result = {TEAMS[name]: list(map(int, stats)) for _, name, *stats in rows}
    if len(result) != 22:
        raise ValueError('Duplicate club in Segunda table')
    return result


def check(year, tag, end, read):
    page = read(end + '.gz', f'https://www.rsssf.org/tabless/span{end}.html')
    expected = standings(page)
    games = read(tag + '.csv', f'https://www.football-data.co.uk/mmz4281/{tag}/SP2.csv')
    actual = defaultdict(lambda: [0] * 6)
    pairs = set()
    rulings = 0
    for row in csv.DictReader(io.StringIO(games.decode('utf-8-sig', errors='replace'))):
        home, away = row['HomeTeam'], row['AwayTeam']
        if not (home or away):
            continue
        if home not in expected or away not in expected or home == away or (home, away) in pairs:
            raise ValueError((year, 'Invalid fixture', home, away))
        pairs.add((home, away))
        date = row['Date']
        day = datetime.strptime(date, '%d/%m/%Y' if len(date.split('/')[-1]) == 4 else '%d/%m/%y').date()
        if not ((day.year == year and day.month >= 8) or (day.year == year + 1 and day.month <= 6)):
            raise ValueError((year, 'Out of season', day))
        x, y = int(row['FTHG']), int(row['FTAG'])
        if min(x, y) < 0:
            raise ValueError((year, 'Negative goals', home, away))
        # Keep the played score intact. Only the standings use the awarded result.
        if (day.isoformat(), home, away) == ('2020-10-03', 'Alcorcon', 'Zaragoza'):
            report = read('decision.gz', RULING).decode('latin-1')
            if (x, y) != (0, 0) or 'Competición resuelve el Alcorcón-Zaragoza: 0-3' not in report or 'alineación indebida' not in report:
                raise ValueError('Check the Alcorcón ruling against the played score')
            x, y = 0, 3
            rulings += 1
        for club, scored, conceded in [(home, x, y), (away, y, x)]:
            stats = actual[club]
            stats[0 if scored > conceded else 1 if scored == conceded else 2] += 1
            stats[3] += scored
            stats[4] += conceded
            stats[5] = 3 * stats[0] + stats[1]
    if len(pairs) != 22 * 21 or rulings != int(year == 2020):
        raise ValueError((year, 'Incomplete home and away results or missing ruling'))
    for name, stats in expected.items():
        if actual[name] != stats:
            raise ValueError((year, name, 'Computed', actual[name], 'Recorded', stats))
    return len(pairs), len(actual), rulings


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument('--source', type=Path)
    choice.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    def read(name, url):
        if args.source:
            raw = (args.source / name).read_bytes()
            return gzip.decompress(raw) if name.endswith('.gz') else raw
        return subprocess.check_output(['curl', '-fsSL', '--compressed', '--max-time', '35', url])

    for season in SEASONS:
        fixtures, clubs, awards = check(*season, read)
        print(season[0], fixtures, 'fixtures,', clubs, 'clubs,', awards, 'awarded results')
