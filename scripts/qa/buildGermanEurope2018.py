"""Prepare the 2018-19 through 2021-22 Champions League calendars.

Read the checked European fixture archive. Keep dates and the four pots,
without team results or real knockout opponents. A simulated last-16 draw
uses the same week for both legs. The second week in 2019-20 resumes in August.
"""
from copy import deepcopy
from datetime import date
import json
from pathlib import Path
import sys

from buildGermanMatchWindows import slot
from germanEuropeanConflicts import calendar


def read(filename):
    return json.loads(Path(filename).read_text())


def prepare(year, source, field, cup):
    rows = source['windows']
    groups = rows[:6]
    pots = source['pots']
    clubs = field['clubs']
    if len(pots) != 4 or any(len(p) != 8 for p in pots):
        raise ValueError('Incomplete draw')
    if len({team for pot in pots for team, _ in pot}) != 32:
        raise ValueError('Duplicate club in draw')
    if len(groups) != 6 or [r['round'] for r in groups] != [f'Group {n}' for n in range(1, 7)]:
        raise ValueError('Incomplete group calendar')
    entrants = {team for pot in pots for team, nation in pot if nation == 'Germany'}
    if len(entrants) != (5 if year == 2022 else 4) or not entrants <= set(clubs):
        raise ValueError(('Invalid direct entries', year))
    # The postponed Italian fixture is the only third night. It never
    # becomes an alternative date for a simulated German entry.
    if year == 2021 and groups[5]['dates'] != ['2021-12-07', '2021-12-08', '2021-12-09']:
        raise ValueError('Invalid Bergamo postponement')
    groups = [dict(r, dates=r['dates'][:2]) if year == 2021 and i == 5 else r
              for i, r in enumerate(groups)]
    if any(set(r['actual']) != entrants or len(r['dates']) != 2 or r['games'] != 16 for r in groups):
        raise ValueError(('Unexpected group calendar', year))
    by_club = {team: ''.join(str(r['dates'].index(r['actual'][team])) for r in groups)
               for team in sorted(entrants)}
    weeks = rows[6:10]
    if [row['round'] for row in weeks] != ['Last 16 leg 1']*2 + ['Last 16 leg 2']*2:
        raise ValueError('Unexpected round order')
    for a, b in zip(weeks[:2], weeks[2:]):
        if set(a['actual']) != set(b['actual']) or a['games'] != 4 or b['games'] != 4:
            raise ValueError('Mismatched return week')
    if set(weeks[0]['actual']).intersection(weeks[1]['actual']):
        raise ValueError('Team in both halves of the draw')
    later = sorted(weeks[1]['actual'])
    if year == 2020:
        later.extend(['Arminia Bielefeld', 'Werder Bremen'])
    if year == 2019:
        # Gladbach v Koln was played on 11 March. A simulated appearance
        # in the last 16 must use the other pair of dates.
        later.extend(['Gladbach', 'Koln'])
        if [r['games'] for r in rows[10:]] != [4, 2, 1]:
            raise ValueError('Unexpected Lisbon schedule')
    elif [r['games'] for r in rows[10:]] != [4, 4, 2, 2, 1]:
        raise ValueError('Unexpected knockout schedule')

    def period(w):
        result = slot(w)
        if w['exceptions']:
            result['exceptions'] = w['exceptions']
        return result

    only = {}
    league = [(d, clubs[a], clubs[b]) for r in field['rounds'] for d, a, b in r]
    for i, team in enumerate(clubs):
        games = [day for day, a, b in league if team in (a, b)]
        if len(games) != 34 or len(set(games)) != 34:
            raise ValueError(('Incomplete club dates', year, team))
        previous = ''
        fixtures = [field['cup'][i]] + [d for r in cup if 'pair' not in r or team in r['pair'] for d in r['dates']]
        chosen = weeks[1::2] if team in later else weeks[::2]
        if year in (2020, 2021):
            # Test the tightest draw. Bremen has an additional restriction
            # only if it draws Regensburg and survives the last 16.
            possible = dict(calendar(str(year), team, 5,
                                     year == 2020 and team == 'Werder Bremen',
                                     year == 2020 and team in ('Schalke 04', 'Hertha Berlin'),
                                     source=source))
        for j, window in enumerate(groups + chosen + rows[10:]):
            days = window['dates']
            if not days or days != sorted(set(days)):
                raise ValueError(('Invalid date sequence', team, days))
            if year in (2020, 2021):
                valid = possible[j]
                if len(valid) < len(days):
                    only.setdefault(days[0], {})[team] = valid[0]
                if any(day not in days for day in valid) or previous >= days[0]:
                    raise ValueError(('Invalid European window', team, days))
            elif previous >= days[0] or any(abs((date.fromisoformat(d) - date.fromisoformat(day)).days) < 2
                                            for d in games + fixtures for day in days):
                raise ValueError(('Clash with another game', team, days))
            if sum(d < days[0] for d in games) != window['exceptions'].get(team, window['afterLeague']):
                raise ValueError(('Wrong league cutoff', team, days))
            if j < 6 and team in entrants and days[int(by_club[team][j])] != window['actual'][team]:
                raise ValueError('Club date changed')
            previous = days[-1]
    return dict(pots=pots, groups=[r['dates'] for r in groups], clubs=by_club, secondWeek=later,
                last16=[period(r) for r in weeks[1::2]], europe=[period(r) for r in weeks[::2] + rows[10:]],
                **({'only': only} if only else {}))


def check_mutations(year, source, field, cup):
    # These are independent of source parsing. In particular, a bad
    # league cutoff can leak a correct score on the wrong weekend.
    def reject(change):
        altered = deepcopy(source)
        change(altered)
        try:
            prepare(year, altered, field, cup)
        except ValueError:
            return
        raise AssertionError(('Corrupt calendar accepted', year))

    def duplicate(s):
        s['pots'][1][0] = s['pots'][0][0]

    reject(lambda s: s['pots'][1].append(s['pots'][0][0]))
    reject(duplicate)
    reject(lambda s: s['windows'][0]['actual'].popitem())
    reject(lambda s: s['windows'][2].update(afterLeague=0))
    reject(lambda s: s['windows'][6]['actual'].clear())
    reject(lambda s: s['windows'][8].update(round='Final'))
    reject(lambda s: s['windows'][-1].update(games=2))
    reject(lambda s: s['windows'][-1].update(dates=['2000-05-01']))


def build():
    europe = read('scripts/data/germanEuropeanWindows2018.json')
    domestic = read('scripts/data/germanCup2018.json')
    fields = read('src/data/bundesligaFixtures2018.json')
    for y in ['2018', '2019', '2020', '2021']:
        data = prepare(int(y), europe[y], fields[y], domestic[y])
        check_mutations(int(y), europe[y], fields[y], domestic[y])
        print(y, 'verified', len(fields[y]['clubs']), 'club schedules and rejected 8 changes', file=sys.stderr)
        yield y, data


if __name__ == '__main__':
    print(json.dumps(dict(build()), ensure_ascii=False, separators=(',', ':')))
