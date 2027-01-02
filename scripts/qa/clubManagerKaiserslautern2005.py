"""Offline reconciliation of Kaiserslautern's 2005/06 appearances.

Supply --records with the ESPN files in clubManagerBackLines2005.py (ger.1,
team 130, club name Kaiserslautern), plus the Kicker and DFB HTML below.
Save https://www.kicker.de/1-fc-kaiserslautern/{page}/bundesliga/2005-06
as kicker (page=kader) and spielplan (page=spielplan). From the latter
take Bundesliga /analyse links in date order, excluding cup matches and
repeated links. Use /aufstellung for the first 32, gzip as elf1.gz to
elf32.gz. The last two lineups are in the DFB match pages, saved as end33
and end34 under https://datencenter.dfb.de/datencenter/bundesliga/2005-2006/
33-spieltag/1-fc-kaiserslautern-bayern-muenchen-175406
34-spieltag/vfl-wolfsburg-1-fc-kaiserslautern-175414
For the opening window save /datencenter/{competition}/2005-2006/mannschaft/
1-fc-kaiserslautern from datencenter.dfb.de under the name team05 (bundesliga)
or teamCup (dfb-pokal). Supply both files. With --squad also save first04
(bundesliga 2004-2005) and first06 (2-bundesliga 2006-2007) for the
same club. Save https://datencenter.dfb.de/profil/{id} for the reserve
players as henn (8071), lehmann (11060) and damm (16758).

Supply --transfers with ewenme/transfers bundesliga.csv. For the price check
pass --players and --values from player-scores v679 as in clubManagerBackLines2005.py.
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

# Kicker profile to ESPN athlete. Do not use an abbreviated surname as a key.
ESPN = {
    'juergen-macho': 8090, 'herve-nzelo-lembi': 22434, 'marcelo-pletsch': 10705,
    'lucien-mettomo': 14920, 'stefan-blank': 4638, 'marco-engelhardt': 30669,
    'ciriaco-sforza': 12723, 'ervin-skela': 9758, 'halil-altintop': 33891,
    'jochen-seitz': 10643, 'carsten-jancker': 12657, 'boubacar-sanogo': 66884,
    'timo-wenzel': 9818, 'torsten-reuter': 15312, 'ingo-hertzsch': 10774,
    'berkant-goektan': 10380, 'thomas-riedl': 10679, 'axel-bellinghausen': 66883,
    'christian-nerlinger': 6809, 'thomas-ernst': 10640, 'fabian-schoenheim': 66885,
    'ferydoon-zandi': 30147, 'mihail-mikic': 43374, 'jon-inge-hoeiland': 32630,
    'mathieu-beda': 14049, 'sebastian-reinert': 75871, 'balazs-borbely': 38377,
    'florian-fromlowitz': 44623, 'daniel-halfar': 107604,
}
DFB = {
    14540: 'florian-fromlowitz', 26786: 'mathieu-beda', 9040: 'ingo-hertzsch',
    13416: 'herve-nzelo-lembi', 96: 'fabian-schoenheim', 97: 'axel-bellinghausen',
    254: 'marco-engelhardt', 1874: 'daniel-halfar', 102: 'sebastian-reinert',
    8389: 'ervin-skela', 10454: 'halil-altintop', 20134: 'marcelo-pletsch',
    46860: 'mihail-mikic', 20998: 'balazs-borbely', 121: 'steffen-bohl', 106: 'marcel-ziemer',
}


def register(root):
    players = {}
    for row in (root / 'kicker').read_text().split('</tr>'):
        link = re.search('href="/([^/"]+)/spieler/bundesliga/2005-06/1-fc-kaiserslautern"', row)
        record = re.search(r'(\d\d\.\d\d\.\d{4})\s+(\d+)', re.sub('<[^>]*>', ' ', row))
        if link and record:
            assert link[1] not in players
            players[link[1]] = (record[1], int(record[2]))
    assert set(players) == set(ESPN) | {'steffen-bohl', 'marcel-ziemer'}
    return players


def kicker(root, number, path, plots):
    with gzip.open(root / f'elf{number}.gz', 'rt', encoding='utf8') as src:
        html = src.read()
    assert path.replace('analyse', 'aufstellung') in html
    sheet = html.split('kick__lineup__teamrow__teamname">1. FC Kaiserslautern</div>')[1].split('</p>')[0]
    positions = [re.findall('href="/([^/"]+)/spieler/', line) for line in sheet.split(' - ')]
    first = [slug for line in positions for slug in line]
    subs = re.findall(r'kick__ticker-icon-color--green[^<]*</span></span>\s*'
                      r'<a href="/([^/"]+)/spieler/[^"]*1-fc-kaiserslautern"', html)
    # Kicker mirrors the away half. The low file numbers are the player's
    # right on both halves. Check the plot as well as the written line.
    cards = re.findall(r'class="kick__lineup-player-card" style="[^"]*" data-tactical="(\d+)" '
                       r'href="/([^/"]+)/spieler/bundesliga/2005-06/1-fc-kaiserslautern"', html)
    slots = {name: int(slot) for slot, name in cards}
    assert len(cards) == 11 and set(first) == set(slots), number
    assert slots[first[0]] == 11
    for name, slot in slots.items():
        plots[name].add(slot)
    if len(positions[1]) == 4:
        row = [slots[name] for name in positions[1]]
        assert row[0] in (31, 32) and row[-1] in (38, 39), (number, row)
    return first, subs, positions[1]


def federation(root, number):
    side = 'home' if number == 33 else 'away'
    html = (root / f'end{number}').read_text()
    match_id = '175406' if number == 33 else '175414'
    assert f'{number}-spieltag/' in html and match_id in html
    ids = re.findall(r'lineup-person--' + side + r'">\s*<a href="[^"]*/profil/(\d+)[?"]', html)
    assert len(ids) == 15 and ids[11] == '41769'  # coach Wolfgang Wolf
    return [DFB[int(i)] for i in ids[:11]], [DFB[int(i)] for i in ids[12:]], []


def check_squad(records, opening, rows, profiles, plots):
    # Keep the in-game names from the earlier roster where they differ
    # from the DFB spellings. Identify Zandi from the accepted sheets.
    aliases = {'Hervé Nzelo-Lembi': 'Hervé Lembi', 'Lucien Mettomo': 'Lucién Mettomo',
               'Halil Altintop': 'Halil Altıntop', 'Mihael Mikić': 'Mihael Mikic'}
    countries = {'Deutschland': 'Germany', 'Österreich': 'Austria', 'DR Kongo': 'DR Congo',
                 'Kamerun': 'Cameroon', 'Brasilien': 'Brazil', 'Albanien': 'Albania', 'Kroatien': 'Croatia',
                 'Iran': 'Iran', 'Schweiz': 'Switzerland', 'Türkei': 'Turkey', 'Elfenbeinküste': 'Ivory Coast'}
    flags = {}
    for row in (records / 'kicker').read_text().split('</tr>'):
        link = re.search('href="/([^/"]+)/spieler/bundesliga/2005-06/1-fc-kaiserslautern"', row)
        if link and link[1] not in flags:
            flags[link[1]] = re.search('data-tooltip="([^"]+)"', row)[1]

    reserves = {24: ('henn', 8071, 36), 25: ('lehmann', 11060, 52), 26: ('damm', 16758, 33)}
    data = Path('src/data/clubManagerKaiserslautern2005.ts').read_text(encoding='utf8')
    lines = {int(m[1]): m[0] for m in re.finditer(r'{ shirt: (\d+), .*? },', data)}
    assert len(lines) == data.count('{ shirt: ') == 27
    for number, (original, slug) in opening.items():
        name = aliases.get(original, original)
        dob = next(birth for _, n, _, _, birth in rows if n == original)
        if number in reserves:
            file, pid, matches = reserves[number]
            assert profiles[original] == pid
            bio = page(records, file)
            assert f'Name: {original} Geburtstag: {dob} Nation: Deutschland' in bio
            assert f'1. FC Kaiserslautern II {matches} ' in bio
            nation = 'Germany'
        else:
            nation = countries[flags[slug]]
        key = f'dfb: {profiles[original]}' if original in profiles else f'espn: {ESPN[slug]}'
        assert f'{key}, name: {name!r},' in lines[number], original
        assert f'nation: {nation!r}, age: {2004 - int(dob[-4:])},' in lines[number], original

    for file in ['first04', 'team05', 'teamCup', 'first06']:
        roster = page(records, file)
        assert 'Kaiserslautern' in roster and 'Sebastiao' not in roster and 'Sebastião' not in roster
    assert 'Sebastiao' not in data
    assert 'Sebastian Reinert' not in data

    # Tactical coordinates are relative to the player, including when the
    # pitch is mirrored. Test every extra role against a matching start.
    bands = {'RB': {31, 32}, 'LB': {38, 39}, 'CDM': {54, 55, 56}, 'CM': {63, 64, 65, 66, 67},
             'RM': {71, 72, 73}, 'LM': {68, 69, 77, 78, 79}, 'LW': {88, 98},
             'RW': {82, 92}, 'ST': {104, 105, 106, 113, 114, 115, 116, 117}}
    cover = {}
    for number, (_, slug) in opening.items():
        extra = re.search(r'other: \[([^]]+)\]', lines[number])
        if not extra:
            continue
        cover[number] = re.findall("'([A-Z]+)'", extra[1])
        for role in cover[number]:
            assert bands[role].intersection(plots[slug]), (number, role)
    assert set(cover) == {2, 4, 5, 8, 14, 16, 19, 20, 23, 34}
    assert 'ST' in cover[19] and all('RB' in cover[i] for i in (2, 5, 23))
    for number, euros in [(24, 50000), (16, 75000), (19, 2750000)]:
        assert f'priceEur: {euros}' in lines[number]
    assert "p.n === 'Hamit Altıntop'" in data and 'quote(2200000)' in data
    print('Matched all 27 shirts, ages and nationalities, three reserve profiles and', sum(map(len, cover.values())), 'extra positions.')


def registrations(records, players, starts, plots):
    # The DFB groups all dates in a season, even for departures before
    # September. Shirts 18 and 30 are both reused across the full list.
    def squad(file):
        text = page(records, file)
        roster = text[text.index('Torwart 1 Jürgen'):text.index('Vereinsspielplan')]
        return re.findall(r'(\d+) ([^()]+?) (?:\(ab ([\d.]+)\) )?\(bis ([\d.]+)\) ([\d.]+)', roster)

    def date(day):
        return datetime.strptime(day, '%d.%m.%Y').date().isoformat()

    rows = squad('team05')
    assert len(rows) == 37 and rows == squad('teamCup')
    assert len({row[4] for row in rows}) == 37
    by_birth = {r[0]: key for key, r in players.items()}
    assert len(by_birth) == 31 and set(by_birth) <= {row[4] for row in rows}
    # Link each Kicker starter to his DFB record by this season's unique
    # birthdays and compare the DFB profile IDs used in the last two games.
    profiles = {name: int(key) for key, name in re.findall(
        r'href="[^"]*/profil/([0-9]+)[^"]*">([^<]+)</a>', (records / 'team05').read_text())}
    assert {r[1] for r in rows} - profiles.keys() == {'Ferydoon Zandi'}
    assert {profiles[n]: by_birth[dob] for _, n, _, _, dob in rows if profiles.get(n) in DFB} == DFB
    left, later, opening = {}, {}, {}
    for shirt, name, start, end, birth in rows:
        if date(end) < '2005-09-01':
            left[name] = date(end)
        elif start and date(start) >= '2005-09-01':
            later[name] = date(start)
        else:
            assert int(shirt) not in opening
            opening[int(shirt)] = (name, by_birth.get(birth))
        for day in starts.get(by_birth.get(birth), []):
            assert (not start or day >= date(start)) and day <= date(end), (name, day)
    assert left == {'Jürgen Gjasula': '2005-07-18', 'Kamil Kosowski': '2005-08-30', 'Ioannis Amanatidis': '2005-07-25'}
    assert later == {
        'Mathieu Béda': '2006-01-01', 'Jon Inge Høiland': '2006-01-01', 'Daniel Halfar': '2005-12-01',
        'Sebastian Reinert': '2006-01-01', 'Balazs Borbely': '2006-01-01',
        'Steffen Bohl': '2006-05-01', 'Marcel Ziemer': '2006-05-01',
    }
    assert len(opening) == 27 and len(set(opening.values())) == 27
    assert {shirt: n for shirt, (n, slug) in opening.items() if not slug} == {
        24: 'Matthias Henn', 25: 'Michael Lehmann', 26: 'Daniel Damm',
    }
    assert opening[8] == ('Berkant Göktan', 'berkant-goektan')
    assert opening[9] == ('Carsten Jancker', 'carsten-jancker')
    assert opening[18] == ('Boubacar Sanogo', 'boubacar-sanogo')
    assert ('8', 'Berkant Göktan', '31.08.2005', '05.04.2006', '12.12.1980') in rows
    assert ('9', 'Carsten Jancker', '', '16.05.2006', '28.08.1974') in rows
    assert sum(len(starts.get(slug, [])) for _, slug in opening.values()) == 330
    if plots is not None:
        check_squad(records, opening, rows, profiles, plots)
    print('Both DFB registers match. The 27 opening players made 330 starts. Later arrivals made 44.')


def check_prices(records, players_file, values_file):
    # Same date, same surname, two clubs. The August opener has both twins.
    with gzip.open(records / 'elf1.gz', 'rt', encoding='utf8') as src:
        first = src.read()
    expected = {
        '1791': ('Halil Altintop', '1982-12-08', 'halil-altintop', '1-fc-kaiserslautern', '2005-08-11', 2750000),
        '1792': ('Hamit Altintop', '1982-12-08', 'hamit-altintop', 'fc-schalke-04', '2005-08-11', 2200000),
        '6457': ('Axel Bellinghausen', '1983-05-17', 'axel-bellinghausen', '1-fc-kaiserslautern', '2005-05-11', 75000),
    }
    with players_file.open(encoding='utf8') as src:
        records_by_id = {r['player_id']: r for r in csv.DictReader(src)
                         if r['player_id'] in expected or r['player_id'] == '18290'}
    # Henn did not appear in the league. His last quote was with the
    # reserves. His DFB registration still lists him on the senior team.
    assert '24 Matthias Henn (bis 30.06.2007) 28.04.1985' in page(records, 'team05')
    henn = records_by_id['18290']
    assert henn['name'] == 'Matthias Henn' and henn['date_of_birth'][:10] == '1985-04-28'
    assert henn['sub_position'] == 'Centre-Back'
    latest = {}
    with values_file.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            pid, day = row['player_id'], row['date']
            if pid in records_by_id and day < '2005-09-01':
                latest[pid] = max(latest.get(pid, ('', 0)), (day, int(row['market_value_in_eur'])))
    for pid, (name, birth, slug, club, day, euros) in expected.items():
        player = records_by_id[pid]
        assert (player['name'], player['date_of_birth'][:10]) == (name, birth)
        assert latest[pid] == (day, euros)
        assert f'href="/{slug}/spieler/bundesliga/2005-06/{club}"' in first
    assert latest['18290'] == ('2005-07-15', 50000)
    print('Pre-September market quotes in euros for Halil, Hamit, Bellinghausen and Henn', latest)


def check(records, transfers, squad=False):
    plots = defaultdict(set)
    players = register(records)
    schedule = json.loads((records / 'Kaiserslautern.schedule').read_text())['events']
    games = {event['date'][:10]: event['id'] for event in schedule}
    dates = [datetime.strptime(d, '%d.%m.%Y').date().isoformat()
             for d in re.findall(r'(\d\d\.\d\d\.\d{4}) BL', page(records, 'spielplan'))]
    links = list(dict.fromkeys(re.findall(r'href="(/[^"]*bundesliga-\d+/analyse)"',
                                          (records / 'spielplan').read_text())))
    assert len(links) == len(dates) == len(schedule) == len(set(games.values())) == 34
    assert dates == sorted(games)  # Frankfurt was played after the match in Munich.
    missing, starts, appearances, right = {}, defaultdict(list), defaultdict(list), Counter()
    for number, (date, link) in enumerate(zip(dates, links), 1):
        first, subs, defense = kicker(records, number, link, plots) if number <= 32 else federation(records, number)
        assert len(first) == len(set(first)) == 11 and len(subs) <= 3, date
        assert len(set(first + subs)) == len(first + subs), date
        if len(defense) == 4:
            right[defense[0]] += 1
        for name in first:
            starts[name].append(date)
        for name in first + subs:
            appearances[name].append(date)
        file = records / ('Kaiserslautern' + games[date] + '.rows')
        status, rows = eleven(json.loads(file.read_text()), '130')
        if status == 'accepted':
            assert {ESPN[name] for name in first} == {int(row['athlete']['id']) for row in rows}, date
        else:
            missing[date] = status
    assert missing == {
        '2005-08-27': 'incomplete', '2005-10-29': 'conflict', '2006-04-22': 'incomplete',
        '2006-05-03': 'incomplete', '2006-05-06': 'incomplete', '2006-05-13': 'incomplete',
    }
    assert {n: len(days) for n, days in appearances.items()} == {n: row[1] for n, row in players.items()}
    assert set(starts) == set(ESPN) and sum(map(len, starts.values())) == 374
    assert right == {'herve-nzelo-lembi': 8, 'ingo-hertzsch': 8, 'jon-inge-hoeiland': 6, 'thomas-riedl': 2}
    assert len(starts['halil-altintop']) == 34
    assert len(starts['boubacar-sanogo']) == 21
    with transfers.open() as f:
        moves = {(r['player_name'], r['transfer_movement'], r['transfer_period'], r['club_involved_name'])
                 for r in csv.DictReader(f) if r['club_name'] == '1.FC Kaiserslautern' and r['year'] == '2005'}
    assert ('Carsten Jancker', 'out', 'Summer', 'SH Shenhua SVA') in moves
    assert ('Jon Inge Höiland', 'in', 'Winter', 'Malmö FF') in moves
    assert ('Daniel Halfar', 'in', 'Winter', "K'lautern II") in moves
    assert starts['carsten-jancker'] == [dates[i] for i in (0, 1, 3, 4, 7)]
    assert appearances['daniel-halfar'][0] == '2005-12-11'
    assert appearances['jon-inge-hoeiland'][0] == '2006-01-29'
    registrations(records, players, starts, plots if squad else None)
    print('308 starts on 28 accepted sheets. 66 additional starts, including 22 from the DFB.')
    print(len(players), 'players with', sum(map(len, appearances.values())), 'appearances including 374 starts.')
    print('Jancker started five times. Halfar played in December. Höiland first appeared in January.')
    print('First defender in four-player lines on 32 Kicker sheets', dict(right))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    parser.add_argument('--squad', action='store_true')
    args = parser.parse_args()
    check(args.records, args.transfers, args.squad)
    if args.players or args.values:
        assert args.players and args.values
        check_prices(args.records, args.players, args.values)
