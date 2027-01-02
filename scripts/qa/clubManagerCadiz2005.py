"""Cross-check the Cádiz edition before starting a new 2005 career.

Use the caches for clubManagerSpanishIdentities2005.py and the additional
BDFutbol profiles at https://www.bdfutbol.com/es/j/j<ID>.html, saved by file
name. Use the players.csv and player_valuations.csv from the same snapshot
as clubManagerBackLines2005.py. Never use a later club or value for 2005.
"""
import argparse
import csv
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven, role
from clubManagerSpanishIdentities2005 import check, page

# ESPN, shirt, BDFutbol, shirt name, full name, birth, ESPN line, accepted
# starts, first accepted start, game name, role and international team.
ROWS = [
    (68385, 21, 93, 'Varela', 'Alejandro Varela López', '1973-10-05',
     'D', 31, '2005-08-28', 'Alejandro Varela', 'RB', 'Spain'),
    (68382, 3, 2300, 'Raúl López', 'Raúl López Gutiérrez', '1976-09-17',
     'D', 24, '2005-08-28', 'Raúl López', 'LB', 'Spain'),
    (68387, 8, 695, 'Enrique', 'Enrique Fernando Ortiz Moruno', '1977-07-02',
     'M', 26, '2005-08-28', 'Enrique Ortiz', 'CM', 'Spain'),
    (21986, 16, 1387, 'Fleurquin', 'José Andrés Fleurquin Rubio', '1975-02-08',
     'M', 25, '2005-08-28', 'Andrés Fleurquin', 'CM', 'Uruguay'),
    (68389, 6, 2367, 'Suárez', 'Roberto Suárez Álvarez', '1974-04-07',
     'M', 18, '2005-08-28', 'Roberto Suárez', 'CM', 'Spain'),
    (68395, 24, 1646, 'Bezares', 'Juan José Bezares Alarcón', '1981-05-17',
     'M', 19, '2005-10-30', 'Juanjo Bezares', 'CM', 'Spain'),
    (68390, 19, 1317, 'Jonathan Sesma', 'Jonathan Sesma González', '1978-11-14',
     'M', 26, '2005-08-28', 'Jonathan Sesma', 'LM', 'Spain'),
    (68388, 11, 1946, 'Pavoni', 'Matías Nicolás Pavoni Escabuso', '1980-09-25',
     'M', 24, '2005-08-28', 'Matías Pavoni', 'CAM', 'Argentina'),
    (68374, 9, 2105, 'Oli', 'Oliverio Jesús Álvarez González', '1972-04-02',
     'F', 13, '2005-08-28', 'Oli Álvarez', 'ST', 'Spain'),
    (68386, 2, 1455, 'De la Cuesta', 'José Julián de la Cuesta Herrera', '1983-02-11',
     'D', 14, '2005-10-30', 'José de la Cuesta', 'CB', 'Colombia'),
    (68396, 20, 106, 'Medina', 'Alexander Jesús Medina Reobasco', '1978-08-08',
     'F', 12, '2005-10-02', 'Alexander Medina', 'ST', 'Uruguay'),
    (12146, 7, 1825, 'Berizzo', 'Manuel Eduardo Berizzo Magnolo', '1969-11-13',
     'M', 13, '2005-10-30', 'Eduardo Berizzo', 'CB', 'Argentina'),
    (19144, 10, 716, 'Estoyanoff', 'Fabián Larry Estoyanoff Poggio', '1982-09-27',
     'M', 10, '2005-12-21', 'Fabián Estoyanoff', 'RM', 'Uruguay'),
    (9451, 15, 312, 'Benjamín', 'Benjamín Zarandona Esono', '1976-03-02',
     'M', 7, '2006-01-08', 'Benjamín', 'LM', 'Equatorial Guinea'),
    (24110, 23, 762, 'Morán', 'Fernando Morán Escudero', '1976-04-27',
     'M', 4, '2006-03-26', 'Fernando Morán', 'RM', 'Spain'),
]


def prices(players, values):
    # Look for an early valuation, including players with other spellings.
    # This snapshot has no pre-cutoff price for any of the 15 birthdays
    # under a matching identity. Flag any changed set for human review.
    birthdays = {r[5] for r in ROWS}
    with players.open(encoding='utf8') as src:
        same_birth = {r['player_id']: r['name'] for r in csv.DictReader(src)
                      if r['date_of_birth'][:10] in birthdays}
    with values.open(encoding='utf8') as src:
        candidates = {same_birth[r['player_id']] for r in csv.DictReader(src)
                      if r['player_id'] in same_birth and r['date'] <= '2005-09-01'}
    unrelated = {'Deniz Baris', 'Leon Osman', 'Louis Saha', 'Rafael van der Vaart',
                 'José María Movilla', 'Alan Maybury', 'Federico Agliardi', 'Andwelé Slory',
                 'Markus Rosenberg'}
    assert candidates == unrelated, candidates ^ unrelated


def transfers_at_opening(path):
    with path.open(encoding='utf8') as src:
        data = [m for m in csv.DictReader(src) if m['year'] in ('2005', '2006')
                and 'Cádiz CF' in (m['club_name'], m['club_involved_name'])]
    summer = [m for m in data if m['year'] == '2005' and m['transfer_period'] == 'Summer']
    winter = {m['player_name'] for m in data if m['year'] == '2005'
              and m['transfer_period'] == 'Winter' and m['transfer_movement'] == 'in'}
    assert winter == {'Luciano Vella', 'Lucas Lobos'}
    assert winter.isdisjoint(r[9] for r in ROWS)
    for player, sender, other, position, fee, loan in [
        ('Fabián Estoyanoff', 'Valencia CF', 'Valencia', 'Right Midfield', 'Loan fee:€300Th.', True),
        ('Benjamín', 'Real Betis Balompié', 'Real Betis', 'Left Midfield', 'loan transfer', True),
        ('Fernando Morán', 'Racing Santander', 'Racing', 'Right Midfield', 'free transfer', False),
        ('Eduardo Berizzo', 'Celta de Vigo', 'Celta de Vigo', 'Centre-Back', 'free transfer', False),
        ('Alexander Medina', None, 'Nacional', 'Centre-Forward', '€500Th.', False),
    ]:
        arrivals = [(m['club_name'], m['club_involved_name'], m['transfer_movement'])
                    for m in summer if m['player_name'] == player and m['position'] == position and m['fee'] == fee]
        expected = [('Cádiz CF', other, 'in')]
        if sender:
            expected.append((sender, 'Cádiz CF', 'out'))
        assert sorted(arrivals) == sorted(expected), player
        if loan:
            assert [m['fee'] for m in data if m['year'] == '2006' and m['player_name'] == player
                    and m['club_name'] == sender and m['transfer_movement'] == 'in'] == ['End of loanJun 30, 2006']


def audit(sheets, records, transfers, players, values):
    check(sheets, records, transfers)
    transfers_at_opening(transfers)
    squad = page(records, 't2005-0610.html')
    data = Path('src/data/clubManagerCadiz2005.ts').read_text(encoding='utf8')
    assert len(ROWS) == len(set(r[0] for r in ROWS)) == data.count('{ id: ') == 15
    schedule = json.loads((sheets / 'Cádiz.schedule').read_text())['events']
    starts = Counter()
    first = {}
    for match in sorted(schedule, key=lambda m: m['date']):
        source = json.loads((sheets / ('Cádiz' + match['id'] + '.rows')).read_text())
        status, lineup = eleven(source, TEAMS['Cádiz'][1])
        if status != 'accepted':
            continue
        for p in lineup:
            key = int(p['athlete']['id'])
            starts[key, int(p['jersey']), role(p)] += 1
            first.setdefault(key, match['date'][:10])

    countries = {'Spain': 'España', 'Equatorial Guinea': 'Guinea Ecuatorial',
                 'Argentina': 'Argentina', 'Colombia': 'Colombia', 'Uruguay': 'Uruguay'}
    for key, shirt, bdf, label, name, birth, line, count, debut, alias, position, nation in ROWS:
        assert starts[key, shirt, line] == count and first[key] == debut, alias
        assert f' {shirt} {label} {name} ' in squad, name
        profile = page(records, f'j{bdf}.html')
        dob = date.fromisoformat(birth)
        start = profile.index(f'{name} Fecha de nacimiento {dob:%d/%m/%Y}')
        assert countries[nation] in profile[start:profile.index('Demarcación', start)], alias
        assert '2005-06 Cádiz 1ª' in profile, name
        if key in (68395, 68386):
            assert '2004-05 Cádiz 2ª' in profile
        if key == 12146:
            assert 'Demarcación Central' in profile  # ESPN lists Berizzo in midfield.
        age = 2005 - dob.year - ((dob.month, dob.day) > (1, 1))
        assert (f"id: {key}, shirt: {shirt}, bdf: {bdf}, name: '{alias}', "
                f"position: '{position}', nation: '{nation}', age: {age},") in data, alias
    assert re.findall("parent: '([^']+)'", data) == ['Valencia', 'Real Betis']
    prices(players, values)
    print('Cádiz:', len(ROWS), 'players,', sum(r[7] for r in ROWS), 'starts, two loans and two winter exclusions.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for option in ('sheets', 'records', 'transfers', 'players', 'values'):
        parser.add_argument('--' + option, type=Path, required=True)
    audit(**vars(parser.parse_args()))
