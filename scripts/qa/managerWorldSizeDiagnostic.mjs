import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

// Diagnostic copies keep every historical case, assertion, seed and budget, plus the recorded current harnesses.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = 'b6eb78e799b12c851e4e8e583e9e926aed117f1c';
const OUT = path.resolve(process.env.MANAGER_SIZE_DIAGNOSTICS || path.join(ROOT, 'manager-world-size-diagnostics'));
const sha = value => createHash('sha256').update(value).digest('hex');
const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const HEAD = git(['rev-parse', 'HEAD']), TREE = git(['rev-parse', 'HEAD^{tree}']), BASE_TREE = git(['rev-parse', `${BASE}^{tree}`]);
assert.equal(BASE_TREE, 'df728482ceb7551f0b33c89f85f0c3f1a0d88c07');
/* Release AZ fix pass 3 (the lead's finding 2): the digest expansion control's subject. Since the summer prune
   (4e87f296) the head's own Slots ledgers hold only real men, whose packed bytes are the same in the alone and
   interleaved runs, so a digest that skips the decode still matched all twenty pairs and the control could not
   fire on them. Its subject is now a third arm measured here from CONTROL_INPUT, the integration head before the
   prune, whose packed ledgers carry the run dependent generated ids the decode exists for (azfx-10d proved the
   control fires there). The control, its fault, its undo and every assertion of it are unchanged. */
const CONTROL_INPUT = '3ac21642326a76f4dbc1e173a2c82bddcbabfd5e';
assert.equal(git(['rev-parse', `${CONTROL_INPUT}^{tree}`]), '6ca6f91b4338d98c0bb9b0abf905f4ef4ea765a3');
/* Release AZ fix pass 4 (closing check finding 3): the control-input arm's own Slots run exits 1, and nobody had
   read why. Read on a runner (rc fx4-a): its section 1 holds (20 of 20 season digests identical to the career
   played alone, the frames the control reads), and its ONE failure is section 2's storage budget, three season 15
   careers at 510,054 characters against 495,000: the unbounded ledger of 3ac21642, which the summer prune
   (4e87f296, reviewer 1's MAJOR 8) bounded. The arm is now held to that reason alone, so any other red at that
   frozen head stops the diagnostic instead of passing as "completed". Every run also tries the check on doctored
   copies of the arm's own output (a second failure, a clean exit, section 1 broken), each of which it must refuse.
   Release BC's join (the lead's AZ ruling 4): this arm, like BASE above, reads its commit with git show, so it rests
   on 3ac21642 staying in the history of every head that runs it. Release AZ reaches main by a merge commit, never by
   a squash or a rebase; a head without 3ac21642 in its history stops at the tree assertion above, it does not pass. */
const CONTROL_INPUT_RED = 'simClubManagerSlots: RED, sections 2 (1 failures)';
const CONTROL_INPUT_BUDGET = /^FAIL: three season 15 careers take \d+ characters, over the 495000 budget$/;
const CONTROL_INPUT_SECTION_ONE = '20 of 20 season digests identical to the career played alone';
function controlInputRedIsTheBudget(status, output) {
  const failures = [...new Set(output.split('\n').map(line => line.trim()).filter(line => line.startsWith('FAIL:')))];
  return status === 1 && output.includes(CONTROL_INPUT_RED) && output.includes(CONTROL_INPUT_SECTION_ONE)
    && failures.length === 1 && CONTROL_INPUT_BUDGET.test(failures[0]);
}
const SLOT_IMPORT = "import { expandPackedWorldRosterState } from './qa/managerWorldRosterDigest.cjs';\n";
const SLOT_INITIALIZER = '  const { h2h, ...rest } = s;';
const SLOT_ADAPTER = '  const { h2h, ...rest } = expandPackedWorldRosterState(s);';
/* Release BC's join: main's Round 1311 (on main since Release BB) moved the Slots BUDGET to 532,500 and wrote why in
   one header paragraph. A head that carries both AZ and 1311 holds those two exact edits beside the two additions
   above; each must stand exactly once, the paragraph is comment lines only, and both are put back to the historical
   text before the byte for byte comparison. A head without 1311 (the control-input arm, 3ac21642) carries neither. */
const SLOT_1311_FIRST = ' *   Round 1311 moved BUDGET to 532,500 (a GitHub runner, remote check r1311-slots, 2026-10-12). The round\n';
const SLOT_1311_LAST = " *   the largest healthy total and 37,810 under the control's, the margins the old number was set with.\n";
const SLOT_1311_BUDGET = [
  "const BUDGET = 532_500; // Round 1311, the league's awards on the records: measured healthy 504,692 to 507,107; duplicated career control 570,310 (was 495,000 from Round 1052: healthy 466,396 to 470,019, control 528,801)\n",
  'const BUDGET = 495_000; // Round 1052, 27 leagues: measured healthy 466,396 to 470,019; actual duplicated career control 528,801 (was 470,000: healthy 442,058 to 444,992, control 501,773)\n',
];
/* Release BP: the Slots BUDGET moved again, to 562,500, with one more header paragraph right after Round 1311's (the
   same shape: comment lines only, each exact text once). It is put back to Round 1311's line before the 1311 pair. */
const SLOT_BP_FIRST = ' *   Release BP moved BUDGET to 562,500 (GitHub runners, remote checks rBP-trS-bp and rBP-trS-main,\n';
const SLOT_BP_LAST = " *   healthy total and 43,489 under the control's, the margins the old number was set with.\n";
const SLOT_BP_BUDGET = "const BUDGET = 562_500; // Release BP, main's growth since Round 1311 and Round 1520's made up countries: measured healthy 534,872 to 537,624; duplicated career control 605,989 (was 532,500 from Round 1311: healthy 504,692 to 507,107, control 570,310; before that 495,000 from Round 1052: healthy 466,396 to 470,019, control 528,801)\n";
const harnessSource = (ref, name) => execFileSync('git', ['show', `${ref}:scripts/${name}`],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).replaceAll('\r\n', '\n');
/* Release AZ fix (reviewer 2's MAJOR 2, reviewer 4's minor 5): SaveSize section 5 made its namesake pair
   deterministic again with ONE addition (its third season carries on as a save from before Round 1250). This
   contract still holds the whole harness: that one block, a single comment and one statement, is cut and the
   rest must be the historical source byte for byte, exactly as the Slots adapter below is. */
const SAVESIZE_FIRST = '    /* Release AZ fix (reviewer 2, MAJOR 2): the pair is a fact of the projected world';
const SAVESIZE_LAST = '    if (season === 3 && s) { s = JSON.parse(JSON.stringify(s)); delete s.worldSeed; delete s.worldRoster; for (const p of s.squad) { delete p.worldRosterKey; delete p.worldRosterSince; } }\n';
/* Release AZ fix pass 4 (closing check finding 2, the lead's ruling): a seeded career's market lists nobody at my
   own club, so SaveSize sections 6 and 8 rebuild the pre 634 market (which listed a man of mine at my own club) on
   a save from before the release. Two more exact replacements, each a comment and its statements, put back to the
   historical line before the byte for byte comparison; each must stand exactly once. Round 1339 (no career's market
   lists a man at my own club, seeded or not): sections 6 and 8 read the card off the same save seen from another
   club, one comment and one statement each; section 6's unseeded base stays, so its card is a third pair. */
const SAVESIZE_OWN_CLUB = [
  [[
    "  /* Release AZ fix pass 4: a save the pre 634 engine wrote is a save from before Round 1250's world seed, so the",
    "     duplicate is rebuilt on one. Since the lead's ruling a seeded career's market lists nobody at my own club,",
    '     where the pre 634 market listed him, so on a seeded save it could not be rebuilt at all. */',
    "  const { worldSeed: _preReleaseSeed, ...base } = startCareer('Real Madrid');",
  ].join('\n') + '\n', "  const base = startCareer('Real Madrid');\n"],
  [[
    "  /* Round 1339: since then no career's market lists a man at my own club, so his card is read off the same save seen",
    '     from another club, as a screen opened before the loan held it (no door refuses a man at my own club). */',
    "  const card = out ? buildMarket({ ...out, loanedOut: [], clubName: 'Barcelona' }).find(m => m.name === him.name) : null;",
  ].join('\n') + '\n', '  const card = out ? buildMarket({ ...out, loanedOut: [] }).find(m => m.name === him.name) : null;\n'],
  [[
    "  /* Release AZ fix pass 4 and Round 1339: no career's market lists a man at my own club, so the pre 634 market is",
    '     read off the same save seen from another club, as a screen opened before the loan held it. */',
    "  const awayCard = away ? buildMarket({ ...away, loanedOut: [], clubName: 'Barcelona' }).find(m => m.name === lent.name) : null;",
  ].join('\n') + '\n', '  const awayCard = away ? buildMarket({ ...away, loanedOut: [] }).find(m => m.name === lent.name) : null;\n'],
];
/* Release BI's join (Round 1344 beside Release AZ and Round 1339): Round 1344 moved SaveSize's SIZE_BUDGET to 214,000
   by the lead's ruling, rewrote the SLOPE_CAP comment's measured ranges, wrote why in one header paragraph, and made
   section 6 take the flushed ledger off with the seed (one comment and one statement). A head that carries 1344 holds
   those exact edits; each must stand exactly once, the paragraph is header comment lines only, and each is put back to
   the text before 1344 ahead of the own club follows above and the byte for byte comparison. A head without 1344 (the
   control-input arm's measured input) carries none of them. */
const SAVESIZE_1344_FIRST = " * Round 1344 moved SIZE_BUDGET to 214,000, the lead's ruling 1 (2026-10-16),\n";
const SAVESIZE_1344_LAST = ' * longer in the middle of the gap: measure again, never just raise it.\n';
const SAVESIZE_1344_EDITS = [
  [
    "const SIZE_BUDGET = 214_000;   // Round 1344, every club's deals recorded: healthy 191,625 to 206,555; uncapped 227,507 to 239,176 (was 203,000: Round 1229, the league book, healthy 180,907 to 193,046, uncapped 215,793 to 226,422)\n",
    "const SIZE_BUDGET = 203_000;   // Round 1229, the league book: healthy 180,907 to 193,046; head to head uncapped 215,793 to 226,422 (was 196,000: Round 1052, 27 leagues, healthy 179,120 to 187,581, uncapped 207,690 to 219,987)\n",
  ],
  [
    "const SLOPE_CAP = 2_000;       // Round 1344, every club's deals recorded: healthy -181 to 1,517 bytes a season; uncapped 3,965 to 4,802 (was healthy 249 to 1,178, uncapped 3,052 to 4,408)\n",
    "const SLOPE_CAP = 2_000;       // healthy 249 to 1,178 bytes a season; uncapped 3,052 to 4,408\n",
  ],
  [[
    "  /* Round 1344: and from before its opening window's deals reached a ledger (the post seed flush writes one into",
    '     every new seeded career, and a readable ledger alone turns on the seeded market), so the flushed ledger comes',
    '     off with the seed. */',
    "  const { worldSeed: _preReleaseSeed, worldRoster: _flushedLedger, ...base } = startCareer('Real Madrid');",
  ].join('\n') + '\n', "  const { worldSeed: _preReleaseSeed, ...base } = startCareer('Real Madrid');\n"],
];
function historicalHarnessContract(name, source) {
  const historical = harnessSource(BASE, name);
  let restored = source, representationAdapter = false, sectionFiveHandover = false, ownClubFollow = false, round1311Budget = false, round1344Budget = false;
  if (source !== historical && name === 'simClubManagerSaveSize.mjs') {
    assert.equal(source.split(SAVESIZE_FIRST).length - 1, 1, 'One exact section 5 handover comment');
    assert.equal(source.split(SAVESIZE_LAST).length - 1, 1, 'One exact section 5 handover statement');
    const start = source.indexOf(SAVESIZE_FIRST), end = source.indexOf(SAVESIZE_LAST) + SAVESIZE_LAST.length;
    const block = source.slice(start, end), comment = block.slice(0, block.length - SAVESIZE_LAST.length);
    assert(start < end && comment.trimEnd().endsWith('*/') && comment.split('*/').length === 2 && block.split('\n').length <= 8, 'The section 5 addition is one comment and one statement');
    restored = source.slice(0, start) + source.slice(end);
    sectionFiveHandover = true;
    if (restored.includes(SAVESIZE_1344_FIRST)) {
      assert.equal(restored.split(SAVESIZE_1344_FIRST).length - 1, 1, 'One exact Round 1344 header paragraph start');
      assert.equal(restored.split(SAVESIZE_1344_LAST).length - 1, 1, 'One exact Round 1344 header paragraph end');
      const first = restored.indexOf(SAVESIZE_1344_FIRST), last = restored.indexOf(SAVESIZE_1344_LAST) + SAVESIZE_1344_LAST.length;
      const paragraph = restored.slice(first, last).slice(0, -1).split('\n');
      assert(first < last && paragraph.length <= 15 && paragraph.every(line => line.startsWith(' * ')), 'The Round 1344 paragraph is header comment lines only');
      restored = restored.slice(0, first) + restored.slice(last);
      for (const [now, then] of SAVESIZE_1344_EDITS) {
        assert.equal(restored.split(now).length - 1, 1, 'One exact Round 1344 edit in SaveSize');
        restored = restored.replace(now, () => then);
      }
      round1344Budget = true;
    }
    for (const [now, then] of SAVESIZE_OWN_CLUB) {
      assert.equal(restored.split(now).length - 1, 1, 'One exact own club follow in SaveSize sections 6 and 8');
      restored = restored.replace(now, () => then);
    }
    ownClubFollow = true;
  } else if (source !== historical) {
    assert.equal(name, 'simClubManagerSlots.mjs', 'SaveSize remains the exact historical Git source');
    assert.equal(source.split(SLOT_IMPORT).length - 1, 1, 'One exact independent decoder import');
    assert.equal(source.split(SLOT_ADAPTER).length - 1, 1, 'One exact representation initializer');
    assert.equal(source.split(SLOT_INITIALIZER).length - 1, 0, 'The original initializer is replaced once');
    restored = source.replace(SLOT_IMPORT, '').replace(SLOT_ADAPTER, SLOT_INITIALIZER);
    representationAdapter = true;
    if (restored.includes(SLOT_BP_BUDGET)) {
      assert.equal(restored.split(SLOT_BP_BUDGET).length - 1, 1, 'One exact Release BP budget line');
      assert.equal(restored.split(SLOT_BP_FIRST).length - 1, 1, 'One exact Release BP header paragraph start');
      assert.equal(restored.split(SLOT_BP_LAST).length - 1, 1, 'One exact Release BP header paragraph end');
      const start = restored.indexOf(SLOT_BP_FIRST), end = restored.indexOf(SLOT_BP_LAST) + SLOT_BP_LAST.length;
      const block = restored.slice(start, end);
      assert(start < end && block.split('\n').length <= 11 && block.slice(0, -1).split('\n').every(line => line.startsWith(' *   ')),
        'The Release BP paragraph is header comment lines only');
      restored = restored.slice(0, start) + restored.slice(end);
      restored = restored.replace(SLOT_BP_BUDGET, () => SLOT_1311_BUDGET[0]);
    }
    if (restored.includes(SLOT_1311_BUDGET[0])) {
      assert.equal(restored.split(SLOT_1311_BUDGET[0]).length - 1, 1, 'One exact Round 1311 budget line');
      assert.equal(restored.split(SLOT_1311_FIRST).length - 1, 1, 'One exact Round 1311 header paragraph start');
      assert.equal(restored.split(SLOT_1311_LAST).length - 1, 1, 'One exact Round 1311 header paragraph end');
      const start = restored.indexOf(SLOT_1311_FIRST), end = restored.indexOf(SLOT_1311_LAST) + SLOT_1311_LAST.length;
      const block = restored.slice(start, end);
      assert(start < end && block.split('\n').length <= 9 && block.slice(0, -1).split('\n').every(line => line.startsWith(' *   ')),
        'The Round 1311 paragraph is header comment lines only');
      restored = restored.slice(0, start) + restored.slice(end);
      restored = restored.replace(SLOT_1311_BUDGET[0], () => SLOT_1311_BUDGET[1]);
      round1311Budget = true;
    }
  }
  assert.equal(restored, historical, 'Removing only the exact two additions restores the entire historical source');
  return { representationAdapter, sectionFiveHandover, ownClubFollow, round1311Budget, round1344Budget, measuredSha256: sha(source), restoredHistoricalSha256: sha(restored) };
}
/* The active save codec and the Slots seed repair expanded the real harnesses
   beyond budget edits. Each current comparison uses the exact published harness
   blob that introduced the new measurement. The original and control-input
   arms still use the historical comparison above. */
const MEASURED_HARNESSES = {
  'simClubManagerSaveSize.mjs': {
    ref: 'f4dcb8582347806242214f9383786a5ed4a868a1',
    blob: 'dfd9ddbebe8e6262333f7a597bb699a408ab8fc1',
  },
  'simClubManagerSlots.mjs': {
    ref: '584c7b8a9998a9eb1b14052227b88a3c4cf3e0d6',
    blob: '492ff33230ff14900ac9e2496e8e6b01488658e2',
  },
};
// The season-five parking exercise is after the budget and interleaving
// measurements. Check the reviewed delta independently of HEAD. It must keep
// both the old per-opponent assertion and the stronger ordered comparison.
function parkedMeetingContract(original, source, measuredRef) {
  const ref = '7c71d01b06beac87a1161595e6d80b5fd34156a0';
  const file = 'simClubManagerSlots.mjs';
  assert.equal(git(['rev-parse', ref + ':scripts/' + file]), 'b4240e90bf19f2bf29c0c01d5ae5d01d49e519dc');
  assert.equal(harnessSource(ref + '^', file), original, 'Parking change starts on the measured Slots harness');
  const ordered = harnessSource(ref, file);
  const prefix = original.indexOf('/* Second review: a save that has been played in,');
  assert(prefix > 0);
  assert.equal(ordered.slice(0, prefix), original.slice(0, prefix), 'Interleaving, seeds and budgets unchanged');
  const previous = original.match(/^    const last6 = .*\n    if \(last6\(back\).*\n/gm);
  assert.equal(previous?.length, 1, 'Exactly one original last-six check');
  const anchor = '    // Derive the expected contents independently, including the order';
  assert.equal(ordered.split(anchor).length, 2);
  assert.equal(source, ordered.replace(anchor, () => previous[0] + anchor), 'Both parking assertions and no other edits');
  return { ref: measuredRef, blob: '17accab0d84a6e068570d35e4c05b3c8550145fe', parkingRef: ref, original: MEASURED_HARNESSES[file] };
}
// Named academy slots have their own stable IDs. The fixture clock now
// intercepts only fallback IDs. Prove the change is confined to the loader
// before accepting the measured file, including its original parking checks.
function slotClockContract(original, source) {
  const file = 'simClubManagerSlots.mjs';
  const ref = 'db8bb623da672dc17ddee382e05b968cb63d063c';
  const before = git(['rev-parse', ref + '^']);
  const parked = harnessSource(before, file);
  const previous = parkedMeetingContract(original, parked, before);
  assert.equal(git(['rev-parse', before + ':scripts/' + file]), previous.blob);
  const start = '        let contents = readLF(file);\n';
  const end = "        return { contents, loader: 'ts', resolveDir: path.dirname(file) };";
  function clockBlock(text, digest) {
    assert.equal(text.split(start).length, 2, 'One Slots engine read');
    assert.equal(text.split(end).length, 2, 'One Slots engine return');
    const block = text.slice(text.indexOf(start) + start.length, text.indexOf(end));
    assert.equal(sha(block), digest, 'Exact Slots ID clock handling');
    return block;
  }
  const oldClock = clockBlock(parked, '022f007f8afb27ad8f05002d44e0917ed8420456ea71e969e63a26b4f8631c70');
  const newClock = clockBlock(source, '4205a19525add7ca1574851d598c1fe1a8891f50f44f6ff8e69452260b6e6331');
  assert.equal(source, parked.replace(oldClock, () => newClock), 'Only the Slots ID clock changed');
  const blob = '9132193997c47535ac195ec4a64635cb3e4de380';
  assert.equal(git(['rev-parse', ref + ':scripts/' + file]), blob);
  return { ref, blob, previous };
}
function currentHarnessContract(name, source) {
  let measuredRelease = MEASURED_HARNESSES[name];
  assert.equal(git(['rev-parse', `${measuredRelease.ref}:scripts/${name}`]), measuredRelease.blob,
    `Exact recorded current ${name} blob`);
  const original = harnessSource(measuredRelease.ref, name);
  if (source !== original) {
    if (name === 'simClubManagerSlots.mjs' && source.includes('function hasSeventhMeeting(rows)')) {
      measuredRelease = slotClockContract(original, source);
    } else return historicalHarnessContract(name, source);
  }

  const representationAdapter = name === 'simClubManagerSlots.mjs';
  if (representationAdapter) {
    assert.equal(source.split(SLOT_IMPORT).length - 1, 1, 'One exact independent decoder import');
    assert.equal(source.split(SLOT_ADAPTER).length - 1, 1, 'One exact representation initializer');
    assert.equal(source.split(SLOT_INITIALIZER).length - 1, 0, 'The original initializer is replaced once');
  }
  return { representationAdapter, measuredRelease, measuredSha256: sha(source), restoredHistoricalSha256: null };
}

const harnessBlobs = Object.fromEntries(['simClubManagerSaveSize.mjs','simClubManagerSlots.mjs'].map(name => {
  const original = git(['rev-parse', `${BASE}:scripts/${name}`]), current = git(['rev-parse', `${HEAD}:scripts/${name}`]);
  const contract = currentHarnessContract(name, harnessSource(HEAD, name));
  if (contract.measuredRelease) assert.equal(current, contract.measuredRelease.blob, 'Current harness is the exact recorded Git blob');
  else if (name === 'simClubManagerSaveSize.mjs' && !contract.sectionFiveHandover) assert.equal(current, original, 'Historical SaveSize Git blob stays unchanged');
  return [name, { original, current, ...contract }];
}));
fs.mkdirSync(OUT, { recursive: true });
const parent = path.join(ROOT, '.sim-control'); fs.mkdirSync(parent, { recursive: true });
const TEMP = fs.mkdtempSync(path.join(parent, 'manager-world-size-'));
const patches = [];
function replace(source, from, to, file) {
  const count = source.split(from).length - 1;
  assert.equal(count, 1, `One additive observer anchor in ${file}: ${from}`);
  assert.notEqual(from, to);
  const output = source.replace(from, to); assert.notEqual(output, source);
  patches.push({ file, from, to, count, effective: true, beforeSha256: sha(source), afterSha256: sha(output) });
  return output;
}
function heldSources() {
  const result = {};
  for (const relative of ['src/lib/clubManager.ts', 'src/lib/clubManagerWorldRoster.ts', 'src/lib/clubManagerEras.ts',
    'src/lib/clubManagerCalendar.ts', 'scripts/simClubManagerSaveSize.mjs', 'scripts/simClubManagerSlots.mjs',
    'scripts/qa/managerWorldSizeDiagnostic.mjs', 'scripts/qa/managerWorldRosterDigest.cjs', '.github/workflows/manager-world-size-diagnostic.yml', 'package.json', 'package-lock.json']) {
    const bytes = fs.readFileSync(path.join(ROOT, relative)); result[relative] = sha(bytes);
  }
  return result;
}
const before = heldSources();
const digestHelper = path.join(ROOT, 'scripts/qa/managerWorldRosterDigest.cjs');
const observer = path.join(TEMP, 'observer.cjs');
fs.writeFileSync(observer, String.raw`
const fs = require('node:fs'), path = require('node:path'), {createHash} = require('node:crypto'), {gzipSync} = require('node:zlib');
module.exports = (directory, label) => {
  fs.mkdirSync(directory, {recursive:true});
  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  let enabled = true, active = false, raw = Math.random, wrapped = null, draws = [], stream = null, phase = null, rows = [];
  const {decodePackedWorldRosterRecords:decodePackedRecords,expandPackedWorldRosterState:expandPackedState} = require('__DIGEST_HELPER__');
  const digestRows = [];
  const expanded = (state, expand = expandPackedState) => {
    const rawStateJson = JSON.stringify(state);
    const expanded = expand(state);
    const decodedRecords = expanded.worldRoster?.records ?? null;
    const payload = {raw:JSON.parse(rawStateJson),expanded,rawStateJson,expandedStateJson:JSON.stringify(expanded),decodedRecords,
      decodedJsonSha256:decodedRecords===null?null:sha(JSON.stringify(decodedRecords)),stream,phase,recordingActive:enabled,
      actionFrame:rows.length?rows[rows.length-1]:null,remainingDraws:draws.slice()};
    const bytes=Buffer.from(JSON.stringify(payload)),packed=gzipSync(bytes,{level:6});
    const folder=path.join(directory,'digest-sidecar');fs.mkdirSync(folder,{recursive:true});
    const file=String(digestRows.length).padStart(4,'0')+'-digest.json.gz';fs.writeFileSync(path.join(folder,file),packed);
    digestRows.push({file,sha256:sha(bytes),archiveSha256:sha(packed),bytes:bytes.length,archiveBytes:packed.length,recordingActive:enabled});
    fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify({label,scope:'Complete independent representation expansion before the unchanged historical ID renamer. Main draw cursor is untouched.',rows:digestRows},null,2));
    return expanded;
  };
  const measureRoster = state => {
    const ledger = state.worldRoster;
    const representation = ledger === undefined ? 'absent' : ledger?.packedRecords === undefined ? 'plain' : 'packed';
    let records = ledger?.records ?? [];
    try {
      if (ledger !== undefined && (!ledger || typeof ledger !== 'object' || Array.isArray(ledger) || !Array.isArray(ledger.records))) throw new Error('Invalid ledger envelope');
      if (representation === 'packed') {
        if (!Array.isArray(records) || records.length || typeof ledger.packedRecords !== 'string') throw new Error('Invalid packed envelope');
        records = decodePackedRecords(ledger);
      }
      if (!Array.isArray(records)) throw new Error('Records are not an array');
      return {representation,readable:true,count:records.length,
        ...(representation==='packed'?{decodedRecords:records,decodedJsonSha256:sha(JSON.stringify(records))}:{}),
        statuses:Object.fromEntries(['owned','released','retired'].map(status=>[status,{count:records.filter(r=>r.status===status).length,chars:JSON.stringify(records.filter(r=>r.status===status)).length}]))};
    } catch(error) {
      return {representation,readable:false,count:null,statuses:null,error:{name:error.name,message:error.message}};
    }
  };
  const measure = state => {
    if (!state || typeof state !== 'object' || Array.isArray(state)) return null;
    const text = JSON.stringify(state);
    return {club:state.clubName??null,season:state.season??null,worldSeed:state.worldSeed??null,chars:text.length,utf8Bytes:Buffer.byteLength(text),
      fields:Object.fromEntries(Object.entries(state).map(([key,value])=>{const text=JSON.stringify(value);return [key,text===undefined?null:{chars:text.length,utf8Bytes:Buffer.byteLength(text)}];})),
      roster:measureRoster(state)};
  };
  const manifest = () => fs.writeFileSync(path.join(directory,'observer.json'),JSON.stringify({label,scope:label.endsWith('SaveSize.mjs')?'the unchanged fifteen-season section1':'the unchanged alone/interleaved sections1+2',rows},null,2));
  const frame = (kind,value) => {
    if (!enabled) return;
    const drawCount=draws.length,bytes = Buffer.from(JSON.stringify({kind,stream,phase,value,draws})); draws=[];
    const name=String(rows.length).padStart(4,'0')+'-'+kind+'.json.gz',packed=gzipSync(bytes,{level:6});
    fs.writeFileSync(path.join(directory,name),packed);
    const states = value?.state?[measure(value.state)]:value?.fin?[measure(value.input),measure(value.fin),measure(value.next)]:[];
    rows.push({kind,phase,drawCount,file:name,bytes:bytes.length,sha256:sha(bytes),archiveBytes:packed.length,archiveSha256:sha(packed),states});manifest();
  };
  const reseed = context => {
    if (!enabled) return;
    if (draws.length) frame('between-streams',null);
    raw=Math.random;stream=context;draws=[];
    wrapped=()=>{const value=raw();draws.push(value);return value;};Math.random=wrapped;active=true;
  };
  return {expanded,phase:value=>{phase=value;},begin:()=>reseed({seedRule:process.env.SIM_SEED===undefined?'existing filename default':'existing SIM_SEED',simSeed:process.env.SIM_SEED??null}),reseed,frame,
    storage:value=>frame('whole-storage',{entries:value}),
    stop:()=>{if(draws.length)frame('tail',null);if(active&&Math.random===wrapped)Math.random=raw;enabled=false;manifest();}};
};
`.replace("__DIGEST_HELPER__", digestHelper.replaceAll("\\", "/")));
fs.copyFileSync(observer, path.join(OUT, 'observer.cjs'));
fs.copyFileSync(digestHelper, path.join(OUT, 'managerWorldRosterDigest.cjs'));
const observerStopControl = (() => {
  const directory = path.join(OUT, 'observer-stop-control'); fs.mkdirSync(directory, { recursive: true });
  const original = fs.readFileSync(observer, 'utf8');
  const from = '  const frame = (kind,value) => {\n    if (!enabled) return;\n';
  const to = '  const frame = (kind,value) => {\n';
  assert.equal(original.split(from).length - 1, 1, 'One effective observer stop guard');
  const fault = original.replace(from, to); assert.notEqual(fault, original);
  assert.equal(fault.split(to).length - 1, 1, 'One complete observer undo anchor');
  const undo = fault.replace(to, from); assert.equal(undo, original);
  const observations = {};
  const sourceHashes = {};
  const require = createRequire(import.meta.url);
  const read = output => {
    const manifest = JSON.parse(fs.readFileSync(path.join(output, 'observer.json'), 'utf8'));
    const files = fs.readdirSync(output).filter(name => name.endsWith('.json.gz')).sort();
    return { manifest, files: files.map(file => {
      const packed = fs.readFileSync(path.join(output, file)), raw = gunzipSync(packed);
      return { file, packedSha256: sha(packed), rawSha256: sha(raw), value: JSON.parse(raw) };
    }) };
  };
  const failures = observation => {
    const result = [];
    try { assert.equal(observation.manifest.rows.length, 1, 'Observer writes no frames after stop'); }
    catch (error) { assert(error instanceof assert.AssertionError); result.push('after-stop-frame'); }
    return result;
  };
  for (const [name, source] of [['healthy', original], ['fault', fault], ['undo', undo]]) {
    const file = path.join(directory, name + '-observer.cjs'), output = path.join(directory, name);
    fs.writeFileSync(file, source);
    const before = Math.random;
    const control = require(file)(output, 'stop-control/simClubManagerSlots.mjs');
    try {
      control.begin(); control.phase('before-stop');
      control.frame('season', { state: { clubName: 'Observer boundary', season: 1, held: { complete: true } } });
      control.stop(); assert.equal(Math.random, before, 'Stop restores the original random function');
      control.phase('after-stop');
      control.frame('season', { state: { clubName: 'Observer boundary', season: 2, held: { complete: true } } });
      observations[name] = read(output);
      sourceHashes[name] = { before: sha(source), after: sha(fs.readFileSync(file)) };
      assert.equal(sourceHashes[name].after, sourceHashes[name].before, 'Copied observer bytes stay held');
    } finally { control.stop(); assert.equal(Math.random, before); }
  }
  assert.deepEqual(failures(observations.healthy), []);
  assert.deepEqual(failures(observations.fault), ['after-stop-frame']);
  assert.deepEqual(failures(observations.undo), []);
  assert.deepEqual(observations.fault.files[0], observations.healthy.files[0], 'Fault keeps the whole active frame');
  assert.deepEqual(observations.fault.manifest.rows[0], observations.healthy.manifest.rows[0]);
  assert.equal(observations.fault.files.length, 2, 'Missing guard writes one real after-stop file');
  assert.equal(observations.fault.files[1].value.phase, 'after-stop');
  assert.equal(observations.fault.files[1].value.value.state.season, 2);
  assert.deepEqual(observations.fault.files[1].value.draws, [], 'After-stop file has no active draw capture');
  assert.deepEqual(observations.undo, observations.healthy, 'Undo restores the complete observation and file bytes');
  assert.equal(sha(fs.readFileSync(observer)), sha(original), 'Executed historical observer source stays held');
  const receipt = { scope: 'Copied observer stop boundary only, no application or zero-action draw claim',
    from, to, count: 1, effective: true, originalSha256: sha(original), faultSha256: sha(fault), undoSha256: sha(undo),
    exactFailures: ['after-stop-frame'], sourceHashes, observations };
  fs.writeFileSync(path.join(directory, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log('DIAGNOSTIC observer stop control: one effective after-stop frame, full undo and source bytes held');
  return { file: 'observer-stop-control/receipt.json', sha256: sha(fs.readFileSync(path.join(directory, 'receipt.json'))),
    effective: true, exactFailures: ['after-stop-frame'], sourceHeld: true };
})();
function digestExpansionControl(inputDirectory) {
  const directory = path.join(OUT, 'digest-expansion-control'); fs.mkdirSync(directory, { recursive: true });
  const originalHarness = harnessSource(BASE, 'simClubManagerSlots.mjs');
  const first = 'const GENERATED_ID = ', last = 'function diffKeys(';
  assert.equal(originalHarness.split(first).length - 1, 1); assert.equal(originalHarness.split(last).length - 1, 1);
  const start = originalHarness.indexOf(first), end = originalHarness.indexOf(last, start);
  assert(end > start, 'The unchanged complete historical digest block is bounded');
  const originalDigest = originalHarness.slice(start, end);
  const initializer = '  const { h2h, ...rest } = s;', adapted = '  const { h2h, ...rest } = __diagnostic.expanded(s);';
  assert.equal(originalDigest.split(initializer).length - 1, 1);
  const copiedDigest = originalDigest.replace(initializer, adapted);
  assert.equal(copiedDigest.replace(adapted, initializer), originalDigest, 'Only the declared representation initializer changes');
  fs.writeFileSync(path.join(directory, 'historical-slots.mjs'), originalHarness);
  fs.writeFileSync(path.join(directory, 'original-digest.js'), originalDigest);
  fs.writeFileSync(path.join(directory, 'adapted-digest.js'), copiedDigest);
  fs.copyFileSync(digestHelper, path.join(directory, 'managerWorldRosterDigest.cjs'));
  const manifestBytes = fs.readFileSync(path.join(inputDirectory, 'observer.json'));
  const manifest = JSON.parse(manifestBytes);
  const sourceBytes = fs.readFileSync(path.join(inputDirectory, 'observer-source.json'));
  const inputSource = JSON.parse(sourceBytes);
  assert.match(inputSource.ref, /^[0-9a-f]{40}$/, 'The measured input binds an exact Git commit');
  assert.equal(git(['rev-parse', `${inputSource.ref}^{tree}`]), inputSource.tree, 'The measured input tree is exact');
  assert.equal(inputSource.harness.file, 'scripts/simClubManagerSlots.mjs');
  assert.equal(historicalHarnessContract('simClubManagerSaveSize.mjs', harnessSource(inputSource.ref, 'simClubManagerSaveSize.mjs')).restoredHistoricalSha256,
    sha(harnessSource(BASE, 'simClubManagerSaveSize.mjs')), 'The measured input preserves the exact historical SaveSize source apart from its one section 5 addition');
  const measuredHarness = harnessSource(inputSource.ref, 'simClubManagerSlots.mjs');
  const inputHarnessContract = historicalHarnessContract('simClubManagerSlots.mjs', measuredHarness);
  assert.equal(inputSource.harness.normalizedOriginalSha256, sha(measuredHarness), 'The measured harness matches its actual Git source');
  assert.equal(inputSource.sourceManifest['scripts/simClubManagerSlots.mjs'], sha(measuredHarness), 'The archived harness source is exact');
  if (inputSource.harness.measuredFile !== undefined) {
    assert.equal(path.basename(inputSource.harness.measuredFile), inputSource.harness.measuredFile);
    assert.equal(fs.readFileSync(path.join(inputDirectory, inputSource.harness.measuredFile), 'utf8').replaceAll('\r\n', '\n'), measuredHarness,
      'The retained plain measured source matches its actual Git commit');
    assert.equal(inputSource.harness.representationAdapter, inputHarnessContract.representationAdapter);
    assert.equal(inputSource.harness.restoredHistoricalSha256, inputHarnessContract.restoredHistoricalSha256);
  }
  const inputCopies = path.join(directory, 'input'); fs.mkdirSync(inputCopies, { recursive: true });
  fs.writeFileSync(path.join(inputCopies, 'observer.json'), manifestBytes);
  fs.writeFileSync(path.join(inputCopies, 'observer-source.json'), sourceBytes);
  fs.writeFileSync(path.join(inputCopies, 'measured-input-slots.mjs'), measuredHarness);
  const executedBytes = fs.readFileSync(path.join(inputDirectory, inputSource.harness.retainedFile));
  assert.equal(path.basename(inputSource.harness.retainedFile), inputSource.harness.retainedFile);
  assert.equal(sha(executedBytes), inputSource.harness.compiledObserverSha256, 'The retained actually executed harness stays held');
  fs.writeFileSync(path.join(inputCopies, inputSource.harness.retainedFile), executedBytes);
  for (const name of ['stdout.log', 'stderr.log']) fs.copyFileSync(path.join(inputDirectory, name), path.join(inputCopies, name));
  const frames = [], inputFiles = [];
  for (const row of manifest.rows) {
    assert.equal(path.basename(row.file), row.file, 'Input frame is a basename');
    const packed = fs.readFileSync(path.join(inputDirectory, row.file)), raw = gunzipSync(packed);
    assert.equal(sha(packed), row.archiveSha256); assert.equal(sha(raw), row.sha256);
    assert.equal(packed.length, row.archiveBytes); assert.equal(raw.length, row.bytes);
    const value = JSON.parse(raw);
    assert.equal(value.kind, row.kind); assert.equal(value.phase, row.phase); assert.equal(value.draws.length, row.drawCount);
    fs.writeFileSync(path.join(inputCopies, row.file), packed);
    inputFiles.push({ file: row.file, sha256: sha(raw), archiveSha256: sha(packed), bytes: raw.length, archiveBytes: packed.length });
    if (value.kind === 'season') frames.push({ row, value });
  }
  assert.equal(frames.length, 65, 'All fixed active historical season frames remain present');
  const alone = frames.filter(frame => frame.value.phase === 'alone');
  const interleaved = frames.filter(frame => frame.value.phase === 'interleaved');
  assert.equal(alone.length, 20); assert.equal(interleaved.length, 45);
  const pairs = interleaved.slice(0, 20).map(frame => {
    const { career, season } = frame.value.stream;
    const matching = alone.filter(candidate => candidate.value.stream.career === career && candidate.value.stream.season === season);
    assert.equal(matching.length, 1, 'One original complete alone frame for each recorded switch');
    for (const candidate of [matching[0], frame]) {
      assert.equal(candidate.value.value.fin.season, season);
      assert.equal(candidate.value.value.fin.clubName, candidate.value.value.input.clubName);
      assert.equal(candidate.value.value.next.season, season + 1);
    }
    return { career, season, alone: matching[0], interleaved: frame };
  });
  const inputStateSha256 = sha(JSON.stringify(frames));
  const originalObserver = fs.readFileSync(observer, 'utf8');
  const from = '    const expanded = expand(state);', to = '    const expanded = JSON.parse(JSON.stringify(state));';
  assert.equal(originalObserver.split(from).length - 1, 1, 'One genuine representation expansion control');
  const faultObserver = originalObserver.replace(from, to); assert.notEqual(faultObserver, originalObserver);
  assert.equal(faultObserver.split(to).length - 1, 1);
  const undoObserver = faultObserver.replace(to, from); assert.equal(undoObserver, originalObserver);
  const observations = {}, sourceHashes = {}, require = createRequire(import.meta.url);
  const retained = (file, value) => {
    const bytes = Buffer.from(JSON.stringify(value)), packed = gzipSync(bytes, { level: 6 });
    fs.writeFileSync(path.join(directory, file), packed);
    return { file, sha256: sha(bytes), archiveSha256: sha(packed), bytes: bytes.length, archiveBytes: packed.length };
  };
  const failures = observation => {
    try { assert.equal(observation.same, 20, 'All whole decoded season digests match'); return []; }
    catch (error) { assert(error instanceof assert.AssertionError); return [{ group: 'decoded-slot-replay', name: error.name,
      message: error.message, actual: error.actual, expected: error.expected }]; }
  };
  for (const [name, source] of [['healthy', originalObserver], ['fault', faultObserver], ['undo', undoObserver]]) {
    const file = path.join(directory, name + '-observer.cjs'), output = path.join(directory, name);
    fs.writeFileSync(file, source);
    const control = require(file)(output, 'digest-control/simClubManagerSlots.mjs');
    const digest = new Function('__diagnostic', copiedDigest + '\nreturn digest;')(control);
    const draws = [], rawRandom = Math.random;
    const monitored = () => { const value = rawRandom(); draws.push(value); return value; };
    Math.random = monitored;
    const rows = [];
    try {
      for (const pair of pairs) {
        control.phase('alone'); const a = digest(pair.alone.value.value.fin);
        control.phase('interleaved'); const b = digest(pair.interleaved.value.value.fin);
        rows.push({ career: pair.career, season: pair.season, aloneFrame: pair.alone.row.file, interleavedFrame: pair.interleaved.row.file,
          aloneDigest: a, interleavedDigest: b, same: a === b,
          aloneRawStateSha256: sha(JSON.stringify(pair.alone.value.value.fin)), interleavedRawStateSha256: sha(JSON.stringify(pair.interleaved.value.value.fin)),
          aloneDraws: pair.alone.value.draws, interleavedDraws: pair.interleaved.value.draws });
      }
      const sidecar = JSON.parse(fs.readFileSync(path.join(output, 'digest-sidecar/manifest.json'), 'utf8'));
      assert.equal(sidecar.rows.length, 40, 'Both complete saved states are retained for all twenty pairs');
      observations[name] = { total: rows.length, same: rows.filter(row => row.same).length, draws, rows, sidecar };
      retained(name + '-observations.json.gz', observations[name]);
      sourceHashes[name] = { before: sha(source), after: sha(fs.readFileSync(file)) };
      assert.equal(sourceHashes[name].before, sourceHashes[name].after); assert.deepEqual(draws, [], 'The independent representation read consumes no random draw');
    } finally {
      Math.random = rawRandom; control.stop(); assert.equal(Math.random, rawRandom);
    }
  }
  assert.deepEqual(failures(observations.healthy), []);
  assert.deepEqual(failures(observations.fault).map(row => row.group), ['decoded-slot-replay']);
  assert(observations.fault.same < observations.healthy.same, 'The missing decode changes the actual complete comparison');
  console.log(`DIAGNOSTIC digest control on ${inputSource.ref}: healthy ${observations.healthy.same} of ${observations.healthy.total} pairs equal, missing decode ${observations.fault.same}, undo ${observations.undo.same}`);
  assert.deepEqual(failures(observations.undo), []);
  assert.deepEqual(observations.undo, observations.healthy, 'Full undo restores all complete digests, vectors, sidecars and inputs');
  assert.equal(sha(JSON.stringify(frames)), inputStateSha256, 'Every original complete state and draw vector stays unchanged');
  const receipt = { scope: 'Independent lossless representation expansion before the exact unchanged historical h2h exclusion and generated-ID renamer. No budget or original historical acceptance claim.',
    head: HEAD, tree: TREE, inputSource, inputHarnessContract, measuredHarnessSha256: sha(measuredHarness), measuredHarnessFile: 'input/measured-input-slots.mjs',
    inputFiles, inputStateSha256, executedHarnessSha256: sha(executedBytes), inputManifestSha256: sha(manifestBytes), inputSourceSha256: sha(sourceBytes),
    base: BASE, baseTree: BASE_TREE, historicalHarnessSha256: sha(originalHarness), originalDigestSha256: sha(originalDigest),
    adaptedDigestSha256: sha(copiedDigest), initializer, adapted, initializerCount: 1, digestRestorationExact: true,
    decoderSha256: sha(fs.readFileSync(digestHelper)), from, to, count: 1, effective: true, sourceHashes,
    originalSha256: sha(originalObserver), faultSha256: sha(faultObserver), undoSha256: sha(undoObserver),
    results: Object.fromEntries(Object.entries(observations).map(([name, observation]) => [name, { total: observation.total, same: observation.same,
      exactFailures: failures(observation), observation: { file: name + '-observations.json.gz', archiveSha256: sha(fs.readFileSync(path.join(directory, name + '-observations.json.gz'))) } }])) };
  fs.writeFileSync(path.join(directory, 'receipt.json'), JSON.stringify(receipt, null, 2));
  assert.equal(sha(fs.readFileSync(observer)), sha(originalObserver));
  console.log('DIAGNOSTIC decoded Slots: twenty complete pairs, effective missing-decode rejection and full undo');
  return { file: 'digest-expansion-control/receipt.json', sha256: sha(fs.readFileSync(path.join(directory, 'receipt.json'))),
    pairs: 20, activeFrames: 65, healthySame: 20, undoSame: 20, exactFaults: ['decoded-slot-replay'], effective: true };
}
const results = [];
let digestExpansion = null;
const selected = new Set(['src','scripts','package.json','package-lock.json','tsconfig.json','tsconfig.app.json','tsconfig.node.json',
  'vite.config.ts','vitest.config.ts','index.html','postcss.config.js','tailwind.config.ts']);
try {
  if (process.env.MANAGER_DIGEST_CONTROL_INPUT) {
    digestExpansion = digestExpansionControl(path.resolve(process.env.MANAGER_DIGEST_CONTROL_INPUT));
    const after = heldSources(); assert.deepEqual(after, before);
    fs.writeFileSync(path.join(OUT, 'digest-only-report.json'), JSON.stringify({ head: HEAD, tree: TREE, base: BASE, baseTree: BASE_TREE,
      scope: 'Retained-data representation control only. No new engine, budget or historical harness acceptance.', sourceBefore: before, sourceAfter: after, sourceHeld: true, observerStopControl, digestExpansion }, null, 2));
  } else {
  for (const [arm, ref] of [['original', BASE], ['current', HEAD], ['control-input', CONTROL_INPUT]]) {
    const directory = path.join(TEMP, arm); fs.mkdirSync(directory);
    const paths = git(['ls-tree', '--name-only', ref]).split('\n').filter(name => selected.has(name));
    assert(paths.includes('src') && paths.includes('scripts') && paths.includes('vitest.config.ts'));
    const archive = path.join(OUT, `${arm}-source.tar.gz`);
    execFileSync('git', ['archive','--format=tar.gz',`--output=${archive}`,ref,...paths], {cwd:ROOT});
    execFileSync('tar', ['-xzf',archive,'-C',directory], {cwd:ROOT});
    const sourceManifest = {};
    for (const relative of ['src/lib/clubManager.ts','src/lib/clubManagerEras.ts','src/lib/clubManagerCalendar.ts',
      'scripts/simClubManagerSaveSize.mjs','scripts/simClubManagerSlots.mjs','scripts/lib/seedRandom.mjs','package.json','package-lock.json',
      ...(arm==='current'?['scripts/qa/managerWorldRosterDigest.cjs']:[])]) {
      const bytes = fs.readFileSync(path.join(directory,relative)); sourceManifest[relative]=sha(bytes);
    }
    if (arm==='current') assert.equal(sourceManifest['scripts/qa/managerWorldRosterDigest.cjs'], sha(fs.readFileSync(digestHelper)),
      'The actual imported current decoder matches the held independent observer decoder');
    for (const name of arm==='control-input'?['simClubManagerSlots.mjs']:['simClubManagerSaveSize.mjs','simClubManagerSlots.mjs']) {
      const evidence = path.join(OUT,arm,name);fs.mkdirSync(evidence,{recursive:true});
      const file = path.join(directory,'scripts',name);
      const original = fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'); let source=original;
      const contract = arm === 'current' ? currentHarnessContract(name, original) : historicalHarnessContract(name, original);
      assert.equal(original, harnessSource(ref, name), 'The archived actual source matches its Git ref');
      fs.writeFileSync(path.join(evidence, 'measured-harness.mjs'), original);
      const prefix = `import {createRequire as __diagnosticRequire} from 'node:module';\nconst __diagnostic = __diagnosticRequire(import.meta.url)(${JSON.stringify(observer)})(${JSON.stringify(evidence)},${JSON.stringify(arm+'/'+name)});\n__diagnostic.begin();\n`;
      if (name==='simClubManagerSaveSize.mjs') {
        source=replace(source,'  let s = startCareer(club);','  let s = startCareer(club);\n  __diagnostic.frame(\'start\',{state:s});',arm+'/'+name);
        source=replace(source,'    const fin = finishSeason(s).state;','    const fin = finishSeason(s).state;\n    __diagnostic.frame(\'finished\',{state:fin});',arm+'/'+name);
        source=replace(source,'    s = startNextSeason(fin);','    s = startNextSeason(fin);\n    __diagnostic.frame(\'rollover\',{state:s});',arm+'/'+name);
        source=replace(source,"if (!snapForSection2) abort(","__diagnostic.stop();\nif (!snapForSection2) abort(",arm+'/'+name);
      } else {
        source=replace(source,'    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n  };\n}\n\nlet nudges = 0;',
          '    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n  };\n  __diagnostic.reseed({career,season});\n}\n\nlet nudges = 0;',arm+'/'+name);
        source=replace(source,'  saveCareer(startCareer(C.club, C.era, undefined, C.manager));',
          "  const __diagnosticStarted=startCareer(C.club,C.era,undefined,C.manager);\n  saveCareer(__diagnosticStarted);\n  __diagnostic.frame('start',{state:__diagnosticStarted});",arm+'/'+name);
        source=replace(source,'  mem = startCareer(C.club, C.era, undefined, C.manager);',
          "  mem = startCareer(C.club, C.era, undefined, C.manager);\n  __diagnostic.frame('start',{state:mem});",arm+'/'+name);
        source=replace(source,'const alone = [];',"__diagnostic.phase('alone');\nconst alone = [];",arm+'/'+name);
        source=replace(source,'let mem = null;',"__diagnostic.phase('interleaved');\nlet mem = null;",arm+'/'+name);
        source=replace(source,'function playOne(s) {','function playOne(s) {\n  const __diagnosticInput=JSON.parse(JSON.stringify(s));',arm+'/'+name);
        source=replace(source,'  return { fin: r.state, sum: r.summary, next: startNextSeason(r.state) };',
          "  const next = startNextSeason(r.state);\n  __diagnostic.frame('season',{input:__diagnosticInput,fin:r.state,sum:r.summary,next});\n  return { fin: r.state, sum: r.summary, next };",arm+'/'+name);
        source=replace(source,'const total = cmKeys.reduce((a, k) => a + bytesOf(k), 0);',
          "const total = cmKeys.reduce((a, k) => a + bytesOf(k), 0);\n__diagnostic.storage([...store.entries()]);\n__diagnostic.stop();",arm+'/'+name);
      }
      if (arm!=='original' && name==='simClubManagerSlots.mjs' && contract.representationAdapter) source=replace(source,SLOT_ADAPTER,
        '  const { h2h, ...rest } = __diagnostic.expanded(s, expandPackedWorldRosterState);',arm+'/'+name);
      source=prefix+source;fs.writeFileSync(file,source);
      fs.writeFileSync(path.join(evidence,name),source);
      fs.writeFileSync(path.join(evidence,'observer-source.json'),JSON.stringify({arm,ref,tree:git(['rev-parse',`${ref}^{tree}`]),sourceManifest,
        sourceArchive:{file:path.basename(archive),sha256:sha(fs.readFileSync(archive))},
        harness:{file:'scripts/'+name,retainedFile:name,measuredFile:'measured-harness.mjs',normalizedOriginalSha256:sha(original),
          restoredHistoricalSha256:contract.restoredHistoricalSha256,measuredRelease:contract.measuredRelease,representationAdapter:contract.representationAdapter,compiledObserverSha256:sha(source)},
        patches:patches.filter(row=>row.file===arm+'/'+name),observerFile:'../../observer.cjs',observerSha256:sha(fs.readFileSync(observer))},null,2));
      const run=spawnSync(process.execPath,[file],{cwd:directory,encoding:'utf8',maxBuffer:64*1024*1024,timeout:45*60*1000,
        env:{...process.env,CI:'1',FORCE_COLOR:'0',NO_COLOR:'1',CM_SLOTS_ARTIFACTS:path.join(evidence,'slots-receipts')}});
      fs.writeFileSync(path.join(evidence,'stdout.log'),run.stdout??'');fs.writeFileSync(path.join(evidence,'stderr.log'),run.stderr??'');
      const observed=fs.existsSync(path.join(evidence,'observer.json'))?JSON.parse(fs.readFileSync(path.join(evidence,'observer.json'),'utf8')):null;
      const result={arm,ref,name,status:run.status,signal:run.signal,error:run.error?{name:run.error.name,message:run.error.message}:null,
        observerRows:observed?.rows.length??0,finishedSeasons:observed?.rows.filter(row=>row.kind==='finished').length??0,
        slotSeasonFrames:observed?.rows.filter(row=>row.kind==='season').length??0,
        stdoutSha256:sha(run.stdout??''),stderrSha256:sha(run.stderr??''),
        ...(arm==='control-input'?{controlInputRedIsTheBudget:controlInputRedIsTheBudget(run.status,`${run.stdout??''}\n${run.stderr??''}`)}:{})};
      results.push(result);fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({head:HEAD,tree:TREE,base:BASE,baseTree:BASE_TREE,harnessBlobs,simSeed:process.env.SIM_SEED??null,
        scope:'diagnostic only, historical budget failures remain failures',sourceBefore:before,observerStopControl,digestExpansion,results,patches},null,2));
      console.log(`DIAGNOSTIC ${arm} ${name}: exit ${run.status}, ${result.finishedSeasons} finished size seasons, ${result.slotSeasonFrames} slot season frames`);
    }
  }
  digestExpansion = digestExpansionControl(path.join(OUT, 'control-input/simClubManagerSlots.mjs'));
  const after=heldSources();assert.deepEqual(after,before);
  assert.equal(results.length,5);assert(results.every(row=>row.error===null&&row.signal===null),'All diagnostic processes completed');
  for(const result of results){assert.equal(result.name==='simClubManagerSaveSize.mjs'?result.finishedSeasons:result.slotSeasonFrames,result.name==='simClubManagerSaveSize.mjs'?45:65,'All original/current fixed historical season frames retained');}
  /* Release AZ fix pass 4: the control-input arm's exit, held to its one known reason (see CONTROL_INPUT_RED). */
  const controlInputRuns = results.filter(row => row.arm === 'control-input');
  assert.equal(controlInputRuns.length, 1);
  assert.equal(controlInputRuns[0].controlInputRedIsTheBudget, true,
    'The control-input arm (Slots at 3ac21642) fails for its one known reason, the section 2 storage budget, and nothing else');
  const controlInputDir = path.join(OUT, 'control-input', 'simClubManagerSlots.mjs');
  const controlInputOutput = `${fs.readFileSync(path.join(controlInputDir, 'stdout.log'), 'utf8')}\n${fs.readFileSync(path.join(controlInputDir, 'stderr.log'), 'utf8')}`;
  assert(controlInputOutput.includes(CONTROL_INPUT_SECTION_ONE) && controlInputOutput.includes(CONTROL_INPUT_RED), 'The doctored copies below start from the real output');
  const doctoredRefused = [
    controlInputRedIsTheBudget(1, `${controlInputOutput}\n  FAIL: a second failure`),
    controlInputRedIsTheBudget(0, controlInputOutput),
    controlInputRedIsTheBudget(1, controlInputOutput.replaceAll(CONTROL_INPUT_SECTION_ONE, '19 of 20 season digests identical to the career played alone')),
  ];
  assert.deepEqual(doctoredRefused, [false, false, false], 'The control-input reason check refuses a second failure, a clean exit and a broken section 1');
  console.log('DIAGNOSTIC control-input red: the section 2 storage budget alone (the ledger before the prune); a second failure, a clean exit and a broken section 1 are each refused');
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({head:HEAD,tree:TREE,base:BASE,baseTree:BASE_TREE,harnessBlobs,simSeed:process.env.SIM_SEED??null,
    scope:'diagnostic only, historical budget failures remain failures',sourceBefore:before,sourceAfter:after,sourceHeld:true,observerStopControl,digestExpansion,results,patches},null,2));
  console.log('DIAGNOSTIC complete: original and recorded current budgets, full raw states, storage and unfiltered action vectors retained');
  }
} finally {
  assert.equal(path.dirname(fs.realpathSync(TEMP)),fs.realpathSync(parent));
  assert(path.basename(TEMP).startsWith('manager-world-size-'));
  fs.rmSync(TEMP,{recursive:true,force:true});
}
