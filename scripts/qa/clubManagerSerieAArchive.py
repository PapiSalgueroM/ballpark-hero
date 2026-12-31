"""Compare Serie A matchdays in loaded manager saves with both source archives.

Pass --fetch or supply --source DIR with b2005.gz, f2005.gz, etc. as in
italianCareerCalendar.py. Do not change the game data or import results.
"""
import argparse
from datetime import date
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from italianCareerCalendar import season

ROOT = Path(__file__).resolve().parents[2]
YEARS = (2005, 2010, 2015, 2020)
MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()


def check(ok, message):
    if not ok:
        raise ValueError(message)


def fetch(folder):
    for year in YEARS:
        end = str(year + 1)[-2:]
        for key, url in (
            ('b', f'https://www.bdfutbol.com/es/t/tita{year}-{end}.html'),
            ('f', f'https://www.football-data.co.uk/mmz4281/{str(year)[-2:]}{end}/I1.csv'),
        ):
            body = subprocess.check_output(['curl', '-fsSL', '--compressed', '--max-time', '40', '--retry', '2', url])
            print(url, hashlib.sha256(body).hexdigest())
            (folder / f'{key}{year}.gz').write_bytes(gzip.compress(body, mtime=0))


def compare(year, source, views):
    _, teams, rounds = season(source, year)
    # Only the 2020 game uses the short name. Never merge Chievo Verona.
    teams = ['Verona' if year == 2020 and t == 'Hellas Verona' else t for t in teams]
    check(set(views) == set(teams) and len(teams) == len(views) == 20, f'{year} membership')
    check(all(len(draw) == 38 for draw in views.values()), f'{year} season length')
    count = 0
    latest = {}
    delayed = 0
    for i, line in enumerate(rounds):
        for code in line.split():
            home, away = (teams[ord(letter) - ord('a')] for letter in code[-2:])
            month, day = int(code[:2]), int(code[2:4])
            played = date(year + int(month < 8), month, day)
            label = f'{day} {MONTHS[month - 1]} {played.year}'
            expected = dict(home=home, away=away, date=label)
            for team in (home, away):
                check(views[team][i] == expected, f'{year} round {i+1}, {team}: {views[team][i]} vs {expected}')
                delayed += int(played < latest.get(team, played))
                latest[team] = played
            count += 1
    check(count == 380, f'{year} fixture total')
    return count, delayed


def audit(folder):
    result = subprocess.check_output(['node', 'scripts/qa/clubManagerSpanishCalendar.mjs', '--italy', '--audit'],
                                     cwd=ROOT, text=True)
    data = dict(json.loads(line[10:]) for line in result.splitlines() if line.startswith('MATCHDAYS '))
    check(tuple(data) == YEARS, 'Missing era')
    for year, views in data.items():
        count, delayed = compare(year, folder, views)
        print(year, count, 'fixtures,', 2 * count, 'club views,', delayed, 'dates out of round order')
    for year, team, key, value in (
        (2005, 'Cagliari', 'date', '1 Jan 2000'),
        (2010, 'AC Milan', 'away', 'AC Milan'),
        (2015, 'AC Milan', 'home', 'Fiorentina B'),
        (2020, 'Verona', 'home', 'Chievo Verona'),
    ):
        games = data[year][team]
        changed = [{**games[0], key: value}, *games[1:]]
        try:
            compare(year, folder, {**data[year], team: changed})
        except ValueError:
            continue
        raise AssertionError(f'Accepted altered {year} {key}')
    print('Rejected four altered club views.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    options = parser.add_mutually_exclusive_group(required=True)
    options.add_argument('--source', type=Path)
    options.add_argument('--fetch', action='store_true')
    args = parser.parse_args()
    if args.fetch:
        with TemporaryDirectory() as directory:
            fetch(Path(directory))
            audit(Path(directory))
    else:
        audit(args.source)
