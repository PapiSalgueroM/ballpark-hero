"""2015/16 parent-club trial. Supply player-scores v679, ewenme/transfers
premier-league.csv and serie-a.csv, the BDFutbol directory (es/t/t2015-162015
and es/j/j<ID> as .html.gz), article cache below and a fresh JSON path.
"""
import argparse
import csv
import json
from pathlib import Path
import re

from clubManagerBackLines2020 import rows
from clubManagerFrosinoneSources import trial_squad
from clubManagerGenoa2015 import article
from clubManagerRacing2005 import plain, read_gzip

PEOPLE = {
    4125: 39010, 25032: 108878, 25033: 38497, 25058: 307781, 82035: 60573, 82361: 103565,
    82439: 36500, 82623: 57420, 84054: 257968, 84121: 44855, 84126: 248045, 84138: 255916,
    84141: 218140, 90791: 47659, 90806: 130164, 91058: 40612, 91636: 258653, 93255: 49734,
    93945: 3405, 94108: 3875, 94217: 3540, 94641: 29152, 94773: 31579, 94800: 37363,
    94816: 31720, 95033: 27114, 95116: 57079, 95259: 33781, 95298: 35099, 95339: 96754,
    95385: 52119, 95590: 102427, 95599: 36866, 95777: 218144, 97599: 84835,
}
NOTICES = {
    'sf2281': 'https://web.archive.org/web/20150905090519/http://www.safc.com/news/team-news/2015/august/giaccherini-joins-bologna',
    'np2281': 'https://web.archive.org/web/20160725001955/http://www.sscnapoli.it/static/news/Il-Napoli-ufficializza-l-acquisto-di-Giaccherini-L-emozione-di-Emanuele-Felicissimo-di-indossare-questa-maglia-9012.aspx',
    'gc2281': 'https://web.archive.org/web/20170831215706/http://www.gcz.ch/news/news/artikel/pavlovic-wechselt-nach-genua/',
    'uc2281': 'https://web.archive.org/web/20160724061603/http://www.sampdoria.it/ultimo-arrivo-pavlovic-un-calciatore-della-sampdoria/',
    'cs2281': 'https://web.archive.org/web/20160214184013/http://www.cesenacalcio.it/it/news/2016/01/22/leonardo-fontanesi-al-cesena-4763.html',
    'bs2280': 'https://web.archive.org/web/20161106081949/http://www.bresciacalcio.it/stagione/news/4855-bubnjic-sbrissa-e-fontanesi-sono-biancazzurri.html',
}


def parents(args):
    article(args.articles, 'sf2281', ['31 August, 2015', 'Emanuele Giaccherini', 'Bologna on a season-long loan deal'])
    article(args.articles, 'np2281', ['16/07/2016', 'dal Sunderland il calciatore Emanuele Giaccherini a titolo definitivo',
                                    'sottoscritto un contratto triennale'])
    article(args.articles, 'gc2281', ['19.07.2016', 'Pavlovic wechselt zu Sampdoria Genua',
            'Sommer 2019 gültigen Vertrag im gegenseitigen Einvernehmen vorzeitig aufgelöst',
            'leihweise für eine Saison', 'Frosinone Calcio'])
    article(args.articles, 'uc2281', ['19 luglio 2016', 'acquisito a titolo definitivo', 'Daniel Pavlovic', '22 aprile 1988'])
    article(args.articles, 'cs2281', ['22 Gen 2016', 'Leonardo Fontanesi', 'prestito con diritto di opzione',
            'contro-opzione a favore dell’U.S. Sassuolo', 'maglia bianconera n. 38'])
    article(args.articles, 'bs2280', ['31 Agosto 2016', 'Leonardo FONTANESI', '20 febbraio 1996',
            'acquisizione a titolo temporaneo con diritto di opzione e contro-opzione', 'U.S. Sassuolo Calcio'])
    trades = set()
    for path in (args.english, args.italian):
        with path.open(encoding='utf-8-sig') as handle:
            trades.update((r['year'], r['club_name'], r['player_name'], r['transfer_movement'], r['club_involved_name'], r['fee'])
                          for r in csv.DictReader(handle) if r['year'] in {'2015', '2016'})
    assert {
        ('2015', 'Frosinone Calcio', 'Daniel Pavlovic', 'in', 'Grasshoppers', 'loan transfer'),
        ('2016', 'UC Sampdoria', 'Daniel Pavlovic', 'in', 'Grasshoppers', 'free transfer'),
        ('2015', 'US Sassuolo', 'Leonardo Fontanesi', 'out', 'Cesena', 'loan transfer'),
        ('2016', 'US Sassuolo', 'Leonardo Fontanesi', 'out', 'Brescia', 'loan transfer'),
        ('2015', 'Sunderland AFC', 'Emanuele Giaccherini', 'out', 'Bologna', 'Loan fee:€250Th.'),
        ('2015', 'Bologna FC 1909', 'Emanuele Giaccherini', 'in', 'Sunderland', 'Loan fee:€250Th.'),
        ('2016', 'Bologna FC 1909', 'Emanuele Giaccherini', 'out', 'Sunderland', 'End of loanJun 30, 2016'),
        ('2016', 'Sunderland AFC', 'Emanuele Giaccherini', 'in', 'Bologna', 'End of loanJun 30, 2016'),
        ('2016', 'Sunderland AFC', 'Emanuele Giaccherini', 'out', 'SSC Napoli', '€1.50m'),
        ('2016', 'SSC Napoli', 'Emanuele Giaccherini', 'in', 'Sunderland', '€1.50m'),
        ('2015', 'Sunderland AFC', 'DeAndre Yedlin', 'in', 'Spurs', 'loan transfer'),
        ('2015', 'Sunderland AFC', 'Fabio Borini', 'in', 'Liverpool', '€10.70m'),
        ('2015', 'Sunderland AFC', 'Santiago Vergini', 'out', 'Getafe', 'loan transfer'),
        ('2015', 'Sunderland AFC', 'Connor Wickham', 'out', 'Crystal Palace', '€10.00m'),
    } <= trades
    print('Six club notices. Three Giaccherini moves reconciled on both sides. Fee for two transfers, none for the return.')


def grouped(folder, file, key):
    with (folder / (file + '.csv')).open(encoding='utf-8-sig') as stream:
        columns = next(csv.reader([next(stream)]))
        for r in csv.DictReader((line for line in stream if '"289"' in line), fieldnames=columns):
            if r[key] == '289' and '2015-08-08' <= r['date'] <= '2016-05-15':
                yield r


def past_roles(args):
    # All four are away starts. Read the correct team before the identity.
    samples = {
        '2015-01-17': ('2486687', 618910, 94773, 11),
        '2015-02-07': ('2486706', 618932, 4125, 14),
        '2015-03-03': ('2486740', 618967, 95116, 8),
        '2015-04-25': ('2486807', 619032, 4125, 14),
    }
    with (args.records / 'game_lineups.csv').open(encoding='utf-8-sig') as stream:
        fields = next(csv.reader([next(stream)]))
        starts = [r for r in csv.DictReader((line for line in stream if '"289"' in line and 'Left Midfield' in line), fieldnames=fields)
                  if r['date'] in samples and r['type'] == 'starting_lineup' and r['club_id'] == '289']
    assert len(starts) == 4 and {r['date'] for r in starts} == set(samples)
    evidence = {}
    for r in starts:
        game, match, key, number = samples[r['date']]
        pid = PEOPLE[key]
        assert (r['game_id'], int(r['player_id']), int(r['number'])) == (game, pid, number)
        raw = read_gzip(args.profiles / f'p{match}.html.gz')
        assert '/'.join(r['date'].split('-')[::-1]) + ' | BDFutbol' in raw
        top = raw.split('<h2>Suplentes</h2>')[0]
        sides = [t for t in re.findall(r'<table[^>]*>(.*?)</table>', top, re.S) if 'href="../j/j' in t]
        assert len(sides) == 2
        line, = (tr for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', sides[1], re.S) if f'href="../j/j{key}.html"' in tr)
        assert int(plain(line.split('</td>')[0])) == number
        evidence.setdefault(pid, []).append(r['date'])
    return {key: sorted(value) for key, value in evidence.items()}


def audit(args):
    parents(args)
    appearances = {}
    for row in grouped(args.records, 'appearances', 'player_club_id'):
        if row['competition_id'] == 'GB1':
            appearances.setdefault((row['date'], row['game_id']), set()).add(int(row['player_id']))
    assert len(appearances) == len({day for day, _ in appearances}) == 38
    cards = {day: {} for day, _ in appearances}
    for row in grouped(args.records, 'game_lineups', 'club_id'):
        key = row['date'], row['game_id']
        if key not in appearances:
            continue
        player = int(row['player_id'])
        assert player not in cards[key[0]] and row['type'] in ('starting_lineup', 'substitutes')
        role = 'S' if row['type'] == 'starting_lineup' else 'U' if player in appearances[key] else 'B'
        cards[key[0]][player] = role, int(row['number'])
    for (day, _), seen in appearances.items():
        assert seen == {p for p, (role, _) in cards[day].items() if role != 'B'}
        assert sum(role == 'S' for role, _ in cards[day].values()) == 11
    players = set().union(*cards.values())
    assert players == set(PEOPLE.values()) | {320213}
    profiles = {int(r['player_id']): r for r in rows(args.records, 'players') if int(r['player_id']) in players}
    raw = read_gzip(args.profiles / 't2015-162015.html.gz')
    assert set(map(int, re.findall(r"href='../j/j(\d+)\.html'", raw))) == set(PEOPLE) | {25096, 25097, 25173, 84055, 91059}
    # Conflicting birthdays for Greenwood. Keep his appearance, no proposed rating.
    assert profiles[320213]['date_of_birth'][:10] == '1996-12-10'
    assert '20/01/1996' in read_gzip(args.profiles / 'j25173.html.gz')
    shirts, totals = {}, {}
    for key, pid in PEOPLE.items():
        raw = read_gzip(args.profiles / f'j{key}.html.gz')
        assert '/'.join(profiles[pid]['date_of_birth'][:10].split('-')[::-1]) in raw
        entries = [json.JSONDecoder().raw_decode(raw[m.start():])[0] for m in re.finditer(r'\{"codieq":2015,', raw)]
        season, = (r for r in entries if r.get('temp') == '2015-16' and r.get('categ') == '1eng')
        games = [card[pid] for card in cards.values() if pid in card]
        totals[key] = sum(role != 'B' for role, _ in games), sum(role == 'S' for role, _ in games)
        assert totals[key] == (season['pj'], season['pt'])
        assert {n for _, n in games} == {season['d']}
        shirts[key] = season['d']
    assert totals[97599] == (0, 0) and max(d for d, card in cards.items() if 84835 in card) == '2015-08-22'
    winter = {44855, 49734, 57420, 103565, 130164}
    ids = set(map(str, players))
    prices = {int(row['player_id']) for row in rows(args.records, 'player_valuations')
              if row['player_id'] in ids and '2015-01-01' <= row['date'] <= '2015-09-01'}
    assert players - prices == {218140, 218144, 248045, 257968, 258653, 307781, 320213}
    early = set().union(*(card for day, card in cards.items() if day < '2015-10-01'))
    assert early & prices == prices - winter
    print('38 Sunderland sheets, 418 starts, 35 profiles, priced', len(prices))
    trial = trial_squad(args.records, prices, cards, profiles, PEOPLE, shirts, totals, '289')
    left = past_roles(args)
    print('Previous left midfield starts', left)
    with args.trial.open('x', encoding='utf-8') as stream:
        json.dump(dict(trial=trial, winter=sorted(winter), left=left), stream, ensure_ascii=False)
        stream.write('\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('records', 'english', 'italian', 'profiles', 'articles', 'trial'):
        parser.add_argument(arg, type=Path)
    audit(parser.parse_args())
