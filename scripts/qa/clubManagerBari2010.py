"""Verify the Bari edition. Supply the 2010-11 Serie A sheet directory,
the ewenme Serie A CSV, uncompressed player-scores players and valuations,
and the exchange announcement used by clubManagerBariExchange2010.py.
"""
import ast
import csv
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import median

from clubManagerBackLines2010 import normal
from clubManagerBariExchange2010 import exchange, window
from clubManagerBologna2010 import prices
from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets
from clubManagerSerieA2010 import check_estimates
from clubManagerSerieASheets2010 import check
from clubManagerUdinese2010 import POSITIONS

TABLE = Path(__file__).resolve().parents[2] / 'src/data/clubManagerBari2010.ts'
PARENTS = {'Nico Pulzetti': ('AS Livorno', 'Livorno'), 'Daniele Padelli': ('Sampdoria', 'Sampdoria'),
           'Marco Rossi': ('Parma', 'Parma'), 'Andrea Raggi': ('US Palermo', 'Palermo'),
           "Marco D'Alessandro": ('AS Roma', 'Roma')}


def loans(path):
    with path.open() as stream:
        moves = list(csv.DictReader(stream))
    for player, (side, _) in {**PARENTS, 'Jaime Romero': ('Udinese Calcio', 'Udinese')}.items():
        year = '2009' if player == 'Daniele Padelli' else '2010'
        entries = [r['fee'] for r in moves if r['year'] == year and r['club_name'] == 'AS Bari'
                   and r['transfer_movement'] == 'in' and r['club_involved_name'] == side
                   and r['player_name'] == player and r['transfer_period'] == 'Summer']
        assert len(entries) == 1 and entries[0].lower().startswith('loan'), player
    assert any(r['year'] == '2010' and r['club_name'] == 'AS Bari' and r['transfer_movement'] == 'out'
               and r['player_name'] == "Marco D'Alessandro" and r['club_involved_name'] == 'AS Roma'
               and r['fee'] == 'End of loanJan 30, 2011' for r in moves)


def players(directory):
    _, roles = check(directory, 'Bari', Counter())
    shirts, _ = recorded_players(directory, 'Bari', 3001, '2010-11')
    numbers = {**shirts, 97012: 17}  # the two Masiellos share a number in one index
    games = recorded_sheets(directory, 'Bari', shirts, '2010-11', match_numbers=numbers)
    fall = {key for day, (_, sheet) in games.items() if day < '2011' for key in sheet}
    raw = re.search(r'const bari10: Row\[\] = (\[.*?\n\])', TABLE.read_text(), re.S)[1]
    rows = ast.literal_eval(raw.replace(', null', ', None'))
    assert len(rows) == len({r[1] for r in rows}) == len(fall) == 30
    assert {r[0] for r in rows} == fall
    parents, quotes, estimates, youth = {}, {}, {}, {}
    for key, shirt, player, position, nation, age, price, *more in rows:
        assert shirt == numbers[key]
        profile = plain(read_gzip(directory / f'j{key}.html.gz'))
        header = normal(profile.split(' - ')[0])
        label = {'Édgar Álvarez': 'Edgard Álvarez', 'Marco Rossi (1987)': 'Marco Rossi'}.get(player, player)
        assert all(normal(part) in header for part in label.split()), (player, header)
        dob = datetime.strptime(re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', profile)[1], '%d/%m/%Y').date()
        assert age == 2009 - dob.year
        actual = sorted({POSITIONS.get(role, role) for role in roles[key]} - {position})
        assert actual == (more[0] if more else []), (player, actual)
        if len(more) == 2:
            parents[label] = more[1]
        if isinstance(price, list) and price[0] == 0:
            youth[key] = position, price[1]
        elif isinstance(price, list):
            quotes[price[0]] = normal(player), str(dob), nation, price[1]
        elif price is not None:
            estimates[key] = position, age, price
    assert parents == {player: club for player, (_, club) in PARENTS.items()}
    assert len(quotes) == 5 and len(estimates) == 9 and len(youth) == 4
    check_estimates(estimates, 'Bari')
    return quotes, youth


def check_youth(roster, valuations, unquoted):
    with roster.open() as f:
        peers = {int(p['player_id']): p['position'] for p in csv.DictReader(f)
                 if p['country_of_citizenship'] == 'Italy' and '1990-01-01' < p['date_of_birth'][:10] <= '1994-01-01'}
    latest = {}
    with valuations.open() as f:
        for r in csv.DictReader(f):
            key, day = int(r['player_id']), r['date'][:10]
            if key in peers and '2009-09-01' <= day < '2010-09-01':
                latest[key] = max(latest.get(key, ('', 0)), (day, int(r['market_value_in_eur'])))
    groups = {'CB': ('Defender', 32), 'ST': ('Attack', 35), 'GK': ('Goalkeeper', 17)}
    for position, fee in unquoted.values():
        group, count = groups[position]
        sample = [price for k, (_, price) in latest.items() if peers[k] == group]
        assert len(sample) == count and median(sample) == fee


if __name__ == '__main__':
    sheets, transfers, people, fees, report = map(Path, sys.argv[1:])
    loans(transfers)
    window(transfers)
    exchange(report)
    quoted, young = players(sheets)
    prices(people, fees, quoted)
    check_youth(people, fees, young)
    print('Bari 30 autumn registrations, six loans, 12 retained prices, five new quotes and 13 estimates')
