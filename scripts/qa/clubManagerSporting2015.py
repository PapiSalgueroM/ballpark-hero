"""Read-only 2015/16 Sporting CP league checks for the Sebastián Coates loan.

Pass player-scores v679, ewenme/transfers premier-league.csv, the BDFutbol
folder and Sunderland notices from clubManagerSunderlandMoves2015.py.
Pass --deadline a gzip of the full Liga Portugal deadline-day bulletin at
https://arquivo.pt/noFrame/replay/20160202193747id_/https://ligaportugal.pt//noticias//fecho-do-mercado-informacoes-ao-longo-do-dia/
Save www.bdfutbol.com/es/t/t2015-165001.html as t2015-165001.html.gz
and each es/p/p.php?id=<id> from its JSEGID.lig as p<id>.html.gz.
"""
import argparse
from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import re

from clubManagerRacing2005 import plain, read_gzip
from clubManagerSunderlandMoves2015 import notices, verify_register

# BDFutbol to player-scores. Keep the mapping independent of shirt and role.
PLAYERS = {
    70059: 45026, 18007: 13217, 70053: 74550, 70057: 139336, 97974: 148666,
    27267: 149729, 70041: 56810, 70061: 100131, 25240: 174915, 95581: 39642,
    70060: 77066, 70055: 27346, 70049: 257448, 70043: 110074, 23001: 197602,
    95353: 5957, 82346: 116918, 95590: 102427, 97597: 119164, 70054: 92899,
    70048: 73852, 70047: 149249, 70058: 139395, 70045: 182711, 70056: 225984,
    70050: 53847, 70040: 135057, 70051: 189453, 302239: 122077, 70052: 123252,
    70042: 90367, 70044: 343602, 70046: 256977,
}
COATES = 102427


def cards(folder):
    page = read_gzip(folder / 't2015-165001.html.gz')
    assert 'Plantilla del Sporting de Portugal 2015-16 Primeira Liga' in page
    ids = json.JSONDecoder().raw_decode(page.split("var JSEGID=JSON.parse('")[1])[0]['lig']
    assert len(ids) == len(set(ids)) == 34
    sheets, totals = {}, {}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', page, re.S):
        match = re.search(r"href='../j/j(\d+)\.html'", row)
        if not match:
            continue
        pid = PLAYERS[int(match[1])]
        assert pid not in totals
        cols = [plain(v) for v in row.split('</td>')]
        totals[pid] = tuple(int(cols[i]) for i in (0, 6, 7, 10, 11))
    assert len(totals) == len(PLAYERS) == 33
    assert totals[COATES] == (13, 13, 13, 0, 1097)
    for mid in ids:
        raw = read_gzip(folder / f'p{mid}.html.gz')
        title, = re.findall(r'<title>(.*?)</title>', raw)
        day = '-'.join(re.search(r'(\d\d/\d\d/20\d\d) \| BDFutbol', title)[1].split('/')[::-1])
        assert day not in sheets and 'Sporting de Portugal' in title
        side = 0 if title.startswith('Sporting de Portugal - ') else 1
        tabs = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', raw, re.S) if 'href="../j/j' in t]
        assert len(tabs) == 4
        team = {}
        for bench, tab in enumerate([tabs[side], tabs[side + 2]]):
            for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', tab, re.S):
                match = re.search(r'href="../j/j(\d+)\.html"', row)
                if not match:
                    continue
                pid = PLAYERS[int(match[1])]
                assert pid not in team
                shirt = int(plain(row.split('</td>')[0]))
                role = 'start' if not bench else 'sub' if 'title="Entra"' in row else 'unused'
                team[pid] = (role, shirt)
        assert sum(v[0] == 'start' for v in team.values()) == 11, day
        sheets[day] = team
    for pid, (shirt, games, starts, unused, _) in totals.items():
        actual = Counter(row[pid] for row in sheets.values() if pid in row)
        assert actual == Counter({('start', shirt): starts, ('sub', shirt): games - starts,
                                  ('unused', shirt): unused}), (pid, actual, totals[pid])
    return sheets


def sporting(folder, filename, key):
    with (folder / (filename + '.csv')).open(encoding='utf-8-sig') as f:
        fields = next(csv.reader([next(f)]))
        selected = (s for s in f if ',"336",' in s and ('"2015-' in s or '"2016-' in s))
        for row in csv.DictReader(selected, fieldnames=fields):
            if row[key] == '336' and '2015-08-01' <= row['date'] <= '2016-05-31':
                yield row


def compare(folder, sheets):
    games, played = {}, {}
    for row in sporting(folder, 'appearances', 'player_club_id'):
        if row['competition_id'] != 'PO1':
            continue
        game, day, pid = row['game_id'], row['date'], int(row['player_id'])
        assert games.setdefault(game, day) == day and (day, pid) not in played
        played[day, pid] = int(row['minutes_played'])
    assert len(games) == len(set(games.values())) == 34 and set(games.values()) == sheets.keys()
    used, lineups, missing = set(), defaultdict(dict), set()
    for row in sporting(folder, 'game_lineups', 'club_id'):
        game, day, pid = row['game_id'], row['date'], int(row['player_id'])
        if game not in games:
            continue
        assert games[game] == day and pid not in lineups[day]
        appears = (day, pid) in played
        if appears:
            used.add((day, pid))
        assert row['type'] in ('starting_lineup', 'substitutes')
        start = row['type'] == 'starting_lineup'
        if start and not appears:
            missing.add((day, pid))
        role = 'start' if start else 'sub' if appears else 'unused'
        lineups[day][pid] = role, int(row['number'])
    assert used == played.keys()
    # Keep the omissions visible and separate from agreement on the two
    # independent team sheets. Never invent minutes from a starting role.
    expected = {(day, 45026) for day in sheets} | {('2015-10-04', 122077)}
    assert missing == expected, (missing - expected, expected - missing)
    assert all(sheets[day][pid][0] == 'start' for day, pid in missing)
    differences = {(day, pid): (team.get(pid), lineups[day].get(pid)) for day, team in sheets.items()
                   for pid in team.keys() | lineups[day].keys() if team.get(pid) != lineups[day].get(pid)}
    assert not differences, differences
    assert all(len(team) == 18 for team in sheets.values())
    outings = sorted(day for day, team in sheets.items() if COATES in team)
    assert COATES not in sheets['2016-01-30']
    assert outings[0] == '2016-02-08' and outings[-1] == '2016-05-15' and len(outings) == 13
    assert [played[day, COATES] for day in outings] == [90] * 12 + [17]
    print('Sporting CP league. 34 sheets, 374 starts, 33 identities, 612 selections checked.')
    print('Missing rows in appearances.csv confirmed by both sheets. Rui Patrício 34, Tobias Figueiredo 1.')
    print('Coates 13. No selection on January 30. First start February 8. 13 starts, 1097 minutes.')
    print('A first appearance bounds eligibility. It does not establish the registration day or fee.')


def deadline(path):
    """Compare the league's actual filing bulletin, separate from clearance."""
    from html import unescape
    report = ' '.join(plain(unescape(read_gzip(path))).split())
    assert 'Terminou o segundo período de inscrições 1 de fevereiro de 2016' in report
    assert 'lista completa da documentação apresentada ao longo do último dia do segundo período de inscrições de 2015/2016' in report
    sections = report.split('Fecho do mercado – Lista documentação apresentada ')[1:]
    assert [section.split(':', 1)[0] for section in sections] == [
        'até às 12h30', 'até às 18h', 'até às 21h', 'entre as 21h e as 24h']
    assert [section.count('Coates') for section in sections] == [0, 0, 1, 0]
    # The league printed "Sebastien". Preserve the source spelling here.
    rows = [line.strip() for line in sections[2].split('--')]
    assert 'Sebastien Coates Nion – Transferência internacional- Sporting CP' in rows
    print('Liga Portugal filed documents list, 1 February 2016. Coates to Sporting CP, international transfer, 21h update.')
    print('The list confirms receipt by 21h. Clearance time, effective date and fee remain unconfirmed.')


def extension(folder, path):
    """Use the dated snapshot, not the eventual season totals or transfer."""
    from html import unescape
    release = ' '.join(unescape(plain(read_gzip(path))).split())
    assert 'Sporting renova empréstimo de Sebastián Coates' in release
    assert '10 maio, 2016' in release and 'O jogador chegou a Alvalade em janeiro' in release
    assert 'Sunderland AFC e com o atleta Sebastián Coates para prolongar o empréstimo até final da época 2016/2017' in release
    assert '12 partidas para o Campeonato Nacional e um para a Liga Europa' in release
    apps = sorted((r['date'], r['competition_id'], int(r['minutes_played']))
                  for r in sporting(folder, 'appearances', 'player_club_id')
                  if int(r['player_id']) == COATES)
    at_release = [a for a in apps if a[0] <= '2016-05-10']
    assert Counter(comp for _, comp, _ in at_release) == {'PO1': 12, 'EL': 1}
    assert [r for r in at_release if r[1] == 'EL'] == [('2016-02-18', 'EL', 73)]
    assert apps[len(at_release):] == [('2016-05-15', 'PO1', 17)]
    print('Sporting announcement, May 10. January arrival, loan extended through 2016/17.')
    print('12 league appearances and one in Europe on that date. League appearance 13 followed on May 15.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    for arg in ('records', 'register', 'profiles', 'articles'):
        parser.add_argument(arg, type=Path)
    parser.add_argument('--renewal', type=Path, help='Gzip of the Sporting announcement on 10 May 2016')
    parser.add_argument('--deadline', type=Path, help='Gzip of the final Liga Portugal list dated 1 February 2016')
    args = parser.parse_args()
    notices(args.articles)
    verify_register(args.records, args.register)
    compare(args.records, cards(args.profiles))
    if args.deadline:
        deadline(args.deadline)
    if args.renewal:
        extension(args.records, args.renewal)
