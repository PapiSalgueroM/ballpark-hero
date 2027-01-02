"""Read public match and registration records locally, without touching saves.

--sheets uses the ESPN schedule, match and athlete cache described in
clubManagerBackLines2005.py. --transfers takes primera-division.csv from
https://github.com/ewenme/transfers/tree/master/data
--records contains the following HTML pages (save the last path segment):
https://www.bdfutbol.com/es/t/t2004-0510.html
https://www.bdfutbol.com/es/t/t2005-0610.html
https://www.bdfutbol.com/es/j/j115.html
https://www.bdfutbol.com/es/j/j93.html
https://www.bdfutbol.com/en/j/j2445.html
Save the following as racing.html:
https://www.realracingclub.es/noticias/samuel-primer-refuerzo-del-racing-201415
"""
import argparse
import csv
import html
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven, role


def page(root, name):
    raw = (root / name).read_text(encoding='utf8')
    body = re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.I | re.S)
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', body)).split())


def defender(sheets, club, athlete, number, expected):
    team = TEAMS[club][1]
    events = json.loads((sheets / (club + '.schedule')).read_text())['events']
    assert len(events) == len({event['id'] for event in events}) == 38
    accepted = []
    statuses = Counter()
    for event in events:
        match = json.loads((sheets / (club + event['id'] + '.rows')).read_text())
        status, starters = eleven(match, team)
        statuses[status] += 1
        for player in starters:
            if player['athlete']['id'] == athlete or player.get('jersey') == number:
                assert (player['athlete']['id'], player.get('jersey'), role(player)) == (athlete, number, 'D')
                accepted.append((event['date'][:10], event['id']))
    assert statuses == {'accepted': 35, 'conflict': 2, 'incomplete': 1}
    assert len(accepted) == expected
    assert ('2005-09-11', '188594') in accepted
    return min(accepted)[0]


def check(sheets, records, transfers):
    # Fredi is the same footballer on the two consecutive club lists.
    previous = page(records, 't2004-0510.html')
    current = page(records, 't2005-0610.html')
    fredi = page(records, 'j115.html')
    assert '14 Fredi Alfredo Lobeiras Sánchez' in previous
    assert 'Alfredo Lobeiras Sánchez' not in current
    assert 'Alfredo Lobeiras Sánchez Fecha de nacimiento 07/05/1974' in fredi
    assert '2004-05 Cádiz 2ª 30 10' in fredi and '2005-06 Castellón 2ª 31 8' in fredi
    with transfers.open(encoding='utf8') as src:
        moves = [m for m in csv.DictReader(src) if m['player_name'] == 'Fredi' and
                 m['transfer_movement'] == 'out' and m['transfer_period'] == 'Summer']
    assert [(m['club_name'], m['club_involved_name'], m['age']) for m in moves if m['year'] in ('2004', '2005')] == [
        ('Sevilla FC', 'Cádiz CF', '30'), ('Cádiz CF', 'CD Castellón', '31')]
    # The current web profile points to someone too young to play. Identify
    # the 2005 defender by the club, season, match and shirt, never by that DOB.
    profile = json.loads((sheets / '68385.dob').read_text())
    if profile.get('displayDOB'):
        birth = date(*reversed(list(map(int, profile['displayDOB'].split('/')))))
        assert birth in {date(1973, 10, 5), date(2000, 4, 6)}, 'Review a changed athlete profile'
    assert '21 Varela Alejandro Varela López 32 35 34' in current
    varela = page(records, 'j93.html')
    assert 'Alejandro Varela López Fecha de nacimiento 05/10/1973' in varela
    assert 'Demarcación Lateral izquierdo Lateral derecho' in varela
    assert '2005-06 Cádiz 1ª 32 35 34' in varela
    assert defender(sheets, 'Cádiz', '68385', '21', 31) == '2005-08-28'
    racing = page(records, 'racing.html')
    assert 'Samuel San José Fernández (Santander, 1 de marzo de 1984)' in racing
    assert '11 de septiembre de 2005, en Primera División, ante el Cádiz CF' in racing
    samuel = page(records, 'j2445.html')
    assert 'Samuel San José Fernández Date of birth 01/03/1984' in samuel
    assert 'Birth Country Spain Position Central' in samuel
    assert '2005-06 Racing de Santander 1ª 21 7 7' in samuel
    assert defender(sheets, 'Racing Santander', '68567', '28', 4) == '2005-09-11'
    print('Fredi left Cádiz. Varela and San José started on 11 September. Checked 76 team sheets, 70 accepted.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for key in ('sheets', 'records', 'transfers'):
        parser.add_argument('--' + key, type=Path, required=True)
    check(**vars(parser.parse_args()))
