"""Compare the September 2015 roster to player-scores v679.

Run from the repository root. Pass the CSV folder used by
clubManagerBackLines2015.py. A league sheet supports a player's connection
to a club, not necessarily registration on 1 September. A missing match is a
research lead, never a reason to move, remove or fabricate a player.
"""
import argparse
import csv
from collections import Counter, defaultdict
from datetime import date
import json
from pathlib import Path
import subprocess

from clubManagerBackLines2020 import rows

# Match-day club IDs, independent of a player's most recent employer.
LEAGUES = {'IT1': {'5': 'AC Milan',
         '800': 'Atalanta',
         '1025': 'Bologna',
         '4102': 'Carpi',
         '862': 'Chievo Verona',
         '749': 'Empoli',
         '430': 'Fiorentina',
         '8970': 'Frosinone',
         '252': 'Genoa',
         '276': 'Hellas Verona',
         '46': 'Inter Milan',
         '506': 'Juventus',
         '398': 'Lazio',
         '6195': 'Napoli',
         '458': 'Palermo',
         '12': 'Roma',
         '1038': 'Sampdoria',
         '6574': 'Sassuolo',
         '416': 'Torino',
         '410': 'Udinese'},
 'FR1': {'1420': 'Angers',
         '595': 'Bastia',
         '40': 'Bordeaux',
         '1162': 'Caen',
         '3558': 'GFC Ajaccio',
         '855': 'Guingamp',
         '1082': 'Lille',
         '1158': 'Lorient',
         '1041': 'Lyon',
         '244': 'Marseille',
         '162': 'Monaco',
         '969': 'Montpellier',
         '995': 'Nantes',
         '417': 'Nice',
         '583': 'PSG',
         '1421': 'Reims',
         '273': 'Rennes',
         '618': 'Saint-Étienne',
         '415': 'Toulouse',
         '1095': 'Troyes'},
 'GB1': {'11': 'Arsenal',
         '405': 'Aston Villa',
         '989': 'Bournemouth',
         '631': 'Chelsea',
         '873': 'Crystal Palace',
         '29': 'Everton',
         '1003': 'Leicester City',
         '31': 'Liverpool',
         '281': 'Manchester City',
         '985': 'Manchester United',
         '762': 'Newcastle',
         '1123': 'Norwich City',
         '180': 'Southampton',
         '512': 'Stoke City',
         '289': 'Sunderland',
         '2288': 'Swansea City',
         '148': 'Tottenham',
         '1010': 'Watford',
         '984': 'West Brom',
         '379': 'West Ham'},
 'ES1': {'621': 'Athletic Club',
         '13': 'Atlético Madrid',
         '131': 'Barcelona',
         '940': 'Celta Vigo',
         '897': 'Deportivo La Coruña',
         '1533': 'Eibar',
         '714': 'Espanyol',
         '3709': 'Getafe',
         '16795': 'Granada',
         '472': 'Las Palmas',
         '3368': 'Levante',
         '1084': 'Málaga',
         '367': 'Rayo Vallecano',
         '150': 'Real Betis',
         '418': 'Real Madrid',
         '681': 'Real Sociedad',
         '368': 'Sevilla',
         '2448': 'Sporting Gijón',
         '1049': 'Valencia',
         '1050': 'Villarreal'},
 'L1': {'167': 'Augsburg',
        '15': 'Bayer Leverkusen',
        '27': 'Bayern Munich',
        '16': 'Borussia Dortmund',
        '105': 'Darmstadt',
        '24': 'Eintracht Frankfurt',
        '18': 'Gladbach',
        '41': 'Hamburg',
        '42': 'Hannover 96',
        '44': 'Hertha BSC',
        '533': 'Hoffenheim',
        '4795': 'Ingolstadt',
        '3': 'Köln',
        '39': 'Mainz',
        '33': 'Schalke 04',
        '79': 'Stuttgart',
        '86': 'Werder Bremen',
        '82': 'Wolfsburg'}}
CUTOFF = '2015-09-01'


def edition(revision=20150903):
    # Read the same published roster API as the game, before simulated deals.
    program = """
import { build } from 'esbuild';
const out = await build({
  stdin: { resolveDir: process.cwd(), contents:
    "export { ensureAllEraRosters, eraRosters } from './src/lib/clubManagerEras';" },
  format: 'esm', platform: 'node', write: false, bundle: true,
});
const game = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
console.log(JSON.stringify(game.eraRosters('era2015', Number(process.argv[2]))));
"""
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-', str(revision)], input=program.encode()))


def league_sheets(folder):
    club_at = {team: code for code, teams in LEAGUES.items() for team in teams}
    games, played = defaultdict(dict), set()
    for r in rows(folder, 'appearances'):
        club, match, day = r['player_club_id'], r['game_id'], r['date']
        if club_at.get(club) == r['competition_id'] and '2015-08-01' <= day < '2016-06-01':
            assert games[club].setdefault(match, day) == day
            played.add((club, match, r['player_id']))
    assert games.keys() == club_at.keys()
    pairings = Counter()
    for club, matches in games.items():
        assert len(matches) == (34 if club_at[club] == 'L1' else 38), club
        pairings.update(matches.keys())
    assert len(pairings) == 1826 and set(pairings.values()) == {2}
    lineups, names, first, starters = set(), {}, {}, Counter()
    unconfirmed = set()
    for r in rows(folder, 'game_lineups'):
        club, match, pid = r['club_id'], r['game_id'], r['player_id']
        if club not in games or match not in games[club]:
            continue
        key = (club, match, pid)
        assert key not in lineups and games[club][match] == r['date'], key
        lineups.add(key)
        assert names.setdefault(pid, r['player_name']) == r['player_name'], pid
        first[club, pid] = min(first.get((club, pid), r['date']), r['date'])
        if r['type'] == 'starting_lineup':
            if key not in played:
                unconfirmed.add(key)
            starters[club, match] += 1
        else:
            assert r['type'] == 'substitutes'
    assert starters == Counter({(c, g): 11 for c, days in games.items() for g in days})
    # All 22 Susaeta starts appear in game_lineups but have no corresponding
    # appearance in v679. Keep the anomaly explicit down to the game ID.
    # Do not infer minutes played or silently exempt an entire club or player.
    gaps = ('2594471 2594495 2594516 2594527 2594537 2594548 2594558 2594590 '
            '2594610 2594629 2594648 2594675 2594696 2594717 2594738 2594748 '
            '2594759 2594780 2594790 2594809 2594828 2594847').split()
    assert names['54245'] == 'Markel Susaeta'
    assert unconfirmed == {('621', match, '54245') for match in gaps}, unconfirmed
    print(len(unconfirmed), 'Athletic Club starts without a corresponding appearance for Markel Susaeta')
    print(len(pairings), 'games,', len(starters), 'team sheets,', sum(starters.values()), 'starters')
    return names, first


def arsenal(folder, squad, unmatched, first):
    # The game used to import both clubs under a shared market name. Pin
    # this diagnosis to 20150903 so a later correction cannot rewrite it.
    ledger = json.loads(Path('scripts/data/clubNamesakes1584/arsenalLedger.json').read_text())
    assert ledger['namesake'] == 'Arsenal de Sarandí'
    verdicts = {}
    for player in squad:
        for row in ledger['men']:
            if (row['name'] == player['n'] and 2015 - player['a'] in row['birthYears']
                    and 2015 in row['rowYears']):
                assert row['name'] not in verdicts
                verdicts[row['name']] = row['verdict']
                if row['verdict'] == 'sarandi':
                    assert len(set(row['hosts']['sarandi'])) >= 2 and not row['hosts']['london']
    assert {p for p, v in verdicts.items() if v == 'london'} == {'Alexis Sánchez', 'David Ospina'}
    wrong = {p for p, v in verdicts.items() if v == 'sarandi'}
    assert len(wrong) == 8 and unmatched == wrong | {'Serge Gnabry'}, unmatched
    moves = {(r['transfer_date'], r['from_club_id'], r['to_club_id'])
             for r in rows(folder, 'transfers') if r['player_id'] == '159471'}
    assert {('2015-08-07', '11', '984'), ('2016-02-01', '984', '11')} <= moves
    assert '2015-08-07' <= first['984', '159471'] < '2016-02-01'
    print('Arsenal de Sarandí in the London squad', ', '.join(sorted(wrong)))
    print('Gnabry on loan at West Brom from 7 August 2015 to 1 February 2016')


def transfers(path, squads, missing, first):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        register = {(r['club_name'], r['player_name'], r['club_involved_name'], r['transfer_movement'],
                     r['year'], r['transfer_period'], r['fee']) for r in csv.DictReader(stream)}
    clubs = {name: code for group in LEAGUES.values() for code, name in group.items()}
    conflicts = [
        ('Gabriel Paulista', '149498', 'Villarreal', 'Arsenal', 'Villarreal', '€15.00m'),
        ('Joel Campbell', '131248', 'Villarreal', 'Arsenal', 'Villarreal', 'End of loanJun 30, 2015'),
        ('Rickie Lambert', '49655', 'Liverpool', 'West Brom', 'Liverpool', '€4.20m'),
        ('Jonny Evans', '42412', 'Manchester United', 'West Brom', 'Man Utd', '€8.30m'),
        ('Serge Gnabry', '159471', 'Arsenal', 'West Brom', 'Arsenal', 'loan transfer'),
    ]
    for player, pid, source, dest, club, fee in conflicts:
        assert [c for c in squads for r in squads[c] if r['n'] == player] == [source], player
        assert (clubs[dest], pid) in first and (clubs[source], pid) not in first
        team = 'Arsenal FC' if dest == 'Arsenal' else 'West Bromwich Albion'
        season = ('2014', 'Winter') if player == 'Gabriel Paulista' else ('2015', 'Summer')
        assert (team, player, club, 'in', *season, fee) in register, player
        print('Registration conflict', player, source, 'to', dest)
    exits = {'Graham Dorrans': 'Norwich', 'Youssouf Mulumbu': 'Norwich',
             'Sebastián Blanco': 'San Lorenzo', 'Georgios Samaras': 'Without Club'}
    assert missing['West Brom'] == exits.keys()
    for player, destination in exits.items():
        assert any(r[:6] == ('West Bromwich Albion', player, destination, 'out', '2015', 'Summer')
                   for r in register), player
    # A player can have an August sheet and still leave by the deadline.
    # Cross-check the register even for players with matching age and name.
    carried = {r['n'] for r in squads['West Brom']}
    departures = {r[1] for r in register if r[0] == 'West Bromwich Albion' and r[1] in carried
                  and r[3:6] == ('out', '2015', 'Summer') and not r[6].startswith('End of loan')}
    assert departures == exits.keys() | {'Joleon Lescott', 'Brown Ideye'}, departures
    for name, pid, destination in [('Joleon Lescott', '4241', 'Aston Villa'), ('Brown Ideye', '64308', 'Olympiacos')]:
        assert first['984', pid] == '2015-08-10'
        assert any(r[:6] == ('West Bromwich Albion', name, destination, 'out', '2015', 'Summer')
                   for r in register), name
    assert first['405', '4241'] > CUTOFF
    assert ('Aston Villa', 'Joleon Lescott', 'West Brom', 'in', '2015', 'Summer', '€1.40m') in register
    assert ('West Bromwich Albion', 'James McClean', 'Wigan', 'in', '2015', 'Summer', '€2.10m') in register
    assert first['984', '85935'] == '2015-08-10' and 'James McClean' not in carried
    print('West Brom summer exits to resolve', ', '.join(sorted(departures)))


def audit(folder, verbose, england):
    squads = edition()
    teams = {code: name for league in LEAGUES.values() for code, name in league.items()}
    assert len(teams) == len(squads) == 98 and set(teams.values()) == squads.keys()
    names, first = league_sheets(folder)
    profiles = {r['player_id']: r for r in rows(folder, 'players') if r['player_id'] in names}
    by_name = defaultdict(set)
    for club, pid in first:
        by_name[club, names[pid]].add(pid)
        if pid in profiles:
            by_name[club, profiles[pid]['name']].add(pid)
    found, counts = set(), Counter()
    missing = defaultdict(set)
    checks = {'GFC Ajaccio': (19, 2), 'Angers': (21, 2), 'Nantes': (20, 3), 'Darmstadt': (7, 1)}
    for team, club in sorted(teams.items(), key=lambda row: row[1]):
        status = Counter()
        for player in squads[club]:
            candidates = by_name[team, player['n']]
            if not candidates:
                reason = 'no name match'
                missing[club].add(player['n'])
            elif len(candidates) != 1:
                reason = 'ambiguous'
            else:
                pid, = candidates
                assert (team, pid) not in found, (club, pid)
                found.add((team, pid))
                dob = profiles.get(pid, {}).get('date_of_birth')
                if not dob:
                    reason = 'birth date missing'
                else:
                    birth = date.fromisoformat(dob[:10])
                    age = 2015 - birth.year - int((birth.month, birth.day) > (1, 1))
                    if age != player['a']:
                        reason = 'age mismatch'
                    elif first[team, pid] > CUTOFF:
                        reason = 'later sheet'
                    else:
                        reason = 'opening sheet'
            status[reason] += 1
            if verbose and reason != 'opening sheet':
                print(club, player['n'], reason, sorted(candidates))
        counts.update(status)
        if club in checks:
            early, late = checks[club]
            assert status == Counter({'opening sheet': early, 'later sheet': late}), (club, status)
            print(club, dict(status))
    arsenal(folder, squads['Arsenal'], missing['Arsenal'], first)
    if england:
        transfers(england, squads, missing, first)
    assert counts == Counter({'opening sheet': 1305, 'later sheet': 223,
                              'birth date missing': 2, 'no name match': 244}), counts
    print(sum(counts.values()), 'records', dict(counts))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--verbose', action='store_true')
    parser.add_argument('--england', type=Path, help='ewenme/transfers premier-league.csv')
    args = parser.parse_args()
    audit(args.directory, args.verbose, args.england)
