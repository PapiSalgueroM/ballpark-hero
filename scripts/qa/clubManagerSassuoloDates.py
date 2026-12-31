"""Check archived transactions before trying the 2015/16 Sassuolo sequence.

Used by clubManagerFrosinoneParents.py --winter. Store the HTML for each
URL below as <label>.html.gz. These are register changes, not an instruction
to play historical results or to change the current edition.
"""
import csv
import gzip
from html import unescape

from clubManagerRacing2005 import plain

SOURCES = {
    'samp': 'https://web.archive.org/web/20150203033758/http://www.sampdoria.it/news/duncan-e-blucerchiato-il-centrocampista-al-doria-fino-al-2019.html',
    'duncan': 'https://web.archive.org/web/20150723224255/http://www.sassuolocalcio.it/articles/?id=9&aid=1514%2Fcalciomercato-acquisito-dalla-sampdoria-il-centrocampista-alfred-duncan',
    'bfc': 'https://www.bolognafc.it/floccari-al-bologna/',
    'floccari': 'https://web.archive.org/web/20160121092542/http://www.sassuolocalcio.it/articles/?id=9&aid=1907/calciomercato-floccari-al-bologna-rinnovo-per-missiroli',
    'chievo': 'https://web.archive.org/web/20160215025742/http://www.chievoverona.it/it/news/ufficiale-antonio-floro-flores-%C3%A8-giallobl%C3%B9',
}


def announcements(cache):
    dates = {
        'samp': ('31 gennaio 2015', 'Joseph Alfred Duncan', 'F.C. Internazionale Milano', 'obbligo di riscatto'),
        'duncan': ('23-07-2015 20:05', 'DUNCAN Alfred', 'acquisito dalla U.C. Sampdoria a titolo temporaneo con obbligo di riscatto'),
        'bfc': ('11 Gennaio 2016', 'acquisito a titolo definitivo dal', 'US Sassuolo', 'Sergio Floccari'),
        'floccari': ('11-01-2016 20:45', 'ceduto a titolo definitivo Sergio Floccari', 'al Bologna FC 1909'),
        'chievo': ('01/02/2016 - 22:50', 'Antonio Floro Flores', 'acquisito in prestito con obbligo di riscatto', 'Sassuolo', 'maglia numero 83'),
    }
    assert dates.keys() == SOURCES.keys()
    for name, terms in dates.items():
        encoding = 'cp1252' if name == 'samp' else 'utf-8'
        with gzip.open(cache / f'{name}.html.gz', 'rt', encoding=encoding) as stream:
            article = ' '.join(unescape(plain(stream.read())).split())
        for term in terms:
            assert term in article, (name, term)


def winter_dates(cache, records, transfers, sheets):
    announcements(cache)
    with transfers.open(encoding='utf-8-sig') as stream:
        trades = {(r['year'], r['club_name'], r['player_name'], r['club_involved_name'], r['fee'])
                  for r in csv.DictReader(stream) if r['transfer_period'] == 'Summer' and r['transfer_movement'] == 'out'}
    assert {
        ('2014', 'US Sassuolo', 'Karim Laribi', 'Bologna', 'loan transfer'),
        ('2015', 'Bologna FC 1909', 'Karim Laribi', 'Sassuolo', 'End of loanJun 30, 2015'),
        ('2015', 'Inter Milan', 'Alfred Duncan', 'Sampdoria', '€2.60m'),
        ('2016', 'UC Sampdoria', 'Alfred Duncan', 'Sassuolo', '€6.00m'),
        ('2016', 'US Sassuolo', 'Antonio Floro Flores', 'Chievo Verona', '€600Th.'),
    } <= trades

    def tagged(name, tag):
        with (records / f'{name}.csv').open(encoding='utf-8-sig') as stream:
            fields = next(csv.reader([next(stream)]))
            yield from csv.DictReader((line for line in stream if f'"{tag}"' in line), fieldnames=fields)

    moves = sorted((r['transfer_date'], r['from_club_id'], r['to_club_id']) for r in tagged('transfers', '184894')
                   if r['player_id'] == '184894' and '2015-06-30' <= r['transfer_date'] <= '2016-07-01')
    assert moves == [
        ('2015-06-30', '1038', '46'), ('2015-07-01', '46', '1038'),
        ('2015-07-23', '1038', '6574'), ('2016-06-30', '6574', '1038'), ('2016-07-01', '1038', '6574'),
    ]
    cup = {(r['player_id'], r['type'], r['number']) for r in tagged('game_lineups', '2611210')
           if r['date'] == '2015-08-15' and r['game_id'] == '2611210' and r['club_id'] == '6574'}
    assert {('184894', 'starting_lineup', '32'), ('124911', 'substitutes', '10')} <= cup
    dates = [(day, sheet) for (team, day), sheet in sheets.items() if team == '6574']
    assert min(day for day, sheet in dates if 129505 in sheet) == '2016-01-24'
    assert max(day for day, sheet in dates if 287638 in sheet) == '2016-01-20'
    assert max(day for day, sheet in dates if 84921 in sheet) == '2016-01-24'
    assert max(day for day, sheet in dates if 30638 in sheet) < '2016-01-11'
    assert max(day for day, sheet in dates if 16893 in sheet) < '2016-02-01'
    print('Laribi and Duncan on the 15 August cup sheet. Five Duncan moves. Two mandatory purchases.')
    print('Floccari moved before Trotta. Floro Flores moved afterwards. Defender exit dates remain bounded.')
    return [['2016-01-11', 30638, 'out'], ['2016-01-20', 129505, 'in'], ['2016-02-01', 16893, 'out']]
