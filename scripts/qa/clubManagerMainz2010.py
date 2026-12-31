"""Check the two 2010 loan decisions using contemporaneous reporting.
Supply 1-bundesliga.csv, primera-division.csv, serie-a.csv (ewenme/transfers)
and the directory with these three gzipped article pages. To verify the
second return date, append transfers.csv (plain or gzip) from
https://www.kaggle.com/datasets/davidcariboo/player-scores/versions/679
sz.gz https://www.sueddeutsche.de/sport/sport-kompakt-enttaeuschte-schmetterlinge-1.1020270
archespn.gz https://web.archive.org/web/20121024120842/http://soccernet.espn.go.com/news/story?id=839660&sec=transfers&cc=5739
voce.gz https://www.vocegiallorossa.it/calciomercato/atahotel-executive-malomo-al-prato-d-alessandro-e-antunes-a-livorno-restano-rosi-e-loria-foto-12979
"""
from pathlib import Path
import csv
import gzip
import html
import re
import sys


def moves(path, name):
    with path.open(encoding="utf-8") as f:
        return sorted((r['club_name'], r['club_involved_name'], r['transfer_movement'], r['fee'])
                      for r in csv.DictReader(f) if r['player_name'] == name and r['year'] == '2010')


def confirm(directory, name, date, *facts):
    with gzip.open(directory / (name + '.gz'), 'rt') as f:
        body = f.read()
    assert date in body, name
    text = ' '.join(html.unescape(re.sub('<[^>]*>', '', body)).split())
    for fact in facts:
        assert fact in text, (name, fact)


assert len(sys.argv) in (5, 6)
de, es, it, directory = map(Path, sys.argv[1:5])
assert moves(de, 'Eugen Polanski') == [
    ('1.FSV Mainz 05', 'Getafe', 'in', '€1.10m'),
    ('1.FSV Mainz 05', 'Getafe', 'out', 'End of loanNov 5, 2010'),
]
assert moves(es, 'Eugen Polanski') == [
    ('Getafe CF', '1.FSV Mainz 05', 'in', 'End of loanNov 5, 2010'),
    ('Getafe CF', '1.FSV Mainz 05', 'out', '€1.10m'),
]
confirm(directory, 'sz', '2010-11-06', 'bis Juni 2011', 'Polanski gekauft', 'Vertrag bis 2014',
        'Ablösemodalitäten vereinbarten beide Klubs Stillschweigen')
confirm(directory, 'archespn', 'November 7, 2010', 'on loan from Getafe until next June',
        'new three-year contract with Mainz')
print('Polanski, two transfer records and two reports. Fee terms confidential.')
assert moves(it, "Marco D'Alessandro") == [
    ('AS Bari', 'AS Roma', 'in', 'Loan fee:€300Th.'),
    ('AS Bari', 'AS Roma', 'out', 'End of loanJan 30, 2011'),
    ('AS Roma', 'AS Livorno', 'out', 'loan transfer'),
    ('AS Roma', 'Bari', 'out', 'Loan fee:€300Th.'),
]
confirm(directory, 'voce', '2011-01-31', 'Pradè ha depositato nel box della Lega', "prestito di Marco D'Alessandro al Livorno")
if len(sys.argv) == 6:
    # A zero in this register is insufficient evidence of a free loan. It
    # also lists a zero for the Bari move priced at €300k in both club lists.
    path = Path(sys.argv[5])
    with (gzip.open(path, 'rt', encoding='utf-8-sig') if path.suffix == '.gz'
          else path.open(encoding='utf-8-sig')) as f:
        rows = [r for r in csv.DictReader(f) if r['player_id'] == '99232' and r['transfer_season'] == '10/11']
    assert all(r['player_name'] == "Marco D'Alessandro" for r in rows)
    assert sorted((r['transfer_date'], r['from_club_id'], r['from_club_name'], r['to_club_id'],
                   r['to_club_name']) for r in rows) == [
        ('2010-07-15', '12', 'Roma', '332', 'Bari'),
        ('2011-01-30', '332', 'Bari', '12', 'Roma'),
        ('2011-01-31', '12', 'Roma', '1210', 'AS Livorno'),
        ('2011-06-30', '1210', 'AS Livorno', '12', 'Roma'),
    ]
    assert {r['transfer_fee'] for r in rows} == {'0.000'}
    print('D’Alessandro returned to Roma on 30 June. The second fee and option remain unknown.')
else:
    print('D’Alessandro, loan filed on 31 January. Supply transfers.csv to check the return date.')
