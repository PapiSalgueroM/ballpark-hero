"""Run with python3 -B scripts/testRoadmap.py. All mutations use temporary files."""
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import buildRoadmap as roadmap


class RoadmapChecks(unittest.TestCase):
    def test_older_checks_cover_every_content_line(self):
        _, data = roadmap.build()
        self.assertEqual(data['pendingAugust'], {})
        content = (roadmap.docs / roadmap.aug).read_text().splitlines()
        headings = {values[0] for values in data['august'].values()}
        self.assertEqual(len(headings), 361)
        relevant = {i for i, line in enumerate(content, 1)
                    if i >= min(headings) and line.strip() not in ('', '---')}
        covered = set(headings)
        for link in data['links']:
            bounds = list(map(int, link['lines'].split('-')))
            covered.update(range(bounds[0], bounds[-1] + 1))
        self.assertEqual(relevant - covered, set())

    def test_loss_of_an_independent_requirement_reopens_its_section(self):
        with tempfile.TemporaryDirectory() as tmp:
            config = Path(tmp) / 'roadmap'
            shutil.copytree(roadmap.config, config)
            path = config / 'august-links.json'
            rows = json.loads(path.read_text())
            removed = next(r for r in rows if r['section'] == 'F' and r['lines'] == '7370-7374')
            self.assertFalse(removed['related'])
            rows.remove(removed)
            path.write_text(json.dumps(rows))
            with patch.object(roadmap, 'config', config):
                body, data = roadmap.build()
                self.assertEqual(data['pendingAugust'], {'F': ['7370-7374']})
                self.assertIn('Compare remaining text · [L7370-7374]', body)

    def test_complete_index_and_valid_line_links(self):
        body, data = roadmap.build()
        self.assertEqual(body, roadmap.output.read_text())
        ids = [ref['id'] for row in data['rows'] for ref in row['refs']]
        self.assertEqual(len(ids), 1447)
        self.assertEqual(len(set(ids)), len(ids))
        self.assertEqual(body.count('Compare remaining text ·'), len(data['pendingAugust']))
        for section, spans in data['pendingAugust'].items():
            self.assertIn(section, data['august'])
            self.assertTrue(spans)
            for span in spans:
                self.assertIn(f"[L{span}]({roadmap.aug}#L{span.replace('-', '-L')})", body)
        keys = {row['code'] for row in data['rows']}
        for item in data['links']:
            self.assertTrue(set(item['related']) <= keys)
        independent = [entry for entry in data['links'] if not entry['related']]
        self.assertTrue(independent)
        self.assertEqual(body.count('· August requirement — '), len(independent))
        for entry in independent:
            self.assertIn('  - [ ] [L' + entry['lines'] + '](' + entry['source'] + ') · August requirement — ' + entry['check'], body)
        self.assertEqual(len(data['scenarios']), 14)
        for case in data['scenarios']:
            self.assertIn('- [ ] **' + case['name'] + '** · L' + case['lines'], body)
            self.assertTrue(set(case['related']) <= set(ids))
        lengths = {}
        for link in re.findall(r'\]\((.*?)\)', body):
            path, _, fragment = link.partition('#')
            if not path:
                continue
            target = roadmap.docs / path
            self.assertTrue(target.is_file(), link)
            if not fragment:
                continue
            if target not in lengths:
                lengths[target] = len(target.read_text().splitlines())
            for line in re.findall(r'L(\d+)', fragment):
                self.assertTrue(0 < int(line) <= lengths[target], link)

    def test_partial_section_keeps_missing_labels_and_examples(self):
        lines = ['Section', '## Rules', 'Allow:', '- One', '', '---', '- Two', 'Example', '- Three']
        self.assertEqual(roadmap.pending_ranges(lines, 2, 9, {4, 9}), ['2-3', '7-8'])
        self.assertEqual(roadmap.pending_ranges(lines, 2, 9, {2, 3, 4, 7, 9}), ['8'])
        self.assertEqual(roadmap.pending_ranges(lines, 2, 9, {2, 3, 4, 7, 8, 9}), [])

    def test_rejects_drift_and_double_counting(self):
        with tempfile.TemporaryDirectory() as tmp:
            docs = Path(tmp)
            config = docs / 'roadmap'
            shutil.copytree(roadmap.config, config)
            for name in [roadmap.aug, 'MASTER-PROGRESS.md']:
                shutil.copy(roadmap.docs / name, docs)
            with patch.multiple(roadmap, docs=docs, config=config):
                for name, before, after in [
                    ('december-index.txt', 'D27.3 ·', 'D27.2 ·'),
                    ('december-scenarios.json', '1921-1928', '1920-1928'),
                    ('december-scenarios.json', '1921-1928', '1922-1928'),
                    ('december-scenarios.json', 'D32.1', 'D32.9'),
                    ('areas.txt', '|X116|', '|X116 X116|'),
                    ('august-links.json', '821-836', '821-890'),
                    ('evidence.json', 'src/test/clubManagerFunding.test.tsx', 'missing.test.tsx'),
                    ('evidence.json', 'X116.8', 'X999.8'),
                    ('evidence.json', 'X116.8', 'D01.4'),
                ]:
                    with self.subTest(file=name, before=before, after=after):
                        source = config / name
                        original = source.read_text()
                        self.assertIn(before, original)
                        try:
                            source.write_text(original.replace(before, after))
                            with self.assertRaises((ValueError, AssertionError)):
                                roadmap.build()
                        finally:
                            source.write_text(original)


if __name__ == '__main__':
    unittest.main()
