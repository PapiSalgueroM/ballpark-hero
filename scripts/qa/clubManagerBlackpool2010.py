"""Blackpool and Sunderland checks for September 2010.
For Sunderland, pass the records directory and --sunderland. Use the same
inputs with team 366, Sunderland prefix, all 51 player profiles and 6628.dob.
For price and squad checks add players.csv and player_valuations.csv after
--sunderland. Include 11v11 profile232260 and profile22690, plus ESPN 8112.dob.
See clubManagerWestHam2005.py. Use 2010/11, eng.1 team 346, Blackpool prefix
and match<ID> for both cups and league games. Pass the cache directory
as the first argument. Save the league scores as E0.csv and the transfers
as premier-league.csv and Varney's profile as profile20218.
For the full roster pass players.csv and player_valuations.csv as the next
two arguments. Include profile<ID> for each 11v11 player and the ESPN
<id>.dob files from clubManagerBackLines2010.py for Halstead and Southern.
"""
import ast
import csv
from collections import defaultdict
import json
import re
import sys
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2010 import sheet
from clubManagerSerieA2010 import check_estimates
from clubManagerWestHam2005 import clean, name, match

records = Path(sys.argv[1])
sunderland = sys.argv[2:3] == ['--sunderland']
club, team_id = ('Sunderland', '366') if sunderland else ('Blackpool', '346')
team = {}
for row in re.findall('<tr>(.*?)</tr>', (records / 'squad').read_text(), re.S):
    link = re.search('href="/players/[^"]+-(\\d+)/"', row)
    if link:
        shirt, _, player, starts, subs, *_ = re.findall('<td[^>]*>(.*?)</td>', row, re.S)
        player = name(player)
        assert player not in team
        team[player] = (link[1], clean(shirt), int(clean(starts) or 0), int(clean(subs) or 0))
assert len(team) == len({v[0] for v in team.values()}) == (51 if sunderland else 45)
results = {}
with (records / 'E0.csv').open(encoding='latin-1') as stream:
    for row in csv.DictReader(stream):
        if club in (row['HomeTeam'], row['AwayTeam']):
            day = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat()
            results[day] = (row['HomeTeam'] == club, row['FTHG'] + '-' + row['FTAG'])
assert len(results) == 38
games = {}
for row in re.findall('<tr>(.*?)</tr>', (records / 'sheets').read_text(), re.S):
    link = re.search('href="/matches/[^"]+-(\\d+)/"', row)
    if link:
        when, pairing, _, score, competition = map(clean, re.findall('<td[^>]*>(.*?)</td>', row, re.S))
        day = datetime.strptime(when, '%d %b %Y').date().isoformat()
        home = pairing.startswith(club + ' v ')
        if competition == 'Premier League':
            assert results[day] == (home, score), (day, home, score)
        assert day not in games
        assert (day in results) == (competition == 'Premier League')
        raw = (records / ('match' + link[1])).read_text()
        games[day] = match(day, (raw, competition, home, pairing), team)
assert len(games) == (41 if sunderland else 40)
for player, (_, shirt, starts, subs) in team.items():
    a, b = [sum(player in g[i] for g in games.values()) for i in (0, 1)]
    assert (a, b) == (starts, subs), player
assert sum(len(g[1]) for g in games.values()) == (108 if sunderland else 112)
events = json.loads((records / (club + '.schedule')).read_text())['events']
assert len(events) == 38 and {e['date'][:10] for e in events} == set(results)
aliases = {'David Carney': 'Dave Carney', 'Dekel Keinan': 'Dekil Keinan', 'Rob Edwards': 'Rob Owen Edwards'}
if sunderland:
    aliases = {'Boudewijn Zenden': 'Bolo Zenden', 'Stéphane Sessegnon': 'Stéphane Sessègnon'}
roles = defaultdict(set)
opening = set()
shirt37 = []
for e in events:
    i = e['id']
    day = e['date'][:10]
    data = json.loads((records / (f'{club}{i}.rows')).read_text())
    first = sheet(data, i, team_id, set())
    rows = next(r['roster'] for r in data['rosters'] if r['team']['id'] == team_id)
    used = [r for r in rows if r.get('subbedIn')]
    if sunderland:
        shirt37.extend((day, r['athlete']['id'], r['athlete']['displayName']) for r in rows
                       if r.get('active') and str(r.get('jersey')) == '37')
    shape = next(r['formation'] for r in data['rosters'] if r['team']['id'] == team_id)
    for p in first:
        pos = p['position']['abbreviation']
        if shape == '4-3-3':
            pos = {'LF': 'LW', 'RF': 'RW'}.get(pos, pos)
        roles[p['athlete']['displayName']].add(pos)
    if day < '2011':
        opening.update(p['athlete']['displayName'] for p in rows if p.get('active'))
    for selected, names in zip((first, used), games[day]):
        players = [r['athlete']['displayName'] for r in selected]
        assert len(players) == len(names) and {aliases.get(p, p) for p in players} == names, day
with (records / 'premier-league.csv').open() as stream:
    rows = [r for r in csv.DictReader(stream) if r['club_name'] == club + (' AFC' if sunderland else ' FC') and r['year'] == '2010']
print('38 league scores,', len(games), 'lineups and', sum(len(g[1]) for g in games.values()), 'subs used.')
if sunderland:
    def spells(player):
        raw = (records / ('profile' + team[player][0])).read_text()
        return {clean(r) for r in re.findall('<tr[^>]*>(.*?)</tr>', raw, re.S)}

    assert len(opening) == 29
    # The historical club roster and the current ESPN feed use different
    # surnames for shirt 37. Both benches, the birth date and zero caps agree.
    assert sorted(shirt37) == [(day, '6628', 'Adam Tull') for day in ('2010-12-26', '2011-02-01')]
    assert team['Adam Reed'] == ('230565', '37', 0, 0)
    assert 'Adam Tull' in opening and 'Adam Reed' not in opening
    assert 'Date of birth</b></td><td>08 May 1991' in (records / 'profile230565').read_text()
    athlete = json.loads((records / '6628.dob').read_text())
    assert athlete['displayName'] == 'Adam Tull'
    assert datetime.strptime(athlete['displayDOB'], '%d/%m/%Y') == datetime(1991, 5, 8)
    assert {aliases.get(n, n) if n != 'Adam Tull' else 'Adam Reed' for n in opening} <= set(team)
    print('Shirt 37 matches Adam Reed on the club roster and Adam Tull on two ESPN benches.')
    assert {'RM', 'AM-R', 'AM', 'CM-L', 'CM-R'} <= roles['Jordan Henderson']
    assert 'Sunderland 01 Feb 2008 31 Aug 2010' in spells('Martyn Waghorn')
    assert 'Sheffield United 21 Jul 2010 16 Apr 2011 L' in spells('Nyron Nosworthy')
    assert 'Leeds United 23 Sep 2010 31 Dec 2010 L' in spells('George McCartney')
    outgoing = {(r['player_name'], r['club_involved_name'], r['fee']) for r in rows
                if r['transfer_movement'] == 'out' and r['transfer_period'] == 'Summer'}
    assert {('Kenwyne Jones', 'Stoke City', '€9.70m'), ('Lorik Cana', 'Galatasaray', '€4.50m'),
            ('Márton Fülöp', 'Ipswich', '€425Th.'), ('Nyron Nosworthy', 'Sheff Utd', 'loan transfer'),
            ('Nedum Onuoha', 'Man City', 'End of loanMay 1, 2011')} <= outgoing
    assert all('Nedum Onuoha' in games['2011-05-' + day][0] for day in ['07', '14', '22'])
    for player, start in [('Nedum Onuoha', '11 Aug'), ('Danny Welbeck', '12 Aug'),
                          ('John Mensah', '06 Aug'), ('Ahmed Elmohamady', '02 Jul')]:
        assert player in opening and f'Sunderland {start} 2010 31 May 2011 L' in spells(player)
    print('Onuoha played three times after the ledger date. All four incoming loans end on 31 May.')
    if len(sys.argv) > 3:
        from clubManagerSunderland2010 import check
        check(records, team, roles, opening, *sys.argv[3:])
    sys.exit(0)

assert {(r['transfer_movement'], r['fee']) for r in rows
        if r['player_name'] == 'Luke Varney' and r['club_involved_name'] == 'Derby'} == {
    ('in', 'loan transfer'), ('out', 'End of loanMay 1, 2011'),
}
# Both match feeds place Varney on the pitch beyond the ledger date.
assert 'Luke Varney' in games['2011-05-22'][1]
raw = (records / 'profile20218').read_text()
assert team['Luke Varney'][0] == '20218'
assert 'Blackpool 27 Aug 2010 31 May 2011 L' in map(clean, re.findall('<tr[^>]*>(.*?)</tr>', raw, re.S))
print('Varney played on 22 May. Profile ends on 31 May.')

if len(sys.argv) == 2:
    sys.exit(0)

# The league squads plus Cup players Coid and Husband, injured Clarke and
# summer signing Martin. Leave the academy and winter arrivals out.
assert len(opening) == 26
opening.update(['Billy Clarke', 'Malaury Martin', 'Danny Coid', 'Stephen Husband'])
assert all(team[n][2] for n in ('Danny Coid', 'Stephen Husband'))
aliases['Malaury Martin'] = 'Maulaury Martin'
source = Path('src/data/clubManagerBlackpool2010.ts').read_text()
block = source.split('blackpool10: Row[] = ')[1].split('];')[0]
players = ast.literal_eval(block.replace('null', 'None') + ']')
assert len(players) == len({p[1] for p in players}) == 30
assert {p[2] for p in players} == opening
positions = {'G': 'GK', 'CD-R': 'CB', 'CD-L': 'CB', 'RCM': 'CM', 'CM-L': 'CM', 'CM-R': 'CM',
             'AM-L': 'LW', 'AM-R': 'RW', 'F': 'ST', 'RCF': 'ST', 'CF-L': 'ST', 'CF-R': 'ST', 'LF': 'ST', 'RF': 'ST'}
# Additional roles from original cards, profiles and the quoted position.
extras = {2: 'RB', 7: 'CF', 8: 'CDM', 11: 'CDM', 12: 'RW', 13: 'GK', 14: 'CAM',
          17: 'CB', 18: 'LW', 27: 'LM', 30: 'CM'}
prices, estimates = {}, {}
for key, shirt, player, primary, nation, age, price, *other in players:
    assert team[aliases.get(player, player)][:2] == (str(key), str(shirt)), player
    profile = (records / f'profile{key}').read_text()
    born = re.search('Date of birth</b></td><td>([^<]+)', profile)[1]
    dob = datetime.strptime(born, '%d %B %Y')
    # Conflicting dates. Use the full ESPN date for both men.
    if shirt in (4, 13):
        espn = 7710 if shirt == 4 else 131570
        athlete = json.loads((records / f'{espn}.dob').read_text())
        assert athlete['displayName'] == player
        dob = datetime.strptime(athlete['displayDOB'], '%d/%m/%Y')
    assert age == 2010 - dob.year - ((dob.month, dob.day) > (1, 1))
    allowed = {positions.get(r, r) for r in roles[player]} | {extras.get(shirt)}
    assert {primary, *(other[0] if other else [])} <= allowed, (player, allowed)
    if isinstance(price, list):
        prices[str(price[0])] = player, dob.date().isoformat(), nation, price[1]
    elif price is not None:
        estimates[key] = primary, age, price
assert len(estimates) == 13 and len(prices) == 7
engine = Path('src/lib/clubManager.ts').read_text()
clubs = re.search(r"id: 'premier2010'.*?\n\s*clubs: (\[.*?\])", engine)[1]
check_estimates(estimates, 'Blackpool', ast.literal_eval(clubs))
with open(sys.argv[2]) as stream:
    bio = {r['player_id']: r for r in csv.DictReader(stream) if r['player_id'] in prices}
latest = {}
with open(sys.argv[3]) as stream:
    for r in csv.DictReader(stream):
        k, day = r['player_id'], r['date'][:10]
        if k in prices and day < '2010-09-01':
            latest[k] = max(latest.get(k, ('', 0)), (day, int(r['market_value_in_eur'])))
for k, (player, dob, nation, price) in prices.items():
    r = bio[k]
    assert (r['name'], r['date_of_birth'][:10], r['country_of_citizenship']) == (player, dob, nation)
    assert latest[k][1] == price
print('30 Blackpool players, 7 dated prices, 13 new estimates and 10 unchanged values.')
