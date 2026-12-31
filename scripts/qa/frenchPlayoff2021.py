"""Match the 2021/22 French survival rules to the seeds, dates and event logs.

Pass the source folder used by frenchSurvivalHistory.py and the two
archived LFP regulations PDFs (2021/22 first). The file list is in docs/FRENCH-SEASONS.md.
"""
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

from frenchSurvivalHistory import lines, schedule, verify_game


def check(folder, pdf, earlier):
    assert sha256(pdf.read_bytes()).hexdigest() == '9ccbadc65ab3c18bab1ca237520c2e5a12cf4006bf5e46b46fdf01cc9405e6ae'
    page = subprocess.check_output(['pdftotext', '-layout', '-f', '12', '-l', '12', str(pdf), '-'], text=True)
    article = ' '.join(page.split()).split('ARTICLE 519 TER.')[1]
    assert 'deux périodes de 15 minutes chacune' in article
    assert 'le plus grand nombre de buts à l’extérieur l’emporte' in article
    assert 'pendant la prolongation, les buts marqués à l’extérieur comptent double' in article
    assert 'Si aucun but n’est marqué pendant la prolongation, des tirs au but' in article
    print('LFP 2021/22, article 519 ter, page 117. Away goals count through extra time.')

    assert sha256(earlier.read_bytes()).hexdigest() == '5f8f9d16dbb8a5a42f4f9f21386458b81dab3b777d6375d133561a4172192e07'
    pages = subprocess.check_output(['pdftotext', '-layout', '-f', '11', '-l', '12', str(earlier), '-'], text=True)
    prior = ' '.join(pages.split()).split('ARTICLE 519 TER.')[1].split('ARTICLE 520.')[0]
    # Drop only the two printed page numbers. Both texts must agree in full.
    assert prior.replace(' 114 ', ' ').strip() == article.removesuffix(' 117').strip()
    print('LFP 2020/21, pages 114 and 115. Article 519 ter matches in full.')

    text = (folder / '2022.html').read_text('latin1')
    for i, team in enumerate(['AJ Auxerre', 'Paris FC', 'FC Sochaux-Montbéliard'], 3):
        assert re.search(rf'^ *{i}\.{re.escape(team)} +38 ', text, re.M)
    results = lines(text, 2022)
    assert [row[:4] for row in results] == [
        ('20220517', ['Paris FC', 'Sochaux'], [1, 2], []),
        ('20220520', ['Auxerre', 'Sochaux'], [0, 0], [5, 4]),
        ('20220526', ['Auxerre', 'Saint-Étienne'], [1, 1], []),
        ('20220529', ['Saint-Étienne', 'Auxerre'], [1, 1], [4, 5]),
    ]
    for match, row in zip(schedule[2022], results, strict=True):
        verify_game(folder, match, 2022, row)
        if not row[3]:
            continue
        data = json.loads((folder / f'{match}.json').read_text())
        assert int(data['header']['id']) == match
        events = data['commentary']
        ends, = [i for i, e in enumerate(events) if e['text'].startswith('Second Half Extra Time ends')]
        # The Sochaux feed lists its first conversion one event before
        # the start marker. Both are stamped at 120, after extra time.
        finish, = [i for i, e in enumerate(events) if e['text'].startswith('Penalty Shootout ends')]
        kicks = events[ends + 1:finish]
        assert len(kicks) == 11
        assert all(e['time']['value'] == 120 * 60 for e in kicks)
        assert sum(e['text'].startswith('Penalty Shootout begins') for e in kicks) == 1
        assert sum(e['text'].startswith('Goal!') for e in kicks) == sum(row[3])
        assert sum(e['text'].startswith('Penalty saved!') for e in kicks) == 1
        print(row[0], row[1], 'penalties at 120 minutes', row[3])
    print('Three seeds and four playoff games match. Auxerre promoted after a 2-2 aggregate.')


if __name__ == '__main__':
    check(*map(Path, sys.argv[1:]))
