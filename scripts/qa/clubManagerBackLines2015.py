"""Reconcile the September 2015 squad changes with player-scores v679.

Use the same CSV directory as clubManagerBackLines2020.py. Supply
--transfers with ewenme/transfers data/primera-division.csv and serie-a.csv
for a second check of loan end dates and permanent moves.
"""
import argparse
import ast
import csv
from collections import defaultdict
from pathlib import Path

from clubManagerBackLines2020 import rows

LEAGUES = {
    'GB1': {
        'Watford': '1010',
        'Bournemouth': '989',
        'Crystal Palace': '873'
    },
    'ES1': {
        'Las Palmas': '472',
        'Eibar': '1533',
        'Getafe': '3709',
        'Granada': '16795',
        'Levante': '3368',
        'Málaga': '1084',
        'Rayo Vallecano': '367'
    },
    'IT1': {
        'Bologna': '1025',
        'Frosinone': '8970',
        'Chievo Verona': '862',
        'Carpi': '4102',
        'Sampdoria': '1038'
    },
    'L1': {
        'Eintracht Frankfurt': '24',
        'Ingolstadt': '4795',
        'Darmstadt': '105'
    },
    'FR1': {
        'Angers': '1420',
        'Bastia': '595',
        'GFC Ajaccio': '3558',
        'Troyes': '1095',
        'Monaco': '162',
        'Nice': '417',
        'Lille': '1082',
        'Caen': '1162',
        'Nantes': '995',
        'Guingamp': '855'
    }
}
ROLE = {'Defensive Midfield': 'CDM', 'Right-Back': 'RB', 'Left-Back': 'LB', 'Left Midfield': 'LM'}
POSITIONS = {'GK': 'Goalkeeper', 'CB': 'Centre-Back'}
LATE = {
    '67089': 'Getafe CF', '7568': 'Levante UD', '7096': 'Bologna FC 1909',
    '82693': 'Bologna FC 1909', '43237': 'Frosinone Calcio', '47653': 'ESTAC Troyes',
}


def check(folder):
    source = Path('src/data/clubManagerBackLines2015.ts').read_text()
    clubs = ast.literal_eval('{' + source.split('>> = {', 1)[1].split('};', 1)[0] + '}')
    codes = {k: code for league in LEAGUES.values() for k, code in league.items()}
    assert set(clubs) == set(codes)
    field = {str(pid): codes[club] for club, group in clubs.items() for pid, *_ in group}
    assert len(field) == 66 == sum(map(len, clubs.values()))
    players = {r['player_id']: r for r in rows(folder, 'players') if r['player_id'] in field}
    assert players.keys() == field.keys()
    prices = {}
    for r in rows(folder, 'player_valuations'):
        pid, day = r['player_id'], r['date']
        if pid in field and prices.get(pid, ('',))[0] < day <= '2015-09-01':
            prices[pid] = (day, int(r['market_value_in_eur']), r['current_club_name'])
    movements = defaultdict(list)
    for r in rows(folder, 'transfers'):
        if r['player_id'] in field:
            movements[r['player_id']].append((r['transfer_date'], r['from_club_id'], r['to_club_id']))
    for pid in ('77026', '136111'):
        assert any(day == '2016-06-30' and origin == field[pid] for day, origin, _ in movements[pid])
    competitions = {code: league for league, teams in LEAGUES.items() for code in teams.values()}
    games = defaultdict(set)
    first = {}
    for r in rows(folder, 'appearances'):
        team, pid, day = r['player_club_id'], r['player_id'], r['date']
        if not ('2015-08-01' <= day < '2016-06-01' and competitions.get(team) == r['competition_id']):
            continue
        if int(r['minutes_played']) > 0:
            games[team].add(r['game_id'])
            if field.get(pid) == team:
                first[pid] = min(day, first.get(pid, day))
    assert first.keys() == field.keys()
    starts = defaultdict(list)
    sheets = defaultdict(set)
    for r in rows(folder, 'game_lineups'):
        team, game, pid = r['club_id'], r['game_id'], r['player_id']
        if game not in games.get(team, ()) or r['type'] == 'substitutes':
            continue
        sheet = sheets[team, game]
        assert pid not in sheet
        sheet.add(pid)
        if field.get(pid) == team:
            starts[pid].append(r['position'])
    for team, competition in competitions.items():
        assert len(games[team]) == (34 if competition == 'L1' else 38)
        assert all(len(sheets[team, game]) == 11 for game in games[team])
    assert len(sheets) == 1052
    assert {pid for pid, day in first.items() if day >= '2015-10-01'} == LATE.keys()
    total = defaultdict(int)
    for group in clubs.values():
        for id_num, name, role, nation, age, thousands, date, count, *roles in group:
            pid = str(id_num)
            p = players[pid]
            assert p['name'] == name
            # The profile has a blank nationality for Cala. Match his Cádiz record by ID.
            if pid == '67089':
                assert "[67089, 'Juan Cala', 'CB', 'Spain'" in Path('src/data/clubManagerLoans2020.ts').read_text()
                assert nation == 'Spain'
            else:
                assert nation == p['country_of_citizenship']
            born = p['date_of_birth'][:10]
            assert age == 2015 - int(born[:4]) - (born[5:] > '01-01')
            assert prices[pid][:2] == ('2015-' + date, thousands * 1000)
            position = POSITIONS[role]
            assert position == p['sub_position'] and count == starts[pid].count(position) > 0
            assert set(roles[0] if roles else []) == {ROLE[r] for r in starts[pid] if r != position}
            total[role] += count
            # Later profile IDs are unreliable for historical moves. Check the dated
            # team name as well as the first league appearance and any intervening deal.
            if pid in LATE:
                assert prices[pid][2] == LATE[pid]
            assert not any(to == field[pid] and '2015-09-02' <= day <= first[pid]
                           for day, _, to in movements[pid])
    assert sum(total.values()) == 1453
    print(len(clubs), 'clubs', len(sheets), 'complete team sheets', len(field), 'players', dict(total))


def transfers(directory):
    deals = set()
    for league in ['primera-division', 'serie-a']:
        with (directory / (league + '.csv')).open(encoding='utf-8-sig', newline='') as handle:
            for row in csv.DictReader(handle):
                deals.add(tuple(row[k] for k in ['year', 'transfer_period', 'club_name', 'player_name',
                                                'transfer_movement', 'club_involved_name', 'fee']))
    for name, club, counterparty in [
        ('Nicola Leali', 'Frosinone Calcio', 'Juventus'), ('Raúl Albentosa', 'Málaga CF', 'Derby'),
    ]:
        assert ('2015', 'Summer', club, name, 'in', counterparty, 'loan transfer') in deals
    assert ('2016', 'Summer', 'Atlético de Madrid', 'Emiliano Velázquez', 'in', 'Getafe', 'End of loanJun 30, 2016') in deals
    assert ('2015', 'Summer', 'Real Sociedad', 'Raúl Navas', 'in', 'SD Eibar', 'End of loanJun 30, 2015') in deals
    assert ('2015', 'Summer', 'Málaga CF', 'Sergio Sánchez', 'out', 'Panathinaikos', 'free transfer') in deals
    assert ('2015', 'Summer', 'SD Eibar', 'Iván Ramis', 'in', 'Levante', 'free transfer') in deals
    assert ('2014', 'Winter', 'UC Sampdoria', 'Daniele Gastaldello', 'out', 'Bologna', '€800Th.') in deals
    assert ('2015', 'Summer', 'UC Sampdoria', 'Niklas Moisander', 'in', 'Ajax', 'free transfer') in deals
    print('Checked three opening loans and five moves in Italy and Spain.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--transfers', type=Path)
    args = parser.parse_args()
    check(args.folder)
    if args.transfers:
        transfers(args.transfers)
