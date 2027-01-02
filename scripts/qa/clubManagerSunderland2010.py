"""Called by clubManagerBlackpool2010.py with the verified Sunderland sheets."""
import ast
import csv
import json
import re
from datetime import datetime
from pathlib import Path
from statistics import median

from clubManagerWestHam2005 import clean


def check(records, team, roles, opening, players, values):
    source = Path('src/data/clubManagerSunderland2010.ts').read_text()
    block = source.split('sunderland10: Row[] = ')[1].split('];')[0]
    squad = ast.literal_eval(block.replace('null', 'None') + ']')
    assert len(squad) == len({p[0] for p in squad}) == len({p[1] for p in squad}) == 29
    # Waghorn has already moved. McCartney leaves after the start.
    assert {p[2] for p in squad} == (opening - {'Martyn Waghorn', 'Adam Tull'}) | {'George McCartney', 'Adam Reed'}
    parents = {
        5: ('Lyon', 'Olympique Lyonnais 01 Jul 2008'),
        15: ('Manchester City', 'Manchester City 12 Nov 2004 26 Jan 2012'),
        17: ('Manchester United', 'Manchester United 11 Jul 2008 01 Sep 2014'),
        27: ('ENPPI', 'ENPPI 01 Jun 2006 09 Jun 2011'),
    }
    def history(key):
        raw = (records / f'profile{key}').read_text()
        return {clean(r) for r in re.findall('<tr[^>]*>(.*?)</tr>', raw, re.S)}

    aliases = {'Boudewijn Zenden': 'Bolo Zenden'}
    allowed = {'CD-L': 'CB', 'CD-R': 'CB', 'CD': 'CB', 'AM-L': 'LW', 'AM-R': 'RW', 'AM': 'CAM',
               'CM-L': 'CM', 'CM-R': 'CM', 'RCM': 'CM', 'RCF': 'ST', 'CF-L': 'ST', 'CF-R': 'ST', 'F': 'ST', 'G': 'GK'}
    # Extra primary roles from the old squad, profiles and price records.
    extra = {6: 'CDM', 7: 'LW', 10: 'CDM', 12: 'CB', 16: 'CDM', 20: 'LM', 24: 'GK', 25: 'CDM',
             26: 'ST', 34: 'LB', 37: 'CM', 0: 'LB'}
    estimates = {}
    quotes = {
        14259: ('Antolín Alcaraz', '1982-07-30', 'Paraguay', 3500000),
        17879: ('Márton Fülöp', '1983-05-03', 'Hungary', 3000000),
        61674: ('Martyn Waghorn', '1990-01-23', 'England', 900000),
        28245: ('Kenwyne Jones', '1984-10-05', 'Trinidad and Tobago', 10000000),
    }
    for name, dob, country, fee in quotes.values():
        assert f", '{country}', {fee})" in source and f"quoted('{name}', " in source
    assert 'Wigan Athletic 14 Jun 2010 30 Jun 2013' in history(232260)
    assert 'Ipswich Town 05 Aug 2010 06 Aug 2011' in history(22690)
    assert 'Leicester City 31 Aug 2010 04 Apr 2014' in history(228127)
    assert 'Stoke City 11 Aug 2010 28 Jan 2014' in history(22561)
    assert 'Sunderland 23 Jul 2010 30 Jun 2013' in history(3807)

    for key, shirt, player, position, nation, age, price, *tail in squad:
        assert team[aliases.get(player, player)][:2] == (str(key), str(shirt or '')), player
        raw = (records / f'profile{key}').read_text()
        born = re.search('Date of birth</b></td><td>([^<]+)', raw)[1]
        dob = datetime.strptime(born, '%d %B %Y')
        # 11v11 lists 21 July. Both ESPN and player-scores give 31 July.
        if shirt == 19:
            data = json.loads((records / '8112.dob').read_text())
            assert data['displayName'] == player
            dob = datetime.strptime(data['displayDOB'], '%d/%m/%Y')
        assert age == 2010 - dob.year - ((dob.month, dob.day) > (1, 1))
        assert {position, *(tail[0] if tail else [])} <= {allowed.get(pos, pos) for pos in roles[player]} | {extra.get(shirt)}, player
        if shirt in parents:
            parent, record = parents[shirt]
            assert tail[1] == parent and record in history(key)
        else:
            assert len(tail) < 2
        if price:
            ident, fee = price
            if ident:
                quotes[ident] = player, dob.date().isoformat(), nation, fee
            else:
                estimates[position] = fee

    peers, candidates = {}, {}
    with open(players) as stream:
        for row in csv.DictReader(stream):
            k, day = int(row['player_id']), row['date_of_birth'][:10]
            if k in quotes:
                assert (row['name'], day, row['country_of_citizenship']) == quotes[k][:3]
                candidates[k] = None
            if row['country_of_citizenship'] == 'England' and '1990-01-01' < day <= '1993-01-01':
                peers[k] = row['position']
    assert len(candidates) == len(quotes) == 13
    latest = {}
    with open(values) as stream:
        for row in csv.DictReader(stream):
            k, day = int(row['player_id']), row['date'][:10]
            if k in candidates or k in peers and day >= '2009-09-01':
                if day < '2010-09-01':
                    latest[k] = max(latest.get(k, ('', 0)), (day, int(row['market_value_in_eur'])))
    for k, quote in quotes.items():
        assert latest[k][1] == quote[3]
    assert len(estimates) == 3
    for role, group, count in [('ST', 'Attack', 16), ('LB', 'Defender', 26), ('CM', 'Midfield', 20)]:
        sample = [fee for k, (_, fee) in latest.items() if peers.get(k) == group]
        assert len(sample) == count and median(sample) == estimates[role]
    print('Sunderland 29 registrations, 4 loans in, 9 quotes, 3 estimates, 17 prices retained and 4 linked deals.')
