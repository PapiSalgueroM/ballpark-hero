"""Run with python3 -B scripts/testRoadmap.py. All mutations use temporary files."""
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import buildRoadmap as roadmap
import sportStatus


class RoadmapChecks(unittest.TestCase):
    def test_shared_actions_need_evidence_in_every_applicable_sport(self):
        def row(code, status):
            return {'code': code, 'refs': [{'id': code}], 'state': status}

        rows = [row('D47.5', 'Partial'), row('D48.5', 'Review'), row('D40.5', 'Verified live'),
                row('X116.1', 'Verified live'), row('X054.1', 'Local tests')]
        verified = {(sport, 'X116.1'): ['proof'] * 11 for sport in sportStatus.GROUPS}
        verified['Soccer', 'D40.5'] = ['proof'] * 11
        with patch.object(sportStatus, 'VERIFIED', verified):
            self.assertEqual(sportStatus.shared_counts(rows), {'Partial': 2, 'Review': 1, 'Verified': 1})
            del verified['Soccer', 'X116.1']
            self.assertEqual(sportStatus.shared_counts(rows), {'Partial': 3, 'Review': 1})
            self.assertIn('Three priority sports | 4 | 0 (0.0%) | 3 (75.0%)', sportStatus.scope_summary(rows))
            verified['Soccer', 'D40.5'] = ['proof'] * 10
            with self.assertRaises(ValueError):
                sportStatus.shared_counts(rows)

    def inline_links(self, body):
        refs = dict(re.findall(r'^\[(r\d+)\]: (.+)$', body, re.M))
        self.assertEqual(set(refs), set(re.findall(r'\]\[(r\d+)\]', body)))
        return re.sub(r'\]\[(r\d+)\]', lambda m: '](' + refs[m[1]] + ')', body)

    def test_long_individual_reports_keep_the_full_export_and_link_to_the_source(self):
        body, data = roadmap.build()
        source = (roadmap.config / 'evidence.json').read_text()
        notes = {n['ids'][0]: n for n in json.loads(source) if len(n['ids']) == 1}
        lines = self.inline_links(body).splitlines()
        links = 0
        for row in data['rows']:
            if not row['evidence'] or len(row['ids']) != 1:
                continue
            note = notes[row['ids'][0]]
            self.assertEqual(note['detail'], row['detail'])
            if len(note['detail']) <= 540:
                self.assertIn(note['detail'], body)
                continue
            label = '[' + row['code'] + ']('
            line, = [r for r in lines if r.startswith(('- [ ] ' + label, '- [x] ' + label))]
            self.assertIn('](../' + note['evidence'] + ')', line)
            number = int(re.search(r'evidence\.json#L(\d+)\)$', line)[1])
            linked = '\n'.join(source.splitlines()[number - 1:]).lstrip()
            self.assertEqual(json.JSONDecoder().raw_decode(linked)[0], note)
            links += 1
        self.assertGreater(links, 0)
        self.assertEqual(links, body.count('[Full report](roadmap/evidence.json#L'))

    def test_every_shared_report_links_to_the_full_evidence(self):
        body, data = roadmap.build()
        rows = self.inline_links(body).split('## Shared reports')[0].splitlines()
        for item in data['rows']:
            if not item['evidence'] or len(item['ids']) < 2:
                continue
            code = item['ids'][0].replace('.', '-')
            target = '### Evidence ' + code + '\n\n' + ' · '.join(item['ids']) + '\n\n'
            self.assertEqual(body.count(target + item['detail'] + '\n'), 1)
            first = '[' + item['refs'][0]['id'] + ']('
            row, = [line for line in rows if line.startswith(('- [ ] ' + first, '- [x] ' + first))]
            self.assertIn('](../' + item['evidence'] + ')', row)
            self.assertTrue(row.endswith('[Shared report](#evidence-' + code.lower() + ')'))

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
            rows = roadmap.august_links(path)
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
        body = self.inline_links(body)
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
