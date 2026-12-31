"""Audit the 2001/02 Division 1 records for French academy and opening eligibility."""
import ast
from datetime import date, datetime
from itertools import permutations
import json
from pathlib import Path
import re
import sys

from french2018 import verify_reports
from french2020 import archive, match_date, plain, team
from frenchTransition import ALIASES, audit, league_rows

REPORTS = {
    '2001-07-27': ['20788'],
    '2002-01-16': ['33339', '33340', '33341', '33342', '33343'],
    '2002-01-26': ['34613'], '2002-02-09': ['39562', '39563'],
    '2002-02-17': ['23282', '39560'], '2002-03-02': ['41984'],
    '2002-03-03': ['42101'], '2002-03-10': ['42988'],
    '2002-04-01': ['46057'], '2002-04-09': ['46798'], '2002-04-21': ['48006'],
    '2002-05-04': [str(n) for n in range(24581, 24590)],
}


def check(folder):
    result = audit(folder, 2001, 1)
    table = result['table']
    clubs = list(table)
    data = json.loads(Path('scripts/data/leagueSeasons/ligue-1.json').read_text())
    field, = [s for s in data['seasons'] if s['startYear'] == 2001]
    assert field['size'] == len(clubs) == 18
    assert [(c['pos'], c['key']) for c in field['clubs']] == list(enumerate(map(str.lower, clubs), 1))
    assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
    assert table['Lyon'] == [34, 20, 6, 8, 62, 32, 66, 0] and table['Lens'][6] == 64
    assert clubs[-2:] == ['Metz', 'Lorient']
    code = Path('src/data/ligue1Seasons.ts').read_text()
    following = set(ast.literal_eval(re.search(r'^  2002: (\[.+\]),', code, re.M)[1]))
    assert following == set(clubs[:-2]) | {'AC Ajaccio', 'Nice', 'Strasbourg', 'Le Havre'}
    assert 'July 19 they obtained a license after all' in (folder / '2002.html').read_text('latin1')

    games = archive(folder / '2002.html', 2001)
    assert set(games) == set(permutations(clubs, 2))
    bdf = {}
    source = (folder / 'bdf.html').read_text()
    for n, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", source, re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        pair = team(home), team(away)
        assert pair not in bdf
        bdf[pair] = match_date(stamp), int(n), *map(int, score.split())
    # One Saturday/Sunday disagreement. Keep all four source readings.
    assert bdf['Marseille', 'Metz'] == (date(2002, 2, 16), 26, 1, 0)
    assert games['Marseille', 'Metz'] == (date(2002, 2, 17), 26, 1, 0)
    assert bdf == {**games, ('Marseille', 'Metz'): (date(2002, 2, 16), 26, 1, 0)}
    for row in league_rows(folder, 2001, 1):
        pair = tuple(ALIASES.get(row[k], row[k]) for k in ('HomeTeam', 'AwayTeam'))
        stamp, _, hg, ag = games[pair]
        assert stamp == datetime.strptime(row['Date'], '%d/%m/%y').date()
        assert (hg, ag) == (int(row['FTHG']), int(row['FTAG']))
    for n in range(1, 35):
        assert sorted(c for pair, (_, r, _, _) in games.items() if r == n for c in pair) == sorted(clubs)
    assert len({(d, c) for pair, (d, _, _, _) in games.items() for c in pair}) == 612
    assert games['Montpellier', 'Monaco'] == (date(2002, 1, 16), 18, 1, 1)
    assert games['Marseille', 'Auxerre'] == (date(2002, 4, 1), 28, 3, 0)
    assert games['Lyon', 'Lens'] == (date(2002, 5, 4), 34, 3, 1)
    checked = verify_reports(folder, games, REPORTS)
    late = {pair for pair, (d, n, _, _) in games.items() if any(x < d and r > n for x, r, _, _ in games.values())}
    assert len(late) == 14 and late <= checked and len(checked) == 26
    assert {('Lyon', 'PSG'), ('Marseille', 'Metz')} <= checked
    for day, ref, away in [('20020126', '34614', 'Montpellier'), ('20020126', '34615', 'AJ Auxerre'),
                           ('20020216', '23281', 'Paris Saint-Germain')]:
        events = json.loads((folder / f'{day}.json').read_text())['events']
        event, = [e for e in events if e['id'] == ref]
        assert event['status']['type']['name'] == 'STATUS_POSTPONED'
        visitor, = [c for c in event['competitions'][0]['competitors'] if c['homeAway'] == 'away']
        assert visitor['team']['displayName'] == away
    return result


if __name__ == '__main__':
    print(json.dumps(check(Path(sys.argv[1])), ensure_ascii=False))
