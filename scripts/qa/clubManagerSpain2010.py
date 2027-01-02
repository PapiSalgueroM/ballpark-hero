"""Racing and Sporting, 2010/11. Run with one directory of recorded inputs.

Use SP1.csv (football-data.co.uk/mmz4281/1011). BDFutbol es/t/t2010-11.html
and t2010-11{29,34}.html, es/j/j<ID>.html and es/p/p.php?id=<ID> saved as
j<ID>.html.gz and p<ID>.html.gz respectively. Get the ESPN schedules and
summaries as in clubManagerBackLines2010.py, esp.1 teams 87 and 3788. Use
the Racing and Sporting prefixes. For registrations append paths to
ewenme/transfers data/primera-division.csv (2009 to 2011) and player-scores
v679 players.csv and player_valuations.csv. Use uncompressed CSVs.
"""
import ast
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2010 import normal
from clubManagerSerieA2010 import check_estimates
from clubManagerRacing2005 import plain, read_gzip, side


# ESPN player ID to BDFutbol profile. Check the shirt and appearance in
# every game. Poves and Muñiz both appeared only as subs in the last game.
RACING = {
    12348: 2219, 19246: 8614, 24128: 970, 28040: 2164, 44226: 2134,
    48731: 244, 68358: 1962, 68698: 8616, 69308: 8618, 70451: 8620,
    73322: 1868, 84905: 6238, 85369: 456, 86395: 4110, 93383: 6156,
    93495: 4093, 95826: 6902, 102974: 4022, 107475: 4102, 114165: 8497,
    121532: 12490, 125149: 4840, 125325: 6085, 142543: 12492, 151385: 8615,
    154836: 8617, 155554: 200548, 156170: 8619, 157375: 200545,
}
SPORTING = {
    11020: 1942, 13814: 72, 24117: 2493, 32501: 1140, 69183: 8622,
    69292: 4030, 71664: 458, 73058: 571, 73080: 5643, 75664: 8624,
    83753: 4122, 85352: 398, 87963: 12496, 88303: 12494, 89096: 5622,
    89150: 4796, 98407: 8621, 101874: 6172, 103020: 4902, 113188: 6848,
    121627: 5618, 121630: 6170, 121633: 4601, 121636: 6222, 124756: 1687,
    130213: 8510, 140480: 6899, 147544: 12495, 152217: 100267, 153896: 8623,
    154837: 100261,
}

# The January feeds repeat a change at 75 and 80 minutes respectively.
REPEATED = {'302043': ('155554', '69308'), '301839': ('85369', '154836')}
SHIRTS = {('301887', 125325): (17, 7), ('302147', 87963): (29, 26)}


def espn_lineup(data, event, team_id, mapping, shirts, seen):
    roster = next(t['roster'] for t in data['rosters'] if t['team']['id'] == team_id)
    active = [p for p in roster if p.get('active')]
    starters = [p for p in active if p.get('starter')]
    assert len(starters) == 11 and sum(p['position']['abbreviation'] == 'G' for p in starters) == 1
    athlete = lambda p: p['athlete']['id']
    live = {athlete(p) for p in starters}
    incoming = {(athlete(p), athlete(p['subbedInFor'])) for p in active if p.get('subbedIn')}
    outgoing = {(athlete(p['subbedOutFor']), athlete(p)) for p in active if p.get('subbedOut')}
    events = Counter(tuple(map(athlete, e['participants'])) for e in data['keyEvents']
                     if e.get('type', {}).get('text') == 'Substitution' and e.get('team', {}).get('id') == team_id)
    if team_id == '87' and event in REPEATED:
        assert events[REPEATED[event]] == 2
        events[REPEATED[event]] -= 1
        seen.add(event)
    if team_id == '3788' and event == '301991':
        # Bilić started and Barral replaced him. He cannot also come on
        # for De las Cuevas, who went off for Carmelo at the same minute.
        pair = ('11020', '83753')
        assert '11020' in live and events[pair] == 1 and pair in incoming
        assert {('73080', '11020'), ('85352', '83753')} <= outgoing
        incoming.remove(pair)
        del events[pair]
        seen.add(event)
    assert incoming == outgoing and Counter(incoming) == events
    assert live.isdisjoint(sub for sub, off in incoming)
    result = {}
    for p in active:
        if not (p.get('starter') or p.get('subbedIn')):
            continue
        code = int(athlete(p))
        if event == '302177' and code == 121635:
            # The substitute in shirt 26 is Sergio Álvarez, listed
            # as Sergio Fernández Prendes by ESPN. Use the match sheet.
            assert p.get('subbedIn') and int(p['jersey']) == 26
            code = 87963
            seen.add(event)
        key = mapping[code]
        pair = int(p['jersey']), shirts[key]
        if (event, code) in SHIRTS:
            assert pair == SHIRTS[event, code]
            seen.add(event)
        else:
            assert pair[0] == pair[1], (event, key)
        assert key not in result
        result[key] = 'S' if p.get('starter') else 'U'
    return result


def check(d, prefix, team_id, name, code, label, mapping, seen):
    shirts, totals = {}, {}
    html = (d / f't2010-11{code}.html').read_text()
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', html, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        assert key not in shirts
        shirts[key] = int(plain(row.split('</td>')[0]))
        profile = plain(read_gzip(d / f'j{key}.html.gz'))
        line = re.search('2010-11 ' + name + r' 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        numbers = list(map(int, line[1].split()))
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', row)[-10:]))
        assert numbers[:5] + [numbers[7]] + numbers[12:15] == table[:9], key
        assert numbers[1] == numbers[2] + numbers[4]
        totals[key] = numbers[2], numbers[4]
    assert len(shirts) == (30 if code == 29 else 33)
    assert len(set(mapping.values())) == len(mapping)
    assert {k for k, pair in totals.items() if sum(pair)} == set(mapping.values())
    scores = {}
    with (d / 'SP1.csv').open(encoding='latin-1') as stream:
        for row in csv.DictReader(stream):
            if label in [row['HomeTeam'], row['AwayTeam']]:
                date = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat()
                scores[date] = row['AwayTeam'] == label, int(row['FTHG']), int(row['FTAG'])
    games = {}
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', (d / 't2010-11.html').read_text(), re.S):
        if name not in row or 'p.php?id=' not in row:
            continue
        title = plain(row)
        date = datetime.strptime(title[:10], '%d/%m/%Y').date().isoformat()
        fixture = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        away = not title[11:].startswith(name + ' ')
        assert scores[date] == (away, *map(int, re.search(r' (\d+) (\d+) ', title).groups()))
        raw = read_gzip(d / f'p{fixture}.html.gz')
        assert title[:10] + ' | BDFutbol' in raw
        start, subs = raw.split('<h2>Suplentes</h2>')
        first = side(start, away, shirts, True)
        bench = side(subs.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert len(first) == 11 and len(bench) == 7 and not first.keys() & bench.keys()
        games[date] = {**first, **{k: v for k, v in bench.items() if v == 'U'}}
    assert games.keys() == scores.keys() and len(games) == 38
    for player, total in totals.items():
        assert tuple(sum(g.get(player) == role for g in games.values()) for role in ('S', 'U')) == total
    events = json.loads((d / f'{prefix}.schedule').read_text())['events']
    assert len(events) == 38 and {e['date'][:10] for e in events} == games.keys()
    for e in events:
        day, k = e['date'][:10], e['id']
        teams = sorted(e['competitions'][0]['competitors'], key=lambda c: c['homeAway'], reverse=True)
        assert scores[day] == (teams[1]['team']['id'] == team_id, *(int(c['score']['value']) for c in teams))
        data = json.loads((d / f'{prefix}{k}.rows').read_text())
        assert espn_lineup(data, k, team_id, mapping, shirts, seen) == games[day], day
    print(name, '38 scores, 418 starts and', sum(v[1] for v in totals.values()), 'sub appearances')


def starts(d):
    positions = defaultdict(Counter)
    for team, label, ids in [('87', 'Racing', RACING), ('3788', 'Sporting', SPORTING)]:
        for event in json.loads((d / (label + '.schedule')).read_text())['events']:
            game = json.loads((d / (label + event['id'] + '.rows')).read_text())
            side = next(t for t in game['rosters'] if t['team']['id'] == team)
            for p in side['roster']:
                if not p.get('active') or not p.get('starter'):
                    continue
                pos = p['position']['abbreviation']
                if pos in ('LM', 'RM') and side['formation'] in ('4-2-3-1', '4-3-3'):
                    pos = 'CM'
                role = {'G': 'GK', 'CD-L': 'CB', 'CD-R': 'CB', 'CD': 'CB', 'RCM': 'CM', 'CM-L': 'CM',
                        'CM-R': 'CM', 'AM': 'CAM', 'DM': 'CDM', 'RCF': 'CAM', 'AM-L': 'LW', 'AM-R': 'RW',
                        'LF': 'LW', 'RF': 'RW', 'F': 'ST', 'CF-L': 'ST', 'CF-R': 'ST'}.get(pos, pos)
                positions[ids[int(p['athlete']['id'])]][role] += 1
    return positions


# Retain the names already used by saves and the market.
ALIASES = {456: ('Bolaño', 'Christian Fernández'), 6238: ('Pape Diop', 'Papakouly Diop')}
NATIONS = {
    'España': 'Spain', 'Suiza': 'Switzerland', 'Brasil': 'Brazil',
    'Argentina': 'Argentina', 'Grecia': 'Greece', 'Argelia': 'Algeria', 'Suecia': 'Sweden',
    'Senegal': 'Senegal', 'Chile': 'Chile', 'Croacia': 'Croatia', 'Uruguay': 'Uruguay',
    'Martinica': 'Martinique', 'Guinea Ecuatorial': 'Equatorial Guinea',
}


def identity(profile, key, name, nation):
    full = normal(profile.split(' - ')[0])
    if key in ALIASES:
        retained, recorded = ALIASES[key]
        assert retained == name and normal(recorded) in full
    else:
        assert all(normal(part) in full for part in name.split()), (key, name)
    countries = profile.split('País de nacimiento ')[1].split(' Demarcación')[0]
    primary = countries.split(' Nacionalidad ')[-1]
    assert next(v for k, v in NATIONS.items() if primary.startswith(k)) == nation, key


def registrations(d, transfers, players, values):
    root = Path(__file__).resolve().parents[2]
    registry = (root / 'src/data/clubManagerSpain2010.ts').read_text()
    clubs = ast.literal_eval(re.search(r"id: 'laliga2010'.*?\n\s*clubs: (\[.*?\])",
                                     (root / 'src/lib/clubManager.ts').read_text())[1])
    roles = starts(d)
    assert sum(sum(c.values()) for c in roles.values()) == 836
    assert roles[6222]['RB'] == 31
    quoted = {}
    with transfers.open() as stream:
        deals = {(r['club_name'], r['player_name'], r['club_involved_name'], r['transfer_movement'],
                  r['transfer_period'], r['year']): r['fee'] for r in csv.DictReader(stream)}
    for label, team, code, exclusions in [('racing', 'Racing Santander', 29, {4110, 4093}),
                                           ('sporting', 'Sporting Gijón', 34, {8621})]:
        table = re.search('const ' + label + r': Row\[\] = (\[.*?\n\])', registry, re.S)[1]
        rows = ast.literal_eval(table.replace(', null', ', None'))
        shirts = {}
        for line in re.findall(r'<tr\b[^>]*>(.*?)</tr>', (d / f't2010-11{code}.html').read_text(), re.S):
            link = re.search(r"href='../j/j(\d+)\.html'", line)
            if link:
                key = int(link[1])
                number = int(plain(line.split('</td>')[0]))
                if number <= 25 and key not in exclusions:
                    shirts[key] = number
        assert len(rows) == len(set(shirts.values())) == len(shirts)
        assert {key: n for key, n, *_ in rows} == shirts
        estimates, borrowed = {}, {}
        for key, _, name, role, nation, age, price, *more in rows:
            profile = plain(read_gzip(d / f'j{key}.html.gz'))
            identity(profile, key, name, nation)
            raw = re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', profile)[1]
            dob = datetime.strptime(raw, '%d/%m/%Y').date().isoformat()
            assert age == 2009 - int(dob[:4]), name
            assert sorted(set(roles[key]) - {role}) == (more[0] if more else []), name
            if len(more) == 2:
                borrowed[name] = more[1]
            if isinstance(price, list):
                quoted[str(price[0])] = name, dob, nation, price[1]
            elif price is not None:
                estimates[key] = role, age, price
        check_estimates(estimates, team, clubs)
        if code == 29:
            assert borrowed == {'Henrique': 'Barcelona', 'Markus Rosenberg': 'Werder Bremen',
                                'Alexandros Tziolis': 'Siena', 'Waldo Ponce': "O'Higgins"}
            for name, parent in borrowed.items():
                year = '2009' if name == 'Henrique' else '2010'
                assert 'loan' in deals[team, name, parent, 'in', 'Summer', year].lower()
                if name == 'Waldo Ponce':
                    assert deals[team, name, parent, 'out', 'Winter', '2010'] == 'End of loanDec 31, 2010'
                else:
                    assert deals[team, name, parent, 'out', 'Summer', '2011'] == 'End of loanJun 30, 2011'
        else:
            assert not borrowed
        print(team, len(rows), 'registrations,', len(estimates), 'estimates,', len(borrowed), 'loans')
    for name, club in [('Sergio Canales', 'Real Madrid'), ('Mémé Tchité', 'Standard Liège'),
                       ('Toni Moral', 'FC Cartagena'), ('Xisco', 'Newcastle')]:
        assert deals['Racing Santander', name, club, 'out', 'Summer', '2010']
    assert deals['Racing Santander', 'Domingo Cisma', 'UD Almería', 'in', 'Summer', '2010'] == 'free transfer'
    team = 'Sporting Gijón'
    assert deals[team, 'Alberto Botía', 'Barcelona B', 'out', 'Summer', '2010'] == 'End of loanJun 30, 2010'
    assert deals[team, 'Alberto Botía', 'Barcelona B', 'in', 'Summer', '2010'] == 'free transfer'
    assert deals[team, 'Sebastián Eguren', 'Villarreal', 'in', 'Summer', '2010'] == 'free transfer'
    assert deals[team, 'Míchel Madera', 'Birmingham', 'out', 'Winter', '2009']
    with players.open() as stream:
        people = {r['player_id']: r for r in csv.DictReader(stream) if r['player_id'] in quoted}
    prices = {}
    with values.open() as stream:
        for row in csv.DictReader(stream):
            pid, day = row['player_id'], row['date'][:10]
            if pid in quoted and day < '2010-09-01':
                prices[pid] = max(prices.get(pid, ('', 0)), (day, int(row['market_value_in_eur'])))
    assert set(quoted) == {'12883', '44073', '57693'}
    for pid, (name, dob, nation, value) in quoted.items():
        person = people[pid]
        assert person['name'] == name and person['country_of_citizenship'] == nation
        assert person['date_of_birth'][:10] == dob and prices[pid][1] == value


if __name__ == '__main__':
    root = Path(sys.argv[1])
    found = set()
    check(root, 'Racing', '87', 'Racing de Santander', 29, 'Santander', RACING, found)
    check(root, 'Sporting', '3788', 'Sporting de Gijón', 34, 'Sp Gijon', SPORTING, found)
    assert found == set(REPEATED) | {event for event, code in SHIRTS} | {'301991', '302177'}
    print('All six feed discrepancies accounted for.')
    if len(sys.argv) > 2:
        registrations(root, *map(Path, sys.argv[2:]))
