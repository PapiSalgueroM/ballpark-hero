"""Check international duty against the 2003 French Cup alternatives.

Run with the four coupe2003Calendar arguments and the duty records directory
in docs/FRENCH-SEASONS.md. Nothing here assigns a date to a fixture.
"""
from datetime import date
import json
from pathlib import Path
import re
import sys

from coupe2003 import content
from coupe2003Calendar import audit


def international(gaps, folder):
    # Eligibility alone is insufficient. Match the club, actual tournament
    # appearance and substitution in both the game and player records.
    lille = content(folder / 'losc')
    assert "Sylvain N'Diaye 25/06/1976" in lille and '2002-2003 du LOSC Lille' in lille
    caps = content(folder / 'ndiaye')
    assert '2002/03Lille OSC' in caps and "Sylvain N'Diaye" in caps
    assert re.search(r"30 Mar 2003African Nations Cup 2004[^.]+BakauAvs\.GambiaOwn contribution: off 69'", caps)
    game = content(folder / 'banjul')
    assert 'Gambia and Senegal drew 0–0 on 30 March 2003 at Independence Stadium Bakau' in game
    assert "69'Substitution, Senegal: Pape Bouba DiopSylvain N'Diaye" in game
    official_ground = 'Stadium Lille Métropole'
    assert f"{official_ground} fut le stade officiel de l'équipe de la saison 1997-98 à la saison 2004-05 incluse" in content(folder / 'wasc')

    # Keep national dates with no confirmed participant separate from the
    # named player's match. They indicate further checks, not a call-up.
    euro = (folder / 'uefaEuro').read_text('latin1')
    france = (folder / 'france').read_text('latin1')
    assert re.search(r'29- 3-03 Cyprus +1-1 Israel\n[^\n]*\n +France +6-0 Malta', euro)
    assert re.search(r'2- 4-03 Slovenia +4-1 Cyprus\n[^\n]*\n +Israel +1-2 France +\[in Palermo\]', euro)
    assert re.search(r'29- 3-2003 +Lens +Malta +6-0 +European Champ\. Qual\.', france)
    assert re.search(r'2- 4-2003 +Palermo +Israel +2-1 +European Champ\. Qual\.', france)

    def overlaps(day, busy):
        return any(abs((date.fromisoformat(day) - duty).days) < 3 for duty in busy)

    played = [date(2003, 3, 30)]
    rounds = [date(2003, 3, 29), date(2003, 4, 2)]
    clubs = {}
    for tie in ('Wasquehal vs Lille', 'Bordeaux vs Lille'):
        dates = gaps[tie]
        used = [d for d in dates if overlaps(d, played)]
        check = [d for d in dates if d not in used and overlaps(d, rounds)]
        clubs[tie] = {
            'insideRestGap': used, 'reviewInternationalDuty': check,
            'remainingUnapproved': [d for d in dates if d not in used and d not in check],
        }
    assert clubs['Wasquehal vs Lille'] == {
        'insideRestGap': ['2003-03-31', '2003-04-01'], 'reviewInternationalDuty': ['2003-04-02'],
        'remainingUnapproved': ['2003-03-25', '2003-04-08', '2003-04-09'],
    }
    assert clubs['Bordeaux vs Lille']['remainingUnapproved'] == ['2003-03-11', '2003-03-25', '2003-03-26', '2003-04-08']
    return {'wasquehalHome': official_ground, 'player': "Sylvain N'Diaye", 'played': played[0].isoformat(), 'fixtures': clubs}


if __name__ == '__main__':
    league, cup, dates, extra, duty = map(Path, sys.argv[1:])
    calendar = audit(league, cup, json.loads(dates.read_text()), extra)
    print(json.dumps(international(calendar['candidateDates'], duty), ensure_ascii=False))
