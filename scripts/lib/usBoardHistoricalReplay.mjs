import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { stripNflStaffRecoveryPanelHunks } from './usNflStaffRecoveryHunks.mjs';

const recording = '6d109b351feb41032e56807e681ceb81af5e70ce';
const treeId = 'e9974cb853e4a836ecb026e994c7ac122ee09053';
const fixtureHash = 'edd7319e8a070e45d31a0c97eb990d605226050be25fdc15f8b43ecb84d50b15';
const hash = file => createHash('sha256').update(fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')).digest('hex');

// Give the archived walker the same import timing as the current one.
// Only add an import and a post-capture check in the temporary archive.
// Removing those two lines must recover every byte of the pinned walker.
export function withFarewellCheck(source) {
  const anchor = '    this.record(label);\n  }\n\n  save():';
  const use = "import { revealFarewell } from './usBoardFarewell';\n";
  const after = "    if (this.steps[this.steps.length - 1].d['c.retirement']) await revealFarewell(this.saveKey);\n";
  assert.equal(source.split(anchor).length, 2, 'Exactly one capture at the end of click');
  const result = use + source.replace(anchor, anchor.replace('  }\n', after + '  }\n'));
  assert.equal(result.replace(use, '').replace(after, ''), source, 'Preserve every original walker instruction');
  return result;
}

// The fixture inside the source commit predates the actual recording.
// Supply the exact recording from this branch to the archived test instead.
export function historicalReplay(root, tmp, fixture, installed) {
  assert.equal(hash(fixture), fixtureHash, 'Original board recording changed');
  const runGit = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(runGit(['rev-parse', recording + '^{tree}']).trim(), treeId, 'Recording source missing or changed');
  const cwd = path.join(tmp, 'recorded-game');
  fs.mkdirSync(cwd);
  const archive = path.join(tmp, 'recorded-game.tar');
  runGit(['archive', '--format=tar', '--output=' + archive, recording,
    'src', 'package.json', 'tsconfig.app.json', 'tsconfig.json', 'vitest.config.ts']);
  execFileSync('tar', ['-xf', archive, '-C', cwd]);
  const walker = path.join(cwd, 'src/test/usBoardFixture.test.tsx');
  assert.equal(hash(walker), '1d6527e06e752ae3418311527a3eb5f015fdda592045b5411cf3f97301a443a1');
  const timing = 'src/test/usBoardFarewell.ts';
  fs.copyFileSync(path.join(root, timing), path.join(cwd, timing), fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(walker, withFarewellCheck(fs.readFileSync(walker, 'utf8').replaceAll('\r\n', '\n')));
  fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules')), path.join(cwd, 'node_modules'), 'junction');
  const panel = path.join(cwd, 'src/components/us-career/CoachCareerPanel.tsx');
  const restored = path.join(cwd, 'src/components/us-career/CoachCareerPanel.historical.tsx');
  fs.writeFileSync(restored, stripNflStaffRecoveryPanelHunks(fs.readFileSync(panel, 'utf8')), { flag: 'wx' });
  // The historical run has its own board and walker. No current board,
  // fault, or inherited alias may change what the historical test imports.
  const aliases = Object.fromEntries(['react/jsx-dev-runtime', 'react/jsx-runtime', 'react', 'lucide-react', 'sonner']
    .map(id => [id, installed[id]]));
  aliases['@/components/us-career/CoachCareerPanel'] = restored;
  return { cwd, aliases };
}

// Only observations are stored separately. All 76 starting saves, including
// legacy and broken saves, must come from the unchanged historical fixture.
export function reviewedReplay(original, observations, output) {
  assert.equal(hash(original), fixtureHash);
  const history = JSON.parse(fs.readFileSync(original, 'utf8'));
  assert.equal(hash(observations), '9cdfd26b83f68c70306fb141791ac97f73c69ded2a61ed0043d8fbc0429fa080');
  const next = JSON.parse(fs.readFileSync(observations, 'utf8'));
  assert.equal(next.header.sourceFixture, fixtureHash);
  assert.deepEqual(Object.keys(next.sports), Object.keys(history.sports));
  for (const [slug, sport] of Object.entries(next.sports)) {
    const previous = history.sports[slug];
    assert(!Object.hasOwn(sport, 'saves'), 'Current data cannot replace old saves');
    assert.deepEqual(Object.keys(sport.screens), Object.keys(previous.screens));
    assert.equal(Object.keys(previous.saves).length, 19);
    sport.saves = previous.saves;
  }
  fs.writeFileSync(output, JSON.stringify(next), { flag: 'wx' });
  return output;
}
