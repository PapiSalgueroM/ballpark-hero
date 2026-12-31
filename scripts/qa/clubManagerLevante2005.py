"""Audit the 2005/06 Levante match sheets. No game ratings or registration dates.

Use --fetch, or --source DIR with gzip copies of each source. Use names
previous.gz, team.gz, segunda.gz, 0506.csv.gz, 06.gz and p<match id>.gz.
The annual game market is a fixed snapshot. Candidate IDs require review.
"""
import argparse
import csv
from datetime import datetime
from functools import lru_cache
import gzip
from html import unescape
import io
import json
from pathlib import Path
import re
import subprocess

from clubManagerSegundaArchive import check, standings

DATA = Path(__file__).resolve().parents[1] / 'data' / 'clubManagerLevante2005.json'
BDF = 'https://www.bdfutbol.com/es/'
ALIASES = {
    'Almería': 'Almeria',
    'Castellón': 'Castellon',
    'Gimnàstic de Tarragona': 'Gimnastic',
    'Hércules': 'Hercules',
    'Lorca Deportiva': 'Lorca',
    'Málaga B': 'Malaga B',
    'Polideportivo Ejido': 'Poli Ejido',
    'Racing de Ferrol': 'Ferrol',
    'Real Madrid Castilla': 'Real Madrid B',
    'Recreativo de Huelva': 'Recreativo',
    'Sporting de Gijón': 'Sp Gijon',
}
# Candidate in the 2004/05 list, annual market name and role, next annual club.
# Keep the original role even where it differs from the season archive.
MARKET = [
    (72, "Alberto Rivera", "Central Midfield", "Real Betis Balompié"),
    (1385, "Alexis", "Left-Back", "Levante UD"),
    (189, "Ángel Cuéllar", "Left Winger", "CD Lugo"),
    (569, "Diego Camacho", "Defensive Midfield", "Levante UD"),
    (723, "Fabio Celestini", "Defensive Midfield", "Getafe CF"),
    (745, "Félix Ettien", "Right Winger", "Levante UD"),
    (1049, "Ian Harte", "Left-Back", "Levante UD"),
    (1103, "Iñaki Descarga", "Right-Back", "Levante UD"),
    (1292, "Jofre Mateu", "Left Winger", "RCD Espanyol Barcelona"),
    (1669, "Juan Luis Mora", "Goalkeeper", "Valencia CF"),
    (1674, "Juanma", "Right Winger", "Levante UD"),
    (2232, "Pablo Cavallero", "Goalkeeper", "Levante UD"),
    (2164, "Pablo Pinillos", "Right-Back", "Racing Santander"),
    (2490, "Sergio García", "Centre-Forward", "Real Zaragoza"),
    (2622, "Vladimir Manchev", "Centre-Forward", "Levante UD"),
]


def roster(page):
    result = {}
    for row in re.findall(r"<tr\b[^>]*>.*?</tr>", page, re.S):
        role = re.search(r'<div class="fit (\w+)">', row)
        player = re.search(
            r"href='../j/j(\d+)\.html'><span class='font-weight-bold mr-2 float-left'>([^<]+)</span>"
            r"<span class='d-none d-md-block float-left'>([^<]+)</span>(.*?)</a>", row, re.S)
        if not role or not player:
            continue
        key = int(player[1])
        if key in result:
            raise ValueError(f'Duplicate player {key}')
        fields = [re.sub(r'<[^>]+>', '', v).strip() for v in re.findall(r'<td\b[^>]*>(.*?)</td>', row, re.S)]
        flags = re.findall(r'dot dot-(alta|durant|baixa|filial)\b', player[4])
        result[key] = dict(name=unescape(player[2]), fullName=unescape(player[3]), role=role[1],
                           shirt=int(fields[0]) if fields[0] else None, flags=flags, apps=int(fields[6]),
                           starts=int(fields[7]), unused=int(fields[10]))
    return result


def lineup(page, away, number):
    tables = []
    for table in re.findall(r'<table\b[^>]*>.*?</table>', page, re.S):
        rows = []
        for row in re.findall(r'<tr\b[^>]*>.*?</tr>', table, re.S):
            link = re.search(r'j/j(\d+)\.html', row)
            if link:
                shirt = re.search(r'<td[^>]*>(.*?)</td>', row)[1]
                rows.append((int(link[1]), shirt, 'class="Entra"' in row))
        if rows:
            tables.append(rows)
    if len(tables) != 4:
        raise ValueError(f'Missing lineup or bench in round {number}')
    return tables[int(away)], tables[2 + int(away)]


def sheet(page, away, players, number):
    starters, bench = lineup(page, away, number)
    # Do not silently drop the eighth entry, or allow another exception.
    if len(starters) != 11 or len(bench) != (8 if number == 22 else 7):
        raise ValueError(f'Unexpected team size in round {number}')
    shirts = {}
    seen = set()
    for key, shirt, _ in starters + bench:
        if key in seen or key not in players or shirt != str(players[key]['shirt']):
            raise ValueError(f'Check player {key} in round {number}')
        seen.add(key)
        shirts.setdefault(shirt, []).append(key)
    repeated = {k: sorted(ids) for k, ids in shirts.items() if len(ids) > 1}
    if repeated != ({'17': [1807, 200241]} if number == 22 else {}):
        raise ValueError(f'Check shirt numbers in round {number}')
    return dict(starters=[p for p, _, _ in starters], bench=[p for p, _, _ in bench],
                cameOn=[p for p, _, played in bench if played], disputedShirts=repeated)


def audit(read):
    check(2005, '0506', '06', read)
    table = standings(read('06.gz', 'https://www.rsssf.org/tabless/span06.html'))
    if list(table)[2] != 'Levante' or table['Levante'] != [20, 14, 8, 53, 39, 74]:
        raise ValueError('Check final position and points')
    results = read('0506.csv', 'https://www.football-data.co.uk/mmz4281/0506/SP2.csv')
    games = {}
    for row in csv.DictReader(io.StringIO(results.decode('utf-8-sig', errors='replace'))):
        if row['HomeTeam']:
            games[(row['HomeTeam'], row['AwayTeam'])] = (
                datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat(), int(row['FTHG']), int(row['FTAG']))
    previous = roster(read('previous', BDF + 't/t2004-0520.html').decode())
    players = roster(read('team', BDF + 't/t2005-0620.html').decode())
    if (len(previous), len(players), len(players.keys() & previous.keys())) != (28, 27, 15):
        raise ValueError('Recheck roster coverage')
    season = read('segunda', BDF + 't/t2005-062a.html').decode()
    names = dict(re.findall(r'SE\[(\d+)\]="\d+\|([^"]+)"', season))
    rounds = {}
    conflicts = []
    for rd, raw in re.findall(r'SP\[(\d+)\]\.push\((\{[^}]+\})\)', season):
        match = json.loads(raw)
        home, away = (names[match[k]] for k in ('a1', 'a2'))
        pair = (ALIASES.get(home, home), ALIASES.get(away, away))
        source_date, goals1, goals2 = games.pop(pair)
        date = datetime.strptime(match['d'], '%d/%m/%Y').date().isoformat()
        if (goals1, goals2) != (int(match['g1']), int(match['g2'])):
            raise ValueError(f'Score disagrees for {pair}')
        if date != source_date:
            conflicts.append([home, away, date, source_date])
        if 'Levante' not in pair:
            continue
        number, mid = int(rd), int(match['id'])
        if number in rounds:
            raise ValueError(f'Duplicate matchday {number}')
        page = read(f'p{mid}', BDF + f'p/p.php?id={mid}').decode()
        rounds[number] = dict(round=number, date=date, id=mid, home=home, away=away,
                              goals=[goals1, goals2], **sheet(page, away == 'Levante', players, number))
    if games or sorted(rounds) != list(range(1, 43)) or len({m['id'] for m in rounds.values()}) != 42:
        raise ValueError('Incomplete schedule')
    if conflicts != [['Ciudad de Murcia', 'Lleida', '2006-03-25', '2006-03-26']]:
        raise ValueError(f'Review schedule date differences {conflicts}')
    matches = sorted(rounds.values(), key=lambda g: g['date'])
    for key, player in players.items():
        selected = [g for g in matches if key in g['starters'] or key in g['bench']]
        played = [g for g in selected if key in g['starters'] or key in g['cameOn']]
        starts = sum(key in g['starters'] for g in selected)
        if not selected or (len(played), starts, len(selected) - len(played)) != (
                player['apps'], player['starts'], player['unused']):
            raise ValueError(f'Check appearances for {key}')
        player.update(id=key, returning=key in previous, firstListed=selected[0]['date'],
                      firstPlayed=played[0]['date'] if played else None)
    candidates = []
    for key, name, role, next_club in MARKET:
        if (key in players) != (next_club == 'Levante UD'):
            raise ValueError(f'Recheck market overlap for {name}')
        candidates.append(dict(name=name, marketRole=role, candidateId=key, previousName=previous[key]['fullName'],
                               previousRole=previous[key]['role'], inSeason=key in players, nextClub=next_club))
    return dict(club='Levante', season='2005/06', position=3, points=74, marketCandidates=candidates,
                players=list(players.values()), matches=matches)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument('--source', type=Path)
    inputs.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    @lru_cache(None)
    def read(name, url):
        if args.source:
            file = name if name.endswith('.gz') else name + '.gz'
            return gzip.decompress((args.source / file).read_bytes())
        return subprocess.check_output(['curl', '-fsSL', '--compressed', '--max-time', '35', url])

    record = audit(read)
    if record != json.loads(DATA.read_text(encoding='utf-8')):
        raise SystemExit('Historical evidence changed. Review the source differences.')
    print('462 scores, 42 Levante match sheets, 27 players, 15 market candidates.')
    print('Keep round 22 on hold. Two bench entries have shirt 17. First selections do not prove registration dates.')
