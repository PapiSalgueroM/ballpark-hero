"""Check the opening French Champions League places against the club and qualifying archives."""
from pathlib import Path
import gzip
import hashlib
import json
import re
import sys

folder = Path(sys.argv[1])
names = {
    'Paris': 'PSG', 'AS Monaco': 'Monaco', 'Lille OSC': 'Lille', 'Toulouse FC': 'Toulouse',
    'Olympique Marseille': 'Marseille', 'Olympique Lyonnais': 'Lyon', 'AJ Auxerre': 'Auxerre', 'OGC Nice': 'Nice',
}


def source(file):
    data = gzip.decompress((folder / file).read_bytes())
    print(file, hashlib.sha256(data).hexdigest(), file=sys.stderr)
    if data[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return data.decode('utf-16')
    return data.decode('utf-8' if file.startswith('u') else 'latin1')


def french_clubs(page):
    teams = re.findall(r'<span slot="primary">([^<]*)</span>\s*<span slot="secondary" class="team-name__country-code">\(FRA\)', page)
    field = {names.get(team, team) for team in teams}
    assert len(field) == len(teams)
    return field


def season(year):
    page = source(f'u{year - 1 if year <= 2006 else year}.gz')
    short = str(year + 1)[2:]
    assert f'<title>Season {year}/{short} Clubs | UEFA Champions League' in page
    field = french_clubs(page)
    assert len(field) == (3 if year < 2024 else 4)
    qualifiers = set()
    if year < 2025:
        report = source(f'e{year}.gz')
        assert f'{year}-{short}' in report.split('</TITLE>')[0]
        rounds, main = report.split('<A NAME="ccg">')
        assert 'Group Phase' in main[:24] or 'League Stage' in main[:24]
        for line in rounds.splitlines():
            if ' Fra ' not in line:
                continue
            if line[25:28] == 'Fra':
                team = line[:25].strip()
            else:
                assert line[55:58] == 'Fra', line
                team = line[30:55].strip()
            qualifiers.add(names.get(team, team))
    else:
        qualifiers = french_clubs(page.split('teams-overview__label">Play-offs</h2>')[1])
        assert qualifiers == {'Nice'}
    assert qualifiers <= field
    return {name: 'draw' if name in qualifiers else 'in' for name in sorted(field)}


print(json.dumps({year: season(year) for year in range(2005, 2026)}, indent=2))
