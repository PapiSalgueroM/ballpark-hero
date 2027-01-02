"""Offline Genoa trial. Read player-scores v679, ewenme serie-a.csv, the
parent audit's 2015/16 cache, BDFutbol es/{j,p} profiles and match pages
(j<ID>.html.gz, p<ID>.html.gz), and the article cache below. No save edits.
"""
import argparse
import csv
from datetime import datetime
from html import unescape
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneParents import PLAYERS, season
from clubManagerFrosinoneSources import trial_squad
from clubManagerRacing2005 import plain, read_gzip
from clubManagerRoma2015 import loan_offers

# Exclude disputed dates of birth rather than joining by shirt alone.
PEOPLE = {
    **{key: pid for key, pid in PLAYERS['Genoa'].items() if key != 82209},
    18147: 55854, 19975: 111961, 27091: 340260, 27120: 340445, 27130: 337514,
    27132: 294576, 27149: 197745, 27170: 339892, 83039: 50303, 96739: 21748,
    96950: 22210, 97587: 75127, 97699: 110923, 97818: 114340, 98003: 88685,
}
ARTICLES = {
    'lega2280': 'https://web.archive.org/web/20150927232401/http://www.legaseriea.it/it/serie-a-tim/match-report/2015-16/UNICO/UNI/5/LAZGEN',
    'iago2280': 'https://web.archive.org/web/20150703225326/http://www.asroma.it/it/notizie/operazioni_di_mercato_iago_falque/',
    'pay2280': 'https://web.archive.org/web/20160301135232/http://www.asroma.com/it/notizie/2016/02/l-as-roma-riscatta-perotti-e-zukanovic-a-titolo-definitivo',
    'settle2': 'https://www.fccrotone.it/news/benvenuto-aleandro-rosi/',
    'sev2283': 'http://www.sevillafc.es/es/actualidad/noticias/diogo-regresa-para-la-segunda-vuelta',
    'chibsah2280': 'https://www.alfredopedulla.com/ufficiale-benevento-colpo-chibsah-dal-sassuolo/',
}


def article(folder, key, terms):
    raw = read_gzip(folder / (key + '.gz'))
    text = ' '.join(unescape(plain(re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.S))).split())
    for term in terms:
        assert term in text, (key, term)
    return raw


def verify_sheets(args, cards):
    # Keep the original 38 sheets. The two unused youth rows are located by
    # shirt for the bench comparison only. Neither goes into the roster.
    aliases = {**PEOPLE, 82209: 340258, 27119: 363803}
    differences = {}
    fixtures = set()
    for row in re.findall('<tr[^>]+>(.*?)</tr>', read_gzip(args.cache / 'tita2015-16.html.gz'), re.S):
        if '>Genoa<' not in row or 'p.php?id=' not in row:
            continue
        title = plain(row)
        day = datetime.strptime(title[:10], '%d/%m/%Y').date().isoformat()
        match = re.search(r'p\.php\?id=(\d+)', row)[1]
        raw = read_gzip(args.profiles / f'p{match}.html.gz')
        assert day not in fixtures and title[:10] + ' | BDFutbol' in raw
        fixtures.add(day)
        away = not title[11:].startswith('Genoa ')
        top, bottom = raw.split('<h2>Suplentes</h2>')
        data = {}
        for role, section in [('S', top), ('B', bottom.split('<h2>Entrenadores</h2>')[0])]:
            sides = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', section, re.S) if 'href="../j/j' in t]
            assert len(sides) == 2
            for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', sides[int(away)], re.S):
                link = re.search(r'href="../j/j(\d+)\.html"', tr)
                if not link:
                    continue
                pid = aliases[int(link[1])]
                assert pid not in data
                status = 'U' if role == 'B' and 'title="Entra"' in tr else role
                data[pid] = status, int(plain(tr.split('</td>')[0]))
        card = cards[day]
        if card != data:
            differences[day] = {p: (card.get(p), data.get(p)) for p in data.keys() | card.keys() if card.get(p) != data.get(p)}
    assert fixtures == set(cards) and len(fixtures) == 38
    assert differences.pop('2015-08-23') == {74943: (('S', 33), ('S', 27)), 340256: (('B', 35), ('B', 36))}
    assert differences.pop('2015-09-23') == {172181: (('B', 11), ('U', 11))}
    # Independently confirm the missed appearance. His caution is a different event.
    raw = article(args.articles, 'lega2280', ['23/09/2015', 'Lazio', 'Genoa'])
    bench = raw.split('<h3>Panchina Genoa</h3>')[1].split('</table>')[0]
    diogo, = (r for r in re.findall(r'<tr\b[^>]*>(.*?)</tr>', bench, re.S) if 'Diogo Figueiras' in r)
    assert 'title="Entra"' in diogo and "13' (2T)" in diogo and "33' (2T)" in diogo
    assert all(src[0] == 'B' and other is None for diff in differences.values() for src, other in diff.values())
    assert {day: sorted(diff) for day, diff in differences.items()} == {
        '2016-01-05': [62415, 88685], '2016-01-17': [70411, 85240, 88685],
        '2016-01-31': [62415, 88685], '2016-02-06': [50303, 114340, 197745],
        '2016-03-13': [50303, 88685, 340260], '2016-03-20': [50303],
        '2016-04-24': [62415, 88685, 312773], '2016-05-02': [50303, 114340, 312773],
    }
    print('38 Genoa sheets, 418 starts, 20 unmatched unused bench rows. Figueiras came on at 58 minutes.')


def transfers(args, sheets):
    with args.transfers.open(encoding='utf-8-sig') as stream:
        deals = {(r['year'], r['transfer_period'], r['club_name'], r['player_name'], r['transfer_movement'],
                  r['club_involved_name'], r['fee']) for r in csv.DictReader(stream)}
    for period, player, other, club, fee in [
        ('Summer', 'Iago Falque', 'AS Roma', 'AS Roma', 'Loan fee:€1.00m'),
        ('Winter', 'Iago Falque', 'AS Roma', 'AS Roma', '€7.00m'),
        ('Winter', 'Diego Perotti', 'AS Roma', 'AS Roma', 'Loan fee:€1.00m'),
        ('Summer', 'Aleandro Rosi', 'Frosinone', 'Frosinone Calcio', 'loan transfer'),
    ]:
        assert ('2015', period, 'Genoa CFC', player, 'out', other, fee) in deals
        assert ('2015', period, club, player, 'in', 'Genoa', fee) in deals
    assert ('2015', 'Winter', 'AS Roma', 'Iago Falque', 'out', 'Genoa', 'End of loanJan 3, 2016') in deals
    article(args.articles, 'iago2280', ['1 luglio 2015', 'Genoa CFC', '30 giugno 2016', 'Iago Falque Silva',
            '1 milione di euro', 'cessione definitiva alla prima presenza', 'gare ufficiali', '7 milioni di euro',
            'premio di rendimento', '30 giugno 2020'])
    assert min(day for (code, day), sheet in sheets.items() if code == '12' and 59340 in sheet and sheet[59340][0] != 'B') == '2015-08-22'
    assert max(day for (code, day), sheet in sheets.items() if code == '252' and 54984 in sheet) == '2016-01-31'
    loans = loan_offers(args.articles, args.transfers)
    assert loans[-1] == [54984, '2016-02-01', '2017-06-30', 1000000, 9000000, 'conditional']
    article(args.articles, 'pay2280', ['ufficialmente riscattato Diego Perotti ed Ervin Zukanovic',
            'condizioni contrattuali previste', 'giugno 2019', 'Stesso termine contrattuale'])
    article(args.articles, 'settle2', ['Agosto 2016', 'Aleandro Rosi', 'Genoa, team da cui proviene con la formula del prestito secco'])
    article(args.articles, 'chibsah2280', ['15/07/2016', 'Benevento', 'dal Sassuolo di Yussif Raman Chibsah', 'formula del prestito'])
    assert ('2016', 'Summer', 'Genoa CFC', 'Aleandro Rosi', 'out', 'Crotone', 'loan transfer') in deals
    assert ('2016', 'Summer', 'FC Crotone', 'Aleandro Rosi', 'in', 'Genoa', 'loan transfer') in deals
    assert ('2016', 'Summer', 'US Sassuolo', 'Raman Chibsah', 'out', 'Benevento', 'loan transfer') in deals
    assert ('2015', 'Winter', 'Genoa CFC', 'Diogo Figueiras', 'out', 'Sevilla FC', 'End of loanJan 16, 2016') in deals
    assert ('2015', 'Winter', 'Genoa CFC', 'Tino Costa', 'out', 'Spartak Moscow', 'End of loanJan 20, 2016') in deals
    article(args.articles, 'lookup9', [
        '4 January 2016 Bruno Gomes Internacional Genoa', '4 January 2016 Suso Milan Genoa',
        '4 January 2016 Luca Rigoni Palermo Genoa', '8 January 2016 Samir Ujkani Genoa Latina',
        '22 January 2016 Alessio Cerci Atlético Madrid Genoa', '24 January 2016 Serge Gakpé Genoa Atalanta',
        '27 January 2016 Issa Cissokho Genoa Bari', '30 January 2016 Diogo Figueiras Genoa Sevilla',
        '1 February 2016 Riccardo Fiamozzi Pescara Genoa', '1 February 2016 Gabriel Silva Udinese Genoa',
        '1 February 2016 Tim Matavž FC Augsburg Genoa', '1 February 2016 Diego Perotti Genoa Roma'])
    # This is the return announcement, not necessarily the legal end of the loan.
    sevilla = article(args.articles, 'sev2283', ['DIOGO REGRESA PARA LA SEGUNDA VUELTA'])
    assert '"datePublished":"2016-01-30 11:34:30 +0000 UTC"' in sevilla
    print('Falque obligation from first appearance. Perotti and Zukanovic permanent by 1 March. Rosi and Chibsah parent clubs confirmed.')


def audit(args):
    sheets = season(args.records)
    cards = {day: card for (club, day), card in sheets.items() if club == '252'}
    assert set().union(*cards.values()) == set(PEOPLE.values()) | {340258, 363803}
    roster = read_gzip(args.cache / 't2015-163035.html.gz')
    assert set(map(int, re.findall(r"href='../j/j(\d+)\.html'", roster))) == set(PEOPLE) | {82209, 27119, 82164}
    verify_sheets(args, cards)
    transfers(args, sheets)
    profiles = {int(r['player_id']): r for r in rows(args.records, 'players')
                if int(r['player_id']) in set(PEOPLE.values()) | {340258, 363803}}
    for pid, key, dob, other in [(340258, 82209, '1997-03-08', '08/09/1997'), (363803, 27119, '1996-05-01', '01/05/1995')]:
        assert profiles[pid]['date_of_birth'][:10] == dob
        assert other in read_gzip(args.profiles / f'j{key}.html.gz')
        assert all(sheet[pid][0] == 'B' for sheet in cards.values() if pid in sheet)
    shirts, totals, issues = {}, {}, {}
    for key, pid in PEOPLE.items():
        raw = read_gzip(args.profiles / f'j{key}.html.gz')
        assert '/'.join(profiles[pid]['date_of_birth'][:10].split('-')[::-1]) in raw
        seasons = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":3035,', raw)]
        entry, = (r for r in seasons if r.get('temp') == '2015-16' and r.get('categ') == '1ita')
        games = [card[pid] for card in cards.values() if pid in card]
        played = sum(role != 'B' for role, _ in games) + int(pid == 172181)
        totals[key] = played, sum(role == 'S' for role, _ in games)
        assert totals[key] == (entry['pj'], entry['pt'])
        shirts[key] = entry['d']
        if {n for _, n in games} != {entry['d']}:
            issues[pid] = sorted({n for _, n in games}), entry['d']
    assert issues == {340256: ([35], 36), 74943: ([33], 27)}
    # Cerci took 11 by 24 January, even if the loan ended on the later date.
    assert cards['2016-01-24'][21748][1] == 11 and cards['2015-12-20'][172181][1] == 11
    assert 312773 not in cards['2016-01-05']
    assert all(card[312773][0] == 'B' for card in cards.values() if 312773 in card)
    assert cards['2016-01-05'][88685] == ('B', 32)
    print('Shirts', issues)
    early = set().union(*(cards[day] for day in sorted(cards)[:3]))
    assert early == set(PLAYERS['Genoa'].values())
    # Exclude Kucka, the disputed youth shirts, an unpriced youth and
    # a one-game unused call-up. Restore injured players only on first sheet.
    opening = early - {74943, 340258, 340256, 370704, 320426}
    arrivals = {110923: '2015-10-04', 75127: '2015-10-18', 55854: '2015-10-28', 88685: '2016-01-05',
                111961: '2016-01-04', 22210: '2016-01-04', 294576: '2016-01-04', 21748: '2016-01-22',
                197745: '2016-02-01', 114340: '2016-02-01', 50303: '2016-02-01'}
    exits = {42744: '2016-01-08', 77003: '2016-01-20', 36293: '2016-01-24', 183494: '2016-01-27', 54984: '2016-02-01'}
    for pid, day in arrivals.items():
        assert day <= min(d for d, sheet in cards.items() if pid in sheet)
    for pid, day in exits.items():
        assert day > max(d for d, sheet in cards.items() if pid in sheet)
    eligible = opening | set(arrivals)
    assert len(opening) == 24 and len(eligible) == 35
    assert all(profiles[pid]['country_of_citizenship'] for pid in eligible)
    print('Eligible', len(opening), len(eligible))
    trial = trial_squad(args.records, eligible, cards, profiles, PEOPLE, shirts, totals, '252')
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(dict(trial=trial, arrivals=arrivals, exits=exits), stream, ensure_ascii=False)
        stream.write('\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'transfers', 'cache', 'profiles', 'articles', 'trial'):
        parser.add_argument(arg, type=Path)
    audit(parser.parse_args())
