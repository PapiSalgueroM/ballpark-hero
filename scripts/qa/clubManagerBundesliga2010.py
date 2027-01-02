"""Audit 2010-11 Bundesliga starts for the five clubs added after the Bari edition.

Run with a cached ESPN directory. Use <team>.schedule (events),
<event>.json.gz (rosters and keyEvents), and <athlete>.dob. The sources
are the ger.1 endpoints described in clubManagerBackLines2010.py.
In each FOLDERS directory save the 2010-11 DFB Bundesliga and DFB-Pokal
team pages as team10 and teamCup. Use the datencenter.dfb.de paths in
clubManagerLeverkusen2005.py for 2010-2011 and hannover-96, 1-fsv-mainz-05,
1-fc-nuernberg, 1-fc-koeln and fc-st-pauli. Save the league game links
as dfb/<match number>.gz and profiles 229592 and 106697 as p<ID>.gz.
In Hannover/ save www.kicker.de/hannover-96/spielplan/bundesliga/2010-11 as
spielplan and the /aufstellung links for rounds 2 to 11 as elf<round>.gz.
For the edition check, include the p<ID>.gz profiles of the 35 additions and
pass the ewenme 1-bundesliga.csv and uncompressed player-scores v679 players
and valuations CSVs after the sheet directory.
"""
import ast
from collections import Counter, defaultdict
import csv
from datetime import datetime
import gzip
from html import unescape
import json
from pathlib import Path
import re
import sys

from clubManagerBackLines2010 import normal, sheet
from clubManagerLeverkusen2005 import date, read
from clubManagerUdinese2010 import POSITIONS

CLUBS = {'Hannover 96': '2428', 'Mainz': '2950', 'Nürnberg': '269', 'Köln': '122', 'St. Pauli': '270'}
REPEATS = {
    ('296967', '2428'): (2700, '117278', '85462'),
    ('297126', '122'): (5021, '136798', '121222'),
}


FOLDERS = {
    'Hannover 96': 'Hannover', 'Mainz': 'Mainz', 'Nürnberg': 'Nurnberg',
    'Köln': 'Koln', 'St. Pauli': 'Pauli',
}


def registry(source):
    """Only players with a linked DFB ID. Unlinked records cannot prove a match."""
    part = re.split(r'>\s*Torwart\s*<', source)[1].split('Vereinsspielplan')[0]
    people = {}
    for item in part.split('</tr>'):
        profile = re.search(r'/profil/(\d+)\?', item)
        if not profile or '(bis ' not in item:
            continue
        row = ' '.join(unescape(re.sub('<[^>]+>', ' ', item)).split())
        name, start, end, dob = re.fullmatch(
            r'(?:\d+ )?([^()]+?) (?:\(ab ([\d.]+)\) )?\(bis ([\d.]+)\) ([\d.]+)', row
        ).groups()
        key = profile[1]
        assert key not in people
        people[key] = (name, date(start) if start else '', date(end), date(dob))
    return people


def check_stoppelkamp(folder, n):
    schedule = (folder / 'spielplan').read_text()
    links = list(dict.fromkeys(re.findall(r'href="(/[^"]*bundesliga-\d+/analyse)"', schedule)))
    assert len(links) == 34 and 2 <= n <= 11
    pitch = read(folder / f'elf{n}.gz')
    assert links[n - 1].replace('analyse', 'aufstellung') in pitch
    cards = re.findall(r'data-tactical="(\d+)" href="/([^/]+)/spieler/bundesliga/2010-11/hannover-96"', pitch)
    assert len(cards) == 11
    assert [slot for slot, player in cards if player == 'moritz-stoppelkamp'] == ['72' if n == 5 else '82']


def dfb_starts(directory, club, days):
    folder = directory / FOLDERS[club]
    source = (folder / 'team10').read_text()
    people = registry(source)
    assert people == registry((folder / 'teamCup').read_text())
    months = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
    starts, fixtures = defaultdict(set), set()
    for n in range(1, 35):
        url, = set(re.findall('href="([^"]*/' + str(n) + '-spieltag/[^"]+)"', source))
        doc = read(directory / 'dfb' / (url.rsplit('-', 1)[1] + '.gz'))
        assert url in doc
        d, month, year = re.search(r'(\d+)\. (\w+) (201[01]), \d\d:\d\d Uhr', doc).groups()
        day = f'{year}-{months.index(month) + 1:02}-{int(d):02}'
        assert day in days and day not in fixtures
        fixtures.add(day)
        side, = [s for s in ('home', 'away')
                 if re.search('lineup-person--' + s + r'">\s*<img[^>]+alt="[^"]*' + club, doc)]
        first = re.findall('lineup-person--' + side + r'">\s*<a href="[^"]*/profil/(\d+)[?"]', doc)[:11]
        assert len(set(first)) == 11
        if club == 'Hannover 96' and '22386' in first:
            assert people['22386'][0] == 'Moritz Stoppelkamp'
            check_stoppelkamp(folder, n)
        for key in first:
            # A January start by a youth player absent from the season register
            # confirms an appearance, never a September registration.
            if key not in people:
                assert (club, key, day) == ('Nürnberg', '229592', '2011-01-29')
                assert 'Markus Mendler (07.01.1993)' in read(directory / 'p229592.gz')
            else:
                assert people[key][1] <= day <= people[key][2]
            starts[key].add(day)
    assert fixtures == days
    return people, starts


def match_players(directory, club, games, starts):
    people, recorded = dfb_starts(directory, club, {g['date'][:10] for g in games})
    linked, opening = set(), set()
    for key, days in starts.items():
        p = json.loads((directory / (key + '.dob')).read_text())
        assert p['id'] == key
        birthday = datetime.strptime(p['displayDOB'], '%d/%m/%Y').date().isoformat()
        if key == '153007':
            assert club == 'Nürnberg' and birthday == '1993-01-07'
            dfb = '229592'
        elif key == '127393':
            # Both identify Jajalo on the same 24 dates but disagree by one day.
            # Keep him out of automatic role changes until the discrepancy is settled.
            assert club == 'Köln' and p['displayName'] == 'Mato Jajalo' and birthday == '1988-05-25'
            dfb = '106697'
            assert people[dfb][0] == 'Mato Jajalo' and people[dfb][3] == '1988-05-24'
            assert 'Mato Jajalo (24.05.1988)' in read(directory / 'p106697.gz')
            assert len(days) == 24
        else:
            dfb, = [k for k, dates in recorded.items()
                    if dates == days and k in people and people[k][3] == birthday]
            if people[dfb][1] <= '2010-09-01' <= people[dfb][2]:
                opening.add(key)
        assert dfb not in linked and recorded[dfb] == days
        linked.add(dfb)
    assert linked == recorded.keys()
    print(club, len(linked), 'starters matched on all dates,', len(opening), 'eligible for September review')
    return opening


def starters(directory, event, team):
    with gzip.open(directory / (event + '.json.gz')) as f:
        data = json.load(f)
    # Each pair has different event IDs but the same clock and players.
    # Collapse only the documented repeats. The ordinary sheet checks then
    # require the roster links in both directions and legal substitutions.
    pair = REPEATS.get((event, team))
    if pair:
        hits = [action for action in data['keyEvents']
                if action.get('team', {}).get('id') == team
                and action['type']['text'] == 'Substitution'
                and (action['clock']['value'], *(p['athlete']['id'] for p in action['participants'])) == pair]
        assert len(hits) == 2 and hits[0]['id'] != hits[1]['id']
        data['keyEvents'].remove(hits[1])
    return sheet(data, event, team, set())


def audit(directory):
    base = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerEra2010.ts').read_text()
    fixtures, seen = {}, set()
    for club, team in CLUBS.items():
        games = json.loads((directory / (team + '.schedule')).read_text())['events']
        assert len({g['id'] for g in games}) == len(games) == 34
        roles = defaultdict(Counter)
        starts = defaultdict(set)
        for g in games:
            event = g['id']
            assert '2010-08' <= g['date'][:7] <= '2011-05'
            assert fixtures.setdefault(event, g['date']) == g['date']
            if (event, team) in REPEATS:
                seen.add((event, team))
            for player in starters(directory, event, team):
                starts[player['athlete']['id']].add(g['date'][:10])
                position = player['position']['abbreviation']
                roles[player['athlete']['id']][POSITIONS.get(position, position)] += 1
        assert sum(sum(r.values()) for r in roles.values()) == 374
        opening = match_players(directory, club, games, starts)
        # Require a unique same-name and same-age match within the club.
        # Leave spelling conflicts and unconfirmed players for separate research.
        identities = defaultdict(list)
        for key in sorted(opening):
            p = json.loads((directory / (key + '.dob')).read_text())
            assert p['id'] == key
            if p.get('displayDOB'):
                birth = int(p['displayDOB'].split('/')[-1])
                identities[normal(p['displayName']), 2009 - birth].append(key)
        block = base.split("  '" + club + "': [")[1].split('  ],')[0]
        roster = re.findall(r"n: '([^']+)', p: '([A-Z]+)', a: (\d+)", block)
        assert len(roster) == block.count('n: ')
        matched, additions = {}, 0
        for name, position, age in roster:
            keys = identities[normal(name), int(age)]
            if len(keys) != 1:
                continue
            actual = roles[keys[0]]
            matched[name] = dict(actual)
            additions += len(set(actual) - {position})
        if club == 'Hannover 96':
            assert matched['Moritz Stoppelkamp'] == {'RM': 9, 'RW': 1}
        print(club, '374 starts,', len(matched), 'matching names and ages,', additions, 'other roles to review')
        yield club, matched
    assert len(fixtures) == 150 and seen == REPEATS.keys()


LEAGUE = ('Borussia Dortmund|Bayer Leverkusen|Bayern Munich|Hannover 96|Mainz|Nürnberg|Kaiserslautern|'
          'Hamburg|Freiburg|Köln|Hoffenheim|Stuttgart|Werder Bremen|Schalke 04|Wolfsburg|Gladbach|'
          'Eintracht Frankfurt|St. Pauli').split('|')
PARENTS = {'Bayer Leverkusen': 'Bay. Leverkusen', 'Stuttgart': 'VfB Stuttgart',
           'Köln': '1. FC Köln', 'Schalke 04': 'FC Schalke 04', 'Bochum': 'VfL Bochum'}
BORROWERS = {'Hannover 96': 'Hannover 96', 'Mainz': '1.FSV Mainz 05', 'Nürnberg': '1.FC Nuremberg',
             'Köln': '1. FC Köln', 'St. Pauli': 'FC St. Pauli'}


def loan_terms(source, borrowers):
    with source.open() as f:
        rows = [r for r in csv.DictReader(f) if r['player_name'] in borrowers]
    for name, (team, owner) in borrowers.items():
        club, parent = BORROWERS[team], PARENTS.get(owner, owner)
        if team == 'St. Pauli':
            # Pauli were in the second tier when the players went back.
            # Use the top-flight parent for both ends of each loan.
            lender = 'Bayer 04 Leverkusen' if owner == 'Bayer Leverkusen' else parent
            relevant = [r for r in rows if r['player_name'] == name
                        and r['club_name'] == lender and r['club_involved_name'] == club]
            incoming = 'out'
        else:
            relevant = [r for r in rows if r['player_name'] == name
                        and r['club_name'] == club and r['club_involved_name'] == parent]
            incoming = 'in'
        assert any(r['transfer_movement'] == incoming and r['year'] in ('2009', '2010')
                   and r['fee'].lower().startswith('loan') for r in relevant), name
        end = '2012' if name in ('Carlos Zambrano', 'Jens Hegeler') else '2011'
        assert any(r['transfer_movement'] != incoming and r['year'] == end
                   and r['fee'] == 'End of loanJun 30, ' + end for r in relevant), name
    assert len(borrowers) == 14


def check_table(directory, transfers, people, values):
    from clubManagerBologna2010 import prices
    from clubManagerSerieA2010 import check_estimates
    root = Path(__file__).resolve().parents[2] / 'src/data'
    raw = (root / 'clubManagerBundesliga2010.ts').read_text()
    rows = ast.literal_eval('{' + raw.split('Row[]>> = {')[1].split('};')[0].replace('null', 'None') + '}')
    assert rows.keys() == CLUBS.keys()
    quotes, loans, seen = {}, {}, set()
    estimates = retained = extra = 0
    for club, group in rows.items():
        team = CLUBS[club]
        doc = (directory / FOLDERS[club] / 'team10').read_text()
        records = registry(doc)
        assert len({r[1] for r in group}) == len({r[2] for r in group}) == len(group)
        games = json.loads((directory / (team + '.schedule')).read_text())['events']
        # Reconcile the precise positions for each identifier. The exception
        # for Jajalo in match_players must never infer any extra positions.
        _, played = dfb_starts(directory, club, {g['date'][:10] for g in games})
        starts, roles = defaultdict(set), defaultdict(set)
        for game in games:
            for p in starters(directory, game['id'], team):
                key = p['athlete']['id']
                starts[key].add(game['date'][:10])
                pos = p['position']['abbreviation']
                roles[key].add(POSITIONS.get(pos, pos))
        by_id = {}
        for key, days in starts.items():
            if key in ('153007', '127393'):
                continue
            profile = json.loads((directory / (key + '.dob')).read_text())
            birth = datetime.strptime(profile['displayDOB'], '%d/%m/%Y').date().isoformat()
            dfb, = [k for k, dates in played.items() if dates == days and k in records and records[k][3] == birth]
            by_id[dfb] = roles[key]
        guesses = {}
        for row in group:
            ident, number, name, position, nation, age, cost = row[:7]
            other = row[7] if len(row) > 7 else []
            k = str(ident)
            assert k not in seen and k in records
            seen.add(k)
            assert re.search(fr'<td>{number}</td>\s*<td>\s*<a href="[^"]*/profil/{k}\?', doc)
            full, start, end, born = records[k]
            assert start <= '2010-09-01' <= end
            assert normal(name) == normal({179: 'Pedro Geromel', 111486: 'Adam Matuschyk'}.get(ident, full))
            assert age == 2009 - int(born[:4]) + int(born.endswith('-01-01'))
            assert sorted(other) == sorted(by_id.get(k, set()) - {position}), name
            extra += len(other)
            if len(row) == 9:
                loans[name] = (club, row[8])
            if cost is None:
                retained += 1
                continue
            if ident in (273, 2820):
                assert position == ('GK' if ident == 273 else 'ST')
                assert name in ('Alexander Stephan', 'Rubin Okotie')
            else:
                assert position in by_id[k]
            profile = ' '.join(re.sub('<[^>]+>', ' ', read(directory / f'p{k}.gz')).split())
            birthday, country = re.search(r'Geburtstag: ([\d.]+) Nation: (\S+)', profile).groups()
            assert date(birthday) == born
            assert nation == {
                'Deutschland': 'Germany', 'Schweiz': 'Switzerland', 'Portugal': 'Portugal',
                'Dänemark': 'Denmark', 'Slowakei': 'Slovakia', 'Österreich': 'Austria',
                'Schweden': 'Sweden', 'Israel': 'Israel', 'Kroatien': 'Croatia', 'Brasilien': 'Brazil',
                'Kanada': 'Canada',
            }[country]
            if isinstance(cost, list):
                quotes[cost[0]] = (normal(name), born, nation, cost[1])
            else:
                guesses[ident] = (position, age, cost)
        check_estimates(guesses, club, LEAGUE)
        estimates += len(guesses)
        for absent in ('Benny Hoose', 'Niklas Hörber'):
            assert absent not in doc and all(p[2] != absent for p in group)
    assert (len(seen), retained, len(quotes), estimates, extra) == (107, 72, 18, 17, 141)
    loan_terms(transfers, loans)
    prices(people, values, quotes)
    print('107 players, 141 additional positions, 14 loans, 72 retained prices, 18 quotes, 17 estimates')


if __name__ == '__main__':
    result = dict(audit(Path(sys.argv[1])))
    print('170 team sheets, 1870 starts, 150 games')
    if len(sys.argv) != 2:
        check_table(*map(Path, sys.argv[1:]))
