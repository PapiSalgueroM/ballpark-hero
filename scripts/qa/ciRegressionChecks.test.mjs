import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { inverseProgrammePlayingSizes, inverseProgrammePool, programmePlayingSizeReceiptProblem, programmePoolReceiptProblem } from '../lib/careerProgrammePoolAttribution.mjs';
import { boardControls, replayWithFault } from '../lib/usBoardReplayControls.mjs';
import { withFarewellCheck } from '../lib/usBoardHistoricalReplay.mjs';
import { withoutWorldSeed } from '../lib/cmWorldSeed1250.mjs';
import { transformSync } from 'esbuild';
import { inverseAwardGenerations, AWARD_GENERATIONS_ADDITIONS } from '../lib/careerAwardGenerations1318.mjs';
import { inverseDeckFair, DECK_FAIR_ADDITIONS } from '../lib/careerDeckFair1327.mjs';
import { inverseSoccerDeck, soccerDeckReceiptProblem } from '../lib/careerSoccerDeck1334.mjs';
import { inverseSoccerAwards, soccerAwardsReceiptProblem } from '../lib/careerSoccerAwards1525.mjs';
import { inverseSoccerMorale, soccerMoraleReceiptProblem } from '../lib/careerSoccerMorale1523.mjs';
import { captureShippedFonts, shippedFontSources } from '../lib/captureShippedFonts.mjs';
import { localTemplateFonts, matchesFontWeight, templateSheets } from '../lib/templateFonts.mjs';
import { inverseWorldTruth, worldTruthPatches, worldTruthReceiptProblem } from '../lib/careerWorldTruth1329.mjs';

test('the local template cannot mask a second sheet, a changed declaration or a corrupt cache', t => {
  const sheets = templateSheets('.', []);
  assert.deepEqual(sheets, ['/src/assets/fonts/fonts.css']);
  assert.equal(templateSheets('.', ['https://fonts.googleapis.com/css']).length, 2);
  const dir = mkdtempSync(join(tmpdir(), 'template-fonts-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const cache = join(dir, 'manifest.json');
  const check = prepare => localTemplateFonts('.', sheets[0], cache, prepare);
  assert(check(true));
  assert(check(false));
  const entries = JSON.parse(readFileSync(cache));
  assert.equal(entries.length, shippedFontSources().length + 1);
  writeFileSync(cache, JSON.stringify(entries.slice(1)));
  assert.throws(() => check(false), /Font manifest/);
  writeFileSync(cache, JSON.stringify(entries));
  writeFileSync(join(dir, entries[1].file), 'truncated');
  assert.throws(() => check(false), /woff2/);
});

test('historical engine edits are unique, ordered and leave played-season consumers intact', () => {
  const file = 'src/lib/soccerCareerEngine.ts';
  const input = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const deck = [], fair = [], awards = [];
  const withoutDeck = inverseSoccerDeck(file, input, deck);
  assert.equal(soccerDeckReceiptProblem(deck), '');
  assert.equal(deck.length, 36);
  const world = inverseWorldTruth(file, withoutDeck);
  const lottery = inverseDeckFair(file, world, fair);
  const result = inverseAwardGenerations(file, lottery, awards);
  for (const [receipt, expected, count] of [[fair, DECK_FAIR_ADDITIONS, 16], [awards, AWARD_GENERATIONS_ADDITIONS, 14]]) {
    assert.equal(receipt.length, count);
    assert.deepEqual(receipt, expected.map(addition => ({ addition, file })));
  }
  assert.doesNotMatch(result, /\b(soccerAwardWon|soccerMoraleRating|reconcileRetirement|dressingRoomApps|RATING_PER_OVERALL)\b/);
  assert.match(result, /export function soccerDeckIdentity\(/);
  assert.match(result, /import { keyedRng }/);
  assert.match(result, /performance\?: BallotPerformance/);
  transformSync(result, { loader: 'ts' });
  const marker = '  reconcileRetirement(s);\n  if (s.careerProjects !== undefined) {';
  for (const broken of [input.replace(marker, ''), input + marker]) {
    assert.throws(() => inverseSoccerDeck(file, broken), /engine-3/);
  }
  assert.throws(() => inverseDeckFair(file, world.replace('import { keyedRng }', '')), /imports/);
  assert.throws(() => inverseAwardGenerations(file, lottery.replace('  defensiveEntries?: BallonDefender[];', '')), /award-generations/);
});

// These are the unmodified historical inverses' outputs. Neither later
// engine edits nor a different phone layout may change an older comparison.
test('the two historical engines and feeds retain their exact bytes and receipts', () => {
  const phone = '3a8b55c1aebcdd1a94fb0f010a7e02373bca907eade7cb3ec015369c197fc0f0';
  const revisions = [
    ['c176be815dc4af57dfd7185a485e28357aa0d41e', '1bb0385d5b0022f0ef7ed4c6cc687cd680b92dbec30864a1119f5c082965f2c9'],
    ['6d109b351feb41032e56807e681ceb81af5e70ce', 'dc9bc353e39a64ecd61129da6712ebfaf98509b12ef28cd908108d70ef194b97'],
  ];
  for (const [revision, engine] of revisions) {
    for (const [file, expected, count] of [['src/lib/soccerCareerEngine.ts', engine, 71], ['src/lib/soccerPhone.ts', phone, 11]]) {
      const original = execFileSync('git', ['show', revision + ':' + file], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
      const receipt = [];
      let source = original;
      for (const undo of [inverseSoccerDeck, inverseWorldTruth, inverseDeckFair, inverseAwardGenerations]) {
        source = undo(file, source, receipt);
      }
      assert.equal(receipt.length, count, revision + ':' + file);
      assert.equal(createHash('sha256').update(source).digest('hex'), expected, revision + ':' + file);
    }
  }
});

test('standalone awards and morale checks preserve the original engines and the new saved rating', () => {
  const file = 'src/lib/soccerCareerEngine.ts';
  const current = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const checks = [[inverseSoccerAwards, soccerAwardsReceiptProblem, 14], [inverseSoccerMorale, soccerMoraleReceiptProblem, 20]];
  for (const [undo, problem, count] of checks) {
    const receipt = [];
    const result = undo(file, current, receipt);
    assert.equal(receipt.length, count);
    assert.equal(problem(receipt), '');
    assert.doesNotMatch(result, /\bsoccerAwardWon\b/);
    assert.match(result, /\broll\?: number/);
    assert.equal(result.includes('soccerMoraleRating(moraleAtPress(state))'), undo === inverseSoccerAwards);
    transformSync(result, { loader: 'ts' });
    const marker = 'import { soccerAwardWon, soccerField,';
    assert.throws(() => undo(file, current.replace(marker, '')), /awards-engine-2/);
  }
  // SHA-256 of the original standalone scripts' output, measured before adapting the edits.
  for (const [revision, ...hashes] of [
    ['c176be815dc4af57dfd7185a485e28357aa0d41e', '86c779932defd47fa948ffde0fea118edf099660397664f665f1d17180351794', '81933e1efe43c1a301626d0ad0fb41c6bf8578c827a64df0089b1102f7a207be'],
    ['6d109b351feb41032e56807e681ceb81af5e70ce', '1cd648723dd40a2e5a8b529a2fc6dc9f7d54429bb4a698ca3a1d3539cc0478bc', 'b6fe9d0592f49ad4170285a969ecff6550281827932c7b2c76ed877986808d57'],
  ]) {
    const source = execFileSync('git', ['show', revision + ':' + file], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    checks.forEach(([undo, problem, count], i) => {
      const receipt = [];
      assert.equal(createHash('sha256').update(undo(file, source, receipt)).digest('hex'), hashes[i]);
      assert.equal(receipt.length, count);
      assert.equal(problem(receipt), '');
    });
  }
});

test('world seed attribution retains the actual UCL schedule and loan snapshot once, in order', () => {
  const file = 'src/lib/clubManager.ts';
  const current = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const baseline = execFileSync('git', ['show', 'c176be815dc4af57dfd7185a485e28357aa0d41e:' + file],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  for (const source of [current, baseline]) {
    const without = withoutWorldSeed(source);
    assert(!without.includes('state.worldSeed = world.worldSeed;'));
    assert.equal(withoutWorldSeed(source.replaceAll('\n', '\r\n')), without);
  }
  const edited = withoutWorldSeed(current);
  const after = edited.slice(edited.indexOf('  openWorldUclOnStart(state, world);'), edited.indexOf('  return recordAiDeals(state, unrecorded);', edited.indexOf('  openWorldUclOnStart(state, world);')));
  const nights = "  if (state.worldComps?.ucl?.me === state.clubName) insertWorldNights(state, 'ucl');\n";
  const loan = '  if (awayOnLoan && worldRosterOwner(state, LJUBICIC_LOAN.key) === undefined) {\n';
  for (const block of [nights, loan]) {
    assert.equal(edited.split(block).length, current.split(block).length);
    assert.equal(after.split(block).length, 2);
    for (const bad of [block.repeat(2), block.replace('if (', 'if (true || ')]) {
      assert.throws(() => withoutWorldSeed(current.replace(block, bad)), /not the last thing/);
    }
  }
  assert(after.indexOf(nights) < after.indexOf(loan));
  assert.throws(() => withoutWorldSeed(current.replace(loan, '')), /not the last thing/);
});

const merger2014 = 'ef60463fbbb4e500207fee43d1906b5318dc4793';
const contraction2015 = 'cf4372dfa76893ad0390ffc54ff25e5ad7931fec';
const expansion2016 = '8266b664fe879f0f574c6021a7327b1164ee1d1f';
const serieC2017 = '16bd1e4e5b1b915bd47162d8fb5c21df9fc7a26c';
function managerAt(revision) {
  return execFileSync('git', ['show', revision + ':src/lib/clubManager.ts'],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}

function dates(text) {
  const start = text.indexOf('  if (!world && opts?.editionFixtureDates === 1');
  const end = text.indexOf('  /* Round 1600 fix: a new seeded career', start);
  assert(start !== -1 && end > start);
  return text.slice(start, end);
}

function checkItalianGuards(current, length, opening, move) {
  const after = withoutWorldSeed(current);
  assert.equal(dates(after).length, length);
  assert.equal(dates(after), dates(current));
  for (const block of [opening, move]) {
    assert.equal(dates(after).split(block).length, 2);
    for (const bad of ['', block.repeat(2), block.replace('=== 1', '!== 1'), block.replace('= 1;', '= 0;')]) {
      assert.throws(() => withoutWorldSeed(current.replace(block, bad)), /not the last thing/);
    }
  }
  const swapped = current.replace(opening, '<<opening>>').replace(move, opening).replace('<<opening>>', move);
  assert.throws(() => withoutWorldSeed(swapped), /not the last thing/);
  return dates(after).replace(opening, '').replace(move, '');
}

test('the Italian merger preserves the earlier dates, creation guard and job handoff in the seed comparison', () => {
  const prior = managerAt('2dcff9db10175e8095578f08d288ab9ef634ee09');
  checkItalianGuards(prior, 4736,
    '      if (state.italianPrima2011 && opts.italianPrima2012 === 1\n'
    + '        && !primaArrivals.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianPrima2012 = 1;\n',
    '    if (world.rosterCareer.italianPrima2012 === 1) state.italianPrima2012 = 1;\n');
  const previous = checkItalianGuards(managerAt(merger2014), 4989,
    '      if (state.italianPrima2012 && opts.italianLega2014 === 1\n'
    + '        && !legaArrivals.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianLega2014 = 1;\n',
    '    if (world.rosterCareer.italianLega2014 === 1) state.italianLega2014 = 1;\n');
  assert.equal(previous, dates(withoutWorldSeed(prior)));
});

test('only the 2015 Lega Pro opening and job handoff extend the 2014 seed comparison', () => {
  const previous = checkItalianGuards(managerAt(contraction2015), 5245,
    '      if (state.italianLega2014 && opts.italianLega2015 === 1\n'
    + '        && !lega2015Arrivals.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianLega2015 = 1;\n',
    '    if (world.rosterCareer.italianLega2015 === 1) state.italianLega2015 = 1;\n');
  assert.equal(previous, dates(withoutWorldSeed(managerAt(merger2014))));
});

test('only the 2016 Lega Pro opening and job handoff extend the 2015 seed comparison', () => {
  const current = managerAt(expansion2016);
  const opening = '      if (state.italianLega2015 && opts.italianLega2016 === 1\n'
    + '        && !lega2016Names.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianLega2016 = 1;\n';
  const move = '    if (world.rosterCareer.italianLega2016 === 1) state.italianLega2016 = 1;\n';
  const previous = checkItalianGuards(current, 5498, opening, move);
  assert.equal(previous, dates(withoutWorldSeed(managerAt(contraction2015))));
  for (const bad of [
    current.replace(opening, opening.replace('italianLega2015', 'italianLega2014')),
    current.replace(opening, opening.replace('!lega2016Names', ' lega2016Names')),
    current.replace(move, move.replace('rosterCareer.italianLega2016', 'rosterCareer.italianLega2015')),
  ]) {
    assert.throws(() => withoutWorldSeed(bad), /not the last thing/);
  }
});

test('only the Serie C opening and job handoff extend the 2016 seed comparison', () => {
  const current = managerAt(serieC2017);
  const opening = '      if (state.italianLega2016 && opts.italianLega2017 === 1\n'
    + '        && !lega2017Names.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianLega2017 = 1;\n';
  const move = '    if (world.rosterCareer.italianLega2017 === 1) state.italianLega2017 = 1;\n';
  const previous = checkItalianGuards(current, 5751, opening, move);
  assert.equal(previous, dates(withoutWorldSeed(managerAt(expansion2016))));
  for (const bad of [
    current.replace(opening, opening.replace('italianLega2016', 'italianLega2015')),
    current.replace(opening, opening.replace('!lega2017Names', ' lega2017Names')),
    current.replace(move, move.replace('rosterCareer.italianLega2017', 'rosterCareer.italianLega2016')),
  ]) {
    assert.throws(() => withoutWorldSeed(bad), /not the last thing/);
  }
});

test('only the 2018 draw, handover and reserve exit extend the original Serie C seed comparison', () => {
  const current = readFileSync('src/lib/clubManager.ts', 'utf8').replaceAll('\r\n', '\n');
  const opening = '      if (state.italianLega2017 && opts.italianLega2018 === 1\n'
    + '        && !lega2018Names.some(c => c.toLowerCase() === state.clubName.toLowerCase())) state.italianLega2018 = 1;\n';
  const move = '    if (world.rosterCareer.italianLega2018 === 1) state.italianLega2018 = 1;\n'
    + '    if (world.rosterCareer.italianReserveExit !== undefined) state.italianReserveExit = world.rosterCareer.italianReserveExit;\n';
  const previous = checkItalianGuards(current, 6131, opening, move);
  assert.equal(previous, dates(withoutWorldSeed(managerAt(serieC2017))));
  for (const bad of [
    current.replace(opening, opening.replace('italianLega2017', 'italianLega2016')),
    current.replace(opening, opening.replace('!lega2018Names', ' lega2018Names')),
    current.replace(move, move.replace('rosterCareer.italianLega2018', 'rosterCareer.italianLega2017')),
    current.replace(move, move.replace('!== undefined', '=== undefined')),
    current.replace(move, move.slice(0, move.indexOf('\n') + 1)),
  ]) {
    assert.throws(() => withoutWorldSeed(bad), /not the last thing/);
  }
});

test('the variable range applies only to shipped faces and requested weights', () => {
  for (const weight of [400, 500, 600, 700]) {
    assert(matchesFontWeight(String(weight), weight, false));
    assert(matchesFontWeight('400 700', weight, true));
    assert(!matchesFontWeight('400 700', weight, false));
    assert(!matchesFontWeight('300 600', weight, true));
    assert(!matchesFontWeight('800', weight, true));
  }
  assert(!matchesFontWeight('400 700', 800, true));
});

test('a loaded family cannot hide a wrong font MIME, body or missing second family', async () => {
  const origin = 'http://127.0.0.1:1212';
  const inspect = async (prefixes, mime, corrupt) => {
    let respond;
    const verify = captureShippedFonts({
      on: (name, listener) => { assert.equal(name, 'response'); respond = listener; },
      evaluate: async () => [true, true],
    }, origin);
    for (const prefix of prefixes) {
      const { name } = shippedFontSources().find(row => row.name.startsWith(prefix));
      respond({
        url: () => origin + '/assets/' + name + '-built.woff2',
        status: () => 200,
        headers: () => ({ 'content-type': mime }),
        request: () => ({ resourceType: () => 'font' }),
        body: async () => corrupt ? Buffer.from('wrong') : readFileSync('src/assets/fonts/' + name + '.woff2'),
      });
    }
    return verify();
  };
  const both = ['inter-', 'space-grotesk-'];
  assert.equal((await inspect(both, 'font/woff2')).length, 2);
  await assert.rejects(inspect(both, 'text/plain'), /MIME/);
  await assert.rejects(inspect(both, 'font/woff2', true), /WOFF2 bytes/);
  await assert.rejects(inspect(['inter-'], 'font/woff2'), /Both shipped/);
});

test('the feed inverse keeps each champion binding and rejects missing or mixed layouts', () => {
  const file = 'src/lib/soccerPhone.ts';
  const current = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const { from, to } = worldTruthPatches().find(row => row.addition === 'phone-10');
  const earlier = from.replaceAll('world.ucl', 'ucl');
  for (const [input, expected] of [[current, to], [current.replace(from, earlier), to.replaceAll('world.ucl', 'ucl')]]) {
    const receipt = [];
    const output = inverseWorldTruth(file, input, receipt);
    assert.equal(worldTruthReceiptProblem(receipt, [file]), '');
    assert.equal(output.split(expected).length, 2);
    assert.equal(receipt.filter(row => row.addition === 'phone-10').length, 1);
  }
  for (const broken of [current.replace(from, ''), current + from, current + earlier]) {
    assert.throws(() => inverseWorldTruth(file, broken), /phone-10/);
  }
});

test('the farewell load follows the captured frame in both walkers and preserves the original comparison', () => {
  const path = 'src/test/usBoardFixture.test.tsx';
  const archived = execFileSync('git', ['show', '6d109b351feb41032e56807e681ceb81af5e70ce:' + path], { encoding: 'utf8' });
  const current = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const additions = current.split('\n').filter(line => line.includes('revealFarewell'));
  assert.equal(additions.length, 2);
  const [load, check] = additions;
  assert.match(load, /from '.\/usBoardFarewell'/);
  assert.match(check, /await revealFarewell\(this.saveKey\)/);
  const instrumented = withFarewellCheck(archived);
  assert.equal(instrumented.replace(load + '\n', '').replace(check + '\n', ''), archived);
  for (const source of [current, instrumented]) {
    const capture = '    this.record(label);\n' + check;
    assert.equal(source.split(capture).length, 2);
    assert(source.indexOf('async click(') < source.indexOf(capture));
    assert(source.indexOf(capture) < source.indexOf('  save():'));
  }
  assert.throws(() => withFarewellCheck(archived.repeat(2)), /Exactly one capture/);
  assert.throws(() => withFarewellCheck(archived.replaceAll('this.record(label);', '')), /Exactly one capture/);
});

test('each US replay fault reaches its own module without replacing the healthy projection', () => {
  const sports = ['nfl', 'nba', 'mlb', 'nhl'];
  const controls = boardControls('.', sports);
  const board = '@/components/us-career/UsCareerBoard';
  const projection = { [board]: 'historical.tsx', '@/components/us-career/CoachCareerPanel': 'coach.tsx' };
  assert.deepEqual(Object.keys(controls), ['label', 'draw', 'binding', 'restore', 'era', 'talk']);
  for (const [name, fault] of Object.entries(controls)) {
    const source = readFileSync(fault.file, 'utf8').replaceAll('\r\n', '\n');
    assert.equal(source.split(fault.from).length, 2, name);
    const changed = source.replace(fault.from, fault.to);
    assert.notEqual(source, changed);
    transformSync(changed, { loader: fault.file.endsWith('.tsx') ? 'tsx' : 'ts' });
    assert.equal(fault.alias, fault.file.replace(/^src\//, '@/').replace(/\.tsx?$/, ''));
    assert.deepEqual(fault.red, name === 'binding' ? ['nhl'] : name === 'era' ? ['nfl'] : sports);
    const env = { US_BOARD_CONTROL_ALIAS: fault.alias, US_BOARD_CONTROL_FILE: 'fault-' + name };
    const copies = [env.US_BOARD_CONTROL_FILE];
    assert.deepEqual(replayWithFault(projection, fault, env, copies), { ...projection, [fault.alias]: copies[0] });
    assert.throws(() => replayWithFault(projection, fault, env, []), /locally prepared/);
    assert.throws(() => replayWithFault(projection, fault, { ...env, US_BOARD_CONTROL_ALIAS: 'other' }, copies));
  }
  assert.equal(projection[board], 'historical.tsx');
  assert.deepEqual(replayWithFault(projection, undefined, {}, []), projection);
});

test('programme edits keep the original pool and size proofs intact beside later leagues', () => {
  const historical = 'c176be815dc4af57dfd7185a485e28357aa0d41e';
  const rows = [
    ['src/lib/soccerCareerLeague.ts', inverseProgrammePlayingSizes, programmePlayingSizeReceiptProblem,
      '3e253f8c244a487bb9c6281d95503ec7030782d415ed26a36aab1f9292f5177d',
      '  "Russian Premier League": [{ from: 2026, size: 16 }],', '  "Serie B": [{ from: 2026, size: 20 }],'],
    ['src/data/soccerCareerClubPool.ts', inverseProgrammePool, programmePoolReceiptProblem,
      'bb226d5bd095cb228625a71ded01ecf3c9062643d9b110909ed8ef1891199635',
      '  { id: "cm-real-oviedo", name: "Real Oviedo",', '  { id: "cm-cremonese", name: "Cremonese",'],
  ];
  for (const [file, undo, check, hash, later, added] of rows) {
    const original = execFileSync('git', ['show', historical + ':' + file], { encoding: 'utf8' });
    const current = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
    for (const source of [original, current]) {
      const receipts = [];
      const out = undo(file, source, receipts);
      assert.equal(check(receipts), '');
      assert(!out.includes(added));
      if (source === original) assert.equal(createHash('sha256').update(out).digest('hex'), hash);
      else assert.equal(out.split(later).length, 2);
      transformSync(out, { loader: 'ts' });
      for (const corrupt of [source.replace(added, ''), source + source]) {
        assert.throws(() => undo(file, corrupt, []), /Unique owned Programme/);
      }
    }
    assert.throws(() => undo(file, current.replace(later, 'unknown'), []), /Unique owned Programme/);
  }
});
