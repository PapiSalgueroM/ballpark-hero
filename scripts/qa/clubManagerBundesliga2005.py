"""Check August 2005 registrations and match sheets for Wolfsburg and Hertha.

Under --records use Wolfsburg and Hertha subdirectories. Follow
clubManagerLeverkusen2005.py's layout with the slugs vfl-wolfsburg and
hertha-bsc, team138 and team129 and Wolfsburg{event}.rows or Hertha{event}.rows.
Supply elf1.gz through elf21.gz for Wolfsburg. Use --transfers for the
1-bundesliga.csv export. Additional profiles are listed in the batch 199
acceptance notes. Use --players and --values for the v679 price check.
"""
import argparse
import csv
import html
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerLeverkusen2005 import date, read
from clubManagerSpanishIdentities2005 import page
from clubManagerMessina2005 import plain

# Preserve the independently identified DFB and ESPN players. Each pair
# must have the same set of starts across all usable fixtures.
STARTERS = {
    'Wolfsburg': {
        28503: 10686, 416: 16800, 41191: 16792, 11288: 11062, 28532: 12660,
        22679: 33894, 18200: 18774, 422: 10664, 3120: 13918, 3960: 17318,
        7507: 85158, 40818: 13928, 22688: 161247, 28512: 25490, 9186: 38683,
        46471: 10113, 16472: 9876, 23101: 27570, 94: 69938, 40812: 10662,
        21253: 11080, 1086: 11098, 40665: 13939,
    },
    'Hertha': {
        8370: 84678, 7498: 22432, 40743: 10804, 14940: 85452, 28507: 85152,
        28400: 29982, 16937: 34011, 4142: 65539, 28519: 22433, 1887: 22547,
        598: 24776, 24382: 34010, 14936: 10813, 14957: 38148, 6541: 11088,
        14956: 66169, 28320: 12642, 9727: 10818, 14945: 85173, 1879: 84814,
        26461: 66880, 3513: 66881, 2844: 24441, 14944: 85167, 14979: 10816,
    },
}


def register(root, file):
    text = page(root, file)
    squad = text[text.index('Torwart '):text.index('Vereinsspielplan')]
    rows = re.findall(r'(\d+) ([^()]+?) (?:\(ab ([\d.]+)\) )?\(bis ([\d.]+)\) ([\d.]+)', squad)
    profiles = re.findall(r'href="[^"]*/profil/(\d+)[?"][^>]*>([^<]+)</a>', (root / file).read_text())
    lookup = {html.unescape(who): int(key) for key, who in profiles}
    assert len(rows) == len({lookup[row[1]] for row in rows}) == 32
    return {lookup[name]: (int(n), name, date(start) if start else '', date(end), date(born))
            for n, name, start, end, born in rows}


def appearances(root, slug, players):
    births = {}
    for key, row in players.items():
        profile = ' '.join(re.sub('<[^>]+>', ' ', read(root / f'p{key}.gz')).split())
        birthday = date(re.search(r'Geburtstag: ([\d.]+) Nation:', profile)[1])
        assert birthday == row[4] and birthday not in births
        births[birthday] = key
    names, totals = {}, {}
    for row in (root / 'kicker').read_text().split('</tr>'):
        link = re.search('href="/([^/"]+)/spieler/bundesliga/2005-06/' + slug + '"', row)
        count = re.search(r'(\d\d\.\d\d\.\d{4})\s+(\d+)', re.sub('<[^>]*>', ' ', row))
        if link and count:
            key = births[date(count[1])]
            assert link[1] not in names and key not in totals
            names[link[1]], totals[key] = key, int(count[2])
    return names, totals


def check_matches(root, club, players):
    wolfsburg = club == 'Wolfsburg'
    number, slug = ('138', 'vfl-wolfsburg') if wolfsburg else ('129', 'hertha-bsc')
    names, totals = appearances(root, slug, players)
    schedule = json.loads((root / ('team' + number)).read_text())['events']
    games = {event['date'][:10]: event['id'] for event in schedule}
    dates = [date(d) for d in re.findall(r'(\d\d\.\d\d\.\d{4}) BL', page(root, 'spielplan'))]
    assert len(games) == len(dates) == len(schedule) == 34 and sorted(games) == dates
    links = list(dict.fromkeys(re.findall(r'href="(/[^"]*bundesliga-\d+/analyse)"', (root / 'spielplan').read_text())))
    assert len(links) == 34
    team = (root / 'team05').read_text()
    played, starts, slots, incomplete = defaultdict(list), defaultdict(set), defaultdict(Counter), {}
    lookup = STARTERS[club]
    assert len(lookup) == len(set(lookup.values()))
    for n, day in enumerate(dates, 1):
        doc = read(root / f'dfb{n}.gz')
        assert re.search(f'href="([^"]*/{n}-spieltag/[^"]+)"', team)[1] in doc
        side, = [s for s in ('home', 'away') if re.search('lineup-person--' + s + r'">\s*<img[^>]+alt="[^"]*' + club, doc)]
        ids = [int(k) for k in re.findall('lineup-person--' + side + r'">\s*<a href="[^"]*/profil/(\d+)[?"]', doc)]
        assert 12 <= len(ids) <= 15 and len(set(ids)) == len(ids)
        assert ids[11] in ({41741, 9062} if wolfsburg else {45458})
        first = set(ids[:11])
        for key in first | set(ids[12:]):
            assert players[key][2] <= day <= players[key][3], (club, n, key)
            played[key].append(n)
        if wolfsburg and n <= 21:
            pitch = read(root / f'elf{n}.gz')
            assert links[n - 1].replace('analyse', 'aufstellung') in pitch
            cards = re.findall(r'class="kick__lineup-player-card" style="[^"]*" data-tactical="(\d+)" '
                               r'href="/([^/"]+)/spieler/bundesliga/2005-06/vfl-wolfsburg"', pitch)
            assert len(cards) == 11 and {names[name] for slot, name in cards} == first
            for slot, name in cards:
                slots[names[name]][int(slot)] += 1
        status, rows = eleven(json.loads((root / f'{club}{games[day]}.rows').read_text()), number)
        if status != 'accepted':
            incomplete[n] = status
            continue
        assert {int(row['athlete']['id']) for row in rows} == {lookup[key] for key in first}
        for key in first:
            starts[key].add(n)
    assert starts.keys() == lookup.keys()
    assert len({tuple(sorted(days)) for days in starts.values()}) == len(starts)
    missing = {31, 32, 33, 34} if wolfsburg else {3, 26, 31, 32, 33, 34}
    assert incomplete == dict.fromkeys(missing, 'incomplete')
    assert {k: len(v) for k, v in played.items()} == totals
    assert (len(totals), sum(totals.values())) == ((27, 470) if wolfsburg else (26, 467))
    if wolfsburg:
        assert slots[16472] == {34: 6, 33: 2} and slots[40812] == {35: 1, 36: 1}
        assert played[12217] == played[40818] == [1, 2] and played[94][0] == 11
        assert played[56569] == [16] and played[9186][0] == 4
    else:
        assert played[14957][0] == 4 and played[14979] == [23]
    print(club, '34 DFB matches,', sum(totals.values()), 'appearances,', len(incomplete), 'incomplete ESPN feeds.')


def check_registry(source, club, players, opening):
    # Some in-game names use international spellings. Match the unique DFB
    # identifier before comparing names, shirts and January 1 ages.
    aliases = {
        416: ('Peter van der Heyden', 'Peter Van der Heyden'),
        40665: ('Marijan Christow', 'Marian Hristov'),
        18200: ('Lewan Zkitischwili', 'Levan Tskitishvili'),
        22688: ('Juan Menseguez', 'Juan Carlos Menseguez'),
        14945: ('Pál Dardai', 'Pál Dárdai'),
        28519: ('Marcelinho', 'Marcelinho Paraíba'),
    }
    squad = source.split('export const ' + club.lower() + '05 = [')[1].split('] as const')[0]
    expected = opening | ({94} if club == 'Wolfsburg' else set())
    checked = set()
    prices = {}
    for row in squad.strip().splitlines():
        fields = re.search(r"""shirt: (\d+), dfb: (\d+), name: ['"](.+?)['"], position: .+?, age: (\d+)""", row)
        shirt, key, name, age = fields.groups()
        key = int(key)
        assert key not in checked and key in expected
        checked.add(key)
        number, dfb_name, _, _, born = players[key]
        assert (dfb_name, name) == aliases.get(key, (dfb_name, dfb_name))
        assert (number, 2004 - int(born[:4])) == (int(shirt), int(age)), key
        assert sum(field in row for field in ('priceEur:', 'estimatedGbpM:', 'retained:')) == 1
        if 'priceEur:' in row:
            prices[key] = int(re.search(r'priceEur: (\d+)', row)[1])
    assert checked == expected
    return prices


def check_window(records, transfers, source):
    with transfers.open(encoding='utf8') as src:
        moves = {(r['club_name'], r['year'], r['transfer_period'], r['player_name'], r['transfer_movement'],
                  r['club_involved_name'], r['fee']) for r in csv.DictReader(src)}
    def profile(who):
        return plain(read(records / ('de' + who + '.gz')))

    assert 'Metalurh Donezk 51 (1) 2005–2006 → VfL Wolfsburg (Leihe) 20 (0)' in profile('Bojan_Neziri')
    assert 'Am 14. April 2006 nutzte Hertha eine Kaufoption' in profile('Marko_Pantelić')
    assert 'Saison 2005/2006 war Schmidt als Standby-Profi tätig' in profile('Andreas_Schmidt_(Fußballspieler,_1973)')
    assert '1998–2010 Ungarn 61' in profile('Pál_Dárdai')
    with transfers.open(encoding='utf8') as src:
        gilberto = [r for r in csv.DictReader(src) if r['club_name'] == 'Hertha BSC' and r['player_name'] == 'Gilberto']
    assert [(p['year'], p['position']) for p in gilberto] == [('2004', 'Left Midfield'), ('2007', 'Left Midfield')]
    assert ('Hertha BSC', '2005', 'Summer', 'Andreas Schmidt', 'out', 'Hertha BSC II', '-') in moves
    births = {}
    prices = {}
    for club in STARTERS:
        root = records / club
        players = register(root, 'team05')
        assert players == register(root, 'teamCup')
        check_matches(root, club, players)
        # Cutoff is immediately after the 31 August deadline. A departing
        # player with that last day is already gone. A new arrival is in.
        opening = {k for k, p in players.items() if p[2] <= '2005-08-31' < p[3]}
        assert len({players[k][0] for k in opening}) == len(opening)
        prices.update(check_registry(source, club, players, opening))
        births.update({k: players[k][4] for k in opening})
        if club == 'Wolfsburg':
            assert players.keys() - opening == {41146, 40818, 18595, 12217, 94, 1086, 21253}
            assert players[12217][3] == '2005-08-31' and players[94][2] == '2005-10-01'
            assert players[9186][2:4] == ('2005-08-24', '2006-06-30')
            assert ('VfL Wolfsburg', '2005', 'Summer', 'Marko Topic', 'out', 'KS Samara', 'free transfer') in moves
            assert ('VfL Wolfsburg', '2005', 'Summer', 'Bojan Neziri', 'in', 'Metalurg D.', 'Loan fee:€150Th.') in moves
            assert ('VfL Wolfsburg', '2006', 'Summer', 'Bojan Neziri', 'out', 'Metalurg D.', 'End of loanJun 30, 2006') in moves
        else:
            assert players.keys() - opening == {14431, 10655, 2844}
            assert players[14957][2:4] == ('2005-08-31', '2009-06-30')
            assert ('Hertha BSC', '2005', 'Summer', 'Marko Pantelic', 'in', 'Red Star', 'Loan fee:€250Th.') in moves
            assert ('Hertha BSC', '2006', 'Summer', 'Marko Pantelic', 'out', 'Red Star', 'End of loanJun 1, 2006') in moves
            assert ('Hertha BSC', '2006', 'Summer', 'Marko Pantelic', 'in', 'Red Star', '€2.60m') in moves
        print(club, len(opening), 'registered at the deadline.')

    return births, prices


def check_prices(players, values, births, prices):
    # A date alone would give the wrong player for Alex, among others.
    quotes = {
        '557': (28503, 'Simon Jentzsch', '2004-10-04', 3000000, 'VfL Wolfsburg'),
        '1743': (28505, 'Patrick Platins', '2005-08-16', 50000, 'VfL Wolfsburg'),
        '1381': (16472, 'Maik Franz', '2004-10-04', 1800000, 'VfL Wolfsburg'),
        '14882': (19077, 'Cédric Makiadi', '2005-08-16', 250000, 'VfL Wolfsburg'),
        '13213': (28512, 'Alex', '2005-06-06', 2500000, 'Vitória Guimarães SC'),
        '1428': (7507, 'Mike Hanke', '2005-08-07', 3000000, 'VfL Wolfsburg'),
        '488': (8370, 'Gerhard Tremmel', '2005-08-08', 625000, 'Hertha BSC'),
        '3466': (21444, 'Kevin Stuhr-Ellegaard', '2005-08-11', 900000, 'Hertha BSC'),
        '2767': (28507, 'Alexander Madlung', '2004-12-14', 1250000, 'Hertha BSC'),
        '3817': (24382, 'Malik Fathi', '2005-06-22', 1500000, 'Hertha BSC'),
        '29016': (3513, 'Christopher Samba', '2005-08-04', 100000, 'Hertha BSC'),
        '16922': (26461, 'Kevin-Prince Boateng', '2005-08-04', 300000, 'Hertha BSC'),
        '3816': (14944, 'Sofian Chahed', '2005-08-04', 250000, 'Hertha BSC'),
        '9354': (484, 'Sejad Salihovic', '2005-08-04', 450000, 'Hertha BSC'),
        '19719': (14957, 'Marko Pantelic', '2005-02-26', 1000000, 'Red Star Belgrade'),
        '13979': (28514, 'Ashkan Dejagah', '2005-08-11', 400000, 'Hertha BSC'),
        '2712': (598, 'Nando Rafael', '2005-08-04', 1500000, 'Hertha BSC'),
    }
    with players.open(encoding='utf8') as src:
        people = {r['player_id']: (r['name'], r['date_of_birth'][:10]) for r in csv.DictReader(src) if r['player_id'] in quotes}
    latest = {}
    with values.open(encoding='utf8') as src:
        for r in csv.DictReader(src):
            pid, day = r['player_id'], r['date'][:10]
            if pid in quotes and day < '2005-09-01':
                latest[pid] = max(latest.get(pid, ('', 0, '')), (day, int(r['market_value_in_eur']), r['current_club_name']))
    assert prices == {dfb: euros for dfb, _, _, euros, _ in quotes.values()}
    print('All 55 game rows match DFB identities, shirts and ages.')
    for pid, (dfb, name, day, euros, club) in quotes.items():
        assert people[pid] == (name, births[dfb])
        assert latest[pid] == (day, euros, club)
    print('17 pre-deadline prices, six for Wolfsburg players and eleven for Hertha.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path, required=True)
    parser.add_argument('--players', type=Path, required=True)
    parser.add_argument('--values', type=Path, required=True)
    parser.add_argument('--registry', type=Path,
                        default=Path(__file__).resolve().parents[2] / 'src/data/clubManagerBundesliga2005.ts')
    args = parser.parse_args()
    check_prices(args.players, args.values,
                 *check_window(args.records, args.transfers, args.registry.read_text(encoding='utf8')))
