"""Compare Ligue 1 records before touching the 2005 squads.

See batch 201 in SOCCER-ACCEPTANCE.md. Under --records use the ESPN layout
from clubManagerBackLines2005.py and BDFutbol pages Ajaccio, Mans, j<ID>.html
and p<match>. Supply the ewenme Ligue 1 CSV via --transfers. Pass the
player-scores v679 --players and --values files together for the game check.
That check also uses fr<page_title> files from French Wikipedia.
"""
import argparse
import csv
import html
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven, normal, role

# ESPN appearance IDs to BDFutbol player IDs. Never use this table to
# infer DOB, nationality or ownership. Multiple IDs may describe the same
# match participant. Three conflicting lineups are isolated below.
STARTERS = {
    10550: 6114, 11118: 904, 13635: 83691, 21977: 83659, 15876: 84651,
    41565: 84237, 101552: 83396, 19011: 83864, 10909: 2531, 22164: 82719,
    43484: 84653, 43438: 84659, 66621: 84655, 14530: 150, 66623: 84649,
    14068: 4560, 21982: 83818, 10583: 83657, 66934: 84373, 66624: 84658,
    13627: 84383, 9800: 84297, 73298: 84649, 75844: 84648, 42150: 90773,
    31180: 82897, 33169: 82395, 9864: 83893, 29921: 83303, 29925: 82935,
    29915: 83798, 29918: 83767, 66655: 83539, 67025: 20103, 299252: 8463,
    29920: 83603, 27273: 84312, 66646: 20103, 21974: 84313, 33987: 82862,
    33969: 84607, 29881: 97090, 69098: 84608, 66645: 82576, 41879: 96723,
    66647: 84200, 66650: 84608, 66651: 84609, 66656: 84199, 74424: 83481,
    29314: 82866, 76087: 92799, 30297: 83806,
}
# Round, rejected ID, recorded starter and rejected display name.
DISPUTES = {
    'AC Ajaccio': {21: (10909, 84297, 'Stephane Ziani')},
    'Le Mans': {3: (18792, 82897, 'Mathieu Valverde'), 7: (69949, 84607, 'Jacque Ferya')},
}


def clean(text):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', text)).split())


def roster(root, team):
    players = {}
    for row in team.split('</tr>'):
        match = re.search(r"href='../j/j(\d+).html'><span[^>]+>([^<]+)</span><span[^>]+>([^<]+)", row)
        if not match:
            continue
        raw, label, full = match.groups()
        key = int(raw)
        shirt = int(re.search(r'pr-0">(\d+)</td>', row.split('<tr')[-1])[1])
        starts = int(clean(row.split('</a>')[-1]).split()[2])
        info = clean((root / f'j{raw}.html').read_text())
        assert 'Complete name ' + html.unescape(full) + ' Date of birth' in info, key
        dob = datetime.strptime(re.search(r'Date of birth ([0-9/]+)', info)[1], '%d/%m/%Y')
        assert key not in players and dob.year < 1991
        players[key] = (shirt, html.unescape(label), starts, dob.year)
    return players


def check_registry(root, source, players, values):
    """Only use an ID after matching the shirt, name and age in that club."""
    births, prices, parents = {}, {}, {}
    for team, variable, omit in [
        # Winter arrival, second-half reserve numbers 33/35 and unused 99.
        ('Ajaccio', 'ajaccio05', {84297, 84648, 84656, 84652, 84662}),
        # Two winter arrivals, Baradji left, Ferrand was reserve number 33.
        ('Mans', 'leMans05', {82866, 92799, 83552, 83905}),
    ]:
        book = roster(root, (root / team).read_text())
        selected = source.split(f'export const {variable} = [')[1].split('] as const')[0]
        checked, shirts = set(), set()
        estimates = 0
        for row in selected.strip().splitlines():
            fields = re.search(r"""bdf: (\d+), shirt: (\d+), name: ['"](.+?)['"], position: '(\w+)', .+?, age: (\d+)""", row)
            key, shirt, name, position, age = fields.groups()
            key, shirt = int(key), int(shirt)
            assert key not in checked and shirt not in shirts
            checked.add(key)
            shirts.add(shirt)
            number, label, _, year = book[key]
            assert (shirt, int(age)) == (number, 2004 - year), name
            assert normal(name).endswith(normal(label)), (key, name, label)
            if key in (83798, 83893):
                assert (name, position) == (('Frédéric Thomas', 'CM') if key == 83798 else ('Olivier Thomas', 'LB'))
            if key in (83818, 82935):
                assert (position, "other: ['LB']" in row) == ('LM' if key == 83818 else 'RB', True)
            if key in (83303, 82862):
                assert position == 'CB'
            assert sum(f in row for f in ('priceEur:', 'estimatedGbpM:', 'retained: true')) == 1
            estimates += 'estimatedGbpM:' in row
            if 'priceEur:' in row:
                prices[key] = int(re.search(r'priceEur: (\d+)', row)[1])
                profile = clean((root / f'j{key}.html').read_text())
                births[key] = datetime.strptime(re.search(r'Date of birth ([0-9/]+)', profile)[1], '%d/%m/%Y').date().isoformat()
            if 'parent:' in row:
                parents[key] = re.search("parent: '([^']+)'", row)[1]
        assert checked == book.keys() - omit and estimates == 14
    assert parents == {84651: 'Lens', 97090: 'Juventus', 96723: 'Juventus'}
    quotes = {
        '5399': (83396, 'Kamel Chafni', 50000, '2004-10-04', 'LB Châteauroux'),
        '6270': (82897, 'Yohann Pelé', 50000, '2004-10-04', 'Le Mans Union Club 72'),
        '6274': (82862, 'Grégory Cerdan', 50000, '2004-10-04', 'Le Mans Union Club 72'),
        '6278': (83303, 'Yoann Poulard', 250000, '2004-10-04', 'Le Mans Union Club 72'),
        '17179': (82395, 'Marko Basa', 50000, '2004-11-12', 'OFK Beograd'),
    }
    with players.open(encoding='utf8') as src:
        people = {r['player_id']: (r['name'], r['date_of_birth'][:10]) for r in csv.DictReader(src) if r['player_id'] in quotes}
    latest = {}
    with values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            pid, day = row['player_id'], row['date'][:10]
            if pid in quotes and day < '2005-09-01':
                quote = (day, int(row['market_value_in_eur']), row['current_club_name'])
                latest[pid] = max(latest.get(pid, ('', 0, '')), quote)
    assert prices == {key: price for key, _, price, _, _ in quotes.values()}
    for pid, (key, name, price, date, club) in quotes.items():
        assert people[pid] == (name, births[key])
        assert latest[pid] == (date, price, club)
    print('55 opening players, 22 retained prices, five quotes and 28 estimated values.')


def check_club(root, club, file):
    corsica = club == 'AC Ajaccio'
    team = (root / file).read_text()
    players = roster(root, team)
    assert len(players) == (33 if corsica else 31)
    numbers = Counter(p[0] for p in players.values())
    assert {n for n, count in numbers.items() if count > 1} == ({14, 33} if corsica else {33})
    games = json.loads(team.split("var JSEGID=JSON.parse('")[1].split("'")[0])['lig']
    entries = json.loads((root / (club + '.schedule')).read_text())['events']
    assert len(games) == len(set(games)) == len({e['id'] for e in entries}) == len(entries) == 38
    incomplete, disputed, totals, seen = set(), set(), Counter(), set()
    roles = Counter()
    for n, (game, event) in enumerate(zip(games, sorted(entries, key=lambda e: e['date'])), 1):
        report = (root / ('p' + game)).read_text()
        day = datetime.fromisoformat(event['date'][:10])
        assert day.strftime('%d/%m/%Y') in report, game
        rows = re.findall(r"""<td class='pl-1 pl-md-2 pr-1 pr-md-2'><a href="../j/j(\d+).html">""", report)
        first = {int(k) for k in rows[:22]} & players.keys()
        assert len(first) == len({players[k][0] for k in first}) == 11, (game, n)
        totals.update(first)
        feed = json.loads((root / (club + event['id'] + '.rows')).read_text())
        status, line = eleven(feed, TEAMS[club][1])
        if status == 'incomplete':
            incomplete.add(n)
            continue
        assert status == 'accepted'
        ids = {int(p['athlete']['id']) for p in line}
        if n in DISPUTES[club]:
            rejected, recorded, label = DISPUTES[club][n]
            assert recorded in first and rejected in ids
            assert json.loads((root / f'{rejected}.dob').read_text())['athlete']['fullName'] == label
            ids.remove(rejected)
            first.remove(recorded)
            disputed.add(n)
        assert {STARTERS[k] for k in ids} == first
        seen.update(ids)
        roles.update((int(p['athlete']['id']), role(p)) for p in line if int(p['athlete']['id']) in ids)
    assert incomplete == ({36, 38} if corsica else {11, 36, 37, 38})
    assert disputed == set(DISPUTES[club])
    assert all(totals[k] == p[2] for k, p in players.items())
    assert sum(totals.values()) == 418
    if corsica:
        assert roles[21982, 'M'] == 11 and roles[21977, 'D'] == 34
        assert roles[43484, 'M'] == 14 and roles[43484, 'F'] == 3
        assert players[84297][:2] == (14, "N'Diaye") and players[2531][:2] == (14, 'Ziani')
        assert players[84649][1:] == ('Antônio Carlos', 19, 1983)
        assert json.loads((root / '66623.dob').read_text())['athlete']['displayDOB'] == '15/7/2002'
    else:
        assert (roles[29925, 'D'], roles[29921, 'D'], roles[33987, 'D']) == (31, 25, 11)
        assert roles[41879, 'F'] == 8 and roles[29881, 'M'] == 1
        assert players[82897][:3] == (30, 'Pelé', 36)
        assert 'Position Left back Right back' in clean((root / 'j82935.html').read_text())
        assert 'Position Central' in clean((root / 'j83303.html').read_text())
    print(club, len(players), 'profiles, 418 starters,', 38 - len(incomplete) - len(disputed),
          'matching XIs,', len(incomplete), 'incomplete,', len(disputed), 'disputed.')
    return seen


def moves(file):
    with file.open(encoding='utf8') as src:
        register = {(r['club_name'], r['player_name'], r['year'], r['transfer_period'], r['transfer_movement'],
                     r['club_involved_name'], r['fee']) for r in csv.DictReader(src)}
    mans = 'Le Mans Union Club 72'
    assert (mans, 'Sekou Baradji', '2005', 'Summer', 'out', 'West Ham', 'free transfer') in register
    assert (mans, 'Guillaume Loriot', '2005', 'Summer', 'in', 'FC Le Mans B', '-') in register
    assert ('AC Ajaccio', 'Jean-Baptiste Pierazzi', '2005', 'Summer', 'in', 'AC Ajaccio B', '-') in register
    assert (mans, 'Cédric Fauré', '2005', 'Winter', 'in', 'FC Istres', 'loan transfer') in register
    assert (mans, 'Grafite', '2005', 'Winter', 'in', 'São Paulo', '€3.50m') in register
    for name in ['Luigi Lavecchia', 'Davide Chiumiento']:
        assert (mans, name, '2005', 'Summer', 'in', 'Juventus', 'loan transfer') in register
        assert (mans, name, '2006', 'Summer', 'out', 'Juventus', 'End of loanJun 30, 2006') in register
    assert ('AC Ajaccio', 'Daouda Jabi', '2005', 'Summer', 'in', 'Lens', 'loan transfer') in register
    assert ('RC Lens', 'Daouda Jabi', '2006', 'Summer', 'in', 'AC Ajaccio', 'End of loanJun 30, 2006') in register
    assert ('AC Ajaccio', "Moussa N'Diaye", '2005', 'Winter', 'in', 'FC Istres', 'loan transfer') in register


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--registry', type=Path,
                        default=Path(__file__).resolve().parents[2] / 'src/data/clubManagerFrance2005.ts')
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    args = parser.parse_args()
    if bool(args.players) != bool(args.values):
        parser.error('Supply --players and --values together')
    moves(args.transfers)
    assert check_club(args.records, 'AC Ajaccio', 'Ajaccio') | check_club(args.records, 'Le Mans', 'Mans') == STARTERS.keys()
    if args.players:
        for file, detail in [
            ('Martial_Robin', 'Poste Arrière Gauche'), ('Grégory_Cerdan', 'Poste Défenseur central'),
            ('Stéphane_Ziani', '9 décembre 1971'), ('Stéphane_Trévisan', '1 er mai 1973'),
            ('Frédéric_Danjou', '28 septembre 1974'),
        ]:
            assert detail in clean((args.records / ('fr' + file)).read_text())
        check_registry(args.records, args.registry.read_text(), args.players, args.values)
