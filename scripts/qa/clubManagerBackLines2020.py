"""Check October 2020 centre-backs without rewriting any roster or reference.

Pass the directory containing player-scores v679 players, player_valuations,
transfers, appearances and game_lineups CSVs. IDs are the match club, not a
player's most recent employer. Only senior top-flight league starts count.
"""
import argparse
import ast
import csv
from collections import defaultdict
from pathlib import Path

ITALY = {'Verona': '276', 'Genoa': '252', 'Fiorentina': '430', 'Cagliari': '1390'}
GERMANY = {'Stuttgart': '79', 'Freiburg': '60', 'Mainz': '39',
           'Arminia Bielefeld': '10', 'Köln': '3', 'Schalke 04': '33'}
FRANCE = {'Lille': '1082', 'Lyon': '1041', 'Marseille': '244', 'Rennes': '273',
          'Lens': '826', 'Montpellier': '969', 'Reims': '1421', 'Brest': '3911',
          'Nantes': '995', 'Nîmes': '1160', 'Dijon': '2969'}
CLUBS = ITALY | GERMANY | FRANCE
ROLE = {'Defensive Midfield': 'CDM', 'Right-Back': 'RB', 'Left-Back': 'LB', 'Right Midfield': 'RM'}


def rows(folder, name):
    with (folder / (name + '.csv')).open(encoding='utf-8-sig', newline='') as handle:
        yield from csv.DictReader(handle)


def read_edition():
    source = Path('src/data/clubManagerBackLines2020.ts').read_text()
    block = source.split('>> = {', 1)[1].split('};', 1)[0]
    return ast.literal_eval('{' + block + '}')


def check(folder):
    clubs = read_edition()
    assert set(clubs) == set(CLUBS)
    field = {str(pid): CLUBS[club] for club, defenders in clubs.items() for pid, *_ in defenders}
    assert len(field) == 51 == sum(map(len, clubs.values()))
    people = field | {'413843': '60', '88721': '82', '388198': '89'}
    players = {r['player_id']: r for r in rows(folder, 'players') if r['player_id'] in people}
    assert players.keys() == people.keys()
    prices, price_clubs = {}, {}
    for r in rows(folder, 'player_valuations'):
        pid = r['player_id']
        date = r['date']
        if pid in people and prices.get(pid, ('',))[0] < date <= '2020-10-31':
            prices[pid] = (date, int(r['market_value_in_eur']))
            price_clubs[pid] = r['current_club_id']
    assert prices['413843'] == ('2020-09-16', 4000000)
    assert prices['88721'] == ('2020-07-08', 2500000)
    assert prices['388198'] == ('2020-04-08', 4000000)
    movements = defaultdict(list)
    for r in rows(folder, 'transfers'):
        if r['player_id'] in people:
            movements[r['player_id']].append((r['transfer_date'], r['from_club_id'], r['to_club_id']))
    assert ('2020-06-30', '89', '60') in movements['413843']
    assert ('2020-06-30', '39', '82') in movements['88721']
    assert ('2020-07-31', '60', '89') in movements['388198']
    assert ('2021-06-30', '89', '60') in movements['388198']
    competitions = {CLUBS[k]: 'IT1' if k in ITALY else 'L1' if k in GERMANY else 'FR1' for k in CLUBS}
    games = defaultdict(set)
    first = {}
    for r in rows(folder, 'appearances'):
        team, pid, day = r['player_club_id'], r['player_id'], r['date']
        # Italy finished the previous campaign in August. France began on 21 August.
        if not ('2020-08-21' <= day < '2021-06-01' and competitions.get(team) == r['competition_id']):
            continue
        if int(r['minutes_played']) > 0:
            games[team].add(r['game_id'])
            if field.get(pid) == team:
                first[pid] = min(day, first.get(pid, day))
    assert first.keys() == field.keys()
    starts = defaultdict(list)
    team_sheets = defaultdict(set)
    for r in rows(folder, 'game_lineups'):
        team, game, pid = r['club_id'], r['game_id'], r['player_id']
        if game not in games.get(team, ()) or r['type'] == 'substitutes':
            continue
        sheet = team_sheets[team, game]
        assert pid not in sheet
        sheet.add(pid)
        if field.get(pid) == team:
            starts[pid].append(r['position'])
    for team, competition in competitions.items():
        assert len(games[team]) == (34 if competition == 'L1' else 38)
        assert all(len(team_sheets[team, game]) == 11 for game in games[team])
    assert len(team_sheets) == 774
    for defenders in clubs.values():
        for id_num, name, nation, age, thousands, date, count, *roles in defenders:
            pid = str(id_num)
            p = players[pid]
            assert p['sub_position'] == 'Centre-Back'
            # The Madrid left-back has the same short name. Keep the two identities distinct.
            assert p['name'] == ('Marcelo' if pid == '52920' else name)
            assert nation == p['country_of_citizenship']
            born = p['date_of_birth'][:10]
            assert age == 2020 - int(born[:4]) - (born[5:] > '01-01')
            assert prices[pid] == ('2020-' + date, thousands * 1000)
            assert count == starts[pid].count('Centre-Back') > 0
            assert set(roles[0] if roles else []) == {ROLE[r] for r in starts[pid] if r != 'Centre-Back'}
            moves = sorted(movements[pid])
            window = [t for t in moves if '2020-06-01' <= t[0] <= '2020-10-31']
            if window:
                assert window[-1][2] == field[pid], (pid, window)
            assert not any(t[2] == field[pid] and '2020-11-01' <= t[0] <= first[pid] for t in moves)
            if first[pid] > '2020-10-31':
                # No intervening arrival plus a dated value at this specific club.
                assert price_clubs[pid] == field[pid], (pid, price_clubs[pid])
                print('First league appearance after October', name, first[pid], prices[pid][0], field[pid])
    print('Checked', len(clubs), 'clubs,', len(team_sheets), 'complete starting lineups,',
          len(field), 'additions,', sum(s.count('Centre-Back') for s in starts.values()), 'central starts and three loan records.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    check(parser.parse_args().folder)
