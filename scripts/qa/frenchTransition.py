"""Audit 2022/23 and 2023/24 in both French divisions. See docs/FRENCH-SEASONS.md."""
import csv
import html
import json
from pathlib import Path
import re
import sys


NAMES = {
    'Le Mans UC72': 'Le Mans', 'Montpellier HSC': 'Montpellier',
    'Stade Malherbe Caen': 'Caen', 'FC Istres': 'Istres',
    'CS Sedan-Ardennes': 'Sedan', 'CS Sedan Ardennes': 'Sedan', 'AS Monaco FC': 'Monaco', 'RC Strasbourg': 'Strasbourg',
    'Le Mans UC 72': 'Le Mans', 'US Boulogne-sur-mer CO': 'Boulogne',
    'AC Arles-Avignon': 'Arles-Avignon',
    'Evian-Thonon Gaillard FC': 'Evian',
    'Gazélec Ajaccio FCO': 'GFC Ajaccio', 'Gazélec FC Ajaccio': 'GFC Ajaccio',
    'Paris-Saint-Germain FC': 'PSG', 'RC Lens': 'Lens', 'Olympique de Marseille': 'Marseille',
    'Stade Rennais FC': 'Rennes', 'Lille OSC': 'Lille', 'AS Monaco': 'Monaco',
    'Olympique Lyonnais': 'Lyon', 'Clermont Foot Auvergne 63': 'Clermont', 'OGC Nice': 'Nice',
    'FC Lorient': 'Lorient', 'Stade de Reims': 'Reims', 'Montpellier-Hérault SC': 'Montpellier',
    'Toulouse FC': 'Toulouse', 'Stade Brestois': 'Brest', 'RC Strasbourg Alsace': 'Strasbourg',
    'Nantes FC': 'Nantes', 'FC Nantes': 'Nantes', 'AJ Auxerre': 'Auxerre', 'AC Ajaccio': 'AC Ajaccio', 'ES Troyes AC': 'Troyes',
    'Angers SCO': 'Angers', 'Le Havre AC': 'Le Havre', 'FC Metz': 'Metz', 'FC Girondins Bordeaux': 'Bordeaux',
    'AS Nancy Lorraine': 'Nancy', 'Montpellier-Hérault': 'Montpellier',
    'SC Bastia': 'Bastia', 'SM Caen': 'Caen', 'En Avant Guingamp': 'Guingamp', 'Paris FC': 'Paris FC',
    'AS Saint-Etienne': 'Saint-Étienne', 'FC Sochaux-Montbéliard': 'Sochaux', 'Grenoble Foot 38': 'Grenoble',
    'US Quevilly-Rouen Métro': 'Quevilly Rouen', 'Amiens SC': 'Amiens', 'Pau FC': 'Pau FC',
    'Rodez Aveyron Football': 'Rodez', 'Stade Lavallois FC': 'Laval', 'Valenciennes FC': 'Valenciennes',
    'FC Annecy': 'Annecy', 'Dijon FCO': 'Dijon', 'Nîmes Olympique': 'Nîmes', 'Chamois Niortais': 'Niort',
    'USL Dunkerque': 'Dunkerque', 'US Concarneau': 'Concarneau',
    'Paris Saint-Germain FC': 'PSG', 'FC Girondins de Bordeaux': 'Bordeaux', 'FC Nantes Atlantique': 'Nantes',
    'Red Star FC 93': 'Red Star', 'FC Martigues': 'Martigues',
}
ALIASES = {'Arles': 'Arles-Avignon', 'Evian Thonon Gaillard': 'Evian', 'Ajaccio GFCO': 'GFC Ajaccio', 'Nimes': 'Nîmes', 'St Etienne': 'Saint-Étienne', 'Ajaccio': 'AC Ajaccio', 'Paris SG': 'PSG'}
LINE = re.compile(r'^\s*(\d+)\.(.*?)\s+(34|38)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)-(\d+)\s+(\d+)[ \t]*(?:\[(-\d+)\])?', re.M)


def final_table(page, tier):
    section = page if tier == 1 else page.split('name="l2"')[1]
    table = section.split('Final Table:', 1)[1].strip().split('\n\n', 1)[0]
    result = {}
    for place, label, *record, adjustment in LINE.findall(table):
        club = NAMES[label.strip()]
        assert int(place) == len(result) + 1 and club not in result
        result[club] = [*map(int, record), int(adjustment or 0)]
    return result


def source_text(path):
    content = path.read_text(encoding='utf-8')
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', content)).split())


def compare_bordeaux(directory, table, totals, pairs):
    # The June decision records a loss, with the points penalty carried
    # into the next season. It does not give a numeric score.
    decision = source_text(directory / 'ruling')
    assert 'perte par pénalité de la rencontre FC Girondins de Bordeaux' in decision
    assert 'Retrait d’un point ferme pour la saison 2023-2024' in decision
    assert pairs['Bordeaux', 'Rodez'] == [0, 1]
    assert table['Bordeaux'] == [38, 20, 9, 9, 51, 30, 69, 0]
    assert table['Rodez'] == [38, 11, 13, 14, 41, 44, 46, 0]
    assert totals['Bordeaux'] == [38, 20, 9, 9, 51, 28]
    assert totals['Rodez'] == [38, 11, 13, 14, 39, 44]
    alternate = source_text(directory / 'wiki')
    assert 'Bordeaux 38 20 9 9 51 28 +23 69' in alternate
    assert 'Rodez 38 11 13 14 39 44' in alternate
    adjusted = {**table, **{c: totals[c] + table[c][6:] for c in ['Bordeaux', 'Rodez']}}
    for source in (table, adjusted):
        order = sorted(source, key=lambda c: (source[c][6], source[c][4] - source[c][5], source[c][4]), reverse=True)
        assert order == list(table)
    return adjusted


def check_missing(directory, table, totals):
    # The match feed has a 0-0 placeholder. Compare BOTH final table rows
    # independently, including goals, before inferring the administrative result.
    assert 'perte par pénalité de la rencontre ESTAC Troyes' in source_text(directory / 'r24')
    data = json.loads((directory / 'espn2.json').read_text())
    stats = {r['team']['displayName']: {s['name']: s.get('value') for s in r['stats']}
             for r in data['children'][0]['standings']['entries']}
    for club in ['Troyes', 'Valenciennes']:
        keys = ['gamesPlayed', 'wins', 'ties', 'losses', 'pointsFor', 'pointsAgainst', 'points']
        assert [stats[club][key] for key in keys] == table[club][:7]
        delta = [x - y for x, y in zip(table[club], totals[club])]
        assert delta == ([1, 0, 0, 1, 0, 1] if club == 'Troyes' else [1, 1, 0, 0, 1, 0])


def league_rows(directory, year, tier):
    season = {2001: '0102', 2002: '0203', 2003: '0304', 2004: '0405', 2005: '0506', 2006: '0607', 2007: '0708', 2008: '0809', 2009: '0910', 2010: '1011', 2011: '1112', 2012: '1213', 2013: '1314', 2014: '1415', 2015: '1516', 2016: '1617', 2017: '1718', 2018: '1819', 2022: '2223', 2023: '2324', 2024: '2425', 2025: '2526'}[year]
    with (directory / f'{season}-F{tier}.csv').open(encoding='utf-8-sig', newline='') as file:
        rows = list(csv.DictReader(file))
    if tier == 1 and year in (2013, 2015):
        # Football-Data ends this file with one row of empty columns.
        assert len(rows) == 381 and set(rows[-1].values()) == {''}
        rows.pop()
    return rows


def audit(directory, year, tier):
    page = (directory / f'{year + 1}.html').read_text(encoding='latin1')
    table = final_table(page, tier)
    size = 18 if year >= 2024 or (tier == 1 and year in (2001, 2023)) else 20
    assert len(table) == size
    totals = {club: [0] * 6 for club in table}
    pairs = {}

    def add(home, away, hg, ag):
        assert home != away and (home, away) not in pairs and min(hg, ag) >= 0
        # Article 510. Nantes lost the goals they scored. The away
        # winners keep only goals scored on the pitch in both rulings.
        award = False
        if (year, tier, home, away) == (2006, 1, 'Nantes', 'Toulouse'):
            # 24 May decision. Article 307 preserves only goals Toulouse scored.
            assert (hg, ag) == (0, 0)
            award = True
        elif (year, tier, home, away) == (2013, 1, 'Nantes', 'Bastia'):
            assert (hg, ag) == (2, 0)
            hg = 0
            award = True
        elif (year, tier, home, away) == (2016, 1, 'Bastia', 'Lyon'):
            assert (hg, ag) == (0, 3)
            ag = 0
            award = True
        pairs[home, away] = [hg, ag]
        for club, gf, ga in [(home, hg, ag), (away, ag, hg)]:
            row = totals[club]
            row[0] += 1
            if award:
                row[1 if club == away else 3] += 1
            else:
                row[1 if gf > ga else 2 if gf == ga else 3] += 1
            row[4] += gf
            row[5] += ga

    for game in league_rows(directory, year, tier):
        h, a = [ALIASES.get(game[k], game[k]) for k in ('HomeTeam', 'AwayTeam')]
        add(h, a, int(game['FTHG']), int(game['FTAG']))
    if (year, tier) == (2008, 1):
        # Both RSSSF tables misprint Le Havre's points. Preserve the
        # discrepancy, then reconcile the independently counted matches.
        assert table['Le Havre'] == [38, 7, 5, 26, 30, 67, 25, 0]
        assert page.count('20.Le Havre AC               38  7  5 26  30-67  25  Relegated') == 2
        assert '20 Le Havre AC P 26 38 7 5 26 30 67 -37' in source_text(directory / 'fr')
        assert 'Le Havre 26 38 7 5 26 30 67' in source_text(directory / 'bdf.html')
        table['Le Havre'][6] = 26
    if (year, tier) == (2022, 2):
        table = compare_bordeaux(directory, table, totals, pairs)
    if (year, tier) == (2023, 2):
        assert len(pairs) == 379 and ('Troyes', 'Valenciennes') not in pairs
        check_missing(directory, table, totals)
        add('Troyes', 'Valenciennes', 0, 1)
    assert len(pairs) == size * (size - 1)
    for club, line in table.items():
        assert totals[club] == line[:6], (club, line, totals[club])
        assert 3 * line[1] + line[2] + line[7] == line[6]
    return {'table': table, 'scores': {'|'.join(key): score for key, score in sorted(pairs.items())}}


def main(directory):
    seasons = {f'{year}-{tier}': audit(directory, year, tier) for year in (2022, 2023) for tier in (1, 2)}
    upper, lower = [list(seasons[f'2022-{tier}']['table']) for tier in (1, 2)]
    new_upper, new_lower = [set(seasons[f'2023-{tier}']['table']) for tier in (1, 2)]
    assert set(upper[:-4] + lower[:2]) == new_upper
    assert new_upper.isdisjoint(new_lower)
    assert new_lower == (set(lower[2:17]) - {'Sochaux'}) | set(upper[-4:] + ['Concarneau', 'Dunkerque'])
    # A compact audit fixture, one row per home side. Do not ship the scores in the game.
    print('{')
    for i, (season, data) in enumerate(seasons.items()):
        print('  "' + season + '": [')
        for j, (club, record) in enumerate(data['table'].items()):
            games = [data['scores'].get(club + '|' + away) for away in data['table']]
            row = [club, record, games]
            print('    ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + (',' if j + 1 < len(games) else ''))
        print('  ]' + (',' if i + 1 < len(seasons) else ''))
    print('}')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
