"""Cross-check the 15 Coupe de France 2020/21 ties from the last 16.

Arguments: France 2020/21 (RSSSF), 2020–21 Coupe de France and 2021
Coupe de France final (English Wikipedia), then the score-free league
JSON produced by french2020.py. Read offline copies only.
"""
import html
import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

# Full names and divisions in the second source. RSSSF prints the
# Châteaubriant name with a trailing d. Keep its spelling in the key.
clubs = {
    'Paris-Saint-Germain': ('PSG', 'Paris Saint-Germain', 1),
    'Lille': ('Lille', 'Lille', 1),
    'Monaco': ('Monaco', 'Monaco', 1),
    'Metz': ('Metz', 'Metz', 1),
    'Sedan': ('Sedan', 'CS Sedan Ardennes', 4),
    'Angers': ('Angers', 'Angers', 1),
    'Olympique Saumur': ('Saumur', 'Olympique Saumur FC', 5),
    'Toulouse': ('Toulouse', 'Toulouse', 2),
    'Voltigeurs Châteaubriand': ('Châteaubriant', 'Voltigeurs de Châteaubriant', 4),
    'Montpellier': ('Montpellier', 'Montpellier', 1),
    'Canet Roussillon': ('Canet Roussillon', 'Canet Roussillon FC', 4),
    'Boulogne': ('Boulogne', 'US Boulogne', 3),
    'Rumilly Vallières': ('Rumilly Vallières', 'GFA Rumilly-Vallières', 4),
    'Le Puy': ('Le Puy', 'Le Puy Foot 43 Auvergne', 4),
    'Red Star': ('Red Star', 'Red Star', 3),
    'Lyon': ('Lyon', 'Lyon', 1),
}


def content(path):
    return ' '.join(html.unescape(re.sub(r'<[^>]*>', '', path.read_text())).split())


def audit(rss, season, final, league):
    text = rss.read_text(encoding='latin1').split('name="coupefrance"')[1].split('1/8 Finals')[1].split('</pre>')[0]
    source, rules = content(season), content(final)
    assert 'Other than the final, there was no extra time' in source
    assert 'penalty shoot-out after ninety minutes' in source
    assert '30 minutes of extra time if necessary' in rules and 'Stade de France' in rules and 'Saint-Denis' in rules
    games = json.loads(league.read_text())
    assert len(games) == 380
    top = {h for _, _, h, _ in games}
    assert all((club in top) == (level == 1) for club, _, level in clubs.values())
    rounds = [[]]
    month_names = {3: 'March', 4: 'April', 5: 'May'}
    for line in text.splitlines():
        if line.startswith(('Quarterfinals', 'Semifinals', 'Final ')):
            rounds.append([])
        when = re.search(r'\[(Mar|Apr|May) (\d+)\]', line)
        if when:
            stamp = date(2021, ['Mar', 'Apr', 'May'].index(when[1]) + 3, int(when[2]))
            day = f'{stamp.day} {month_names[stamp.month]} 2021'
        row = re.fullmatch(r'(.+?)\s+(\d+)-(\d+)\s+(.+?)(?:\s+\[(\d+)-(\d+) pen\])?', line.strip())
        if not row:
            continue
        a, x, y, b, p, q = row.groups()
        home, h, h_level = clubs[a]
        away, v, v_level = clubs[b]
        if len(rounds) == 4:
            assert f'{day} ({stamp})21:15 CEST {h}{x}–{y}{v}' in source
        else:
            title = f'{h} ({h_level}) v {v} ({v_level}) {day} '
            score = f'{x}–{y}' + (f' ({p}–{q} p)' if p else '')
            assert title in source, title
            assert source.split(title, 1)[1].replace(' ', '').startswith(
                f'{h} ({h_level}) {score} {v} ({v_level})'.replace(' ', '')), title
            assert v_level - h_level < 2
        assert (x == y) == (p is not None)
        assert (p or x) != (q or y)
        winner = home if int(p or x) > int(q or y) else away
        assert not any(day == stamp.isoformat() for day, *_ in games), stamp
        rounds[-1].append([stamp.isoformat(), home, away, winner])
    assert list(map(len, rounds)) == [8, 4, 2, 1]
    entrants = Counter(name for name, _, _ in clubs.values())
    for ties in rounds:
        assert Counter(name for _, h, a, _ in ties for name in [h, a]) == entrants
        entrants = Counter(w for _, _, _, w in ties)
    assert entrants == Counter(['PSG'])
    for current, following in zip(rounds, rounds[1:]):
        assert max(t[0] for t in current) < min(t[0] for t in following)
    print('15 ties, 16 clubs, 7 from Ligue 1, 9 outside it, 0 league date conflicts.', file=sys.stderr)
    return rounds


if __name__ == '__main__':
    print(json.dumps(audit(*map(Path, sys.argv[1:])), ensure_ascii=False))
