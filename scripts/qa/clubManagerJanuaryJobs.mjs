// Run from the repo root. Use real match calendars before and after a midseason appointment.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { joinClubNow, windowSpans } from './src/lib/clubManagerCalendar';
    export { recordWorldRosterTransfer, worldRosterKey } from "./src/lib/clubManagerWorldRoster";
    export * as cm from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await cm.ensureAllEraRosters();

const reopen = state => {
  const saved = cm.loadCareer(JSON.stringify(state));
  assert.ok(saved, 'save rejected');
  return saved;
};

function job(state, club) {
  assert.ok(state.leagueClubs.includes(club));
  const joined = game.joinClubNow({ ...state, jobHunt: {
    open: { club, league: cm.careerLeagueOf(state).id, tier: 1, season: state.season, week: state.week,
      matchesLeft: 0, roll: 0, status: 'accepted' },
    cooldowns: [], sentSeason: state.season, sent: 1, summerMove: null,
  } });
  assert.equal(joined?.clubName, club);
  return reopen(joined);
}

function parentTerms(summer, state, target) {
  const club = target.club;
  const row = cm.worldRosterFor(summer, club).find(b => b.n === target.name);
  const projected = cm.bakedToCMPlayer(row);
  const key = game.worldRosterKey(state, club, projected, row.since);
  const candidate = state.squad.find(p => p.name === target.name);
  const quoted = (years, end) => {
    const player = { ...projected, contractYears: years,
      openingContract: { status: 'verified', endSummerYear: cm.worldYear(state) + end } };
    const { worldRoster } = game.recordWorldRosterTransfer({ ...state, clubName: club, squad: [] }, {
      from: club, to: club, kind: 'snapshot', player, key, since: row.since,
    });
    assert.notEqual(worldRoster, state.worldRoster);
    const p = { ...candidate, worldRosterKey: key, apps: Math.max(5, candidate.apps) };
    const save = { ...state, worldRoster, squad: state.squad.map(man => man === candidate ? p : man) };
    return { save, offer: cm.loanExtensionOffer(save, p) };
  };
  const valid = quoted(2, 2);
  assert.ok(valid.offer?.quote, valid.offer?.reason);
  for (const test of [quoted(1, 2), quoted(2, 1)]) {
    assert.match(test.offer?.reason, /current deal/);
    const before = JSON.stringify(test.save);
    assert.equal(cm.requestLoanExtension(test.save, candidate.id, valid.offer.quote), null);
    assert.equal(JSON.stringify(test.save), before);
  }
}

const advance = state => cm.playNextEntry(state, { skipHalftime: true }).state;
function checkClosed(s) {
  assert.equal(s.transferWindow, null);
  assert.equal(s.windowWeeksLeft, 0);
  assert.equal(s.incomingBids.length, 0);
  assert.equal(s.negotiation, null);
  assert.ok(!s.saleApproach);
  const span = game.windowSpans(s).find(row => row.kind === 'january');
  assert.ok(!span.live && span.deadlineWeek !== null && span.deadlineWeek < s.week);
}

for (const era of ['now', 'era2015', 'era2005', 'era2010', 'era2020']) {
  Math.random = game.keyedRng('appointee|' + era);
  const base = cm.startCareer('Arsenal', era, undefined, undefined, undefined, undefined, latest);
  const summer = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(base)));
  const candidates = cm.buildMarket(summer).filter(p => cm.loanEligible(summer, p)
    && summer.leagueClubs.includes(p.club) && p.age <= 25).sort((a, b) => b.rating - a.rating);
  const target = candidates.find(p => cm.loanIn(summer, p));
  let state = reopen(cm.loanIn(summer, target));
  for (let i = 0; i < 55 && !(state.transferWindow === 'january' && state.windowWeeksLeft === 1); i++) {
    state = advance({ ...state, xiIds: cm.autoPickXI(state.squad, cm.FORMATIONS[state.formationIndex]) });
  }
  assert.equal(state.transferWindow, 'january');
  assert.equal(state.windowWeeksLeft, 1);
  const p = state.squad.find(man => man.name === target.name);
  const offer = cm.loanExtensionOffer(state, p);
  if (p.apps < 5) assert.match(offer.reason, /five appearances/);
  else assert.ok(offer.quote, offer.reason);
  parentTerms(summer, state, target);
  const accepted = offer.quote ? reopen(cm.requestLoanExtension(state, p.id, offer.quote)) : state;
  const destinations = [...new Set([target.club, 'Everton'])];
  for (const club of destinations) {
    const joined = job(accepted, club);
    assert.ok(joined.windowWeeksLeft <= 1);
    if (offer.quote) {
      assert.equal(cm.requestLoanExtension(joined, p.id, offer.quote), null);
      if (club === target.club) assert.equal(joined.loanedOut.filter(l => l.player.name === p.name).length, 1);
      const back = job(joined, 'Arsenal');
      assert.ok(back.windowWeeksLeft <= joined.windowWeeksLeft);
      assert.equal(back.squad.filter(man => man.name === p.name && man.onLoan).length, 1);
    }
    let done = joined;
    for (let i = 0; i < 10 && done.transferWindow; i++) done = advance(done);
    checkClosed(reopen(done));
  }
  for (let i = 0; i < 10 && state.transferWindow; i++) state = advance(state);
  checkClosed(reopen(state));
  for (const club of destinations) checkClosed(job(state, club));
  console.log(era, p.name, p.apps, 'appearances,', offer.quote ? 'signed' : 'declined', destinations.join(', '), 'deadlines held');
}
