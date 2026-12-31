// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs
// Use --settlements to follow two active loans through the next summer.
// Use --wages [--browser] [--webkit] for both wage payers and an extension.
// Use --premier [--browser] [--webkit] for both windows and the loan market.
// Add --founders for five empty clubs or --browser [--webkit] for an
// application, the actual offer and a second load on a local build.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const storage = new Map();
globalThis.localStorage = {
  get length() { return storage.size; },
  key(i) { return [...storage.keys()][i] ?? null; },
  getItem(k) { return storage.get(k) ?? null; },
  setItem(k, v) { storage.set(k, String(v)); },
  removeItem(k) { storage.delete(k); },
  clear() { storage.clear(); },
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { turnOnNoSack, boardMaySack } from './src/lib/clubManagerStart';
    export { openFoundingMarket } from './src/lib/clubManagerFoundingMarket';
    export { foundingBudgetPlan } from './src/lib/clubManagerFoundingBudget';
    export { worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { extensionBalance, loanWageAdjustment } from './src/lib/clubManagerLoanExtension';
    export { isoDate, addDays } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { emptyJobHunt } from './src/lib/clubManagerJobHunt';
    export * as cm from './src/lib/clubManager';
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { fundingBrief, requestFunding } from './src/lib/clubManagerFunding';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { saveFence } from './src/lib/saveFence';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();
let reloads = 0;
function reload(s) {
  reloads++;
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  assert.equal(cm.saveCareer(s), true);
  const a = cm.loadCareer();
  assert.equal(a.managerLoanSquads, 1);
  return a;
}

// Supply a board acceptance only for the matrix of predetermined clubs.
// The browser flow instead applies and waits for the in-game reply.
const join = (career, club, league) => game.joinClubNow({
  ...career, jobHunt: { ...game.emptyJobHunt(career.season), open: {
    club, league, tier: 2, season: career.season, week: career.week, matchesLeft: 0, roll: 0, status: 'accepted',
  } },
});

const eras = ['now', 'era2005', 'era2010', 'era2015', 'era2020'];
const count = (state, club, name) => cm.worldRosterFor(state, club).filter(p => p.n === name).length;

function registered(state, name, parent, host) {
  const rows = state.loanExtensions.filter(r => r.currentOnly && !r.ended && r.club === host && r.parent === parent);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(game.worldRosterOwner(state, row.key), parent);
  assert.equal(count(state, parent, name), 0);
  assert.equal(count(state, host, name), 1);
  assert.equal(cm.marketForScreen(state).some(m => m.name === name), false);
  const here = state.squad.filter(p => p.name === name);
  const away = state.loanedOut.filter(l => l.player.name === name);
  assert.equal(here.length, Number(state.clubName === host));
  assert.equal(away.length, Number(state.clubName === parent));
  if (here.length) {
    assert.equal(here[0].loanFrom, parent);
    assert.equal(here[0].worldRosterKey, row.key);
    assert.equal(here[0].loanBreakFee, row.breakFee);
    assert.equal(here[0].loanOptionFee, row.optionFee);
  }
  if (away.length) {
    assert.equal(away[0].club, host);
    assert.equal(away[0].player.worldRosterKey, row.key);
    assert.equal(away[0].recallFee, row.breakFee);
    assert.equal(away[0].optionFee, row.optionFee);
  }
  assert.equal(game.extensionBalance(state, parent, 0), row.fee);
  assert.equal(game.extensionBalance(state, host, 0), -row.fee);
  return row;
}

function borrow(state, parent) {
  for (const item of cm.marketForScreen(state).filter(m => m.club === parent && m.position !== 'GK')) {
    const deal = cm.loanIn(state, item);
    if (deal) return [deal, item.name];
  }
  throw new Error('No incoming loan from ' + parent);
}

function lend(state, host) {
  const player = state.squad.find(p => !p.onLoan && !p.openingReserve && p.position !== 'GK' && !cm.loanOutRefusal(state, p.id));
  const deal = cm.loanOutPlayer(state, player.id, host, undefined, 'straight');
  assert.ok(deal);
  return [deal, player.name];
}

// Use the same seeded first season for an untouched control, two loans,
// an option paid before leaving, and a player sent back early.
function settlements() {
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  const club = 'Everton';
  const league = 'Premier League';
  const opening = game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  function summer(state, check) {
    for (let k = 0; k < 160; k++) {
      const step = cm.playNextEntry(state, { skipHalftime: true });
      state = step.state;
      if (step.kind === 'seasonOver') return reload(cm.startNextSeason(cm.finishSeason(state).state));
      check?.(state);
    }
    throw new Error('The season did not finish');
  }
  const fresh = summer(opening);
  assert.equal(fresh.season, 2);
  function borrowFrom(state, parent) {
    for (const card of cm.marketForScreen(state)) {
      if (card.club !== parent || card.position === 'GK') continue;
      const held = cm.loanIn(state, card);
      const p = held?.squad.find(p => p.onLoan && p.name === card.name);
      if (p?.loanOptionFee && p.loanOptionFee < state.budget * 0.55)
        return { player: p, held, card, fee: cm.loanFeeOf(card) };
    }
    throw new Error('No eligible player at ' + parent);
  }
  const parent = 'Nottingham Forest';
  const first = borrowFrom(fresh, parent);
  const a = first.player;
  const undisturbed = JSON.stringify(fresh);
  function move(s, c) {
    Math.random = game.keyedRng('move:' + c);
    return reload(join(reload(s), c, league));
  }
  function oneDay(s) {
    Math.random = game.keyedRng('newyearloan');
    return cm.playNextEntry(s, { skipHalftime: true }).state;
  }
  const control = move(oneDay(fresh), parent);
  const home = move(control, club);
  const day = game.entryDatesOf(fresh)[0];
  const report = { injuredOn: game.isoDate(day), days: 27, returnDate: game.isoDate(game.addDays(day, 28)) };
  const money = (got, expected) => assert.ok(Math.abs(got - expected) < 1e-7, got + ' vs ' + expected);
  const third = fresh.leagueClubs.find(c => c !== club && c !== parent && cm.managerJobAvailable(fresh, c));
  // Preserve the original two-loans-from-one-parent stress case as a
  // pre-rule save. Check the same market card in the new edition too.
  for (const lender of [parent, 'Crystal Palace']) {
    const legacy = lender === parent;
    const state = legacy ? reload({ ...first.held, premierLoanRules: undefined }) : first.held;
    const second = borrowFrom(state, lender);
    assert.equal(second.held.premierLoanRules, legacy ? undefined : 1);
    if (legacy) {
      assert.match(cm.doorRefusal(first.held, second.card, 'loan'), /already have a player on loan from/);
      assert.equal(cm.loanIn(first.held, second.card), null);
    }
    const b = second.player;
    const both = second.held;
    const initial = first.fee + second.fee;
    money(fresh.budget - both.budget, initial);
    for (const [mode, charged, candidate] of [
      ['active', 0, both],
      ['option', a.loanOptionFee, cm.exerciseLoanOption(both, a.id)],
      ['early', a.loanBreakFee, cm.breakLoan(both, a.id)],
    ]) {
      assert.ok(candidate);
      const paid = initial + charged;
      money(fresh.budget - candidate.budget, paid);
      const played = oneDay(candidate);
      const before = reload({ ...played, squad: played.squad.map(p => p.id === b.id
        ? { ...p, injuryWeeks: 4, matchInjury: report } : p) });
      const to = move(before, parent);
      const credit = first.fee + charged + (lender === parent ? second.fee : 0);
      money(to.budget - control.budget, credit);
      money(game.extensionBalance(to, parent, 0), credit);
      const back = move(to, club);
      function registration(s) {
        assert.equal(s.premierLoanRules, legacy ? undefined : 1);
        if (legacy) assert.equal(cm.premierLoanQuota(s), null);
        else {
          const quota = cm.premierLoanQuota(s);
          assert.equal(quota.active.length, mode === 'active' ? 2 : 1);
          assert.equal(quota.total, 2);
        }
        money(home.budget - s.budget, paid);
        money(game.extensionBalance(s, club, 0), -paid);
        assert.equal(count(s, club, b.name), 1);
        assert.equal(count(s, lender, b.name), 0);
        assert.equal(count(s, club, a.name), Number(mode !== 'early'));
        assert.equal(count(s, parent, a.name), Number(mode === 'early'));
        const p = s.squad.find(p => p.name === b.name);
        assert.equal(cm.isAvailable(p), false);
        assert.equal(p.injuryWeeks, 4);
        assert.deepEqual(p.matchInjury, report);
        assert.equal(cm.loanIn(s, first.card), null);
        assert.equal(cm.marketForScreen(s).some(m => m.name === b.name), false);
        if (mode === 'option') assert.ok(!s.squad.find(p => p.name === a.name).onLoan);
      }
      registration(back);
      registration(move({ ...to, transferLog: [] }, club));
      registration(move(move(to, third), club));
      let recovered = false;
      const next = summer(back, state => {
        if (recovered) return;
        const p = state.squad.find(p => p.name === b.name);
        const date = game.isoDate(game.entryDatesOf(state)[state.week - 1]);
        if (date < report.returnDate) {
          assert.equal(cm.isAvailable(p), false);
          assert.deepEqual(p.matchInjury, report);
        } else {
          assert.equal(p.matchInjury, undefined);
          assert.equal(p.injuryWeeks, 0);
          assert.equal(cm.isAvailable(p), true);
          recovered = true;
        }
      });
      assert.ok(recovered);
      assert.equal(next.season, 3);
      assert.equal(next.premierLoanRules, legacy ? undefined : 1);
      if (!legacy) assert.equal(cm.premierLoanQuota(next).total, 0);
      assert.equal(count(next, lender, b.name), 1);
      assert.equal(count(next, club, b.name), 0);
      assert.equal(count(next, parent, a.name), Number(mode !== 'option'));
      assert.equal(count(next, club, a.name), Number(mode === 'option'));
      for (const name of [parent, lender, club]) money(game.extensionBalance(next, name, 0), 0);
      assert.ok(!next.loanExtensions?.length);
      console.log(mode, parent, a.name, lender, b.name, 'paid', paid.toFixed(2), 'lender credit', credit.toFixed(2),
        'return', report.returnDate, 'season', next.season);
    }
  }
  assert.equal(JSON.stringify(fresh), undisturbed);
  console.log('Six second seasons, six summer checks,', reloads, 'reloads');
}

function seasons() {
  let starts = 0, returns = 0;
  for (const era of eras) {
    const club = era === 'era2010' ? 'Udinese' : 'Everton';
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('incoming loan|' + era + '|0');
    const opening = game.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
    const other = opening.leagueClubs.find(c => c !== club && cm.worldRosterFor(opening, c).length < 30);
    const seller = cm.nextFixture(opening).opponent;
    for (const [state, name, parent, host, destination] of [
      [...lend(opening, other), club, other, other],
      [...borrow(opening, seller), seller, club, seller],
    ]) {
      let before = reload(state);
      for (let i = 0; i < 5; i++) before = cm.playNextEntry(before, { skipHalftime: true }).state;
      const third = before.leagueClubs.find(c => c !== parent && c !== host && cm.managerJobAvailable(before, c));
      for (const target of [destination, third]) {
        let at = reload(join(reload(before), target, era === 'era2010' ? 'Serie A' : 'Premier League'));
        const row = registered(at, name, parent, host);
        let january = false, finished = false;
        for (let k = 0; k < 160; k++) {
          const step = cm.playNextEntry(at, { skipHalftime: true });
          at = step.state;
          if (step.kind === 'seasonOver') { finished = true; break; }
          if (january || at.transferWindow !== 'january') continue;
          january = true;
          at = reload(at);
          assert.equal(registered(at, name, parent, host).key, row.key);
          if (target === third) continue;
          // Fork this save. Keep the original agreement on the main path.
          const id = target === parent ? at.loanedOut.find(l => l.player.name === name).player.id
            : at.squad.find(p => p.name === name && p.onLoan).id;
          const close = target === parent ? cm.recallLoanedPlayer : cm.breakLoan;
          const early = reload(close(at, id));
          assert.equal(count(early, parent, name), 1);
          assert.equal(count(early, host, name), 0);
          assert.equal(early.loanExtensions.find(r => r.key === row.key).ended, true);
          assert.ok(Math.abs(at.budget - early.budget - row.breakFee) < 1e-7);
          assert.equal(close(early, id), null);
          returns++;
        }
        assert.ok(january && finished);
        const review = cm.finishSeason(at).state;
        const next = reload(cm.startNextSeason(review));
        assert.equal(next.season, state.season + 1);
        assert.ok(!next.loanExtensions?.some(r => r.key === row.key));
        assert.ok(!next.squad.some(p => p.name === name && p.onLoan));
        assert.ok(!next.loanedOut?.some(l => l.player.name === name));
        assert.equal(count(next, parent, name), 1);
        assert.equal(count(next, host, name), 0);
        assert.equal(game.extensionBalance(next, parent, 0), 0);
        console.log(era, name, target, 'one registration through January, back at', parent);
        starts++;
      }
    }
  }
  assert.equal(starts, 20);
  assert.equal(returns, 10);
  console.log(starts, 'appointments through summer,', returns, 'early returns,', reloads, 'reloads');
}

function founders() {
  const before = cm.engineRegistrations();
  for (const era of eras) {
    cm.restoreEngineRegistrations(before);
    Math.random = game.keyedRng('founder-cup|9');
    const club = {
      name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'premier' + (era === 'now' ? '' : era.slice(3)),
      identity: 'balanced', budgetTier: 'small', replacedClub: '',
      crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
    };
    const slot = cm.customBoardPreview(club, era).replaced;
    club.replacedClub = slot;
    let draft = game.openFoundingMarket(club, era, 179, undefined, game.CAREER_RULES);
    for (const pick of game.foundingBudgetPlan(draft).picks) draft = draft.sign(pick);
    const start = reload(draft.finish());
    assert.equal(start.squad.length, 15);
    const next = start.leagueClubs.find(c => c !== start.clubName && cm.managerJobAvailable(start, c)
      && cm.worldRosterFor(start, c).length < 30);
    for (const [state, name, parent, host] of [
      [...borrow(start, next), next, slot],
      [...lend(start, next), slot, next],
    ]) {
      const joined = reload(join(reload(state), next, 'Premier League'));
      assert.equal(joined.customClub, undefined);
      registered(joined, name, parent, host);
      console.log(era, slot, name, 'kept with', host, 'on loan from', parent);
    }
  }
  console.log('Ten changes from empty starts,', reloads, 'reloads');
}

function accepted(era, incoming) {
  const original = { now: Date.now, random: Math.random };
  try {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('incoming loan|' + era + '|0');
    const from = era === 'era2010' ? 'Udinese' : 'Everton';
    const opening = game.turnOnNoSack(cm.startCareer(from, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
    const parent = incoming ? cm.nextFixture(opening).opponent : from;
    const host = incoming ? from : opening.leagueClubs.find(c => c !== from && cm.worldRosterFor(opening, c).length < 30);
    const destination = incoming ? parent : host;
    const [state, player] = incoming ? borrow(opening, parent) : lend(opening, host);
    // Keep the job roll independent from roster generation.
    if (era === 'now') Math.random = game.keyedRng('application|3');
    const request = cm.applyForJob(state, destination);
    assert.equal(request?.jobHunt?.open?.status, 'pending');
    let reply = request;
    for (let i = 0; i < 12 && reply.jobHunt.open?.status === 'pending'; i++) {
      reply = cm.playNextEntry(reply, { skipHalftime: true }).state;
    }
    if (reply.jobHunt.open?.status !== 'accepted') throw new Error('No acceptance from ' + destination);
    assert.ok(reply.inbox.some(m => !m.resolved && m.options.some(o => o.effect === 'joinNow')));
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    assert.equal(cm.saveCareer(reply), true);
    return { save: storage.get(cm.SAVE_KEY), parent, host, destination, player };
  } finally {
    Date.now = original.now;
    Math.random = original.random;
  }
}

async function browserChecks() {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [era, incoming, width, height] of [
      ['now', false, 320, 568], ['now', true, 1408, 791],
      ['era2005', true, 375, 667], ['era2010', false, 1080, 758],
    ]) {
      const { save, parent, host, destination, player } = accepted(era, incoming);
      const touch = width <= 1080;
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
          { origin, localStorage: [{ name: key, value: save }, { name: 'cookie-consent', value: 'essential' }] },
        ] } });
      try {
        await ctx.routeWebSocket('**/*', socket => socket.close());
        await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
          ? r.continue() : r.abort());
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        const press = button => touch ? button.tap() : button.click();
        const read = async () => {
          const saved = await page.evaluate(k => localStorage.getItem(k), key);
          const loaded = cm.loadCareer(saved);
          assert.equal(loaded.clubName, destination);
          assert.ok(!loaded.jobHunt.open);
          const row = registered(loaded, player, parent, host);
          return { key: row.key, budget: loaded.budget, fee: row.fee };
        };
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
        };
        await resume();
        const tile = page.locator('[data-cm-hub-tiles]').getByText(touch ? 'Inbox' : 'Manager', { exact: true });
        await press(tile.locator('xpath=ancestor::button[1]'));
        const take = page.getByRole('button', { name: new RegExp('Join ' + destination + ' now') });
        await take.waitFor();
        await take.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/join-' + width + '.png' });
        await press(take);
        await page.waitForFunction(([k, c]) => JSON.parse(localStorage.getItem(k))?.clubName === c, [key, destination]);
        const after = await read();
        await resume();
        assert.deepEqual(await read(), after);
        assert.deepEqual(errors, []);
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/resumed-' + width + '.png' });
        console.log(engine.name(), era, width, player, destination, 'joined, one registration and same funds after reload');
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}

const previous = { now: Date.now, random: Math.random };
try {
  if (process.argv.includes('--founders')) founders();
  else if (process.argv.includes('--settlements')) settlements();
  else if (process.argv.includes('--wage-calendars')) {
    const { checkLoanCalendars } = await import('./clubManagerLoanWages.mjs');
    checkLoanCalendars({ game, reload, join });
  } else if (process.argv.includes('--wage-dates')) {
    const { checkWageDates } = await import('./clubManagerLoanWages.mjs');
    checkWageDates({ game, reload, join });
  } else if (process.argv.includes('--wage-markets')) {
    const { checkWageMarkets } = await import('./clubManagerLoanWages.mjs');
    checkWageMarkets({ game, reload, join });
  } else if (process.argv.includes('--balance')) {
    const { balance } = await import('./clubManagerLoanBalance.mjs');
    balance({ game, reload }, ...process.argv.slice(process.argv.indexOf('--balance') + 1));
  } else if (process.argv.includes('--purchase-exit')) {
    const { checkPurchaseExit } = await import('./clubManagerLoanPurchase.mjs');
    checkPurchaseExit({ game, reload });
  } else if (process.argv.includes('--purchase-balances')) {
    const { checkJanuaryBalances } = await import('./clubManagerLoanPurchase.mjs');
    checkJanuaryBalances({ game, reload, join });
  } else if (process.argv.includes('--purchase-eras')) {
    const { checkPurchaseEras } = await import('./clubManagerLoanPurchase.mjs');
    checkPurchaseEras({ game, reload });
  } else if (process.argv.includes('--purchase')) {
    const { checkLoanPurchase } = await import('./clubManagerLoanPurchase.mjs');
    await checkLoanPurchase({ game, reload, join });
  } else if (process.argv.includes('--promoted-loan')) {
    const { checkPromotedLoan } = await import('./clubManagerPromotedLoan.mjs');
    await checkPromotedLoan(game.cm);
  } else if (process.argv.includes('--wages')) {
    const { checkLoanWages } = await import('./clubManagerLoanWages.mjs');
    await checkLoanWages({ game, reload, join });
  } else if (process.argv.includes('--decade')) {
    const { premierCareer } = await import('./clubManagerLoanDecade.mjs');
    premierCareer({ game, reload }, process.argv[process.argv.indexOf('--decade') + 1]);
  } else if (process.argv.includes('--premier')) {
    const { checkPremierLoans } = await import('./clubManagerPremierLoans.mjs');
    await checkPremierLoans({ game, reload, join });
  } else if (process.argv.includes('--browser')) await browserChecks();
  else seasons();
} finally {
  Date.now = previous.now;
  Math.random = previous.random;
}
