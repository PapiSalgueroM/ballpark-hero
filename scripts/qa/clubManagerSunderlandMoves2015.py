"""Read-only 2015/16 audit. Inputs are player-scores v679, ewenme/transfers
premier-league.csv, BDFutbol t2015-16<ID>.html.gz and p<ID>.html.gz
(from es/t/ and es/p/p.php?id=<ID>), and the notices and reports
listed by --sources saved as <key>.gz. Never create a registration from a fee.
"""
import argparse
from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import re

from clubManagerGenoa2015 import article
from clubManagerRacing2005 import plain, read_gzip
from clubManagerSunderland2015 import PEOPLE

CLUBS = {
    '289': (2015, 'Sunderland', 'Sunderland AFC'),
    '148': (2017, 'Tottenham', 'Tottenham Hotspur'),
    '31': (2013, 'Liverpool', 'Liverpool FC'),
    '873': (2031, 'Crystal Palace', 'Crystal Palace'),
    '1010': (2034, 'Watford', 'Watford FC'),
}
# ID, BDFutbol ID, register name, from, to, reported price or movement.
MOVES = [
    ('96754', 95339, 'Fabio Borini', '31', '289', '€10.70m'),
    ('102427', 95590, 'Sebastián Coates', '31', '289', '€2.80m'),
    ('27114', 95033, 'Younès Kaboul', '148', '289', '€4.30m'),
    ('255916', 84138, 'DeAndre Yedlin', '148', '289', 'loan transfer'),
    ('95435', 95567, 'Connor Wickham', '289', '873', '€10.00m'),
    ('47659', 90791, 'Costel Pantilimon', '289', '1010', '?'),
]
# Shirt, league games played, starts, unused. A team profile is not a start.
LEAGUE = {
    ('289', '96754'): (9, 26, 22, 3),
    ('289', '102427'): (22, 16, 14, 6),
    ('289', '27114'): (15, 23, 22, 1),
    ('289', '255916'): (24, 23, 21, 8),
    ('148', '255916'): (12, 0, 0, 0),
    ('873', '95435'): (21, 21, 15, 0),
    ('289', '47659'): (1, 17, 17, 3),
    ('1010', '47659'): (18, 0, 0, 16),
}
NOTICES = {
    'sun230borini02015': 'https://web.archive.org/web/20150902183246/http://www.safc.com/news/team-news/2015/august/borini-returns-to-sunderland',
    'sun230wickham02015': 'https://web.archive.org/web/20150905150442/http://www.safc.com/news/team-news/2015/august/wickham-joins-palace',
    'sun230pickford02015': 'https://web.archive.org/web/20150801235239/http://www.safc.com/news/team-news/2015/july/pickford-joins-preston',
    'sun230kaboul02015': 'https://web.archive.org/web/20150813023702/http://www.safc.com/news/team-news/2015/july/yk/black-cats-sign-kaboul',
    'sun230bridcutt02015': 'https://web.archive.org/web/20151130030652/http://www.safc.com/news/team-news/2015/november/bridcutt-joins-leeds',
    'sun230kirchhoff02016': 'https://web.archive.org/web/20160209142205/http://www.safc.com/news/team-news/2016/january/black-cats-sign-kirchhoff',
    'sun230coates02016': 'https://web.archive.org/web/20160131233659/http://www.safc.com/news/team-news/2016/january/coates-heads-out-on-loan',
    'sun230lamine02016': 'https://web.archive.org/web/20160130040440/http://www.safc.com/news/team-news/2016/january/lamine-kone-signs-for-sunderland',
    'sun230pickford02016': 'https://web.archive.org/web/20160131200911/http://www.safc.com/news/team-news/2016/january/pickford-pens-new-deal',
    'sun230khazri02016': 'https://web.archive.org/web/20160201065832/http://www.safc.com/news/team-news/2016/january/sunderland-sign-khazri',
    'sun230pantilim02016': 'https://web.archive.org/web/20160119221916/http://www.watfordfc.com/news/article/costel-pantilimon-watford-fc-sunderland-premier-league-2910487.aspx',
}


REPORTS = {
    'bbc230352706472': 'https://web.archive.org/web/20160205014851/http://www.bbc.co.uk/sport/football/35270647',
    'bbc230351547912': 'https://web.archive.org/web/20160103231328/http://www.bbc.co.uk/sport/0/football/35154791',
}


def notices(folder):
    checks = {
        'sun230borini02015': ['31 August, 2015', 'Fabio Borini from Liverpool for an undisclosed fee', 'four-year deal'],
        'sun230wickham02015': ['03 August, 2015', 'Connor Wickham has joined Crystal Palace on a five-year deal for an undisclosed fee'],
        'sun230pickford02015': ['31 July, 2015', 'Jordan Pickford has joined Preston North End on a season-long loan'],
        'sun230kaboul02015': ['16 July, 2015', 'Younes Kaboul from Tottenham Hotspur', 'four-year deal for an undisclosed fee'],
        'sun230bridcutt02015': ['26 November, 2015', 'Liam Bridcutt has joined Leeds United on loan'],
        'sun230kirchhoff02016': ['07 January, 2016', 'Bayern Munich defender Jan Kirchhoff', 'eighteen-month deal'],
        'sun230coates02016': ['28 January, 2016', 'Sebastian Coates', 'Sporting Lisbon on loan for the remainder of the season'],
        'sun230lamine02016': ['27 January, 2016', 'Lamine Kone', 'from French side FC Lorient, for an undisclosed fee'],
        'sun230pickford02016': ['26 January, 2016', 'Jordan Pickford has signed a new deal', 'until 2020'],
        'sun230khazri02016': ['30 January, 2016', 'Wahbi Khazri from French club Bordeaux', 'four-and-a-half-year deal'],
        'sun230pantilim02016': ['19 Jan 2016', 'Costel Pantilimon has today completed a permanent transfer',
                                'three-and-a-half year deal with Watford', 'undisclosed fee from fellow Premier League side Sunderland'],
    }
    assert checks.keys() == NOTICES.keys()
    for key, terms in checks.items():
        article(folder, key, terms)
    print(len(checks), 'club notices. Four permanent moves with undisclosed fees. Register estimates kept separate.')


def verify_register(folder, register):
    with register.open(encoding='utf-8-sig') as f:
        trades = Counter((r['club_name'], r['player_name'], r['transfer_movement'], r['club_involved_name'],
                          r['transfer_period'], r['fee']) for r in csv.DictReader(f) if r['year'] == '2015')
    for _, _, name, source, dest, value in MOVES + [('255916', 84138, 'DeAndre Yedlin', '289', '148', 'End of loanMay 31, 2016')]:
        period = 'Winter' if dest == '1010' else 'Summer'
        for club, side, other in [(source, 'out', dest), (dest, 'in', source)]:
            short = 'Spurs' if other == '148' else CLUBS[other][1]
            assert trades[CLUBS[club][2], name, side, short, period, value] == 1, (name, side)
    assert trades['Sunderland AFC', 'Sebastián Coates', 'out', 'Sporting CP', 'Winter', 'Loan fee:€250Th.'] == 1
    with (folder / 'transfers.csv').open(encoding='utf-8-sig') as f:
        events = Counter((r['player_id'], r['transfer_date'], r['from_club_id'], r['to_club_id'], r['transfer_fee'])
                         for r in csv.DictReader(f) if r['player_id'] in ('255916', '102427') and
                         '2015-05-31' <= r['transfer_date'] <= '2016-05-31')
    assert events == Counter([
        ('255916', '2015-09-01', '148', '289', '0.000'), ('255916', '2016-05-31', '289', '148', '0.000'),
        ('102427', '2015-05-31', '289', '31', '0.000'), ('102427', '2015-07-01', '31', '289', '2800000.000'),
        ('102427', '2016-01-31', '289', '336', '0.000'),
    ])
    print('Seven movements checked on both sides. Coates loan announced Jan 28, dataset Jan 31. Effective day and fee unresolved.')


def profiles(folder):
    actual = {}
    people = {key: pid for pid, key, *_ in MOVES}
    for club, (code, name, _) in CLUBS.items():
        raw = read_gzip(folder / f't2015-16{code}.html.gz')
        assert f'Plantilla del {name} 2015-16 Premier League' in raw
        starts = 0
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', raw, re.S):
            match = re.search(r"href='../j/j(\d+)\.html'", row)
            if not match:
                continue
            cols = [plain(v) for v in row.split('</td>')]
            starts += int(cols[7])
            if int(match[1]) in people:
                key = club, people[int(match[1])]
                assert key not in actual
                actual[key] = tuple(int(cols[i]) for i in (0, 6, 7, 10))
        assert starts == 38 * 11, (name, starts)
    assert actual == LEAGUE, actual
    print('Five BDFutbol clubs with 418 starts each. Eight player and club combinations checked.')


def rows(folder, file, team):
    with (folder / (file + '.csv')).open(encoding='utf-8-sig') as f:
        fields = next(csv.reader([next(f)]))
        selected = (line for line in f if '"2015-' in line or '"2016-' in line)
        for row in csv.DictReader(selected, fieldnames=fields):
            if row[team] in CLUBS and '2015-08-08' <= row['date'] <= '2016-05-21':
                yield row


def match_cards(folder):
    page = read_gzip(folder / 't2015-162015.html.gz')
    ids = json.JSONDecoder().raw_decode(page.split("var JSEGID=JSON.parse('")[1])[0]['lig']
    assert len(ids) == len(set(ids)) == 38
    results = {}
    for mid in ids:
        raw = read_gzip(folder / f'p{mid}.html.gz')
        title, = re.findall(r'<title>(.*?)</title>', raw)
        day = '-'.join(re.search(r'(\d\d/\d\d/20\d\d) \| BDFutbol', title)[1].split('/')[::-1])
        assert day not in results and 'Sunderland' in title
        side = 0 if title.startswith('Sunderland - ') else 1
        tabs = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', raw, re.S) if 'href="../j/j' in t]
        assert len(tabs) == 4
        team = {}
        for bench, tab in enumerate([tabs[side], tabs[side + 2]]):
            for line in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tab, re.S):
                match = re.search(r'href="../j/j(\d+)\.html"', line)
                if not match:
                    continue
                player = int(match[1])
                shirt = int(plain(line.split('</td>')[0]))
                role = 'S' if not bench else 'U' if 'title="Entra"' in line else 'B'
                assert player not in team
                team[player] = role, shirt
        assert sum(v[0] == 'S' for v in team.values()) == 11
        results[day] = team
    return results


def compare_benches(folder, articles, lineups):
    # Separate the raw disagreement from the independent contemporary reports.
    by_date = match_cards(folder)
    assert by_date.keys() == lineups.keys()
    names = {**PEOPLE, 25173: 320213}
    mismatches = {}
    for day, squad in by_date.items():
        by_player = {(names[pid], role, shirt) for pid, (role, shirt) in squad.items()}
        if lineups[day] != by_player:
            mismatches[day] = by_player - lineups[day], lineups[day] - by_player
    assert mismatches == {
        '2015-12-30': (set(), {(258653, 'B', 31)}),
        '2016-01-16': ({(102427, 'B', 22)}, {(36500, 'B', 20)}),
    }, mismatches
    article(articles, 'bbc230351547912', ['Sunderland 0-1 Liverpool', '30 December 2015',
            'Substitutes 01 Pantilimon 17 Lens 19 Graham 20 Toivonen 24 Yedlin 31 Beadling 41 Watmore'])
    article(articles, 'bbc230352706472', ['Tottenham Hotspur 4-1 Sunderland', '16 Jan 2016',
            'Substitutes 8 Rodwell 9 Borini 22 Coates 25 Mannone 26 Fletcher 27 Kirchhoff 41 Watmore'])
    assert all(len(card) == 18 for card in lineups.values())
    print('38 Sunderland sheets, 682 direct agreements. BBC confirms Beadling vs Liverpool and Coates at Spurs.')


def verify_matches(folder, profiles_dir, articles):
    competitions, played = {}, set()
    ids = {pid for pid, *_ in MOVES}
    for r in rows(folder, 'appearances', 'player_club_id'):
        team, game, pid = r['player_club_id'], r['game_id'], r['player_id']
        assert competitions.setdefault(game, r['competition_id']) == r['competition_id']
        if pid in ids or (team == '289' and r['competition_id'] == 'GB1'):
            assert (team, game, pid) not in played
            played.add((team, game, pid))
    starters, picks, dates = Counter(), defaultdict(Counter), defaultdict(list)
    used = set()
    lineups = defaultdict(set)
    for r in rows(folder, 'game_lineups', 'club_id'):
        team, game, pid = r['club_id'], r['game_id'], r['player_id']
        comp = competitions[game]
        start = r['type'] == 'starting_lineup'
        if comp == 'GB1' and start:
            starters[team, game] += 1
        if team == '289' and comp == 'GB1':
            assert r['type'] in ('starting_lineup', 'substitutes')
            role = 'S' if start else 'U' if (team, game, pid) in played else 'B'
            lineups[r['date']].add((int(pid), role, int(r['number'])))
        if (team, game, pid) in played:
            assert (team, game, pid) not in used
            used.add((team, game, pid))
        if pid not in ids:
            continue
        assert (team, pid) in LEAGUE and int(r['number']) == LEAGUE[team, pid][0], r
        appeared = (team, game, pid) in played
        assert appeared or not start, r
        dates[team, pid].append(r['date'])
        picks[team, pid, comp]['start' if start else 'on' if appeared else 'unused'] += 1
    assert played == used
    compare_benches(profiles_dir, articles, lineups)
    assert Counter(c for c, _ in starters) == Counter({club: 38 for club in CLUBS})
    assert set(starters.values()) == {11}
    for key, (shirt, games, starts, unused) in LEAGUE.items():
        got = picks[key + ('GB1',)]
        expected = Counter(start=starts, on=games - starts, unused=unused)
        if key == ('289', '102427'):
            # Jan 16, one missing unused listing in v679. Never count a game played.
            assert got == Counter(start=14, on=2, unused=5)
            got = got + Counter(unused=1)
        assert got == expected, (key, got)
    assert min(dates['289', '96754']) > '2015-08-31'
    assert min(dates['289', '255916']) >= '2015-09-01'
    assert max(dates['289', '102427']) < '2016-01-28'
    assert max(dates['289', '47659']) < '2016-01-19' <= min(dates['1010', '47659'])
    assert picks['1010', '47659', 'FAC'] == Counter(start=3, unused=1)
    print('190 league team sheets. Six moves checked for appearances, starts, bench places and shirts after reconciliation.')
    print('Pantilimon at Watford wore 18. 16 unused league places. Three FA Cup starts and one unused cup place.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('--sources', action='version', version='\n'.join(f'{key} {url}' for key, url in {**NOTICES, **REPORTS}.items()))
    for arg in ('records', 'register', 'profiles', 'articles'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    notices(args.articles)
    verify_register(args.records, args.register)
    profiles(args.profiles)
    verify_matches(args.records, args.profiles, args.articles)
