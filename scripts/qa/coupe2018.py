"""Verify the 2007 to 2019 Coupe de France from the last 16 and the 2019 playoffs."""
from collections import Counter
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
import sys

from coupe2020 import content
from frenchSurvivalHistory import lines, schedule, verify_game


def check_playoff(feeds, reports):
    text = (feeds / '2019.html').read_text(encoding='latin1')
    table = text.split('name="l2"')[1].split('Final Table:', 1)[1].split('6.FC Lorient')[0]
    assert all(f'{place}.{team}' in table for place, team in enumerate(['ES Troyes AC', 'Paris FC', 'RC Lens'], 3))
    games = lines(text, 2019)
    assert games == [
        ('20190521', ['Paris FC', 'Lens'], [1, 1], [4, 5], True),
        ('20190524', ['Troyes', 'Lens'], [1, 2], [], True),
        ('20190530', ['Lens', 'Dijon'], [1, 1], [], False),
        ('20190602', ['Dijon', 'Lens'], [3, 1], [], False),
    ]
    for match, game in zip(schedule[2019], games, strict=True):
        verify_game(feeds, match, 2019, game)
        report = json.loads((reports / f'event-{match}.json').read_text())
        assert str(report['header']['id']) == str(match)
        assert any('First Half Extra Time begins' in c['text'] for c in report['commentary']) == game[-1]
    print('Lens through twice after extra time. Dijon win 4-2 over both legs.', file=sys.stderr)


def verify_early_rules(path, title):
    book = ' '.join(path.read_text().split())
    assert title in book
    assert 'deux niveaux au moins au-dessous de celui de son adversaire, la rencontre est fixée sur son terrain' in book
    assert '1-Ligue12-Ligue2/National3-CFA/CFA2' in book.replace(' ', '')
    assert 'une prolongation de trente minutes, divisée en deux périodes de quinze minutes' in book
    assert 'A partir du 7e tour et jusqu’aux demi-finales incluses, les équipes se départageront par l’épreuve des coups de pied au but.' in book
    assert 'La finale ne sera pas rejouée sauf décision contraire du Conseil Fédéral.' in book
    assert 'Les équipes se départagent par l’épreuve des coups de pied au but.' in book


def check_cup(feeds, reports, spring=2019):
    assert spring in (2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019)
    text = (feeds / f'{spring}.html').read_text(encoding='latin1')
    if spring == 2007:
        ties = text.split('<b>1/8 Finals</b>')[1].split('Sochaux: Teddy Richert')[0]
    elif spring == 2008:
        ties = text.split('Cup 2007/08')[1].split('1/8 Finals')[1].split('Lyon: Grégory')[0]
    elif spring == 2009:
        ties = text.split('Coupe de France 2008/09')[1].split('1/8 Finals')[1].split('Guingamp: Guillaume')[0]
    else:
        ties = text.split('name="coupefrance"')[1].split('1/8 Finals')[1].split('</pre>')[0]
    rules = content(reports / 'final')
    if spring == 2010:
        # The archived 2009/10 FFF download redirects to an error page.
        # Check the season report and require both neighbouring rulebooks to agree.
        season = content(reports / 'de')
        assert 'mindestens zwei Spielniveaus' in season and 'automatisch Heimrecht' in season
        assert '(1) Ligue 1(2) Ligue 2 und National(3) CFA und CFA 2' in season
        assert 'Verlängerung und Elfmeterschießen' in season
        for path, title in [('before.txt', 'RÈGLEMENT DE LA COUPE DE FRANCE SAISON 2008/2009'),
                            ('after.txt', 'REGLEMENT COUPE DE FRANCE SAISON 2010-2011')]:
            book = ' '.join((reports / path).read_text().split())
            assert title in book
            assert 'deux niveaux au moins au-dessous de celui de son adversaire' in book
            assert '1-Ligue12-Ligue2/National3-CFA/CFA2' in book.replace(' ', '')
            assert 'une prolongation de trente minutes, divisée en deux périodes de quinze minutes' in book
            assert 'A partir du 7e tour et jusqu’aux demi-finales incluses, les équipes se départageront par l’épreuve des coups de pied au but.' in book
            assert 'La finale ne sera pas rejouée sauf décision contraire du Conseil Fédéral. Les équipes se départagent par l’épreuve des coups de pied au but.' in book
        assert '1 May 201020:45 CET Monaco0–1 (a.e.t.)Paris Saint-Germain' in rules
        sheet = content(reports / 'fr')
        for result in ('RC Lens L1 – Stade Brest L2 2:1 n. V.', 'AS Monaco L1 – FC Sochaux L1 4:3 n. V.',
                       'AJ Auxerre L1 – Paris Saint-Germain L1 0:0 n. V. (5:6 i. E.)',
                       'AS Monaco L1 – RC Lens L1 1:0 n. V.'):
            assert result in season
        for result in ('RC Lens (Ligue 1)2-1 a.p.Stade brestois (Ligue 2)Stade Félix-Bollaert, Lens17 février',
                       'AJ Auxerre (Ligue 1)0-0, 5-6 t.a.b.Paris SG (Ligue 1)',
                       'AS Monaco FC (Ligue 1)4-3 a.p.FC Sochaux-Montbéliard (Ligue 1)',
                       'AS Monaco FC (Ligue 1)1-0 a.p.RC Lens (Ligue 1)',
                       'Stade rennais (Ligue 1)Stade Robert-Diochon, Rouen9 février',
                       'US Boulogne (Ligue 1)Stade Robert-Diochon, Rouen23 mars',
                       "Paris SG (Ligue 1)Stade Michel-d'Ornano, Caen14 avril"):
            assert result in sheet
        # Mixed encoding in the site navigation. Only decode the article text.
        html = (reports / 'ff').read_bytes()
        start = html.index(b'<h1>Quevilly-PSG')
        dispatch = html[start:html.index(b'</p>', start)].decode('utf8')
        assert '31/03/2010' in dispatch and 'Quevilly-PSG à Caen' in dispatch
        assert "jouer la rencontre au stade Michel-d'Ornano" in dispatch
        divisions = {'L1': ['Boulogne-sur-mer', 'Sochaux', 'Lens', 'Bordeaux', 'Auxerre', 'Saint-Etienne',
                            'Monaco', 'Rennes', 'Paris-SG'], 'L2': ['Guingamp', 'Vannes', 'Brest'],
                     'N': ['Beauvais', 'Plabennec'], 'CFA': ['Quevilly', 'Vesoul']}
        for level, names in divisions.items():
            for name in names:
                assert f'{name} ({level})' in ties.split('Quarterfinals')[0]
        ties, count = re.subn(r' \((?:L1|L2|N|CFA)\)', '', ties)
        assert count == 30
        # Two en dashes in the Windows-1252 source read as U+0096 in latin1.
        assert ties.count('\x96') == 2
        ties = ties.replace('\x96', '-')
    if spring == 2011:
        rulebook = ' '.join((reports / 'rules.txt').read_text().split())
        assert rulebook.startswith('REGLEMENT COUPE DE FRANCE SAISON 2010-2011')
        assert 'deux niveaux au moins au-dessous de celui de son adversaire' in rulebook
        assert '1- Ligue 1 2- Ligue 2 / National 3- CFA / CFA 2' in rulebook
        assert 'une prolongation de trente minutes, divisée en deux périodes de quinze minutes' in rulebook
        assert 'A partir du 7e tour et jusqu’aux demi-finales incluses, les équipes se départageront par l’épreuve des coups de pied au but.' in rulebook
        assert 'La finale ne sera pas rejouée sauf décision contraire du Conseil Fédéral. Les équipes se départagent par l’épreuve des coups de pied au but.' in rulebook
        assert 'Paris Saint-Germain Lille Ligue 1 Ligue 1 0 1 Date14 May 2011VenueStade de France, Saint-Denis' in rules
        season = content(reports / 'de')
        for result in ('Stade Rennes L1 – Stade Reims L2 3:4 n. V.',
                       'OSC Lille L1 – FC Nantes L2 1:1 n. V. (3:2 i. E.)',
                       'Stade Reims L2 – OGC Nizza L1 2:3 n. V.',
                       'Paris Saint-Germain L1 – Le Mans FC L2 2:0 n. V.',
                       'OSC Lille L1 – FC Lorient L1 0:0 n. V. (5:3 i. E.)',
                       'SO Chambéry CFA2 – SCO Angers L2 (g) 0:3 (g) in Grenoble',
                       'Jeanne d’Arc Drancy CFA – OGC Nizza L1 0:1 (f) (f) in La Courneuve'):
            assert result in season
        divisions = {'L1': ['Lorient', 'Rennes', 'Sochaux', 'Nice', 'Lille', 'Paris-SG', 'Nancy'],
                     'L2': ['Angers', 'Metz', 'Reims', 'Nantes', 'Le Mans'], 'N': ['Strasbourg'],
                     'CFA': ['Drancy', 'Martigues'], 'CFA2': ['Chambéry']}
        for level, names in divisions.items():
            for name in names:
                assert f'{name} ({level})' in ties.split('Quarterfinals')[0]
        assert 'Lille (D1)' in ties and 'Paris-SG (D1)' in ties
        ties, count = re.subn(r' \((?:L1|L2|N|CFA2?|D1)\)', '', ties)
        assert count == 30
    if spring in (2012, 2013, 2014):
        meeting = unescape((reports / 'meeting').read_text(encoding='latin1'))
        assert "l'inversion d'un match en Coupe de France" in meeting
        assert "à partir de la saison 2011-2012 les clubs ayant deux divisions d'écart" in meeting
        season = content(reports / 'de')
        assert 'mindestens zwei Ligastufen höher' in season and 'automatisch Heimrecht' in season
        assert 'Verlängerung und Elfmeterschießen' in season
        if spring == 2013:
            assert 'US Raon CFA – Girondins Bordeaux L1 2:2 n. V., 3:5 i. E.' in season
            assert 'AS Minguettes Vénissieux CFA2 – AS Nancy L1 0:2 n. V.' in season
            assert 'FC Évian Thonon Gaillard L1 – Paris Saint-Germain L1 1:1 n. V., 4:1 i. E.' in season
    if spring == 2012:
        ruling = ' '.join(unescape(re.sub(r'<[^>]*>', ' ', (reports / 'ruling').read_text('latin1'))).split())
        assert 'Bourg-Péronnas' in ruling and 'aurait finalement lieu au stade Vélodrome' in ruling
        assert 'risques de chutes de neige' in ruling and 'sur Saint-Etienne' in ruling
        assert 'Olympique Marseille L1 – FC Bourg-Péronnas CFA (k) (l) 3:1' in season
        assert 'US Quevilly D3 – Olympique Marseille L1 (m) 3:2 n. V.' in season
        assert 'US Quevilly D3 – Stade Rennes L1 (m) 2:1' in season and '(m) in Caen' in season
        assert ties.count(' [in Caen]') == 1
        ties = ties.replace(' [in Caen]', '')
    elif spring == 2014:
        assert 'FB Île-Rousse CFA2 – EA Guingamp L1 (i) 0:2 (i) in Ajaccio' in season
        assert 'AS Moulins CFA – SCO Angers L2 k 0:0 n. V. (2:4 i. E.) k in Gueugnon' in season
        # Both reports give the nominal home side, even at a borrowed ground.
        for location in ['Ajaccio', 'Gueugnon']:
            marker = f' [in {location}]'
            assert ties.count(marker) == 1
            ties = ties.replace(marker, '')
    elif spring in (2015, 2016, 2017):
        # FFF articles 6.2 and 7.4. The match sheet itself only confirms the venue.
        rulebook = ' '.join((reports / 'rules.txt').read_text().split())
        if spring == 2015:
            assert rulebook.startswith('REGLEMENT DE LA COUPE DE FRANCE ARTICLE 1')
            assert 'Date d’effet : 1er juillet 2014' in rulebook
        else:
            assert f'REGLEMENT DE LA COUPE DE FRANCE {spring-1}-{spring}' in rulebook
        assert 'deux divisions au moins au-dessous de celui de son adversaire' in rulebook
        assert 'une prolongation de trente minutes, divisée en deux périodes de quinze minutes' in rulebook
        assert 'Pour la Finale, les équipes se départagent par l’épreuve des coups de pied au but' in rulebook
    elif spring == 2009:
        book = ' '.join((reports / 'rules.txt').read_text().split())
        assert 'RÈGLEMENT DE LA COUPE DE FRANCE SAISON 2008/2009' in book
        assert 'deux niveaux au moins au-dessous de celui de son adversaire' in book
        assert '1-Ligue12-Ligue2/National3-CFA/CFA2' in book.replace(' ', '')
        assert 'une prolongation de trente minutes, divisée en deux périodes de quinze minutes' in book
        assert 'A partir du 7e tour et jusqu’aux demi-finales incluses, les équipes se départageront par l’épreuve des coups de pied au but.' in book
        assert 'La finale ne sera pas rejouée sauf décision contraire du Conseil Fédéral. Les équipes se départagent par l’épreuve des coups de pied au but.' in book
        assert '9 May 200920:45 CET Rennes1–2Guingamp' in rules
        sheet = content(reports / 'fr')
        assert '9 mai 2009 EA Guingamp 2–1 Stade rennais Stade de France, Saint-Denis' in sheet
        assert 'Dijon FCO (Ligue 2)1-1Grenoble Foot 38 (Ligue 1)2-4' in sheet
        assert 'Toulouse FC (Ligue 1)1-1Lille OSC (Ligue 1)7-6' in sheet
        assert 'CS Sedan Ardennes (Ligue 2)3-0AS Vitré (CFA (Div 4))' in sheet
    elif spring == 2007:
        verify_early_rules(reports / 'rules.txt', 'COUPE CHARLES SIMON SAISON 2006 - 2007')
        sheet = content(reports / 'fr')
        assert '12 mai 2007 FC Sochaux 2 - 2 a. p. Olympique de Marseille Stade de France, Saint-Denis' in sheet
        assert "Le FC Sochaux l'emporte 5-4 aux tirs au but" in sheet
        assert '12 May 200720:50 Marseille2–2 (a.e.t.)Sochaux' in rules
        assert 'Montceau Bourgogne (CFA)2 - 2Girondins de Bordeaux (L1)5-4 **' in sheet
        assert 'CS Sedan-Ardennes (L1)1 - 1FC Nantes (L1)5-6 **' in sheet
        assert 'CS Sedan-Ardennes D1 Ext. 1 - 1, 6-5 aux t.a.b.' in content(reports / 'nantes')
        season = content(reports / 'de')
        for result in ('OSC Lille L1 1:0 n. V.', 'HSC Montpellier L2 – OC Vannes D3 0:2 n. V.',
                       'Girondins Bordeaux L1 2:2 n. V. (5:4 i. E.)', 'FC Nantes L1 1:1 n. V. (5:6 i. E.)',
                       'FC Sochaux L1 0:2 n. V.', 'Olympique Marseille 2:2 n. V. (1:1, 0:1), 5:4 i. E.'):
            assert result in season, result
    elif spring == 2008:
        # No direct copy of the 2007/08 FFF regulations. The season account
        # and the two adjacent editions must agree on hosts and drawn ties.
        season = content(reports / 'de')
        assert 'mindestens zwei Spielniveaus' in season and 'automatisch Heimrecht' in season
        assert '(1) Ligue 1(2) Ligue 2 und National(3) CFA und CFA 2' in season
        assert 'nach Verlängerung kam es zu einem Elfmeterschießen' in season
        for result in ('Girondins Bordeaux – OSC Lille 2:0 n. V.', 'SC Amiens L2 – AC Arles D3 1:1 n. V. (4:2 i. E.)',
                       'Girondins Bordeaux – CS Sedan L2 0:0 n. V. (3:4 i. E.)',
                       'Olympique Lyon – Paris Saint-Germain 1:0 n. V. (0:0, 0:0)'):
            assert result in season
        for path, title in [('before.txt', 'COUPE CHARLES SIMON SAISON 2006 - 2007'),
                            ('after.txt', 'RÈGLEMENT DE LA COUPE DE FRANCE SAISON 2008/2009')]:
            verify_early_rules(reports / path, title)
        sheet = content(reports / 'fr')
        assert '24 May 200821:00 Lyon1–0 (a.e.t.)Paris Saint-Germain' in rules
        assert '24 mai 2008 Lyon 1 - 0 Paris Saint-Germain FC Stade de France, Saint-Denis' in sheet
        assert 'Amiens SC (L2)1 - 1AC Arles (Nat)4-2 **' in sheet
        assert 'Girondins de Bordeaux (L1)0 - 0CS Sedan-Ardennes (L2)3-4 **' in sheet
        assert 'à La Beaujoire' in sheet
    elif spring not in (2010, 2011, 2013):
        assert '30 minutes of extra time if necessary' in rules and 'Penalty shoot-out if scores still level' in rules
    assert 'Stade de France, Saint-Denis' in rules
    source = content(reports / 'cup')
    levels = [('Auxerre', 2), ('Lens', 2), ('Sochaux', 2), ('Bourg-en-Bresse', 2), ('FC Chambly', 3),
              ('Les Herbiers VF', 3), ('Grenoble Foot 38', 3), ('US Granville', 4)] if spring == 2018 else [
                       ('Metz', 2), ('Orléans', 2), ('SC Bastia', 5), ('Iris Club de Croix', 4),
                        ('AS Vitré', 4), ('AS Lyon-Duchère', 3), ('FC Villefranche', 3)]
    if spring == 2017:
        levels = [('CA Bastia', 3), ('Étoile Fréjus Saint-Raphaël', 4), ('Auxerre', 2), ('US Avranches', 3),
                  ('Strasbourg', 2), ('Niort', 2), ('US Quevilly-Rouen', 3), ('Bergerac Périgord FC', 4)]
    if spring == 2016:
        levels = [('Granville', 5), ('Trélissac', 4), ('Saint-Malo', 4), ('Sarre-Union', 4),
                  ('Sochaux', 2), ('Bourg-Péronnas', 2)]
        source = source.rsplit('Round of 16[edit]', 1)[1]
    if spring == 2015:
        levels = [('US Boulogne', 3), ('US Quevilly', 4), ('Le Poiré', 3), ('Auxerre', 2),
                  ('Iris Club de Croix', 4), ('US Concarneau', 4), ('Red Star F.C.', 3),
                  ('AS Yzeure', 4), ('Stade Brestois 29', 2)]
        source = source.rsplit('Round of 16[edit]', 1)[1]
    if spring == 2014:
        levels = [('Angers', 2), ('CA Bastia', 2), ('Caen', 2), ('Auxerre', 2), ('Lens', 2),
                  ('Cannes', 4), ('Moulins', 4), ('Monticello', 5), ('Sète', 5)]
        source = source.rsplit('Round of 16[edit]', 1)[1].replace('−', '–')
        assert 'Monticello (5)0–2 Guingamp (1) Ajaccio' in source
        assert 'Moulins (4)0–0 (a.e.t.) (2–4 p) Angers (2) Gueugnon' in source
    if spring == 2013:
        levels = [('Lens', 2), ('Le Havre', 2), ('Épinal', 3), ("Raon-l'Étape", 4), ('Vénissieux', 5)]
        source = source.rsplit('Round of 16[edit]', 1)[1]
        assert "Raon-l'Étape (4) 2–2 (a.e.t.)(3–5 p) Bordeaux (1)" in source
        assert 'Vénissieux (5) 0–2 (a.e.t.) Nancy (1)' in source
        assert 'Evian (1) 1–1 (a.e.t.) (4–1 p)Paris Saint-Germain (1)' in source
    if spring == 2012:
        levels = [('Gazélec Ajaccio', 3), ('Drancy', 4), ('Châteauroux', 2), ('Quevilly', 3),
                  ('Orléans', 3), ('Bourg-Péronnas', 4)]
        source = source.rsplit('Round of 16[edit]', 1)[1]
        assert 'Lyon (1) 3–1 (a.e.t.) Bordeaux (1)' in source
        assert 'Quevilly (3) 2–0 (a.e.t.) Orléans (3)' in source
        assert 'Marseille (1) 3–1 Bourg-Péronnas (4)' in source
        assert 'Quevilly (3) 3–2 (a.e.t.)Marseille (1)Caen' in source
        assert 'Quevilly (3) 2–1Rennes (1)Caen' in source
    if spring == 2011:
        source = source.rsplit('Round of 16[edit]', 1)[1]
        levels = [('Stade Reims' if name == 'Reims' else 'Paris Saint-Germain' if name == 'Paris-SG' else name, i)
                  for i, teams in enumerate(divisions.values(), 1) for name in teams]
        assert 'Rennes (1) 3–4 (a.e.t) Stade Reims (2)' in source
        assert 'Lille (1) 1–1 (a.e.t)3–2 pen. Nantes (2)' in source
        assert 'Stade Reims (2)2–3 (a.e.t.) Nice (1)' in source
        assert 'Paris Saint-Germain (1) 2–0 (a.e.t.)Le Mans (2)' in source
        assert 'Lille (1) 0–0 (a.e.t.) (5–3 p)Lorient (1)' in source
        assert 'Chambéry (5)0–3 Angers (2) Grenoble' in source and 'Stadium: Stade des Alpes' in source
        assert 'Stade Marville de La Courneuve' in source
    if spring == 2010:
        source = source.rsplit('Round of 16[edit]', 1)[1]
        names = {'Paris-SG': 'Paris SG', 'Saint-Etienne': 'Saint-Étienne', 'Monaco': 'AS Monaco',
                 'Boulogne-sur-mer': 'Boulogne'}
        levels = [(names.get(name, name), i) for i, teams in enumerate(divisions.values(), 1) for name in teams]
        assert 'Lens (1) 2 – 1 (aet) Brest (2)' in source
        assert 'Quevilly – Boulogne match was moved to the Stade Robert Diochon' in source
        assert "Stadium: Stade Michel d'Ornano" in source
    if spring == 2009:
        levels = [('Sedan', 2), ('Vitré', 4), ('Dijon', 2), ('Guingamp', 2), ('AC Ajaccio', 2),
                  ('Rodez', 3), ('Boulogne', 2)]
        # The English table disagrees with the match sheet, ESPN and RSSSF on Vitré's goals.
        assert 'Sedan (2) 3–1 Vitré (4)' in source
        assert 'Dijon (2) 1–12–4 p. Grenoble Foot (1)' in source
        assert 'Toulouse (1) 1–1 (a.e.t.) (7–6 p)Lille (1)' in source
        assert 'Rodez (3) 3–1aet PSG (1)' in source
    if spring == 2007:
        for entry in ('Nantes (L1) 1–0 (a.e.t.) Lille (L1)', 'Montceau (CFA) 2–2 (a.e.t.)(5–4 p) Bordeaux (L1)',
                      'Clermont (Nat.) 1–4 Lens (L1)', 'Montpellier (L2) 0–2 (a.e.t.) Vannes (Nat.)',
                      'Libourne-Saint-Seurin (L2) 1–2 Sedan (L1)', 'Montceau (4) 1–0Lens (1)Gueugnon',
                      'Montceau (4)0–2 (a.e.t.) Sochaux (1) Gueugnon'):
            assert entry in source, entry
        assert source.count('Stadium: Stade Jean Laville') == 2
        levels = [('Montceau', 4), ('Vannes', 3)]
        # The heading disagrees with the list of kicks below it and the match note.
        assert '27 February 2007 Sedan (1)1–1 (a.e.t.) (4–5 p) Nantes (1)' in source
        match = (reports / 'cup').read_text().split('penaltyscore":{"wt":"4–5"}', 1)[1]
        for n, made, missed in [(1, 5, 1), (2, 6, 0)]:
            kicks = match.split('"penalties' + str(n) + '":{"wt":"', 1)[1].split('"}', 1)[0]
            assert kicks.count('{{pengoal}}') == made and kicks.count('{{penmiss}}') == missed
    if spring == 2008:
        levels = [('Bastia', 2), ('Dijon', 2), ('Sedan', 2), ('Angers', 2), ('Amiens', 2),
                  ('Tours', 3), ('Arles', 3), ('Carquefou', 5)]
        assert 'Bordeaux (1) 2–0 (a.e.t.) Lille (1)' in source
        assert 'Amiens (2) 1–1 (a.e.t.)(4–2 p) Arles (3)' in source
        assert '16 April 2008 Bordeaux (1)0–0 (a.e.t.) (3–4 p) Sedan (2)' in source
        assert 'Stadium: Stade de la Beaujoire' in source
    for club, level in levels:
        assert f'{club} ({level})' in source
    labels = {'Iris Club Croix': 'Croix', 'SC Bastia': 'Bastia', 'Paris-Saint-Germain': 'PSG',
              'Lyon Duchère': 'Lyon-Duchère', 'Stade Rennais': 'Rennes', 'Vitre': 'Vitré',
              'Dijon FCO': 'Dijon', 'IC Croix': 'Croix', 'Paris Saint-Germain': 'PSG'}
    if spring == 2018:
        labels.update({'AJ Auxerre': 'Auxerre', 'Bourg-Peronnas': 'Bourg-en-Bresse', 'FC Chambly': 'Chambly',
                       'Vendée Les Herbiers': 'Les Herbiers'})
    expected = {}
    dates = (['20180206', '20180207', '20180208', '20180227', '20180228', '20180301', '20180417', '20180418', '20180508']
             if spring == 2018 else ['20190205', '20190206', '20190207', '20190226', '20190227', '20190306', '20190402', '20190403', '20190427'])
    if spring == 2017:
        labels.update({'Frejus': 'Fréjus', 'AJ Auxerre': 'Auxerre', 'AS Monaco': 'Monaco',
                       'US Quevilly': 'Quevilly-Rouen', 'Bergerac Périgord FC': 'Bergerac'})
        dates = ['20170228', '20170301', '20170302', '20170404', '20170405', '20170425', '20170426', '20170527']
    if spring == 2016:
        labels.update({'St Malo': 'Saint-Malo', 'Bourg-Peronnas': 'Bourg-en-Bresse', 'Trelissac FC': 'Trélissac',
                       'US Sarre-Union': 'Sarre-Union', 'AS Monaco': 'Monaco', 'Saint-Etienne': 'Saint-Étienne'})
        dates = ['20160209', '20160210', '20160211', '20160302', '20160303', '20160419', '20160420', '20160521']
    postponed = {}
    if spring == 2015:
        labels.update({'AJ Auxerre': 'Auxerre', 'AS Monaco': 'Monaco', 'Saint-Etienne': 'Saint-Étienne',
                       'US Quevilly': 'Quevilly', 'Red Star FC 93': 'Red Star', 'Red Star 93': 'Red Star',
                       'Boulogne-sur-mer': 'Boulogne', 'Poiré-sur-Vie': 'Le Poiré', 'Le Poire SV': 'Le Poiré'})
        dates = ['20150210', '20150211', '20150212', '20150303', '20150304', '20150305', '20150407', '20150408', '20150530']
    if spring == 2014:
        labels.update({'AJ Auxerre': 'Auxerre', 'AS Monaco': 'Monaco', 'Sete': 'Sète',
                       "L'lle-Rousse": 'Île-Rousse', 'FB Ile-Rousse': 'Île-Rousse'})
        dates = ['20140211', '20140212', '20140213', '20140325', '20140326', '20140327', '20140415', '20140416', '20140503']
    if spring == 2013:
        labels.update({'Evian-Thonon Gaillard': 'Evian', 'Evian Thonon Gaillard': 'Evian', 'Le Havre AC': 'Le Havre',
                       'Venissieux Minguettes': 'Vénissieux', 'Minguettes Vénissieux': 'Vénissieux', 'AS Nancy Lorraine': 'Nancy',
                       "Raon-l'Etape": "Raon-l'Étape", 'Epinal': 'Épinal', 'Saint-Etienne': 'Saint-Étienne'})
        dates = ['20130226', '20130227', '20130228', '20130416', '20130417', '20130508', '20130514', '20130531']
    if spring == 2012:
        labels.update({'Evian-Thonon Gaillard': 'Evian', 'Evian Thonon Gaillard': 'Evian',
                       'Bourg-Peronnas': 'Bourg-Péronnas', 'Chateauroux': 'Châteauroux',
                       'US Quevilly': 'Quevilly', "Jeanne d'Arc": 'Drancy', 'Gazélec Ajaccio': 'GFC Ajaccio'})
        dates = ['20120207', '20120208', '20120215', '20120221', '20120320', '20120321',
                 '20120410', '20120411', '20120428']
    if spring == 2011:
        labels.update({'Paris-SG': 'PSG', 'Stade de Reims': 'Reims', 'AS Nancy Lorraine': 'Nancy',
                       'Chambery': 'Chambéry', "Jeanne d'Arc": 'Drancy'})
        dates = ['20110201', '20110202', '20110301', '20110302', '20110419', '20110420', '20110514']
    if spring == 2010:
        labels.update({'Paris-SG': 'PSG', 'Boulogne-sur-mer': 'Boulogne', 'AJ Auxerre': 'Auxerre',
                       'AS Monaco': 'Monaco', 'US Quevilly': 'Quevilly', 'Vannes OC': 'Vannes',
                       'Saint-Etienne': 'Saint-Étienne'})
        dates = ['20100209', '20100210', '20100217', '20100323', '20100324', '20100413', '20100414', '20100501']
    if spring == 2009:
        labels.update({'Paris-SG': 'PSG', 'Boulogne-sur-mer': 'Boulogne', 'AS Monaco': 'Monaco',
                       'Rodez Aveyron': 'Rodez'})
        dates = ['20090303', '20090304', '20090317', '20090318', '20090421', '20090422', '20090509']
    if spring == 2008:
        labels.update({'Paris-SG': 'PSG', 'SC Amiens': 'Amiens', 'Carquefou JA': 'Carquefou'})
        dates = ['20080318', '20080319', '20080415', '20080416', '20080506', '20080507', '20080524']
    if spring == 2007:
        labels.update({'Paris-SG': 'PSG', 'Libourne Saint-Seurin': 'Libourne', 'AS Monaco': 'Monaco',
                       'Clermont Foot': 'Clermont', 'Vannes OC': 'Vannes'})
        dates = ['20070130', '20070131', '20070227', '20070228', '20070417', '20070418', '20070512']
    for day in dates:
        for event in json.loads((reports / f'{day}.json').read_text())['events']:
            assert event['date'][:10].replace('-', '') == day
            match, = event['competitions']
            sides = {c['homeAway']: c for c in match['competitors']}
            home, away = sides['home'], sides['away']
            teams = [c['team']['displayName'] for c in [home, away]]
            pair = tuple(labels.get(t, t) for t in teams)
            goals = [int(c['score']) for c in (home, away)]
            pens = [int(c['shootoutScore']) for c in (home, away) if c.get('shootoutScore') is not None]
            status = event['status']['type']['detail']
            if spring == 2007:
                # All 15 scoreboards show two periods. Check the end of extra time in the match summaries.
                assert event['status']['type']['completed'] and not pens and status == 'FT'
                assert event['status']['period'] == 2 and pair not in expected
                record = json.loads((reports / ('summary' + event['id'])).read_text())
                final, = record['header']['competitions']
                assert final['id'] == event['id'] and final['date'] == event['date']
                assert {c['homeAway']: (c['team']['displayName'], int(c['score'])) for c in final['competitors']} == {
                    'home': (teams[0], goals[0]), 'away': (teams[1], goals[1])}
                notes = [note['text'] for note in final.get('notes', [])]
                extra = [e['clock']['displayValue'] for e in record['keyEvents'] if e['type']['text'] == 'End Extra Time']
                assert extra == (["120'"] if notes else [])
                if pair[0] == 'Montceau':
                    assert match['venue']['fullName'] == record['gameInfo']['venue']['fullName'] == 'Stade Jean Laville'
                if notes and 'penalties' in notes[0]:
                    winner, made, conceded = re.fullmatch(r'(.+) win (\d+)-(\d+) on penalties', notes[0]).groups()
                    assert len(notes) == 1 and winner in pair and int(made) > int(conceded)
                    pens = [int(made), int(conceded)]
                    if winner == pair[1]:
                        pens.reverse()
                    status = 'FT-Pens'
                elif notes:
                    assert notes == (['Vannes win 0-2 after extra time'] if pair[1] == 'Vannes' else ['After Extra Time'])
                    status = 'AET'
            if spring == 2008:
                # The historical feed omits the kicks and labels three extra-time games FT.
                assert event['status']['type']['completed'] and not pens
                kicks = {('Amiens', 'Arles'): [4, 2], ('Bordeaux', 'Sedan'): [3, 4]}
                extra = pair in {('Bordeaux', 'Lille'), ('Lyon', 'PSG')}
                assert event['status']['period'] == (4 if extra or pair in kicks else 2)
                assert status == ('FT-Pens' if pair == ('Amiens', 'Arles') else 'FT')
                if pair in kicks:
                    status, pens = 'FT-Pens', kicks[pair]
                elif extra:
                    status = 'AET'
                if pair[0] == 'Carquefou':
                    assert match['venue']['fullName'] == 'La Beaujoire'
            if spring == 2009:
                assert event['status']['type']['completed'] and not pens
                kicks = {('Dijon', 'Grenoble'): [2, 4], ('Toulouse', 'Lille'): [7, 6]}
                extra = pair == ('Rodez', 'PSG')
                assert event['status']['period'] == (4 if extra or pair in kicks else 2)
                assert status == ('FT-Pens' if pair in kicks else 'FT')
                if pair in kicks:
                    pens = kicks[pair]
                elif extra:
                    status = 'AET'
                if pair == ('Sedan', 'Vitré'):
                    assert goals == [3, 0]
            if spring == 2010:
                # The feed has period counts but labels extra time FT and omits PSG's kick tally.
                assert event['status']['type']['completed'] and not pens
                shootout = pair == ('Auxerre', 'PSG')
                extra = pair in {('Lens', 'Brest'), ('Monaco', 'Sochaux'), ('Monaco', 'Lens'), ('Monaco', 'PSG')}
                assert event['status']['period'] == (4 if extra or shootout else 2)
                assert status == ('FT-Pens' if shootout else 'FT')
                if shootout:
                    pens = [5, 6]
                elif extra:
                    status = 'AET'
                if pair == ('Monaco', 'PSG'):
                    assert event['id'] == '292096'
                if pair[0] == 'Quevilly':
                    # For the last two ties ESPN names the home ground instead of the borrowed stadium.
                    assert (event['id'], match['venue']['fullName']) == {
                        'Rennes': ('287686', 'Stade R. Diochon'), 'Boulogne': ('289042', 'Stade Lozai'),
                        'PSG': ('292095', 'Stade Lozai')}[pair[1]]
            if spring == 2011:
                # ESPN has no kick totals for either Lille draw and labels the Nantes game FT.
                # The two match sheets above and RSSSF must agree independently on both scores.
                assert event['status']['type']['completed'] and not pens
                assert status == ('FT-Pens' if pair == ('Lille', 'Lorient') else 'FT')
                extra = {('Rennes', 'Reims'), ('Reims', 'Nice'), ('PSG', 'Le Mans')}
                kicks = {('Lille', 'Nantes'): [3, 2], ('Lille', 'Lorient'): [5, 3]}
                assert event['status']['period'] == (4 if pair in extra or pair in kicks else 2)
                if pair in kicks:
                    pens, status = kicks[pair], 'FT-Pens'
                elif pair in extra:
                    status = 'AET'
                if pair == ('Chambéry', 'Angers'):
                    # Incorrect ground in the feed. Both sheets locate the match in Grenoble.
                    assert event['id'] == '313781' and match['venue']['fullName'] == 'Stade Olympique (Montreal)'
                if pair == ('Drancy', 'Nice'):
                    assert match['venue']['fullName'] == 'Stade de Marville'
            if spring == 2012:
                if status == 'Postponed':
                    assert day == '20120207' and pair not in postponed
                    assert goals == [0, 0] and not pens and 'period' not in event['status']
                    postponed[pair] = event['id']
                    continue
                period = event['status']['period']
                assert status == 'FT' and period in (2, 4) and not pens
                if period == 4:
                    assert pair in [('Lyon', 'Bordeaux'), ('Quevilly', 'Orléans'), ('Quevilly', 'Marseille')]
                    status = 'AET'
                if pair == ('Bourg-Péronnas', 'Marseille'):
                    # ESPN kept the original draw order after the FFF moved the venue.
                    assert event['id'] == '338727' and day == '20120215' and goals == [1, 3]
                    assert match['venue']['fullName'] == 'Stade Vélodrome'
                    pair, goals = pair[::-1], goals[::-1]
                if pair in [('Quevilly', 'Marseille'), ('Quevilly', 'Rennes')]:
                    # ESPN lists the club ground. Both match sheets put the game in Caen.
                    assert match['venue']['fullName'] == 'Stade Lozai'
            if spring == 2015:
                if status == 'Postponed':
                    # The listed Rennes fixture was also reversed on the actual day.
                    assert day == '20150210' and pair not in postponed
                    assert goals == [0, 0] and not pens and 'period' not in event['status']
                    postponed[pair] = event['id']
                    continue
                period = event['status']['period']
                if pens:
                    assert status in ('Shootout', 'FT-Pens') and period == 5
                    assert f'{goals[0]}–{goals[1]} (a.e.t.) ({pens[0]}–{pens[1]} p)' in source
                    status = 'FT-Pens'
                else:
                    assert status == 'FT' and period in (2, 4)
                    if period == 4:
                        assert pair == ('Yzeure', 'Guingamp') and 'AS Yzeure (4)1–3 (a.e.t.) Guingamp (1)' in source
                        status = 'AET'
            if spring == 2013:
                period = event['status']['period']
                if pens:
                    assert status == 'FT-Pens' and period == 5
                    assert (pair, goals, pens) in [
                        (("Raon-l'Étape", 'Bordeaux'), [2, 2], [3, 5]), (('Evian', 'PSG'), [1, 1], [4, 1])]
                else:
                    assert status == 'FT' and period in (2, 4)
                    if period == 4:
                        assert pair == ('Vénissieux', 'Nancy') and goals == [0, 2]
                        status = 'AET'
            if spring == 2014:
                # FT with four periods is extra time. Check names and both
                # scores in the second match sheet before mapping the status.
                period = event['status']['period']
                if pens:
                    assert status == 'FT-Pens' and period == 5
                    assert f'{goals[0]}–{goals[1]} (a.e.t.) ({pens[0]}–{pens[1]} p)' in source
                else:
                    assert status == 'FT' and period in (2, 4)
                    if period == 4:
                        assert re.search(rf'{pair[0]} \(\d\)\s*{goals[0]}–{goals[1]} \(a\.e\.t\.\)\s*{pair[1]}', source)
                        status = 'AET'
            assert pair not in expected
            if spring == 2016:
                # The older feed marks all 15 as FT. Period 4, RSSSF's
                # [aet] and the independent match report must all agree.
                period = event['status']['period']
                assert status == 'FT' and period in (2, 4) and not pens
                status = 'AET' if period == 4 else 'FT'
                if period == 4:
                    name = {'Bourg-Peronnas': 'Bourg-Péronnas'}.get(teams[1], teams[1])
                    assert re.search(rf'{teams[0]} \(\d\)\s*{goals[0]}–{goals[1]} \(a\.e\.t\.\)\s*{name}', source)
            expected[pair] = event['date'][:10], goals, pens, status
            if day == dates[-1] and spring == 2007:
                # The feed repeats Marseille's league ground for the neutral final.
                assert event['id'] == '218635' and match['venue']['fullName'] == 'Velodrome'
                assert '[May 12, Stade de France, Saint-Denis]' in ties
            elif day == dates[-1] and spring == 2008:
                assert event['id'] == '241303' and pair == ('Lyon', 'PSG') and goals == [1, 0]
                assert 'Final [May 24, Stade de France, Saint Denis]' in ties
            elif day == dates[-1] and spring == 2009:
                # ESPN has Rennes' home ground. Both final reports and RSSSF put the game in Saint-Denis.
                assert event['id'] == '266778' and match['venue']['fullName'].strip() == 'Route de Lorient'
                assert 'Final [May 9, Saint-Denis, Stade de France]' in ties
            elif day == dates[-1]:
                assert match['venue']['fullName'] == 'Stade de France'
    assert len(expected) == 15
    if spring == 2007:
        assert Counter(v[3] for v in expected.values()) == {'FT': 9, 'FT-Pens': 3, 'AET': 3}
        divisions = {'L1': ['Sedan', 'Monaco', 'Sochaux', 'Paris-SG', 'Valenciennes', 'Lens', 'Marseille',
                            'Lyon', 'Bordeaux', 'Nantes', 'Lille'], 'L2': ['Libourne Saint-Seurin', 'Montpellier'],
                     'N': ['Vannes', 'Clermont Foot'], 'CFA': ['Montceau']}
        for level, names in divisions.items():
            for name in names:
                assert f'{name} ({level})' in ties.split('Quarterfinals')[0]
        ties, count = re.subn(r' \((?:L1|L2|N|CFA)\)', '', ties)
        assert count == 30
    if spring == 2008:
        assert Counter(v[3] for v in expected.values()) == {'FT': 11, 'FT-Pens': 2, 'AET': 2}
        divisions = {'L1': ['Lyon', 'Sochaux', 'Paris-SG', 'Bordeaux', 'Lille', 'Marseille', 'Lorient', 'Metz'],
                     'L2': ['Dijon', 'Bastia', 'Sedan', 'Angers', 'Amiens'],
                     'N': ['Tours', 'Arles'], 'CFA2': ['Carquefou']}
        for level, names in divisions.items():
            for name in names:
                assert f'{name} ({level})' in ties.split('Quarterfinals')[0]
        ties, count = re.subn(r' \((?:L1|L2|N|CFA2)\)', '', ties)
        assert count == 30
    if spring == 2009:
        assert Counter(v[3] for v in expected.values()) == {'FT': 12, 'FT-Pens': 2, 'AET': 1}
        divisions = {'L1': ['Toulouse', 'Grenoble', 'Le Mans', 'Monaco', 'Lille', 'Lyon', 'Rennes',
                            'Lorient', 'Paris-SG'], 'L2': ['Boulogne-sur-mer', 'Dijon', 'Guingamp', 'AC Ajaccio', 'Sedan'],
                     'N': ['Rodez'], 'CFA': ['Vitré']}
        for level, names in divisions.items():
            for name in names:
                assert f'{name} ({level})' in ties.split('Quarterfinals')[0]
        ties, count = re.subn(r' \((?:L1|L2|N|CFA)\)', '', ties)
        assert count == 30
    if spring == 2010:
        assert Counter(v[3] for v in expected.values()) == {'FT': 10, 'FT-Pens': 1, 'AET': 4}
    if spring == 2011:
        assert Counter(v[3] for v in expected.values()) == {'FT': 10, 'FT-Pens': 2, 'AET': 3}
    if spring == 2012:
        assert postponed == {('Quevilly', 'Orléans'): '336958', ('Dijon', 'PSG'): '336955'}
        assert expected['Quevilly', 'Orléans'][0] == '2012-02-21'
        assert expected['Dijon', 'PSG'][0] == '2012-02-15'
        assert Counter(v[3] for v in expected.values()) == {'FT': 12, 'AET': 3}
    if spring == 2013:
        assert Counter(v[3] for v in expected.values()) == {'FT': 12, 'FT-Pens': 2, 'AET': 1}
    if spring == 2014:
        assert Counter(v[3] for v in expected.values()) == {'FT': 8, 'FT-Pens': 2, 'AET': 5}
    if spring == 2015:
        assert postponed == {('Metz', 'Brest'): '413627', ('Rennes', 'Monaco'): '413638'}
        assert expected['Metz', 'Brest'][0] == '2015-02-12'
        assert expected['Monaco', 'Rennes'][0] == '2015-02-11'
        assert Counter(v[3] for v in expected.values()) == {'FT': 9, 'FT-Pens': 5, 'AET': 1}
    if spring == 2016:
        assert sum(v[3] == 'AET' for v in expected.values()) == 4
    observed = []
    for line in ties.splitlines():
        heading = re.search(r'\[(Jan|Feb|Mar|Apr|May) (\d+)', line)
        if heading:
            stamp = date(spring, {'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5}[heading[1]], int(heading[2])).isoformat()
        result = re.fullmatch(r'(.+?)\s+(\d+)-(\d+)\s+(.+?)(?:\s+\[aet(?:, (\d+)-(\d+) pen)?\])?', line.strip())
        if not result:
            continue
        a, x, y, b, p, q = result.groups()
        home, away = labels.get(a, a), labels.get(b, b)
        goals = [int(x), int(y)]
        pens = [int(p), int(q)] if p else []
        status = 'FT-Pens' if pens else 'AET' if 'aet' in line else 'FT'
        # RSSSF lists the winner first for the neutral 2010, 2011, 2013 and 2015 through 2018 finals.
        # Use ESPN's participant order after checking both scores.
        if spring == 2007 and (home, away) == ('Sedan', 'Nantes'):
            assert (stamp, goals, pens) == ('2007-02-27', [1, 1], [4, 5])
            assert expected[home, away][2] == [5, 6]
            pens = [5, 6]
        if stamp == '2007-05-12':
            assert (home, away, goals, pens) == ('Sochaux', 'Marseille', [2, 2], [5, 4])
            home, away, pens = away, home, pens[::-1]
        if stamp == '2008-05-24':
            # RSSSF lists PSG first in this neutral tie.
            assert (home, away, goals, status) == ('PSG', 'Lyon', [0, 1], 'AET')
            home, away, goals = away, home, goals[::-1]
        if stamp == '2009-05-09':
            assert (home, away, goals, pens) == ('Guingamp', 'Rennes', [2, 1], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2010-05-01':
            assert (home, away, goals, pens) == ('PSG', 'Monaco', [1, 0], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2011-05-14':
            assert (home, away, goals, pens) == ('Lille', 'PSG', [1, 0], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2013-05-31':
            assert (home, away, goals, pens) == ('Bordeaux', 'Evian', [3, 2], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2015-05-30':
            assert (home, away, goals, pens) == ('PSG', 'Auxerre', [1, 0], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2016-05-21':
            assert (home, away, goals, pens) == ('PSG', 'Marseille', [4, 2], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2017-05-27':
            assert (home, away, goals, pens) == ('PSG', 'Angers', [1, 0], [])
            home, away, goals = away, home, goals[::-1]
        if stamp == '2018-05-08':
            assert (home, away, goals, pens) == ('PSG', 'Les Herbiers', [2, 0], [])
            home, away, goals = away, home, goals[::-1]
        assert expected.pop((home, away)) == (stamp, goals, pens, status)
        score = pens or goals
        assert score[0] != score[1]
        observed.append([stamp, home, away, home if score[0] > score[1] else away])
    assert not expected
    draw = [observed[i:j] for i, j in [(0, 8), (8, 12), (12, 14), (14, 15)]]
    assert len(set(t for match in draw[0] for t in match[1:3])) == 16
    for i in range(1, 4):
        assert Counter(t for match in draw[i] for t in match[1:3]) == Counter(match[3] for match in draw[i - 1])
    if spring == 2007:
        assert draw[-1] == [['2007-05-12', 'Marseille', 'Sochaux', 'Sochaux']]
        print('15 ties checked. Montceau in Gueugnon three times. Nantes won 6-5 on kicks. Sochaux won 5-4 in Saint-Denis.', file=sys.stderr)
        return draw
    if spring == 2008:
        assert draw[-1] == [['2008-05-24', 'Lyon', 'PSG', 'Lyon']]
        print('15 ties checked. Carquefou twice in Nantes. Lyon beat PSG in extra time in Saint-Denis.', file=sys.stderr)
        return draw
    if spring == 2009:
        assert draw[-1] == [['2009-05-09', 'Rennes', 'Guingamp', 'Guingamp']]
        print('15 ties checked. Guingamp beat Rennes 2-1 in Saint-Denis.', file=sys.stderr)
        return draw
    if spring == 2010:
        assert draw[-1] == [['2010-05-01', 'Monaco', 'PSG', 'PSG']]
        print('15 ties checked. PSG beat Auxerre on penalties and Monaco 1-0 in extra time.', file=sys.stderr)
        return draw
    if spring == 2011:
        assert draw[-1] == [['2011-05-14', 'PSG', 'Lille', 'Lille']]
        print('15 ties checked. Lille beat Nantes and Lorient on penalties, then PSG 1-0 on 14 May.', file=sys.stderr)
        return draw
    if spring == 2012:
        assert draw[-1] == [['2012-04-28', 'Lyon', 'Quevilly', 'Lyon']]
        print('15 ties checked. Three after extra time. Lyon beat Quevilly 1-0 on 28 April.', file=sys.stderr)
        return draw
    if spring == 2013:
        assert draw[-1] == [['2013-05-31', 'Evian', 'Bordeaux', 'Bordeaux']]
        print('15 ties checked. Two shootouts. Bordeaux beat Evian 3-2 in Saint-Denis on 31 May.', file=sys.stderr)
        return draw
    if spring == 2014:
        assert draw[-1] == [['2014-05-03', 'Rennes', 'Guingamp', 'Guingamp']]
        print('15 ties checked. Five decided in extra time, two on penalties. Guingamp beat Rennes 2-0.', file=sys.stderr)
        return draw
    if spring == 2015:
        assert draw[-1] == [['2015-05-30', 'Auxerre', 'PSG', 'PSG']]
        print('15 ties checked, five shootouts. PSG beat Auxerre 1-0 on 30 May.', file=sys.stderr)
        return draw
    if spring == 2016:
        assert draw[-1] == [['2016-05-21', 'Marseille', 'PSG', 'PSG']]
        print('15 ties checked, four went to extra time. PSG beat Marseille 4-2 on 21 May.', file=sys.stderr)
        return draw
    if spring == 2017:
        assert draw[-1] == [['2017-05-27', 'Angers', 'PSG', 'PSG']]
        print('15 ties checked. PSG beat Angers 1-0 in Saint-Denis on 27 May.', file=sys.stderr)
        return draw
    if spring == 2018:
        assert draw[-1] == [['2018-05-08', 'Les Herbiers', 'PSG', 'PSG']]
        print('15 ties checked. PSG beat Les Herbiers 2-0 in Saint-Denis on 8 May.', file=sys.stderr)
        return draw
    assert draw[-1] == [['2019-04-27', 'Rennes', 'PSG', 'Rennes']]
    print('15 cup ties checked. Rennes beat PSG on penalties on 27 April.', file=sys.stderr)
    return draw


if __name__ == '__main__':
    folders = Path(sys.argv[1]), Path(sys.argv[2])
    assert sys.argv[3:] in ([], ['--2017'], ['--2016'], ['--2015'], ['--2014'], ['--2013'], ['--2012'], ['--2011'], ['--2010'], ['--2009'], ['--2008'], ['--2007'], ['--2006'])
    if len(sys.argv) == 3:
        check_playoff(*folders)
    spring = int(sys.argv[3][2:]) + 1 if len(sys.argv) == 4 else 2019
    print(json.dumps(check_cup(*folders, spring), ensure_ascii=False))
