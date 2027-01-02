"""Audit Siena at the end of the August 2005 transfer window.

Keep the BDFutbol and ESPN season files in --records as described in
clubManagerSerieA2005.py. The additional profile and registration inputs
are listed in the soccer acceptance notes. No network requests here.
"""
import argparse
import csv
import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets
from clubManagerSerieA2005 import check, IDENTITIES


def registrations(records, transfers, source):
    check(records, 'Siena')
    shirts, _ = recorded_players(records, 'Siena', 3026)
    sheets = recorded_sheets(records, 'Siena', shirts)
    early = {k for day, (_, players) in sheets.items() if day < '2005-10' for k in players}
    # Round one predates the Italian deadline. Cozza played only that
    # match for Siena. The winter arrival Guzmán is not a summer signing.
    assert [day for day, (_, players) in sheets.items() if 95880 in players] == ['2005-08-28']
    assert min(day for day, (_, team) in sheets.items() if 97031 in team) == '2006-01-22'
    later = {90859, 97060, 97059, 95843, 97032}
    assert shirts.keys() - early == later | {97031}
    assert min(day for day, (_, team) in sheets.items() if 95843 in team) == '2005-10-15'
    assert "firstSquad: '2005-10-15'" in source
    announcement = plain(read_gzip(records / 'itBachiniSigns.gz'))
    assert 'datePublished":"2005-08-31T13:01:47+02:00' in announcement
    assert "Il Siena ha ufficializzato l'ingaggio del centrocampista Jonathan Bachini" in announcement
    assert 'ha firmato un contratto biennale' in announcement
    assert 'La squalifica viene poi aumentata a un anno' in plain(read_gzip(records / 'itJonathan_Bachini.gz'))
    italian = plain(read_gzip(records / 'itSiena.gz'))
    for fact in ('35 C Francesco Cozza', 'Francesco Cozza Reggina prestito', 'A Roberto Nanni Dinamo Kiev prestito',
                 '26 C Jonathan Bachini', '30 D Cristian Molinaro', 'C Douglas Ricardo Packer Juventus prestito',
                 'C Gennaro Esposito Torres prestito', 'D Daniele Gastaldello Juventus definitivo'):
        assert fact in italian, fact
    moves = {(p['club_name'], p['year'], p['transfer_period'], p['player_name'], p['transfer_movement'],
              p['club_involved_name'], p['fee']) for p in transfers}
    summer = {name for club, yr, term, name, direction, _, _ in moves
              if (club, yr, term, direction) == ('AC Siena', '2005', 'Summer', 'in')}
    assert {'Davide Zomer', 'Douglas Packer', 'Pasquale Iadaresta', 'Jonathan Bachini'} <= summer
    assert ('AC Siena', '2004', 'Summer', 'Gennaro Esposito', 'in', 'Napoli', '?') in moves
    assert ('AC Siena', '2004', 'Winter', 'Mattia Graffiedi', 'out', 'Modena', '?') in moves
    assert ('AC Siena', '2005', 'Winter', 'Tomás Guzmán', 'in', 'FC Crotone', '?') in moves
    assert ('AC Siena', '2005', 'Summer', 'Francesco Cozza', 'out', 'Reggina', 'loan transfer') in moves
    assert ('Reggina Calcio', '2005', 'Summer', 'Francesco Cozza', 'in', 'Siena', 'loan transfer') in moves
    assert ('Reggina Calcio', '2006', 'Summer', 'Francesco Cozza', 'out', 'Siena', 'End of loanJun 30, 2006') in moves
    assert ('AC Siena', '2005', 'Summer', 'Roberto Nanni', 'in', 'Dynamo Kyiv', 'loan transfer') in moves
    assert ('AC Siena', '2005', 'Winter', 'Roberto Nanni', 'out', 'Dynamo Kyiv', 'End of loanJan 30, 2006') in moves
    assert max(day for day, (_, team) in sheets.items() if 5024 in team) == '2006-01-28'
    assert ('FC Messina Peloro', '2005', 'Winter', 'Roberto Nanni', 'in', 'Dynamo Kyiv', 'loan transfer') in moves
    for player in ('Matteo Paro', 'Igor Tudor', 'Nicola Legrottaglie', 'Rey Volpato', 'Antonio Mirante', 'Douglas Packer'):
        yr, term = ('2004', 'Winter') if player == 'Igor Tudor' else ('2005', 'Summer')
        assert ('AC Siena', yr, term, player, 'in', 'Juventus', 'loan transfer') in moves
        assert ('Juventus FC', yr, term, player, 'out', 'Siena', 'loan transfer') in moves
        end = '2007' if player in ('Antonio Mirante', 'Douglas Packer') else '2006'
        assert ('AC Siena', end, 'Summer', player, 'out', 'Juventus', 'End of loanJun 30, ' + end) in moves
    assert '2004-05 Siena 1ª' in plain(read_gzip(records / 'j95836.html.gz'))
    # The transfer export lists both in 2007. The actual next season
    # separates them, including seven matches for Mirante at Juventus.
    juventus = plain(read_gzip(records / 'itJuventus_Football_Club_2006-2007.gz'))
    siena = plain(read_gzip(records / 'itAssociazione_Calcio_Siena_2006-2007.gz'))
    assert '12 P Antonio Mirante' in juventus and 'A. Mirante 7 -9' in juventus
    assert '2006-2007|Juventus|7 (-9)' in plain(read_gzip(records / 'itAntonio_Mirante.gz'))
    assert '17 C Douglas Ricardo Packer' in siena and 'Antonio Mirante' not in siena
    assert '2006-07 Siena 1ª' in plain(read_gzip(records / 'j97060.html.gz'))
    print('22 early and five later players. Cozza at Reggina. Nanni returns on 30 January.')
    print('Six Juventus loans. Mirante goes back in June 2006, Packer in June 2007.')
    return {k: shirts[k] for k in (early - {95880}) | later}


def verify_players(records, shirts, transfers, rows):
    aliases = {5024: 'Roberto Nanni', 95850: 'Alberto Valentim', 97060: 'Douglas Packer'}
    positions = defaultdict(set)
    for move in transfers:
        positions[move['player_name']].add(move['position'])
    roles = {'Goalkeeper': 'GK', 'Centre-Back': 'CB', 'Left-Back': 'LB', 'Right-Back': 'RB',
             'Right Midfield': 'RM', 'Left Midfield': 'LM', 'Central Midfield': 'CM',
             'Defensive Midfield': 'CDM', 'Attacking Midfield': 'CAM', 'Centre-Forward': 'ST'}
    births = {}
    for key, shirt in shirts.items():
        profile = plain(read_gzip(records / f'j{key}.html.gz'))
        full, born = re.search(r'Nombre completo (.+?) Fecha de nacimiento ([\d/]+)', profile).groups()
        name = aliases.get(key, full)
        row = rows[key]
        assert f"shirt: {shirt}, bdf: {key}, name: '{name}'" in row.replace("\\'", "'"), key
        pid, = [p for p, k in IDENTITIES['Siena'].items() if k == key]
        espn = json.loads((records / f'{pid}.json').read_text())
        assert espn['id'] == pid
        dob = datetime.strptime(born, '%d/%m/%Y').date()
        births[key] = dob.isoformat()
        if key == 93132:
            assert espn['displayName'] == 'Christian Molina' and espn['displayDOB'] == '28/4/1998'
            assert 'Cristian Molinaro' in profile and births[key] == '1983-07-30'
        elif key == 96181:
            assert espn['displayDOB'] is None
        elif key == 95890:
            assert born == '16/07/1974' and espn['displayDOB'] == '16/8/1974'
        else:
            assert dob == datetime.strptime(espn['displayDOB'], '%d/%m/%Y').date(), (key, dob)
        nation = {95836: 'Croatia', 95850: 'Brazil', 97060: 'Brazil', 95886: 'Albania', 5024: 'Argentina'}.get(key, 'Italy')
        if key in (93132, 96181, 95886):
            assert 'País de nacimiento ' + ('Albania' if key == 95886 else 'Italia') in profile
        else:
            assert nation == espn['citizenship']
        assert f"nation: '{nation}', age: {2004 - dob.year}," in row
        role, = positions[name]
        assert f"position: '{roles[role]}'" in row, (name, role)
        if key in (95850, 96041, 96181):
            assert 'Lateral derecho' in profile and "other: ['RB']" in row
        else:
            assert 'other:' not in row
    print('All 27 identities, shirts, ages, nationalities and roles checked.')
    return births


def prices(args, rows, births):
    quotes = {
        '5925': (96411, 'Nicola Legrottaglie', '2004-10-04', 5000000, 'Juventus FC'),
        '6075': (95886, 'Erjon Bogdani', '2005-03-30', 1800000, 'Hellas Verona'),
        '7096': (96959, 'Daniele Gastaldello', '2005-01-16', 350000, 'FC Crotone'),
        '21696': (96782, 'Daniele Portanova', '2005-07-23', 1200000, 'AC Siena'),
        '21701': (96304, 'Simone Vergassola', '2005-07-23', 3500000, 'AC Siena'),
        '21972': (93132, 'Cristian Molinaro', '2005-03-31', 400000, 'US Salernitana'),
        '22141': (96958, 'Antonio Mirante', '2005-07-23', 1000000, 'AC Siena'),
        '22823': (97032, 'Gennaro Esposito', '2005-07-23', 100000, 'AC Siena'),
    }
    verify_quotes(args, rows, births, quotes)


def verify_quotes(args, rows, births, quotes):
    with args.players.open(encoding='utf8') as src:
        people = {row['player_id']: row for row in csv.DictReader(src) if row['player_id'] in quotes}
    latest = {}
    with args.values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            pid, day = row['player_id'], row['date'][:10]
            if pid in quotes and day < '2005-09-01':
                latest[pid] = max(latest.get(pid, ('', 0, '')),
                                  (day, int(row['market_value_in_eur']), row['current_club_name']))
    for pid, (key, name, day, euro, club) in quotes.items():
        assert (people[pid]['name'], people[pid]['date_of_birth'][:10]) == (name, births[key])
        assert latest[pid] == (day, euro, club) and f'priceEur: {euro}' in rows[key]
    print(len(quotes), 'dated prices confirmed by ID, name, birthday and club at the quote date.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ('records', 'transfers', 'squad', 'players', 'values'):
        parser.add_argument('--' + flag, type=Path, required=True)
    args = parser.parse_args()
    with args.transfers.open(encoding='utf8') as src:
        transfers = list(csv.DictReader(src))
    source = args.squad.read_text()
    shirts = registrations(args.records, transfers, source)
    rows = {int(k): line for line in source.splitlines() for k in re.findall(r'bdf: (\d+)', line)}
    assert rows.keys() == shirts.keys() and len(set(shirts.values())) == source.count('bdf: ') == 27
    assert source.count('priceEur: ') == 8 and source.count('estimatedGbpM: ') == 10 and source.count('retained: true') == 9
    lenders = {95836, 96988, 97060, 96609, 96411, 96958}
    assert {key for key, line in rows.items() if "parent: 'Juventus'" in line} == lenders
    assert {key for key, line in rows.items() if "parent: 'Dynamo Kyiv'" in line} == {5024}
    assert {key for key, line in rows.items() if 'parent:' in line} == lenders | {5024}
    births = verify_players(args.records, shirts, transfers, rows)
    prices(args, rows, births)
