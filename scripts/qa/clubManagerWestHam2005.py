"""Audit West Ham's 2005/06 roster against 47 fixtures. Run from the repo root.

--league is football-data.co.uk/mmz4281/0506/E0.csv.
--transfers is ewenme/transfers premier-league.csv. In --records use:
* ESPN schedule and summaries as in clubManagerBackLines2005.py, eng.1,
  team 371, prefix WestHam.
* https://www.11v11.com/teams/west-ham-united/tab/{matches,players}/season/2006/
  saved as sheets and squad. Save each linked report as match<ID> (league)
  or cup<ID> (cups) using the numeric ID at the end of the URL.
* Save all 43 links in the players table as profile<ID>.
* BBC Sport reports as named in LOANS below. Save skyNice from
  https://www.skysports.com/football/news/2362810/nice-move-for-bellion.
For prices use --players and --values from player-scores v679 plus
the eng.1 ESPN athlete 19091.dob as in clubManagerBackLines2005.py.
For --squad, also save the following career profiles in --records:
* https://en.wikipedia.org/wiki/Tom%C3%A1%C5%A1_%C5%98epka as fullback.
* https://en.wikipedia.org/wiki/Hayden_Mullins as midd.
"""
import argparse
import csv
import json
import re
from collections import Counter
from datetime import datetime
from html import unescape
from pathlib import Path

# news.bbc.co.uk/sport2/hi/football/teams/<path>.stm
LOANS = {
    'bywater': ('c/coventry_city/4743351', '3 August 2005', 'Bywater seals Coventry loan move'),
    'wolves': ('w/wolverhampton_wanderers/4668298', '31 January 2006', 'Wolves snap up Aliadiere on loan'),
    'recall': ('w/west_ham_utd/4361106', '20 October 2005', 'Hammers recall Bywater from loan'),
    'bellion': ('w/west_ham_utd/4159424', '17 August 2005', 'West Ham clinch Bellion loan deal'),
    'ali': ('w/west_ham_utd/4184190', '25 August 2005', 'West Ham seal Aliadiere loan deal'),
    'cobblers': ('n/northampton_town/4254102', '16 September 2005', 'Cobblers tie up Mikolanda loan'),
}
# The two sources spell these names differently. Check unique names, numeric
# IDs and shirt numbers together. Repka and Scaloni both wore number two.
ALIASES = {'Tomáš Repka': 'Tomas Repka', 'James M Collins': 'James Collins', 'Jimmy Walker': 'James Walker'}
EXTRA = {'2005-10-29': {'Roy Carroll'}, '2006-05-01': {'Matthew Etherington'}}
WINTER = {'Lionel Scaloni', 'Dean Ashton', 'Yaniv Katan'}


def clean(raw):
    return ' '.join(unescape(re.sub('<[^>]+>', '', raw)).split())


def name(raw):
    text = clean(raw)
    return ALIASES.get(text, text)


def register(records):
    team = {}
    for row in re.findall('<tr>(.*?)</tr>', (records / 'squad').read_text(), re.S):
        link = re.search('href="/players/[^"]+-(\\d+)/"', row)
        if not link:
            continue
        shirt, _, player, starts, subs, *_ = re.findall('<td[^>]*>(.*?)</td>', row, re.S)
        player = name(player)
        assert player not in team
        team[player] = (link[1], clean(shirt), int(clean(starts) or 0), int(clean(subs) or 0))
    assert len(team) == len({v[0] for v in team.values()}) == 43
    assert {p for p, (_, shirt, *_) in team.items() if shirt == '2'} == {'Tomas Repka', 'Lionel Scaloni'}
    return team


def schedule(records, league):
    results = {}
    with league.open(encoding='latin-1') as f:
        for row in csv.DictReader(f):
            if 'West Ham' in (row['HomeTeam'], row['AwayTeam']):
                day = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat()
                results[day] = (row['HomeTeam'] == 'West Ham', row['FTHG'] + '-' + row['FTAG'])
    assert len(results) == 38
    fixtures = {}
    for row in re.findall('<tr>(.*?)</tr>', (records / 'sheets').read_text(), re.S):
        link = re.search('href="/matches/[^"]+-(\\d+)/"', row)
        if not link:
            continue
        when, pairing, _, score, competition = map(clean, re.findall('<td[^>]*>(.*?)</td>', row, re.S))
        day = datetime.strptime(when, '%d %b %Y').date().isoformat()
        league_game = competition == 'Premier League'
        home = pairing.startswith('West Ham United v ')
        assert day not in fixtures and league_game == (day in results)
        if league_game:
            assert results[day] == (home, score), (day, results[day], score)
        report = records / (('match' if league_game else 'cup') + link[1])
        fixtures[day] = (report.read_text(), competition, home, pairing)
    assert Counter(row[1] for row in fixtures.values()) == {'Premier League': 38, 'League Cup': 2, 'FA Cup': 7}
    return fixtures


def match(day, data, team):
    raw, _, home, pairing = data
    title = re.search('<h1>([^<]+)</h1>', raw)[1]
    teams, played = title.rsplit(', ', 1)
    assert teams == pairing and datetime.strptime(played, '%d %B %Y').date().isoformat() == day
    # The page has a second, single-team rendering below the desktop columns.
    side = 'home lineup' if home else 'lineup away'
    body = next(block for block in reversed(raw.split(f'<div class="{side}">'))
                if '<h4>Starting lineup:</h4>' in block[:128])
    lines = re.split('<!-- end|<h4>Substitutions:|<h4>Cards:', body, maxsplit=1)[0]
    first = set()
    for key, label in re.findall('href="/players/[^"]+-(\\d+)/">([^<]+)</a>', lines):
        player = name(label)
        assert team[player][0] == key and player not in first
        first.add(player)
    subs = [name(p) for p in re.findall('class="substitute">(.*?)</span>', body, re.S)]
    assert len(first) == 11 and len(subs) == len(set(subs)) <= 3 and first.isdisjoint(subs), day
    assert set(subs) <= set(team)
    return first, set(subs)


def check_league(records, team, matches):
    events = json.loads((records / 'WestHam.schedule').read_text())['events']
    assert len(events) == len(matches) == len({e['id'] for e in events}) == 38
    assert {e['date'][:10] for e in events} == set(matches)
    ids = {}
    for event in events:
        day = event['date'][:10]
        first, subs = matches[day]
        data = json.loads((records / f"WestHam{event['id']}.rows").read_text())
        rows, = (r['roster'] for r in data['rosters'] if r['team']['id'] == '371')
        for row in rows:
            player = row['athlete']['displayName']
            key = row['athlete']['id']
            assert ids.setdefault(player, key) == key and row['jersey'] == team[player][1], (day, player)
        listed = [r['athlete']['displayName'] for r in rows if r['starter']]
        assert sorted(listed) == sorted(first | EXTRA.get(day, set())), (day, listed)
        assert first.isdisjoint(EXTRA.get(day, set()))
        assert sorted(r['athlete']['displayName'] for r in rows if r.get('subbedIn')) == sorted(subs), day
    assert len(ids) == len(set(ids.values())) == 29
    print('36 league sheets agree. Excluded Roy Carroll on 29 October and Matthew Etherington on 1 May.')


def transfers(records, path, all_games):
    for filename, (_, date, title) in LOANS.items():
        story = clean((records / filename).read_text(encoding='latin-1'))
        assert date in story and title in story, filename
    with path.open() as f:
        rows = [r for r in csv.DictReader(f) if r['year'] == '2005' and r['club_name'] == 'West Ham United']
    incoming = {r['player_name']: r for r in rows if r['transfer_movement'] == 'in'
                and not r['fee'].startswith('End of loan')}
    assert {p for p, r in incoming.items() if r['transfer_period'] == 'Winter'} == WINTER
    assert {p: r['club_involved_name'] for p, r in incoming.items()
            if r['fee'] == 'loan transfer' and r['transfer_period'] == 'Summer'} == {
        'David Bellion': 'Man Utd', 'Jérémie Aliadière': 'Arsenal',
    }
    assert {p: incoming[p]['club_involved_name'] for p in (
        'Yossi Benayoun', 'Paul Konchesky', 'Roy Carroll', 'Shaka Hislop',
    )} == {'Yossi Benayoun': 'Racing', 'Paul Konchesky': 'Charlton', 'Roy Carroll': 'Man Utd', 'Shaka Hislop': 'Portsmouth'}
    assert any(row['player_name'] == 'Stephen Bywater' and row['transfer_movement'] == 'out'
               and row['club_involved_name'] == 'Coventry' and row['fee'] == 'loan transfer' for row in rows)
    assert all(not WINTER.intersection(first | subs) for day, (first, subs) in all_games.items() if day < '2006')
    # The March sheet only lists Bywater on the bench. His sole game was in November.
    assert [d for d, (first, subs) in all_games.items() if 'Stephen Bywater' in first | subs] == ['2005-11-05']
    assert 'Stephen Bywater' in all_games['2005-11-05'][1]
    # The profile for Aliadiere ends in December. Two match sources still
    # list him as an unused substitute against Chelsea on 2 January.
    chelsea = (records / 'match222125').read_text()
    assert 'Unused substitutes:</b> Shaka Hislop, Clive Clarke and Jeremie Aliadiere' in chelsea
    assert 'David Bellion' in all_games['2006-01-02'][1]
    event, = (e for e in json.loads((records / 'WestHam.schedule').read_text())['events']
              if e['date'][:10] == '2006-01-02')
    report = json.loads((records / f"WestHam{event['id']}.rows").read_text())
    bench, = (p for r in report['rosters'] if r['team']['id'] == '371'
              for p in r['roster'] if p['athlete']['id'] == '8033')
    assert not bench['starter'] and not bench.get('subbedIn')
    ends = {r['player_name']: r['fee'] for r in rows if r['transfer_movement'] == 'out'
            and r['transfer_period'] == 'Winter' and r['fee'].startswith('End of loan')}
    assert ends == {'David Bellion': 'End of loanJan 8, 2006', 'Jérémie Aliadière': 'End of loanJan 30, 2006'}
    sky = (records / 'skyNice').read_text()
    assert '9 January 2006' in sky and 'David Bellion has returned to France to join Ligue 1 side Nice on loan.' in sky
    print('Confirmed two summer loans in, one keeper recall and three winter arrivals.')
    print('Both loan forwards listed on 2 January. Nice move by 9 January and Wolves by 31 January.')


def opening(records, team, games, league):
    # A registered player can be unavailable on loan. Check that first. The
    # Luke Chadwick profile has a conflicting West Ham end date but his Stoke
    # loan overlaps September, and Behcet has no West Ham entry on his profile.
    left = {'Malky Mackay', 'Steve Lomas', 'Youssef Sofiane'}
    away = {
        'Moses Ashikodi': 'Gillingham', 'Trent McClenahan': 'Milton Keynes Dons',
        'Sekou Baradji': 'Reading', 'Darren Blewitt': 'Hereford United',
        'Darren Behcet': 'Cambridge United', 'Stephen Bywater': 'Coventry City',
        'Luke Chadwick': 'Stoke City',
    }
    present = {}
    loans = set()
    day = datetime(2005, 9, 1)
    dates = r'(\d\d [A-Z][a-z]{2} \d{4})'
    for player, (key, shirt, *_) in team.items():
        profile = (records / f'profile{key}').read_text()
        assert name(re.search('<title>(.*?) Football Player', profile)[1]) == player
        rows = [clean(row) for row in re.findall('<tr[^>]*>(.*?)</tr>', profile, re.S)]
        spans = []
        for row in rows:
            match = re.fullmatch(r'(.+?) ' + dates + ' ' + dates + r'(?: ([LT]))?', row)
            if match:
                start, end = (datetime.strptime(match[n], '%d %b %Y') for n in (2, 3))
                spans.append((match[1], start, end, match[4]))
        active = [(club, kind) for club, start, end, kind in spans if start <= day <= end]
        lent = [club for club, kind in active if kind == 'L' and club != 'West Ham United']
        if player in away:
            assert lent == [away[player]], (player, active)
            continue
        assert not lent, player
        home = [(start, end) for club, start, end, _ in spans if club == 'West Ham United']
        if player in left:
            assert max(end for _, end in home) < day
        elif player in WINTER:
            assert min(start for start, _ in home).strftime('%Y-%m') == '2006-01'
        else:
            parents = {'David Bellion': 'Manchester United', 'Jeremie Aliadiere': 'Arsenal'}
            if player in parents:
                assert Counter(active) == Counter([(parents[player], None), ('West Ham United', 'L')]), active
                loans.add(player)
            else:
                assert active == [('West Ham United', None)], (player, active)
            assert shirt and shirt not in present.values()
            present[player] = shirt
        if player in ('Carl Fletcher', 'Petr Mikolanda'):
            destination = 'Watford' if player == 'Carl Fletcher' else 'Northampton Town'
            moved, = (start for club, start, _, kind in spans if club == destination and kind == 'L')
            assert moved == datetime(2005, 9, 14 if destination == 'Watford' else 16)
    assert len(present) == 30 and loans == {'Jeremie Aliadiere', 'David Bellion'}
    played = {p for first, subs in games.values() for p in first | subs}
    assert set(present) - played == {'Matt Reed', 'Petr Mikolanda'}
    assert played - set(present) == WINTER | {'Stephen Bywater'}
    assert sum(len(first & present.keys()) for first, _ in league.values()) == 394
    assert sum(len(first & present.keys()) for first, _ in games.values()) == 485
    print('43 profiles. 30 available including two loan signings, seven away, three gone and three winter arrivals.')
    print('394 league starts and 91 cup starts by opening players.')
    return present


def check_prices(records, team, player_file, value_file):
    # Quoted club is the club at the date of assessment. It is not necessarily
    # the team holding the player by September. Values here are in euros.
    quoted = {
        '3115': ('David Bellion', '2005-02-11', 2250000, 'Manchester United'),
        '3266': ('Jeremie Aliadiere', '2005-01-07', 1250000, 'Arsenal FC'),
        '3296': ('Paul Konchesky', '2004-12-28', 3500000, 'Charlton Athletic'),
        '3534': ('Roy Carroll', '2005-02-10', 2500000, 'Manchester United'),
        '3698': ('Anton Ferdinand', '2004-10-04', 350000, 'West Ham United'),
        '3788': ('Matthew Etherington', '2004-10-04', 1000000, 'West Ham United'),
        '4205': ('Bobby Zamora', '2004-10-04', 3500000, 'West Ham United'),
        '7858': ('Yossi Benayoun', '2004-10-04', 4000000, 'Racing Santander'),
        '12691': ('James Collins', '2005-04-08', 600000, 'Cardiff City'),
        '12709': ('Danny Gabbidon', '2005-04-08', 600000, 'Cardiff City'),
        '15838': ('Elliott Ward', '2004-10-04', 50000, 'Peterborough United'),
        '31835': ('Mark Noble', '2005-06-23', 800000, 'West Ham United'),
        '31883': ('Hogan Ephraim', '2005-06-24', 50000, 'Unknown'),
    }
    with player_file.open() as f:
        players = {r['player_id']: r for r in csv.DictReader(f) if r['player_id'] in quoted}
    assert players.keys() == quoted.keys()
    for key, row in players.items():
        player = quoted[key][0]
        assert row['name'].replace('é', 'e').replace('è', 'e') == player
        profile = (records / ('profile' + team[player][0])).read_text()
        birth = re.search('Date of birth</b></td><td>([^<]+)', profile)[1]
        dob = datetime.strptime(birth, '%d %B %Y').date().isoformat()
        if player == 'Yossi Benayoun':
            # Two sources say May 5, 11v11 says June 6. Both give the same
            # age in this edition. Record the disagreement explicitly.
            athlete = json.loads((records / '19091.dob').read_text())
            assert (athlete['id'], athlete['displayName'], athlete['citizenship']) == ('19091', player, 'Israel')
            assert dob == '1980-06-06' and athlete['displayDOB'] == '5/5/1980'
            dob = '1980-05-05'
        assert dob == row['date_of_birth'][:10], (player, dob)
    latest = {}
    with value_file.open() as f:
        for row in csv.DictReader(f):
            key, date = row['player_id'], row['date']
            if key in quoted and date < '2005-09-01':
                quote = (date, int(row['market_value_in_eur']), row['current_club_name'])
                if key in latest and date == latest[key][0]:
                    assert quote == latest[key], (key, quote)
                if key not in latest or date > latest[key][0]:
                    latest[key] = quote
    assert latest == {key: item[1:] for key, item in quoted.items()}
    print('13 pre-September valuations. Benayoun birth dates conflict, both imply the same age.')
    return {player: price for player, _, price, _ in quoted.values()}


def check_squad(records, team, present, prices):
    source = Path('src/data/clubManagerWestHam2005.ts').read_text()
    players = re.findall(r'^  \{ shirt: (\d+), (.*?) \},$', source, re.M)
    assert len(players) == len(present)
    fields = {shirt: {key: label or number for key, label, number in
                      re.findall(r"(\w+): (?:'([^']*)'|(\d+))", row)} for shirt, row in players}
    assert fields.keys() == set(present.values())
    names = {'James Walker': 'Jimmy Walker', 'Jeremie Aliadiere': 'Jérémie Aliadière'}
    countries = {
        'English': 'England', 'French': 'France', 'Welsh': 'Wales', 'Scottish': 'Scotland',
        'Irish': 'Ireland', 'Czech': 'Czech Republic', 'Northern Irish': 'Northern Ireland',
        'Israeli': 'Israel', 'Trinidadian / Tobagonian': 'Trinidad and Tobago',
    }
    parents = {'David Bellion': ('Manchester United', '2006-01-09'), 'Jeremie Aliadiere': ('Arsenal', '2006-01-31')}
    for player, shirt in present.items():
        key = team[player][0]
        profile = (records / f'profile{key}').read_text()
        rows = [clean(t.replace('</td>', ' </td>')) for t in re.findall('<tr[^>]*>(.*?)</tr>', profile, re.S)]
        birth, = (r for r in rows if r.startswith('Date of birth '))
        nation, = (r[len('Nationality '):] for r in rows if r.startswith('Nationality '))
        row = fields[shirt]
        assert (row['profile'], row['name']) == (key, names.get(player, player)), player
        assert (row['nation'], int(row['age'])) == (countries[nation], 2004 - int(birth[-4:])), player
        assert int(row.get('priceEur', 0)) == prices.get(player, 0), player
        assert (row.get('parent'), row.get('endDate')) == parents.get(player, (None, None)), player
        assert ("other: ['RB']" in dict(players)[shirt]) == (player in ('Tomas Repka', 'Hayden Mullins')), player
    assert 'Řepka move to right-back' in clean((records / 'fullback').read_text())
    assert 'played as a sweeper and at right-back' in clean((records / 'midd').read_text())
    print('30 game profiles, shirts, nations, ages, valuations, loan parents and two right-back options checked.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['records', 'league', 'transfers']:
        parser.add_argument('--' + arg, type=Path, required=True)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    parser.add_argument('--squad', action='store_true', help='Check the game roster against the profiles and quotes.')
    args = parser.parse_args()
    if args.squad and not args.players:
        parser.error('Supply both player and value files to audit the game squad.')
    if bool(args.players) != bool(args.values):
        parser.error('Supply both player and value files to audit prices.')
    team = register(args.records)
    fixtures = schedule(args.records, args.league)
    games = {day: match(day, data, team) for day, data in fixtures.items()}
    league = {day: sheet for day, sheet in games.items() if fixtures[day][1] == 'Premier League'}
    check_league(args.records, team, league)
    starts = Counter(p for first, _ in games.values() for p in first)
    appearances = Counter(p for _, subs in games.values() for p in subs)
    assert (sum(starts.values()), sum(appearances.values()), len(starts | appearances)) == (517, 130, 32)
    assert sum(len(subs) for _, subs in league.values()) == 104
    for player, (_, _, first, subs) in team.items():
        assert (starts[player], appearances[player]) == (first, subs), player
    assert {p for p in starts | appearances if all(p not in a | b for a, b in league.values())} == {
        'Hogan Ephraim', 'Chris Cohen', 'Tony Stokes', 'Gavin Williams',
    }
    print('32 player totals match. League 418 starts and 104 subs. Cups 99 starts and 26 subs.')
    transfers(args.records, args.transfers, games)
    present = opening(args.records, team, games, league)
    if args.players:
        prices = check_prices(args.records, team, args.players, args.values)
        if args.squad:
            check_squad(args.records, team, present, prices)


if __name__ == '__main__':
    main()
