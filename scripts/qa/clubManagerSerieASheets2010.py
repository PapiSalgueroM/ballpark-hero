"""Check the five remaining incomplete 2010 Serie A lineups.

Use a directory as in clubManagerSerieA2010.py, with the prefixes, BDFutbol
team codes and ESPN team IDs below. Team appearances prove roles only.
Check summer registration separately before changing a squad.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

from clubManagerBackLines2010 import sheet
from clubManagerMessina2005 import plain, read_gzip, recorded_players, recorded_sheets

CLUBS = {
    'Udinese': (3005, '118', 31, (418, 100, 166)),
    'ChievoVerona': (3022, '238', 33, (418, 114, 152)),
    'Parma': (3013, '115', 34, (418, 100, 166)),
    'Bologna': (3010, '107', 29, (418, 111, 155)),
    'Bari': (3001, '106', 39, (418, 110, 156)),
}

# ESPN athlete to BDFutbol player. Bentivoglio and Pulzetti played for
# both Chievo and Bari. Match each appearance separately at each club.
PLAYERS = {
    9863: 96237, 10030: 96336, 11012: 1881, 11018: 94482, 11890: 96039, 11904: 96179, 11911: 318,
    11982: 96265, 12012: 96167, 13218: 96443, 13421: 96380, 13425: 92889, 14110: 96557, 14148:
    96388, 18860: 95040, 19101: 96711, 19583: 96553, 24096: 97579, 24102: 96538, 24228: 96520,
    25296: 94364, 28358: 96169, 28402: 97083, 28493: 96748, 28511: 96782, 28978: 96777, 29204:
    96808, 30073: 96346, 31049: 96997, 31462: 96991, 33440: 96865, 33627: 97602, 33628: 90778,
    36841: 96916, 38572: 96797, 38989: 96736, 40863: 96950, 41349: 96706, 41452: 96925, 41558:
    96966, 41781: 96903, 43109: 96756, 43430: 97621, 44323: 96911, 46044: 97576, 46175: 96862,
    46308: 97348, 56736: 97000, 57155: 95369, 67718: 96964, 67726: 97662, 68046: 96943, 68066:
    96954, 68251: 96971, 68253: 96576, 68579: 1429, 69369: 97225, 69588: 97674, 71224: 97512,
    71537: 97001, 73101: 13749, 74381: 97145, 76887: 97684, 84504: 96148, 84884: 97698, 85111:
    97633, 85210: 97578, 86273: 97615, 86367: 4077, 86369: 95601, 86610: 94952, 86904: 97103,
    87322: 97634, 87480: 95074, 89230: 96881, 91688: 96591, 91723: 96516, 92055: 13710, 93816:
    95001, 95570: 97169, 97993: 97412, 101441: 97535, 101534: 97399, 101879: 300752, 102402: 97617,
    104336: 97202, 104345: 97258, 104374: 96276, 104404: 96623, 104416: 4854, 104452: 96958,
    104470: 97220, 104475: 18051, 104476: 97209, 104478: 97286, 104970: 97215, 104976: 97265,
    105234: 97683, 105721: 97380, 113468: 97653, 113574: 97296, 113754: 97405, 113899: 97279,
    114589: 97500, 114606: 97575, 116098: 97695, 118986: 97510, 119586: 97629, 120642: 97353,
    120647: 97389, 120649: 13761, 120652: 97390, 120662: 97358, 121402: 97460, 123494: 97363,
    123950: 97472, 124353: 97682, 124999: 97618, 125001: 97465, 125380: 9281, 125472: 97484,
    125475: 97640, 130591: 95702, 132066: 97497, 132070: 97437, 134374: 97658, 141255: 97654,
    141384: 97550, 144288: 97667, 144299: 97660, 147513: 97649, 148624: 97689, 151995: 97652,
    153890: 97693, 156583: 97680, 156883: 97708, 158041: 96766, 163420: 97012,
}


def results(d, club):
    out = {}
    raw = read_gzip(d / 'tita2010-11.html.gz')
    for row in re.findall(r'<tr[^>]+>(.*?)</tr>', raw, re.S):
        if f'>{club}</a>' not in row or 'p.php?id=' not in row:
            continue
        label = plain(row)
        day = datetime.strptime(label[:10], '%d/%m/%Y').date().isoformat()
        goals = re.search(r' (\d+) (\d+) ', label)
        out[day] = label[11:].startswith(club + ' '), int(goals[1]), int(goals[2])
    assert len(out) == 38
    return out


def check(d, club, issues):
    code, team, size, expected = CLUBS[club]
    shirts, totals = recorded_players(d, club, code, '2010-11')
    assert len(shirts) == size and tuple(map(sum, zip(*totals.values()))) == expected
    numbers = shirts.copy()
    if club == 'Bari':
        # BDFutbol lists both Masiellos in 5. Andrea wore 5 and Salvatore
        # wore 17. Check both raw entries and every active ESPN appearance.
        assert shirts[96903] == shirts[97012] == 5
        numbers[97012] = 17
    games = recorded_sheets(d, club, shirts, '2010-11', match_numbers=numbers)
    for key, counts in totals.items():
        use = Counter(team.get(key) for _, team in games.values())
        assert tuple(use[flag] for flag in 'SUB') == counts
    scores = results(d, club)
    events = json.loads((d / (club + '.schedule')).read_text())['events']
    assert len(events) == 38 and {e['date'][:10] for e in events} == games.keys() == scores.keys()
    roles = defaultdict(Counter)
    seen = set()
    for event in events:
        game, day = event['id'], event['date'][:10]
        teams = sorted(event['competitions'][0]['competitors'], key=lambda c: c['homeAway'], reverse=True)
        assert scores[day] == (teams[0]['team']['id'] == team, *(int(c['score']['value']) for c in teams)), day
        raw = json.loads((d / (club + game + '.rows')).read_text())
        starting = sheet(raw, game, team, set())
        roster = next(r['roster'] for r in raw['rosters'] if r['team']['id'] == team)
        used = [p for p in roster if p.get('active') and p.get('subbedIn')]
        flags = {}
        for flag, rows in [('S', starting), ('U', used)]:
            for row in rows:
                athlete = int(row['athlete']['id'])
                number = int(row['jersey'])
                if game == '304967' and athlete == 135119:
                    # Mattia Galasso in ESPN's feed. The Bari match sheet
                    # and season profile identify Gianluca Galasso.
                    assert flag == 'S' and number == 28 and games[day][1][96736] == 'S'
                    athlete = 38989
                    issues['Galasso'] += 1
                key = PLAYERS[athlete]
                assert key not in flags
                flags[key] = flag
                seen.add(athlete)
                if (game, athlete) == ('304723', 104416):
                    assert flag == 'U' and (number, numbers[key]) == (8, 26)
                    issues['Bogliacino'] += 1
                else:
                    assert number == numbers[key], (game, key)
                if key == 97012:
                    issues['Masiello'] += 1
                if flag == 'S' and not (game == '314565' and key in (97380, 97390, 97225)):
                    roles[key][row['position']['abbreviation']] += 1
        if game == '314565':
            # ESPN counts the first 16 minutes. BDFutbol starts at the
            # restart. Never infer positions for the three changed slots.
            swaps = [(PLAYERS[int(e['participants'][0]['athlete']['id'])],
                      PLAYERS[int(e['participants'][1]['athlete']['id'])]) for e in raw['keyEvents']
                     if e.get('type', {}).get('text') == 'Substitution' and e['team']['id'] == team
                     and e['clock']['displayValue'] == "17'"]
            assert sorted(swaps) == [(95702, 97390), (96777, 97225), (97265, 97380)]
            for incoming, off in swaps:
                assert flags.pop(off) == 'S' and flags[incoming] == 'U'
                flags[incoming] = 'S'
            issues['restart'] += 1
        assert flags == {k: v for k, v in games[day][1].items() if v != 'B'}, (game, day)
    assert {PLAYERS[i] for i in seen} == {key for key, t in totals.items() if t[0] + t[1]}
    print(club, '38 scores, starts, used and unused subs', expected)
    return seen, roles


if __name__ == '__main__':
    clubs, issues = Counter(), Counter()
    for club in CLUBS:
        seen, roles = check(Path(sys.argv[1]), club, issues)
        clubs.update(seen)
        if club == 'Udinese':
            assert roles[PLAYERS[113574]]['RM'] == 32
        if club == 'ChievoVerona':
            assert roles[PLAYERS[85111]]['LM'] == 18
    assert set(clubs) == PLAYERS.keys()
    assert {p for p, n in clubs.items() if n > 1} == {46308, 104970}
    assert issues == {'Masiello': 6, 'Galasso': 1, 'Bogliacino': 1, 'restart': 1}
    print(len(clubs), 'identities checked', dict(issues))
