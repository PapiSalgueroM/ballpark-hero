"""Cross-check Ascoli's 2005-06 match sheets and September candidates.

Use --sheets from clubManagerBackLines2005.py (ita.1 club 3346), and the
ewenme/transfers serie-a.csv for --transfers. Under --records, store the
gzip-compressed BDFutbol pages es/t/tita2005-06.html, es/t/t2005-063032.html,
es/j/j<ID>.html and es/p/p.php?id=<ID> as <basename>.html.gz, with p<ID>
for match ids. For --players and --values supply player-scores v679
players.csv and player_valuations.csv and include 29204.dob in --sheets.
For --reports use the archived UEFA report of 17 August 2005 and the
four biographies listed under Ascoli registration review in
docs/SOCCER-ACCEPTANCE.md, saved as <name>.html.gz.
To verify --squad, include the 14 October permit report as
tmw-15349.html in --reports. Supply ESPN 29204.dob in --sheets.
Keep a full season record separate from the opening market.
"""
import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerRacing2005 import plain, read_gzip, side

# A shirt alone cannot identify the athlete. Four numbers changed hands.
ESPN = {
    '11804': 95818, '68261': 97062, '14351': 96933, '68260': 96937,
    '29873': 96930, '12029': 96020, '104404': 96623, '79667': 99972,
    '12400': 96934, '68256': 96931, '29201': 96753, '27204': 97054,
    '41679': 96984, '68257': 97063, '9863': 96237, '14155': 96386,
    '13214': 96491, '14274': 96235, '29186': 96936, '29204': 96808,
    '19667': 96450, '68597': 96935, '30598': 96660, '25526': 96603,
    '38992': 96967, '68258': 96315, '11893': 95991, '11971': 96334,
    '74598': 99971, '68263': 97010, '28483': 96932, '73306': 99970,
    '69988': 6195, '28491': 96977, '11793': 95903, '24985': 96469,
    '70629': 99973,
}

# ESPN event -> BDFutbol match. Two full sides repeat the same athlete 18 times.
INCOMPLETE = {
    '188325': 621611, '187982': 621689, '188176': 621879, '196109': 621949,
    '188256': 621959, '188269': 621972, '188275': 621979,
}
# All complete XIs agree. Separately record differences in the substitutes.
# Values are ESPN status followed by BDFutbol status, '-' for absent.
BENCH = {
    '187961': (621669, {97062: 'B-', 96603: '-B'}),
    '188042': (621749, {96235: 'B-'}),
    '188063': (621769, {96935: 'BU'}),
    '188077': (621782, {96315: 'B-', 96933: '-B'}),
    '188083': (621789, {96450: 'BU'}),
}
# The last four feeds have 18 identities each, but some starters are listed
# as substitutes and the real substitutes are listed as unused.
LATE = {
    '196109': ({96237, 96935, 96491}, {96930, 96933, 96386}),
    '188256': ({96020, 96936, 96491}, {96450, 96984, 96933}),
    '188269': ({96237, 96933}, {96808, 96491, 97054}),
    '188275': ({95818, 96753}, {96237, 97062, 97063}),
}


def register(records):
    shirts, totals = {}, {}
    squad = read_gzip(records / 't2005-063032.html.gz')
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', squad, re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        assert key not in shirts
        shirts[key] = int(plain(row.split('</td>')[0]))
        name = re.search("d-none d-md-block float-left'>([^<]+)", row)[1]
        profile = plain(read_gzip(records / f'j{key}.html.gz'))
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in profile, key
        season = re.search(r'2005-06 Ascoli 1ª ((?:-?\d+ ){19}-?\d+)', profile)
        line = list(map(int, season[1].split()))
        table = list(map(int, re.findall(r'<td[^>]*>(-?\d+)</td>', row)[-10:]))
        assert line[:5] + [line[7]] + line[12:15] == table[:9], key
        assert line[1] == line[2] + line[4]
        totals[key] = line[2], line[4], line[7]
    assert len(shirts) == 39 and len(ESPN) == len(set(ESPN.values())) == 37
    assert set(shirts) - set(ESPN.values()) == {99552, 96601}
    assert {n for n, count in Counter(shirts.values()).items() if count > 1} == {4, 5, 19, 20}
    return shirts, totals


def matchdays(records, shirts):
    fixtures = {}
    season = read_gzip(records / 'tita2005-06.html.gz')
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', season, re.S):
        if 'Ascoli' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        match = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        away = not label[11:].startswith('Ascoli ')
        raw = read_gzip(records / f'p{match}.html.gz')
        assert label[:10] + ' | BDFutbol' in raw
        team, subs = raw.split('<h2>Suplentes</h2>')
        first = side(team, away, shirts, True)
        bench = side(subs.split('<h2>Entrenadores</h2>')[0], away, shirts, False)
        assert day not in fixtures and not first.keys() & bench.keys()
        assert len(first) == 11 and len(bench) == 7 and 95818 in first
        assert sum(flag == 'U' for flag in bench.values()) <= 3
        lineup = {**first, **bench}
        assert len({shirts[k] for k in lineup}) == 18
        fixtures[day] = match, lineup
    assert len(fixtures) == len({i for i, _ in fixtures.values()}) == 38
    return fixtures


def compare(sheets, fixtures, shirts):
    events = json.loads((sheets / 'Ascoli.schedule').read_text())['events']
    assert len(events) == len({e['id'] for e in events}) == 38
    assert {e['date'][:10] for e in events} == fixtures.keys()
    incomplete, differences = set(), set()
    for event in events:
        key = event['id']
        match, lineup = fixtures[event['date'][:10]]
        raw = json.loads((sheets / f'Ascoli{key}.rows').read_text())
        verdict, _ = eleven(raw, '3346')
        team, = (t for t in raw['rosters'] if t['team']['id'] == '3346')
        active = [p for p in team['roster'] if p.get('active')]
        if key in INCOMPLETE:
            assert verdict == 'incomplete' and INCOMPLETE[key] == match
            incomplete.add(key)
        else:
            assert verdict == 'accepted', key
        if key in ('187982', '188176'):
            assert [p['athlete']['id'] for p in active] == ['196222'] * 18
            assert {int(p['jersey']) for p in active if p.get('starter')} == {
                shirts[k] for k, flag in lineup.items() if flag == 'S'}
            bench = {shirts[k] for k, flag in lineup.items() if flag != 'S'}
            if key == '188176':
                # The repeated-ID feed also lists the wrong reserve keeper.
                assert lineup[97062] == 'B' and 96603 not in lineup
                bench.remove(shirts[97062])
                bench.add(shirts[96603])
            assert {int(p['jersey']) for p in active if not p.get('starter')} == bench
            continue
        seen = {}
        for p in active:
            player = ESPN[p['athlete']['id']]
            assert player not in seen
            number = None if (key, player) == ('188042', 6195) else shirts[player]
            if (key, player) == ('188325', 95903):
                number = 27  # The partial August feed differs from Colombo’s registered 32.
            assert (int(p['jersey']) if p.get('jersey') else None) == number
            seen[player] = 'S' if p.get('starter') else 'U' if p.get('subbedIn') else 'B'
        if key == '188325':
            assert seen == {96937: 'U', 96930: 'B', 96934: 'B', 96235: 'B', 96450: 'B', 95903: 'U'}
            assert seen.keys() <= lineup.keys()
            continue
        diff = {k: seen.get(k, '-') + lineup.get(k, '-') for k in seen.keys() | lineup.keys()
                if seen.get(k) != lineup.get(k)}
        if key in LATE:
            starts, used = LATE[key]
            assert diff == {**dict.fromkeys(starts, 'US'), **dict.fromkeys(used, 'BU')}
        elif diff:
            assert BENCH[key] == (match, diff)
            differences.add(key)
    assert incomplete == INCOMPLETE.keys() and differences == BENCH.keys()


def september(transfers, logs):
    with transfers.open(encoding='utf-8-sig') as stream:
        moves = {(row['club_name'], row['player_name'], row['club_involved_name'],
                  row['fee'], row['transfer_movement'], row['transfer_period'], row['season'])
                 for row in csv.DictReader(stream) if row['year'] in {'2004', '2005', '2006'}}
    club = 'Ascoli Calcio 1898'
    early = {k for k, days in logs.items() if min(days) < '2005-10-01'}
    assert len(early) == 25
    # All three made the August sheet. Two left and Lauro returned in winter.
    for key, name, to, fee in [
        (99552, 'Federico Giampaolo', 'Modena', '?'),
        (96601, 'Luca Belingheri', 'UC AlbinoLeffe', 'loan transfer'),
        (96931, 'Maurizio Lauro', 'Reggina', 'loan transfer'),
    ]:
        assert (club, name, to, fee, 'out', 'Summer', '2005/2006') in moves
        assert sorted(d for d in logs[key] if d < '2006-01-01') == ['2005-08-28']
        early.remove(key)
    assert ('Reggina Calcio', 'Maurizio Lauro', 'Ascoli', 'End of loanDec 31, 2005',
            'out', 'Winter', '2005/2006') in moves
    assert sorted(logs[96931])[1] == '2006-02-04'
    assert {k for k, days in logs.items() if any('2005-09-01' <= d < '2005-10-03' for d in days)} == early

    borrowed = {
        96603: ('Carlo Zotti', 'AS Roma'), 96020: ('Gianluca Comotto', 'AS Roma'),
        96450: ('Fabio Quagliarella', 'Udinese'), 96660: ('Pasquale Foggia', 'Empoli'),
        96933: ('Francesco Carbone', 'Chievo Verona'), 96315: ('Nicolás Córdova', 'AS Livorno'),
    }
    for key, (name, parent) in borrowed.items():
        assert key in early
        if key == 96315:
            assert (parent, name, 'Ascoli', 'loan transfer', 'out', 'Winter', '2004/2005') in moves
        else:
            assert (club, name, parent, 'loan transfer', 'in', 'Summer', '2005/2006') in moves
        assert (club, name, parent, 'End of loanJun 30, 2006', 'out', 'Summer', '2006/2007') in moves
    return early


# A first match sheet can be months later than a registration. Match IDs
# to the transfer register, then check both the club and the dates.
LATER = {
    # profile: full name, first appearance on a sheet, transfer name, source
    97062: ('Alessandro Boccolini', '2005-10-22', 'Alessandro Boccolini', 'Alessandria'),
    95991: ('Daniele Adani', '2005-10-26', 'Daniele Adani', 'Brescia'),
    97010: ('Mattia Biso', '2005-11-06', None, None),
    96469: ('Ivano Della Morte', '2005-11-06', 'Ivano Della Morte', 'Cesena'),
    99973: ('Paul Javier Vásquez Ramírez', '2005-11-20', 'Paul Ramirez', 'Udinese'),
    6195: ('Abel Enrique Aguilar Tapia', '2005-12-11', 'Abel Aguilar', 'Udinese'),
    99970: ('Vincenzo Patrick Guglielmelli', '2005-12-18', 'Vincenzo Patrick Guglielmelli', 'Latina'),
}


def source_text(reports, name):
    # Compare article text only. A missing mention in the article must not
    # be supplied by a script, a link target or an infobox's source markup.
    import gzip
    from html.parser import HTMLParser

    class Article(HTMLParser):
        def __init__(self):
            super().__init__()
            self.words = []

        def handle_data(self, text):
            self.words.append(text)

    with gzip.open(reports / (name + '.html.gz'), 'rb') as stream:
        raw = stream.read().decode('utf-8' if name.startswith(('it-', 'en-')) else 'latin1')
    raw = re.sub(r'<(script|style|noscript)\b.*?</\1>', '', raw, flags=re.S | re.I)
    article = Article()
    article.feed(raw)
    article.close()
    return ' '.join(' '.join(article.words).split())


def opening_review(records, reports, transfers, logs, shirts, early):
    club = 'Ascoli Calcio 1898'
    with transfers.open(encoding='utf-8-sig') as stream:
        moves = Counter((p['club_name'], p['player_name'], p['club_involved_name'],
                         p['fee'], p['transfer_movement'], p['transfer_period'], p['year'])
                        for p in csv.DictReader(stream) if p['year'] in {'2005', '2006'})

    def check(name, source, fee='?', direction='in', period='Summer', year='2005', side=club):
        assert moves[side, name, source, fee, direction, period, year] == 1, name

    for key, (name, first, player, source) in LATER.items():
        assert min(logs[key]) == first, name
        profile = plain(read_gzip(records / f'j{key}.html.gz'))
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in profile, key
        if player is not None:
            check(player, source, 'loan transfer' if source == 'Udinese' else '?')
    assert '2004-2006 Ascoli' in source_text(reports, 'it-Mattia_Biso')
    check('Mattia Biso', 'Catania', direction='out', period='Winter')
    assert max(logs[97010]) == '2006-01-22'

    # Shirt 20 changes hands. Paul was an unused substitute. Perrulli
    # made his debut in May, not the November match in Paul's row.
    assert shirts[99973] == shirts[97063] == 20
    assert logs[99973] == {'2005-11-20': 'B'}
    assert logs[97063] == {'2006-05-14': 'U'}
    check('Paul Ramirez', 'Ascoli', 'loan transfer', 'out', side='Udinese Calcio')
    check('Paul Ramirez', 'Udinese', 'End of loanJun 30, 2006', 'out', year='2006')
    check('Abel Aguilar', 'Ascoli', 'loan transfer', 'out', side='Udinese Calcio')
    check('Abel Aguilar', 'Udinese', 'End of loanJan 4, 2006', 'out', 'Winter')
    assert len(logs[6195]) == 3 and set(logs[6195].values()) == {'B'}
    assert max(logs[6195]) == '2005-12-21' and shirts[6195] == shirts[96386] == 19

    winter = {97054: ('Alessandro Moro', 'Foggia', '?'),
              96753: ('Domenico Giampà', 'Messina Peloro', '?'),
              96386: ('Igor Budan', 'Atalanta BC', 'loan transfer'),
              96967: ('Riccardo Bonetto', 'Empoli', 'loan transfer')}
    for key, (name, source, fee) in winter.items():
        check(name, source, fee, period='Winter')
        assert min(logs[key]) >= '2006-01-01', name
    departed = {99552, 96601, 96931}
    other_late = {97063, 99971, 99972}
    reviewed = early | LATER.keys()
    assert len(reviewed) == len({shirts[k] for k in reviewed}) == 29
    assert set(logs) == reviewed | winter.keys() | departed | other_late
    assert all(min(logs[k]) >= '2006-01-01' for k in other_late)
    # No league sheet for either player. A signing alone does not give us
    # a squad number, a playing record or a place in the simulated XI.
    check('Valerio Virga', 'US Palermo', 'loan transfer')
    check('Andrade', 'Vasco da Gama', 'free transfer')
    roster = plain(read_gzip(records / 't2005-063032.html.gz'))
    assert 'Virga' not in roster and 'Andrade' not in roster

    # The transfer register sometimes lists the last team that fielded a
    # player. Preserve that record separately from the loan parent.
    check('Maurizio Domizzi', 'Brescia')
    assert 96623 in early
    uefa = source_text(reports, 'uefa-domizzi')
    assert '17 August 2005' in uefa
    assert "Ascoli Calcio have taken defender Maurizio Domizzi on a season's loan from UC Sampdoria" in uefa
    assert 'similar spell at Brescia Calcio' in uefa
    check('Massimo Paci', 'Lecce')
    check('Massimo Paci', 'Ascoli', direction='out', side='US Lecce')
    assert 96808 in early
    assert 'Genoa 0 (0) 2005–2006 → Ascoli (loan)' in source_text(reports, 'en-Massimo_Paci')
    assert 'ceduto in prestito all\' Ascoli' in source_text(reports, 'it-Massimo_Paci')

    # Both sources put Foggia at Ascoli. The CSV points to Empoli. The
    # biography gives Milan. The summer move to Milan in 2006 is consistent
    # with either an earlier stake or a new signing. Keep the conflict open.
    assert 96660 in early
    check('Pasquale Foggia', 'Ascoli', 'loan transfer', 'out', side='Empoli FC')
    check('Pasquale Foggia', 'Empoli', year='2006', side='AC Milan')
    check('Pasquale Foggia', 'AC Milan', direction='out', year='2006', side='Empoli FC')
    assert 'Milan 0 (0) 2005–2006 → Ascoli (loan)' in source_text(reports, 'en-Pasquale_Foggia')
    print('39 players reviewed: 22 early, 7 later candidates, 3 departures, 4 winter and 3 other late players.')
    print('Two summer entries without league sheets. Domizzi on loan from Sampdoria. Foggia parent disputed.')
    return reviewed


QUOTES = {
    '5986': (95818, 'Ferdinando Coppola', '2005-01-16', 100000, 'Ascoli Calcio 1898'),
    '6750': (96623, 'Maurizio Domizzi', '2005-01-16', 900000, 'Brescia Calcio'),
    '28026': (96808, 'Massimo Paci', '2005-07-20', 300000, 'Ascoli Calcio 1898'),
    '5976': (96237, 'Roberto Guana', '2005-01-16', 1200000, 'Brescia Calcio'),
    '22328': (96450, 'Fabio Quagliarella', '2005-07-20', 1800000, 'Udinese Calcio'),
    '28818': (96601, 'Luca Belingheri', '2005-01-16', 200000, 'Ascoli Calcio 1898'),
    '19437': (96386, 'Igor Budan', '2005-04-05', 3000000, 'Atalanta BC'),
}


def check_squad(args, reviewed, shirts):
    # Match all identities, including short display names. Count modelled
    # prices separately. The peer calculation is tested in TypeScript.
    names = {
        96315: ('Nicolas Andrés Córdova San Cristóbal', 'Nicolás Córdova'),
        6195: ('Abel Enrique Aguilar Tapia', 'Abel Aguilar'),
        99973: ('Paul Javier Vásquez Ramírez', 'Paul Ramírez'),
        99970: ('Vincenzo Patrick Guglielmelli', 'Patrick Guglielmelli'),
    }
    parents = {96603: 'Roma', 96020: 'Roma', 96450: 'Udinese', 96660: 'Empoli',
               96933: 'Chievo Verona', 96315: 'Livorno', 6195: 'Udinese', 99973: 'Udinese',
               96623: 'Sampdoria', 96808: 'Genoa'}
    prices = {k: eur for k, _, _, eur, _ in QUOTES.values() if k in reviewed}
    assert len(prices) == 5
    code = args.squad.read_text()
    rows = re.findall(r"{ shirt: (\d+), bdf: (\d+), name: '([^']+)', ([^}\n]+) }", code)
    assert len(rows) == len(reviewed) and {int(r[1]) for r in rows} == reviewed
    for shirt, number, label, fields in rows:
        key = int(number)
        assert shirts[key] == int(shirt)
        text = plain(read_gzip(args.records / f'j{key}.html.gz'))
        name, dob = re.search(r'Nombre completo (.+?) Fecha de nacimiento ([0-9/]+)', text).groups()
        assert (name, label) == names.get(key, (name, name)), key
        year = datetime.strptime(dob, '%d/%m/%Y').year
        if key == 96808:
            espn = json.loads((args.sheets / '29204.dob').read_text())
            assert espn['fullName'] == name and espn['displayDOB'] == '9/5/1978'
            year = 1978
        assert int(re.search(r'age: (\d+)', fields)[1]) == 2004 - year, key
        assert re.findall(r"parent: '([^']+)'", fields) == ([parents[key]] if key in parents else []), key
        assert re.findall(r'priceEur: (\d+)', fields) == ([str(prices[key])] if key in prices else []), key
        assert ('estimatedGbpM:' in fields) == (key not in prices), key
    article = (args.reports / 'tmw-15349.html').read_text()
    assert '"datePublished":"2005-10-14T22:20:19+02:00"' in article
    assert 'Ascoli' in article and 'Aguilar' in article
    assert 'Dalla prossima giornata di campionato' in article
    assert 'ha finalmente ottenuto il permesso di soggiorno' in article
    assert "aguilarClearance05 = '2005-10-15'" in code
    assert "row.bdf === 6195 ? '2006-01-04' : '2006-06-30'" in code
    print('29 identities, ages and shirts. 10 loans, October clearance, 5 dated prices, 24 estimates.')


def prices(records, sheets, candidates, players, values):
    # A valuation is not proof of the owner. Parent clubs and the date of
    # the registration must be resolved separately from the price.
    quotes = QUOTES
    with players.open() as f:
        identities = {p['player_id']: p for p in csv.DictReader(f) if p['player_id'] in quotes}
    assert identities.keys() == quotes.keys()
    for code, (profile, name, *_) in quotes.items():
        person = identities[code]
        raw = plain(read_gzip(records / f'j{profile}.html.gz'))
        assert 'Nombre completo ' + name + ' Fecha de nacimiento' in raw
        born = re.search(r'Fecha de nacimiento (\d+/\d+/\d+)', raw)[1]
        birth = datetime.strptime(born, '%d/%m/%Y').date().isoformat()
        if code == '28026':
            # The team archive repeats Bjelanović's birth date on Paci's
            # profile. ESPN 29204 and player-scores 28026 agree on 9 May.
            assert birth == '1979-06-11'
            record = json.loads((sheets / '29204.dob').read_text())
            assert record['fullName'] == name and record['displayDOB'] == '9/5/1978'
            birth = '1978-05-09'
        assert person['name'] == name and person['date_of_birth'][:10] == birth
    latest = {}
    with values.open() as f:
        for row in csv.DictReader(f):
            code, day = row['player_id'], row['date'][:10]
            if code not in quotes or day >= '2005-09-01':
                continue
            quote = day, int(row['market_value_in_eur']), row['current_club_name']
            if code in latest and latest[code][0] == day:
                assert latest[code] == quote
            if code not in latest or latest[code][0] < day:
                latest[code] = quote
    assert latest == {code: row[2:] for code, row in quotes.items()}
    assert {row[0] for row in quotes.values()} - candidates == {96601, 96386}
    print('Five early prices, one departure and one winter arrival. Checked Paci against ESPN.')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'sheets', 'transfers'):
        ap.add_argument('--' + arg, type=Path, required=True)
    ap.add_argument('--players', type=Path)
    ap.add_argument('--values', type=Path)
    ap.add_argument('--reports', type=Path)
    ap.add_argument('--squad', type=Path)
    args = ap.parse_args()
    if args.squad and not args.reports:
        ap.error('Use --squad with --reports')
    if bool(args.players) != bool(args.values):
        ap.error('Use --players and --values together')
    shirts, totals = register(args.records)
    fixtures = matchdays(args.records, shirts)
    logs = defaultdict(dict)
    for day, (_, lineup) in fixtures.items():
        for key, flag in lineup.items():
            logs[key][day] = flag
    assert logs.keys() == shirts.keys()
    counts = Counter()
    for key, days in logs.items():
        actual = Counter(days.values())
        assert tuple(actual[flag] for flag in 'SUB') == totals[key], key
        counts.update(actual)
    assert counts == {'S': 418, 'U': 109, 'B': 157}
    compare(args.sheets, fixtures, shirts)
    candidates = september(args.transfers, logs)
    assert len(candidates) == len({shirts[k] for k in candidates}) == 22
    if args.players:
        prices(args.records, args.sheets, candidates, args.players, args.values)
    print('Ascoli 2005-06: 39 profiles, 38 matches, 418 starts, 109 subs, 157 unused.')
    print('31 complete XIs, 5 bench conflicts, 7 incomplete feeds.')
    if args.reports:
        reviewed = opening_review(args.records, args.reports, args.transfers, logs, shirts, candidates)
        if args.squad:
            check_squad(args, reviewed, shirts)
    else:
        print('22 early candidates including 6 loan records. Check later debuts separately.')
    print('BDFutbol IDs in shirt order:', sorted(candidates, key=shirts.get))


if __name__ == '__main__':
    main()
