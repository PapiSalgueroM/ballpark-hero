"""Reconcile the 2005/06 Messina league sheets before revising the roster.

Use the archive layout in clubManagerAscoli2005.py. BDFutbol team 3028,
ESPN ita.1 team 2924, club name Messina. --transfers takes ewenme/transfers
serie-a.csv including 2004 and 2006. All inputs are local. Zero means the
archive gives no shirt number. It never identifies a player.
With --squad also supply --players and --values (player-scores v679),
per-athlete ESPN profiles as {id}.json, itMessina.gz and itFusco.gz
in --records. See the soccer acceptance notes for the public sources.
"""
import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerRacing2005 import plain, read_gzip

# ESPN athlete to independent player profile. Never match on number alone.
IDENTITY = {
    '11890': 96039, '11965': 96326, '11969': 96333, '12046': 95840, '14323': 96234,
    '16394': 96625, '16448': 96400, '22418': 92933, '24353': 97067, '24366': 96182,
    '24812': 96505, '26130': 96146, '28380': 95798, '28390': 96747, '28395': 96749,
    '28427': 96836, '28473': 97029, '28490': 96750, '28493': 96748, '29012': 97033,
    '29195': 96752, '29200': 4144, '29201': 96753, '29248': 97008, '37376': 96804,
    '38490': 5024, '44671': 96751, '46041': 96948, '68072': 99987, '68073': 97024,
    '68076': 99989, '70626': 97018, '77227': 99988, '79669': 97068, '79670': 99986,
    '104384': 97042,
}
# Each pair is ESPN followed by the independent sheet. S is starter, U
# came on, B stayed on the bench. A negative key has no matched profile.
CHANGES = {
    '188281': (621985, {97024: 'BU', 5024: 'BU', 97067: 'BU', 96750: 'US', 96948: 'US'}),
    '188267': (621971, {97024: 'BU', 96326: 'US', 97033: 'US', 99988: 'B-', -78954: 'B-', -78953: 'B-', 5024: 'BU', 96948: 'B-'}),
    '188263': (621965, {97033: 'US', 96146: 'BU', 96750: 'US', 96751: 'BU'}),
    '196115': (621953, {96326: 'BU', 97033: 'BU', 96234: 'US', 96748: 'US', 96750: 'BU', 97008: 'US'}),
    '188170': (621873, {97008: 'BU'}),
    '188108': (621813, {96748: 'B-', 96753: '-B'}),
}


def side(html, away, shirts, starting):
    # Only compare a blank shirt with a blank profile entry.
    tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', html, re.S) if 'href="../j/j' in t]
    assert len(tables) == 2
    players = {}
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tables[int(away)], re.S):
        link = re.search(r'href="../j/j(\d+)\.html"', tr)
        if not link:
            continue
        key = int(link[1])
        assert key not in players and shirts[key] == int(plain(tr.split('</td>')[0]) or 0), key
        players[key] = 'S' if starting else 'U' if 'title="Entra"' in tr else 'B'
    return players


def recorded_players(records, club, team, season_id='2005-06'):
    shirts, totals = {}, {}
    squad = read_gzip(records / f't{season_id}{team}.html.gz')
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', squad, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        assert key not in shirts
        shirts[key] = int(plain(row.split('</td>')[0]) or 0)
        name = re.search("d-none d-md-block float-left'>([^<]+)", row)[1]
        profile = plain(read_gzip(records / f'j{key}.html.gz'))
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in profile, key
        season = re.search(re.escape(season_id) + ' ' + re.escape(club) + r' 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        line = list(map(int, season[1].split()))
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', row)[-10:]))
        assert line[:5] + [line[7]] + line[12:15] == table[:9], key
        assert line[1] == line[2] + line[4]
        totals[key] = line[2], line[4], line[7]

    return shirts, totals


def register(records):
    shirts, totals = recorded_players(records, 'Messina', 3028)
    assert len(shirts) == 36
    assert {k for k, number in shirts.items() if not number} == {97008, 5024, 99986}
    assert {n for n, count in Counter(shirts.values()).items() if count > 1} == {0, 10, 25}
    return shirts, totals


def recorded_sheets(records, club, shirts, season_id='2005-06', *, match_numbers=None):
    fixtures = {}
    season = read_gzip(records / f'tita{season_id}.html.gz')
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', season, re.S):
        # Referee Domenico Messina appears in 15 other games.
        if f'>{club}</a>' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        match = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        away = not label[11:].startswith(club + ' ')
        raw = read_gzip(records / f'p{match}.html.gz')
        assert label[:10] + ' | BDFutbol' in raw
        team, subs = raw.split('<h2>Suplentes</h2>')
        first = side(team, away, shirts, True)
        bench = side(subs.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert day not in fixtures and not first.keys() & bench.keys()
        assert len(first) == 11 and len(bench) <= 7
        assert sum(flag == 'U' for flag in bench.values()) <= 3
        lineup = {**first, **bench}
        # Always compare the original sheets with the original club register
        # above. Independently confirmed match numbers can resolve a collision.
        numbers = match_numbers if match_numbers is not None else shirts
        assigned = [numbers[k] for k in lineup if numbers[k]]
        assert len(assigned) == len(set(assigned))
        fixtures[day] = match, lineup
    assert len(fixtures) == len({i for i, _ in fixtures.values()}) == 38
    return fixtures


def matchdays(records, shirts):
    fixtures = recorded_sheets(records, 'Messina', shirts)
    for match, lineup in fixtures.values():
        assert len(lineup) == 11 + (3 if match == 621971 else 7)
    return fixtures


def compare(sheets, fixtures, shirts):
    events = json.loads((sheets / 'Messina.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == 38
    assert {e['date'][:10] for e in events} == fixtures.keys()
    incomplete, differences = set(), set()
    for event in events:
        key = event['id']
        match, lineup = fixtures[event['date'][:10]]
        raw = json.loads((sheets / f'Messina{key}.rows').read_text())
        verdict, _ = eleven(raw, '2924')
        team, = (t for t in raw['rosters'] if t['team']['id'] == '2924')
        active = [p for p in team['roster'] if p.get('active')]

        if verdict == 'incomplete':
            incomplete.add(key)
        else:
            assert verdict == 'accepted'
        assert len(active) == 18
        if key == '188021':
            # All 18 rows are attributed to a single unrelated player.
            # All starting shirts and six bench numbers can still be checked.
            assert match == 621728 and all(p['athlete']['id'] == '196222' for p in active)
            for starting in (True, False):
                reported = sorted(int(p.get('jersey') or 0) for p in active if bool(p.get('starter')) == starting)
                actual = sorted(shirts[k] for k, flag in lineup.items() if (flag == 'S') == starting)
                assert reported == (actual if starting else sorted([0 if n == 3 else n for n in actual]))
            continue
        seen = {}
        for p in active:
            code = p['athlete']['id']
            person = IDENTITY.get(code, -int(code))
            assert person not in seen
            shirt = {97008: 78, 5024: 9, 99986: 82, 99989: 51, -78954: 81, -78953: 80}.get(person, shirts.get(person))
            assert int(p['jersey']) == shirt
            seen[person] = 'S' if p.get('starter') else 'U' if p.get('subbedIn') else 'B'
        diff = {k: seen.get(k, '-') + lineup.get(k, '-') for k in seen.keys() | lineup.keys()
                if seen.get(k) != lineup.get(k)}
        if diff:
            assert CHANGES[key] == (match, diff), key
            differences.add(key)
    assert incomplete == {'188021', '188281', '188267', '188263', '196115'}
    assert differences == CHANGES.keys()
    print('All 38 games, 33 full ESPN XIs, five incomplete feeds, six named differences and one repeated ID.')


def check_loans(transfers):
    with transfers.open(encoding='utf8') as src:
        moves = {(p['player_name'], p['year'], p['transfer_period'], p['transfer_movement'],
                  p['club_involved_name'], p['fee']) for p in csv.DictReader(src) if p['club_name'] == 'FC Messina Peloro'}
    for who, club, year, season, fee in [
        ('Giuseppe Sculli', 'Juventus', '2005', 'Summer', 'loan transfer'),
        ('Zlatan Muslimovic', 'Udinese', '2005', 'Summer', 'loan transfer'),
        ('Massimo Donati', 'AC Milan', '2004', 'Summer', 'loan transfer'),
        ("Gaetano D'Agostino", 'AS Roma', '2004', 'Winter', 'Loan fee:€400Th.'),
    ]:
        assert (who, year, season, 'in', club, fee) in moves, who
        assert (who, '2006', 'Summer', 'out', club, 'End of loanJun 30, 2006') in moves, who
    print('Four incoming loans have matching June 2006 return entries.')


def opening_candidates(transfers, shirts, fixtures):
    early = {k for day, (_, lineup) in fixtures.items() if day < '2005-10-01' for k in lineup}
    assert len(early) == 20
    with transfers.open(encoding='utf8') as src:
        rows = [p for p in csv.DictReader(src) if p['club_name'] == 'FC Messina Peloro']
    moves = {(p['year'], p['transfer_period'], p['player_name'], p['club_involved_name'])
             for p in rows if p['transfer_movement'] == 'in'}
    # Six later first appearances have evidence of an earlier registration.
    assert {('2005', 'Summer', 'Andrea Pansera', 'Bologna'),
            ('2005', 'Summer', 'Andrea Tummiolo', 'Acireale'),
            ('2005', 'Summer', 'Francesco Girillo', 'ACR Messina You'),
            ('2004', 'Winter', 'Matthew Olorunleke', 'Reggiana')} <= moves
    later = {97067, 97024, 99987, 97018, 96748, 96750}
    assert not early & later
    assert {p['player_name'] for p in rows if p['transfer_movement'] == 'in' and p['year'] == '2005'
            and p['transfer_period'] == 'Winter'} == {
        'Sergio Floccari', 'Domenico Bombara', 'Antonio Nocerino', 'Filippo Antonelli Agomeri',
        'Renato Bondi', 'Duccio Innocenti', 'Roberto Nanni',
    }
    # Seven winter arrivals, Cucinotta, Ruiz and Gosheh. The last three
    # appear on later sheets with no confirmed summer senior registration.
    assert shirts.keys() - (early | later) == {97029, 97068, 97042, 97008, 97033, 95798, 5024,
                                               99986, 99989, 99988}
    assert {k for k in early if shirts[k] in {10, 25}} == {92933, 96747}
    return early | later


def check_opening(args, shirts, fixtures):
    candidates = opening_candidates(args.transfers, shirts, fixtures)
    source = args.squad.read_text(encoding='utf8')
    rows = {int(k): line for line in source.splitlines() for k in re.findall(r'bdf: (\d+)', line)}
    assert rows.keys() == candidates and len(rows) == source.count('bdf: ') == 26
    assert len({shirts[k] for k in candidates}) == 26
    lenders = {96505: 'Juventus', 96234: 'Udinese', 96039: 'AC Milan', 96146: 'Roma'}
    assert {k for k, line in rows.items() if 'parent:' in line} == lenders.keys()
    assert "endDate: '2006-06-30'" in source
    assert 'Salerno , 31 agosto 1977' in plain(read_gzip(args.records / 'itFusco.gz'))
    italian = plain(read_gzip(args.records / 'itMessina.gz'))
    for fact in ('25 D Luca Fusco', '79 P Andrea Pansera', '3 D Mathew Olorunleke', '17 C Domenico Giampà',
                 '30 C Francesco Girillo', '41 C Salvatore Sullo', '46 C Andrea Tummiolo'):
        assert fact in italian
    nations = {'Italia': 'Italy', 'Irán': 'Iran', 'Nigeria': 'Nigeria', 'Costa de Marfil': 'Ivory Coast',
               'Serbia': 'Serbia', 'Japón': 'Japan', 'Bosnia-Herzegovina': 'Bosnia-Herzegovina',
               'Portugal': 'Portugal', 'Brasil': 'Brazil'}
    roles = {'Left Winger': 'LW', 'Centre-Back': 'CB', 'Left-Back': 'LB', 'Right-Back': 'RB',
             'Goalkeeper': 'GK', 'Attacking Midfield': 'CAM', 'Defensive Midfield': 'CDM',
             'Second Striker': 'CF', 'Central Midfield': 'CM', 'Centre-Forward': 'ST', 'Right Midfield': 'RM'}
    aliases = {97018: 'Matthew Olorunleke', 96751: 'Rafael', 96182: 'Mamede'}
    births, positions = {}, defaultdict(set)

    def folded(text):
        return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if c.isalpha())

    with args.transfers.open(encoding='utf8') as src:
        for move in csv.DictReader(src):
            if move['player_name'] == 'Rafael' and move['club_name'] != 'FC Messina Peloro':
                continue
            positions[folded(move['player_name'])].add(move['position'])
    for key, line in rows.items():
        bio = plain(read_gzip(args.records / f'j{key}.html.gz'))
        label, born = re.search(r'Nombre completo (.+?) Fecha de nacimiento ([\d/]+)', bio).groups()
        nation = re.search(r'País de nacimiento (.+?) Demarcación', bio)[1]
        name = {96749: 'Marco Zoro', 96182: 'José Mamede'}.get(key, label)
        pid, = [pid for pid, k in IDENTITY.items() if k == key]
        espn = json.loads((args.records / f'{pid}.json').read_text())
        assert espn['id'] == pid
        if key == 96747:
            assert born == '31/08/1971' and espn['displayDOB'] == '31/8/1977'
            born = '31/08/1977'
        if key == 96182:
            assert born == '24/02/1974' and espn['displayDOB'] == '24/3/1974'
        if key in {97024, 97018}:
            assert espn['displayDOB'] is None
        elif key != 96182:
            assert datetime.strptime(born, '%d/%m/%Y') == datetime.strptime(espn['displayDOB'], '%d/%m/%Y')
        if key in {96748, 96750}:
            assert '2004-05 Messina 1ª' in bio and '2006-07 Messina 1ª' in bio
        births[key] = datetime.strptime(born, '%d/%m/%Y').date().isoformat()
        assert f"shirt: {shirts[key]}, bdf: {key}, name: '{name}'" in line.replace("\\'", "'"), key
        assert f"nation: '{nations[nation]}', age: {2004 - int(born[-4:])}," in line, key
        role, = positions[folded(aliases.get(key, name))]
        assert f"position: '{roles[role]}'" in line, key
        if key in lenders:
            assert f"parent: '{lenders[key]}'" in line
        if key in (96836, 96749):
            side, position = ('izquierdo', 'LB') if key == 96836 else ('derecho', 'RB')
            assert 'Lateral ' + side + ' Central' in bio and f"other: ['{position}']" in line
        else:
            assert 'other:' not in line
    assert source.count('estimatedGbpM:') == 12 and source.count('retained: true') == 8
    print('20 early registrations and six later first appearances. Confirmed 26 shirts, ages and positions.')
    check_prices(args, rows, births)


def check_prices(args, rows, births):
    quotes = {
        '5870': (96039, 'Massimo Donati', '2005-01-16', 1800000),
        '6046': (96505, 'Giuseppe Sculli', '2005-08-08', 2000000),
        '6157': (96146, "Gaetano D'Agostino", '2005-07-28', 7000000),
        '19136': (4144, 'Marco Storari', '2005-08-08', 1700000),
        '19138': (96749, 'Marco Zoro', '2005-01-16', 1500000),
        '19182': (96836, 'Salvatore Aronica', '2005-08-08', 800000),
    }
    with args.players.open(encoding='utf8') as src:
        people = {row['player_id']: row for row in csv.DictReader(src) if row['player_id'] in quotes}
    latest = {}
    with args.values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            pid, day = row['player_id'], row['date'][:10]
            if pid in quotes and day < '2005-09-01':
                latest[pid] = max(latest.get(pid, ('', 0, '')),
                                  (day, int(row['market_value_in_eur']), row['current_club_name']))
    for pid, (key, name, day, euro) in quotes.items():
        assert (people[pid]['name'], people[pid]['date_of_birth'][:10]) == (name, births[key])
        assert latest[pid] == (day, euro, 'FC Messina Peloro') and f'priceEur: {euro}' in rows[key]
    print('Six dated Messina prices matched by name, birth date, club and player ID.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--squad', type=Path)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    args = parser.parse_args()
    shirts, totals = register(args.records)
    fixtures = matchdays(args.records, shirts)
    for key, (starts, subs, bench) in totals.items():
        count = Counter(team.get(key) for _, team in fixtures.values())
        assert (count['S'], count['U'], count['B']) == (starts, subs, bench), key
    assert tuple(map(sum, zip(*totals.values()))) == (418, 111, 151)
    print('36 players, 418 starts, 111 substitutes used, 151 unused.')
    compare(args.records, fixtures, shirts)
    check_loans(args.transfers)
    if args.squad:
        if not args.players or not args.values:
            parser.error('--squad requires --players and --values')
        check_opening(args, shirts, fixtures)
