"""Reproduce the German player's European group pots from the checked archives.

Use the same gzip directory as testGermanCupWindows.py, including cl1-YEAR.gz
through cl6-YEAR.gz, rsssf-YEAR.gz and group_stage-YEAR.gz for 2005-07.
Cross-check each
group participant with both schedules and the country codes on each match.
No historical goals or group winners go into the game.
"""
import argparse
from collections import Counter
import gzip
import html
import json
from pathlib import Path
import re

from germanCupOpeningDates import kicker
from germanEuropeanWindows2008 import NAMES, independent, name_for, official
from germanGroupWindows import european_groups


ALIASES = {
    **NAMES, 'Hamburger SV': 'Hamburg', 'Fenerbahce SK': 'Fenerbahçe', 'Lille OSC': 'Lille',
    'FC Artmedia Bratislava': 'Artmedia Bratislava', 'Real Betis Sevilla': 'Real Betis',
    'Rosenborg Trondheim': 'Rosenborg', 'Sparta Prag': 'Sparta Prague', 'FC Thun': 'Thun',
    'Udinese Calcio': 'Udinese', 'AEK Athen': 'AEK Athens', 'Galatasaray SK': 'Galatasaray',
    'Besiktas JK': 'Beşiktaş', 'Lazio Rom': 'Lazio', 'Slavia Prag': 'Slavia Prague',
}


def canonical(team):
    return ALIASES.get(team, team)


def early_groups(year, read):
    # Reuse the two fixture lists checked by germanGroupWindows. Each club
    # has exactly three opponents with a home and an away fixture against each.
    games = []
    for n in range(1, 7):
        edition = f'{year}-{(year + 1) % 100:02d}'
        url = f'https://www.kicker.de/champions-league/spieltag/{edition}/{n}'
        games.extend((d, h, a) for (h, a), d in kicker(read(f'cl{n}-{year}', url), year))
    url = f'https://www.rsssf.org/ec/ec{year}{(year + 1) % 100:02d}.html'
    archive = list(european_groups(read(f'rsssf-{year}', url), year))
    if len(games) != 96 or Counter(archive) != Counter(games):
        raise ValueError(('Group fixture disagreement', year))
    games = [(d, canonical(h), canonical(a)) for d, h, a in games]
    remaining = {h for _, h, _ in games}
    while remaining:
        first = min(remaining)
        clubs = {first} | {a for _, h, a in games if h == first}
        fixtures = [(d, h, a) for d, h, a in games if h in clubs]
        if (len(clubs) != 4 or not clubs <= remaining or len(fixtures) != 12
                or len({(h, a) for _, h, a in fixtures if h != a and a in clubs}) != 12):
            raise ValueError(('Incomplete group', year, first))
        yield fixtures
        remaining -= clubs


def pots(year, read):
    edition = f'{year}%E2%80%93{(year+1)%100:02d}'
    url = f'https://en.wikipedia.org/wiki/{edition}_UEFA_Champions_League_group_stage'
    source = read(f'group_stage-{year}', url).decode()
    teams = []
    for table in re.findall(r'<table [^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', source, re.S):
        name = re.search(r'Pot ([1-4])\b', table)
        if not name or 'Coefficient' not in table:
            continue
        if int(name[1]) != len(teams) + 1:
            raise ValueError(('Unexpected seeding order', year))
        pot = []
        for row in re.findall(r'<tr\b.*?</tr>', table, re.S):
            flag = re.search(r'<img [^>]*alt="([^"]+)"', row)
            if not flag:
                continue
            line = ' '.join(html.unescape(re.sub(r'<[^>]+>', '', row)).split())
            club = re.sub(r'^(?:\d+|\u2014) ', '', line).split('[')[0]
            club = re.sub(r' \d+\.\d+$', '', club).strip()
            # The draw preceded the postponed second leg. Only Sevilla
            # went through, as corroborated by the six group fixtures.
            if year == 2007 and club == 'Sevilla / AEK Athens':
                club = 'Sevilla'
            pot.append((canonical(name_for(year, club)), flag[1]))
        if len(pot) != 8:
            raise ValueError(('Invalid pot', year, pot))
        teams.append(pot)
    sides = {team: (i, nation) for i, pot in enumerate(teams) for team, nation in pot}
    if len(teams) != 4 or len(sides) != 32:
        raise ValueError(('Missing or repeated club', year))
    # Seeding notes include route markers. Read each association again
    # from all six matches, including the reverse fixtures.
    flags = Counter()
    for cell in re.findall(r'<th [^>]*class="f(?:home|away)"[^>]*>(.*?)</th>', source, re.S):
        text = html.unescape(re.sub('<[^>]+>', '', cell)).strip()
        club = canonical(name_for(year, text))
        flag = re.search(r'<img [^>]*alt="([^"]+)"', cell)
        if club not in sides or not flag or flag[1] != sides[club][1]:
            raise ValueError(('Association mismatch', year, club, flag and flag[1]))
        flags[club] += 1
    if flags != Counter({name: 6 for name in sides}):
        raise ValueError(('Incomplete flags', year, flags))
    meetings = []
    groups = early_groups(year, read) if year < 2008 else (
        official(year, 'gruppe-' + g, read) for g in 'abcdefgh')
    for group, games in enumerate(groups):
        clubs = {c for _, home, away in games for c in (home, away)}
        if len(clubs) != 4 or not clubs <= sides.keys():
            raise ValueError(('Unknown team', year, group, clubs - sides.keys()))
        seed = {sides[c][0] for c in clubs}
        # Liverpool entered as holders in 2005 without country protection.
        associations = {('holders' if year == 2005 and c == 'Liverpool' else sides[c][1]) for c in clubs}
        if len(seed) != 4 or len(associations) != 4 or (year >= 2014 and {'Russia', 'Ukraine'} <= associations):
            raise ValueError(('Invalid draw', year, group))
        meetings.extend(games)
    other = [(d, canonical(h), canonical(a)) for d, h, a in independent(year, 'group_stage', read)]
    if len(meetings) != 96 or Counter(meetings) != Counter(other):
        raise ValueError(('Different fixture lists', year))
    return teams


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True)
    args = parser.parse_args()

    def read(key, url):
        return gzip.decompress((args.source / (key + '.gz')).read_bytes())

    data = {y: pots(y, read) for y in range(2005, 2018)}
    print(json.dumps(data, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    main()
