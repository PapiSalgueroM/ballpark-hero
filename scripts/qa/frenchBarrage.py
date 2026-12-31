"""Check the 2024 promotion ties and both 2024/25 fields. See docs/FRENCH-SEASONS.md."""
import json
import re
import sys
from pathlib import Path

from frenchTransition import audit


def main(directory):
    recorded = json.loads((Path(__file__).resolve().parents[2] / 'src/test/fixtures/frenchTransition.json').read_text())
    top, lower = [[line[0] for line in recorded['2023-' + tier]] for tier in ('1', '2')]
    assert top[15:] == ['Metz', 'Lorient', 'Clermont']
    assert lower[:5] == ['Auxerre', 'Angers', 'Saint-Étienne', 'Rodez', 'Paris FC']
    promoted = lower[2]
    names = {'Rodez Aveyron': 'Rodez'}
    for date, match, home, away, goals, status in [
        ('20240521', '702621', lower[3], lower[4], [2, 2], 'FT-Pens'),
        ('20240524', '702622', promoted, lower[3], [2, 0], 'FT'),
        ('20240530', '702711', promoted, top[15], [2, 1], 'FT'),
        ('20240602', '702712', top[15], promoted, [2, 2], 'AET'),
    ]:
        feed = json.loads((directory / (date + '-all.json')).read_text())
        event, = [row for row in feed['events'] if row['id'] == match]
        assert event['status']['type']['detail'] == status
        game, = event['competitions']
        sides = {c['homeAway']: c for c in game['competitors']}
        teams = [sides[side]['team']['displayName'] for side in ('home', 'away')]
        assert [names.get(team, team) for team in teams] == [home, away]
        assert [int(sides[side]['score']) for side in ('home', 'away')] == goals
        if status == 'FT-Pens':
            assert [int(sides[side]['shootoutScore']) for side in ('home', 'away')] == [3, 2]
        if status == 'AET':
            assert 'Saint-Étienne win 4-3 on aggregate' in game['notes'][0]['text']

    # A period number alone cannot distinguish direct penalties from 120 minutes.
    for match in ['702621', '702712']:
        summary = json.loads((directory / (match + '.json')).read_text())
        assert str(summary['header']['id']) == match
        events = summary['commentary']
        end, = [i for i, row in enumerate(events) if row['text'].startswith('Second Half ends,')]
        if match == '702621':
            assert events[end + 1]['text'].startswith('Penalty Shootout begins')
            assert events[end + 1]['time']['value'] == 90 * 60
            assert not any('Extra Time' in row['text'] for row in events)
        else:
            assert events[end]['text'].endswith('Metz 2, Saint-Etienne 1.')
            assert any(row['text'] == 'Second Half Extra Time ends, Metz 2, Saint-Etienne 2.'
                       and row['time']['value'] == 120 * 60 for row in events[end + 1:])

    upper, second = [set(audit(directory, 2024, tier)['table']) for tier in (1, 2)]
    assert len(upper | second) == 36
    assert upper == set(top[:15] + lower[:3])
    # Troyes retained the slot after Bordeaux's administrative demotion.
    assert lower[16] == 'Troyes'
    sporting = set(lower[3:16] + top[15:] + ['Red Star', 'Martigues'])
    assert second == (sporting - {'Bordeaux'}) | {'Troyes'}
    raw = (directory / '2025.html').read_text(encoding='latin1')
    games = raw.split('name="2prorel"', 1)[1].split('</pre>', 1)[0]
    assert re.findall(r'^(\w+)\s+(\d+-\d+)\s+(\w+)', games, re.M) == [
        ('Boulogne', '1-3', 'Clermont'), ('Clermont', '1-2', 'Boulogne')]
    table = raw.split('name="nat"', 1)[1].split('</pre>', 1)[0]
    rows = re.findall(r'^ *(\d+)\.(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)-(\d+)\s+(\d+)', table, re.M)
    assert len(rows) == 17
    assert [r[1] for r in rows[:3]] == ['AS Nancy Lorraine', 'Le Mans FC', 'US Boulogne-sur-mer CO']
    for i, (pos, name, *stats) in enumerate(rows, 1):
        played, w, d, lost, gf, ga, pts = map(int, stats)
        assert int(pos) == i and played == w + d + lost == 32
        assert pts == 3*w + d - int(name == 'FC de Rouen 1899')
    assert sum(int(r[6]) - int(r[7]) for r in rows) == 0
    assert sum(int(r[3]) - int(r[5]) for r in rows) == 0
    print('Four 2024 playoff matches, 612 scores for 2024/25, 17 National rows and both lower playoff legs.')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
