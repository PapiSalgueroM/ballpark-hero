import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The 1178 inverses were written for the engine before played cups and
// performance voting. Keep those comparisons separate from the complete
// replay against the integrated engine before these CI repairs.
const root = fileURLToPath(new URL('../../', import.meta.url));
const releases = {
  historical: ['c176be815dc4af57dfd7185a485e28357aa0d41e', 'ed8df22d172568a61506fc9448414a5c86f58e80'],
  integrated: ['c3912a4d0861bd0fb75cf89ab6842c81aac02ba5', '9d22c5b58d544704dc995f52af9979b4b33819bf'],
  gameplay: ['8ae2ef355e8c5d0c3e2ad68dd3d94937ba3f28eb', 'b61a0a323ebb0204ae3fa42a3d015bbbb7acbf42'],
};
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

// Forward comparison. Replay the last gameplay release with its original cup
// draw, scores and shot recorder. Only the previous season's archive writer
// and the matching reader are added. Neither reads anything from HEAD.
function addArchive(dir) {
  const archiveBlob = 'e7442d75348fdc983d3ca58e6277601129b49e17';
  const lib = path.join(dir, 'src/lib');
  writeFileSync(path.join(lib, 'soccerCareerCupArchive.ts'),
    execFileSync('git', ['show', archiveBlob], { cwd: root }), { flag: 'wx' });
  function edit(name, imported, from, to) {
    const file = path.join(lib, name);
    const source = readFileSync(file, 'utf8');
    assert.equal(source.split(from).length, 2, 'One archive hook in ' + name);
    writeFileSync(file, "import { " + imported + " } from './soccerCareerCupArchive';\n" + source.replace(from, to));
  }
  const start = '  if (s.seniorDeferral !== undefined && !firstSeniorPlan(prev)?.deferred) delete s.seniorDeferral;';
  edit('soccerCareerEngine.ts', 'archiveLastCup', start, '  s.seasons = archiveLastCup(s.seasons);\n' + start);
  edit('soccerCareerCup.ts', 'expandDraw', 'const raw = r.cupRun as { copa?: CopaRoute;',
    "const raw = (r.cupRun && typeof r.cupRun === 'object' && 'roundsV1' in r.cupRun ? expandDraw(r.cupRun) : r.cupRun) as { copa?: CopaRoute;");
  return archiveBlob;
}

// Backward comparison. Switch only specific decisions in a copied candidate
// bundle. The independent integrated tree, archived probes, raw saves, draw
// vectors, and historical fixture files are never modified. Line coordinates
// below refer only to the two immutable Git trees, never to the working copy.
export function hubEarlierRules(receipts, { ceremony = false } = {}) {
  const [head, tree] = releases.integrated;
  const recording = '2e2a9d525258791f8902545340ac867ca4068843';
  assert.equal(git('rev-parse', head + '^{tree}'), tree);
  assert.equal(git('rev-parse', recording + '^{tree}'), '9202150da5e79f238e2a47f0830f8fffd484668f');
  const changes = [], pinned = new Map();
  const lines = (ref, file, first, last) => {
    const key = ref + ':' + file;
    if (!pinned.has(key)) pinned.set(key, git('show', key).split('\n'));
    return pinned.get(key).slice(first - 1, last).join('\n');
  };
  const engine = 'src/lib/soccerCareerEngine.ts';
  const change = (rule, file, from, to) => {
    assert.notEqual(from, to, rule);
    assert.equal(readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n','\n').split(from).length, 2, rule + ' binds once');
    changes.push({ file, from, to });
    receipts.push({ rule, file, recording, head });
  };
  const replace = (name, current, original, file = engine) =>
    change(name, file, lines(recording, file, ...current), lines(head, file, ...original));
  change('cup shot sheet', engine, '    recordMoments: true,', '    recordMoments: false,');
  change('Club World Cup timeline', engine, "Math.min(0.98, season.apps / 42), 'events'", 'Math.min(0.98, season.apps / 42), false');
  change('provisional summer squad', engine, lines(recording, engine, 8523, 8528), '');
  const xi = 'src/lib/soccerInternationalSquads.ts';
  replace('roster position groups', [95, 99], [95, 95], xi);
  replace('starting shirts', [143, 199], [139, 215], xi);
  change('World Cup omission priority', engine, lines(recording, engine, 9601, 9611), '');
  replace('international decisions 450 to 456', [235, 245], [68, 178], 'src/lib/soccerCareerRealismB.ts');
  replace('scoring offer 333', [288, 308], [273, 282], 'src/lib/soccerCareerCorruption.ts');
  replace('queued national and scoring choices', [10997, 10999], [9271, 9271]);
  // Before finals determined eligibility, the six percent roll itself
  // awarded a medal. The pre-final pool still exists to reserve these draws.
  change('rival medal', engine, 'r.standoutSeason = { year, club: r.club };', 'r.championsLeagues += 1;');
  for (const [name, start, end, oldStart, oldEnd] of [
    ['pre-final rival draw', 8221, 8225, 6701, 6702],
    ['pre-final rival dismissal', 11469, 11472, 9652, 9654],
  ]) change(name, engine, lines(recording, engine, start, end),
    lines(head, engine, oldStart, oldEnd).replace('SOCCER_RIVALRY_EVENTS', 'SOCCER_PRE_FINAL_RIVALRY_EVENTS'));
  change('post-final rivalry settlement', engine, '  settleRivalEurope(s, clubs, thisYear, draft);', '');
  change('resumed rivalry card', engine, '  reconcileRivalTitleCard(s);', '');
  if (ceremony) {
    // The integrated card predates the fourth-place comparison and the
    // season dates disclosure. Verify the entire old component, including
    // whitespace, before rendering any awards on the earlier side.
    const card = 'src/components/soccer-career/BallonVoteReview.tsx';
    for (const [rule, first, last] of [
      ['ballot review imports', 6, 7], ['fourth-place lookup', 39, 39], ['ballot review controls', 80, 87],
    ]) change(rule, card, lines(recording, card, first, last) + '\n', '');
    const source = readFileSync(path.join(root, card), 'utf8');
    assert.equal(applyHubRules(changes, card, source),
      execFileSync('git', ['show', head + ':' + card], { cwd: root, encoding: 'utf8' }));
  }
  return changes;
}

export function applyHubRules(changes, file, source) {
  for (const edit of changes) if (file === edit.file) {
    source = source.replaceAll('\r\n', '\n');
    assert.equal(source.split(edit.from).length, 2, 'One earlier rule in ' + file);
    source = source.replace(edit.from, () => edit.to);
  }
  return source;
}

export async function withHubRelease(label, receipts, run) {
  assert(Object.hasOwn(releases, label), 'Unknown career release');
  const [head, tree] = releases[label];
  assert.equal(git('rev-parse', head + '^{tree}'), tree);
  git('diff', '--exit-code', head, '--', 'scripts/data/careerAwardsNightFixture.json',
    'scripts/data/soccerBrandFixture835.json', 'scripts/lib/careerAwardsNightProbe.mjs',
    'scripts/lib/soccerBrandProbe835.mjs');
  // Keep the copy inside this checkout for dependency and git resolution.
  // No worktree, writes through source links, or mutable shared source dirs.
  const dir = mkdtempSync(path.join(root, '.career-replay-'));
  try {
    const archive = path.join(dir, 'sources.tar.gz');
    execFileSync('git', ['archive', '--format=tar.gz', '--output=' + archive, head,
      'src', 'package.json', 'tsconfig.json', 'tsconfig.app.json', 'scripts/lib'], { cwd: root });
    execFileSync('tar', ['-xzf', archive, '-C', dir]);
    const archiveBlob = label === 'gameplay' ? addArchive(dir) : undefined;
    const result = await run(dir);
    receipts.push({ label, head, tree, archiveBlob });
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
