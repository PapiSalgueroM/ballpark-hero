"""Reconcile the first Alavés transfer leads against the raw 2005 file.

Use the local ESPN --sheets cache from clubManagerBackLines2005.py and
--transfers primera-division.csv from https://github.com/ewenme/transfers.
Save https://www.bdfutbol.com/es/t/t2004-053.html, /es/t/t2005-063.html
and /es/j/j<ID>.html for the IDs below by file name in --records.
The --players and --values CSVs use the same v679 release as the 2005 back lines.
There are different players called Juanito. Shirt 22 changes hands.
Neither a shirt nor a display name alone identifies the seller.

For the complete --bundesliga check, add /es/t/t2004-0524.html,
t2005-0624.html, t2005-0627.html and profiles 165, 320, 766, 2251,
2589, 7660 and all IDs in ROSTER. Save en.wikipedia.org/wiki/
Edu_Alonso, Martín_Astudillo and Lluís_Carreras as edu, mart, lc,
fr.wikipedia.org/wiki/Nenê_(football,_1981) as nenefr, and
https://as.com/futbol/2006/01/28/mas_futbol/1138433251_850215.html as ibas.
"""
import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven, role
from clubManagerSpanishIdentities2005 import page


# ESPN key, shirt as starter, line, starts, profile, DOB, transfer name,
# Spanish league seller, transfer position, recorded fee.
MOVES = [
    (24254, 16, 'D', 8, 'Poli -', '20/3/1977', 'Poli', 'RCD Mallorca', 'Left-Back', 'free transfer'),
    (68354, 21, 'M', 18, 'Jandro', '27/2/1979', 'Jandro', 'Celta de Vigo', 'Attacking Midfield', '?'),
    (12174, 22, 'F', 25, 'John Aloisi', '5/2/1976', 'John Aloisi', 'CA Osasuna', 'Centre-Forward', 'free transfer'),
    (13885, 4, 'M', 34, 'Juan Jesus Gutierrez', '17/2/1980', 'Juanito', 'Málaga CF', 'Defensive Midfield', 'free transfer'),
]


# ESPN, BDFutbol, shirt in register, identity, birthday, starts,
# in-game display name, position, football nation.
ROSTER = [
    (69976, 900, 1, 'Franco Costanzo', '05/09/1980', 31,
     'Franco Costanzo', 'GK', 'Argentina'),
    (30595, 523, 2, 'David Coromina Pararols', '09/09/1974', 23,
     'David Coromina', 'RB', 'Spain'),
    (12427, 1952, 3, 'Mauricio Andrés Pellegrino Luna', '05/10/1971', 11,
     'Mauricio Pellegrino', 'CB', 'Argentina'),
    (13885, 1644, 4, 'Juan Jesús Gutiérrez Robles', '17/02/1980', 34,
     'Juanito Gutiérrez', 'CDM', 'Spain'),
    (68548, 1574, 5, 'Josu Sarriegi Zumárraga', '19/01/1979', 30,
     'Josu Sarriegi', 'CB', 'Spain'),
    (12260, 2131, 6, 'Óscar Téllez Gómez', '02/04/1975', 2,
     'Óscar Téllez', 'CB', 'Spain'),
    (24259, 1755, 7, 'Lluís Carreras Ferrer', '24/09/1972', 4,
     'Lluís Carreras', 'LB', 'Spain'),
    (68357, 2635, 8, 'Wesley Lopes da Silva', '10/11/1980', 3,
     'Wesley Lopes', 'CF', 'Brazil'),
    (12268, 2414, 9, 'Rubén Navarro Méndez', '06/06/1978', 10,
     'Rubén Navarro', 'ST', 'Spain'),
    (12079, 684, 10, 'Enrique de Lucas Martínez', '17/08/1978', 18,
     'Quique de Lucas', 'CAM', 'Spain'),
    (9302, 2185, 11, 'Pape Bouna Thiaw', '05/02/1981', 0,
     'Pape Thiaw', 'ST', 'Senegal'),
    (12432, 929, 12, 'Gaspar Gálvez Burgos', '07/07/1979', 19,
     'Gaspar Gálvez', 'CB', 'Spain'),
    (68351, 4940, 13, 'Nicolas Ardouin', '07/02/1978', 0,
     'Nicolas Ardouin', 'GK', 'France'),
    (22939, 1031, 14, 'Henri Arnaud Antchouet Rebienot', '02/08/1979', 0,
     'Henri Antchouet', 'ST', 'Gabon'),
    (28606, 2451, 15, 'Santiago Silvino Carpintero Fernández', '28/09/1976', 22,
     'Santiago Carpintero', 'CM', 'Spain'),
    (24254, 1033, 16, 'Hipólito Fernández Serrano', '20/03/1977', 8,
     'Poli', 'LB', 'Spain'),
    (12133, 637, 17, 'Eduardo Alonso Álvarez', '30/05/1974', 35,
     'Edu Alonso', 'RM', 'Spain'),
    (12262, 1939, 18, 'Martín Mauricio Astudillo', '10/07/1977', 32,
     'Martín Astudillo', 'CM', 'Argentina'),
    (24125, 2381, 19, 'Rodolfo Bodipo Díaz', '25/10/1977', 29,
     'Rodolfo Bodipo', 'ST', 'Equatorial Guinea'),
    (28620, 1532, 20, 'José María Mena García', '28/09/1978', 3,
     'José María Mena', 'ST', 'Spain'),
    (68354, 83, 21, 'Alejandro Castro Fernández', '27/02/1979', 18,
     'Jandro Castro', 'CAM', 'Spain'),
    (12174, 1297, 22, 'John Aloisi', '05/02/1976', 25,
     'John Aloisi', 'ST', 'Australia'),
    (36805, 141, 23, 'Anderson Luís Carvalho', '19/07/1981', 38,
     'Nenê', 'CAM', 'Brazil'),
    (68362, 286, 24, 'Arthuro Henrique Bernhardt', '27/08/1982', 1,
     'Arthuro', 'ST', 'Brazil'),
    (12904, 2379, 25, 'Roberto Óscar Bonano', '24/01/1970', 7,
     'Roberto Bonano', 'GK', 'Argentina'),
    (68358, 1962, 26, 'Mehdi Gregory Giuseppe Lacen', '15/03/1984', 9,
     'Mehdi Lacen', 'CDM', 'Algeria'),
]


def check_window(sheets, transfers, bundesliga, records, players, values, starts, dates, window):
    data = Path('src/data/clubManagerAlaves2005.ts').read_text(encoding='utf8')
    assert data.count('{ id: ') == len(ROSTER) == 26
    current = (records / 't2005-063.html').read_text(encoding='utf8')
    assert {row[2] for row in ROSTER} == set(range(1, 27))
    assert len({row[1] for row in ROSTER}) == len({row[0] for row in ROSTER}) == 26
    by_id = Counter()
    for (key, _, _), total in starts.items():
        by_id[key] += total
    for key, bdf, shirt, full, dob, count, name, pos, nation in ROSTER:
        profile = page(records, f'j{bdf}.html')
        assert f'Nombre completo {full} Fecha de nacimiento {dob}' in profile, full
        assert '2005-06 Alavés 1ª' in profile, name
        # Club register linked to the profile, not just a matching name.
        left, right = current.split(f"/j/j{bdf}.html'>", 1)
        shirt_cell = left.rsplit('<tr', 1)[1].split('</td>', 1)[0]
        assert re.sub('<[^>]+>', '', '<tr' + shirt_cell).strip() == str(shirt), name
        row = right.split('</tr>', 1)[0]
        assert full in row, full
        assert int(re.findall(r'>(\d+)</td>', row)[2]) == by_id[key] == count, name
        assert dates[key, shirt] and dates[key, shirt][0] < '2006-01-01', name
        birth = datetime.strptime(dob, '%d/%m/%Y')
        evidence = sheets / f'{key}.dob'
        person = json.loads(evidence.read_text()) if evidence.exists() else {}
        if key == 68362:
            assert person['fullName'] == 'Henrique Arthuro'
        if not person.get('displayDOB'):
            assert key in {9302, 68351, 22939, 68362}
        else:
            other = datetime.strptime(person['displayDOB'], '%d/%m/%Y')
            assert birth.year == other.year
            if other != birth:
                assert (key, other.date().isoformat()) in {
                    (12904, '1970-12-24'), (12260, '1975-02-02'), (12262, '1977-10-07'),
                }
        assert (f"id: {key}, bdf: {bdf}, shirt: {shirt}, name: {name!r}, position: '{pos}', "
                f"nation: '{nation}', age: {2004 - birth.year},") in data, name
    # The only later starters were Georgiev and Begoña. Gnakpa was
    # still in the B team and the first-team reserve did not appear.
    assert set(by_id) - {r[0] for r in ROSTER} == {76534, 76530}
    assert by_id[76534] == by_id[76530] == 3
    assert dates[76530, 6][0] >= '2006-01-01'
    assert '28 de enero de 2006' in page(records, 'ibas')
    assert 'Ibón Begoña es desde ayer nuevo jugador del Alavés' in page(records, 'ibas')
    assert '2005-06 Alavés B 2ªB' in page(records, 'j7660.html')
    assert '2005-06 Alavés 1ª 22 0 0 ' in page(records, 'j7660.html')
    assert 'Wesley' in page(records, 't2005-063.html')
    assert dates[68357, 20] == ['2006-04-09']  # late unused sub, not Mena's registration
    with transfers.open(encoding='utf8') as src:
        spain = list(csv.DictReader(src))
    with bundesliga.open(encoding='utf8') as src:
        german = list(csv.DictReader(src))

    def one(dataset, year, player, club, direction, other, fee, season='Summer'):
        hits = [r for r in dataset if (
            r['year'], r['transfer_period'], r['player_name'], r['club_name'],
            r['transfer_movement'], r['club_involved_name'], r['fee']
        ) == (str(year), season, player, club, direction, other, fee)]
        assert len(hits) == 1, (player, year, club)
    for name, former, fee, profile in [
        ('Henri Antchouet', 'Belenenses', 'free transfer', 1031),
        ('Wesley', 'Penafiel', '€1.40m', 2635),
    ]:
        one(spain, 2005, name, 'Deportivo Alavés', 'in', former, fee)
        one(spain, 2005, name, 'Deportivo Alavés', 'out', 'Vit. Guimarães', 'loan transfer', 'Winter')
        career = page(records, f'j{profile}.html')
        assert career.index('2005-06 Alavés 1ª') < career.index('2005-06 Vitória de Guimarães')
    one(spain, 2005, 'Franco Costanzo', 'Deportivo Alavés', 'in', 'River Plate', 'free transfer')
    one(spain, 2005, 'Blagoy Georgiev', 'Deportivo Alavés', 'in', 'Slavia Sofia', 'loan transfer', 'Winter')
    one(spain, 2005, 'Élton', 'Deportivo Alavés', 'in', 'Santos FC', 'free transfer', 'Winter')
    assert '2004-05 Alavés 2ª' in page(records, 'j1755.html')
    assert '2004-05 Alavés 2ª' in page(records, 'j2131.html')
    assert '2005-06 Alavés 1ª 27 0 0 0 0 0 0 15' in page(records, 'j4940.html')
    assert window['Mehdi Lacen', 'Defensive Midfield', 'free transfer', 'Deportivo Alavés', 'AS Valence', 'in'] == 1
    for bdf, evidence in [
        (523, 'Lateral izquierdo Lateral derecho'), (929, 'Central Lateral derecho'),
        (1644, 'Central Centrocampista'), (1755, 'Central Centrocampista Lateral izquierdo'),
        (637, 'Lateral derecho Centrocampista'), (2381, 'Nacionalidad Guinea Ecuatorial'),
        (1962, 'Nacionalidad Argelia Francia'), (1031, 'País de nacimiento Gabón'),
    ]:
        assert evidence in page(records, f'j{bdf}.html')
    assert 'played as a right midfielder' in page(records, 'edu')
    assert 'as a defensive midfielder' in page(records, 'mart')
    assert 'left-back but also as a defensive midfielder' in page(records, 'lc')
    assert 'milieu gauche' in page(records, 'nenefr')

    # Follow both ends of the loan, then the actual permanent transfer.
    end = 'End of loanJun 30, 2005'
    one(spain, 2005, 'Bernardo Romeo', 'RCD Mallorca', 'out', 'Hamburger SV', end)
    one(german, 2005, 'Bernardo Romeo', 'Hamburger SV', 'in', 'RCD Mallorca', end)
    one(german, 2005, 'Bernardo Romeo', 'Hamburger SV', 'out', 'CA Osasuna', '€1.00m')
    one(spain, 2005, 'Bernardo Romeo', 'CA Osasuna', 'in', 'Hamburger SV', '€1.00m')
    for year, direction, fee in [(2005, 'in', 'loan transfer'), (2006, 'out', 'End of loanJun 30, 2006')]:
        one(spain, year, 'Fernando Navarro', 'RCD Mallorca', direction, 'Barcelona', fee)
        one(spain, year, 'Fernando Navarro', 'FC Barcelona', 'out' if direction == 'in' else 'in', 'RCD Mallorca', fee)
    one(spain, 2005, 'Andrija Delibasic', 'RCD Mallorca', 'out', 'SC Braga', 'loan transfer')
    one(spain, 2006, 'Andrija Delibasic', 'RCD Mallorca', 'in', 'SC Braga', 'End of loanJun 30, 2006')
    assert '2005-06 Braga 1ª' in page(records, 'j165.html')
    assert 'Bernardo Daniel Romeo' in page(records, 't2004-0524.html')
    for club, team_id, profile, full, starts_count in [
        ('Osasuna', 27, 320, 'Bernardo Daniel Romeo', 19),
        ('Osasuna', 27, 2251, 'Pierre Achille Webó Kouamo', 17),
        ('Mallorca', 24, 766, 'Fernando Navarro Corbacho', 33),
        ('Mallorca', 24, 2589, 'Víctor Manuel Casadesús Castaño', 20),
    ]:
        assert full in page(records, f't2005-06{team_id}.html')
        career = page(records, f'j{profile}.html')
        assert full in career
        assert int(career.split(f'2005-06 {club} 1ª ', 1)[1].split()[2]) == starts_count

    # Include all disputed birthdays. Retain values from the first
    # snapshot for existing players. Only import quotes for additions.
    dates={datetime.strptime(x[4],'%d/%m/%Y').date().isoformat() for x in ROSTER}
    dates.update(('1982-06-25','1985-02-28','1977-09-10','1982-01-20','1981-04-24','1970-12-24','1977-10-07','1975-02-02'))
    with players.open(encoding='utf8') as src:
        candidates = {p['player_id']: p for p in csv.DictReader(src) if p['date_of_birth'][:10] in dates}
    latest = {}
    with values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            key = row['player_id']
            if key in candidates and row['date'] <= '2005-09-01':
                latest[key] = max(latest.get(key, ()), (row['date'], int(row['market_value_in_eur'])))
    assert set(latest) == set('411 3172 3322 4248 4531 4740 4755 6861 7593 7784 7795 7867 10289 16458 16589 22377 27390 29007 19301 25825'.split())
    assert candidates['16589']['name'] == 'Pierre Webó' and latest['16589'] == ('2004-10-04', 400000)
    assert candidates['35540']['name'] == 'Víctor Casadesús' and '35540' not in latest
    assert candidates['4248']['name'] == 'Diego' and latest['4248'][1] == 13000000
    print('All 26 Alavés registrations, 412 starts, six later starts and the linked Mallorca and Osasuna changes matched.')


def check(sheets, transfers, records, players, values, bundesliga=None):
    team = TEAMS['Alavés'][1]
    events = json.loads((sheets / 'Alavés.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == 38
    starts, dates = Counter(), defaultdict(list)
    for event in sorted(events, key=lambda item: item['date']):
        data = json.loads((sheets / ('Alavés' + event['id'] + '.rows')).read_text())
        status, starters = eleven(data, team)
        assert status == 'accepted', event['id']
        for player in starters:
            starts[int(player['athlete']['id']), int(player['jersey']), role(player)] += 1
        roster = next(r['roster'] for r in data['rosters'] if r['team']['id'] == team)
        for p in roster:
            if p.get('active'):
                dates[int(p['athlete']['id']), int(p['jersey'])].append(event['date'][:10])
    assert sum(starts.values()) == 418
    assert dates[68358, 22] == ['2005-08-27']
    assert dates[68358, 26][0] == dates[12174, 22][0] == '2005-09-18'
    assert {key for key, shirt in dates if shirt == 22} == {68358, 12174}
    assert dates[9302, 11][0] == '2005-11-20'  # Thiaw played, though he never started.
    assert starts[36805, 23, 'F'] == 38
    assert starts[24125, 19, 'M'] == 29

    with transfers.open(encoding='utf8') as src:
        window = Counter((r['player_name'], r['position'], r['fee'], r['club_name'],
                          r['club_involved_name'], r['transfer_movement']) for r in csv.DictReader(src)
                         if r['year'] == '2005' and r['transfer_period'] == 'Summer')
    raw = Path('src/data/clubManagerEra2005.ts').read_text(encoding='utf8')
    legacy = {
        'Poli': ('Mallorca', 'Poli', 'LB', 0.8),
        'Jandro': ('Celta Vigo', 'Jandro Castro', 'CAM', 0.8),
        'John Aloisi': ('Osasuna', 'John Aloisi', 'ST', 1.5),
    }
    identities = {
        'Poli': (1033, 'Hipólito Fernández Serrano', 'Mallorca'),
        'Jandro': (83, 'Alejandro Castro Fernández', 'Celta de Vigo'),
        'John Aloisi': (1297, 'John Aloisi', 'Osasuna'),
        'Juanito': (1644, 'Juan Jesús Gutiérrez Robles', 'Málaga'),
    }
    prior, current = [page(records, f't{year}3.html') for year in ['2004-05', '2005-06']]
    assert ' Sarr El-Hadji Pape Sarr ' in prior and 'El-Hadji Pape Sarr' not in current
    sarr = page(records, 'j4943.html')
    assert '2004-05 Alavés 2ª' in sarr and '2005-06 Alavés 1ª' not in sarr
    assert '11 Thiaw Pape Bouna Thiaw ' in current
    thiaw = page(records, 'j2185.html')
    assert '2004-05 Alavés 2ª' in thiaw and '2005-06 Alavés 1ª 24 5 0 0 5 ' in thiaw
    for key, shirt, line, count, profile, dob, name, seller, position, fee in MOVES:
        assert starts[key, shirt, line] == count
        person = json.loads((sheets / f'{key}.dob').read_text())
        assert (person['fullName'], person['displayDOB']) == (profile, dob)
        assert window[name, position, fee, 'Deportivo Alavés', seller, 'in'] == 1
        assert window[name, position, fee, seller, 'Alavés', 'out'] == 1
        bdf, full, former = identities[name]
        entry = page(records, f'j{bdf}.html')
        birth = datetime.strptime(dob, '%d/%m/%Y')
        assert f'Nombre completo {full} Fecha de nacimiento {birth:%d/%m/%Y}' in entry
        assert f'2004-05 {former} ' in entry and '2005-06 Alavés 1ª' in entry
        assert f" {shirt} {name.split()[-1]} {full} " in current
        age = 2004 - birth.year
        if name == 'Juanito':
            assert age == 24 and raw.count("n: 'Juanito',") == 1
            betis = raw.split("  'Real Betis': [", 1)[1].split('],', 1)[0]
            assert "n: 'Juanito', p: 'CB', a: 28," in betis
        else:
            club, player, pos, value = legacy[name]
            roster = raw.split(f"  '{club}': [", 1)[1].split('],', 1)[0]
            assert f"n: '{player}', p: '{pos}', a: {age}, v: {value}," in roster
    # Two additional historical prices. Never borrow Vignal's price for
    # Nenê on the same birthday, or use a summer fee as the market value.
    for key, shirt, label, bdf, full, dob in [
        (24125, 19, 'Bodipo', 2381, 'Rodolfo Bodipo Díaz', '25/10/1977'),
        (36805, 23, 'Nenê', 141, 'Anderson Luís Carvalho', '19/07/1981'),
    ]:
        birth = datetime.strptime(dob, '%d/%m/%Y')
        person = json.loads((sheets / f'{key}.dob').read_text())
        assert datetime.strptime(person['displayDOB'], '%d/%m/%Y') == birth
        assert f' {shirt} {label} {full} ' in current
        assert f'Nombre completo {full} Fecha de nacimiento {dob}' in page(records, f'j{bdf}.html')
    with players.open(encoding='utf8') as src:
        matches = {p['player_id']: (p['name'], p['date_of_birth'][:10], p['sub_position'])
                   for p in csv.DictReader(src) if p['date_of_birth'][:10] in
                   {'1980-02-17', '1977-10-25', '1981-07-19'}}
    assert matches['7795'] == ('Juanito', '1980-02-17', 'Defensive Midfield')
    assert matches['7867'] == ('Rodolfo Bodipo', '1977-10-25', 'Centre-Forward')
    assert matches['29091'] == ('Nenê', '1981-07-19', 'Attacking Midfield')
    latest = {}
    with values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            key = row['player_id']
            if key in matches and row['date'] <= '2005-09-01':
                latest[key] = max(latest.get(key, ()), (row['date'], int(row['market_value_in_eur'])))
    assert latest == {'7795': ('2004-10-09', 300000), '7867': ('2004-10-04', 400000),
                      '4755': ('2005-02-15', 1500000)}
    assert matches['4755'][0] == 'Grégory Vignal'
    if bundesliga:
        check_window(sheets, transfers, bundesliga, records, players, values, starts, dates, window)
    print('Alavés, 38 accepted sheets, 418 starts, four two-sided transfers, two prices and one namesake at Betis.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sheets', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--players', type=Path, required=True)
    parser.add_argument('--values', type=Path, required=True)
    parser.add_argument('--bundesliga', type=Path, help='Also check the September window against bundesliga.csv')
    check(**vars(parser.parse_args()))
