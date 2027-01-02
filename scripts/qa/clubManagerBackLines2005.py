"""Check the September 2005 squad update against a local source cache.

--sheets/<club>.schedule contains events with id and date from
site.api.espn.com/apis/site/v2/sports/soccer/<league>/teams/<id>/schedule?season=2005
--sheets/<club><event>.rows contains rosters and keyEvents from summary?event=<event>.
--sheets/<id>.dob contains the athlete object from
site.web.api.espn.com/apis/common/v3/sports/soccer/<league>/athletes/<id>.
--hercules holds 2010 Hércules match sheets as Hercules<event>.json with
starters as [id, name, position]. The later sheets only corroborate Paz's role.
--players and --values are player-scores v679 players.csv and player_valuations.csv.
--transfers contains the five ewenme/transfers league CSVs.
"""
import argparse
import ast
import csv
import json
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

TEAMS = {
    'Cádiz': ('esp.1', '3842'),
    'Ascoli': ('ita.1', '3346'),
    'Treviso': ('ita.1', '5286'),
    'Nancy': ('fra.1', '3267'),
    'Troyes': ('fra.1', '170'),
    'Alavés': ('esp.1', '96'),
    'Celta Vigo': ('esp.1', '85'),
    'Zaragoza': ('esp.1', '91'),
    'Chievo Verona': ('ita.1', '238'),
    'Empoli': ('ita.1', '2574'),
    'Parma': ('ita.1', '115'),
    'Le Mans': ('fra.1', '2697'),
    'Getafe': ('esp.1', '2922'),
    'Málaga': ('esp.1', '99'),
    'Racing Santander': ('esp.1', '87'),
    'Lazio': ('ita.1', '112'),
    'Lecce': ('ita.1', '113'),
    'Reggina': ('ita.1', '117'),
    'Sampdoria': ('ita.1', '2734'),
    'Köln': ('ger.1', '122'),
    'Nürnberg': ('ger.1', '269'),
    'AC Ajaccio': ('fra.1', '2503'),
}
PROFILE_NAMES = {
    68379: 'Armando Riveiro de Aguilar Malda', 68383: 'Abraham Paz Cruz',
    31672: 'Pape Malickou Diakhate', 12432: 'Galvez Gaspar', 12154: 'Pinto',
    11818: 'Cesar Sanchez Dominguez', 28514: 'Conde Luis Garcia',
    12116: 'Duran Fernando Sanz', 24115: 'Jose Moraton Taeno', 68567: 'Samu',
    24227: 'Sanchez Emilson Cribari', 24258: 'Javier Horacio Pinola',
}


def normal(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if c.isalpha())


def role(p):
    return p.get('position', {}).get('abbreviation')


def eleven(data, team):
    roster = next(t['roster'] for t in data['rosters'] if t['team']['id'] == team)
    starters = [p for p in roster if p.get('active') and p.get('starter')]
    if any(not p.get('athlete', {}).get('id') for p in roster if p.get('active')):
        return 'incomplete', []
    ids = {p['athlete']['id'] for p in starters}
    if len(starters) != 11 or len(ids) != 11 or sum(role(p) == 'G' for p in starters) != 1:
        return 'incomplete', []
    if any(not p.get('athlete', {}).get('id') for p in roster if p.get('subbedIn') or p.get('subbedOut')):
        return 'incomplete', []
    on = {(p['athlete']['id'], p.get('subbedInFor', {}).get('athlete', {}).get('id')) for p in roster if p.get('subbedIn')}
    off = {(p.get('subbedOutFor', {}).get('athlete', {}).get('id'), p['athlete']['id']) for p in roster if p.get('subbedOut')}
    subs = [tuple(p.get('athlete', {}).get('id') for p in e['participants'])
            for e in sorted(data['keyEvents'], key=lambda e: e.get('clock', {}).get('value', 0))
            if e.get('type', {}).get('text') == 'Substitution' and e.get('team', {}).get('id') == team]
    if not on == off == set(subs) or len(subs) != len(on) or not ids.isdisjoint(p for p, _ in on):
        return 'conflict', []
    active = {p['athlete']['id'] for p in roster if p.get('active')}
    for sub, replaced in subs:
        if sub not in active or sub in ids or replaced not in ids:
            return 'conflict', []
        ids.remove(replaced)
        ids.add(sub)
    return 'accepted', starters


def check_moves(moves):
    def check(name, year, source, target, fee, direction='in', period='Summer'):
        club, other = (target, source) if direction == 'in' else (source, target)
        assert any(normal(r['club_name']) == normal(club) and normal(r['club_involved_name']) == normal(other)
                   and r['transfer_movement'] == direction and r['transfer_period'] == period
                   and r['year'] == str(year) and r['fee'].startswith(fee)
                   for r in moves[normal(name)]), (name, year, source, target)

    for name, club, other, year in [
        ('Cribari', 'SS Lazio', 'Udinese', 2006),
        ('Matías Lequi', 'Celta de Vigo', 'Lazio', 2006),
        ('Juan Calatayud', 'Getafe CF', 'Málaga CF', 2006),
        ('Javier Pinola', '1.FC Nuremberg', 'Atlético Madrid', 2007),
        ('Ronan Le Crom', 'ESTAC Troyes', 'Guingamp', 2006),
        ('Florian Boucansaud', 'ESTAC Troyes', 'OGC Nice', 2006),
    ]:
        check(name, 2005, other, club, 'loan transfer' if name not in {'Javier Pinola', 'Florian Boucansaud'} else 'Loan fee:')
        check(name, year, club, other, 'End of loanJun 30, ' + str(year), 'out')

    check('Cribari', 2005, 'Udinese Calcio', 'Lazio', 'loan transfer', 'out')
    check('Matías Lequi', 2005, 'SS Lazio', 'Celta de Vigo', 'loan transfer', 'out')
    check('Juan Calatayud', 2005, 'Málaga CF', 'Getafe', 'loan transfer', 'out')
    check('Javier Pinola', 2005, 'Atlético de Madrid', '1.FC Nuremberg', 'Loan fee:', 'out')
    check('Javier Pinola', 2007, '1.FC Nuremberg', 'Atlético de Madrid', 'End of loanJun 30')
    check('Florian Boucansaud', 2005, 'OGC Nice', 'Troyes', 'Loan fee:', 'out')
    check('Mauricio Pellegrino', 2005, 'Liverpool', 'Deportivo Alavés', 'free transfer')
    check('Mauricio Pellegrino', 2005, 'Liverpool FC', 'Alavés', 'free transfer', 'out')
    check('César Sánchez', 2005, 'Real Madrid', 'Real Zaragoza', 'free transfer')
    check('César Sánchez', 2005, 'Real Madrid', 'Real Zaragoza', 'free transfer', 'out')
    check('Esteban', 2005, 'Sevilla FC', 'Celta de Vigo', '€500')
    check('Esteban', 2005, 'Sevilla FC', 'Celta de Vigo', '€500', 'out')
    check('Aleksandr Mostovoy', 2005, 'Deportivo Alavés', 'Retired', '-', 'out')
    check('Javier Sanchez Broto', 2005, 'Getafe CF', 'Hércules CF', 'free transfer', 'out')
    check('Argel Fuchs', 2004, 'Racing Santander', 'Cruzeiro', 'free transfer', 'out', 'Winter')
    check('Samuel San José', 2005, 'Racing B', 'Racing Santander', '-')
    check('Massimo Paci', 2005, 'Lecce', 'Ascoli Calcio 1898', '?')
    check('Massimo Paci', 2005, 'US Lecce', 'Ascoli', '?', 'out')


def check(args):
    code = Path('src/data/clubManagerBackLines2005.ts').read_text()
    clubs = ast.literal_eval('{' + code.split('>> = {', 1)[1].split('};', 1)[0] + '}')
    assert clubs.keys() == TEAMS.keys()
    moves = defaultdict(list)
    for path in args.transfers.glob('*.csv'):
        with path.open() as src:
            for row in csv.DictReader(src):
                moves[normal(row['player_name'])].append(row)
    check_moves(moves)
    # Age 23 in the winter window of 2007/08, 24 in June 2008.
    samu = moves[normal('Samuel San José')]
    assert {('2007', 'Winter', '23'), ('2008', 'Summer', '24')} <= {
        (m['year'], m['transfer_period'], m['age']) for m in samu if m['club_name'] == 'Racing Santander'}
    with args.players.open() as f:
        players = {int(r['player_id']): r for r in csv.DictReader(f)}
    values = {}
    with args.values.open() as src:
        for r in csv.DictReader(src):
            if '2005-01-01' <= r['date'] <= '2005-09-01':
                key = int(r['player_id'])
                values[key] = max(values.get(key, ('', 0)), (r['date'][5:], int(r['market_value_in_eur'])))
    paz = Counter(p for f in args.hercules.glob('Hercules*.json')
                  for i, n, p in json.loads(f.read_text())['starters']
                  if i == '68383' and n == 'Abraham Paz Cruz')
    assert paz == {'CD-R': 28, 'CD': 1}
    seen = set()
    counts, costs, starts, sheets = Counter(), Counter(), Counter(), Counter()
    for club, rows in clubs.items():
        league, team = TEAMS[club]
        schedule = json.loads((args.sheets / (club + '.schedule')).read_text())['events']
        assert len(schedule) == len({m['id'] for m in schedule}) == (34 if league == 'ger.1' else 38)
        played = defaultdict(Counter)
        for event in schedule:
            assert '2005-07-01' <= event['date'][:10] <= '2006-05-31'
            path = args.sheets / (club + event['id'] + '.rows')
            status, starters = eleven(json.loads(path.read_text()), team)
            sheets[status] += 1
            for p in starters:
                played[int(p['athlete']['id'])][role(p)] += 1
        for key, name, position, nation, age, price, appearances in rows:
            assert key not in seen and appearances > 0
            seen.add(key)
            assert sum(played[key].values()) == appearances, (club, name, played[key])
            if key == 29204:
                assert played[key] == {'M': 22, 'D': 1}
            else:
                assert set(played[key]) == ({'G'} if position == 'GK' else {'D'}), name
            label = 'Luis García' if key == 28514 else name
            if key != 68383:
                expected = 'Goalkeeper' if position == 'GK' else 'Centre-Back'
                assert any(r['position'] == expected for r in moves[normal(label)]), name
            profile = json.loads((args.sheets / (str(key) + '.dob')).read_text())
            assert normal(profile['displayName']) == normal(PROFILE_NAMES.get(key, name)), name
            if key == 68567:
                assert age == 20 and nation == 'Spain' and not profile['displayDOB']
            else:
                d, m, y = map(int, profile['displayDOB'].split('/'))
                assert age == 2005 - y - int((d, m) != (1, 1)), name
                if key in {33169, 43510}:
                    record = players[{33169: 17179, 43510: 17025}[key]]
                    assert normal(record['name']) == normal(name)
                    assert record['country_of_citizenship'] == nation
                    assert record['date_of_birth'].startswith(f'{y}-{m:02d}-{d:02d}')
                else:
                    assert profile['citizenship'] == ('Czechia' if key == 10741 else nation), name
            if isinstance(price, list):
                pid, day, value = price
                assert normal(players[pid]['name']) == normal(name)
                assert players[pid]['date_of_birth'].startswith(f'{y}-{m:02d}-{d:02d}')
                assert values[pid] == (day, value * 1000)
                costs['dated'] += 1
            elif isinstance(price, str):
                costs['preserved'] += 1
            else:
                costs['estimated'] += 1
            counts[position] += 1
            starts[position] += appearances
    print('Team sheets', dict(sheets))
    print('Players', len(seen), dict(counts), 'starts', dict(starts), 'values', dict(costs))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('sheets', 'hercules', 'players', 'values', 'transfers'):
        parser.add_argument('--' + arg, required=True, type=Path)
    check(parser.parse_args())
