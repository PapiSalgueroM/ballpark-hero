"""Check the 2003/04 and 2004/05 Champions League archives for Soccer Career.

Use --source DIR with gzip copies named KEY.gz, or --fetch for public data.
The source keys and URLs are in check() and germanEuropeanWindows2008.
This script never writes the game data.
"""
import argparse
from collections import Counter
from datetime import datetime
import gzip
import html
import json
from pathlib import Path
import re
import subprocess

from germanEuropeanWindows2008 import STAGES, independent, official
from spanishQualifyingDates import fixtures

NAMES = {
    "AC Sparta Praha": "Sparta Prague",
    "AEK (Athínai)": "AEK Athens",
    "AS Monaco": "Monaco",
    "AS Roma": "Roma",
    "Bayern München": "Bayern Munich",
    "Besiktas": "Beşiktaş",
    "CSKA Moskva": "CSKA Moscow",
    "Celtic (Glasgow)": "Celtic",
    "Club Brugge KV": "Club Brugge",
    "Deportivo (La Coruña)": "Deportivo La Coruña",
    "FC Barcelona": "Barcelona",
    "FC Porto": "Porto",
    "Fenerbahçe SK (Istanbul)": "Fenerbahçe",
    "Internazionale FC": "Inter Milan",
    "Internazionale": "Inter Milan",
    "Juventus FC": "Juventus",
    "Leverkusen": "Bayer Leverkusen",
    "Lokomotiv Moskva": "Lokomotiv Moscow",
    "Lokomotive Moskau": "Lokomotiv Moscow",
    "Maccabi Tel-Aviv": "Maccabi Tel Aviv",
    "Milan AC": "Milan",
    "ND Gorica": "Gorica",
    "Olympiakos (Pireus)": "Olympiacos",
    "Olympique Lyonnais": "Lyon",
    "Olympique Marseille": "Marseille",
    "Olympique de Marseille": "Marseille",
    "PSV (Eindhoven)": "PSV Eindhoven",
    "Panathinaikos (Athinai)": "Panathinaikos",
    "Paris Saint-Germain": "PSG",
    "Partizan Beograd": "Partizan",
    "RC Celta (Vigo)": "Celta Vigo",
    "RSC Anderlecht": "Anderlecht",
    "Rangers (Glasgow)": "Rangers",
    "Rosenborg BK": "Rosenborg",
    "SS Lazio (Roma)": "Lazio",
    "Shakhtar Donets'k": "Shakhtar Donetsk",
    "Sparta Prag": "Sparta Prague",
    "Valencia CF": "Valencia",
    "VfB Stuttgart": "Stuttgart",
}


def name(team):
    return NAMES.get(team, team)


def clean(raw):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', '', raw)).split())


def check_qualifying(year, rsssf, raw):
    if year == 2003:
        visitor, club = 'Austria Wien', 'Marseille'
        record = 'FK Austria Wien Aut Olympique de Marseille Fra 0-1 0-0 0-1'
        expected = [('2003-08-13', visitor, club, 0, 1), ('2003-08-27', club, visitor, 0, 0)]
        header = 'Qualifying Phase 3 (Aug 13 and 27)'
    else:
        visitor, club = 'Gorica', 'Monaco'
        record = 'ND Gorica Sln AS Monaco Fra 0-3 0-6 0-9z'
        expected = [('2004-08-11', visitor, club, 0, 3), ('2004-08-24', club, visitor, 6, 0)]
        header = 'Qualifying Phase 3 (Aug 11 and 25)'
        if 'z 2nd leg Aug 24' not in rsssf:
            raise ValueError('Missing Monaco return date')
    games = sorted((day, name(h), name(a), x, y) for day, h, a, x, y in fixtures(raw, year)
                   if club in (name(h), name(a)))
    if games != expected or rsssf.count(record) != 1 or header not in rsssf:
        raise ValueError(('Third round mismatch', year, games))


def check_draw(year, group, seed):
    pots = []
    for table in re.findall(r'<table [^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', group, re.S):
        heading = re.search(r'Pot ([1-4])\b', table)
        if not heading or 'Coefficient' not in table:
            continue
        clubs = []
        for row in re.findall(r'<tr\b.*?</tr>', table, re.S):
            country = re.search(r'<img [^>]*alt="([^"]+)"', row)
            if country:
                team = re.split(r'\[| \d+\.\d+', clean(row))[0].strip()
                clubs.append([name(team), country[1]])
        if len(clubs) != 8 or int(heading[1]) != len(pots) + 1:
            raise ValueError(('Unexpected pot', year, clubs))
        pots.append(clubs)
    if len(pots) != 4 or len({club for pot in pots for club, _ in pot}) != 32:
        raise ValueError(('Incomplete group field', year))

    # Kassies lists pots one and two side by side, then three and four.
    # Compare the associations by slot. No simulated coefficients are imported.
    codes = dict(zip('Ita Esp Eng Ger Por Tur Fra Gre Ned Sco Ukr Cze Rus Bel Srb Nor Isr'.split(),
                     ['Italy', 'Spain', 'England', 'Germany', 'Portugal', 'Turkey', 'France',
                      'Greece', 'Netherlands', 'Scotland', 'Ukraine', 'Czech Republic', 'Russia',
                      'Belgium', 'Serbia and Montenegro', 'Norway', 'Israel'], strict=True))
    order = re.findall(r'([A-Za-z]{3}) +\d+\.\d+', seed.split('Pot 1')[-1])[:32]
    countries = [country for i in (0, 2) for pair in zip(pots[i], pots[i+1]) for _, country in pair]
    if [codes[c] for c in order] != countries:
        raise ValueError(('Wrong association or pot', year))
    return pots


def check_groups(year, rsssf, pots, read):
    group = [(d, name(h), name(a)) for d, h, a in independent(year, 'group_stage', read)]
    archive = []
    start = rsssf.index('Group A')
    for line in rsssf[start:]:
        if line.startswith('1/8 Finals'):
            break
        match = re.match(r'^(\w\w\w [0-9]+): (.*?) \(\d+\) \d+ (.*?) \(\d+\) \d+', line)
        if match:
            day = datetime.strptime(f'{year} {match[1]}', '%Y %b %d').date().isoformat()
            archive.append((day, name(match[2]), name(match[3])))
    if len(set(group)) != 96 or len(group) != 96 or sorted(archive) != sorted(group):
        raise ValueError(('Group match disagreement', year, set(group) ^ set(archive)))
    for club in {h for _, h, _ in group}:
        home = {a for _, h, a in group if h == club}
        if len(home) != 3 or home != {h for _, h, a in group if a == club}:
            raise ValueError(('Incomplete home and away matches', year, club))
        field = [(i, c) for i, pot in enumerate(pots) for t, c in pot if t in home | {club}]
        if len({i for i, _ in field}) != 4 or len({c for _, c in field}) != 4:
            raise ValueError(('Invalid group', year, club))
    if year == 2003:
        # One specific rearrangement, not another date option in a French group.
        group.remove(('2003-12-02', 'Galatasaray', 'Juventus'))
    counts = Counter(d for d, _, _ in group)
    days = sorted(counts)
    if len(days) != 12 or any(counts[d] != (7 if d == '2003-11-25' else 8) for d in days):
        raise ValueError(('Unrecognized matchday', year, counts))
    return [{'round': f'Group {i+1}', 'dates': days[2*i:2*i+2]} for i in range(6)]


def check_knockouts(year, read, windows):
    rounds = [[(d, name(h), name(a)) for d, h, a in official(year, stage, read)] for stage in STAGES]
    other = [(d, name(h), name(a)) for d, h, a in independent(year, 'knockout_stage', read)]
    # Istanbul was a neutral final. Only the order of the two finalists differs.
    if year == 2004:
        if rounds[-1] != [('2005-05-25', 'Liverpool', 'Milan')] or other[-1] != ('2005-05-25', 'Milan', 'Liverpool'):
            raise ValueError('Unexpected Istanbul final')
        other[-1] = rounds[-1][0]
    if len(other) != 29 or sorted(other) != sorted(sum(rounds, [])):
        raise ValueError(('Knockout fixture disagreement', year))
    schedule = {'windows': windows}
    for label, games in zip(('Last 16', 'Quarter-final', 'Semi-final', 'Final'), rounds, strict=True):
        days = sorted({d for d, _, _ in games})
        if label == 'Final':
            windows.append({'round': label, 'dates': days})
            continue
        home = {(h, a) for d, h, a in games if d in days[:2]}
        away = {(a, h) for d, h, a in games if d in days[2:]}
        if len(days) not in (4, 5) or home != away or len(home) * 2 != len(games):
            raise ValueError(('Incomplete two-leg tie', year, label))
        windows.append({'round': label + ' leg 1', 'dates': days[:2]})
        windows.append({'round': label + ' leg 2', 'dates': days[2:4]})
        if len(days) == 5:
            if [g for g in games if g[0] == days[4]] != [('2005-03-15', 'Inter Milan', 'Porto')]:
                raise ValueError(('Unrecognized postponement', year, label))
            schedule['later'] = {'round': 'Later second leg', 'dates': days[4:]}
    return schedule


def check(year, read):
    season = f'{year}-{(year + 1) % 100:02d}'
    group_url = f'https://en.wikipedia.org/wiki/{season.replace("-", "%E2%80%93")}_UEFA_Champions_League_group_stage'
    qual_url = f'https://www.kicker.de/champions-league-qualifikation/spieltag/{season}/3'
    results_url = f'https://www.rsssf.org/ec/ec{season.replace("-", "")}.html'
    seed_url = f'https://kassiesa.net/uefa/history/seedcl{year}.html'
    results = [clean(line) for line in read(f'rsssf-{year}', results_url).decode('latin-1').splitlines()]
    check_qualifying(year, results, read(f'qual-{year}-3', qual_url))
    pots = check_draw(year, read(f'group_stage-{year}', group_url).decode(), read(f'seed-{year}', seed_url).decode('latin-1'))
    windows = check_groups(year, results, pots, read)
    schedule = check_knockouts(year, read, windows)
    for data, path in [(pots, 'src/data/frenchEuropeanDraw2003.json'),
                       (schedule, 'scripts/data/frenchEuropeanWindows2003.json')]:
        if json.loads(Path(path).read_text())[str(year)] != data:
            raise ValueError(('Archive changed', year, path))
    print(year, 'two qualifying legs, four pots, 96 group fixtures and 29 knockout fixtures checked')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument('--source', type=Path)
    choice.add_argument('--fetch', action='store_true')
    args = parser.parse_args()
    cache = {}

    def read(key, url):
        if key not in cache:
            if args.source:
                cache[key] = gzip.decompress((args.source / (key + '.gz')).read_bytes())
            else:
                cache[key] = subprocess.check_output(['curl', '-fsSL', '--compressed', '--max-time', '30', url])
        return cache[key]

    for start in (2003, 2004):
        check(start, read)
