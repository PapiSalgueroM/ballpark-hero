"""Reconcile Getafe's 2005/06 league sheets and the two Nano registrations.

--sheets is the esp.1 ESPN cache described in clubManagerBackLines2005.py.
--transfers is ewenme/transfers primera-division.csv. Under --records save
these https://www.bdfutbol.com/es/ pages by their final path segment:
 t/t2005-06.html, t/t2004-0516.html, t/t2005-0616.html, t/t2006-0716.html,
 t/t2004-057.html, t/t2005-067.html, t/t2005-068.html, t/t2005-0624.html,
 t/t2006-0736.html, j/j2606.html and each of the 28 j/j<ID>.html below.
 Save p/p.php?id=<ID> for the three CORRECTIONS as p<ID>.html.
For --matches cache p/p.php?id=<ID> as p<ID>.html.gz for the 38 league
matches and p<ID>.html (plain) for Mallorca fixtures 24007, 24013, 24020.
For --squad cache the English Wikipedia biographies in the same folder:
Alberto_Aguilar_Leiva (aguilar), Nano_(footballer,_born_1982) (am),
Jaime_Gavilán (gavilan) and Diego_Rivas_(footballer,_born_1980) (rivas).
Use --players and --values from the player-scores v679 release for prices.
"""
import argparse
import gzip
import csv
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerSpanishIdentities2005 import page


# BDFutbol ID -> shirt, ESPN ID. Yordi and Jajá wore 9 at different times.
IDENTITIES = {
    1779: (1, 28514), 454: (2, 11887), 1901: (3, 29817), 513: (4, 12102),
    532: (5, 24300), 584: (6, 28588), 1910: (7, 39877), 959: (8, 12187),
    1336: (9, None), 299: (9, 74410), 2413: (10, 24419), 1154: (11, 44250),
    193: (12, 10925), 1580: (13, 13891), 2573: (14, 12353), 1212: (15, 28091),
    190: (16, 18794), 2569: (17, 13830), 2165: (18, 14918), 487: (19, 14604),
    723: (20, 10987), 758: (21, 13854), 1170: (22, 68448), 1854: (23, 28592),
    60: (24, 54249), 100362: (31, None), 301096: (32, None), 8770: (None, None),
}

# All three were away defeats. ESPN marks no starters active at Betis,
# has Gavilán coming on for nobody at Deportivo after starting, and links
# Paunović to two substitutions in Bilbao. Use the actual sheets instead.
CORRECTIONS = {
    '188444': (24064, 'incomplete', 'Betis', '16/10/2005'),
    '188588': (24095, 'conflict', 'Deportivo de La Coruña', '30/10/2005'),
    '188627': (24200, 'conflict', 'Athletic Club', '28/01/2006'),
}


def register(records):
    raw = (records / 't2005-0616.html').read_text()
    roster = {}
    for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', raw, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", tr)
        if not link:
            continue
        key = int(link[1])
        assert key not in roster
        shirt, espn = IDENTITIES[key]
        cell = re.sub('<[^>]+>', '', tr.split('</td>')[0]).strip()
        assert (int(cell) if cell else None) == shirt, key
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', tr)[-10:]))
        profile = page(records, f'j{key}.html')
        name = re.search("d-none d-md-block float-left'>([^<]+)", tr)[1]
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in profile, key
        season = re.search(r'2005-06 Getafe 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        line = list(map(int, season[1].split()))
        assert line[:5] + [line[7]] + line[12:15] == table[:9], key
        assert (-line[19] if shirt in (1, 13) else line[15]) == table[9], key
        assert table[1] == table[2] + table[4]
        assert bool(table[1]) == bool(espn)
        roster[key] = (table[2], table[4])
    assert roster.keys() == IDENTITIES.keys()
    assert {k for k, total in roster.items() if total == (0, 0)} == {100362, 301096, 1336, 8770}
    return roster


def corrected(records, event, verdict, fixture):
    report, expected, club, date = CORRECTIONS[event]
    assert verdict == expected and report == fixture
    file = f'p{report}.html'
    assert page(records, file).startswith(f'{club} - Getafe (1 - 0) {date}')
    top, bottom = (records / file).read_text().split('<h2>Suplentes</h2>')

    def team(block, bench):
        result = []
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', block, re.S):
            player = re.search(r'href="../j/j(\d+)\.html"', row)
            if not player or int(player[1]) not in IDENTITIES:
                continue
            if not bench or 'title="Entra"' in row:
                result.append(int(player[1]))
        return result

    return team(top, False), team(bottom.split('<h2>Entrenadores</h2>')[0], True)


def appearances(records, sheets, full=None):
    season = (records / 't2005-06.html').read_text()
    fixtures = {}
    for row in re.findall('<tr[^>]+>(.*?)</tr>', season, re.S):
        if 'Getafe' not in row or 'p.php?id=' not in row:
            continue
        date = datetime.strptime(re.sub('<[^>]+>', '', row).strip()[:10], '%d/%m/%Y').date()
        fixtures[date.isoformat()] = int(re.search(r'p\.php\?id=(\d+)', row)[1])
    events = json.loads((sheets / 'Getafe.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == len(set(fixtures.values())) == 38
    assert {e['date'][:10] for e in events} == set(fixtures)
    lookup = {str(espn): key for key, (_, espn) in IDENTITIES.items() if espn}
    assert len(lookup) == 24
    starts, subs = Counter(), Counter()
    fixed = set()
    for ev in events:
        event, day = ev['id'], ev['date'][:10]
        data = json.loads((sheets / f'Getafe{event}.rows').read_text())
        verdict, players = eleven(data, '2922')
        if verdict != 'accepted':
            first, bench = corrected(records, event, verdict, fixtures[day])
            fixed.add(event)
        else:
            def identity(p):
                key = lookup[p['athlete']['id']]
                assert int(p['jersey']) == IDENTITIES[key][0], (key, day)
                return key
            first = [identity(p) for p in players]
            team, = (t for t in data['rosters'] if t['team']['id'] == '2922')
            bench = [identity(p) for p in team['roster'] if p.get('subbedIn') and p.get('active')]
        assert len(first) == len(set(first)) == 11 and len(bench) == len(set(bench)) <= 3, day
        assert len({1779, 1580} & set(first)) == 1 and set(first).isdisjoint(bench)
        assert 299 not in first + bench or day.startswith('2006-')
        if full is not None:
            assert full[fixtures[day]] == (set(first), set(bench)), (day, event, full[fixtures[day]], first, bench)
        starts.update(first)
        subs.update(bench)
    assert fixed == CORRECTIONS.keys()
    assert (sum(starts.values()), sum(subs.values())) == (418, 112)
    return {key: (starts[key], subs[key]) for key in IDENTITIES}


def movements(records, path):
    def ids(file):
        raw = (records / f't{file}.html').read_text()
        return {int(j) for j in re.findall(r"href='../j/j(\d+)\.html'", raw)}
    before = ids('2004-0516')
    after = ids('2006-0716')
    # Two players called Nano moved in opposite directions in the same summer.
    assert 2606 in before & ids('2005-068') and 2606 not in IDENTITIES
    assert 758 in ids('2004-057') & IDENTITIES.keys() and 758 not in ids('2005-067') | before
    assert 'Victoriano Rivas Álvaro Fecha de nacimiento 07/07/1980' in page(records, 'j2606.html')
    assert 'Fernando Macedo da Silva Rodilla Fecha de nacimiento 20/04/1982' in page(records, 'j758.html')
    assert 1170 in ids('2006-0736') and not after.intersection({1170, 1580})
    assert 1336 in before & ids('2005-0624') and 299 not in before
    assert {877, 498, 1510, 811} <= before and IDENTITIES.keys().isdisjoint({877, 498, 1510, 811})
    with path.open() as f:
        rows = [r for r in csv.DictReader(f) if r['club_name'] == 'Getafe CF' and r['year'] == '2005']

    def select(test):
        return {(r['player_name'], r['club_involved_name'], r['transfer_movement']) for r in rows if test(r)}

    assert select(lambda r: r['player_name'] == 'Nano') == {
        ('Nano', 'Atlético Madrid', 'in'), ('Nano', 'Real Betis', 'out'),
    }
    assert select(lambda r: r['fee'] == 'loan transfer') == {
        ('Juan Calatayud', 'Málaga CF', 'in'), ('Jaime Gavilán', 'Valencia', 'in'),
    }
    assert select(lambda r: r['transfer_period'] == 'Winter') == {
        ('Yordi', 'RCD Mallorca', 'out'), ('Jajá', 'Feyenoord', 'in'),
    }
    assert select(lambda r: r['player_name'] in {
        'Daniel Komé', 'José Manuel Yanguas', 'Paco Gallardo', 'Javier Sanchez Broto',
    }) == {
        ('Daniel Komé', 'Ciudad Murcia', 'out'), ('José Manuel Yanguas', 'CD Numancia', 'out'),
        ('Paco Gallardo', 'Sevilla FC', 'out'), ('Javier Sanchez Broto', 'Hércules CF', 'out'),
    }


def quotes(records, players, values):
    # The club in a quote is historical. Gavilán's Tenerife price does
    # not make Tenerife his parent club. Jajá arrived only in winter.
    quoted = {
        '7901': (758, 'Nano', '2004-11-29', 2500000, 'Atlético de Madrid'),
        '15461': (1170, 'Jaime Gavilán', '2004-12-02', 500000, 'CD Tenerife'),
        '15980': (1580, 'Juan Calatayud', '2004-10-09', 2500000, 'Málaga CF'),
        '22972': (2413, 'Rubén Pulido', '2004-10-04', 800000, 'Getafe CF'),
        '23102': (1154, 'Riki', '2004-10-04', 2000000, 'Getafe CF'),
        '27245': (299, 'Jajá', '2005-04-04', 400000, 'KVC Westerlo'),
    }
    with players.open() as f:
        ids = {r['player_id']: r for r in csv.DictReader(f) if r['player_id'] in quoted}
    assert ids.keys() == quoted.keys()
    for key, (profile, player, *_) in quoted.items():
        text = page(records, f'j{profile}.html')
        birth = re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', text)[1]
        assert ids[key]['name'] == player
        assert ids[key]['date_of_birth'][:10] == datetime.strptime(birth, '%d/%m/%Y').date().isoformat()
    latest = {}
    with values.open() as f:
        for row in csv.DictReader(f):
            key, date = row['player_id'], row['date'][:10]
            if key not in quoted or date >= '2005-09-01':
                continue
            value = date, int(row['market_value_in_eur']), row['current_club_name']
            if key in latest and date == latest[key][0]:
                assert value == latest[key]
            if key not in latest or date > latest[key][0]:
                latest[key] = value
    assert latest == {key: row[2:] for key, row in quoted.items()}
    print('Five pre-September quotes for opening players and one for winter arrival Jajá.')
    return {row[0]: row[3] for row in quoted.values()}


def sheet_rows(block, away):
    tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', block, re.S) if 'href="../j/j' in t]
    assert len(tables) == 2
    return [(int(m[1]), 'title="Entra"' in tr)
            for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tables[int(away)], re.S)
            if (m := re.search(r'href="../j/j(\d+)\.html"', tr))]


def full_season(matches, records, sheets):
    # A player can turn up on the opponent's side too. In particular,
    # Mallorca started Yordi against his old club on 21 September.
    season = (records / 't2005-06.html').read_text()
    used, bench = {}, {}
    for tr in re.findall('<tr[^>]+>(.*?)</tr>', season, re.S):
        if 'Getafe' not in tr or 'p.php?id=' not in tr:
            continue
        fixture = int(re.search(r'p\.php\?id=(\d+)', tr)[1])
        label = ' '.join(re.sub('<[^>]+>', ' ', tr).split())
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        away = not label[11:].startswith('Getafe ')
        raw = gzip.decompress((matches / f'p{fixture}.html.gz').read_bytes()).decode()
        top, bottom = raw.split('<h2>Suplentes</h2>')
        first = [k for k, _ in sheet_rows(top, away)]
        available = sheet_rows(bottom.split('<h2>Entrenadores</h2>')[0], away)
        reserve = [k for k, _ in available]
        assert len(first) == 11 and len(reserve) == 7 and len(set(first + reserve)) == 18, day
        assert set(first + reserve) <= IDENTITIES.keys(), day
        assert fixture not in used
        used[fixture] = (set(first), {k for k, came_on in available if came_on})
        for player in reserve:
            bench.setdefault(player, []).append(day)
        if fixture == 24032:
            assert not away and (1336, False) in sheet_rows(top, True)
    assert len(used) == 38
    assert bench[1336] == ['2005-08-28']
    assert (min(bench[100362]), len(bench[100362])) == ('2005-12-11', 5)
    assert (min(bench[301096]), len(bench[301096])) == ('2005-11-27', 4)
    assert 8770 not in bench and min(bench[299]) == '2006-02-26'
    assert 1336 not in {p for a, b in used.values() for p in a | b}
    assert 'j1336.html' not in (matches / 'p24007.html').read_text()
    for fixture, date, away in [(24013, '11/09/2005', True), (24020, '17/09/2005', False)]:
        source = (matches / f'p{fixture}.html').read_text()
        assert date + ' | BDFutbol' in source
        assert (1336, False) in sheet_rows(source.split('<h2>Suplentes</h2>')[0], away)
    for event, club, starts in [(188333, '2922', False), (188688, '84', True)]:
        data = json.loads((sheets / f'Getafe{event}.rows').read_text())
        team, = (r for r in data['rosters'] if r['team']['id'] == club)
        yordi, = (p for p in team['roster'] if p['athlete']['id'] == '12094')
        assert yordi['starter'] is starts and int(yordi['jersey']) == 9
    # The season file labels the departure as winter. These sheets
    # establish the two clubs and the interval, not the signing day.
    print('38 full sheets with 266 bench slots. Yordi at Getafe on 28 August, Mallorca on 11 September.')
    return used


def verify_opening(records, matches, transfers, prices):
    source = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerGetafe2005.ts').read_text()
    home, other = source.split('export const getafeMoves05 =')
    expected = IDENTITIES.keys() - {299, 1336, 100362, 301096, 8770}
    # The public names in older careers are preserved, including Paunovic.
    names = {
        1779: 'Luis García Conde', 454: 'Cosmin Contra', 1901: 'Mariano Pernía', 513: 'David Belenguer',
        532: 'David Cubillo', 584: 'Diego Rivas', 1910: 'Mario Cotelo', 959: 'Gheorghe Craioveanu',
        2413: 'Rubén Pulido', 1154: 'Riki', 193: 'Aníbal Matellán', 1580: 'Juan Calatayud',
        2573: 'Veljko Paunovic', 1212: 'Javier Paredes', 190: 'Ángel Vivar Dorado', 2569: 'Sergio Pachón',
        2165: 'Pablo Redondo', 487: 'Dani Güiza', 723: 'Fabio Celestini', 758: 'Nano',
        1170: 'Jaime Gavilán', 1854: 'Manuel Tena', 60: 'Alberto Aguilar', 2606: 'Nano Rivas', 1336: 'Yordi',
    }
    positions = {'GK': 'Portero', 'LB': 'Lateral izquierdo', 'RB': 'Lateral derecho',
                 'CB': 'Central', 'ST': 'Delantero', 'CM': 'Centrocampista', 'CDM': 'Centrocampista',
                 'CAM': 'Centrocampista', 'RM': 'Centrocampista', 'LW': 'Centrocampista'}
    entries = {}
    for part, ids in [(home, expected), (other, {2606, 1336})]:
        current = set()
        for row in re.findall(r'  \{ shirt: [^\n]+', part):
            shirt, key, name, age = re.search(r"shirt: (\d+), bdf: (\d+), name: '([^']+)'.*age: (\d+)", row).groups()
            key = int(key)
            assert key in ids and key not in entries and names[key] == name, (key, name)
            profile = page(records, f'j{key}.html')
            pos = re.search(r"position: '([A-Z]+)'", row)[1]
            role = profile.split('Nombre completo ')[-1].split('Demarcación ')[-1].split(' Altura')[0]
            assert pos in positions and positions[pos] in role, (key, role, pos)
            birth = re.search(r'Fecha de nacimiento \d+/\d+/(\d{4})', profile)[1]
            assert int(age) == 2004 - int(birth), (key, name, age, birth)
            if key in expected:
                assert int(shirt) == IDENTITIES[key][0]
            else:
                club, code = {2606: ('Real Betis', '8'), 1336: ('Mallorca', '24')}[key]
                assert f"club: '{club}'" in row
                actual = (records / f't2005-06{code}.html').read_text()
                line, = [tr for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', actual, re.S) if f'j{key}.html' in tr]
                assert re.sub('<[^>]+>', '', line.split('</td>')[0]).strip() == shirt
            entries[key] = row
            current.add(key)
        assert current == ids
    assert len(entries) == 25
    loan = other.split('export const gavilan05 = {')[1].split('} as const')[0]
    assert "name: 'Jaime Gavilán', position: 'LW', age: 19" in loan
    assert "club: 'Getafe', parent: 'Valencia', endDate: '2006-06-30'" in loan
    for key, cover in {584: "'CDM'", 2413: "'RB'", 1212: "'CB'", 758: "'LW', 'CB'",
                       1170: "'LM'", 60: "'CDM'"}.items():
        assert f'other: [{cover}]' in entries[key]
    assert sum('estimatedGbpM:' in row for row in entries.values()) == 14
    assert sum('retained: true' in row for row in entries.values()) == 6
    actual = {k: int(m[1]) for k, row in entries.items() if (m := re.search(r'priceEur: (\d+)', row))}
    assert actual == {k: v for k, v in prices.items() if k in expected}
    register05 = (records / 't2005-0616.html').read_text()
    for k in [100362, 301096]:
        assert f'vora-left-div filial">{IDENTITIES[k][0]}</div>' in register05
    for key, position in [(758, 'Lateral izquierdo Centrocampista Central'), (2413, 'Lateral derecho Central'),
                          (1212, 'Central Lateral izquierdo')]:
        assert position in page(records, f'j{key}.html')
    for file, phrase in [('aguilar', 'centre-back or defensive midfielder'), ('am', 'left winger'),
                         ('gavilan', 'left midfielder'), ('rivas', 'defensive midfielder')]:
        text = ' '.join(re.sub('<[^>]+>', ' ', (matches / file).read_text()).split())
        assert phrase in text
    with transfers.open() as f:
        returns = {(r['player_name'], r['club_involved_name']) for r in csv.DictReader(f)
                   if r['club_name'] == 'Getafe CF' and r['fee'] == 'End of loanJun 30, 2006'
                   and r['transfer_movement'] == 'out'}
    assert returns == {('Juan Calatayud', 'Málaga CF'), ('Jaime Gavilán', 'Valencia')}
    print('23 opening registrations, two transfers, 25 ages and shirts, two June returns and five opening prices checked.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['records', 'sheets', 'transfers']:
        parser.add_argument('--' + arg, type=Path, required=True)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    parser.add_argument('--matches', type=Path)
    parser.add_argument('--squad', action='store_true')
    args = parser.parse_args()
    if args.squad and not (args.matches and args.players and args.values):
        parser.error('Supply sheets, matches and both price files to check the opening squad.')
    if bool(args.players) != bool(args.values):
        parser.error('Supply both player and value files to check prices.')
    squad = register(args.records)
    full = full_season(args.matches, args.records, args.sheets) if args.matches else None
    games = appearances(args.records, args.sheets, full)
    for key, pair in games.items():
        assert squad[key] == pair, (key, pair, squad[key])
    print('28 Getafe profiles. 35 ESPN sheets and three corrected matches agree on 418 starts and 112 subs.')
    movements(args.records, args.transfers)
    print('Checked two Nanos, two loan parents, four departures and the transfer file entries for both number nines.')
    if args.players:
        prices = quotes(args.records, args.players, args.values)
        if args.squad:
            verify_opening(args.records, args.matches, args.transfers, prices)


if __name__ == '__main__':
    main()
