"""Check whether every potential German entry has room for its European ties.

Evaluate alternative runs separately from the source schedule. A knockout
window can use either night unless there is a domestic game too close to it.
The game uses these checks to choose between available nights. Only
the player club has a simulated European campaign. Check both clubs for a
domestic move. Stage 0 is out, 1 is groups, 2-5 are R16 through final.
"""
from datetime import date
from itertools import product
from pathlib import Path
import json


def read(path):
    return json.loads(Path(path).read_text())


FIELDS = read('src/data/bundesligaFixtures2018.json')
EUROPE = read('scripts/data/germanEuropeanWindows2018.json')
POKAL = read('scripts/data/germanCup2018.json')


class Conflict(ValueError):
    """No permitted day without changing a domestic fixture."""


def rest(left, right):
    return abs((date.fromisoformat(left) - date.fromisoformat(right)).days) >= 2


def rounds(year, team, stage, source=None):
    if not stage:
        return []
    windows = (source or EUROPE[year])['windows']
    second = team in windows[7]['actual'] or (
        year == '2020' and team in ('Arminia Bielefeld', 'Werder Bremen'))
    last = [windows[7], windows[9]] if second else [windows[6], windows[8]]
    return windows[:6] + (last + windows[10:])[:min(7, 2 * (stage - 1))]


def calendar(year, team, stage, regensburg, berlin, reschedule=True, source=None):
    field = FIELDS[year]
    clubs = field['clubs']
    opener = field['cup'][clubs.index(team)]
    league = [(day, clubs[a], clubs[b]) for row in field['rounds'] for day, a, b in row]
    european = rounds(year, team, stage, source)
    # Domestic final participants have the same fix as in the game.
    # The two European moves below only apply after qualification.
    moves = {}
    if year == '2020' and berlin:
        moves['2021-05-12'] = ('Schalke 04', 'Hertha Berlin', '2021-05-18')
    if reschedule and year == '2020' and team == 'Hertha Berlin' and stage >= 4:
        moves['2021-05-06'] = ('Hertha Berlin', 'Freiburg', '2021-05-07')
    if reschedule and year == '2021' and team in ('Augsburg', 'Mainz') and stage >= 3:
        moves['2022-04-06'] = ('Augsburg', 'Mainz', '2022-04-07')
    for old, (home, away, new) in moves.items():
        before = (old, home, away)
        if before not in league or any(not rest(day, new) and set((a, b)) & {home, away}
                                       for day, a, b in league if day != old):
            raise ValueError(('Invalid league change', before, new))
        league[league.index(before)] = (new, home, away)
    matches = sorted(day for day, a, b in league if team in (a, b))
    if len(matches) != 34 or len(set(matches)) != 34:
        raise ValueError(('Incomplete league', year, team))
    if reschedule and year == '2020' and team == 'Schalke 04' and stage:
        if opener != '2020-11-03':
            raise ValueError('Schalke opener changed')
        opener = '2020-11-02'
    # A move must keep the cup on the same side of every league game.
    if sum(d < opener for d in matches) != sum(d < field['cup'][clubs.index(team)] for d in matches):
        raise ValueError(('Changed opening day count', year, team))
    domestic = [opener]
    for w in POKAL[year]:
        if w.get('delayed'):
            if regensburg and '2021-04-07' in w['dates']:
                shifted = '2021-04-08' if reschedule and stage >= 3 else '2021-04-07'
                if sum(d < shifted for d in matches) != 27:
                    raise ValueError('Wrong round for delayed Bremen tie')
                domestic.append(shifted)
            elif any(team in pair for pair in w['delayed']) and '2021-04-07' not in w['dates']:
                domestic.extend(w['dates'])
            continue
        if regensburg and '2021-03-02' in w['dates']:
            continue
        if not berlin and team in ('Schalke 04', 'Hertha Berlin') and '2021-05-13' in w['dates']:
            continue
        domestic.extend(w['dates'])
    if any(not rest(day, cup) for day in matches for cup in domestic):
        raise ValueError(('Domestic dates overlap', year, team, stage, regensburg, berlin))
    options = []
    for i, w in enumerate(european):
        # The third December date in 2021 belongs only to the postponed
        # Atalanta game. A hypothetical German entrant plays on 7 or 8.
        source = w['dates']
        if len(source) > 2 and (source != ['2021-12-07', '2021-12-08', '2021-12-09']
                                or w['round'] != 'Group 6'):
            raise ValueError(('Unexpected postponement', year, source))
        days = source[:2]
        fits = [d for d in days if all(rest(d, other) for other in matches + domestic)]
        if not fits:
            raise Conflict((year, team, w['round']))
        if team in w['actual'] and w['actual'][team] not in fits:
            raise ValueError(('No safe date', year, team, stage, w['round'], days, fits))
        after = w['exceptions'].get(team, w['afterLeague'])
        if any(sum(day < d for day in matches) != after for d in fits):
            raise ValueError(('Wrong league cutoff', year, team, stage, w['round'], fits, after))
        if options and any(not rest(d, prev) for prev in options[-1][1] for d in fits):
            raise ValueError(('Overlapping European windows', year, team, i))
        options.append((i, tuple(fits)))
    return options


EXPECTED = {
    '2020': {('Schalke 04', 'Group 3'), ('Werder Bremen', 'Quarter-final leg 1'),
             ('Hertha Berlin', 'Semi-final leg 2')},
    '2021': {('Augsburg', 'Quarter-final leg 1'), ('Mainz', 'Quarter-final leg 1')},
}


def run():
    for year in ('2020', '2021'):
        limits = set()
        blocked = set()
        matches = 0
        count = 0
        for team in FIELDS[year]['clubs']:
            april = [False, True] if year == '2020' and team == 'Werder Bremen' else [False]
            may = [False, True] if year == '2020' and team in ('Schalke 04', 'Hertha Berlin') else [False]
            for stage, delayed, derby in product(range(6), april, may):
                opts = calendar(year, team, stage, delayed, derby)
                windows = rounds(year, team, stage)
                try:
                    original = calendar(year, team, stage, delayed, derby, reschedule=False)
                except Conflict as error:
                    _, club, name = error.args[0]
                    blocked.add((club, name))
                else:
                    if opts != original:
                        raise ValueError(('Changed a valid window', year, team, stage))
                if len(opts) != (0, 6, 8, 10, 12, 13)[stage]:
                    raise ValueError(('Unexpected game count', year, team, stage))
                for i, dates in opts:
                    if len(dates) < len(windows[i]['dates'][:2]):
                        limits.add((team, i, dates[0]))
                count += 1
                matches += len(opts)
        if blocked != EXPECTED[year]:
            raise ValueError(('Unexpected conflicts', year, blocked))
        totals = count, matches, len(limits)
        if totals != ((126, 1029, 13) if year == '2020' else (108, 882, 6)):
            raise ValueError(('Incomplete checks', year, totals))
        print(year, count, 'paths', matches, 'windows', len(limits), 'restricted club dates')
        for team, i, day in sorted(limits):
            print(' ', team, rounds(year, team, 5)[i]['round'], day)


if __name__ == '__main__':
    run()
