"""Check SV Darmstadt 98 in 2015 against the playable September edition.

Pass a player-scores v679 CSV folder, the ewenme/transfers bundesliga.csv
and a directory with these public DFB pages from datencenter.dfb.de.
Use --candidates to cross-check the original trial JSON against the game rows.

team15, teamCup, team14 use /datencenter/{competition}/{season}/mannschaft/sv-darmstadt-98
for bundesliga and dfb-pokal 2015-2016 and 2-bundesliga 2014-2015 respectively.
Follow the 34 Bundesliga fixtures and save gzip copies as dfb1.gz to dfb34.gz.
Gzip /profil/{id} pages as p{id}.gz for the seven players in DATES.
Save the club statement as archive from
https://web.archive.org/web/20150930160129/http://www.sv98.de/home/lilien/aktuelles/nachrichten-ansicht/news/lilien-verstaerken-sich-mit-slobodan-rajkovic/?tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Baction%5D=detail&cHash=510222752db7642168ba14cbfe12b06c
"""
import argparse
import ast
from collections import Counter, defaultdict
import csv
from datetime import date as calendar_date
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerBundesliga2010 import registry, read
from clubManagerLeverkusen2005 import date
from clubManagerLigue12015 import CUTOFF, ROLE

DATES = {
    '20262': ('György Garics', '2015-08-14'),
    '7847': ('Łukasz Załuska', '2015-09-01'),
    '24096': ('Milan Ivana', '2013-07-29'),
    '24934': ('Sandro Sirigu', '2013-07-01'),
    '9217': ('Michael Stegmayer', '2012-07-01'),
    # Season boundaries in the DFB profiles conflict with more precise dates below.
    '223300': ('Luca Caldirola', '2015-07-01'),
    '21261': ('Slobodan Rajković', '2015-07-01'),
}
ALIASES = {'Aytac Sulu': 'Aytaç Sulu', 'Mario Vrancic': 'Mario Vrančić', 'Lukasz Zaluska': 'Łukasz Załuska'}
MONTHS = 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()


def dated_records(folder, league_file, records):
    people = registry((records / 'team15').read_text())
    assert len(people) == 28 and people == registry((records / 'teamCup').read_text())
    earlier = registry((records / 'team14').read_text())
    for key, (name, start) in DATES.items():
        assert people[key][0] == name
        team = read(records / f'p{key}.gz').split('SV Darmstadt 98', 1)[1].split('</tr>', 1)[0]
        # Sirigu's league entry ends at the season boundary. The player profile spans later seasons.
        end = '2019-06-30' if key == '24934' else people[key][2]
        assert [date(d) for d in re.findall(r'\d\d\.\d\d\.\d{4}', team)][:2] == [start, end]
        if start < '2015-07-01':
            assert earlier[key][0] == name and earlier[key][3] == people[key][3]
    release = (records / 'archive').read_text()
    assert 'Lilien verstärken sich mit Slobodan Rajkovic' in release
    assert '<time datetime="2015-09-29">29.09.2015</time>' in release and 'Vertrag bis 2017' in release
    with league_file.open(encoding='utf-8-sig', newline='') as f:
        moves = {(r['year'], r['player_name'], r['club_name'], r['transfer_movement'],
                  r['transfer_period'], r['fee']) for r in csv.DictReader(f)
                 if r['year'] in ('2015', '2016', '2017') and 'Darmstadt' in r['club_name'] + r['club_involved_name']}
    for team, direction in [('SV Werder Bremen', 'out'), ('SV Darmstadt 98', 'in')]:
        assert ('2015', 'Luca Caldirola', team, direction, 'Summer', 'Loan fee:€100Th.') in moves
        back = 'in' if direction == 'out' else 'out'
        assert ('2016', 'Luca Caldirola', team, back, 'Summer', 'End of loanJun 30, 2016') in moves
    assert ('2015', 'Felix Platte', 'SV Darmstadt 98', 'in', 'Winter', 'loan transfer') in moves
    assert people['298050'][1] == '2016-02-01'
    assert people['298050'][2] == '2017-06-30'
    assert ('2015', 'Felix Platte', 'FC Schalke 04', 'out', 'Winter', 'loan transfer') in moves
    assert ('2017', 'Felix Platte', 'FC Schalke 04', 'in', 'Summer', 'End of loanJun 30, 2017') in moves
    assert ('2017', 'Felix Platte', 'FC Schalke 04', 'out', 'Summer', '€800Th.') in moves
    assert ('2015', 'Slobodan Rajkovic', 'SV Darmstadt 98', 'in', 'Summer', '-') in moves
    # The July valuation calls Platte a Schalke player, but its numeric club
    # field already points to Darmstadt. Use registration and match records
    # for his club. The sale after his return is a separate transaction.
    values = {r['player_id']: (r['current_club_name'], int(r['market_value_in_eur']))
              for r in rows(folder, 'player_valuations')
              if r['player_id'] in ('195782', '35934') and r['date'] == '2015-07-01'}
    assert values == {'195782': ('FC Schalke 04', 300000), '35934': ('Without Club', 1000000)}
    print('Platte remained a Schalke player on loan through 30 June 2017, before the separate sale.')
    dates = {(r['transfer_date'], r['from_club_id'], r['to_club_id']) for r in rows(folder, 'transfers')
             if r['player_id'] == '88680' and r['transfer_season'] == '15/16'}
    assert dates == {('2015-07-15', '86', '105'), ('2016-06-30', '105', '86')}
    print('Caldirola on loan from Bremen, 15 July 2015 to 30 June 2016')
    print('Garics from 14 August, Załuska from 1 September, Ivana, Stegmayer and Sirigu already registered')
    print('After the cutoff: Rajković signed on 29 September 2015, Platte arrived 1 February 2016')
    return people


def match_day(doc):
    day, month, year = re.search(r'(\d+)\. (\w+) (201[56]), \d\d:\d\d Uhr', doc).groups()
    return f'{year}-{MONTHS.index(month) + 1:02}-{int(day):02}'


def roster(doc):
    side, = [s for s in ('home', 'away')
             if re.search('lineup-person--' + s + r'">\s*<img[^>]+alt="[^"]*Darmstadt', doc)]
    # The number appears between the player name and the middle of the table.
    if side == 'away':
        pairs = re.findall(r'(\d+)\s*</td>\s*<td class="m-MatchDetails-lineup-person '
                           r'm-MatchDetails-lineup-person--away">\s*<a href="[^"]*/profil/(\d+)[?"]', doc)
        return [(pid, int(num)) for num, pid in pairs]
    pairs = re.findall(r'lineup-person--home">\s*<a href="[^"]*/profil/(\d+)[?"][^<]+</a>'
                       r'\s*</td>\s*<td [^>]*lineup-number--home">\s*(\d+)', doc)
    return [(pid, int(num)) for pid, num in pairs]


def check_candidates(data, opening, profiles, shirts, roles, quotes):
    assert len(data) == len(opening) == len({p[1] for p in data})
    assert {p[0] for p in data} == opening
    for pid, shirt, name, role, nation, age, day, price, other in data:
        profile = profiles[pid]
        assert (name, nation) == (profile['name'], profile['country_of_citizenship']), name
        birth = calendar_date.fromisoformat(profile['date_of_birth'][:10])
        assert age == 2015 - birth.year - int((birth.month, birth.day) > (1, 1)), name
        numbers = {team[pid] for team in shirts.values() if pid in team}
        if pid == 40456:
            assert numbers == {17, 21} and shirt == 21
        else:
            assert numbers == {shirt}, name
        supported = roles[pid] | {ROLE[profile['sub_position']]}
        assert role in supported and other == sorted(supported - {role}), name
        assert max(quotes[pid]) == (day, price), name
        assert [v for d, v in quotes[pid] if d == day] == [price], name
    print('All 23 game rows match names, citizenship, January ages, shirts, positions and pre-cutoff prices.')


def compare(folder, records, people, candidates=None):
    games, appearances = {}, set()
    for r in rows(folder, 'appearances'):
        if (r['player_club_id'] != '105' or r['competition_id'] != 'L1'
                or not '2015-08-01' <= r['date'] < '2016-06-01'):
            continue
        assert games.setdefault(r['game_id'], r['date']) == r['date']
        appearances.add((r['date'], int(r['player_id'])))
    assert len(games) == len(set(games.values())) == 34
    shirts = defaultdict(dict)
    starters = defaultdict(set)
    parent = set()
    roles = defaultdict(set)
    for r in rows(folder, 'game_lineups'):
        if r['player_id'] == '195782' and r['club_id'] == '33' and '2015-07-01' <= r['date'] < '2016-02-01':
            parent.add((r['date'], int(r['number'])))
        if r['club_id'] != '105' or r['game_id'] not in games:
            continue
        day, pid = r['date'], int(r['player_id'])
        assert day == games[r['game_id']] and pid not in shirts[day]
        shirts[day][pid] = int(r['number'])
        if r['type'] == 'starting_lineup':
            assert (day, pid) in appearances
            starters[day].add(pid)
            roles[pid].add(ROLE[r['position']])
        else:
            assert r['type'] == 'substitutes'
    assert all(pid in shirts[day] for day, pid in appearances)
    ids = set().union(*shirts.values())
    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in ids}
    assert len(ids) == len(profiles) == 25
    linked = {}
    for pid, profile in profiles.items():
        name = profile['name']
        dfb, = [key for key, (full, _, _, birth) in people.items()
                if full == ALIASES.get(name, name) and profile['date_of_birth'][:10] == birth]
        assert dfb not in linked
        linked[dfb] = pid
    assert all(linked[key] == pid for key, pid in [('24934', 40456), ('7847', 32273), ('21261', 35934),
                                                   ('298050', 195782), ('223300', 88680)])
    source = (records / 'team15').read_text()
    seen, missing, numbers = set(), [], []
    starts = Counter()
    for n in range(1, 35):
        url, = set(re.findall('href="([^"]*/' + str(n) + '-spieltag/[^"]+)"', source))
        doc = read(records / f'dfb{n}.gz')
        day = match_day(doc)
        assert url in doc and day not in seen
        seen.add(day)
        lineup = [(linked[key], shirt) for key, shirt in roster(doc)]
        assert len(dict(lineup)) == len(lineup)
        assert {pid for pid, _ in lineup[:11]} == starters[day] and len(starters[day]) == 11
        starts.update(starters[day])
        assert len(shirts[day]) == 18 and dict(lineup).keys() <= shirts[day].keys()
        for pid in shirts[day].keys() - dict(lineup).keys():
            assert pid == 32273 and shirts[day][pid] == 40 and (day, pid) not in appearances
            missing.append(n)
        for pid, shirt in lineup:
            if shirts[day][pid] != shirt:
                assert pid == 40456 and shirt == 21 and shirts[day][pid] == 17
                numbers.append(n)
    assert seen == set(games.values())
    assert missing == [6, 12, 14, 23, 29, 30]
    assert numbers == [18, 20, 23, 24, 25, 26, 29, 30, 31, 32]
    assert shirts['2015-11-22'][40456] == 21 and shirts['2016-02-20'][40456] == 17
    assert starts[35934] == 12 and starts[195782] == 1 and sum(starts.values()) == 374
    assert all(day >= {35934: '2015-09-29', 195782: '2016-02-01'}.get(pid, '')
               for day in seen for pid in shirts[day])
    assert ('2015-11-08', 36) in parent
    for pid, number, first in [(35934, 35, '2015-10-17'), (195782, 19, '2016-02-07')]:
        sheets = {day: team[pid] for day, team in shirts.items() if pid in team}
        assert min(sheets) == first and set(sheets.values()) == {number}
    print('Platte wore 36 at Schalke and 19 on Darmstadt sheets. Rajković wore 35.')
    opening = ids - {35934, 195782}
    assert len(opening) == 23 and sum(starts[pid] for pid in opening) == 361
    module = (Path(__file__).resolve().parents[2] / 'src/data/clubManagerDarmstadt2015.ts').read_text()
    data = ast.literal_eval(module.split('export const darmstadtRows15: readonly Row[] = ', 1)[1].split(';', 1)[0])
    if candidates:
        assert data == json.loads(candidates.read_text())
    quotes = defaultdict(list)
    for row in rows(folder, 'player_valuations'):
        pid = int(row['player_id'])
        if pid in opening and row['date'] <= CUTOFF:
            quotes[pid].append((row['date'], int(row['market_value_in_eur'])))
    check_candidates(data, opening, profiles, shirts, roles, quotes)
    for label, fields in [('extra', [35934, 35, 'Slobodan Rajković', 'CB', 'Serbia', 25, '2015-07-01', 1000000, []]),
                          ('parent', [195782, 36, 'Felix Platte', 'ST', 'Germany', 18, '2015-07-01', 300000, []])]:
        raw = module.split('const ' + label + ': Row = ', 1)[1].split(';', 1)[0]
        for var, attr in re.findall(r'(\w+15)\.(\w+)', raw):
            source = module.split('export const ' + var + ' = {', 1)[1].split('}', 1)[0]
            val = re.search(r'\b' + attr + r": ('[^']+'|\d+)", source)[1]
            raw = raw.replace(var + '.' + attr, val)
        assert ast.literal_eval(raw) == fields
    print('Darmstadt: all 374 starts match over 34 fixtures. 23 opening players account for 361.')
    print('Six reserve entries for Załuska absent on the DFB sheets. Ten shirt number conflicts for Sirigu.')
    print('Keep his first recorded number, 21. The sources agree on 17 for 20 February only.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('bundesliga', type=Path)
    parser.add_argument('dfb', type=Path)
    parser.add_argument('--candidates', type=Path)
    args = parser.parse_args()
    compare(args.csv, args.dfb, dated_records(args.csv, args.bundesliga, args.dfb), args.candidates)
