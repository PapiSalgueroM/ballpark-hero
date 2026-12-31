"""2015 loan parent audit. Reads local historical data and never edits a save.

Pass player-scores v679, ewenme/transfers serie-a.csv and a cache containing
I1.csv and tita2015-16.html.gz as in clubManagerFrosinone2015.py. BDFutbol
season pages are es/t/t2015-16<team>.html and game pages es/p/p.php?id=<id>.
Store them in t2015-16<team>.html.gz and p<id>.html.gz. For the league reports
use https://web.archive.org/web/<stamp>/ followed by the URL below. Store the
three-letter team codes together as <code>.html.gz, except the existing
lega3.html.gz for FROROM. The optional Sassuolo trial also uses p629571.html.gz
and SASINT.html.gz (20160517234727, round 38). Save j95640.html.gz as for the
other profiles and avellino.html.gz from the selling club's announcement:
https://web.archive.org/web/20160129012443/http://www.usavellino.club/news/8956-l--attaccante-marcello-trotta-ceduto-al-sassuolo
IDs in PLAYERS map BDFutbol to player-scores. For --previous, cache
es/t/tita2014-15.html as tita2014-15.html.gz and the four p<id>.html.gz
listed in previous_roles. The positional labels come from player-scores.
"""
import argparse
import csv
import json
from datetime import datetime
from html import unescape
import re
from collections import Counter, defaultdict
from pathlib import Path

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneSources import trial_squad
from clubManagerRacing2005 import plain, read_gzip, side

TEAMS = {
    'Sassuolo': (3040, '6574', 'US Sassuolo', 'Raman Chibsah', 199633),
    'Genoa': (3035, '252', 'Genoa CFC', 'Aleandro Rosi', 34239),
    'Roma': (3009, '12', 'AS Roma', 'Daniele Verde', 256361),
}
LEAGUE = 'http://www.legaseriea.it/it/serie-a-tim/match-report/2015-16/UNICO/UNI/'
REPORTS = {
    'Sassuolo': [('SASNAP', '20150827085642'), ('BOLSAS', '20150831143948'), ('SASATA', '20150916203331')],
    'Genoa': [('PALGEN', '20150827085602'), ('GENVER', '20150902235244'), ('FIOGEN', '20150916001623')],
    'Roma': [('VERROM', '20150826230749'), ('ROMJUV', '20150901182921'), ('FROROM', '20150916001659')],
}
PLAYERS = {
    'Sassuolo': {
        18051: 16893, 27014: 119115, 27015: 165895, 82193: 287638, 85216: 286297, 90987: 76061,
        96225: 5858, 96426: 21872, 96906: 35747, 96952: 22186, 97029: 30638, 97234: 57643,
        97408: 84921, 97420: 35865, 97429: 21763, 97708: 163222, 97796: 131075, 97877: 184894,
        97914: 82048, 98137: 177843, 98141: 124911, 98142: 112666, 98143: 7093, 98146: 82743,
        98149: 61770,
    },
    'Genoa': {
        570: 27471, 6301: 54984, 8555: 77003, 15208: 172181, 27045: 224088, 27046: 70411,
        27047: 370704, 27048: 340256, 27082: 337699, 82014: 32113, 82015: 312773, 82017: 85240,
        82019: 287648, 82140: 313477, 82205: 320426, 82209: 340258, 82577: 36293, 82582: 183494,
        90778: 9967, 93008: 75942, 96679: 12563, 96822: 3417, 97086: 21887, 97444: 42744,
        97624: 56830, 97664: 74943, 97896: 62415, 98145: 64793, 98153: 230552,
    },
    'Roma': {
        4013: 5880, 4015: 5486, 14001: 59340, 27021: 333227, 27022: 355104, 27073: 238947,
        27077: 296783, 27078: 47893, 82006: 104752, 82008: 170838, 82060: 181778, 82232: 126664,
        90970: 81455, 91005: 148455, 92774: 28396, 93402: 86202, 95476: 44058, 95537: 33481,
        95712: 18301, 95920: 5958, 96577: 5947, 97034: 4310, 97525: 69374, 97528: 41982,
        97710: 130365, 97721: 92141, 97737: 44162, 97880: 54929, 97957: 24977, 98134: 166237,
        98162: 205054,
    },
}


def season(folder):
    teams = {code for _, code, *_ in TEAMS.values()}

    def selected(file):
        with (folder / f'{file}.csv').open(encoding='utf-8-sig') as stream:
            columns = next(csv.reader([next(stream)]))
            tags = [f'"{k}"' for k in teams]
            yield from csv.DictReader((line for line in stream if any(t in line for t in tags)), fieldnames=columns)

    seen = defaultdict(set)
    for row in selected('appearances'):
        if row['player_club_id'] in teams and row['competition_id'] == 'IT1' and '2015-08-21' <= row['date'] <= '2016-05-31':
            seen[row['player_club_id'], row['date'], row['game_id']].add(int(row['player_id']))
    assert len(seen) == 114
    sheets = defaultdict(dict)
    unknown = []
    for row in selected('game_lineups'):
        key = row['club_id'], row['date'], row['game_id']
        if key not in seen:
            continue
        pid = int(row['player_id'])
        assert row['type'] in ('starting_lineup', 'substitutes')
        role = 'S' if row['type'] == 'starting_lineup' else 'U' if pid in seen[key] else 'B'
        if row['number'] == '-':
            unknown.append((key[0], key[1], pid, role))
        card = sheets[key[:2]]
        assert pid not in card
        card[pid] = role, int(row['number']) if row['number'] != '-' else None
    # Unknown must not become 0 or be inferred from a teammate's number.
    assert sorted(unknown) == [('12', '2015-11-29', 315850, 'B'),
                               ('12', '2015-12-05', 315568, 'B'), ('12', '2015-12-05', 337715, 'B')]
    for key, apps in seen.items():
        card = sheets[key[:2]]
        assert {pid for pid, (role, _) in card.items() if role != 'B'} == apps
        assert sum(role == 'S' for role, _ in card.values()) == 11
    return sheets


def first_three(cache, team, *, team_id=None, players=None):
    if team_id is None:
        team_id = TEAMS[team][0]
    if players is None:
        players = PLAYERS[team]
    shirts = {}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', read_gzip(cache / f't2015-16{team_id}.html.gz'), re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if link:
            shirt = plain(row.split('</td>')[0])
            shirts[int(link[1])] = int(shirt) if shirt else None
    fixtures = {}
    for row in re.findall('<tr[^>]+>(.*?)</tr>', read_gzip(cache / 'tita2015-16.html.gz'), re.S):
        if f'>{team}<' not in row or 'p.php?id=' not in row:
            continue
        title = plain(row)
        date = datetime.strptime(title[:10], '%d/%m/%Y').date().isoformat()
        match = re.search(r'p\.php\?id=(\d+)', row)[1]
        fixtures[date] = match, not title[11:].startswith(team + ' '), tuple(map(int, re.search(r' (\d+) (\d+) ', title).groups()))
    assert len(fixtures) == len({v[0] for v in fixtures.values()}) == 38
    with (cache / 'I1.csv').open(encoding='latin-1') as stream:
        scores = {datetime.strptime(r['Date'], '%d/%m/%y').date().isoformat():
                  (r['AwayTeam'] == team, (int(r['FTHG']), int(r['FTAG'])))
                  for r in csv.DictReader(stream) if team in (r['HomeTeam'], r['AwayTeam'])}
    assert scores == {day: value[1:] for day, value in fixtures.items()}
    for date in sorted(fixtures)[:3]:
        match, away, _ = fixtures[date]
        raw = read_gzip(cache / f'p{match}.html.gz')
        assert '/'.join(date.split('-')[::-1]) + ' | BDFutbol' in raw
        top, bottom = raw.split('<h2>Suplentes</h2>')
        starts = side(top, away, shirts, True)
        bench = side(bottom.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert len(starts) == 11 and len(bench) <= 12 and not starts.keys() & bench.keys()
        yield date, {players[p]: (role, shirts[p]) for p, role in (starts | bench).items()}


def official(cache, team, number, day, source):
    game, stamp = REPORTS[team][number - 1]
    raw = read_gzip(cache / ('lega3.html.gz' if game == 'FROROM' else f'{game}.html.gz'))
    url = f'https://web.archive.org/web/{stamp}/{LEAGUE}{number}/{game}'
    assert f'/web/{stamp}/' in raw and f'/{number}/{game}' in raw, url
    assert '/'.join(day.split('-')[::-1]) in raw
    names, actual = {}, {}
    for group in ('Formazione', 'Panchina'):
        table = raw.split(f'<h3>{group} {team}</h3>')[1].split('</table>')[0]
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, re.S):
            cells = [' '.join(unescape(plain(c)).split()) for c in re.findall('<td[^>]*>(.*?)</td>', row, re.S)]
            if not cells:
                continue
            shirt = int(cells[0])
            assert shirt not in actual
            names[shirt] = cells[1]
            actual[shirt] = 'S' if group == 'Formazione' else 'U' if cells[-1] else 'B'
    # Preserve the missing bench rows. The Roma substitution event reverses
    # the direction even though the list of starters has Iago Falque.
    expected = {shirt: role for role, shirt in source.values()}
    assert len(expected) == len(source) and None not in expected
    if game == 'PALGEN':
        assert names[33] == 'Juraj Kucka' and names[36] == 'Samuel Delli Carri'
        expected[36] = expected.pop(35)
    if game in ('VERROM', 'ROMJUV'):
        assert expected.pop(32) == 'B'
        if game == 'VERROM':
            assert names[22] == 'Adem Ljajic'
        else:
            assert expected.pop(22) == 'U'
            assert names[95] == 'Elio Capradossi' and actual[14] == 'S'
            assert 'esce Adem Ljajic ed entra Iago Falque' in raw
    if game == 'FROROM':
        assert expected.pop(18) == 'B'
    if game == 'SASATA':
        assert names[2] == 'Alberto Pomini'
        expected[2] = expected.pop(1)
    if game in ('SASNAP', 'BOLSAS'):
        assert names[1] == 'Alberto Pomini'
    assert actual == expected, url
    return Counter(actual.values())


def audit(folder, transfers, cache):
    sheets = season(folder)
    with transfers.open(encoding='utf-8-sig') as stream:
        summer = {(r['club_name'], r['player_name'], r['transfer_movement'], r['club_involved_name'], r['fee'])
                  for r in csv.DictReader(stream) if r['year'] == '2015' and r['transfer_period'] == 'Summer'}
    for name, team, label, amount in [
        ('Alfred Duncan', 'UC Sampdoria', 'Sampdoria', 'loan transfer'),
        ('Matteo Politano', 'AS Roma', 'AS Roma', 'Loan fee:€100Th.'),
    ]:
        assert (team, name, 'out', 'Sassuolo', amount) in summer
        assert ('US Sassuolo', name, 'in', label, amount) in summer
    assert ('Genoa CFC', 'Juraj Kucka', 'out', 'AC Milan', '€4.00m') in summer
    assert ('AS Roma', 'Adem Ljajic', 'out', 'Inter', 'Loan fee:€1.75m') in summer
    assert ('AS Roma', 'Leandro Paredes', 'out', 'Empoli', 'loan transfer') in summer
    assert ('US Sassuolo', 'Leonardo Pavoletti', 'out', 'Genoa', '€3.00m') in summer
    assert ('Genoa CFC', 'Leonardo Pavoletti', 'in', 'Sassuolo', '€3.00m') in summer
    assert ('US Sassuolo', 'Saphir Taïder', 'out', 'Inter', 'End of loanJun 30, 2015') in summer
    assert ('Inter Milan', 'Saphir Taïder', 'out', 'Bologna', 'loan transfer') in summer
    assert ('Bologna FC 1909', 'Saphir Taïder', 'in', 'Inter', 'loan transfer') in summer
    assert sheets['252', '2015-08-30'][64793] == ('U', 19)
    for team, (_, code, club, loan, loan_id) in TEAMS.items():
        assert (club, loan, 'out', 'Frosinone', 'loan transfer') in summer
        dates = sorted(day for key, day in sheets if key == code)
        assert len(dates) == 38 and all(loan_id not in sheets[code, day] for day in dates)
        totals, league, seen = Counter(), Counter(), set()
        for n, (day, bdf) in enumerate(first_three(cache, team), 1):
            assert day == dates[n - 1]
            current = sheets[code, day]
            league.update(official(cache, team, n, day, current))
            expected = dict(current)
            if team == 'Genoa' and n == 1:
                assert current[74943] == ('S', 33) and current[42744] == ('B', 27)
                assert current[340256] == ('B', 35)
                # BDFutbol assigns both Kucka and Ujkani number 27 here.
                expected.update({74943: ('S', 27), 340256: ('B', 36)})
            if team == 'Roma' and n < 3:
                role, shirt = current[69374]
                assert shirt == 22
                expected[69374] = role, 8
                if n == 2:
                    assert current[238947] == ('B', 95)
                    expected[238947] = 'B', 41
            if team == 'Sassuolo':
                assert current[82743] == ('B', 1)
            assert bdf == expected, (team, day)
            totals.update(role for role, _ in current.values())
            seen.update(current.keys())
        assert seen == set(PLAYERS[team].values())
        assert totals['S'] == league['S'] == 33 and totals['U'] == 9
        print(team, len(seen), 'players in opening three matches', dict(totals), 'league', dict(league))
    assert sum(map(len, PLAYERS.values())) == 85
    print('114 team sheets with 1,254 starts. Nine opening sheets with 99 starters and 27 used substitutes. The league bench tables show 26.')
    print('Kept three missing shirts on unused Roma substitutes, the four omitted Roma bench entries and two differing Pomini numbers.')
    print('Rosi, Verde and Chibsah absent from every parent league sheet. Both records agree on the Duncan and Politano loans.')

    return sheets


def sassuolo(folder, cache, sheets):
    # Keep the 25 early selections separate from Antei. He is already
    # in the game, but first appears on a league bench on 1 November.
    people = PLAYERS['Sassuolo'] | {98136: 146743}
    ids = set(people.values())
    records = {day: card for (club, day), card in sheets.items() if club == '6574'}
    assert len(ids) == 26 and len(records) == 38
    assert min(day for day, card in records.items() if 146743 in card) == '2015-11-01'
    assert not ids.intersection({144779, 64793, 199633})  # Taïder, Pavoletti, Chibsah
    assert all({184894, 165895} <= records[day].keys() for day in sorted(records)[:3])
    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in ids}
    shirts, totals = {}, {}
    for key, pid in people.items():
        raw = read_gzip(cache / f'j{key}.html.gz')
        histories = [json.JSONDecoder().raw_decode(raw[m.start():])[0]
                     for m in re.finditer(r'\{"codieq":3040,', raw)]
        history, = (obj for obj in histories if obj['temp'] == '2015-16')
        birthday = profiles[pid]['date_of_birth'][:10]
        assert '/'.join(birthday.split('-')[::-1]) in raw, (pid, birthday)
        usages = [card[pid] for card in records.values() if pid in card]
        assert {shirt for _, shirt in usages} == {history['d']}, pid
        shirts[key] = history['d']
        totals[key] = sum(part != 'B' for part, _ in usages), sum(part == 'S' for part, _ in usages)
        if pid == 119115:
            assert totals[key] == (25, 11) and shirts[key] == 9
            totals[key] = (26, 11)
        assert totals[key] == (history['pj'], history['pt']), (pid, totals[key], history['pj'], history['pt'])
    assert len(set(shirts.values())) == 26
    # The last fixture is absent from Falcinelli's appearance data. Keep
    # those original 25 matches, then independently check the 26th.
    final = records['2016-05-14']
    assert 119115 not in final
    assert {p for p, (part, _) in final.items() if part == 'U'} == {22186, 35747}
    league = read_gzip(cache / 'SASINT.html.gz')
    assert '/web/20160517234727/' in league and '/38/SASINT' in league and '14/05/2016' in league
    assert "51' Sostituzione: entra Diego Falcinelli ed esce Gregoire Defrel" in league
    bench = league.split('<h3>Panchina Sassuolo</h3>')[1].split('</table>')[0]
    assert any(re.search(r"^9 Diego Falcinelli 51'", ' '.join(unescape(plain(row)).split()))
               for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', bench, re.S))
    raw = read_gzip(cache / 'p629571.html.gz')
    assert '14/05/2016 | BDFutbol' in raw
    reserve = raw.split('<h2>Suplentes</h2>')[1].split('<h2>Entrenadores</h2>')[0]
    subs = side(reserve, False, shirts | {95640: 29}, False)  # Trotta was a winter signing
    assert {people[p] for p, role in subs.items() if role == 'U'} == {119115, 22186, 35747}
    assert totals[27014] == (26, 11)
    assert sum(played for played, _ in totals.values()) == 522
    print('Sassuolo 25 early players plus Antei. Checked 26 birthdays and shirts. 521 appearances plus the missing Inter substitution.')
    return trial_squad(folder, ids, records, profiles, people, shirts, totals, '6574')



def winter_signing(cache, transfers, folder, sheets):
    with transfers.open(encoding='utf-8-sig') as stream:
        moves = {(r['player_name'], r['club_involved_name'], r['transfer_movement'], r['fee'])
                 for r in csv.DictReader(stream) if r['year'] == '2015' and r['transfer_period'] == 'Winter'
                 and r['club_name'] == 'US Sassuolo'}
    assert {
        ('Leonardo Fontanesi', 'Cesena', 'out', 'loan transfer'),
        ('Lorenzo Ariaudo', 'Empoli', 'out', 'loan transfer'),
        ('Antonio Floro Flores', 'Chievo Verona', 'out', 'loan transfer'),
        ('Sergio Floccari', 'Bologna', 'out', '€500Th.'),
        ('Marcello Trotta', 'Avellino', 'in', '€2.80m'),
    } <= moves
    release = unescape(plain(read_gzip(cache / 'avellino.html.gz')))
    assert '20-01-2016' in release and 'ceduto al Sassuolo, a titolo definitivo' in release and 'Marcello Trotta' in release
    profile, = (r for r in rows(folder, 'players') if r['player_id'] == '129505')
    assert profile['date_of_birth'][:10] == '1992-09-29' and profile['name'] == 'Marcello Trotta'
    assert profile['country_of_citizenship'] == 'Italy' and profile['sub_position'] == 'Centre-Forward'
    raw = read_gzip(cache / 'j95640.html.gz')
    assert '29/09/1992' in raw
    histories = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":3040,', raw)]
    year, = (obj for obj in histories if obj['temp'] == '2015-16')
    listed = [(day, card[129505]) for (club, day), card in sheets.items() if club == '6574' and 129505 in card]
    assert min(day for day, _ in listed) >= '2016-01-20'
    assert {number for _, (_, number) in listed} == {year['d']} == {29}
    assert sum(role != 'B' for _, (role, _) in listed) == year['pj'] == 8
    assert sum(role == 'S' for _, (role, _) in listed) == year['pt'] == 1
    prices = [(r['date'], int(r['market_value_in_eur'])) for r in rows(folder, 'player_valuations')
              if r['player_id'] == '129505' and r['date'] < '2016-01-20']
    assert max(prices) == ('2015-12-28', 2000000)
    # The trial uses the same January 2015 age convention in both groups.
    print('Checked the four winter departures and the 20 January Trotta signing. Eight appearances including one start.')
    return [129505, 29, profile['name'], 'ST', 'Italy', 22, *max(prices), []]


def previous_roles(folder, cache, opening):
    # Check the shirt at the time of the start. Duncan wore 6 at Sampdoria,
    # not his later Sassuolo number. Use only pre-opening league appearances.
    fixtures = [
        ('2015-01-25', '2478783', 628918, 'Sampdoria', '1038', False, 97877, 6, 'Right Midfield', 'RM'),
        ('2015-04-19', '2478896', 629023, 'Sassuolo', '6574', False, 98142, 3, 'Left Midfield', 'LM'),
        ('2015-04-26', '2478907', 629036, 'Sassuolo', '6574', True, 98142, 3, 'Left Midfield', 'LM'),
        ('2015-04-29', '2478916', 629050, 'Sassuolo', '6574', False, 98142, 3, 'Left Midfield', 'LM'),
    ]
    names = {pid: name for pid, _, name, *_ in opening}
    games = {game for _, game, *_ in fixtures}

    def selected(file):
        with (folder / f'{file}.csv').open(encoding='utf-8-sig') as stream:
            fields = next(csv.reader([next(stream)]))
            tags = [f'"{game}"' for game in games]
            return list(csv.DictReader((line for line in stream if any(tag in line for tag in tags)), fieldnames=fields))

    starts = selected('game_lineups')
    appearances = selected('appearances')
    calendar = read_gzip(cache / 'tita2014-15.html.gz')
    schedule = re.findall(r'<tr[^>]+>(.*?)</tr>', calendar, re.S)
    evidence = []
    for day, game, match, club, team, away, key, shirt, position, role in fixtures:
        pid = PLAYERS['Sassuolo'][key]
        assert day < '2015-08-22'
        start, = (r for r in starts if r['game_id'] == game and r['player_id'] == str(pid))
        assert (start['date'], start['club_id'], start['player_name']) == (day, team, names[pid])
        assert (start['type'], start['position'], int(start['number'])) == ('starting_lineup', position, shirt)
        played, = (r for r in appearances if r['game_id'] == game and r['player_id'] == str(pid))
        assert (played['date'], played['player_club_id'], played['competition_id']) == (day, team, 'IT1')
        assert int(played['minutes_played']) > 0

        date = '/'.join(day.split('-')[::-1])
        fixture, = (plain(r) for r in schedule if f'p.php?id={match}' in r and f'>{club}<' in r)
        assert fixture.startswith(date + ' ') and fixture[11:].startswith(club + ' ') == (not away)
        raw = read_gzip(cache / f'p{match}.html.gz')
        assert date + ' | BDFutbol' in raw
        top, _ = raw.split('<h2>Suplentes</h2>')
        tables = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', top, re.S) if 'href="../j/j' in t]
        assert len(tables) == 2
        players = {}
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tables[int(away)], re.S):
            link = re.search(r'href="../j/j(\d+)\.html"', row)
            if link:
                assert int(link[1]) not in players
                players[int(link[1])] = int(plain(row.split('</td>')[0]))
        assert len(players) == 11 and players.get(key) == shirt
        evidence.append([pid, role, day, int(game), match])
    print('Four earlier wide midfield starts checked against starting XIs, shirts and league appearances.')
    return evidence


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('records', type=Path)
    parser.add_argument('transfers', type=Path)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--trial', type=Path, help='Also read BDFutbol es/j/j<id>.html as j<id>.html.gz for Sassuolo and Antei')
    parser.add_argument('--previous', type=Path, help='Add separately documented 2014/15 wide roles to the trial')
    parser.add_argument('--winter', type=Path, help='Add the dated moves from clubManagerSassuoloDates.py')
    args = parser.parse_args()
    if args.winter and not args.previous:
        parser.error('--winter needs --previous')
    if args.previous and not args.trial:
        parser.error('--previous needs --trial')
    sheets = audit(args.records, args.transfers, args.cache)
    if args.trial:
        candidate = {
            'opening': sassuolo(args.records, args.cache, sheets),
            'winter': [winter_signing(args.cache, args.transfers, args.records, sheets)],
        }
        if args.previous:
            candidate['previousRoles'] = previous_roles(args.records, args.previous, candidate['opening'])
        if args.winter:
            from clubManagerSassuoloDates import winter_dates
            candidate['moves'] = winter_dates(args.winter, args.records, args.transfers, sheets)
        with args.trial.open('x', encoding='utf-8') as stream:
            json.dump(candidate, stream, ensure_ascii=False)
