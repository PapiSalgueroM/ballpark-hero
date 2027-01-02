"""Reconcile all Treviso league starts before updating the 2005 squad.

Use --sheets from clubManagerBackLines2005.py and --transfers with
ewenme/transfers serie-a.csv. Cache the following BDFutbol pages in
--records by file name. Use https://www.bdfutbol.com/es/t/t2005-063033.html,
/es/j/j<ID>.html for the six profiles below and j94116, and /es/p/p.php?id=<match>
as p<match> for the ten dates below. Save the February 1 report as sky from
https://www.skysports.com/football/news/2365663/treviso-sign-sereni.
Use both Lazio and Treviso match files. No network access at runtime.

For the opening check add --players and --values from player-scores v679.
Include each OPENING profile and games 621612, 621647, 621658, 621660,
621707 and 621897. Archive the following pages in --records.
it0 https://it.wikipedia.org/wiki/Treviso_Foot-Ball_Club_1993_2005-2006
it2 https://it.wikipedia.org/wiki/Stefano_Lorenzi
it5 https://it.wikipedia.org/wiki/Daniele_Bellotto
it6 https://it.wikipedia.org/wiki/Andrea_Russotto
en3 https://en.wikipedia.org/wiki/Gustavo_Lazzaretti_de_Araújo
"""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path

from clubManagerBackLines2005 import TEAMS, eleven
from clubManagerSpanishIdentities2005 import page


# ESPN to BDFutbol. The number on a shirt is not an identifier. In the
# same season shirts 1, 7 and 11 pass from one player to another.
IDENTITIES = {
    44323: 96911, 68050: 96941, 14357: 95170, 68046: 96943, 12479: 96124,
    17404: 96415, 38445: 96173, 10986: 95870, 10985: 95863, 40450: 96945,
    12028: 96358, 11954: 95960, 68054: 96980, 68055: 96981, 24239: 96671,
    68044: 96985, 28488: 96942, 28502: 96664, 71632: 97004, 51851: 96890,
    24235: 96944, 24238: 96536, 12038: 95919, 25030: 96012, 8128: 94116,
    10130: 97028, 38387: 97027, 40709: 96853, 104320: 18029,
}
LATE = {
    '196113': (621958, '22/04/2006', 1), '188256': (621959, '30/04/2006', 0),
    '197530': (621978, '07/05/2006', 1), '188284': (621988, '14/05/2006', 0),
}


def sheet(records, game, day, side, keeper=96671):
    path = records / f'p{game}'
    assert day in page(records, path.name)[:60]
    tables = path.read_text(encoding='utf8').split('<table class="taula_estil text-left">')[1:5]
    players = [[int(n) for n in re.findall(r'/j/j(\d+)\.html">', t.split('</table>', 1)[0])] for t in tables]
    assert list(map(len, players)) == [11, 11, 7, 7]
    selected, bench = players[side], players[side + 2]
    assert selected[0] == keeper and len(set(selected + bench)) == 18
    return selected, bench


# ESPN ID, BDFutbol ID, full name, DOB, game name, position, football nation.
OPENING = [
    (44323, 96911, 'Samir Handanović', '14/07/1984', 'Samir Handanović', 'GK', 'Slovenia'),
    (68054, 96980, 'Marcello Cottafava', '08/09/1977', 'Marcello Cottafava', 'CB', 'Italy'),
    (68055, 96981, 'Francesco Parravicini', '31/01/1982', 'Francesco Parravicini', 'CDM', 'Italy'),
    (71632, 97004, 'Carlos Adrián Valdez Suárez', '02/05/1983', 'Carlos Valdez', 'CB', 'Uruguay'),
    (24235, 96944, 'Roberto Chiappara', '08/11/1973', 'Roberto Chiappara', 'RM', 'Italy'),
    (28488, 96942, 'Jehad Muntasser', '26/07/1978', 'Jehad Muntasser', 'RM', 'Libya'),
    (68056, 96621, "Stefano Dall'Acqua", '13/07/1981', "Stefano Dall'Acqua", 'ST', 'Italy'),
    (17404, 96415, 'Luigi Cristiano Beghetto', '06/07/1973', 'Luigi Beghetto', 'ST', 'Italy'),
    (38445, 96173, 'Fabio Gallo', '11/09/1970', 'Fabio Gallo', 'CDM', 'Italy'),
    (68047, 99992, 'Daniele Lorenzini', '20/11/1980', 'Daniele Lorenzini', 'GK', 'Italy'),
    (10986, 95870, 'Antonio Filippini', '03/07/1973', 'Antonio Filippini', 'RM', 'Italy'),
    (68045, 96618, 'Robert Anderson Cavalheiro', '01/04/1983', 'Anderson Cavalheiro', 'LB', 'Brazil'),
    (68044, 96985, 'Alberto Giuliatto', '17/09/1983', 'Alberto Giuliatto', 'LB', 'Italy'),
    (51851, 96890, 'Gustavo Lazzaretti de Araújo', '09/03/1984', 'Gustavo Lazzaretti', 'CB', 'Brazil'),
    (68050, 96941, 'Francesco Galeoto', '17/03/1972', 'Francesco Galeoto', 'RB', 'Italy'),
    (68042, 97052, 'Marco Mallus', '24/01/1982', 'Marco Mallus', 'CB', 'Italy'),
    (14357, 95170, 'Andrea Dossena', '11/09/1981', 'Andrea Dossena', 'LB', 'Italy'),
    (68046, 96943, 'Paolo Hernán Dellafiore', '02/02/1985', 'Paolo Dellafiore', 'CB', 'Italy'),
    (104320, 18029, 'Robert Acquafresca', '11/09/1987', 'Robert Acquafresca', 'ST', 'Italy'),
    (40450, 96945, 'Reginaldo Ferreira da Silva', '31/07/1983', 'Reginaldo', 'ST', 'Brazil'),
    (12028, 96358, 'André Luciano da Silva', '27/04/1981', 'André Pinga', 'CAM', 'Brazil'),
    (40709, 96853, 'Raffaele De Martino', '04/08/1986', 'Raffaele De Martino', 'CDM', 'Italy'),
    (28502, 96664, 'Dino Fava', '16/03/1977', 'Dino Fava', 'ST', 'Italy'),
    (68573, 97048, 'Andrea Russotto', '26/05/1988', 'Andrea Russotto', 'CAM', 'Italy'),
    (24239, 96671, 'Adriano Zancopè', '09/11/1971', 'Adriano Zancopè', 'GK', 'Italy'),
    (12479, 96124, 'Stefano Lorenzi', '18/01/1977', 'Stefano Lorenzi', 'CB', 'Italy'),
    (11954, 95960, 'William Viali', '16/11/1974', 'William Viali', 'CB', 'Italy'),
    (10985, 95863, 'Emanuele Filippini', '03/07/1973', 'Emanuele Filippini', 'CM', 'Italy'),
]


def check_opening(records, players, values, totals, shirts, active, window):
    from datetime import datetime
    data = Path('src/data/clubManagerTreviso2005.ts').read_text(encoding='utf8')
    roster = {row[1] for row in OPENING}
    assert len(roster) == data.count('{ id: ') == 28
    assert sum(totals[k] for k in roster) == 350
    assert set(totals) - roster == {96536, 94116, 97028, 95919, 96012, 97027}
    for espn, bdf, full, dob, name, pos, nation in OPENING:
        assert IDENTITIES.get(espn, bdf) == bdf
        profile = page(records, f'j{bdf}.html')
        assert f'Nombre completo {full} Fecha de nacimiento {dob}' in profile
        assert '2005-06 Treviso 1ª' in profile
        shirt = int(shirts[bdf])
        assert {number for _, number in active[espn]} == {10986: {14, 32}, 11954: {65}}.get(espn, {shirt})
        age = 2004 - int(dob[-4:])
        assert (f'id: {espn}, bdf: {bdf}, shirt: {shirt}, name: {name!r}, '
                f'position: {pos!r}, nation: {nation!r}, age: {age},') in data, name

    # The transfer file labels the two loans in the wrong windows. Match
    # both the club register and the sheets before choosing a start.
    year = page(records, 'it0')
    assert '21 D Gustavo 35 D Stefano Lorenzi [ 33 ] 23 D Marco Mallus' in year
    assert 'Ceduto durante la sessione invernale di calciomercato.' in year
    assert '|2006|→ Pescara|8 (0)' in page(records, 'it2')
    assert '2005–2006 → Treviso (loan) 26 (1)' in page(records, 'en3')
    assert '2004-05 Udinese 1ª' in page(records, 'j96890.html')
    assert '2005-06 Udinese 1ª' not in page(records, 'j96890.html')
    assert 'Bellotto' not in year and '|2005-2006|Portogruaro|12 (0)' in page(records, 'it5')
    assert 'Passa nel 2005 in prestito al Treviso' in page(records, 'it6')
    for game, date, side, keeper, starter in [
        (621612, '28/08/2005', 1, 96911, 96124), (621658, '25/09/2005', 0, 96671, 96124),
        (621707, '30/10/2005', 0, 96671, 96890),
    ]:
        assert starter in sheet(records, game, date, side, keeper)[0]
    assert 99992 in sheet(records, 621647, '21/09/2005', 0)[1]
    assert 96890 in sheet(records, 621660, '01/10/2005', 1)[1]
    assert min(active[51851]) == ('2005-10-01', 21)
    assert ('2006-03-11', 35) in active[12479]
    selected, bench = sheet(records, 621897, '11/03/2006', 1)
    assert 96124 not in selected + bench
    assert '2005-06 Treviso 1ª 28 2 2 2 0 0 0 6 8 0 0 2 180' in page(records, 'j96124.html')
    for name, lender, period, cost in [
        ('Gustavo Lazzaretti', 'Botafogo', 'Winter', 'loan transfer'),
        ('André Pinga', 'Torino', 'Summer', 'loan transfer'),
        ('Andrea Russotto', 'AC Bellinzona', 'Summer', 'Loan fee:€250Th.'),
    ]:
        assert window['Treviso FBC 1993', name, 'in', lender, period, cost] == 1
        assert f"parent: '{lender.removeprefix('AC ')}'" in data
    assert window['Treviso FBC 1993', 'Andrea Dossena', 'in', 'Hellas Verona', 'Summer', '?'] == 1

    # Date alone is insufficient. Dino Fava and other players can have
    # birthdays in common with unrelated players in other countries.
    with players.open(encoding='utf8') as src:
        births = {datetime.strptime(r[3], '%d/%m/%Y').date().isoformat() for r in OPENING}
        matches = {r['player_id']: (r['name'], r['date_of_birth'][:10])
                   for r in csv.DictReader(src) if r['date_of_birth'][:10] in births}
    latest = {}
    with values.open(encoding='utf8') as src:
        for row in csv.DictReader(src):
            key, day = row['player_id'], row['date']
            if key in matches and day < '2005-09-01':
                latest[key] = max(latest.get(key, ('', 0)), (day, int(row['market_value_in_eur'])))
    for pid, name, dob, day, price in [
        ('21863', 'Andrea Dossena', '1981-09-11', '2005-03-30', 600000),
        ('28021', 'Samir Handanovic', '1984-07-14', '2005-02-10', 400000),
        ('28935', 'Paolo Dellafiore', '1985-02-02', '2005-01-11', 50000),
    ]:
        assert matches[pid] == (name, dob)
        assert latest[pid] == (day, price)
        assert f'priceEur: {price}' in data
    assert '35703' not in latest and matches['35703'][0] == 'Robert Acquafresca'
    print('28 players, 350 starts, 68 later starts, three market quotes, three disputed loan windows and a conflicting bench checked.')


def check(sheets, transfers, records, players=None, values=None):
    team = TEAMS['Treviso'][1]
    events = json.loads((sheets / 'Treviso.schedule').read_text())['events']
    assert len(events) == len({event['id'] for event in events}) == 38
    starters, missing, numbers = Counter(), set(), Counter()
    autumn = {96124: [], 96890: []}
    active = {row[0]: [] for row in OPENING}
    for event in events:
        key = event['id']
        game = json.loads((sheets / f'Treviso{key}.rows').read_text())
        status, selected_rows = eleven(game, team)
        for item in game.get('rosters', []):
            if item['team']['id'] != team:
                continue
            for row in item['roster']:
                pid = int(row['athlete']['id'])
                if row.get('active') and pid in active:
                    active[pid].append((event['date'][:10], int(row['jersey'])))
        if key in LATE:
            assert status == 'incomplete'
            missing.add(key)
            continue
        assert status == 'accepted'
        for p in selected_rows:
            athlete = int(p['athlete']['id'])
            numbers[athlete, int(p['jersey'])] += 1
            player = IDENTITIES[athlete]
            starters[player] += 1
            if player in autumn and event['date'][:10] < '2006-01-01':
                autumn[player].append(event['date'][:10])
    assert missing == set(LATE) and sum(starters.values()) == 374
    assert len(starters) == len(IDENTITIES) == 29
    assert numbers[10986, 32] == 1 and numbers[10986, 14] == 23
    assert numbers[10985, 75] == 25 and numbers[11954, 65] == 21
    for game, day, side in LATE.values():
        selected, _ = sheet(records, game, day, side)
        starters.update(selected)

    roster = (records / 't2005-063033.html').read_text(encoding='utf8')
    totals = Counter()
    shirts = {}
    for row in roster.split('<tr')[1:]:
        link = re.search(r"/j/j(\d+)\.html'><span class='font-weight-bold mr-2 float-left'>", row)
        if not link:
            continue
        player = int(link[1])
        fields = re.findall(r'>(\d+)</td>', row[link.end():].split('</tr>', 1)[0])
        if len(fields) < 3:
            continue
        shirts[player] = re.sub('<[^>]+>', '', '<tr' + row.split('</td>', 1)[0]).strip()
        if int(fields[2]):
            totals[player] = int(fields[2])
    assert starters == totals and sum(totals.values()) == 418 and len(totals) == 30
    assert starters[97052] == 1  # Mallus only started in the missing four.
    for key, shirt, full, date in [
        (96911, '1', 'Samir Handanović', '14/07/1984'),
        (95870, '14', 'Antonio Filippini', '03/07/1973'),
        (95863, '75', 'Emanuele Filippini', '03/07/1973'),
        (95960, '55', 'William Viali', '16/11/1974'),
        (97004, '6', 'Carlos Adrián Valdez Suárez', '02/05/1983'),
        (96943, '25', 'Paolo Hernán Dellafiore', '02/02/1985'),
    ]:
        profile = page(records, f'j{key}.html')
        assert f'Nombre completo {full} Fecha de nacimiento {date}' in profile
        assert '2005-06 Treviso 1ª' in profile and shirts[key] == shirt
    person = json.loads((sheets / '71632.dob').read_text())
    assert (person['fullName'], person['displayDOB']) == ('Carlos Adrian Suarez Valdez', '2/5/1983')

    with transfers.open(encoding='utf8') as src:
        window = Counter((r['club_name'], r['player_name'], r['transfer_movement'], r['club_involved_name'],
                          r['transfer_period'], r['fee']) for r in csv.DictReader(src) if r['year'] == '2005')
    club = 'Treviso FBC 1993'
    for player, short, parent, fee in [
        ('Samir Handanovic', 'Udinese', 'Udinese Calcio', 'loan transfer'),
        ('Raffaele De Martino', 'Udinese', 'Udinese Calcio', 'loan transfer'),
        ('Paolo Dellafiore', 'Inter', 'FC Internazionale', 'Loan fee:€600Th.'),
    ]:
        assert window[club, player, 'in', short, 'Summer', fee] == 1
        assert window[parent, player, 'out', 'Treviso', 'Summer', fee] == 1
    assert window[club, 'Samir Handanovic', 'out', 'Udinese', 'Winter', 'End of loanDec 1, 2005'] == 1
    # The club export also conflicts with actual starts for two defenders.
    # Require the contradictory records so a corrected source prompts review.
    assert window[club, 'Stefano Lorenzi', 'out', 'Pescara', 'Summer', 'loan transfer'] == 1
    assert window[club, 'Gustavo Lazzaretti', 'in', 'Botafogo', 'Winter', 'loan transfer'] == 1
    assert (shirts[96124], totals[96124]) == ('35', 2)
    assert (shirts[96890], totals[96890]) == ('21', 22)
    assert sorted(autumn[96124]) == ['2005-08-28', '2005-09-25']
    assert sorted(autumn[96890]) == ['2005-10-30', '2005-11-06', '2005-11-20', '2005-11-27',
                                     '2005-12-10', '2005-12-17', '2005-12-21']
    print('Treviso selected Lorenzi twice and Gustavo seven times before January despite the loan dates.')

    # The end date cannot safely drive a mid-season return.
    for game, date, side in [(621750, '10/12/2005', 1), (621798, '15/01/2006', 1),
                             (621802, '18/01/2006', 0), (621823, '29/01/2006', 0)]:
        _, bench = sheet(records, game, date, side)
        assert 96911 in bench
    # January 29 at Treviso is the last confirmed bench. By February 1
    # the clubs had exchanged keepers on loan. Udinese remained the owner.
    for player, into, sender, lender, destination in [
        ('Samir Handanovic', 'SS Lazio', 'Udinese', 'Udinese Calcio', 'Lazio'),
        ('Matteo Sereni', club, 'Lazio', 'SS Lazio', 'Treviso'),
    ]:
        assert window[into, player, 'in', sender, 'Winter', 'loan transfer'] == 1
        assert window[lender, player, 'out', destination, 'Winter', 'loan transfer'] == 1
    news = page(records, 'sky')
    assert '2006-02-01' in (records / 'sky').read_text(encoding='utf8')
    assert 'Matteo Sereni in a six-month loan deal' in news
    assert 'Samir Handanovic provide cover at Lazio' in news
    assert '2005-06 Lazio 1ª 21 1 1 1 0 0 0 2 3' in page(records, 'j96911.html')
    assert '2005-06 Treviso 1ª 30 7 7' in page(records, 'j94116.html')
    for game, date in [(621837, '05/02/2006'), (621848, '08/02/2006')]:
        selected, bench = sheet(records, game, date, 1, keeper=94116)
        assert 96911 not in selected + bench
    lazio = TEAMS['Lazio'][1]
    events = json.loads((sheets / 'Lazio.schedule').read_text())['events']
    registrations = []
    for event in sorted(events, key=lambda e: e['date']):
        game = json.loads((sheets / ('Lazio' + event['id'] + '.rows')).read_text())
        for p in next((r['roster'] for r in game['rosters'] if r['team']['id'] == lazio), []):
            if p['athlete']['id'] == '44323' and p.get('active'):
                registrations.append((event['date'][:10], p['jersey'], p['starter']))
    assert registrations == [('2006-04-09', '24', False), ('2006-05-07', '24', False), ('2006-05-14', '24', True)]
    if players or values:
        assert players and values
        check_opening(records, players, values, totals, shirts, active, window)
    print('The two keeper loans changed between the January 29 game and the February 1 report.')
    print('Treviso has 374 accepted starts and 44 additional starts. All 418 match the register.')
    print('Three summer loans match. Four later benches conflict with the Handanović return date.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for flag in ('--sheets', '--transfers', '--records'):
        parser.add_argument(flag, type=Path, required=True)
    parser.add_argument('--players', type=Path)
    parser.add_argument('--values', type=Path)
    check(**vars(parser.parse_args()))
