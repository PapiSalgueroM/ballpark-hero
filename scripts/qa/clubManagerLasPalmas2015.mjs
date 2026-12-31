import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { loanPlanPreview } from './src/lib/clubManagerLoanPlan';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView, worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();

const clock = Date.now, random = Math.random;
const team = 'Las Palmas';
const loans = [['Willian José', 'Deportivo Maldonado'], ['Mubarak Wakaso', 'Rubin Kazan']];
const transfers = [['Javier Garrido', 'Norwich City'], ['Nabil El Zhar', 'Levante']];
const raw = state => JSON.stringify(cm.trimCareer(state));
const shots = new Map();
let games = 0, saves = 0;
function begin(name, prior = false) {
  let time = Date.UTC(2015, 7, 1);
  Date.now = () => time++;
  Math.random = cm.keyedRng('2015 promotion|' + name);
  const setup = prior ? { ...latest, latestRosters: false, historicalRoster: 20150905, historicalTransferCover: 1 } : latest;
  return cm.beginLeagueCoachSeason(cm.turnOnNoSack(cm.startCareer(name, 'era2015',
    undefined, undefined, undefined, undefined, setup)));
}
function inspect(s) {
  const where = [s.clubName, s.season, s.week].join(' ');
  const value = raw(s);
  const loaded = cm.loadCareer(value);
  saves++;
  assert.ok(loaded, where);
  assert.equal(loaded.historicalRoster, 20150906);
  assert.equal(loaded.budget, s.budget);
  assert.deepEqual(loaded.xiIds, s.xiIds);
  assert.deepEqual(loaded.table, s.table);
  const roster = cm.worldRosterFor(loaded, team);
  const first = s.season === 1;
  for (const [name, parent] of loans) {
    const registration = cm.worldRosterView(loaded).records.filter(r => r.origin.name === name);
    assert.equal(registration.length, 1, where);
    const key = registration[0].key;
    assert.equal(cm.worldRosterOwner(loaded, key), parent, where);
    assert.equal(cm.worldRosterFor(loaded, parent).filter(p => p.n === name).length, Number(!first), where);
    assert.equal(roster.filter(p => p.n === name).length, Number(first), where);
    const players = loaded.squad.filter(p => p.name === name || p.worldRosterKey === key);
    assert.equal(players.length, Number(first && s.clubName === team), where);
    if (players.length) {
      const player = players[0];
      assert.equal(player.loanFrom, parent);
      assert.equal(player.openingLoan.endDate, '2016-06-30');
      assert.equal(cm.releasePlayer(loaded, player.id), null);
    }
  }
  if (first) {
    for (const [name, seller] of transfers) {
      assert.equal(roster.filter(p => p.n === name).length, 1, where);
      assert.ok(!cm.worldRosterFor(loaded, seller).some(p => p.n === name), where);
      assert.equal(loaded.squad.filter(p => p.name === name).length, Number(s.clubName === team));
    }
  }
  return loaded;
}

function step(s) {
  const played = cm.playNextEntry(s, { skipHalftime: true });
  assert.ok(!played.blocked);
  if (played.kind === 'match') games++;
  return inspect(played.state);
}

for (const club of [team, 'Levante', 'Norwich City']) {
  const before = begin(club, true);
  const old = cm.loadCareer(raw(before));
  assert.equal(old.historicalRoster, 20150905);
  assert.deepEqual(old.squad, JSON.parse(raw(before)).squad);
  assert.equal(old.budget, before.budget);
  for (const [name, seller] of transfers) {
    assert.equal(old.squad.filter(p => p.name === name).length, Number(seller === club));
  }
  if (club === team) shots.set('earlier', raw(before));

  let state = inspect(begin(club));
  if (club === team) {
    shots.set('opening', raw(state));
    let cases = 0;
    for (const excluded of state.squad) {
      const available = state.squad.filter(p => p.id !== excluded.id);
      for (const formation of cm.FORMATIONS) {
        const xi = cm.pickTacticsXI(available, formation);
        assert.equal(new Set(xi).size, 11);
        assert.ok(xi.every((id, i) => {
          const player = available.find(p => p.id === id);
          return player && cm.heldPositions(player).some(role => formation.slots[i].allowed.includes(role));
        }), excluded.name + ' ' + formation.name);
        cases++;
      }
    }
    assert.equal(cases, 425);
    console.log('Single absences', cases);
  }
  for (let k = 0; state.week < state.calendar.length; k++) {
    assert.ok(k < 150);
    state = step(state);
  }
  const review = inspect(cm.finishSeason(state).state);
  const summer = inspect(cm.beginLeagueCoachSeason(cm.startNextSeason(review)));
  assert.equal(summer.season, 2);
  if (club === team) shots.set('summer', raw(summer));
  step(summer);
  console.log('Both loans returned', club);
}

let host = inspect(begin('Everton'));
for (let i = 0; i < 16; i++) host = step(host);
for (const club of [team, 'Levante', 'Norwich City']) {
  const job = acceptJob({ cm, joinClubNow: cm.joinClubNow }, structuredClone(host), club);
  let state = inspect(job);
  assert.equal(state.clubName, club);
  if (club === team) shots.set('appointment', raw(state));
  for (let i = 0; i < 3; i++) state = step(state);
  console.log('Changed job', club, state.week);
}
console.log('Registration checks', games, 'games', saves, 'reloads');

if (process.argv.includes('--browser')) {
  const parent = begin('Barcelona');
  assert.ok(!cm.buyerPool(parent).some(club => club.name === team));
  const star = parent.squad.find(p => p.name === 'Lionel Messi');
  assert.ok(star.rating > 84);
  const candidate = parent.squad.find(p => p.age <= 23 && ['straight', 'standard'].every(kind =>
    cm.loanPlanPreview(parent, p.id, team, kind)));
  assert.ok(candidate);
  shots.set('parent', raw(parent));
  Date.now = clock;
  Math.random = random;
  const { registrationBrowser } = await import('./clubManagerRegistrationBrowser.mjs');
  const focus = { earlier: 'Javi Castellano', opening: 'Mubarak Wakaso', appointment: 'Nabil El Zhar', parent: candidate.name };
  await registrationBrowser('las-palmas', shots, (phase, initial) => focus[phase]
    ?? initial.squad.find(p => !p.generated && !p.isYouth).name, 'earlier', checkLoan);

  async function checkLoan({ phase, page, press, key, initial, width, engine }) {
    if (phase !== 'parent') return;
    const source = width < 500 ? 'straight' : 'standard';
    const preview = cm.loanPlanPreview(parent, candidate.id, team, source);
    const body = page.getByTestId('loan-plan-body');
    const button = name => body.getByRole('button', { name, exact: true });
    const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    async function open() {
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await press(page.getByRole('button', { name: /^Sell(?: |$)/ }));
      await press(page.locator('[data-cm-tile-btn="loan-plan"]'));
      await body.waitFor();
    }
    await open();
    await body.getByLabel('Loan plan player').selectOption(star.id);
    await body.getByLabel('Loan plan host').selectOption(team);
    await press(button('Preview terms'));
    await body.getByRole('status').filter({ hasText: /84 or lower/ }).waitFor();
    assert.equal(await button('Confirm loan plan').count(), 0);
    assert.equal((await saved()).budget, initial.budget);
    await body.getByLabel('Loan plan player').selectOption(candidate.id);
    if (source === 'straight') await press(body.getByRole('checkbox', { name: /Straight loan/ }));
    await press(button('Preview terms'));
    const offer = body.getByTestId('loan-plan-preview');
    await offer.waitFor();
    assert.equal(await offer.getAttribute('data-source'), source);
    assert.equal(await offer.getAttribute('data-host'), team);
    assert.match(await offer.innerText(), /Projected opportunity/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.SHOTS) {
      await offer.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.screenshot({ path: process.env.SHOTS + '/loan-' + engine.name() + '-' + width + '.png' });
    }
    await press(button('Confirm loan plan'));
    await body.getByTestId('loan-plan-active').waitFor();
    await page.reload();
    await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    await open();
    assert.ok((await body.getByTestId('loan-plan-active').innerText()).includes(candidate.name + ' at ' + team));
    const placed = await saved();
    const actual = placed.loanedOut.find(l => l.player.id === candidate.id);
    assert.equal(actual.club, team);
    assert.equal(actual.fee, preview.quote.offer.fee);
    assert.equal(actual.optionFee, preview.quote.offer.optionFee);
    assert.equal(placed.budget, Math.round((initial.budget + actual.fee) * 10) / 10);
    assert.ok(!placed.squad.some(p => p.id === candidate.id));
    await press(button('Recall planned player'));
    await body.getByText('Player recalled and loan plan closed.').waitFor();
    const recalled = cm.loadCareer(JSON.stringify(await saved()));
    assert.equal(recalled.budget, Math.round((placed.budget - actual.recallFee) * 10) / 10);
    const returned = recalled.squad.filter(p => p.name === candidate.name);
    assert.equal(returned.length, 1);
    assert.equal(cm.loanPlanPreview(recalled, returned[0].id, team, source), null);
    console.log('Loan and recall', engine.name(), width, candidate.name, source, actual.fee, actual.recallFee);
  }
}
