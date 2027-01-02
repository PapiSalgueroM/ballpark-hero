// TZ=UTC node scripts/qa/clubManagerFreeAgentInterest.mjs
// Add --la-liga for three complete seasons at each of the 20 clubs.
// Add --wage-adjustments with --la-liga for the combined wage and fee checks.
// Add --upgrade-1255 <absolute path to 08fa006c3> to open its original saves.
// Use a separate SHOTS directory for the upgrade browser checks.
// Add --browser [--webkit] and PORT for the loopback build.
// Add --summer-offers for five independent futures after the 93-point title.
import { previousEngine, previousOpening } from './clubManagerPriorEngine.mjs';
import { modernOpening } from './clubManagerOpeningInjuries.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { realpathSync } from 'node:fs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { offerIdentity, offerLimits } from './src/lib/clubManagerSummerOffer';
    export { clubManagerSeasonReport } from './src/lib/clubManagerSeasonReport';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();

function fourthSeason(seed, club = seed % 2 ? 'Barcelona' : 'Real Madrid', engine = game, open = modernOpening) {
  const { cm } = engine;
  let now = Date.UTC(2026, 7, 1);
  Date.now = () => now++;
  Math.random = engine.keyedRng('free-agent-report|' + seed);
  let state = open(engine, club);
  for (let year = 1; year <= 3; year++) {
    // Keep senior players in the first two summers. Let their contracts
    // run down in year three. Play the full schedule to earn the title.
    if (year < 3) {
      for (const p of [...state.squad].sort((a, b) => b.rating - a.rating)) {
        if (p.rating >= 80 && p.contractYears === 1) state = cm.renewContract(state, p.id) ?? state;
      }
    }
    for (let i = 0; ; i++) {
      assert.ok(i < 150, 'Season never ended');
      const squad = cm.withUpcomingMatchAvailability(state).squad;
      const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[state.formationIndex], true);
      const result = cm.playNextEntry({ ...state, xiIds }, { skipHalftime: true });
      assert.ok(!result.blocked, result.blocked);
      state = result.state;
      if (result.kind === 'seasonOver') break;
    }
    const next = cm.startNextSeason(cm.finishSeason(state).state);
    state = engine === game ? game.openTrainingYear(next) : next;
  }
  // Separate seeds for a complete title campaign and its next opener.
  // No edits to the table, history, funds, squad or free agents.
  if (seed === 40) Math.random = engine.keyedRng('first-week|75');
  while (!state.resultLog.some(r => r.competition === 'league')) {
    const result = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!result.blocked && result.state.week > state.week && state.week <= 4);
    state = result.state;
  }
  return cm.loadCareer(JSON.stringify(state));
}

function checkReturn(state, agent, sign = checkOffer) {
  const record = game.worldRosterView(state).records.find(r => r.key === agent.worldRosterKey);
  assert.equal(record.status, 'released');
  assert.equal(record.owner, null);
  assert.equal(record.player.contractYears, 0);
  const renewal = cm.renewalTerms(record.player);
  const quote = cm.freeAgentTerms(agent, state);
  assert.ok(quote.wage >= renewal.wage && quote.fee >= renewal.fee);
  const after = sign(state, agent, quote);
  const players = after.squad.filter(p => p.worldRosterKey === record.key);
  assert.equal(players.length, 1);
  assert.equal(players[0].wage, quote.wage);
  assert.equal(players[0].contractYears, quote.years);
  assert.equal(game.worldRosterView(after).records.find(r => r.key === record.key).owner, state.clubName);
}

function signAndReload(state, agent, quote) {
  assert.equal(cm.freeAgentBlock(state, agent), null, agent.name);
  const signed = cm.signFreeAgent(state, agent.name);
  assert.ok(signed);
  const after = cm.loadCareer(JSON.stringify(signed));
  const players = after.squad.filter(p => p.name === agent.name);
  assert.ok(!after.freeAgents.some(f => f.name === agent.name));
  assert.equal(players.length, 1);
  assert.equal(players[0].wage, quote.wage);
  assert.equal(players[0].contractYears, quote.years);
  assert.deepEqual(after.seasonSignings.at(-1), { dir: 'in', name: agent.name, fee: 0, bonus: quote.fee });
  assert.equal(cm.signFreeAgent(after, agent.name), null);
  return after;
}

function checkOffer(state, agent, quote) {
  const after = signAndReload(state, agent, quote);
  assert.equal(after.budget, Math.round((state.budget - quote.fee) * 100) / 100);
  return after;
}

// Only after every original career has finished. Signing from copies
// here must not change the random sequence of the next opening job.
function checkWageOptions(saves) {
  let over = 0, paid = 0, changesWithLength = 0, terms = 0, affordable = 0;
  for (const save of saves) {
    const state = JSON.parse(save);
    const bill = cm.wageBill(state);
    const cap = cm.wageCapOf(state, bill);
    const before = paid;
    for (const agent of cm.freeAgentsAtCurrentRatings(state)) {
      if (cm.freeAgentBlock(state, agent) !== 'overCap') continue;
      over++;
      const { wage } = cm.freeAgentTerms(agent, state);
      const steps = Math.ceil((bill + wage - cap) / cm.WAGE_ROOM_STEP.weekly);
      const adjustment = cm.wageRoomQuote(state, steps);
      const adjusted = cm.buyWageRoom(state, steps);
      assert.equal(!!adjusted, !!adjustment);
      if (!adjusted) continue;
      assert.equal(cm.wageCapOf(adjusted), adjustment.wageCap);
      assert.equal(adjusted.budget, adjustment.budget);
      const limit = steps > 1 ? cm.buyWageRoom(state, steps - 1) : state;
      assert.equal(cm.freeAgentBlock(limit, agent), 'overCap');
      let fits = 0;
      const lengths = cm.negotiableLengths(agent.age);
      for (const years of lengths) {
        const quote = cm.freeAgentTerms(agent, state, years);
        terms++;
        assert.equal(quote.wage, wage);
        const enough = quote.fee <= adjustment.budget;
        const result = cm.signFreeAgent(adjusted, agent.name, years);
        assert.equal(!!result, enough);
        if (!enough) continue;
        fits++;
        affordable++;
        const saved = cm.loadCareer(JSON.stringify(result));
        assert.equal(saved.budget, Math.round((adjustment.budget - quote.fee) * 100) / 100);
        const players = saved.squad.filter(p => p.name === agent.name);
        assert.equal(players.length, 1);
        assert.equal(players[0].contractYears, years);
        assert.equal(players[0].wage, wage);
        assert.equal(cm.signFreeAgent(saved, agent.name, years), null);
      }
      if (fits) paid++;
      if (fits && fits < lengths.length) changesWithLength++;
    }
    assert.equal(JSON.stringify(state), save);
    if (paid > before) console.log(state.clubName, 'additional options after a wage adjustment', paid - before);
  }
  assert.ok(over && terms && affordable);
  console.log('Wage adjustments', { over, paid, changesWithLength, terms, affordable });
}

// The player didn't name the club. Exercise each opening La Liga job,
// including teams relegated during the three full seasons. Each offer
// starts from the same fourth-season save and gets its own reload.
function allSpanishStarts() {
  const wageSaves = [];
  const clubs = cm.REAL_LEAGUES.find(l => l.id === 'laliga').clubs;
  assert.equal(new Set(clubs).size, 20);
  const reasons = new Map();
  let termsChecked = 0, open = 0, blocked = 0, affordableAlternatives = 0, eligibleClubs = 0, topFlight = 0;
  for (const club of clubs) {
    const state = fourthSeason('spain|' + club, club);
    assert.equal(state.season, 4);
    assert.equal(state.clubName, club);
    assert.equal(state.resultLog.filter(r => r.competition === 'league').length, 1);
    if (cm.careerLeagueOf(state).id === 'laliga') topFlight++;
    const agents = cm.freeAgentsAtCurrentRatings(state);
    assert.ok(agents.length);
    const prior = JSON.stringify(state);
    if (process.argv.includes('--wage-adjustments')) wageSaves.push(prior);
    const available = open;
    const refusals = {};
    for (const agent of agents) {
      const reason = cm.freeAgentBlock(state, agent);
      if (reason === null) {
        checkOffer(state, agent, cm.freeAgentTerms(agent, state));
        open++;
      } else {
        assert.equal(cm.signFreeAgent(state, agent.name), null, agent.name);
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
        refusals[reason] = (refusals[reason] ?? 0) + 1;
        blocked++;
      }
      for (const years of cm.negotiableLengths(agent.age)) {
        termsChecked++;
        const why = cm.freeAgentBlock(state, agent, years);
        if (why) {
          assert.equal(cm.signFreeAgent(state, agent.name, years), null);
          continue;
        }
        const quote = cm.freeAgentTerms(agent, state, years);
        const signed = cm.signFreeAgent(state, agent.name, years);
        assert.ok(signed, agent.name);
        assert.equal(signed.budget, Math.round((state.budget - quote.fee) * 100) / 100);
        const signedRows = signed.squad.filter(p => p.name === agent.name);
        assert.equal(signedRows.length, 1);
        assert.equal(signedRows[0].contractYears, years);
        assert.equal(signedRows[0].wage, quote.wage);
        if (reason) {
          assert.equal(reason, 'cantAfford');
          affordableAlternatives++;
        }
      }
    }
    assert.equal(JSON.stringify(state), prior, 'An offer changed the comparison save');
    if (open > available) eligibleClubs++;
    console.log(club, cm.careerLeagueOf(state).id, open - available, 'of', agents.length, 'default offers accepted', refusals);
    if (available === open) {
      console.log(club, 'wages', cm.wageBill(state), 'cap', cm.wageCapOf(state), 'slots used', cm.squadPlacesUsed(state));
      assert.ok(agents.some(f => cm.freeAgentInterest(state, f)), club + ' has no interested players');
    }
  }
  assert.ok(open > 0 && blocked > 0 && reasons.has('notInterested'));
  console.log({ termsChecked, topFlight, eligibleClubs, open, blocked, affordableAlternatives, reasons: Object.fromEntries(reasons) });
  if (wageSaves.length) checkWageOptions(wageSaves);
}

async function upgradeCareers(resolveDir, reportSave) {
  const prior = await previousEngine(resolveDir);
  const report = (engine, career) => engine.clubManagerSeasonReport({
    phase: 'hub', career, slots: [], saveFailed: false, saveMoved: false,
  });
  const madrid = ['Arda Güler', 'Álvaro Carreras', 'Rodrygo', 'Endrick'];
  const barcelona = ['Pedri', 'Rodri', 'Raphinha', 'Alejandro Balde', 'Karim Adeyemi'];
  let title, runnerUp;
  for (const [seed, points, expected, refused] of [[40, 93, 14, madrid], [1, 94, 18, barcelona], [0, 91, 14, madrid]]) {
    const before = fourthSeason(seed, undefined, prior, previousOpening);
    const save = JSON.stringify(before);
    const oldPool = prior.cm.freeAgentsAtCurrentRatings(before);
    const declines = oldPool.filter(p => prior.cm.freeAgentBlock(before, p) === 'notInterested');
    assert.deepEqual(declines.map(p => p.name), refused);
    for (const p of declines) assert.equal(prior.cm.signFreeAgent(before, p.name), null);
    assert.equal(save, JSON.stringify(before));
    if (seed === 40) assert.deepEqual(report(prior, before), report(game, JSON.parse(reportSave)));

    const state = cm.loadCareer(save);
    assert.ok(state);
    assert.equal(prior.cm.SAVE_KEY, cm.SAVE_KEY);
    assert.deepEqual(report(game, state), report(prior, before));
    assert.deepEqual(state.history, before.history);
    assert.deepEqual(state.resultLog, before.resultLog);
    assert.equal(state.budget, before.budget);
    assert.equal(state.clubName, before.clubName);
    assert.equal(state.history.at(-1).points, points);
    assert.equal(cm.defendingLeagueChampion(state), seed !== 0);
    const agents = cm.freeAgentsAtCurrentRatings(state);
    assert.equal(agents.length, expected);
    const identity = p => [p.name, p.age, p.position, p.rating, p.worldRosterKey];
    assert.deepEqual(agents.map(identity), oldPool.map(identity));
    assert.deepEqual(state.squad.map(identity), before.squad.map(identity));
    const snapshot = JSON.stringify(state);
    const blocked = [];
    // Preserve the old posting rule, including a fractional £438.51m
    // opening balance. Compare every previously allowed deal to both
    // engines. New paid returns still owe their full renewal bonus.
    assert.equal(before.exactTransferCosts, undefined);
    assert.equal(state.exactTransferCosts, undefined);
    if (seed === 1) assert.equal(state.budget, 438.51);
    function oldTerms(career, agent, quote) {
      const after = signAndReload(career, agent, quote);
      assert.equal(after.budget, Math.round((career.budget - quote.fee) * 10) / 10);
      if (!refused.includes(agent.name)) {
        const oldDeal = prior.cm.signFreeAgent(before, agent.name);
        assert.ok(oldDeal);
        assert.equal(after.budget, oldDeal.budget);
        assert.deepEqual(after.seasonSignings.at(-1), oldDeal.seasonSignings.at(-1));
      }
      return after;
    }
    for (const agent of agents) {
      if (seed === 0 && refused.includes(agent.name)) {
        assert.equal(cm.freeAgentBlock(state, agent), 'notInterested');
        assert.equal(cm.signFreeAgent(state, agent.name), null);
        blocked.push(agent);
      } else if (refused.includes(agent.name)) checkReturn(state, agent, oldTerms);
      else oldTerms(state, agent, cm.freeAgentTerms(agent, state));
    }
    assert.equal(JSON.stringify(state), snapshot);
    console.log('08fa006c3', state.clubName, points, 'points, refusals', declines.length, 'to', blocked.length,
      'of', agents.length, 'after loading the original save');
    if (seed === 40) {
      const free = agents.find(p => p.name === madrid[0]);
      title = { key: prior.cm.SAVE_KEY, save, free, quote: cm.freeAgentTerms(free, state, 4), eligible: agents.length };
    }
    if (seed === 0) {
      runnerUp = { save, name: blocked[0].name, reason: cm.freeAgentRefusal(state, blocked[0]).title,
        eligible: agents.length - blocked.length };
    }
  }
  return { ...title, runnerUp };
}

function futureSeasons(save) {
  const play = initial => {
    let state = initial;
    for (let week = 0; week < 150; week++) {
      const squad = cm.withUpcomingMatchAvailability(state).squad;
      const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[state.formationIndex], true);
      const result = cm.playNextEntry({ ...state, xiIds }, { skipHalftime: true });
      assert.ok(!result.blocked, result.blocked);
      state = result.state;
      if (week % 8 === 1) state = cm.loadCareer(JSON.stringify(state));
      if (result.kind === 'seasonOver') {
        assert.equal(state.resultLog.filter(r => r.competition === 'league').length, 38);
        const reviewed = cm.finishSeason(state).state;
        const summer = cm.startNextSeason(cm.loadCareer(JSON.stringify(reviewed)));
        assert.equal(summer.season, initial.season + 1);
        return cm.loadCareer(JSON.stringify(game.openTrainingYear(summer)));
      }
    }
    assert.fail('No summer');
  };
  const before = cm.loadCareer(save);
  const candidates = cm.freeAgentsAtCurrentRatings(before).filter(f => f.fromMyClub && f.since === 4 && f.worldRosterKey);
  const accepted = new Map([['Arda Güler', [198, 35.6]], ['Álvaro Carreras', [87, 15.7]], ['Rodrygo', [68, 12.2]]]);
  assert.deepEqual(candidates.map(f => f.name).sort(), [...accepted.keys(), 'Endrick', 'Jorge Cestero'].sort());
  for (const free of candidates) {
    let now = Date.UTC(2029, 7, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng('summer after 93 points');
    const state = cm.loadCareer(save);
    const offer = { club: state.clubName, season: state.season, name: free.name, identity: game.offerIdentity(state.season, free),
      ...cm.freeAgentTerms(free, state, 4), extra: 25 };
    const pending = cm.offerSummerStart(state, offer);
    assert.ok(pending);
    assert.equal(state.budget, pending.budget);
    const opened = play(cm.loadCareer(JSON.stringify(pending)));
    const record = game.worldRosterView(opened).records.find(row => row.key === free.worldRosterKey);
    const paid = opened.seasonSignings.filter(row => row.name === free.name);
    console.log('Summer report', free.name, opened.aiHeadlines[0], record?.status, paid.length);
    assert.equal(opened.summerOffer, undefined);
    const signed = opened.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
    const left = opened.freeAgents.filter(f => f.worldRosterKey === free.worldRosterKey);
    if (accepted.has(free.name)) {
      const [wage, fee] = accepted.get(free.name);
      assert.ok(wage <= game.offerLimits(offer).wage && fee <= game.offerLimits(offer).fee);
      assert.equal(record.owner, state.clubName);
      assert.equal(signed.length, 1);
      assert.equal(signed[0].contractYears, 4);
      assert.equal(signed[0].wage, wage);
      assert.equal(left.length, 0);
      assert.deepEqual(paid, [{ dir: 'in', name: free.name, fee: 0, bonus: fee }]);
      assert.equal(Math.round(100 * (opened.summerBudget.opening - opened.budget)), Math.round(100 * fee));
    } else {
      assert.equal(record.owner, null);
      assert.equal(signed.length, 0);
      assert.equal(left.length, 1);
      assert.equal(paid.length, 0);
      assert.equal(opened.summerBudget.opening, opened.budget);
      const cost = cm.freeAgentTerms(left[0], opened, 4);
      const limits = game.offerLimits(offer);
      assert.ok(cost.wage > limits.wage || cost.fee > limits.fee);
    }
    const later = play(opened);
    if (accepted.has(free.name)) {
      const carried = later.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
      assert.equal(carried.length, 1);
      assert.equal(carried[0].contractYears, 3);
    }
    assert.equal(later.summerOffer, undefined);
    assert.ok(!later.seasonSignings.some(row => row.name === free.name));
  }
}

const original = { random: Math.random, now: Date.now };
let fixture, reported;
const browser = process.argv.includes('--browser');
try {
  for (const seed of browser ? [1, 40, 0] : [1, 2, 8, 16, 40, 0]) {
    const state = fourthSeason(seed);
    const last = state.history.at(-1);
    assert.equal(state.season, 4);
    assert.equal(last.leagueId, 'laliga');
    assert.equal(state.resultLog.filter(r => r.competition === 'league').length, 1);
    const champions = seed !== 0;
    assert.equal(last.position, champions ? 1 : 2);
    assert.equal(cm.defendingLeagueChampion(state), champions);
    const pool = cm.freeAgentsAtCurrentRatings(state);
    const former = pool.filter(f => f.fromMyClub && f.since === 4 && f.reason === 'expired'
      && f.rating > state.clubStrengths[state.clubName] - 6);
    assert.ok(former.length > 0);
    if (!champions) assert.equal(cm.leaguePosition(state), 1);
    for (const agent of former) {
      if (champions) checkReturn(state, agent);
      else {
        assert.equal(cm.freeAgentBlock(state, agent), 'notInterested');
        assert.equal(cm.signFreeAgent(state, agent.name), null);
      }
    }
    if (seed === 1) {
      const free = former.find(f => f.name === 'Pedri');
      assert.ok(free && !cm.freeAgentBlock(state, free, 4));
      fixture = { key: cm.SAVE_KEY, save: JSON.stringify(state), free, quote: cm.freeAgentTerms(free, state, 4),
        eligible: pool.filter(f => !cm.freeAgentBlock(state, f)).length };
    }
    if (seed === 40) {
      // The original report did not identify a club. Match its recorded
      // season and save fields through the actual report code.
      const { startYear, promotion, ...report } = game.clubManagerSeasonReport({
        phase: 'hub', career: state, slots: [], saveFailed: false, saveMoved: false,
      });
      assert.deepEqual(report, {
        phase: 'hub', save: { writeWarning: false, moved: false, restoredCheckpoint: false, slot: 'available' },
        competition: 'La Liga', season: 4, week: 2, leagueMatchesPlayed: 1, leagueMatchesRemaining: 37,
        rank: 1, points: 3, goalDifference: 6, automaticDropBoundary: { lastOutsideDropRank: 17, pointsGap: 3 },
        review: { season: 3, rank: 1, points: 93, outcome: null, nextLeague: 'La Liga' },
      });
      assert.equal(former.length, 4);
      assert.equal(pool.length, 14);
      for (const f of pool) if (!former.includes(f)) checkOffer(state, f, cm.freeAgentTerms(f, state));
      const free = former.find(f => f.name === 'Arda Güler');
      assert.ok(free && !cm.freeAgentBlock(state, free, 4));
      const terms = cm.freeAgentTerms(free, state);
      const capped = { ...state, wageCap: cm.wageBill(state) + terms.wage - 11, budget: Math.round((terms.fee + 1.04) * 100) / 100 };
      assert.equal(cm.freeAgentBlock(capped, free), 'overCap');
      assert.equal(cm.freeAgentBlock(cm.buyWageRoom(capped, 1), free), 'overCap');
      assert.equal(cm.freeAgentBlock(cm.buyWageRoom(capped, 2), free), null);
      reported = { key: cm.SAVE_KEY, save: JSON.stringify(state), free, quote: cm.freeAgentTerms(free, state, 4),
        capExample: { save: JSON.stringify(capped), terms },
        eligible: pool.filter(f => !cm.freeAgentBlock(state, f)).length };
      let club = state;
      for (const old of former) {
        const agent = cm.freeAgentsAtCurrentRatings(club).find(f => f.worldRosterKey === old.worldRosterKey);
        club = checkOffer(club, agent, cm.freeAgentTerms(agent, club));
      }
      assert.equal(club.squad.length, state.squad.length + 4);
      console.log('Matched reported fields', reported.eligible, 'eligible of', pool.length, reported.quote);
    }
    if (!champions) {
      fixture.runnerUp = { save: JSON.stringify(state), name: former[0].name,
        reason: cm.freeAgentRefusal(state, former[0]).title,
        eligible: pool.filter(f => !cm.freeAgentBlock(state, f)).length };
    }
    console.log(state.clubName, last.points, 'points, place', last.position, former.length,
      champions ? 'individual paid returns and reloads' : 'refusals despite first place this week');
  }
  if (process.argv.includes('--summer-offers')) futureSeasons(reported.save);
  if (process.argv.includes('--la-liga')) allSpanishStarts();
} finally {
  Math.random = original.random;
  Date.now = original.now;
}
const upgradeAt = process.argv.indexOf('--upgrade-1255');
let upgraded;
if (upgradeAt !== -1) {
  const prior = realpathSync(process.argv[upgradeAt + 1]);
  assert.notEqual(prior, realpathSync(process.cwd()), 'Supply the original 08fa006c3 checkout');
  try {
    upgraded = await upgradeCareers(prior, reported.save);
  } finally {
    Math.random = original.random;
    Date.now = original.now;
  }
}
// Simulate an older, abbreviated release record. The listing has no role
// list and the only trustworthy link back to Bologna is the original key.
function releasedMidfielder() {
  const open = club => cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, latestRosters: true, inSeasonRatings: true,
  });
  try {
    Math.random = game.keyedRng('Released positions');
    const name = 'Federico Casarini';
    const former = open('Bologna').squad.find(p => p.name === name);
    const roles = ['CAM', 'LM', 'RB', 'RM'];
    assert.deepEqual(cm.heldPositions(former), ['CM', ...roles]);
    const state = cm.recordActualRosterTransfer(open('Arsenal'), {
      ...former, contractYears: 0, verifiedPositions: undefined,
    }, 'Bologna', null, 'release');
    const record = game.worldRosterView(state).records.find(r => r.origin.name === name);
    assert.equal(record.status, 'released');
    const agent = { worldRosterKey: record.key, name, position: former.position, age: former.age,
      rating: former.rating, value: former.value, reason: 'expired', since: 1 };
    state.freeAgents = [agent];
    assert.equal(cm.freeAgentBlock(state, agent), null);
    return { save: JSON.stringify(cm.trimCareer(state)), agent, roles, terms: cm.freeAgentTerms(agent, state) };
  } finally { Math.random = original.random; }
}

if (browser) {
  const { checkFreeAgentDesk } = await import('./clubManagerFreeAgentInterestBrowser.mjs');
  if (upgraded) await checkFreeAgentDesk({ ...upgraded, released: releasedMidfielder() });
  else {
    await checkFreeAgentDesk({ ...fixture, released: releasedMidfielder() });
    await checkFreeAgentDesk({ ...reported, runnerUp: fixture.runnerUp });
  }
}
