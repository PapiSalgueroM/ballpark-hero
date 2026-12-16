from collections import Counter
from hashlib import sha256
from html import unescape
from pathlib import Path
import argparse
import json
import re
from urllib.parse import quote
import unicodedata

from pypdf import PdfReader

REGISTER_URL = 'https://images.gc.eflservices.co.uk/c0eadad0-aba0-11f1-ab8f-c3717d4e1e2b.pdf'
REGISTER_SHA = 'f051ee94b3473f5441cbbd9061d2c196b0f69f303de979e394c374887721dd53'
BASE_ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.2/teams'
CLUB_KEYS = {'Queens Park Rangers': 'QPR', 'West Bromwich Albion': 'West Brom',
             'West Ham United': 'West Ham', 'Wolverhampton Wanderers': 'Wolves'}
WIKI_AFC = frozenset({'Swansea City', 'Wrexham'})
ESPN_ROLES = {'G': 'GK', 'D': 'DEF', 'M': 'MID', 'F': 'FWD'}
WIKI_ROLES = {'GK': 'GK', 'DF': 'DEF', 'MF': 'MID', 'FW': 'FWD'}
# Factual name variants checked against the same club and registration number. Each entry must identify an ESPN and independently
# listed first-team row that already agree on their broad position.
REGISTER_ALIASES = {
    'Birmingham City': {5: 'Alex Cochrane', 7: 'August Priske', 12: 'Kristoffer Lund'},
    'Blackburn Rovers': {2: 'Ryan Alebiousu', 17: 'Sam Morsy'},
    'Bolton Wanderers': {6: 'Max Conway', 8: 'Sam Dalby', 9: 'Ben Davies', 12: 'Akin Famewo',
                        18: 'Atsuki Ito', 22: 'Josh Sheehan'},
    'Bristol City': {4: 'Sam Bell', 20: 'Sam Tickle', 24: 'Joe Williams'},
    'Burnley': {1: 'Anel Ahmedhodzic', 7: 'Josh Cullen', 8: 'Igor Julio', 13: 'Josh Laurent',
                20: 'Dastan Satpaev', 24: 'Jamie Vardy'},
    'Cardiff City': {12: 'Alex Robertson', 16: 'Ollie Tanner', 21: 'Chris Willock'},
    'Charlton Athletic': {19: 'Dan McNamara', 24: 'Joe Rankin-Costello'},
    'Derby County': {19: 'Sammie Szmodics', 20: 'Charlie Taylor', 22: 'Josh Vickers', 23: 'Joe Ward'},
    'Lincoln City': {1: 'Tom Bayliss', 3: 'Andrei Coubis', 4: 'Freddie Draper', 8: 'Recco Hackett-Fairchild',
                     11: 'Ben House', 12: 'Dom Jefferies', 23: 'Ivan Varfolomeev'},
    'Middlesbrough': {1: 'Max Arfsten', 5: 'Neto Borges', 8: 'Sam Byram', 11: 'Sam Edmundson',
                     13: 'Myles Peart-Harris', 18: 'Jon McLaughlin'},
    'Millwall': {3: 'Danny Batth', 4: 'Josh Coburn', 7: 'Max Crocombe', 13: 'Mihailo Ivanovic'},
    'Norwich City': {8: 'Pape Diallo', 10: 'Sam Field', 18: 'Kenny McLean'},
    'Preston North End': {15: 'Andy Moran', 18: 'Brad Potts', 23: 'Andrija Vukcevic'},
    'Queens Park Rangers': {7: 'Jake Clark-Salter', 8: 'Jimmy Dunne'},
    'Sheffield United': {5: 'Ben Brereton Díaz', 13: 'Matt Doherty', 22: 'Joe Rothwell', 23: 'Femi Seriki'},
    'Southampton': {10: 'Caspar Jander', 19: 'Mads Roerslev', 23: 'Léo Scienza'},
    'Stoke City': {7: 'Frank Fielding', 9: 'Sam Gallagher', 10: 'Ben Gibson', 16: 'Ben Johnson',
                  17: 'Bosun Lawal', 20: 'Ben Pearson', 23: 'Maksym Taloverov', 25: 'Ben Wilmot'},
    'Swansea City': {4: 'Ben Cabango', 18: 'Josh Tymon'},
    'Watford': {18: 'Matthew Pollock', 21: 'Sam Walker'},
    'West Bromwich Albion': {1: 'Tammer Bany', 3: 'Toby Collyer', 7: 'Matt Ingram', 9: 'Chris Mepham', 18: 'Barney Stewart'},
    'West Ham United': {10: 'Max Kilman'},
    'Wolverhampton Wanderers': {6: 'Tommy Doyle', 7: 'Toti Gomes'},
    'Wrexham': {5: 'Jacques Ekomie', 7: 'Danny Imray', 8: 'Matty James', 11: 'Kieffer Moore', 16: 'Sam Smith',
                17: 'Zak Vyner', 18: 'Danny Ward', 20: 'Josh Windass', 21: 'Joe Worrall'},
}
WIKI_ALIASES = {
    'Birmingham City': {'Bradley Mayo': 'Brad Mayo'},
    'Blackburn Rovers': {'Oladapo Afolayan': 'Dapo Afolayan', 'Ryan Alebiousu': 'Ryan Alebiosu', 'Sam Morsy': 'Samy Morsy'},
    'Bolton Wanderers': {'Thelonius Bair': 'Theo Bair', 'Christian Forino Joseph': 'Chris Forino-Joseph'},
    'Bristol City': {'Dominic Ballard': 'Dom Ballard', 'Robert Dickie': 'Rob Dickie'},
    'Cardiff City': {'William Fish': 'Will Fish'},
    'Charlton Athletic': {'Robert Apter': 'Rob Apter', 'Joshua Edwards': 'Josh Edwards', 'Matthew Godden': 'Matt Godden',
                          'William Mannion': 'Will Mannion', 'Dan McNamara': 'Danny McNamara'},
    'Derby County': {'Corey Taylor': 'Corey Blackett-Taylor', 'Matthew Clarke': 'Matt Clarke'},
    'Lincoln City': {'Ayodeji Elerewe': 'Deji Elerewe', 'Thomas Hamer': 'Tom Hamer', 'Joshua Honohan': 'Josh Honohan',
                     'Isaac Olaofe': 'Tanto Olaofe', 'Robert Street': 'Rob Street', 'Recco Hackett-Fairchild': 'Reeco Hackett'},
    'Middlesbrough': {'Solomon Brynn': 'Sol Brynn'},
    'Norwich City': {'Anis Slimane': 'Anis Ben Slimane', 'Benjamin Chrisene': 'Ben Chrisene'},
    'Portsmouth': {'Ebrima Adams': 'Ebou Adams', 'Rocco Robert Shein': 'Rocco Shein'},
    'Preston North End': {'Harrison Clarke': 'Harry Clarke', 'Alistair McCann': 'Ali McCann', 'Odeluga Offiah': 'Odel Offiah',
                         'Andy Moran': 'Andrew Moran'},
    'Queens Park Rangers': {'Amadou Salif Mbengue': 'Amadou Mbengue'},
    'Sheffield United': {'Oliver Arblaster': 'Ollie Arblaster', 'Thomas Cannon': 'Tom Cannon'},
    'Southampton': {'Cameron Bragg': 'Cam Bragg'},
    'Stoke City': {'Joshua Griffiths': 'Josh Griffiths'},
    'Swansea City': {'Andrew Fisher': 'Andy Fisher'},
    'Watford': {'Omar-Haktab Traoré': 'Omar Traoré'},
    'West Bromwich Albion': {'Michael Johnston': 'Mikey Johnston', 'Jimmy Morgan': 'Jimmy-Jay Morgan',
                            'Nathaniel Phillips': 'Nat Phillips'},
    'West Ham United': {'Valentín Castellanos': 'Taty Castellanos', 'Max Kilman': 'Maximilian Kilman'},
    'Wolverhampton Wanderers': {'Fernando López': 'Fer López'},
    'Wrexham': {'Benjamin Whiteman': 'Ben Whiteman'},
}


# Comparison gaps resolved with explicitly checked player or match sources.
# The EFL row anchors registration. Two role sources are listed for each entry.
SUPPLEMENTAL = {
    'Birmingham City': {
        9: ('Kanya Fujimoto', 'MID', ['https://eflchampionship.co.uk/transfers/fujimoto-joins-tokyo-verdy-on-loan-from-birmingham',
                                     'https://en.wikipedia.org/wiki/Kanya_Fujimoto']),
    },
    'Blackburn Rovers': {
        1: ('Oladapo Afolayan', 'FWD', ['https://theanalyst.com/players/295/oladapo-afolayan',
                                       'https://www.premierleague.com/en/players/247620/oladapo-afolayan/overview']),
        10: ('Felix Goddard', 'GK', ['https://www.rovers.co.uk/teams/u21',
                                     f'{BASE_ESPN}/365/roster?season=2026']),
    },
    'Norwich City': {
        20: ('Vicente Reyes', 'GK', ['https://www.canaries.co.uk/content/reyes-signs-new-norwich-city-contract',
                                     'https://en.wikipedia.org/wiki/Vicente_Reyes_(footballer)']),
    },
    'Portsmouth': {
        6: ('Terry Devlin', 'MID', ['https://www.portsmouthfc.co.uk/teams/first-team/',
                                   f'{BASE_ESPN}/385/roster?season=2026']),
        12: ('Marko Milovanović', 'FWD', ['https://www.portsmouthfc.co.uk/news/2026/october/14/three-changes-against-sheffield-united/',
                                         f'{BASE_ESPN}/385/roster?season=2026']),
        17: ('Adrian Segečić', 'MID', ['https://www.portsmouthfc.co.uk/teams/first-team/',
                                       f'{BASE_ESPN}/385/roster?season=2026']),
    },
    'Queens Park Rangers': {
        20: ('Matteo Salamon', 'GK', ['https://sportsgazette.co.uk/qprs-matteo-salamon-talks-loan-lessons-and-what-hes-learnt-from-pierce-charles/',
                                      'https://en.wikipedia.org/wiki/2026%E2%80%9327_Queens_Park_Rangers_F.C._season']),
    },
    'Sheffield United': {
        11: ('Adam Davies', 'GK', ['https://www.thestar.co.uk/sport/football/sheffield-united/sheffield-united-make-key-decision-over-players-future-as-another-puzzle-piece-put-in-place-ahead-of-rebuild-7842446',
                                  'https://www.soccerbase.com/players/player.sd?player_id=67979']),
    },
    'Southampton': {
        21: ('Jack Stephens', 'DEF', ['https://www.southamptonfc.com/en/teams/mens-team',
                                       'https://en.wikipedia.org/wiki/Southampton_F.C.#Players']),
    },
    'Watford': {
        6: ('James Clarridge', 'DEF', ['https://www.sofascore.com/football/player/james-clarridge/1144960',
                                      f'{BASE_ESPN}/395/roster?season=2026']),
        8: ('Jack Grieves', 'MID', ['https://www.watfordfc.com/teams/',
                                    'https://en.wikipedia.org/wiki/Watford_F.C.#Players']),
    },
    'West Ham United': {
        19: ('Morato', 'DEF', ['https://cdn.whufc.com/en/teams/mens-team/morato',
                               'https://en.wikipedia.org/wiki/Morato_(footballer,_born_2001)']),
    },
}
ON_LOAN_AT_CUT = {
    'Watford': {
        13: ['https://www.watfordfc.com/teams/', 'https://chelmsfordcityfc.com/player/alfie-marriott/'],
    },
}


def sha(file):
    return sha256(file.read_bytes()).hexdigest()

def key(value):
    normalized = unicodedata.normalize('NFKD', unescape(value)).casefold()
    plain = normalized.translate(str.maketrans({'ø': 'o', 'ł': 'l', 'ð': 'd', 'đ': 'd', 'æ': 'ae', 'œ': 'oe'}))
    return ''.join(re.findall('[a-z0-9]+', ''.join(c for c in plain if not unicodedata.combining(c))))

def tokens(value):
    value = value.replace("'", '').replace('’', '').replace('-', ' ')
    return [key(word) for word in value.split() if key(word)]

def register(root):
    file = root / 'efl-september.pdf'
    if sha(file) != REGISTER_SHA:
        raise ValueError('The September registration source digest changed')
    records = {}
    for i, page in enumerate(PdfReader(file).pages[1:49], 2):
        lines = [line.strip() for line in page.extract_text(extraction_mode='layout').splitlines() if line.strip()]
        label = lines[1]
        if not label.endswith(' - In Squad Players'):
            if not label.endswith(' - Under 21 Contract players'):
                raise ValueError(f'Unexpected page label {i}: {label}')
            continue
        club = label.removesuffix(' - In Squad Players')
        players = []
        for line in lines[3:]:
            match = re.fullmatch(r'(\d+)\s+(.+?)(?:\s{2,}Yes)?', line)
            if not match or int(match[1]) != len(players) + 1 or ',' not in match[2]:
                raise ValueError(f'Bad registration row {i}: {line}')
            # The PDF text layer concatenates the homegrown field on this row.
            name = 'Vardy, Jamie Richard' if i == 10 and match[2] == 'YesVardy, Jamie Richard' else match[2]
            players.append(name)
        if not 18 <= len(players) <= 25 or club in records:
            raise ValueError(f'Bad registration page {i} for {club}')
        records[club] = (i, players)
    if len(records) != 24:
        raise ValueError(f'Expected 24 Championship clubs, got {len(records)}')
    return records

def plain_html(html):
    return ' '.join(unescape(re.sub('<[^>]*>', '', html)).split())

def wiki(root, team):
    file = root / f'wiki-{team}.html'
    html = file.read_text(encoding='utf-8')
    sections = re.findall(r'<section\b[^>]*aria-labelledby="(?:First[-_]team_squad|Current_squad|Squad)"[^>]*>(.*?)</section>', html, re.S)
    if len(sections) != 1:
        raise ValueError(f'{file}: expected one first-team section, found {len(sections)}')
    squads = re.findall(r'<table\b[^>]*class="[^"]*football-squad[^>]*>.*?</table>', sections[0], re.S)
    players = {}
    for table in squads:
        for row in re.findall(r'<tr\b.*?</tr>', table, re.S):
            pos = re.search(r'<abbr\s+title="[^"]*">\s*(GK|DF|MF|FW)\s*</abbr>', row)
            name = re.search(r'<span\s+class="fn"[^>]*>(.*?)</span>', row, re.S)
            if not pos or not name:
                continue
            title = plain_html(name[1])
            player_key = key(title)
            if player_key in players:
                raise ValueError(f'{file}: duplicate first-team name {title}')
            players[player_key] = (title, WIKI_ROLES[pos[1]])
    if len(players) < 20:
        raise ValueError(f'{file}: only {len(players)} first-team rows')
    return players

def matches_registration(official, display):
    surname, forenames = official.split(',', 1)
    d = tokens(display)
    s, f = tokens(surname), tokens(forenames)
    if not d:
        return False
    if len(d) == 1:
        return d[0] == key(surname) or d[0] == (f[0] if f else None)
    if key(display) in {key(surname + ' ' + forenames), key(forenames + ' ' + surname)}:
        return True
    return set(d) <= set(s + f) and bool(set(d) & set(s)) and bool(set(d) & set(f))

def compile_club(root, club, team_id, names):
    espn = json.loads((root / f'espn-{team_id}.json').read_bytes())
    if espn['team']['id'] != team_id or espn['season']['year'] != 2026 or espn['team']['displayName'] != club:
        raise ValueError(f'Mismatched ESPN roster for {club}')
    squad = wiki(root, team_id)
    players = {}
    for athlete in espn['athletes']:
        display = athlete['displayName']
        normalized = key(display)
        if normalized in players:
            raise ValueError(f'Duplicate ESPN display name {club}: {display}')
        players[normalized] = athlete
    written = []
    excluded = []
    supported = []
    used = set()
    for num, name in enumerate(names, 1):
        loan_sources = ON_LOAN_AT_CUT.get(club, {}).get(num)
        if loan_sources:
            excluded.append((num, name, 'out-on-loan', loan_sources))
            continue
        supplemental = SUPPLEMENTAL.get(club, {}).get(num)
        if supplemental:
            display, role, sources = supplemental
            written.append((num, f'efl-{team_id}-{num}', display, role))
            supported.append({'registerRow': num, 'name': display, 'role': role, 'sources': sources})
            continue
        override_name = REGISTER_ALIASES.get(club, {}).get(num)
        override = key(override_name) if override_name else None
        candidates = [player for candidate, player in players.items()
                      if candidate == override or (override is None and matches_registration(name, player['displayName']))]
        candidate_labels = [player['displayName'] for player in candidates]
        if len(candidates) != 1:
            if override is not None:
                raise ValueError(f'{club} register row {num}: checked ESPN alias disappeared')
            excluded.append((num, name, 'identity-missing' if not candidates else 'identity-ambiguous', candidate_labels))
            continue
        player = candidates[0]
        espn_name = player['displayName']
        wikipedia = squad.get(key(WIKI_ALIASES.get(club, {}).get(espn_name, espn_name)))
        espn_role = ESPN_ROLES.get(player.get('position', {}).get('abbreviation'))
        if not wikipedia or espn_role != wikipedia[1]:
            excluded.append((num, name, 'role-missing' if not wikipedia else 'role-conflict',
                             [espn_name, espn_role, wikipedia[1] if wikipedia else None]))
            continue
        if player['id'] in used:
            raise ValueError(f'Multiple registered rows joined to player {club}: {espn_name}')
        used.add(player['id'])
        written.append((num, f"espn-{player['id']}", wikipedia[0], espn_role))
    return written, excluded, supported, len(squad)

def wiki_url(club):
    title = club.replace(' ', '_') + ('_A.F.C.' if club in WIKI_AFC else '_F.C.')
    return 'https://en.wikipedia.org/wiki/' + quote(title)


def output_files(official, ids, source_dir):
    source = [
        '/** Independently checked senior registrations from the September EFL list.',
        ' * Broad roles describe the data sources. Lineups and ratings are game estimates.',
        ' * Regenerate with scripts/genChampionshipSeniorSquads.py against saved sources.',
        ' */',
        "export const CHAMPIONSHIP_SENIOR_SQUAD_DATE = '2026-09-08' as const;",
        "export const CHAMPIONSHIP_SENIOR_SQUAD_SNAPSHOT = 'eng-championship-2026-09-08-senior-v1' as const;",
        '',
        'export interface ChampionshipSeniorPlayer {',
        '  id: string;',
        '  name: string;',
        "  role: 'GK' | 'DEF' | 'MID' | 'FWD';",
        '}',
        '',
        'export const CHAMPIONSHIP_SENIOR_SQUADS_2026: Readonly<Record<string, readonly ChampionshipSeniorPlayer[]>> = {',
    ]
    receipt = {
        'date': '2026-09-08',
        'checkedOn': '2026-12-11',
        'register': {'url': REGISTER_URL, 'bytes': (source_dir / 'efl-september.pdf').stat().st_size, 'sha256': REGISTER_SHA},
        'espnIndex': {'url': BASE_ESPN, 'sha256': sha(source_dir / 'espn-teams.json')},
        'clubs': {},
    }
    seen = set()
    roster_payload = {}
    for club, (page, names) in official.items():
        team_id = ids[club]
        written, excluded, supported, wiki_size = compile_club(source_dir, club, team_id, names)
        key_for_game = CLUB_KEYS.get(club, club)
        espn_path = source_dir / f'espn-{team_id}.json'
        wiki_path = source_dir / f'wiki-{team_id}.html'
        revision = re.search(r'oldid=(\d+)', wiki_path.read_text(encoding='utf-8'))
        if not revision:
            raise ValueError(f'Could not pin the Wikipedia revision for {club}')
        receipt['clubs'][key_for_game] = {
            'registered': len(names), 'verified': len(written), 'registerPage': page,
            'espn': {'url': f'{BASE_ESPN}/{team_id}/roster?season=2026', 'sha256': sha(espn_path)},
            'wiki': {'url': wiki_url(club), 'revision': int(revision[1]), 'rows': wiki_size, 'sha256': sha(wiki_path)},
            'supplemental': supported,
            'withheld': [{'registerRow': number, 'registeredName': name, 'reason': reason, 'comparison': evidence}
                         for number, name, reason, evidence in excluded],
        }
        source.append(f'  {json.dumps(key_for_game, ensure_ascii=False)}: [')
        roster_payload[key_for_game] = []
        for _, player_id, name, role in written:
            if player_id in seen:
                raise ValueError(f'Duplicate verified player {player_id}: {name} in {club}')
            seen.add(player_id)
            roster_payload[key_for_game].append({'id': player_id, 'name': name, 'role': role})
            source.append(f'    {{ id: "{player_id}", name: {json.dumps(name, ensure_ascii=False)}, role: "{role}" }},')
        source.append('  ],')
        print(f'{club:24} {len(written):2}/{len(names):2} verified {dict(Counter(row[2] for row in excluded))}')
    source.append('};')
    source.append('')
    receipt['totals'] = {
        key: sum(club[key] for club in receipt['clubs'].values())
        for key in ('registered', 'verified')
    }
    roster_json = json.dumps(roster_payload, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    receipt['verifiedDataSha256'] = sha256(roster_json).hexdigest()
    print('League', receipt['totals'])
    return {
        'src/data/clubManagerChampionshipSquads2026.ts': '\n'.join(source),
        'scripts/data/championshipSeniorSquads2026.receipt.json': json.dumps(receipt, ensure_ascii=False, indent=2) + '\n',
    }


def main():
    parser = argparse.ArgumentParser(description='Rebuild the pinned September Championship team snapshot from saved files.')
    parser.add_argument('source_dir', type=Path, help='Raw EFL PDF plus ESPN JSON and Wikipedia HTML named in the audit')
    parser.add_argument('--check', action='store_true', help='Compare without writing generated data or receipt')
    args = parser.parse_args()
    root = args.source_dir
    ids = {row['team']['displayName']: row['team']['id']
           for row in json.loads((root / 'espn-teams.json').read_bytes())['sports'][0]['leagues'][0]['teams']}
    official = register(root)
    if ids.keys() != official.keys():
        raise ValueError('ESPN and EFL club fields differ')
    for relative, data in output_files(official, ids, root).items():
        target = Path(__file__).resolve().parent.parent / relative
        if args.check:
            if target.read_text(encoding='utf-8') != data:
                raise ValueError(f'Generated contents differ from {relative}')
        else:
            pending = target.with_suffix(target.suffix + '.tmp')
            pending.write_text(data, encoding='utf-8', newline='\n')
            pending.replace(target)


if __name__ == '__main__':
    main()
