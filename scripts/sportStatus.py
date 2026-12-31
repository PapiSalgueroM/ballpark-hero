"""Count consolidated December rows in scope for each sport. Run with --check in QA."""
import argparse
import sys
from collections import Counter

sys.dont_write_bytecode = True
from buildRoadmap import build, expand, root

STATUS = root / 'PRODUCT_STATUS.md'
COMMON = 'D01-D29 D36-D46 D72-D84 X001-X024 X080-X091 X105-X118'
GROUPS = {
    'Soccer': 'D32-D35 D47 D48 X025-X034',
    'Basketball': 'D30-D33 D49 D50 X035-X041',
    'Pro football': 'D30-D33 D51 D52 X042-X049',
    'College football': 'D53 D54 X050-X053',
}

# Only count evidence reviewed for this sport. The consolidated roadmap includes
# other sports and a shared task can have very different coverage from one to another.
PLATFORM = {'X012.3', *(f'X116.{n}' for n in range(1, 9))}
REPLAY = {'D17.2', 'X020.3'}
# X012.1 and X012.2 now have Soccer Career evidence in
# scripts/qa/soccerCareerPokalCalendarBrowser.mjs and soccerCareerSaveRetry.test.tsx.
OTHER_SPORTS = {'D22.5', 'X109.4'}
EVIDENCE = {
    'Basketball': PLATFORM | REPLAY,
    'Pro football': PLATFORM | REPLAY,
    'College football': PLATFORM,
}
# Add reviewed decisions with a reference to the specific evidence. Verification
# requires one reference for each numbered item in 34.6, in the original order.
MISSING = {}
VERIFIED = {}


def count_rows(rows, sport):
    groups = set(expand(COMMON + ' ' + GROUPS[sport]))
    result = Counter()
    for row in rows:
        if not any(ref['id'].split('.')[0] in groups for ref in row['refs']):
            continue
        code = row['code']
        supported = code not in OTHER_SPORTS if sport == 'Soccer' else code in EVIDENCE[sport]
        state = row['state'] if supported else 'Review'
        key = (sport, code)
        if key in VERIFIED:
            if (key in MISSING or row['state'] != 'Verified live' or len(VERIFIED[key]) != 11
                    or not all(isinstance(x, str) and x.strip() for x in VERIFIED[key])):
                raise ValueError(f'{sport} {code} needs release evidence and all eleven 34.6 checks')
            result['Verified'] += 1
        elif key in MISSING:
            if not MISSING[key]:
                raise ValueError(f'{sport} {code} needs a confirmed gap')
            result['Missing'] += 1
        else:
            result['Partial' if state in {'Partial', 'Local tests', 'Verified live'} else 'Review'] += 1
    return result


def shared_counts(rows):
    """One row per unique action. All applicable sports must pass it."""
    counts = Counter()
    for row in rows:
        states = {state for sport in GROUPS for state in count_rows([row], sport)}
        if states == {'Verified'}:
            counts['Verified'] += 1
        elif states & {'Verified', 'Partial'}:
            counts['Partial'] += 1
        elif states:
            counts['Missing' if states == {'Missing'} else 'Review'] += 1
    return counts


def scope_summary(rows):
    master = Counter(row['state'] for row in rows)
    total = sum(master.values())
    ready = master['Verified live']
    evidence = ready + master['Partial'] + master['Local tests']
    priorities = shared_counts(rows)
    soccer = count_rows(rows, 'Soccer')

    def line(label, n, verified, covered):
        return (f"| {label} | {n:,} | {verified:,} ({verified / n:.1%}) | "
                f"{covered:,} ({covered / n:.1%}) |")

    lines = ['| Scope | Unique actions | Verified | With evidence |',
             '| --- | ---: | ---: | ---: |']
    for name, counts in [('Soccer', soccer), ('Three priority sports', priorities)]:
        lines.append(line(name, sum(counts.values()), counts['Verified'], counts['Partial'] + counts['Verified']))
    lines.append(line('Full master list', total, ready, evidence))
    return '\n'.join(lines)


def table(rows):
    lines = ['| Sport | Verified | Partial | Review | Missing |', '| --- | ---: | ---: | ---: | ---: |']
    for sport in GROUPS:
        counts = count_rows(rows, sport)
        lines.append(f"| {sport} | {counts['Verified']} | {counts['Partial']} | {counts['Review']} | {counts['Missing']} |")
    return '\n'.join(lines) + '\n\n' + scope_summary(rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    expected = table(build()[1]['rows'])
    if parser.parse_args().check and expected not in STATUS.read_text():
        raise SystemExit('Refresh PRODUCT_STATUS.md with the current counts\n' + expected)
    print(expected)
