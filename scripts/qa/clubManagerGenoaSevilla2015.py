"""Cross-check winter 2016 without editing any squad or assuming a registration date.

Supply the v679 directory, ewenme primera-division.csv, BDFutbol's t2015-16.html
(Spanish league), the profile cache from the Genoa trial, the article cache and
a new output path. Use --sources to print the archive URLs. Gzip the reports
with the file names shown. The Spanish p<ID>.html.gz entries in the profile
cache are https://www.bdfutbol.com/es/p/p.php?id=<ID> for each Sevilla fixture.
"""
import argparse
import csv
from datetime import datetime
from html import unescape
import json
from pathlib import Path
import re
import sys

from clubManagerFrosinoneParents import season
from clubManagerRacing2005 import plain, read_gzip

REPORTS = [
    ('PALGENz0', '20150827085602', '2015-08-23'),
    ('GENVERz0', '20150902235244', '2015-08-30'),
    ('FIOGENz0', '20150916001623', '2015-09-12'),
    ('GENJUVz0', '20150922235439', '2015-09-20'),
    ('LAZGENz0', '20150927232401', '2015-09-23'),
    ('GENMILz0', '20150929190851', '2015-09-27'),
    ('UDIGENz0', '20151008113824', '2015-10-04'),
    ('GENCHIz0', '20151022004811', '2015-10-18'),
    ('EMPGENz0', '20151027180926', '2015-10-24'),
    ('TORGENz0', '20151102202607', '2015-10-28'),
    ('GENNAPz0', '20151106071002', '2015-11-01'),
    ('FROGENz0', '20151125194419', '2015-11-08'),
    ('GENSASz0', '20151126235831', '2015-11-22'),
    ('GENCARother2', '20160304060318', '2015-11-29'),
    ('INTGENother0', '20151208174056', '2015-12-05'),
    ('GENBOLz0', '20151218054658', '2015-12-12'),
    ('ROMGENz0', '20160123114608', '2015-12-20'),
    ('GENSAMz0', '20160107064114', '2016-01-05'),
    ('ATAGENz0', '20160112203617', '2016-01-10'),
    ('GENPALz0', '20160119212944', '2016-01-17'),
    ('VERGENz0', '20160127030525', '2016-01-24'),
    ('GENFIOz0', '20160202184706', '2016-01-31'),
    ('JUVGENz0', '20160206180032', '2016-02-03'),
    ('GENLAZz0', '20160208203721', '2016-02-06'),
    ('MILGENz0', '20160218044003', '2016-02-14'),
    ('GENUDIz0', '20160223232900', '2016-02-21'),
    ('CHIGENz0', '20160302052200', '2016-02-28'),
    ('GENEMPz0', '20160311080226', '2016-03-06'),
    ('GENTORz0', '20160315195715', '2016-03-13'),
    ('NAPGENz0', '20160324051842', '2016-03-20'),
    ('GENFROz0', '20160406132223', '2016-04-03'),
    ('SASGENz0', '20160412202229', '2016-04-09'),
    ('CARGENz0', '20160419120900', '2016-04-16'),
    ('GENINTz0', '20160424110954', '2016-04-20'),
    ('BOLGENz0', '20160429115305', '2016-04-24'),
    ('GENROMz0', '20160505100354', '2016-05-02'),
    ('SAMGENz0', '20160511101701', '2016-05-08'),
    ('GENATAz0', '20160518183157', '2016-05-15'),
]
KEEPERS = {
    1: (110923, 'Mattia Perin'), 23: (85240, 'Eugenio Lamanna'), 27: (42744, 'Samir Ujkani'),
    32: (88685, 'Antonio Donnarumma'), 39: (312773, 'Daniele Sommariva'),
}
PREVIOUS = [('2015-01-25', 27981, 'Left-Back'), ('2015-03-22', 28060, 'Right Midfield'),
            ('2015-05-10', 28141, 'Right Midfield')]


def sources():
    for n, (key, stamp, _) in enumerate(REPORTS, 1):
        path = f'www.legaseriea.it/it/serie-a-tim/match-report/2015-16/UNICO/UNI/{n}/{key[:6]}'
        yield key, 'https://web.archive.org/web/' + stamp + '/http://' + path
    for _, number, _ in PREVIOUS:
        yield 'p' + str(number), f'https://www.bdfutbol.com/es/p/p.php?id={number}'


def official(records, folder):
    sheets = season(records)
    appearances, team = {}, {}
    changed = {}
    named = 0
    for key, stamp, day in REPORTS:
        raw = read_gzip(folder / (key + '.gz'))
        assert datetime.fromisoformat(day).strftime('%d/%m/%Y') in raw and '/web/' + stamp + '/' in raw
        card = sheets['252', day]
        team[day] = {}
        listed = set()
        for role, heading in [('S', 'Formazione'), ('B', 'Panchina')]:
            box = raw.split('<h3>' + heading + ' Genoa</h3>')[1].split('</table>')[0]
            rows = [(unescape(plain(tr)), tr) for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', box, re.S) if plain(tr)]
            if role == 'S':
                assert len(rows) == 11, day
            numbers = set()
            for line, html in rows:
                number = int(line.split()[0])
                assert number not in listed, (day, line)
                listed.add(number)
                numbers.add(number)
                if number in KEEPERS:
                    pid, name = KEEPERS[number]
                    assert name in line and card[pid][1] == number
                    team[day][number] = role
                if number == 11:
                    which = 'Diogo Figueiras' if day < '2016-01-01' else 'Alessio Cerci'
                    assert which in line
                    appearances[day] = (which, role == 'S' or 'title="Entra"' in html)
                if day == '2015-08-23' and number in (33, 36):
                    assert {33: 'Juraj Kucka', 36: 'Samuel Delli Carri'}[number] in line
            named += len(rows)
            archived = {n for status, n in card.values() if (status == 'S') == (role == 'S')}
            if archived != numbers:
                changed[day, role] = sorted(archived - numbers), sorted(numbers - archived)
        assert list(team[day].values()).count('S') == 1
    assert len(team) == 38 and named == 794 and changed == {
        ('2015-08-23', 'B'): ([35], [36]), ('2015-09-27', 'B'): ([98], []), ('2015-12-20', 'B'): ([11], []),
    }, changed
    assert all(set(team[day]) == {1, 23, 32} for day in team if day.startswith('2016-01'))
    assert set(team['2015-12-20']) == {1, 23, 27}
    sommariva = [day for day, entries in team.items() if 39 in entries]
    assert not any('2015-09-27' < day < '2016-04-16' for day in sommariva)
    loan = {d: played for d, (name, played) in appearances.items() if name == 'Diogo Figueiras'}
    replacement = min(d for d, (name, _) in appearances.items() if name == 'Alessio Cerci')
    assert len(loan) == 15 and sum(loan.values()) == 9 and max(loan) == '2015-12-12', loan
    assert replacement == '2016-01-24'
    print('Genoa, 38 official sheets, 418 starts and 376 bench entries. Keeper shirts by date', team)
    print('Sommariva on the bench', sommariva)
    print('Shirt 11, last Genoa league sheet for Figueiras', max(loan), 'first for Cerci', replacement)
    return {day: sorted(team[day]) for day in team}


def tag(raw, day, number):
    assert datetime.fromisoformat(day).strftime('%d/%m/%Y') + ' | BDFutbol' in raw and 'Sevilla' in raw
    lines = [tr for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', raw, re.S) if 'href="../j/j15208.html"' in tr]
    if not lines:
        return
    line, = lines
    assert int(plain(line).split()[0]) == number and 'Diogo' in plain(line)
    return 'starting_lineup' if line in raw.split('<h2>Suplentes</h2>')[0] else 'substitutes'


def player_data(records, file):
    with (records / (file + '.csv')).open(encoding='utf-8-sig') as f:
        names = next(csv.reader([next(f)]))
        for row in csv.DictReader((line for line in f if ',"172181","368",' in line), fieldnames=names):
            if row['player_id'] == '172181' and row['date'] <= '2016-05-31':
                yield row


def spain(records, transfers, season_page, profiles, articles):
    with transfers.open(encoding='utf-8-sig') as stream:
        events = {(r['transfer_period'], r['transfer_movement'], r['fee']) for r in csv.DictReader(stream)
                  if r['club_name'] == 'Sevilla FC' and r['player_name'] == 'Diogo Figueiras'
                  and r['club_involved_name'] == 'Genoa' and r['year'] == '2015'}
    assert events == {('Summer', 'out', 'loan transfer'), ('Winter', 'in', 'End of loanJan 16, 2016')}
    rows = {row['date']: row for row in player_data(records, 'game_lineups')}
    for day, number, position in PREVIOUS:
        assert rows[day]['position'] == position
        assert tag(read_gzip(articles / f'p{number}.gz'), day, 5) == rows[day]['type'] == 'starting_lineup'
    appearances = {r['date']: r for r in player_data(records, 'appearances') if '2015-08-01' <= r['date']}
    shirts = {}
    games = set()
    for row in re.findall('<tr[^>]+>(.*?)</tr>', season_page.read_text(), re.S):
        if '>Sevilla<' not in row or 'p.php?id=' not in row:
            continue
        day = datetime.strptime(plain(row)[:10], '%d/%m/%Y').date().isoformat()
        number = re.search(r'p\.php\?id=(\d+)', row)[1]
        games.add(number)
        result = tag(read_gzip(profiles / f'p{number}.html.gz'), day, 17)
        assert result == rows.get(day, {}).get('type'), (day, result)
        if result:
            assert rows[day]['number'] == '17'
            shirts[day] = result
    starts = {d for d, status in shirts.items() if status == 'starting_lineup'}
    assert len(games) == 38 and len(shirts) == 9 and min(shirts) == '2016-02-07'
    assert starts == {d for d, r in appearances.items() if r['competition_id'] == 'ES1'} and len(starts) == 4
    assert min(starts) == '2016-03-05' and sum(int(appearances[d]['minutes_played']) for d in starts) == 278
    assert rows['2016-02-25']['number'] == '41' and appearances['2016-02-25']['competition_id'] == 'EL'
    assert min(appearances) == '2016-02-25'
    print('Sevilla, 38 sheets. 9 listings at 17, four starts, 278 minutes. Europa League at 41.')
    print('Earlier Sevilla starts at 5', PREVIOUS)
    return sorted(shirts)


def molde(records, folder):
    """Compare event labels separately from the recorded seconds and player minutes."""
    def load(key):
        return json.loads(read_gzip(folder / (key + '.gz')))
    lineup = load('euLine')
    assert lineup['matchId'] == '2017194' and lineup['awayTeam']['team']['id'] == '52714'
    sevilla = lineup['awayTeam']
    incoming, = (p for p in sevilla['bench'] if p['player']['id'] == '250061619')
    outgoing, = (p for p in sevilla['field'] if p['player']['id'] == '1905873')
    assert incoming['player']['birthDate'] == '1991-07-01'
    assert (incoming['jerseyNumber'], outgoing['jerseyNumber']) == (41, 22)

    sheet = read_gzip(folder / 'bdfSev.gz')
    assert 'Molde - Sevilla (1 - 0) 25/02/2016 | BDFutbol' in sheet
    rows = re.findall(r'<tr\b[^>]*>(.*?)</tr>', sheet, re.S)
    on, = (r for r in rows if 'href="../j/j15208.html"' in r)
    off, = (r for r in rows if 'Konoplyanka' in r)
    assert plain(on) == '41 Diogo 80' and 'title="Entra"' in on
    assert plain(off) == '22 Konoplyanka 80' and 'title="Sale"' in off

    report = load('summary')
    assert report['header']['id'] == '439200'
    sub, = (m for m in report['commentary'] if 'Diogo Figueiras replaces Yevhen Konoplyanka' in m['text'])
    assert sub['time']['displayValue'] == "80'" and sub['time']['value'] == 4860
    app, = (r for r in player_data(records, 'appearances') if r['game_id'] == '2646029')
    used, = (r for r in player_data(records, 'game_lineups') if r['game_id'] == '2646029')
    assert app['date'] == used['date'] == '2016-02-25' and app['competition_id'] == 'EL'
    assert used['type'] == 'substitutes' and used['number'] == '41'
    assert int(app['minutes_played']) == 90 - sub['time']['value'] // 60 == 9
    print('Molde. UEFA bench 41 replaces 22. Display 80, numerical field 4860 seconds, player record 9 minutes.')
    print('Keep each source convention. No proof of exact seconds on the field or the loan filing day.')


if __name__ == '__main__':
    if sys.argv[1:] == ['--sources']:
        for key, url in sources():
            print(key + '.gz', url)
        sys.exit()
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ['records', 'transfers', 'season_page', 'profiles', 'articles', 'output']:
        parser.add_argument(field, type=Path)
    parser.add_argument('--molde', type=Path, help='Gzip folder with euLine, bdfSev and summary for 25 February')
    args = parser.parse_args()
    if args.molde:
        molde(args.records, args.molde)
    keepers = official(args.records, args.articles)
    games = spain(args.records, args.transfers, args.season_page, args.profiles, args.articles)
    with args.output.open('x') as f:
        json.dump(dict(keepers=keepers, sevilla=games, prior=PREVIOUS), f)
