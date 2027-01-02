"""Build the product roadmap from both original editions. Python 3.10+."""
import argparse
import json
import re
from pathlib import Path
from collections import Counter, defaultdict

root = Path(__file__).resolve().parents[1]
docs = root / "docs"
config = docs / "roadmap"
dec = "roadmap/december-index.txt"
aug = "MASTER-BUILD-SPEC-2026-08.md"
output = docs / "IMPLEMENTATION-ROADMAP.md"

# Linked acceptance clauses share one result. Keep both source wordings.
# Identical names across different sports don't imply the same behavior.
shared = {
    "X008.7": "D08.6",  # cancel advance
    "X018.4": "D16.3",  # explain incompatible equipped abilities
    "X105.1": "D72.1",  # Perfect Season era pool
    "X106.1": "D73.1", "X106.2": "D73.1",  # both axes of a criterion
    "X106.3": "D73.2",  # discover and search supported names
    "X038.6": "D49.2",  # stagger the rotation
    "X025.2": "D23.1",  # drag into a tactical slot
    "X030.1": "D46.5",  # expiring contracts
    "X117.8": "D84.4", "D01.4": "D84.4",  # recover last valid copy
}

def line_references(body):
    """Give repeated source ranges one shared destination in the generated Markdown."""
    source = re.compile(r'\]\(((?:' + re.escape(aug) + '|' + re.escape(dec) + r')#L\d+(?:-L\d+)?)\)')
    counts = Counter(source.findall(body))
    refs = {}
    def replace(match):
        path = match[1]
        if counts[path] == 1:
            return match[0]
        ref = refs.setdefault(path, 'r' + str(len(refs) + 1))
        return '][' + ref + ']'
    text = source.sub(replace, body)
    return text + '\n' + ''.join(f'[{ref}]: {path}\n' for path, ref in refs.items())

def evidence_entries(source):
    """Give each full report a source line even when the JSON is reformatted."""
    offset = 0
    decoder = json.JSONDecoder()
    for note in json.loads(source):
        start = source.index('{', offset)
        _, offset = decoder.raw_decode(source, start)
        yield note, source.count('\n', 0, start) + 1


def evidence_summary(detail, line):
    if len(detail) <= 540:
        return detail
    # Keep complete sentences, including decimal ratings and dotted action IDs.
    end = max((m.end() for m in re.finditer(r'[.!?](?=\s)', detail) if m.end() <= 320), default=0)
    link = f'[Full report](roadmap/evidence.json#L{line})'
    return detail[:end] + ' ' + link if end else link


def expand(spec):
    for expr in spec.split():
        if '-' not in expr:
            yield expr
            continue
        start, end = expr.split('-')
        if start.isalpha() and end.isalpha():
            for c in range(ord(start), ord(end)+1):
                yield chr(c)
            continue
        a, b = re.fullmatch(r'([A-Z]*)(\d+)', start).groups()
        first, last = int(b), int(end.removeprefix(a))
        for n in range(first, last+1):
            yield a + (str(n).zfill(len(b)) if b.startswith('0') else str(n))

def source_index(path):
    # Preserve the line numbers of the privately held master. Only the
    # product register, chapter titles and checks belong in the repository.
    lines = path.read_text().splitlines()
    keep = set()
    for n, line in enumerate(lines, 1):
        if (n > 75 and re.match(r'^## \d+\. ', line)) or line.startswith('**Check** — '):
            keep.add(n)
        match = re.match(r'^- [DX]\d+\.(\d+) · ', line)
        if match:
            keep.add(n)
            if match[1] == '1':
                keep.add(n-2)
    return ''.join(f'{n}\t{lines[n-1]}\n' for n in sorted(keep))


def december_scenarios(actions):
    # These passages are outside the chapters and numbered catalog entries.
    # Keep a single owner per source line, even when several actions apply.
    scenarios = json.loads((config / 'december-scenarios.json').read_text())
    required = set(range(1870, 2021)) | set(range(2829, 2836)) | set(range(4394, 4421))
    for case in scenarios:
        first, last = map(int, case['lines'].split('-'))
        span = set(range(first, last + 1))
        if not span or not span <= required or not case['name'].strip() or not case['check'].strip():
            raise ValueError('Invalid December scenario ' + str(case))
        required.difference_update(span)
        ids = case['related']
        if not isinstance(ids, list) or not set(ids) <= actions.keys() or len(ids) != len(set(ids)):
            raise ValueError('Unknown or duplicate December reference ' + str(case))
    if required:
        raise ValueError('Missing December scenario lines ' + str(sorted(required)))
    return scenarios


def pending_ranges(lines, start, end, assigned):
    """Group unassigned source lines. Never skip headings, examples or short labels."""
    ranges = []
    for n in range(start, end+1):
        if n in assigned or lines[n-1].strip() in ('', '---'):
            continue
        if ranges and ranges[-1][1] + 1 == n:
            ranges[-1][1] = n
        else:
            ranges.append([n, n])
    return [str(a) if a == b else f'{a}-{b}' for a,b in ranges]


def august_links(path):
    # The source table declares the fields once. Continue to read earlier
    # lists of objects so prior checkpoints and local editors still work.
    rows = json.loads(path.read_text())
    if not isinstance(rows, list):
        raise ValueError('Expected a list of August links')
    if not rows or isinstance(rows[0], dict):
        return rows
    fields = ['section', 'lines', 'related', 'check']
    if rows[0] != fields or any(not isinstance(row, list) or len(row) != len(fields) for row in rows[1:]):
        raise ValueError('Invalid August link columns')
    return [dict(zip(fields, row)) for row in rows[1:]]


def build():
    pairs = [line.split('\t', 1) for line in (docs / dec).read_text().splitlines()]
    src = {int(n):text for n, text in pairs}
    if len(src) != len(pairs) or list(src) != sorted(src):
        raise ValueError('Repeated or unordered December line number')
    indexed = {n: i for i, n in enumerate(src, 1)}

    chapters, groups, actions, checks = {}, {}, {}, {}
    for n, line in src.items():
        chapter = re.match(r'^## (\d+)\. (.+)', line)
        if chapter and n > 75:
            chapters[chapter[1]] = [n, chapter[2]]
        action = re.match(r'^- (([DX]\d+)\.(\d+)) · (.*)$', line)
        if action:
            code, group, order, title = action.groups()
            if code in actions:
                raise ValueError('Repeated action ' + code)
            if order == '1':
                groups[group] = src[n-2].strip('*').removeprefix('### ' + group + ' · ')
            actions[code] = [n, group, title]
        if line.startswith('**Check** — '):
            checks[group] = line.split(' — ', 1)[1]
    index = (docs / 'MASTER-PROGRESS.md').read_text()
    refs = re.findall(r'^- \[[ x]\] \[(\w+) · (.*?)\]\(MASTER-BUILD-SPEC-2026-08.md#L(\d+)\) · \[(.*?)\]\(SPEC-RECONCILIATION.md#L(\d+)\)', index, re.M)
    old = {k:[int(n), title, grade, int(audit)] for k,title,n,grade,audit in refs}
    if (len(chapters), len(old), len(refs), len(groups), len(actions), len(checks)) != (35,361,361,202,1447,118):
        raise ValueError('Edition has changed. Reconcile the source indexes first.')
    assert set(checks) == {g for g in groups if g.startswith('X')}
    assert len([k for k in actions if k.startswith('D')]) == 503
    assert (set(shared) | set(shared.values())) <= actions.keys() and not (set(shared) & set(shared.values()))
    aug_lines = (docs / aug).read_text().splitlines()
    for k,(n,*_) in old.items():
        if not re.match(r'^#+ (?:APPENDIX )?' + k + r'(?:\.| )', aug_lines[n-1]):
            raise ValueError('August reference moved ' + k)
    areas, owner = [], {}
    for line in (config / 'areas.txt').read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        title, ch, gs, previous = [x.strip() for x in line.split('|')]
        area = dict(title=title, chapters=list(expand(ch)), groups=list(expand(gs)), august=list(expand(previous)))
        for group in area['groups']:
            if group in owner:
                raise ValueError('Assign each group once ' + group)
            owner[group] = title
        areas.append(area)
    for field,expected in [('chapters',chapters),('august',old),('groups',groups)]:
        referenced = {k for a in areas for k in a[field]}
        missing = set(expected) ^ referenced
        if missing:
            raise ValueError(field + ' mismatch ' + str(sorted(missing)))
    # Line coverage retains paragraph and example context as well as lists.
    # An older line can inform several December actions, but it has one owner.
    points = sorted((value[0], k) for k, value in old.items())
    ends = {k: end-1 for (_, k), (end, _) in zip(points, points[1:] + [(len(aug_lines)+1, None)])}
    anchors = august_links(config / 'august-links.json')
    used = set()
    for link in anchors:
        k = link['section']
        left, *right = map(int, link['lines'].split('-'))
        last = right[0] if right else left
        if k not in old or not old[k][0] <= left <= last <= ends[k] or len(right)>1:
            raise ValueError('August cross-reference out of range ' + str(link))
        if not isinstance(link['related'], list) or not set(link['related']) <= actions.keys() or not link['check']:
            raise ValueError('Missing cross-reference or check ' + str(link))
        span = set(range(left,last+1))
        if span & used:
            raise ValueError('Keep shared criteria on one line ' + str(link))
        used.update(span)
        link['related'] = list(dict.fromkeys(shared.get(code,code) for code in link['related']))
        link['source'] = f'{aug}#L{left}' + (f'-L{last}' if left != last else '')
    # Section titles already have an index link. A section with no checks
    # still needs review even if the source only contains its title.
    anchors.sort(key=lambda x: int(x['lines'].split('-')[0]))
    by_section = defaultdict(list)
    for entry in anchors:
        by_section[entry['section']].append(entry)
    pending = {k: pending_ranges(aug_lines, n+1, ends[k], used) if k in by_section
               else [f'{n}-{ends[k]}'] for n,k in points}
    pending = {k: ranges for k,ranges in pending.items() if ranges}
    linked = sum(bool(r['related']) for r in anchors)
    scenarios = december_scenarios(actions)
    evidence = {}
    report_lines = {}
    for note, line in evidence_entries((config / 'evidence.json').read_text()):
        assert (root / note['evidence']).is_file(), note
        assert note['state'] in ['Partial', 'Local tests', 'Blocked', 'Verified live', 'Inapplicable']
        for code in note['ids']:
            key = shared.get(code, code)
            if key not in actions or key in evidence:
                raise ValueError('Unknown or duplicate result ' + code)
            evidence[key] = note
            report_lines[key] = line
    outcomes = defaultdict(list)
    for key in actions:
        outcomes[shared.get(key,key)].append(key)
    rows = []
    for code, ids in outcomes.items():
        group = actions[code][1]
        context = {owner[actions[k][1]] for k in ids}
        areas_for = [a for a in areas if a['title'] in context]
        rows.append(dict(code=code, group=group, area=owner[group],
                         refs=[dict(id=k, line=actions[k][0], group=groups[actions[k][1]], title=actions[k][2],
                                    check=checks.get(actions[k][1],'')) for k in ids],
                         august=list(dict.fromkeys([link['section'] for link in anchors if code in link['related']] +
                                                   [k for a in areas_for for k in a['august']])),
                         links=[link for link in anchors if code in link['related']],
                         **evidence.get(code, dict(state='Review', detail='', evidence=''))))
    states = ('Review', 'Partial', 'Local tests', 'Blocked', 'Verified live', 'Inapplicable')
    progress = ' · '.join(f"{sum(row['state'] == state for row in rows):,} {state.lower()}" for state in states)
    md = ['# DoUKnowBall implementation roadmap', '',
          'The [December specification index](' + dec + ') is primary. Retain every unique [August requirement](' + aug + '), including its nested lists, constraints and edge cases. The [checkpoint](../PRODUCT_STATUS.md) records the active batch and release gates. The [August index](MASTER-PROGRESS.md) preserves previous evidence.', '',
          f'{len(areas)} work areas cover 35 chapters, 1,447 numbered references and 361 August sections. The {len(rows):,} action rows group reviewed overlaps. A related August section may apply to multiple areas. Carry its distinct criteria through the relevant release tests.', '',
          'Use chapter 30 within the owner’s order. Start with reports and preservation, then Soccer Career, Club Manager, the shared UI and the remaining games. The index keeps source line numbers. The [worked examples](#december-scenarios) cover the original December brief from line 1870 through the catalog introduction, the register instructions and final coverage checks.', '',
          'The [August checks](#august-checks) retain earlier details and link reviewed source ranges to their December actions. An area link signals relevance. Only a reviewed range identifies a specific shared check.', '',
          f"Of {len(old)} August sections, {len(old) - len(pending)} have detailed checks for all source text and {len(pending)} still need comparison. Of {len(anchors)} reviewed ranges, {linked} relate to December actions and {len(anchors) - linked} retain separate checks. Source coverage does not establish that the game passes a check.", '',
          '**Implementation by action row**', '', progress, '',
          'Unchecked entries need review. Local tests cover the cited behavior in a fixture. Partial work still has known gaps. Every grouped ID and check must pass before a shared result can be marked verified live. Historical grades never establish current behavior.', '',
          'Edit roadmap/areas.txt, roadmap/evidence.json, roadmap/august-links.json and roadmap/december-scenarios.json. Review shared actions in scripts/buildRoadmap.py. Run python3 scripts/buildRoadmap.py to regenerate and add --check to validate.', '']
    seen = set()
    # Keep every action and its source link. Long shared reports belong in one place.
    reports = {}
    for a in areas:
        md.extend(['## ' + a['title'], '',
            'December ' + ' · '.join(f'[§{k}]({dec}#L{indexed[chapters[k][0]]})' for k in a['chapters']), '',
            'August ' + ' · '.join(f'[{k} · {old[k][1]}]({aug}#L{old[k][0]})' for k in a['august']), ''])
        for g in a['groups']:
            md.extend(['### ' + g + ' · ' + groups[g], ''])
            if g in checks:
                md.extend(['Check — ' + checks[g], ''])
            for row in rows:
                if row['group'] != g:
                    continue
                refs = ' / '.join(f'[{r["id"]}]({dec}#L{indexed[r["line"]]}) {r["title"]}' for r in row['refs'])
                if row['links']:
                    refs += ' · August ' + ' '.join(
                        f'[{link["section"]} L{link["lines"]}]({link["source"]})' for link in row['links'])
                seen.update(r['id'] for r in row['refs'])
                status = ''
                if row['evidence']:
                    detail = row['detail']
                    if len(row['ids']) > 1:
                        label = 'Evidence ' + row['ids'][0].replace('.', '-')
                        reports[label] = row
                        detail = '[Shared report](#' + label.lower().replace(' ', '-') + ')'
                    else:
                        detail = evidence_summary(detail, report_lines[row['code']])
                    status = ' · [' + row['state'] + '](../' + row['evidence'] + ') — ' + detail
                md.append(('- [x] ' if row['state']=='Verified live' else '- [ ] ') + refs + status)
            linked = [k + ' → ' + shared[k] for k in shared if actions[k][1] == g and actions[shared[k]][1] != g]
            if linked:
                md.extend(['', 'Shared decisions · ' + ' · '.join(linked)])
            md.append('')
    assert seen == set(actions)
    if reports:
        md.extend(['## Shared reports', ''])
        for label, report in reports.items():
            md.extend(['### ' + label, '', ' · '.join(report['ids']), '', report['detail'], ''])
    md.extend(['## December scenarios', '', 'Check the linked actions together. Each range refers to the private December specification. Suggested tuning values need playtesting. A passing individual action does not establish that a full scenario works.', ''])
    for case in scenarios:
        ids = ' · '.join(f'[{k}]({dec}#L{indexed[actions[k][0]]})' for k in case['related'])
        md.append('- [ ] **' + case['name'] + '** · L' + case['lines'] + (' · ' + ids if ids else '') + ' — ' + case['check'])
    md.append('')
    md.extend(['## August checks', '', 'Keep older criteria open until their behavior has been verified. An August requirement without a December action ID has its own check. Historical assessments are available from the August index. Each referenced range includes the original wording.', ''])
    for n, k in points:
        md.append(f'- [ ] [{k} · {old[k][1]}]({aug}#L{n}-L{ends[k]})')
        if k in pending:
            gaps = []
            for span in pending[k]:
                ref = span.replace('-', '-L')
                gaps.append(f'[L{span}]({aug}#L{ref})')
            md.append('  - [ ] Compare remaining text · ' + ' · '.join(gaps))
        for link in by_section[k]:
            targets = ' / '.join(link['related']) or 'August requirement'
            md.append('  - [ ] [L' + link['lines'] + '](' + link['source'] + ') · ' + targets + ' — ' + link['check'])
    return line_references('\n'.join(md)+'\n'), dict(areas=areas, chapters=chapters, august=old, rows=rows, links=anchors, scenarios=scenarios, pendingAugust=pending)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--export',type=Path)
    parser.add_argument('--source', type=Path, help='Compare the December index with the original private Markdown file')
    args = parser.parse_args()
    if args.source:
        original = source_index(args.source)
        if args.check:
            if original != (docs / dec).read_text():
                raise SystemExit('December index has drifted from the original')
        else:
            (docs / dec).write_text(original)
    body, data = build()
    if args.check:
        if data['pendingAugust']:
            raise SystemExit('Missing August checks in sections ' + ', '.join(data['pendingAugust']))
        if output.read_text() != body:
            raise SystemExit('Outdated roadmap')
    else:
        output.write_text(body)
    if args.export:
        args.export.write_text(json.dumps(data, ensure_ascii=False))
    print('Roadmap validated.',len(data['rows']),'action rows,',len(data['pendingAugust']),'August sections still need comparison.')
