"""2005/06 Serie A sheet checks for Siena, Cagliari and Livorno.

Use --records with the BDFutbol and ESPN files as for Messina. The club
and team numbers are in CLUBS. Save it.wikipedia.org/wiki/Cagliari_Calcio_2005-2006
as itCagliari.gz. With --transfers (serie-a.csv), also supply the Italian
Livorno season as itLivorno.gz and BDFutbol Reggina (3007) and Lazio
(3018) registers, each player's profile and the 38 league games. --profiles checks Cagliari athlete JSON and
the Italian Pani and Tomasig profiles. These are season observations, not summer transfers.
"""
import argparse
import csv
import json
from datetime import datetime
from collections import Counter
from pathlib import Path

from clubManagerBackLines2005 import eleven
from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets

# BDFutbol profile and ESPN team, season totals for players, starts,
# appearances from the bench and unused substitutes, then early players.
CLUBS = {
    'Siena': (3026, '2735', (29, 418, 110, 153), 23),
    'Cagliari': (3031, '2925', (25, 418, 102, 164), 21),
    'Livorno': (3029, '2926', (30, 418, 101, 165), 24),
}
# Never join on shirt number. Paro and Volpato both appear under shirt 11
# in parts of the ESPN feed. A negative ID retains the unmatched report.
IDENTITIES = {
    'Siena': {
        '10010': 95933, '10026': 96412, '104452': 96958, '11007': 95843, '11897': 96100,
        '11912': 95890, '11919': 96411, '11950': 95836, '12027': 96304, '12396': 95977,
        '13733': 97031, '14329': 95850, '24380': 95886, '24980': 96609, '28014': 96643,
        '28463': 96720, '28492': 96639, '28511': 96782, '31185': 96959, '38490': 5024,
        '44676': 96181, '44710': 97032, '47002': 95880, '68049': 90859, '68267': 96988,
        '68586': 93132, '76571': 97060, '76572': 97059, '9160': 96041,
    },
    'Cagliari': {
        '11902': 96376, '11984': 95950, '11990': 96101, '12953': 4049, '21002': 12655,
        '24406': 96792, '28002': 95809, '28449': 96960, '28517': 96799, '28527': 96962,
        '28546': 96631, '28562': 575, '29009': 96972, '29178': 96794, '30229': 2074,
        '30678': 96816, '30930': 96874, '38022': 96135, '38572': 96797, '44366': 96833,
        '44703': 96961, '45396': 97022, '45397': 96923, '48742': 96922, '65401': 90855,
    },
    'Livorno': {
        '10030': 96336, '10035': 96306, '10580': 1055, '11988': 95961, '12019': 96302,
        '12946': 803, '13418': 96080, '13750': 96628, '14148': 96388, '14343': 96548,
        '14388': 464, '16790': 6847, '24381': 95879, '24400': 96549, '28371': 96772,
        '28378': 96819, '28447': 96624, '29189': 97038, '30219': 96642, '40330': 96770,
        '41452': 96925, '44372': 92786, '52138': 96901, '68247': 96926, '68248': -68248,
        '68249': 99968, '69114': 97036, '75610': 99966, '77672': 99967, '77673': 99969,
    },
}
# ESPN then BDFutbol. S starts, U comes on, B is unused, - is absent.
DIFFERENCES = {
    'Siena': {
        '188062': (621767, {5024: 'US', 95886: 'BU', 96041: 'S-', 96412: '-S'}),
        '188260': (621962, {95933: 'US', 95977: 'BU', 96100: 'US', 96181: 'US', 96959: 'BU', 97031: 'BU'}),
        '188274': (621977, {95836: 'US', 95850: 'US', 96100: 'US', 97031: 'BU', 97059: 'BU', 97060: 'BU'}),
        '188279': (621984, {93132: 'BU', 95850: 'US', 96181: 'US', 97031: 'US', 97059: 'BU', 97060: 'BU'}),
        '196116': (621957, {95836: 'US', 95850: 'BU', 95933: 'BU', 96100: 'BU', 96412: 'US', 97031: 'US'}),
    },
    'Cagliari': {
        '188023': (621730, {96101: '-S', 96816: 'S-'}),
        '188054': (621759, {96631: 'B-', 97022: '-B'}),
        '188262': (621966, {96135: 'US', 96376: 'BU', 96631: 'BU', 96874: 'US', 96960: 'BU', 96962: 'US'}),
        '188266': (621969, {96376: 'BU', 96631: 'US', 96874: 'US', 96923: 'BU', 96960: 'BU', 96962: 'US'}),
        '188276': (621981, {575: 'US', 2074: 'BU', 96101: 'US', 96376: 'BU', 96792: 'BU', 96833: 'US'}),
        '195606': (621890, {96833: 'B-', 96923: '-B', 97022: '-B'}),
        '196109': (621949, {575: 'BU', 96376: 'BU', 96833: 'US', 96962: 'US'}),
    },
    'Livorno': {
        '187936': (621643, {-68248: 'B-', 95961: '-B'}),
        '187994': (621702, {96624: 'B-', 97038: '-B'}),
        '188140': (621843, {96901: '-B', 99966: 'B-'}),
        '188198': (621902, {96925: 'BU'}),
        '188239': (621943, {1055: 'BU'}),
        '188261': (621964, {6847: 'BU', 96302: 'US', 96624: 'US', 96772: 'BU', 96901: 'BU', 96925: 'US'}),
        '188273': (621976, {1055: 'BU', 95879: 'US', 95961: 'US', 96642: 'BU', 96772: 'BU', 96901: 'US'}),
        '188279': (621984, {6847: 'BU', 92786: 'US', 96548: 'US', 96642: 'BU', 96901: 'BU', 97038: 'US'}),
        '196114': (621954, {95961: 'US', 96080: 'BU', 96548: 'US', 96772: 'BU', 96901: 'BU', 96925: 'US'}),
    },
}
INCOMPLETE = {
    'Siena': {'188279', '188274', '188260', '196116', '188163', '188062', '187969'},
    'Cagliari': {'188276', '188266', '188262', '196109'},
    'Livorno': {'188279', '188273', '188261', '196114'},
}


def check(records, club):
    profile, team_id, totals, early = CLUBS[club]
    shirts, counts = recorded_players(records, club, profile)
    sheets = recorded_sheets(records, club, shirts)
    identities = IDENTITIES[club]
    assert set(shirts) - set(identities.values()) == ({90858} if club == 'Livorno' else set())
    assert len(identities) == len(set(identities.values()))
    for key, expected in counts.items():
        count = Counter(players.get(key) for _, players in sheets.values())
        assert (count['S'], count['U'], count['B']) == expected, (club, key)
    assert (len(shirts), *map(sum, zip(*counts.values()))) == totals
    assert len({k for day, (_, players) in sheets.items() if day < '2005-10' for k in players}) == early
    events = json.loads((records / (club + '.schedule')).read_text())['events']
    assert len(events) == len({event['id'] for event in events}) == len(sheets) == 38
    # Match 621890 started on 12 March and was completed on the 22nd.
    # Keep both source dates and require the same matchup and event.
    by_date = {event['date'][:10] for event in events}
    if club == 'Cagliari':
        assert by_date - sheets.keys() == {'2006-03-22'} and sheets.keys() - by_date == {'2006-03-12'}
        assert 'continuata e conclusa il 22 marzo 2006' in plain(read_gzip(records / 'itCagliari.gz'))
        assert 'Cagliari - Fiorentina' in plain(read_gzip(records / 'p621890.html.gz'))
    else:
        assert by_date == sheets.keys()
    differences, incomplete, repeated, seen = {}, set(), {}, set()
    for event in events:
        key = event['id']
        day = event['date'][:10]
        if key == '195606':
            assert club == 'Cagliari' and day == '2006-03-22' and event['name'] == 'Fiorentina at Cagliari'
            day = '2006-03-12'
        match, squad = sheets[day]
        assert match not in seen
        seen.add(match)
        raw = json.loads((records / f'{club}{key}.rows').read_text())
        verdict, _ = eleven(raw, team_id)
        if verdict == 'incomplete':
            incomplete.add(key)
        else:
            assert verdict == 'accepted'
        team, = [r for r in raw['rosters'] if r['team']['id'] == team_id]
        active = [p for p in team['roster'] if p.get('active')]
        if club == 'Siena' and key in {'188163', '187969'}:
            assert len(active) == 18 and all(p['athlete']['id'] == '196222' for p in active)
            repeated[key] = match
            continue
        reported = {identities[p['athlete']['id']]: 'S' if p.get('starter') else
                    'U' if p.get('subbedIn') else 'B' for p in active}
        assert len(reported) == len(active)
        diff = {p: reported.get(p, '-') + squad.get(p, '-') for p in reported.keys() | squad.keys()
                if reported.get(p) != squad.get(p)}
        if diff:
            differences[key] = match, diff
    assert incomplete == INCOMPLETE[club] and differences == DIFFERENCES[club]
    assert repeated == ({'188163': 621868, '187969': 621678} if club == 'Siena' else {})
    print(club, len(seen), 'fixtures,', early, 'players listed through September,', len(incomplete),
          'incomplete ESPN feeds,', len(differences), 'differences and', len(repeated), 'repeated ID sheets.')


def check_deadline(records, transfers):
    """Match transfers against each side's first and last team sheet."""
    with transfers.open(encoding='utf8') as src:
        moves = {(p['club_name'], p['year'], p['transfer_period'], p['player_name'], p['transfer_movement'],
                  p['club_involved_name'], p['fee']) for p in csv.DictReader(src)}
    sheets = {}
    shirts = {}
    opponents = {'Reggina': (3007, 34, 106, 160), 'Lazio': (3018, 37, 107, 159)}
    for club in (*CLUBS, *opponents):
        team = (opponents.get(club) or CLUBS[club])[0]
        shirts[club], totals = recorded_players(records, club, team)
        sheets[club] = recorded_sheets(records, club, shirts[club])
        if club in opponents:
            _, players, subs, unused = opponents[club]
            assert len(shirts[club]) == players
            assert tuple(map(sum, zip(*totals.values()))) == (418, subs, unused)
            assert len(sheets[club]) == 38
            for key, expected in totals.items():
                counts = Counter(line.get(key) for _, line in sheets[club].values())
                assert (counts['S'], counts['U'], counts['B']) == expected, (club, key)

    def days(club, key):
        return sorted(day for day, (_, line) in sheets[club].items() if key in line)

    for key, old, new, old_shirt, new_shirt, first, count in [
        (95880, 'Siena', 'Reggina', 35, 10, '2005-09-11', 32),
        (96336, 'Livorno', 'Reggina', 5, 13, '2005-09-11', 34),
        (96770, 'Livorno', 'Lazio', 3, 16, '2005-09-21', 16),
    ]:
        assert shirts[old][key] == old_shirt and shirts[new][key] == new_shirt
        assert days(old, key) == ['2005-08-28' if old == 'Siena' else '2005-08-27']
        subsequent = days(new, key)
        assert len(subsequent) == count and subsequent[0] == first
        assert set(c for c in sheets if key in shirts[c]) == {old, new}
    print('Three opening-week changes cross-checked with 38 Reggina and 38 Lazio fixtures.')

    # A first appearance in September rules out the winter date in the
    # transfer export. Lucarelli and the winter arrival Argilli reused 5.
    livorno = plain(read_gzip(records / 'itLivorno.gz'))
    summer = livorno[livorno.rindex('Sessione estiva'):livorno.rindex('Sessione invernale')]
    assert 'D Alessandro Lucarelli Reggina definitivo' in summer
    assert ('AS Livorno', '2005', 'Winter', 'Alessandro Lucarelli', 'out', 'Reggina', '?') in moves
    assert shirts['Livorno'][96642] == 5 and days('Livorno', 96642)[0] == '2006-02-05'
    assert ('AS Livorno', '2005', 'Summer', 'Andrea Giallombardo', 'out', 'Lazio', 'loan transfer') in moves
    assert ('SS Lazio', '2006', 'Summer', 'Andrea Giallombardo', 'out', 'AS Livorno',
            'End of loanJun 30, 2006') in moves
    # Rodolpho did not appear in a league squad, and the export labels
    # a December 2005 expiry as summer 2006. Preserve both fields.
    assert 'A Zé Rodolpho Juventude prestito' in summer and not days('Livorno', 90858)
    assert ('AS Livorno', '2006', 'Summer', 'Zé Rodolpho', 'out', 'Juventude',
            'End of loanDec 31, 2005') in moves
    assert 'C Giuseppe Colucci Reggina definitivo' in summer
    assert ('AS Livorno', '2005', 'Summer', 'Giuseppe Colucci', 'in', 'Hellas Verona', 'loan transfer') in moves
    assert ('AS Livorno', '2006', 'Summer', 'Giuseppe Colucci', 'out', 'Hellas Verona',
            'End of loanJun 30, 2006') in moves
    print('Livorno conflicts retained for Lucarelli, Rodolpho and Colucci.')

    early = {k for day, (_, line) in sheets['Cagliari'].items() if day < '2005-10' for k in line}
    assert len(early) == 21
    assert shirts['Cagliari'].keys() - early == {12655, 97022, 95950, 96874}
    cagliari = plain(read_gzip(records / 'itCagliari.gz'))
    for key, name, origin, role in [(12655, 'Joe Bizera', 'Peñarol', '2 D'), (97022, 'Andrea Cocco', 'Cagliari U19', '19 A')]:
        assert days('Cagliari', key)[0] == '2005-11-20' and role + ' ' + name in cagliari
        assert any(move[:6] == ('Cagliari Calcio', '2005', 'Summer', name, 'in', origin) for move in moves)
    for name in ('Antonio Chimenti', 'Michele Ferri', 'Jaime Penedo'):
        assert any(move[:5] == ('Cagliari Calcio', '2005', 'Winter', name, 'in') for move in moves)
    assert ('Cagliari Calcio', '2005', 'Summer', 'Fabián Carini', 'in', 'Inter', 'loan transfer') in moves
    assert ('FC Internazionale', '2005', 'Summer', 'Fabián Carini', 'out', 'Cagliari Calcio', 'loan transfer') in moves
    assert ('Cagliari Calcio', '2006', 'Summer', 'Fabián Carini', 'out', 'Inter', 'End of loanJun 30, 2006') in moves
    print('Cagliari has 21 early players and two November debuts with summer evidence. Carini is on loan from Inter.')


def check_cagliari_profiles(records, profiles):
    """Require explicit evidence for every disagreement before using a birthday."""
    disagreements = {}
    for pid, key in IDENTITIES['Cagliari'].items():
        profile = json.loads((profiles / f'{pid}.json').read_text())
        assert str(profile['id']) == pid
        bio = plain(read_gzip(records / f'j{key}.html.gz'))
        dob = datetime.strptime(bio.split('Fecha de nacimiento ')[1][:10], '%d/%m/%Y').date()
        reported = datetime.strptime(profile['displayDOB'], '%d/%m/%Y').date()
        if dob != reported:
            disagreements[key] = pid, profile['displayName'], str(dob), str(reported)
    assert disagreements == {
        96922: ('48742', 'Fabio Vignati', '1984-03-06', '1984-06-03'),
        96923: ('45397', 'Claudio Pani', '1986-03-11', '1986-11-03'),
        96962: ('28527', 'Andrea Capone', '1981-01-08', '2002-03-18'),
        90855: ('65401', 'Luca Tomasig', '1983-11-03', '1983-03-11'),
        96874: ('30930', 'Michele Ferri', '1981-05-29', '1981-05-28'),
    }
    # Three date reversals do not imply one blanket fix. Pani agrees
    # with the register, Tomasig with the athlete feed. The Capone
    # athlete profile belongs to a namesake born three years before kickoff.
    assert 'Claudio Pani ( Cagliari , 11 marzo 1986' in plain(read_gzip(profiles / 'itClaudio_Pani.gz'))
    assert 'Luca Tomasig ( Gorizia , 11 marzo 1983' in plain(read_gzip(profiles / 'itLuca_Tomasig.gz'))
    capone = plain(read_gzip(records / 'j96962.html.gz'))
    assert 'Nombre completo Andrea Capone Fecha de nacimiento 08/01/1981' in capone
    assert '2005-06 Cagliari 1ª' in capone and '2006-07 Cagliari 1ª' in capone
    print('25 Cagliari profiles. Five birth dates differ, including one namesake.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records', type=Path, required=True)
    parser.add_argument('--transfers', type=Path)
    parser.add_argument('--profiles', type=Path)
    args = parser.parse_args()
    for name in CLUBS:
        check(args.records, name)
    if args.transfers:
        check_deadline(args.records, args.transfers)
    if args.profiles:
        check_cagliari_profiles(args.records, args.profiles)
