"""Reconcile the 2000/01 Division 1 intake, including the final appeal decisions."""
import csv
from datetime import datetime
from itertools import permutations
import json
from pathlib import Path
import sys
from frenchTransition import ALIASES, final_table


def check(folder):
    raw = (folder / '2001.html').read_text('latin1')
    table = final_table(raw, 1)
    assert len(table) == 18
    data = json.loads(Path('scripts/data/leagueSeasons/ligue-1.json').read_text())
    field, = [s for s in data['seasons'] if s['startYear'] == 2000]
    assert field['size'] == 18
    # The league and RSSSF disagree on 16th and 17th. Neither ranking
    # is used as an uncontested strength input for those two clubs.
    assert 'swap 16th and 17th' in field['notes'][0]
    assert [(c.get('pos'), c['key']) for c in field['clubs']] == [
        (None if i in (16, 17) else i, club.lower().replace('é', 'e')) for i, club in enumerate(table, 1)]
    assert 'awarded 0-0 win to Toulouse; originally 1-0' in raw
    assert 'awarded 0-2, originally 2-2' in raw
    assert "Finally, however, Metz' 1-0 victory" in raw
    assert 'This appeal was\n     unsuccessful.' in raw
    assert 'point deduction for Saint Etienne was revoked' in raw
    scores = {}
    with (folder / '0001-F1.csv').open(encoding='latin1', newline='') as handle:
        for row in csv.DictReader(handle):
            home, away = (ALIASES.get(row[k], row[k]) for k in ('HomeTeam', 'AwayTeam'))
            assert row['Div'] == 'F1' and (home, away) not in scores
            h, a = int(row['FTHG']), int(row['FTAG'])
            assert row['FTR'] == ('H' if h > a else 'A' if a > h else 'D')
            scores[home, away] = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat(), h, a
    assert set(scores) == set(permutations(table, 2))
    assert scores['Saint-Étienne', 'Toulouse'] == ('2000-12-02', 1, 0)
    assert scores['Metz', 'Rennes'] == ('2001-01-13', 2, 2)
    assert scores['Strasbourg', 'Metz'] == ('2001-04-11', 0, 1)
    assert scores['Metz', 'Toulouse'] == ('2000-11-25', 1, 1)
    totals = {team: [0] * 8 for team in table}
    for (home, away), (_, h, a) in scores.items():
        walkover = (home, away) == ('Saint-Étienne', 'Toulouse')
        if walkover:
            h = a = 0
        if (home, away) == ('Metz', 'Rennes'):
            h, a = 0, 2
        for team, gf, ga in [(home, h, a), (away, a, h)]:
            won = team == away if walkover else gf > ga
            draw = not walkover and gf == ga
            line = [1, won, draw, not (won or draw), gf, ga, 3 * won + draw, 0]
            totals[team] = [x + y for x, y in zip(totals[team], line)]
    assert totals == table, {club: (totals[club], row) for club, row in table.items() if totals[club] != row}
    assert list(table)[-3:] == ['Toulouse', 'Saint-Étienne', 'Strasbourg']
    return table


if __name__ == '__main__':
    print(json.dumps(check(Path(sys.argv[1])), ensure_ascii=False))
