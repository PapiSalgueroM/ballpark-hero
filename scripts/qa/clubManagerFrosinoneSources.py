"""Independent checks for the 1 September Frosinone squad, no downloads.

Run clubManagerFrosinone2015.py with --transfers. In the same cache save
release<n>.html.gz from RELEASES, j<id>.html.gz from BDFutbol es/j/j<id>.html
and lega<round>.html.gz from the archived reports in REPORTS. Save raw HTML,
not the archive replay toolbar by itself.
"""
import csv
from collections import Counter, defaultdict
from datetime import date
import gzip
from html import unescape
import json
import re

from clubManagerBackLines2020 import rows
from clubManagerLigue12015 import CUTOFF, ROLE
from clubManagerRacing2005 import plain, read_gzip

RELEASES = {
    2: 'https://web.archive.org/web/20150831180223/http://www.frosinonecalcio.com/tonev-al-frosinone/',
    3: 'https://web.archive.org/web/20151125082115/http://www.frosinonecalcio.com/arlind-ajeti-al-frosinone/',
    6: 'https://web.archive.org/web/20150903184842/http://pisachannel.tv/dal-mercato-arriva-un-grande-colpo-arturo-lupoli-e-del-pisa/',
    7: 'https://web.archive.org/web/20150710122219/http://www.frosinonecalcio.com/daniele-verde-al-frosinone/',
    8: 'https://torinofc.it/news/31/08/2015/gomis_9250',
    12: 'https://www.sampdoria.it/news/archivio/2016/02/01/ufficiale-dal-frosinone-arriva-diakite-a-titolo-definitivo/',
    13: 'https://web.archive.org/web/20150713185102/http://www.frosinonecalcio.com/nicola-leali-al-frosinone/',
    15: 'https://web.archive.org/web/20150902222828/http://www.frosinonecalcio.com/nicolas-castillo-al-frosinone/',
    16: 'https://web.archive.org/web/20150706185052/http://www.sassuolocalcio.it/articles/?id=9&aid=1481%2Fcalciomercato-yussif-chibsah-in-prestito-al-frosinone',
    19: 'https://web.archive.org/web/20150924040259/http://www.frosinonecalcio.com/samuele-longo-al-frosinone/',
    20: 'https://web.archive.org/web/20150713192113/http://www.frosinonecalcio.com/aleandro-rosi-al-frosinone/',
    21: 'https://web.archive.org/web/20150711031754/http://www.frosinonecalcio.com/diakite-e-un-nuovo-giocatore-del-frosinone/',
    30: 'https://web.archive.org/web/20150721212923/http://www.frosinonecalcio.com/daniel-pavlovic-al-frosinone/',
    33: 'https://web.archive.org/web/20150915003108/http://www.frosinonecalcio.com/la-squadra/',
    38: 'https://web.archive.org/web/20151204171742/http://www.frosinonecalcio.com/la-squadra/',
}

# Parent spellings in the inbound and outbound Serie A records.
LOANS = {
    199633: ('Raman Chibsah', 'Sassuolo', 'US Sassuolo'),
    256361: ('Daniele Verde', 'AS Roma', 'AS Roma'),
    136111: ('Nicola Leali', 'Juventus', 'Juventus FC'),
    34239: ('Aleandro Rosi', 'Genoa', 'Genoa CFC'),
    19671: ('Daniel Pavlovic', 'Grasshoppers', None),
    124560: ('Samuele Longo', 'Inter', 'Inter Milan'),
    145602: ('Nicolás Castillo', 'Club Brugge', None),
    57644: ('Lys Gomis', 'Torino', 'Torino FC'),
}
LATE = {159288, 110925, 87893, 56513}  # Ajeti, Bardi, Pryima, Kragl
LEFT = {110577, 22227}  # Zanon and Lupoli were only listed in round one.


def announcements(cache):
    checks = {
        2: ('27 agosto, 2015', 'Aleksandar Tonev', 'a titolo definitivo'),
        3: ('24 novembre 2015 ARLIND AJETI AL FROSINONE', 'del calciatore Arlind Ajeti'),
        6: ('31/08/2015', 'A.C. Pisa 1909 comunica', 'Arturo Lupoli'),
        7: ('9 luglio, 2015', 'Daniele Verde', 'dalla Roma a titolo temporaneo'),
        8: ('31/08/2015', 'Torino Football Club', 'a titolo temporaneo al Frosinone', 'Lys Gomis'),
        12: ('1 Febbraio 2016', 'a titolo definitivo dal Frosinone', 'Modibo Diakité'),
        13: ('13 luglio, 2015', 'Nicola Leali', 'a titolo temporaneo dalla Juventus'),
        15: ('31 agosto, 2015', 'Nicolas Castillo', 'dal Bruges con la formula del prestito'),
        16: ('06-07-2015', 'CHIBSAH Yussif Raman', 'ceduto a titolo di prestito al Frosinone'),
        # The redesigned site dates the copy in September. Use the transfer
        # row and the opening match for Longo's timing, not that page date.
        19: ('Samuele Longo', 'in prestito con diritto di riscatto dall’Inter'),
        20: ('13 luglio, 2015', 'Aleandro Rosi', 'dal Genoa a titolo temporaneo'),
        21: ('10 luglio, 2015', 'stagione 2015/2016', 'Modibo Diakitè'),
        30: ('18 luglio, 2015', 'Daniel Pavlović', 'in prestito con diritto di riscatto dal Grasshoppers'),
        33: ('23 Paolo Sammarco', '69 Davide Bertoncini'),
        38: ('21 Paolo Sammarco', '23 Lys Gomis', '69 Davide Bertoncini'),
    }
    assert checks.keys() == RELEASES.keys()
    for key, fragments in checks.items():
        with gzip.open(cache / f'release{key}.html.gz', 'rt', encoding='utf-8', errors='replace') as page:
            raw = page.read()
        text = ' '.join(unescape(plain(re.sub(r'<(script|style)\b.*?</\1>', '', raw, flags=re.S))).split())
        for fragment in fragments:
            assert fragment in text, (key, fragment)
        if key == 33:
            assert 'Lys Gomis' not in text


def movements(folder, transfers):
    with transfers.open(encoding='utf-8-sig') as stream:
        moves = [r for r in csv.DictReader(stream) if r['year'] == '2015']
    team = [r for r in moves if r['club_name'] == 'Frosinone Calcio']
    summer = [r for r in team if r['transfer_period'] == 'Summer']
    assert sorted((r['player_name'], r['club_involved_name']) for r in summer
                  if r['transfer_movement'] == 'in' and r['fee'] == 'loan transfer') == sorted(
                      (name, parent) for name, parent, _ in LOANS.values())
    assert sorted((r['player_name'], r['club_name']) for r in moves
                  if r['transfer_period'] == 'Summer' and r['transfer_movement'] == 'out'
                  and r['club_involved_name'] == 'Frosinone' and r['fee'] == 'loan transfer') == sorted(
                      (name, other) for name, _, other in LOANS.values() if other)
    assert {(r['player_name'], r['club_involved_name']) for r in summer if r['transfer_movement'] == 'in'
            and r['fee'] == 'free transfer'} == {('Modibo Diakité', 'Cagliari Calcio'), ('Aleksandar Tonev', 'Aston Villa')}
    assert {('Damiano Zanon', 'Ternana'), ('Arturo Lupoli', 'AC Pisa'), ('Mirko Pigliacelli', 'Pescara')} <= {
        (r['player_name'], r['club_involved_name']) for r in summer if r['transfer_movement'] == 'out'}
    assert {(r['player_name'], r['club_involved_name'], r['fee']) for r in team
            if r['transfer_movement'] == 'out' and r['transfer_period'] == 'Winter' and r['fee'].startswith('End of loan')} == {
        ('Daniele Verde', 'AS Roma', 'End of loanJan 5, 2016'),
        ('Nicolás Castillo', 'Club Brugge', 'End of loanJan 5, 2016'),
        ('Lys Gomis', 'Torino', 'End of loanJan 25, 2016'),
    }
    # This version only has both sides of three of the loans. Do not
    # manufacture exact expiry dates where only the season is known.
    dates = {(int(r['player_id']), r['transfer_date'], r['from_club_name'], r['to_club_name'])
             for r in rows(folder, 'transfers') if '2015-07-01' <= r['transfer_date'] <= '2016-06-30'
             and '8970' in (r['from_club_id'], r['to_club_id'])}
    assert {(124560, '2015-08-04', 'Inter', 'Frosinone'), (124560, '2016-06-30', 'Frosinone', 'Inter'),
            (136111, '2015-07-13', 'Juventus', 'Frosinone'), (136111, '2016-06-30', 'Frosinone', 'Juventus'),
            (256361, '2015-07-09', 'Roma', 'Frosinone'), (256361, '2016-01-05', 'Frosinone', 'Roma'),
            (159288, '2015-11-24', 'Without Club', 'Frosinone')} <= dates


# Append the round and game to the original URL after the Wayback timestamp.
LEAGUE = 'http://www.legaseriea.it/it/serie-a-tim/match-report/2015-16/UNICO/UNI/'
REPORTS = (
    ('20150825195123', 'FROTOR'), ('20150901194200', 'ATAFRO'), ('20150916001659', 'FROROM'),
    ('20150925010831', 'BOLFRO'), ('20150925212818', 'JUVFRO'), ('20151001042823', 'FROEMP'),
    ('20151008114005', 'LAZFRO'), ('20151022184926', 'FROSAM'), ('20151027181230', 'UDIFRO'),
    ('20151102202540', 'FROCAR'), ('20151106070923', 'FIOFRO'), ('20151125194419', 'FROGEN'),
    ('20151126012404', 'INTFRO'), ('20160311102425', 'FROVER'), ('20151208153535', 'FROCHI'),
    ('20151215015246', 'PALFRO'), ('20151227014425', 'FROMIL'), ('20160109071021', 'SASFRO'),
    ('20160112203001', 'FRONAP'), ('20160118200609', 'TORFRO'), ('20160124213053', 'FROATA'),
    ('20160201194453', 'ROMFRO'), ('20160206180015', 'FROBOL'), ('20160209192102', 'FROJUV'),
    ('20160217044628', 'EMPFRO'), ('20160227032237', 'FROLAZ'), ('20160302062136', 'SAMFRO'),
    ('20160308091340', 'FROUDI'), ('20160315195708', 'CARFRO'), ('20160323062613', 'FROFIO'),
    ('20160406132223', 'GENFRO'), ('20160412030240', 'FROINT'), ('20160420053513', 'VERFRO'),
    ('20160425193048', 'CHIFRO'), ('20160427064357', 'FROPAL'), ('20160505102248', 'MILFRO'),
    ('20160511101655', 'FROSAS'), ('20160516095517', 'NAPFRO'),
)


def league_reports(cache, events):
    # Round 14 has a pre-kickoff capture. Use the completed report.
    assert len(REPORTS) == len(events) == 38
    counts = dict(S=0, U=0, B=0)
    for n, (day, (stamp, game)) in enumerate(zip(sorted(events), REPORTS), 1):
        file = 'lega14result.html.gz' if n == 14 else f'lega{n}.html.gz'
        raw = read_gzip(cache / file)
        url = f'https://web.archive.org/web/{stamp}/{LEAGUE}{n}/{game}'
        assert f'/web/{stamp}/' in raw and f'/{n}/{game}' in raw, url
        assert '/'.join(day.split('-')[::-1]) in raw, url
        expected = {number: part for part, number in events[day].values()}
        actual, names = {}, {}
        for group in ('Formazione', 'Panchina'):
            table = raw.split(f'<h3>{group} Frosinone</h3>')[1].split('</table>')[0]
            for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', table, re.S):
                cells = [' '.join(unescape(plain(c)).split()) for c in re.findall('<td[^>]*>(.*?)</td>', row, re.S)]
                if not cells:
                    continue
                number = int(cells[0])
                assert number not in actual
                names[number] = cells[1]
                part = 'S' if group == 'Formazione' else 'U' if cells[-1] else 'B'
                actual[number] = part
                counts[part] += 1
        assert list(actual.values()).count('S') == 11
        if n == 1:
            # The league shows a booking for Matteo, but no change of
            # player in his row. Keep all three other records of him playing.
            assert expected[13] == 'U' and 'Ammonito Matteo Ciofani' in raw
            expected[13] = 'B'
        if n == 7:
            assert expected.pop(30) == 'U' and 'entra Nicolas Castillo ed esce Daniel Pavlovic' in raw
        if n in (13, 15):
            assert expected.pop(11 if n == 13 else 93) == 'B'
        if n == 34:
            assert 21 not in expected
            expected[21] = 'B'
        assert actual == expected, (url, actual, expected)
        if n in (3, 4, 5, 7, 9, 10, 12):
            assert names[21] == 'Paolo Sammarco' and names[23] == 'Lys Gomis' and names[69] == 'Davide Bertoncini'
        if 11 in names:
            assert names[11] == ('Daniele Verde' if day < '2016-01-05' else 'Oliver Kragl')
        if 93 in names:
            assert names[93] == ('Albian Ajeti' if n == 17 else 'Arlind Ajeti')
    assert counts == dict(S=418, U=112, B=301)
    print('Lega Serie A 38 reports and 418 starters. Seven raw shirt conflicts resolved as 21, 23 and 69.')
    print('Preserved five source differences in bench or substitution data, plus the round 17 Ajeti name.')


def registrations(folder, cache, transfers, mapping, events, shirts, totals):
    announcements(cache)
    movements(folder, transfers)
    league_reports(cache, events)
    profiles = {int(r['player_id']): r for r in rows(folder, 'players') if int(r['player_id']) in mapping.values()}
    for key, pid in mapping.items():
        raw = read_gzip(cache / f'j{key}.html.gz')
        histories = [json.JSONDecoder().raw_decode(raw[m.start():])[0]
                     for m in re.finditer(r'\{"codieq":3048,', raw)]
        row, = (obj for obj in histories if obj['temp'] == '2015-16')
        assert (row['d'], row['pj'], row['pt']) == (shirts[key], *totals[key])
        birthday = profiles[pid]['date_of_birth'][:10]
        if key == 27055:
            # Both sources give Russo the same January age but disagree
            # on the day. Do not infer an exact birthday from his age.
            assert birthday == '1987-06-06' and '16/06/1987' in raw
        else:
            assert '/'.join(birthday.split('-')[::-1]) in raw, pid
    eligible = set(mapping.values()) - LATE - LEFT
    assert len(eligible) == len({shirts[k] for k, p in mapping.items() if p in eligible}) == 25
    rounds = [set(events[day]) for day in sorted(events)]
    assert LEFT <= rounds[0] and LEFT.isdisjoint(set.union(*rounds[1:]))
    assert LATE.isdisjoint(set.union(*rounds[:13]))
    assert set.union(*rounds[:3]) - LEFT == eligible
    assert set(LOANS) <= eligible
    print('31 profiles, 30 matching birthdays. Russo differs by ten days, same January age.')
    print('25 candidates at the September cutoff. Eight loans, six domestic parents and three early returns.')
    return trial_squad(folder, eligible, events, profiles, mapping, shirts, totals)


def trial_squad(folder, eligible, events, profiles, mapping, shirts, totals, club_id='8970', national_sides=None):
    # Same price and age cutoffs as Las Palmas. An assigned shirt is not
    # evidence of a position. Track actual starts separately from profiles.
    starts = defaultdict(Counter)
    prices = defaultdict(list)
    for row in rows(folder, 'game_lineups'):
        if row['club_id'] != club_id or row['date'] not in events or row['type'] != 'starting_lineup':
            continue
        pid = int(row['player_id'])
        if pid in eligible:
            assert events[row['date']][pid][0] == 'S'
            starts[pid][ROLE[row['position']]] += 1
    for row in rows(folder, 'player_valuations'):
        pid = int(row['player_id'])
        if pid in eligible and row['date'] <= CUTOFF:
            prices[pid].append((row['date'], int(row['market_value_in_eur'])))
    result = []
    for key, pid in mapping.items():
        if pid not in eligible:
            continue
        profile = profiles[pid]
        born = date.fromisoformat(profile['date_of_birth'][:10])
        age = 2015 - born.year - int((born.month, born.day) > (1, 1))
        day, euros = max(prices[pid])
        assert day.startswith('2015-') and euros > 0 and sum(d == day for d, _ in prices[pid]) == 1
        assert sum(starts[pid].values()) == totals[key][1]
        name = 'Daniel Pavlović' if pid == 19671 else profile['name']
        main = ROLE[profile['sub_position']]
        nation = (national_sides or {}).get(pid, profile['country_of_citizenship'])
        result.append([pid, shirts[key], name, main, nation, age, day,
                       euros, sorted(set(starts[pid]) - {main})])
    assert len(result) == len({r[2] for r in result}) == {'8970': 25, '6574': 26, '1025': 30, '1038': 29, '749': 27, '12': 31, '252': 35, '289': 29}[club_id]
    print('Every candidate has a pre-cutoff valuation and all secondary positions have a league start.')
    return sorted(result, key=lambda row: row[1])
