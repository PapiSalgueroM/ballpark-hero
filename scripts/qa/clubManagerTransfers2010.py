"""Reconcile the 28 transfers in the September 2010 market update.

Run with the English, Italian and Spanish ewenme/transfers CSV files, then
directories of the ESPN *<game ID>.rows summaries used for Blackpool,
Sunderland, Málaga, Sporting, Racing, Udinese, Bari, Cesena and Bologna.
Each file must include both sides' rosters. A listed substitute proves
matchday registration, not playing time. Check additional roles from starts.
"""
import ast
import csv
import json
import re
import sys
from pathlib import Path

TABLE = Path(__file__).resolve().parents[2] / 'src/data/clubManagerTransfers2010.ts'
CLUBS = {
    'West Bromwich Albion': 'West Brom', 'Wigan': 'Wigan Athletic', 'Wigan Athletic': 'Wigan Athletic',
    'West Ham United': 'West Ham', 'Newcastle United': 'Newcastle', 'Man Utd': 'Manchester United',
    'Man City': 'Manchester City', 'Birmingham': 'Birmingham City', 'Bolton': 'Bolton Wanderers',
    'Blackburn': 'Blackburn Rovers', 'Atlético de Madrid': 'Atlético Madrid', 'Real Zaragoza': 'Zaragoza',
    'RCD Espanyol Barcelona': 'Espanyol', 'Hercules': 'Hércules', 'CA Osasuna': 'Osasuna',
    'RCD Mallorca': 'Mallorca', 'Dep. La Coruña': 'Deportivo La Coruña', 'Deportivo': 'Deportivo La Coruña',
    'Deportivo de La Coruña': 'Deportivo La Coruña', 'UD Almería': 'Almería',
    'US Palermo': 'Palermo', 'US Lecce': 'Lecce',
}
PLAYERS = {'Benjani': 'Benjamin Mwaruwari', 'Raúl Tamudo': 'Tamudo', 'Alexis Ruano': 'Alexis'}
# ESPN athlete ID, match ID
MATCHES = {
    'Paul Scharner': (20451, 293077),
    'Ben Foster': (22777, 292970),
    'Chris Smalling': (123605, 293091),
    'Paul Konchesky': (7686, 293116),
    'Fran Mérida': (92102, 302100),
    'Stephen Ireland': (46525, 292879),
    'Martin Petrov': (10669, 292985),
    'Benjani': (14783, 292977),
    'Steven Reid': (5081, 293141),
    'Lars Jacobsen': (86509, 292861),
    'Dan Gosling': (93325, 293153),
    'Gianni Munari': (87013, 304877),
    'Raúl Tamudo': (10038, 301962),
    'Roberto Soldado': (42042, 301828),
    'Pedro León': (103003, 302116),
    'David Cortés': (24255, 301993),
    'Fernando Soriano': (28582, 302021),
    'Diego Godín': (104564, 301954),
    'Joseba Llorente': (103022, 302122),
    'Nikola Zigic': (86349, 292995),
    'Alexis Ruano': (24903, 302147),
    'Carlos Marchena': (11839, 302129),
    'Filipe Luís': (52994, 301908),
    'Asier Riesgo': (18998, 302021),
    'Aldo Duscher': (12057, 301850),
    'Aritz Aduriz': (24285, 301928),
    'Mario Suárez': (71983, 301917),
    'Javier Arizmendi': (41744, 301826),
    'Yaya Touré': (69277, 293035),
}


def club(label):
    return CLUBS.get(label, re.sub(r'(^FC | FC$| CF$)', '', label))


def movements(paths):
    rows = {}
    for path in paths:
        with path.open() as stream:
            for r in csv.DictReader(stream):
                if r['year'] != '2010' or r['transfer_period'] != 'Summer' or 'loan' in r['fee'].lower():
                    continue
                key = (r['player_name'], club(r['club_name']), club(r['club_involved_name']), r['transfer_movement'])
                if key[0] in MATCHES:
                    assert key not in rows, key
                    rows[key] = (int(r['age']), r['fee'])
    return rows


def check(files, roots):
    rows = movements(files)
    table = ast.literal_eval(re.search(r'const transfers10: readonly Move\[\] = (\[.*?\n\])', TABLE.read_text(), re.S)[1])
    assert len(table) == 28 and {r[0] for r in table} == MATCHES.keys() - {'Gianni Munari'}
    games = {re.search(r'(\d+)\.rows$', f.name)[1]: f for root in roots for f in root.glob('*.rows')}

    def athlete(game, team, player, key=None):
        raw = json.loads(games[str(game)].read_text())
        side, = [s for s in raw['rosters'] if club(s['team']['displayName']) == team]
        name = PLAYERS.get(player, player)
        item, = [p for p in side['roster'] if p['athlete']['fullName'] == name]
        if key:
            assert item['athlete']['id'] == str(key), player
        return item

    starters = 0
    # Include the counterexample. The deal did not put Munari in Palermo's XI.
    for player, _, age, old, new in table + [['Gianni Munari', 'CM', 26, 'Lecce', 'Palermo']]:
        left = rows[player, old, new, 'out']
        joined = rows[player, new, old, 'in']
        assert left == joined and left[0] in (age, age + 1), (player, left, joined)
        key, game = MATCHES[player]
        if player == 'Gianni Munari':
            assert athlete(game, old, player, key)['starter']
        else:
            starters += int(athlete(game, new, player, key)['starter'])
    assert starters == 23
    for player, team, games_used in [
        ('Yaya Touré', 'Manchester City', {293035: 'AM', 293033: 'RM', 292914: 'LM'}),
        ('Diego Seoane', 'Deportivo La Coruña', {302154: 'LB', 302032: 'LB'}),
    ]:
        for game, position in games_used.items():
            row = athlete(game, team, player)
            assert row['starter'] and row['position']['abbreviation'] == position
    print('28 matched moves, 23 starts and five substitutes listed, Munari retained, five role checks')


if __name__ == '__main__':
    arguments = list(map(Path, sys.argv[1:]))
    check(arguments[:3], arguments[3:])
