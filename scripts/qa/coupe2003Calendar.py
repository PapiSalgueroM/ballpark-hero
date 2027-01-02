"""Check displaced venues and simulated quarter-final dates in 2002/03.

Pass the league, cup and fixture sources used by coupe2003, then a folder of
additional records. Only the first three describe a historical cup bracket.
"""
import csv
from datetime import date, datetime, timedelta
import json
from pathlib import Path
import re
import sys

from coupe2003 import check, content


def audit(league, cup, fixtures, extra):
    rounds = check(league, cup, fixtures)
    assert ['2003-02-15', 'Bourg-Péronnas', 'Auxerre', 'Auxerre'] in rounds[0]
    assert ['2003-03-15', 'Schiltigheim', 'Rennes', 'Rennes'] in rounds[1]
    assert ['2003-03-16', 'Angoulême', 'Auxerre', 'Auxerre'] in rounds[1]
    ground = content(extra / 'venue')
    assert 'anciennement appelé stade de la Pépinière est un stade de football situé à Buxerolles' in ground
    assert "La défaite d'Angoulême contre l'AJ Auxerre aux tirs au but en quarts de finale en 2002-2003" in ground
    assert 'recevoir Auxerre pour le compte des 8e de finale. Avec ce match, les Bressans font leur retour au stade de Gerland' in content(extra / 'bourg')
    sch = content(extra / 'sch')
    assert "s'incline devant Rennes en quarts de finale à la Meinau sur le score de 2 buts à 1" in sch
    assert 'Schiltigheim - Rennes, Coupe de France, Quarts de finale, Samedi 15 Mars 2003' in sch
    # Retain this discrepancy. The quarter-final in the Rennes season page
    # agrees on the ground, but puts the fixture on the following day.
    rennes = content(extra / 'rennes').split('Quarts de finale 1/4 de finale SC Schiltigheim')[-1]
    assert 'Stade de la Meinau, Strasbourg' in rennes[:250] and '16 mars 2003' in rennes[:250]
    venues = {'Bourg-Péronnas': ['Stade de Gerland', 'Lyon'], 'Schiltigheim': ['Stade de la Meinau', 'Strasbourg'],
              'Angoulême vs Auxerre': ['Stade de la Pépinière', 'Buxerolles']}

    rss = (league / '2003.html').read_text('latin1')
    league_cup = rss.split('France Coupe de la Ligue 2002/03')[1].split('Final [May 17')[0]
    assert '[Mar 5]\nFC Sochaux-M. (1) 1-0 Lille OSC (1)     [aet]' in league_cup
    assert '[Mar 13]\nWasquehal    0-0 Gueugnon' in rss
    assert 'Bourg-Pér.  xxx' in rss and '2.FC Bourg-Péronnas' in rss
    europe = (extra / 'uefa').read_text('latin1')
    cl = europe.split('NAME="ccg2">')[1].split('NAME="ccsf">')[0]
    last_eight = europe.split('NAME="uefaqf">')[1].split('NAME="uefasf">')[0]
    assert cl.count('Mar 11:') == 4 and '(Mar 13 and 20)' in last_eight
    assert not re.search(r'Bordeaux|Auxerre|Lille OSC|Guingamp|Wasquehal|Bourg-P', cl + last_eight)
    assert 'FC Girondins de Bordeaux Fra  RSC Anderlecht           Bel   0-2  2-2  2-4' in europe
    assert 'AJ Auxerre               Fra  Liverpool                Eng   0-1  0-2  0-3' in europe
    with (extra / 'league').open(encoding='latin1') as f:
        second = list(csv.DictReader(f))
    assert len(second) == 380
    games = [(date.fromisoformat(d), h, a) for d, _, h, a in fixtures]
    for row in second:
        games.append((datetime.strptime(row['Date'], '%d/%m/%y').date(), row['HomeTeam'], row['AwayTeam']))
    games.append((date(2003, 3, 5), 'Sochaux', 'Lille'))
    assert (date(2003, 3, 13), 'Wasquehal', 'Gueugnon') in games

    def gaps(pair):
        busy = [d for d, h, a in games if h in pair or a in pair]
        start = date(2003, 3, 9)
        # Retain at least three calendar days on either side, including
        # delayed games. These are possible alternatives, never actual results.
        days = [start + timedelta(days=n) for n in range(33)]
        return [day.isoformat() for day in days if all(abs((day - d).days) >= 3 for d in busy)]

    possible = {h + ' vs ' + a: gaps((h, a)) for h, a in [
        ('Bordeaux', 'Lille'), ('Wasquehal', 'Lille'), ('Guingamp', 'Auxerre')]}
    assert possible['Bordeaux vs Lille'][0] == '2003-03-11'
    assert possible['Wasquehal vs Lille'][0] == '2003-03-25'
    assert '2003-04-08' in possible['Wasquehal vs Lille']
    assert '2003-03-15' in possible['Guingamp vs Auxerre']
    # The CFA table is a results matrix. It contains no fixture dates.
    assert '2003-03-15' in gaps(('Guingamp',))
    return {'venues': venues, 'candidateDates': possible, 'missingDates': ['Bourg-Péronnas CFA']}


if __name__ == '__main__':
    root, cup, dates, extra = map(Path, sys.argv[1:])
    print(json.dumps(audit(root, cup, json.loads(dates.read_text()), extra), ensure_ascii=False))
