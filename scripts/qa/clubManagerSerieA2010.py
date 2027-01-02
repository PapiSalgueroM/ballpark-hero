"""Reconcile two Serie A clubs for 2010/11, without a live request.

--records holds BDFutbol (Spanish) tita2010-11.html.gz, t2010-11<team>.html.gz,
j<player>.html.gz and p<match>.html.gz as in clubManagerAscoli2005.py.
Add ESPN ita.1 <club>.schedule and <club><event>.rows as in
clubManagerBackLines2010.py. --transfers takes ewenme/transfers serie-a.csv.
A season appearance is not evidence of a summer registration.
"""
import ast
import re
from datetime import datetime
from statistics import median
import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

from clubManagerBackLines2010 import TEAMS, sheet, normal
from clubManagerMessina2005 import recorded_players, recorded_sheets, read_gzip, plain


# ESPN athlete to BDFutbol player. Include everyone who came off the bench.
# Names checked against the full names on the team and profile pages.
PLAYERS = {
    '105777': (92787, 'Steve von Bergen'),
    '8128': (94116, 'Matteo Sereni'),
    '94335': (95311, 'Luis Jimenez'),
    '104399': (95338, 'Alessandro Diamanti'),
    '115371': (95375, 'Fabio Daprelá'),
    '121811': (95597, 'Davide Santon'),
    '10986': (95870, 'Antonio Filippini'),
    '29184': (95885, 'Davide Possanzini'),
    '24380': (95886, 'Erion Bogdani'),
    '102361': (95908, 'Francesco Antonioli'),
    '14158': (95913, 'Cristiano Zanetti'),
    '12031': (95916, 'Jonathan Zebina'),
    '11939': (95943, 'Davide Baiocco'),
    '11991': (95959, 'Luigi Piangerelli'),
    '55625': (95978, 'Stephen Appiah'),
    '13418': (96080, 'Giuseppe Colucci'),
    '29181': (96287, 'Riccardo Taddei'),
    '85719': (96315, 'Nicolas Cordova'),
    '14155': (96386, 'Igor Budan'),
    '14135': (96396, 'Luca Ceccarelli'),
    '14107': (96430, 'Andrea Caracciolo'),
    '24342': (96477, 'Gilberto Martínez'),
    '125003': (96550, 'Victor Mareco'),
    '30593': (96584, 'Alessandro Rosina'),
    '24978': (96592, 'Felipe'),
    '14129': (96599, 'Alex Calderoni'),
    '28546': (96631, 'Alessandro Budel'),
    '104341': (96792, 'Francesco Bega'),
    '27080': (96811, 'Simone Dallamano'),
    '44379': (96825, 'Davide Zoboli'),
    '44377': (96826, 'Marco Zambelli'),
    '36803': (96859, 'Paolo Sammarco'),
    '28433': (96875, 'Pietro Accardi'),
    '68256': (96931, 'Maurizio Lauro'),
    '68046': (96943, 'Paolo Dellafiore'),
    '83777': (97105, 'Fabio Caserta'),
    '87174': (97176, 'Éder'),
    '34292': (97255, 'Maximiliano Pellegrino'),
    '104468': (97259, 'Dominique Malonga'),
    '104380': (97332, 'Davide Lanzafame'),
    '104964': (97488, 'Ivan Fatic'),
    '86373': (97592, 'Panagiotis Kone'),
    '92560': (97593, 'Adam Vass'),
    '45274': (97594, 'Robert Feczesin'),
    '119082': (97596, 'Yuto Nagatomo'),
    '138847': (97597, 'Ezequiel Schelotto'),
    '120646': (97598, 'Marco Parolo'),
    '134438': (97599, 'Emanuele Giaccherini'),
    '125002': (97607, 'Gaetano Berardi'),
    '86384': (97608, 'Perparim Hetemaj'),
    '92096': (97624, 'Sebastian De Maio'),
    '97498': (97641, 'Yohan Benalouane'),
    '125006': (97645, 'Michele Arcari'),
    '142490': (97686, 'Jonathas'),
    '148700': (97687, 'Roope Riski'),
    '151649': (97697, 'Nicola Leali'),
    '126926': (97700, 'Nicolas Gorobsov'),
    '151997': (97701, 'Lorenzo Tassi'),
    '158148': (97702, 'Mase Nana Addo Welbeck'),
    '119385': (300125, 'Alejandro Rodriguez'),
    '129195': (400301, 'Odion Ighalo'),
}

# ESPN and BDFutbol agree on the keeper at Parma on opening day.
SHIRTS = {('2010-08-29', '304696', '8128'): (12, 22)}
CLUBS = {
    'Cesena': (3037, {5, 7, 19}, (418, 107, 159)),
    'Brescia': (3006, {14, 19, 26}, (418, 111, 155)),
}


def compare(records, club, conflicts, seen, appearances, roles):
    team, repeated, expected = CLUBS[club]
    league, espn = TEAMS[club]
    assert league == 'ita.1'
    shirts, totals = recorded_players(records, club, team, '2010-11')
    assert len(shirts) == 37
    assert {n for n, count in Counter(shirts.values()).items() if count > 1} == repeated
    fixtures = recorded_sheets(records, club, shirts, '2010-11')
    assert tuple(map(sum, zip(*totals.values()))) == expected
    for key, counts in totals.items():
        flags = Counter(match.get(key) for _, match in fixtures.values())
        assert tuple(flags[flag] for flag in 'SUB') == counts, key

    events = json.loads((records / (club + '.schedule')).read_text())['events']
    assert len(events) == len({event['id'] for event in events}) == 38
    assert {event['date'][:10] for event in events} == set(fixtures)
    for event in events:
        day, game = event['date'][:10], event['id']
        assert event['season']['year'] == 2010
        match, selection = fixtures[day]
        for key in selection:
            appearances[key].append(day)
        raw = json.loads((records / (club + game + '.rows')).read_text())
        starting = sheet(raw, game, espn, set(PLAYERS))
        roster = next(r['roster'] for r in raw['rosters'] if r['team']['id'] == espn)
        # A few events also carry inactive copies of subbed players.
        subs = [p for p in roster if p.get('active') and p.get('subbedIn')]
        for flag, rows in [('S', starting), ('U', subs)]:
            actual = set()
            for row in rows:
                athlete = row['athlete']['id']
                key, name = PLAYERS[athlete]
                assert row['athlete']['displayName'] == name, (game, athlete)
                assert key not in actual, (game, key)
                if flag == 'S':
                    roles[key].add(row['position']['abbreviation'])
                seen.add(athlete)
                actual.add(key)
                number = int(row['jersey'])
                if number != shirts[key]:
                    ref = day, game, athlete
                    assert SHIRTS[ref] == (number, shirts[key]), ref
                    conflicts.add(ref)
            assert actual == {k for k, role in selection.items() if role == flag}, (game, match, flag)
    print(club, '38 games, starts, subs used and unused', expected)
    return set(shirts)


def loans(path):
    with path.open(encoding='utf8') as stream:
        moves = [r for r in csv.DictReader(stream) if r['club_name'] in ('AC Cesena', 'Brescia Calcio')]
    arrivals = [r for r in moves if r['year'] == '2010' and r['transfer_period'] == 'Summer'
                and r['transfer_movement'] == 'in' and r['fee'].lower().startswith('loan')]
    assert len(arrivals) == 11 and all(r['club_name'] == 'AC Cesena' for r in arrivals)
    ends = {}
    for row in arrivals:
        name = row['player_name']
        exits = [r for r in moves if r['club_name'] == row['club_name'] and r['player_name'] == name
                 and r['club_involved_name'] == row['club_involved_name'] and r['transfer_movement'] == 'out'
                 and r['fee'].startswith('End of loan') and r['year'] in ('2010', '2011')]
        assert len(exits) == 1 and name not in ends, name
        ends[name] = exits[0]['fee'].removeprefix('End of loan')
    assert ends == {
        'Odion Ighalo': 'Dec 1, 2010', 'Panagiotis Tachtsidis': 'Dec 31, 2010',
        'Ezequiel Schelotto': 'Jan 24, 2011', 'Yuto Nagatomo': 'Jan 27, 2011',
        **dict.fromkeys(['Maximiliano Pellegrino', 'Igor Budan', 'Luis Jiménez', 'Gabriele Paonessa',
                         'Nicolás Gorobsov', 'Ivan Fatic', 'Fabio Caserta'], 'Jun 30, 2011'),
    }
    parents = {'Atalanta BC': 'Atalanta', 'Udinese Calcio': 'Udinese', 'US Palermo': 'Palermo'}
    assert any(r['player_name'] == 'Yuto Nagatomo' and r['fee'] == '€1.60m' and r['club_involved_name'] == 'FC Tokyo'
               and r['transfer_movement'] == 'in' and r['year'] == '2010' and r['transfer_period'] == 'Winter' for r in moves)
    print('11 incoming summer loans at Cesena, four returns before June. None at Brescia.')
    return {r['player_name'].replace('Ivan Fatic', 'Ivan Fatić'):
            (parents.get(r['club_involved_name'], r['club_involved_name']),
             datetime.strptime(ends[r['player_name']], '%b %d, %Y').date().isoformat()) for r in arrivals}



def check_estimates(rows, club, teams=None):
    # Repeat the original 2010 positional price method with each club's
    # unedited peers. Use a wider group only when fewer than six qualify.
    teams = teams or ('AC Milan|Inter Milan|Napoli|Udinese|Lazio|Roma|Juventus|Palermo|Fiorentina|Genoa|'
             'Chievo Verona|Parma|Catania|Cagliari|Cesena|Bologna|Lecce|Sampdoria|Brescia|Bari').split('|')
    base = Path(__file__).resolve().parents[2] / 'src/data/clubManagerEra2010.ts'
    raw = {}
    for team, block in re.findall(r"^  '(.+?)': \[\n(.*?)^  \],", base.read_text(), re.M | re.S):
        raw[team] = [(position, int(age), float(price)) for position, age, price in
                     re.findall(r"p: '([A-Z]+)', a: (\d+), v: ([0-9.]+),", block)]
        assert len(raw[team]) == block.count('{ n: '), team
    assert len(raw) == 98
    middle = {team: median(price for _, _, price in group) for team, group in raw.items() if group}
    lower = sorted(teams, key=lambda t: sum(price for _, _, price in raw[t]))[:10]
    for key, (role, age, expected) in rows.items():
        def ratios(group, tolerance):
            return [price / middle[team] for team in group for pos, years, price in raw[team]
                    if pos == role and abs(age - years) <= tolerance]
        for gap in range(2, 8):
            values = ratios(lower, gap)
            if len(values) >= 6:
                break
        if len(values) < 6:
            for gap in range(3, 8):
                values = ratios(raw, gap)
                if len(values) >= 6:
                    break
        assert len(values) >= 6, key
        assert expected == int(10 * middle[club] * median(values) + .5) / 10, key


def check_moves(path, appearances):
    with path.open(encoding='utf8') as stream:
        rows = [r for r in csv.DictReader(stream) if r['year'] in ('2010', '2011')]
    brescia = {(r['player_name'], r['club_involved_name'], r['transfer_movement'], r['transfer_period'])
               for r in rows if r['year'] == '2010' and r['club_name'] == 'Brescia Calcio'}
    assert ('Frank Kamalu', 'Brescia U19', 'in', 'Summer') in brescia
    assert ('Matteo Sereni', 'Torino', 'in', 'Summer') in brescia
    # Both transfers are marked summer. The keeper started 15 games in between.
    assert ('Matteo Sereni', 'Retired', 'out', 'Summer') in brescia
    assert {name for name, _, side, period in brescia if (side, period) == ('in', 'Winter')} == {
        'Jonathas', 'Pietro Accardi', 'Cristiano Zanetti', 'Davide Lanzafame', 'Juan Antonio',
    }
    nagatomo = Counter((r['year'], r['club_name'], r['club_involved_name'], r['transfer_movement'],
                        r['transfer_period'], r['fee']) for r in rows if r['player_name'] == 'Yuto Nagatomo')
    assert nagatomo == Counter([
        ('2010', 'AC Cesena', 'FC Tokyo', 'in', 'Summer', 'Loan fee:€30Th.'),
        ('2010', 'AC Cesena', 'FC Tokyo', 'out', 'Winter', 'End of loanJan 27, 2011'),
        ('2010', 'AC Cesena', 'FC Tokyo', 'in', 'Winter', '€1.60m'),
        ('2010', 'AC Cesena', 'Inter', 'out', 'Winter', 'Loan fee:€2.00m'),
        ('2010', 'FC Internazionale', 'Cesena', 'in', 'Winter', 'Loan fee:€2.00m'),
        ('2011', 'FC Internazionale', 'Cesena', 'out', 'Summer', 'End of loanJun 30, 2011'),
        ('2011', 'AC Cesena', 'Inter', 'out', 'Summer', '€4.50m'),
        ('2011', 'FC Internazionale', 'Cesena', 'in', 'Summer', '€4.50m'),
    ])
    for key, last, end in [(400301, '2010-11-21', '2010-12-01'), (97896, '2010-09-26', '2010-12-31'),
                           (97597, '2011-01-23', '2011-01-24'), (97596, '2010-12-18', '2011-01-27')]:
        assert max(appearances[key]) == last < end
    print('Four last squad dates precede the loan returns. Matched all eight Nagatomo ledger entries.')


def check_club(args, appearances, roles, club, agreements):
    shirts, totals = recorded_players(args.records, club, CLUBS[club][0], '2010-11')
    summer = {k for k in shirts if any(day < '2011-01-01' for day in appearances[k])}
    if club == 'Brescia':
        # 26 appeared in matchday squads by December. Kamalu came up from
        # the youth team in summer, despite his first bench place being in March.
        assert len(summer) == 26 and 85086 not in summer
        summer.add(85086)
        assert totals[94116][0] == 15 and min(appearances[94116]) == '2010-08-29'
        assert max(appearances[94116]) == '2011-04-10'
        source = args.registry.read_text().split('export const brescia10 = [')[1].split('] as const')[0]
        names = {97176: 'Éder', 96315: 'Nicolás Córdova', 96550: 'Víctor Mareco', 96477: 'Gilberto Martínez',
                 85086: 'Frank Kamalu', 97592: 'Panagiotis Kone', 97624: 'Sebastian De Maio'}
        # Reserves with no starts. Taddei has a left-wing listing on the Triestina move.
        reserves = {85086: 'CB', 97624: 'CB', 96287: 'LW', 97594: 'ST'}
    else:
        # De Feudis wore 19 at Roma, then went on loan to Torino.
        assert len(summer) == 28 and appearances[85078] == ['2010-08-28']
        summer.remove(85078)
        assert shirts[97700] == 19
        source = args.cesena.read_text().split('export const cesena10 = [')[1].split('] as const')[0]
        names = {95311: 'Luis Jiménez', 97596: 'Yuto Nagatomo', 97259: 'Dominique Malonga',
                 97597: 'Ezequiel Schelotto', 97641: 'Yohan Benalouane', 400301: 'Odion Ighalo',
                 97700: 'Nicolás Gorobsov', 300125: 'Alejandro Rodríguez'}
        reserves = {90779: 'GK', 95959: 'CM', 400301: 'ST', 97488: 'CB', 300125: 'CM',
                    97896: 'CDM', 85082: 'GK', 85079: 'RB', 90877: 'CAM'}
    contracts = {}
    positions = {
        'G': 'GK', 'CD': 'CB', 'CD-L': 'CB', 'CD-R': 'CB', 'DM': 'CDM', 'AM': 'CAM',
        'CM-L': 'CM', 'CM-R': 'CM', 'RCM': 'CM', 'CF-L': 'ST', 'CF-R': 'ST',
        'F': 'ST', 'LF': 'ST', 'RF': 'ST', 'RCF': 'ST',
    }
    registered, prices, estimates = set(), {}, {}
    for row in source.strip().splitlines():
        key, shirt = map(int, re.search(r'bdf: (\d+), shirt: (\d+)', row).groups())
        assert key in summer and key not in registered and shirt == shirts[key]
        registered.add(key)
        profile = plain(read_gzip(args.records / f'j{key}.html.gz'))
        full = re.search('Nombre completo (.*?) Fecha de nacimiento', profile)[1]
        dob = datetime.strptime(re.search(r'Fecha de nacimiento ([0-9/]+)', profile)[1], '%d/%m/%Y').date()
        age = 2010 - dob.year - int((dob.month, dob.day) > (1, 1))
        name = names.get(key, full)
        assert f"name: '{name}'" in row and f'age: {age},' in row
        loan = re.search(r"parent: '([^']+)', endDate: '([^']+)'", row)
        if loan:
            contracts[name] = loan.groups()
        allowed = {positions.get(p, p) for p in roles[key]}
        if key in reserves:
            assert not allowed
            allowed.add(reserves[key])
        # Lauro and Schelotto also have BDFutbol defender listings.
        # Giaccherini keeps his opening role. Gorobsov has a holding midfield listing.
        allowed.update({96931: ['CB'], 97597: ['RB'], 97599: ['LM'], 97700: ['CDM']}.get(key, []))
        main = re.search(r"position: '([A-Z]+)'", row)[1]
        extra = re.search(r'other: (\[.*?\])', row)
        assigned = [main, *(ast.literal_eval(extra[1]) if extra else [])]
        assert set(assigned) <= allowed and len(assigned) == len(set(assigned)), (name, assigned, allowed)
        assert sum(flag in row for flag in ('priceEur:', 'estimatedGbpM:', 'retained: true')) == 1
        if 'estimatedGbpM:' in row:
            estimates[key] = main, age, float(re.search(r'estimatedGbpM: ([0-9.]+)', row)[1])
        if 'priceEur:' in row:
            pid, price = re.search(r'source: (\d+), priceEur: (\d+)', row).groups()
            assert pid not in prices
            prices[pid] = (name, dob.isoformat(), int(price), re.search(r"nation: '([^']+)'", row)[1])
    assert registered == summer and len(registered) == 27
    assert contracts == agreements
    assert (len(prices), len(estimates)) == ((11, 11) if club == 'Brescia' else (14, 12))
    check_estimates(estimates, club)
    with args.players.open(encoding='utf8') as stream:
        people = {r['player_id']: r for r in csv.DictReader(stream) if r['player_id'] in prices}
    latest = {}
    with args.values.open(encoding='utf8') as stream:
        for row in csv.DictReader(stream):
            pid, day = row['player_id'], row['date'][:10]
            if pid in prices and day < '2010-09-01':
                latest[pid] = max(latest.get(pid, ('', 0)), (day, int(row['market_value_in_eur'])))
    for pid, (name, dob, price, nation) in prices.items():
        person = people[pid]
        assert normal(person['name']) == normal(name.replace('Sebastian De Maio', 'Sebastien De Maio')), name
        assert person['date_of_birth'][:10] == dob and person['country_of_citizenship'] == nation, name
        assert latest[pid][1] == price, name
    print(club, len(registered), 'registrations,', len(prices), 'prices on record,', len(estimates), 'estimates,',
          len(registered) - len(prices) - len(estimates), 'retained values.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    parser.add_argument('--registry', type=Path,
                        default=Path(__file__).resolve().parents[2] / 'src/data/clubManagerBrescia2010.ts')
    parser.add_argument('--cesena', type=Path,
                        default=Path(__file__).resolve().parents[2] / 'src/data/clubManagerCesena2010.ts')
    appearances, roles = defaultdict(list), defaultdict(set)
    args = parser.parse_args()
    conflicts, seen, registered = set(), set(), set()
    for club in CLUBS:
        registered.update(compare(args.records, club, conflicts, seen, appearances, roles))
    assert seen == set(PLAYERS) and len(registered) == 74
    assert len({key for key, name in PLAYERS.values()}) == len(PLAYERS)
    assert conflicts == set(SHIRTS)
    agreements = loans(args.transfers)
    check_moves(args.transfers, appearances)
    if bool(args.players) != bool(args.values):
        parser.error('Supply --players and --values together')
    if args.players:
        check_club(args, appearances, roles, 'Brescia', {})
        check_club(args, appearances, roles, 'Cesena', agreements)
