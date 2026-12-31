"""Check the 2005 Nancy identities before changing the squad edition.

Use the local --sheets, --players and --values caches from
clubManagerBackLines2005.py. Pass the Ligue 1 file from ewenme/transfers
as --transfers. Do not convert fees to prices or move a namesake.

For the September edition also pass --records with local copies of
https://www.bdfutbol.com/en/t/t2005-064026.html and /en/j/j<ID>.html
for each ID in SQUAD, /en/p/p.php?id=<match> as p<match> for the five
matches below and these fr.wikipedia.org/wiki/ pages by short name:
chr Michaël_Chrétien, bri Jonathan_Brison, cu Gaston_Curbelo,
kro Éli_Kroupi, ze Monsef_Zerka.
"""
import argparse
import csv
import json
from collections import Counter
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven, role
from clubManagerSpanishIdentities2005 import page

# ESPN ID, shirt, line, accepted starts, first accepted match, display
# name, DOB, ESPN citizenship. The last field is not a national call-up.
PLAYERS = [
    (66644, 5, 'D', 16, '187190', 'Silva Do Nascimento Andre Luiz', '27/1/1980', 'Brazil'),
    (66930, 25, 'D', 14, '187190', 'Da Silva Santos Adailton', '26/11/1979', 'Brazil'),
    (30316, 20, 'M', 27, '187190', 'Michael Basser Chretien', '10/7/1984', 'France'),
    (30430, 7, 'M', 22, '187190', 'Emmanuel Duchemin', '14/3/1979', 'France'),
    (66637, 15, 'M', 3, '187190', 'Abdoulaye Khouma Keita', '23/10/1978', 'Senegal'),
    (68201, 9, 'F', 13, '188312', 'Carlos Enrique Dias Kim', '22/6/1980', 'Brazil'),
    (85027, 23, 'M', 15, '189073', 'Jonathan Brison', '7/12/1983', 'France'),
    (85025, 26, 'M', 9, '189163', "Landry N'Guemo", '28/11/1985', 'Cameroon'),
    (86661, 31, 'D', 5, '192124', 'Manuel da Costa', '6/5/1986', 'Morocco'),
]


# BDFutbol identity, shirt, label, full name, birth date, then the
# football nation, opening role and name used in Club Manager.
SQUAD = [
    (83335, 5, 'André Luiz', 'André Luiz Silva do Nascimento', '1980-01-27',
     'Brazil', 'CB', 'André Luiz Silva'),
    (84173, 25, 'Adaílton', 'Adaílton da Silva Santos', '1979-12-26',
     'Brazil', 'RB', 'Adaílton Santos'),
    (83449, 20, 'Chrétien', 'Michaël Basser Chrétien', '1984-07-10',
     'Morocco', 'RB', 'Michaël Chrétien'),
    (84171, 7, 'Duchemin', 'Emmanuel Duchemin', '1979-03-14',
     'France', 'CDM', 'Emmanuel Duchemin'),
    (84330, 15, 'Keita', 'Abdoulaye Khouma Keita', '1978-10-23',
     'Senegal', 'CDM', 'Abdoulaye Keita'),
    (84168, 9, 'Kim', 'Carlos Henrique Dias', '1980-06-22',
     'Brazil', 'ST', 'Kim'),
    (82298, 23, 'Brison', 'Jonathan Brison', '1983-02-07',
     'France', 'LM', 'Jonathan Brison'),
    (82294, 26, "N'Guémo", "Landry Joel Tsafack N'Guémo", '1985-11-28',
     'Cameroon', 'CDM', "Landry N'Guémo"),
    (84617, 22, 'Éli Kroupi', 'Verges Napoles Kroupi Zahi', '1979-10-18',
     'Ivory Coast', 'ST', 'Éli Kroupi'),
    (83747, 17, 'Curbelo', 'Gaston Curbelo', '1976-04-08',
     'France', 'ST', 'Gastón Curbelo'),
    (83897, 8, 'Biancalani', 'Frédéric Biancalani', '1974-07-21',
     'France', 'LB', 'Frédéric Biancalani'),
    (84331, 4, 'Lecluse', 'Cédric Lecluse', '1972-03-29',
     'France', 'CB', 'Cédric Lecluse'),
    (83899, 11, 'Zerka', 'Monsef Zerka', '1981-08-31',
     'Morocco', 'RM', 'Monsef Zerka'),
    (82444, 16, 'Sorin', 'Olivier Sorin', '1981-04-16',
     'France', 'GK', 'Olivier Sorin'),
]


def check_records(records, sheets, moves, starts, first, players, values, dates):
    for key, shirt, line, count, match, name, dob in [
        (10617, 22, 'F', 12, '187190', 'Elie Kroupi', '18/10/1979'),
        (30301, 17, 'M', 3, '187190', 'Gaston Curbelo', '8/4/1976'),
        (30301, 17, 'F', 7, '187190', 'Gaston Curbelo', '8/4/1976'),
        (8214, 8, 'M', 24, '188312', 'Frederic Biancalani', '21/7/1974'),
        (30306, 4, 'D', 21, '189073', 'Cedric Lecluse', '29/3/1972'),
        (30304, 11, 'D', 16, '187436', 'Monsef Zerka', '31/8/1981'),
    ]:
        assert starts[key, shirt, line] == count and first[key] == match, name
        profile = json.loads((sheets / f'{key}.dob').read_text())
        assert (profile['fullName'], profile['displayDOB']) == (name, dob)
    team = page(records, 't2005-064026.html')
    source = Path('src/data/clubManagerNancy2005.ts').read_text(encoding='utf8')
    assert source.count('{ bdf: ') == len({p[0] for p in SQUAD}) == len({p[1] for p in SQUAD}) == 14
    # Search both versions of the Adaílton, Brison and Zerka birthdays.
    # None of the disputed days change the player's opening January age.
    birthdays = {d.isoformat() for d in dates.values()} | {'1981-08-30'}
    for key, shirt, label, full, dob, nation, pos, name in SQUAD:
        assert f' {shirt} {label} {full} ' in team, name
        profile = page(records, f'j{key}.html')
        date = datetime.strptime(dob, '%Y-%m-%d')
        assert f'Complete name {full} Date of birth {date:%d/%m/%Y}' in profile, name
        assert '2005-06 Nancy 1ª' in profile, name
        birthdays.add(dob)
        assert (f"bdf: {key}, shirt: {shirt}, name: {name!r}, position: '{pos}', "
                f"nation: '{nation}', age: {2004 - date.year},") in source, name

    # The first accepted start is not the player's registration date.
    for match, date, checks in [
        (633813, '30/07/2005', ['16 Sorin 4 Lecluse', '20 Chrétien', '22 Éli Kroupi', '17 Curbelo']),
        (633834, '13/08/2005', ['23 Brison']),
        (633853, '27/08/2005', ["16 Sorin 26 N'Guémo"]),
        (633896, '24/09/2005', ['20 Chrétien', '8 Biancalani', '23 Brison']),
        (634173, '06/05/2006', ['16 Sorin 20 Chrétien']),
    ]:
        report = page(records, f'p{match}')
        assert date in report and all(check in report for check in checks), match
    assert 'Position Goalkeeper' in page(records, 'j82444.html')
    assert 'Nationality Morocco France Position Central Right back' in page(records, 'j83449.html')
    assert 'meilleurs arrières droits' in page(records, 'chr')
    assert 'Position Left back Midfielder' in page(records, 'j82298.html')
    assert '7 février 1983' in page(records, 'bri')
    assert 'double nationalité franco-uruguayenne' in page(records, 'cu')
    assert 'Nationalité Ivoirienne' in page(records, 'kro')
    zerka = page(records, 'ze')
    assert "D'abord utilisé au poste de latéral droit" in zerka
    assert "à l'utiliser au poste d'attaquant" in zerka and '30 août 1981' in zerka
    assert {
        ('Cédric Lecluse', 'Centre-Back'), ('Elie Kroupi', 'Centre-Forward'),
        ('Monsef Zerka', 'Right Midfield'), ('Frédéric Biancalani', 'Left-Back'),
        ('Gastón Curbelo', 'Centre-Forward'),
    } <= {(m['player_name'], m['position']) for m in moves if m['transfer_movement'] == 'out'}

    with players.open(encoding='utf8') as src:
        peers = {r['player_id']: r for r in csv.DictReader(src) if r['date_of_birth'][:10] in birthdays}
    assert (peers['28307']['name'], peers['28307']['date_of_birth'][:10]) == ('Jonathan Brison', '1983-02-07')
    with values.open(encoding='utf8') as src:
        priced = {peers[r['player_id']]['name'] for r in csv.DictReader(src)
                  if r['player_id'] in peers and r['date'] <= '2005-09-01'}
    assert priced == {'Mickaël Chrétien Basser', 'Nicolas Anelka', 'Mark González', 'Camel Meriem',
                      'Jaroslav Drobny', 'Anestis Agritis', 'Federico Marchetti'}
    assert source.count('estimatedGbpM: ') == 13
    assert "priceEur: 50000, asOf: '2004-10-04'" in source
    print('Matched all 14 September additions, five match reports and six unrelated price matches.')


def check(sheets, transfers, players, values, records=None):
    events = json.loads((sheets / 'Nancy.schedule').read_text())['events']
    assert len(events) == len({m['id'] for m in events}) == 38
    sheets_seen, starts = Counter(), Counter()
    first = {}
    for event in sorted(events, key=lambda m: m['date']):
        data = json.loads((sheets / ('Nancy' + event['id'] + '.rows')).read_text())
        status, squad = eleven(data, TEAMS['Nancy'][1])
        sheets_seen[status] += 1
        if status != 'accepted':
            continue
        for p in squad:
            key = int(p['athlete']['id'])
            starts[key, int(p['jersey']), role(p)] += 1
            first.setdefault(key, event['id'])
    assert sheets_seen == {'accepted': 34, 'incomplete': 3, 'conflict': 1}
    dates = {}
    for key, shirt, line, count, match, name, dob, country in PLAYERS:
        assert starts[key, shirt, line] == count and first[key] == match, name
        profile = json.loads((sheets / f'{key}.dob').read_text())
        assert (profile['fullName'], profile['displayDOB'], profile['citizenship']) == (name, dob, country)
        dates[key] = datetime.strptime(dob, '%d/%m/%Y').date()

    with transfers.open(encoding='utf8') as src:
        moves = [m for m in csv.DictReader(src) if m['club_name'] == 'AS Nancy-Lorraine']
    incoming = {(m['player_name'], m['transfer_period'], m['position'], m['club_involved_name'])
                for m in moves if m['year'] == '2005' and m['transfer_movement'] == 'in'}
    assert {
        ('Adailton', 'Summer', 'Right-Back', 'Criciúma EC'),
        ('André Luiz', 'Summer', 'Centre-Back', 'Atlético-MG'),
        ('Abdoulaye Keita', 'Summer', 'Defensive Midfield', 'Iraklis'),
        ('Kim', 'Summer', 'Centre-Forward', 'Al-Ahli SFC'),
        ("Landry N'Guémo", 'Summer', 'Defensive Midfield', 'AS Nancy B'),
        ('Manuel da Costa', 'Winter', 'Centre-Back', 'AS Nancy B'),
    } <= incoming
    # Outgoing roles are useful leads. Brison and Chrétien are listed as
    # midfielders on the 2005 match sheets. Verify any secondary roles.
    for name, position in [('Jonathan Brison', 'Left-Back'), ('Mickaël Chrétien Basser', 'Right-Back'),
                           ('Emmanuel Duchemin', 'Defensive Midfield')]:
        assert any(m['player_name'] == name and m['position'] == position
                   and m['transfer_movement'] == 'out' for m in moves)
    raw = Path('src/data/clubManagerEra2005.ts').read_text(encoding='utf8')
    for club, name, pos, age, key in [('AC Ajaccio', 'André Luiz', 'CAM', 30, 66644),
                                      ('Rennes', 'Adailton', 'CB', 21, 66930)]:
        roster = raw.split(f"  '{club}': [", 1)[1].split('],', 1)[0]
        assert f"n: '{name}', p: '{pos}', a: {age}," in roster
        assert 2004 - dates[key].year != age

    # Link only the supported birthday and identity. The price file also
    # contains Anelka on Duchemin's birthday and González on Chrétien's.
    with players.open(encoding='utf8') as src:
        birthdays = {d.isoformat() for d in dates.values()}
        peers = {r['player_id']: r for r in csv.DictReader(src) if r['date_of_birth'][:10] in birthdays}
    basser = peers['16353']
    assert (basser['name'], basser['date_of_birth'][:10], basser['country_of_citizenship'],
            basser['sub_position']) == ('Mickaël Chrétien Basser', dates[30316].isoformat(), 'Morocco', 'Right-Back')
    with values.open(encoding='utf8') as src:
        prices = [r for r in csv.DictReader(src) if r['player_id'] in peers and r['date'] <= '2005-09-01']
    assert {peers[r['player_id']]['name'] for r in prices} == {
        'Nicolas Anelka', 'Mark González', 'Mickaël Chrétien Basser'}
    assert [(r['date'], r['market_value_in_eur']) for r in prices
            if r['player_id'] == '16353'] == [('2004-10-04', '50000')]
    print('Nancy, 34 accepted sheets,', sum(p[3] for p in PLAYERS),
          'starts, two namesakes, one price and one winter promotion.')


    if records:
        check_records(records, sheets, moves, starts, first, players, values, dates)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for option in ('sheets', 'transfers', 'players', 'values'):
        parser.add_argument('--' + option, type=Path, required=True)
    parser.add_argument('--records', type=Path)
    check(**vars(parser.parse_args()))
