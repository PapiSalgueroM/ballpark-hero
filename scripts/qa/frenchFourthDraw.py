"""Check the 2024 and 2025 French qualifying slots and every simulated league draw.

Use --source DIR with qualYYYY.gz, phaseYYYY.gz and qual-YYYY-N.gz
(Kicker match pages) or --fetch. The checked-in JSON has no real scores.
"""
from argparse import ArgumentParser
from collections import Counter
from html import unescape
from pathlib import Path
import gzip
import json
import re
from urllib.request import Request, urlopen

from spanishQualifyingDates import fixtures

OUTPUT = Path('src/data/frenchFourthDraw.json')
# Identifiers in the archive used for the 144 games in each edition.
ALIASES = {
    'Paris Saint-Germain': 'Paris Saint-Germain', 'Milan': 'AC Milan', 'Monaco': 'AS Monaco',
    'RB Leipzig': 'Leipzig', 'Bayer Leverkusen': 'Leverkusen', 'Borussia Dortmund': 'Dortmund',
    'Atlético Madrid': 'Atletico Madrid', 'Tottenham Hotspur': 'Tottenham', 'Red Bull Salzburg': 'Salzburg',
    'PSV Eindhoven': 'PSV', 'VfB Stuttgart': 'Stuttgart', 'Eintracht Frankfurt': 'Frankfurt',
    'Copenhagen': 'FC Copenhagen', 'Qarabağ': 'Qarabag', 'Kairat': 'Kairat Almaty',
    'Newcastle United': 'Newcastle',
}
ASSOCIATIONS = {
    'France': 'Paris Saint-Germain|Lille|Brest|AS Monaco|Nice|Marseille',
    'England': 'Newcastle|Manchester City|Arsenal|Chelsea|Tottenham|Liverpool|Aston Villa',
    'Spain': 'Girona|Athletic Bilbao|Villarreal|Atletico Madrid|Real Madrid|Barcelona',
    'Germany': 'Bayern Munich|Dortmund|Leverkusen|Stuttgart|Leipzig|Frankfurt',
    'Italy': 'AC Milan|Juventus|Inter Milan|Bologna|Napoli|Atalanta',
    'Belgium': 'Union Saint-Gilloise|Club Brugge', 'Scotland': 'Celtic|Rangers',
    'Czechia': 'Slavia Prague|Sparta Prague|Viktoria Plzeň', 'Ukraine': 'Shakhtar Donetsk|Dynamo Kyiv',
    'Turkey': 'Fenerbahçe|Galatasaray', 'Netherlands': 'Twente|Ajax|Feyenoord|PSV',
    'Greece': 'Olympiacos|Panathinaikos', 'Austria': 'Salzburg|Sturm Graz',
    'Portugal': 'Benfica|Sporting CP', 'Serbia': 'Partizan|Red Star Belgrade',
    'Switzerland': 'Young Boys', 'Norway': 'Bodø/Glimt', 'Denmark': 'FC Copenhagen',
    'Croatia': 'Dinamo Zagreb', 'Slovakia': 'Slovan Bratislava',
    'Cyprus': 'Pafos', 'Azerbaijan': 'Qarabag', 'Kazakhstan': 'Kairat Almaty',
}
COUNTRY = {c: k for k, v in ASSOCIATIONS.items() for c in v.split('|')}
KICKER = {
    'Dynamo Kiew': 'Dynamo Kyiv', 'Glasgow Rangers': 'Rangers', 'Lille OSC': 'Lille',
    'Fenerbahce SK': 'Fenerbahçe', 'Twente Enschede': 'Twente', 'Slavia Prag': 'Slavia Prague',
    'Viktoria Pilsen': 'Viktoria Plzeň', 'Club Brügge': 'Club Brugge', 'OGC Nizza': 'Nice',
    'Benfica Lissabon': 'Benfica', 'Feyenoord Rotterdam': 'Feyenoord',
}
# The League Path, with each pair in first-leg home order. Playoff indices
# reference ties, so either winner can reach the second draw.
DRAWS = {
    2024: (['Dynamo Kyiv', 'Rangers', 'Lille', 'Fenerbahçe', 'Salzburg', 'Twente',
            'Slavia Prague', 'Union Saint-Gilloise'], [1, 3, 0, 2], 'Partizan', 'Salzburg'),
    2025: (['Rangers', 'Viktoria Plzeň', 'Salzburg', 'Club Brugge', 'Nice', 'Benfica',
            'Feyenoord', 'Fenerbahçe'], [0, 1, 3, 2], 'Panathinaikos', 'Club Brugge'),
}


def names(table):
    text = ' '.join(unescape(re.sub('<[^>]*>', ' ', table)).split()).split('Coeff. ')[-1]
    text = re.sub(r'\[.*?\]\s*', '', text)
    return [(ALIASES.get(k.strip(), k.strip()), float(v)) for k, v in re.findall(r'(.+?) (\d+\.\d{3})', text)]


def tables(read, year, phase):
    span = f'{year}%E2%80%93{str(year + 1)[-2:]}'
    slug = 'league_phase' if phase else 'qualifying_phase_and_play-off_round'
    data = read(('phase' if phase else 'qual') + str(year),
                f'https://en.wikipedia.org/wiki/{span}_UEFA_Champions_League_{slug}')
    return re.findall(r'<table\b[^>]*>(.*?)</table>', data.decode(), re.S)


def matches(read, year, stage):
    season = f'{year}-{str(year + 1)[-2:]}'
    url = f'https://www.kicker.de/champions-league-qualifikation/spieltag/{season}/{stage}'
    def name(s):
        s = unescape(s)
        return KICKER.get(s, ALIASES.get(s, s))
    return [(d, name(h), name(a), hg, ag) for d, h, a, hg, ag in
            fixtures(read(f'qual-{year}-{stage}', url), year)]


def check_tie(games, home, away):
    legs = sorted(row for row in games if home in row[1:3])
    assert len(legs) == 2 and legs[0][1:3] == (home, away) and legs[1][1:3] == (away, home), legs
    margin = legs[0][3] - legs[0][4] + legs[1][4] - legs[1][3]
    assert margin, (home, away)
    return (home if margin > 0 else away), [leg[0] for leg in legs]


def assign(original, pots, coefficients, rounds, old, new, saved):
    # Apply qualification before assigning pots. Preserve other clubs'
    # slots unless their coefficient takes them across a pot boundary.
    field = [new[old.index(c)] if c in old else c for c in original]
    order = sorted(field, key=lambda c: (c != pots[0][0], -coefficients[c]))
    slot = [next(i for i, pot in enumerate(pots) if c in pot) for c in original]
    pot = {c: index // 9 for index, c in enumerate(order)}
    changes = saved['games']
    assert len({(d, h) for d, h, _ in changes}) == len(changes)
    field = [saved['clubs'].get(name, name) for name in original]
    assert len(field) == 36 and set(field) == set(order)
    assert all(pot[c] == slot[i] for i, c in enumerate(field))
    replacements = {a: b for a, b in zip(original, field) if a != b}
    # The simulated 2025 qualifier replaces a pot 2 side with a pot 4
    # side. Re-pair slots without changing who plays at home on any day.
    # Each [zero-based day, host slot, new visitor] refers to the edition's
    # original draw. All five branches share the same legal pairings.
    schedule = [[row[:] for row in matches] for matches in rounds]
    for day, home, away in changes:
        assert 0 <= day < 8
        match = next(m for m in schedule[day] if m[0] == home)
        assert match[1] != away and away in {a for _, a in rounds[day]}
        match[1] = away
    opponents = [[] for _ in field]
    assert len(schedule) == 8
    for fixtures_in_round in schedule:
        assert sorted(c for pair in fixtures_in_round for c in pair) == list(range(36))
        for h, a in fixtures_in_round:
            assert COUNTRY[field[h]] != COUNTRY[field[a]]
            opponents[h].append((a, 1))
            opponents[a].append((h, 0))
    for games in opponents:
        assert len(set(i for i, _ in games)) == 8
        assert len(set((slot[i], home) for i, home in games)) == 8
        assert max(Counter(COUNTRY[field[i]] for i, _ in games).values()) <= 2
    return replacements


def edition(read, year, saved):
    draw = json.loads(Path(f'src/data/germanDraw{year}.json').read_text())
    clubs = draw['clubs']
    groups = tables(read, year, True)
    pots = [dict(names(t)) for t in groups[1:5]]
    assert all(len(p) == 9 for p in pots)
    coefficients = {c: n for pot in pots for c, n in pot.items()}
    assert set(clubs) == set(coefficients), set(clubs) ^ set(coefficients)
    qualifying = tables(read, year, False)
    slots = dict(names(qualifying[6]) + names(qualifying[7]))
    for club in slots.keys() & coefficients.keys():
        assert slots[club] == coefficients[club]
    coefficients.update(slots)
    teams, playoff, reserve, other = DRAWS[year]
    mine = 'Lille' if year == 2024 else 'Nice'
    stage = 5 if year == 2024 else 3
    first, second = [matches(read, year, stage + i) for i in [0, 1]]
    assert len(first) == 20 and len(second) == 14
    third = [check_tie(first, a, b) for a, b in zip(teams[::2], teams[1::2])]
    winners = []
    for a, b in zip(playoff[::2], playoff[1::2]):
        winner, dates = check_tie(second, third[a][0], third[b][0])
        winners.append(winner)
        if teams.index(mine) // 2 in (a, b):
            days = third[teams.index(mine) // 2][1] + dates
        else:
            rivals = teams[2*a:2*a+2] + teams[2*b:2*b+2]
    assert winners == (['Lille', other] if year == 2024 else [other, 'Benfica'])
    assert set(clubs) & set(teams) == set(winners)
    phase = {}
    for rival in rivals + [reserve]:
        updated = [rival if winner == other else mine for winner in winners]
        scenario = dict(games=saved['games'], clubs=saved['phase'][rival])
        phase[rival] = assign(clubs, [list(p) for p in pots], coefficients, draw['rounds'], winners, updated, scenario)
        print(year, mine, rival, '36 clubs, 144 games,', len(saved['games']), 'fixture changes')
    def slot(team):
        return ['' if team == mine else team, COUNTRY[team], coefficients[team]]
    return dict(entrants=[slot(team) for team in teams], playoff=playoff,
                reserve=slot(reserve), days=days, games=saved['games'], phase=phase)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / (key + '.gz')).read_bytes())
        with urlopen(Request(url, headers={'User-Agent': 'DoUKnowBall historical fixture check'}), timeout=30) as response:
            return response.read()

    saved = json.loads(OUTPUT.read_text())
    data = {year: edition(source, year, saved[str(year)]) for year in [2024, 2025]}
    assert json.loads(OUTPUT.read_text()) == {str(y): row for y, row in data.items()}
