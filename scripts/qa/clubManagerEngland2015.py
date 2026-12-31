"""Audit the seven-club update for September 2015.

From the root, supply the player-scores v679 CSV folder and
ewenme/transfers premier-league.csv. No database or live save access.
"""
import argparse
import ast
import csv
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from clubManagerBackLines2020 import rows
from clubManagerLigue12015 import ROLE
from clubManagerRegistrations2015 import CUTOFF, edition, transfers, arsenal, league_sheets

CLUBS = {'Arsenal': '11', 'West Brom': '984', 'Aston Villa': '405', 'Norwich City': '1123'}
STARTS = {'Arsenal': 401, 'West Brom': 408, 'Aston Villa': 30, 'Norwich City': 19}
REMOVALS = {'Villarreal': {'Gabriel Paulista', 'Joel Campbell'},
            'Liverpool': {'Rickie Lambert'}, 'Manchester United': {'Jonny Evans'}}


def read_game():
    text = Path('src/data/clubManagerEngland2015.ts').read_text()
    return ast.literal_eval(text.split('readonly Row[]>> = ', 1)[1].split('};', 1)[0] + '}')


def sources(folder):
    matches, played = {}, set()
    for row in rows(folder, 'appearances'):
        club, game = row['player_club_id'], row['game_id']
        if club in CLUBS.values() and row['competition_id'] == 'GB1' and '2015-08-01' <= row['date'] < '2016-06-01':
            matches[club, game] = row['date']
            played.add((club, int(row['player_id'])))
    assert Counter(c for c, _ in matches) == Counter({c: 38 for c in CLUBS.values()})
    positions = defaultdict(Counter)
    shirts = defaultdict(set)
    for row in rows(folder, 'game_lineups'):
        club, game = row['club_id'], row['game_id']
        if (club, game) not in matches:
            continue
        assert matches[club, game] == row['date']
        pid = int(row['player_id'])
        shirts[club, pid].add(int(row['number']))
        if row['type'] == 'starting_lineup':
            positions[club, pid][ROLE[row['position']]] += 1
    ids = {pid for _, pid in played}
    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in ids}
    quotes = defaultdict(list)
    for row in rows(folder, 'player_valuations'):
        pid = int(row['player_id'])
        if pid in ids and row['date'] <= CUTOFF:
            quotes[pid].append((row['date'], int(row['market_value_in_eur'])))
    return played, positions, shirts, profiles, quotes


def check_data(data, evidence):
    played, positions, shirts, profiles, quotes = evidence
    assert data.keys() == CLUBS.keys()
    all_ids = [p[0] for team in data.values() for p in team]
    assert len(all_ids) == len(set(all_ids)) == 47
    # Arsenal's winter signing and autumn call-up, West Brom's two summer
    # exits, late appearances and winter signings are outside the update.
    # Lescott played in August. Ideye appeared on the bench only.
    assert ('984', 64308) in shirts and ('984', 64308) not in played
    omitted = {'Arsenal': {242631, 160438},
               'West Brom': {4241, 17804, 296986, 74590, 200777, 314266, 387331}}
    for club, group in data.items():
        code = CLUBS[club]
        assert len({p[1] for p in group}) == len(group)
        if club in omitted:
            assert {pid for c, pid in played if c == code} - {p[0] for p in group} == omitted[club]
        for pid, shirt, name, role, nation, age, day, price, extra in group:
            profile = profiles[pid]
            assert (code, pid) in played and shirts[code, pid] == {shirt}, name
            assert name == profile['name'] and nation == profile['country_of_citizenship'], name
            birth = date.fromisoformat(profile['date_of_birth'][:10])
            assert age == 2015 - birth.year - int((birth.month, birth.day) > (1, 1)), name
            assert max(quotes[pid]) == (day, price), name
            assert [v for d, v in quotes[pid] if d == day] == [price]
            supported = set(positions[code, pid])
            # Chester and Campbell also keep their profile positions. Gnabry
            # appeared off the bench. His transfer lists him at right wing.
            if pid in {73482, 131248, 159471}:
                supported.add(ROLE[profile['sub_position']])
            if pid == 159471:
                assert not positions[code, pid] and role == 'RW'
                supported.add('RW')
            assert role in supported or role == ROLE[profile['sub_position']], name
            assert extra == sorted(supported - {role}), name
        count = sum(sum(positions[code, p[0]].values()) for p in group)
        assert count == STARTS[club]
        print(club, len(group), 'registrations covering', count, 'starts')


def check_moves(folder, filename, data):
    names, first = league_sheets(folder)
    prior = edition()
    current = edition(20150904)
    assert {club for club in prior if prior[club] != current[club]} == CLUBS.keys() | REMOVALS.keys()
    assert current.keys() == prior.keys()
    no_match = {club: {p['n'] for p in prior[club]} - {names[i] for c, i in first if c == code}
                for club, code in CLUBS.items()}
    arsenal(folder, prior['Arsenal'], no_match['Arsenal'], first)
    transfers(filename, prior, no_match, first)
    for club, dropped in REMOVALS.items():
        assert current[club] == [p for p in prior[club] if p['n'] not in dropped]
    with filename.open(encoding='utf-8-sig', newline='') as f:
        arrivals = {(r['player_name'], r['club_involved_name'], r['position']) for r in csv.DictReader(f)
                    if r['year'] == '2015' and r['transfer_period'] == 'Summer' and r['transfer_movement'] == 'in'
                    and r['club_name'] == 'West Bromwich Albion'}
    assert ('Serge Gnabry', 'Arsenal', 'Right Winger') in arrivals
    assert {('James Chester', 'Hull City'), ('Salomón Rondón', 'Zenit S-Pb')} <= {a[:2] for a in arrivals}
    for club, group in data.items():
        base = [] if club in ('Arsenal', 'West Brom') else prior[club]
        assert Counter(p['n'] for p in current[club]) == Counter([p['n'] for p in base] + [r[2] for r in group])
        for _, _, name, pos, nation, age, *_ in group:
            matches = [(c, p['p'], p['nation'], p['a']) for c, team in current.items() for p in team if p['n'] == name]
            assert matches == [(club, pos, nation, age)], (name, matches)
    print('All 47 names present once in 20150904. Unchanged opening squads at 91 clubs.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('england', type=Path)
    args = parser.parse_args()
    game = read_game()
    check_data(game, sources(args.directory))
    check_moves(args.directory, args.england, game)
