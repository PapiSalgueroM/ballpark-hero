"""Check every European date and pairing from the 2008 to 2017 groups to the finals.

Use --fetch for the public archives or --source DIR for gzip copies. Dates
and sides must agree before generating a single window. Do not import scores.
"""
import argparse
from collections import Counter
from datetime import date
import gzip
import html
import json
from pathlib import Path
import re
import subprocess

from germanCupOpeningDates import dfb


# DFB spelling after applying the domestic archive's German club aliases.
NAMES = {
    'Feyenoord Rotterdam': 'Feyenoord', 'RB Leipzig': 'Leipzig', 'Qarabag Agdam': 'Qarabağ',
    'Legia Warschau': 'Legia Warsaw', 'FK Rostow': 'Rostov', 'PFC Ludogorez Rasgrad': 'Ludogorets Razgrad',
    'Club Brügge': 'Club Brugge',
    'FK Astana': 'Astana', 'KAA Gent': 'Gent', 'Borussia Mönchengladbach': 'Gladbach',
    'AS Monaco': 'Monaco', 'PFC Ludogorets Razgrad': 'Ludogorets Razgrad', 'NK Maribor': 'Maribor',
    'FC Nordsjælland': 'Nordsjælland', 'FC Málaga': 'Málaga', 'HSC Montpellier': 'Montpellier',
    'Galatasaray Istanbul': 'Galatasaray', 'RSC Anderlecht': 'Anderlecht',
    'Borussia Dortmund': 'Dortmund', 'Bayer Leverkusen': 'Leverkusen', 'KRC Genk': 'Genk',
    'OSC Lille': 'Lille', 'SSC Neapel': 'Napoli', 'Otelul Galati': 'Oțelul Galați', 'FC Viktoria Pilsen': 'Viktoria Plzeň',
    'Spartak Moskau': 'Spartak Moscow', 'Ajax Amsterdam': 'Ajax', 'Benfica Lissabon': 'Benfica',
    'SC Braga': 'Braga', 'MSK Zilina': 'Žilina', 'FC Kopenhagen': 'Copenhagen', 'FC Twente Enschede': 'Twente',
    'FC Valencia': 'Valencia', 'AJ Auxerre': 'Auxerre', 'Partizan Belgrad': 'Partizan',
    'AC Florenz': 'Fiorentina', 'AS Rom': 'Roma', 'Aalborg BK': 'AaB', 'BATE Borissow': 'BATE Borisov',
    'Celtic Glasgow': 'Celtic', 'Dynamo Kiew': 'Dynamo Kyiv', 'FC Arsenal': 'Arsenal', 'FC Barcelona': 'Barcelona',
    'FC Basel': 'Basel', 'FC Chelsea': 'Chelsea', 'FC Liverpool': 'Liverpool', 'FC Porto': 'Porto',
    'FC Villarreal': 'Villarreal', 'FK Zenit St. Petersburg': 'Zenit Saint Petersburg', 'Fenerbahçe Istanbul': 'Fenerbahçe',
    'Girondins Bordeaux': 'Bordeaux', 'Inter Mailand': 'Inter Milan', 'Juventus Turin': 'Juventus',
    'Olympique Lyon': 'Lyon', 'Olympique Marseille': 'Marseille', 'Panathinaikos Athen': 'Panathinaikos',
    'Schachtar Donezk': 'Shakhtar Donetsk', 'Sporting Lissabon': 'Sporting CP', 'Steaua Bukarest': 'Steaua București',
    'AC Mailand': 'Milan', 'APOEL Nikosia': 'APOEL', 'AZ Alkmaar': 'AZ', 'Beşiktaş Istanbul': 'Beşiktaş',
    'Debreceni VSC': 'Debrecen', 'FC Sevilla': 'Sevilla', 'FC Zürich': 'Zürich', 'Glasgow Rangers': 'Rangers',
    'Olympiakos Piräus': 'Olympiacos', 'Rubin Kasan': 'Rubin Kazan', 'Standard Lüttich': 'Standard Liège',
    'ZSKA Moskau': 'CSKA Moscow', 'VfB Stuttgart': 'Stuttgart', 'VfL Wolfsburg': 'Wolfsburg', 'Internazionale': 'Inter Milan',
}
LATER_NAMES = {
    'AEK Athen': 'AEK Athens', 'BSC Young Boys': 'Young Boys', 'FK Roter Stern Belgrad': 'Red Star Belgrade',
    'TSG Hoffenheim': 'Hoffenheim', 'Lokomotive Moskau': 'Lokomotiv Moscow', 'Atalanta Bergamo': 'Atalanta',
    'RB Salzburg': 'Red Bull Salzburg', 'Slavia Prag': 'Slavia Prague', 'FC Midtjylland': 'Midtjylland',
    'FK Krasnodar': 'Krasnodar', 'Ferencvaros Budapest': 'Ferencváros', 'Istanbul Başakşehir': 'İstanbul Başakşehir',
    'Lazio Rom': 'Lazio', 'Stade Rennes': 'Rennes',
}
STAGES = ['achtelfinale', 'viertelfinale', 'halbfinale', 'finale']


def name_for(year, name):
    if year in (2022, 2023):
        name = {'Eintracht Frankfurt': 'Frankfurt', 'RC Lens': 'Lens', 'Royal Antwerpen': 'Antwerp'}.get(name, name)
    alias = NAMES.get(name, name)
    return LATER_NAMES.get(alias, alias) if year >= 2018 else alias


def official(year, stage, read):
    edition = f'{year}-{year+1}' if year <= 2018 else f'{year}-{(year+1)%100:02d}'
    url = f'https://datencenter.dfb.de/datencenter/champions-league/{edition}/{stage}'
    raw = read(f'cl-{stage}-{year}', url)
    # Drop the duplicate badges in the final table below the group fixtures.
    raw = re.sub(rb'alt="Vereinslogo [^"]+"(?! class="c-MatchTable-emblem")', b'', raw)
    knockout = stage in STAGES
    rows = [(d, name_for(year, h), name_for(year, a)) for (h, a), d in dfb(raw, year + knockout)]
    # Lisbon hosted single-game quarter-finals and semi-finals in August 2020.
    sizes = [16, 4, 2, 1] if year == 2019 else [16, 8, 4, 1]
    size = sizes[STAGES.index(stage)] if knockout else 12
    if len(rows) != size or len(set(rows)) != size:
        raise ValueError(('Incomplete stage', year, stage))
    return rows


def independent(year, stage, read):
    edition = f'{year}%E2%80%93{(year+1)%100:02d}'
    url = f'https://en.wikipedia.org/wiki/{edition}_UEFA_Champions_League_{stage}'
    text = read(f'{stage}-{year}', url).decode()
    for box in re.split(r'<div [^>]*?class="[^"]*footballbox[^"]*"[^>]*>', text)[1:]:
        day = re.search(r'<span class="[^"]*dtstart[^"]*">(\d{4}-\d\d-\d\d)</span>', box)

        def team(side):
            cell = re.search('<th [^>]*class="f' + side + '"[^>]*>(.*?)</th>', box, re.S)[1]
            name = html.unescape(re.sub('<[^>]+>', '', cell)).strip()
            return name_for(year, name)

        home, away = team('home'), team('away')
        stamp = day[1]
        if year == 2013 and (home, away) == ('Galatasaray', 'Juventus'):
            # Snow stopped play after 31 minutes. The DFB and UEFA
            # list the day the game resumed. Check both listed dates.
            if stamp != '2013-12-10' or 'resumed on 11 December 2013' not in re.sub('<[^>]+>', '', text):
                raise ValueError('Missing first day or resumption')
            stamp = uefa_day('2011849', read)
            if stamp != '2013-12-11':
                raise ValueError('Unexpected resumption')
        if year == 2020 and (home, away) == ('Paris Saint-Germain', 'İstanbul Başakşehir'):
            if stamp != '2020-12-08' or 'resumed on 9 December 2020' not in re.sub('<[^>]+>', '', text):
                raise ValueError('Missing first day or resumption in Paris')
            if '/match/2029469/' not in box or uefa_day('2029469', read) != '2020-12-09':
                raise ValueError('Unexpected Paris resumption')
            stamp = '2020-12-09'
        if year == 2021 and (home, away) == ('Atalanta', 'Villarreal'):
            if stamp != '2021-12-09' or '/match/2032674/' not in box or uefa_day('2032674', read) != stamp:
                raise ValueError('Unexpected Bergamo postponement')
        yield stamp, home, away


def uefa_day(key, read):
    url = f'https://www.uefa.com/uefachampionsleague/match/{key}/'
    text = read('uefa-' + key, url).decode()
    data = re.search(r'data-name="match-header" data-options="([^"]*)"', text)
    event = json.loads(html.unescape(data[1]))['match']
    if str(event['id']) != key or event['status'] != 'Finished':
        raise ValueError(('UEFA match mismatch', key))
    return event['kickOffTime']['date'][:10]


def check_bayern(quarters, read):
    # RSSSF omits the date exception for this quarter-final. Check the
    # original UEFA kickoff for each venue as well as the two stage lists.
    for key, home, away in [('302804', 'Barcelona', 'Bayern Munich'), ('302806', 'Bayern Munich', 'Barcelona')]:
        day = uefa_day(key, read)
        if (day, home, away) not in quarters:
            raise ValueError(('UEFA quarter-final mismatch', key, day))


def check_alternate(league, records):
    # A simulated German entrant could need the deferred October game
    # restored to the round four weekend. Test both sides of that change.
    affected = ('Frankfurt', 'Karlsruhe')
    postponed = ('2008-10-22', *affected)
    alternate = list(league)
    alternate[alternate.index(postponed)] = ('2008-09-13', *affected)
    reserved = {date.fromisoformat(t) for r in records for t in r['dates']}
    for club in affected:
        dates = {d for d, a, b in alternate if club in (a, b)}
        expected = [sum(d < r['dates'][0] for d in dates) for r in records[:6]]
        if len(dates) != 34 or expected != [4, 6, 8, 11, 14, 16] or sum(d < '2008-09-23' for d in dates) != 5:
            raise ValueError(('Unexpected alternative dates', club))
        others = {date.fromisoformat(d) for d in dates if d != '2008-09-13'}
        if min(abs((date(2008, 9, 13) - other).days) for other in others | reserved) < 3:
            raise ValueError(('Alternative creates another conflict', club))


def check(year, read):
    field = json.loads(Path('src/data/bundesligaFixtures.json').read_text())[str(year)]
    clubs = field['clubs']
    league = [(d, clubs[h], clubs[a]) for r in field['rounds'] for d, h, a in r]
    if len(league) != 306 or len(set(league)) != 306:
        raise ValueError('Incomplete Bundesliga season')
    groups = [game for g in 'abcdefgh' for game in official(year, 'gruppe-' + g, read)]
    rounds = [official(year, stage, read) for stage in STAGES]
    for stage, listed in [('group_stage', groups), ('knockout_phase', sum(rounds, []))]:
        other = list(independent(year, stage, read))
        # The neutral Rome final lists Manchester United first at the
        # DFB and Barcelona first in the other archive. Keep the exact
        # direction of both legs of every home-and-away tie.
        if year == 2008 and stage == 'knockout_phase':
            if rounds[-1] != [('2009-05-27', 'Manchester United', 'Barcelona')]:
                raise ValueError('Unexpected Rome final')
            if other[-1] != ('2009-05-27', 'Barcelona', 'Manchester United'):
                raise ValueError('Independent Rome final changed')
            other[-1] = rounds[-1][0]
        if sorted(other) != sorted(listed):
            raise ValueError((year, stage, sorted(set(other) ^ set(listed))))
    if year == 2008:
        check_bayern(rounds[1], read)

    def window(name, rows):
        days = sorted({d for d, _, _ in rows})
        if (date.fromisoformat(days[-1]) - date.fromisoformat(days[0])).days > 1:
            raise ValueError(('Split window', name, days))
        actual = {c: d for d, h, a in rows for c in [h, a] if c in clubs}
        counts = {c: sum(d < days[0] and c in (a, b) for d, a, b in league) for c in clubs}
        common = Counter(counts.values()).most_common(1)[0][0]
        exceptions = {c: n for c, n in counts.items() if n != common}
        close = [[d, h, a] for d, h, a in league
                 if min(abs((date.fromisoformat(d) - date.fromisoformat(t)).days) for t in days) < 2]
        expected = {
            (2008, 'Group 3', '2008-10-21'): [['2008-10-22', 'Frankfurt', 'Karlsruhe']],
            (2010, 'Last 16 leg 1', '2011-02-15'): [['2011-02-16', 'Hamburg', 'St. Pauli']],
            (2015, 'Semi-final leg 2', '2016-05-03'): [['2016-05-02', 'Werder Bremen', 'Stuttgart']],
            (2017, 'Last 16 leg 1', '2018-02-20'): [['2018-02-19', 'Frankfurt', 'Leipzig']],
            (2017, 'Last 16 leg 2', '2018-03-13'): [['2018-03-12', 'Werder Bremen', 'Koln']],
            (2017, 'Quarter-final leg 2', '2018-04-10'): [['2018-04-09', 'Leipzig', 'Leverkusen']],
        }
        if close != expected.get((year, name, days[0]), []):
            raise ValueError(('Unexpected nearby fixture', close))
        return dict(round=name, games=len(rows), dates=days, actual=actual, afterLeague=common,
                    exceptions=exceptions, conflicts=close)

    records = [window(f'Group {i+1}', sorted(groups)[16*i:16*i+16]) for i in range(6)]
    for stage, rows in zip(['Last 16', 'Quarter-final', 'Semi-final', 'Final'], rounds):
        size = 4 if year >= 2009 and stage == 'Last 16' else max(1, len(rows) // 2)
        for i in range(0, len(rows), size):
            label = stage if stage == 'Final' else stage + ' leg ' + str(1 + 2*i//len(rows))
            records.append(window(label, sorted(rows)[i:i+size]))
    if year == 2008:
        if ['2008-10-22', clubs.index('Frankfurt'), clubs.index('Karlsruhe')] not in field['rounds'][3]:
            raise ValueError('Unexpected fourth round')
        check_alternate(league, records)
    return records


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start', type=int, default=2008, choices=range(2008, 2018, 2),
                        help='First year of the two seasons to check')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--source', type=Path)
    mode.add_argument('--fetch', action='store_true')
    args = parser.parse_args()

    def source(key, url):
        if args.source:
            return gzip.decompress((args.source / f'{key}.gz').read_bytes())
        return subprocess.check_output(['curl', '-fsSL', '--max-time', '40', url])

    years = range(args.start, args.start + 2)
    print(json.dumps({year: check(year, source) for year in years}, indent=2, ensure_ascii=False))
