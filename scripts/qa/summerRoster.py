"""Cross-check the 2025 squad list and write the TypeScript snapshot to stdout.
See docs/CLUB-WORLD-CUP.md for inputs and reproducible commands. Requires Poppler and lxml.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
from lxml import html

# The HTML lists clubs by group. The PDF uses an alphabetical index.
# Map the two orders explicitly rather than guessing club aliases.
names = [
    "Al Ahly", "Inter Miami", "Palmeiras", "Porto",
    "Atletico Madrid", "Botafogo", "PSG", "Seattle Sounders",
    "Auckland City", "Bayern Munich", "Benfica", "Boca Juniors",
    "Chelsea", "Esperance", "Flamengo", "LAFC",
    "Inter Milan", "Monterrey", "River Plate", "Urawa Red Diamonds",
    "Dortmund", "Fluminense", "Mamelodi Sundowns", "Ulsan HD",
    "Al Ain", "Juventus", "Man City", "Wydad Casablanca",
    "Al Hilal", "Pachuca", "Real Madrid", "Red Bull Salzburg",
]
pages = [
    0, 24, 28, 4, 8, 20, 5, 11,
    18, 17, 29, 12, 14, 13, 9, 16,
    3, 31, 21, 1, 25, 15, 22, 26,
    2, 6, 30, 7, 10, 23, 19, 27,
]
assert sorted(pages) == list(range(32))


def clean(s):
    return re.sub(r'\s+', ' ', s).strip()


source, mirror = map(Path, sys.argv[1:3])
assert hashlib.sha256(source.read_bytes()).hexdigest() == "1f08cb6f9e71e0aa304588102e6e95b69bb4a6224e63f187c5ae1365a6cbc220"
raw = subprocess.check_output(['pdftotext', '-layout', str(source), '-'], text=True).split('\f')
web = html.parse(str(mirror))
tables = web.xpath('//table[contains(@class,"plainrowheaders")]')[:32]
assert len(tables) == len(names)

rows = {}
for club_index, page in zip(pages, raw):
    club = names[club_index]
    for line in page.splitlines():
        start = re.match(r'^\s*(\d{1,2})\s+(GK|DF|MF|FW)\s+(.+?)\s{2,}', line)
        if not start:
            continue
        number, position, title = start.groups()
        birth = re.search(r'(\d\d)/(\d\d)/(\d{4})', line)
        if not birth:
            raise ValueError((club, number, title))
        day, month, year = birth.groups()
        key=(club, int(number), position, f'{year}-{month}-{day}')
        assert key not in rows
        rows[key] = clean(title)

verified = {}
wiki = {}
for club, table in zip(names, tables):
    for tr in table.xpath('.//tr')[1:]:
        cells = [clean(e.text_content()) for e in tr.xpath('./td|./th')]
        if len(cells) != 5:
            continue
        num, pos, _, name, date = cells
        birth = re.search(r'\d{4}-\d\d-\d\d', date)
        if not num.isnumeric() or not birth:
            continue
        key=(club, int(num), pos[-2:], birth.group())
        name = re.split(r'\s*[\[(]', name)[0].strip()
        assert key not in wiki
        wiki[key] = name
        if key in rows:
            verified[key] = name

assert len(rows) == len(verified) == 1000
assert [(club, shirt) for club, shirt, _, _ in wiki.keys() - rows.keys()] == [('Porto', 94)]
# Two outfielders registered on 2 July. The simulation has no dated updates to this list.
late = {('Chelsea', 20): 'João Pedro', ('Al Hilal', 10): 'Abderrazak Hamdallah'}
pools = {name: [] for name in names}
for (club, shirt, pos, _), name in verified.items():
    if (club, shirt) in late:
        assert name == late[(club, shirt)]
        continue
    if pos != 'GK':
        pools[club].append([shirt, {'DF': 'DEF', 'MF': 'MID', 'FW': 'ATT'}[pos], name])
assert sum(map(len, pools.values())) == 879
print("""// Generated from the 2025 squad lists. See docs/CLUB-WORLD-CUP.md.
// Background scoring only for an entrant without its own squad in the saved world.
export type SummerPlayer = readonly [shirt: number, line: 'DEF' | 'MID' | 'ATT', name: string];
export const SUMMER_OUTFIELD: ReadonlyMap<string, readonly SummerPlayer[]> = new Map<string, SummerPlayer[]>([""")
for club, players in pools.items():
    assert len({p[0] for p in players}) == len({p[2] for p in players}) == len(players)
    assert all(name.strip() and name.isprintable() for _, _, name in players)
    print('  ' + json.dumps([club, sorted(players)], ensure_ascii=False, separators=(',',':')) + ',')
print(']);')
