"""Rebuild the German seasons and prove that each source date matters.

Run from the project root with --fetch or --source DIR. Archive filenames are
KEY-YEAR.gz for Kicker (cl1 to cl6 in 2005-07), the DFB, RSSSF and Wikipedia and uefa-MATCHID.gz for UEFA.
Use once per source update, separate from the offline matchday tests.
"""
import argparse
import gzip
import json
from datetime import date
from pathlib import Path
import re
import subprocess

from buildGermanMatchWindows import compiled
from germanCupWindows2008 import check as cup
from germanEuropeanWindows2008 import check as europe
from germanEuropeanDraw import pots


def changed(key, page):
    if key == 'uefa-2011849':
        return page.replace(b'2013-12-11', b'2013-12-10')
    if key.startswith('uefa-'):
        # The two dates implied by RSSSF's missing marker for Bayern.
        return page.replace(b'2009-04-08', b'2009-04-07').replace(b'2009-04-14', b'2009-04-15')
    if key.startswith('cup-rsssf'):
        start, draw = page.rsplit(b'DFB Pokal', 1)
        return start + b'DFB Pokal' + re.sub(rb'\[(Sep|Oct|Nov) \d+\]', rb'[\1 1]', draw, count=1)
    if key.startswith(('cl-', 'dfb')):
        return re.sub(rb'\d{2}\.\d{2}\.(\d{4}) (\d{2}:\d{2}) Uhr', rb'01.01.\1 \2 Uhr', page, count=1)
    return re.sub(rb'(dtstart[^"]*">)\d{4}-\d\d-\d\d', rb'\g<1>2008-01-01', page, count=1)


def check_draw(year, pages, read):
    field = json.loads(Path('src/data/germanEuropeanDraw.json').read_text())[str(year)]
    if json.loads(json.dumps(pots(year, read))) != field:
        raise AssertionError(('Wrong pots or associations', year))
    key = f'group_stage-{year}'
    old = pages[key]
    before, marker, table = old.partition(b'Pot 1 (by association rank)' if year >= 2015 else b'Pot 1</caption>')
    if not marker:
        raise AssertionError(('Missing first pot', year))
    for altered in (table.replace(b'alt="Germany"', b'alt="Portugal"', 1),
                    table.replace(b'Pot 2', b'Pot 3', 1)):
        if altered == table:
            raise AssertionError(('Missing draw control', year))
        try:
            pots(year, lambda k, url: before + marker + altered if k == key else pages[k])
        except ValueError:
            continue
        raise AssertionError(('Accepted altered draw', year))
    print(year, 'verified 32 entrants and rejected changed association and pot')


# In two of the last three seasons before 2008, the clubs sharing
# San Siro both hosted the second leg. The "y" footnote moves Inter.
def check_early_windows(year, page):
    text = re.sub(r'<[^>]+>', '', page.decode('latin1'))
    rows = {' '.join(line.split()) for line in text.splitlines()}
    expected = {
        2005: [
            'Qualifying Phase 3 (Aug 10 and 24)', 'FC Basel Sui SV Werder Bremen Ger 2-1 0-3 2-4',
            '1/8 Finals (Feb 21 and Mar 8)', 'x Feb 22 and Mar 7',
            'Bayern München Ger Milan AC Ita 1-1 1-4 2-5', 'Ajax Net Internazionale Ita 2-2 0-1 2-3y',
            'y Feb 22 and Mar 14', 'Final (May 17) (Stade de France, Saint-Denis)',
        ],
        2006: [
            'Qualifying Phase 3 (Aug 9 and 23)', 'Hamburger SV Ger CA Osasuna (Pamplona) Esp 0-0 1-1 *1-1y',
            'y 2nd leg Aug 22', '1/8 Finals (Feb 20 and Mar 7)', 'x 1st leg Feb 21, 2nd leg Mar 6',
            'Final (May 23, Athinai, Olympic Stadium)',
        ],
        2007: [
            'Qualifying Phase 3 (Aug 15 and 29)', 'SV Werder Bremen Ger Dinamo Zagreb Cro 2-1 3-2 5-3',
            '1/8 Finals (Feb 20 and Mar 4)', 'x 1st leg Feb 19, 2nd leg Mar 5',
            'Arsenal Eng Milan AC Ita 0-0 2-0 2-0', 'Liverpool Eng Internazionale Ita 2-0 1-0 3-0y',
            'y 1st leg Feb 19, 2nd leg Mar 11', 'Final (May 21, Luzhniki Stadium, Moskva)',
        ],
    }[year]
    missing = set(expected) - rows
    if missing:
        raise ValueError((year, 'Check the original leg dates and venues', missing))


def test(year, check, source):
    name = 'Cup' if check == cup else 'European'
    records = Path(f'scripts/data/german{name}Windows{year - year % 2}.json')
    pages = {}

    def read(key, url):
        filename = key + (f'-{year}' if check == cup else '') + '.gz'
        if source:
            page = gzip.decompress((source / filename).read_bytes())
        else:
            page = subprocess.check_output(['curl', '-fsSL', '--max-time', '40', url])
        pages[key] = page
        return page

    if year < 2008:
        check_draw(year, pages, read)
        archive = pages[f'rsssf-{year}']
        check_early_windows(year, archive)
        marker = {2005: b'Mar 14', 2006: b'Aug 22', 2007: b'Mar 11'}[year]
        try:
            check_early_windows(year, archive.replace(marker, b'Jan 1'))
        except ValueError:
            print(year, 'checked the qualifier, last 16 and final and rejected a changed return date')
            return
        raise AssertionError(('Accepted changed return date', year))
    expected = json.loads(records.read_text())[str(year)]
    actual = check(year, read)
    if check == europe:
        check_draw(year, pages, lambda k, url: pages[k])
    if actual != expected or sum(record['games'] for record in actual) != (31 if check == cup else 125):
        raise AssertionError(('Archive mismatch', year, name))
    for key, page in pages.items():
        fake = changed(key, page)
        if fake == page:
            raise AssertionError(('Date not found', key))
        try:
            check(year, lambda k, url: fake if key == k else pages[k])
        except ValueError:
            continue
        raise AssertionError(('Accepted altered date', key))
    print(year, name, 'dates and fixtures matched. Changed dates rejected', len(pages))
    return len(pages)


def test_conflicts():
    # These scenarios move one match within the original league round.
    # Check a free Saturday for both clubs against every cup window,
    # including the two European games either side of Bremen's match.
    archive = json.loads(Path('src/data/bundesligaFixtures.json').read_text())
    for year, number, home, away, original, saturday in [
        (2013, 31, 'Frankfurt', 'Hannover 96', '2014-04-17', '2014-04-19'),
        (2015, 32, 'Werder Bremen', 'Stuttgart', '2016-05-02', '2016-04-30'),
        (2017, 23, 'Frankfurt', 'Leipzig', '2018-02-19', '2018-02-17'),
        (2017, 26, 'Werder Bremen', 'Koln', '2018-03-12', '2018-03-10'),
        (2017, 29, 'Leipzig', 'Leverkusen', '2018-04-09', '2018-04-07'),
        (2017, 30, 'Mainz', 'Freiburg', '2018-04-16', '2018-04-14'),
    ]:
        season = archive[str(year)]
        clubs = season['clubs']
        league = season['rounds']
        matchday = league[number - 1]
        schedule = []
        for kind in ('Cup', 'European'):
            source = Path(f'scripts/data/german{kind}Windows{year - 1}.json')
            schedule.extend(json.loads(source.read_text())[str(year)])
        if [original, clubs.index(home), clubs.index(away)] not in matchday:
            raise AssertionError(('Unexpected fixture', year))
        if saturday not in {d for d, _, _ in matchday} or date.fromisoformat(saturday).weekday() != 5:
            raise AssertionError(('Unexpected weekend', year))
        if [original, home, away] not in [m for r in schedule for m in r['conflicts']]:
            raise AssertionError(('Expected a cup conflict', year))
        reserved = {d for r in schedule for d in r['dates']}
        for team in (home, away):
            other = {d for r in league for d, h, a in r if team in (clubs[h], clubs[a]) and d != original}
            gap = min(abs((date.fromisoformat(d) - date.fromisoformat(saturday)).days) for d in other | reserved)
            if len(other) != 33 or gap < 3 or sum(d < saturday for d in other) != number - 1:
                raise AssertionError(('Alternative affects another fixture', year, team))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--fetch', action='store_true')
    mode.add_argument('--source', type=Path)
    args = parser.parse_args()
    test_conflicts()
    for year in range(2005, 2008):
        test(year, europe, args.source)
    if compiled() != Path('src/data/germanMatchWindows.json').read_text():
        raise AssertionError('Rebuild src/data/germanMatchWindows.json with scripts/qa/buildGermanMatchWindows.py')
    count = sum(test(year, check, args.source) for year in range(2008, 2018) for check in (cup, europe))
    if count != 203:
        raise AssertionError(('Unexpected source count', count))
