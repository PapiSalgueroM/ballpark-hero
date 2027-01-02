"""Check Ligue 1 booking times against player-scores version 679.
Source https://www.kaggle.com/datasets/davidcariboo/player-scores/versions/679
Pass appearances.csv and game_events.csv from that edition as arguments.
Streams both files, stores no player data. The inputs are for timing only.
"""
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import re
import sys


def rows(filename):
    checksum = sha256()
    with open(filename, 'rb') as source:
        def lines():
            for line in source:
                checksum.update(line)
                yield line.decode('utf-8-sig')
        yield from csv.DictReader(lines())
    print('CSV SHA256', checksum.hexdigest())


def player(row):
    return row['game_id'], row['player_id']


years = {}
appearances = {}
for row in rows(sys.argv[1]):
    if row['competition_id'] != 'FR1' or not '2012-07' <= row['date'] < '2017-07':
        continue
    year = int(row['date'][:4]) - (row['date'][5:7] < '07')
    assert years.setdefault(row['game_id'], year) == year
    key = player(row)
    assert key not in appearances
    appearances[key] = (row['player_club_id'], int(row['yellow_cards']), int(row['red_cards']))
assert Counter(years.values()) == {y: 380 for y in range(2012, 2017)}
print('Matches', len(years), 'appearances', len(appearances))

events = defaultdict(list)
seen = set()
for row in rows(sys.argv[2]):
    if row['game_id'] not in years or row['type'] != 'Cards':
        continue
    assert row['game_event_id'] not in seen
    seen.add(row['game_event_id'])
    kind = re.sub(r'^\d+\.\s*', '', row['description'].split(',')[0].strip())
    assert kind in ('Yellow card', 'Second yellow', 'Red card')
    events[player(row)].append((kind, int(row['minute']), row['club_id']))
print('Card events', len(seen))
buckets = (15, 30, 44, 45, 60, 75, 89, 90)
timing = defaultdict(Counter)
diagnostics = Counter()
for key, cards in events.items():
    if key not in appearances:
        diagnostics['no appearance'] += len(cards)
        continue
    club, yellow, red = appearances[key]
    if any(team != club for _, _, team in cards):
        diagnostics['different team'] += len(cards)
        continue
    counts = Counter(kind for kind, _, _ in cards)
    if (counts['Yellow card'] + counts['Second yellow'], counts['Red card']) != (yellow, red):
        diagnostics['inconsistent card record'] += len(cards)
        continue
    for kind, minute, _ in cards:
        if kind == 'Yellow card' and counts['Second yellow']:
            # The competition ledger counts a dismissal for two bookings as one red only.
            diagnostics['first of two yellows'] += 1
            continue
        if minute < 1 or minute > 90:
            diagnostics['unknown minute'] += 1
            continue
        group = 'sample' if years[key[0]] < 2016 else 'holdout'
        colour = 'yellow' if kind == 'Yellow card' else 'red'
        timing[group, colour][next(end for end in buckets if minute <= end)] += 1
print('Excluded', dict(diagnostics))
assert sum(sum(c.values()) for c in timing.values()) + sum(diagnostics.values()) == len(seen)
for group in ('sample', 'holdout'):
    for colour in ('yellow', 'red'):
        counts = [timing[group, colour][end] for end in buckets]
        percentages = [round(n * 100 / sum(counts), 2) for n in counts]
        print(group, colour, sum(counts), counts, percentages)
assert len(seen) == 7091
assert diagnostics == {'no appearance': 36, 'first of two yellows': 162, 'unknown minute': 3, 'inconsistent card record': 5}
model = {
    'yellow': [281, 613, 837, 155, 817, 1057, 988, 395],
    'red': [14, 29, 43, 11, 54, 86, 96, 56],
}
for colour, expected in model.items():
    assert expected == [timing['sample', colour][end] for end in buckets]
    holdout = timing['holdout', colour]
    gaps = [100 * abs(n / sum(expected) - holdout[end] / sum(holdout.values())) for n, end in zip(expected, buckets)]
    print(colour, 'maximum interval difference in percentage points', round(max(gaps), 2))
    assert max(gaps) < (2 if colour == 'yellow' else 5)
