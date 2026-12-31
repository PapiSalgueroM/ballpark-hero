"""Read compressed UEFA and RSSSF pages from a local source folder.
u2004.gz, u2005.gz, u2007.gz onwards are the UEFA season IDs minus one.
For example, u2004.gz is www.uefa.com/uefachampionsleague/history/seasons/2005/clubs/
and u2007.gz is www.uefa.com/uefachampionsleague/history/seasons/2008/clubs/.
e2005.gz through e2024.gz are www.rsssf.org/ec/ec200506.html and so on.
Redirect stdout to a file for soccerCareerItalianAcademy.mjs --access <file>.
"""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys

folder = Path(sys.argv[1])
names = {
    'Inter': 'Inter Milan', 'Internazionale': 'Inter Milan', 'Milan': 'AC Milan',
    'Milan AC': 'AC Milan', 'Chievo': 'Chievo Verona', 'Chievo (Verona)': 'Chievo Verona',
    'SS Lazio (Roma)': 'Lazio', 'Lazio (Roma)': 'Lazio', 'AS Roma': 'Roma',
    'Sampdoria UC (Genova)': 'Sampdoria', 'SSC Napoli': 'Napoli',
}


def source(file):
    data = gzip.decompress((folder / file).read_bytes())
    print(file, hashlib.sha256(data).hexdigest(), file=sys.stderr)
    if data[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return data.decode('utf-16')
    return data.decode('utf-8' if file.startswith('u') else 'latin1')


def season(year):
    # UEFA's URL numbering jumps between 2006/07 and 2007/08.
    page = source(f'u{year - 1 if year <= 2006 else year}.gz')
    short = str(year + 1)[2:]
    assert f'<title>Season {year}/{short} Clubs | UEFA Champions League' in page
    teams = re.findall(r'<span slot="primary">([^<]*)</span>\s*<span slot="secondary" class="team-name__country-code">\(ITA\)', page)
    field = {names.get(team, team) for team in teams}
    assert len(field) == len(teams) and len(field) in (3, 4, 5), (year, field)
    qualifiers = set()
    if year < 2025:
        report = source(f'e{year}.gz')
        assert f'{year}-{short}' in report.split('</TITLE>')[0], year
        rounds, main = report.split('<A NAME="ccg">')
        assert 'Group Phase' in main[:24] or 'League Stage' in main[:24]
        for line in rounds.splitlines():
            if ' Ita ' not in line:
                continue
            # The two 25-character club columns precede the country codes.
            if line[25:28] == 'Ita':
                team = line[:25].strip()
            else:
                assert line[55:58] == 'Ita', (year, line)
                team = line[30:55].strip()
            qualifiers.add(names.get(team, team))
        if year == 2006:
            assert re.search(r'Milan AC\s+Ita\s+Liverpool\s+Eng\s+2-1', main.split('NAME="ccf">')[1])
    else:
        # All four Italian clubs entered the 2025/26 league phase directly.
        assert field == {'Napoli', 'Inter Milan', 'Atalanta', 'Juventus'}
        assert '(ITA)' not in page.split('teams-overview__label">Play-offs</h2>')[1]
    assert qualifiers <= field, (year, qualifiers, field)
    return {name: 'draw' if name in qualifiers else 'in' for name in sorted(field)}


print(json.dumps({year: season(year) for year in range(2005, 2026)}, indent=2))
