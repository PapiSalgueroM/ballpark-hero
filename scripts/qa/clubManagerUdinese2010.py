"""Check Udinese and Chievo at the September cutoff.

Use the match files from clubManagerSerieASheets2010.py, ewenme/transfers
serie-a.csv and primera-division.csv (include 2009 to 2011), and the
uncompressed player-scores v679 players.csv and player_valuations.csv.
Append a directory like clubManagerSpain2010.py for Málaga (23, esp.1 team
99, prefix Malaga). Use the Spanish league index and team page as plain HTML.
Pass premier-league.csv for 2010 and 2011 as the last argument.
"""
import ast
import csv
import json
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import median

from clubManagerBackLines2010 import normal
from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets
from clubManagerSerieASheets2010 import check, CLUBS
from clubManagerRacing2005 import side
from clubManagerSerieA2010 import check_estimates

REGISTRY = Path(__file__).resolve().parents[2] / 'src/data/clubManagerUdinese2010.ts'
POSITIONS = {'G': 'GK', 'CD-L': 'CB', 'CD-R': 'CB', 'CD': 'CB', 'RCM': 'CM', 'CM-L': 'CM',
             'CM-R': 'CM', 'AM': 'CAM', 'DM': 'CDM', 'RCF': 'CAM', 'AM-L': 'LW', 'AM-R': 'RW',
             'LF': 'LW', 'RF': 'RW', 'F': 'ST', 'CF-L': 'ST', 'CF-R': 'ST'}
# Reserve and winter signings are not promoted early. Candreva played for
# Parma. Chievo had no first-team appearance or dated senior transfer for Pinares.
EXCLUDED = {'Udinese': {97286, 97695, 97680}, 'ChievoVerona': {97682, 97698, 97215, 94293}}
PARENTS = {
    'Gelson Fernandes': 'Saint-Étienne', 'Kévin Constant': 'LB Châteauroux',
    'Marco Silvestri': 'Modena', 'Roberto Guana': 'US Palermo', 'Mariano Bogliacino': 'SSC Napoli',
}


def moves(italy, spain, england):
    deals = {}
    for path in [italy, spain, england]:
        with path.open() as stream:
            for r in csv.DictReader(stream):
                if r['year'] not in {'2009', '2010', '2011'}:
                    continue
                key = (r['club_name'], r['player_name'], r['year'], r['transfer_period'], r['transfer_movement'])
                deals.setdefault(key, []).append((r['club_involved_name'], r['fee']))

    def find(club, name, peer, way='in', period='Summer', year='2010'):
        rows = deals[club, name, year, period, way]
        matches = [fee for other, fee in rows if other == peer]
        assert len(matches) == 1, (club, name, peer, way, period, year)
        return matches[0]

    for name in ('Deco', 'Juliano Belletti'):
        assert find('Chelsea FC', name, 'Fluminense', 'out') == 'free transfer'
    assert find('Chelsea FC', 'Ricardo Carvalho', 'Real Madrid', 'out') == '€8.00m'
    assert find('Chelsea FC', 'Yossi Benayoun', 'Liverpool') == '€7.00m'
    assert find('Liverpool FC', 'Yossi Benayoun', 'Chelsea', 'out') == '€7.00m'
    assert find('Chelsea FC', 'Ramires', 'Benfica') == '€22.00m'
    assert find('Tottenham Hotspur', 'William Gallas', 'Arsenal') == 'free transfer'
    assert find('Arsenal FC', 'William Gallas', 'Spurs', 'out') == 'free transfer'
    assert find('Chelsea FC', 'Nemanja Matić', 'Vitesse', 'out') == 'loan transfer'
    assert find('Chelsea FC', 'Nemanja Matić', 'Vitesse', year='2011') == 'End of loanJun 30, 2011'
    print('London clubs, six permanent transfers and the Vitesse loan')

    u, c = 'Udinese Calcio', 'Chievo Verona'
    assert find('Málaga CF', 'Fernando Forestieri', 'Genoa', 'out') == 'End of loanJun 30, 2010'
    assert find(u, 'Fernando Forestieri', 'Genoa')
    assert find(c, 'Giampiero Pinzi', u, 'out') == 'End of loanJun 30, 2010'
    # Sardo's initial loan expired but the summer purchase kept him at Chievo.
    assert find(c, 'Gennaro Sardo', 'Catania', 'out') == 'End of loanJun 30, 2010'
    assert find(c, 'Gennaro Sardo', 'Catania') == '€500Th.'
    assert find('Catania SSD', 'Gennaro Sardo', c, 'out') == '€500Th.'
    for club, name, src in [(u, 'Steve Beleck', 'Panthrakikos'), (u, 'Medhi Benatia', 'Clermont Foot'),
                            (u, 'Almen Abdi', 'Le Mans FC'), (c, 'Rincón', 'Inter'),
                            (c, 'Ledian Memushaj', 'Paganese'), (c, 'Marco Andreolli', 'AS Roma')]:
        assert find(club, name, src)
    for name, parent in PARENTS.items():
        assert find(c, name, parent).lower().startswith('loan')
        assert find(c, name, parent, 'out', year='2011') == 'End of loanJun 30, 2011'
    for name, club in [('Marco Motta', 'Juventus FC'), ('Simone Pepe', 'Juventus FC'),
                       ('Antonio Candreva', 'Parma FC'), ('Jaime Romero', 'AS Bari')]:
        assert find(club, name, u).lower().startswith('loan')
        if name != 'Jaime Romero':
            assert find(club, name, u, 'out', year='2011') == 'End of loanJun 30, 2011'
        else:
            # No day recorded for this return. Use the game season boundary.
            assert find('Granada CF', name, u, year='2011').lower().startswith('loan')
    assert find(u, 'Joel Ekstrand', 'Helsingborg', period='Winter')
    for name, src in [('Fernando Uribe', 'Once Caldas'), ('Nico Pulzetti', 'AS Livorno'),
                      ('Milos Dimitrijevic', 'Rad')]:
        assert find(c, name, src, period='Winter')
    assert find(u, 'Cristian Battocchio', 'Udinese U19', year='2011')
    for club, name, winter in [(u, 'Piermario Morosini', 'Vicenza'), (u, 'Fernando Forestieri', 'Empoli'),
                               (c, 'Mirco Gasparetto', 'Cremonese'), (c, 'Diego Farias', 'Foggia'),
                               (c, 'Domenico Girardi', 'Taranto')]:
        assert find(club, name, winter, 'out', 'Winter').startswith('loan')


def registration(d, name, label, quotes):
    _, roles = check(d, name, Counter())
    shirts, totals = recorded_players(d, name, CLUBS[name][0], '2010-11')
    matches = recorded_sheets(d, name, shirts, '2010-11')
    table = re.search('const ' + label + r': Row\[\] = (\[.*?\n\])', REGISTRY.read_text(), re.S)[1]
    rows = ast.literal_eval(table.replace(', null', ', None'))
    assert {r[0] for r in rows} == shirts.keys() - EXCLUDED[name]
    assert len(set(r[1] for r in rows)) == len(rows)
    estimates, loans = {}, {}
    for key, shirt, player, position, nation, age, price, *more in rows:
        assert shirts[key] == shirt
        s = plain(read_gzip(d / f'j{key}.html.gz'))
        dob = datetime.strptime(re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', s)[1], '%d/%m/%Y').date()
        assert age == 2009 - dob.year
        title = normal(s.split(' - ')[0])
        identity = {97617: ('Medhi Benatia', 'Mehdi Benatia'), 97389: ('Nicolas Frey', 'Nicholas Frey')}
        if key in identity:
            assert player == identity[key][0]
        display = identity[key][1] if key in identity else player
        assert all(normal(part) in title for part in display.split()), (player, title)
        other = sorted({POSITIONS.get(p, p) for p in roles[key]} - {position})
        assert (more[0] if more else []) == other, key
        if len(more) == 2:
            loans[player] = more[1]
        if isinstance(price, list):
            assert price[0] not in quotes
            quotes[price[0]] = player, str(dob), nation, price[1]
        elif price is not None:
            estimates[key] = position, age, price
    assert loans == ({n: s.replace('SSC ', '').replace('US ', '').replace('LB ', '')
                      for n, s in PARENTS.items()} if name == 'ChievoVerona' else {})
    check_estimates(estimates, name.replace('ChievoVerona', 'Chievo Verona'))
    fall = {key for day, (_, group) in matches.items() if day < '2011' for key in group}
    if name == 'Udinese':
        assert fall - {r[0] for r in rows} == {97286}  # Parma loan after opening day
    else:
        assert not fall & EXCLUDED[name]
    print(name, len(rows), 'registered,', len(estimates), 'senior estimates,', len(loans), 'incoming loans')


def forwards(d, spain, quotes):
    # Check both purchases against the move list, shirt, player profile
    # and every match before admitting additional positions.
    with spain.open() as stream:
        deals = {r['player_name']: r['club_involved_name'] for r in csv.DictReader(stream)
                 if r['club_name'] == 'Málaga CF' and r['year'] == '2010'
                 and r['transfer_movement'] == 'in' and r['transfer_period'] == 'Summer'}
    assert deals['Salomón Rondón'] == 'UD Las Palmas'
    assert deals['Sebastián Fernández'] == 'Banfield'
    table = re.search(r'const malagaForwards10: Row\[\] = (\[.*?\n\])', REGISTRY.read_text(), re.S)[1]
    players = ast.literal_eval(table)
    ids = {8611: '145464', 9374: '127570'}
    assert {r[0] for r in players} == ids.keys()
    shirts = {}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', (d / 't2010-1123.html').read_text(), re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if link:
            shirts[int(link[1])] = int(plain(row.split('</td>')[0]) or 0)
    games = {}
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', (d / 't2010-11.html').read_text(), re.S):
        if 'Málaga' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        match = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        raw = read_gzip(d / f'p{match}.html.gz')
        away = not label[11:].startswith('Málaga ')
        first, bench = raw.split('<h2>Suplentes</h2>')
        games[day] = {**side(first, away, shirts, True),
                      **side(bench.split('<h2>Entrenadores</h2>')[0], away, shirts, False)}
    events = json.loads((d / 'Malaga.schedule').read_text())['events']
    assert len(events) == len(games) == 38 and {e['date'][:10] for e in events} == games.keys()
    starts = {k: Counter() for k in ids}
    for e in events:
        data = json.loads((d / ('Malaga' + e['id'] + '.rows')).read_text())
        roster = next(r['roster'] for r in data['rosters'] if r['team']['id'] == '99')
        for key, code in ids.items():
            expected = games[e['date'][:10]].get(key)
            used = [p for p in roster if p.get('active') and p['athlete']['id'] == code
                    and (p.get('starter') or p.get('subbedIn'))]
            assert len(used) == int(expected in ('S', 'U'))
            if used:
                assert int(used[0]['jersey']) == shirts[key]
                assert bool(used[0].get('starter')) == (expected == 'S')
                if expected == 'S':
                    starts[key][used[0]['position']['abbreviation']] += 1
    for k, shirt, name, pos, nation, age, quote, other in players:
        assert shirts[k] == shirt
        profile = plain(read_gzip(d / f'j{k}.html.gz'))
        dob = datetime.strptime(re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', profile)[1], '%d/%m/%Y').date()
        assert age == 2009 - dob.year and all(normal(n) in normal(profile.split(' - ')[0]) for n in name.split())
        assert sorted({POSITIONS.get(p, p) for p in starts[k]} - {pos}) == other
        assert sum(starts[k].values()) == (21 if k == 8611 else 28)
        quotes[quote[0]] = name, str(dob), nation, quote[1]
    print('Málaga, both forwards, 49 starts')


def prices(players, values, quotes):
    ramires = re.search(r"const usd = usdOfEur\((\d+)\);\n  const ramires", REGISTRY.read_text())
    assert int(ramires[1]) == 14000000
    quotes[54170] = ('Ramires', '1987-03-24', 'Brazil', int(ramires[1]))
    peers = set()
    youth = quotes.pop(0)
    assert youth[0] == 'Steve Beleck'
    with players.open() as stream:
        for p in csv.DictReader(stream):
            k, day = int(p['player_id']), p['date_of_birth'][:10]
            if k in quotes:
                assert (p['name'], day, p['country_of_citizenship']) == quotes[k][:3]
            if (p['country_of_citizenship'] == 'Italy' and p['position'] == 'Attack'
                    and '1990-01-01' < day <= '1994-01-01'):
                peers.add(k)
    latest = {}
    with values.open() as stream:
        for r in csv.DictReader(stream):
            k, day = int(r['player_id']), r['date'][:10]
            if (k in quotes or k in peers and day >= '2009-09-01') and day < '2010-09-01':
                latest[k] = max(latest.get(k, ('', 0)), (day, int(r['market_value_in_eur'])))
    sample = [fee for k, (_, fee) in latest.items() if k in peers]
    assert len(sample) == 35 and median(sample) == youth[3]
    assert latest[54170][0] == '2010-08-13'
    for k, quote in quotes.items():
        assert latest[k][1] == quote[3]
    print(len(quotes), 'quoted new prices, youth estimate from', len(sample), 'forwards')


if __name__ == '__main__':
    directory, italy, spain, players, values, malaga, england = map(Path, sys.argv[1:])
    moves(italy, spain, england)
    quotes = {}
    for name, label in [('Udinese', 'udinese'), ('ChievoVerona', 'chievo')]:
        registration(directory, name, label, quotes)
    forwards(malaga, spain, quotes)
    prices(players, values, quotes)
