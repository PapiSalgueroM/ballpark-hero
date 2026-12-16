import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HISTORY = { head: 'f5a3c39395d9464f1cfd37dca15153fc292f5a4c', tree: 'b0eca01a61df25c59bdfe15e3a2be8b3f51348da' };
const ORIGINAL = { head: '4ab80fa978cf362427bcd024c64c6691e7f83c2a', tree: 'b821dca156ca13f7060b6299539f17603c87f677' };
const CHAIN = { head: '4ae7a5342cab46cb0c906bc8fea8bc555b908ce1', tree: 'f32ca47cf9f99b2faa4218022e609bbe62c157b7' };
const SCRIPT = 'scripts/simCareerLeagueFinish.mjs';
const LEAGUE = 'src/lib/soccerCareerLeague.ts';
const HISTORICAL_PATHS = ['src', 'scripts/lib', SCRIPT, 'package.json', 'tsconfig.json'];
const gitOutput = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).trim();

export function verifyLeagueFinishPins(root, wrongCommit = false) {
  const pins = { attribution: HISTORY, original: ORIGINAL, lifeChain: CHAIN };
  for (const [name, expected] of Object.entries(pins)) {
    const ref = name === 'attribution' && wrongCommit ? ORIGINAL.head : expected.head;
    const actual = { head: gitOutput(root, ['rev-parse', ref + '^{commit}']), tree: gitOutput(root, ['rev-parse', ref + '^{tree}']) };
    assert.deepEqual(actual, expected, `Historical league-finish ${name} must use its certified Git commit and tree`);
  }
  return pins;
}

/** The certified runner and all of its attribution helpers come from the same Git tree. */
export async function withCertifiedLeagueFinish(root, run) {
  const provided = process.env.SIM_LEAGUE_FINISH_CERTIFIED_ROOT;
  if (provided) {
    const work = fs.realpathSync(provided);
    verifyCheckout(root, work);
    return run(work);
  }
  const parent = fs.realpathSync(os.tmpdir());
  const work = fs.mkdtempSync(path.join(parent, 'league-finish-certified-'));
  assert.equal(path.dirname(fs.realpathSync(work)), parent);
  const linkedModules = path.join(work, 'node_modules');
  try {
    const archive = execFileSync('git', ['archive', '--format=tar', HISTORY.head, '--', ...HISTORICAL_PATHS],
      { cwd: root, windowsHide: true, maxBuffer: 96 * 1024 * 1024 });
    execFileSync('tar', ['-xf', '-', '-C', work], { cwd: root, input: archive, windowsHide: true });
    fs.symlinkSync(path.join(root, 'node_modules'), linkedModules, process.platform === 'win32' ? 'junction' : 'dir');
    return await run(work);
  } finally {
    if (fs.existsSync(linkedModules)) fs.rmSync(linkedModules);
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function verifyCheckout(root, work) {
  const listing = gitOutput(root, ['ls-tree', '-r', '-z', HISTORY.head, '--', ...HISTORICAL_PATHS]);
  const expected = new Set();
  const blob = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  for (const line of listing.split('\0').filter(Boolean)) {
    const [, oid, file] = line.match(/^\d+ blob (\w+)\t(.+)$/);
    expected.add(file);
    const data = fs.readFileSync(path.join(work, file));
    const matches = blob(data) === oid || (Buffer.from(data.toString('utf8')).equals(data)
      && blob(Buffer.from(data.toString('utf8').replaceAll('\r\n', '\n'))) === oid);
    assert(matches, `Certified league-finish checkout file differs from its Git blob: ${file}`);
  }
  for (const subtree of ['src', 'scripts/lib']) for (const entry of fs.readdirSync(path.join(work, subtree), { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const relative = path.relative(work, path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
    assert(expected.has(relative), `Unexpected file in certified league-finish checkout: ${relative}`);
  }
  assert.equal(fs.realpathSync(path.join(work, 'node_modules')), fs.realpathSync(path.join(root, 'node_modules')),
    'The supplied historical checkout must use the harness dependencies');
}

export function runCertifiedLeagueFinish(root, work, artifacts, control, wanted) {
  fs.mkdirSync(artifacts, { recursive: true });
  const outRoot = fs.mkdtempSync(path.join(artifacts, 'certified-'));
  const preload = pathToFileURL(path.join(root, 'scripts/lib/offlineTransport.cjs')).href;
  const run = spawnSync(process.execPath, ['--max-old-space-size=640', '--import', preload, path.join(work, SCRIPT)], {
    cwd: work, encoding: 'utf8', windowsHide: true, maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, GIT_DIR: gitOutput(root, ['rev-parse', '--absolute-git-dir']), GIT_WORK_TREE: work,
      SIM_LEAGUE_FINISH_ATTRIBUTION: '', SIM_LEAGUE_FINISH_CHAIN_REF: CHAIN.head.slice(0, 8),
      SIM_LEAGUE_FINISH_CONTROL: control, SIM_LEAGUE_FINISH_ARTIFACTS: outRoot },
  });
  if (run.error) throw run.error;
  for (const line of (run.stdout || '').trimEnd().split(/\r?\n/)) if (line) console.log(`   historical | ${line}`);
  for (const line of (run.stderr || '').trimEnd().split(/\r?\n/)) if (line) console.error(`   historical | ${line}`);
  assert.equal(run.status, wanted.length ? 1 : 0, 'The unaltered certified league-finish runner returned its named verdict');
  const verdict = wanted.length ? `control ${control} turned section ${wanted.join(', ')} red and nothing else` : 'simCareerLeagueFinish: green.';
  assert(run.stdout.includes(verdict), 'The certified runner printed its successful proof or the effective named control');
  const report = JSON.parse(fs.readFileSync(path.join(outRoot, control || 'healthy', 'report.json'), 'utf8'));
  assert.deepEqual(report.red, wanted);
  assert.deepEqual(report.base, ORIGINAL);
  assert(report.sourceHeld && report.careers.length === 16 && report.careers.every(row => row.originalMatches && row.historicalMatches && row.drawEqual),
    'The independent original and the train-out bundle agree with all sixteen saved digests and complete draw vectors');
  if (!wanted.includes(4)) assert(report.careers.every(row => row.matches), 'All sixteen certified attribution hashes still match');
  else assert(report.careers.some(row => !row.matches), 'The historical control changes an attributed career');
  return { report: path.join(outRoot, control || 'healthy', 'report.json'), red: report.red,
    originalMatches: report.careers.length, drawPairs: report.careers.length, attributedMatches: report.careers.filter(row => row.matches).length };
}

export function observeLeagueFinish(file) {
  const target = path.resolve(file);
  return { name: 'observe-league-finish-draws', setup(b) {
    b.onLoad({ filter: /soccerCareerLeague\.ts$/ }, args => {
      if (path.resolve(args.path) !== target) return undefined;
      const original = fs.readFileSync(args.path, 'utf8');
      const signature = 'export function drawLeagueFinish(input: LeagueFinishInput): LeagueFinish {';
      assert.equal(original.split(signature).length, 2, 'The observer wraps exactly one exported finish rule');
      const measured = original.replace(signature, 'function measuredLeagueFinish(input: LeagueFinishInput): LeagueFinish {');
      return { loader: 'ts', resolveDir: path.dirname(args.path), contents: measured + `
export let inspected = 0;
export let ambientDraws = 0;
export function drawLeagueFinish(input: LeagueFinishInput): LeagueFinish {
  inspected++;
  const originalRandom = Math.random;
  Math.random = () => { ambientDraws++; return originalRandom(); };
  try { return measuredLeagueFinish(input); } finally { Math.random = originalRandom; }
}
` };
    });
  } };
}

const SHARED_CASES = [
  [null, 'Unknown', 2026],
  ['Premier League', 'Man City', 1995], ['Premier League', 'Liverpool', 2020], ['Premier League', 'Tottenham', 2026],
  ['La Liga', 'Real Madrid', 1995], ['Bundesliga', 'Bayern Munich', 2010], ['Ligue 1', 'PSG', 2002],
  ['Championship', 'Ipswich Town', 2020], ['Eredivisie', 'Ajax', 2020],
];

/** Compare unchanged named rules without treating deliberately expanded league coverage as drift. */
export async function compareLeagueFinishRules(work, current) {
  const { outputFiles: [code] } = await build({ entryPoints: [path.join(work, LEAGUE)], absWorkingDir: work, write: false,
    bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
  const past = await import('data:text/javascript;base64,' + Buffer.from(code.contents).toString('base64'));
  const observed = current.ambientDraws;
  let compared = 0;
  const differences = [];
  for (const [league, club, year] of SHARED_CASES) {
    let changed = 0;
    for (const tier of [1, 2, 3, 4]) for (const elite of [false, true]) for (const rating of [6, 6.3, 7.49, 7.5, 8.3]) {
      for (const leagueTitle of [false, true]) for (const seed of [1, 2, 3, 4]) {
        const input = { league, year, tier, elite, rating, leagueTitle, seedKey: `probe|${club}|${year}|${20 + seed}|8|2|${rating}` };
        const old = past.drawLeagueFinish(input), actual = current.drawLeagueFinish(input);
        compared++;
        if (JSON.stringify(actual) !== JSON.stringify(old)) changed++;
      }
    }
    if (changed) differences.push({ club, league, year, changed });
  }
  const expanded = { league: 'Ligue 2', year: 2026, tier: 3, elite: false, rating: 7, leagueTitle: false, seedKey: 'probe|Saint-Etienne|2026|20|8|2|7' };
  return { compared, differences, ambientDraws: current.ambientDraws - observed,
    expanded: { past: past.drawLeagueFinish(expanded), current: current.drawLeagueFinish(expanded) } };
}
