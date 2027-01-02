"""Verify 2002/03 to 2018/19 league data. See FRENCH-SEASONS.md."""
import ast
from collections import Counter
from datetime import date, datetime
from itertools import permutations
import json
from pathlib import Path
import re
import sys

from coupe2020 import content
from french2020 import archive, delays_2015, match_date, plain, team
from frenchTransition import NAMES, audit, league_rows


def verify_card_counts(rows, year):
    # Equal totals can hide different frequencies of multiple dismissals
    # or two bookings alongside a red. Compare each joint sample instead.
    source = Path('src/lib/soccerCareerFrenchDiscipline.ts').read_text()
    counts = source.split(f'  {year}: {{', 1)[1].split('  },', 1)[0]
    for label, side in [('home', 'H'), ('away', 'A')]:
        grouped = ast.literal_eval(re.search(rf'{label}: distribution\((\[.+\])\)', counts)[1])
        stored = Counter({(r, y): n for r, col in enumerate(grouped) for y, n in enumerate(col) if n})
        played = Counter((int(row[side + 'R']), int(row[side + 'Y'])) for row in rows
                         if row[side + 'R'] != '' and row[side + 'Y'] != '')
        assert stored == played, (year, label, stored - played, played - stored)
        assert sum(played.values()) == (379 if year == 2016 else 380)


def compare_2004(folder, games):
    # The Friday event is a postponed placeholder for the Sunday match.
    events = json.loads((folder / '20050429.json').read_text())['events']
    event, = [e for e in events if e['id'] == '182360']
    assert event['status']['type']['name'] == 'STATUS_POSTPONED' and event['date'].startswith('2005-04-29')
    match, = event['competitions']
    assert {t['homeAway']: (t['team']['displayName'], t['score']) for t in match['competitors']} == {
        'home': ('AS Monaco', '0'), 'away': ('Lille', '0')}
    assert games['Monaco', 'Lille'] == (date(2005, 5, 1), 32, 2, 0)
    return verify_reports(folder, games, {
        '2004-08-06': ['155416'],
        '2004-11-06': ['168378', '168383', '168380', '168381', '168382', '168384', '168385'],
        '2004-11-07': ['168464', '168465', '168466'],
        '2005-03-16': ['178603', '177003', '178604'],
        '2005-04-29': ['183363'], '2005-05-01': ['182991'], '2005-05-28': ['183835'],
    })


def compare_2005(folder, games):
    # A 0-0 placeholder and the replay belong to one fixture.
    events = json.loads((folder / '20060115.json').read_text())['events']
    event, = [e for e in events if e['id'] == '192467']
    assert event['status']['type']['name'] == 'STATUS_ABANDONED' and event['date'].startswith('2006-01-15')
    match, = event['competitions']
    assert {t['homeAway']: (t['team']['displayName'], t['score']) for t in match['competitors']} == {
        'home': ('Saint-Étienne', '0'), 'away': ('Toulouse', '0')}
    assert games['Saint-Étienne', 'Toulouse'] == (date(2006, 2, 1), 22, 1, 3)
    return verify_reports(folder, games, {
        '2005-07-29': ['187189'], '2005-11-11': ['190239'],
        '2006-02-01': ['194715'], '2006-02-08': ['194798'], '2006-02-14': ['194933', '194932'],
        '2006-03-07': ['195140'], '2006-04-23': ['196094', '196095'],
        '2006-04-29': ['196533'], '2006-05-03': ['197066', '197067'], '2006-05-13': ['197196'],
    })


def compare_2006(folder, games):
    ranking_2006_to_2008(folder, 2006)
    book = ' '.join(re.sub(r'-\s*\n\s*', '', (folder / 'rules.txt').read_text()).split())
    article = book.split('ARTICLE 307')[1].split('ARTICLE 308')[0]
    assert 'Un match perdu par forfait est réputé l’être par 3 buts à 0.' in article
    assert 'Un match perdu par pénalité entraîne le retrait des points' in article
    assert ('L’équipe déclarée gagnante bénéficie des points du match et du maintien des buts '
            'qu’elle a éventuellement marquée au cours de la partie.') in article
    season = content(folder / 'fr')
    assert '24 mai : la LFP attribue la victoire sur tapis vert à Toulouse lors du match du 19 mai' in season
    assert "La LFP attribue la victoire sur le score de 0-0 à Toulouse à la suite du match interrompu" in season
    for name in ['fr', 'bdf.html']:
        text = plain((folder / name).read_text())
        assert re.search(r'3 Toulouse(?: FC)? 58 38 17 7 14 44 43 ', text)
        assert re.search(r'20 (?:FC )?Nantes 34 38 7 13 18 29 49 ', text)
    rows = league_rows(folder, 2006, 1)
    row, = [r for r in rows if (r['HomeTeam'], r['AwayTeam']) == ('Nantes', 'Toulouse')]
    assert (row['Date'], row['FTR']) == ('19/05/2007', 'D')
    assert games['Nantes', 'Toulouse'] == (date(2007, 5, 19), 37, 0, 0)
    assert games['Toulouse', 'Bordeaux'] == (date(2007, 5, 26), 38, 3, 1)
    assert [sum(int(r[k]) for r in rows) for k in ['HY', 'HR', 'AY', 'AR']] == [572, 32, 746, 44]
    return verify_reports(folder, games, {
        '2007-01-17': ['200224'], '2007-04-18': ['200359', '200364'],
        '2007-05-10': ['200426'], '2007-05-19': ['200434'], '2007-05-26': ['200446'],
    })


def compare_2007(folder, games):
    page = (folder / '2008.html').read_text('latin1')
    assert page.count('punishment was revoked') == 2
    assert '20 FC Metz P 24 38 5 9 24 28 64 -36' in plain((folder / 'fr').read_text())
    assert 'Metz 24 38 5 9 24 28 64' in plain((folder / 'bdf.html').read_text())
    season = content(folder / 'fr')
    assert ('la différence de buts ; le nombre de buts marqués ; la différence de buts "particulière" '
            "(c'est-à-dire en ne prenant en compte que les matches entre les équipes à égalité) ; "
            'le classement au challenge du fair-play') in season
    ranking_2006_to_2008(folder, 2007)
    # Article 6 ranks the separate fair-play competition. Its further tiebreaks
    # are absent from the league's Article 307.
    rules = ' '.join((folder / 'challenge.txt').read_text().split())
    assert 'saison 2007/2008' in rules
    fair = rules.split('Article 6 :')[1].split('Article 7')[0]
    assert 'dans l’ordre croissant' in fair and 'Chaque avertissement reçu vaut 1 point' in fair
    assert 'Chaque expulsion vaut 3 points' in fair and 'ayant eu le moins d’expulsés' in fair
    assert 'profit du club ayant totalisé le plus de buts' in fair
    assert games['Lyon', 'Le Mans'] == (date(2007, 9, 1), 7, 3, 2)
    assert games['Lorient', 'Caen'] == (date(2007, 10, 6), 10, 0, 0)
    reports = {
        '2007-09-01': ['223751'], '2007-09-29': ['223831'], '2007-09-30': ['223902'],
        '2007-10-06': ['223603'], '2007-11-28': ['223663'], '2007-12-05': ['223675'],
        '2008-02-16': ['223950'], '2008-03-11': ['223662'], '2008-04-02': ['223769'], '2008-04-09': ['223607'],
    }
    for day, event_id in [('20080402', '238747'), ('20080409', '238628')]:
        data = json.loads((folder / (day + '.json')).read_text())
        row, = [e for e in data['events'] if e['id'] == event_id]
        assert not row['status']['type']['completed'] and row['status']['type']['name'] == 'STATUS_POSTPONED'
    return verify_reports(folder, games, reports)


def ranking_2006_to_2008(folder, year):
    book = ' '.join(re.sub(r'-\s*\n\s*', '', (folder / 'rules.txt').read_text()).split())
    assert year in (2006, 2007, 2008) and f'{year} SAISON {year + 1}' in book
    section = book.split('ARTICLE 307')[1].split('ARTICLE 309')[0]
    assert '20 clubs en un seul groupe' in section and 'matches aller et retour' in section
    assert '0 point pour un match perdu' in section
    assert '3 points par match gagné' in section and '1 point pour un match nul' in section
    assert 'par la différence entre les buts marqués et les buts concédés' in section
    assert 'le plus grand nombre de buts' in section
    assert 'la différence de buts lors des rencontres disputées entre eux' in section
    assert 'avertissement = 1 point, – carton rouge = 3 points' in section
    assert "ARTICLE 308 A l'issue de la saison, les 3 derniers de Ligue 1 sont relégués." in section
    order = [section.index(key) for key in (
        'par la différence entre les buts marqués et les buts concédés', 'le plus grand nombre de buts',
        'la différence de buts lors des rencontres disputées entre eux', 'avertissement = 1 point', 'ARTICLE 308')]
    assert order == sorted(order)


def compare_2008(folder, games):
    ranking_2006_to_2008(folder, 2008)
    assert games['Nantes', 'Lyon'] == (date(2008, 12, 6), 17, 2, 1)
    reports = {
        '2008-12-06': ['252160'], '2008-12-10': ['252143'], '2008-12-21': ['252152'],
        '2009-02-17': ['252248', '252398', '252124'], '2009-04-24': ['252387'], '2009-04-29': ['252255'],
    }
    return verify_reports(folder, games, reports)


def ranking_2009(folder):
    # The season report gives all four tiebreaks. The archive resolves
    # the LFP PDFs to adjacent seasons. Compare both texts explicitly,
    # without representing either PDF as the 2009/10 rulebook.
    season = ' '.join(re.sub(r'<[^>]+>', ' ', (folder / 'fr').read_text()).split())
    assert 'Championnat de France de football 2009-2010' in season
    assert ('Critères de départage : plus grande « différence de buts générale » ; '
            'plus grand nombre de buts marqués ; plus grande « différence de buts particulière » ; '
            'meilleure place au « Challenge du Fair-Play » (1 point par joueur averti, 3 points par joueur exclu)') in season
    rules = []
    for file in ['before.txt', 'after.txt']:
        book = ' '.join(re.sub(r'-\s*\n\s*', '', (folder / file).read_text()).split())
        section = book.split('ARTICLE 307')[1]
        assert "ARTICLE 308 A l'issue de la saison, les 3 derniers de Ligue 1 sont relégués." in section
        rules.append(section[section.index('En cas d’égalité de points, le classement'):section.index('Sauf urgence dûment justifiée')])
    assert rules[0] == rules[1]
    assert 'par la différence entre les buts marqués et les buts concédés' in rules[0]
    assert 'le plus grand nombre de buts' in rules[0]
    assert 'la différence de buts lors des rencontres disputées entre eux' in rules[0]
    assert 'avertissement = 1 point, – carton rouge = 3 points' in rules[0]


def compare_2009(folder, games):
    ranking_2009(folder)
    # The LFP calendar explicitly moves round 11 to December if France
    # reach the World Cup playoff. Use completed matches for the actual days.
    calendar = ' '.join((folder / 'calendar.txt').read_text().split())
    assert '2009 /2010' in calendar
    assert 'les matchs de la journée 11 seraient reportés le jeudi 10 décembre ou le mardi 15 décembre' in calendar
    assert games['Lyon', 'Grenoble'] == (date(2010, 3, 27), 30, 2, 0)
    reports = {
        '2009-11-20': ['271524'], '2009-12-02': ['271309'], '2009-12-10': ['271471', '271496'],
        '2009-12-15': ['271336'],
        '2009-12-16': ['271440', '271631', '271459', '271479', '271634', '271536', '271324'],
        '2010-01-13': ['271386', '271534'], '2010-03-10': ['271656'], '2010-03-27': ['271318'],
        '2010-04-07': ['271323'], '2010-04-14': ['271457', '271361'], '2010-04-27': ['271599', '271438'],
        '2010-04-28': ['271583'], '2010-04-30': ['271405'],
        '2010-05-02': ['271646', '271487', '271327', '271416', '271414', '271338', '271566'],
        '2010-05-12': ['271383'],
    }
    checked = verify_reports(folder, games, reports)
    assert len(checked) == 31 and ('Lyon', 'Grenoble') in checked
    return checked


def compare_2010(folder, games):
    # The two August games are printed before the Aug 15 heading.
    # Compare the unmodified source first, including every other date.
    rss = archive(folder / '2011.html', 2010)
    assert set(rss) == set(games)
    expected = {('Bordeaux', 'Toulouse'): (1, 2), ('Caen', 'Lyon'): (3, 2)}
    assert {pair for pair, data in rss.items() if data != games[pair]} == set(expected)
    for pair, score in expected.items():
        assert rss[pair] == (date(2010, 8, 14), 2, *score)
        assert games[pair] == (date(2010, 8, 15), 2, *score)
    assert games['Lille', 'Lorient'] == (date(2010, 12, 5), 16, 6, 3)
    # All three discrepancies and every fixture played more than
    # two days after its round opened have a finished match record.
    reports = {
        '2010-08-15': ['294967', '295098'], '2010-12-05': ['295233'],
        '2010-08-17': ['295221'], '2010-11-02': ['295189'], '2010-12-01': ['295096', '295258'],
        '2010-11-30': ['295081'], '2011-01-19': ['295057'], '2011-01-22': ['294964'],
        '2011-04-27': ['294907', '294954'], '2011-05-18': ['294916', '295257'],
    }
    checked = verify_reports(folder, games, reports)
    conflicts = set(expected) | {('Lille', 'Lorient')}
    assert conflicts <= checked and len(checked) == 14
    return checked - conflicts


def verify_reports(folder, games, reports):
    aliases = {**NAMES, 'Stade Rennais': 'Rennes', 'Paris Saint-Germain': 'PSG'}
    checked = set()
    for day, ids in reports.items():
        data = json.loads((folder / (day.replace('-', '') + '.json')).read_text())
        for ref in ids:
            matches = [e for e in data['events'] if e['id'] == ref]
            assert len(matches) == 1, (day, ref)
            event, = matches
            assert event['status']['type']['completed'] and event['date'][:10] == day
            match, = event['competitions']
            sides = {side['homeAway']: (side['team']['displayName'], int(side['score']))
                     for side in match['competitors']}
            (home, hg), (away, ag) = sides['home'], sides['away']
            pair = aliases.get(home, home), aliases.get(away, away)
            stamp, _, a, b = games[pair]
            assert (stamp.isoformat(), a, b) == (day, hg, ag) and pair not in checked
            checked.add(pair)
    return checked


def compare_2011(folder, games):
    # The archive for this year is a cross-table, not a dated list.
    rows = (folder / '2012.html').read_text('latin1').split('Cross-Table:\n\n')[1].split('\n\n')[0].splitlines()
    clubs = [
        'AC Ajaccio', 'Auxerre', 'Bordeaux', 'Brest', 'Caen', 'Dijon', 'Evian', 'Lille', 'Lorient',
        'Lyon', 'Marseille', 'Montpellier', 'Nancy', 'Nice', 'PSG', 'Rennes', 'Saint-Étienne',
        'Sochaux', 'Toulouse', 'Valenciennes',
    ]
    assert [row[:17].strip() for row in rows] == [
        'AC Ajaccio', 'AJ Auxerre', 'Gir. Bordeaux', 'Stade Brestois', 'SM Caen', 'Dijon FCO',
        'Evian-Thonon G.', 'Lille OSC', 'FC Lorient', 'Olymp. Lyonnais', 'Olymp. Marseille',
        'Montpellier-Her.', 'AC Nancy Lorraine', 'OGC Nice', 'Paris St.Germain', 'Stade Rennais FC',
        'AS St. Etienne', 'FC Sochaux Montb.', 'Toulouse FC', 'Valenciennes FC',
    ]
    # Preserve every conflicting cell exactly. Require the match record,
    # both fixture feeds and the final standings to agree on each score.
    exceptions = {
        ('Nancy', 'Rennes'): ('-0-', '2012-02-04', '320184'),
        ('Brest', 'AC Ajaccio'): ('1-0', '2011-09-25', '320318'),
        ('Brest', 'Sochaux'): ('3-0', '2011-11-20', '320266'),
        ('Caen', 'Marseille'): ('1-0', '2011-12-02', '320242'),
        ('Saint-Étienne', 'Lille'): ('1-0', '2011-09-10', '320353'),
        ('Valenciennes', 'Lille'): ('1-0', '2011-10-30', '320282'),
    }
    for home, row in zip(clubs, rows, strict=True):
        for index, away in enumerate(clubs):
            cell = row[17+4*index:21+4*index].strip()
            if home == away:
                assert not cell
                continue
            hg, ag = games[home, away][2:]
            if (home, away) in exceptions:
                assert cell == exceptions[home, away][0] and cell != f'{hg}-{ag}'
            else:
                assert cell == f'{hg}-{ag}', (home, away, cell)
    # Check the returned event, not just the date used to request each feed.
    aliases = {'AJ Auxerre': 'Auxerre', 'AS Nancy Lorraine': 'Nancy', 'Stade Rennais': 'Rennes'}
    verified = []
    reports = [('espn' if day == '2012-02-04' else day.replace('-', ''), [event_id])
               for _, day, event_id in exceptions.values()]
    for filename, ids in reports + [
        ('post', ['320177', '320181', '320180']), ('20120306', ['320173']),
        ('20120411', ['320102']), ('20120418', ['320080', '320083']), ('unscheduled', ['320062']),
    ]:
        events = json.loads((folder / (filename + '.json')).read_text())['events']
        for event_id in ids:
            event, = [e for e in events if e['id'] == event_id]
            fixture, = event['competitions']
            sides = {}
            for side in fixture['competitors']:
                name = side['team']['displayName']
                sides[side['homeAway']] = aliases.get(name, team(name)), int(side['score'])
            (home, hg), (away, ag) = sides['home'], sides['away']
            stamp, n, home_goals, away_goals = games[home, away]
            assert (event['date'][:10], hg, ag) == (stamp.isoformat(), home_goals, away_goals)
            if (home, away) in exceptions:
                _, expected, ref = exceptions.pop((home, away))
                assert (stamp.isoformat(), event_id) == (expected, ref)
            else:
                verified.append((event['date'][:10], n, home, away))
    assert not exceptions
    return sorted(verified)


def check(folder, mode=None, year=2018):
    assert year in (2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018)
    audited = audit(folder, year, 1)
    table = audited['table']
    code = Path('src/data/ligue1Seasons.ts').read_text()
    clubs = list(table)
    if year in (2002, 2003):
        # Both prior fields have a separate club order in the historical ledger.
        stored = json.loads(Path('scripts/data/leagueSeasons/ligue-1.json').read_text())['seasons']
        field, = [s for s in stored if s['startYear'] == year]
        keys = {'AC Ajaccio': 'ajaccio-ac'}
        assert [(c['pos'], c['key']) for c in field['clubs']] == [
            (i + 1, keys.get(c, c.lower().replace(' ', '-'))) for i, c in enumerate(clubs)]
    assert clubs == ast.literal_eval(re.search(rf'^  {year}: (\[.+\]),', code, re.M)[1])
    if year == 2002:
        assert clubs[-4:] == ['AC Ajaccio', 'Le Havre', 'Sedan', 'Troyes']
        assert table['Lyon'] == [38, 19, 11, 8, 63, 41, 68, 0]
        assert table['Troyes'] == [38, 7, 10, 21, 23, 48, 31, 0]
        assert clubs[3:6] == ['Bordeaux', 'Sochaux', 'Auxerre']
        assert [table[c][6] for c in clubs[3:6]] == [64, 64, 64]
        assert len({(v[6], v[4] - v[5]) for v in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
        following = ast.literal_eval(re.search(r'^  2003: (\[.+\]),', code, re.M)[1])
        assert set(clubs) - set(following) == set(clubs[-3:])
        assert set(following) - set(clubs) == {'Le Mans', 'Metz', 'Toulouse'}
        page = (folder / '2003.html').read_text('latin1')
        assert 'Monaco\n    stay in Ligue 1 after the appeal.' in page and 'Monaco' in following
    elif year == 2003:
        assert clubs[-4:] == ['Bastia', 'Guingamp', 'Le Mans', 'Montpellier']
        assert table['Lyon'] == [38, 24, 7, 7, 64, 26, 79, 0]
        assert table['Montpellier'] == [38, 8, 7, 23, 41, 74, 31, 0]
        assert [table[c][4:7] for c in clubs[17:19]] == [[36, 58, 38], [35, 57, 38]]
        assert len({(v[6], v[4] - v[5]) for v in table.values()}) == 19
        assert len({(v[6], v[4] - v[5], v[4]) for v in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5], table[c][4]), reverse=True) == clubs
        following = ast.literal_eval(re.search(r'^  2004: (\[.+\]),', code, re.M)[1])
        assert set(clubs) - set(following) == set(clubs[-3:])
        assert set(following) - set(clubs) == {'Caen', 'Istres', 'Saint-Étienne'}
    elif year == 2004:
        assert clubs[-4:] == ['Nantes', 'Caen', 'Bastia', 'Istres']
        assert table['Lyon'] == [38, 22, 13, 3, 56, 22, 79, 0]
        assert table['Istres'] == [38, 6, 14, 18, 25, 51, 32, 0]
        assert clubs[11:13] == ['Nice', 'Toulouse']
        assert [table[c][4:7] for c in clubs[11:13]] == [[38, 45, 46], [36, 43, 46]]
        assert len({(v[6], v[4] - v[5]) for v in table.values()}) == 19
        assert len({(v[6], v[4] - v[5], v[4]) for v in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5], table[c][4]), reverse=True) == clubs
    elif year == 2005:
        assert clubs[-4:] == ['Troyes', 'AC Ajaccio', 'Strasbourg', 'Metz']
        assert table['Lyon'] == [38, 25, 9, 4, 73, 31, 84, 0]
        assert table['Metz'] == [38, 6, 11, 21, 26, 59, 29, 0]
        assert clubs[8:11] == ['PSG', 'Monaco', 'Le Mans']
        assert [table[c][4:7] for c in clubs[8:11]] == [[44, 38, 52], [42, 36, 52], [33, 36, 52]]
        assert len({(line[6], line[4] - line[5]) for line in table.values()}) == 19
        assert len({(line[6], line[4] - line[5], line[4]) for line in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5], table[c][4]), reverse=True) == clubs
    elif year == 2006:
        assert clubs[-4:] == ['Valenciennes', 'Troyes', 'Sedan', 'Nantes']
        assert table['Toulouse'] == [38, 17, 7, 14, 44, 43, 58, 0]
        assert table['Nantes'] == [38, 7, 13, 18, 29, 49, 34, 0]
        assert clubs[2:7] == ['Toulouse', 'Rennes', 'Lens', 'Bordeaux', 'Sochaux']
        assert [table[c][6] for c in clubs[2:7]] == [58, 57, 57, 57, 57]
        assert len({(v[6], v[4] - v[5], v[4]) for v in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5], table[c][4]), reverse=True) == clubs
    elif year == 2007:
        assert clubs[-4:] == ['Toulouse', 'Lens', 'Strasbourg', 'Metz']
        assert table['Lyon'] == [38, 24, 7, 7, 74, 37, 79, 0]
        assert table['Metz'] == [38, 5, 9, 24, 28, 64, 24, 0]
        assert len({(line[6], line[4] - line[5]) for line in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
    elif year == 2008:
        assert clubs[-4:] == ['Saint-Étienne', 'Caen', 'Nantes', 'Le Havre']
        assert table['Bordeaux'] == [38, 24, 8, 6, 64, 34, 80, 0]
        assert table['Le Havre'] == [38, 7, 5, 26, 30, 67, 26, 0]
        assert len({(line[6], line[4] - line[5]) for line in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
    elif year == 2009:
        assert clubs[-4:] == ['Saint-Étienne', 'Le Mans', 'Boulogne', 'Grenoble']
        assert table['Marseille'] == [38, 23, 9, 6, 69, 36, 78, 0]
        assert table['Lyon'] == [38, 20, 12, 6, 64, 38, 72, 0]
        assert len({(line[6], line[4] - line[5]) for line in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
    elif year == 2010:
        assert clubs[-4:] == ['Nice', 'Monaco', 'Lens', 'Arles-Avignon']
        assert table['Lille'] == [38, 21, 13, 4, 68, 36, 76, 0]
        assert table['Marseille'] == [38, 18, 14, 6, 62, 39, 68, 0]
        # Article 307. The three ties in the actual table all split on goal difference.
        assert Counter(line[6] for line in table.values()).most_common(3) == [(49, 3), (46, 3), (48, 2)]
        assert len({(line[6], line[4] - line[5]) for line in table.values()}) == 20
        assert sorted(clubs, key=lambda c: (table[c][6], table[c][4] - table[c][5]), reverse=True) == clubs
    elif year == 2011:
        assert clubs[-4:] == ['Lorient', 'Caen', 'Dijon', 'Auxerre']
        assert table['Montpellier'] == [38, 25, 7, 6, 68, 34, 82, 0]
        assert table['PSG'] == [38, 23, 10, 5, 75, 41, 79, 0]
    elif year == 2012:
        assert clubs[-4:] == ['AC Ajaccio', 'Nancy', 'Troyes', 'Brest']
        assert table['AC Ajaccio'] == [38, 9, 15, 14, 39, 51, 40, -2]
        assert "Ajaccio 2 points deducted for incidents during a league match against Lyon last season" in (folder / '2013.html').read_text(encoding='latin1')
        ruling = content(folder / 'eu')
        assert "décide de retirer 3 points dont 1 avec sursis à l'AC Ajaccio pour la saison 2012/2013" in ruling
        assert '21/06/2012' in ruling
        assert "L'AC Ajaccio a commencé la saison avec 2 points de pénalité (plus 1 avec sursis)" in content(folder / 'fr')
    elif year == 2013:
        assert clubs[-4:] == ['Nice', 'Sochaux', 'Valenciennes', 'AC Ajaccio']
        assert table['Bastia'][1:7] == [13, 10, 15, 42, 56, 49]
        assert table['Nantes'][1:7] == [12, 10, 16, 38, 43, 46]
    elif year == 2014:
        assert clubs[-4:] == ['Toulouse', 'Evian', 'Metz', 'Lens']
    elif year == 2015:
        assert clubs[-4:] == ['Toulouse', 'Reims', 'GFC Ajaccio', 'Troyes']
    elif year == 2016:
        assert clubs[-4:] == ['Caen', 'Lorient', 'Nancy', 'Bastia']
        assert table['Lyon'][1:7] == [21, 4, 13, 77, 48, 67]
        assert table['Bastia'][1:7] == [8, 10, 20, 29, 54, 34]
    elif year == 2017:
        assert clubs[-4:] == ['Lille', 'Toulouse', 'Troyes', 'Metz']
    else:
        assert clubs[-4:] == ['Monaco', 'Dijon', 'Caen', 'Guingamp']
    if year == 2012:
        assert {c: line[7] for c, line in table.items() if line[7]} == {'AC Ajaccio': -2}
    else:
        assert all(line[7] == 0 for line in table.values())
    from_bdf = {}
    for number, row in re.findall(r"<tr [^>]*data-jornada='(\d+)'[^>]*>(.*?)</tr>", (folder / 'bdf.html').read_text(), re.S):
        if 'p.php?id=' not in row:
            continue
        stamp, home, score, away = [plain(c) for c in row.split('</td>')[:4]]
        pair = team(home), team(away)
        if year == 2002 and pair in (('Marseille', 'Nantes'), ('AC Ajaccio', 'Guingamp')):
            # RSSSF gives the host cities. Check the individual ground and
            # fixture ID too, without replacing the contrary ESPN records.
            venue, ref = ('Stade de Gerland', '670761') if pair[0] == 'Marseille' else ('Armand Cesari', '670773')
            assert plain(row.split('</td>')[4]) == venue and f'p.php?id={ref}' in row
        assert pair not in from_bdf
        from_bdf[pair] = match_date(stamp), int(number), *map(int, score.split())
    assert set(from_bdf) == set(permutations(clubs, 2))
    if year in (2010, 2011):
        games = from_bdf
    else:
        games = archive(folder / f'{year + 1}.html', year)
        assert set(games) == set(permutations(clubs, 2))
        if year == 2004:
            # RSSSF groups all of round 13 under 6 November. BDFutbol,
            # Football Data and the individual match reports put three on Sunday.
            sunday = {('Istres', 'Lille'), ('Nantes', 'Auxerre'), ('PSG', 'Marseille')}
            assert {k for k in games if games[k] != from_bdf[k]} == sunday
            for pair in sunday:
                d, n, hg, ag = games[pair]
                assert (d, n) == (date(2004, 11, 6), 13)
                assert from_bdf[pair] == (date(2004, 11, 7), 13, hg, ag)
                games[pair] = from_bdf[pair]
        assert games == from_bdf

    if 2005 <= year <= 2016:
        verify_card_counts(list(league_rows(folder, year, 1)), year)
    if year == 2002:
        checked = verify_reports(folder, games, {
            '2002-08-02': ['55210'], '2002-08-03': ['53988'], '2002-08-10': ['54022'],
            '2003-01-18': ['73498', '73499', '73314'], '2003-02-15': ['79186'],
            '2003-02-19': ['79343'], '2003-03-14': ['86161', '86162', '86163'],
            '2003-03-18': ['87043'], '2003-03-19': ['87384'], '2003-04-08': ['94847'],
            '2003-05-24': ['98066'],
        })
        # ESPN lists the usual grounds. RSSSF specifies Lyon and Bastia.
        # The BDFutbol match records above corroborate RSSSF. The calendar stores dates only.
        for day, ref, label in [('20020803', '53988', 'Velodrome'), ('20020810', '54022', 'Francois-Coty')]:
            events = json.loads((folder / f'{day}.json').read_text())['events']
            match, = [e for e in events if e['id'] == ref]
            assert match['competitions'][0]['venue']['fullName'].strip() == label
    elif year == 2003:
        checked = verify_reports(folder, games, {
            '2003-08-01': ['102980'], '2004-01-21': ['132723', '132725'],
            '2004-01-27': ['134878'], '2004-01-28': ['134888'], '2004-02-04': ['136405'],
            '2004-04-16': ['149111'], '2004-04-18': ['149590', '149591'], '2004-05-23': ['107216'],
        })
    elif year == 2004:
        checked = compare_2004(folder, games)
    elif year == 2005:
        checked = compare_2005(folder, games)
    elif year == 2006:
        checked = compare_2006(folder, games)
    elif year == 2007:
        checked = compare_2007(folder, games)
        assert [sum(int(r[k]) for r in league_rows(folder, year, 1)) for k in ['HY', 'HR', 'AY', 'AR']] == [558, 28, 686, 43]
    elif year == 2008:
        checked = compare_2008(folder, games)
        assert [sum(int(r[k]) for r in league_rows(folder, year, 1)) for k in ['HY', 'HR', 'AY', 'AR']] == [548, 26, 710, 36]
    elif year == 2009:
        checked = compare_2009(folder, games)
        assert [sum(int(r[k]) for r in league_rows(folder, year, 1)) for k in ['HY', 'HR', 'AY', 'AR']] == [575, 42, 753, 45]
    elif year == 2010:
        checked = compare_2010(folder, games)
        assert [sum(int(r[k]) for r in league_rows(folder, year, 1)) for k in ['HY', 'HR', 'AY', 'AR']] == [548, 29, 707, 52]
    elif year == 2011:
        delayed = compare_2011(folder, games)
        assert [sum(int(r[k]) for r in league_rows(folder, year, 1)) for k in ['HY', 'HR', 'AY', 'AR']] == [624, 37, 759, 71]
    elif year == 2012:
        # The penalty preceded kickoff. Nice vs Ajaccio counts as
        # an ordinary away win in every feed, with no goals adjusted.
        assert games['Nice', 'AC Ajaccio'] == (date(2012, 8, 11), 1, 0, 1)
        events = json.loads((folder / 'espn.json').read_text())['events']
        event, = [e for e in events if e['id'] == '342949']
        assert event['date'].startswith('2012-08-11')
        match, = event['competitions']
        assert {t['homeAway']: (t['team']['displayName'], t['score']) for t in match['competitors']} == {
            'home': ('Nice', '0'), 'away': ('AC Ajaccio', '1')}
    elif year == 2013:
        # OpenFootball's 2013/14 file was unavailable. Compare all 380
        # with RSSSF, BDFutbol and Football-Data, plus ESPN for the ruling.
        assert games['Nantes', 'Bastia'] == (date(2013, 8, 10), 1, 0, 0)
        events = json.loads((folder / 'day.json').read_text())['events']
        event, = [e for e in events if e['id'] == '369572']
        assert event['date'].startswith('2013-08-10')
        match, = event['competitions']
        assert {t['homeAway']: (t['team']['displayName'], t['score']) for t in match['competitors']} == {
            'home': ('Nantes', '0'), 'away': ('Bastia', '0')}
    else:
        names = {**NAMES, 'Évian Thonon Gaillard': 'Evian', 'ESTAC Troyes': 'Troyes', 'Olympique Marseille': 'Marseille', 'RC Strasbourg': 'Strasbourg',
                 'Montpellier HSC': 'Montpellier', 'Girondins Bordeaux': 'Bordeaux', 'Paris Saint-Germain': 'PSG',
                 'EA Guingamp': 'Guingamp', 'AS Saint-Étienne': 'Saint-Étienne', 'Stade Rennais': 'Rennes'}
        openfootball = {}
        for match in json.loads((folder / 'stats').read_text())['matches']:
            pair = names[match['team1']], names[match['team2']]
            assert pair not in openfootball
            if year == 2016 and pair == ('Bastia', 'Lyon'):
                assert match['status'] == 'awarded' and match['score']['ft'] == [0, 0]
            openfootball[pair] = date.fromisoformat(match['date']), int(match['round'].split()[1]), *match['score']['ft']
        assert games == openfootball
    for row in league_rows(folder, year, 1):
        home, away = team(row['HomeTeam']), team(row['AwayTeam'])
        stamp, _, hg, ag = games[home, away]
        if year == 2006:
            assert stamp == datetime.strptime(row['Date'], '%d/%m/%Y').date()
        elif year == 2008 and (home, away) == ('Nantes', 'Lyon'):
            assert row['Date'] == '07/12/08' and stamp == date(2008, 12, 6)
        elif year == 2009 and (home, away) == ('Lyon', 'Grenoble'):
            # RSSSF, BDFutbol and ESPN agree on the Saturday.
            assert row['Date'] == '26/03/10' and stamp == date(2010, 3, 27)
        elif year == 2010 and (home, away) == ('Lille', 'Lorient'):
            assert row['Date'] == '04/12/10' and stamp == date(2010, 12, 5)
        else:
            assert stamp == (datetime.strptime(row['Date'], '%d/%m/%y').date() if year <= 2017 else match_date(row['Date']))
        assert [hg, ag] == audited['scores'][home + '|' + away]
    fixtures = sorted((d.isoformat(), n, h, a) for (h, a), (d, n, _, _) in games.items())
    for n in range(1, 39):
        assert sorted(c for _, r, h, a in fixtures if r == n for c in (h, a)) == sorted(clubs)
    assert len({(d, c) for d, _, h, a in fixtures for c in (h, a)}) == 760
    if year == 2002:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2003-01-18', 20, 'Montpellier', 'Auxerre'), ('2003-01-18', 21, 'Le Havre', 'Strasbourg'),
            ('2003-01-18', 21, 'Lens', 'Sedan'), ('2003-02-15', 21, 'Nantes', 'Sochaux'),
            ('2003-02-19', 22, 'Troyes', 'Lille'), ('2003-03-14', 22, 'Lens', 'Nantes'),
            ('2003-03-14', 25, 'Lille', 'Montpellier'), ('2003-03-14', 26, 'Sochaux', 'AC Ajaccio'),
            ('2003-03-18', 26, 'Guingamp', 'Lille'), ('2003-03-19', 22, 'Strasbourg', 'Bordeaux'),
            ('2003-04-08', 8, 'Auxerre', 'Sedan'),
        ]
        assert checked == {g[2:] for g in late} | {
            ('Guingamp', 'Lyon'), ('Marseille', 'Nantes'), ('AC Ajaccio', 'Guingamp'), ('Lyon', 'Guingamp')}
        print('2002/03 checked 380 games, 20 records, 11 delays and 15 reports. Two venue conflicts.', file=sys.stderr)
    elif year == 2003:
        # The last two delays stay within round 32, after the other eight games.
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures) or g[0] == '2004-04-18']
        assert late == [
            ('2004-01-21', 16, 'Monaco', 'Nice'), ('2004-01-21', 16, 'Montpellier', 'Sochaux'),
            ('2004-01-27', 16, 'Metz', 'Marseille'), ('2004-01-28', 16, 'Lyon', 'Bordeaux'),
            ('2004-02-04', 18, 'Montpellier', 'Marseille'), ('2004-04-16', 26, 'Guingamp', 'Metz'),
            ('2004-04-18', 32, 'Marseille', 'Lille'), ('2004-04-18', 32, 'Rennes', 'Bordeaux'),
        ]
        assert checked == {g[2:] for g in late} | {('Lille', 'Lyon'), ('Bastia', 'PSG')}
        print('2003/04 checked 380 games, 20 records, eight delays and ten reports.', file=sys.stderr)
    elif year == 2004:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2005-03-16', 23, 'Strasbourg', 'Monaco'),
            ('2005-03-16', 24, 'Saint-Étienne', 'AC Ajaccio'),
            ('2005-03-16', 27, 'Sochaux', 'Metz'),
            ('2005-04-29', 27, 'Auxerre', 'Toulouse'),
            ('2005-05-01', 32, 'Monaco', 'Lille'),
        ]
        assert checked == {g[2:] for g in fixtures if g in late or g[1] == 13} | {('Nice', 'Lyon'), ('Auxerre', 'Lille')}
        print('2004/05 checked 380 games, 20 records, five delays, 17 completed reports and a postponement.', file=sys.stderr)
    elif year == 2005:
        # Lille vs Toulouse opened round five early. The other nine matches
        # in that round were on time. The two cup finalists played on 3 May.
        assert games['Lille', 'Toulouse'] == (date(2005, 8, 24), 5, 0, 0)
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2005-11-11', 10, 'AC Ajaccio', 'Lens'),
            ('2006-02-01', 22, 'Saint-Étienne', 'Toulouse'),
            ('2006-02-08', 24, 'Strasbourg', 'PSG'),
            ('2006-02-14', 24, 'Nantes', 'Troyes'), ('2006-02-14', 24, 'Saint-Étienne', 'Nice'),
            ('2006-03-07', 25, 'Metz', 'Nancy'),
            ('2006-04-23', 24, 'Monaco', 'Lyon'), ('2006-04-23', 29, 'Sochaux', 'Bordeaux'),
        ]
        extra = [('2006-05-03', 36, 'Auxerre', 'Marseille'), ('2006-05-03', 36, 'Rennes', 'PSG')]
        assert [g for g in fixtures if g[1] == 36 and g[0] > '2006-04-30'] == extra
        late += extra
        assert checked == {g[2:] for g in late} | {('PSG', 'Metz'), ('Lens', 'Lille'), ('Lyon', 'Le Mans')}
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2005/06 checked 380 games, 20 records, ten delays, 13 completed reports and an abandonment.', file=sys.stderr)
    elif year == 2006:
        assert re.search(r'Final \[Mar 31, Saint-Denis; Stade de France\]\s+Bordeaux \(L1\)\s+1-0 Lyon \(L1\)',
                         (folder / '2007.html').read_text('latin1'))
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(d)).days > 2
                                           for d, n, *_ in fixtures)]
        assert late == [
            ('2007-01-17', 16, 'PSG', 'Toulouse'),
            ('2007-04-18', 30, 'Bordeaux', 'Nancy'), ('2007-04-18', 30, 'Lyon', 'Rennes'),
        ]
        assert [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)] == late
        assert checked == {g[2:] for g in late} | {('Toulouse', 'Le Mans'), ('Nantes', 'Toulouse'), ('Toulouse', 'Bordeaux')}
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2006/07 checked 380 games, 20 final records, three delays, six reports and a 0-0 awarded win.', file=sys.stderr)
    elif year == 2007:
        # Both League Cup finalists played round 31 late. PSG caught up before round 32.
        assert re.search(r'Final \[Saint Denis, Stade de France, Mar 29\]\s+Paris-SG \(L1\)\s+2-1 Lens \(L1\)',
                         (folder / '2008.html').read_text('latin1'))
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(d)).days > 2
                                           for d, n, *_ in fixtures)]
        assert [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)] == [
            g for g in late if g[0] != '2008-04-02']
        assert late == [
            ('2007-09-29', 3, 'Lyon', 'Lens'), ('2007-09-30', 3, 'Caen', 'Toulouse'),
            ('2007-11-28', 6, 'Lens', 'Caen'), ('2007-12-05', 6, 'Toulouse', 'Nancy'),
            ('2008-03-11', 19, 'Lens', 'Lille'), ('2008-04-02', 31, 'PSG', 'Strasbourg'),
            ('2008-04-09', 31, 'Saint-Étienne', 'Lens'),
        ]
        assert checked == {g[2:] for g in late} | {('Lyon', 'Le Mans'), ('Lorient', 'Caen'), ('Metz', 'Valenciennes')}
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2007/08 checked 380 games, 20 final records, seven delays, ten reports and two postponed listings.', file=sys.stderr)
    elif year == 2008:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2008-12-10', 16, 'Nice', 'Grenoble'), ('2009-02-17', 20, 'Le Mans', 'Lille'),
            ('2009-02-17', 20, 'Nancy', 'Nice'), ('2009-02-17', 20, 'Valenciennes', 'Caen'),
        ]
        # Round 33 straddled the League Cup final. Rennes vs Bordeaux
        # came after the main Sunday slate but before round 34.
        assert re.search(r'Final \[Apr 25, Saint Denis, Stade de France\]\s+Bordeaux \(L1\)\s+4-0 Vannes \(L2\)',
                         (folder / '2009.html').read_text('latin1'))
        last = ('2009-04-29', 33, 'Rennes', 'Bordeaux')
        assert last in fixtures and ('2009-04-24', 33, 'Lyon', 'PSG') in fixtures
        late.append(last)
        assert checked == {g[2:] for g in late} | {('Nantes', 'Lyon'), ('PSG', 'Valenciennes'), ('Lyon', 'PSG')}
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2008/09 checked 380 games, five delayed, 20 final records and eight match reports.', file=sys.stderr)
    elif year == 2009:
        late = [g for g in fixtures if any(d < g[0] and i > g[1] for d, i, *_ in fixtures)]
        assert Counter(n for _, n, *_ in late) == {10: 1, 11: 10, 14: 2, 15: 1, 18: 1, 25: 1, 26: 1, 30: 2, 34: 1}
        assert Counter(d for d, n, *_ in late if n == 11) == {'2009-12-10': 2, '2009-12-15': 1, '2009-12-16': 7}
        assert late[-1] == ('2010-05-12', 34, 'Lyon', 'Monaco')
        # Monaco and PSG played the cup final on 1 May. The two early
        # league games on 27 April belong to round 35, not round 34.
        cup = (folder / '2010.html').read_text('latin1').split('name="coupefrance"')[1].split('</pre>')[0]
        assert re.search(r'Final \[May 1[^\]]*\]\s+Paris-SG \(L1\)\s+1-0 Monaco \(L1\)\s+\[aet\]', cup)
        early = [g for g in fixtures if g[1] == 35 and g[0] < '2010-04-30']
        assert early == [('2010-04-27', 35, 'Grenoble', 'PSG'), ('2010-04-27', 35, 'Monaco', 'Le Mans')]
        assert checked == {g[2:] for g in fixtures if g in late or g[1] == 35} | {('Lyon', 'Grenoble')}
        late = sorted(late + early)
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2009/10 checked 380 games, 20 late, two early, 20 final records and 31 match reports.', file=sys.stderr)
    elif year == 2010:
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(day)).days > 2
                                           for day, n, *_ in fixtures)]
        assert len(late) == 11 and {(h, a) for _, _, h, a in late} == checked
        assert Counter(n for _, n, *_ in late) == {2: 1, 11: 2, 13: 1, 15: 1, 18: 2, 32: 2, 36: 2}
        assert [(day, n) for day, n, *_ in late if any(d < day and i > n for d, i, *_ in fixtures)] == [
            ('2010-12-01', 11), ('2010-12-01', 13), ('2011-01-19', 18), ('2011-01-22', 18)]
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2010/11 checked 380 games, 11 late fixtures, 20 final records and 14 match reports.', file=sys.stderr)
    elif year == 2011:
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(day)).days > 2
                                           for day, n, *_ in fixtures)]
        assert late == delayed == [
            ('2012-02-22', 22, 'Caen', 'Auxerre'), ('2012-02-22', 22, 'Saint-Étienne', 'Lorient'),
            ('2012-02-22', 22, 'Sochaux', 'Lille'), ('2012-03-06', 23, 'Evian', 'Marseille'),
            ('2012-04-11', 30, 'Marseille', 'Montpellier'), ('2012-04-18', 32, 'Marseille', 'Caen'),
            ('2012-04-18', 32, 'Toulouse', 'Lyon'), ('2012-05-10', 34, 'Evian', 'Lyon'),
        ]
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2011/12 checked 380 games, eight delays, 20 final records and 14 match reports.', file=sys.stderr)
    elif year == 2012:
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(day)).days > 2
                                           for day, n, *_ in fixtures)]
        assert late == [
            ('2012-11-07', 10, 'Sochaux', 'Evian'), ('2012-11-28', 10, 'Marseille', 'Lyon'),
            ('2013-04-24', 33, 'Rennes', 'Troyes'), ('2013-04-24', 33, 'Saint-Étienne', 'AC Ajaccio'),
        ]
        for club in clubs:
            days = [date.fromisoformat(day) for day, _, h, a in fixtures if club in (h, a)]
            assert min((b - a).days for a, b in zip(days, days[1:])) >= 3
        print('2012/13 checked 380 games, a two-point opening penalty, four delays and 20 final records.', file=sys.stderr)
    elif year == 2013:
        # Four winter games plus the two participants in each cup final.
        late = [g for g in fixtures if any(n == g[1] and (date.fromisoformat(g[0]) - date.fromisoformat(day)).days > 2
                                          for day, n, *_ in fixtures)]
        assert late == [
            ('2014-01-08', 17, 'Saint-Étienne', 'Evian'), ('2014-01-29', 21, 'Marseille', 'Valenciennes'),
            ('2014-02-11', 22, 'Toulouse', 'Bastia'), ('2014-02-25', 24, 'Bordeaux', 'Lorient'),
            ('2014-04-23', 34, 'PSG', 'Evian'), ('2014-04-23', 34, 'Toulouse', 'Lyon'),
            ('2014-05-07', 36, 'Monaco', 'Guingamp'), ('2014-05-07', 36, 'PSG', 'Rennes'),
        ]
    elif year == 2014:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2015-01-07', 14, 'Lille', 'Evian'), ('2015-03-04', 26, 'Evian', 'Lorient'),
            ('2015-04-07', 25, 'Monaco', 'Montpellier'), ('2015-04-28', 32, 'PSG', 'Metz'),
        ]
        # Both League Cup finalists played later. Lyon vs Bastia
        # still took place before the following round began.
        extra = ('2015-04-15', 32, 'Lyon', 'Bastia')
        assert extra in fixtures and extra not in late
        late = sorted([*late, extra])
    elif year == 2015:
        late = delays_2015(fixtures)
    elif year == 2016:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert late == [
            ('2017-01-18', 17, 'Nantes', 'Caen'), ('2017-02-21', 21, 'Caen', 'Nancy'),
            ('2017-03-01', 24, 'Bastia', 'Nantes'), ('2017-04-05', 16, 'Metz', 'Lyon'),
            ('2017-04-18', 31, 'Metz', 'PSG'), ('2017-05-17', 31, 'Monaco', 'Saint-Étienne'),
        ]
        print('2016/17 checked 380 games and 20 records. Six delays. Lyon awarded three points and no goals.', file=sys.stderr)
    elif year == 2017:
        # PSG vs Angers came early. A higher round appearing first
        # does not mean the entire weekend of round 30 was delayed.
        late = [g for g in fixtures if g[0] in {'2017-11-20', '2018-02-20', '2018-03-14', '2018-04-04', '2018-04-25'}]
        assert late == [
            ('2017-11-20', 8, 'Amiens', 'Lille'), ('2018-02-20', 24, 'Troyes', 'Dijon'),
            ('2018-03-14', 31, 'PSG', 'Angers'), ('2018-04-04', 31, 'Rennes', 'Monaco'),
            ('2018-04-25', 33, 'Caen', 'Toulouse'),
        ]
        assert [r for d, r, h, a in fixtures if d.startswith('2018-03') and 'PSG' in (h, a)] == [28, 29, 31, 30]
        print('2017/18 checked 380 games and 20 records. Round 31 starts before round 30.', file=sys.stderr)
    else:
        late = [g for g in fixtures if any(d < g[0] and n > g[1] for d, n, *_ in fixtures)]
        assert Counter(g[1] for g in late) == {17: 6, 18: 5, 20: 1, 23: 3, 27: 1, 28: 1}
        assert [g for g in late if g[0] == '2019-01-16'][-1] == ('2019-01-16', 18, 'Guingamp', 'Rennes')
        assert [(d, n) for d, n, h, a in late if 'PSG' in (h, a)] == [
            ('2019-02-20', 17), ('2019-03-12', 18), ('2019-04-17', 28)]
        print('380 matches and 20 club records checked. 17 games played after a later round began.', file=sys.stderr)
    if mode == '--results':
        return [[h, table[h], [audited['scores'].get(h + '|' + a) for a in clubs]] for h in clubs]
    if mode == '--clock':
        field = sorted(clubs)
        slot = {c: chr(97 + i) for i, c in enumerate(field)}
        rounds = [' '.join(day[5:7] + day[8:] + slot[h] + slot[a] for day, r, h, a in fixtures if r == n)
                  for n in range(1, 39)]
        days = sorted({g[0] for g in late})
        assert [g for g in fixtures if g[0] in days] == late
        return {year: dict(clubs=field, rounds=rounds, rescheduled=days)}
    return fixtures



def playoff(feeds, league):
    from coupe2020 import content
    from frenchSurvivalHistory import lines, schedule, verify_game

    raw = (feeds / '2018.html').read_text('latin1')
    matches = lines(raw, 2018)
    assert matches == [
        ('20180515', ['Le Havre', 'Brest'], [2, 0], [], False),
        ('20180520', ['Ajaccio', 'Le Havre'], [2, 2], [5, 3], True),
        ('20180523', ['Ajaccio', 'Toulouse'], [0, 3], [], False),
        ('20180527', ['Toulouse', 'Ajaccio'], [1, 0], [], False),
    ]
    for match, game in zip(schedule[2018], matches, strict=True):
        verify_game(feeds, match, 2018, game)
    events = json.loads((feeds / '510814.json').read_text())['commentary']
    kicks, = [e for e in events if e['text'].startswith('Penalty Shootout begins')]
    assert kicks['time']['value'] == 120 * 60
    assert any('Second Half Extra Time ends' in e['text'] for e in events)
    assert re.search(r'Ajaccio\s+0-3 Toulouse\s+\[in Montpellier\]', raw)
    scoreboard = json.loads((feeds / '20180523-all.json').read_text())
    first, = [e for e in scoreboard['events'] if e['id'] == '510910']
    venue = first['competitions'][0]['venue']
    assert (venue['fullName'], venue['address']['city']) == ('Stade de la Mosson', 'Montpellier')
    report = content(league).split('23 May 2018 (2018-05-23)', 1)[1]
    away, home = report.split('27 May 2018 (2018-05-27)', 1)
    assert 'Stade de la Mosson, MontpellierAttendance: 0' in away
    assert 'Stadium Municipal, ToulouseAttendance: 16,519' in home.split('Season statistics', 1)[0]
    print('Ajaccio beat Le Havre after 120 minutes and penalties. Toulouse won 4-0 across Montpellier and Toulouse.')


if __name__ == '__main__':
    if sys.argv[1] == '--playoff':
        playoff(Path(sys.argv[2]), Path(sys.argv[3]))
        sys.exit(0)
    season = next((y for y in range(2002, 2018) if sys.argv[2:3] == [f'--{y}']), 2018)
    assert sys.argv[3 if season <= 2017 else 2:] in ([], ['--results'], ['--clock'])
    mode = sys.argv[-1]
    rows = check(Path(sys.argv[1]), mode, season)
    if mode == '--results':
        print('[\n' + ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows) + '\n]')
    else:
        print(json.dumps(rows, ensure_ascii=False, indent=2 if mode == '--clock' else None))
