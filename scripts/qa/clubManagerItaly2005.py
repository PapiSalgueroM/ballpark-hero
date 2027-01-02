"""Check the September 2005 Cagliari and Livorno squads from saved records.

Use the same inputs and filenames as clubManagerSerieA2005.py, plus
the Italian player profiles listed in SOCCER-ACCEPTANCE.md. All prices
come from player-scores v679 before the window closed.
"""
import argparse
import csv
import gzip
import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets
from clubManagerSerieA2005 import check, check_deadline, check_cagliari_profiles, IDENTITIES
from clubManagerSiena2005 import verify_quotes


def profile(records, name, dob, club):
    path = name.lower().replace(' ', '-') + 'tc.gz'
    page = plain(gzip.decompress((records / path).read_bytes()).decode('latin1'))
    assert '"birthDate": "' + dob + '"' in page, name
    assert '2005-2006 ' + ('CAGLIARI CALCIO' if club == 'Cagliari' else 'A.S. LIVORNO') + ' A ' in page, name
    assert 'Nazionalità Italia' in page
    return page


def check_window(records, transfers, source):
    moves = {(p['club_name'], p['year'], p['transfer_period'], p['player_name'], p['transfer_movement'],
              p['club_involved_name'], p['fee']) for p in transfers}
    assert ('Cagliari Calcio', '2005', 'Summer', 'Theofanis Katergiannakis', 'out', 'Iraklis', 'free transfer') in moves
    assert ('Cagliari Calcio', '2005', 'Summer', 'Nicola Lai', 'in', 'Cagliari U19', '-') in moves
    assert ('AS Livorno', '2005', 'Summer', 'Edoardo Grosso', 'in', 'Sampdoria U19', 'free transfer') in moves
    assert ('AS Livorno', '2005', 'Summer', 'Gabriele Falchini', 'in', 'Aglianese', 'free transfer') in moves
    assert ('AS Livorno', '2004', 'Winter', 'Alessandro Gambadori', 'out', 'Pavia', 'loan transfer') in moves
    assert ('AS Livorno', '2005', 'Winter', 'Alessandro Gambadori', 'out', 'AC Pisa', '?') in moves
    assert ('AS Livorno', '2004', 'Summer', 'Stefano Fanucci', 'out', 'Pescara', 'loan transfer') in moves
    assert ('AS Livorno', '2005', 'Summer', 'Paolo Ginestra', 'in', 'Vis Pesaro', '?') in moves
    assert ('AS Livorno', '2005', 'Winter', 'Paolo Ginestra', 'out', 'UC AlbinoLeffe', 'loan transfer') in moves
    assert ('Reggina Calcio', '2005', 'Summer', 'Giuseppe Colucci', 'out', 'Hellas Verona', 'End of loanJun 30, 2005') in moves
    assert ('AS Livorno', '2005', 'Summer', 'Zé Rodolpho', 'in', 'Juventude', 'loan transfer') in moves
    assert "90858 ? '2005-12-31' : '2006-06-30'" in source
    for name, parent in [('Giuseppe Colucci', 'Hellas Verona'), ('Francesco Coco', 'Inter'), ('Paolo Acerbis', 'UC AlbinoLeffe'),
                         ('Diego De Ascentis', 'Torino'), ('Raffaele Palladino', 'Juventus')]:
        fee = 'Loan fee:€300Th.' if name == 'Francesco Coco' else 'loan transfer'
        assert ('AS Livorno', '2005', 'Summer', name, 'in', parent, fee) in moves
        assert ('AS Livorno', '2006', 'Summer', name, 'out', parent, 'End of loanJun 30, 2006') in moves
    for name, destination, borrower, age, role, fee in [
        ('Andrea Giallombardo', 'Lazio', 'SS Lazio', 24, 'LB', 'loan transfer'),
        ('Luca Vigiani', 'Reggina', 'Reggina Calcio', 28, 'RM', 'Loan fee:€400Th.'),
    ]:
        assert ('AS Livorno', '2005', 'Summer', name, 'out', destination, fee) in moves
        assert (borrower, '2005', 'Summer', name, 'in', 'AS Livorno', fee) in moves
        assert (borrower, '2006', 'Summer', name, 'out', 'AS Livorno', 'End of loanJun 30, 2006') in moves
        assert (f"name: '{name}', position: '{role}', age: {age}, nation: 'Italy', club: '{destination}', "
                "parent: 'Livorno', other: [], endDate: '2006-06-30'") in ' '.join(source.split())
    assert '25 agosto 1976' in plain(read_gzip(records / 'itLuca_Vigiani.gz'))
    assert '2005-2006|→ Lazio|6 (0)' in plain(read_gzip(records / 'itAndrea_Giallombardo.gz'))
    italian = plain(read_gzip(records / 'itLivorno.gz'))
    for item in ['D Stefano Fanucci Pescara fine prestito', 'C Alessandro Gambadori Pavia definitivo',
                 '69 D David Balleri', '8 C Luis Fernando Centi', '11 C Zé Rodolpho', '17 C Nikola Lazetić']:
        assert item in italian, item
    assert 'Edoardo Grosso' in (records / 'Livorno187936.rows').read_text()
    print('August departures, September reserves, nine loans and winter moves checked.')


def registers(records, club, code, source):
    check(records, club)
    shirts, _ = recorded_players(records, club, code)
    sheets = recorded_sheets(records, club, shirts)
    early = {k for day, (_, squad) in sheets.items() if day < '2005-10' for k in squad}
    if club == 'Cagliari':
        keys = early | {12655, 97022}
        assert set(shirts) - keys == {95950, 96874}
    else:
        keys = early - {96770, 96336} | {97038, 90858}
        assert set(shirts) - keys == {96770, 96336, 96642, 99966, 99967, 99969}
        assert min(d for d, (_, squad) in sheets.items() if 97038 in squad) == '2005-10-23'
    lines = source.split('export const ' + club.lower() + '05 = [')[1].split('] as const;')[0].splitlines()
    rows = {int(k): line for line in lines for k in re.findall(r'bdf: (\d+)', line)}
    assert rows.keys() == keys and len(rows) == 23 + int(club == 'Livorno')
    numbers = [int(k) for line in lines for k in re.findall(r'shirt: (\d+)', line)]
    assert len(numbers) == len(set(numbers)) == (24 if club == 'Cagliari' else 26)
    return rows, shirts


def players(records, club, shirts, rows, positions):
    aliases = {4049: 'Fabián Carini', 12655: 'Joe Bizera', 575: 'Diego López', 96799: 'David Suazo', 2074: 'Nelson Abeijón',
               90858: 'Zé Rodolpho', 95879: 'Jorge Vargas', 96901: 'Paulinho', 6847: 'César Prates',
               95961: 'David Balleri', 96926: 'Luis Fernando Centi'}
    roles = {'Goalkeeper': 'GK', 'Centre-Back': 'CB', 'Left-Back': 'LB', 'Right-Back': 'RB',
             'Right Midfield': 'RM', 'Left Midfield': 'LM', 'Central Midfield': 'CM', 'Defensive Midfield': 'CDM',
             'Attacking Midfield': 'CAM', 'Centre-Forward': 'ST', 'Second Striker': 'CF', 'Right Winger': 'RW', 'Left Winger': 'LW'}
    extra = {575: ('Lateral derecho', 'RB'), 96833: ('Lateral izquierdo', 'LB'),
             96797: ('Centrocampista', 'CM'), 96624: ('Lateral derecho', 'RB')}
    births = {}
    for key, row in rows.items():
        bio = plain(read_gzip(records / f'j{key}.html.gz'))
        full, born = re.search(r'Nombre completo (.+?) Fecha de nacimiento ([\d/]+)', bio).groups()
        name = aliases.get(key, full)
        assert f"shirt: {shirts[key]}, bdf: {key}, name: '{name}'" in row, name
        if key == 90858:
            assert 'José Rodolpho Machado da Silva' in bio and 'País de nacimiento Brasil' in bio
            nation = 'Brazil'
        else:
            pid, = [i for i, player in IDENTITIES[club].items() if player == key]
            espn = json.loads((records / f'{pid}.json').read_text())
            assert str(espn['id']) == pid
            nation = espn['citizenship']
            if not nation or key == 96962:
                assert 'País de nacimiento Italia' in bio
                nation = 'Italy'
            if key in (96922, 96923, 96962, 90855):
                born = '11/03/1983' if key == 90855 else born
                profile(records, name, born, club)
            elif key == 96080:
                assert born == '24/08/1980' and espn['displayDOB'] == '20/8/1980'
            else:
                assert datetime.strptime(born, '%d/%m/%Y') == datetime.strptime(espn['displayDOB'], '%d/%m/%Y'), name
                if key == 96819:
                    # Both match feeds give 1978. The Italian profile and
                    # his age at the January 2006 move independently give 1979.
                    assert born == '08/07/1978'
                    born = '08/07/1979'
                    profile(records, name, born, club)
        dob = datetime.strptime(born, '%d/%m/%Y').date()
        births[key] = dob.isoformat()
        assert f"nation: '{nation}', age: {2004 - dob.year}," in row, name
        role, = positions['Nikola Lazetic' if key == 96549 else name]
        assert f"position: '{roles[role]}'" in row, (name, role)
        if key in extra:
            fact, position = extra[key]
            assert fact in bio and f"other: ['{position}']" in row
        else:
            assert 'other:' not in row
    return births


def reserves(records, source, positions):
    for club, name, dob, number, letter, role, position in [
        ('Cagliari', 'Nicola Lai', '17/01/1986', '28', 'C', 'CENTROCAMPISTA', 'CM'),
        ('Livorno', 'Alessandro Gambadori', '03/01/1981', '26', 'C', 'CENTROCAMPISTA', 'CDM'),
        ('Livorno', 'Edoardo Grosso', '03/03/1987', '22', 'P', 'PORTIERE', 'GK'),
        ('Livorno', 'Gabriele Falchini', '20/10/1986', 'null', 'A', 'ATTACCANTE', 'ST'),
    ]:
        roster = plain(read_gzip(records / ('it' + club + '.gz')))
        assert (number + ' ' if number != 'null' else '') + letter + ' ' + name in roster
        assert 'Ruolo ' + role in profile(records, name, dob, club)
        age = 2004 - int(dob[-4:])
        assert f"shirt: {number}, name: '{name}', position: '{position}', nation: 'Italy', age: {age}," in source
    assert positions['Edoardo Grosso'] == {'Centre-Forward'}  # Italian roster and player record agree on GK.
    assert positions['Alessandro Gambadori'] == {'Defensive Midfield'}
    assert positions['Gabriele Falchini'] == {'Centre-Forward'}
    assert positions['Nicola Lai'] == {'midfield'}
    print('Four reserves outside the BDFutbol register, including Grosso in goal.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ('records', 'transfers', 'squad', 'players', 'values'):
        parser.add_argument('--' + flag, type=Path, required=True)
    args = parser.parse_args()
    with args.transfers.open(encoding='utf8') as src:
        transfers = list(csv.DictReader(src))
    source = args.squad.read_text()
    check_deadline(args.records, args.transfers)
    check_cagliari_profiles(args.records, args.records)
    check_window(args.records, transfers, source)
    positions = defaultdict(set)
    for move in transfers:
        if move['player_name'] in ('Diego López', 'Daniele Conti') and move['club_name'] != 'Cagliari Calcio':
            continue
        positions[move['player_name']].add(move['position'])
    assert any(m['player_name'] == 'Matteo Melara' and m['club_name'] == 'AS Livorno' and m['year'] == '2005'
               and m['transfer_period'] == 'Winter' and m['age'] == '26' for m in transfers)
    reserves(args.records, source, positions)
    rows, births = {}, {}
    for club, code in [('Cagliari', 3031), ('Livorno', 3029)]:
        part, shirts = registers(args.records, club, code, source)
        rows.update(part)
        births.update(players(args.records, club, shirts, part, positions))
    assert len(rows) == 47 and source.count('shirt: ') == 51
    assert source.count('priceEur: ') == 10 and source.count('estimatedGbpM: ') == 28 and source.count('retained: true') == 13
    parents = {4049: 'Inter Milan', 803: 'Inter Milan', 90858: 'Juventude', 97036: 'AlbinoLeffe',
               96302: 'Torino', 96925: 'Juventus', 96080: 'Hellas Verona'}
    assert {key: re.search(r"parent: '([^']+)'", line)[1] for key, line in rows.items() if 'parent:' in line} == parents
    print('24 Cagliari and 27 Livorno players checked.')
    verify_quotes(args, rows, births, {
        '6717': (96080, 'Giuseppe Colucci', '2005-06-01', 2000000, 'Reggina Calcio'),
        '6722': (96388, 'Stefano Morrone', '2004-10-04', 1500000, 'US Palermo'),
        '16810': (96628, 'Marco Amelia', '2004-12-18', 3000000, 'AS Livorno'),
        '17171': (96376, 'Alessandro Agostini', '2005-07-23', 900000, 'Cagliari Calcio'),
        '19438': (96961, 'Michele Canini', '2005-07-23', 350000, 'Cagliari Calcio'),
        '20730': (96816, 'Daniele Conti', '2005-07-23', 1000000, 'Cagliari Calcio'),
        '21861': (96960, 'Andrea Cossu', '2005-07-23', 3000000, 'Cagliari Calcio'),
        '21913': (96972, 'Andrea Campagnolo', '2005-03-30', 400000, 'US Triestina'),
        '28020': (96797, 'Massimo Gobbi', '2005-07-23', 2000000, 'Cagliari Calcio'),
        '28855': (96925, 'Raffaele Palladino', '2005-07-20', 4000000, 'AS Livorno'),
    })
