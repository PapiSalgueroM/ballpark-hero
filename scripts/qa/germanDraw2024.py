"""Rebuild 2024-25 or 2025-26 fixtures with no historical scores or winners.

Use --source with the files from germanCupSeasonWindows --league-phase
or --fetch. Compare the full home and away draw against OpenFootball and
Kicker, and the 36 participants against the existing ESPN season ledger.
"""
import argparse
from collections import Counter
from datetime import datetime, date
import gzip
import json
from pathlib import Path
import re
import subprocess
import sys

from germanCupOpeningDates import kicker
from germanLeague2022 import calendar
from germanCalendars2022 import near


# In-game name, Kicker, OpenFootball, ESPN. Keep different clubs separate.
NAMES = """AC Milan|AC Mailand|AC Milan|AC Milan
AS Monaco|AS Monaco|AS Monaco FC|AS Monaco
Aston Villa|Aston Villa|Aston Villa FC|Aston Villa
Atalanta|Atalanta Bergamo|Atalanta BC|Atalanta
Atletico Madrid|Atletico Madrid|Club Atlético de Madrid|Atlético Madrid
Young Boys|BSC Young Boys|BSC Young Boys|Young Boys
Bayern Munich|Bayern Munich|FC Bayern München|Bayern Munich
Benfica|Benfica Lissabon|Sport Lisboa e Benfica|Benfica
Celtic|Celtic Glasgow|Celtic FC|Celtic
Club Brugge|Club Brügge|Club Brugge KV|Club Brugge
Dinamo Zagreb|Dinamo Zagreb|GNK Dinamo Zagreb|Dinamo Zagreb
Dortmund|Dortmund|Borussia Dortmund|Borussia Dortmund
Arsenal|FC Arsenal|Arsenal FC|Arsenal
Barcelona|FC Barcelona|FC Barcelona|Barcelona
Bologna|FC Bologna|Bologna FC 1909|Bologna
Girona|FC Girona|Girona FC|Girona
Liverpool|FC Liverpool|Liverpool FC|Liverpool
Feyenoord|Feyenoord Rotterdam|Feyenoord Rotterdam|Feyenoord Rotterdam
Inter Milan|Inter Mailand|FC Internazionale Milano|Internazionale
Juventus|Juventus Turin|Juventus FC|Juventus
Leipzig|Leipzig|RB Leipzig|RB Leipzig
Leverkusen|Leverkusen|Bayer 04 Leverkusen|Bayer Leverkusen
Lille|Lille OSC|Lille OSC|Lille
Manchester City|Manchester City|Manchester City FC|Manchester City
PSV|PSV Eindhoven|PSV|PSV Eindhoven
Paris Saint-Germain|Paris St. Germain|Paris Saint-Germain FC|Paris Saint-Germain
Salzburg|RB Salzburg|FC Red Bull Salzburg|RB Salzburg
Real Madrid|Real Madrid|Real Madrid CF|Real Madrid
Red Star Belgrade|Roter Stern Belgrad|FK Crvena Zvezda|Red Star Belgrade
Shakhtar Donetsk|Schachtar Donezk|FK Shakhtar Donetsk|Shakhtar Donetsk
Slovan Bratislava|Slovan Bratislava|ŠK Slovan Bratislava|Slovan Bratislava
Sparta Prague|Sparta Prag|AC Sparta Praha|Sparta Prague
Sporting CP|Sporting Lissabon|Sporting Clube de Portugal|Sporting CP
Brest|Stade Brest|Stade Brestois 29|Brest
Sturm Graz|Sturm Graz|SK Sturm Graz|SK Sturm Graz
Stuttgart|Stuttgart|VfB Stuttgart|VfB Stuttgart
Ajax|Ajax Amsterdam|AFC Ajax|Ajax Amsterdam
Athletic Bilbao|Athletic Bilbao|Athletic Club|Athletic Club
Chelsea|FC Chelsea|Chelsea FC|Chelsea
FC Copenhagen|FC Kopenhagen|FC København|F.C. København
Villarreal|FC Villarreal|Villarreal CF|Villarreal
Bodø/Glimt|FK Bodö/Glimt|FK Bodø/Glimt|Bodo/Glimt
Frankfurt|Frankfurt|Eintracht Frankfurt|Eintracht Frankfurt
Galatasaray|Galatasaray SK|Galatasaray SK|Galatasaray
Newcastle|Newcastle United|Newcastle United FC|Newcastle United
Olympiacos|Olympiakos Piräus|PAE Olympiakos SFP|Olympiacos
Marseille|Olympique Marseille|Olympique de Marseille|Marseille
Pafos|Pafos FC|Paphos FC|Pafos
Kairat Almaty|Qairat Almaty|FK Kairat|Kairat Almaty
Qarabag|Qarabag Agdam|Qarabağ Ağdam FK|FK Qarabag
Napoli|SSC Neapel|SSC Napoli|Napoli
Slavia Prague|Slavia Prag|SK Slavia Praha|Slavia Prague
Tottenham|Tottenham Hotspur|Tottenham Hotspur FC|Tottenham Hotspur
Union Saint-Gilloise|Union Saint-Gilloise|Royale Union Saint-Gilloise|Union St.-Gilloise"""
names = [row.split('|') for row in NAMES.splitlines()]
local = {r[1]: r[0] for r in names}
international = {r[2]: r[0] for r in names}


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def draw(official, matchdays, windows, year, clubs):
    schedule = []
    day = number = None
    for line in official.decode().split('▪ Playoffs,')[0].splitlines():
        if line.startswith('▪ League, Matchday '):
            number = int(line.split()[-1])
            day = None
        heading = re.fullmatch(r'  (?:Tue|Wed|Thu) ([A-Z][a-z]+) (\d+)(?: \d{4})?', line)
        if heading:
            season_year = year + int(heading[1] == 'Jan')
            day = datetime.strptime(f'{season_year} {heading[1]} {heading[2]}', '%Y %b %d').date().isoformat()
        if ' v ' not in line:
            continue
        pair = re.match(r'^\s*(?:\d+:\d+ +)?(.+?) \(([A-Z]{3})\) +v (.+?) \(([A-Z]{3})\)', line)
        if not pair or not day or not number or pair[2] == pair[4]:
            raise ValueError(('Invalid draw', line))
        schedule.append((number, day, international[pair[1]], international[pair[3]]))
    if len(schedule) != 144:
        raise ValueError('Incomplete competition')
    fixtures = []
    for i, page in enumerate(matchdays, 1):
        games = sorted((day, local[h], local[a]) for (h, a), day in kicker(page, year + int(i > 6)))
        other = sorted((d, h, a) for n, d, h, a in schedule if n == i)
        if games != other or sorted(c for d, h, a in games for c in (h, a)) != clubs:
            raise ValueError(('Different European fixtures', i))
        slot = windows[i-1]
        if sorted({d for d, _, _ in games}) != slot['dates']:
            raise ValueError(('Date mismatch', i))
        for d, h, a in games:
            if any(slot['actual'].get(c, d) != d for c in (h, a)):
                raise ValueError(('Wrong day', i, h, a))
        fixtures.append([[clubs.index(h), clubs.index(a)] for d, h, a in games])
    if (len({frozenset((h, a)) for games in fixtures for h, a in games}) != 144
            or Counter(h for games in fixtures for h, a in games) != Counter({i: 4 for i in range(36)})):
        raise ValueError('Invalid venue or repeat')
    return fixtures


def build(source, year):
    edition = f'{year}-{(year + 1) % 100:02d}'
    field = read('scripts/data/cmUclFormat.json')['asPlayed'][edition]['table']['espn']['rows']
    clubs = sorted(row[0] for row in names if row[3] in {r[0] for r in field})
    if len(field) != 36 or len(set(clubs)) != 36 or len(clubs) != 36:
        raise ValueError('Changed European field')

    def load(key, url):
        if source:
            raw = (source / f'{year}-{key}').read_bytes()
            return gzip.decompress(raw) if key.endswith('.gz') else raw
        return subprocess.check_output(['curl', '-fsSL', '--max-time', '45', url])

    league, record = calendar(year, load, read('scripts/data/germanCupOpeningDates.json')[str(year)])
    if record != next(s for s in read('scripts/data/germanLeague2022.json') if s['year'] == year):
        raise ValueError('Unreviewed Bundesliga change')
    reference = read('scripts/data/germanLeaguePhaseDates.json')[str(year)]
    cutoffs = read('scripts/data/germanCupLeaguePhaseWindows.json')[str(year)]['europe']
    windows = reference['europe']
    official = load('official-euro.gz', f'https://raw.githubusercontent.com/openfootball/champions-league/master/{edition}/cl.txt')
    pages = [load(f'champions-league-{n}.gz', f'https://www.kicker.de/champions-league/spieltag/{edition}/{n}')
             for n in range(1, 9)]
    games = draw(official, pages, windows, year, clubs)
    for i in range(8):
        # A reversed fixture still contains all 36 clubs on the same day.
        changed = list(pages)
        home, away = next(kicker(pages[i], year + int(i > 5)))[0]
        original = re.search(rb'"homeTeam"\s*:\s*\{.*?"name"\s*:\s*"([^"]+)"', pages[i])
        visitor = re.search(rb'"awayTeam"\s*:\s*\{.*?"name"\s*:\s*"([^"]+)"', pages[i])
        if not original or not visitor or home == away:
            raise ValueError('Unrecognised Kicker teams')
        raw = pages[i]
        for hit, value in sorted([(original, visitor[1]), (visitor, original[1])], key=lambda p: -p[0].start(1)):
            raw = raw[:hit.start(1)] + value + raw[hit.end(1):]
        changed[i] = raw
        try:
            draw(official, changed, windows, year, clubs)
        except ValueError:
            continue
        raise AssertionError('Accepted a reversed venue')
    entrants = read('src/data/germanChampionsLeagueEntries.json')[str(year)]
    if sorted(set(clubs) & set(league['clubs'])) != entrants or len(entrants) != (5 if year == 2024 else 4):
        raise ValueError('Missing German entrant')
    if len(windows) != 17 or len(cutoffs) != 17:
        raise ValueError('Incomplete knockout slots')
    # A replacement takes the draw of the German club that finished
    # lowest among the original Bundesliga entrants the previous season.
    alternate = 'Stuttgart' if year == 2024 else 'Dortmund'
    original = {team: [d for r in league['rounds'] for d, a, b in r if i in (a, b)]
                for i, team in enumerate(league['clubs'])}
    moves = reference['conditionalMoves']
    changes = 0
    for team in league['clubs']:
        for qualified in [False, True]:
            moved = next((pair for pair in moves if qualified and team in pair), [])
            dates = {club: list(ds) for club, ds in original.items()}
            if moved:
                changes += 1
                if not any([league['clubs'][h], league['clubs'][a]] == moved and d == '2026-01-27'
                           for d, h, a in league['rounds'][15]):
                    raise ValueError(('Wrong January fixture', moved))
                for club in moved:
                    dates[club].remove('2026-01-27')
                    if any(near(d, '2026-03-04') for d in dates[club]):
                        raise ValueError(('No room for make-up game', club))
                    dates[club].append('2026-03-04')

            def check_date(club, day, after):
                if (len(dates[club]) != 34 or any(near(day, d) for d in dates[club])
                        or sum(d < day for d in dates[club]) != after):
                    raise ValueError(('Unsafe date or cutoff', club, day, after))

            # Both clubs in a rescheduled match need an updated cup cutoff.
            for club in moved or [team]:
                for rnd in reference['cup']:
                    if 'pair' in rnd and club not in rnd['pair']:
                        continue
                    after = rnd['exceptions'].get(club, rnd['afterLeague'])
                    if moved:
                        after = rnd.get('ifQualified', {}).get(club, after)
                    days = [d for d in rnd['dates'] if d not in rnd.get('unavailable', {}).get(club, [])]
                    if not days:
                        raise ValueError(('No available cup date', club, rnd))
                    for day in days:
                        check_date(club, day, after)
            if not qualified:
                continue
            for n, w in enumerate(windows):
                days = [w['actual'].get(team, w['actual'][alternate])] if n < 8 else w['dates']
                for d in days:
                    if d not in w['restricted'].get(team, w['dates']):
                        raise ValueError(('European restriction', team, d))
                    check_date(team, d, w['exceptions'].get(team, cutoffs[n]))
    if changes != (4 if year == 2025 else 0):
        raise ValueError(('Unexpected fixture moves', changes))

    def slot(days, after):
        if (date.fromisoformat(days[-1]) - date.fromisoformat(days[0])).days + 1 != len(days):
            raise ValueError(('Nonconsecutive window', days))
        return dict(day=days[0], days=len(days), after=after)

    knockout = [slot(w['dates'], cutoffs[i]) for i, w in enumerate(windows) if i >= 8]
    cup = [dict(**slot(w['dates'], w['afterLeague']), round=w['round'],
                **({'pair': w['pair']} if 'pair' in w else {})) for w in reference['cup']]
    print(year, 'checked 144 pairings, eight reversed venues, 306 league games, 36 calendars and',
          changes, 'alternate moves', file=sys.stderr)
    result = dict(league=league, clubs=clubs, rounds=games, cup=cup, knockout=knockout,
                  dates={team: [w['actual'][team] for w in windows[:8]] for team in entrants})
    if year == 2025:
        result.update(conditionalMoves=moves, alternate=alternate)
        for slot, rnd in zip(cup, reference['cup']):
            slot.update({k: rnd[k] for k in ('exceptions', 'unavailable', 'ifQualified') if rnd.get(k)})
        result['exceptions'] = [w['exceptions'] for w in windows]
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    parser.add_argument('--year', type=int, choices=(2024, 2025), default=2024)
    args = parser.parse_args()
    print(json.dumps(build(args.source, args.year), ensure_ascii=False, separators=(',', ':')))
