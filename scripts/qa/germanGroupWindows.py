"""Check the 2005 to 2007 DFB-Pokal second round and all six European group windows.

Use --fetch or --source with gzip copies of the nine pages named below.
Read dates and pairings only. A simulated draw can have different teams.
"""
import argparse
from datetime import date, datetime
import gzip
import json
from pathlib import Path
import re
from urllib.request import urlopen

from germanCupOpeningDates import dfb, kicker
from germanQualifyingCalendar import pair


ALIASES = {
    'AC Sparta Praha': 'Sparta Prag', 'Ajax': 'Ajax Amsterdam', 'Arsenal': 'FC Arsenal',
    'Artmedia Bratislava': 'FC Artmedia Bratislava', 'Bayern München': 'Bayern Munich',
    'Chelsea': 'FC Chelsea', 'Club Brugge KV': 'Club Brügge', 'Fenerbahçe SK (Istanbul)': 'Fenerbahce SK',
    'Internazionale': 'Inter Mailand', 'Juventus FC': 'Juventus Turin', 'Liverpool': 'FC Liverpool',
    'Milan AC': 'AC Mailand', 'Olympiakos (Piraeus)': 'Olympiakos Piräus',
    'Olympique Lyonnais': 'Olympique Lyon', 'PSV (Eindhoven)': 'PSV Eindhoven',
    'Panathinaikos (Athinai)': 'Panathinaikos', 'Rangers (Glasgow)': 'Glasgow Rangers',
    'Real Betis (Sevilla)': 'Real Betis Sevilla', 'Rosenborg BK': 'Rosenborg Trondheim',
    'SK Rapid (Wien)': 'Rapid Wien', 'SL Benfica': 'Benfica Lissabon', 'Udinese': 'Udinese Calcio',
    'Villarreal CF': 'FC Villarreal',
}


LATER_NAMES = {
    'FC København': 'FC Kopenhagen', 'Sporting CP (Lisboa)': 'Sporting Lissabon',
    'Levski (Sofia)': 'Levski Sofia', 'AEK (Athinai)': 'AEK Athen', 'AS Roma': 'AS Rom',
    'Steaua Bucuresti': 'Steaua Bukarest', 'SL Benfica (Lisboa)': 'Benfica Lissabon',
    'Hamburger SV': 'Hamburg', 'Girondins de Bordeaux': 'Girondins Bordeaux',
    'Shakhtar Donetsk': 'Schachtar Donezk', 'Celtic': 'Celtic Glasgow', 'Celtic (Glasgow)': 'Celtic Glasgow',
    'Spartak Moskva': 'Spartak Moskau', 'Dynamo Kyiv': 'Dynamo Kiew',
    'VfB Stuttgart': 'Stuttgart', 'Besiktas JK (Istanbul)': 'Besiktas JK',
    'SK Slavia Praha': 'Slavia Prag', 'Lazio': 'Lazio Rom', 'Sevilla FC': 'FC Sevilla',
    'CSKA Moskva': 'ZSKA Moskau', 'Valencia CF': 'FC Valencia',
}


def domestic_pair(home, away):
    def full(name):
        return 'Wuppertaler SV Borussia' if name == 'Wuppertaler SV Bor.' else name
    return pair(full(home), full(away))


def european_groups(raw, year=2005):
    names = ALIASES if year == 2005 else {**ALIASES, **LATER_NAMES}
    text = raw.decode('latin-1').split('Group A\n')[1]
    matches = re.findall(r'^(Sep|Oct|Nov|Dec) +(\d+): (.+?) +\(\d\) +\d +(.+?) +\(\d\) +\d', text, re.M)
    for month, day, home, away in matches:
        stamp = datetime.strptime(f'{year} {month} {day}', '%Y %b %d').date().isoformat()
        yield stamp, names.get(home, home), names.get(away, away)


def check(read, year=2005):
    edition = f'{year}-{(year + 1) % 100:02d}'
    results = edition.replace('-', '')
    cup_key = '' if year == 2005 else '2'
    sources = []
    for parser, key, url in (
            (dfb, 'dfb' + cup_key, f'https://datencenter.dfb.de/datencenter/dfb-pokal/{year}-{year + 1}/2-runde'),
            (kicker, 'cup' + cup_key, f'https://www.kicker.de/dfb-pokal/spieltag/{edition}/2')):
        games = sorted((day, *domestic_pair(*teams)) for teams, day in parser(read(key, url), year))
        if len(games) != 16 or len({c for _, a, b in games for c in (a, b)}) != 32:
            raise ValueError('Incomplete second round')
        sources.append(games)
    if sources[0] != sources[1]:
        raise ValueError('Second round dates or venues differ')
    cup = sources[0]
    europe = []
    for n in range(1, 7):
        url = f'https://www.kicker.de/champions-league/spieltag/{edition}/{n}'
        games = sorted((day, *teams) for teams, day in kicker(read('cl' + str(n), url), year))
        if len(games) != 16 or len({c for _, a, b in games for c in (a, b)}) != 32:
            raise ValueError(('Incomplete group matchday', n))
        europe.append(games)
    archive = sorted(european_groups(read('rsssf', f'https://www.rsssf.org/ec/ec{results}.html'), year))
    pairs = {(a, b) for _, a, b in archive}
    if len(pairs) != 96 or pairs != {(b, a) for a, b in pairs} or archive != sorted(sum(europe, [])):
        raise ValueError('Group fixture dates or venues differ')

    season = json.loads(Path('src/data/bundesligaFixtures.json').read_text())[str(year)]
    clubs = season['clubs']
    league = [(day, clubs[h], clubs[a]) for games in season['rounds'] for day, h, a in games]
    if len(league) != 306 or len(set(league)) != 306:
        raise ValueError('Incomplete league')
    entrants = {team for _, a, b in archive for team in (a, b) if team in clubs}
    expected_entrants = {
        2005: {'Werder Bremen', 'Bayern Munich', 'Schalke 04'},
        2006: {'Werder Bremen', 'Bayern Munich', 'Hamburg'},
        2007: {'Werder Bremen', 'Stuttgart', 'Schalke 04'},
    }
    if entrants != expected_entrants[year]:
        raise ValueError('German entrants changed')
    windows = [*europe[:3], cup, *europe[3:]]
    result = []
    for index, games in enumerate(windows):
        dates = sorted({day for day, _, _ in games})
        earlier = {}
        if year == 2007 and index == 6:
            early = {(h, a) for d, h, a in games if d == '2007-12-04'}
            if early != {('AC Mailand', 'Celtic Glasgow'), ('Schachtar Donezk', 'Benfica Lissabon')}:
                raise ValueError('Unexpected early group games')
            earlier['earlierGames'] = [[dates[0], h, a] for h, a in sorted(early)]
            dates = dates[1:]
        if len(dates) != 2 or (date.fromisoformat(dates[1]) - date.fromisoformat(dates[0])).days != 1:
            raise ValueError(('Expected a two-day window', index, dates))
        if index and dates[0] <= result[-1]['days'][-1]:
            raise ValueError('Window out of order')
        after, conflicts = {}, []
        for club in clubs:
            played = [day for day, h, a in league if club in (h, a)]
            if len(set(played)) != 34:
                raise ValueError(('Incomplete team schedule', club))
            count = sum(d < dates[0] for d in played)
            after.setdefault(count, []).append(club)
        for day, home, away in league:
            if min(abs((date.fromisoformat(day) - date.fromisoformat(d)).days) for d in dates) < 2:
                conflicts.append([day, home, away])
        featured = {team: day for day, a, b in games for team in (a, b) if team in entrants}
        # Hamburg and Bremen both lost their first domestic tie in 2006.
        expected = {'Bayern Munich'} if year == 2006 and index == 3 else entrants
        if set(featured) != expected or any(c in entrants for _, h, a in conflicts for c in (h, a)):
            raise ValueError('A historical entrant would need a different date')
        # When a league match clashes, give the count before the window
        # and report the conflict separately. Never silently move a match.
        common = max(after, key=lambda k: len(after[k]))
        result.append({'round': 'Cup 2' if index == 3 else 'Group ' + str(index + (index < 3)),
                       'days': dates, 'actual': featured, 'afterLeague': common,
                       'exceptions': {c: k for k, teams in after.items() if k != common for c in teams},
                       'conflicts': conflicts, **earlier})
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    sources = parser.add_mutually_exclusive_group(required=True)
    sources.add_argument('--fetch', action='store_true')
    sources.add_argument('--source', type=Path)
    parser.add_argument('--year', type=int, choices=(2005, 2006, 2007), default=2005)
    args = parser.parse_args()

    def read(key, url):
        if args.source:
            return gzip.decompress((args.source / (f'{key}-{args.year}.gz')).read_bytes())
        with urlopen(url, timeout=30) as response:
            return response.read()

    rows = check(read, args.year)
    print('[\n  ' + ',\n  '.join(json.dumps(row, ensure_ascii=False) for row in rows) + '\n]')
