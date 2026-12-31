"""Build the playable German calendar from the cross-checked schedule files.

Run testGermanCupWindows.py before refreshing a source. Use only dates and
the German club's place in a window. No historical score or winner is used.
"""
from datetime import date, timedelta
import json
from pathlib import Path


def records(kind, year):
    path = Path(f'scripts/data/german{kind}Windows{year - year % 2}.json')
    return json.loads(path.read_text())[str(year)]


def slot(row):
    dates = row['dates']
    first = date.fromisoformat(dates[0])
    if dates != [(first + timedelta(days=i)).isoformat() for i in range(len(dates))]:
        raise ValueError(('Nonconsecutive dates need separate windows', dates))
    return dict(day=row['dates'][0], after=row['afterLeague'], days=len(row['dates']))


def season(year):
    europe = records('European', year)
    domestic = records('Cup', year)
    groups = europe[:6]
    if [r['round'] for r in groups] != [f'Group {n}' for n in range(1, 7)]:
        raise ValueError(('Missing group games', year))
    if any(len(r['dates']) != 2 or r['games'] != 16 for r in groups):
        raise ValueError(('Unexpected group calendar', year))
    if any(set(r['actual']) != set(groups[0]['actual']) for r in groups):
        raise ValueError(('Group participants changed', year))
    club_slots = {club: ''.join(str(r['dates'].index(r['actual'][club])) for r in groups)
                  for club in sorted(groups[0]['actual'])}
    later = {}
    knockouts = []
    for name in ('Last 16', 'Quarter-final', 'Semi-final', 'Final'):
        for suffix in ([''] if name == 'Final' else [' leg 1', ' leg 2']):
            choices = [r for r in europe if r['round'] == name + suffix]
            if not choices:
                raise ValueError(('Missing knockout round', year, name + suffix))
            knockouts.append(slot(choices[0]))
            if len(choices) > 1:
                if name != 'Last 16' or len(choices) != 2:
                    raise ValueError(('Unexpected split round', name))
                later.setdefault('last16', []).append(slot(choices[1]))
                clubs = sorted(choices[1]['actual'])
                if year == 2010:
                    # Hamburg v St. Pauli falls during the first week.
                    clubs += ['Hamburg', 'St. Pauli']
                if clubs != later.setdefault('secondWeek', clubs):
                    raise ValueError(('Return week changed', year))
    cup = []
    for number in range(2, 7):
        choices = [r for r in domestic if r['round'] == number]
        if not choices:
            raise ValueError(('Missing domestic round', year, number))
        cup.append(slot(choices[0]))
        if len(choices) > 1:
            if (year, number) not in ((2010, 3), (2016, 4)) or len(choices) != 2:
                raise ValueError(('Unexpected postponed tie', year, number))
            later['delayed'] = slot(choices[1])
    return dict(groups=[r['dates'] for r in groups], clubs=club_slots, cup=cup, europe=knockouts, **later)


def compiled():
    return json.dumps({year: season(year) for year in range(2008, 2018)}, ensure_ascii=False, indent=2) + '\n'


if __name__ == '__main__':
    print(compiled(), end='')
