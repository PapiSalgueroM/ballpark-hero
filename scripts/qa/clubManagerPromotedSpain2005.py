"""Check the other two promoted clubs against the Levante 2005/06 audit.

Use --fetch or --source DIR. The local folder needs the gzip inputs from
clubManagerLevante2005.py, plus p<match id>.gz and t<season>-<club id>.gz,
for example t2005-06-31.gz. Include copa.gz and the six cup match IDs.
This is archival evidence only. Squad selection,
league appearances and eligibility to sign are three different questions.
"""
import argparse
from collections import defaultdict
from datetime import datetime
from functools import lru_cache
import gzip
from html import unescape
import json
from pathlib import Path
import re
import subprocess

from clubManagerLevante2005 import BDF, DATA, audit, lineup, roster
from clubManagerSegundaArchive import standings

RECEIPT = DATA.with_name('clubManagerPromotedSpain2005.json')
CLUBS = [(31, 'Recreativo de Huelva', 'Recreativo', (32, 31, 30)),
         (17, 'Gimnàstic de Tarragona', 'Gimnastic', (30, 30, 32))]


def independent_fixtures(page):
    # RSSSF uses a mix of plain hyphens and CP1252 dashes in this season.
    text = page.decode('cp1252', errors='replace').replace('\u2013', '-').replace('\r', '')
    for pattern in (
        r'Round 1\s+\[Aug 27\]\s+Levante +2-0 Ejido\s+\[Laurent Courtois 13, Gustavo Reggi 72\]',
        r'Round 22\s+\[Jan 28\][^\[]*(?:\[[^\]]*\]\s*)?Poli Ejido +0-0 Levante',
        r'Round 30\s+\[Mar 25\]\s+Hércules +1-0 Tenerife\s+\[[^\]]+\]\s+C\. Murcia +3-1 Lleida',
    ):
        if not re.search(pattern, text):
            raise ValueError(f'Recheck the independent match report for {pattern[:8]}')


def team_record(team, club, counts, season, read):
    def squad(year):
        return roster(read(f't{year}-{team}', BDF + f't/t{year}{team}.html').decode())

    previous, players, following = [squad(year) for year in ('2004-05', '2005-06', '2006-07')]
    if tuple(map(len, (previous, players, following))) != counts:
        raise ValueError(f'Recheck {club} season lists')
    names = dict(re.findall(r'SE\[(\d+)\]="\d+\|([^"]+)"', season))
    matches = []
    selections = defaultdict(list)
    for rd, raw in re.findall(r'SP\[(\d+)\]\.push\((\{[^}]+\})\)', season):
        match = json.loads(raw)
        home, away = [names[match[k]] for k in ('a1', 'a2')]
        if club not in (home, away):
            continue
        number, key = int(rd), int(match['id'])
        date = datetime.strptime(match['d'], '%d/%m/%Y').date().isoformat()
        page = read(f'p{key}', BDF + f'p/p.php?id={key}').decode()
        starters, bench = lineup(page, away == club, number)
        if len(starters) != 11 or len(bench) != 7 or len({p for p, _, _ in starters + bench}) != 18:
            raise ValueError(f'Invalid {club} selection in round {number}')
        shirts = defaultdict(list)
        for at, (player, shirt, entered) in enumerate(starters + bench):
            # Valero is listed as 25 in the season archive but as 13 on
            # every bench before Toño joins the matchday squad.
            if player not in players:
                raise ValueError(f'Unknown {club} player {player}')
            expected = 13 if (team, player) == (31, 4686) and number <= 22 else players[player]['shirt']
            if shirt != str(expected):
                raise ValueError(f'Unexpected shirt for {player} in round {number}')
            shirts[shirt].append(player)
            selections[player].append((date, int(shirt), at < 11, entered))
        disputed = {n: sorted(ids) for n, ids in shirts.items() if len(ids) > 1}
        if disputed != ({'3': [1152, 1839]} if team == 17 and number <= 8 else {}):
            raise ValueError(f'Recheck the duplicate shirt in {club} round {number}')
        matches.append(dict(round=number, date=date, id=key, home=home, away=away,
                            starters=[p for p, _, _ in starters], bench=[p for p, _, _ in bench],
                            cameOn=[p for p, _, used in bench if used], disputedShirts=disputed))
    if sorted(m['round'] for m in matches) != list(range(1, 43)) or len({m['id'] for m in matches}) != 42:
        raise ValueError(f'Incomplete season for {club}')
    for key, player in players.items():
        rows = sorted(selections[key])
        played = [date for date, _, start, used in rows if start or used]
        started = sum(start for _, _, start, _ in rows)
        if (len(played), started, len(rows) - len(played)) != (player['apps'], player['starts'], player['unused']):
            raise ValueError(f'Recheck appearances for {key}')
        player.update(id=key, listedBefore=key in previous, listedAfter=key in following,
                      firstListed=rows[0][0] if rows else None, firstPlayed=played[0] if played else None,
                      matchShirts=sorted({n for _, n, _, _ in rows}))
    return dict(club=club, players=list(players.values()), matches=sorted(matches, key=lambda m: m['round']))


# Archive match ID, round, club, away, source row and the corresponding
# independent result. Do not infer omission from a short cup bench.
CUP = [
    (500906, 1, 'Levante', False, '31/08/2005 Levante 0 1 Eibar', 'Levante U.D. SAD 0-1 S.D. Eibar SAD'),
    (500907, 1, 'Gimnàstic de Tarragona', True, '31/08/2005 Hércules 0 1 Gimnàstic de Tarragona',
     'Hércules C.F. SAD 0-1 C. Gimnastic de Tarragona SAD'),
    (500911, 1, 'Recreativo de Huelva', False, '31/08/2005 Recreativo de Huelva 3 2 Elche',
     'Recreativo de Huelva SAD 3-2 Elche C.F. SAD'),
    (500918, 2, 'Gimnàstic de Tarragona', True, '14/09/2005 Córdoba 0 3 Gimnàstic de Tarragona',
     'Córdoba 0-3 Nástic'),
    (500926, 2, 'Recreativo de Huelva', True, '15/09/2005 Alicante 2 0 Recreativo de Huelva',
     'Alicante 2-0 Recreativo [aet]'),
    (500940, 3, 'Gimnàstic de Tarragona', True, "20/10/2005 L'Hospitalet 4 3 Gimnàstic de Tarragona",
     'CE L’Hospitalet 4-3 C.Gimnástic Tarragona'),
]


def cup_games(read, page, clubs):
    calendar = read('copa', BDF + 't/t2005-06aCOP.html').decode()
    other = ' '.join(page.decode('cp1252', errors='replace').replace('\u2013', '-').split())
    schedule = {}
    for raw in re.findall(r'<tr\b[^>]*>.*?</tr>', calendar, re.S):
        row = ' '.join(unescape(re.sub('<[^>]+>', ' ', raw)).split())
        if not row.startswith('Ronda ') or not any(team['club'] in row for team in clubs):
            continue
        key = int(re.search(r'p\.php\?id=(\d+)', raw)[1])
        if key in schedule:
            raise ValueError('Duplicate cup fixture')
        schedule[key] = row
    if set(schedule) != {row[0] for row in CUP}:
        raise ValueError('Unexpected Copa fixtures for the promoted clubs')
    records = []
    for key, number, club, away, match, second in CUP:
        if not schedule[key].startswith(f'Ronda {number} {match}') or second not in other:
            raise ValueError(f'Recheck cup result {key}')
        starters, bench = lineup(read(f'p{key}', BDF + f'p/p.php?id={key}').decode(), away, number)
        listed = starters + bench
        if (len(starters) != 11 or len({p for p, _, _ in listed}) != len(listed)
                or len({n for _, n, _ in listed}) != len(listed)):
            raise ValueError(f'Check the players on cup sheet {key}')
        players = next(t for t in clubs if t['club'] == club)['players']
        numbers = {player['id']: player['shirt'] for player in players}
        for player, shirt, _ in listed:
            expected = {(500907, 1839): 8, (500911, 4686): 13}.get((key, player), numbers.get(player))
            if expected is None or int(shirt) != expected:
                raise ValueError(f'Check the cup shirt for {player} in match {key}')
        date, result = match.split(' ', 1)
        records.append(dict(id=key, club=club, date=datetime.strptime(date, '%d/%m/%Y').date().isoformat(),
                            round=number, result=result, extraTime='[aet]' in second,
                            starters=[k for k, _, _ in starters], bench=[k for k, _, _ in bench],
                            cameOn=[k for k, _, used in bench if used],
                            shirts={str(p): int(shirt) for p, shirt, _ in listed}))
    return records


def promoted(read):
    levante = audit(read)
    if levante != json.loads(DATA.read_text(encoding='utf-8')):
        raise ValueError('Check the Levante sheet audit before using the other results')
    page = read('06.gz', 'https://www.rsssf.org/tabless/span06.html')
    table = standings(page)
    independent_fixtures(page)
    if list(table)[:3] != ['Recreativo', 'Gimnastic', 'Levante']:
        raise ValueError('Check the promotion places')
    season = read('segunda', BDF + 't/t2005-062a.html').decode()
    result = []
    for position, (team, club, label, counts) in enumerate(CLUBS, 1):
        record = team_record(team, club, counts, season, read)
        result.append(dict(position=position, points=table[label][-1], **record))
    all_matches = [m for row in [*result, levante] for m in row['matches']]
    if len({m['id'] for m in all_matches}) != 120:
        raise ValueError('Expected six shared fixtures among the three clubs')
    for row in [*result, levante]:
        for match in row['matches']:
            opponent = match['away'] if match['home'] == row['club'] else match['home']
            other = next((team for team in [*result, levante] if team['club'] == opponent), None)
            if other is None:
                continue
            reverse = next(m for m in other['matches'] if m['id'] == match['id'])
            if any(match[k] != reverse[k] for k in ('round', 'date', 'home', 'away')):
                raise ValueError('Two sides of the match disagree')
            if set(match['starters'] + match['bench']) & set(reverse['starters'] + reverse['bench']):
                raise ValueError('A player is listed for both teams')
    return dict(league=result, cup=cup_games(read, page, [*result, levante]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--fetch', action='store_true')
    source.add_argument('--source', type=Path)
    args = parser.parse_args()

    @lru_cache(None)
    def read(name, url):
        if args.source:
            filename = name if name.endswith('.gz') else name + '.gz'
            return gzip.decompress((args.source / filename).read_bytes())
        return subprocess.check_output(['curl', '-fsSL', '--compressed', '--max-time', '35', url])

    result = promoted(read)
    if result != json.loads(RECEIPT.read_text(encoding='utf-8')):
        raise SystemExit('Season records changed. Review before accepting.')
    for row in result['league']:
        print(row['club'], row['position'], row['points'], 'points,', len(row['players']), 'names,',
              sum(p['apps'] for p in row['players']), 'appearances,',
              sum(bool(m['disputedShirts']) for m in row['matches']), 'disputed shirts')
    print(len(result['cup']), 'cup matches checked separately from the league.')
    print('All three promoted clubs, 126 lineups, 120 distinct fixtures. Hold registration dates for review.')
