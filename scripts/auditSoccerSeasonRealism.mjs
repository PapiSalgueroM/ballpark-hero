/**
 * Premier League season audit. Runs Club Manager's opening career and Quick Sim
 * through settlement, with a different deterministic seed for every season.
 *   node scripts/auditSoccerSeasonRealism.mjs [--workers=2] [--seed=1729]
 *   node scripts/auditSoccerSeasonRealism.mjs --seasons=100 --offset=100
 *   node scripts/auditSoccerSeasonRealism.mjs --legacy
 *   node scripts/auditSoccerSeasonRealism.mjs --rivals [--seasons=1000]
 *   node scripts/auditSoccerSeasonRealism.mjs --rivals --contracts [--seasons=1000]
 *   node scripts/auditSoccerSeasonRealism.mjs --rivals --contracts --reserves [--seasons=1000]
 *   node scripts/auditSoccerSeasonRealism.mjs --smoke [--seasons=4]
 *   node scripts/auditSoccerSeasonRealism.mjs --smoke --control=missing-injuries
 * The smoke checks records and prints the metrics without applying the full
 * sample screening windows. No requests, saves, or gameplay data are written.
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build } from 'esbuild';
import { createRivalAudit, observeRivalRound, finishRivalAudit, summarizeRivalAudit, rivalAuditControls,
  rivalScreeningFailures } from './lib/clubManagerRivalAudit.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const controls = ['missing-injuries', 'missing-fixture', 'missing-scorers', 'same-day-return'];
const matchesPerClub = 38;
const matchesPerLeague = 380;
const nominalHoursPerClubMatch = 11 * 90 / 60;
// FA surveillance, Table 5. Durations use calendar time lost, not matches missed.
const durationBands = [
  { label: '1 to 7 days', through: 7, comparator: 6.14, window: [4.5, 8.5] },
  { label: '8 to 28 days', through: 28, comparator: 10.05, window: [7.5, 13] },
  { label: '29 to 89 days', through: 89, comparator: 6.54, window: [4.3, 9] },
  { label: '90 days or more', through: Infinity, comparator: 1.87, window: [1.1, 2.8] },
];
const sources = {
  league2425: 'https://www.football-data.co.uk/mmz4281/2425/E0.csv',
  league2526: 'https://www.football-data.co.uk/mmz4281/2526/E0.csv',
  injuries: 'https://doi.org/10.1111/sms.70378',
};

// 2024-25 and 2025-26 respectively: 2.934/2.750 goals, 93/104 draws,
// 16/27 scoreless matches, 59/49 with at least five goals (each out of 380);
// 18.106/15.426 points SD, 72/65 first-last gaps, Golden Boot 29/27.
// The windows allow variation beyond the two observed editions. Injury rates
// use the FA's 24.9 per 1,000 match player-hours across PL and EFL team-seasons.
const windows = {
  goalsPerMatch: [2.60, 3.10],
  drawShare: [0.20, 0.31],
  scorelessShare: [0.03, 0.09],
  fivePlusGoalsShare: [0.10, 0.19],
  averagePointsSd: [13.5, 20.5],
  averagePointsGap: [55, 82],
  medianGoldenBootGoals: [23, 34],
  injuriesPer1000NominalMatchHours: [18, 32],
};

function mean(values) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

function histogram(values) {
  const counts = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

function sampleSeed(base, index) {
  return (base + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
}

function runSeason(game, index, baseSeed, control, legacy, rivals, contracts, reserves) {
  let seed = sampleSeed(baseSeed, index);
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  // World seeding and generated player IDs also read the clock.
  Date.now = () => Date.UTC(2026, 6, 1);

  const league = game.REAL_LEAGUES.find(({ id }) => id === 'premier');
  assert.equal(league?.clubs.length, 20, 'current Premier League field');
  const club = league.clubs[index % league.clubs.length];
  const scoring = legacy ? undefined : game.PREMIER_LEAGUE_SCORING_2026_V1;
  const availability = legacy ? undefined : game.PREMIER_LEAGUE_AVAILABILITY_2026_V1;
  const rivalRules = rivals ? game.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1 : undefined;
  const contractRules = contracts ? game.OPENING_CONTRACT_EDITION : undefined;
  const reserveRules = reserves ? game.PL_OPENING_RESERVES_2026 : undefined;
  if (reserves) assert(reserveRules, 'verified opening reserve rules');
  if (contracts) assert(contractRules, 'verified opening contract rules');
  if (!legacy) assert(availability, 'the current ruleset must include dated injury availability');
  if (rivals) assert(rivalRules, 'the current ruleset must include rival availability');
  const start = game.startCareer(club, game.DEFAULT_ERA_ID, undefined, undefined, undefined, undefined, {
    championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
    worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
    ...(scoring ? { premierLeagueScoring: scoring } : {}),
    ...(availability ? { premierLeagueAvailability: availability } : {}),
    ...(rivalRules ? { premierLeagueRivalAvailability: rivalRules } : {}),
    ...(contractRules ? { openingContractTerms: contractRules } : {}),
    ...(reserveRules ? { premierLeagueReserves: reserveRules } : {}),
  });
  assert.equal(start.premierLeagueScoring, scoring, 'opening career pins the requested scoring rules');
  assert.equal(start.premierLeagueAvailability, availability, 'opening career pins the requested availability rules');
  if (rivals) assert.equal(start.premierLeagueRivalAvailability, rivalRules, 'opening career pins the requested rival rules');
  assert.equal(start.openingContractTerms, contractRules, 'opening career contract edition');
  if (contracts) {
    const ledger = game.worldRosterView(start);
    const verified = ledger?.records.filter(record => record.player.openingContract?.status === 'verified') ?? [];
    if (control === 'missing-opening-contract') verified.pop();
    assert.equal(verified.length, 37, 'audited opening contract count');
    const araujo = verified.find(record => record.player.id === 'p-ronald-araujo');
    assert.equal(araujo?.owner, 'Barcelona', 'parent employer holds the loaned player contract');
    assert.equal(araujo?.player.openingContract.exactEnd, '2031-06-30', 'published parent contract end');
    assert.equal(game.worldRosterFor(start, 'Liverpool').filter(row => row.worldRosterKey === araujo.key).length, 1,
      'one opening borrower registration');
    assert.equal(game.worldRosterFor(start, 'Barcelona').some(row => row.worldRosterKey === araujo.key), false,
      'no active player registration at the parent club');
  }
  assert.equal(start.premierLeagueReserves, reserveRules, 'opening career reserve edition');
  const openingReserveRecords = reserves
    ? game.worldRosterView(start)?.records.filter(record => record.player.openingReserve) ?? [] : [];
  if (reserves) assert.equal(openingReserveRecords.length, 26, 'audited opening reserve count');
  const reserveKind = new Map(openingReserveRecords.map(record => [record.key, record.player.openingReserve.kind]));
  const reserveEvidence = { held: openingReserveRecords.length, fixturePlayers: 0, appearances: 0, seniorAppearances: 0,
    youthAppearances: 0, starts: 0, minutes: 0, distinct: new Set() };
  let state = game.turnOnNoSack(game.beginLeagueCoachSeason(start));
  assert(state && state.realLeagueFixtures === game.REAL_PREMIER_FIXTURE_KEY, 'opening career must hold the published Premier League fixture list');

  const played = new Map();
  let injuries = 0;
  let injuryWeeks = 0;
  let majorInjuries = 0;
  let expectedInjuryDays = 0;
  let missedLeagueSelections = 0;
  const injuryDurations = durationBands.map(() => 0);
  const rivalAudit = rivals ? createRivalAudit() : null;
  let appliedControl = false;
  const quick = { skipHalftime: true, ...game.cmVarGameAsk(game.CM_VAR_LIVE) };
  while (true) {
    const before = state;
    const oldWeek = state.week;
    const step = game.playNextEntry(state, quick);
    assert(!step.blocked, `engine blocked at week ${oldWeek}: ${step.blocked}`);
    state = step.state;
    if (step.kind === 'seasonOver') break;
    assert(state.week > oldWeek && !state.sacked && !state.live, `Quick Sim did not settle week ${oldWeek}`);
    if (step.kind === 'window') continue;
    assert(step.kind === 'match' && step.report, `missing match report at week ${oldWeek}`);
    const report = step.report;
    if (report.competition !== 'league') continue;
    const key = `${report.home}|${report.away}`;
    // Quick Sim may skip cup entries before settling the next league match.
    const playedWeek = state.week - 1;
    const entry = before.calendar[playedWeek];
    assert.equal(entry?.type, 'league', `expected league calendar entry for ${key}`);
    const fixtureDay = availability ? game.isoDate(game.entryDatesOf(before)[playedWeek]) : null;
    if (rivalAudit) {
      const rivalControl = !appliedControl && rivalAuditControls.includes(control) ? control : undefined;
      if (observeRivalRound(game, rivalAudit, before, state, report, entry.round, fixtureDay, rivalControl)) appliedControl = true;
      if (reserveRules) for (const team of report.rivalTeams) {
        const starts = new Set(team.starters.map(p => p.key));
        const played = new Set([...starts, ...team.substitutions.map(p => p.onId)]);
        const selected = new Set([...team.starters, ...team.bench].map(p => p.key));
        if (control === 'early-reserve' && entry.round === 0 && !appliedControl) {
          const firstKey = openingReserveRecords[0].key;
          assert(!selected.has(firstKey), 'early reserve control must alter a team sheet');
          selected.add(firstKey);
          appliedControl = true;
        }
        for (const key of selected) {
          if (!reserveKind.has(key)) continue;
          assert(fixtureDay >= '2026-09-03', 'reserve appeared on a team sheet before September registration');
          reserveEvidence.fixturePlayers++;
        }
        for (const key of played) {
          const kind = reserveKind.get(key);
          if (!kind) continue;
          reserveEvidence.distinct.add(key);
          reserveEvidence.appearances++;
          reserveEvidence[kind === 'senior' ? 'seniorAppearances' : 'youthAppearances']++;
          if (starts.has(key)) reserveEvidence.starts++;
          reserveEvidence.minutes += team.appearances.find(row => row.key === key)?.minutes ?? 0;
        }
      }
    }
    const injuredBefore = fixtureDay
      ? before.squad.filter(player => player.matchInjury && player.matchInjury.returnDate > fixtureDay) : [];
    assert(!played.has(key), `duplicate managed league match ${key}`);
    played.set(key, [report.homeGoals, report.awayGoals]);
    let lines = report.detail?.injuries;
    if (control === 'missing-injuries' && !appliedControl && Array.isArray(lines)) {
      lines = undefined;
      appliedControl = true;
    }
    assert(Array.isArray(lines), `missing managed league injury ledger for ${key}`);
    for (const injury of injuredBefore) {
      const player = state.squad.find(member => member.id === injury.id);
      if (!player) continue;
      assert.equal(player.comp?.league?.apps ?? 0, injury.comp?.league?.apps ?? 0, `unavailable player appeared in ${key}`);
      missedLeagueSelections += 1;
    }
    for (const injury of lines) {
      assert(injury.id && Number.isInteger(injury.weeks) && injury.weeks >= 1, `unattributed or unclassified time-loss injury for ${key}`);
      injuries += 1;
      injuryWeeks += injury.weeks;
      if (injury.majorInjury) majorInjuries += 1;
      if (availability) {
        let recorded = injury.matchInjury;
        assert(recorded && Number.isInteger(recorded.days) && recorded.days > 0, `missing positive time loss for ${key}`);
        if (control === 'same-day-return' && !appliedControl) {
          assert.notEqual(recorded.returnDate, recorded.injuredOn, 'same-day return control must change a date');
          recorded = { ...recorded, returnDate: recorded.injuredOn };
          appliedControl = true;
        }
        assert.equal(recorded.injuredOn, fixtureDay, `wrong onset date in ${key}`);
        assert.equal(game.isoDate(game.addDays(game.parseIsoDate(fixtureDay), recorded.days + 1)), recorded.returnDate,
          `expected return does not agree with the days lost in ${key}`);
        expectedInjuryDays += recorded.days;
        injuryDurations[durationBands.findIndex(band => recorded.days <= band.through)] += 1;
      }
    }
  }
  assert.equal(played.size, matchesPerClub, 'managed league matches with injury exposure');

  const totals = new Map(league.clubs.map(team => [team, { w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  const pairs = state.pairResults?.[league.id];
  assert(pairs, 'missing Premier League fixture results');
  const fixtures = Object.entries(pairs);
  if (control === 'missing-fixture' && fixtures.length) {
    fixtures.pop();
    appliedControl = true;
  }
  assert.equal(fixtures.length, matchesPerLeague, 'complete Premier League fixture results');
  let goals = 0;
  let draws = 0;
  let scoreless = 0;
  let fivePlus = 0;
  for (const [key, [hg, ag]] of fixtures) {
    const [home, away, extra] = key.split('|');
    const h = totals.get(home);
    const a = totals.get(away);
    assert(h && a && home !== away && extra === undefined && [hg, ag].every(n => Number.isInteger(n) && n >= 0), `invalid league fixture ${key}`);
    if (home === club || away === club) assert.deepEqual(played.get(key), [hg, ag], `managed match ledger differs for ${key}`);
    h.gf += hg;
    h.ga += ag;
    a.gf += ag;
    a.ga += hg;
    if (hg === ag) { h.d += 1; a.d += 1; draws += 1; }
    else if (hg > ag) { h.w += 1; a.l += 1; }
    else { h.l += 1; a.w += 1; }
    const total = hg + ag;
    goals += total;
    if (total === 0) scoreless += 1;
    if (total >= 5) fivePlus += 1;
  }
  const table = game.sortedLeagueTable(state);
  assert.equal(new Set(table.map(row => row.club)).size, league.clubs.length, 'complete league table');
  for (const { club: team, ...row } of table) {
    const expected = totals.get(team);
    assert(expected && expected.w + expected.d + expected.l === matchesPerClub, `complete fixture list for ${team}`);
    expected.pts = 3 * expected.w + expected.d;
    for (const field of Object.keys(expected)) assert.equal(row[field], expected[field], `table ${field} for ${team}`);
  }

  let boards = game.leagueBoardsOf(state);
  if (control === 'missing-scorers' && boards) {
    boards = null;
    appliedControl = true;
  }
  assert(boards?.from === null, 'missing or incomplete league scorer book');
  const rivalGoals = game.bookShare(boards.input.book, boards.input.clubs);
  const managed = [...boards.input.mine, ...(boards.input.departed ?? [])];
  const managedNamed = managed.reduce((sum, row) => sum + row.goals, 0);
  const managedResidual = totals.get(club).gf - managedNamed;
  assert(managedResidual >= 0, 'managed scorer totals exceed league goals');
  assert.equal(rivalGoals.named + rivalGoals.own + rivalGoals.unnamed + managedNamed + managedResidual, goals, 'scorer book and league goals');
  const goldenBoot = game.leagueGoldenBoot(boards.input, totals.get(club));
  const recordedLeader = game.leaders(boards.input, 'goals', 1)[0];
  assert(recordedLeader?.n > 0, 'missing recorded league top scorer');
  const settled = game.finishSeason(state);
  assert.equal(settled.state.history.at(-1)?.season, state.season, 'completed season has no settled history');
  assert(!control || appliedControl, `negative control ${control} did not alter a record`);

  const points = table.map(row => row.pts);
  const average = mean(points);
  return {
    club, scoring: scoring ?? 'legacy', availability: availability ?? 'legacy',
    matches: fixtures.length, managedMatches: played.size, goals, draws, scoreless, fivePlus,
    pointsSd: Math.sqrt(mean(points.map(p => (p - average) ** 2))), pointsGap: points[0] - points.at(-1),
    goldenBoot: goldenBoot.status === 'confirmed' ? goldenBoot.winner[2] : null,
    recordedLeader: recordedLeader.n, namedGoals: rivalGoals.named + managedNamed,
    ownGoals: rivalGoals.own, unnamedGoals: rivalGoals.unnamed, managedResidual,
    injuries, injuryWeeks, majorInjuries, injuryDurations, expectedInjuryDays, missedLeagueSelections,
    ...(rivalAudit ? { rivalAudit: finishRivalAudit(rivalAudit, matchesPerClub, league.clubs.length - 1), rivalRules } : {}),
    ...(reserveRules ? { reserveEvidence: { ...reserveEvidence, distinct: reserveEvidence.distinct.size } } : {}),
  };
}

async function sampleWorker() {
  const { bundle, start, end, baseSeed, control, legacy, rivals, contracts, reserves } = workerData;
  globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const game = await import(pathToFileURL(bundle).href);
  for (let index = start; index < end; index += 1) {
    try {
      parentPort.postMessage({ index, sample: runSeason(game, index, baseSeed, control, legacy, rivals, contracts, reserves) });
    } catch (error) {
      throw new Error(`season ${index + 1}, seed ${sampleSeed(baseSeed, index)}: ${error.message}`, { cause: error });
    }
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    seasons: { type: 'string' }, workers: { type: 'string' }, seed: { type: 'string' },
    offset: { type: 'string' }, smoke: { type: 'boolean' }, control: { type: 'string' }, legacy: { type: 'boolean' }, rivals: { type: 'boolean' }, contracts: { type: 'boolean' }, reserves: { type: 'boolean' },
  } });
  const seasons = Number(values.seasons ?? (values.smoke ? 4 : 1000));
  const offset = Number(values.offset ?? 0);
  const workers = Number(values.workers ?? Math.min(2, availableParallelism(), seasons));
  const baseSeed = Number(values.seed ?? 1729);
  assert(Number.isSafeInteger(seasons) && seasons > 0, '--seasons must be a positive integer');
  assert(Number.isSafeInteger(offset) && offset >= 0 && offset + seasons <= 0x100000000, '--offset and --seasons must keep sample indexes in the unsigned 32-bit range');
  assert(Number.isSafeInteger(workers) && workers > 0 && workers <= seasons, '--workers must be between 1 and the sample count');
  assert(Number.isInteger(baseSeed) && baseSeed >= 0 && baseSeed <= 0xffffffff, '--seed must be an unsigned 32-bit integer');
  assert(values.control === undefined || (values.smoke && (controls.includes(values.control)
    || (values.rivals && rivalAuditControls.includes(values.control))
    || (values.contracts && values.control === 'missing-opening-contract')
    || (values.reserves && values.control === 'early-reserve'))), '--control must name a supported smoke control');
  assert(!values.legacy || values.control !== 'same-day-return', 'same-day return control requires dated injuries');
  assert(!values.legacy || !values.rivals, '--rivals requires the current ruleset');
  assert(!values.contracts || values.rivals, '--contracts requires --rivals');
  assert(!values.reserves || values.contracts, '--reserves requires --contracts');

  const started = performance.now();
  const tmp = await mkdtemp(path.join(tmpdir(), 'dukb-soccer-season-'));
  const threads = [];
  let completed = 0;
  const progressStep = Math.max(1, Math.ceil(seasons / 20));
  const samples = new Array(seasons);
  const seconds = () => Number(((performance.now() - started) / 1000).toFixed(1));
  const bundle = path.join(tmp, 'career.mjs');
  try {
    console.log(`Premier League season audit | ${seasons} ${values.smoke ? 'smoke' : 'screened'} seasons | offset ${offset} | ${workers} workers | base seed ${baseSeed}`);
    await build({ absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'error', stdin: { resolveDir: root, contents: `
      import '@/lib/clubManagerTactics';
      export * from '@/lib/clubManager';
      export { bookShare, leagueGoldenBoot, leaders } from '@/lib/clubManagerLeagueBoards';
      export { turnOnNoSack } from '@/lib/clubManagerStart';
      export { REAL_PREMIER_FIXTURE_KEY } from '@/lib/clubManagerFixtures';
      export { worldRosterKey, worldRosterView } from '@/lib/clubManagerWorldRoster';
      export { CM_VAR_LIVE } from '@/lib/clubManagerVarLive';
      export { cmVarGameAsk } from '@/lib/clubManagerVar';
      export { entryDatesOf } from '@/lib/clubManagerCalendar';
      export { addDays, daysBetween, isoDate, parseIsoDate } from '@/lib/calDate';
    ` } });
    console.log(`Production engine bundled with current rosters and fixture list in ${seconds()}s.`);
    await Promise.all(Array.from({ length: workers }, (_, slot) => new Promise((resolve, reject) => {
      const thread = new Worker(new URL(import.meta.url), { workerData: {
        bundle, start: offset + Math.floor(slot * seasons / workers), end: offset + Math.floor((slot + 1) * seasons / workers), baseSeed, control: values.control, legacy: values.legacy, rivals: values.rivals, contracts: values.contracts, reserves: values.reserves,
      } });
      threads.push(thread);
      thread.on('message', ({ index, sample }) => {
        samples[index - offset] = sample;
        completed += 1;
        if (completed % progressStep === 0 || completed === seasons) console.log(`Completed ${completed}/${seasons} at ${seconds()}s.`);
      });
      thread.once('error', reject);
      thread.once('exit', code => code === 0 ? resolve() : reject(new Error(`season worker exited ${code}`)));
    })));
  } finally {
    await Promise.all(threads.map(thread => thread.terminate()));
    await rm(bundle, { force: true });
    await rmdir(tmp);
  }

  assert.equal(completed, seasons, 'every requested season must finish');
  const sum = field => samples.reduce((total, sample) => total + sample[field], 0);
  const matches = sum('matches');
  const managedMatches = sum('managedMatches');
  assert.equal(matches, seasons * matchesPerLeague, 'whole league match sample');
  assert.equal(managedMatches, seasons * matchesPerClub, 'whole managed match sample');
  const nominalMatchHours = managedMatches * nominalHoursPerClubMatch;
  const confirmed = samples.flatMap(sample => sample.goldenBoot === null ? [] : [sample.goldenBoot]);
  const leaders = samples.map(sample => sample.recordedLeader);
  const metrics = {
    goalsPerMatch: sum('goals') / matches,
    drawShare: sum('draws') / matches,
    scorelessShare: sum('scoreless') / matches,
    fivePlusGoalsShare: sum('fivePlus') / matches,
    averagePointsSd: sum('pointsSd') / seasons,
    averagePointsGap: sum('pointsGap') / seasons,
    medianGoldenBootGoals: confirmed.length ? median(confirmed) : null,
    injuriesPer1000NominalMatchHours: sum('injuries') * 1000 / nominalMatchHours,
  };
  const rules = new Set(samples.map(sample => sample.scoring));
  assert.equal(rules.size, 1, 'sample uses one scoring ruleset');
  const availability = new Set(samples.map(sample => sample.availability));
  assert.equal(availability.size, 1, 'sample uses one availability ruleset');
  const cohorts = values.legacy ? null : durationBands.map((band, index) => {
    const incidents = samples.reduce((total, sample) => total + sample.injuryDurations[index], 0);
    return { days: band.label, incidents, per1000NominalMatchHours: incidents * 1000 / nominalMatchHours,
      faMatchComparatorPer1000Hours: band.comparator, window: band.window };
  });
  if (cohorts) assert.equal(cohorts.reduce((total, band) => total + band.incidents, 0), sum('injuries'));
  let rivalReport;
  if (values.rivals) {
    const rivalRules = new Set(samples.map(sample => sample.rivalRules));
    assert.equal(rivalRules.size, 1, 'sample uses one rival availability ruleset');
    rivalReport = summarizeRivalAudit(samples.map(sample => sample.rivalAudit), [...rivalRules][0]);
  }
  console.log(JSON.stringify({
    seasons, offset, baseSeed, scoring: [...rules][0], availability: [...availability][0],
    managedClubs: [...new Set(samples.map(sample => sample.club))], elapsedSeconds: seconds(),
    league: { matches, goals: sum('goals'), draws: sum('draws'), scoreless: sum('scoreless'), fivePlus: sum('fivePlus'),
      namedGoals: sum('namedGoals'), rivalOwnGoals: sum('ownGoals'), rivalUnnamedGoals: sum('unnamedGoals'), managedResidual: sum('managedResidual'),
      pointsSdSum: sum('pointsSd'), pointsGapSum: sum('pointsGap'), confirmedGoldenBoots: confirmed.length,
      confirmedGoldenBootGoalsHistogram: histogram(confirmed), recordedLeaderGoalsHistogram: histogram(leaders), medianRecordedLeaderGoals: median(leaders) },
    injuries: { managedMatches, nominalMatchHours, incidents: sum('injuries'), weeks: sum('injuryWeeks'), major: sum('majorInjuries'),
      cohorts, expectedDays: cohorts ? sum('expectedInjuryDays') : null, unavailableAtLeagueSelection: cohorts ? sum('missedLeagueSelections') : null,
      faMatchComparatorPer1000Hours: 24.9, scope: 'Managed league matches only, 11 x 90 minutes per team-match. Excludes training and other competitions and does not adjust for stoppage time or dismissals.' },
    metrics, windows, sources,
    ...(rivalReport ? { rivals: rivalReport } : {}),
    ...(values.contracts ? { openingContracts: { verifiedPerSeason: 37, seasonsChecked: completed } } : {}),
    ...(values.reserves ? { reserves: Object.fromEntries(Object.keys(samples[0].reserveEvidence).map(key =>
      [key, samples.reduce((total, sample) => total + sample.reserveEvidence[key], 0)])) } : {}),
  }));
  assert(!values.control, 'negative control unexpectedly passed');
  if (values.smoke) {
    console.log(`PASS smoke: fixture, table, scorer, injury${rivalReport ? ', rival lineup' : ''} and season records reconcile. Full-sample benchmarks were not applied.`);
    return;
  }
  const failures = Object.entries(windows).flatMap(([field, [low, high]]) => {
    const value = metrics[field];
    return Number.isFinite(value) && value >= low && value <= high ? [] : [`${field} ${value} outside ${low} to ${high}`];
  });
  for (const band of cohorts ?? []) {
    const [low, high] = band.window;
    if (band.per1000NominalMatchHours < low || band.per1000NominalMatchHours > high) {
      failures.push(`Injuries lasting ${band.days}: ${band.per1000NominalMatchHours} outside ${low} to ${high}`);
    }
  }
  if (confirmed.length < seasons * 0.95) failures.push(`Golden Boot confirmed in ${confirmed.length}/${seasons} seasons (need 95% coverage)`);
  if (rivalReport) failures.push(...rivalScreeningFailures(rivalReport));
  assert.equal(failures.length, 0, `realism screening failed:\n${failures.join('\n')}`);
  console.log('PASS realism: all measured season outcomes are inside the screening windows.');
}

await (isMainThread ? main() : sampleWorker());
