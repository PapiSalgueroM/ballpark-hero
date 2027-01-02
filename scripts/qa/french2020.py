"""Audit Ligue 1 2020/21 and generate its fixture calendar.

Use local copies of www.rsssf.org/tablesf/fran2021.html,
www.football-data.co.uk/mmz4281/2021/F1.csv and
www.bdfutbol.com/es/t/tfra2020-21.html in that order.
Stdout is a chronological [date, source round, home, away] list without results.
Append --clock to write src/data/frenchCareerCalendar.json instead.
Use --results only for the separate score replay in src/test/fixtures/french2020.json.
"""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date, datetime
from itertools import permutations
from pathlib import Path

names = {
    'LeMans': 'Le Mans', 'LeHavre': 'Le Havre', 'Arles': 'Arles-Avignon',
    'Ajaccio': 'AC Ajaccio', 'Evian-Thonon': 'Evian', 'Évian': 'Evian', 'Evian Thonon Gaillard': 'Evian',
    'Gazélec Ajaccio': 'GFC Ajaccio', 'G.Ajaccio': 'GFC Ajaccio', 'Ajaccio GFCO': 'GFC Ajaccio',
    'Paris-SG': 'PSG', 'Paris SG': 'PSG', 'St Etienne': 'Saint-Étienne',
    'Saint-Etienne': 'Saint-Étienne', 'Nimes': 'Nîmes', 'Stade de Reims': 'Reims',
    'Girondins de Bordeaux': 'Bordeaux', 'Olympique Lyonnais': 'Lyon', 'Olympique de Marseille': 'Marseille',
}


def team(name):
    return names.get(name, name)


def plain(raw):
    return ' '.join(re.sub('<[^>]*>', ' ', raw).split())


def match_date(stamp):
    return datetime.strptime(stamp, '%d/%m/%Y').date()


def delays_2015(fixtures):
    late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
    assert late == [
        ('2015-09-29', 7, 'Lille', 'Nantes'), ('2015-11-04', 9, 'Nice', 'Nantes'),
        ('2016-03-09', 27, 'Bastia', 'Nantes'), ('2016-03-09', 28, 'GFC Ajaccio', 'Marseille'),
        ('2016-05-11', 35, 'Bordeaux', 'PSG'),
    ]
    # Lille and PSG played the League Cup final on 23 April.
    # Lille vs Angers moved too, but took place before round 36.
    extra = ('2016-04-27', 35, 'Lille', 'Angers')
    assert extra in fixtures and extra not in late
    return sorted([*late, extra])


def archive(path, season=2020):
    text = path.read_text(encoding='latin1')
    if season == 2010:
        assert text.count('\nRound 1 \n') >= 1
        text = text.replace('\nRound 1 \n', '\nRound 1\n', 1)
    rows = text.split('\nRound 1\n', 1)[1].split('Final Table:', 1)[0]
    if season == 2001:
        assert rows.count('Montpellier  abd Monaco') == 1 and "abandoned at 0-0 in 23' due to frozen pitch" in rows
        assert rows.count('Marseille    abd Auxerre') == 1 and "abandoned at 1-0 in 58' due to torrential rain" in rows
        replay = 'Marseille    3-0 Auxerre         [replayed entirely]'
        assert rows.count(replay) == 1
        rows = rows.replace(replay, 'Marseille    3-0 Auxerre')
    if season == 2002:
        # Two nominal home games used another ground. Keep the designated home team.
        for game in ('Marseille    0-2 Nantes         [in Lyon]', 'Ajaccio      0-2 Guingamp       [in Bastia]'):
            assert rows.count(game) == 1
            rows = rows.replace(game, game.split(' [')[0].rstrip())
        rows = rows.replace('Le Havre', 'LeHavre')
    if season == 2003:
        # 38 results and three goalkeeper or dismissal notes name the club.
        assert rows.count('Le Mans') == 41
        rows = rows.replace('Le Mans', 'LeMans')
    if season == 2004:
        assert rows.count('Paris SG') == 38
        rows = rows.replace('Paris SG', 'Paris-SG')
    if season == 2005:
        # Round 22 was stopped after 15 minutes. Keep only the February replay.
        assert rows.count("Saint Etienne abd Toulouse           [abandoned at 0-0 in 15' due to") == 1
        assert rows.count("Marseille     1-0 Rennes              frozen pitch]") == 1
        assert rows.count("[Feb 1, replay]\nSaint-Etienne 1-3 Toulouse") == 1
        assert rows.count('Le Mans') == rows.count('Paris SG') == 38
        rows = rows.replace('Le Mans', 'LeMans').replace('Paris SG', 'Paris-SG')
        rows = rows.replace('[Feb 1, replay]', '[Feb 1]').replace('              frozen pitch]', '')
    if season == 2006:
        # The award note continues beside the PSG row and its scorers.
        assert rows.count('Le Mans') == 38
        assert rows.count('Nantes        awd Toulouse           [awarded 0-0 win to Toulouse;') == 1
        assert rows.count("Paris-SG      2-1 Troyes              abandoned at 0-0 in 87' due") == 1
        assert rows.count('to pitch invasion]') == 1
        rows = rows.replace('Le Mans', 'LeMans')
        rows = re.sub(r'(?m)^Nantes +awd Toulouse .+$', 'Nantes 0-0 Toulouse', rows)
        rows = re.sub(r'(?m)^Paris-SG +2-1 Troyes +abandoned .+$', 'Paris-SG 2-1 Troyes', rows)
    if season == 2007:
        assert rows.count('Le Mans') == 38 and rows.count('Lorient       0-0 caen') == 1
        # The 1 September entry has a Windows-1252 dash between the scores.
        assert rows.count('Lyon          3\x962 Le Mans') == 1
        rows = rows.replace('Lyon          3\x962 Le Mans', 'Lyon          3-2 Le Mans')
        rows = rows.replace('Le Mans', 'LeMans').replace('Lorient       0-0 caen', 'Lorient       0-0 Caen')
    if season == 2008:
        assert rows.count('Le Mans') == rows.count('Le Havre') == 38
        assert rows.count('valenciennes') == 1 and 'Paris-SG      2-2 valenciennes' in rows
        rows = rows.replace('Le Mans', 'LeMans').replace('Le Havre', 'LeHavre').replace('valenciennes', 'Valenciennes')
    if season == 2009:
        assert rows.count('Paris SG') == rows.count('Le Mans') == 38
        assert rows.count('valenciennes') == 1 and 'Montpellier   2-1 valenciennes' in rows
        rows = rows.replace('Paris SG', 'PSG').replace('Le Mans', 'LeMans').replace('valenciennes', 'Valenciennes')
    if season == 2013:
        assert re.search(r'Final \[Apr 19, Paris\]\s+Lyon\s+1-2 Paris-Saint-Germain', text)
        assert re.search(r'Final \[May 3, Paris\]\s+Rennes\s+0-2 Guingamp', text)
        # The note on the suspended player wraps onto Bordeaux vs Monaco.
        assert 'Nantes        awd Bastia        [awarded 0-0 win to Bastia; originally 2-0,' in rows
        assert 'Bordeaux      0-2 Monaco         Nantes fielded a suspended player]' in rows
        rows = re.sub(r'(?m)^Nantes +awd Bastia .+$', 'Nantes 0-0 Bastia', rows)
        rows = rows.replace('Nantes fielded a suspended player]', '')
    if season == 2014:
        assert re.search(r'Final \[Apr 11, Paris\]\s+Paris-Saint-Germain\s+4-0 Bastia', text)
        # RSSSF places two Lens home fixtures just before the correct
        # date heading. Require the original rows and check each
        # corrected date against BDFutbol, OpenFootball and Football-Data.
        for match, day in [('Lens          0-2 Lyon', 'Jan 17'), ('Lens          0-1 Montpellier', 'May 10')]:
            assert rows.count(match) == 1 and rows.split(match)[1].lstrip().startswith('[' + day + ']')
            rows = rows.replace(match, '[' + day + ']\n' + match)
    if season == 2015:
        assert re.search(r'Final \[Apr 23\]\s+Paris-Saint-Germain\s+2-1 Lille', text)
        assert rows.count('G. Ajaccio') == 38
        rows = rows.replace('G. Ajaccio', 'G.Ajaccio')
    if season == 2016:
        # Both notes wrap onto the next match line. Require the original
        # decisions before parsing the score columns, including the replay.
        assert 'Metz          abd Lyon' in rows and '0-3 Lyon          [replay behind closed doors]' in rows
        assert 'Bastia        awd Lyon          [awarded 0-0 win to Lyon' in rows
        # RSSSF repeats the August home side in May. Check against the three other feeds.
        assert '[May 5]\nBordeaux      2-2 Saint-Etienne' in rows
        rows = rows.replace('Bordeaux      2-2 Saint-Etienne', 'Saint-Etienne 2-2 Bordeaux')
        rows = rows.replace('awd Lyon', '0-0 Lyon')
        rows = re.sub(r'(?m)^(\S+\s+\d+-\d+\s+\S+)[ ]{2,}(?:\[|hit by|at half-time).*$', r'\1', rows)
    def club(label):
        # In these three editions RSSSF prints Paris for PSG.
        return 'PSG' if season in (2001, 2002, 2003) and label == 'Paris' else team(label)

    games = {}
    number = 1
    for line in rows.splitlines():
        day = re.search(r'\[([A-Z][a-z]+) (\d+)\]', line)
        if day:
            month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split().index(day[1]) + 1
            played = date(season if month >= (7 if season in (2001, 2005) else 8) else season + 1, month, int(day[2]))
        if line.startswith('Round '):
            number = int(line.split()[1])
        m = re.fullmatch(r'(\S+)\s+(\d+)-(\d+)\s+(\S+)', line.strip())
        if m:
            pair = club(m[1]), club(m[4])
            assert pair not in games, pair
            games[pair] = played, number, int(m[2]), int(m[3])
    if season == 2001:
        assert len(games) == 306
    else:
        assert len(games) == 380
    return games


def audit(rss, results, report, include_results=False):
    games = archive(rss)
    checks = {}
    for number, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", report.read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        pair = team(home), team(away)
        assert pair not in checks
        checks[pair] = match_date(stamp), int(number), *map(int, score.split())
    assert checks.keys() == games.keys()
    days = defaultdict(set)
    fixtures = []
    changed = {}
    with results.open(encoding='latin1') as src:
        for row in csv.DictReader(src):
            pair = team(row['HomeTeam']), team(row['AwayTeam'])
            original, number, home, away = games.pop(pair)
            played = match_date(row['Date'])
            assert checks[pair] == (played, number, home, away), (pair, checks[pair], played)
            assert (home, away) == (int(row['FTHG']), int(row['FTAG'])), pair
            if original != played:
                assert original == date(2021, 3, 13) and number == 29
                changed[pair] = played.day
            for club in pair:
                assert played not in days[club], (club, played)
                days[club].add(played)
            fixture = (played.isoformat(), number, *pair)
            fixtures.append((*fixture, home, away) if include_results else fixture)
    assert not games and len(days) == 20 and set(permutations(days, 2)) == checks.keys()
    assert all(len(dates) == 38 for dates in days.values())
    assert Counter(r for _, r, *_ in fixtures) == Counter({i: 10 for i in range(1, 39)})
    assert changed == {('Reims', 'Lyon'): 12, ('Nîmes', 'Montpellier'): 14, ('Dijon', 'Bordeaux'): 14,
                       ('Lens', 'Metz'): 14, ('Lorient', 'Nice'): 14, ('Rennes', 'Strasbourg'): 14,
                       ('Monaco', 'Lille'): 14, ('PSG', 'Nantes'): 14}, changed
    print('380 fixtures, 38 dates per club. BDFutbol and Football-Data agree on all eight round 29 corrections.', file=sys.stderr)
    return sorted(fixtures)


def clock(fixtures):
    clubs = sorted({club for _, _, home, away in fixtures for club in (home, away)})
    slots = {club: chr(97 + i) for i, club in enumerate(clubs)}
    rounds = []
    delayed = []
    for number in range(1, 39):
        games = [(day, h, a) for day, r, h, a in fixtures if r == number]
        assert sorted(name for _, h, a in games for name in (h, a)) == clubs
        rounds.append(' '.join(day[5:7] + day[8:] + slots[h] + slots[a] for day, h, a in games))
        # Each normal round spanned at most three days. All ten catch-up
        # fixtures were played on their own, including Lens vs PSG.
        for day, _, _ in games:
            if (date.fromisoformat(day) - date.fromisoformat(games[0][0])).days > 2:
                assert sum(d == day for d, *_ in fixtures) == 1
                delayed.append(day)
    assert len(delayed) == 10
    return {2020: dict(clubs=clubs, rounds=rounds, rescheduled=sorted(delayed))}


if __name__ == '__main__':
    emit = sys.argv[-1] == '--clock'
    replay = sys.argv[-1] == '--results'
    rows = audit(*map(Path, sys.argv[1:-1] if emit or replay else sys.argv[1:]), include_results=replay)
    if replay:
        print('[\n  ' + ',\n  '.join(json.dumps(game, ensure_ascii=False) for game in rows) + '\n]')
    else:
        print(json.dumps(clock(rows) if emit else rows, ensure_ascii=False, indent=2 if emit else None))
