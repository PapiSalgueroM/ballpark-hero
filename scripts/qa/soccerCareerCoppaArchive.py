"""Offline comparison with RSSSF tablesi/italcup06.html through italcup08.html.

Pass the directory containing those three pages. The real results are used
only to trace which winners met in each subsequent round, never for gameplay.
"""
from pathlib import Path
import json
import re
import subprocess
import sys

source = Path(sys.argv[1])
archive = json.loads(subprocess.check_output(['node', '-e', """
const {outputFiles} = require('esbuild').buildSync({
  entryPoints: ['src/lib/soccerCareerCoppaCalendar.ts'], format: 'cjs', bundle: true, write: false,
});
const out = { exports: {} };
new Function('module', 'exports', outputFiles[0].text)(out, out.exports);
console.log(JSON.stringify(out.exports.coppaDraws));
"""]))
months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
names = {'Inter': 'Inter Milan', 'Internazionale': 'Inter Milan', 'Milan': 'AC Milan', 'Chievo': 'Chievo Verona'}


def check(year, draw):
    path = source / f'italcup{(year + 1) % 100:02}.html'
    text = path.read_text(encoding='cp1252').split('1/8 Finals', 1)[1].split('<p>')[0]
    games = {}
    for line in text.splitlines():
        date = re.search(r'\[([A-Z][a-z]{2}) (\d+)(?:,|\])', line)
        if date:
            token = f'{months.index(date[1]) + 1:02}{int(date[2]):02}'
        game = re.match(r'^([A-Za-z]+)\s+(\d+)[–-](\d+)\s+([A-Za-z]+)\s*$', line)
        if game:
            key = (token, names.get(game[1], game[1]), names.get(game[4], game[4]))
            assert key not in games, key
            games[key] = (int(game[2]), int(game[3]))
    total = len(games)
    assert total == (29 if year == 2007 else 30), (year, total)
    teams = [name for tie in draw['last16'] for name in tie[:2]]
    assert len(set(teams)) == len(teams) == 16
    for stage in [[tie[2:] for tie in draw['last16']], draw['quarters'], draw['semis'], [draw['final']]]:
        winners = []
        for i, dates in enumerate(stage):
            a, b = teams[i * 2:i * 2 + 2]
            ah, ba = games.pop((dates[0], a, b))
            bh, aa = games.pop((dates[1], b, a)) if len(dates) == 2 else (0, 0)
            assert (ah + aa, aa) != (bh + ba, ba)
            winners.append(a if (ah + aa, aa) > (bh + ba, ba) else b)
        teams = winners
    assert not games
    print(year, 'matched', total, 'dates, hosts and pairings for all 15 ties')


for season, field in archive.items():
    check(int(season), field)
