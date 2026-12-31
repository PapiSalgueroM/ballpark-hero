"""Check Las Palmas and Sporting Gijón in 2015 against the league match sheets.

Supply the player-scores v679 CSV folder and a separate folder containing
SP1.csv from football-data.co.uk/mmz4281/1516, ewenme/transfers
data/primera-division.csv as primera.csv and BDFutbol's es/t/t2015-16.html,
t2015-1619.html and t2015-1634.html. Save the 74 es/p/p.php?id=<number>
match sheets as p<number>.html.gz. For the two disputed substitution lists
use ESPN esp.1 summary?event=<id> saved as Sporting<id>.rows for events
433697 and 433816. See clubManagerBackLines2010.py for the endpoint.
For --las-palmas or --check-edition add t2014-1519.html and the 25 player pages from
es/j/j<number>.html saved as j<number>.html.gz. Use --check-edition for the live source file
or --las-palmas to write the candidate records to a new JSON file.
"""
import argparse
import ast
import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2020 import rows
from clubManagerRacing2005 import plain, read_gzip, side

# BDFutbol profile to player-scores ID. The same shirt can be used by
# more than one player in a season. Compare the two matchdays separately.
PALMAS = {
    2674: 58341, 101371: 228584, 6361: 64363, 4146: 44735, 301062: 203043, 200585: 202984,
    101038: 223068, 8636: 153236, 200272: 153238, 16321: 110366, 15205: 122155, 8708: 167228,
    13725: 37917, 4855: 44012, 1233: 25319, 1198: 23218, 202372: 282725, 9324: 45639,
    8632: 176133, 1631: 7501, 16759: 30846, 20062: 303140, 4158: 59551, 4863: 45775,
    202376: 282671, 95430: 14259, 180: 15500, 12656: 65489, 202375: 274771, 8697: 198015,
    24675: 425571,
}
SPORTING = {
    1140: 27493, 6222: 57816, 100148: 54231, 200433: 62945, 102277: 286779, 12496: 138935,
    19015: 226074, 100261: 89473, 201014: 228761, 98148: 234523, 354: 71394, 4048: 58497,
    101267: 142031, 12658: 137704, 201102: 175921, 101311: 277093, 201105: 214467, 6287: 64598,
    102278: 246877, 101315: 238717, 102276: 322917, 20055: 94807, 6172: 57785, 20063: 209513,
    200503: 175914, 12495: 85357, 100518: 72201, 100228: 230895, 201049: 158071,
}

# On 30 December the appearance list misses López. In March it
# credits him with a substitute appearance that belongs to Barrera.
CONFLICTS = {
    '2015-12-30': (28363, 433816, {54231: ('B', 'U')}),
    '2016-03-06': (28477, 433697, {175914: ('B', 'U'), 54231: ('U', 'B')}),
}


def check_substitutes(d, event, expected):
    doc = json.loads((d / f'Sporting{event}.rows').read_text())
    team, = [t for t in doc['rosters'] if t['team']['id'] == '3788']
    subs = {int(p['jersey']): p['athlete']['displayName'] for p in team['roster'] if p.get('subbedIn')}
    swaps = [e['text'] for e in doc['keyEvents'] if e.get('team', {}).get('id') == '3788'
             and e['type']['text'] == 'Substitution']
    assert len(swaps) == len(subs) == 3
    for shirt, name in [(18, 'Isma López'), (8, 'Álex Barrera')]:
        assert (subs.get(shirt) == name) == (shirt in expected)
        assert any(name + ' replaces ' in line for line in swaps) == (shirt in expected)


def player_records(folder, teams=('472', '2448'), competition='ES1'):
    apps = defaultdict(set)
    games = {}
    for r in rows(folder, 'appearances'):
        if (r['player_club_id'] not in teams or r['competition_id'] != competition
                or not '2015-08-01' <= r['date'] <= '2016-05-31'):
            continue
        key = r['player_club_id'], r['game_id']
        assert games.setdefault(key, r['date']) == r['date']
        apps[key].add(int(r['player_id']))
    assert len(games) == 38 * len(teams)
    result = defaultdict(dict)
    for r in rows(folder, 'game_lineups'):
        key = r['club_id'], r['game_id']
        if key not in games:
            continue
        pid = int(r['player_id'])
        assert games[key] == r['date']
        sheet = result[key[0], r['date']]
        assert pid not in sheet
        if r['type'] == 'starting_lineup':
            assert pid in apps[key]
            role = 'S'
        else:
            assert r['type'] == 'substitutes'
            role = 'U' if pid in apps[key] else 'B'
        sheet[pid] = role, int(r['number'])
    for (code, game), day in games.items():
        sheet = result[code, day]
        assert apps[code, game] == {pid for pid, (role, _) in sheet.items() if role != 'B'}
    return result


def compare(d, data, name, label, team, code, mapping):
    shirts, totals = {}, {}
    html = (d / f't2015-16{code}.html').read_text()
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', html, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        fields = [plain(cell) for cell in re.findall('<td[^>]*>(.*?)</td>', row, re.S)]
        assert key not in shirts
        shirts[key] = int(fields[0]) if fields[0] else None
        totals[key] = int(fields[6]), int(fields[7])
    assert set(mapping) <= shirts.keys() and len(mapping) == len(set(mapping.values()))
    scores = {}
    with (d / 'SP1.csv').open(encoding='latin-1') as stream:
        for row in csv.DictReader(stream):
            if label in (row['HomeTeam'], row['AwayTeam']):
                day = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat()
                scores[day] = row['AwayTeam'] == label, int(row['FTHG']), int(row['FTAG'])
    seen, played, starts = set(), Counter(), Counter()
    fixtures = set()
    for row in re.findall('<tr[^>]+>(.*?)</tr>', (d / 't2015-16.html').read_text(), re.S):
        if name not in row or 'p.php?id=' not in row:
            continue
        title = plain(row)
        day = datetime.strptime(title[:10], '%d/%m/%Y').date().isoformat()
        away = not title[11:].startswith(name + ' ')
        assert scores[day] == (away, *map(int, re.search(r' (\d+) (\d+) ', title).groups()))
        fixture = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        assert day not in seen
        seen.add(day)
        fixtures.add(fixture)
        raw = read_gzip(d / f'p{fixture}.html.gz')
        assert title[:10] + ' | BDFutbol' in raw
        top, bottom = raw.split('<h2>Suplentes</h2>')
        # Dani Lorenzo wore 31 at Atlético and 30 against Rayo.
        numbers = {**shirts, 202372: 30} if fixture == 28239 else shirts
        first = side(top, away, numbers, True)
        subs = side(bottom.split('<h2>Entrenadores</h2>')[0], away, numbers, False)
        assert len(first) == 11 and len(subs) == 7 and not first.keys() & subs.keys()
        starts.update(first.keys())
        played.update(key for key, role in (first | subs).items() if role != 'B')
        players = {mapping[key]: (role, numbers[key]) for key, role in (first | subs).items()}
        source = data[team, day]
        assert players.keys() == source.keys()
        assert all(players[k][1] == source[k][1] for k in players)
        differences = {k: (source[k][0], players[k][0]) for k in players if players[k] != source[k]}
        if team == '2448' and day in CONFLICTS:
            match, event, disputed = CONFLICTS[day]
            assert fixture == match and differences == disputed
            check_substitutes(d, event, {numbers[k] for k in subs if subs[k] == 'U'})
        else:
            assert not differences, (name, day, differences)
    assert seen == scores.keys() and len(seen) == len(fixtures) == 38
    assert sum(starts.values()) == 418
    assert all(totals[k] == (played[k], starts[k]) for k in shirts)
    print(name, '38 results, 418 starts, 266 bench places,', sum(played.values()), 'appearances')
    return fixtures


def loans(d):
    with (d / 'primera.csv').open(encoding='utf-8-sig', newline='') as f:
        moves = {(r['club_name'], r['player_name'], r['transfer_movement'], r['year'], r['transfer_period']):
                 (r['club_involved_name'], r['fee']) for r in csv.DictReader(f)}
    for team, name, parent, back in [
        ('UD Las Palmas', 'Mubarak Wakaso', 'Rubin Kazan', 'Rubin Kazan'),
        ('UD Las Palmas', 'Willian José', 'Maldonado', 'Maldonado'),
        ('Sporting Gijón', 'Omar Mascarell', 'RM Castilla', 'Real Madrid'),
        ('Sporting Gijón', 'Alen Halilovic', 'Barcelona', 'Barcelona'),
        ('Sporting Gijón', 'Antonio Sanabria', 'AS Roma', 'AS Roma'),
    ]:
        assert moves[team, name, 'in', '2015', 'Summer'] == (parent, 'loan transfer')
        assert moves[team, name, 'out', '2016', 'Summer'] == (back, 'End of loanJun 30, 2016')
    for name, fee in [('Jonathan Viera', '€2.90m'), ('Sergio Araujo', '€2.50m')]:
        assert moves['UD Las Palmas', name, 'in', '2015', 'Summer'][1] == fee
    for team, names in [('UD Las Palmas', ['Ángel Montoro', 'Mauricio Lemos']),
                        ('Sporting Gijón', ['Ognjen Vranjes', 'Igor Lichnovsky'])]:
        for name in names:
            assert (team, name, 'in', '2015', 'Winter') in moves
    print('Five loans, two permanent signings and four winter arrivals isolated.')



def las_palmas_trial(folder, d, data):
    # Isolate the 25 first-team numbers from the four reserves above
    # 25 and the two winter replacements, Lemos and Montoro.
    from clubManagerLigue12015 import CUTOFF, ROLE
    previous = {int(k) for k in re.findall(r"href='../j/j(\d+)\.html'", (d / 't2014-1519.html').read_text())}
    winter = {303140, 59551}
    opening = {pid for (club, _), sheet in data.items() if club == '472'
               for pid, (_, shirt) in sheet.items() if shirt <= 25 and pid not in winter}
    assert len(opening) == 25
    assert set(PALMAS.values()) - opening - winter == {282725, 282671, 198015, 425571}
    positions, numbers, values = defaultdict(set), defaultdict(set), defaultdict(list)
    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in opening}
    for row in rows(folder, 'game_lineups'):
        if row['club_id'] != '472' or ('472', row['date']) not in data:
            continue
        pid = int(row['player_id'])
        if pid not in opening:
            continue
        numbers[pid].add(int(row['number']))
        if row['type'] == 'starting_lineup':
            positions[pid].add(ROLE[row['position']])
    for row in rows(folder, 'player_valuations'):
        pid = int(row['player_id'])
        if pid in opening and row['date'] <= CUTOFF:
            values[pid].append((row['date'], int(row['market_value_in_eur'])))
    with (d / 'primera.csv').open(encoding='utf-8-sig', newline='') as f:
        summer = {(r['club_name'], r['player_name'], r['transfer_movement']):
                  (r['club_involved_name'], r['fee']) for r in csv.DictReader(f)
                  if r['year'] == '2015' and r['transfer_period'] == 'Summer'}
    assert summer['Levante UD', 'Nabil El Zhar', 'out'] == ('UD Las Palmas', 'free transfer')
    assert summer['UD Las Palmas', 'Nabil El Zhar', 'in'] == ('Levante', 'free transfer')
    assert summer['UD Las Palmas', 'Javier Garrido', 'in'] == ('Norwich', 'free transfer')
    result = []
    for key, pid in PALMAS.items():
        if pid not in opening:
            continue
        p = profiles[pid]
        name = p['name']
        assert key in previous or ('UD Las Palmas', name, 'in') in summer, name
        profile = plain(read_gzip(d / f'j{key}.html.gz'))
        dob = re.search(r'Fecha de nacimiento (\d\d/\d\d/\d{4})', profile)[1]
        birth = datetime.strptime(dob, '%d/%m/%Y').date()
        assert birth.isoformat() == p['date_of_birth'][:10], (name, dob, p['date_of_birth'])
        age = 2015 - birth.year - int((birth.month, birth.day) > (1, 1))
        stats = re.search(r'2015-16 Las Palmas 1ª \d+ (\d+) (\d+) ', profile)
        played = Counter(sheet[pid][0] for (club, _), sheet in data.items() if club == '472' and pid in sheet)
        assert list(map(int, stats.groups())) == [played['S'] + played['U'], played['S']], name
        shirt, = numbers[pid]
        day, price = max(values[pid])
        assert sum(d == day for d, _ in values[pid]) == 1 and price > 0, name
        main = ROLE[p['sub_position']]
        result.append([pid, shirt, name, main, p['country_of_citizenship'], age, day, price,
                       sorted(positions[pid] - {main})])
    assert {r[1] for r in result} == set(range(1, 26))
    print('Las Palmas trial covers numbers 1 to 25. El Zhar and Garrido require transfers.')
    return sorted(result, key=lambda r: r[1])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('records', type=Path)
    parser.add_argument('--las-palmas', type=Path)
    parser.add_argument('--check-edition', action='store_true')
    args = parser.parse_args()
    data = player_records(args.csv)
    a = compare(args.records, data, 'Las Palmas', 'Las Palmas', '472', 19, PALMAS)
    b = compare(args.records, data, 'Sporting de Gijón', 'Sp Gijon', '2448', 34, SPORTING)
    assert len(a | b) == 74
    loans(args.records)
    if args.las_palmas or args.check_edition:
        trial = las_palmas_trial(args.csv, args.records, data)
    if args.check_edition:
        module = Path(__file__).resolve().parents[2] / 'src/data/clubManagerLasPalmas2015.ts'
        block = module.read_text().split('export const lasPalmasRows15: readonly Row[] = ', 1)[1].split(';', 1)[0]
        assert ast.literal_eval(block) == trial
        print('All 25 playable rows match the profiles, prices, shirts and recorded roles.')
    if args.las_palmas:
        with args.las_palmas.open('x', encoding='utf-8') as stream:
            json.dump(trial, stream, ensure_ascii=False)
