"""Rebuild the football-data.co.uk league results used by the historical
English promotion tests. Run from the repo root with --cache /path/to/csv.
No clubs are inferred by fuzzy matching. Real results never enter game saves.

For the independent 2020-21 audit, add the following arguments:
--league-one DIR/eng21.html DIR/leagueone.html DIR/leaguetwo.html

Save these files in DIR, including the following season next to eng21.html:
eng21.html https://www.rsssf.org/tablese/eng2021.html
eng22.html https://www.rsssf.org/tablese/eng2022.html
leagueone.html https://en.wikipedia.org/wiki/2020%E2%80%9321_EFL_League_One
leaguetwo.html https://en.wikipedia.org/wiki/2020%E2%80%9321_EFL_League_Two

The optional CSV cache uses opening year and division (e.g. 2020-E2.csv).
Store E0 and E1 for 2005, 2010, 2015 and 2020, plus E2 and E3 for 2020 and 2021.
The audit also needs 2021-E1.csv. For --second-summer add 2021-E0.csv
and each 2022 file (E0 to E3 and EC). Run with --league-one and --national.
For --third-summer include the five 2023 files and eng23.html from
https://www.rsssf.org/tablese/eng2023.html alongside eng21.html.
For --fourth-summer add the five 2024 files and eng24.html from
https://www.rsssf.org/tablese/eng2024.html. Save oxmatch.html from
https://www.theguardian.com/football/article/2024/may/08/peterborough-oxford-united-league-one-playoff-match-report
For --fifth-summer add the five 2025 files and eng25.html from
https://www.rsssf.org/tablese/eng2025.html. Also save blades.html from
https://www.efl.com/news/2024/april/11/efl-statement--sheffield-united-football-club/
For --sixth-summer add the five 2026 CSVs (membership only) and
eng26.html https://www.rsssf.org/tablese/eng2026.html
owls.html https://www.efl.com/news/2025/october/24/efl-statement--sheffield-wednesday-football-club/
december.html https://www.theguardian.com/football/2025/dec/01/sheffield-wednesday-hit-with-six-point-deduction-for-further-payment-failures
foxesFeb.html https://www.efl.com/news/2026/february/05/premier-league-commission---/
baggies.html https://www.efl.com/news/2026/april/24/efl-statement--west-bromwich-albion-football-club/
saints.html https://www.efl.com/news/2026/may/19/efl-statement-southampton-football-club/
appeal.html https://www.efl.com/news/2026/may/20/efl-statement--southampton-football-club/
matchSept.html https://www.bbc.com/sport/football/live/cz717vwg410t
returnApril.html https://www.wealdstonefc.com/report-wealdstone-1-1-scunthorpe-utd/
Use the season URL in results() below, e.g. 2020-E2.csv comes from
https://www.football-data.co.uk/mmz4281/2021/E2.csv

Add --national DIR/national.html for the two League Two vacancies.
Use https://en.wikipedia.org/wiki/2020%E2%80%9321_National_League
and cache 2020-EC.csv and 2021-EC.csv too. Save each linked BBC match report
from /sport/football/NUMBER as NUMBER.html next to national.html.
"""
import argparse
import csv
import html
import io
import json
import re
from pathlib import Path
from urllib.request import urlopen

OUTPUT = Path('scripts/data/clubManagerEnglishScores.json')
NAMES = {
    'Fylde': 'AFC Fylde',
    'Aldershot': 'Aldershot Town', 'Stockport': 'Stockport County', 'Torquay': 'Torquay United',
    'Sutton': 'Sutton United', 'Hartlepool': 'Hartlepool United', 'Dag and Red': 'Dagenham & Redbridge',
    'Halifax': 'FC Halifax Town', 'Maidenhead': 'Maidenhead United', 'King’s Lynn': "King's Lynn Town",
    'Solihull': 'Solihull Moors', 'Yeovil': 'Yeovil Town',
    'Bradford': 'Bradford City', 'Carlisle': 'Carlisle United', 'Colchester': 'Colchester United',
    'Exeter': 'Exeter City', 'Forest Green': 'Forest Green Rovers', 'Grimsby': 'Grimsby Town',
    'Harrogate': 'Harrogate Town', 'Mansfield': 'Mansfield Town', 'Newport': 'Newport County',
    'Oldham': 'Oldham Athletic', 'Salford': 'Salford City', 'Southend': 'Southend United',
    'Tranmere': 'Tranmere Rovers',
    'Accrington': 'Accrington Stanley', 'Bristol Rvs': 'Bristol Rovers', 'Burton': 'Burton Albion',
    'Cambridge': 'Cambridge United', 'Cheltenham': 'Cheltenham Town',
    'Lincoln': 'Lincoln City', 'Northampton': 'Northampton Town', 'Oxford': 'Oxford United',
    'Peterboro': 'Peterborough United', 'Shrewsbury': 'Shrewsbury Town', 'Swindon': 'Swindon Town',
    'Birmingham': 'Birmingham City', 'Blackburn': 'Blackburn Rovers', 'Bolton': 'Bolton Wanderers',
    'Cardiff': 'Cardiff City', 'Charlton': 'Charlton Athletic', 'Coventry': 'Coventry City',
    'Crewe': 'Crewe Alexandra', 'Derby': 'Derby County', 'Doncaster': 'Doncaster Rovers',
    'Huddersfield': 'Huddersfield Town', 'Hull': 'Hull City', 'Ipswich': 'Ipswich Town',
    'Leeds': 'Leeds United', 'Leicester': 'Leicester City', 'Luton': 'Luton Town',
    'Man City': 'Manchester City', 'Man United': 'Manchester United', 'Norwich': 'Norwich City',
    "Nott'm Forest": 'Nottingham Forest', 'Plymouth': 'Plymouth Argyle', 'Preston': 'Preston North End',
    'Rotherham': 'Rotherham United', 'Scunthorpe': 'Scunthorpe United', 'Sheffield Weds': 'Sheffield Wednesday',
    'Stoke': 'Stoke City', 'Swansea': 'Swansea City', 'Wigan': 'Wigan Athletic', 'Wycombe': 'Wycombe Wanderers',
}


# Contemporaneous reports of the EFL decisions. Only the immediate points
# count in 2021-22. Do not apply the additional suspended penalties.
# https://www.bbc.co.uk/sport/football/58649432
# https://www.theguardian.com/football/2021/nov/16/derby-deducted-another-nine-points-for-breaches-of-efl-rules-over-pride-park-sale
# https://www.theguardian.com/football/2021/nov/17/reading-agree-six-point-deduction-with-efl-for-breaching-financial-rules
# https://www.efl.com/news/2023/march/efl-statement-wigan-athletic/
# https://www.efl.com/news/2023/april/club-financial-reporting-unit-reading-football-club/
# https://gateshead-fc.com/club-statement-national-league-ruling/
# 2023-24. Wigan started on -8 following the two decisions in May.
# https://www.efl.com/news/2023/may/efl-statement-wigan-athletic/
# https://www.efl.com/news/2023/may/wigan-athletic-efl-statement/
# https://www.efl.com/news/2023/august/16/efl-statement--reading-fc/
# https://www.efl.com/news/2023/september/13/efl-statement--reading-fc/
# https://www.efl.com/news/2024/february/27/efl-statement-reading-fc-and-mr-dai-yongge/
# https://www.premierleague.com/news/3788486
# https://www.premierleague.com/news/3912574
# https://www.theguardian.com/football/2024/apr/08/everton-hit-with-two-point-deduction-over-second-breach-of-financial-rules
# https://www.theguardian.com/football/2024/mar/18/nottingham-forest-docked-four-points-premier-league-financial-rules-breach-profitability-and-sustainability
# https://www.theguardian.com/football/article/2024/may/07/nottingham-forest-appeal-against-four-point-deduction-rejected
# https://gateshead-fc.com/club-statement-national-league-play-offs/
# https://www.southendunited.co.uk/news/2023/august/maher-has-full-confidence-in-his-players-to-react-well/
# https://www.fchd.info/CHELMSFC.HTM
def audit_dates(matches, year, division):
    decisions = {
        (2025, 'E1'): [
            ('Sheffield Wednesday', '2025-10-24', (1, 3, 7, 9, 23)),
            ('Sheffield Wednesday', '2025-12-01', (1, 5, 12, 14, 36)),
            ('Leicester City', '2026-02-05', (10, 8, 12, 40, 45)),
            ('West Brom', '2026-04-24', (13, 13, 18, 47, 56)),
        ],
        (2023, 'E0'): [
            ('Everton', '2023-11-17', (4, 2, 6, 14, 17)),
            ('Everton', '2024-02-26', (8, 7, 11, 28, 34)),
            ('Everton', '2024-04-08', (9, 8, 14, 32, 42)),
            ('Nottingham Forest', '2024-03-18', (6, 7, 16, 35, 51)),
            ('Nottingham Forest', '2024-05-07', (8, 9, 19, 45, 63)),
        ],
        (2023, 'E2'): [
            ('Reading', '2023-08-16', (1, 0, 2, 1, 2)),
            ('Reading', '2023-09-13', (2, 0, 4, 4, 5)),
            ('Reading', '2024-02-27', (11, 9, 15, 46, 52)),
        ],
        (2023, 'EC'): [('Southend United', '2023-08-23', (2, 0, 2, 9, 5))],
        (2022, 'E1'): [
            ('Wigan Athletic', '2023-03-20', (7, 13, 18, 33, 59)),
            ('Reading', '2023-04-04', (13, 7, 19, 41, 59)),
        ],
        (2022, 'EC'): [('Gateshead', '2023-03-01', (7, 12, 13, 40, 50))],
        (2021, 'E1'): [
            ('Derby County', '2021-09-22', (2, 4, 2, 6, 7)),
            ('Derby County', '2021-11-16', (3, 9, 5, 13, 16)),
            ('Reading', '2021-11-17', (7, 1, 9, 22, 28)),
        ],
    }
    for club, day, expected in decisions.get((year, division), []):
        w = d = loss = gf = ga = 0
        for date, (home, away), a, b in matches:
            if date >= day or club not in (home, away):
                continue
            if away == club:
                a, b = b, a
            w += a > b
            d += a == b
            loss += a < b
            gf += a
            ga += b
        assert (w, d, loss, gf, ga) == expected, (club, day)


def results(cache, year, division):
    season = str(year)[-2:] + str(year + 1)[-2:]
    url = f'https://www.football-data.co.uk/mmz4281/{season}/{division}.csv'
    source = (cache / f'{year}-{division}.csv').read_bytes() if cache else urlopen(url, timeout=30).read()
    scores = {}
    matches = []
    for row in csv.DictReader(io.StringIO(source.removeprefix(b'\xef\xbb\xbf').decode('cp1252' if division == 'EC' else 'latin-1'))):
        if not row.get('HomeTeam'):
            continue
        assert row['Div'] == division
        key = tuple(NAMES.get(row[t], row[t]) for t in ('HomeTeam', 'AwayTeam'))
        a, b = int(row['FTHG']), int(row['FTAG'])
        assert key not in scores and key[0] != key[1] and 0 <= min(a, b) <= max(a, b) <= 9
        assert row['FTR'] == ('H' if a > b else 'A' if a < b else 'D')
        scores[key] = f'{a}{b}'
        if year in (2021, 2022, 2023, 2025):
            matches.append(('-'.join(reversed(row['Date'].split('/'))), key, a, b))
    audit_dates(matches, year, division)
    size = 20 if division == 'E0' else 24
    if division == 'EC':
        size = {2020: 22, 2021: 23, 2022: 24, 2023: 24, 2024: 24, 2025: 24}[year]
        if year == 2020:
            assert len(scores) == 477
            scores = {k: v for k, v in scores.items() if 'Dover Athletic' not in k}
    clubs = sorted(set(h for h, a in scores))
    assert len(clubs) == size and len(scores) == size * (size - 1)
    # Each row is one home club in alphabetical order. Omit the diagonal.
    grid = [''.join(scores[h, a] for a in clubs if a != h) for h in clubs]
    return dict(url=url, clubs=clubs, grid=grid)


def audit_tier(cache, archive, season, level):
    """Rebuild the 2020-21 standings from every retained match in a second archive."""
    national = level == 5
    size = 22 if national else 24
    played = 2 * (size - 1)
    table = results(cache, 2020, 'EC' if national else f'E{level - 1}')
    teams = table['clubs']
    grid = table['grid']
    page = season.read_text(encoding='utf8')

    def text(value):
        return ' '.join(html.unescape(re.sub('<[^>]+>', '', value)).split())

    # Read both axes. The diagonal is blank in the CSV and a dash in the result table.
    section = 'id="Results_table"' if national else 'id="Results"'
    matrix = page.split(section)[1].split('</table>')[0]
    header, *body = re.findall(r'<tr\b[^>]*>(.*?)</tr>', matrix, re.S)
    def titles(cell):
        return [re.sub(r' (?:A\.)?F\. ?C\.$', '', html.unescape(t)) for t in re.findall('title="([^"]+)"', cell)]
    visitors = titles(header)
    assert sorted(visitors) == teams and len(body) == size
    totals = {club: [0] * 5 for club in teams}
    seen = set()
    for row in body:
        label = row.split('</th>')[0]
        home = titles(label)[0] if national else text(label)
        scores = re.findall(r'<td\b[^>]*>(.*?)</td>', row, re.S)
        assert len(scores) == size and home not in seen
        seen.add(home)
        for away, cell in zip(visitors, scores):
            if home == away:
                assert text(cell) == '\u2014'
                continue
            a, b = map(int, text(cell).split('–'))
            i, j = teams.index(home), teams.index(away)
            k = 2 * (j - (j > i))
            assert grid[i][k:k + 2] == f'{a}{b}', (home, away, a, b)
            for club, gf, ga in ((home, a, b), (away, b, a)):
                line = totals[club]
                line[0 if gf > ga else 1 if gf == ga else 2] += 1
                line[3] += gf
                line[4] += ga

    standings = []
    for team, (w, d, loss, gf, ga) in totals.items():
        assert w + d + loss == played
        standings.append((3 * w + d, gf - ga, gf, team, w, d, loss, ga))
    ranking = []
    listing = archive.split(f'name="{level}reg"')[1].split(f'name="{level}prom"')[0]
    for rank, (pts, _, gf, club, w, d, loss, ga) in enumerate(sorted(standings, reverse=True), 1):
        expected = f'{rank}.{club} {played} {w} {d} {loss} {gf}-{ga} {pts}'
        assert any(text(line).startswith(expected + ' ') or text(line) == expected for line in listing.splitlines()), expected
        ranking.append(club)
    if national:
        return ranking, page

    # The two lists disagree on the order of the May 23 returns.
    games = archive.split(f'name="{level}prom"')[1].split('</pre>')[0]
    legs = []
    for line in games.splitlines():
        if '[May ' in line:
            day = re.search(r'\[May (\d+)', line)[1]
        match = re.match(r'^([A-Za-z ]+?) +(\d+)-(\d+) +([A-Za-z ]+)', line)
        if match:
            h, a, b, v = (x.strip() for x in match.groups())
            legs.append((day, NAMES.get(h, h), int(a), int(b), NAMES.get(v, v), '[aet]' in line))
    boxes = page.split('class="footballbox"')[1:]
    assert len(legs) == len(boxes) == 5
    reports = [' '.join(re.sub('<[^>]+>', ' ', box.split('</tr>')[0]).split()) for box in boxes]
    for day, h, a, b, v, extra in legs:
        period = r'\( a\.e\.t\. \) ' if extra else ''
        pattern = rf'{day} May 2021 \d\d:\d\d (?:BST )?{h} {a} *– *{b} {period}{v}$'
        report = next((line for line in reports if re.search(pattern, line)), None)
        assert report, (day, h, a, b, v)
        reports.remove(report)
    automatic = level - 1
    seeds = ranking[automatic:automatic + 4]
    finalists = []
    for i in (0, 1):
        low, high = seeds[3-i], seeds[i]
        # Both archives put fifth-place Newport at home first on 18 May.
        first, other = low, high
        if level == 4 and i == 1:
            assert (high, low) == ('Newport County', 'Forest Green Rovers')
            first, other = high, low
        _, _, a, b, _, _ = next(m for m in legs[:2] if m[1] == first and m[4] == other)
        _, _, c, d, _, _ = next(m for m in legs[2:4] if m[1] == other and m[4] == first)
        assert a + d != b + c
        finalists.append(other if b + c > a + d else first)
    _, home, a, b, away, _ = legs[-1]
    assert [home, away] == finalists and a != b
    return ranking, ranking[:automatic] + [home if a > b else away]


def grid_totals(field):
    clubs = field['clubs']
    totals = {c: [0] * 5 for c in clubs}
    for home, scores in zip(clubs, field['grid']):
        pairs = iter(map(int, scores))
        for away in clubs:
            if home == away:
                continue
            a, b = next(pairs), next(pairs)
            for team, gf, ga in ((home, a, b), (away, b, a)):
                row = totals[team]
                row[0 if gf > ga else 1 if gf == ga else 2] += 1
                row[3] += gf
                row[4] += ga
    return totals


def audit_championship(field, archive):
    totals = grid_totals(field)
    penalties = {'Reading': 6, 'Derby County': 21}
    names = {'AFC Bournemouth': 'Bournemouth', 'Queens Park Rangers': 'QPR',
             'West Bromwich Albion': 'West Brom'}
    section = archive.split('name="2reg"')[1].split('name="2prom"')[0]
    order = []
    for line in section.splitlines():
        match = re.match(r'\s*(\d+)\.(.+?)\s+46\s+', line)
        if not match:
            continue
        printed = match.group(2)
        club = names.get(printed, printed)
        w, d, loss, gf, ga = totals[club]
        assert w + d + loss == 46
        penalty = penalties.get(club, 0)
        points = w * 3 + d - penalty
        expected = f'{len(order)+1}.{printed} 46 {w} {d} {loss} {gf}-{ga} {points}'
        if penalty:
            expected += f' [-{penalty}]'
        actual = ' '.join(line.split())
        assert actual == expected or actual.startswith(expected + ' '), line
        order.append(club)
    assert sorted(order) == field['clubs']
    assert order[20:] == ['Reading', 'Peterborough United', 'Derby County', 'Barnsley']
    print('Checked 552 results and all 24 Championship records in 2021-22.')


def audit_return(field, archive):
    clubs = field['clubs']
    totals = grid_totals(field)
    section = archive.split('name="5reg"')[1].split('name="5prom"')[0]
    order = []
    for line in section.splitlines():
        match = re.match(r'\s*(\d+)\.(.+?)\s+44\s+', line)
        if not match:
            continue
        club = match.group(2)
        w, d, loss, gf, ga = totals[club]
        penalty = 12 if club == 'Dover Athletic' else 0
        expected = f'{len(order)+1}.{club} 44 {w} {d} {loss} {gf}-{ga} {w*3+d-penalty}'
        if penalty:
            expected += ' [-12]'
        actual = ' '.join(line.split())
        assert actual == expected or actual.startswith(expected + ' '), line
        assert w + d + loss == 44
        order.append(club)
    assert sorted(order) == clubs
    print('Checked 506 games and all 23 records in the 2021-22 National League.')
    return order


def national_league(cache, archive, season, following, fourth, promoted, relegated):
    ranking, page = audit_tier(cache, archive, season, 5)
    assert ranking[0] == 'Sutton United'
    assert ranking[1:7] == ['Torquay United', 'Stockport County', 'Hartlepool United',
                            'Notts County', 'Chesterfield', 'Bromley']
    assert ranking[-2:] == ["King's Lynn Town", 'Barnet']
    assert re.search(r'Dover Athletic +withdrew; results annulled', archive)
    assert re.search(r'Macclesfield Town +wound up Sep 2020', archive)

    # RSSSF has the right scores but reverses both pairs of June dates.
    # Verify the dates and scores against the individual BBC reports.
    matches = [
        (5, 57295174, 'Notts County', '3-2', 'Chesterfield'),
        (6, 57297079, 'Hartlepool United', '3-2', 'Bromley'),
        (12, 57367076, 'Torquay United', '4-2', 'Notts County'),
        (13, 57373050, 'Stockport County', '0-1', 'Hartlepool United'),
        (20, 57457835, 'Torquay United', '1-1', 'Hartlepool United'),
    ]
    boxes = page.split('id="Play-offs"')[1].split('id="National_League_North"')[0]
    text = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', boxes)).split())
    other = ' '.join(archive.split('name="5prom"')[1].split('</pre>')[0].split())
    for day, ref, home, score, away in matches:
        report = (season.parent / f'{ref}.html').read_text(encoding='utf8')
        title = re.search('<title[^>]*>(.*?)</title>', report)[1]
        native = score.replace('-', '–')
        aet = '( a.e.t. ) ' if day in (12, 20) else ''
        kickoff = '14:00 BST ' if day == 20 else ''
        assert f'{day} June 2021 ( 2021-06-{day:02} ) {kickoff}{home} {native} {aet}{away}' in text
        assert f'{day} June 2021' in report
        short = {'Hartlepool United': 'Hartlepool', 'Stockport County': 'Stockport', 'Torquay United': 'Torquay'}
        assert f'{short.get(home, home)} {score} {short.get(away, away)}' in other
        if day == 20:
            assert f'{away} {score} {home}' in title and '5-4 on penalties' in title
            assert f'{home} 1 (4) 4 {away} 1 (5)' in text and '[aet, 4-5 pen]' in other
        else:
            assert f"{home if day != 6 else 'Hartlepool'} {score} {away}" in title

    up = {ranking[0], matches[-1][-1]}
    down = set(fourth[-2:])
    assert down == {'Grimsby Town', 'Southend United'}
    moves = [(4, 'E3', 46, set(fourth) - set(promoted) - down | set(relegated) | up),
             (5, 'EC', 44, set(ranking) - up | down | {'Dover Athletic'})]
    for level, division, played, expected in moves:
        listing = following.split(f'name="{level}reg"')[1].split(f'name="{level}prom"')[0]
        actual = results(cache, 2021, division)['clubs']
        assert sorted(re.findall(rf'\d+\.([^\n]*?) +{played} ', listing)) == actual == sorted(expected)
    print('Matched 462 National League scores, 22 records, five playoff dates and 47 next-season places.')


def league_one(cache, rsssf, season, feeder, national=None):
    archive = rsssf.read_text(encoding='latin1')
    ranking, up = audit_tier(cache, archive, season, 3)
    fourth, promoted = audit_tier(cache, archive, feeder, 4)
    assert not set(fourth).intersection(ranking)
    assert promoted == ['Cheltenham Town', 'Cambridge United', 'Bolton Wanderers', 'Morecambe']
    teams, down = set(ranking), ranking[-4:]
    assert up == ['Hull City', 'Peterborough United', 'Blackpool']
    assert down == ['Rochdale', 'Northampton Town', 'Swindon Town', 'Bristol Rovers']
    stayed = set(teams) - set(up + down)
    for tier, expected in [('E1', up), ('E2', stayed), ('E3', down)]:
        retained = set(teams).intersection(results(cache, 2021, tier)['clubs'])
        assert retained == set(expected)
    following = (rsssf.parent / 'eng22.html').read_text(encoding='latin1')
    audit_championship(results(cache, 2021, 'E1'), following)
    next_table = following.split('name="3reg"')[1].split('name="3prom"')[0]
    assert sorted(re.findall(r'\d+\.([^\n]*?) +46 ', next_table)) == results(cache, 2021, 'E2')['clubs']
    from_second = {'Wycombe Wanderers', 'Rotherham United', 'Sheffield Wednesday'}
    assert sorted(stayed | set(promoted) | from_second) == results(cache, 2021, 'E2')['clubs']
    print('Matched 1,104 scores, 48 complete records, ten playoff games and all League One moves.')
    if national:
        national_league(cache, archive, national, following, fourth, promoted, down)


def opening_members(cache, division):
    # 2026-27 is in progress. Require actual fixtures for every club,
    # across both home and away lists. Do not use any goals as final scores.
    with (cache / f'2026-{division}.csv').open(encoding='utf-8-sig') as source:
        rows = [r for r in csv.DictReader(source) if r.get('HomeTeam')]
    assert all(r['Div'] == division and r['HomeTeam'] != r['AwayTeam'] for r in rows)
    hosts, visitors = ({NAMES.get(r[k], r[k]) for r in rows} for k in ('HomeTeam', 'AwayTeam'))
    assert hosts == visitors and len(hosts) == (20 if division == 'E0' else 24)
    return sorted(hosts)


def linked_summer(cache, archive, write, year):
    # League score matrices, independent table order and next year's
    # membership only. The game never imports the replay data.
    aliases = {
        'Tottenham Hotspur': 'Tottenham', 'Newcastle United': 'Newcastle',
        'Wolverhampton Wanderers': 'Wolves', 'Brighton & Hove Albion': 'Brighton',
        'West Ham United': 'West Ham', 'AFC Bournemouth': 'Bournemouth',
        'Queens Park Rangers': 'QPR', 'West Bromwich Albion': 'West Brom',
    }
    arrivals = {'York': 'York City', 'Dorking': 'Dorking Wanderers', 'Maidstone': 'Maidstone United'}
    # The replay in clubManagerEnglishMovement.test.ts records the second
    # legs in first-host order. Check the archive in published home order.
    penalties = {'Reading': 6, 'Derby County': 21, 'Dover Athletic': 12}
    playoffs = [
        ['Luton 1-1 Huddersfield', 'Sheffield U 1-2 Nottingham', 'Huddersfield 1-0 Luton',
         'Nottingham 1-2 Sheffield U [aet, 3-2 pen]', 'Huddersfield 0-1 Nottingham'],
        ['Wycombe 2-0 Milton Keynes', 'Sunderland 1-0 Sheffield W', 'Milton Keynes 1-0 Wycombe',
         'Sheffield W 1-1 Sunderland', 'Wycombe 0-2 Sunderland'],
        ['Mansfield 2-1 Northampton', 'Swindon 2-1 Port Vale', 'Northampton 0-1 Mansfield',
         'Port Vale 1-0 Swindon [aet, 6-5 pen]', 'Mansfield 0-3 Port Vale'],
        ['Notts County 1-2 Grimsby [aet]', 'Halifax 1-2 Chesterfield', 'Wrexham 4-5 Grimsby [aet]',
         'Solihull 3-1 Chesterfield', 'Solihull 1-2 Grimsby [aet]'],
    ]
    if year == 2022:
        penalties = {'Reading': 6, 'Wigan Athletic': 3, 'Gateshead': 1}
        playoffs = [
            ['Sunderland 2-1 Luton', 'Coventry 0-0 Middlesbrough', 'Luton 2-0 Sunderland',
             'Middlesbrough 0-1 Coventry', 'Luton 1-1 Coventry [aet, 6-5 pen]'],
            ['Peterborough 4-0 Sheffield W', 'Bolton 1-1 Barnsley', 'Sheffield W 5-1 Peterborough [aet, 5-3 pen]',
             'Barnsley 1-0 Bolton', 'Sheffield W 1-0 Barnsley [aet]'],
            ['Salford 1-0 Stockport', 'Bradford 1-0 Carlisle', 'Stockport 2-1 Salford [aet, 3-1 pen]',
             'Carlisle 3-1 Bradford [aet]', 'Stockport 1-1 Carlisle [aet, 4-5 pen]'],
            ['Barnet 1-2 Boreham Wood', 'Woking 1-2 Bromley', 'Notts County 3-2 Boreham Wood [aet]',
             'Chesterfield 3-2 Bromley [aet]', 'Notts County 2-2 Chesterfield [aet, 4-3 pen]'],
        ]
    if year >= 2022:
        arrivals.update({'Ebbsfleet': 'Ebbsfleet United', 'Kidderminster': 'Kidderminster Harriers'})
    if year == 2023:
        penalties = {'Reading': 6, 'Wigan Athletic': 8, 'Southend United': 10,
                     'Nottingham Forest': 4, 'Everton': 8}
        arrivals['Boston Utd'] = 'Boston United'
        playoffs = [
            ['Norwich 0-0 Leeds', 'West Bromwich 0-0 Southampton', 'Leeds 4-0 Norwich',
             'Southampton 3-1 West Bromwich', 'Leeds 0-1 Southampton'],
            ['Barnsley 1-3 Bolton', 'Oxford 1-0 Peterborough', 'Bolton 2-3 Barnsley',
             'Peterborough 1-1 Oxford', 'Bolton 0-2 Oxford'],
            ['Crewe 0-2 Doncaster', 'Crawley 3-0 Milton Keynes', 'Doncaster 0-2 Crewe [aet, 3-4 pen]',
             'Milton Keynes 1-5 Crawley', 'Crawley 2-0 Crewe'],
            ['Solihull 4-2 Halifax', 'Barnet 0-4 Solihull', 'Bromley 3-1 Altrincham',
             'Bromley 2-2 Solihull [aet, 4-3 pen]'],
        ]
    if year == 2024:
        decision = (cache / 'blades.html').read_text()
        assert 'deducted two points at the start of the next season the Club is in the EFL' in decision
        assert 'with a further two points suspended' in decision
        assert 'Promoted: Brackley Town, Scunthorpe United, Truro City, Boreham Wood' in archive
        penalties = {'Sheffield United': 2}
        arrivals.update({'Boston Utd': 'Boston United', 'Truro': 'Truro City'})
        playoffs = [
            ['Bristol City 0-3 Sheffield U', 'Coventry 1-2 Sunderland', 'Sheffield U 3-0 Bristol City',
             'Sunderland 1-1 Coventry [aet]', 'Sheffield U 1-2 Sunderland'],
            ['Orient 2-2 Stockport', 'Wycombe 0-0 Charlton', 'Stockport 1-1 Orient [aet, 1-4 pen]',
             'Charlton 1-0 Wycombe', 'Charlton 1-0 Orient'],
            ['Notts County 0-1 Wimbledon', 'Chesterfield 0-2 Walsall', 'Walsall 2-1 Chesterfield',
             'Wimbledon 1-0 Notts County', 'Wimbledon 1-0 Walsall'],
            ['Oldham 4-0 Halifax', 'Rochdale 3-4 Southend [aet]', 'York 0-3 Oldham',
             'Forest Green 2-2 Southend [aet, 2-4 pen]', 'Oldham 3-2 Southend [aet]'],
        ]
    if year == 2025:
        assert 'automatic deduction of 12 points' in (cache / 'owls.html').read_text()
        assert 'further six-point deduction' in (cache / 'december.html').read_text()
        leicester = (cache / 'foxesFeb.html').read_text()
        assert 'deduction of six points' in leicester and 'Championship table with immediate effect' in leicester
        assert 'two-point deduction, effective immediately' in (cache / 'baggies.html').read_text()
        assert 'Middlesbrough are reinstated' in (cache / 'saints.html').read_text()
        assert 'four-point deduction to be applied to the 2026/27 Championship table' in (cache / 'appeal.html').read_text()
        assert 'Promoted: AFC Fylde, Kidderminster Harriers, Worthing, Hornchurch' in archive
        penalties = {'Sheffield Wednesday': 18, 'Leicester City': 6, 'West Brom': 2}
        arrivals.update({'Boston Utd': 'Boston United', 'Truro': 'Truro City'})
        playoffs = [
            ['Hull 0-0 Millwall', 'Middlesbrough 0-0 Southampton', 'Millwall 0-2 Hull',
             'Southampton 2-1 Middlesbrough [aet]', 'Hull 1-0 Middlesbrough'],
            ['Stevenage 0-1 Stockport', 'Bolton 1-0 Bradford', 'Stockport 2-0 Stevenage',
             'Bradford 0-1 Bolton', 'Bolton 4-1 Stockport'],
            ['Grimsby 1-2 Salford', 'Chesterfield 0-1 Notts County', 'Salford 2-2 Grimsby [aet]',
             'Notts County 0-0 Chesterfield', 'Notts County 3-0 Salford'],
            ['Scunthorpe 1-0 Southend', 'Boreham Wood 1-0 Forest Green [aet]',
             'Carlisle 1-2 Boreham Wood [aet]', 'Rochdale 2-1 Scunthorpe', 'Boreham Wood 2-2 Rochdale [aet, 1-3 pen]'],
        ]
    for n, expected in enumerate(playoffs, 2):
        bracket = archive.split(f'name="{n}prom"')[1].split('<hr')[0]
        ties = [' '.join(row.split()) for row in bracket.splitlines() if re.search(r' \d-\d ', row)]
        if year == 2023 and n == 3:
            # RSSSF lists two draws with no shootout. The contemporary
            # second-leg report gives the first leg and aggregate explicitly.
            assert ties[1] in ('Oxford 1-1 Peterborough', 'Oxford 1-0 Peterborough')
            report = (cache / 'oxmatch.html').read_text()
            assert '2-1 on aggregate' in report and '1-0 first-leg triumph' in report
            ties[1] = 'Oxford 1-0 Peterborough'
        if year == 2023 and n == 5:
            assert 'Altrincham w/o Gateshead' in ' '.join(bracket.split())
        assert ties == expected, ties
    divisions = ['E0', 'E1', 'E2', 'E3', 'EC']
    sections = archive.split('Final Table:')
    data = []
    next_fields = {}
    all_teams = set()
    for tier, key in enumerate(divisions, 1):
        field = results(cache, year, key)
        field['clubs'] = [arrivals.get(c, c) for c in field['clubs']]
        totals = grid_totals(field)
        awarded = {}
        if year == 2025 and tier == 5:
            # Football-Data retains the score at abandonment. The league
            # awarded the win but neither club kept those goals.
            match = (cache / 'matchSept.html').read_text()
            assert 'abandoned with the home side 2-1 up' in match
            assert 'Match awarded to Scunthorpe United' in match
            assert 'Wealdstone 1-1 Scunthorpe Utd' in (cache / 'returnApril.html').read_text()
            home, away = 'Scunthorpe United', 'Wealdstone'
            a, b = (field['clubs'].index(c) for c in (home, away))
            assert a < b
            assert field['grid'][a][2*b-2:2*b] == '21'
            assert field['grid'][b][2*a:2*a+2] == '11'
            for club, gf, ga in ((home, 2, 1), (away, 1, 2)):
                totals[club][3] -= gf
                totals[club][4] -= ga
            awarded = dict(awarded=[home, away])
        section = sections[tier if tier == 1 or year == 2025 else tier + 1]
        lines = re.findall(r'^ *(\d+)\.(.+?) +(?:38|44|46) +.+$', section, re.M)
        clubs = []
        for rank, name in lines[:len(totals)]:
            team = aliases.get(name, name)
            w, d, loss, gf, ga = totals[team]
            deduction = penalties.get(team, 0)
            pts = w * 3 + d - deduction
            expected = f'{rank}.{name} {w+d+loss} {w} {d} {loss} {gf}-{ga} {pts}'
            line = next(row for row in section.splitlines() if row.strip().startswith(rank + '.' + name + ' '))
            assert (' '.join(line.split()) + ' ').startswith(expected + ' '), line
            assert int(rank) == len(clubs) + 1
            clubs.append(team)
        assert sorted(clubs) == field['clubs']
        all_teams.update(clubs)
        following = opening_members(cache, key) if year == 2025 else results(cache, year + 1, key)['clubs']
        for raw in following:
            team = arrivals.get(raw, raw)
            assert team not in next_fields
            next_fields[team] = tier
        data.append(dict(clubs=field['clubs'], grid=field['grid'], **awarded,
                         order=[field['clubs'].index(c) for c in clubs]))
    assert len(next_fields) == 116
    if year == 2021:
        assert len(all_teams) == 115
        assert set(next_fields) - all_teams == {'Gateshead', 'Maidstone United', 'York City', 'Dorking Wanderers'}
        assert all_teams - set(next_fields) == {"King's Lynn Town", 'Weymouth', 'Dover Athletic'}
    elif year == 2025:
        assert len(all_teams) == 116
        assert set(next_fields) - all_teams == {'AFC Fylde', 'Kidderminster Harriers', 'Worthing', 'Hornchurch'}
        assert all_teams - set(next_fields) == {'Brackley Town', 'Morecambe', 'Braintree Town', 'Truro City'}
    elif year == 2024:
        assert len(all_teams) == 116
        assert set(next_fields) - all_teams == {'Brackley Town', 'Scunthorpe United', 'Truro City', 'Boreham Wood'}
        assert all_teams - set(next_fields) == {'Dagenham & Redbridge', 'Maidenhead United', 'AFC Fylde', 'Ebbsfleet United'}
    elif year == 2023:
        assert len(all_teams) == 116
        assert set(next_fields) - all_teams == {'Tamworth', 'Boston United', 'Braintree Town', 'Yeovil Town'}
        assert all_teams - set(next_fields) == {'Boreham Wood', 'Kidderminster Harriers', 'Dorking Wanderers', 'Oxford City'}
    else:
        assert len(all_teams) == 116
        assert set(next_fields) - all_teams == {'AFC Fylde', 'Ebbsfleet United', 'Kidderminster Harriers', 'Oxford City'}
        assert all_teams - set(next_fields) == {'Torquay United', 'Yeovil Town', 'Scunthorpe United', 'Maidstone United'}
    for field in data:
        field['next'] = [next_fields.get(c, 6) for c in field['clubs']]
    output = OUTPUT.with_name('clubManagerEflReturn.json' if year == 2021 else f'clubManagerEfl{year + 1}.json')
    content = '[\n' + ',\n'.join(json.dumps(f, ensure_ascii=False, separators=(',', ':')) for f in data) + '\n]\n'
    if write:
        output.write_text(content)
    assert output.read_text() == content
    count = sum(len(f['clubs']) * (len(f['clubs']) - 1) for f in data)
    if year == 2025:
        print('Scunthorpe kept the win over Wealdstone without the three goals at abandonment.')
    print(f'Checked {count:,} league scores, {sum(map(len, playoffs))} playoff scores, {len(all_teams)} records and all 116 next-season places.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path)
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--league-one', nargs=3, type=Path, metavar=('RSSSF', 'LEAGUE_ONE_HTML', 'LEAGUE_TWO_HTML'))
    parser.add_argument('--national', type=Path)
    parser.add_argument('--second-summer', action='store_true')
    parser.add_argument('--third-summer', action='store_true')
    parser.add_argument('--fourth-summer', action='store_true')
    parser.add_argument('--fifth-summer', action='store_true')
    parser.add_argument('--sixth-summer', action='store_true')
    args = parser.parse_args()
    if args.sixth_summer:
        args.fifth_summer = True
    if args.fifth_summer:
        args.fourth_summer = True
    if args.fourth_summer:
        if not args.cache:
            parser.error('--fourth-summer needs --cache')
        args.third_summer = True
    if (args.second_summer or args.third_summer) and not (args.national and args.league_one):
        parser.error('Summer checks need --national and --league-one')
    if args.national and not args.league_one:
        parser.error('--national also needs --league-one')
    if args.league_one:
        league_one(args.cache, *args.league_one, args.national)
    if args.national:
        fifth = results(args.cache, 2020, 'EC')
        following = results(args.cache, 2021, 'EC')
        fifth['next'] = following['clubs']
        fifth['nextGrid'] = following['grid']
        archive = args.league_one[0].with_name('eng22.html').read_text(encoding='latin1')
        fifth['nextOrder'] = audit_return(following, archive)
        if args.second_summer or args.third_summer:
            linked_summer(args.cache, archive, args.write, 2021)
        if args.third_summer:
            archive = args.league_one[0].with_name('eng23.html').read_text(encoding='latin1')
            linked_summer(args.cache, archive, args.write, 2022)
        if args.fourth_summer:
            archive = args.league_one[0].with_name('eng24.html').read_text(encoding='latin1')
            linked_summer(args.cache, archive, args.write, 2023)
        if args.fifth_summer:
            archive = args.league_one[0].with_name('eng25.html').read_text(encoding='latin1')
            linked_summer(args.cache, archive, args.write, 2024)
        if args.sixth_summer:
            archive = args.league_one[0].with_name('eng26.html').read_text(encoding='latin1')
            linked_summer(args.cache, archive, args.write, 2025)
        check = OUTPUT.with_name('clubManagerNationalLeague.json')
        rows = json.dumps(fifth, ensure_ascii=False, indent=2) + '\n'
        if args.write:
            check.write_text(rows)
        assert check.read_text() == rows
    data = {year: {division: results(args.cache, year, division) for division in ['E0', 'E1']}
            for year in (2005, 2010, 2015, 2020)}
    data[2020]['E2'] = results(args.cache, 2020, 'E2')
    data[2020]['E2']['next'] = results(args.cache, 2021, 'E2')['clubs']
    data[2020]['E3'] = results(args.cache, 2020, 'E3')
    data[2020]['E3']['next'] = results(args.cache, 2021, 'E3')['clubs']
    # One division per line, with the URL, club order and grid kept together.
    sections = []
    for year, fields in data.items():
        lines = [f'    "{key}": ' + json.dumps(field, ensure_ascii=False, separators=(',', ':'))
                 for key, field in fields.items()]
        sections.append(f'  "{year}": {{\n' + ',\n'.join(lines) + '\n  }')
    content = '{\n' + ',\n'.join(sections) + '\n}\n'
    if args.write:
        OUTPUT.write_text(content)
    assert OUTPUT.read_text() == content
    print('Checked the original 3,728 English league results and 1,104 League One and League Two results.')


if __name__ == '__main__':
    main()
