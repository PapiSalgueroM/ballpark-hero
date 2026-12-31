/* Manager persistence and private trajectories: complete retained outcomes against the original engine (b6eb78e7, the kit's BASE since Release AZ).
   Run remotely with MANAGER_WORLD_CONTINUITY_CONTROL=all for thirteen effective copied faults.
   This does not change historical fixtures or certify unrelated historical source fences. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { integrated, BASE, BASE_TREE, HEAD, TREE, ROOT, clone, sha, sourceHashes, writeEvidence, uniquePatch, tape, loadEngine } from './qa/managerWorldContinuityKit.mjs';
import { PRE_AZ_ANCHOR, PRE_AZ_RULE } from './lib/cmOwnClubMarket1339.mjs';
import { withoutAiMoves } from './lib/cmNoAiMoves1344.mjs';
import { withoutAdoption } from './lib/cmNoAdoption1508.mjs';
import { withoutMadeUpNations } from './lib/cmNoMadeUpNations1520.mjs';
import { worldReadsAge1600, curve1Files1600 } from './lib/cmCurve1World1600.mjs';

/* Round 1600 (2026-10-30), the bridge for this kit pinned to an old engine: that round put today's world on curve 2
   (the age read at load, the level kept as lv, and the past seasons read the same way), which the pinned engine
   cannot read, so the current arm loads the world before the flip (scripts/lib/cmCurve1World1600.mjs: the four
   modern data files rebuilt from this tree's own and the past seasons' switch off, on which the current engine
   reads no age). Without it the inactive group's first comparison differs in nearly every man's age and rating,
   and node's assertion message for two whole career states that far apart took more memory than a GitHub runner
   has (r1600-h5b to r1600-h5h: the run step killed, nothing published). With the data files alone the modern
   inputs of the inactive group played exactly as main's engine and the era ones did not (r1600-h5k); with the
   switch too, see the proof named in the round's report. */
const CURVE1_1600 = !integrated && worldReadsAge1600(ROOT) ? (f => ({ 'src/lib/clubManagerEras.ts': f.clubManagerEras, 'src/data/clubManagerRosters.ts': f.clubManagerRosters,
  'src/data/clubManagerALeague2026.ts': f.clubManagerALeague2026, 'src/data/clubManagerRussia2026.ts': f.clubManagerRussia2026,
  'src/data/clubManagerFreeAgents2026.ts': f.clubManagerFreeAgents2026 }))(curve1Files1600(ROOT)) : {};

const OUT = path.resolve(process.env.MANAGER_WORLD_CONTINUITY_ARTIFACTS || '.tmp-fx/manager-world-continuity');
const CONTROL = process.env.MANAGER_WORLD_CONTINUITY_CONTROL || '';
const CORE = 'src/lib/clubManager.ts';
const LEDGER = 'src/lib/clubManagerWorldRoster.ts';
const ERAS = 'src/lib/clubManagerEras.ts';
const CONTROLS = {
  // A temporary loan now reserves its own roster entry. Remove only the
  // permanent purchase write and keep that loan path intact in the fault.
  purchase: { file: CORE, ...(integrated
    ? { from: 'const signed = recordActualRosterTransfer(state, player, mp.club, state.clubName, purchaseKind);', to: 'const signed = state;' }
    : { from: "return loan ? state : recordActualRosterTransfer(state, player, mp.club, state.clubName, 'permanent');", to: 'return state;' }),
    fails: ['buy-job', 'year-away', 'sale', 'release'] },
  ownership: { file: LEDGER, from: "if (record && (record.owner !== club || record.status !== 'owned')) { changed = true; return false; }", to: 'if (false && record) { changed = true; return false; }', fails: ['identity', 'buy-job', 'year-away', 'sale', 'option', 'release'] },
  snapshot: { file: LEDGER, from: 'if (![...updates].some(([key, player]) => {', to: 'if (true || ![...updates].some(([key, player]) => {', fails: ['buy-job', 'year-away'] },
  stale: { file: CORE, from: "if (!held.records.some(record => record.year < year && record.status !== 'retired')) return career;", to: 'if (true) return career;', fails: ['year-away', 'sale', 'option', 'refresh', 'storage'] },
  sale: { file: CORE, ...(integrated
    ? { from: "const moved = recordActualRosterTransfer(state, sold, career.clubName, bid.club, saleKind);", to: 'const moved = state;' }
    : { from: "return recordActualRosterTransfer(state, p, career.clubName, bid.club, 'permanent');", to: 'return state;' }),
    fails: ['sale'] },
  option: { file: CORE, ...(integrated
    ? { from: "const moved = from === 'his club' ? state : recordActualRosterTransfer(state, bought, from, state.clubName, purchaseKind);", to: 'const moved = state;' }
    : { from: "return from === 'his club' ? state : recordActualRosterTransfer(state, bought, from, state.clubName, 'permanent');", to: 'return state;' }),
    fails: ['option'] },
  release: { file: CORE, from: "const recorded = recordActualRosterTransfer(next, p, career.clubName, null, 'release');", to: 'const recorded = next;', fails: ['release'] },
  identity: { file: LEDGER, from: 'return player.name === origin.name && bornNear(year - player.age, origin.birthYear, near);',
    to: 'return player.name === origin.name && player.position === origin.position && bornNear(year - player.age, origin.birthYear, near);', fails: ['identity'] },
  seed: { file: ERAS, ...(integrated
    ? { from: "const key = `${trajectoryEra}${edition}|${y}${seed === undefined ? '' : `|seed:${seed}`}`;", to: 'const key = `${trajectoryEra}${edition}|${y}`;' }
    : { from: "const key = `${trajectoryEra}|${y}${seed === undefined ? '' : `|seed:${seed}`}`;", to: 'const key = `${trajectoryEra}|${y}`;' }),
    fails: ['seeded-world'] },
  draw: { file: CORE, from: "const random = keyedRng(`world-roster|${worldSeedOf(career) ?? 'legacy'}|${record.key}|${next}`);", to: 'const random = Math.random;', fails: ['refresh', 'storage'] },
  entropy: { file: CORE, from: String.raw`const entropy = JSON.stringify([state.eraId, state.startYear, state.clubName,
      state.manager ? [state.manager.name, state.manager.nationality, state.manager.background, state.manager.style] : null,
      state.squad.map(p => [p.name, p.position, p.age, p.rating, p.potential]),
      [state.academy?.recruitment, state.academy?.coaching, state.academy?.facilities,
        state.academy?.prospects.map(p => [p.name, p.position, p.age, p.rating, p.potential])]]);`,
    to: 'const entropy = JSON.stringify([state.eraId, state.startYear, state.clubName, state.manager, state.squad, state.academy]);', fails: ['constructors'] },
  newborn: { file: ERAS, from: 'return { ...next, v: Math.max(0.2, Math.round(rawCurveValue(next.r, next.a) * scale * 10) / 10) };',
    to: 'return { ...next, ...(pl.g && pl.since === year - 1 ? { potential: undefined } : {}), v: Math.max(0.2, Math.round(rawCurveValue(next.r, next.a) * scale * 10) / 10) };', fails: ['seeded-world'] },
  // An inactive input can now release players over the summer. Disabling
  // all packing also corrupts those baseline saves. The integrated fault
  // packs only entirely inactive rosters, leaving a mixed ledger unpacked.
  // The historic copy still removes the complete packing operation.
  storage: { file: LEDGER, ...(integrated
    ? { from: "if (!state.records.some(record => record.status !== 'owned')) return state;",
        to: "if (!state.records.every(record => record.status !== 'owned')) return state;" }
    : { from: "  const packedRecords = compressToUTF16(encodeRows(state.records));\n  return { ...state, records: [], packedRecords, packedFormat: 'rows-v1' };", to: '  return state;' }), fails: ['storage'] },
};
if (CONTROL && CONTROL !== 'all' && !CONTROLS[CONTROL]) throw new Error(`Unknown manager control ${CONTROL}`);
const GROUPS = ['inactive', 'constructors', 'identity', 'buy-job', 'year-away', 'sale', 'option', 'release', 'refresh', 'seeded-world', 'storage'];
const before = sourceHashes();
const equal = (actual, expected, message) => assert.deepEqual(clone(actual), clone(expected), message);
const fictionalPlayer = (patch = {}) => ({ id: 'recorded-forward', name: 'Recorded Forward', position: 'ST', rating: 78,
  age: 24, fitness: 90, morale: 78, injuryWeeks: 0, suspendedMatches: 0, isYouth: false,
  seasonGoals: 0, seasonAssists: 0, potential: 85, contractYears: 4, wage: 80, generated: true, ...patch });
function synthetic(player = fictionalPlayer()) {
  return { saveVersion: 3, clubName: 'Buyer Club', startYear: 2026, eraId: 'now', season: 1, squad: [player],
    budget: 100, goneNames: [], transferLog: [], history: [], pendingSummary: null };
}
function actualStart(B, club = 'Everton', era = 'now', seed = 7301) {
  const started = tape(seed, () => B.cm.startCareer(club, era));
  return { ...started.value, budget: 9999, wageCap: 9999, transferWindow: 'summer' };
}
function offerFor(B, c, source = 'Arsenal') {
  const offer = B.cm.buildMarket(c).find(p => p.club === source && p.age < 27 && p.position !== 'GK');
  assert.ok(offer, `Actual market has a ${source} nonkeeper under27`); return offer;
}
function signedPlayer(c, name) { const p = c.squad.find(p => p.name === name); assert.ok(p, `Actual squad contains ${name}`); return p; }
function tracked(B, c, key) {
  const ledger = B.ledger.readWorldRoster(c); assert.ok(ledger, 'Actual complete ownership ledger is active');
  const record = ledger.records.find(r => r.key === key); assert.ok(record, 'Actual player has one certified ownership record'); return record;
}
function frame(frames, label, input, action, seed = 8127, forced) {
  const held = clone(input);
  const result = tape(seed, action, forced);
  frames.push({ label, input: held, inputAfter: clone(input), output: clone(result.value), draws: result.draws });
  return result.value;
}
function join(B, c, destination, frames) {
  let s = frame(frames, 'apply', c, () => B.cm.applyForJob(c, destination), 3001, 0);
  assert.ok(s, 'Actual application opens');
  for (let n = 0; n < 20 && s.jobHunt?.open?.status === 'pending'; n++) {
    const old = s;
    s = frame(frames, 'application-match', old, () => B.cm.playNextEntry(old, { skipHalftime: true, noCoach: true }), 3100 + n, 0.6).state;
  }
  assert.equal(s.jobHunt?.open?.status, 'accepted', 'Actual stored roll receives an acceptance');
  const departed = clone(s);
  const next = frame(frames, 'join-now', s, () => B.calendar.joinClubNow(s), 3201, 0.6);
  assert.ok(next, 'Accepted actual job joins now'); assert.equal(next.clubName, destination);
  return { next, departed };
}
function fullSeason(B, c, frames, seed) {
  let s = c; let complete = false;
  for (let n = 0; n < 160; n++) {
    const old = s;
    const played = frame(frames, 'actual-calendar-match', old, () => B.cm.playNextEntry(old, { skipHalftime: true, noCoach: true }), seed + n);
    s = played.state;
    if (played.kind === 'seasonOver') { complete = true; break; }
  }
  assert.ok(complete, 'Actual complete calendar reaches seasonOver');
  return frame(frames, 'finish-season', s, () => B.cm.finishSeason(s), seed + 200).state;
}
function reload(B, c, frames) {
  B.store.clear(); const input = clone(c);
  const first = frame(frames, 'save-and-first-load', input, () => {
    assert.equal(B.cm.saveCareer(input), true);
    const beforeBytes = [...B.store.entries()]; const loaded = B.cm.loadCareer(); assert.ok(loaded);
    return { input, beforeBytes, loaded, afterBytes: [...B.store.entries()] };
  });
  equal(first.loaded.worldRoster, c.worldRoster, 'First genuine loader retains complete ledger');
  assert.equal(first.loaded.worldSeed, c.worldSeed, 'First genuine loader retains seed');
  assert.equal(B.cm.saveCareer(first.loaded), true);
  const bytes = [...B.store.entries()]; const second = B.cm.loadCareer();
  assert.equal(B.cm.saveCareer(second), true); equal([...B.store.entries()], bytes, 'Second load/save is byte-exact');
  frames.push({ label: 'stable-second-reload', input: clone(first.loaded), output: clone(second), bytes }); return second;
}
/* Round 1331, the bridge for a kit pinned to an old engine (b6eb78e7): since that round a match plays its league and
   season's substitution rule and the press at the whistle reads the next fixture, which the pinned engine does not
   know. The current arm's match (bridge) is played with matchRules 'base', the old engine for subs and press by
   construction (scripts/simCmSubs.mjs section legacy proves it byte for byte), and the key comes off its state
   before anything is compared; the save and the summer never carry it. */
function neutral(B, input, bridge = false) {
  const c = clone(input); B.store.clear();
  const reads = { market: B.cm.buildMarket(c), opponent: B.cm.oppRosterFor(c, 'Arsenal'), year: B.cm.worldYear(c) };
  const match = B.cm.playNextEntry(bridge ? { ...clone(c), matchRules: 'base' } : clone(c), { skipHalftime: true, noCoach: true });
  if (bridge && match.state && 'matchRules' in match.state) delete match.state.matchRules;
  /* Round 1335: and the summer too, since 'base' now also plays the season rules from before that round
     (legacySeason: the opening, the kitty), which the pinned engine does not know either. */
  const summer = B.cm.startNextSeason(bridge ? { ...clone(c), matchRules: 'base' } : clone(c));
  if (bridge && 'matchRules' in summer) delete summer.matchRules;
  /* Round 1502: a summer outside the Champions League opens the one it watches (worldComps, drawing nothing),
     which the pinned engine does not know: it comes off the current arm's summer too. */
  if (bridge && 'worldComps' in summer) delete summer.worldComps;
  assert.equal(B.cm.saveCareer(c), true); const loaded = B.cm.loadCareer();
  /* Release BJ's join (Round BJG): and since Round 1502 a save from before the watched competition opens it as it
     loads (repairWorldUcl, writing nothing back), which the pinned engine does not know either: it comes off the
     current arm's loaded state the same way, never off the save or the storage compared beside it. */
  if (bridge && loaded && 'worldComps' in loaded) delete loaded.worldComps;
  return { reads, match, summer, loaded, storage: [...B.store.entries()] };
}
async function arm(control) {
  const directory = path.join(OUT, control || 'healthy'); fs.mkdirSync(directory, { recursive: true });
  /* Round 1339, the bridge: since that round no career's market lists a man at the club you manage, seeded or not,
     and the original engine (before AZ) listed them in every career, so the inactive group's summer (the board's
     asks and the feed read the market) parts without it. The original arm carries that one rule
     (scripts/lib/cmOwnClubMarket1339.mjs, its receipt in originalPatches). Its prep engine is this arm too, so the
     inactive input is a start the rule never moves (the start moment ranks every own club man past 1150, Round
     1339's section 5), not a byte for byte old save. */
  const A = await loadEngine({ original: true, label: `${control || 'healthy'}-original`, patch: (file, source, receipts) =>
    integrated ? withoutAiMoves(source, file) :
    file === CORE ? uniquePatch(source, PRE_AZ_ANCHOR, PRE_AZ_RULE, file, receipts) : source });
  const defect = CONTROLS[control];
  /* Round 1344, the bridge for this kit pinned to an old engine: since that round a seeded career records every deal
     between two other clubs, from its opening window on, which the pinned engine never did. The current arm carries
     scripts/lib/cmNoAiMoves1344.mjs (fail closed: it throws unless its five anchors stand once), so what this kit
     compares is everything else; simCmWorldMoves section 8 proves the bridge leaves the head equal to the round's base. */
  const B = await loadEngine({ label: control || 'healthy', patch: (file, source, receipts) => {
    /* Round 1508: and the adoption of a career with no seed at its next summer (scripts/lib/cmNoAdoption1508.mjs,
       fail closed), which the pinned engine never did: the inactive group rolls such careers into a summer.
       Round 1520: and made up men's countries, the board's count of them and the marks that travel with them
       (scripts/lib/cmNoMadeUpNations1520.mjs, fail closed), which the pinned engine never had; simCmMadeUpNations
       section 7 proves that cut plays as its base. */
    // Both integrated engines already know the ownership ledger. Keep the
    // original isolation of AI trades so a player purchase is the first entry.
    // The modern pair uses the shipped ages, countries and competition rules.
    const bridged = integrated ? withoutAiMoves(source, file) : withoutMadeUpNations(withoutAdoption(withoutAiMoves(CURVE1_1600[file] ?? source, file), file), file);
    return defect && file === defect.file ? uniquePatch(bridged, defect.from, defect.to, file, receipts) : bridged;
  } });
  const originalEngine = A; const currentEngine = B;
  const report = { head: HEAD, tree: TREE, base: BASE, baseTree: BASE_TREE, control, groups: [], failures: [],
    originalLoaded: A.loaded, currentLoaded: B.loaded, originalBundle: A.bundleSha256, currentBundle: B.bundleSha256,
    originalScopes: A.scopes, currentScopes: B.scopes,
    patches: B.receipts, originalPatches: A.receipts, sourceBefore: before, evidence: {}, counts: {}, measurement: null };
  async function group(id, action) {
    const observations = []; let error = null;
    try { await action(observations); } catch (caught) { error = caught; }
    report.evidence[id] = writeEvidence(directory, id, observations);
    report.groups.push({ id, passed: error === null });
    if (error) report.failures.push({ id, name: error.name, message: error.message, stack: error.stack });
    console.log(`${error ? 'FAIL' : 'PASS'} [${control || 'healthy'}] ${id}${error ? `: ${error.message}` : ''}`);
  }
  await group('inactive', async observations => {
    let pairs = 0;
    for (const [club, era] of [['Everton', 'now'], ['Barcelona', 'now'], ['Everton', 'era2010'], ['PSG', 'era2015']]) {
      for (const seed of [17, 311, 1237]) for (const malformed of [false, true]) {
        const label = `${control || 'healthy'}-inactive-${pairs}`;
        const prep = await A.fresh(label + '-prep');
        const original = await A.fresh(label + '-original'); const candidate = await B.fresh(label + '-current');
        const preparation = tape(seed, () => prep.cm.startCareer(club, era));
        const base = clone(preparation.value);
        // Construct the same absent and malformed inputs on both arms. Never
        // remove fields from the results, serialized saves or random tapes.
        if (integrated) {
          assert.ok(Number.isSafeInteger(base.worldSeed));
          delete base.worldSeed;
          if (base.worldRoster) {
            assert.deepEqual(base.worldRoster, { version: 1, eraId: era, records: [], curve: 2 });
            delete base.worldRoster;
          }
        }
        const input = malformed ? { ...base, worldRoster: { version: 9, records: ['held invalid data'] }, worldSeed: -1 } : base;
        const old = tape(seed + 1, () => neutral(original, input));
        const current = tape(seed + 1, () => neutral(candidate, input, !integrated));
        observations.push({ club, era, seed, malformed, scopes: { preparation: label + '-prep', original: label + '-original', current: label + '-current' },
          preparation: clone(preparation), input: clone(input), original: clone(old), current: clone(current) });
        equal(current.value, old.value, 'Entire inactive AR result and saved bytes match');
        equal(current.draws, old.draws, 'Entire inactive AR action draw vector matches'); pairs++;
      }
    }
    report.counts.inactivePairs = pairs; assert.equal(pairs, 24);
  });
  await group('constructors', async observations => {
    let pairs = 0;
    for (const club of ['Everton', 'Barcelona']) for (const seed of [17, 311, 1237]) {
      const label = `${control || 'healthy'}-constructor-${pairs}`;
      const originalScope = await A.fresh(label + '-original'), currentScope = await B.fresh(label + '-current'), replayScope = await B.fresh(label + '-replay');
      const original = tape(seed, () => originalScope.cm.startCareer(club)); const current = tape(seed, () => currentScope.cm.startCareer(club));
      const again = tape(seed, () => replayScope.cm.startCareer(club));
      const clockBefore = currentScope.clock.now();
      const noise = tape(seed + 7301, () => currentScope.cm.startCareer('Real Madrid'));
      let interleaved;
      try {
        currentScope.clock.setNow(clockBefore + 86400000);
        interleaved = tape(seed, () => currentScope.cm.startCareer(club));
      } finally { currentScope.clock.setNow(clockBefore); }
      observations.push({ club, seed, scopes: { original: label + '-original', current: label + '-current', replay: label + '-replay' },
        clock: { before: clockBefore, interleaved: clockBefore + 86400000, restored: currentScope.clock.now() },
        original: clone(original), current: clone(current), again: clone(again), noise: clone(noise), interleaved: clone(interleaved) });
      pairs++;
    }
    report.counts.constructorPairs = pairs; report.counts.constructorInterleaves = pairs; assert.equal(pairs, 6);
    for (const row of observations) {
      const { original, current, again, interleaved } = row;
      assert.ok(Number.isSafeInteger(current.value.worldSeed) && current.value.worldSeed >= 0 && current.value.worldSeed <= 0xffffffff);
      /* Round 1335: a new career opens at BOARD_FRESH, which the pinned engine does not know: compared at the old 60.
         Round 1502: and a club outside the Champions League opens the one it watches (worldComps), which the pinned
         engine does not know either and which draws nothing (the draws are compared below): the key comes off the
         current arm before the comparison, never off the career it plays on. */
      const currentAsPinned = integrated ? current.value : { ...current.value, boardConfidence: 60 };
      if (!integrated) delete currentAsPinned.worldComps;
      else equal(current.value, original.value, 'Integrated constructors agree on every field, including seed');
      equal(currentAsPinned, { ...original.value, worldSeed: current.value.worldSeed }, 'Fresh constructor changes only the declared held seed');
      equal(current.draws, original.draws, 'Fresh seed uses no extra global draw'); equal(again, current, 'Fresh seed and whole constructor replay exactly');
      assert.equal(row.clock.restored, row.clock.before, 'Each VM clock is restored after the interleaved witness');
      assert.notDeepEqual(interleaved.value.academy.candidates.map(p => p.id), current.value.academy.candidates.map(p => p.id), 'Actual constructor candidate IDs changed across the held clock and other career');
      equal(interleaved.draws, current.draws, 'Same-module interleaving retains the entire constructor draw vector');
      assert.equal(interleaved.value.worldSeed, current.value.worldSeed, 'Same-module careers and clocks do not change the saved world seed');
    }
  });
  await group('identity', observations => {
    const c = synthetic(); const input = clone(c);
    const owned = B.ledger.recordWorldRosterTransfer(c, { player: c.squad[0], from: 'Source Club', to: c.clubName, kind: 'permanent', since: 0 });
    const key = JSON.stringify(['now', 'Source Club', 'Recorded Forward', 'ST', 2002, 0]);
    const retrained = { ...owned, season: 2, squad: [{ ...owned.squad[0], age: 25, position: 'CAM', rating: 83 }] };
    const snapshot = B.ledger.snapshotWorldRosterClub(retrained, c.clubName);
    const sold = B.ledger.recordWorldRosterTransfer(snapshot, { player: snapshot.squad[0], from: c.clubName, to: 'Second Buyer', kind: 'permanent' });
    const unknown = { ...c, squad: [{ ...c.squad[0], worldRosterKey: 'unknown' }] };
    const heldUnknown = B.ledger.recordWorldRosterTransfer(unknown, { player: unknown.squad[0], from: 'Source Club', to: c.clubName, kind: 'permanent' });
    const absent = B.ledger.worldRosterClub(c, 'Source Club', c.squad);
    const source = B.ledger.worldRosterClub(sold, 'Source Club', [{ ...c.squad[0], age: 25 }]);
    observations.push({ input, owned, retrained, snapshot, sold, unknown, heldUnknown, absent, source });
    assert.equal(tracked(B, sold, key).owner, 'Second Buyer'); assert.equal(tracked(B, sold, key).origin.position, 'ST');
    assert.equal(tracked(B, sold, key).player.position, 'CAM'); assert.equal(source.length, 0, 'Original club excludes retrained identity');
    equal(c, input, 'Whole identity input is unchanged'); equal(heldUnknown, unknown); equal(absent, c.squad);
    const released = B.ledger.recordWorldRosterTransfer(sold, { player: tracked(B, sold, key).player, from: 'Second Buyer', to: null, kind: 'release' });
    const signed = B.ledger.recordWorldRosterTransfer({ ...released, clubName: 'Third Buyer' }, { player: tracked(B, released, key).player, from: null, to: 'Third Buyer', kind: 'permanent' });
    observations.push({ released, signed }); assert.equal(tracked(B, signed, key).owner, 'Third Buyer');
  });
  await group('buy-job', async frames => {
    const A = await originalEngine.fresh(`${control || 'healthy'}-buy-original`), B = await currentEngine.fresh(`${control || 'healthy'}-buy-current`);
    const originalPrelude = tape(7301, () => A.cm.startCareer('Everton', 'now'));
    const c = actualStart(B); const offer = offerFor(B, c);
    frames.push({ label: 'symmetric-original-constructor-prelude', output: clone(originalPrelude) });
    const original = tape(4021, () => A.cm.buyPlayer(clone(c), clone(offer)));
    const signed = frame(frames, 'actual-buy', c, () => B.cm.buyPlayer(c, offer), 4021); assert.ok(signed);
    const p = signedPlayer(signed, offer.name); assert.ok(p.worldRosterKey, 'Actual buy assigns permanent identity');
    const key = JSON.stringify(['now', offer.club, p.name, p.position, 2026 - p.age, 0]);
    const oldPlayer = signedPlayer(original.value, p.name); const expectedPlayer = { ...oldPlayer, worldRosterKey: key };
    const expected = { ...original.value, squad: original.value.squad.map(player => player.id === oldPlayer.id ? expectedPlayer : player),
      worldRoster: { version: 1, eraId: 'now', records: [{ key, origin: { club: offer.club, name: p.name, position: p.position, birthYear: 2026 - p.age, since: 0 }, owner: c.clubName, status: 'owned', year: 2026, player: expectedPlayer }] } };
    frames.push({ label: 'independent-original-buy', output: clone(original), expected: clone(expected) });
    if (integrated) {
      equal(c.worldRoster, { version: 1, eraId: 'now', records: [], curve: 2 }, 'Modern start retains the age curve');
      expected.worldRoster.curve = 2;
      equal(original.value, expected, 'The independent purchase retains its age curve and exact ownership record');
    }
    equal(signed, expected, 'Actual buy preserves every original field except the declared ownership metadata');
    const destination = B.cm.applyTargets(signed).find(t => t.club !== offer.club && t.club !== c.clubName).club;
    const away = join(B, signed, destination, frames); const departing = signedPlayer(away.departed, p.name);
    equal(tracked(B, away.next, key).player, departing, 'Actual departure stores the complete played player');
    assert.equal(B.cm.worldRosterFor(away.next, offer.club).some(x => x.n === p.name), false, 'Seller never regains the player');
    assert.equal(B.cm.buildMarket(away.next).find(x => x.name === p.name)?.club, c.clubName);
    const loaded = reload(B, away.next, frames); const returned = join(B, loaded, c.clubName, frames).next;
    assert.equal(returned.squad.filter(x => x.worldRosterKey === key).length, 1, 'Actual rejoin retains one permanent player');
    assert.equal(B.cm.oppRosterFor(returned, offer.club).some(x => x.n === p.name), false);
  });
  await group('year-away', frames => {
    const c = actualStart(B); const offer = offerFor(B, c); const signed = frame(frames, 'buy-before-complete-year', c, () => B.cm.buyPlayer(c, offer));
    assert.ok(signed); const p = signedPlayer(signed, offer.name); assert.ok(p.worldRosterKey);
    const complete = fullSeason(B, signed, frames, 5001);
    const snapshot = B.ledger.snapshotWorldRosterClub(complete, complete.clubName);
    equal(tracked(B, snapshot, p.worldRosterKey).player, signedPlayer(complete, p.name), 'Complete recorded player is snapshotted before departure');
    const away = frame(frames, 'actual-next-year-job', complete, () => B.cm.startNextSeason(complete, 'Liverpool'), 5201);
    const record = tracked(B, away, p.worldRosterKey); assert.equal(record.year, 2027); assert.equal(record.owner, c.clubName);
    assert.equal(record.player.age, p.age + 1); assert.equal(B.cm.worldRosterFor(away, offer.club).some(x => x.n === p.name), false);
    assert.equal(B.cm.worldRosterFor(away, c.clubName).find(x => x.worldRosterKey === p.worldRosterKey)?.a, p.age + 1);
    const futureOffer = B.cm.buildMarket({ ...away, budget: 9999, wageCap: 9999 }).find(x => x.club === 'Arsenal' && x.worldRosterKey && x.age < 27 && x.position !== 'GK');
    assert.ok(futureOffer, 'Actual seeded future source offers a carried identity');
    const futureBuy = frame(frames, 'actual-first-seeded-source-buy', away, () => B.cm.buyPlayer({ ...away, budget: 9999, wageCap: 9999 }, futureOffer), 5301);
    assert.ok(futureBuy); assert.equal(tracked(B, futureBuy, futureOffer.worldRosterKey).owner, away.clubName);
    const second = fullSeason(B, away, frames, 5401);
    const returned = frame(frames, 'actual-second-year-rejoin', second, () => B.cm.startNextSeason(second, c.clubName), 5601);
    assert.equal(returned.season, 3); assert.equal(signedPlayer(returned, p.name).age, p.age + 2);
    assert.equal(B.cm.worldRosterFor(returned, offer.club).some(x => x.n === p.name), false);
    report.counts.completeSeasons = 2;
  });
  await group('sale', frames => {
    const c = actualStart(B); const offer = offerFor(B, c); const signed = frame(frames, 'buy-before-sale', c, () => B.cm.buyPlayer(c, offer));
    assert.ok(signed); const p = signedPlayer(signed, offer.name); assert.ok(p.worldRosterKey);
    const bid = { ...signed, incomingBids: [{ playerId: p.id, playerName: p.name, club: 'Chelsea', offer: 25, status: 'open', clauseMet: true }] };
    const sold = frame(frames, 'actual-accepted-clause-bid', bid, () => B.cm.acceptBid(bid, p.id)); assert.ok(sold);
    assert.equal(sold.budget, Math.round((bid.budget + 25) * 10) / 10);
    assert.equal(tracked(B, sold, p.worldRosterKey).owner, 'Chelsea'); equal(tracked(B, sold, p.worldRosterKey).player, p);
    assert.equal(B.cm.worldRosterFor(sold, offer.club).some(x => x.n === p.name), false);
    const next = frame(frames, 'sale-actual-next-year-job', sold, () => B.cm.startNextSeason(sold, 'Liverpool'), 6101);
    const resale = B.cm.buildMarket({ ...next, budget: 9999, wageCap: 9999 }).find(x => x.worldRosterKey === p.worldRosterKey);
    assert.ok(resale, 'Actual buyer exposes the same permanent player next year'); assert.equal(resale.club, 'Chelsea');
    const returned = frame(frames, 'actual-new-terms-purchase', next, () => B.cm.buyPlayer({ ...next, budget: 9999, wageCap: 9999 }, resale));
    assert.ok(returned); assert.equal(tracked(B, returned, p.worldRosterKey).owner, next.clubName);
    assert.equal(B.cm.worldRosterFor(returned, 'Chelsea').some(x => x.worldRosterKey === p.worldRosterKey), false);
  });
  await group('option', frames => {
    const c = actualStart(B);
    const offer = B.cm.buildMarket(c).find(p => p.age <= 23 && p.rating <= 84 && (p.value ?? p.price) <= 25 && p.position !== 'GK');
    assert.ok(offer, 'Actual market supplies a loan-eligible prospect');
    const loaned = frame(frames, 'actual-loan-in', c, () => B.cm.loanIn(c, offer)); assert.ok(loaned);
    if (integrated) {
      equal(c.worldRoster, { version: 1, eraId: 'now', records: [], curve: 2 }, 'Modern start has no owner records');
      equal(loaned.worldRoster, c.worldRoster, 'Temporary loan does not claim permanent ownership');
    } else assert.equal(loaned.worldRoster, undefined, 'Temporary loan does not claim permanent ownership');
    const p = signedPlayer(loaned, offer.name); assert.equal(p.onLoan, true);
    const destination = offer.club === 'Liverpool' ? 'Manchester City' : 'Liverpool';
    const temporaryReturn = frame(frames, 'actual-temporary-loan-return', loaned, () => B.cm.startNextSeason(loaned, destination), 7101);
    assert.equal(temporaryReturn.squad.some(x => x.name === p.name), false); assert.ok(B.cm.worldRosterFor(temporaryReturn, offer.club).some(x => x.n === p.name));
    const bought = frame(frames, 'actual-exercised-loan-option', loaned, () => B.cm.exerciseLoanOption(loaned, p.id)); assert.ok(bought);
    const held = signedPlayer(bought, p.name); assert.ok(held.worldRosterKey); assert.equal(held.onLoan, undefined);
    assert.equal(bought.budget, Math.round((loaned.budget - p.loanOptionFee) * 10) / 10);
    const away = frame(frames, 'permanent-option-next-job', bought, () => B.cm.startNextSeason(bought, destination), 7201);
    assert.equal(B.cm.worldRosterFor(away, bought.clubName).find(x => x.worldRosterKey === held.worldRosterKey)?.a, held.age + 1);
    assert.equal(B.cm.worldRosterFor(away, offer.club).some(x => x.n === held.name), false);
    const parent = actualStart(B, 'Arsenal');
    const prospect = parent.squad.find(x => x.rating >= 80 && x.age < 27 && x.position !== 'GK' && x.contractYears >= 2);
    assert.ok(prospect, 'Actual parent squad supplies an option-eligible outgoing loan');
    const outgoing = frame(frames, 'actual-outgoing-loan', parent, () => B.cm.loanOutPlayer(parent, prospect.id, 'Chelsea', 1), 7301);
    assert.ok(outgoing);
    if (integrated) {
      equal(parent.worldRoster, { version: 1, eraId: 'now', records: [], curve: 2 }, 'Parent has no owner records before loan');
      equal(outgoing.worldRoster, parent.worldRoster, 'Outgoing temporary loan creates no permanent ownership');
    } else assert.equal(outgoing.worldRoster, undefined, 'Outgoing temporary loan creates no permanent ownership');
    const terms = outgoing.loanedOut.find(x => x.player.id === prospect.id); assert.ok(terms?.optionFee);
    const exercised = frame(frames, 'actual-borrower-exercises-option', outgoing, () => B.cm.startNextSeason(outgoing, 'Liverpool'), 7401, 0.1);
    const permanent = B.ledger.readWorldRoster(exercised)?.records.find(x => x.player.name === prospect.name);
    assert.ok(permanent, 'Actual exercised outbound option records the complete permanent player');
    assert.equal(permanent.owner, 'Chelsea'); assert.equal(permanent.player.age, prospect.age + 1);
    assert.equal(B.cm.worldRosterFor(exercised, parent.clubName).some(x => x.n === prospect.name), false);
    assert.equal(B.cm.buildMarket(exercised).find(x => x.worldRosterKey === permanent.key)?.club, 'Chelsea');
    report.counts.exercisedOptions = 2;
  });
  await group('release', frames => {
    const c = actualStart(B); const offer = B.cm.buildMarket(c).find(p => p.rating < 76 && p.position !== 'GK' && p.age < 30);
    assert.ok(offer); const signed = frame(frames, 'buy-before-release', c, () => B.cm.buyPlayer(c, offer)); assert.ok(signed);
    const p = signedPlayer(signed, offer.name); assert.ok(p.worldRosterKey);
    const released = frame(frames, 'actual-release', signed, () => B.cm.releasePlayer(signed, p.id)); assert.ok(released);
    assert.equal(tracked(B, released, p.worldRosterKey).status, 'released'); assert.equal(tracked(B, released, p.worldRosterKey).owner, null);
    assert.equal(B.cm.worldRosterFor(released, offer.club).some(x => x.n === p.name), false);
    const next = frame(frames, 'released-player-next-job', released, () => B.cm.startNextSeason(released, 'Arsenal'), 8101);
    const free = next.freeAgents.find(x => x.name === p.name); assert.ok(free);
    assert.equal(B.cm.signFreeAgent({ ...next, budget: 9999, wageCap: 9999 }, p.name), null, 'Existing releasing-manager re-signing restriction remains');
    assert.equal(tracked(B, next, p.worldRosterKey).owner, null);
  });
  await group('refresh', observations => {
    const c = synthetic(); const owned = B.ledger.recordWorldRosterTransfer(c, { player: c.squad[0], from: 'Source Club', to: c.clubName, kind: 'permanent', since: 0 });
    const input = { ...owned, clubName: 'Liverpool', season: 2, squad: [] }; const held = clone(input);
    const first = tape(9011, () => ({ refreshed: B.cm.refreshWorldRoster(input), roster: B.cm.worldRosterFor(input, c.clubName),
      average: B.cm.worldRosterXIAvg(input, c.clubName), market: B.cm.buildMarket(input) }));
    const second = tape(9021, () => ({ refreshed: B.cm.refreshWorldRoster(input), roster: B.cm.worldRosterFor(input, c.clubName),
      average: B.cm.worldRosterXIAvg(input, c.clubName), market: B.cm.buildMarket(input) }));
    observations.push({ input: held, inputAfter: clone(input), first: clone(first), second: clone(second) });
    assert.equal(first.draws.length, 0, 'All active world reads use no global draw'); assert.equal(second.draws.length, 0);
    equal(first.value, second.value, 'Private refreshed worlds are independent of global read order'); equal(input, held, 'Complete stale input remains held');
    assert.equal(tracked(B, first.value.refreshed, owned.worldRoster.records[0].key).player.age, 25);
    const high = synthetic(fictionalPlayer({ rating: 99, potential: 99 }));
    const tagged = B.ledger.recordWorldRosterTransfer(high, { player: high.squad[0], from: 'Source Club', to: high.clubName, kind: 'permanent', since: 0 });
    const future = B.cm.refreshWorldRoster({ ...tagged, worldSeed: 7, season: 2, clubName: 'Liverpool', squad: [] });
    observations.push({ high, tagged, future }); assert.equal(tracked(B, future, tagged.worldRoster.records[0].key).player.rating, 99);
  });
  await group('seeded-world', async observations => {
    let baselinePairs = 0;
    for (const era of ['now', 'era2005', 'era2010', 'era2015', 'era2020']) for (const year of [0, 1, 5]) {
      const label = `${control || 'healthy'}-legacy-world-${era}-${year}`;
      const originalScope = await A.fresh(label + '-original'), currentScope = await B.fresh(label + '-current');
      const original = tape(9201, () => originalScope.eras.projectedWorldFor(era, year)); const current = tape(9301, () => currentScope.eras.projectedWorldFor(era, year));
      observations.push({ kind: 'whole-legacy-world', era, year, scopes: { original: label + '-original', current: label + '-current' },
        original: clone(original), current: clone(current) });
      equal(current.value, original.value, 'Entire absent-seed projected world remains original'); assert.equal(current.draws.length, 0); baselinePairs++;
    }
    report.counts.legacyWorldPairs = baselinePairs; assert.equal(baselinePairs, 15);
    const measurements = []; let rows = 0; let changed = 0; let newbornWorlds = 0; let newbornSurvivors = 0;
    for (const era of ['now', 'era2010']) for (const year of [1, 5, 12]) {
      const source = B.eras.projectedWorldFor(era, 0);
      const first = tape(1, () => B.eras.projectedWorldFor(era, year, 31));
      const different = tape(2, () => B.eras.projectedWorldFor(era, year, 307));
      const again = tape(3, () => B.eras.projectedWorldFor(era, year, 31));
      observations.push({ kind: 'whole-seeded-world-A-B-A', era, year, source: clone(source), first: clone(first), different: clone(different), again: clone(again) });
      equal(first.value, again.value, 'Seed A remains byte-exact after seed B'); assert.equal(first.draws.length + different.draws.length + again.draws.length, 0);
      equal(Object.keys(first.value), Object.keys(source), 'Seeded worlds retain original club order');
      let variedClubs = 0; let changedLeaders = 0; let generated = 0; const drift = {}; const newborns = [];
      for (const [club, players] of Object.entries(first.value)) {
        assert.equal(players.length, source[club].length, 'Actual source squad size stays held');
        if (JSON.stringify(players) !== JSON.stringify(different.value[club])) variedClubs++;
        const leader = values => [...values].sort((a, b) => b.r - a.r || a.n.localeCompare(b.n))[0]?.worldRosterKey;
        if (leader(players) !== leader(different.value[club])) changedLeaders++;
        for (const p of players) {
          assert.ok(p.a >= 16 && p.a < 42 && p.r >= 40 && p.r <= 99, 'Actual seeded age/rating bounds');
          if (p.g === true && p.since === year) {
            assert.equal(Object.prototype.hasOwnProperty.call(p, 'potential'), false, 'A generated birth retains the original fields until its first later aging');
            newborns.push({ club, player: clone(p) });
          } else assert.ok(Number.isSafeInteger(p.potential) && p.potential >= p.r && p.potential <= 99, 'Every real and already-aged generated player has a bounded potential');
          assert.ok(p.worldRosterKey, 'Actual seeded player carries stable source identity'); rows++;
          if (p.g) { generated++; continue; }
          const original = source[club].find(s => s.n === p.n && s.p === p.p); assert.ok(original);
          const delta = String(p.r - original.r); drift[delta] = (drift[delta] ?? 0) + 1;
        }
      }
      const following = tape(4, () => B.eras.projectedWorldFor(era, year + 1, 31));
      const witnesses = newborns.map(({ club, player }) => {
        const after = following.value[club];
        return { club, before: player,
          byKey: after.filter(p => p.worldRosterKey === player.worldRosterKey),
          byFacts: after.filter(p => p.n === player.n && p.p === player.p && p.since === player.since && p.a === player.a + 1) };
      });
      observations.push({ kind: 'complete-newborn-following-year', era, year, before: clone(first), after: clone(following), witnesses: clone(witnesses) });
      newbornWorlds++;
      const survivors = witnesses.filter(w => w.byKey.length || w.byFacts.length);
      newbornSurvivors += survivors.length;
      report.counts.newbornWorldWitnesses = newbornWorlds; report.counts.newbornSurvivors = newbornSurvivors;
      assert.equal(following.draws.length, 0, 'The complete next-year birth witness uses no global draws');
      assert.ok(survivors.length > 0, 'Actual surviving generated births reach their first later aging');
      for (const witness of witnesses) {
        assert.ok(witness.byKey.length <= 1 && witness.byFacts.length <= 1, 'Each surviving birth has one unambiguous saved identity');
        const after = witness.byKey[0] ?? witness.byFacts[0];
        if (!after) continue;
        assert.equal(after.worldRosterKey, witness.before.worldRosterKey, 'A surviving birth keeps its original source key');
        assert.equal(after.a, witness.before.a + 1, 'A surviving birth ages exactly once');
        assert.equal(after.since, witness.before.since, 'A surviving birth keeps its original debut year');
        assert.ok(Number.isSafeInteger(after.potential) && after.potential >= after.r && after.potential <= 99, 'First later aging gives every surviving birth a bounded potential');
      }
      assert.ok(variedClubs > 0, 'Different valid seeds produce substantive actual world variation'); changed += variedClubs;
      measurements.push({ era, year, clubs: Object.keys(source).length, variedClubs, changedLeaders, generated, drift });
    }
    report.counts.seededRows = rows; report.measurement = measurements; assert.ok(rows > 4000 && changed > 0);
  });
  await group('storage', observations => {
    const base = JSON.parse(JSON.stringify(actualStart(B)));
    const records = Array.from({ length: 16 }, (_, index) => {
      const age = index === 0 ? 41 : 24 + index;
      const player = fictionalPlayer({ id: `storage-${index}`, name: `Stored Player ${index}`, age,
        apps: 20, seasonGoals: 6, seasonAssists: 4, value: 12, contractYears: 3,
        history: [{ season: 1, apps: 20, goals: 6, assists: 4 }], recordedExtra: { held: true, notes: ['saved', 'complete'] } });
      const origin = { club: 'Stored Source', name: player.name, position: player.position, birthYear: 2026 - age, since: 0 };
      const key = JSON.stringify(['now', origin.club, origin.name, origin.position, origin.birthYear, origin.since]);
      return { key, origin, owner: index === 15 ? 'Stored Buyer' : null,
        status: index === 15 ? 'owned' : index % 2 === 0 ? 'released' : 'retired', year: 2026,
        player: { ...player, worldRosterKey: key } };
    });
    const plain = JSON.parse(JSON.stringify({ ...base, worldRoster: { version: 1, eraId: 'now', records } }));
    const held = clone(plain);
    const encoded = tape(9701, () => B.ledger.compactWorldRoster(plain.worldRoster));
    const packed = { ...clone(plain), worldRoster: encoded.value };
    const normalize = value => value === null ? null : { ...clone(value), worldRoster: clone(B.ledger.readWorldRoster(value)) };
    const read = tape(9702, () => ({ plain: B.ledger.readWorldRoster(plain), packed: B.ledger.readWorldRoster(packed),
      json: B.ledger.readWorldRoster(JSON.parse(JSON.stringify(packed))), owners: records.map(r => B.ledger.worldRosterOwner(packed, r.key)) }));
    observations.push({ kind: 'complete-storage-inputs', plain: clone(plain), packed: clone(packed), encoded: clone(encoded), read: clone(read) });
    const reloads = [plain, packed].map((input, index) => {
      const beforeInput = clone(input); B.store.clear();
      const result = tape(9710 + index, () => {
        assert.equal(B.cm.saveCareer(input), true); const firstBytes = [...B.store.entries()];
        const loaded = B.cm.loadCareer(); assert.ok(loaded); const afterLoadBytes = [...B.store.entries()];
        assert.equal(B.cm.saveCareer(loaded), true); const stableBytes = [...B.store.entries()];
        const reloaded = B.cm.loadCareer(); assert.ok(reloaded); assert.equal(B.cm.saveCareer(reloaded), true);
        return { loaded, reloaded, firstBytes, afterLoadBytes, stableBytes, finalBytes: [...B.store.entries()] };
      });
      return { input: beforeInput, inputAfter: clone(input), result: clone(result) };
    });
    observations.push({ kind: 'actual-full-save-reloads', reloads: clone(reloads) });
    const futureInputs = [plain, packed].map(input => ({ ...clone(input), season: 2, clubName: 'Liverpool' }));
    const heldFutureInputs = clone(futureInputs);
    const future = futureInputs.map(input => tape(9721, () => B.cm.refreshWorldRoster(input)));
    const terminal = future.map(result => B.ledger.readWorldRoster(result.value)?.records.find(r => r.key === records[0].key));
    const lifecycle = [plain, packed].map(input => {
      const denied = B.ledger.recordWorldRosterTransfer(input, { player: records[1].player, from: null, to: 'Liverpool', kind: 'permanent', key: records[1].key });
      const accepted = B.ledger.recordWorldRosterTransfer(input, { player: records[2].player, from: null, to: 'Liverpool', kind: 'permanent', key: records[2].key });
      const restricted = { ...clone(input), freeAgents: [{ name: records[2].player.name, position: 'ST', age: records[2].player.age,
        rating: 78, value: 12, since: 1, reason: 'released', fromMyClub: true }] };
      const resign = tape(9722, () => B.cm.signFreeAgent(restricted, records[2].player.name));
      return { denied, accepted, restricted, resign };
    });
    const malformed = [null, 7, '', 'not a packed record array'].map(payload => {
      const input = { ...clone(plain), worldRoster: { version: 1, eraId: 'now', records: [], packedRecords: payload } };
      const beforeInput = clone(input);
      const result = tape(9731, () => ({ read: B.ledger.readWorldRoster(input), refreshed: B.cm.refreshWorldRoster(input),
        changed: B.ledger.recordWorldRosterTransfer(input, { player: records[2].player, from: null, to: 'Liverpool', kind: 'permanent', key: records[2].key }) }));
      return { input: beforeInput, inputAfter: clone(input), result };
    });
    observations.push({ kind: 'complete-storage-lifecycle', futureInputs: clone(heldFutureInputs), futureInputsAfter: clone(futureInputs), future: clone(future), terminal: clone(terminal),
      lifecycle: clone(lifecycle), malformed: clone(malformed), heldInput: clone(held), inputAfter: clone(plain), packedInputAfter: clone(packed) });
    report.counts.storageRecords = records.length; report.counts.storageReloadPairs = reloads.length;
    report.counts.storageMalformed = malformed.length;
    assert.equal(typeof packed.worldRoster.packedRecords, 'string', 'Inactive complete records have a saved packed representation');
    assert.equal(packed.worldRoster.records.length, 0); assert.ok(JSON.stringify(packed.worldRoster).length < JSON.stringify(plain.worldRoster).length, 'Packed saved fixture is shorter without discarding fields');
    equal(read.value.plain, plain.worldRoster); equal(read.value.packed, plain.worldRoster); equal(read.value.json, plain.worldRoster);
    equal(read.value.owners, records.map(record => record.owner)); equal(plain, held, 'Complete normalized plain input stays held');
    assert.equal(encoded.draws.length + read.draws.length, 0, 'Packing and all ledger reads draw no global randomness');
    for (const row of reloads) {
      assert.equal(row.result.draws.length, 0, 'Actual save/load uses no global draws'); equal(row.inputAfter, row.input);
      equal(row.result.value.firstBytes, row.result.value.afterLoadBytes, 'Loader does not rewrite saved bytes');
      equal(row.result.value.finalBytes, row.result.value.stableBytes, 'Second actual save/load is byte-stable');
      equal(normalize(row.result.value.loaded), normalize(row.result.value.reloaded), 'Complete loaded state stays stable');
    }
    equal(normalize(reloads[0].result.value.loaded), normalize(reloads[1].result.value.loaded), 'Packed and literal saves have identical complete logical state');
    equal(normalize(future[0].value), normalize(future[1].value), 'Actual future refresh preserves every logical field under packing');
    equal(futureInputs, heldFutureInputs, 'Complete future inputs stay held during private refresh');
    equal(future[0].draws, future[1].draws, 'Packed and literal future refresh tapes match');
    assert.equal(future[0].draws.length + future[1].draws.length, 0, 'Released aging stays on its original private stream');
    for (const record of terminal) { assert.ok(record); assert.equal(record.status, 'retired'); assert.equal(record.player.age, 42); assert.equal(record.owner, null); }
    for (let index = 0; index < lifecycle.length; index++) {
      equal(lifecycle[index].denied, [plain, packed][index], 'A retired identity cannot be signed back');
      assert.equal(B.ledger.readWorldRoster(lifecycle[index].accepted).records.find(r => r.key === records[2].key).owner, 'Liverpool');
      assert.equal(lifecycle[index].resign.value, null, 'Actual releasing-manager re-sign restriction survives packing'); assert.equal(lifecycle[index].resign.draws.length, 0);
    }
    equal(normalize(lifecycle[0].accepted), normalize(lifecycle[1].accepted), 'Accepted released re-sign preserves the same full logical player');
    for (const row of malformed) { assert.equal(row.result.value.read, null); equal(row.result.value.refreshed, row.input); equal(row.result.value.changed, row.input); equal(row.inputAfter, row.input); assert.equal(row.result.draws.length, 0); }
  });
  report.sourceAfter = sourceHashes(); report.sourceHeld = JSON.stringify(report.sourceAfter) === JSON.stringify(before);
  report.status = 'pending-acceptance';
  fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2));
  assert.equal(report.sourceHeld, true, 'Tracked sources remain byte-held');
  assert.deepEqual(report.groups.map(g => g.id), GROUPS, 'Every declared group executed');
  if (defect) {
    assert.equal(B.receipts.length, 1, 'Exactly one loaded compiled fault'); assert.ok(B.receipts[0].effective);
    assert.ok(report.failures.every(f => f.name === 'AssertionError'), 'Controls must fail actual assertions, never setup/import/runtime errors');
    assert.deepEqual(report.failures.map(f => f.id), defect.fails, 'Exact intended group failure identities');
    assert.equal(report.counts.inactivePairs, 24, 'Every control retains entire original inactive fleet');
    assert.equal(report.counts.constructorPairs, 6); assert.equal(report.counts.legacyWorldPairs, 15);
    report.status = 'expected-fault';
  } else { assert.equal(report.failures.length, 0, 'Healthy complete outcome groups all pass'); report.status = 'passed'; }
  fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2));
  return report;
}
const results = [];
try {
  const arms = CONTROL === 'all' ? ['', ...Object.keys(CONTROLS)] : [CONTROL];
  for (const control of arms) {
    try { results.push(await arm(control)); }
    catch (error) {
      const directory = path.join(OUT, control || 'healthy'); fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(path.join(directory, 'acceptance-error.json'), JSON.stringify({ control, name: error.name, message: error.message, stack: error.stack }, null, 2)); throw error;
    }
  }
  const after = sourceHashes(); assert.deepEqual(after, before);
  fs.writeFileSync(path.join(OUT, 'controls.json'), JSON.stringify({ head: HEAD, tree: TREE, base: BASE, baseTree: BASE_TREE,
    controls: results.map(r => ({ control: r.control, status: r.status, failedGroups: r.failures.map(f => f.id), counts: r.counts, sourceHeld: r.sourceHeld })), sourceBefore: before, sourceAfter: after }, null, 2));
  console.log(`Manager world continuity: ${results.length} arms, eleven complete groups per arm`);
  console.log('Independent engine (' + BASE + ') inactive saves and full draw vectors held in every arm');
  console.log('Completed transactions, original source identity and actual callback receipts retained');
  console.log('Private world variation is measured, no historical fixture was re-recorded');
} catch (error) { console.error(error.stack); process.exitCode = 1; }
