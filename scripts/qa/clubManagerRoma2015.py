"""Compare Roma's match sheets with the season register and three loan notices.

Use v679, serie-a.csv, the cache of BDFutbol match reports used for the
Sassuolo parent audit, Roma profiles (j<id>.html.gz), then cached article
HTML (see below) and a fresh JSON path. All results are offline trials.
"""
import argparse
import csv
from html import unescape
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneParents import PLAYERS as EARLY, season
from clubManagerFrosinoneSources import trial_squad
from clubManagerRacing2005 import plain, read_gzip

# Both the season register and the team sheets have 44 people. Only
# these 43 can be joined. Cole and De Santis are checked separately.
PEOPLE = {
    4013: 5880, 4015: 5486, 6301: 54984, 14001: 59340, 27021: 333227, 27022: 355104,
    27073: 238947, 27077: 296783, 27078: 47893, 27088: 21517, 27089: 315568, 27094: 337715,
    27095: 337705, 27104: 321065, 27106: 340444, 27107: 315850, 27134: 297645, 82006: 104752,
    82008: 170838, 82060: 181778, 82103: 44059, 82232: 126664, 90932: 68864, 90970: 81455,
    91005: 148455, 92774: 28396, 93402: 86202, 95476: 44058, 95537: 33481, 95712: 18301,
    95920: 5958, 96577: 5947, 97034: 4310, 97402: 94529, 97525: 69374, 97528: 41982,
    97710: 130365, 97721: 92141, 97737: 44162, 97880: 54929, 97957: 24977, 98134: 166237,
    98162: 205054,
}

ARTICLES = {
    'asroma5': 'https://web.archive.org/web/20160129065951/http://www.asroma.com/en/news/2016/1/as-roma-complete-stephan-el-shaarawy-signing',
    'asroma6': 'https://web.archive.org/web/20160131234011/http://www.asroma.com/en/news/2016/1/as-roma-complete-ervin-zukanovic-signing',
    'asroma7': 'https://web.archive.org/web/20160204211625/http://www.asroma.com/it/notizie/2016/02/l-as-roma-perfeziona-l-ingaggio-di-diego-perotti',
    'lookup9': 'https://en.wikipedia.org/wiki/List_of_Italian_football_transfers_winter_2015%E2%80%9316',
}


def loan_offers(cache, transfers):
    checks = {
        'asroma5': ('26 Jan 2016', 'Stephan El Shaarawy from AC Milan', '30 June 2016', '€1.4million', '€13million'),
        'asroma6': ('29 Jan 2016', 'Ervin Zukanovic', 'Sampdoria', '30 June 2016', '€1.2m', '€2.8m', 'certain conditions'),
        'asroma7': ('01 Feb 2016', 'Diego Perotti', 'Genoa CFC', '30 giugno 2017', '1 milione di euro',
                    'condizionato', '9 milioni di euro'),
        'lookup9': ('1 January 2016 Juan Iturbe Roma Bournemouth Loan', '27 January 2016 Gervinho Roma Hebei',
                    '19 January 2016 Ashley Cole Roma Unattached Released'),
    }
    for name in ARTICLES:
        raw = read_gzip(cache / (name + '.gz'))
        text = ' '.join(unescape(plain(re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.S))).split())
        for term in checks[name]:
            assert term in text, (name, term)
    with transfers.open(encoding='utf-8-sig') as stream:
        trades = {(row['transfer_period'], row['player_name'], row['transfer_movement'], row['club_involved_name'], row['fee'])
                  for row in csv.DictReader(stream) if row['club_name'] == 'AS Roma' and row['year'] == '2015'}
    assert {
        ('Summer', 'Mohamed Salah', 'in', 'Chelsea', 'Loan fee:€5.00m'),
        ('Summer', 'Leandro Paredes', 'out', 'Empoli', 'loan transfer'),
        ('Summer', 'Víctor Ibarbo', 'out', 'Watford', 'Loan fee:€2.00m'),
        ('Summer', 'Adem Ljajic', 'out', 'Inter', 'Loan fee:€1.75m'),
        ('Winter', 'Juan Iturbe', 'out', 'Bournemouth', 'Loan fee:€1.20m'),
        ('Winter', 'Gervinho', 'out', 'HB CFFC', '€18.00m'),
        ('Winter', 'Ashley Cole', 'out', 'Los Angeles', 'free transfer'),
        ('Winter', 'Stephan El Shaarawy', 'in', 'AC Milan', 'Loan fee:€1.40m'),
        ('Winter', 'Ervin Zukanovic', 'in', 'Sampdoria', 'Loan fee:€1.20m'),
        ('Winter', 'Diego Perotti', 'in', 'Genoa', 'Loan fee:€1.00m'),
    } <= trades
    # Announced options, never presumed exercised. Only the three loan
    # charges below belong to this transaction comparison.
    return [
        [94529, '2016-01-26', '2016-06-30', 1400000, 13000000, 'option'],
        [44059, '2016-01-29', '2016-06-30', 1200000, 2800000, 'conditional'],
        [54984, '2016-02-01', '2017-06-30', 1000000, 9000000, 'conditional'],
    ]


def audit(args):
    loans = loan_offers(args.articles, args.transfers)
    cards = {day: card for (club, day), card in season(args.records).items() if club == '12'}
    assert len(cards) == 38 and len(PEOPLE) == 43
    assert set().union(*cards.values()) == set(PEOPLE.values()) | {340435}
    assert {day: card[340435] for day, card in cards.items() if 340435 in card} == {'2016-02-02': ('B', 55)}
    raw = read_gzip(args.cache / 't2015-163009.html.gz')
    assert set(map(int, re.findall(r"href='../j/j(\d+)\.html'", raw))) == set(PEOPLE) | {93939}
    assert 'Ashley Donovan Cole' in plain(raw)
    assert EARLY['Roma'].items() <= PEOPLE.items()
    early = set().union(*(cards[day] for day in sorted(cards)[:3]))
    assert early == set(EARLY['Roma'].values())
    profiles = {int(row['player_id']): row for row in rows(args.records, 'players')
                if int(row['player_id']) in set(PEOPLE.values()) | {340435}}
    assert profiles[340435]['name'] == 'Eros De Santis'
    shirts, totals, issues = {}, {}, {}
    for key, pid in PEOPLE.items():
        raw = read_gzip(args.profiles / f'j{key}.html.gz')
        assert '/'.join(profiles[pid]['date_of_birth'][:10].split('-')[::-1]) in raw
        all_years = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":3009,', raw)]
        entry, = (r for r in all_years if r.get('temp') == '2015-16' and r.get('categ') == '1ita')
        games = [card[pid] for card in cards.values() if pid in card]
        totals[key] = sum(role != 'B' for role, _ in games), sum(role == 'S' for role, _ in games)
        assert totals[key] == (entry['pj'], entry['pt'])
        numbers = {shirt for _, shirt in games if shirt is not None}
        if numbers != {entry['d']}:
            issues[pid] = sorted(numbers), entry['d']
        shirts[key] = entry['d']
    print('Shirt conflicts', issues, flush=True)
    # Both discrepancies are also checked on the opening sheets in the parent audit.
    assert issues == {238947: ([95], 41), 69374: ([22], 8)}
    # Keep conflicting and late youth listings out of the trial. Reinstate
    # Strootman and Sadiq only from their first recorded league sheets.
    depart = {166237, 69374, 92141}
    opening = early - depart - {238947, 333227}
    assert len(opening) == 26
    delayed = {337715: '2015-10-04', 68864: '2016-02-21'}
    for pid, day in delayed.items():
        assert day == min(day for day, sheet in cards.items() if pid in sheet)
    for pid, day, *_ in loans:
        assert day < min(day for day, sheet in cards.items() if pid in sheet)
    for pid in depart:
        assert max(day for day, sheet in cards.items() if pid in sheet) < '2015-09-01'
    available = opening | set(delayed) | {row[0] for row in loans}
    # Preserve this existing player's national team. Do not derive it from birthplace.
    assert {pid for pid in available if not profiles[pid]['country_of_citizenship']} == {41982}
    assert profiles[41982]['name'] == 'Radja Nainggolan'
    assert profiles[41982]['date_of_birth'][:10] == '1988-05-04'
    nationalities = Path(__file__).resolve().parents[2] / 'src/data/nationalities/era2015.ts'
    assert "'Radja Nainggolan': 'Belgium'" in nationalities.read_text()
    trial = trial_squad(args.records, available, cards, profiles, PEOPLE, shirts, totals, '12', {41982: 'Belgium'})
    print('Roma', len(cards), 'sheets and', len(PEOPLE), 'shared identities.')
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(dict(trial=trial, loans=loans, delayed=delayed), stream, ensure_ascii=False)
        stream.write('\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'transfers', 'cache', 'profiles', 'articles', 'trial'):
        parser.add_argument(arg, type=Path)
    audit(parser.parse_args())
