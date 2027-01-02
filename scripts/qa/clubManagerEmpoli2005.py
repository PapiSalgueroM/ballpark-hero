"""Check 2005-06 Empoli registrations before changing the playable squad.

Use the same layout as clubManagerAscoli2005.py with Empoli (ESPN 2574,
BDFutbol 3025) and the full ewenme/transfers Serie A CSV. A mismatch
is an item to investigate, never permission to merge player identities.
For --squad supply player-scores v679 players.csv and player_valuations.csv
and three gzipped bios in --records (see docs/SOCCER-ACCEPTANCE.md).
"""
import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerRacing2005 import plain, read_gzip, side

# Athlete ID to independent player profile. A misspelt backup and
# the repeated opening-day ID are intentionally absent.
IDENTITY = {
    '38466': 96715, '68238': 99978, '68237': 97023, '41558': 96966, '24219': 96552,
    '36818': 96974, '31462': 96991, '24806': 96516, '13421': 96380, '28535': 96221,
    '24233': 96525, '43828': 96829, '68240': 97061, '24804': 96318, '14137': 804,
    '37379': 4142, '24230': 96681, '41635': 96965, '24805': 96510, '28377': 96968,
    '11971': 96334, '9442': 96895, '24222': 96509, '38992': 96967, '36767': 96666,
    '68239': 99979,
}
# A pair lists the ESPN flag and the BDFutbol flag. A negative key
# represents an unlinked source ID. Keep the precise conflicts on file.
CHANGES = {
    '188275': (621979, {96966: 'US', 96525: 'BU', 96974: 'US', 804: 'US', 97061: 'BU', 96681: 'BU'}),
    '188267': (621971, {96966: 'US', 99978: 'B-', 96525: 'B-', -78955: 'B-', 96221: 'BU',
                       97061: 'BU', 4142: 'B-', 96380: 'US', 96829: 'BU', 96318: 'US'}),
    '188257': (621961, {96965: 'BU', 96968: 'BU', 804: 'US', 96681: 'BU', 4142: 'US', 96510: 'US'}),
    '196110': (621951, {96965: 'BU', 96525: 'US', 804: 'US', 96681: 'BU', 96510: 'BU', 97023: 'US'}),
    '188189': (621889, {96221: 'BU'}),
    '188122': (621825, {96968: 'B-', 97061: '-B'}),
    '187979': (621687, {97061: '-B', -71633: 'B-'}),
    '187959': (621666, {96829: 'BU'}),
}
INCOMPLETE = {'187910', '188275', '188267', '188257', '196110'}


def register(records):
    shirts, totals = {}, {}
    squad = read_gzip(records / 't2005-063025.html.gz')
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
        season = re.search(r'2005-06 Empoli 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        line = list(map(int, season[1].split()))
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', row)[-10:]))
        assert line[:5] + [line[7]] + line[12:15] == table[:9], key
        assert line[1] == line[2] + line[4]
        totals[key] = line[2], line[4], line[7]

    assert len(shirts) == 28
    assert {k for k, number in shirts.items() if not number} == {12401}
    assert {n for n, count in Counter(shirts.values()).items() if count > 1} == {1, 9}
    return shirts, totals


def matchdays(records, shirts):
    fixtures = {}
    season = read_gzip(records / 'tita2005-06.html.gz')
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', season, re.S):
        if 'Empoli' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        match = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        away = not label[11:].startswith('Empoli ')
        raw = read_gzip(records / f'p{match}.html.gz')
        assert label[:10] + ' | BDFutbol' in raw
        team, subs = raw.split('<h2>Suplentes</h2>')
        first = side(team, away, shirts, True)
        bench = side(subs.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert day not in fixtures and not first.keys() & bench.keys()
        assert len(first) == 11 and len(bench) == (3 if match == 621971 else 7)
        assert sum(flag == 'U' for flag in bench.values()) <= 3
        lineup = {**first, **bench}
        assert len({shirts[k] for k in lineup}) == len(lineup)
        fixtures[day] = match, lineup
    assert len(fixtures) == len({i for i, _ in fixtures.values()}) == 38
    return fixtures


def compare(sheets, fixtures, shirts):
    events = json.loads((sheets / 'Empoli.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == 38
    assert {e['date'][:10] for e in events} == fixtures.keys()
    incomplete, differences = set(), set()
    for event in events:
        key = event['id']
        match, lineup = fixtures[event['date'][:10]]
        raw = json.loads((sheets / f'Empoli{key}.rows').read_text())
        verdict, _ = eleven(raw, '2574')
        team, = (t for t in raw['rosters'] if t['team']['id'] == '2574')
        active = [p for p in team['roster'] if p.get('active')]

        if key in INCOMPLETE:
            incomplete.add(key)
            assert verdict == 'incomplete'
        else:
            assert verdict == 'accepted'
        assert len(active) == 18
        if key == '187910':
            assert match == 621617 and all(p['athlete']['id'] == '196222' for p in active)
            for starting in (True, False):
                reported = sorted(int(p['jersey']) for p in active if bool(p.get('starter')) == starting)
                actual = sorted(shirts[k] for k, flag in lineup.items() if (flag == 'S') == starting)
                assert reported == actual
            continue
        seen = {}
        for p in active:
            code = p['athlete']['id']
            person = IDENTITY.get(code, -int(code))
            assert person not in seen
            shirt = {-71633: 20, -78955: 87}.get(person, shirts.get(person))
            assert int(p['jersey']) == shirt
            seen[person] = 'S' if p.get('starter') else 'U' if p.get('subbedIn') else 'B'
        diff = {k: seen.get(k, '-') + lineup.get(k, '-') for k in seen.keys() | lineup.keys()
                if seen.get(k) != lineup.get(k)}
        if diff:
            assert CHANGES[key] == (match, diff), key
            differences.add(key)
    assert incomplete == INCOMPLETE and differences == CHANGES.keys()


def registrations(transfers, logs, shirts):
    with transfers.open(encoding='utf-8-sig') as stream:
        moves = Counter((p['club_name'], p['player_name'], p['club_involved_name'],
                         p['fee'], p['transfer_movement'], p['transfer_period'], p['year'])
                        for p in csv.DictReader(stream) if p['year'] in {'2005', '2006'})

    def check(name, source, fee='?', direction='in', period='Summer', year='2005', side='Empoli FC'):
        assert moves[side, name, source, fee, direction, period, year] == 1, name

    early = {key for key, days in logs.items() if min(days) < '2005-10-01'}
    assert len(early) == 22
    assert set(shirts) - early == {99979, 96895, 96334, 99978, 97176, 12401}
    assert logs[99979] == {'2005-10-16': 'B'}
    check('Giorgio Noviello', 'Lucchese', 'free transfer')
    check('Giorgio Noviello', 'San Marino', 'free transfer', direction='out', period='Winter')
    for profile, name, club, parent in [(96965, 'Nicola Pozzi', 'AC Milan', 'AC Milan'),
                                        (4142, 'Christian Riganó', 'Fiorentina', 'ACF Fiorentina')]:
        assert profile in early
        check(name, club, 'loan transfer')
        check(name, 'Empoli', 'loan transfer', 'out', side=parent)
        check(name, club, 'End of loanJun 30, 2006', 'out', year='2006')
    check('Pasquale Foggia', 'Ascoli', 'loan transfer', 'out')
    check('Gianluca Berti', 'Torino', 'free transfer')
    check('Gianluca Berti', 'Fiorentina', direction='out', period='Winter')
    check('Sebastián Cejas', 'Fiorentina', 'free transfer', period='Winter')
    check('Mirco Gasparetto', 'Mantova', 'loan transfer', 'out', 'Winter')
    check('Vittorio Tosto', 'Ascoli', period='Winter')
    check('Riccardo Bonetto', 'Ascoli', 'loan transfer', 'out', 'Winter')
    check('Maxwell', 'Inter', 'loan transfer', period='Winter')
    assert shirts[96509] == shirts[96895] == 1
    assert max(logs[96509]) == '2006-01-22' and min(logs[96895]) == '2006-01-29'
    assert shirts[96666] == shirts[96334] == 9
    assert max(logs[96666]) == '2006-01-18' and min(logs[96334]) == '2006-02-05'
    assert max(logs[96967]) == '2006-01-18' and min(logs[99978]) == '2006-03-12'
    assert logs.keys() == set(IDENTITY.values()) == shirts.keys() - {97176, 12401}
    return early | {99979}


# Transfermarkt ID, archive ID, dated euro value and club on that quote.
# A price attached to a previous club must not override a loan contract.
QUOTES = {
    '5890': (96380, 1000000), '6012': (96510, 600000), '6020': (804, 4000000),
    '6033': (96681, 1200000), '16117': (96965, 2000000), '28833': (96966, 2000000),
    '28841': (96974, 1200000), '28845': (96991, 200000),
}
ROLES = {
    'Goalkeeper': 'GK', 'Centre-Back': 'CB', 'Left-Back': 'LB', 'Right-Back': 'RB',
    'Defensive Midfield': 'CDM', 'Central Midfield': 'CM', 'Attacking Midfield': 'CAM',
    'Right Midfield': 'RM', 'Left Winger': 'LW', 'Centre-Forward': 'ST',
}


def check_prices(players, values, by_id):
    with players.open() as stream:
        identities = {p['player_id']: p for p in csv.DictReader(stream) if p['player_id'] in QUOTES}
    for code, (key, _) in QUOTES.items():
        p = identities[code]
        assert (p['name'], p['date_of_birth'][:10]) == by_id[key], code
    quotes = {}
    with values.open() as stream:
        for p in csv.DictReader(stream):
            code, day = p['player_id'], p['date'][:10]
            if code not in QUOTES or day >= '2005-09-01':
                continue
            row = day, int(p['market_value_in_eur']), p['current_club_name']
            if code in quotes and quotes[code][0] == day:
                assert quotes[code] == row
            if code not in quotes or day > quotes[code][0]:
                quotes[code] = row
    for code, (_, amount) in QUOTES.items():
        expected = ('2004-10-04', amount, 'Napoli Soccer') if code == '16117' else ('2005-07-21', amount, 'FC Empoli')
        assert quotes[code] == expected


def check_squad(args, shirts, candidates):
    import ast
    import unicodedata
    from clubManagerAscoli2005 import source_text

    def fold(name):
        return unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()

    with args.transfers.open(encoding='utf-8-sig') as stream:
        roles = defaultdict(set)
        for move in csv.DictReader(stream):
            if '2002' <= move['year'] <= '2009':
                roles[fold(move['player_name'])].add(move['position'])
    assert 'Left back left winger' in source_text(args.records, 'en-Riccardo_Bonetto')
    assert 'esterno (su entrambe le fasce)' in source_text(args.records, 'it-Ighli_Vannucchi')
    serafini = source_text(args.records, 'it-Matteo_Serafini')
    assert 'prevalentemente come trequartista' in serafini and 'centravanti' in serafini
    # The 2005 sheets give the broad position only. Check the secondary
    # roles against the profile as well, including both sides for Vannucchi.
    extra = {96967: ['LM', 'LW'], 96968: ['CB'], 96829: ['ST'], 96516: ['RB'],
             96991: ['RB'], 96318: ['LM', 'RM']}
    parents = {96965: 'AC Milan', 4142: 'Fiorentina'}
    priced = dict(QUOTES.values())
    people = {}
    rows = re.findall(r"{ shirt: (\d+), bdf: (\d+), name: '([^']+)', ([^}\n]+) }", args.squad.read_text())
    assert len(rows) == len(candidates) and {int(r[1]) for r in rows} == candidates
    for shirt, number, label, fields in rows:
        key = int(number)
        assert shirts[key] == int(shirt)
        profile = plain(read_gzip(args.records / f'j{key}.html.gz'))
        full, day = re.search(r'Nombre completo (.+?) Fecha de nacimiento ([0-9/]+)', profile).groups()
        assert full == ('Sergio Bernardo Almirón' if key == 96380 else label)
        birth = datetime.strptime(day, '%d/%m/%Y').date()
        people[key] = (label, birth.isoformat())
        nation = 'Argentina' if key == 96380 else 'Italy'
        assert ('País de nacimiento Argentina' if key == 96380 else 'País de nacimiento Italia') in profile
        assert f"nation: '{nation}', age: {2004 - birth.year}," in fields
        transfer_role, = roles[fold(label)]
        position = 'CAM' if key == 96829 else ROLES[transfer_role]
        assert f"position: '{position}'" in fields
        other = re.search(r"other: (\[[^\]]+\])", fields)
        assert (ast.literal_eval(other[1]) if other else []) == extra.get(key, [])
        if key in {96991, 96968, 96516}:
            assert 'Lateral derecho' in profile
        if key in {96991, 96968}:
            assert 'Central' in profile
        if key == 96967:
            assert 'Lateral izquierdo' in profile
        assert re.findall("parent: '([^']+)'", fields) == ([parents[key]] if key in parents else [])
        assert re.findall(r'priceEur: (\d+)', fields) == ([str(priced[key])] if key in priced else [])
        assert ('estimatedGbpM:' in fields) == (key not in priced)
    check_prices(args.players, args.values, people)
    print('23 shirts, ages, nationalities and roles. Two loans, eight dated prices and 15 estimates.')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'sheets', 'transfers'):
        ap.add_argument('--' + arg, type=Path, required=True)
    for arg in ('squad', 'players', 'values'):
        ap.add_argument('--' + arg, type=Path)
    args = ap.parse_args()
    if sum(bool(p) for p in (args.squad, args.players, args.values)) not in (0, 3):
        ap.error('Supply --squad, --players and --values together')
    shirts, totals = register(args.records)
    fixtures = matchdays(args.records, shirts)
    logs = defaultdict(dict)
    for day, (_, lineup) in fixtures.items():
        for key, flag in lineup.items():
            logs[key][day] = flag
    counts = Counter()
    for key, days in logs.items():
        actual = Counter(days.values())
        assert tuple(actual[flag] for flag in 'SUB') == totals[key], key
        counts.update(actual)
    assert counts == {'S': 418, 'U': 107, 'B': 155}
    compare(args.sheets, fixtures, shirts)

    candidates = registrations(args.transfers, logs, shirts)
    assert len(candidates) == len({shirts[k] for k in candidates}) == 23
    if args.squad:
        check_squad(args, shirts, candidates)
    print('Empoli 2005-06: 28 profiles, 38 fixtures, 418 starts, 107 subs, 155 unused.')
    print('33 complete XIs, 4 bench conflicts, 5 incomplete feeds. Two January shirt changes.')
    print('23 candidates in shirt order:', sorted(candidates, key=shirts.get))


if __name__ == '__main__':
    main()
