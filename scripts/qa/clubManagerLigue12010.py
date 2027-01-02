"""Cross-check four 2010 French clubs. Does not change registrations.

Use the ESPN cache layout from clubManagerBundesliga2010.py with fra.1.
Save www.bdfutbol.com/en/t/t2010-11<ID>.html using 4024, 4016, 4022 and
4028 as Sochaux, Toulouse, Brest and Arles-Avignon. Gzip the linked profiles
from /en/j/j<ID>.html as j<ID>.html.gz, and /en/p/p.php?id=<game> as p<game>.gz.
For the registration check include ewenme/transfers data/ligue-1.csv and
championship.csv as the two further arguments. Append the uncompressed
player-scores v679 players.csv and player_valuations.csv to check prices.
The sixth argument points to the directory with gzipped sources. Append
player-scores v679 transfers.csv (plain or gzip) for the Toulouse dates.
src213gunino.gz https://web.archive.org/web/20100625005853/http://www.tfc.info/news/node/1110508
src213santander.gz https://www.ladepeche.fr/article/2010/09/01/897982-ligue-1-federico-santander-du-costaud-pour-le-tfc.html
src213stub648career.gz https://racingstub.com/persons/648/career
src213stub648news.gz https://racingstub.com/persons/648/news
"""
from collections import Counter, defaultdict
import ast
import csv
from datetime import datetime
import gzip
import html
import json
from pathlib import Path
import re
import sys

from clubManagerBackLines2010 import normal
from clubManagerLigue12005 import clean
from clubManagerUdinese2010 import POSITIONS

CLUBS = {'Sochaux': '272', 'Toulouse': '179', 'Brest': '6997', 'Arles-Avignon': '10373'}

# ESPN and BDFutbol identifiers with matching starts but different
# birthdays. This is a list to exclude from automatic role assignments.
CONFLICTS = {
    66625: 82359, 120946: 82384, 111316: 82886,
    148789: 16307, 86335: 83241, 138674: 82672,
    85489: 83456, 25419: 83458, 101388: 83397, 128942: 83399,
    36908: 128, 137374: 83692, 102193: 83691, 101359: 83701, 86423: 83594,
}


def report(directory, name):
    with gzip.open(directory / (name + '.gz'), 'rt') as f:
        return f.read()


def registry(directory, raw):
    players = {}
    for row in raw.split('</tr>'):
        match = re.search(r"href='../j/j(\d+).html'><span[^>]+>([^<]+)</span><span[^>]+>([^<]+)", row)
        if not match:
            continue
        key, label, full = match.groups()
        starts = int(clean(row.split('</a>')[-1]).split()[2])
        profile = clean(report(directory, 'j' + key + '.html'))
        assert 'Complete name ' + html.unescape(full) + ' Date of birth' in profile
        birthday = datetime.strptime(re.search(r'Date of birth ([0-9/]+)', profile)[1], '%d/%m/%Y').date()
        assert int(key) not in players
        players[int(key)] = (label, starts, birthday)
    return players


def match_ids(directory, game, club, team, event):
    doc = report(directory, 'p' + game)
    title = re.search('<title>(.+?)</title>', doc)[1]
    day = datetime.fromisoformat(event['date'][:10])
    assert day.strftime('%d/%m/%Y') + ' | BDFutbol' in title
    fixture = {r['homeAway']: r for r in event['competitions'][0]['competitors']}
    home, away = title.split(' (')[0].split(' - ')
    score = tuple(int(fixture[side]['score']['value']) for side in ('home', 'away'))
    assert f'({score[0]} - {score[1]})' in title, game
    assert club in (home, away) and fixture['away' if club == away else 'home']['team']['id'] == team
    # Gignac, Lorenzi and Baldé appeared for both clubs in one season.
    # Read only the correct side even if the opponent also has a matching ID.
    first = doc.split('<h2>Substitutes</h2>')[0]
    tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', first, re.S) if 'href="../j/j' in t]
    assert len(tables) == 2
    keys = [int(k) for k in re.findall(r'href="../j/j(\d+)\.html"', tables[int(club == away)])]
    assert len(set(keys)) == len(keys) == 11
    return keys


def lineup(directory, event, team):
    data = json.loads(report(directory, event + '.json'))
    rows = next(s for s in data['rosters'] if s['team']['id'] == team)['roster']
    starting = [p for p in rows if p.get('active') and p.get('starter')]
    active = {r['athlete']['id'] for r in starting}
    assert len(starting) == len(active) == 11
    assert sum(p['position']['abbreviation'] == 'G' for p in starting) == 1
    incoming = {(p['athlete']['id'], p['subbedInFor']['athlete']['id']) for p in rows if p.get('subbedIn')}
    outgoing = {(p['subbedOutFor']['athlete']['id'], p['athlete']['id']) for p in rows if p.get('subbedOut')}
    changes = sorted((e['clock']['value'], str(e['id']), *(p['athlete']['id'] for p in e['participants']))
                     for e in data['keyEvents'] if e.get('team', {}).get('id') == team
                     and e['type']['text'] == 'Substitution')
    if (event, team) == ('295075', '6997'):
        # The same substitution is reported a second apart. The two directions
        # in the roster must agree, as must both players and both event IDs.
        assert changes[:2] == [(3924, '13419502', '101388', '105372'), (3925, '13419522', '101388', '105372')]
        changes = changes[1:]
    assert incoming == outgoing == {(sub, off) for _, _, sub, off in changes}
    assert len(changes) == len(incoming)
    for _, _, sub, off in changes:
        assert sub not in active and off in active
        active.remove(off)
        active.add(sub)
    return starting


def audit(directory):
    seen, conflicts = {}, set()
    for club, team in CLUBS.items():
        raw = (directory / club).read_text()
        players = registry(directory, raw)
        games = json.loads(raw.split("var JSEGID=JSON.parse('")[1].split("'")[0])['lig']
        schedule = json.loads((directory / (team + '.schedule')).read_text())['events']
        assert len(games) == len(set(games)) == len({g['id'] for g in schedule}) == len(schedule) == 38
        recorded, dates, roles = defaultdict(set), defaultdict(set), defaultdict(Counter)
        for event, game in zip(sorted(schedule, key=lambda e: e['date']), games):
            number = event['id']
            assert seen.setdefault(number, game) == game
            for k in match_ids(directory, game, club, team, event):
                assert k in players
                recorded[k].add(number)
            for player in lineup(directory, number, team):
                k = int(player['athlete']['id'])
                dates[k].add(number)
                position = player['position']['abbreviation']
                roles[k][POSITIONS.get(position, position)] += 1
        assert all(len(recorded.get(k, ())) == p[1] for k, p in players.items())
        assert sum(len(g) for g in recorded.values()) == 418
        verified, linked = {}, set()
        for key, days in dates.items():
            p = json.loads((directory / f'{key}.dob').read_text())
            assert int(p['id']) == key
            birthday = datetime.strptime(p['displayDOB'], '%d/%m/%Y').date()
            if key in CONFLICTS:
                other = CONFLICTS[key]
                assert players[other][2] != birthday
                conflicts.add(key)
            else:
                other, = [k for k, dates_seen in recorded.items() if dates_seen == days and players[k][2] == birthday]
                verified[other] = (key, dict(roles[key]))
            assert recorded[other] == days and other not in linked
            linked.add(other)
        assert linked == recorded.keys()
        print(club, '418 starts,', len(verified), 'matching birthdays and starts,', len(dates) - len(verified), 'held for review')
        yield club, verified
    assert conflicts == CONFLICTS.keys()
    assert len(seen) == len(set(seen.values())) == 140


def check_window(directory, transfers, championship, verified):
    """Require an August appearance or bench place and one after the deadline."""
    with transfers.open() as f:
        moves = [r for r in csv.DictReader(f) if r['year'] in ('2010', '2011')]
    names = {'Sochaux': 'FC Sochaux-Montbéliard', 'Toulouse': 'FC Toulouse',
             'Brest': 'Stade Brestois 29', 'Arles-Avignon': 'Athlétic Club Arlésien'}
    base = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerEra2010.ts').read_text()
    eligible, borrowed = {}, {}
    for club, identities in verified.items():
        team = CLUBS[club]
        raw = (directory / club).read_text()
        players = registry(directory, raw)
        games = json.loads(raw.split("var JSEGID=JSON.parse('")[1].split("'")[0])['lig']
        schedule = json.loads((directory / (team + '.schedule')).read_text())['events']
        days, numbers = defaultdict(list), defaultdict(set)
        for event, game in zip(sorted(schedule, key=lambda e: e['date']), games):
            doc = report(directory, 'p' + game)
            away = re.search('<title>(.+?)</title>', doc)[1].split(' (')[0].split(' - ')[1] == club
            tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', doc.split('<h2>Managers</h2>')[0], re.S)
                      if 'href="../j/j' in t]
            assert len(tables) == 4
            for table in tables[int(away)::2]:
                for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, re.S):
                    link = re.search(r'href="../j/j(\d+)\.html"', row)
                    if link:
                        key = int(link[1])
                        assert key in players
                        days[key].append(event['date'][:10])
                        numbers[key].add(int(clean(row.split('</td>')[0]) or 0))
        for side, bdf, espn, shirt, _, name, _, _, roles in CANDIDATES:
            if side != club:
                continue
            assert identities[bdf] == (espn, roles), name
            assert days[bdf][0] < '2010-09-01' <= days[bdf][-1]
            assert numbers[bdf] == {shirt}
            assert not any(r['year'] == '2010' and r['transfer_period'] == 'Summer'
                           and r['club_name'] == names[club] and normal(r['player_name']) == normal(name)
                           and r['transfer_movement'] == 'out' for r in moves)
        block = base.split("  '" + club + "': [")[1].split('  ],')[0]
        # Parse a quoted name as a literal. Splitting at the first apostrophe
        # silently excluded M'Bengue and N'Diaye from the opening comparison.
        original = re.findall(r"n: ('(?:[^'\\]|\\.)*'), p: '([A-Z]+)', a: (\d+)", block)
        assert len(original) == block.count('{ n: '), club
        if club == 'Sochaux':
            check_sochaux(directory, players, identities, days, numbers, moves, original)
        if club == 'Toulouse':
            check_toulouse(directory, players, identities, days, numbers, moves, original)
        if club in PROMOTED:
            check_promoted(directory, club, players, identities, days, numbers, moves, original)
        matched = {}
        for literal, pos, age in original:
            name = ast.literal_eval(literal)
            keys = [key for key, (label, _, born) in players.items() if key in identities
                    and normal(name).endswith(normal(label)) and 2009 - born.year == int(age)]
            if len(keys) != 1:
                continue
            key = keys[0]
            if not (days[key][0] < '2010-09-01' <= days[key][-1]):
                continue
            assert len(numbers[key]) == 1 and 0 not in numbers[key]
            transactions = [r for r in moves if r['year'] == '2010' and r['transfer_period'] == 'Summer'
                            and r['club_name'] == names[club] and normal(r['player_name']) == normal(name)]
            assert not any(r['transfer_movement'] == 'out' for r in transactions)
            for entry in transactions:
                if entry['fee'].lower().startswith('loan'):
                    borrowed[name] = entry['club_involved_name']
            matched[name] = set(identities[key][1]) - {pos}
        eligible[club] = matched
        print(club, len(matched), 'matched at the window,', sum(map(len, matched.values())), 'additional roles')
    check_promoted_returns(moves, championship)
    assert eligible['Toulouse']["Cheikh M'Bengue"] == set()
    assert eligible['Arles-Avignon']["Démé N'Diaye"] == {'LM', 'CM', 'ST', 'RW'}
    assert borrowed == {'Yannis Tafer': 'Olympique Lyon', 'Kamel Ghilas': 'Hull City',
                        'Jean-Alain Fanchone': 'R. Strasbourg'}
    assert any(r['year'] == '2011' and r['club_name'] == 'Olympique Lyon' and r['player_name'] == 'Yannis Tafer'
               and r['transfer_movement'] == 'in' and r['club_involved_name'] == 'Toulouse'
               and r['fee'] == 'End of loanJun 30, 2011' for r in moves)
    with championship.open() as f:
        assert any(r['year'] == '2011' and r['club_name'] == 'Hull City' and r['player_name'] == 'Kamel Ghilas'
                   and r['transfer_movement'] == 'in' and r['club_involved_name'] == 'AC Arles'
                   and r['fee'] == 'End of loanJun 30, 2011' for r in csv.DictReader(f))
    print('Tafer and Ghilas return on 30 June. Fanchone has no confirmed return day.')
    return eligible


# Separate the register from the simulation. Exact prices are the latest
# quoted before September, never today's value or an inferred purchase fee.
# Club, BDFutbol, ESPN, shirt, valuation ID, name, date, value, starts by role.
CANDIDATES = (
    ('Sochaux', 82876, 121845, 8, 52893, 'Carlão', '2010-05-18', 1400000,
     {'CM': 4, 'CDM': 8, 'RM': 1, 'LM': 2, 'CB': 4}),
    ('Sochaux', 82500, 127527, 29, 111026, 'Mathieu Peybernes', '2010-05-18', 150000, {'CB': 4}),
    ('Brest', 82062, 93617, 8, 55385, "Granddi N'Goyi", '2010-05-18', 1000000, {'LM': 3, 'RM': 10, 'CM': 4}),
    ('Brest', 83394, 132959, 4, 105388, 'Johan Martial', '2009-12-13', 500000, {'CB': 7}),
    ('Brest', 96892, 146006, 27, 22053, 'Mario Lička', '2009-03-17', 1100000,
     {'CAM': 5, 'RM': 14, 'CM': 7, 'LM': 1}),
    ('Arles-Avignon', 83354, 105029, 17, 57348, 'Thomas Ayasse', '2010-05-17', 900000,
     {'LM': 4, 'CAM': 1, 'RB': 3, 'RM': 7, 'CM': 4}),
)


# Only add a secondary position when both game logs agree on the player.
# For three players whose ESPN birthdays disagree, retain just the original
# role or check the primary role against the separate player-scores profile.
TOULOUSE_DATES = {
    33907: '2009-12-22', 99180: '2009-09-21', 123160: '2010-05-18',
    24282: '2009-11-09', 146854: '2010-07-16',
}
TOULOUSE_ESTIMATES = {82673: 126796, 82681: 126767}


def toulouse_rows():
    table = Path(__file__).resolve().parents[2] / 'src/data/clubManagerToulouse2010.ts'
    body = table.read_text().split('export const toulouse10: Row[] = [')[1].split('];')[0]
    return ast.literal_eval('[' + body.replace('null', 'None') + ']')


def check_toulouse(directory, players, verified, days, numbers, moves, original):
    rows = toulouse_rows()
    for column in (0, 1, 2):
        assert len({row[column] for row in rows}) == len(rows) == 24
    old = {(ast.literal_eval(name), pos, int(age)) for name, pos, age in original}
    assert old == {(row[2], row[3], row[5]) for row in rows if row[6] is None}
    assert len(old) == 17
    assert {row[6][0] for row in rows if row[6]} == TOULOUSE_DATES.keys() | {0}
    assert {row[0] for row in rows if row[6] and not row[6][0]} == TOULOUSE_ESTIMATES.keys()
    assert sum(players[row[0]][1] for row in rows) == 416
    # Gignac left on 20 August. Keep Soukouna's single start separate
    # until his reserve registration and shirt changes can be resolved.
    assert {k for k, (_, starts, _) in players.items() if starts} - {row[0] for row in rows} == {82321, 82800}
    assert {row[2]: row[8] for row in rows if len(row) == 9} == {
        'Adrián Gunino': 'Danubio', 'Yannis Tafer': 'Lyon', 'Federico Santander': 'Guaraní',
    }
    summer = {r['player_name']: (r['club_involved_name'], r['fee']) for r in moves
              if r['year'] == '2010' and r['transfer_period'] == 'Summer' and r['transfer_movement'] == 'in'
              and r['club_name'] == 'FC Toulouse'}
    assert summer['Sören Larsen'] == ('MSV Duisburg', 'End of loanJun 30, 2010')
    assert summer['Xavier Pentecôte'] == ('SC Bastia', 'End of loanJun 30, 2010')
    assert summer['Yannis Tafer'] == ('Olympique Lyon', 'loan transfer')
    assert summer['Ali Ahamada'] == ('Toulouse B', '-')
    assert summer['Wissam Ben Yedder'] == ('Toulouse B', '-')
    for k, shirt, name, position, nation, age, cost, *more in rows:
        label, _, born = players[k]
        assert normal(name).endswith(normal(label)) and age == 2009 - born.year, name
        profile = report(directory, 'j' + str(k) + '.html')
        nations = clean(profile).split('Birth Country ')[1].split(' Position ')[0]
        assert nation in nations.split(), name
        if k == 82897:
            assert not numbers[k] and shirt == 30
            assert any(clean(row).startswith('30 Pelé ') and 'j82897' in row
                       for row in (directory / 'Toulouse').read_text().split('</tr>'))
        elif k == 82681:
            assert numbers[k] == {31, 40, 50} and shirt == 50
        else:
            assert numbers[k] == {shirt}, (name, numbers[k])
        if k not in (82897, 92453, 82681, 83611):
            assert days[k][0] < '2010-09-01' <= days[k][-1], name
        if k == 83611:
            assert days[k][0] == '2010-09-11'
        starts = set(verified[k][1]) if k in verified else set()
        assert (more[0] if more else []) == sorted(starts - {position}), name
        if k in (82673, 82681, 82672):
            prior, = [clean(row) for row in profile.split('</tr>') if clean(row).startswith('2009-10 Toulouse ')]
            assert int(prior.split()[15]) == {82673: 54, 82681: 0, 82672: 90}[k]
            assert cost[1] == 150000 and age == 18
    print('Toulouse 24 players, 416 of 418 starts, 17 carried prices, 3 loans and one October promotion')


def check_toulouse_prices(directory, profiles, quotes):
    players = registry(directory, (directory / 'Toulouse').read_text())
    for k, _, name, role, _, _, cost, *_ in toulouse_rows():
        if not cost:
            continue
        key = cost[0] or TOULOUSE_ESTIMATES[k]
        p = profiles[key]
        assert normal(name.replace('ø', 'ö')) == normal(p['name']), name
        assert players[k][2].isoformat() == p['date_of_birth'][:10]
        assert {'Goalkeeper': 'GK', 'Centre-Forward': 'ST', 'Right Winger': 'RW'}[p['sub_position']] == role
        if cost[0]:
            assert max(quotes[key]) == (TOULOUSE_DATES[key], cost[1]), (name, max(quotes[key]))
            assert [v for d, v in quotes[key] if d == TOULOUSE_DATES[key]] == [cost[1]]
        else:
            assert not quotes[key] and cost[1] == 150000, name
    print('Toulouse checked 5 last quotes before September and 2 estimates without an opening quote')


SOCHAUX_DATES = {
    77829: '2010-05-18', 52893: '2010-05-18', 33921: '2010-05-18',
    74684: '2010-05-18', 56806: '2009-12-22', 127048: '2010-07-16',
    109039: '2010-05-18', 127053: '2010-07-16', 111026: '2010-05-18',
}


def sochaux_rows():
    table = Path(__file__).resolve().parents[2] / 'src/data/clubManagerSochaux2010.ts'
    body = table.read_text().split('export const sochaux10: Row[] = [')[1].split('];')[0]
    return ast.literal_eval('[' + body.replace('null', 'None') + ']')


def check_sochaux(directory, players, verified, days, numbers, moves, original):
    rows = sochaux_rows()
    for column in (0, 1, 2):
        assert len({row[column] for row in rows}) == len(rows) == 26
    old = {(ast.literal_eval(name), pos, int(age)) for name, pos, age in original}
    assert old == {(row[2], row[3], row[5]) for row in rows if row[6] is None}
    assert sum(players[row[0]][1] for row in rows) == 418
    assert {row[6][0] for row in rows if row[6]} == SOCHAUX_DATES.keys() | {0}
    assert [row[0] for row in rows if row[6] and row[6][0] == 0] == [83573]
    assert set(verified) <= {row[0] for row in rows}
    transactions = [r for r in moves if r['year'] == '2010' and r['transfer_period'] == 'Summer'
                    and r['club_name'] == 'FC Sochaux-Montbéliard']
    for k, shirt, name, position, nation, age, cost, *more in rows:
        label, _, born = players[k]
        assert normal(name).endswith(normal(label)), name
        assert age == 2009 - born.year and numbers[k] == {shirt}, name
        profile = report(directory, 'j' + str(k) + '.html')
        nations = clean(profile).split('Birth Country ')[1].split(' Position ')[0]
        assert nation in nations.split(), name
        summer = [r for r in transactions if normal(r['player_name']) == normal(name)]
        assert all(r['transfer_movement'] == 'in' and 'loan' not in r['fee'].lower() for r in summer)
        prior = [clean(tr) for tr in profile.split('</tr>') if 't2009-104024.html' in tr]
        if k in (82899, 82890, 83487):
            # Nogueira, Poujol and Richert first made the sheet after August.
            assert len(prior) == 1 and not summer
            assert prior[0].startswith('2009-10 Sochaux ')
        elif k == 82898:
            assert [(r['club_involved_name'], r['fee']) for r in summer] == [('FC Sochaux B', '-')]
        else:
            assert days[k][0] < '2010-09-01', name
        assert days[k][-1] >= '2010-09-01', name
        if k in (83573, 82500, 82887, 82898):
            assert int(prior[0].split()[15]) == {83573: 52, 82500: 9, 82887: 0, 82898: 38}[k]
            assert cost[1] == 150000
        starts = set(verified[k][1]) if k in verified else set()
        assert more == ([sorted(starts - {position})] if starts - {position} else []), name
        if cost and k in verified and k not in (82899, 82890):
            assert position in starts, name
    print('Sochaux 26 players, all 418 starts, 16 carried prices, 9 quotes and one reserve estimate')


def check_sochaux_prices(directory, profiles, quotes):
    players = registry(directory, (directory / 'Sochaux').read_text())
    roles = {'Right-Back': 'RB', 'Defensive Midfield': 'CDM', 'Central Midfield': 'CM',
             'Attacking Midfield': 'CAM', 'Centre-Forward': 'ST', 'Centre-Back': 'CB'}
    for k, _, name, role, _, _, cost, *_ in sochaux_rows():
        if not cost or not cost[0]:
            continue
        key, amount = cost
        p = profiles[key]
        assert normal(name) == normal(p['name'])
        assert players[k][2].isoformat() == p['date_of_birth'][:10]
        if k not in (82876, 83574):  # Carlão and Josse use their most frequent starting role.
            assert roles[p['sub_position']] == role
        day = SOCHAUX_DATES[key]
        assert max(quotes[key]) == (day, amount)
        assert [v for d, v in quotes[key] if d == day] == [amount]
    print('Sochaux 9 latest prices checked by name, birth date, valuation ID, day and amount')


PROMOTED = {'Brest': ('brest10', 'Stade Brestois 29', 25, 409),
            'Arles-Avignon': ('arles10', 'Athlétic Club Arlésien', 27, 378)}
TEAMS = ('Lille|Marseille|Lyon|PSG|Sochaux|Rennes|Bordeaux|Toulouse|Auxerre|Saint-Étienne|'
         'Lorient|Valenciennes|Nancy|Montpellier|Caen|Brest|Nice|Monaco|Lens|Arles-Avignon').split('|')
PROMOTED_DATES = {
    105388: '2009-12-13', 15567: '2009-12-13', 55385: '2010-05-18', 43256: '2010-05-18',
    92569: '2010-05-17', 22053: '2009-03-17', 26562: '2010-07-16', 60506: '2009-08-06',
    57348: '2010-05-17', 57410: '2009-06-03', 113707: '2010-08-01',
}
# Game club name, archive club name and receiving register. None means
# a known loan with no substantiated day of return in either register.
PROMOTED_RETURNS = {
    'Johan Martial': ('Bastia', 'SC Bastia', 'Stade Brestois 29'),
    "Granddi N'Goyi": ('PSG', 'Paris SG', 'Stade Brestois 29'),
    'Kamel Ghilas': ('Hull City', 'Hull City', 'Hull City'),
    'Yann Kermorgant': ('Leicester City', 'Leicester', 'Leicester City'),
    'Vincent Planté': ('Saint-Étienne', 'Saint-Étienne', 'AS Saint-Étienne'),
    'Rémy Cabella': ('Montpellier', 'Montpellier', 'Montpellier HSC'),
    'Jean-Alain Fanchone': ('Strasbourg', 'R. Strasbourg', None),
    'Loïc Abenzoar': ('Lyon B', 'Olymp. Lyon B', None),
    'Johnathan': ('Goiás', 'Goiás EC', None),
}


def promoted_rows(club):
    table = Path(__file__).resolve().parents[2] / 'src/data/clubManagerFrance2010.ts'
    body = table.read_text().split('export const ' + PROMOTED[club][0] + ': Row[] = [')[1].split('];')[0]
    return ast.literal_eval('[' + body.replace('null', 'None') + ']')


def check_promoted(directory, club, players, verified, days, numbers, moves, original):
    from clubManagerSerieA2010 import check_estimates
    rows = promoted_rows(club)
    _, team, count, covered = PROMOTED[club]
    for column in (0, 1, 2):
        assert len({row[column] for row in rows}) == len(rows) == count, (club, column)
    carried = {(ast.literal_eval(name), pos, int(age)) for name, pos, age in original}
    if club == 'Arles-Avignon':
        # These four already joined via the original back-line edition.
        carried |= {('Francisco Pavón', 'CB', 29), ('Álvaro Mejía', 'CB', 27),
                    ('Bakary Soro', 'CB', 24), ('Hamer Bouazza', 'RW', 24)}
    assert len(carried) == 12 and carried == {(row[2], row[3], row[5]) for row in rows if row[6] is None}
    assert sum(players[row[0]][1] for row in rows) == covered
    omitted = {k: starts for k, (_, starts, _) in players.items() if starts and k not in {row[0] for row in rows}}
    # Ayité at Brest. Rocchi, Baldé and Lorenzi switched clubs in winter.
    # Yattara's first sheet is in December. His opening status is unresolved.
    assert omitted == ({83395: 9} if club == 'Brest' else {82719: 13, 83594: 13, 83390: 12, 83696: 2})
    summer = [r for r in moves if r['club_name'] == team and r['year'] == '2010' and r['transfer_period'] == 'Summer']
    arriving = {normal(r['player_name']): r for r in summer if r['transfer_movement'] == 'in'}
    winter = {(r['player_name'], r['transfer_movement'], r['club_involved_name']) for r in moves
              if r['year'] == '2010' and r['transfer_period'] == 'Winter' and r['club_name'] == team}
    estimates = {}
    for k, shirt, name, pos, nation, age, price, *more in rows:
        label, _, born = players[k]
        assert normal(name).endswith(normal(label)) and 2009 - born.year == age, (name, label)
        assert numbers[k] == {shirt}, name
        profile = clean(report(directory, 'j' + str(k) + '.html'))
        countries = profile.split('Birth Country ')[1].split(' Position ')[0]
        assert nation in countries, (name, nation, countries)
        if k in (83628, 82301, 828, 16382, 84019, 83694):
            archive = name.replace('Hamer', 'Hameur').replace('Fodié', 'Fodie')
            assert normal(archive) in arriving, (name, arriving.keys())
        elif k in (83460, 83520):
            assert days[k][0] == {83460: '2010-10-16', 83520: '2010-09-26'}[k]
            assert not any(normal(r['player_name']) == normal(name) for r in summer)
        else:
            assert days[k][0] < '2010-09-01', name
        if k == 192:
            # The transfer file groups his retirement with the summer.
            # He was still on the team sheet on 2 October.
            assert days[k][-1] == '2010-10-02' and normal(name) in arriving
        starts = set(verified[k][1]) if k in verified else set()
        # Mejía's RB role predates this edition. Do not infer additional
        # roles from the disputed birth dates.
        extra = {'RB'} if k == 128 else starts - {pos}
        assert sorted(more[0] if more else []) == sorted(extra), (name, extra)
        if type(price) in (int, float):
            estimates[k] = pos, age, price
        if len(more) == 2:
            parent, lender, _ = PROMOTED_RETURNS[name]
            record = arriving[normal(name)]
            assert more[1] == parent and record['fee'] == 'loan transfer' and record['club_involved_name'] == lender
    check_estimates(estimates, club, TEAMS)
    loans = {r['player_name'] for r in summer if r['fee'] == 'loan transfer' and r['transfer_movement'] == 'in'}
    assert loans == {row[2] for row in rows if len(row) == 9}
    if club == 'Brest':
        assert {('Filippos Darlas', 'out', 'Atromitos Athen'), ('Grégory Lorenzi', 'out', 'AC Arles'),
                ('Jonathan Ayité', 'in', 'Nîmes Olympique')} <= winter
        assert arriving[normal('Grégory Lorenzi')]['fee'] == 'End of loanJun 30, 2010'
    else:
        assert ('Grégory Lorenzi', 'in', 'Stade Brestois') in winter
        assert {'Bobo Balde', 'Romain Rocchi'} <= {n for n, direction, _ in winter if direction == 'in'}
    print(club, count, 'registrations,', covered, 'starts,', len(estimates), 'peer estimates,', len(loans), 'loans')


def check_promoted_returns(moves, championship):
    with championship.open() as stream:
        combined = moves + [r for r in csv.DictReader(stream) if r['year'] == '2011']
    for name, (_, lender, register) in PROMOTED_RETURNS.items():
        if not register:
            continue
        counterpart, direction = (lender, 'out') if register == 'Stade Brestois 29' else ('AC Arles', 'in')
        matches = [r for r in combined if r['year'] == '2011' and r['player_name'] == name and r['club_name'] == register
                   and r['club_involved_name'] == counterpart and r['transfer_movement'] == direction
                   and r['fee'] == 'End of loanJun 30, 2011']
        assert len(matches) == 1, name
    print('Six confirmed 30 June returns. Fanchone, Abenzoar and Johnathan use the season boundary in play.')


def check_promoted_prices(directory, profiles, quotes):
    keys = set()
    for club in PROMOTED:
        players = registry(directory, (directory / club).read_text())
        for k, _, name, _, _, _, cost, *_ in promoted_rows(club):
            if not isinstance(cost, list):
                continue
            key, amount = cost
            assert key not in keys
            keys.add(key)
            assert normal(profiles[key]['name']) == normal(name), name
            assert profiles[key]['date_of_birth'][:10] == players[k][2].isoformat()
            assert max(quotes[key]) == (PROMOTED_DATES[key], amount), name
            assert [v for d, v in quotes[key] if d == PROMOTED_DATES[key]] == [amount]
    assert keys == PROMOTED_DATES.keys()
    print('Brest and Arles 11 prices matched by identity, birth date, latest day and price')


def check_candidates(directory, transfers, people, prices):
    ids = {row[4] for row in CANDIDATES} | SOCHAUX_DATES.keys() | TOULOUSE_DATES.keys() | set(TOULOUSE_ESTIMATES.values())
    ids |= PROMOTED_DATES.keys()
    with people.open() as f:
        profiles = {int(p['player_id']): p for p in csv.DictReader(f) if int(p['player_id']) in ids}
    quotes = defaultdict(list)
    with prices.open() as f:
        for row in csv.DictReader(f):
            key = int(row['player_id'])
            if key in ids and row['date'] < '2010-09-01':
                quotes[key].append((row['date'], int(row['market_value_in_eur'])))
    check_sochaux_prices(directory, profiles, quotes)
    check_toulouse_prices(directory, profiles, quotes)
    check_promoted_prices(directory, profiles, quotes)
    for club, bdf, _, _, key, name, day, fee, _ in CANDIDATES:
        p = profiles[key]
        data = registry(directory, (directory / club).read_text())
        assert normal(name) == normal(p['name']) and normal(name).endswith(normal(data[bdf][0]))
        assert p['date_of_birth'][:10] == data[bdf][2].isoformat()
        assert max(quotes[key]) == (day, fee)
        assert [v for d, v in quotes[key] if d == day] == [fee]
    with transfers.open() as f:
        moves = list(csv.DictReader(f))
    for player, lender in [("Granddi N'Goyi", 'Paris SG'), ('Johan Martial', 'SC Bastia')]:
        terms = [(r['year'], r['transfer_movement'], r['fee']) for r in moves if r['player_name'] == player
                 and r['club_name'] == 'Stade Brestois 29' and r['club_involved_name'] == lender]
        assert terms.count(('2010', 'in', 'loan transfer')) == 1
        assert terms.count(('2011', 'out', 'End of loanJun 30, 2011')) == 1
        if player == 'Johan Martial':
            assert terms.count(('2011', 'in', '€800Th.')) == 1
    print('Six dated quotes and two Brest loans checked. The Martial purchase was a separate move.')


def check_reporting(root, transfers):
    """A loan announcement can name a different intermediary than the return register."""
    with transfers.open() as f:
        rows = list(csv.DictReader(f))
    for player, club in [('Adrián Gunino', 'Danubio FC'), ('Federico Santander', 'Guaraní')]:
        listed = [(r['year'], r['transfer_movement'], r['fee']) for r in rows
                  if r['club_name'] == 'FC Toulouse' and r['player_name'] == player
                  and r['club_involved_name'] == club]
        assert listed.count(('2010', 'in', 'loan transfer')) == 1
        assert listed.count(('2011', 'out', 'End of loanJun 30, 2011')) == 1
    gunino = clean(report(root, 'src213gunino'))
    assert '21/06/2010' in gunino and "Boca Juniors et le TFC" in gunino and "prêt d'une saison" in gunino
    assert "Prêté avec option d'achat, Federico Santander" in clean(report(root, 'src213santander'))
    assert re.search(r'Arles Avignon.*?2010/2011.*?Ligue 1\s+21', clean(report(root, 'src213stub648career')))
    assert re.search(r"02/08/2010.*?Fanchone a été prêté pour un an sans option d['’]achat à Arles-Avignon",
                     clean(report(root, 'src213stub648news')))
    print('Gunino and Santander returned on 30 June. Check Boca and Danubio before attributing Gunino ownership.')
    print('Santander had a purchase option. Fanchone had none. No exact end date established for Fanchone.')


def check_toulouse_dates(directory, transfers):
    """Distinguish a matchday call-up from a permanent first-team move."""
    with (gzip.open(transfers, 'rt', encoding='utf-8-sig') if transfers.suffix == '.gz'
          else transfers.open(encoding='utf-8-sig')) as f:
        moves = sorted((r['transfer_date'], r['player_name'], r['from_club_name'], r['to_club_name'])
                       for r in csv.DictReader(f) if r['player_id'] in ('146854', '126767', '43907')
                       and r['transfer_season'] == '10/11')
    assert moves == [
        ('2010-07-01', 'Ali Ahamada', 'Toulouse B', 'Toulouse'),
        ('2010-07-01', 'Wissam Ben Yedder', 'Alfortville', 'Toulouse B'),
        ('2010-08-20', 'André-Pierre Gignac', 'Toulouse', 'Marseille'),
        ('2010-10-15', 'Wissam Ben Yedder', 'Toulouse B', 'Toulouse'),
    ]
    team = CLUBS['Toulouse']
    events = sorted(json.loads((directory / (team + '.schedule')).read_text())['events'], key=lambda e: e['date'])
    first_appearances = []
    for e in events:
        data = json.loads(report(directory, e['id'] + '.json'))
        rows = next(s for s in data['rosters'] if s['team']['id'] == team)['roster']
        for p in rows:
            if p['athlete']['id'] != '148530':
                continue
            assert p['athlete']['displayName'] == 'Wissam Ben Yedder' and p['jersey'] == '26'
            if p.get('starter') or p.get('subbedIn'):
                first_appearances.append(e['date'][:10])
    assert first_appearances[0] == '2010-10-16'
    for number, game, day, action in [('295232', '631548', '21/08/2010', False),
                                      ('295185', '631608', '16/10/2010', True)]:
        report_page = report(directory, 'p' + game)
        assert day + ' | BDFutbol' in report_page
        row, = [clean(t) for t in report_page.split('</tr>') if 'j82668.html' in t]
        assert row == ('26 Ben Yedder 61' if action else '26 Ben Yedder')
        data = json.loads(report(directory, number + '.json'))
        people = next(s for s in data['rosters'] if s['team']['id'] == team)['roster']
        player, = [p for p in people if p['athlete']['id'] == '148530']
        assert player['active'] and not player['starter'] and player['subbedIn'] == action
        if action:
            assert player['subbedInFor']['athlete']['id'] == '122190'
            sub, = [e for e in data['keyEvents'] if e['type']['text'] == 'Substitution'
                    and e['participants'][0]['athlete']['id'] == '148530']
            assert sub['clock']['displayValue'] == "61'"
    print('Toulouse, Ben Yedder was on the bench on 21 August, joined the first team on 15 October')
    print('and replaced Tafer on 16 October. Gignac moved to Marseille on 20 August.')


if __name__ == '__main__':
    checked = dict(audit(Path(sys.argv[1])))
    print('152 team sheets, 1672 starts, 140 matches')
    if len(sys.argv) != 2:
        assert len(sys.argv) in (4, 6, 7, 8)
        root, league, second_tier = map(Path, sys.argv[1:4])
        check_window(root, league, second_tier, checked)
        if len(sys.argv) >= 6:
            check_candidates(root, league, *map(Path, sys.argv[4:6]))
        if len(sys.argv) >= 7:
            check_reporting(Path(sys.argv[6]), league)
        if len(sys.argv) == 8:
            check_toulouse_dates(root, Path(sys.argv[7]))
