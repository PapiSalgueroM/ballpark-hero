// Offline. Real opening pairs, simulated results. See docs/DFB-POKAL.md.
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({ stdin: {
  resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPokal';
    export * from './src/lib/soccerCareerPokalCalendar';
    export * from './src/lib/soccerSeasonCalendar';
    export * from './src/data/soccerGermanCup';
    export * as E from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export * from './src/lib/soccerCareerHistoricalBundesliga';
    export * from './src/lib/soccerGermanSecondTier';
    export * from './src/lib/soccerCareerCup';
    export * from './src/lib/soccerCareerCupMoments';
    export * from './src/lib/soccerSeasonCompetitions';
    export * from './src/lib/soccerCareerCupPlayback';
    export { careerOpeningAnnualStats } from './src/lib/soccerCareerExtraCups';
    export { clubKeyOf } from './src/data/clubRivalries';
  `,
}, platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error' });
const history = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { E, saves } = history;
const clubs = E.FALLBACK_CLUBS;
const key = name => history.clubKeyOf(history.germanLedgerName(name));
const levels = year => {
  const first = history.historicalBundesligaMembers(year, 'Bayern Munich');
  const second = history.germanSecondTierRecord(year).map(c => c.club);
  const known = new Set([...first, ...second].map(key));
  assert.equal(known.size, 36);
  return { first, second, known };
};

// Digests of the 32 cross-checked pairs, sorted with host first.
const pairs = new Map([
  [2005, '7dd0d436476534297e14226c293f57f4489dbbe136096f2ce8acfd5a64503796'],
  [2006, 'd073dcf3ae69ca23b79f136bee06885951f72938cf46bca557397aeb625ff078'],
  [2007, '79525bb7d7682844430448a1770147d2db5a0437c06684b005d8e314c70a1de9'],
  [2008, 'c0cb90fc4071b989d4de03ec7ba8fe73f4db6bf32438a750b8e58e83275c9b2c'],
  [2009, 'cb03545f83ecb3481508d493f4f85b8ea80178c873e275f186714af0b150ee86'],
  [2010, '03a43fdaa87230780607f2f61fc78b400b8ec1cd20537244a6fe926efa7ad0bb'],
  [2011, '9c510ba2d9d57292a36f5a0aa46c5705d7dc86f47310991281bbc62090618183'],
  [2012, 'f489847270285f28c8edf795eb20897f42367dbc2d735389382b2ec8c9ad3684'],
  [2013, '7973263e85105b4e05819a289e6440607bced53b4cfe974f481243ff4d1a784d'],
  [2014, '499077e5a9896072190fc2d590a99db3e67f52d14ac3ecfebc00ab3160eb9d7f'],
  [2015, '48d623038f3ba0c4882d13af6f53a03840fdfafedc9766e17f202df3bc1f0978'],
  [2016, '7fe687be73844a94775c4dd2336b02e5bafacf1d0e277440ecaa448bbefe7790'],
  [2017, 'e897817c0a8c2e6262d40e6bddc3363985609e6e6a220a5daaa3078b001f7dd0'],
  [2018, '07ecea5d3f37cf06b0f1f9ace035d9ea1a51856744510b989258234454b2aef5'],
  [2019, '91cbdf49152c784db5bd13c9338ff6690eac19fb3cc7b99eea1b87b8ad03bbd0'],
  [2020, '792131ee3c9dbf7ed1e324550a0a4e2817d9086d6429f598e78bebdc66ba31a4'],
  [2021, 'c91274f9755fc9eee9d91532e1a2d4006c9033c76cae1b26917e0619c82c7480'],
  [2022, '20599091ce8af21d1a03cb7ab9f2b0a294a5574c0fbd2891d8a43b1c37bfcdfc'],
  [2023, '313ad2be917331e98440159408fd33a33a9351c524a9e5c9780044727e8de658'],
  [2024, 'bc5dfd6c8666d06b0de3b2a6723ba1233d97d1a22711f36a37afb3a4055f4232'],
  [2025, 'ee14c23e1d1d611af58a2885ebc512936064e29e85344d60cd5b19643df29837'],
]);
const digests = new Set();
for (const [y, digest] of pairs) {
  const field = history.GERMAN_CUP_OPENERS[y];
  const clubs = new Set(field.flat());
  assert.equal(field.length, 32);
  assert.equal(clubs.size, 64);
  const normalized = field.map(pair => pair.join('|')).sort().join('\n');
  assert.equal(createHash('sha256').update(normalized).digest('hex'), digest, 'First round ' + y);
  digests.add(digest);
  const { first, second } = levels(y);
  const absent = [...first, ...second.map(history.germanLedgerName)].filter(team => !clubs.has(team));
  assert.deepEqual(absent, y === 2013 ? ['Dynamo Dresden'] : []);
  assert.equal(clubs.has('Leipzig'), y === 2011 || y >= 2013);
  assert.equal([...clubs].filter(team => team.endsWith(' II')).length, y === 2005 ? 6 : y < 2008 ? 2 : 0);
}
assert.equal(digests.size, 21);
console.log('21 editions, 672 opening matches, 1,344 entrants');

// Keep two seed ranges separate so the game checks and the frequency
// checks can catch different errors. Visit all 378 possible first-team starts.
const counters = { draws: 0, games: 0, extra: 0, kicks: 0 };
const rates = {};
for (let y = 2005; y <= 2025; y++) {
  const { first, second } = levels(y);
  const rate = history.historicalBundesligaStrength(y);
  const tier2 = second.map(history.germanLedgerName);
  const pro = new Set([...first, ...tier2]);
  const tier = name => first.includes(name) ? 1 : tier2.includes(name) ? 2 : 3;
  const members = first.map(club => ({ club, strength: Math.round(46 + 5 * rate(club)) }));
  for (const club of first) {
    const input = { club, year: y, league: 'Bundesliga', members };
    for (let variant = 0; variant < 8; variant++) {
      const won = variant % 4 === 3;
      const league = { ...input, edition: 'played-league-1-a' + variant };
      const tournament = history.simulatePokal(league, won);
      assert.ok(tournament, [y, club].join(' '));
      counters.draws++;
      const { rounds, champion } = tournament;
      assert.equal(won, champion === club);
      let alive;
      for (let n = 0; n < 6; n++) {
        const matches = rounds[n];
        const all = matches.flatMap(m => m.teams);
        assert.equal(all.length, 64 >> n);
        assert.equal(new Set(all).size, all.length);
        if (alive) assert.deepEqual(all.sort(), alive.sort());
        if (n === 1) {
          const outsiders = all.filter(t => !pro.has(t));
          const mixed = matches.filter(m => pro.has(m.teams[0]) !== pro.has(m.teams[1]));
          assert.equal(mixed.length, Math.min(outsiders.length, 32 - outsiders.length));
        }
        for (const m of matches) {
          counters.games++;
          const { teams, goals, regulation, penalties, shootout, winner } = m;
          if (n !== 5) assert.ok(!pro.has(teams[0]) || pro.has(teams[1]));
          if (regulation) {
            assert.equal(regulation[0], regulation[1]);
            assert.ok(regulation[0] <= Math.min(...goals));
            counters.extra++;
          }
          if (penalties) {
            assert.ok(regulation);
            assert.equal(goals[0], goals[1]);
            counters.kicks++;
            assert.deepEqual(history.shootoutScore(shootout.first, shootout.kicks), { score: penalties, finished: true });
          }
          const result = penalties ?? goals;
          assert.notEqual(...result);
          assert.equal(winner, teams[result[0] > result[1] ? 0 : 1]);
        }
        alive = matches.map(m => m.winner);
      }
    }
    for (let n = 0; n < 16; n++) {
      const league = { ...input, edition: 'played-league-1-b' + n };
      const result = history.simulatePokal(league, n % 4 === 0);
      assert.ok(result);
      for (const game of result.rounds[0]) {
        const [h, a] = game.teams;
        if (a === club) continue;
        const category = String(tier(h)) + tier(a);
        const row = rates[category] ??= { wins: 0, attempts: 0 };
        row.wins += Number(game.winner === h);
        row.attempts++;
      }
    }
  }
}
assert.equal(counters.games, 190512);
assert.equal(counters.draws, 3024);
assert.ok(counters.extra > counters.kicks && counters.kicks > 0);
console.log(counters);

// Empirical frequencies among all 672 first-round matches. Compare
// non-player ties only. The player's trophy decision precedes this draw.
const observed = { 21: 17 / 53, 22: 17 / 30, 31: 40 / 325, 32: 59 / 264 };
for (const [category, target] of Object.entries(observed)) {
  const { wins, attempts } = rates[category];
  assert.ok(attempts > 8000 && Math.abs(wins / attempts - target) < (category[0] === '3' ? .04 : .10), category);
  console.log('Home wins by division', category, wins, attempts, (wins / attempts * 100).toFixed(2) + '%');
}

function seed(value) {
  Math.random = () => ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296);
}
let reads = 0, maximum = 0;
function reload(state) {
  const raw = saves.serializeSoccerCareerSave(state, 1);
  maximum = Math.max(maximum, raw.length);
  const parsed = saves.parseSoccerCareerSave(raw);
  assert.ok(saves.isSoccerCareerSave(parsed));
  reads++;
  return parsed;
}
function kickoff(year, offset, withPlayer = false, position = 'ST', suspension = 0, interactive = false, player = 'Jo Fields', penalties = false, extraTime = false, options = {}) {
  const employer = options.employer ?? 'Bayern Munich';
  const start = year - 2;
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const era = start < 2005 ? '2000-04' : start < 2010 ? '2005-09' : start < 2015 ? '2010-14' : start < 2020 ? '2015-19' : '2020-24';
  const youth = E.initCareer(player, 'Germany', position, era,
    stats, 81, start, clubs, null, 88, null, null, employer);
  seed(12309);
  const offers = E.advanceYouthYear(youth, clubs);
  seed(12310);
  const offer = offers.pendingOffers.find(o => o.club.name === employer);
  assert.ok(offer, employer);
  const signed = E.acceptOffer(offers, offer);
  assert.equal(signed.seasons.at(-1).year + 1, year);
  const career = { ...signed, historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2,
    ...(withPlayer && { historicalPokalPlayer: 1 }), ...(interactive && { historicalPokalPlay: 1 }),
    ...(penalties && { historicalPokalKicks: 1 }),
    ...(extraTime && { historicalPokalExtraTime: 1 }),
    ...(options.dates && { historicalPokalCalendar: 1 }),
    ...(options.dates === 2022 && { historicalPokalFrom: 2022 }),
    ...(options.leaguePhase && { germanLeaguePhaseCalendar: 1 }),
    ...(suspension && { pendingSuspensionMatches: suspension }) };
  seed(1388345438 + offset);
  return reload(E.advanceProSeason(career, clubs, true, false, false, true));
}
function opening(year, offset, withPlayer = false, position = 'ST', suspension = 0) {
  const [closed, view] = play(kickoff(year, offset, withPlayer, position, suspension));

  assert.equal(view.rounds.flatMap(r => r.matches).length, 306);
  assert.equal(view.roundsPlayed, 34);
  return { closed, view };
}
function play(c) {
  for (let step = 0; step < 76; step++) {
    const v = E.readPendingPlayedLeague(c);
    assert.ok(v);
    if (v.state === 'finished') return [c, v];
    const action = v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' };
    c = reload(E.advanceCareerPlayedLeague(c, clubs, action));
  }
  assert.fail('League did not finish');
}

function review(c) {
  switch (c.phase) {
    case 'newspaper': return E.dismissNewspaper(c);
    case 'season_summary': return E.dismissSummary(c, clubs);
    case 'ballon_dor': return E.dismissBallonDor(c, clubs);
    case 'international_debut': return E.dismissDebut(c, clubs);
    case 'world_cup': return E.dismissWorldCup(c, clubs);
    case 'rivalry_event': return E.dismissRivalryEvent(c, clubs);
    case 'transfer_window': return c.transferSituation?.type === 'contract_expiry' ? E.signExtension(c) : E.stayAtClub(c);
    case 'social_media_action': return E.dismissSocialMediaPhase(c, clubs);
    case 'random_events': return E.applyEventChoice(c, 0, clubs);
    case 'moral_dilemma': return c.pendingMoralDilemma
      ? E.applyMoralDilemmaChoice(c, c.pendingMoralDilemma.choices.length - 1) : E.dismissMoralDilemma(c, clubs);
    default: assert.fail('Unexpected ' + c.phase);
  }
}

// Read-only diagnostic. A positive remainder is not proof that the player
// scored in the cup. Separate season estimates can disagree in either direction.
function auditPlayer(year, offset, c, row, view, cup) {
  const before = JSON.stringify(c);
  const other = history.savedSeasonCompetitions(c, row).filter(q => q.id !== 'domestic');
  const otherGames = other.flatMap(q => q.matches);
  const teamGoals = row.cupRun.moments.ties.map(tie =>
    tie.shots.filter(([, side, result]) => side === 0 && result === 'goal').length);
  assert.deepEqual(teamGoals, cup.matches.map(t => t.goalsFor));
  assert.equal(view.stats.apps, row.leagueApps);
  const nonLeague = row.apps - view.stats.apps;
  const recordedGames = cup.matches.length + otherGames.length;
  const remainingGoals = row.goals - view.stats.goals - otherGames.reduce((sum, m) => sum + (m.playerGoals ?? 0), 0);
  const remainingAssists = row.assists - view.stats.assists - (row.clubCupRun?.playerAssists ?? 0);
  assert.ok(remainingAssists >= 0, 'League and European assists exceed the season total');
  if (row.clubCupRun?.playerAssists !== undefined) {
    const run = history.savedClubCampaign(c, row);
    const scoring = history.savedClubCampaignScoring(run);
    assert.equal(history.savedClubCampaignAssists(run, row, scoring), row.clubCupRun.playerAssists);
    if (year === 2025) {
      // Both earlier saves fit the team score and the annual count, but
      // included assists that the league had already credited.
      const excess = offset ? 4 : 2;
      const playerAssists = row.assists - view.stats.assists + excess;
      assert.ok(playerAssists <= Math.min(row.assists, scoring.maxAssists));
      const earlier = { ...row, clubCupRun: { ...run, playerAssists } };
      const copy = JSON.stringify(earlier);
      const saved = history.savedClubCampaign(c, earlier);
      assert.deepEqual(history.savedClubCampaignScoring(saved), scoring);
      assert.equal(history.savedClubCampaignAssists(saved, earlier, scoring), null);
      assert.equal(JSON.stringify(earlier), copy);
    }
  }
  assert.equal(JSON.stringify(c), before);
  return { year, offset, nonLeague, recordedGames, remainingGoals, remainingAssists, teamGoals };
}

// Run the same fixtures with player records switched on. Check scores and
// personal credits independently of the generator, including after review.
function auditRecordedPlayer(c, row, view) {
  const before = JSON.stringify(c);
  const player = history.readPokalPlayer(row);
  assert.ok(player, String(row.year));
  const competitions = history.savedSeasonCompetitions(c, row);
  const cup = competitions.find(q => q.id === 'domestic');
  const europe = competitions.find(q => q.id === 'club')?.matches ?? [];
  const totals = { apps: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0 };
  const defender = ['CB', 'LB', 'RB', 'GK'].includes(c.position);
  for (const [i, game] of cup.matches.entries()) {
    const tie = player.ties[i], record = row.cupRun.moments.ties[i];
    assert.deepEqual(game.pokalAppearance, tie);
    assert.equal(tie.opponent, game.opponent);
    assert.equal(tie.stage, record.stage);
    const steps = history.savedCupSteps(c, row, cup, i);
    assert.equal(steps[0].label, 'Kickoff');
    assert.deepEqual(steps.filter(s => !s.shootout).at(-1).score, [game.goalsFor, game.goalsAgainst]);
    const end = record.extra ? 121 : 91;
    const onPitch = record.shots.filter(([m]) => m >= tie.onAt && m < tie.offAt);
    const minutes = tie.offAt - tie.onAt;
    if (tie.role === 'starter' || tie.role === 'sub') {
      assert.ok(tie.onAt > 0 && minutes > 0 && tie.offAt <= end);
      assert.equal(tie.onAt === 1, tie.role === 'starter');
      assert.equal(game.playerGoals, tie.goals.length);
      if (tie.onAt > 1) assert.ok(steps.some(s => s.label === tie.onAt + '′ · You come on'));
      if (tie.offAt < end) assert.ok(steps.some(s => s.label === tie.offAt + '′ · You come off'));
      totals.apps++;
      if (tie.role === 'starter') totals.starts++;
    } else {
      assert.deepEqual([tie.onAt, tie.offAt, game.playerGoals], [0, 0, undefined]);
      assert.match(steps[0].detail, /injured|suspended|not in the squad/);
    }
    const credits = [...tie.goals, ...tie.assists];
    assert.equal(new Set(credits).size, credits.length);
    for (const m of credits) assert.ok(onPitch.some(([minute, side, result]) =>
      minute === m && side === 0 && result === 'goal'));
    for (const [label, expected] of [['You scored', tie.goals], ['Your assist', tie.assists]]) {
      const plays = steps.filter(s => s.detail?.includes(label));
      assert.deepEqual(plays.map(s => s.label), expected.map(m => m + '′ · Goal'));
      assert.ok(plays.every(s => !s.shootout));
    }
    assert.equal(tie.clean, defender && minutes >= 60 && !onPitch.some(([, s, r]) => s === 1 && r === 'goal'));
    totals.goals += tie.goals.length;
    totals.assists += tie.assists.length;
    totals.minutes += minutes;
    totals.cleanSheets += Number(tie.clean);
  }
  assert.deepEqual(cup.pokalTotals, totals);
  const selected = europe.filter(m => m.playerGoals !== undefined);
  assert.deepEqual(player.europe, europe.flatMap((m, i) => m.playerGoals !== undefined ? [i] : []));
  const annual = history.careerOpeningAnnualStats(row);
  const assists = row.clubCupRun?.playerAssists ?? 0;
  assert.ok(assists <= selected.reduce((s, g) => s + g.goalsFor - g.playerGoals, 0));
  assert.equal(annual.apps, view.stats.apps + totals.apps + selected.length);
  assert.equal(annual.goals, view.stats.goals + totals.goals + selected.reduce((s, g) => s + g.playerGoals, 0));
  assert.equal(annual.assists, view.stats.assists + totals.assists + assists);
  assert.equal(annual.cleanSheets, view.stats.cleanSheets + totals.cleanSheets
    + (defender ? selected.filter(g => !g.goalsAgainst).length : 0));
  assert.equal(before, JSON.stringify(c));
  return player;
}

function checkPlayerPairs(controls) {
  const roles = {};
  for (const { year, offset, row: original, world } of controls) {
    const { closed, view } = opening(year, offset, true);
    const c = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
    const row = c.seasons.at(-1);
    for (const key of ['playedLeague', 'cupRun', 'clubCupRun']) assert.deepEqual(row[key], original[key], year + ' ' + key);
    assert.deepEqual(c.phone.world, world);
    const player = auditRecordedPlayer(c, row, view);
    for (const tie of player.ties) roles[tie.role] = (roles[tie.role] ?? 0) + 1;
    if (year === 2005 && offset === 0) {
      assert.equal(original.apps - original.leagueApps, 19);
      assert.deepEqual([row.apps, row.leagueApps, player.europe.length], [40, 27, 10]);
      assert.deepEqual(player.ties.map(t => t.role), ['sub', 'rested', 'starter', 'starter']);
      assert.deepEqual(player.ties.map(t => t.goals), [[], [], [88], []]);
    }
    let next = c;
    for (let i = 0; i < 25 && next.phase !== 'playing'; i++) {
      seed(233 + i);
      next = reload(review(next));
    }
    assert.equal(next.phase, 'playing');
    assert.deepEqual(history.readPokalPlayer(next.seasons.at(-1)), player);
    if (offset === 7 && (year === 2005 || year === 2010)) examples.set(year, next);
  }
  assert.equal(controls.length, 42);
  console.log('Paired careers', controls.length, roles);
  for (const [position, offset, suspension, expected] of [
    ['ST', 1, 0, 'starter'], ['ST', 0, 1, 'suspended'], ['GK', 7, 0, 'starter'], ['CB', 0, 0, 'starter'],
  ]) {
    const { closed, view } = opening(2005, offset, true, position, suspension);
    const c = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
    const player = auditRecordedPlayer(c, c.seasons.at(-1), view);
    assert.equal(player.ties[0].role, expected);
    if (position !== 'ST') assert.ok(player.ties.some(t => t.clean));
  }
  console.log('Checked starter, suspension, goalkeeper and defender', { reads, maximum });
}

const audits = [], controls = [];
const previous = Math.random, clock = Date.now;
let games = 0, extras = 0, kicks = 0, longest = 0;
const examples = new Map();
let interactive;
try {
  Date.now = () => 1639145249445;
  for (let y = 2005; y <= 2025; y++) for (const offset of [0, 7]) {
    const { closed, view } = opening(y, offset);
    const settle = E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' });
    const c = reload(settle);
    const row = c.seasons.at(-1);
    assert.equal(row.year, y);
    assert.deepEqual(row.cupRun, settle.seasons.at(-1).cupRun);
    assert.equal(row.domesticCup, closed.pendingPlayedLeague.season.domesticCup);
    const cup = history.readCupRun(row);
    assert.ok(cup?.pokal);
    assert.equal(history.readPokalBracket(row).flat().length, 63);
    assert.equal(c.phone.world.cups.Bundesliga, cup.pokal.champion);
    assert.equal(row.domesticCup, cup.pokal.champion === row.club);
    assert.equal(history.cupChipLabel(row), 'DFB-Pokal');
    const comp = history.savedSeasonCompetitions(c, row).find(q => q.id === 'domestic');
    assert.equal(row.pokalPlayer, undefined);
    assert.equal(history.readPokalPlayer(row), null);
    assert.equal(comp.pokalTotals, undefined);
    if (process.argv.includes('--player-audit')) {
      audits.push(auditPlayer(y, offset, c, row, view, comp));
      controls.push({ year: y, offset, row, world: c.phone.world });
    }
    const calendar = history.cupCalendar([comp], 34, row.ratingPath);
    assert.deepEqual(calendar.map(q => q.afterLeague), [0, 9, 14, 21, 29, 34].slice(0, comp.matches.length));
    assert.equal(comp.matches.length, cup.stages.length);
    assert.equal(comp.matches.length, row.cupRun.moments.ties.length);
    assert.equal(comp.matches[0].opponent, history.GERMAN_CUP_OPENERS[y].find(pair => pair[1] === row.club)[0]);
    longest = Math.max(longest, JSON.stringify(row.cupRun).length);
    const before = JSON.stringify(c);
    for (const [i, game] of comp.matches.entries()) {
      const steps = history.savedCupSteps(c, row, comp, i);
      assert.equal(steps[0]?.label, 'Kickoff');
      assert.deepEqual(steps.filter(s => !s.shootout).at(-1).score, [game.goalsFor, game.goalsAgainst]);
      const stage = cup.stages[i], result = stage.stage === 'F' ? cup.final : stage;
      if (stage.regulation) {
        assert.deepEqual(steps.find(s => s.label === '90 minutes').score, stage.regulation);
        extras++;
      }
      if (result.pensFor !== undefined) {
        assert.deepEqual(steps.at(-1).score, [result.pensFor, result.pensAgainst]);
        assert.ok(steps.at(-1).shootout);
        kicks++;
      }
      games++;
    }
    assert.equal(before, JSON.stringify(c));
    let next = c;
    for (let i = 0; i < 25 && next.phase !== 'playing'; i++) {
      seed(233 + i);
      next = reload(review(next));
    }
    assert.equal(next.phase, 'playing');
    assert.deepEqual(next.seasons.at(-1).cupRun, row.cupRun);
    assert.deepEqual(history.readCupRun(next.seasons.at(-1)), cup);
    if (offset === 7 && (y === 2005 || y === 2010)) examples.set(y, next);
  }
  assert.equal(examples.size, 2);
  for (const save of examples.values()) assert.equal(save.seasons.at(-1).cupRun.final.decidedBy, 'penalties');
  console.log('42 careers', { reads, maximum, longest, games, extras, kicks });
  if (audits.length) {
    for (const audit of audits) console.log('Player totals', JSON.stringify(audit));
    console.log('More than recorded games', audits.filter(a => a.nonLeague > a.recordedGames).length);
    console.log('Below known goals', audits.filter(a => a.remainingGoals < 0).length);
    console.log('Below known assists', audits.filter(a => a.remainingAssists < 0).length);
    checkPlayerPairs(controls);
  }
  if (process.argv.includes('--playable')) {
    const { checkPlayable } = await import('./soccerCareerPokalDecisions.mjs');
    interactive = checkPlayable({ history, clubs, kickoff, reload, seed, review, play, auditRecordedPlayer });
    console.log('Total save reads including playable cup', reads, maximum);
  }
} finally {
  Math.random = previous;
  Date.now = clock;
}

if (process.argv.includes('--browser')) {
  await inspect();
  if (interactive) await interactive();
}

async function inspect() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [year, width] of [[2005, 320], [2010, 1366]]) {
      const closed = examples.get(year);
      const row = closed.seasons.at(-1);
      const { final, moments } = row.cupRun;
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(closed, 1) },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(60000);
      const button = name => page.getByRole('button', { name, exact: true });
      const raw = () => page.evaluate(k => localStorage.getItem(k), key);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await press(page.getByRole('link', { name: 'Resume slot 1' }));
        await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
      };
      const inspectWidth = async (node, label) => {
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1
          && [...el.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/pokal-' + year + '-' + label + '.png' });
      };
      const panel = page.getByRole('region', { name: 'Cup replay' });
      const bracket = async () => {
        await resume();
        await press(page.getByRole('button', { name: /Season replays/i }));
        await press(page.locator('[data-replay-row]').first());
        await press(page.locator('[data-centre-competition="domestic"]').first());
        const dialog = page.getByRole('dialog', { name: 'DFB-Pokal' });
        await dialog.waitFor();
        assert.equal(await dialog.locator('[data-centre-cup-open]').count(), 6);
        assert.ok((await dialog.innerText()).includes(moments.ties[0].opponent));
        const personal = dialog.getByRole('region', { name: 'Your DFB-Pokal stats' });
        if (row.pokalPlayer) {
          const counts = await personal.locator('dd').allTextContents();
          assert.deepEqual(counts.map(Number), year === 2005 ? [5, 2, 273, 1, 1, 0]
            : Object.values(history.savedSeasonCompetitions(closed, row).find(q => q.id === 'domestic').pokalTotals));
        } else assert.equal(await personal.count(), 0);
        await inspectWidth(dialog, 'run');
        await press(button('All 64 clubs'));
        const all = page.getByRole('region', { name: 'DFB-Pokal results' });
        assert.equal(await all.getByRole('listitem').count(), 32);
        await press(all.getByRole('button', { name: 'Final', exact: true }));
        assert.equal(await all.getByRole('listitem').count(), 1);
        assert.ok((await all.innerText()).includes('Cup winners · Bayern Munich'));
        await inspectWidth(all, 'draw');
        await press(button('Hide all clubs'));
      };
      const replay = async index => {
        await press(page.locator('[data-centre-cup-open="' + index + '"]'));
        const appearance = page.locator('[data-pokal-appearance]');
        const tie = row.pokalPlayer?.ties[index];
        if (tie) {
          assert.ok((await appearance.innerText()).includes((tie.offAt - tie.onAt) + ' min'));
          assert.ok((await appearance.innerText()).includes('Goals ' + tie.goals.length + ' · Assists ' + tie.assists.length));
          if (index === 0) await inspectWidth(appearance, 'role');
        } else assert.equal(await appearance.count(), 0);
        await press(button('Replay cup tie'));
        await panel.getByText('Kickoff', { exact: true }).waitFor();
        await press(button('Next moment'));
        assert.ok((await panel.innerText()).includes(moments.ties[index].shots[0][0] + '′'));
        if (tie && year === 2005 && index === 0) {
          const cup = history.savedSeasonCompetitions(closed, row).find(q => q.id === 'domestic');
          const steps = history.savedCupSteps(closed, row, cup, index);
          const goal = steps.findIndex(s => s.label === '76′ · Goal' && s.detail?.includes('You scored'));
          assert.ok(goal > 1);
          let subbed = false;
          for (let n = 2; n <= goal; n++) {
            await press(button('Next moment'));
            const label = await panel.locator('h4').innerText();
            assert.equal(label, steps[n].label);
            if (label === '59′ · You come on') subbed = true;
          }
          assert.ok(subbed);
          assert.ok((await panel.innerText()).includes('Bayern Munich · You scored'));
          await inspectWidth(panel, 'goal');
        }
        await press(button('Skip to end'));
      };
      try {
        await bracket();
        const before = await raw();
        await replay(0);
        const first = row.cupRun.stages[0];
        assert.ok((await panel.innerText()).includes(first.for + '-' + first.against));
        await inspectWidth(panel, 'opening');
        await press(button('Close cup replay'));
        await press(page.getByRole('button', { name: /All games/ }));
        await replay(5);
        const line = await panel.innerText();
        assert.ok(line.includes('Match ended ' + final.for + '-' + final.against));
        assert.ok(line.includes(final.pensFor + '-' + final.pensAgainst));
        await inspectWidth(panel, 'penalties');
        assert.equal(await raw(), before);
        await bracket();
        await replay(5);
        assert.equal(await panel.innerText(), line);
        assert.equal(await raw(), before);
        assert.deepEqual(errors, []);
        console.log(year, width, 'six ties, first opponent', first.opp, 'final', final.pensFor, final.pensAgainst, 'on penalties, save unchanged');
      } catch (error) {
        console.log('Browser failure', year, width, errors, (await page.locator('body').innerText()).slice(-1400));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
