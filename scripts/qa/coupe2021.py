"""Verify 2021/22 through 2025/26 knockout dates and rules from the last 16 onwards.

Read the local season archive, Wikipedia draw and final, checked league dates
and ESPN event directory in the order listed in docs/FRENCH-SEASONS.md.
"""
from collections import Counter
from datetime import date
import json
from pathlib import Path
import re
import sys

from coupe2020 import content

events2022 = {'Reims': 626957, 'Marseille': 626959, 'PSG': 626960, 'Bergerac': 630457, 'Nantes': 631607}
names = {'Paris-Saint-Germain': 'PSG', 'Saint-Etienne': 'Saint-Étienne',
         'Bourgoin Jallieu': 'Bourgoin-Jallieu', 'Bergerac Périgord': 'Bergerac', 'Versailles 78': 'Versailles'}
draw_names = {'PSG': 'Paris Saint-Germain', 'Vierzon': 'Vierzon FC', 'Bergerac': 'Bergerac Périgord FC', 'Versailles': 'FC Versailles 78',
              'Le Puy': 'Le Puy Foot 43 Auvergne', 'Saint-Priest': 'AS Saint-Priest', 'Rouen': 'FC Rouen'}
espn_names = {**draw_names, 'Bourgoin-Jallieu': 'FC Bourgoin-Jallieu', 'Rouen': 'Rouen', 'Reims': 'Stade de Reims', 'Versailles': 'Versailles 78', 'Monaco': 'AS Monaco'}
lower2022 = {'Versailles': 4, 'Bergerac': 4, 'Nancy': 2, 'Amiens': 2, 'Bastia': 2, 'Toulouse': 2}


def audit(rss, cup, final, league, directory, *, year=2022):
    assert year in (2022, 2023, 2024, 2025, 2026)
    events = events2022 if year == 2022 else {
        'Angers': 663866, 'Lyon': 663867, 'Paris FC': 663864, 'Lorient': 663861, 'Marseille': 665661,
    }
    lower = lower2022 if year == 2022 else {'Vierzon': 4, 'Grenoble': 2, 'Rodez': 2, 'Paris FC': 2, 'Annecy': 2}
    if year == 2024:
        events = {('Rouen', 'Monaco'): 697140, ('Lyon', 'Strasbourg'): 699049, ('Rouen', 'Valenciennes'): 699048}
        lower = {'Sochaux': 3, 'Saint-Priest': 5, 'Valenciennes': 2, 'Le Puy': 4, 'Laval': 2, 'Rouen': 3}
    if year == 2025:
        events = {'Lille': 730522, 'Bourgoin-Jallieu': 730523, 'Angers': 732292}
        lower = {'Le Mans': 3, 'Troyes': 2, 'Dunkerque': 2, 'Guingamp': 2, 'Cannes': 4,
                 'Dives-Cabourg': 5, 'Stade Briochin': 4, 'Bourgoin-Jallieu': 5}
    if year == 2026:
        events = {'Lorient': 401859838, 'Marseille': 401859840, 'Lyon': 401859839}
        lower = {'Reims': 2, 'Le Mans': 2, 'Montpellier': 2, 'Laval': 2, 'Amiens': 2, 'Troyes': 2}
    text = rss.read_text(encoding='latin1').split('name="coupefrance"')[1].split('1/8 Finals')[1].split('</pre>')[0]
    source, rules = content(cup), content(final)
    venue = "Stade Pierre-Mauroy, Villeneuve-d'Ascq" if year == 2024 else 'Stade de France, Saint-Denis'
    assert '30 minutes of extra time if necessary' in rules and venue in rules
    if year == 2022:
        assert source.count('Tie reversed due to FC Versailles 78 not being able to provide a suitable stadium.') == 2
    games = json.loads(league.read_text())
    top = {home for _, _, home, _ in games}
    assert (len(games), len(top)) == ((306, 18) if year >= 2024 else (380, 20))
    months = {'Jan': 'January', 'Feb': 'February', 'Mar': 'March', 'Apr': 'April', 'May': 'May'}
    observed = set()
    rounds = [[]]
    for line in text.splitlines():
        if line.startswith(('Quarterfinals', 'Semifinals', 'Final ')):
            rounds.append([])
        when = re.search(r'\[(Jan|Feb|Mar|Apr|May) (\d+)\]', line)
        if when:
            stamp = date(year, {'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5}[when[1]], int(when[2]))
            day = f'{stamp.day} {months[when[1]]} {year}'
        match = re.fullmatch(r'(.+?)\s+(\d+)-(\d+)\s+(.+?)(?:\s+\[aet, (\d+)-(\d+) pen\])?', line.strip())
        if not match:
            continue
        a, x, y, b, p, q = match.groups()
        home, away = names.get(a, a), names.get(b, b)
        if len(rounds) == 4:
            title = f'{day} ({stamp})21:00 CEST {draw_names.get(home, home)}{x}–{y}{draw_names.get(away, away)}'
            assert title in source and title in rules
        else:
            h, v = [f'{draw_names.get(n, n)} ({lower.get(n, 1)})' for n in (home, away)]
            title = f'{h} v {v} {day} '
            score = f'{x}–{y}' + (f' ({p}–{q} p)' if p else '')
            assert title in source and source.split(title, 1)[1].replace(' ', '').startswith(
                f'{h} {score} {v}'.replace(' ', '')), title
            if lower.get(away, 1) - lower.get(home, 1) >= 2:
                assert away == 'Versailles' and home in ('Toulouse', 'Nice')
                assert f'{home}[a]' in source.split(title, 1)[1][:85]
        assert (x == y) == (p is not None)
        if p:
            key = (home, away) if year == 2024 else home
            assert key not in observed and p != q
            observed.add(key)
            report = json.loads((directory / f'event-{events[key]}.json').read_text())
            game = report['header']['competitions'][0]
            assert game['date'][:10] == stamp.isoformat()
            assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in game['competitors']} == {
                'home': (espn_names.get(home, home), x), 'away': (espn_names.get(away, away), y),
            }
            log = report['commentary']
            begins = [item for item in log if item['text'].startswith('Penalty Shootout begins')]
            assert len(begins) == 1 and begins[0]['time']['displayValue'] == "90'"
            assert not any('Extra Time' in item['text'] for item in log)
            end = next(item['text'] for item in log if item['text'].startswith('Penalty Shootout ends'))
            assert f'{x}({p}),' in end and end.endswith(f'{y}({q}).')
        assert not any(d == stamp.isoformat() and {h, v}.intersection((home, away)) for d, _, h, v in games)
        winner = home if int(p or x) > int(q or y) else away
        rounds[-1].append([stamp.isoformat(), home, away, winner])
    assert observed == events.keys()
    assert list(map(len, rounds)) == [8, 4, 2, 1]
    entrants = Counter(n for _, h, a, _ in rounds[0] for n in (h, a))
    assert len(entrants) == 16 and set(entrants) - top == lower.keys()
    for ties in rounds:
        assert Counter(n for _, h, a, _ in ties for n in (h, a)) == entrants
        entrants = Counter(w for _, _, _, w in ties)
    if year == 2022:
        assert entrants == Counter(['Nantes'])
        assert [g[2:] for g in games if g[0] == '2022-05-07'] == [['Brest', 'Strasbourg']]
        assert sorted(g[2] for g in games if g[0] == '2022-05-11') == ['Nantes', 'Nice']
        print('15 ties, 16 clubs, 5 shootouts at 90 minutes, 2 venue reversals, no club date conflicts.', file=sys.stderr)
    elif year == 2026:
        assert entrants == Counter(['Lens'])
        assert rounds[-1] == [['2026-05-22', 'Lens', 'Nice', 'Lens']]
        assert 'Penalty shoot-out if scores still level' in rules
        report = json.loads((directory / 'event-401863529.json').read_text())
        game = report['header']['competitions'][0]
        assert game['date'] == '2026-05-22T19:00Z'
        assert report['gameInfo']['venue']['fullName'] == 'Stade de France'
        assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in game['competitors']} == {
            'home': ('Lens', '3'), 'away': ('Nice', '1')}
        assert [g[2:] for g in games if g[0] == '2026-04-22'] == [['PSG', 'Nantes']]
        print('15 ties, 16 clubs, 3 shootouts at 90 minutes. Lens vs Nice on 22 May. No club date conflicts.', file=sys.stderr)
    elif year == 2025:
        assert entrants == Counter(['PSG'])
        assert rounds[-1] == [['2025-05-24', 'PSG', 'Reims', 'PSG']]
        assert 'Penalty shoot-out if scores still level' in rules
        # The Reims cup final sits between the promotion playoff legs.
        # Check both matches separately, including the return after extra time.
        for event, day, h, a, x, y, ground, status in [
            (735804, '21', 'Metz', 'Stade de Reims', '1', '1', 'Stade Saint-Symphorien', 'FT'),
            (735147, '24', 'Paris Saint-Germain', 'Stade de Reims', '3', '0', 'Stade de France', 'FT'),
            (735805, '29', 'Stade de Reims', 'Metz', '1', '3', 'Stade Auguste-Delaune II', 'AET'),
        ]:
            report = json.loads((directory / f'event-{event}.json').read_text())
            game = report['header']['competitions'][0]
            assert game['date'][:10] == '2025-05-' + day
            assert game['status']['type']['shortDetail'] == status
            assert report['gameInfo']['venue']['fullName'] == ground
            assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in game['competitors']} == {
                'home': (h, x), 'away': (a, y)}
        print('15 ties, 16 clubs, 3 shootouts at 90 minutes. Reims played on 21, 24 and 29 May. No club date conflicts.', file=sys.stderr)
    elif year == 2024:
        assert entrants == Counter(['PSG'])
        assert rounds[-1] == [['2024-05-25', 'Lyon', 'PSG', 'PSG']]
        assert rounds[1][-1] == ['2024-03-13', 'PSG', 'Nice', 'PSG']
        report = json.loads((directory / 'event-701603.json').read_text())
        game = report['header']['competitions'][0]
        assert game['date'] == '2024-05-25T19:00Z'
        assert 'Stade Pierre-Mauroy' in report['gameInfo']['venue']['fullName']
        assert {c['homeAway']: (c['team']['displayName'], c['score']) for c in game['competitors']} == {
            'home': ('Lyon', '1'), 'away': ('Paris Saint-Germain', '2')}
        assert 'Penalty shoot-out if scores still level' in rules
        print('15 ties, 16 clubs, 3 shootouts at 90 minutes, 25 May final at Stade Pierre-Mauroy, no club date conflicts.', file=sys.stderr)
    else:
        assert entrants == Counter(['Toulouse'])
        assert rounds[-1] == [['2023-04-29', 'Nantes', 'Toulouse', 'Toulouse']]
        assert [g[2:] for g in games if g[0] == '2023-04-29'] == [['Lille', 'AC Ajaccio']]
        assert [g for g in games if g[0] in ('2023-05-02', '2023-05-03')] == [
            ['2023-05-02', 33, 'Toulouse', 'Lens'], ['2023-05-03', 33, 'Brest', 'Nantes']]
        print('15 ties, 16 clubs, 5 shootouts at 90 minutes, final on 29 April, no club date conflicts.', file=sys.stderr)
    return rounds


if __name__ == '__main__':
    args = sys.argv[1:]
    year = {'--2022': 2023, '--2023': 2024, '--2024': 2025, '--2025': 2026}.get(args[-1], 2022)
    print(json.dumps(audit(*map(Path, args[:-1] if year != 2022 else args), year=year), ensure_ascii=False))
