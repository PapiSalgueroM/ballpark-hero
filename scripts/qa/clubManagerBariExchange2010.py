"""Audit only. Supply the Serie A 2010-11 ESPN directory, the ewenme/transfers
Serie A CSV and a saved copy of the 25 January 2011 TuttoMercatoWeb report.
The CSV records a 1 December return contradicted by Bari's December and
January lineups. No prices or deadlines are inferred from the article.
"""
import csv
from html import unescape
import json
from pathlib import Path
import re
import sys


REPORT = 'https://archivio.tuttomercatoweb.com/2011/ufficiale-bentivoglio-al-bari-e-pulzetti-al-chievo-250173'
PULZETTI, BENTIVOGLIO = '104970', '46308'
BARI, CHIEVO = '106', '238'


def exchange(path):
    source = path.read_text(errors='replace')
    assert REPORT in source
    assert '"datePublished":"2011-01-25' in source
    body = re.sub(r'\s+', ' ', unescape(re.sub('<[^>]+>', ' ', source)))
    assert 'ufficializzato lo scambio che coinvolge Simone Bentivoglio (25) e Nico Pulzetti (26)' in body
    assert 'prestito con diritto di riscatto' in body and 'beneplacito del Livorno' in body
    assert 'medesima formula' in body


def window(ledger):
    with ledger.open() as stream:
        moves = {(r['player_name'], r['club_name'], r['club_involved_name'], r['transfer_movement']): r['fee']
                 for r in csv.DictReader(stream) if r['year'] == '2010' and r['transfer_period'] == 'Winter'}
    assert moves['Nico Pulzetti', 'AS Bari', 'AS Livorno', 'out'] == 'End of loanDec 1, 2010'
    assert moves['Nico Pulzetti', 'Chievo Verona', 'AS Livorno', 'in'] == 'loan transfer'
    assert moves['Simone Bentivoglio', 'AS Bari', 'Chievo Verona', 'in'] == 'loan transfer'
    assert moves['Simone Bentivoglio', 'Chievo Verona', 'Bari', 'out'] == 'loan transfer'


def check(source, club, team):
    schedule = json.loads((source / (club + '.schedule')).read_text())['events']
    assert len({game['id'] for game in schedule}) == len(schedule) == 38
    before, after = (PULZETTI, BENTIVOGLIO) if team == BARI else (BENTIVOGLIO, PULZETTI)
    cases = {}
    for game in schedule:
        day = game['date'][:10]
        data = json.loads((source / (club + game['id'] + '.rows')).read_text())
        sheet, = [r['roster'] for r in data['rosters'] if r['team']['id'] == team]
        for row in sheet:
            player = row['athlete']['id']
            if player not in (PULZETTI, BENTIVOGLIO):
                continue
            assert player == (before if day < '2011-01-25' else after)
            if day < '2011-01-01' or day > '2011-01-31':
                continue
            assert (day, player) not in cases
            cases[day, player] = game['id'], row['jersey'], row['starter'], row['subbedIn']
    return cases


if __name__ == '__main__':
    source, ledger, news = map(Path, sys.argv[1:])
    exchange(news)
    window(ledger)
    assert check(source, 'Bari', BARI) == {
        ('2011-01-06', PULZETTI): ('304885', '13', False, True),
        ('2011-01-09', PULZETTI): ('304969', '13', False, True),
        ('2011-01-23', PULZETTI): ('304906', '13', True, False),
        ('2011-01-30', BENTIVOGLIO): ('304942', '27', True, False),
    }
    assert check(source, 'ChievoVerona', CHIEVO) == {
        ('2011-01-30', PULZETTI): ('305005', '84', False, False),
    }
    print('Bari and Chievo, 76 team sheets. January 25 exchange, both with purchase options. No prices confirmed.')
