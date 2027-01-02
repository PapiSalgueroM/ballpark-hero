"""Check both ends of seven registrations before testing a new September roster.

Use player-scores v679, ewenme/transfers serie-a.csv, the BDFutbol cache
from clubManagerBologna2015.py and the cached sources listed in docs/SOCCER-ACCEPTANCE.md.
Write only an offline trial. JSON includes both old registrations and owners.
"""
import argparse
from collections import defaultdict
import csv
from html import unescape
import json
from pathlib import Path
import re

from clubManagerBologna2015 import PLAYERS
from clubManagerRacing2005 import plain, read_gzip

# player-scores ID, previous playable side, September owner, playing club,
# reported end, contractual route and ordered (club ID, BDFutbol ID, shirt) records.
MOVES = {
    167895: ('Sampdoria', 'Sampdoria', 'Bologna', '2016-06-30', 'obligation',
             [(1038, 3036, 22), (1025, 3010, 22)]),
    144779: ('Sassuolo', 'Inter Milan', 'Bologna', '2017-06-30', 'obligation',
             [(6574, 3040, 19), (46, 3008, 19), (1025, 3010, 8)]),
    84835: ('Sunderland', 'Sunderland', 'Bologna', '2016-06-30', 'loan',
            [(289, 2015, 23), (1025, 3010, 17)]),
    44059: ('Chievo Verona', 'Sampdoria', 'Sampdoria', None, 'sale',
            [(862, 3022, 87), (1038, 3036, 87), (12, 3009, 87)]),
    34283: ('Hellas Verona', 'Hellas Verona', 'Sampdoria', '2016-06-30', 'option',
            [(276, 3002, 20), (1038, 3036, 18)]),
    241527: ('Inter Milan', 'Sampdoria', 'Sampdoria', None, 'return',
             [(46, 3008, 97), (1038, 3036, 11)]),
    16120: ('Palermo', 'Sampdoria', 'Sampdoria', None, 'free',
            [(458, 3030, 8), (1038, 3036, 8)]),
}


def articles(cache):
    checks = {
        'rizzo': ('30 Giugno 2015', 'Luca Rizzo', 'obbligo di riscatto al Bologna'),
        'taider': ('31 Agosto 2015', 'Internazionale', 'Taider', '30 giugno 2017, con obbligo di riscatto'),
        'lazaros': ('31 agosto 2015', 'Christodoulopoulos', 'diritto d’opzione', 'Hellas Verona'),
        'chievosale': ('16 Luglio 2015', 'Zukanovic', 'titolo definitivo', 'ChievoVerona'),
        'barreto': ('1 Luglio 2015', 'Édgar Barreto', 'Sampdoria'),
        'zukaLoan': ('29 Gennaio 2016', 'Zukanovic passa alla Roma a titolo temporaneo'),
    }
    for name, terms in checks.items():
        raw = read_gzip(cache / (name + '.gz'))
        text = unescape(plain(re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.S)))
        for phrase in terms:
            assert phrase in text, (name, phrase)


def transactions(path, names):
    with path.open(encoding='utf-8-sig') as stream:
        records = {(int(r['year']), r['transfer_period'], r['player_name'], r['club_name'],
                    r['transfer_movement'], r['club_involved_name'], r['fee']) for r in csv.DictReader(stream)}
    sam, bol = 'UC Sampdoria', 'Bologna FC 1909'
    loan, back = 'loan transfer', 'End of loanJun 30, '
    for pid, team, other, fee in [
        (167895, bol, 'Sampdoria', loan), (144779, bol, 'Inter', loan),
        (84835, bol, 'Sunderland', 'Loan fee:€250Th.'), (44059, sam, 'Chievo Verona', '€3.28m'),
        (34283, sam, 'Hellas Verona', loan), (16120, sam, 'US Palermo', 'free transfer'),
    ]:
        assert (2015, 'Summer', names[pid], team, 'in', other, fee) in records, pid
    for pid, team, other, year in [
        (144779, 'US Sassuolo', 'Inter', 2015), (241527, 'Inter Milan', 'Sampdoria', 2015),
        (167895, bol, 'Sampdoria', 2016), (84835, bol, 'Sunderland', 2016),
        (34283, sam, 'Hellas Verona', 2016), (144779, bol, 'Inter', 2017),
    ]:
        assert (year, 'Summer', names[pid], team, 'out', other, back + str(year)) in records, pid
    assert {
        (2014, 'Winter', names[241527], sam, 'in', 'Inter', '€4.50m'),
        (2014, 'Winter', names[241527], sam, 'out', 'Inter', loan),
        (2015, 'Winter', names[241527], sam, 'out', 'Virtus Lanciano', loan),
        (2015, 'Winter', names[44059], sam, 'out', 'AS Roma', 'Loan fee:€1.20m'),
        (2016, 'Summer', names[44059], 'AS Roma', 'in', 'Sampdoria', '€2.80m'),
        (2016, 'Summer', names[167895], bol, 'in', 'Sampdoria', '€6.00m'),
        (2017, 'Summer', names[144779], bol, 'in', 'Inter', '€4.00m'),
    } <= records


def rows(folder, file, players=MOVES):
    pattern = re.compile('"(' + '|'.join(map(str, players)) + ')"')
    with (folder / (file + '.csv')).open(encoding='utf-8-sig') as stream:
        header = next(csv.reader([next(stream)]))
        for row in csv.DictReader(filter(pattern.search, stream), fieldnames=header):
            if row['player_id'].isdigit() and int(row['player_id']) in players:
                yield int(row['player_id']), row


def winter_loans(args):
    # The two Sassuolo pages now redirect. Keep the independently cited
    # Cesena and Sassuolo announcements separate from directly read articles.
    fragments = {
        'lookup9': ('22 January 2016 Leonardo Fontanesi Sassuolo Cesena Loan',
                    '1 February 2016 Lorenzo Ariaudo Sassuolo Empoli Loan'),
        'fontanesi': ('On 22 January 2016, Fontanesi was signed by A.C. Cesena on a temporary deal.',
                      'Leonardo Fontanesi al Cesena'),
        'articleE1': ('1 Febbraio 2016', 'in prestito dal Sassuolo', 'Ariaudo', 'partente Barba'),
        'articleE2': ('2 Febbraio 2016', 'Lorenzo Ariaudo', 'arrivato ieri', '37'),
        'barba': ('1 Febbraio 2016', 'Federico Barba lascia Empoli', 'allo Stoccarda in prestito',
                  'obbligo di riscatto (dopo dieci presenze)'),
    }
    for label, terms in fragments.items():
        raw = read_gzip(args.articles / (label + '.gz'))
        text = ' '.join(unescape(plain(re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.S))).split())
        for term in terms:
            assert term in text, (label, term)
    with args.transfers.open(encoding='utf-8-sig') as stream:
        winter = {(r['player_name'], r['club_name'], r['club_involved_name'], r['fee'])
                  for r in csv.DictReader(stream) if r['year'] == '2015' and r['transfer_period'] == 'Winter'
                  and r['transfer_movement'] == 'out'}
    assert {
        ('Leonardo Fontanesi', 'US Sassuolo', 'Cesena', 'loan transfer'),
        ('Lorenzo Ariaudo', 'US Sassuolo', 'Empoli', 'loan transfer'),
        ('Federico Barba', 'Empoli FC', 'VfB Stuttgart', 'Loan fee:€1.00m'),
    } <= winter
    ids = (287638, 84921, 165873)
    transfers = {(r['transfer_date'], r['from_club_id'], r['to_club_id'], r['transfer_fee'])
                 for pid, r in rows(args.records, 'transfers', ids)
                 if pid == 165873 and '2016-01-01' <= r['transfer_date'] <= '2016-06-30'}
    assert transfers == {('2016-02-01', '749', '79', '0.000'), ('2016-06-30', '79', '749', '0.000')}
    sheets = defaultdict(list)
    for pid, r in rows(args.records, 'game_lineups', ids):
        if '2016-01-01' <= r['date'] <= '2016-05-31':
            sheets[pid, int(r['club_id']), int(r['number'])].append(r['date'])
    assert {key: len(days) for key, days in sheets.items()} == {
        (287638, 6574, 21): 4, (84921, 6574, 20): 5, (84921, 749, 37): 14,
        (165873, 749, 19): 4, (165873, 79, 24): 5,
    }
    assert max(sheets[287638, 6574, 21]) == '2016-01-20'
    assert max(sheets[84921, 6574, 20]) == '2016-01-24' and min(sheets[84921, 749, 37]) == '2016-02-07'
    assert max(sheets[165873, 749, 19]) < '2016-02-01' < min(sheets[165873, 79, 24])
    appearances = [(pid, int(r['player_club_id']), r['date']) for pid, r in rows(args.records, 'appearances', ids)
                   if '2016-02-01' <= r['date'] <= '2016-05-31']
    assert all(day in sheets[pid, club, 24 if club == 79 else 37] for pid, club, day in appearances)
    assert sorted((pid, club) for pid, club, _ in appearances) == [(84921, 749)] * 5 + [(165873, 79)] * 2
    print('32 defender listings. Ariaudo 5 Empoli appearances. Barba 2 Stuttgart appearances and June return.')
    return [
        dict(id='287638', club='Cesena', owner='Sassuolo', day='2016-01-22', evidence='secondary'),
        dict(id='84921', club='Empoli', owner='Sassuolo', day='2016-02-01', shirt=37),
        dict(id='165873', club='Stuttgart', owner='Empoli', day='2016-02-01', shirt=24, apps=2, threshold=10),
    ]


def audit(args):
    teams = json.loads(args.squads.read_text())
    names = {pid: name for roster in teams.values() for pid, _, name, *_ in roster if pid in MOVES}
    assert names.keys() == MOVES.keys()
    articles(args.articles)
    transactions(args.transfers, names)
    chain = {(pid, r['transfer_date'], int(r['from_club_id']), int(r['to_club_id']), r['transfer_fee'])
             for pid, r in rows(args.records, 'transfers') if '2015-01-01' <= r['transfer_date'] <= '2016-07-01'}
    assert {
        (241527, '2015-02-01', 46, 1038, '4600000.000'), (241527, '2015-02-02', 1038, 46, '0.000'),
        (241527, '2015-06-30', 46, 1038, '0.000'), (241527, '2016-01-21', 1038, 4718, '0.000'),
        (44059, '2015-07-16', 862, 1038, '3280000.000'), (44059, '2016-01-29', 1038, 12, '0.000'),
        (44059, '2016-07-01', 1038, 12, '2800000.000'), (34283, '2015-08-31', 276, 1038, '0.000'),
    } <= chain
    apps, cards = {}, defaultdict(dict)
    for pid, row in rows(args.records, 'appearances'):
        if '2015-01-01' <= row['date'] <= '2016-05-31':
            key = pid, row['game_id']
            assert key not in apps
            apps[key] = (int(row['player_club_id']), row['date'], row['competition_id'])
    found = set()
    for pid, row in rows(args.records, 'game_lineups'):
        if not '2015-01-01' <= row['date'] <= '2016-05-31':
            continue
        key, club, day = (pid, row['game_id']), int(row['club_id']), row['date']
        assert row['type'] in ('starting_lineup', 'substitutes') and day not in cards[pid, club]
        start = row['type'] == 'starting_lineup'
        assert not start or key in apps
        if key in apps:
            assert (club, day) == apps[key][:2]
            found.add(key)
        cards[pid, club][day] = (int(row['number']), start, apps.get(key, (None, None, None))[2])
    assert found == apps.keys()
    assert set(cards) == {(pid, club) for pid, (*_, stops) in MOVES.items() for club, _, _ in stops}
    result = []
    for pid, (previous, owner, team, end, kind, stops) in MOVES.items():
        profile, = (key for key, value in PLAYERS[team].items() if value == pid)
        raw = read_gzip(args.profiles / f'j{profile}.html.gz')
        seasons = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":', raw)]
        last, history = '', []
        for index, (club, bdf, number) in enumerate(stops):
            days = cards[pid, club]
            assert min(days) > last and {n for n, *_ in days.values()} == {number}
            last = max(days)
            season = '2014-15' if not index else '2015-16'
            entry, = (s for s in seasons if s['codieq'] == bdf and s['temp'] == season
                      and s.get('categ') in ('1ita', '1eng'))
            assert entry['d'] == number
            starts = [start for _, start, league in days.values() if league in ('IT1', 'GB1')]
            if index:
                assert (len(starts), sum(starts)) == (entry['pj'], entry['pt'])
            else:
                # This export starts in January. Never equate half a year with the full 2014-15.
                assert 0 < len(starts) <= entry['pj'] and sum(starts) <= entry['pt']
                assert not any(league and d >= '2015-07-01' for d, (_, _, league) in days.items())
            history.append(dict(club=club, shirt=number, sheets=len(days), first=min(days), last=last,
                                leagueApps=len(starts), starts=sum(starts)))
        print(pid, names[pid], previous, 'to', team, 'owner', owner, kind, end, sum(r['sheets'] for r in history))
        result.append(dict(id=str(pid), name=names[pid], previous=previous, owner=owner, club=team,
                           end=end, kind=kind, history=history))
    winter = winter_loans(args)
    # Preserve three disagreements, never average or silently turn one into a free move.
    conflicts = {'241527': {'interSaleEUR': [4500000, 4600000]}, '44059': {'romaLoanEUR': [0, 1200000]}}
    conflicts['165873'] = {'stuttgartLoanEUR': [0, 1000000]}
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(dict(moves=result, disputed=conflicts, winter=winter), stream, ensure_ascii=False, indent=2)
        stream.write('\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'transfers', 'profiles', 'articles', 'squads', 'trial'):
        parser.add_argument(arg, type=Path)
    audit(parser.parse_args())
