"""Check the 2025/26 qualifier format and playoff results against the season and event records."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

from coupe2020 import content
from frenchSurvivalHistory import lines, verify_game


def audit(folder, rules):
    text = content(rules)
    assert "entre équipes de Ligue 2, en cas d'égalité, il n'y a pas de prolongations" in text
    assert 'les tirs au but ont ainsi lieu directement' in text
    assert 'les prolongations ont lieu puis les tirs au but' in text
    assert "la règle des buts marqués à l'extérieur n'est plus utilisée" in text
    archive = (folder / '2026.html').read_text(encoding='latin1')
    standings = archive.split('name="l2"')[1].split('Final Table:', 1)[1].split('6.Stade de Reims')[0]
    for rank, club in enumerate(['AS Saint-Etienne', 'Red Star FC 93', 'Rodez Aveyron Football'], 3):
        assert f'{rank}.{club}' in standings
    games = lines(archive, 2026)
    # Preserve the archive's extra-time marker and check the actual
    # sequence independently before using straight penalties in the game.
    assert games == [
        ('20260512', ['Red Star', 'Rodez'], [2, 3], [], False),
        ('20260515', ['Saint-Étienne', 'Rodez'], [0, 0], [7, 6], True),
        ('20260526', ['Saint-Étienne', 'Nice'], [0, 0], [], False),
        ('20260529', ['Nice', 'Saint-Étienne'], [4, 1], [], False),
    ]
    for event, game in zip(range(401871810, 401871814), games):
        verify_game(folder, event, 2026, game)
    log = json.loads((folder / '401871811.json').read_text())
    assert str(log['header']['id']) == '401871811'
    kicks = [e for e in log['commentary'] if 'Penalty - ' in e['text']]
    assert len(kicks) == 20 and kicks[0]['time']['value'] == 91 * 60 and kicks[-1]['time']['value'] == 105 * 60
    assert not any('Extra Time' in e['text'] for e in log['commentary'])
    goals = Counter(re.search(r'\((.*?)\) Penalty', e['text'])[1] for e in kicks if 'Scored' in e['text'])
    assert goals == {'Saint-Étienne': 7, 'Rodez Aveyron': 6}
    print('Four games checked. Direct penalties in the Ligue 2 decider. All 20 kicks match the 7-6 score.')


if __name__ == '__main__':
    audit(Path(sys.argv[1]), Path(sys.argv[2]))
