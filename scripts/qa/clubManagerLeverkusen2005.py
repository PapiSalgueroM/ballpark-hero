"""Offline reconciliation of Bayer Leverkusen's 2005/06 registration.

In --records save datencenter.dfb.de/datencenter/bundesliga/2005-2006/
mannschaft/bayer-leverkusen as team05, the previous season as team04
and dfb-pokal as teamCup. Follow the profile links and all 34 league
fixtures. Gzip as p{profile}.gz and dfb{round}.gz respectively.
Save www.kicker.de/bayer-04-leverkusen/{kader,spielplan}/bundesliga/2005-06
as kicker and spielplan. Gzip /aufstellung for the first 19 league games
as elf1.gz to elf19.gz. For ESPN ger.1 team 131, save the 2005 schedule
as team131 and the summaries as Bayer{event}.rows per clubManagerBackLines2005.
Supply ewenme/transfers 1-bundesliga.csv as bundesliga.csv and the two
player-scores v679 CSVs as --players and --values.
"""
import argparse
import csv
import gzip
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerSpanishIdentities2005 import page


def date(day):
    return datetime.strptime(day, '%d.%m.%Y').date().isoformat()


def read(path):
    with gzip.open(path, 'rt', encoding='utf8') as src:
        return src.read()


def register(records, name):
    text = page(records, name)
    squad = text[text.index('Torwart 1 Hans'):text.index('Vereinsspielplan')]
    rows = re.findall(r'(\d+) ([^()]+?) (?:\(ab ([\d.]+)\) )?\(bis ([\d.]+)\) ([\d.]+)', squad)
    people = re.findall(r'href="[^"]*/profil/(\d+)[?"][^>]*>([^<]+)</a>', (records / name).read_text())
    lookup = {who: int(key) for key, who in people}
    assert len(rows) == 27
    return {lookup[who]: (int(n), who, date(start) if start else '', date(end), date(born))
            for n, who, start, end, born in rows}


def registrations(root, source):
    rows = register(root, 'team05')
    assert len(rows) == 27 and rows == register(root, 'teamCup')
    assert 'Landon Donovan (ab 01.01.2005) (bis 31.03.2005)' in page(root, 'team04')
    assert rows[21258][2:4] == ('2005-08-18', '2006-01-26')
    assert rows[16585][0] == rows[21258][0] == 11
    assert rows[3124][0] == rows[11936][0] == 26
    opening = {k for k, row in rows.items() if row[2] <= '2005-08-31' <= row[3]}
    assert rows.keys() - opening == {9565, 11936, 16585}
    lines = {int(k): line for line in source.splitlines() for k in re.findall(r'dfb: (\d+)', line)}
    assert opening == lines.keys() and len({rows[k][0] for k in opening}) == 24
    countries = {'Deutschland': 'Germany', 'Serbien': 'Serbia', 'Algerien': 'Algeria',
                 'Schweiz': 'Switzerland', 'Ukraine': 'Ukraine', 'Kroatien': 'Croatia',
                 'Bulgarien': 'Bulgaria', 'Brasilien': 'Brazil', 'Polen': 'Poland'}
    aliases = {26466: 'Dimitar Berbatov', 17993: 'Andriy Voronin', 41209: 'Roque Júnior', 16938: 'Marko Babic'}
    for key, line in lines.items():
        shirt, name, _, _, born = rows[key]
        profile = ' '.join(re.sub('<[^>]+>', ' ', read(root / f'p{key}.gz')).split())
        birthday, country = re.search(r'Geburtstag: ([\d.]+) Nation: (\w+)', profile).groups()
        assert date(birthday) == born and f"nation: '{countries[country]}'" in line, key
        assert f"shirt: {shirt}, dfb: {key}, name: '{aliases.get(key, name)}'" in line, key
        assert f'age: {2004 - int(born[:4])},' in line
    with (root / 'bundesliga.csv').open(encoding='utf8') as src:
        moves = {(r['player_name'], r['transfer_movement'], r['club_involved_name'], r['fee'])
                 for r in csv.DictReader(src) if 'Leverkusen' in r['club_name'] and r['year'] == '2005'}
    assert ('Danko Lazovic', 'in', 'Feyenoord', 'Loan fee:€25Th.') in moves
    assert ('Danko Lazovic', 'out', 'Feyenoord', 'End of loanDec 31, 2005') in moves
    assert ('Tranquillo Barnetta', 'in', 'Hannover 96', 'End of loanJun 30, 2005') in moves
    assert "parent: 'Feyenoord'" in lines[21258] and "endDate: '2006-01-26'" in source
    assert source.count('retained: true') == 10 and source.count('estimatedGbpM:') == 4
    print('24 dated registrations, profiles and shirts. DFB January return takes precedence over December.')
    return rows, lines


ESPN = {
    3184: 12635, 41209: 12389, 2164: 22438, 42045: 36809, 20923: 10746,
    3128: 12639, 3116: 52644, 40674: 12640, 28396: 21524, 26466: 12724,
    17993: 26035, 16938: 13362, 3127: 84683, 3123: 84684, 7512: 29951,
    40871: 10733, 21258: 21804, 9565: 43742, 7502: 12637,
}


def matchdays(root, players, lines):
    order = [date(d) for d in re.findall(r'(\d\d\.\d\d\.\d{4}) BL', page(root, 'spielplan'))]
    schedule = json.loads((root / 'team131').read_text())['events']
    games = {e['date'][:10]: e['id'] for e in schedule}
    assert len(games) == len(order) == len(schedule) == 34 and sorted(games) == order
    names, totals = {}, {}
    by_birth = {row[4]: key for key, row in players.items()}
    # Kicker gives 28 January for Babić. Both DFB competitions and his
    # DFB profile say 21 January. This has no effect on his in-game age.
    for row in (root / 'kicker').read_text().split('</tr>'):
        link = re.search('href="/([^/"]+)/spieler/bundesliga/2005-06/bayer-04-leverkusen"', row)
        count = re.search(r'(\d\d\.\d\d\.\d{4})\s+(\d+)', re.sub('<[^>]*>', ' ', row))
        if link and count:
            slug = link[1]
            if slug == 'marko-babic':
                assert count[1] == '28.01.1981' and players[16938][4] == '1981-01-21'
                key = 16938
            else:
                key = by_birth[date(count[1])]
            assert slug not in names and key not in totals
            names[slug], totals[key] = key, int(count[2])
    assert len(names) == 23
    apps, missing, plots = Counter(), {}, defaultdict(set)
    links = list(dict.fromkeys(re.findall(r'href="(/[^"]*bundesliga-\d+/analyse)"',
                                          (root / 'spielplan').read_text())))
    assert len(links) == 34
    dfb = (root / 'team05').read_text()
    for n, day in enumerate(order, 1):
        html = read(root / f'dfb{n}.gz')
        match = re.search(f'href="([^"]*/{n}-spieltag/[^"]+)"', dfb)[1]
        assert match in html, n
        side, = [s for s in ('home', 'away') if re.search('lineup-person--' + s +
                 r'">\s*<img[^>]+alt="Bayer (?:04 )?Leverkusen"', html)]
        ids = [int(k) for k in re.findall('lineup-person--' + side + r'">\s*<a href="[^"]*/profil/(\d+)[?"]', html)]
        assert 12 <= len(ids) <= 15 and ids[11] in (41741, 41454, 45486) and len(ids) == len(set(ids))
        first, subs = set(ids[:11]), set(ids[12:])
        for key in first | subs:
            assert players[key][2] <= day <= players[key][3], (n, key)
            apps[key] += 1
        if n <= 19:
            kick = read(root / f'elf{n}.gz')
            assert links[n - 1].replace('analyse', 'aufstellung') in kick
            cards = re.findall(r'class="kick__lineup-player-card" style="[^"]*" data-tactical="(\d+)" '
                               r'href="/([^/"]+)/spieler/bundesliga/2005-06/bayer-04-leverkusen"', kick)
            assert len(cards) == 11 and {names[slug] for slot, slug in cards} == first
            for slot, slug in cards:
                plots[names[slug]].add(int(slot))
        status, rows = eleven(json.loads((root / f'Bayer{games[day]}.rows').read_text()), '131')
        if status == 'accepted':
            official = {ESPN[k] for k in first}
            reported = {int(row['athlete']['id']) for row in rows}
            if n == 14:
                # Hamburg, 26 November. The DFB XI and Kicker pitch both
                # have Freier. ESPN puts Schneider in that one place.
                assert day == '2005-11-26' and 'hsv' in links[n - 1]
                assert official - reported == {ESPN[28396]} and reported - official == {ESPN[3128]}
            else:
                assert official == reported, n
        else:
            missing[n] = status
    assert apps == totals and set(lines) - apps.keys() == {19064, 3113, 7913}
    assert missing == {10: 'conflict', 11: 'conflict', 31: 'incomplete', 32: 'incomplete', 33: 'conflict', 34: 'conflict'}
    bands = {'RB': {31, 32}, 'CB': {34, 35, 36}, 'LB': {38, 39}, 'CDM': {54, 55, 56},
             'CM': {63, 64, 65, 66, 67}, 'CAM': {85}, 'RM': {71, 72, 73}, 'LM': {68, 69, 77, 78, 79},
             'LW': {88, 98}, 'RW': {82, 92}, 'ST': {104, 105, 106, 113, 114, 115, 116, 117}}
    roles = [(key, role) for key, line in lines.items() for extra in re.findall(r'other: \[([^]]+)\]', line)
             for role in re.findall("'([A-Z]+)'", extra)]
    for key, role in roles:
        assert plots[key] & bands[role], (key, role)
    print('34 DFB XIs, 27 ESPN matches, one named disagreement and six rejected feeds,', sum(apps.values()), 'appearances, 19 Kicker plots and', len(roles), 'extra roles.')


def prices(args, players, lines):
    quotes = {
        '65': (26466, 'Dimitar Berbatov', '2005-06-22', 12000000),
        '80': (19064, 'Tom Starke', '2005-06-24', 300000),
        '691': (3127, 'Simon Rolfes', '2005-08-12', 1500000),
        '1075': (17993, 'Andriy Voronin', '2005-08-11', 6500000),
        '1277': (7512, 'Clemens Fritz', '2005-08-07', 1250000),
        '1784': (3113, 'René Adler', '2005-06-26', 500000),
        '3851': (3870, 'Jan-Ingwer Callsen-Bracker', '2005-06-24', 500000),
        '6320': (21258, 'Danko Lazovic', '2005-01-13', 2500000),
        '6645': (3123, 'Tranquillo Barnetta', '2004-10-04', 1000000),
        '28947': (3116, 'Gonzalo Castro', '2005-08-07', 1000000),
    }
    with args.players.open(encoding='utf8') as src:
        people = {row['player_id']: row for row in csv.DictReader(src) if row['player_id'] in quotes}
    latest = {}
    with args.values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            pid, day = row['player_id'], row['date'][:10]
            if pid in quotes and day < '2005-09-01':
                latest[pid] = max(latest.get(pid, ('', 0)), (day, int(row['market_value_in_eur'])))
    for pid, (key, name, day, euros) in quotes.items():
        assert (people[pid]['name'], people[pid]['date_of_birth'][:10]) == (name, players[key][4])
        assert latest[pid] == (day, euros) and f'priceEur: {euros}' in lines[key]
    print('Matched all ten dated prices by player, birth date and final pre-September quote.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ('records', 'players', 'values'):
        parser.add_argument('--' + field, type=Path, required=True)
    args = parser.parse_args()
    players, lines = registrations(args.records, Path('src/data/clubManagerLeverkusen2005.ts').read_text())
    matchdays(args.records, players, lines)
    prices(args, players, lines)
