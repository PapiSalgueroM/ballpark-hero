"""Verify the 2005 Troyes squad against local historical sources.

Use the same --sheets, --players, --values and --transfers caches as
clubManagerBackLines2005.py. Retain only complete, consistent lineups.
The position, dates and other clubs matter for namesakes and loans.
"""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path

from clubManagerBackLines2005 import eleven, normal


def check(args):
    schedule = json.loads((args.sheets / 'Troyes.schedule').read_text())['events']
    assert len(schedule) == len({g['id'] for g in schedule}) == 38
    starts = Counter()
    first = {}
    for event in sorted(schedule, key=lambda e: e['date']):
        path = args.sheets / ('Troyes' + event['id'] + '.rows')
        status, lineup = eleven(json.loads(path.read_text()), '170')
        if status != 'accepted':
            continue
        for player in lineup:
            key = int(player['athlete']['id'])
            starts[key, player['position']['abbreviation']] += 1
            first.setdefault(key, event['id'])

    rows = [
        (18791, 'Sébastien Grax', 'F', 20, '187441', 20, 'France'),
        (25286, 'Branko Boskovic', 'M', 11, '187441', 24, 'Serbia & Montenegro'),
        (31559, 'Stéphen Drouin', 'D', 5, '189408', 20, 'France'),
        (69980, 'Ibrahima Faye', 'D', 29, '189020', 25, 'Senegal'),
        (10506, 'Jean-Louis Montero', 'D', 28, '187402', 33, 'France'),
        (18793, 'Benjamin Nivet', 'M', 35, '187402', 27, 'France'),
        (85010, 'Blaise Matuidi', 'M', 28, '187402', 17, 'France'),
        (10991, 'Gharib Amzine', 'M', 26, '187402', 31, 'Morocco'),
        (21735, 'Zied Jaziri', 'F', 11, '187441', 26, 'Tunisia'),
    ]
    for key, name, role, count, event, age, nation in rows:
        assert starts[key, role] == count and first[key] == event, name
        profile = json.loads((args.sheets / (str(key) + '.dob')).read_text())
        assert normal(profile['fullName']) == normal('Stephane Drouin' if key == 31559 else name), name
        assert profile['citizenship'] == nation, name
        day, month, year = map(int, profile['displayDOB'].split('/'))
        assert 2005 - year - int((month, day) != (1, 1)) == age, name

    with (args.transfers / 'ligue-1.csv').open() as src:
        moves = list(csv.DictReader(src))

    def moved(name, year, club, direction, other, price, position, window='Summer'):
        assert any(row['player_name'] == name and row['club_name'] == club and row['year'] == str(year)
                   and row['transfer_period'] == window and row['club_involved_name'] == other
                   and row['transfer_movement'] == direction and row['position'] == position
                   and row['fee'].startswith(price) for row in moves), (name, year, direction, other)

    troyes = 'ESTAC Troyes'
    for player, role, parent, label in [
        ('Sébastien Grax', 'Centre-Forward', 'AS Monaco', 'Monaco'),
        ('Branko Boskovic', 'Central Midfield', 'Paris Saint-Germain', 'Paris SG'),
        ('Stéphen Drouin', 'Left-Back', 'FC Nantes', 'FC Nantes'),
        ('Ibrahima Faye', 'Centre-Back', 'SM Caen', 'SM Caen'),
    ]:
        # Troyes were in Ligue 2 in 2004. Caen were there in 2005-06.
        if label != 'SM Caen':
            moved(player, 2004 if label == 'Monaco' else 2005, parent, 'out', 'Troyes', 'loan transfer', role)
            moved(player, 2006, parent, 'in', 'Troyes', 'End of loanJun 30, 2006', role)
        if label != 'Monaco':
            moved(player, 2005, troyes, 'in', label, 'loan transfer', role)
        moved(player, 2006, troyes, 'out', label, 'End of loanJun 30, 2006', role)
        if label in ('FC Nantes', 'SM Caen'):
            moved(player, 2006, troyes, 'in', label, '?', role)
    moved('Jean-Louis Montero', 2002, 'EA Guingamp', 'in', 'CS Sedan', 'free transfer', 'Right-Back')
    moved('Blaise Matuidi', 2007, 'AS Saint-Étienne', 'in', 'Troyes', '€5.00m', 'Central Midfield')
    moved('Benjamin Nivet', 2001, troyes, 'in', 'LB Châteauroux', '?', 'Attacking Midfield', 'Winter')
    moved('Gharib Amzine', 2001, troyes, 'in', 'R. Strasbourg', 'free transfer', 'Left Midfield')
    moved('Zied Jaziri', 2005, troyes, 'in', 'Gaziantepspor', '?', 'Centre-Forward')

    with args.players.open() as src:
        profiles = {r['player_id']: r for r in csv.DictReader(src)}
    assert profiles['9239']['name'] == 'Sébastien Grax'
    assert profiles['9239']['date_of_birth'].startswith('1984-06-23')
    assert profiles['12391']['name'] == 'Stéphen Drouin'
    # Drouin's birth month disagrees. Both sources put him at 20 on 1 January.
    assert profiles['12391']['date_of_birth'].startswith('1984-02-27')
    # The 1992 winger is a namesake of Caen's 1979 centre-back.
    assert profiles['212982']['date_of_birth'].startswith('1992-12-13')
    quotes = {}
    with args.values.open() as src:
        for r in csv.DictReader(src):
            k = r['player_id']
            if k in ('12391', '9239') and '2005-01-01' <= r['date'] <= '2005-09-01':
                quotes[k] = max(quotes.get(k, ('', 0)), (r['date'], int(r['market_value_in_eur'])))
    assert quotes == {'12391': ('2005-03-02', 900000), '9239': ('2005-04-06', 850000)}
    print('Troyes', len(rows), 'players,', sum(row[3] for row in rows), 'starts, four loans and two dated prices.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('sheets', 'players', 'values', 'transfers'):
        parser.add_argument('--' + arg, required=True, type=Path)
    check(parser.parse_args())
