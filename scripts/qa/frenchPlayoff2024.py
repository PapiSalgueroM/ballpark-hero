"""Compare the 2024/25 Ligue 1 and Ligue 2 playoff format and the four match records."""
from pathlib import Path
import sys

from coupe2020 import content
from frenchSurvivalHistory import lines, verify_game


def audit(folder, rules):
    text = content(rules)
    assert "Pour les matchs entre équipes de Ligue 2, en cas d'égalité, il n'y a pas de prolongation" in text
    assert "les tirs au but ont ainsi lieu directement" in text
    assert "la prolongation a lieu puis les tirs au but" in text
    assert "la règle des buts marqués à l'extérieur n'est plus utilisée" in text
    games = lines((folder / '2025.html').read_text(encoding='latin1'), 2025)
    assert games == [
        ('20250514', ['Dunkerque', 'Guingamp'], [1, 0], [], False),
        ('20250517', ['Metz', 'Dunkerque'], [1, 0], [], False),
        ('20250521', ['Metz', 'Reims'], [1, 1], [], False),
        ('20250529', ['Reims', 'Metz'], [1, 3], [], True),
    ]
    for event, game in zip([735731, 735732, 735804, 735805], games):
        verify_game(folder, event, 2025, game)
    print('Four dates and scores matched. Season account supports direct kicks for the qualifiers, extra time then kicks for the playoff, no away goals.')


if __name__ == '__main__':
    audit(Path(sys.argv[1]), Path(sys.argv[2]))
