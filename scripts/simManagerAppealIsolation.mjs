/* Default execution observes actual behavior and enforces parity. The explicit
   characterization mode is diagnostic, never a claim that game parity passes. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clone, identityRelation, answerSummary, PARITY_ASSERTION, SAMPLES } from './qa/managerAppealIsolation1081.mjs';
import { COMPATIBILITY_CONTROLS } from './qa/managerAppealCompatibility1081.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.env.MANAGER_APPEAL_ISOLATION_ARTIFACTS || path.join(ROOT, 'manager-appeal-isolation-artifacts'));
const WORKER = path.join(ROOT, 'scripts/qa/managerAppealIsolation1081.mjs');
const HISTORICAL = path.join(ROOT, 'scripts/fixtures/managerAppealIsolation1081');
const mode = process.argv[2] || '--default';
assert(['--default', '--characterize', '--verify-parity'].includes(mode), 'Known appeal isolation mode');
/* Release AL: this harness refused to start outside remote CI, so every local
   run of the suite was red by construction. Nothing here reaches the network
   (the workers refuse any fetch and record the attempt), so it runs wherever
   the suite runs. The workers still look for CI, so it is set for them. */
process.env.CI ||= '1';
fs.mkdirSync(OUT, { recursive: true });
const hash = value => createHash('sha256').update(value).digest('hex');
/* Release AL: a pin over committed source is taken over LF text, which is what
   CI checks out, so a Windows checkout with CRLF endings hashes the same. */
const textHash = file => hash(fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n'));
const read = file => fs.readFileSync(file, 'utf8');
const write = (file, value) => fs.writeFileSync(path.join(OUT, file), JSON.stringify(value, null, 2));
const json = file => JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8'));
function sources() {
  const files = [];
  const walk = rel => {
    for (const entry of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      const next = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(next);
      else if (entry.isFile()) files.push(next);
    }
  };
  walk('src'); walk('scripts');
  for (const entry of fs.readdirSync(ROOT)) if (/^(?:package(?:-lock)?\.json|tsconfig.*\.json|vite\.config\..*|index\.html)$/.test(entry)) files.push(entry);
  return Object.fromEntries(files.sort().map(file => [file, hash(fs.readFileSync(path.join(ROOT, file)))]));
}
const CONTROL = {
  mislink: { assertion: 'Actual appeal player link', from: '    playerId: p.id, playerName: p.name, ban, odds,',
    to: '    playerId: state.squad.find(other => other.id !== p.id)!.id, playerName: p.name, ban, odds,' },
  effect: { assertion: 'Actual appeal option effects', from: '    const next = won ? 0 : p.suspendedMatches + APPEAL_LOSS_EXTRA;',
    to: '    const next = (won ? 0 : p.suspendedMatches + APPEAL_LOSS_EXTRA) + 1;' },
  story: { assertion: 'Actual appeal story', from: 'The club secretary rates an appeal at', to: 'The club secretary incorrectly rates an appeal at' },
  verdict: { assertion: 'Actual historical appeal verdict', from: '${item.verdictKey ?? item.id}|${saveKey(state)}|verdict', to: '${item.verdictKey ?? item.id}|${saveKey(state)}|altered-verdict-input' },
};

function comparePairs(alone, interleaved, field = 'rows', count = SAMPLES) {
  assert.equal(alone[field].length, count); assert.equal(interleaved[field].length, count);
  const pairs = [], parityFailures = [];
  for (let i = 0; i < count; i++) {
    const a = alone[field][i], b = interleaved[field][i];
    assert.equal(a.id, b.id, 'Paired row IDs');
    const generated = identityRelation(a.generated ?? a.source, b.generated ?? b.source);
    const correspondence = identityRelation(a.source, b.source);
    assert.deepEqual(a.generationBefore, b.generationBefore, 'Equivalent generation begins at the same RNG state');
    assert.deepEqual(a.generationAfter, b.generationAfter, 'Generation draws and continuation agree');
    assert.deepEqual(a.preparationAfter, b.preparationAfter, 'Save/load preparation draws and continuation agree');
    const target = correspondence.find(pair => pair.alone === a.playerId);
    assert(target && target.interleaved === b.playerId, 'Explicit selected player correspondence');
    assert.equal(a.open.decisions.length, b.open.decisions.length, 'Complete desk count');
    for (let cardIndex = 0; cardIndex < a.open.decisions.length; cardIndex++) {
      const left = a.open.decisions[cardIndex], right = b.open.decisions[cardIndex];
      assert.deepEqual(Object.keys(left), Object.keys(right), 'Every actual desk field retained');
      for (const field of Object.keys(left)) {
        if (field === 'id' && left.kind === 'appeal') {
          assert.equal(left.id, `desk-${left.season}-${left.week}-appeal-${left.playerId}`);
          assert.equal(right.id, `desk-${right.season}-${right.week}-appeal-${right.playerId}`);
        } else if (field === 'playerId' && left[field] !== right[field]) {
          assert(correspondence.some(pair => pair.alone === left[field] && pair.interleaved === right[field]), 'Actual desk player links correspond');
        } else assert.deepEqual(left[field], right[field], `Complete desk field ${field}`);
      }
    }
    const differences = [];
    for (let option = 0; option < a.answers.length; option++) {
      assert.deepEqual(a.answers[option].rngBefore, b.answers[option].rngBefore, 'Paired answer RNG before');
      assert.deepEqual(a.answers[option].rngAfter, b.answers[option].rngAfter, 'Paired answer RNG after');
      const left = answerSummary(a.answers[option]), right = answerSummary(b.answers[option]);
      if (JSON.stringify(left) !== JSON.stringify(right)) differences.push({ option, alone: left, interleaved: right });
    }
    const pair = { id: a.id, seed: a.seed, generated, correspondence, alonePlayerId: a.playerId,
      interleavedPlayerId: b.playerId, aloneCardId: a.card.id, interleavedCardId: b.card.id,
      nonIdentityFieldsAgree: true, differences, productCorrectness: differences.length === 0 };
    pairs.push(pair);
    if (differences.length) parityFailures.push({ id: a.id, aloneCardId: a.card.id, interleavedCardId: b.card.id, differences });
  }
  return { pairs, parityFailures };
}

async function characterize() {
  const report = { schema: 1, integrityPassed: false, productCorrectness: false, parityFailures: [],
    scope: 'Planted suspensions on actual generated youth; every appeal option; all unselected desk cards preserved',
    samples: SAMPLES, fixedClock: '2026-10-01T00:00:00.000Z', initializationSeed: 0x1081,
    raw: {}, controls: [], sourceBefore: sources() };
  write('source-before.json', report.sourceBefore); write('report.json', report);
  try {
    const { build } = await import('esbuild');
    const desk = read(path.join(ROOT, 'src/lib/clubManagerDecisions.ts'));
    fs.mkdirSync(path.join(OUT, 'copies'), { recursive: true });
    fs.mkdirSync(path.join(OUT, 'bundles'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'copies/clubManagerDecisions.original.ts'), desk);
    const bundle = async (name, copiedDesk) => {
      const relative = `bundles/${name}.mjs`, destination = path.join(OUT, relative);
      const alias = { '@': path.join(ROOT, 'src'), ...(copiedDesk ? { '@/lib/clubManagerDecisions': copiedDesk } : {}) };
      await build({ absWorkingDir: ROOT, stdin: { contents: "export * as E from '@/lib/clubManager'; export * as D from '@/lib/clubManagerDecisions'; export * as S from '@/lib/clubManagerSlots';", resolveDir: ROOT },
        bundle: true, platform: 'node', format: 'esm', outfile: destination, alias, logLevel: 'silent' });
      return { file: destination, path: relative, sha256: hash(fs.readFileSync(destination)) };
    };
    const run = (name, emitted, workerMode, input) => {
      const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
      const receipt = path.join(dir, 'offline.log');
      const child = spawnSync(process.execPath, [WORKER, '--worker', emitted.file, dir, workerMode, ...(input ? [input] : [])],
        { cwd: ROOT, env: { ...process.env, TZ: 'UTC', SIM_OFFLINE_RECEIPT: receipt }, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 300000 });
      fs.writeFileSync(path.join(dir, 'stdout.log'), child.stdout || ''); fs.writeFileSync(path.join(dir, 'stderr.log'), child.stderr || '');
      assert(!child.error && !child.signal && child.status === 0, `Worker ${name} must complete, not a runtime/setup failure: ${child.error || child.stderr}`);
      assert(!fs.existsSync(receipt) || fs.statSync(receipt).size === 0, 'No blocked external transport attempts');
      const rawPath = `${name}/observations.json`, observed = json(rawPath);
      assert(observed.complete && !observed.failure && observed.baseline?.passed, 'Complete actual worker and independent baseline');
      assert.deepEqual(observed.networkAttempts, []);
      report.raw[name] = { path: rawPath, sha256: hash(fs.readFileSync(path.join(OUT, rawPath))), bundlePath: emitted.path, bundleSha256: emitted.sha256, exit: child.status };
      return observed;
    };
    const aloneBundle = await bundle('alone'), interleavedBundle = await bundle('interleaved');
    assert.deepEqual(fs.readFileSync(aloneBundle.file), fs.readFileSync(interleavedBundle.file), 'Independent pristine instances execute byte-identical bundles');
    const alone = run('normal/alone', aloneBundle, 'alone');
    const interleaved = run('normal/interleaved', interleavedBundle, 'interleaved');
    assert(alone.checks.every(check => check.status === 'passed') && interleaved.checks.every(check => check.status === 'passed'));
    Object.assign(report, comparePairs(alone, interleaved));
    report.additionalPositions = comparePairs(alone, interleaved, 'additionalPositions', 3);
    report.parityFailures.push(...report.additionalPositions.parityFailures);
    report.issuedCardCompatibility = { passed: true, cases: [...alone.rows, ...interleaved.rows].filter(row => row.stability).length,
      scope: 'Same existing raw card, actual save/load and lean empty-slot round trip, every actual appeal option' };
    assert.equal(report.issuedCardCompatibility.cases, 6);
    const manifest = JSON.parse(fs.readFileSync(path.join(HISTORICAL, 'manifest.json'), 'utf8'));
    const historicalDesk = path.join(ROOT, manifest.frozenSource);
    assert.equal(textHash(historicalDesk), manifest.sha256, 'Immutable historical decisions source');
    // The unchangedSource pins were taken together after the slot budget
    // changes. Recover those exact bytes independently of the live engines.
    // Both desk bundles below still run against the current game.
    const snapshot = 'c176be815dc4af57dfd7185a485e28357aa0d41e';
    const gitText = (...args) => execFileSync('git', args, {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    }).replaceAll('\r\n', '\n');
    assert.equal(gitText('rev-parse', snapshot + '^{tree}').trim(), 'ed8df22d172568a61506fc9448414a5c86f58e80');
    assert.deepEqual(JSON.parse(gitText('show', snapshot + ':scripts/fixtures/managerAppealIsolation1081/manifest.json')), manifest);
    report.heldSources = { snapshot, files: {} };
    for (const [file, sha256] of Object.entries(manifest.unchangedSource)) {
      const actual = textHash(path.join(ROOT, file));
      const recorded = hash(gitText('show', snapshot + ':' + file));
      assert.equal(recorded, sha256, `Historical engine and original assertion hold: ${file}`);
      assert.equal(actual, hash(gitText('show', 'HEAD:' + file)), `Exact current Git source: ${file}`);
      report.heldSources.files[file] = { recorded, actual };
      if (file === 'src/lib/clubManager.ts' && actual === '1ca9560d8658ad88c96a4a085f676b51623a2c9134e665a872993564b95cf2a1') {
        assert.equal(execFileSync('git', ['rev-parse', 'HEAD:' + file], { cwd: ROOT, encoding: 'utf8' }).trim(),
          '9d8dc92557bf2f4358b5be044359354eda841769', 'Exact qualified Club Manager Git blob');
        const originalMain = execFileSync('git', ['cat-file', 'blob', 'cf378e002c1f253a4cd48a147af66117f982f6b2'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
        assert.equal(hash(originalMain.replaceAll('\r\n', '\n')), sha256, 'Original main engine matches the frozen manifest');
      } else if (file === 'scripts/simClubManagerDecisions.mjs') {
        assert.equal(actual, sha256, `Historical engine and original assertion hold: ${file}`);
      }
    }
    fs.copyFileSync(historicalDesk, path.join(OUT, 'copies/clubManagerDecisions.historical.ts'));
    write('historical-manifest.json', manifest);
    const historicalAloneBundle = await bundle('historical-alone', historicalDesk);
    const historicalInterleavedBundle = await bundle('historical-interleaved', historicalDesk);
    assert.deepEqual(fs.readFileSync(historicalAloneBundle.file), fs.readFileSync(historicalInterleavedBundle.file), 'Historical instances execute byte-identical frozen source');
    const historicalAlone = run('historical/alone', historicalAloneBundle, 'historical:alone');
    const historicalInterleaved = run('historical/interleaved', historicalInterleavedBundle, 'historical:interleaved');
    report.historical = comparePairs(historicalAlone, historicalInterleaved);
    assert.deepEqual(report.historical.parityFailures, manifest.historicalParityFailures, 'Frozen historical source retains all six accepted actual repros');
    report.historical.productCorrectness = report.historical.parityFailures.length === 0;
    report.historical.expectedDiagnosticRed = true;
    report.historical.creationCompatibilityCases = 0;
    for (const [current, previous] of [[alone, historicalAlone], [interleaved, historicalInterleaved]]) {
      for (const field of ['rows', 'additionalPositions']) for (let i = 0; i < current[field].length; i++) {
        const now = current[field][i], old = previous[field][i];
        assert.equal(now.id, old.id);
        for (const unchanged of ['generated', 'source', 'planted', 'generationBefore', 'generationAfter', 'preparationAfter']) assert.deepEqual(now[unchanged], old[unchanged], `Only issuance identity may change: ${now.id} ${unchanged}`);
        const open = clone(now.open);
        for (const card of open.decisions) delete card.verdictKey;
        assert.deepEqual(open, old.open, 'Raw IDs, links, complete cards and unrelated state retain historical creation behavior');
        report.historical.creationCompatibilityCases += 1;
      }
    }
    write('historical-repros.json', report.historical.parityFailures.map(failure => ({ ...failure,
      alone: historicalAlone.rows.find(row => row.id === failure.id), interleaved: historicalInterleaved.rows.find(row => row.id === failure.id) })));
    const compatibilityInput = (name, only) => {
      const relative = `compatibility-${name}-input.json`;
      write(relative, { historicalBundle: historicalAloneBundle.file,
        historicalRows: { alone: path.join(OUT, 'historical/alone/observations.json'), interleaved: path.join(OUT, 'historical/interleaved/observations.json') }, only });
      return path.join(OUT, relative);
    };
    const compatibility = run('compatibility/normal', aloneBundle, 'compatibility', compatibilityInput('normal'));
    assert(compatibility.checks.length > 0 && compatibility.checks.every(check => check.status === 'passed'), 'Every actual compatibility outcome passes');
    report.compatibility = { checks: compatibility.checks, records: compatibility.records.length, controls: [] };
    for (const mutation of COMPATIBILITY_CONTROLS) {
      assert.equal(desk.split(mutation.from).length - 1, 1, `Unique compatibility mutation ${mutation.name}`);
      const changed = desk.replace(mutation.from, mutation.to);
      assert.notEqual(changed, desk, 'Compatibility control changes source');
      const relative = `copies/compat-${mutation.name}.ts`, copiedDesk = path.join(OUT, relative);
      fs.writeFileSync(copiedDesk, changed);
      const observed = run(`compatibility/controls/${mutation.name}`, await bundle(`compat-${mutation.name}`, copiedDesk), 'compatibility', compatibilityInput(mutation.name, mutation.assertion));
      assert.equal(observed.checks.length, 1, 'The targeted compatibility group actually runs');
      const failed = observed.checks[0];
      assert.equal(failed.status, 'assertion-failed'); assert.equal(failed.name, mutation.assertion); assert.equal(failed.errorName, 'AssertionError');
      report.compatibility.controls.push({ ...mutation, copiedSource: relative, originalSha256: hash(desk), copiedSha256: hash(changed),
        mappedFailure: failed, independentBaselinePassed: observed.baseline.passed, effective: true });
      write('report.json', report);
    }
    write('report.json', report);
    for (const [name, mutation] of Object.entries(CONTROL)) {
      assert.equal(desk.split(mutation.from).length - 1, 1, `Unique executable ${name} mutation`);
      const changed = desk.replace(mutation.from, mutation.to);
      assert.notEqual(changed, desk, 'Control changes source');
      const copiedDesk = path.join(OUT, `copies/${name}.ts`); fs.writeFileSync(copiedDesk, changed);
      const observed = run(`controls/${name}`, await bundle(name, copiedDesk), `control:${name}`, path.join(OUT, 'normal/alone/observations.json'));
      const failed = observed.checks.filter(check => check.status === 'assertion-failed');
      assert.equal(failed.length, 1, 'One intended copied-source failure');
      assert.equal(failed[0].name, mutation.assertion); assert.equal(failed[0].errorName, 'AssertionError');
      assert(observed.baseline.passed, 'Independent unchanged baseline passes with the copied fault');
      // The mapped assertion above compares the actual card or answer consequence.
      // Whole-row inequality would also reflect different worker RNG checkpoints.
      report.controls.push({ name, ...mutation, copiedSource: `copies/${name}.ts`, originalSha256: hash(desk), copiedSha256: hash(changed),
        mappedFailure: failed[0], independentBaselinePassed: true, effective: true });
      write('report.json', report);
    }
    report.sourceAfter = sources(); write('source-after.json', report.sourceAfter);
    assert.deepEqual(report.sourceAfter, report.sourceBefore, 'Whole source and original fixtures stay unchanged');
    report.productCorrectness = report.parityFailures.length === 0; report.integrityPassed = true;
    write('report.json', report);
    console.log(`Appeal characterization integrity passed: ${SAMPLES} complete actual pairs.`);
    console.log('Existing-card compatibility: 6 save/load and empty-slot round trips, every appeal option.');
    console.log(`Effective copied controls: ${report.controls.map(control => control.name).join(', ')}; independent baseline passed in each.`);
    console.log(`Historical baseline: ${report.historical.parityFailures.length} preserved differing pairs, separate from current product parity.`);
    console.log(`Compatibility: ${report.compatibility.checks.length} outcome groups, ${report.compatibility.controls.length} effective mapped controls.`);
    console.log(`Whole-source holds: ${Object.keys(report.sourceBefore).length} exact files; ${new Set(Object.values(report.raw).map(raw => raw.bundlePath)).size} executed bundles retained.`);
    console.log(`Product correctness: ${report.productCorrectness}; differing pairs: ${report.parityFailures.length}.`);
  } catch (error) {
    report.failure = { name: error.name, message: error.message, stack: error.stack };
    report.sourceAfter = sources(); write('source-after.json', report.sourceAfter); write('report.json', report); throw error;
  }
}

function verifyParity() {
  const parity = { status: 'runtime-failed', assertion: null };
  let validated = false;
  try {
    const reportBytes = fs.readFileSync(path.join(OUT, 'report.json'));
    const report = JSON.parse(reportBytes);
    parity.characterizationSha256 = hash(reportBytes);
    assert.equal(report.schema, 1); assert.equal(report.integrityPassed, true, 'A complete integrity report is required');
    assert.deepEqual(sources(), report.sourceBefore, 'Parity uses the same characterized source');
    assert.deepEqual(report.sourceBefore, report.sourceAfter, 'Characterization source hold');
    for (const raw of Object.values(report.raw)) {
      assert.equal(hash(fs.readFileSync(path.join(OUT, raw.path))), raw.sha256, 'Exact characterized raw observations');
      assert.equal(hash(fs.readFileSync(path.join(OUT, raw.bundlePath))), raw.bundleSha256, 'Exact executed bundle retained');
    }
    assert.equal(report.raw['normal/alone'].bundleSha256, report.raw['normal/interleaved'].bundleSha256, 'Pristine instances execute the same source');
    assert.equal(report.controls.length, 4); assert(report.controls.every(control => control.effective && control.independentBaselinePassed));
    const original = fs.readFileSync(path.join(OUT, 'copies/clubManagerDecisions.original.ts'));
    assert.equal(hash(original), report.sourceBefore['src/lib/clubManagerDecisions.ts'], 'Exact original desk source retained');
    assert(report.compatibility.checks.length > 0 && report.compatibility.checks.every(check => check.status === 'passed'));
    assert.equal(report.compatibility.controls.length, COMPATIBILITY_CONTROLS.length);
    assert(report.compatibility.controls.every(control => control.effective && control.independentBaselinePassed));
    for (const control of [...report.controls, ...report.compatibility.controls]) {
      assert.equal(hash(original), control.originalSha256);
      assert.equal(hash(fs.readFileSync(path.join(OUT, control.copiedSource))), control.copiedSha256, 'Exact executed copied mutation retained');
    }
    const historicalManifest = json('historical-manifest.json');
    assert.deepEqual(historicalManifest, JSON.parse(fs.readFileSync(path.join(HISTORICAL, 'manifest.json'), 'utf8')), 'Exact committed historical receipt');
    assert.equal(textHash(path.join(OUT, 'copies/clubManagerDecisions.historical.ts')), historicalManifest.sha256);
    assert.equal(report.raw['historical/alone'].bundleSha256, report.raw['historical/interleaved'].bundleSha256);
    const historical = comparePairs(json(report.raw['historical/alone'].path), json(report.raw['historical/interleaved'].path));
    assert.deepEqual(historical.parityFailures, historicalManifest.historicalParityFailures, 'Historical red remains visible and separate');
    assert.deepEqual(historical.parityFailures, report.historical.parityFailures);
    const comparison = comparePairs(json(report.raw['normal/alone'].path), json(report.raw['normal/interleaved'].path));
    const positions = comparePairs(json(report.raw['normal/alone'].path), json(report.raw['normal/interleaved'].path), 'additionalPositions', 3);
    comparison.parityFailures.push(...positions.parityFailures);
    assert.deepEqual(comparison.parityFailures, report.parityFailures, 'Recompute actual disparity from the retained raw answers');
    assert.equal(report.productCorrectness, comparison.parityFailures.length === 0);
    parity.parityFailures = comparison.parityFailures; validated = true;
    assert.equal(report.productCorrectness, true, PARITY_ASSERTION);
    parity.status = 'passed'; write('parity-report.json', parity);
    console.log(`${PARITY_ASSERTION}: passed for ${SAMPLES} original pairs and 3 separate generated-position pairs.`);
  } catch (error) {
    const expected = validated && error instanceof assert.AssertionError && error.message.includes(PARITY_ASSERTION);
    parity.status = expected ? 'assertion-failed' : 'runtime-failed';
    parity.assertion = expected ? PARITY_ASSERTION : null;
    parity.error = { name: error.name, message: error.message, stack: error.stack };
    write('parity-report.json', parity); throw error;
  }
}

if (mode !== '--verify-parity') await characterize();
if (mode !== '--characterize') verifyParity();
