"""Audit the French relegation playoff from 2016/17 to 2025/26.
See docs/FRENCH-SEASONS.md for the archive and match feed paths.
This tool produces evidence only. No historical results enter a career.
"""
import ast
import json
import re
import sys
from collections import Counter
from pathlib import Path

# Archive year is the spring at the end of the season. ESPN's summary
# uses the preceding summer as its season key.
schedule = {
    2017: [479274, 479273],
    2018: [510812, 510814, 510910, 510909],
    2019: [540289, 540288, 540463, 540462],
    2020: [],
    2021: [602751, 602810, 602830, 602829],
    2022: [635103, 635104, 635242, 635243],
    2023: [],
    2024: [702621, 702622, 702711, 702712],
    2025: [735731, 735732, 735804, 735805],
    2026: [401871810, 401871811, 401871812, 401871813],
}
names = {
    'AC Ajaccio': 'Ajaccio', 'Le Havre AC': 'Le Havre', 'Dijon FCO': 'Dijon', 'AJ Auxerre': 'Auxerre',
    'Stade de Reims': 'Reims', 'Saint-Etienne': 'Saint-Étienne', 'Red Star FC 93': 'Red Star', 'Rodez Aveyron': 'Rodez',
}


def name(raw):
    return names.get(raw, raw)


def lines(raw, year):
    games = []
    for line in raw.partition('name="1prorel"')[2].partition('</pre>')[0].splitlines():
        when = re.search(r'\[(May|Jun) (\d+)\]', line)
        if when:
            stamp = str(year) + ('05' if when[1] == 'May' else '06') + when[2].zfill(2)
        score = re.fullmatch(r'(.+?)\s+(\d+)-(\d+)\s+([^\[]+?)\s*(?:\[(.*)\])?', line.strip())
        if score:
            home, x, y, away, extra = score.groups()
            pens = re.search(r'(\d+)-(\d+) pen', extra or '')
            games.append((stamp, [name(home), name(away)], [int(x), int(y)],
                          list(map(int, pens.groups())) if pens else [], 'aet' in (extra or '')))
    return games


def verify_game(folder, match, year, game):
    stamp, teams, goals, pens, extra = game
    feed = json.loads((folder / (stamp + '-all.json')).read_text())
    event, = [r for r in feed['events'] if r['id'] == str(match)]
    assert event['date'][:10].replace('-', '') == stamp and event['season']['year'] == year - 1
    detail, = event['competitions']
    sides = {c['homeAway']: c for c in detail['competitors']}
    ordered = [sides['home'], sides['away']]
    assert [name(c['team']['displayName']) for c in ordered] == teams, (stamp, teams)
    score = [int(c['score']) for c in ordered]
    assert [int(c['shootoutScore']) for c in ordered if c.get('shootoutScore') is not None] == pens
    assert event['status']['type']['detail'] == ('FT-Pens' if pens else 'AET' if extra else 'FT')
    if match == 401871813:
        # The scoreboard showed 0-0, marked Nice as winner and credited
        # Saint-Étienne with an away goal. Verify the actual scoring events.
        summary = json.loads((folder / '401871813.json').read_text())
        assert str(summary['header']['id']) == str(match)
        plays = [p for p in summary['keyEvents'] if p['scoringPlay'] and not p['shootout']]
        assert teams == ['Nice', 'Saint-Étienne'] and goals == [4, 1]
        assert [p['clock']['displayValue'] for p in plays] == ["62'", "79'", "81'", "87'", "90'+2'"]
        assert Counter(name(p['team']['displayName']) for p in plays) == Counter(dict(zip(teams, goals)))
        assert score in ([0, 0], goals)
        if score != goals:
            print('29 May 2026. Rejected the 0-0 header. Five scoring events agree with Nice 4-1 Saint-Étienne.')
    else:
        assert score == goals, (stamp, score, goals)
    if match == 602829:
        assert 'NAN win on away goals' in detail['notes'][0]['text']
    if match == 702621:
        # RSSSF prints aet here. ESPN records an immediate shootout.
        summary = json.loads((folder / '702621.json').read_text())
        assert str(summary['header']['id']) == str(match)
        events = summary['commentary']
        end, = [i for i, e in enumerate(events) if e['text'].startswith('Second Half ends,')]
        assert events[end + 1]['text'].startswith('Penalty Shootout begins')
        assert events[end + 1]['time']['value'] == 90 * 60
        assert not any('Extra Time' in e['text'] for e in events)


def audit(folder, dates_only=False):
    code = (Path(__file__).resolve().parents[2] / 'src/data/ligue1Seasons.ts').read_text()
    count = 0
    for year, ids in schedule.items():
        text = (folder / f'{year}.html').read_text('latin1')
        assert f'France {year - 1}/{str(year)[-2:]}' in text
        games = lines(text, year)
        assert len(games) == len(ids)
        if dates_only:
            for stamp, *_ in games:
                print(stamp)
            continue
        if not games:
            assert 'name="1prorel"' not in text
            print(year, 'No playoff')
            continue
        assert [g[0] for g in games] == sorted(set(g[0] for g in games))
        for match, record in zip(ids, games):
            verify_game(folder, match, year, record)
            count += 1
        table = ast.literal_eval(re.search(rf'^  {year-1}: (\[.+\]),', code, re.M)[1])
        first, second = games[-2:]
        assert first[1] == second[1][::-1] and table[-3] == second[1][0]
        assert first[1][0] not in table
        for i, (_, pair, score, pens, _) in enumerate(games[:-2]):
            a, b = pens or score
            assert a != b
            assert games[i + 1][1][1 if i == 0 else 0] == pair[int(b > a)]
        # Use the return leg's home team first. A penalty shootout
        # decides the winner without being added to the aggregate.
        home, away = second[1]
        x, y = first[2][1] + second[2][0], first[2][0] + second[2][1]
        if x != y:
            assert not second[3]
            winner = home if x > y else away
        elif year == 2021:
            assert not second[3] and first[2] == [1, 2] and second[2] == [0, 1]
            winner = home if first[2][1] > second[2][1] else away
        else:
            assert year == 2022 and second[3] == [4, 5]
            winner = away
        if year < 2026:
            following = ast.literal_eval(re.search(rf'^  {year}: (\[.+\]),', code, re.M)[1])
            assert {home, away}.intersection(following) == {winner}
        else:
            assert winner == 'Nice'
        print(year, len(table) - 2, first[0], first[1], second[0], second[1], 'winner', winner)
    if dates_only:
        return
    assert count == 30
    print('30 dates and pairings checked, eight two-leg playoffs and two seasons without a playoff.')


if __name__ == '__main__':
    audit(Path(sys.argv[1]), '--dates' in sys.argv)
