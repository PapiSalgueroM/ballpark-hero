"""Compare Frosinone's 2015/16 match sheets. No requests or roster edits.

Pass player-scores v679 and a cache directory with I1.csv from
football-data.co.uk/mmz4281/1516, BDFutbol es/t/{tita2015-16,t2015-163048}.html
as .html.gz and es/p/p.php?id=<game> as p<game>.html.gz. For ESPN use
the ita.1 endpoints in clubManagerBackLines2010.py, team 4057, season 2015.
Save Frosinone.schedule and Frosinone<event>.rows as raw JSON.
Pass --transfers with ewenme/transfers serie-a.csv for the extra checks
against archived league reports, announcements and player profiles.
See clubManagerFrosinoneSources.py for the cache names and URLs.
"""
import argparse
import csv
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from clubManagerRacing2005 import plain, read_gzip, side
from clubManagerSpain2015 import player_records

# Join by person. Shirt 11 passed from Verde to Kragl. ESPN lists
# Samuele Longo as Sam Long at Frosinone, unambiguously shirt 12.
BDF = {
    18039: 124560, 27053: 43237, 27054: 130348, 27055: 44281, 27056: 163223, 27057: 119366,
    27058: 29605, 27059: 119355, 27060: 167444, 27061: 19671, 27062: 43206, 27099: 87893,
    27122: 159288, 27133: 56513, 82004: 256361, 83089: 145602, 85035: 52188, 85036: 91914,
    90950: 57644, 91069: 87282, 94831: 22227, 96482: 6004, 96859: 7101, 96918: 34239,
    97053: 39690, 97177: 41749, 97475: 119369, 97569: 110925, 97697: 136111, 97871: 110577,
    98138: 199633,
}
ESPN = {
    36803: 7101, 43134: 22227, 46582: 39690, 57156: 34239, 87017: 41749, 89354: 43237,
    103813: 6004, 106964: 57644, 126859: 52188, 128743: 91914, 131473: 119369, 134876: 110577,
    136951: 19671, 138836: 110925, 139157: 119355, 140470: 43206, 140879: 56513, 144848: 124560,
    148998: 29605, 149910: 87282, 151649: 136111, 153309: 167444, 156359: 145602, 158023: 159288,
    178181: 199633, 182433: 44281, 182625: 119366, 192586: 130348, 192587: 163223, 212477: 256361,
    228712: 87893,
}
SHORTER_BENCH = {
    629286: (52188,), 629384: (91914, 159288), 629399: (91914,), 629421: (34239, 43206, 110925), 629433: (43206, 87893), 629442: (43206, 87893, 110925),
    629463: (43206, 87893), 629496: (43206, 110925, 199633), 629510: (44281,), 629534: (7101,), 629554: (19671, 43206), 629573: (87893, 159288),
}


def broadcasts(folder):
    cards = {}
    for event in json.loads((folder / 'Frosinone.schedule').read_text())['events']:
        day = event['date'][:10]
        game = json.loads((folder / f"Frosinone{event['id']}.rows").read_text())
        assert str(game['header']['id']) == str(event['id'])
        team, = (row for row in game['rosters'] if str(row['team']['id']) == '4057')
        assert day not in cards
        players = cards[day] = {}
        for row in team['roster']:
            pid = ESPN[int(row['athlete']['id'])]
            assert pid not in players
            part = 'S' if row['starter'] else 'U' if row.get('subbedIn') else 'B'
            players[pid] = part, int(row['jersey'])
        assert len(players) <= 23 and len({shirt for _, shirt in players.values()}) == len(players)
    return cards


def repeated_numbers(card):
    numbers = Counter(n for _, n in card.values())
    return {n: {p for p, (_, number) in card.items() if number == n}
            for n, count in numbers.items() if count > 1}


def check(folder, cache):
    source = player_records(folder, ('8970',), 'IT1')
    events = broadcasts(cache)
    assert len(set(BDF.values())) == len(BDF) == len(ESPN) == 31
    assert set(BDF.values()) == set(ESPN.values()) == {p for card in events.values() for p in card}
    shirts, totals = {}, {}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', read_gzip(cache / 't2015-163048.html.gz'), re.S):
        link = re.search(r"href='../j/j(\d+)\.html'", row)
        if not link:
            continue
        key = int(link[1])
        cells = [plain(c) for c in re.findall('<td[^>]*>(.*?)</td>', row, re.S)]
        assert key not in shirts
        shirts[key] = int(cells[0])
        totals[key] = int(cells[6]), int(cells[7])
    assert shirts.keys() == BDF.keys() | {85097}  # Pigliacelli never named on a league bench
    scores = {}
    with (cache / 'I1.csv').open(encoding='latin-1') as stream:
        for row in csv.DictReader(stream):
            if 'Frosinone' in (row['HomeTeam'], row['AwayTeam']):
                day = datetime.strptime(row['Date'], '%d/%m/%y').date().isoformat()
                scores[day] = row['AwayTeam'] == 'Frosinone', int(row['FTHG']), int(row['FTAG'])
    starts, played, seen, games = Counter(), Counter(), set(), set()
    bench = 0
    duplicates = {629220, 629234, 629241, 629266, 629286, 629298, 629313}
    for row in re.findall('<tr[^>]+>(.*?)</tr>', read_gzip(cache / 'tita2015-16.html.gz'), re.S):
        if 'Frosinone' not in row or 'p.php?id=' not in row:
            continue
        title = plain(row)
        day = datetime.strptime(title[:10], '%d/%m/%Y').date().isoformat()
        away = not title[11:].startswith('Frosinone ')
        assert scores[day] == (away, *map(int, re.search(r' (\d+) (\d+) ', title).groups()))
        fixture = int(re.search(r'p\.php\?id=(\d+)', row)[1])
        assert day not in seen and fixture not in games
        seen.add(day)
        games.add(fixture)
        raw = read_gzip(cache / f'p{fixture}.html.gz')
        assert title[:10] + ' | BDFutbol' in raw
        top, bottom = raw.split('<h2>Suplentes</h2>')
        # Two conflicting early shirt numbers. Preserve season totals and
        # compare each raw source independently including the September swap.
        swapped = {**shirts, 85036: 21, 96859: 23}
        numbers = swapped if day <= '2015-11-08' and fixture != 629258 else shirts
        first = side(top, away, numbers, True)
        subs = side(bottom.split('<h2>Entrenadores</h2>')[0], away, numbers, False)
        assert len(first) == 11 and len(subs) <= 12 and not first.keys() & subs.keys()
        starts.update(first.keys())
        played.update(k for k, v in (first | subs).items() if v != 'B')
        card = events[day]
        assert all(shirts[k] == card[BDF[k]][1] for k in first | subs)
        assert {BDF[k]: v for k, v in (first | subs).items()} == {
            p: role for p, (role, _) in card.items() if p not in SHORTER_BENCH.get(fixture, ())
        }
        bench += len(subs)
        csv_card = source['8970', day]
        # Two extra unused subs in player-scores. Neither is on the
        # corresponding ESPN or BDFutbol sheet.
        extras = {629286: {52188: ('B', 8)}, 629534: {7101: ('B', 21)}}.get(fixture, {})
        assert not extras.keys() & card.keys()
        expected = card | extras
        if fixture == 629220:
            expected = expected | {91914: ('B', 21), 7101: ('U', 23)}
        assert csv_card == expected, day
        # Keep the raw contradictions. On 12 September the league lists
        # Sammarco at 21, Gomis at 23 and Bertoncini at 69, all on the bench.
        bdf_card = {BDF[k]: (role, numbers[k]) for k, role in (first | subs).items()}
        clash = {23: {7101, 57644}}
        assert repeated_numbers(bdf_card) == (clash if fixture in duplicates else {})
        assert repeated_numbers(csv_card) == (clash if fixture == 629220 else {})
        if fixture in duplicates:
            assert {pid: card[pid][1] for pid in (7101, 57644, 91914)} == {7101: 21, 57644: 23, 91914: 69}
        assert all(csv_card[p][0] == card[p][0] == 'B' for p in SHORTER_BENCH.get(fixture, ()) if p not in extras)
    assert seen == scores.keys() == events.keys() and len(seen) == len(games) == 38
    assert SHORTER_BENCH.keys() | duplicates <= games
    assert all(totals[k] == (played[k], starts[k]) for k in shirts)
    assert sum(starts.values()) == 418 and sum(played.values()) == 532
    assert bench == 394 and sum(len(c) - 11 for c in events.values()) == 415
    print('Frosinone 38 scores, 418 starters, 114 used subs. Benches by source 394, 415, 417.')
    print('Duplicate 23 in seven BDFutbol sheets and one player-scores sheet. No duplicate in ESPN.')
    return events, shirts, totals


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('records', type=Path)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--transfers', type=Path)
    parser.add_argument('--trial', type=Path, help='Write the source rows to a new JSON file')
    args = parser.parse_args()
    if args.trial and not args.transfers:
        parser.error('--trial requires --transfers')
    checked = check(args.records, args.cache)
    if args.transfers:
        from clubManagerFrosinoneSources import registrations
        trial = registrations(args.records, args.cache, args.transfers, BDF, *checked)
        if args.trial:
            with args.trial.open('x', encoding='utf-8') as stream:
                json.dump(trial, stream, ensure_ascii=False)
