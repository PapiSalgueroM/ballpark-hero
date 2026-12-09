/**
 * Played Soccer Career league book and equal-scoring comparison.
 * node scripts/auditSoccerCareerLeagueBook.mjs --seasons=1000 --opening=20
 * node scripts/auditSoccerCareerLeagueBook.mjs --seasons=100 --offset=1000 --opening=0
 * node scripts/auditSoccerCareerLeagueBook.mjs --depth --seasons=1000 --opening=20
 * node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=1000 --opening=20
 * node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=100 --offset=1000 --opening=0
 * node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=1 --opening=0 --control=wrong-halftime
 * node scripts/auditSoccerCareerLeagueBook.mjs --clock --seasons=4 --opening=0 --control=no-clock-improvement
 * node scripts/auditSoccerCareerLeagueBook.mjs --field --seasons=1000 --opening=20
 * node scripts/auditSoccerCareerLeagueBook.mjs --field --seasons=100 --offset=1000 --opening=0
 * node scripts/auditSoccerCareerLeagueBook.mjs --field --seasons=0 --opening=1 --control=missing-opening-names
 * node scripts/auditSoccerCareerLeagueBook.mjs --strength --seasons=1000 --opening=100
 * node scripts/auditSoccerCareerLeagueBook.mjs --strength --seasons=100 --offset=1000 --opening=0
 * node scripts/auditSoccerCareerLeagueBook.mjs --strength --seasons=4 --opening=0 --control=no-strength-effect
 * node scripts/auditSoccerCareerLeagueBook.mjs --seasons=2 --control=off-pitch
 * Fresh professional game setup supplies the rosters, strengths and playing-time inputs.
 * The audit advances the played league directly and performs no account or save writes.
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build } from 'esbuild';
import lzString from 'lz-string';

const root = fileURLToPath(new URL('../', import.meta.url));
const rounds = 38;
const fixtures = 380;
const verifiedRosterDate = '2026-09-03';
const provedOpeningClubs = ['Chelsea', 'Manchester United'];
const depthOpeningClubs = ['Arsenal', 'Chelsea', 'Liverpool', 'Manchester City', 'Manchester United'];
const goodChoices = {
  pressure: 'retain', 'open-lane': 'turn', overlap: 'track-runner', 'isolated-carrier': 'close-carrier',
  'cover-space': 'hold-shape', 'support-lane': 'offer-support', 'keeper-outlet': 'release', 'keeper-press': 'clear-danger',
};
const seedOf = index => (1729 + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
const sum = values => values.reduce((total, value) => total + value, 0);
const mean = values => sum(values) / values.length;
const goalsKey = (club, id) => JSON.stringify([club, id]);

// Full-time goals from the three pinned 380-match Football-Data E0 files.
// Rows index home goals and columns index away goals. 2023/24 is the historical comparison.
const realScores = {
  '2324': [[11, 20, 19, 7, 5, 3, 2, 0, 1], [22, 38, 24, 17, 7, 1], [24, 31, 27, 10, 4, 1],
    [18, 26, 13, 4, 2], [5, 9, 6, 4, 2], [8, 5, 1], [1, 2], []],
  '2425': [[16, 26, 28, 12, 5, 3, 1], [29, 45, 29, 11, 4, 2], [21, 33, 31, 5, 2, 1, 1],
    [11, 17, 11, 1, 1, 0, 1], [7, 10, 6, 3], [2, 2, 1, 1], [], [1]],
  '2526': [[27, 31, 15, 10, 2, 1], [22, 47, 27, 9, 4, 1], [29, 37, 26, 10, 1],
    [27, 20, 11, 3, 2], [2, 6, 3, 2, 1, 1], [1, 1, 1], [], []],
};
const halfTimeStates = ['scoreless', 'scoringTie', 'homeOneAhead', 'awayOneAhead', 'homeTwoPlus', 'awayTwoPlus'];
const recentHalfTime = [[198, 82], [81, 26], [204, 52], [142, 30], [83, 3], [52, 4]];

function halfTimeGroup(home, away) {
  if (home === away) return home ? 1 : 0;
  if (home - away === 1) return 2;
  if (away - home === 1) return 3;
  return home > away ? 4 : 5;
}

function clockLoss(scorelines, real) {
  let loss = 0;
  for (let home = 0; home <= 8; home++) for (let away = 0; away <= 8; away++) {
    const observed = real[home]?.[away] ?? 0;
    const simulated = scorelines[`${home}-${away}`] ?? 0;
    loss += (simulated - observed) ** 2 / Math.max(3, observed);
  }
  const overflow = sum(Object.entries(scorelines).filter(([key]) => key.split('-').some(goals => Number(goals) > 8))
    .map(([, count]) => count));
  return loss + overflow ** 2 / 3;
}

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

function bookMembers(game, members) {
  return members.map(member => {
    const club = game.FALLBACK_CLUBS.find(row => game.clubKeyOf(row.name) === game.clubKeyOf(member.club));
    return { ...member, tier: club?.tier ?? 4, country: club?.country ?? 'England' };
  });
}

function profileInputs(game, depth, field, strength) {
  const clubs = game.FALLBACK_CLUBS;
  const overall = 76;
  const attributes = Object.fromEntries(['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes']
    .map(name => [name, overall]));
  const opening = game.PREMIER_FIXTURES_2026;
  const openingMembers = opening.clubs.map(club => {
    const row = clubs.find(entry => game.clubKeyOf(entry.name) === game.clubKeyOf(club));
    assert(row, '2026 field is missing a product club');
    const elite = game.eliteInYear(game.ELITE_CLUBS, strength ? row.name : club, 2026);
    const tierStrength = Math.round(46 + 5 * (5 - row.tier + (elite ? 0.5 : 0)));
    return { club, strength: tierStrength, tier: row.tier, country: row.country };
  });
  const future = [];
  const published = [];
  for (const [position, homeClub] of [['CM', 'Arsenal'], ['LB', 'Chelsea'], ['GK', 'Manchester United'], ['ST', 'Everton']]) {
    const name = 'League Book Audit';
    const careerClub = clubs.find(row => game.clubKeyOf(row.name) === game.clubKeyOf(homeClub))?.name;
    assert(careerClub, `missing academy club ${homeClub}`);
    const academy = seeded(2311597295, () => game.initCareer(name, 'England', position, '2020s', attributes,
      overall, 2026, clubs, null, 88, null, null, careerClub));
    let offers, offer;
    for (let attempt = 0; attempt < 16 && !offer; attempt++) {
      offers = seeded(12309 + attempt, () => game.advanceYouthYear(academy, clubs));
      offer = offers.pendingOffers.find(row => game.clubKeyOf(row.club.name) === game.clubKeyOf(homeClub));
    }
    assert(offer, `the academy did not produce an actual ${homeClub} offer for ${position}`);
    const signed = seeded(12310, () => game.acceptOffer(offers, offer));
    const depthRule = field || strength ? game.PLAYED_PREMIER_DEPTH_V2 : depth ? game.PLAYED_PREMIER_DEPTH_V1 : undefined;
    const career = { ...signed, playedLeaguePreparation: game.PLAYED_LEAGUE_PREPARATION, playedLeagueBook: game.PLAYED_PREMIER_BOOK_V1,
      ...(depthRule ? { playedLeagueDepth: depthRule } : {}),
      ...(field || strength ? { playedLeagueScoring: game.PLAYED_PREMIER_SCORING_2026_V2 } : {}),
      ...(strength ? { playedPremierStrength: game.PREMIER_STRENGTH_V1 } : {}) };
    let accepted = 0;
    for (const seed of [1388345438, ...Array.from({ length: 15 }, (_, index) => seedOf(2000 + index))]) {
      const opened = seeded(seed, () => game.advanceProSeason(career, clubs, true, false, false, true));
      const pending = opened.pendingPlayedLeague;
      if (!pending) continue;
      const { ledger, season } = pending;
      assert(ledger.book && ledger.preparation && ledger.scoring && ledger.year > 2026, 'normal product path did not bind future league rules');
      const { league, year, club, members, player, scoring, book } = ledger;
      assert.equal(book.depth, depthRule);
      if (field || strength) assert.equal(scoring, game.PLAYED_PREMIER_SCORING_2026_V2);
      const promoted = strength ? (opened.leagueWorld?.movements ?? []).filter(move =>
        move.to === 'Premier League' && move.kind === 'promoted').map(move => move.club) : [];
      if (strength) {
        assert.equal(ledger.strength?.version, game.PREMIER_STRENGTH_V1, 'normal product entry did not capture strengths');
        assert(ledger.strengthSeal, 'normal product entry did not seal the strength capture');
        assert.deepEqual(ledger.strength, game.capturePremierStrength(members, year, ledger.seed, promoted));
      }
      const saveKey = game.squadSaveKey(career);
      const avatar = { name, position, rating: season.ovr ?? career.overall };
      const eligible = ledger.preparation.eligible;
      const profile = (input, rosterMembers, arrivals = []) => {
        const fieldBaseline = field
          ? game.capturePlayedBook(saveKey, input.year, rosterMembers, avatar, [], game.PLAYED_PREMIER_DEPTH_V1)
          : undefined;
        if (field) assert.equal(fieldBaseline?.depth, game.PLAYED_PREMIER_DEPTH_V1);
        return { input, eligible, saveKey, avatar, fieldBaseline, arrivals };
      };
      future.push(profile({ league, year, club, members, player, scoring, book }, bookMembers(game, members), promoted));
      if (accepted++ === 0) {
        const openingBook = game.capturePlayedBook(saveKey, opening.seasonStartYear, openingMembers, avatar, [], depthRule);
        assert(openingBook, 'published date coverage arm failed to capture its rosters');
        published.push(profile({ league, year: opening.seasonStartYear, club: homeClub, members: openingMembers, player, scoring,
          book: openingBook }, openingMembers));
      }
    }
    assert(accepted >= 4, `insufficient eligible profiles for ${position} at ${homeClub}`);
  }
  return { future, published };
}

function finish(game, input, eligible) {
  let state = game.openPlayedLeague(input, true, eligible);
  assert(state, 'played league rejected a product fixture input');
  for (let round = 0; round < rounds; round++) {
    if (eligible && round < 3) {
      const previousMinutes = state.preparation.rounds.at(-1)?.minutes ?? 0;
      state = game.preparePlayedLeagueMatch(state, previousMinutes >= 60 ? 'recover' : 'train');
      const moment = state.preparation.current?.moment;
      if (moment) {
        const choice = goodChoices[moment.situation];
        assert(moment.choices.includes(choice));
        state = game.resolvePlayedLeaguePreparation(state, moment.id, choice);
        assert.equal(state.preparation.current.decision.outcome, 'positive');
      }
    }
    state = game.advancePlayedLeague(state);
    if (state.pending) {
      state = state.pending.kind === 'defense'
        ? game.resolvePlayedLeagueDefense(state, state.pending.id, 'fast')
        : game.resolvePlayedLeagueGoal(state, state.pending.id, 'fast');
    }
    assert.equal(state.rounds.length, round + 1, 'round did not finish exactly once');
  }
  for (let ties = 0; ties <= 20; ties++) {
    const view = game.playedLeagueView(state);
    assert(view, 'product refused its finished save');
    if (!view.tiebreak) return { state, view };
    state = game.settlePlayedLeagueTiebreak(state, view.tiebreak.id);
  }
  throw Error('neutral tiebreak did not settle');
}

function checkParity(withBook, baseline) {
  const signature = view => view.rounds.map(({ matches }) => matches.map(({ home, away, homeGoals, awayGoals, goals }) =>
    [home, away, homeGoals, awayGoals, goals?.map(goal => [goal.minute, goal.side, goal.credit])]));
  assert.equal(withBook.state.edition, baseline.state.edition, 'same-scoring book rekeyed score draws');
  assert.deepEqual(signature(withBook.view), signature(baseline.view), 'book changed same-schedule scores, timeline or avatar credit');
  assert.deepEqual(withBook.view.table, baseline.view.table, 'book changed final standings');
  assert.deepEqual(withBook.view.stats, baseline.view.stats, 'book changed avatar statistics');
  assert.deepEqual(withBook.state.preparation, baseline.state.preparation, 'book changed coach progression');
  if (!baseline.state.book) assert.equal(baseline.view.book, undefined, 'old score ledger unexpectedly gained a book');
}

function checkFieldOpeningManifest(game, state) {
  const sources = { ...game.DEPTH_OPENING_2026, ...game.VERIFIED_FIELD_OPENING_2026,
    chelsea: game.CHELSEA_OPENING_2026, 'manchester united': game.MAN_UNITED_OPENING_2026 };
  const ids = new Set();
  const leagueIDs = new Set();
  for (const [index, { club }] of state.members.entries()) {
    const { players, before } = state.book.rosters[index];
    const expected = sources[game.clubKeyOf(club)];
    assert(expected?.length >= 20, `${club} has no complete source cohort for the published field`);
    assert.deepEqual(players.filter(row => row[4] === 'real').map(row => row[1]).sort(), expected.map(player => player.name).sort(),
      `${club} is missing verified opening names`);
    for (const player of expected) {
      if (!player.sourceId?.startsWith('pl-')) continue;
      assert(!leagueIDs.has(player.sourceId), `${player.name} has a league player ID already registered elsewhere`);
      leagueIDs.add(player.sourceId);
    }
    const names = new Set();
    for (const [id, name, , , identity] of players) {
      assert(identity === 'real' || (identity === 'unknown' && id.startsWith('role:')),
        `${club} uses a fictional name or an invalid unnamed role in the opening roster`);
      const key = name.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
      assert(!names.has(key), `${club} duplicates ${name} on its verified roster`);
      assert(!ids.has(id), `${club} duplicates a player ID in the verified field`);
      names.add(key);
      ids.add(id);
    }
    assert.equal(before?.date, verifiedRosterDate, `${club} must use the dated opening roster`);
    assert(before.players.every(player => player[4] === 'unknown'), `${club} contains a name before its opening snapshot`);
  }
}

function inspectSeason({ state, view }, control, clock, field = false) {
  const { book } = view;
  assert(book, 'finished played league is missing its book');
  assert.equal(view.roundsPlayed, rounds);
  assert.equal(view.state, 'finished');
  const matches = view.rounds.flatMap(round => round.matches);
  if (control === 'missing-fixture') {
    assert.equal(matches.length, fixtures, 'control requires a complete fixture ledger');
    matches.pop();
  }
  assert.equal(matches.length, fixtures, 'each completed match needs a fixture receipt');
  assert.equal(new Set(matches.map(match => JSON.stringify([match.home, match.away]))).size, fixtures);
  assert.equal(view.table.length, 20);
  assert(view.table.every(row => row.played === rounds && row.points === row.wins * 3 + row.draws));
  const rosters = new Map(state.members.map(({ club }, index) => [club, state.book.rosters[index]]));
  const active = new Map((state.book.carry ?? []).map(([id, , , injury]) => [id, injury.returnDate]));
  const seasonGoals = new Map();
  const startsByClub = new Map();
  const usedByClub = new Map();
  const priorStarting = new Map();
  const verifiedClubs = new Set();
  const verifiedWindowUsed = new Map();
  const verifiedWindowNamedUsed = new Map();
  const verifiedWindowStarted = new Map();
  const openingRolesByClub = {};
  const duration = [0, 0, 0, 0];
  let appliedControl = false;
  let npcMinutes = 0;
  let avatarMinutes = 0;
  let named = 0;
  let unnamed = 0;
  let ownGoals = 0;
  let injuries = 0;
  let appearances = 0;
  let starterSheets = 0;
  let substitutions = 0;
  let excluded = 0;
  let avatarGoals = 0;
  let avatarAssists = 0;
  let changes = 0;
  let shortChanges = 0;
  let shortTurns = 0;
  let turns = 0;
  let academyStarts = 0;
  let academyCameos = 0;
  let openingRoleSelections = 0;
  let openingNPCSelections = 0;
  let openingNamedXIs = 0;
  let openingXIs = 0;
  let secondHalfGoals = 0;
  let lateGoals = 0;
  let previousDay = '';
  const halfTime = Array.from({ length: 6 }, () => [0, 0]);
  const intervals = Array.from({ length: 6 }, () => [0, 0]);

  const track = (map, club, key) => {
    if (!map.has(club)) map.set(club, new Set());
    map.get(club).add(key);
  };
  function addCredit(club, player, credit) {
    const id = goalsKey(club, player.id);
    if (!seasonGoals.has(id)) seasonGoals.set(id, { goals: 0, assists: 0 });
    seasonGoals.get(id)[credit]++;
  }

  for (const match of matches) {
    const inVerifiedWindow = state.year === 2026 && match.date >= verifiedRosterDate;
    const receipt = book.fixture(match.id);
    assert(receipt?.played, `${match.round}: missing settled book for ${match.home} vs ${match.away}`);
    assert.equal(receipt.date, match.date);
    assert(receipt.date >= previousDay, 'fixture precedes the elapsed simulation date');
    previousDay = receipt.date;
    if (clock) {
      let previousMinute = 0;
      const fromTimeline = [0, 0];
      for (const { side, minute } of receipt.goals) {
        assert(Number.isInteger(minute) && minute >= 1 && minute <= 90 && minute >= previousMinute, 'clock events are out of order');
        assert(side === 'home' || side === 'away');
        const team = side === 'home' ? 0 : 1;
        intervals[Math.floor((minute - 1) / 15)][team]++;
        fromTimeline[team] += Number(minute <= 45);
        previousMinute = minute;
      }
      if (clock === 'v2') {
        let booked = receipt.halfTime;
        assert(Array.isArray(booked) && booked.length === 2 && booked.every(Number.isInteger), 'marked fixture needs its half-time score');
        if (control === 'wrong-halftime' && !appliedControl) {
          booked = [booked[0] + 1, booked[1]];
          appliedControl = true;
        }
        assert.deepEqual(booked, fromTimeline, `${match.home} R${match.round} half-time score and goal minutes disagree`);
      } else assert.equal(receipt.halfTime, undefined, 'old book unexpectedly acquired a recorded half-time');
      const status = halfTime[halfTimeGroup(...fromTimeline)];
      status[0]++;
      status[1] += Number(match.homeGoals === match.awayGoals);
    }
    const selected = new Map();
    for (const [label, recordedSide] of [['home', receipt.home], ['away', receipt.away]]) {
      let side = recordedSide;
      if (control === 'missing-starter' && !appliedControl) {
        assert.equal(side.starters.length, 11, 'missing-starter control requires an actual complete XI');
        side = { ...side, starters: side.starters.slice(1) };
        appliedControl = true;
      }
      const club = side.club;
      assert.equal(club, match[label]);
      const roster = rosters.get(club);
      const source = roster.before && match.date < roster.before.date ? roster.before.players : roster.players;
      const byId = new Map(source.map(player => [player[0], player]));
      const expectedAbsent = source.filter(([id]) => active.get(id) > match.date).map(([id]) => id).sort();
      assert.deepEqual(side.unavailable.map(row => row.id).sort(), expectedAbsent, `${club} R${match.round} active injuries`);
      side.unavailable.forEach(row => assert.equal(row.returnDate, active.get(row.id)));
      excluded += expectedAbsent.length;
      assert.equal(side.starters.length, 11, `${club} R${match.round} must name 11 starters from ${source.length - expectedAbsent.length} available NPCs`);
      assert.equal(side.starters.filter(player => player.pos === 'GK').length, 1, `${club} R${match.round} goalkeeper coverage`);
      assert(side.bench.length <= 9);
      const sheet = [...side.starters, ...side.bench];
      assert.equal(new Set(sheet.map(row => row.id)).size, sheet.length, `${club} R${match.round} duplicated a team-sheet identity`);
      if (inVerifiedWindow) {
        openingXIs++;
        openingNamedXIs += Number(side.starters.every(player => player.identity !== 'unknown'));
      }
      for (const player of sheet) {
        if (player.identity === 'you') {
          assert.equal(club, state.club);
          assert.equal(player.id, state.book.avatar[0]);
          continue;
        }
        const member = byId.get(player.id);
        assert(member, `${club} R${match.round} selected a player outside its dated roster`);
        assert.equal(member[1], player.name);
        assert.equal(member[4], player.identity);
        assert(!(active.get(player.id) > match.date), `${club} R${match.round} selected an injured player`);
        if (inVerifiedWindow) {
          openingNPCSelections++;
          if (player.identity === 'unknown') {
            openingRoleSelections++;
            openingRolesByClub[club] = (openingRolesByClub[club] ?? 0) + 1;
          }
        }
        if (state.year === 2026 && player.identity === 'real') {
          assert(inVerifiedWindow, 'post-window name appeared before verified registration');
          verifiedClubs.add(club);
        }
      }
      const intervals = new Map(side.appearances.map(row => [row.player.id, row]));
      assert.equal(intervals.size, side.appearances.length);
      const starts = new Set(side.starters.map(row => row.id));
      const bench = new Set(side.bench.map(row => row.id));
      const prior = priorStarting.get(club);
      if (prior) {
        const added = [...starts].filter(id => !prior.starts.has(id)).length;
        const days = (Date.parse(match.date) - Date.parse(prior.date)) / 86400000;
        changes += added;
        turns++;
        if (days <= 4) {
          shortChanges += added;
          shortTurns++;
        }
      }
      priorStarting.set(club, { starts, date: match.date });
      for (const savedCall of side.callUps ?? []) {
        let call = savedCall;
        if (control === 'wrong-call-up' && !appliedControl) {
          assert((call.role === 'starter' ? starts : bench).has(call.player.id), 'control requires a correctly selected call-up');
          call = { ...call, role: call.role === 'starter' ? 'bench' : 'starter' };
          appliedControl = true;
        }
        assert(call.player.academy && (call.role === 'starter' ? starts : bench).has(call.player.id),
          `${club} R${match.round} gives an academy call-up a role outside its team sheet`);
        if (call.role === 'starter') academyStarts++;
        else if (intervals.has(call.player.id)) academyCameos++;
      }
      for (const player of side.starters) {
        assert.equal(intervals.get(player.id)?.onAt, 1);
        track(startsByClub, club, player.id);
        if (inVerifiedWindow) track(verifiedWindowStarted, club, player.id);
      }
      const inPlay = side.appearances.filter(row => row.onAt > 1);
      assert(inPlay.length <= 5, `${club} R${match.round} exceeds the normal substitution allowance`);
      assert(new Set(inPlay.map(row => row.onAt).filter(minute => minute !== 46)).size <= 3);
      const avatar = side.appearances.find(row => row.player.identity === 'you');
      if (club === state.club) {
        assert.deepEqual(avatar ? { onAt: avatar.onAt, offAt: avatar.offAt } : null, match.appearance);
      }
      for (const { player, onAt, offAt } of side.appearances) {
        assert((onAt === 1 ? starts : bench).has(player.id), `${club} R${match.round} appearance without selection`);
        assert(Number.isInteger(onAt) && Number.isInteger(offAt) && onAt >= 1 && onAt < offAt && offAt <= 91);
        if (player.identity === 'you') avatarMinutes += offAt - onAt;
        else npcMinutes += offAt - onAt;
        track(usedByClub, club, player.id);
        if (inVerifiedWindow) {
          track(verifiedWindowUsed, club, player.id);
          if (player.identity !== 'unknown') track(verifiedWindowNamedUsed, club, player.id);
        }
        appearances++;
      }
      assert(sum(side.appearances.map(row => row.offAt - row.onAt)) <= 11 * 90);
      substitutions += inPlay.length;
      starterSheets++;
      selected.set(label, intervals);
    }

    if (match.goals) {
      assert.deepEqual(receipt.goals.map(({ side, minute }) => [side, minute]), match.goals.map(({ side, minute }) => [side, minute]));
      for (const [index, goal] of match.goals.entries()) {
        assert.equal(receipt.goals[index].scorer?.identity === 'you', goal.credit === 'player');
        assert.equal(receipt.goals[index].assist?.identity === 'you', goal.credit === 'assist');
      }
    }
    assert.equal(receipt.goals.filter(goal => goal.side === 'home').length, match.homeGoals, 'home score and events must match');
    assert.equal(receipt.goals.filter(goal => goal.side === 'away').length, match.awayGoals, 'away score and events must match');
    for (const original of receipt.goals) {
      let { side, minute, scorer, assist, kind } = original;
      secondHalfGoals += Number(minute > 45);
      lateGoals += Number(minute > 75);
      const sideView = receipt[side];
      const intervals = selected.get(side);
      if (control === 'off-pitch' && !appliedControl && scorer?.identity !== 'you' && kind !== 'og') {
        const inactive = sideView.bench.find(player => {
          const row = intervals.get(player.id);
          return player.identity !== 'unknown' && (!row || minute < row.onAt || minute >= row.offAt);
        });
        if (inactive) {
          assert.notEqual(scorer?.id, inactive.id, 'off-pitch control must change the credited identity');
          scorer = inactive;
          appliedControl = true;
        }
      }
      assert(Number.isInteger(minute) && minute >= 1 && minute <= 90);
      if (kind === 'og') {
        assert(!scorer && !assist);
        ownGoals++;
        continue;
      }
      for (const player of [scorer, assist]) {
        if (!player) continue;
        assert.notEqual(player.identity, 'unknown', 'unnamed role was credited as a player');
        const row = intervals.get(player.id);
        assert(row && row.onAt <= minute && minute < row.offAt, `${sideView.club} R${match.round} credits an off-pitch player`);
      }
      assert(!scorer || !assist || scorer.id !== assist.id, 'a player assisted their own goal');
      if (scorer) {
        addCredit(sideView.club, scorer, 'goals');
        named++;
        avatarGoals += Number(scorer.identity === 'you');
      } else unnamed++;
      if (assist) {
        addCredit(sideView.club, assist, 'assists');
        avatarAssists += Number(assist.identity === 'you');
      }
    }

    for (const injury of receipt.injuries) {
      const { club, player, returnDate, days } = injury;
      if (control === 'missing-injury' && !appliedControl && match.round < 32 && days >= 30) {
        assert(!(active.get(player.id) > match.date), 'missing-injury control needs a newly exposed identity');
        appliedControl = true;
        continue;
      }
      assert(club === match.home || club === match.away);
      const played = selected.get(club === match.home ? 'home' : 'away').get(player.id);
      assert(played && player.identity !== 'you' && played.onAt < played.offAt, 'NPC injury without match exposure');
      assert(!(active.get(player.id) > match.date), 'injury was counted again before the same player returned');
      assert(Number.isInteger(days) && days >= 1 && days <= 365);
      const expectedReturn = new Date(Date.parse(match.date) + (days + 1) * 86400000).toISOString().slice(0, 10);
      assert.equal(returnDate, expectedReturn);
      duration[days <= 7 ? 0 : days <= 28 ? 1 : days <= 89 ? 2 : 3]++;
      injuries++;
      active.set(player.id, returnDate);
    }
  }
  assert(!control || appliedControl, 'requested audit control did not run');
  assert.equal(starterSheets, 760);
  assert.equal(view.stats.goals, avatarGoals);
  assert.equal(view.stats.assists, avatarAssists);
  assert.equal(avatarMinutes, sum(state.rounds.map(({ appearance }) => appearance ? appearance.offAt - appearance.onAt : 0)));
  const leaders = book.leaders();
  assert.equal(leaders.matches, fixtures, 'league leaders are missing fixtures');
  assert.deepEqual({ named: leaders.named, unnamed: leaders.unnamed, ownGoals: leaders.ownGoals }, { named, unnamed, ownGoals });
  assert.equal(sum(view.table.map(row => row.goalsFor)), named + unnamed + ownGoals, 'season goals and scorer book differ');
  assert.deepEqual(new Map(leaders.players.map(({ club, player, goals, assists }) => [goalsKey(club, player.id), { goals, assists }])), seasonGoals);
  if (state.year === 2026) assert.deepEqual([...verifiedClubs].sort(),
    field ? [...rosters.keys()].sort() : state.book.depth ? depthOpeningClubs : provedOpeningClubs);
  const raw = JSON.stringify(state);
  const compressed = lzString.compressToUTF16(raw);
  const scorelines = {};
  let homeWins = 0;
  let awayWins = 0;
  let homeGoals = 0;
  let awayGoals = 0;
  let highScoring = 0;
  let homeZero = 0;
  let awayZero = 0;
  const skill = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
  const strengths = new Map(state.members.map(({ club, strength }) => [club, strength]));
  for (const match of matches) {
    const { homeGoals: home, awayGoals: away } = match;
    const key = `${home}-${away}`;
    scorelines[key] = (scorelines[key] ?? 0) + 1;
    homeWins += Number(home > away);
    awayWins += Number(away > home);
    highScoring += Number(home + away >= 5);
    homeGoals += home;
    awayGoals += away;
    homeZero += Number(home === 0);
    awayZero += Number(away === 0);
    if (clock) {
      const edge = strengths.get(match.home) - strengths.get(match.away);
      if (!edge) continue;
      const gap = Math.abs(edge);
      const bin = skill[gap <= 3 ? 0 : gap <= 10 ? 1 : 2];
      const strongerMargin = (home - away) * Math.sign(edge);
      bin[0]++;
      bin[1] += Number(strongerMargin > 0);
      bin[2] += Number(strongerMargin === 0);
      bin[3] += strongerMargin;
    }
  }
  if (clock) {
    assert.equal(sum(halfTime.map(row => row[0])), fixtures);
    assert.equal(sum(halfTime.map(row => row[1])), fixtures - homeWins - awayWins);
    assert.equal(sum(intervals.map(row => row[0])), homeGoals);
    assert.equal(sum(intervals.map(row => row[1])), awayGoals);
  }
  const points = view.table.map(row => row.points);
  const pointsMean = mean(points);
  const pointsSd = Math.sqrt(mean(points.map(value => (value - pointsMean) ** 2)));
  const pointsGap = Math.max(...points) - Math.min(...points);
  return { year: state.year, club: state.club, draws: matches.filter(row => row.homeGoals === row.awayGoals).length,
    goals: named + unnamed + ownGoals, top: state.year === 2026 && !field ? 0 : leaders.players[0]?.goals ?? 0, injuries, npcMinutes,
    duration, named, unnamed, ownGoals, excluded, avatarMinutes, appearances, substitutions, starterSheets,
    changes, turns, shortChanges, shortTurns, academyStarts, academyCameos, depth: Boolean(state.book.depth),
    scorelines, homeWins, awayWins, homeGoals, awayGoals, highScoring, pointsSd, pointsGap, secondHalfGoals, lateGoals,
    ...(clock ? { halfTime, intervals, skill, homeZero, awayZero } : {}),
    used: mean([...usedByClub.values()].map(value => value.size)), starters: mean([...startsByClub.values()].map(value => value.size)),
    rawChars: raw.length, packedChars: compressed.length, packedBytes: Buffer.byteLength(compressed),
    ...(state.year === 2026 ? { verifiedClubs: verifiedClubs.size, openingRoleSelections, openingRolesByClub,
      openingNPCSelections, openingNamedXIs, openingXIs,
      verifiedWindowUsed: mean(state.members.map(({ club }) => verifiedWindowUsed.get(club)?.size ?? 0)),
      verifiedWindowNamedUsed: mean(state.members.map(({ club }) => verifiedWindowNamedUsed.get(club)?.size ?? 0)),
      verifiedWindowStarted: mean(state.members.map(({ club }) => verifiedWindowStarted.get(club)?.size ?? 0)),
    } : {}) };
}

function compareNextCampaign(game, profile, previous, input) {
  const year = input.year + 1;
  const members = bookMembers(game, input.members);
  const injuries = game.playedLeagueBookInjuries(previous.state);
  const book = game.capturePlayedBook(profile.saveKey, year, members, profile.avatar, injuries, input.book.depth);
  assert(book, 'next campaign needs its own captured league book');
  const baseline = { ...input, year, seed: seedOf(input.seed) };
  delete baseline.book;
  const next = finish(game, { ...baseline, book }, undefined);
  checkParity(next, finish(game, baseline, undefined));
  assert.equal(next.state.preparation, undefined, 'next campaign cannot rerun the first-three chapter');
  const first = next.view.rounds[0].matches;
  const openingDay = first[0].date;
  const registered = new Set(book.rosters.flatMap(roster => roster.players.map(row => row[0])));
  const expected = injuries.filter(([id, , , injury]) => registered.has(id) && injury.returnDate > openingDay);
  assert.deepEqual(book.carry?.map(row => row[0]).sort() ?? [], expected.map(row => row[0]).sort());
  const openingAbsences = first.flatMap(match => {
    const receipt = next.view.book.fixture(match.id);
    assert(receipt, 'next campaign opening fixture report was rejected');
    return [...receipt.home.unavailable, ...receipt.away.unavailable].map(row => row.id);
  });
  assert.deepEqual(openingAbsences.sort(), expected.map(row => row[0]).sort(), 'carry did not affect selection at the next opening');
  return expected.length;
}

function checkOpeningBorrowers(game, profile, input) {
  const next = game.capturePlayedBook(profile.saveKey, input.year + 1, bookMembers(game, input.members),
    profile.avatar, [], input.book.depth);
  assert(next, 'next campaign needs its projected club rosters');
  for (const [club, name] of [['Bournemouth', 'Michele Di Gregorio'], ['Coventry City', 'Stephen Mfuni']]) {
    const index = input.members.findIndex(member => member.club === club);
    const opening = input.book.rosters[index]?.players.find(row => row[1] === name && row[4] === 'real');
    assert(opening, `${name} is missing from the verified ${club} opening`);
    assert(!next.rosters[index].players.some(row => row[0] === opening[0] || row[1] === name),
      `${name} carried on at ${club} after the published loan season`);
  }
}

const schedule = view => view.rounds.flatMap(({ matches }) => matches.map(({ home, away, date }) => [home, away, date]));

function checkReopened(game, complete, useCompression) {
  const raw = JSON.stringify(complete.state);
  const stored = useCompression ? lzString.decompressFromUTF16(lzString.compressToUTF16(raw)) : raw;
  assert(stored, 'saved match book archive could not be decoded');
  const saved = game.readPlayedLeague(JSON.parse(stored));
  assert.deepEqual(saved, complete.state, 'marked ledger did not round-trip');
  const replay = game.playedLeagueView(saved);
  assert.deepEqual(schedule(replay), schedule(complete.view));
  for (const round of [0, 2, rounds - 1]) for (const { id } of replay.rounds[round].matches) {
    assert.deepEqual(replay.book.fixture(id), complete.view.book.fixture(id), 'reloaded match receipt changed');
  }
}

function compareStrengthPair(game, complete, prior, reopen) {
  assert.equal(complete.state.scoring, game.PLAYED_PREMIER_SCORING_2026_V2);
  assert.equal(prior.state.scoring, complete.state.scoring);
  assert.equal(complete.state.book.depth, game.PLAYED_PREMIER_DEPTH_V2);
  assert.deepEqual(complete.state.book, prior.state.book, 'strength changed the opening book');
  assert.deepEqual(complete.state.members, prior.state.members, 'strength changed the tier inputs');
  assert.deepEqual(complete.state.player, prior.state.player, 'strength changed the player input');
  assert.deepEqual(complete.state.preparation, prior.state.preparation, 'strength changed the preparation choices or coach trust');
  assert.equal(complete.state.edition, prior.state.edition, 'strength changed the fixture or avatar RNG edition');
  assert.deepEqual(schedule(complete.view), schedule(prior.view), 'strength changed the fixtures or dates');
  assert.equal(complete.state.strength?.version, game.PREMIER_STRENGTH_V1);
  assert(complete.state.strengthSeal, 'marked league did not keep its strength seal');
  assert.equal(prior.state.strength, undefined, 'opt-out league gained a strength context');
  assert.equal(prior.state.strengthSeal, undefined, 'opt-out league gained a strength seal');
  const left = complete.view.rounds.flatMap(round => round.matches);
  const right = prior.view.rounds.flatMap(round => round.matches);
  assert.equal(left.length, fixtures);
  assert.equal(right.length, fixtures);
  let changedScores = 0;
  let changedOutcomes = 0;
  for (const [index, match] of left.entries()) {
    const original = right[index];
    const changed = match.homeGoals !== original.homeGoals || match.awayGoals !== original.awayGoals;
    changedScores += Number(changed);
    changedOutcomes += Number(Math.sign(match.homeGoals - match.awayGoals) !== Math.sign(original.homeGoals - original.awayGoals));
  }
  if (reopen) {
    checkReopened(game, complete, true);
    const altered = structuredClone(complete.state);
    const row = altered.strength.clubs[0];
    row[0] += row[0] === 1050 ? -1 : 1;
    assert.equal(game.readPlayedLeague(altered), null, 'archive accepted a changed rate with the original seal');
  }
  return { changedScores, changedOutcomes, changedChampion: Number(complete.view.table[0].club !== prior.view.table[0].club),
    avatar: complete.view.stats, priorAvatar: prior.view.stats };
}

function runSeason(game, profile, sample, published, control, clock, field, strength) {
  const input = { ...profile.input, seed: seedOf(sample),
    ...(clock || field || strength ? { scoring: game.PLAYED_PREMIER_SCORING_2026_V2 } : {}) };
  try {
    const strengthContext = strength ? game.capturePremierStrength(input.members, input.year, input.seed, profile.arrivals) : undefined;
    if (strength) assert(strengthContext, 'the marked field did not produce a strength context');
    if (control === 'missing-opening-names' && published) {
      const index = input.members.findIndex(member => member.club === 'Bournemouth');
      const verified = input.book.rosters[index];
      const formerlyUnnamed = profile.fieldBaseline.rosters[index];
      assert(verified.players.some(row => row[4] === 'real') && formerlyUnnamed.players.every(row => row[4] === 'unknown'),
        'opening names control needs different captured identities');
      const rosters = [...input.book.rosters];
      rosters[index] = { ...verified, players: formerlyUnnamed.players };
      input.book = { ...input.book, rosters };
    }
    const complete = finish(game, strength ? { ...input, strength: strengthContext } : input, profile.eligible);
    assert.equal(complete.view.book.schedule, published ? 'published-2026-27-pairs-v1' : 'premier-simulated-rounds-v1');
    if ((field || strength) && published) checkFieldOpeningManifest(game, complete.state);
    let yearTwo = 0;
    let carried = 0;
    if (!published) {
      const { book, ...baseline } = input;
      checkParity(complete, finish(game, strength ? { ...baseline, strength: strengthContext } : baseline, profile.eligible));
      if (sample % 100 === 0 && !control && !strength) {
        carried = compareNextCampaign(game, profile, complete, input);
        yearTwo = 1;
      }
    } else {
      const actual = complete.view.rounds.flatMap(({ matches }) => matches.map(match => [match.home, match.away]));
      assert.deepEqual(actual, game.PREMIER_FIXTURES_2026.rounds.flat(), 'published pairings do not match the released rounds and venues');
    }
    const inspectControl = control === 'missing-opening-names' ? undefined : control;
    const result = { ...inspectSeason(complete, inspectControl, clock || field || strength ? 'v2' : undefined, field || strength), yearTwo, carried };
    if (clock) {
      const prior = finish(game, { ...input, scoring: game.PLAYED_PREMIER_SCORING_2026_V1 }, profile.eligible);
      assert.equal(complete.state.scoring, game.PLAYED_PREMIER_SCORING_2026_V2);
      assert.equal(prior.state.scoring, game.PLAYED_PREMIER_SCORING_2026_V1);
      assert.deepEqual(complete.state.book, prior.state.book, 'score edition changed the captured rosters');
      assert.deepEqual(schedule(complete.view), schedule(prior.view), 'score edition changed fixtures or dates');
      result.clockBaseline = inspectSeason(prior, undefined, 'v1');
      if (sample % 100 === 0) checkReopened(game, complete, false);
    }
    if (field) {
      assert.equal(complete.state.scoring, game.PLAYED_PREMIER_SCORING_2026_V2);
      assert.equal(complete.state.book.depth, game.PLAYED_PREMIER_DEPTH_V2);
      const prior = finish(game, { ...input, book: profile.fieldBaseline }, profile.eligible);
      assert.equal(prior.state.scoring, complete.state.scoring);
      assert.equal(prior.state.book.depth, game.PLAYED_PREMIER_DEPTH_V1);
      assert.deepEqual(schedule(complete.view), schedule(prior.view), 'scope of the named roster changed the calendar');
      checkParity(complete, prior);
      result.fieldBaseline = inspectSeason(prior, undefined, 'v2');
      if (published) checkOpeningBorrowers(game, profile, input);
      if (published || sample % 100 === 0) {
        checkReopened(game, complete, true);
        result.reopened = true;
      }
    }
    if (strength) {
      const prior = finish(game, input, profile.eligible);
      const reopen = published || sample % 100 === 0;
      result.strengthPair = compareStrengthPair(game, complete, prior, reopen);
      result.strengthBaseline = inspectSeason(prior, undefined, 'v2', true);
    }
    return result;
  } catch (error) {
    throw new Error(`Season index ${sample}, seed ${input.seed}, ${input.year} ${input.club} ${input.player.position}: ${error.message}`, { cause: error });
  }
}

function runBatch(game, profiles, rows, control, clock, field, strength) {
  return rows.map(({ index, opening }) => {
    const cohort = opening ? profiles.published : profiles.future;
    return runSeason(game, cohort[index % cohort.length], index, opening, control, clock, field, strength);
  });
}

function report(rows, opening, field = false, strength = false) {
  if (!rows.length) return;
  const total = name => sum(rows.map(row => row[name]));
  const players = opening ? '2026/27 published opponents and modeled dates' : 'Career-generated future field';
  const exposure = total('npcMinutes') / 60;
  const injuryRates = [0, 1, 2, 3].map(band => 1000 * sum(rows.map(row => row.duration[band])) / exposure);
  const top = rows.map(row => row.top).sort((a, b) => a - b);
  const median = (top[Math.floor((top.length - 1) / 2)] + top[Math.floor(top.length / 2)]) / 2;
  const used = mean(rows.map(row => row.used));
  const starters = mean(rows.map(row => row.starters));
  const changes = total('changes') / total('turns');
  const shortChanges = total('shortChanges') / total('shortTurns');
  const substitutes = total('substitutions') / total('starterSheets');
  const depth = rows[0].depth;
  const totalMatches = rows.length * fixtures;
  const scorelines = new Map();
  for (const row of rows) for (const [score, count] of Object.entries(row.scorelines)) {
    scorelines.set(score, (scorelines.get(score) ?? 0) + count);
  }
  const perSeasonScorelines = Object.fromEntries([...scorelines].sort().map(([score, count]) => [score, count / rows.length]));
  console.log(players, { seasons: rows.length, matches: rows.length * fixtures, sheets: total('starterSheets'),
    ...(strength ? {} : { sameScoresAndAvatarTimelines: opening && !field ? 'published opponents differ from the baseline' : rows.length }),
    yearTwoPaired: total('yearTwo'), injuriesCarried: total('carried'),
    goalsPerMatch: total('goals') / totalMatches, draws: total('draws') / totalMatches,
    scorelessDrawsPerSeason: perSeasonScorelines['0-0'] ?? 0,
    scoringDrawsPerSeason: (total('draws') / rows.length) - (perSeasonScorelines['0-0'] ?? 0),
    homeWinsPerSeason: total('homeWins') / rows.length, awayWinsPerSeason: total('awayWins') / rows.length,
    homeGoalsPerMatch: total('homeGoals') / totalMatches, awayGoalsPerMatch: total('awayGoals') / totalMatches,
    fivePlusGoalsShare: total('highScoring') / totalMatches,
    secondHalfGoalShare: total('secondHalfGoals') / total('goals'), lastFifteenGoalShare: total('lateGoals') / total('goals'),
    pointsSd: total('pointsSd') / rows.length, pointsGap: total('pointsGap') / rows.length,
    named: total('named'), unnamed: total('unnamed'), ownGoals: total('ownGoals'),
    avatarHours: total('avatarMinutes') / 60, playerHours: exposure, freshNPCInjuries: total('injuries'),
    injuryRatePer1000NPCMatchHours: 1000 * total('injuries') / exposure,
    injuryRate1to7_8to28_29to89_90plus: injuryRates, unavailablePlayerFixtures: total('excluded'),
    usedPerClub: opening && field ? mean(rows.map(row => row.verifiedWindowUsed)) : used,
    uniqueStartersPerClub: opening && field ? mean(rows.map(row => row.verifiedWindowStarted)) : starters,
    ...(opening && field ? { usageWindow: 'September 3 onward' } : {}),
    changesPerXI: changes, changesAfterShortTurnaround: shortChanges,
    substitutesPerTeamMatch: substitutes, academyStarts: total('academyStarts'), academyCameos: total('academyCameos'),
    leagueBoot: opening && !field ? 'partial real coverage, not measured' : { median, p10: top[Math.floor(top.length * .1)], p90: top[Math.floor(top.length * .9)] },
    averageSingleLeagueRawChars: mean(rows.map(row => row.rawChars)),
    averageSingleLeagueCompressedChars: mean(rows.map(row => row.packedChars)),
    averageSingleLeagueCompressedUTF8Bytes: mean(rows.map(row => row.packedBytes)),
  });
  console.log('Score frequencies per season', perSeasonScorelines);
  const observedRate = 1000 * total('injuries') / exposure;
  if (rows.length >= 100) {
    assert(observedRate >= 22 && observedRate <= 28, `NPC match injury incidence ${observedRate} outside the predeclared 22 to 28 screen`);
    for (const [index, [low, high]] of [[5, 8], [8, 12], [5, 8], [1, 3]].entries()) {
      assert(injuryRates[index] >= low && injuryRates[index] <= high, `time-loss cohort ${index + 1} outside its reference screen`);
    }
  }
  if (opening) {
    if (field) assert(rows.every(row => row.verifiedClubs === 20), 'every published opponent must have a named opening roster');
    else assert(total('named') > 0 && total('unnamed') > total('named'), '2026 coverage should preserve missing names outside the verified clubs');
  } else {
    assert.equal(total('unnamed'), 0, 'future complete modeled rosters lost named attribution');
    if (rows.length >= 100) assert(median >= 19 && median <= 35, `median ${median} outside the broad Golden Boot screening band 19 to 35`);
    if (depth && rows.length >= 100) {
      assert(used >= 26.5 && used <= 30, `unique players used ${used} outside the depth screen`);
      assert(starters >= 23 && starters <= 26, `unique starters ${starters} outside the depth screen`);
      assert(changes >= 1.85 && changes <= 2.85 && shortChanges <= 3.4, `XI changes ${changes}, short-turnaround ${shortChanges} outside the rotation screen`);
      assert(substitutes >= 4.05 && substitutes <= 4.25, 'broader opportunities changed substitution frequency');
      assert(total('academyStarts') > 0 && total('academyCameos') > 0, 'academy players must earn both starts and cameos');
    }
    console.log('Observed league depth in 2024/25 and 2025/26: 28.70 and 27.55 players used per club, 25.00 and 24.15 unique starters. Career roster depth is modeled.');
  }
}

function reportField(rows, opening) {
  if (!rows.length) return;
  const summarize = list => {
    const total = name => sum(list.map(row => row[name]));
    const leaders = list.map(row => row.top).sort((a, b) => a - b);
    return {
      namedGoals: total('named'), unnamedGoals: total('unnamed'),
      usedPerClub: mean(list.map(row => opening ? row.verifiedWindowUsed : row.used)),
      startersPerClub: mean(list.map(row => opening ? row.verifiedWindowStarted : row.starters)),
      ...(opening ? { usedNamedPerClub: mean(list.map(row => row.verifiedWindowNamedUsed)),
        namedSelectionShare: 1 - total('openingRoleSelections') / total('openingNPCSelections'),
        entirelyNamedXIs: total('openingNamedXIs'), openingWindowXIs: total('openingXIs'),
      } : {}),
      substitutionsPerSide: total('substitutions') / total('starterSheets'),
      academyStarts: total('academyStarts'), academyCameos: total('academyCameos'),
      medianLeaderGoals: leaders[0] === 0 && opening ? null : mean([leaders[Math.floor((leaders.length - 1) / 2)], leaders[Math.floor(leaders.length / 2)]]),
      injuriesPer1000NPCHours: 60000 * total('injuries') / total('npcMinutes'),
      meanCompressedUTF8Bytes: mean(list.map(row => row.packedBytes)),
    };
  };
  const depthV1 = summarize(rows.map(row => row.fieldBaseline));
  const verifiedFieldV2 = summarize(rows);
  const rolesByClub = {};
  if (opening) {
    assert(verifiedFieldV2.namedGoals > depthV1.namedGoals, 'the new opening rosters should resolve previously unnamed goals');
    assert(verifiedFieldV2.unnamedGoals < depthV1.unnamedGoals, 'after-registration attribution left the same coverage gap');
    assert(verifiedFieldV2.namedSelectionShare >= .97, 'more than 3% of post-registration NPC selections have no verified name');
    for (const row of rows) for (const [club, count] of Object.entries(row.openingRolesByClub)) {
      rolesByClub[club] = (rolesByClub[club] ?? 0) + count;
    }
  }
  console.log(opening ? 'Published opening: depth V1 compared with verified field V2' : 'Generated season: depth V1 compared with verified field V2',
    { seasons: rows.length, pairedFixtures: rows.length * fixtures,
      reopened: rows.filter(row => row.reopened).length, borrowingsCheckedOnRollover: opening ? 2 * rows.length : 0,
      ...(opening ? { startsAndUsageWindow: 'September 3 onward, early role-only team sheets excluded',
        unnamedSelectionsAfterSeptember3: sum(rows.map(row => row.openingRoleSelections)),
        unnamedSelectionsByClub: rolesByClub,
      } : {}),
      depthV1, verifiedFieldV2 });
}

function clockSummary(rows) {
  const total = field => sum(rows.map(row => row[field]));
  const perSeason = field => total(field) / rows.length;
  const scores = {};
  for (const row of rows) for (const [key, count] of Object.entries(row.scorelines)) {
    scores[key] = (scores[key] ?? 0) + count / rows.length;
  }
  const fromRows = (field, index, column) => sum(rows.map(row => row[field][index][column]));
  const intervals = Array.from({ length: 6 }, (_, index) => [fromRows('intervals', index, 0), fromRows('intervals', index, 1)]);
  const halfTime = Object.fromEntries(halfTimeStates.map((state, index) => {
    const matches = fromRows('halfTime', index, 0);
    return [state, { matches: matches / rows.length, drawShare: fromRows('halfTime', index, 1) / matches }];
  }));
  const skill = ['1-3', '4-10', '11+'].map((difference, index) => {
    const matches = fromRows('skill', index, 0);
    const wins = fromRows('skill', index, 1);
    const draws = fromRows('skill', index, 2);
    return { difference, matches, wins: wins / matches, draws: draws / matches, upsets: (matches - wins - draws) / matches,
      margin: fromRows('skill', index, 3) / matches };
  });
  return {
    scoreless: scores['0-0'] ?? 0, scoringDraws: perSeason('draws') - (scores['0-0'] ?? 0),
    commonScores: Object.fromEntries(['1-0', '0-1', '1-1', '2-2', '1-2', '2-1', '3-3'].map(key => [key, scores[key] ?? 0])),
    weightedScoreLoss: Object.fromEntries(Object.entries(realScores).map(([year, actual]) => [year, clockLoss(scores, actual)])),
    goalsPerMatch: perSeason('goals') / fixtures, homeGoals: perSeason('homeGoals'), awayGoals: perSeason('awayGoals'),
    homeWins: perSeason('homeWins'), awayWins: perSeason('awayWins'), homeZero: perSeason('homeZero'), awayZero: perSeason('awayZero'),
    fivePlus: perSeason('highScoring') / fixtures, pointsSd: perSeason('pointsSd'), pointsGap: perSeason('pointsGap'),
    secondHalf: total('secondHalfGoals') / total('goals'), finalFifteen: total('lateGoals') / total('goals'),
    homeBeforeHalf: sum(intervals.slice(0, 3).map(row => row[0])) / total('homeGoals'),
    awayBeforeHalf: sum(intervals.slice(0, 3).map(row => row[1])) / total('awayGoals'),
    byFifteen: intervals.map(row => row.map(goals => goals / rows.length)),
    halfTime, skill,
  };
}

function checkClockBands(current, fivePlusMax = .175) {
  const within = (value, low, high, label) => assert(value >= low && value <= high, `${label} ${value} outside ${low} to ${high}`);
  within(current.scoringDraws, 70, 82, 'scoring draws per season');
  within(current.scoreless, 14, 28, 'scoreless draws per season');
  for (const [score, low, high] of [['1-1', 42, 51], ['2-2', 21, 32], ['1-2', 23, 31], ['2-1', 29, 39]]) {
    within(current.commonScores[score], low, high, `${score} per season`);
  }
  within(current.goalsPerMatch, 2.68, 3.02, 'goals per match');
  within(current.homeGoals, 545, 620, 'home goals per season');
  within(current.awayGoals, 450, 555, 'away goals per season');
  within(current.homeWins, 150, 170, 'home wins per season');
  within(current.awayWins, 110, 139, 'away wins per season');
  within(current.fivePlus, .11, fivePlusMax, 'five-or-more share');
  within(current.secondHalf, .54, .59, 'second-half goal share');
  within(current.finalFifteen, .18, .22, '76-90 goal share');
  within(current.homeBeforeHalf, .40, .52, 'first-half share of home goals');
  within(current.awayBeforeHalf, .37, .48, 'first-half share of away goals');
  for (const [state, low, high] of [['scoreless', .29, .48], ['scoringTie', .25, .46],
    ['homeOneAhead', .17, .32], ['awayOneAhead', .16, .32]]) {
    within(current.halfTime[state].drawShare, low, high, `full-time draw from ${state}`);
  }
  within(current.pointsSd, 15, 20.75, 'points standard deviation');
  within(current.pointsGap, 55, 80, 'champion to bottom points gap');
}

function reportStrength(rows, opening, control) {
  if (!rows.length) return;
  const priorRows = rows.map(row => row.strengthBaseline);
  const prior = clockSummary(priorRows);
  const current = clockSummary(rows);
  const avg = (list, field) => mean(list.map(row => row[field]));
  const avatar = field => Object.fromEntries(Object.keys(rows[0].strengthPair[field]).map(stat =>
    [stat, mean(rows.map(row => row.strengthPair[field][stat]))]));
  const playerStats = (list, avatarKey) => {
    const top = list.map(row => row.top).sort((a, b) => a - b);
    const exposure = sum(list.map(row => row.npcMinutes)) / 60;
    return {
      injuriesPer1000Hours: 1000 * sum(list.map(row => row.injuries)) / exposure,
      injuryRatesByDuration: [0, 1, 2, 3].map(band => 1000 * sum(list.map(row => row.duration[band])) / exposure),
      activePlayerHours: exposure / list.length,
      playersUsedPerClub: avg(list, opening ? 'verifiedWindowUsed' : 'used'),
      startersPerClub: avg(list, opening ? 'verifiedWindowStarted' : 'starters'),
      goldenBootMedian: (top[Math.floor((top.length - 1) / 2)] + top[Math.floor(top.length / 2)]) / 2,
      avatar: avatar(avatarKey),
    };
  };
  const changedScores = avg(rows.map(row => row.strengthPair), 'changedScores');
  const changedOutcomes = avg(rows.map(row => row.strengthPair), 'changedOutcomes');
  const changedChampions = sum(rows.map(row => row.strengthPair.changedChampion));
  console.log(opening ? 'Published 2026 field, paired preseason strength' : 'Generated future field, paired preseason strength');
  console.dir({ seasons: rows.length, matchesPerEdition: rows.length * fixtures, requiredScreen: rows.length >= 100,
    tierV2: { ...prior, players: playerStats(priorRows, 'priorAvatar') },
    strengthV1: { ...current, players: playerStats(rows, 'avatar') },
    paired: { changedScoresPerSeason: changedScores, changedOutcomesPerSeason: changedOutcomes, changedChampions,
      pointsGapChange: current.pointsGap - prior.pointsGap, goalsPerMatchChange: current.goalsPerMatch - prior.goalsPerMatch,
      scoringDrawsChange: current.scoringDraws - prior.scoringDraws, fivePlusShareChange: current.fivePlus - prior.fivePlus },
  }, { depth: null });
  if (control === 'no-strength-effect') assert.equal(changedScores, 0, 'no-effect control did not neutralize regulation strength rates');
  assert(changedScores >= .10 * fixtures && changedOutcomes >= .05 * fixtures,
    'marked preseason strength must change paired fixture scores and outcomes');
  if (rows.length < 100) return;
  checkClockBands(current);
  const gapLoss = prior.pointsGap - current.pointsGap;
  assert(gapLoss <= (opening ? 1.5 : 5), `paired points gap lost ${gapLoss} points`);
  assert(Math.abs(current.goalsPerMatch - prior.goalsPerMatch) <= .12, 'strength moved aggregate goals by more than .12 per match');
  assert(current.fivePlus - prior.fivePlus <= .01, 'strength raised the five-plus share by more than one percentage point');
}

function reportClock(rows, opening, control) {
  if (!rows.length) return;
  const observed = clockSummary(rows);
  const prior = clockSummary(rows.map(row => row.clockBaseline));
  const noImprovement = control === 'no-clock-improvement';
  if (noImprovement) assert.notDeepEqual(observed.commonScores, prior.commonScores, 'score distribution control needs different production results');
  const current = noImprovement ? prior : observed;
  console.log(opening ? 'Published 2026 field, paired score editions' : 'Generated future field, paired score editions');
  console.dir({ seasons: rows.length, matchesPerEdition: rows.length * fixtures, requiredScreen: rows.length >= 100 || noImprovement,
    splitGoalMinutesV1: prior, scoreStateV2: current }, { depth: null });
  if (rows.length < 100 && !noImprovement) return;
  const within = (value, low, high, label) => assert(value >= low && value <= high, `${label} ${value} outside ${low} to ${high}`);
  const recentLoss = totals => totals['2425'] + totals['2526'];
  assert(recentLoss(current.weightedScoreLoss) <= 0.92 * recentLoss(prior.weightedScoreLoss),
    'recent weighted full score distribution must improve by 8%');
  assert(current.weightedScoreLoss['2324'] <= 1.10 * prior.weightedScoreLoss['2324'], 'older high-scoring season is materially farther away');
  checkClockBands(current, Math.min(.175, prior.fivePlus + .005));
  assert(current.scoringDraws >= prior.scoringDraws + 10, 'scoring draws barely moved');
  assert(current.scoreless <= prior.scoreless + 3, 'draw improvement inflated 0-0');
  for (const score of ['1-2', '2-1']) {
    assert(current.commonScores[score] >= prior.commonScores[score] - 1, `new score law depleted already sparse ${score}`);
  }
  within(Math.abs(current.goalsPerMatch - prior.goalsPerMatch), 0, .12, 'paired goals per match movement');
  assert(current.secondHalf >= prior.secondHalf + .04, 'second-half timing barely moved');
  within(current.pointsGap - prior.pointsGap, -5, 7, 'paired standings gap movement');
  const stronger = current.skill[2];
  const strongerBefore = prior.skill[2];
  within(stronger.wins, Math.max(.66, strongerBefore.wins - .075), 1, 'win rate for an 11+ strength advantage');
  within(stronger.margin, Math.max(1.1, strongerBefore.margin - .4), strongerBefore.margin + .4, 'goal margin for an 11+ strength advantage');
}

if (!isMainThread) {
  const game = await import(workerData.bundle);
  parentPort.postMessage(runBatch(game, workerData.profiles, workerData.rows, workerData.control, workerData.clock, workerData.field, workerData.strength));
} else {
  const started = performance.now();
  const { values } = parseArgs({ options: {
    seasons: { type: 'string', default: '1000' }, opening: { type: 'string', default: '20' }, offset: { type: 'string', default: '0' },
    workers: { type: 'string', default: String(Math.min(4, availableParallelism())) }, control: { type: 'string' },
    depth: { type: 'boolean', default: false }, clock: { type: 'boolean', default: false }, field: { type: 'boolean', default: false },
    strength: { type: 'boolean', default: false },
  } });
  const [count, opening, offset, requestedWorkers] = [values.seasons, values.opening, values.offset, values.workers].map(Number);
  assert([count, opening, offset].every(number => Number.isSafeInteger(number) && number >= 0) && count + opening > 0);
  assert(Number.isSafeInteger(requestedWorkers) && requestedWorkers > 0);
  const clockControls = ['wrong-halftime', 'no-clock-improvement'];
  const noStrength = values.control === 'no-strength-effect';
  assert([undefined, 'missing-fixture', 'off-pitch', 'missing-starter', 'missing-injury', 'wrong-call-up', 'missing-opening-names',
    'no-strength-effect', ...clockControls].includes(values.control));
  assert(!clockControls.includes(values.control) || values.clock, 'selected control requires --clock');
  assert([values.field, values.clock, values.strength].filter(Boolean).length <= 1, 'choose one of --field, --clock or --strength');
  assert(!noStrength || values.strength, 'no-effect control requires --strength');
  assert(values.control !== 'missing-opening-names' || (values.field && opening > 0), 'opening names control requires --field and a published season');
  const fixtureControl = values.control === 'no-clock-improvement' || noStrength ? undefined : values.control;
  const rows = [
    ...Array.from({ length: count }, (_, local) => ({ index: offset + local, opening: false })),
    ...Array.from({ length: opening }, (_, local) => ({ index: 50000 + offset + local, opening: true })),
  ];
  const workers = Math.min(rows.length, requestedWorkers);
  const folder = await mkdtemp(join(tmpdir(), 'dukb-career-league-book-'));
  try {
    const outFile = join(folder, 'engine.mjs');
    let neutralized = false;
    await build({ absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', outfile: outFile, logLevel: 'error',
      plugins: noStrength ? [{ name: 'neutralize-strength-scoring', setup: ({ onLoad }) => {
        onLoad({ filter: /soccerCareerPlayedLeague\.ts$/ }, async ({ path }) => {
          const source = await readFile(path, 'utf8');
          const clockRate = 'league.strength ? premierMatchRates(league.strength, pair[0], pair[1]) : undefined';
          assert.equal(source.split(clockRate).length, 2, 'no-effect control must find the exact regulation strength call');
          neutralized = true;
          return { contents: source.replace(clockRate, 'undefined'), loader: 'ts' };
        });
      } }] : [],
      stdin: { resolveDir: root, contents: [
        "export * from '@/lib/soccerCareerPlayedLeague';",
        "export * from '@/lib/soccerCareerMatchPreparation';",
        "export { PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V1, PLAYED_PREMIER_DEPTH_V2 } from '@/lib/soccerCareerPlayedLeagueBook';",
        "export { capturePlayedBook } from '@/lib/soccerCareerPlayedLeagueBookCapture';",
        "export { squadSaveKey } from '@/lib/soccerClubSquad';",
        "export { FALLBACK_CLUBS, ELITE_CLUBS, acceptOffer, advanceProSeason, advanceYouthYear, initCareer } from '@/lib/soccerCareerEngine';",
        "export { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';",
        "export { CHELSEA_OPENING_2026 } from '@/data/soccerCareerChelseaOpening2026';",
        "export { MAN_UNITED_OPENING_2026 } from '@/data/soccerCareerManUnitedOpening2026';",
        "export { DEPTH_OPENING_2026 } from '@/data/soccerCareerDepthOpening2026';",
        "export { VERIFIED_FIELD_OPENING_2026 } from '@/data/soccerCareerVerifiedFieldOpening2026';",
        "export { eliteInYear } from '@/lib/soccerCareerLeague';",
        "export { clubKeyOf } from '@/data/clubRivalries';",
        ...(values.strength ? ["export { capturePremierStrength, PREMIER_STRENGTH_V1 } from '@/lib/soccerCareerPremierStrength';"] : []),
      ].join('\n') } });
    assert(!noStrength || neutralized, 'no-effect control did not replace a production rate call');
    const bundle = pathToFileURL(outFile).href;
    const game = await import(bundle);
    if (values.clock) assert(game.PLAYED_PREMIER_SCORING_2026_V2, 'six-interval score edition is unavailable');
    const depth = values.depth || values.clock || values.field || values.strength;
    const profiles = profileInputs(game, depth, values.field, values.strength);
    console.log('League book profile and seed receipt', { count, opening, offset, workers, depth, clock: values.clock, field: values.field, strength: values.strength, futureProfiles: profiles.future.length,
      clubs: [...new Set(profiles.future.map(profile => profile.input.club))], positions: [...new Set(profiles.future.map(profile => profile.input.player.position))] });
    const results = workers === 1 ? runBatch(game, profiles, rows, fixtureControl, values.clock, values.field, values.strength) : (await Promise.all(
      Array.from({ length: workers }, (_, slot) => new Promise((resolve, reject) => {
        const left = Math.floor(slot * rows.length / workers);
        const right = Math.floor((slot + 1) * rows.length / workers);
        const thread = new Worker(new URL(import.meta.url), { workerData: { bundle, profiles, rows: rows.slice(left, right),
          control: fixtureControl, clock: values.clock, field: values.field, strength: values.strength } });
        thread.once('message', resolve);
        thread.once('error', reject);
        thread.once('exit', code => { if (code !== 0) reject(new Error(`Audit worker exited ${code}`)); });
      })),
    )).flat();
    assert.equal(results.length, rows.length);
    const future = results.filter(row => row.year > 2026);
    const published = results.filter(row => row.year === 2026);
    report(future, false, values.field || values.strength, values.strength);
    report(published, true, values.field || values.strength, values.strength);
    if (values.strength) {
      reportStrength(future, false, values.control);
      reportStrength(published, true, values.control);
    }
    if (values.field) {
      reportField(future, false);
      reportField(published, true);
    }
    if (values.clock) {
      reportClock(future, false, values.control);
      reportClock(published, true, values.control);
      console.log('Observed half-time states in 2024/25 and 2025/26 combined: matches and eventual draws',
        Object.fromEntries(halfTimeStates.map((name, index) => [name, recentHalfTime[index]])));
      console.log('Score and goal timing evidence', {
        season2324: 'https://www.football-data.co.uk/mmz4281/2324/E0.csv',
        season2425: 'https://www.football-data.co.uk/mmz4281/2425/E0.csv',
        season2526: 'https://www.football-data.co.uk/mmz4281/2526/E0.csv',
        goalWindows: 'https://www.premierleague.com/en/news/4763290/fast-starts-or-big-finishes-when-every-club-scores-the-most-goals/',
        secondHalf2526: 'https://planetefootball.com/research/premier-league-2025-26-when-goals-are-scored',
      });
    }
    console.log('Actual Premier League Golden Boots: 29 in 2024/25 and 27 in 2025/26. FA reference: 24.9 match injuries per 1,000 player-hours, pooled four divisions. No training exposures.');
    console.log('Evidence', { top2025: 'https://www.premierleague.com/en/news/4314803', top2026: 'https://www.premierleague.com/en/news/4591856',
      incidence: 'https://doi.org/10.1111/sms.70378', elapsedSeconds: (performance.now() - started) / 1000 });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
