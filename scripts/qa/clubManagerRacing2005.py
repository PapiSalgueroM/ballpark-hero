"""Audit Racing Santander's 2005/06 league record before changing the game.

Use the esp.1 --sheets cache documented in clubManagerBackLines2005.py.
--season is BDFutbol es/t/t2005-06.html. In --records save its team page
es/t/t2005-0629.html as t2005-0629.html. Save each es/j/j<ID>.html profile
as j<ID>.html.gz and each es/p/p.php?id=<ID> sheet as p<ID>.html.gz.
For --transfers (ewenme Primera CSV), include the adjacent seasons
t2004-0529.html and t2006-0729.html. For prices, use player-scores v679.
For --registration include premier-league.csv next to the Spanish transfers.
In the registration folder cache BDFutbol t2004-0514, t2005-0614, t2004-0533,
t2005-0633, t2005-067, t2005-0613, t2005-0611, t2005-0636, j1750, j1963,
j854, j1920 and j181 with their .html extensions. Cache the English Wikipedia
profiles Óscar_Serrano_(footballer) as oscar and Vitolo_(footballer,_born_1983)
as vitolo.
"""
import argparse
import csv
import gzip
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven


# BDFutbol IDs of the players who took the field, keyed by ESPN athlete.
# Unused substitutes have no ESPN requirement. Some entries there refer
# to a different club or reuse shirt 13 after the January keeper change.
PLAYED = {
    '19086': 627, '28040': 2164, '28105': 304, '24115': 1369,
    '9466': 2109, '14533': 2598, '48735': 742, '44226': 2134,
    '12235': 844, '14564': 241, '46280': 1652, '76788': 1662,
    '24117': 2493, '59084': 248, '12234': 2147, '45844': 471,
    '33386': 1319, '24114': 329, '12082': 509, '68478': 2530,
    '68420': 1955, '21976': 1034, '36929': 2302, '68481': 2637,
    '68141': 714, '68567': 2445, '71664': 458, '68579': 1429,
    '76099': 1035, '71660': 87,
}
# These three feeds cannot yield an unambiguous XI with substitutions.
CORRECTIONS = {
    '188564': (24066, 'incomplete'), '188397': (24034, 'conflict'), '188715': (24026, 'conflict'),
}
# Other games have eleven starters but a player or shirt is wrong.
# (event, reported athlete) -> match sheet, reported shirt, actual player
CONFLICTS = {
    ('188710', '71660'): (24107, 35, 248),
    ('188518', '71660'): (24156, 35, 248),
    ('188709', '59084'): (24119, 31, 248),
    ('188669', '45844'): (24177, 15, 471),
    ('188594', '14564'): (24016, 16, 241),
}


def read_gzip(path):
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return f.read()


def plain(html):
    return ' '.join(re.sub('<[^>]+>', ' ', html).split())


def register(records):
    team = (records / 't2005-0629.html').read_text()
    shirts, totals = {}, {}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', team, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        assert key not in shirts
        shirt = plain(row.split('</td>')[0])
        shirts[key] = int(shirt) if shirt else None
        name = re.search("d-none d-md-block float-left'>([^<]+)", row)[1]
        profile = plain(read_gzip(records / f'j{key}.html.gz'))
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in profile, key
        season = re.search(r'2005-06 Racing de Santander 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        line = list(map(int, season[1].split()))
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', row)[-10:]))
        assert line[:5] + [line[7]] + line[12:15] == table[:9], key
        assert line[1] == line[2] + line[4]
        totals[key] = line[2], line[4], line[7]
    assert len(shirts) == 36 and len(PLAYED) == len(set(PLAYED.values())) == 30
    assert {k for k, (starts, subs, _) in totals.items() if starts + subs} == set(PLAYED.values())
    assert {k for k, count in totals.items() if not sum(count)} == {2153, 100021, 5531}
    assert {k for k, n in shirts.items() if n == 13} == {244, 1662}
    return shirts, totals


def side(html, away, shirts, starting):
    # Check the side before the identity. Alfaro represented Sevilla in
    # August and Marqués turned up on the other side later in the year.
    tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', html, re.S) if 'href="../j/j' in t]
    assert len(tables) == 2
    players = {}
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tables[int(away)], re.S):
        link = re.search(r'href="../j/j(\d+)\.html"', tr)
        if not link:
            continue
        key = int(link[1])
        assert key not in players and shirts[key] == int(plain(tr.split('</td>')[0])), key
        players[key] = 'S' if starting else 'U' if 'title="Entra"' in tr else 'B'
    return players


def matchdays(season, records, shirts):
    matches = {}
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', season.read_text(), re.S):
        if 'Racing de Santander' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        fixture = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        away = not label[11:].startswith('Racing de Santander ')
        raw = read_gzip(records / f'p{fixture}.html.gz')
        assert label[:10] + ' | BDFutbol' in raw
        team, bench = raw.split('<h2>Suplentes</h2>')
        first = side(team, away, shirts, True)
        reserves = side(bench.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert day not in matches and not first.keys() & reserves.keys()
        assert len(first) == 11 and len(reserves) == (5 if fixture == 24376 else 7)
        assert sum(status == 'U' for status in reserves.values()) <= 3
        assert len(first.keys() & {627, 1662, 244}) == 1
        matches[day] = fixture, {**first, **reserves}
    assert len(matches) == len({i for i, _ in matches.values()}) == 38
    return matches


def compare(matches, sheets, shirts):
    events = json.loads((sheets / 'Racing Santander.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == 38
    assert {e['date'][:10] for e in events} == matches.keys()
    fixed, adjusted = set(), set()
    for event in events:
        key, day = event['id'], event['date'][:10]
        fixture, recorded = matches[day]
        data = json.loads((sheets / f'Racing Santander{key}.rows').read_text())
        verdict, players = eleven(data, '87')
        if verdict != 'accepted':
            assert CORRECTIONS[key] == (fixture, verdict)
            fixed.add(key)
            continue
        team, = (t for t in data['rosters'] if t['team']['id'] == '87')
        bench = [p for p in team['roster'] if p.get('subbedIn') and p.get('active')]

        def identity(p):
            code, number = p['athlete']['id'], int(p['jersey'])
            if (key, code) in CONFLICTS:
                sheet, reported, actual = CONFLICTS[key, code]
                assert (sheet, reported) == (fixture, number)
                assert PLAYED[code] != actual or number != shirts[actual]
                adjusted.add((key, code))
                return actual
            assert shirts[PLAYED[code]] == number, (key, code)
            return PLAYED[code]

        xi = [identity(p) for p in players]
        used = [identity(p) for p in bench]
        assert len(set(xi + used)) == 11 + len(used)
        assert set(xi) == {k for k, flag in recorded.items() if flag == 'S'}, day
        assert set(used) == {k for k, flag in recorded.items() if flag == 'U'}, day
    assert fixed == CORRECTIONS.keys() and adjusted == CONFLICTS.keys()


def opening(records, transfers, shirts, logs):
    # A season roster includes winter transfers and reserve players. Use
    # registrations and actual opening matchday selections, not a shirt cutoff.
    before = (records / 't2004-0529.html').read_text()
    after = (records / 't2006-0729.html').read_text()
    team = (records / 't2005-0629.html').read_text()
    reserves = set()
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', team, re.S):
        if 'vora-left-div filial' in tr.split('</td>')[0]:
            reserves.add(int(re.search(r"href='../j/j(\d+)\.html'", tr)[1]))
    assert reserves == {1652, 2302, 2445, 248, 458, 87, 6280, 200733, 100021}
    promoted = {key for key in reserves if logs[key] and logs[key][0] == '2005-08-28'}
    assert promoted == {1652, 2302, 2445}
    assert all(not logs[k] or logs[k][0] >= '2005-10-27' for k in reserves - promoted)
    with transfers.open() as f:
        rows = [r for r in csv.DictReader(f) if r['club_name'] == 'Racing Santander']
    summer = {r['player_name']: r for r in rows if r['year'] == '2005' and r['transfer_period'] == 'Summer'}
    for key, name, destination in [
        (1963, 'Mehdi Nafti', 'Birmingham'), (1920, 'Mario Regueiro', 'Valencia'),
        (854, 'Javi Guerrero', 'Celta de Vigo'), (949, 'Gerardo Torrado', 'CD Cruz Azul'),
        (1750, 'Líbero Parri', 'Valencia'), (181, 'Javier Arizmendi', 'Atlético Madrid'),
        (2659, 'Yossi Benayoun', 'West Ham'), (762, 'Fernando Morán', 'Cádiz CF'),
    ]:
        assert f"href='../j/j{key}.html'" in before and key not in shirts
        assert summer[name]['club_involved_name'] == destination and summer[name]['transfer_movement'] == 'out'
    assert all(summer[name]['club_involved_name'] == 'Racing B' for name in ['Samuel San José', 'Juanjo Expósito'])
    assert summer['Raúl Martín']['fee'] == 'End of loanJun 30, 2005'
    assert summer['Pablo Casar']['transfer_movement'] == 'out' and not logs[2153]
    assert not logs[5531] and shirts[5531] is None
    dealing = {(r['year'], r['transfer_movement'], r['fee'], r['club_involved_name'])
               for r in rows if r['player_name'] == 'Antoñito' and r['year'] in ('2005', '2006')}
    assert dealing == {('2005', 'in', 'loan transfer', 'Sevilla FC'),
                       ('2006', 'out', 'End of loanJun 30, 2006', 'Sevilla FC')}
    assert "href='../j/j241.html'" not in after and logs[241][0] == '2005-09-11'
    winter = {714: 'Ezequiel Garay', 1955: 'Mauricio Pinilla', 471: 'Damià',
              2147: 'Pablo Alfaro', 1662: 'Juanjo Valencia', 1035: 'Ho-jin Lee'}
    assert {r['player_name'] for r in rows if r['year'] == '2005' and r['transfer_period'] == 'Winter'
            and r['transfer_movement'] == 'in'} == set(winter.values())
    assert all(logs[k][0].startswith('2006-') for k in winter)
    first = shirts.keys() - (reserves - promoted) - winter.keys() - {2153, 5531}
    assert len(first) == len({shirts[k] for k in first}) == 22
    assert all(logs[k][0] <= '2005-09-21' for k in first)
    assert {k for k in first if shirts[k] in (1, 13)} == {627, 244}
    print('22 September candidates including three reserves from the opener. Checked eight departures and the Sevilla loan.')
    return first


def prices(records, players, values, first, extra=None):
    # Use both the identity and date of birth. Moratón and Ignashevich
    # share a birthday. The latter's price cannot stand in for the former.
    quotes = {
        '3495': (627, 'Dudu Aouate', '2004-10-04', 2000000, 'Racing Santander'),
        '25414': (1429, 'Fernando Marqués', '2004-10-04', 500000, 'Racing Santander'),
        '7821': (509, 'David Aganzo', '2004-10-04', 1500000, 'Racing Santander'),
        '26373': (2134, 'Óscar Serrano', '2004-10-19', 300000, 'RCD Espanyol Barcelona'),
        '5516': (2637, 'Wilfried Dalmat', '2004-10-04', 500000, 'Grenoble Foot 38'),
        '16124': (304, 'Ayoze Díaz', '2004-10-04', 150000, 'Racing Santander'),
        '28002': (471, 'Damià Abella', '2004-12-20', 2000000, 'FC Barcelona B'),
        '6160': (1955, 'Mauricio Pinilla', '2005-01-23', 2000000, 'Sporting CP'),
    }
    if extra:
        quotes['25411'] = (181, 'Javier Arizmendi', '2004-10-04', 1500000, 'Racing Santander')
    with players.open() as f:
        persons = {p['player_id']: p for p in csv.DictReader(f) if p['player_id'] in quotes}
    assert persons.keys() == quotes.keys()
    for code, (profile, name, *_) in quotes.items():
        text = plain((extra / 'j181.html').read_text() if profile == 181
                     else read_gzip(records / f'j{profile}.html.gz'))
        birth = re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', text)[1]
        assert persons[code]['name'] == name
        assert persons[code]['date_of_birth'][:10] == datetime.strptime(birth, '%d/%m/%Y').date().isoformat()
    latest = {}
    with values.open() as f:
        for row in csv.DictReader(f):
            code, date = row['player_id'], row['date'][:10]
            if code not in quotes or date >= '2005-09-01':
                continue
            value = date, int(row['market_value_in_eur']), row['current_club_name']
            if code in latest and latest[code][0] == date:
                assert latest[code] == value
            if code not in latest or latest[code][0] < date:
                latest[code] = value
    assert latest == {code: row[2:] for code, row in quotes.items()}
    outside = {row[0] for row in quotes.values()} - first
    assert outside == ({471, 1955, 181} if extra else {471, 1955})
    print('Six opening quotes. Two more belong to January arrivals.')
    return {row[0]: row[3] for row in quotes.values()}


def check_registration(first, shirts, records, extra, transfers, quoted):
    # A price observation does not establish the player's club. Check
    # outgoing transfers against the receiving team and season profiles.
    with transfers.open() as f:
        moves = list(csv.DictReader(f))
    with transfers.with_name('premier-league.csv').open() as f:
        moves.extend(csv.DictReader(f))

    def confirm(name, club, partner, direction, fee, year='2005', period='Summer'):
        rows = [p for p in moves if p['player_name'] == name and p['club_name'] == club
                and p['club_involved_name'] == partner and p['year'] == year
                and p['transfer_period'] == period and p['transfer_movement'] == direction]
        assert len(rows) == 1 and rows[0]['fee'] == fee, (name, club, partner, direction)

    confirm('Mehdi Nafti', 'Birmingham City', 'Racing', 'in', '€1.50m')
    confirm('Mario Regueiro', 'Valencia CF', 'Racing', 'in', '€1.20m')
    confirm('Javi Guerrero', 'Celta de Vigo', 'Racing', 'in', 'free transfer')
    confirm('Javier Arizmendi', 'Atlético de Madrid', 'Racing', 'in', 'End of loanJun 30, 2005')
    confirm('Javier Arizmendi', 'Atlético de Madrid', 'Dep. La Coruña', 'out', '€2.00m', period='Winter')
    confirm('Líbero Parri', 'Valencia CF', 'Racing', 'in', 'End of loanJun 30, 2005')
    confirm('Líbero Parri', 'Valencia CF', 'Albacete', 'out', 'free transfer')
    confirm('Óscar Serrano', 'RCD Espanyol Barcelona', 'Racing', 'out', 'free transfer')
    confirm('Javi Casquero', 'Sevilla FC', 'Racing', 'out', '€700Th.')
    confirm('Antoñito', 'Sevilla FC', 'Racing', 'out', 'loan transfer')
    confirm('Antoñito', 'Sevilla FC', 'Racing', 'in', 'End of loanJun 30, 2006', year='2006')

    def club(code):
        return {int(k) for k in re.findall(r"href='../j/j(\d+)\.html'", (extra / f't{code}.html').read_text())}

    assert 2134 in club('2004-0514') - club('2005-0614')
    assert {241, 844} <= club('2004-0533') - club('2005-0633')
    assert 181 in club('2005-067') & club('2005-0613')
    assert 854 in club('2005-0611') and 1920 in club('2005-0636')
    parri = plain((extra / 'j1750.html').read_text())
    assert '2005-06 Valencia 1ª 23 0 0' in parri and '2005-06 Albacete 2ª 23 33 26' in parri
    assert '2005-06 Birmingham 1ª 27 1 1' in plain((extra / 'j1963.html').read_text())
    assert 'left winger' in plain((extra / 'oscar').read_text())
    assert 'defensive midfielder' in plain((extra / 'vitolo').read_text())

    expected = {
        627: ('Dudu Aouate', 'GK'), 2109: ('Oriol Lozano', 'CB'), 329: ('Neru', 'CB'),
        2598: ('Vitolo', 'CM'), 1429: ('Fernando Marqués', 'RW'), 1034: ('Walid Regragui', 'RB'),
        509: ('David Aganzo', 'ST'), 1319: ('Jonathan Valle', 'CAM'), 2134: ('Óscar Serrano', 'LM'),
        244: ('Toño', 'GK'), 2164: ('Pablo Pinillos', 'RB'), 2637: ('Wilfried Dalmat', 'RW'),
        2530: ('Stéphane Dalmat', 'CM'), 844: ('Javi Casquero', 'CDM'), 241: ('Antoñito', 'ST'),
        304: ('Ayoze Díaz', 'LB'), 1369: ('José Moratón', 'CB'), 742: ('Felipe Melo', 'CDM'),
        2493: ('Sergio Matabuena', 'CDM'), 2302: ('Raúl Martín', 'RM'), 2445: ('Samuel San José', 'CB'),
        1652: ('Juanjo Expósito', 'ST'),
    }
    assert expected.keys() == first
    destinations = {
        854: ('Javi Guerrero', 'ST', 'Celta Vigo'), 1920: ('Mario Regueiro', 'LW', 'Valencia'),
        1963: ('Mehdi Nafti', 'CDM', 'Birmingham City'), 181: ('Javier Arizmendi', 'ST', 'Atlético Madrid'),
    }
    source = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerRacing2005.ts').read_text()
    home, other = source.split('export const racingMoves05 =')
    checked, prices = set(), {}
    for block, opening_ids in [(home, first), (other, destinations.keys())]:
        for row in re.findall(r'  \{ (?:shirt: \d+, )?bdf: [^\n]+', block):
            p = re.search(r"bdf: (\d+), name: '([^']+)', position: '([A-Z]+)'.*age: (\d+)", row)
            key = int(p[1])
            assert key in opening_ids and key not in checked
            if key in first:
                assert int(re.search(r'shirt: (\d+)', row)[1]) == shirts[key]
                assert (p[2], p[3]) == expected[key]
                text = plain(read_gzip(records / f'j{key}.html.gz'))
                for player, role, tag in [(329, 'Central Lateral izquierdo', 'LB'), (2164, 'Lateral izquierdo Lateral derecho', 'LB'),
                                          (742, 'Central Centrocampista', 'CB'), (1319, 'Delantero', 'ST'),
                                          (2134, 'Delantero Centrocampista', 'LW'), (2598, 'Centrocampista', 'CDM')]:
                    if key == player:
                        assert role in text and f"other: ['{tag}']" in row
            else:
                assert (p[2], p[3], re.search(r"club: '([^']+)'", row)[1]) == destinations[key]
                text = plain((extra / f'j{key}.html').read_text())
            year = int(re.search(r'Fecha de nacimiento \d+/\d+/(\d{4})', text)[1])
            assert int(p[4]) == 2004 - year, key
            price = re.search(r'priceEur: (\d+)', row)
            if price:
                prices[key] = int(price[1])
            checked.add(key)
    assert checked == first | destinations.keys()
    assert prices == {k: v for k, v in quoted.items() if k in checked}
    assert home.count('estimatedGbpM:') == 13 and home.count('retained: true') == 3
    loan = other.split('export const antonito05 = {')[1].split('} as const')[0]
    assert "name: 'Antoñito', position: 'ST', nation: 'Spain', age: 26" in loan
    assert "club: 'Racing Santander', parent: 'Sevilla', endDate: '2006-06-30'" in loan
    print('22 opening shirts, four new destinations, 26 ages, six extra roles, seven prices and one loan checked.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['records', 'sheets', 'season']:
        parser.add_argument('--' + arg, required=True, type=Path)
    for arg in ['transfers', 'players', 'values']:
        parser.add_argument('--' + arg, type=Path)
    parser.add_argument('--registration', type=Path)
    args = parser.parse_args()
    if args.registration and not (args.players and args.values and args.transfers):
        parser.error('Registration checks require the transfer and valuation inputs.')
    if (args.players or args.values) and not (args.players and args.values and args.transfers):
        parser.error('Price checks require both files and the transfer list.')
    shirts, totals = register(args.records)
    matches = matchdays(args.season, args.records, shirts)
    compare(matches, args.sheets, shirts)
    logs = defaultdict(list)
    counts = Counter()
    for day, (_, players) in sorted(matches.items()):
        for key, status in players.items():
            logs[key].append(day)
            counts[key, status] += 1
    for key, row in totals.items():
        assert tuple(counts[key, flag] for flag in 'SUB') == row, key
    assert tuple(map(sum, zip(*totals.values()))) == (418, 113, 151)
    assert logs[87] == ['2006-01-22']
    assert logs[244][-1] == '2006-01-22' and logs[1662][0] == '2006-02-12'
    assert all(logs[k][0] == '2005-08-28' for k in [1652, 2302, 2445])
    print('Racing Santander: 36 profiles, 38 sheets, 418 starts, 113 substitute appearances, 151 unused.')
    print('Three invalid feeds, two misidentified substitutes and three other shirt conflicts resolved.')
    if args.transfers:
        first = opening(args.records, args.transfers, shirts, logs)
        if args.players:
            quotes = prices(args.records, args.players, args.values, first, args.registration)
            if args.registration:
                check_registration(first, shirts, args.records, args.registration, args.transfers, quotes)


if __name__ == '__main__':
    main()
