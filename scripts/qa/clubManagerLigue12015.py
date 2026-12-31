"""Check GFC Ajaccio, Angers and Nantes against the 2015/16 sources.

Run from the repository root. Supply a player-scores v679 CSV directory
(see clubManagerBackLines2015.py), then the ewenme/transfers Ligue 1 and
Serie A CSVs. The club on the match sheet is the historical team.
"""
import argparse
import ast
import csv
from collections import Counter, defaultdict
from pathlib import Path
from datetime import date

from clubManagerBackLines2020 import rows

CLUB = '3558'
CUTOFF = '2015-09-01'
# Returning players in the September edition, including its four defenders.
CARRIED = {220878, 148597, 4796, 282900, 216508, 5339}
LOANS = {89450: ('Alexandre Coeff', 'Udinese Calcio', 'Udinese Calcio'),
         220878: ('Issiaga Sylla', 'Toulouse', 'FC Toulouse')}


def match_sheets(directory, club=CLUB):
    games = {}
    played = set()
    for r in rows(directory, 'appearances'):
        if (r['competition_id'] != 'FR1' or r['player_club_id'] != club
                or not '2015-08-01' <= r['date'] < '2016-06-01'):
            continue
        game = r['game_id']
        assert games.setdefault(game, r['date']) == r['date']
        played.add((game, int(r['player_id'])))
    assert len(games) == 38
    recorded, starts = set(), set()
    shirts, positions = defaultdict(set), defaultdict(Counter)
    names, first, other = {}, {}, {}
    for r in rows(directory, 'game_lineups'):
        game = r['game_id']
        if r['club_id'] != club or game not in games:
            continue
        pid, day = int(r['player_id']), games[game]
        assert r['date'] == day and (game, pid) not in recorded
        recorded.add((game, pid))
        assert names.setdefault(pid, r['player_name']) == r['player_name']
        first[pid] = min(first.get(pid, day), day)
        if club == '995' and pid == 66052 and day < '2015-09-01':
            # Lenjani wore 5 twice between Veigneau leaving and Cana taking 5.
            assert day in ('2015-08-22', '2015-08-30') and r['number'] == '5'
            other[day] = '5'
        elif club == CLUB and day == '2016-01-22':
            other[pid] = r['number']
        else:
            shirts[pid].add(r['number'])
        if r['type'] == 'starting_lineup':
            assert (game, pid) in played
            starts.add((game, pid))
            positions[pid][r['position']] += 1
        else:
            assert r['type'] == 'substitutes'
    assert Counter(g for g, _ in starts) == Counter({g: 11 for g in games})
    if club == '995':
        assert other == {'2015-08-22': '5', '2015-08-30': '5'}
        assert shirts[66052] == {'3'} and shirts[12149] == shirts[31773] == {'5'}
        assert first[12149] == first[135492] == '2015-09-13'
        assert first[66398] == '2015-09-26'
        # Two early starts before Veigneau left, one October debut and Gillet's winter move.
        omitted = {31773: 2, 228999: 1, 31952: 19}
        for pid, count in omitted.items():
            assert sum(positions[pid].values()) == count
        opening = positions.keys() - omitted.keys()
        assert {pid for pid in opening if first[pid] > CUTOFF} == {12149, 135492, 66398}
        assert len(opening) == 23 and sum(sum(positions[i].values()) for i in opening) == 396
        return opening, names, positions, shirts
    if club == '1420':
        # Four winter arrivals and Laïdouni's April debut. Serin and Nsame appeared as subs.
        omitted = {126542: 9, 28356: 2, 290532: 1, 12386: 6, 233782: 1}
        for pid, count in omitted.items():
            assert first[pid] >= '2016-01-01' and sum(positions[pid].values()) == count
        opening = (positions.keys() - omitted.keys()) | {378630, 225055}
        assert {pid for pid in opening if first[pid] > CUTOFF} == {378630, 57358}
        assert first[378630] == '2015-09-19' and first[57358] == '2015-09-22'
        assert {pid for _, pid in played} >= opening
        assert len(opening) == 23 and sum(sum(positions[i].values()) for i in opening) == 399
        return opening, names, positions, shirts
    assert club == CLUB
    # A single January fixture changes twelve shirts. Require all other
    # fixtures to agree and keep that fixture for roles and starts.
    assert sum(num not in shirts[pid] for pid, num in other.items()) == 12
    assert all(len(shirts[pid]) == 1 for pid in positions)
    assert len({next(iter(shirts[pid])) for pid in positions}) == len(positions)
    assert first[399382] == '2015-11-28' and positions[399382] == {'Goalkeeper': 1}
    assert first[61682] == '2016-02-03' and sum(positions[61682].values()) == 4
    opening = positions.keys() - {399382, 61682}
    assert len(opening) == 21 and CARRIED < opening
    assert sum(sum(positions[pid].values()) for pid in opening) == 413
    assert {pid for pid in opening if first[pid] > CUTOFF} == {5339, 77740}
    print('GFC Ajaccio, 38 sheets, 418 starts. 21 registrations account for 413 starts.')
    print('Keep the January roles. Twelve shirts differ on 22 January alone.')
    return opening, names, positions, shirts


def valuations(directory, opening, names, positions):
    profiles = {int(r['player_id']): r for r in rows(directory, 'players') if int(r['player_id']) in opening}
    quotes = defaultdict(list)
    for r in rows(directory, 'player_valuations'):
        pid = int(r['player_id'])
        if pid in opening and r['date'] <= CUTOFF:
            quotes[pid].append((r['date'], int(r['market_value_in_eur'])))
    assert quotes.keys() == profiles.keys() == opening
    for pid in opening:
        assert profiles[pid]['name'] == names[pid]
        assert profiles[pid]['sub_position'] in positions[pid], names[pid]
        day, price = max(quotes[pid])
        assert [v for d, v in quotes[pid] if d == day] == [price] and price > 0
        if pid == 43942:
            assert (day, price) == ('2013-04-17', 2000000)
        else:
            assert day.startswith('2015-')
    assert max(quotes[220878]) == ('2015-06-06', 1500000)
    assert max(quotes[148597]) == ('2015-06-06', 600000)
    print('All 21 primary roles have starts. Dia’s 2013 quote, Sylla and Maury checked.')


def movements(directory, france, italy):
    with france.open() as f, italy.open() as i:
        deals = {(r['year'], r['transfer_period'], r['club_name'], r['player_name'],
                  r['transfer_movement'], r['club_involved_name'], r['fee'])
                 for stream in [f, i] for r in csv.DictReader(stream) if r['year'] in ('2015', '2016')}
    for name, parent, register in LOANS.values():
        assert ('2015', 'Summer', 'GFC Ajaccio', name, 'in', parent, 'loan transfer') in deals
        assert ('2015', 'Summer', register, name, 'out', 'G. Ajaccio', 'loan transfer') in deals
    assert ('2015', 'Winter', 'GFC Ajaccio', 'Amine Chermiti', 'in', 'FC Zürich', 'free transfer') in deals
    assert ('2015', 'Summer', 'GFC Ajaccio', 'Alassane Touré', 'in', 'Tours FC', 'free transfer') in deals
    assert ('2016', 'Summer', 'FC Toulouse', 'Issiaga Sylla', 'in', 'G. Ajaccio', 'End of loanJun 30, 2016') in deals
    dates = {(r['transfer_date'], r['from_club_id'], r['to_club_id'])
             for r in rows(directory, 'transfers') if r['player_id'] == '220878'}
    assert {('2015-07-04', '415', CLUB), ('2016-06-30', CLUB, '415')} <= dates
    for name, lender in [('Ermir Lenjani', 'Stade Rennais'), ('Adryan', 'Flamengo'), ('Youssouf Sabaly', 'Paris SG')]:
        assert ('2015', 'Summer', 'FC Nantes', name, 'in', lender, 'loan transfer') in deals
        assert ('2016', 'Summer', 'FC Nantes', name, 'out', lender, 'End of loanJun 30, 2016') in deals
    for club, player, source in [('FC Nantes', 'Wilfried Moimbé', 'Stade Brestois'),
                                 ('FC Nantes', 'Lorik Cana', 'Lazio'), ('FC Nantes', 'Jules Iloki', 'FC Nantes B'),
                                 ('Angers SCO', 'Mathias Serin', 'SO Romorantin'),
                                 ('Angers SCO', 'Jean-Pierre Nsame', 'Amiens SC')]:
        assert any(r[:6] == ('2015', 'Summer', club, player, 'in', source) for r in deals)
    assert ('2015', 'Summer', 'FC Nantes', 'Olivier Veigneau', 'out', 'Kasimpasa', 'free transfer') in deals
    assert ('2015', 'Winter', 'FC Nantes', 'Enock Kwateng', 'in', 'FC Nantes U19', '-') in deals
    assert ('2015', 'Winter', 'FC Nantes', 'Guillaume Gillet', 'in', 'RSC Anderlecht', '€2.00m') in deals
    print('Five loans. Four recorded June returns. Check Coeff’s exact return date.')


ROLE = {'Left-Back': 'LB', 'Right-Back': 'RB', 'Centre-Back': 'CB', 'Goalkeeper': 'GK',
        'Left Midfield': 'LM', 'Right Midfield': 'RM', 'Central Midfield': 'CM',
        'Defensive Midfield': 'CDM', 'Attacking Midfield': 'CAM', 'Left Winger': 'LW',
        'Right Winger': 'RW', 'Second Striker': 'CF', 'Centre-Forward': 'ST'}
PARENTS = {220878: 'Toulouse', 89450: 'Udinese', 66052: 'Rennes', 135492: 'PSG', 174835: 'Flamengo'}


def register():
    source = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerFrance2015.ts').read_text()
    block = source.split('readonly Row15[]>> = ', 1)[1].split('};', 1)[0]
    return ast.literal_eval(block.replace('null', 'None') + '}')


def check_game(directory, sheets):
    data = register()
    assert data.keys() == sheets.keys()
    ids = set().union(*(club[0] for club in sheets.values()))
    profiles = {int(r['player_id']): r for r in rows(directory, 'players') if int(r['player_id']) in ids}
    quotes = defaultdict(list)
    for r in rows(directory, 'player_valuations'):
        pid = int(r['player_id'])
        if pid in ids and r['date'] <= CUTOFF:
            quotes[pid].append((r['date'], int(r['market_value_in_eur'])))
    assert len(ids) == 67 and profiles.keys() == ids and quotes.keys() == ids - {227240}
    for club, registrations in data.items():
        opening, names, positions, shirts = sheets[club]
        assert {r[0] for r in registrations} == opening
        for col in (0, 1, 2):
            assert len({r[col] for r in registrations}) == len(registrations) == len(opening)
        for pid, number, name, pos, nation, age, quoted, value, extra, *lender in registrations:
            profile = profiles[pid]
            birth = date.fromisoformat(profile['date_of_birth'][:10])
            assert name == names[pid] == profile['name'] and shirts[pid] == {str(number)}, name
            assert age == 2015 - birth.year - int((birth.month, birth.day) > (1, 1)), name
            assert nation == profile['country_of_citizenship'], name
            assert lender == ([PARENTS[pid]] if pid in PARENTS else []), name
            played = {ROLE[role] for role in positions[pid]}
            if pid in (378630, 225055):
                assert not played and pos == ROLE[profile['sub_position']] and not extra
            else:
                assert pos in played and extra == sorted(played - {pos}), name
            if pid == 227240:
                # Iloki has no quote by 1 September. Use the two young Nantes squad players.
                assert quoted is None and value == 150000
                assert all(max(quotes[q])[1] == value for q in (236400, 181382))
            else:
                assert max(quotes[pid]) == (quoted, value), name
                assert [v for d, v in quotes[pid] if d == quoted] == [value]
        print(club, len(opening), 'registrations,', sum(sum(positions[i].values()) for i in opening), 'of 418 starts')
    print('114 match sheets checked. 66 dated prices and one estimate.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('france', type=Path)
    parser.add_argument('italy', type=Path)
    args = parser.parse_args()
    candidates, labels, roles, numbers = match_sheets(args.directory)
    valuations(args.directory, candidates, labels, roles)
    movements(args.directory, args.france, args.italy)
    check_game(args.directory, {'GFC Ajaccio': (candidates, labels, roles, numbers),
                                'Nantes': match_sheets(args.directory, '995'),
                                'Angers': match_sheets(args.directory, '1420')})
