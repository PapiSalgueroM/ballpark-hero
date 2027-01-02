// Run from the project root. Five full simulations plus one controlled loan slot test.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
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

function run(club, era) {
  let now = Date.UTC(2026, 7, 1);
  Date.now = () => now++;
  Math.random = game.keyedRng('extension|' + club + '|' + era);
  let state = cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
    ...latest, faCupClock: 1, eraMatchBoard: 1, survivalReview: 1, opening2026Loans: true, opening2026Transfers: true,
    premierLeagueScoring: cm.PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: cm.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    premierLeagueRivalAvailability: cm.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    openingContractTerms: cm.OPENING_CONTRACT_EDITION, premierLeagueReserves: cm.PL_OPENING_RESERVES_2026,
  });
  state = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(state)));
  const players = cm.buildMarket(state).filter(p => cm.loanEligible(state, p) && p.age <= 25)
    .sort((a, b) => b.rating - a.rating);
  const target = players.find(p => cm.loanIn(state, p));
  assert.ok(target);
  const name = target.name;
  state = reopen(cm.loanIn(state, target));
  const find = s => s.squad.find(p => p.name === name);
  const registration = (s, team) => cm.worldRosterFor(s, team).filter(p => p.n === name).length;
  const check = (s, away) => {
    assert.equal(registration(s, target.club), away ? 0 : 1);
    assert.equal(registration(s, club), away ? 1 : 0);
    assert.equal(s.squad.filter(p => p.name === name).length, away ? 1 : 0);
    if (away) {
      assert.equal(find(s).loanFrom, target.club);
      assert.equal(find(s).onLoan, true);
      assert.ok(!cm.buildMarket(s).some(p => p.name === name));
    }
  };
  let matches = 0, extensions = 0;
  const age = find(state).age;
  for (let season = 1; season <= 2; season++) {
    let finished = false;
    for (let step = 0; step < 100; step++) {
      state = { ...state, xiIds: cm.autoPickXI(state.squad, cm.FORMATIONS[state.formationIndex]) };
      const result = cm.playNextEntry(state, { skipHalftime: true });
      assert.ok(!result.blocked);
      if (result.kind === 'match') matches++;
      state = result.state;
      if (result.kind === 'seasonOver') { finished = true; break; }
      if (state.transferWindow === 'january' && state.windowWeeksLeft === 1 && !extensions) {
        const p = find(state);
        const offer = cm.loanExtensionOffer(state, p);
        console.log(era, club, name, target.club, 'apps', p.apps, 'fee', offer?.fee, offer?.reason ?? '');
        assert.ok(offer?.quote);
        if (process.env.LOAN_FIXTURES) {
          writeFileSync(join(process.env.LOAN_FIXTURES, era + '.json'), JSON.stringify({
            key: cm.SAVE_KEY, name, save: JSON.stringify(state), fee: offer.fee,
          }), { flag: 'wx' });
        }
        const accepted = cm.requestLoanExtension(state, p.id, offer.quote);
        assert.ok(accepted);
        const before = state;
        for (let i = 0; i < 20 && state.transferWindow; i++) {
          state = cm.playNextEntry(state, { skipHalftime: true }).state;
        }
        assert.equal(state.transferWindow, null);
        assert.equal(cm.requestLoanExtension(state, p.id, offer.quote), null);
        state = reopen(accepted);
        assert.equal(state.budget, Math.round((before.budget - offer.fee) * 1e8) / 1e8);
        check(state, true);
        extensions++;
      }
    }
    assert.ok(finished);
    assert.equal(extensions, 1);
    state = reopen(cm.startNextSeason(reopen(state)));
    assert.equal(state.season, season + 1);
    check(state, season === 1);
    if (season === 1) assert.equal(find(state).age, age + 1);
  }
  assert.ok(matches >= 60);
  console.log(era, club, matches, 'matches, returned to', target.club);
}

// Separate from the five simulations. Use a controlled deadline and
// appearance count to exercise simultaneous agreements with different clubs.
function twoSlots() {
  Math.random = game.keyedRng('cash-terms-94');
  const career = cm.startCareer('Brentford', 'now', undefined, undefined, undefined, undefined, latest);
  const market = cm.buildMarket(career).filter(p => cm.loanEligible(career, p) && p.age <= 24)
    .sort((a, b) => b.rating - a.rating);
  const first = market.find(p => cm.loanIn(career, p));
  const one = cm.loanIn(career, first);
  const second = market.find(p => p.club !== first.club && cm.loanIn(one, p));
  const two = cm.loanIn(one, second);
  two.week = two.calendar.findIndex(entry => entry.type === 'window') + 1;
  two.transferWindow = 'january';
  two.windowWeeksLeft = 1;
  for (const p of two.squad.filter(p => p.onLoan)) p.apps = 9;
  let current = reopen(two);
  let total = 0;
  for (const target of [first, second]) {
    const p = current.squad.find(man => man.name === target.name);
    const offer = cm.loanExtensionOffer(current, p);
    assert.ok(offer.quote);
    current = reopen(cm.requestLoanExtension(current, p.id, offer.quote));
    total += offer.fee;
  }
  assert.equal(current.budget, Math.round((two.budget - total) * 1e8) / 1e8);
  assert.equal(cm.activeLoans(current), 2);
  const next = reopen(cm.startNextSeason(current));
  assert.equal(cm.activeLoans(next), 2);
  const firstId = next.squad.find(p => p.name === first.name).id;
  const secondId = next.squad.find(p => p.name === second.name).id;
  for (const target of [first, second]) {
    assert.equal(cm.worldRosterFor(next, target.club).filter(p => p.n === target.name).length, 0);
    assert.equal(cm.worldRosterFor(next, next.clubName).filter(p => p.n === target.name).length, 1);
  }
  const bought = reopen(cm.exerciseLoanOption(next, firstId));
  assert.equal(cm.activeLoans(bought), 1);
  // Use a card that really works once a slot opens.
  const third = cm.buildMarket(bought).find(p => cm.loanIn(bought, p));
  assert.ok(third);
  assert.equal(cm.loanIn(next, third), null);
  const returned = reopen(cm.breakLoan(bought, secondId));
  assert.equal(cm.activeLoans(returned), 0);
  const end = reopen(cm.startNextSeason(returned));
  assert.equal(end.squad.filter(p => p.name === first.name && !p.onLoan).length, 1);
  assert.equal(cm.worldRosterFor(end, second.club).filter(p => p.n === second.name).length, 1);
  console.log('Both slots kept, third loan blocked, purchase and early return passed');
}

const random = Math.random, now = Date.now;
try {
  run('Brentford', 'now');
  for (const year of [2005, 2010, 2015, 2020]) run('Everton', 'era' + year);
  twoSlots();
} finally {
  Math.random = random;
  Date.now = now;
}
