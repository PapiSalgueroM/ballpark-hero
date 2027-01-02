"""Check the Bologna opening group against its 2010-11 sheets and transfers.

Pass the directory used by clubManagerSerieASheets2010.py, the Serie A
ewenme/transfers CSV and uncompressed players and valuation files from
the same player-scores release as clubManagerUdinese2010.py.
"""
import ast
import csv
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2010 import normal
from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets
from clubManagerSerieA2010 import check_estimates
from clubManagerSerieASheets2010 import check
from clubManagerUdinese2010 import POSITIONS

TABLE = Path(__file__).resolve().parents[2] / 'src/data/clubManagerBologna2010.ts'
PARENTS = {'Matteo Rubin': 'Torino', 'Andrea Esposito': 'Genoa',
           'Luca Siligardi': 'Inter', 'Ivan Radovanovic': 'Atalanta BC'}


def deals(path):
    with path.open() as file:
        moves = [r for r in csv.DictReader(file) if r['club_name'] == 'Bologna FC 1909']

    def movement(name, club, year='2010', direction='in', period='Summer'):
        fee, = [r['fee'] for r in moves
                if r['year'] == year and r['transfer_period'] == period and r['transfer_movement'] == direction
                and r['player_name'] == name and r['club_involved_name'] == club]
        return fee

    for name, parent in PARENTS.items():
        assert movement(name, parent).lower().startswith('loan')
        assert movement(name, parent, '2011', 'out') == 'End of loanJun 30, 2011'
    assert movement('Bruno Montelongo', 'AC Milan', period='Winter').startswith('Loan')
    assert movement('Manuel Gavilán', 'Betis B') == '€350Th.'
    assert movement('Andrea Pisanu', 'Parma', '2009', period='Winter') == '€5.00m'
    assert movement('Andrea Pisanu', 'Prato', '2011', 'out').startswith('loan')
    assert movement('Gastón Ramírez', 'Peñarol') == '€3.36m'
    assert movement('Filippo Lombardi', 'Ancona') == 'free transfer'


def players(directory):
    issues = Counter()
    _, roles = check(directory, 'Bologna', issues)
    shirts, totals = recorded_players(directory, 'Bologna', 3010, '2010-11')
    games = recorded_sheets(directory, 'Bologna', shirts, '2010-11')
    fall = {key for day, (_, sheet) in games.items() if day < '2011' for key in sheet}
    raw = re.search(r'const bologna10: Row\[\] = (\[.*?\n\])', TABLE.read_text(), re.S)[1]
    rows = ast.literal_eval(raw.replace(', null', ', None'))
    # Juan Cruz has no game or bench appearance and no dated senior transfer.
    assert totals[86177] == (0, 0, 0)
    assert len(rows) == len({r[1] for r in rows}) == 28
    assert {r[0] for r in rows} == shirts.keys() - {86177}
    assert {r[0] for r in rows} - fall == {400146, 96864}
    loans, quotes, estimates = {}, {}, {}
    for key, shirt, player, position, nation, age, price, *more in rows:
        assert shirt == shirts[key]
        profile = plain(read_gzip(directory / f'j{key}.html.gz'))
        header = normal(profile.split(' - ')[0])
        label = {'Gaby Mudingayi': 'Gabriel Mudingayi', 'Vangelis Moras': 'Evangelos Moras'}.get(player, player)
        assert all(normal(part) in header for part in label.split()), (player, header)
        dob = datetime.strptime(re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', profile)[1], '%d/%m/%Y').date()
        assert age == 2009 - dob.year
        actual = sorted({POSITIONS.get(role, role) for role in roles[key]} - {position})
        assert actual == (more[0] if more else []), player
        if len(more) == 2:
            loans[normal(player)] = more[1]
        if isinstance(price, list):
            quotes[price[0]] = normal(player), str(dob), nation, price[1]
        elif price is not None:
            estimates[key] = position, age, price
    assert loans == {normal(name): {'Inter': 'Inter Milan', 'Atalanta BC': 'Atalanta'}.get(team, team)
                     for name, team in PARENTS.items()}
    assert len(quotes) == 10 and len(estimates) == 3
    check_estimates(estimates, 'Bologna')
    return quotes


def prices(people, fees, quotes):
    with people.open() as file:
        people_ids = {int(p['player_id']): (normal(p['name']), p['date_of_birth'][:10], p['country_of_citizenship'])
                      for p in csv.DictReader(file) if int(p['player_id']) in quotes}
    assert people_ids == {key: v[:3] for key, v in quotes.items()}
    latest = {}
    with fees.open() as file:
        for row in csv.DictReader(file):
            key, day = int(row['player_id']), row['date'][:10]
            if key in quotes and day < '2010-09-01':
                latest[key] = max(latest.get(key, ('', 0)), (day, int(row['market_value_in_eur'])))
    assert {key: row[1] for key, row in latest.items()} == {key: row[3] for key, row in quotes.items()}


if __name__ == '__main__':
    source, transfers, roster, valuations = map(Path, sys.argv[1:])
    deals(transfers)
    prices(roster, valuations, players(source))
    print('Bologna 28 registrations, four loans, 10 additional market quotes and three estimates')
