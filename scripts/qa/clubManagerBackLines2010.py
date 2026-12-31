"""Check the 2010 edition against cached source data, without a live request.

Inputs:
  sheets/<club>.schedule     ESPN teams/<id>/schedule?season=2010 (events with id and date)
  sheets/<club><event>.rows  ESPN summary?event=<event> (rosters and keyEvents)
  sheets/<id>.dob            ESPN athlete profile (the athlete object)
  values                     player-scores v679 player_valuations.csv
  transfers/                 ewenme/transfers data/*.csv
Team paths use the site.api.espn.com/apis/site/v2/sports/soccer/<league> base.
Athletes use site.web.api.espn.com/apis/common/v3/sports/soccer/<league>/athletes/<id>.
"""
import argparse
import ast
import csv
import json
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

TEAMS = {
    'Cesena': ('ita.1', '3337'),
    'Blackpool': ('eng.1', '346'),
    'Levante': ('esp.1', '1538'),
    'Arles-Avignon': ('fra.1', '10373'),
    'Almería': ('esp.1', '6832'),
    'Osasuna': ('esp.1', '97'),
    'Zaragoza': ('esp.1', '91'),
    'Lazio': ('ita.1', '112'),
    'Brescia': ('ita.1', '108'),
    'Bari': ('ita.1', '106'),
    'St. Pauli': ('ger.1', '270'),
    'Lorient': ('fra.1', '273'),
    'Valenciennes': ('fra.1', '6732'),
    'Nancy': ('fra.1', '3267'),
    'Caen': ('fra.1', '2927'),
    'Nice': ('fra.1', '2502'),
    'Málaga': ('esp.1', '99'),
}

# Incoming/outgoing IDs not supported by both sides of the substitution.
# In the last four games the feed also marks one of the subs as starting.
# Use only unambiguous, unrelated player rows from these four sheets.
PARTIAL = {
    '295141': ('30451', '40908'),
    '295216': ('151895', '105056'),
    '301908': ('142318', '130569'),
    '301931': ('151411', '28609'),
}
DUPLICATES = {
    '304731': 1, '301925': 2, '302011': 1, '302077': 1, '304900': 1, '304710': 1,
    '304668': 1, '295208': 1, '294958': 1, '301903': 1, '302073': 1,
}


def normal(name):
    return ''.join(c for c in unicodedata.normalize('NFKD', name.lower()) if c.isalpha())


def sheet(data, event, team, selected):
    players = next(t for t in data['rosters'] if t['team']['id'] == team)['roster']
    starting = [p for p in players if p.get('active') and p.get('starter')]
    ids = {p['athlete']['id'] for p in starting}
    assert len(ids) == len(starting) == 11, event
    assert sum(p.get('position', {}).get('abbreviation') == 'G' for p in starting) == 1
    incoming = {(p['athlete']['id'], p['subbedInFor']['athlete']['id']) for p in players if p.get('subbedIn')}
    outgoing = {(p['subbedOutFor']['athlete']['id'], p['athlete']['id']) for p in players if p.get('subbedOut')}
    actions = sorted(data['keyEvents'], key=lambda e: e.get('clock', {}).get('value', 0))
    subs = [tuple(p['athlete']['id'] for p in e['participants']) for e in actions
            if e.get('type', {}).get('text') == 'Substitution' and e.get('team', {}).get('id') == team]
    # A duplicate for one side does not change its opponent's events.
    opponent_only = (event, team) in {('294958', '2927'), ('304731', '118')}
    assert len(subs) - len(set(subs)) == (0 if opponent_only else DUPLICATES.get(event, 0)), event
    if event in PARTIAL:
        assert incoming - outgoing == {PARTIAL[event]} and outgoing <= incoming
        assert set(subs) == incoming
        conflict = {player for pair in subs for player in pair}
        assert not conflict & selected
        assert any(p.get('subbedIn') for p in starting)
        return [p for p in starting if p['athlete']['id'] not in conflict]
    assert incoming == outgoing
    assert ids.isdisjoint(sub for sub, _ in incoming)
    # In the 3 October Levante match Xisco replaced Valdo. Both roster
    # directions give Stuani for Rubén Suárez. An extra event gives Xisco.
    extra = {('55225', '125095')} if (event, team) == ('301922', '1538') else set()
    assert set(subs) == incoming | extra and not extra & incoming, (event, team)
    active = {p['athlete']['id'] for p in players if p.get('active')}
    for sub, off in dict.fromkeys(subs):
        if (sub, off) in extra:
            continue
        assert sub in active and sub not in ids and off in ids, event
        ids.remove(off)
        ids.add(sub)
    return starting


def check(args):
    code = Path('src/data/clubManagerBackLines2010.ts').read_text()
    clubs = ast.literal_eval('{' + code.split('>> = {', 1)[1].split('};', 1)[0] + '}')
    assert clubs.keys() == TEAMS.keys()
    quotes = {}
    with args.values.open() as f:
        for row in csv.DictReader(f):
            if '2010-01-01' <= row['date'] <= '2010-09-01':
                key = int(row['player_id'])
                quotes[key] = max(quotes.get(key, ('', 0)), (row['date'][5:], int(row['market_value_in_eur'])))
    seen, events = set(), set()
    count, starts, costs = Counter(), Counter(), Counter()
    total = 0
    for club, rows in clubs.items():
        league, team = TEAMS[club]
        matches = json.loads((args.sheets / (club + '.schedule')).read_text())['events']
        assert len(matches) == len({m['id'] for m in matches}) == (34 if league == 'ger.1' else 38)
        selected = {str(r[0]) for r in rows}
        roles = defaultdict(Counter)
        for match in matches:
            event = match['id']
            assert '2010-08-01' <= match['date'][:10] <= '2011-05-31'
            data = json.loads((args.sheets / (club + event + '.rows')).read_text())
            players = sheet(data, event, team, selected)
            events.add(event)
            total += 1
            for p in players:
                roles[p['athlete']['id']][p.get('position', {}).get('abbreviation')] += 1
        for key, name, position, nation, age, price, n, *other in rows:
            assert key not in seen
            seen.add(key)
            profile = json.loads((args.sheets / (str(key) + '.dob')).read_text())
            assert normal(profile['displayName']) == normal({12145: 'Sergio', 140288: 'Rubén'}.get(key, name)), name
            day, month, year = map(int, profile['displayDOB'].split('/'))
            assert 2010 - year - int((day, month) != (1, 1)) == age, name
            # Valdo played for Cape Verde. The ESPN field lists Spain.
            # Jarošík and Bourillon have blank country fields.
            assert {14941: 'Cape Verde', 86435: 'Czech Republic', 84904: 'France'}.get(key, profile['citizenship']) == nation
            actual = roles[str(key)]
            if position == 'CB':
                found = sum(actual[k] for k in ('CB', 'CD', 'CD-L', 'CD-R'))
            elif position == 'GK':
                found = actual['G']
            else:
                found = sum(actual.values())
            assert found == n and n > 0, (club, name, found, n)
            for role in other[0] if other else []:
                # Lolo's midfield position comes from the Sevilla roster and transfer list.
                assert (role == 'CDM' and (actual['DM'] or name == 'Lolo')) or actual[role], (name, role)
            if isinstance(price, list):
                source_id, date, euros = price
                assert quotes[source_id] == (date, euros * 1000), name
                costs['dated'] += 1
            else:
                costs['estimate'] += 1
            count[position] += 1
            starts[position] += found
    assert set(PARTIAL) | set(DUPLICATES) | {'301922'} <= events
    print(total - len(PARTIAL), 'complete sheets and', len(PARTIAL), 'partial,', len(seen), 'players')
    print('Players', dict(count), 'starts', dict(starts), 'prices', dict(costs))

    moves = set()
    for league in ('primera-division', 'serie-a', 'ligue-1', 'premier-league'):
        with (args.transfers / (league + '.csv')).open() as f:
            for row in csv.DictReader(f):
                if row['transfer_period'] == 'Summer' and row['year'] in ('2010', '2011', '2012'):
                    moves.add(tuple(row[k] for k in ('year', 'club_name', 'player_name', 'transfer_movement',
                                                     'club_involved_name', 'fee')))
    for club, player, parent, year in [
        ('AC Cesena', 'Maximiliano Pellegrino', 'Atalanta BC', '2011'),
        ('Levante UD', 'Xavi Torres', 'Málaga CF', '2012'),
    ]:
        assert ('2010', club, player, 'in', parent, 'loan transfer') in moves
        assert (year, club, player, 'out', parent, 'End of loanJun 30, ' + year) in moves
    for club, player, direction, other in [
        ('Liverpool FC', 'Diego Cavalieri', 'out', 'Cesena'),
        ('AC Cesena', 'Diego Cavalieri', 'in', 'Liverpool'),
        ('Blackpool FC', 'Hameur Bouazza', 'out', 'AC Arles'),
        ('Athlétic Club Arlésien', 'Hameur Bouazza', 'in', 'Blackpool'),
        ('Levante UD', 'Pau Cendrós', 'out', 'RCD Mallorca B'),
        ('RCD Mallorca', 'Pau Cendrós', 'in', 'RCD Mallorca B'),
        ('Málaga CF', 'Gustavo Munúa', 'out', 'Levante'),
        ('Levante UD', 'Gustavo Munúa', 'in', 'Málaga CF'),
        ('Málaga CF', 'Rubén Martínez', 'in', 'FC Cartagena'),
        ('RCD Espanyol Barcelona', 'Valdo', 'in', 'Málaga CF'),
        ('Levante UD', 'Valdo', 'in', 'Espanyol'),
        ('Sevilla FC', 'Lolo', 'out', 'CA Osasuna'),
        ('CA Osasuna', 'Lolo', 'in', 'Sevilla FC'),
        ('Real Zaragoza', 'Roberto', 'out', 'Atlético Madrid'),
        ('Atlético de Madrid', 'Roberto', 'out', 'Benfica'),
        ('Real Zaragoza', 'Juan Pablo Carrizo', 'out', 'Lazio'),
        ('SS Lazio', 'Juan Pablo Carrizo', 'out', 'River Plate'),
        ('Real Zaragoza', 'Leo Franco', 'in', 'Galatasaray'),
        ('Real Zaragoza', 'Toni Doblas', 'in', 'SD Huesca'),
        ('Levante UD', 'Nano', 'in', 'Real Betis'),
        ('AC Cesena', 'Yohan Benalouane', 'in', 'Saint-Étienne'),
        ('Brescia Calcio', 'Jonathan Zebina', 'in', 'Juventus'),
        ('Blackpool FC', 'Richard Kingson', 'in', 'Wigan'),
        ('Athlétic Club Arlésien', 'Francisco Pavón', 'in', 'Real Zaragoza'),
    ]:
        assert any(m[:5] == ('2010', club, player, direction, other) for m in moves), (club, player)
    print('Both loan periods and the summer registrations passed.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for param in ('sheets', 'values', 'transfers'):
        parser.add_argument(param, type=Path)
    check(parser.parse_args())
