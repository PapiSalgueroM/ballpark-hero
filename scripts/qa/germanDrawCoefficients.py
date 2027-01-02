"""Check the 2008 to 2010 group seeding against a second historical source.

Pass --source DIR with the same archived pages as testGermanCupWindows.py.
Pass --rankings DIR containing trankYEAR.html from
https://kassiesa.net/uefa/data/method3/trank2008.html and method4 for
2009 and 2010. This check never edits the game or fetches data.
"""
from html import unescape
from pathlib import Path
import argparse
import gzip
import json
import re

from germanEuropeanDraw import pots


def ranks(text):
    clubs = {}
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', text, re.S | re.I):
        cells = [unescape(re.sub('<[^>]+>', '', cell)).strip() for cell in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S | re.I)]
        if len(cells) == 9 and re.fullmatch(r'[0-9]+[.][0-9]{3}', cells[-1]) and cells[2].isalpha():
            clubs[cells[1]] = int(cells[-1].replace('.', ''))
    return clubs


ALIASES = {
    'Barcelona': 'FC Barcelona', 'Lyon': 'Olympique Lyon', 'Inter Milan': 'Internazionale',
    'Bayern Munich': 'Bayern München', 'Roma': 'AS Roma', 'Porto': 'FC Porto',
    'Sporting CP': 'Sporting CP Lisbon', 'Marseille': 'Olympique Marseille',
    'Zenit Saint Petersburg': 'Zenit St. Petersburg', 'Steaua București': 'Steaua Bucuresti',
    'Bordeaux': 'Girondins Bordeaux', 'Basel': 'FC Basel', 'Dynamo Kyiv': 'Dinamo Kiev',
    'Milan': 'AC Milan', 'AZ': 'AZ Alkmaar', 'Rangers': 'Glasgow Rangers',
    'Olympiacos': 'Olympiakos Piraeus', 'Stuttgart': 'VfB Stuttgart', 'Beşiktaş': 'Besiktas',
    'Wolfsburg': 'VfL Wolfsburg', 'Debrecen': 'DVSC Debrecen', 'Zürich': 'FC Zürich',
    'Braga': 'Sporting Braga', 'Copenhagen': 'FC København', 'Hapoel Tel Aviv': 'Hapoel Tel-Aviv',
    'Auxerre': 'AJ Auxerre', 'Žilina': 'MSK Zilina', 'AaB': 'AaB Aalborg',
    'APOEL': 'APOEL Nicosia', 'Twente': 'FC Twente Enschede', 'Partizan': 'Partizan Belgrade',
}

# Clubs without an individual entry in the ranking archive. Keep the
# published group draw values, including the country contribution.
UNLISTED = {2008: {'CFR Cluj': 13398, 'BATE Borisov': 1760},
            2009: {'Rubin Kazan': 9525, 'Debrecen': 1633}, 2010: {'Bursaspor': 6890}}


def check(year, source, rankings):
    def read(key, _url):
        return gzip.decompress((source / (key + '.gz')).read_bytes())

    draw = pots(year, read)
    expected = json.loads(Path('src/data/germanEuropeanDraw.json').read_text())[str(year)]
    if [[list(row) for row in pot] for pot in draw] != expected:
        raise AssertionError(('Changed participants', year))
    archive = read(f'group_stage-{year}', None).decode()
    scores = ranks((rankings / f'trank{year}.html').read_text())
    points = {}
    for index, pot in enumerate(draw, 1):
        table = archive.split(f'Pot {index}</caption>')[1].split('</table>')[0]
        published = re.findall(r'\b[0-9]+\.[0-9]{3}\b', re.sub('<[^>]+>', ' ', table))
        for (club, _), number in zip(pot, published, strict=True):
            shown = int(number.replace('.', ''))
            score = scores.get(ALIASES.get(club, club))
            if club in UNLISTED[year]:
                if score is not None or shown != UNLISTED[year][club]:
                    raise AssertionError(('Check unlisted club', year, club, score, shown))
                score = shown
            # The 2008 group page prints 70.271 for Sporting. The ranking
            # gives 67.176. Both put Sporting above Schalke and Juventus.
            if year == 2008 and club == 'Sporting CP':
                if (shown, score) != (70271, 67176):
                    raise AssertionError(('Reconcile Sporting', shown, score))
            elif shown != score:
                raise AssertionError(('Coefficient mismatch', year, club, shown, score))
            points[club] = score
    holders = {2008: 'Manchester United', 2009: 'Barcelona', 2010: 'Inter Milan'}[year]

    def seeded():
        order = [holders] + sorted((c for c in points if c != holders), key=points.get, reverse=True)
        return [order[i:i+8] for i in range(0, 32, 8)]

    original = [[club for club, _ in pot] for pot in draw]
    if seeded() != original:
        raise AssertionError(('Seed order changed', year))
    print(year, 'confirmed four pots, ranked', 32 - len(UNLISTED[year]), 'unlisted', len(UNLISTED[year]))
    if year == 2008:
        del points['Atlético Madrid']
        points['Schalke 04'] = scores['Schalke 04']
        if points['Schalke 04'] != 67078:
            raise AssertionError('Recheck the third German seed')
        altered = seeded()
        changes = [set(p) - set(q) for p, q in zip(altered, original)]
        if changes != [set(), {'Schalke 04'}, {'Juventus'}, {'Fenerbahçe'}]:
            raise AssertionError(('Qualification changes', changes))
        print('If Schalke qualify, Schalke enter pot two, Juventus pot three and Fenerbahçe pot four.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--rankings', type=Path, required=True)
    args = parser.parse_args()
    for edition in range(2008, 2011):
        check(edition, args.source, args.rankings)
