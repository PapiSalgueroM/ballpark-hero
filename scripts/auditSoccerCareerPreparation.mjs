/**
 * Compare complete played Premier League seasons with and without opening player preparation.
 *   node scripts/auditSoccerCareerPreparation.mjs
 *   node scripts/auditSoccerCareerPreparation.mjs --seasons=100 --offset=1000
 *   node scripts/auditSoccerCareerPreparation.mjs --baseline-only
 *   node scripts/auditSoccerCareerPreparation.mjs --seasons=4 --control=missing-fixture
 * Does not write saves or call services. The league scorer and injury benchmarks require
 * all players, while this ledger records personal goals and availability only for the avatar.
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const roundCount = 38;
const matchCount = 380;
const positionProfiles = ['CM', 'LB', 'GK', 'ST'];
const goodChoices = {
  pressure: 'retain', 'open-lane': 'turn', overlap: 'track-runner',
  'isolated-carrier': 'close-carrier', 'cover-space': 'hold-shape', 'support-lane': 'offer-support',
  'keeper-outlet': 'release', 'keeper-press': 'clear-danger',
};

// Same inputs and descriptive bands as the Club Manager Premier League audit.
const benchmarks = {
  goalsPerMatch: [1115 / 380, 1045 / 380, 2.60, 3.10],
  drawShare: [93 / 380, 104 / 380, 0.20, 0.31],
  scorelessShare: [16 / 380, 27 / 380, 0.03, 0.09],
  fivePlusShare: [59 / 380, 49 / 380, 0.10, 0.19],
  pointsSd: [18.106, 15.426, 13.5, 20.5],
  pointsGap: [72, 65, 55, 82],
};
const sources = {
  fixtures2425: 'https://www.football-data.co.uk/mmz4281/2425/E0.csv',
  fixtures2526: 'https://www.football-data.co.uk/mmz4281/2526/E0.csv',
  goldenBoot: 'https://www.premierleague.com/en/news/1206108/premier-league-golden-boot-award-winners-and-top-scorers',
  matchInjuries: 'https://doi.org/10.1111/sms.70378',
};
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const seedOf = index => (1729 + Math.imul(index + 1, 0x9e3779b9)) >>> 0;

function seeded(seed, action) {
  const oldRandom = Math.random;
  const oldNow = Date.now;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  Date.now = () => Date.UTC(2026, 9, 31, 12);
  try { return action(); }
  finally { Math.random = oldRandom; Date.now = oldNow; }
}

function athleteProfiles(game) {
  const clubs = game.FALLBACK_CLUBS;
  const overall = 76;
  const attributes = Object.fromEntries(['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes']
    .map(name => [name, overall]));
  const careerProfiles = positionProfiles.flatMap(position => {
    const academy = seeded(2311597295, () => game.initCareer('Preparation Audit', 'England', position, '2020s',
      attributes, overall, 2026, clubs, null, 88, null, null, 'Arsenal'));
    const offers = seeded(12309, () => game.advanceYouthYear(academy, clubs));
    const offer = offers.pendingOffers.find(row => row.club.name === 'Arsenal');
    assert(offer, 'product setup did not offer Arsenal');
    const signed = seeded(12310, () => game.acceptOffer(offers, offer));
    const flagged = { ...signed, playedLeaguePreparation: game.PLAYED_LEAGUE_PREPARATION };
    const profiles = [];
    const seeds = [1388345438, ...Array.from({ length: 30 }, (_, index) => seedOf(2000 + index))];
    for (const seed of seeds) {
      const career = seeded(seed, () => game.advanceProSeason(flagged, clubs, true, false, false, true));
      const held = career.pendingPlayedLeague;
      if (!held?.ledger.preparation) continue;
      const { league, year, club, members, player, preparation } = held.ledger;
      assert.equal(league, 'Premier League');
      assert.equal(members.length, 20);
      profiles.push({ league, year, club, members, player, eligible: preparation.eligible,
        injuryWeeks: held.season.injuryWeeks ?? 0, suspensions: held.season.suspensionMatches ?? 0 });
    }
    assert(profiles.length >= 4, 'expected at least four product athlete inputs for each tested position');
    return profiles;
  });
  const openingYear = game.PREMIER_FIXTURES_2026.seasonStartYear;
  const openingMembers = game.PREMIER_FIXTURES_2026.clubs.map(club => {
    const alias = clubs.find(row => game.clubKeyOf(row.name) === game.clubKeyOf(club));
    assert(alias, `missing opening Career strength source for ${club}`);
    const tier = alias.tier;
    return { club, strength: Math.round(46 + 5 * (5 - tier + (game.eliteInYear(game.ELITE_CLUBS, club, openingYear) ? 0.5 : 0))) };
  });
  for (const promoted of ['Coventry City', 'Hull City', 'Ipswich Town']) {
    assert(openingMembers.some(row => row.club === promoted), `verified 2026 field lost ${promoted}`);
  }
  return careerProfiles.flatMap(profile => [profile, { ...profile, year: openingYear, members: openingMembers }]);
}

function prepareRound(game, state, good) {
  const previous = state.preparation.rounds.at(-1)?.minutes ?? 0;
  let next = game.preparePlayedLeagueMatch(state, previous >= 60 ? 'recover' : 'train');
  assert.notEqual(next, state, 'coach must accept an opening preparation decision');
  const current = next.preparation.current;
  if (current.moment) {
    const { id, situation, choices } = current.moment;
    const correct = goodChoices[situation];
    assert(choices.includes(correct));
    const choice = good ? correct : choices.find(value => value !== correct && !(value === 'release' && current.moment.role === 'midfield'));
    assert(choice);
    const resolved = game.resolvePlayedLeaguePreparation(next, id, choice);
    assert.equal(resolved.preparation.current.decision?.outcome, good ? 'positive' : 'negative');
    next = resolved;
  }
  return next;
}

function settle(game, input, eligible, good, rounds = roundCount) {
  let state = game.openPlayedLeague(input, true, eligible);
  assert(state, 'opening real Premier League shape was rejected');
  while (state.rounds.length < rounds) {
    const before = state.rounds.length;
    if (state.preparation && before < 3) state = prepareRound(game, state, good);
    state = game.advancePlayedLeague(state);
    if (state.pending) {
      state = state.pending.kind === 'defense'
        ? game.resolvePlayedLeagueDefense(state, state.pending.id, 'fast')
        : game.resolvePlayedLeagueGoal(state, state.pending.id, 'fast');
    }
    assert.equal(state.rounds.length, before + 1, 'played league round did not settle exactly once');
  }
  if (rounds !== roundCount) return state;
  for (let count = 0; count <= 20; count++) {
    const view = game.playedLeagueView(state);
    assert(view, 'settled played league was rejected');
    if (!view.tiebreak) return { state, view };
    state = game.settlePlayedLeagueTiebreak(state, view.tiebreak.id);
  }
  throw new Error('Neutral tiebreak did not settle');
}

function minutes(appearance) {
  return appearance ? appearance.offAt - appearance.onAt : 0;
}

function seasonStats(result, dropFixture) {
  const { state, view } = result;
  assert.equal(view.roundsPlayed, roundCount);
  assert.equal(view.state, 'finished');
  assert.equal(view.table.length, 20);
  assert(view.table.every(row => row.played === roundCount && row.points === 3 * row.wins + row.draws));
  const matches = view.rounds.flatMap(round => round.matches);
  if (dropFixture) {
    assert.equal(matches.length, matchCount, 'missing-fixture control must alter a complete list');
    matches.pop();
  }
  assert.equal(matches.length, matchCount, 'regular-season fixture count');
  assert.equal(new Set(matches.map(row => row.home + '|' + row.away)).size, matchCount, 'unique ordered fixture pair');
  assert(matches.every(row => Number.isInteger(row.homeGoals) && Number.isInteger(row.awayGoals)));
  const scoreTotals = matches.map(row => row.homeGoals + row.awayGoals);
  const goals = scoreTotals.reduce((sum, value) => sum + value, 0);
  assert.equal(view.table.reduce((sum, row) => sum + row.goalsFor, 0), goals, 'fixture and standings goals reconcile');
  const own = matches.filter(row => row.home === state.club || row.away === state.club);
  assert.equal(own.length, roundCount);
  let credits = 0;
  for (const row of own) {
    for (const goal of row.goals.filter(goal => goal.credit)) {
      assert(row.appearance && goal.minute >= row.appearance.onAt && goal.minute < row.appearance.offAt);
      assert.equal(goal.side, row.home === state.club ? 'home' : 'away');
      if (goal.credit === 'player') credits++;
    }
  }
  assert.equal(credits, view.stats.goals);
  const points = view.table.map(row => row.points);
  const averagePoints = mean(points);
  return {
    goalsPerMatch: goals / matchCount,
    drawShare: matches.filter(row => row.homeGoals === row.awayGoals).length / matchCount,
    scorelessShare: scoreTotals.filter(score => score === 0).length / matchCount,
    fivePlusShare: scoreTotals.filter(score => score >= 5).length / matchCount,
    pointsSd: Math.sqrt(mean(points.map(pointsValue => (pointsValue - averagePoints) ** 2))),
    pointsGap: points[0] - points.at(-1),
    starts: view.stats.starts, apps: view.stats.apps, playerGoals: view.stats.goals,
    minutes: own.reduce((sum, row) => sum + minutes(row.appearance), 0),
  };
}

function scoreLedger(state) {
  return state.rounds.map(row => [row.scores, row.goals.map(goal => [goal.side, goal.minute])]);
}

function checkUnavailable(game, { league, year, club, members, player }, scoring) {
  const appearances = [...player.appearances];
  appearances[0] = appearances[2] = { onAt: 1, offAt: 91 };
  const input = { league, year, club, members, seed: seedOf(2200), ...(scoring ? { scoring } : {}), player: { ...player, appearances } };
  const legacySelection = settle(game, input, undefined, true, 3);
  const prepared = settle(game, input, [false, true, false], true, 3);
  let blocked = 0;
  for (const round of [0, 2]) {
    const receipt = prepared.preparation.rounds[round];
    assert.equal(minutes(legacySelection.rounds[round].appearance), 90, 'controlled athlete was selected in the comparison');
    assert.equal(receipt.selection.reason, 'unavailable');
    assert.equal(prepared.rounds[round].appearance, null);
    assert.equal(receipt.trustAfter, receipt.trustBefore);
    assert(prepared.rounds[round].goals.every(goal => goal.credit === undefined));
    blocked++;
  }
  assert.deepEqual(scoreLedger(legacySelection), scoreLedger(prepared));
  return blocked;
}

function runPair(game, profile, index, control, scoring) {
  const { eligible, injuryWeeks, suspensions, ...template } = profile;
  const input = { ...template, seed: seedOf(index) };
  const legacy = settle(game, input, undefined, true);
  const markedInput = scoring ? { ...input, scoring } : input;
  const marked = settle(game, markedInput, eligible, true);
  const sameRules = scoring ? settle(game, markedInput, undefined, true) : legacy;
  const negative = settle(game, markedInput, eligible, false, 3);
  assert.equal(legacy.state.preparation, undefined);
  assert.equal(sameRules.state.edition, marked.state.edition, 'preparation must not re-key an unchanged scoring edition');
  assert.deepEqual(scoreLedger(sameRules.state), scoreLedger(marked.state), 'preparation changed scores or event timing on the same rules');
  assert.equal(marked.state.scoring, scoring, 'marked season opened with another scoring edition');
  const receipts = marked.state.preparation.rounds;
  assert.equal(receipts.length, 3);
  assert.equal(negative.preparation.rounds.length, 3);
  assert.equal(receipts[0].minutes, negative.preparation.rounds[0].minutes, 'first role decision cannot change elapsed selection');
  let unavailable = 0;
  for (const [round, receipt] of receipts.entries()) {
    assert.equal(receipt.minutes, minutes(marked.state.rounds[round].appearance), 'receipt minutes match appearance');
    assert.equal(receipt.trustBefore, receipts[round - 1]?.trustAfter ?? 0);
    assert(Math.abs(receipt.trustAfter) <= game.PLAYER_PREPARATION_TRUST_LIMIT);
    if (eligible[round]) continue;
    unavailable++;
    assert.equal(receipt.selection.reason, 'unavailable');
    assert.equal(receipt.minutes, 0);
    assert.equal(receipt.moment, undefined);
    assert.equal(receipt.trustBefore, receipt.trustAfter);
  }
  const sameScores = JSON.stringify(legacy.state.rounds.map(row => row.scores)) === JSON.stringify(marked.state.rounds.map(row => row.scores));
  return {
    legacy: seasonStats(legacy),
    marked: seasonStats(marked, control === 'missing-fixture'),
    sameScores, unavailable, injuryWeeks, suspensions, position: input.player.position, year: input.year,
    positiveMinutes: receipts.reduce((sum, row) => sum + row.minutes, 0),
    negativeMinutes: negative.preparation.rounds.reduce((sum, row) => sum + row.minutes, 0),
    positiveTrust: receipts.at(-1).trustAfter, negativeTrust: negative.preparation.rounds.at(-1).trustAfter,
    statuses: receipts.map(row => row.selection.status),
  };
}

function runBatch(game, profiles, offset, count, control, scoring) {
  return Array.from({ length: count }, (_, index) => {
    const sample = offset + index;
    return runPair(game, profiles[sample % profiles.length], sample, control, scoring);
  });
}

function showReport(pairs, profiles, offset, scoring) {
  if (!pairs.length) return;
  const aggregate = arm => Object.fromEntries(Object.keys(pairs[0][arm]).map(name => [name, mean(pairs.map(pair => pair[arm][name]))]));
  const legacy = aggregate('legacy');
  const marked = aggregate('marked');
  console.log('Paired seasons:', pairs.length, 'seed offset:', offset, 'career profiles:', profiles.length,
    'season year:', pairs[0].year, 'positions:', positionProfiles.join(', '), 'marked scoring:', scoring ?? 'legacy');
  console.log('Regular fixtures per arm:', pairs.length * matchCount,
    'identical legacy/marked score ledgers:', pairs.filter(pair => pair.sameScores).length,
    'identical same-rules score and timeline ledgers:', pairs.length);
  const rows = Object.fromEntries(Object.entries(benchmarks).map(([key, [real2425, real2526, lower, upper]]) => [key, {
    legacy: legacy[key].toFixed(3), marked: marked[key].toFixed(3), real2425: real2425.toFixed(3), real2526: real2526.toFixed(3),
    result: marked[key] < lower ? 'below prior audit band' : marked[key] > upper ? 'above prior audit band' : 'within prior audit band',
  }]));
  console.table(rows);
  console.log('Scoring draws per season, legacy/marked/2024/25/2025/26:',
    ((legacy.drawShare - legacy.scorelessShare) * matchCount).toFixed(1),
    ((marked.drawShare - marked.scorelessShare) * matchCount).toFixed(1), 77, 77);
  console.log('Per avatar-season legacy/marked:',
    Object.fromEntries(['apps', 'starts', 'minutes', 'playerGoals'].map(key => [key, [legacy[key].toFixed(2), marked[key].toFixed(2)]])));
  const statuses = pairs.flatMap(pair => pair.statuses);
  const preparedMinutes = pairs.map(pair => pair.positiveMinutes);
  const poorMinutes = pairs.map(pair => pair.negativeMinutes);
  if (pairs.length >= 50) assert(mean(preparedMinutes) > mean(poorMinutes), 'positive preparation decisions failed to earn more minutes');
  console.log('Opening preparation status counts:', Object.fromEntries(['starter', 'bench', 'out'].map(status => [status, statuses.filter(item => item === status).length])));
  console.log('Positive/poor role decisions per chapter, mean minutes:', mean(preparedMinutes).toFixed(2), mean(poorMinutes).toFixed(2),
    'mean final trust:', mean(pairs.map(pair => pair.positiveTrust)).toFixed(2), mean(pairs.map(pair => pair.negativeTrust)).toFixed(2));
  console.log('Avatar exposure:', pairs.reduce((sum, row) => sum + row.marked.minutes, 0) / 60, 'match player-hours;',
    pairs.reduce((sum, row) => sum + row.unavailable, 0), 'unavailable prepared fixtures;',
    pairs.filter(row => row.injuryWeeks > 0).length, 'year inputs with modeled injury weeks;',
    pairs.filter(row => row.suspensions > 0).length, 'year inputs with suspensions.');
  console.log('Coverage: one tracked avatar out of 20 clubs. League Golden Boot and injury incidence cannot be tested with this ledger.',
    'Real Golden Boot: 29 in 2024/25, 27 in 2025/26. FA match injury reference: 24.9 per 1,000 player-hours across PL and EFL.');
  console.log('Benchmark sources:', sources);
}

if (!isMainThread) {
  const game = await import(workerData.bundle);
  parentPort.postMessage(runBatch(game, workerData.profiles, workerData.offset, workerData.count, workerData.control, workerData.scoring));
} else {
  const { values } = parseArgs({ options: {
    seasons: { type: 'string', default: '1000' }, offset: { type: 'string', default: '0' },
    workers: { type: 'string', default: String(Math.min(4, availableParallelism())) },
    control: { type: 'string' },
    'baseline-only': { type: 'boolean' },
  } });
  const seasons = Number(values.seasons);
  const offset = Number(values.offset);
  const workers = Math.min(seasons, Number(values.workers));
  assert(Number.isSafeInteger(seasons) && seasons > 0 && Number.isSafeInteger(offset) && offset >= 0);
  assert(Number.isSafeInteger(workers) && workers > 0);
  assert(values.control === undefined || values.control === 'missing-fixture');
  const folder = await mkdtemp(join(tmpdir(), 'dukb-career-preparation-'));
  try {
    const outFile = join(folder, 'engine.mjs');
    await build({
      absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', outfile: outFile, logLevel: 'error',
      stdin: { resolveDir: root, contents: [
        "export * from '@/lib/soccerCareerPlayedLeague';",
        "export * from '@/lib/soccerCareerMatchPreparation';",
        "export { FALLBACK_CLUBS, ELITE_CLUBS, acceptOffer, advanceProSeason, advanceYouthYear, initCareer } from '@/lib/soccerCareerEngine';",
        "export { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';",
        "export { clubKeyOf } from '@/data/clubRivalries';",
        "export { eliteInYear } from '@/lib/soccerCareerLeague';",
      ].join('\n') },
    });
    const bundle = pathToFileURL(outFile).href;
    const game = await import(bundle);
    const profiles = athleteProfiles(game);
    const scoring = values['baseline-only'] ? undefined : game.PLAYED_PREMIER_SCORING_2026_V1;
    assert(values['baseline-only'] || scoring, 'expected the current played Premier League scoring marker');
    const parts = await Promise.all(Array.from({ length: workers }, (_, slot) => new Promise((resolve, reject) => {
      const start = Math.floor(slot * seasons / workers);
      const count = Math.floor((slot + 1) * seasons / workers) - start;
      const runner = new Worker(new URL(import.meta.url), { workerData: { bundle, profiles, offset: offset + start, count, control: values.control, scoring } });
      runner.once('message', resolve);
      runner.once('error', reject);
      runner.once('exit', code => { if (code !== 0) reject(new Error('Audit worker exit: ' + code)); });
    })));
    const pairs = parts.flat();
    assert.equal(pairs.length, seasons);
    console.log('Cohorts: real 2026 opening field and Career-generated 2028 field, both on the athlete game’s round-robin order.');
    console.log('Controlled unavailable selections blocked with unchanged score/timeline:', checkUnavailable(game, profiles[0], scoring));
    for (const year of new Set(pairs.map(pair => pair.year))) {
      showReport(pairs.filter(pair => pair.year === year), profiles.filter(profile => profile.year === year), offset, scoring);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
