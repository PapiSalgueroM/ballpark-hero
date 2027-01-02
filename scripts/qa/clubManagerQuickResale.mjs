import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterOwner, worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
const now = Date.now, random = Math.random;
const fixtures = [];
function begin(year, club) {
  let tick = Date.UTC(year, 7, 1);
  Date.now = () => tick++;
  Math.random = cm.keyedRng('Sell-back ' + year + ' | ' + club);
  const opts = year === 2010 ? { ...latest, latestRosters: false, historicalRoster: 20100914, historicalTransferCover: 1 } : latest;
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(club, year === 2026 ? 'now' : 'era' + year, undefined, undefined, undefined, undefined, opts)));
}

const cases = [
  [2005, 'Real Madrid', 'Liverpool', 'Djibril Cissé'],
  [2010, 'AC Milan', 'Chelsea', 'Nicolas Anelka'],
  [2015, 'Chelsea', 'Manchester United', 'Ander Herrera'],
  [2020, 'Manchester City', 'Everton', 'Michael Keane'],
  [2026, 'Arsenal', 'Brentford', 'Keane Lewis-Potter'],
];
const save = state => {
  assert.ok(state);
  const reopened = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  assert.equal(reopened.budget, state.budget);
  assert.equal(reopened.eraId, state.eraId);
  return reopened;
};
const join = (state, club) => {
  const result = save(cm.joinClubNow({ ...state, jobHunt: { cooldowns: [], open: { club, status: 'accepted' } } }));
  assert.equal(result.clubName, club);
  return result;
};

const conversionNames = {
  2005: ['Antonio Cassano', 'Cristiano Ronaldo'],
  2010: ['Sergio Busquets', 'Yoann Gourcuff'],
  2015: ['Álvaro Negredo', 'Christian Eriksen'],
  2020: ['Adrien Rabiot', 'Alassane Pléa'],
  2026: ['Alan Varela', 'Alberto Moleiro'],
};
const conversions = process.argv.includes('--conversions');
const replay = conversions ? cases.flatMap(([year, buyer]) => conversionNames[year]
  .map(name => [year, buyer, null, name])) : cases;

function exercise(start, target) {
  const loan = save(cm.loanIn(start, target));
  const borrower = loan.squad.find(p => p.name === target.name);
  assert.ok(borrower.onLoan && borrower.loanOptionFee > 0);
  assert.equal(borrower.loanFrom, target.club);
  const amount = borrower.loanOptionFee;
  const purchase = cm.exerciseLoanOption(loan, borrower.id);
  assert.equal(purchase.budget, cm.afterTransferCost(loan, amount));
  assert.ok(!purchase.squad.find(p => p.id === borrower.id).onLoan);
  assert.equal(cm.exerciseLoanOption(purchase, borrower.id), null);
  assert.equal(cm.exerciseLoanOption({ ...loan, budget: amount - 0.00000001 }, borrower.id), null);
  const returned = save(cm.breakLoan(loan, borrower.id));
  assert.ok(!returned.squad.some(p => p.name === target.name));
  assert.ok(!cm.worldRosterView(returned)?.records.some(r => r.player.name === target.name && r.acquiredSeason === 1));
  assert.ok(borrower.onLoan);
  if (target.name === 'Adrien Rabiot') {
    const noOption = cm.marketForScreen(start).find(p => p.name === 'Aaron Wan-Bissaka');
    const temporary = save(cm.loanIn(start, noOption));
    const arrival = temporary.squad.find(p => p.name === noOption.name);
    assert.ok(arrival.onLoan && arrival.loanOptionFee === undefined);
    assert.equal(cm.exerciseLoanOption(temporary, arrival.id), null);
    console.log('No purchase option', arrival.name);
  }
  return purchase;
}

// Every purchase here closes without a negotiated contract. Fill the
// news feed after signing and before leaving the first club.
for (const [year, buyer, seller, name] of replay) {
  const start = begin(year, buyer);
  const mp = cm.marketForScreen(start).find(p => p.name === name && (!seller || p.club === seller));
  const routes = conversions ? ['exerciseLoanOption'] : year === 2005 || year === 2026 ? ['buyPlayer', 'payClause'] : ['buyPlayer'];
  for (const route of routes) {
    Math.random = cm.keyedRng(year + route);
    const before = JSON.stringify(start);
    const signed = save(conversions ? exercise(start, mp) : cm[route](start, mp));
    assert.equal(JSON.stringify(start), before);
    const player = signed.squad.find(p => p.name === name);
    assert.ok(player.worldRosterKey && !player.signedTerms);
    const key = player.worldRosterKey;
    const registration = state => cm.worldRosterView(state).records.find(r => r.key === key);
    const card = state => cm.marketForScreen(state).find(p => p.worldRosterKey === key);
    const capped = save({ ...signed, transferLog: Array.from({ length: 80 }, (_, i) => ({
      name: 'Loan ' + (i + 1), from: 'Fulham', to: 'Marseille', season: 1, week: 0, fee: 0.1, loan: true,
    })) });
    const first = join(capped, 'Inter Milan');
    if (year === 2020) {
      const employer = join(first, buyer);
      assert.equal(employer.squad.filter(p => p.worldRosterKey === key).length, 1);
      assert.equal(card(employer), undefined);
      assert.equal(registration(employer).acquiredSeason, 1);
    }
    const second = join(first, year === 2005 ? 'AC Milan' : year === 2020 ? 'Real Madrid' : 'Manchester City');
    const check = state => {
      const listed = card(state);
      assert.equal(cm.worldRosterOwner(state, key), buyer);
      assert.equal(listed?.joinedThisSeason, true);
      assert.equal(registration(state).acquiredSeason, 1);
      assert.match(cm.joinedThisSeasonRefusal(state, listed), /only joined/);
      assert.equal(cm.buyPlayer(state, listed), null);
      assert.equal(cm.payClause(state, listed), null);
      assert.equal(cm.loanIn(state, listed), null);
      assert.equal(cm.startNegotiation(state, listed), null);
      assert.equal(cm.startNegotiation(state, listed, true, true), null);
    };
    const appointments = [first, second];
    if (conversions && year === 2005) appointments.push(join(first, 'Manchester City'));
    for (const state of appointments) {
      assert.equal(state.transferLog.length, 80);
      assert.ok(!state.transferLog.some(t => t.name === name));
      check(state);
      console.log(year, route, name, 'held at', buyer, 'after job at', state.clubName);
    }
    if (conversions && name === conversionNames[year][1]) continue;
    const undated = save({ ...second, worldRoster: { ...cm.worldRosterView(second),
      records: cm.worldRosterView(second).records.map(r => r.key === key ? { ...r, acquiredSeason: undefined } : r) } });
    assert.equal(registration(undated).acquiredSeason, undefined);
    assert.equal(cm.joinedThisSeasonRefusal(undated, card(undated)), null);
    const transfers = signed.transferLog.filter(t => t.name === name && t.to === buyer);
    if (conversions) {
      const borrowing = transfers.find(t => t.loan);
      assert.ok(borrowing);
      const temporaryOnly = save({ ...undated, transferLog: [borrowing] });
      assert.equal(cm.joinedThisSeasonRefusal(temporaryOnly, card(temporaryOnly)), null);
    }
    const news = transfers.find(t => !t.loan);
    assert.ok(news);
    const dated = save({ ...undated, transferLog: [news] });
    assert.equal(card(dated)?.joinedThisSeason, true);
    assert.match(cm.joinedThisSeasonRefusal(dated, card(dated)), /only joined/);
    let current = save(second);
    let matches = 0, january = false;
    for (let i = 0; i < 160; i++) {
      if (current.transferWindow === 'january' && !january) {
        check(save(current));
        january = true;
      }
      const step = cm.playNextEntry(current, { skipHalftime: true });
      assert.ok(!step.blocked);
      if (step.kind === 'match') matches++;
      current = step.state;
      if (step.kind === 'seasonOver') break;
    }
    assert.ok(january && matches >= 38);
    const summer = save(cm.startNextSeason(save(current)));
    assert.equal(summer.season, 2);
    const listed = card(summer);
    console.log('Summer', year, route, name, matches, summer.clubName, cm.worldRosterOwner(summer,key),
      listed?.joinedThisSeason, listed?.name, listed && cm.doorRefusal(summer,listed,'talk'));
    assert.ok(listed && !listed.joinedThisSeason);
    assert.equal(cm.joinedThisSeasonRefusal(summer, listed), null);
    assert.equal(cm.doorRefusal(summer, listed, 'talk'), null);
    assert.ok(cm.startNegotiation(summer, listed));
    if ((year === 2005 && (conversions || route === 'buyPlayer')) || (year === 2026 && (conversions || route === 'payClause'))) {
      fixtures.push({ year, route, key, name, buyer, second, summer });
    }
  }
}

if (process.argv.includes('--browser')) {
  // Use the same two career snapshots on both sides of the summer.
  Date.now = now;
  Math.random = random;
  const { checkResaleBrowser } = await import('./clubManagerResaleBrowser.mjs');
  await checkResaleBrowser(cm, fixtures);
}
