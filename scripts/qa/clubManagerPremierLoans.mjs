// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs --premier [--browser] [--webkit]
// Both windows run on the regular calendar. Use isolated browser storage
// and a local build only. No lineup, market, table or budget edits.
import assert from 'node:assert/strict';

export async function checkPremierLoans({ game, reload, join }) {
  const { cm } = game;
  const previous = { now: Date.now, random: Math.random };
  const fresh = club => game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  const setJob = (s, club) => reload(join(reload(s), club, 'Premier League'));
  const card = (s, parent) => {
    const target = cm.marketForScreen(s).find(p => p.club === parent && p.position !== 'GK' && !cm.doorRefusal(s, p, 'loan'));
    assert.ok(target, 'No deal from ' + parent);
    return target;
  };
  const take = (s, parent) => {
    const target = card(s, parent);
    const next = reload(cm.loanIn(s, target));
    const p = next.squad.find(p => p.name === target.name && p.loanFrom === parent && p.onLoan);
    assert.ok(p);
    return [next, p];
  };
  const release = (s, parent) => {
    const [next, player] = take(s, parent);
    return reload(cm.breakLoan(next, player.id));
  };
  const quota = (s, active, total) => {
    const q = cm.premierLoanQuota(s);
    assert.deepEqual(q.active, active);
    assert.equal(q.total, total);
    console.log(s.clubName, s.season, 'week', s.week, s.transferWindow, 'active', q.active, 'used', q.total);
  };
  const dropped = (s, target, pattern) => {
    const before = JSON.stringify(s);
    assert.match(cm.doorRefusal(s, target, 'loan'), pattern);
    assert.equal(cm.loanIn(s, target), null);
    assert.equal(JSON.stringify(s), before);
  };
  const play = s => {
    const step = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!step.blocked, step.blocked);
    return step;
  };

  let opening, full, fifth, other, keeper;
  try {
    Math.random = game.keyedRng('loan-caps:2026');
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    opening = fresh('Everton');
    quota(opening, [], 0);
    let state = release(release(opening, 'Nottingham Forest'), 'Crystal Palace');
    quota(state, [], 2);
    for (let i = 0; i < 100 && state.transferWindow !== 'january'; i++) state = play(state).state;
    state = reload(state);
    assert.equal(state.transferWindow, 'january');
    quota(state, [], 2);
    const [third] = take(state, 'Bournemouth');
    quota(third, ['Bournemouth'], 3);
    full = release(third, 'Brentford');
    fifth = card(state, 'West Ham');
    quota(full, ['Bournemouth'], 4);
    dropped(full, fifth, /four domestic/);
    const [overseas] = take(full, 'Real Madrid');
    quota(overseas, ['Bournemouth'], 4);
    assert.equal(cm.activeLoans(overseas), 2);
    const moved = setJob(full, 'Nottingham Forest');
    const out = moved.squad.find(p => p.position !== 'GK' && !cm.loanOutRefusal(moved, p.id));
    assert.ok(out);
    const host = cm.loanHostClubs(moved).find(c => c.name === 'Everton');
    assert.ok(host);
    assert.match(cm.loanHostRefusal(moved, host, out, 0), /four domestic/);
    assert.equal(cm.loanOutPlayer(moved, out.id, 'Everton'), null);
    const back = setJob(moved, 'Everton');
    quota(back, ['Bournemouth'], 4);
    dropped(back, fifth, /four domestic/);

    // Finish both the two-return control and the four-registration season.
    for (const current of [state, full]) {
      let season = current;
      for (let i = 0; i < 160; i++) {
        const step = play(season);
        season = step.state;
        if (step.kind === 'seasonOver') break;
        assert.ok(i < 159);
      }
      const next = reload(cm.startNextSeason(cm.finishSeason(season).state));
      assert.equal(next.season, 2);
      quota(next, [], 0);
      const [newLoan] = take(next, 'Nottingham Forest');
      quota(newLoan, ['Nottingham Forest'], 1);
    }
    Math.random = game.keyedRng('incoming loan|now|0');
    const parent = fresh('Liverpool');
    const first = parent.squad.find(p => p.position === 'GK' && !cm.loanOutRefusal(parent, p.id));
    const away = reload(cm.loanOutPlayer(parent, first.id, 'Aston Villa', undefined, 'straight'));
    other = setJob(away, 'Chelsea');
    keeper = cm.marketForScreen(other).find(p => p.club === 'Liverpool' && p.position === 'GK' && cm.loanEligible(other, p));
    assert.ok(keeper);
    dropped(other, keeper, /keeper on loan/);
    console.log('Blocked', keeper.name, 'while', first.name, 'is at Aston Villa');
  } finally {
    Date.now = previous.now;
    Math.random = previous.random;
  }
  if (process.argv.includes('--browser')) {
    await browserChecks({ cm, opening, full, fifth, other, keeper, card });
  }
}

async function browserChecks({ cm, opening, full, fifth, other, keeper, card }) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [s, width, height, fixture] of [
      [opening, 320, 568, 'summer'], [opening, 1408, 791, 'summer'],
      [full, 360, 640, 'january'], [other, 1080, 758, 'keeper'],
    ]) {
      const touch = width <= 1080;
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
          { origin, localStorage: [{ name: key, value: JSON.stringify(cm.trimCareer(s)) }, { name: 'cookie-consent', value: 'essential' }] },
        ] } });
      try {
        await ctx.routeWebSocket('**/*', socket => socket.close());
        await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
          ? r.continue() : r.abort());
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        const press = button => touch ? button.tap() : button.press('Enter');
        const read = async () => {
          const loaded = cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
          assert.equal(loaded.clubName, s.clubName);
          return loaded;
        };
        const check = async label => {
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/pl-' + label + '-' + width + '.png' });
        };
        const rows = page.locator('[data-market-result]');
        const search = page.getByLabel('Search player or club', { exact: true });
        const loans = page.getByRole('button', { name: 'Loans only', exact: true });
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await rows.first().waitFor();
          const state = await read();
          const quota = cm.premierLoanQuota(state);
          const summary = page.getByText('domestic loans ' + quota.active.length + '/2 now, ' + quota.total + '/4 this season');
          await summary.waitFor();
          const position = await page.locator('[data-domestic-loans]').evaluate(el => {
            const count = el.getBoundingClientRect();
            const budget = el.previousElementSibling.getBoundingClientRect();
            return { gap: count.top - budget.bottom, left: count.left, right: innerWidth - count.right };
          });
          assert.ok(position.gap >= 7 && position.left > 0 && position.right > 0, JSON.stringify(position));
          await summary.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await check('counts-' + quota.active.length + '-' + quota.total);
        };
        const find = async player => {
          await search.fill(player.name);
          const result = rows.filter({ has: page.getByText(player.name, { exact: true }) });
          await result.waitFor();
          await result.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          return result;
        };
        const block = async (player, pattern, label) => {
          const before = await read();
          const result = await find(player);
          assert.match(await result.innerText(), pattern);
          assert.ok(await result.getByRole('button', { name: /^Loan / }).isDisabled());
          await check(label);
          await press(loans);
          await result.waitFor({ state: 'detached' });
          if (player.name === 'Alisson') {
            // Matching a keeper's name also finds a different, eligible winger.
            const winger = rows.filter({ has: page.getByText('Alisson Santos', { exact: true }) });
            await winger.waitFor();
            assert.equal(await rows.count(), 1);
            assert.match(await winger.innerText(), /Napoli/);
            assert.ok(await winger.getByRole('button', { name: /^Loan / }).isEnabled());
            await winger.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await check('winger');
          } else {
            await page.getByText('0 results', { exact: false }).first().waitFor();
            assert.equal(await rows.count(), 0);
          }
          await press(loans);
          await search.fill('');
          await rows.first().waitFor();
          assert.deepEqual(await read(), before);
          console.log(engine.name(), width, label, player.name, 'refused with reason, absent in loan filter');
        };
        const sign = async parent => {
          const state = await read();
          const player = card(state, parent);
          const expected = cm.loanIn(state, player);
          assert.ok(expected);
          await press(loans);
          const result = await find(player);
          const action = result.getByRole('button', { name: /^Loan / });
          assert.ok(await action.isEnabled());
          await check('offer-' + parent);
          await press(action);
          await page.waitForFunction(([k, name]) => JSON.parse(localStorage.getItem(k))?.squad.some(p => p.onLoan && p.name === name), [key, player.name]);
          await resume();
          const current = await read();
          assert.equal(current.budget, expected.budget);
          assert.equal(cm.activeLoans(current), cm.activeLoans(expected));
          assert.deepEqual(cm.premierLoanQuota(current).active, cm.premierLoanQuota(expected).active);
          assert.equal(cm.premierLoanQuota(current).total, cm.premierLoanQuota(expected).total);
          const found = current.squad.filter(p => p.name === player.name && p.onLoan && p.loanFrom === parent);
          assert.equal(found.length, 1);
          console.log(engine.name(), width, player.name, parent, 'registered once, paid once, resumed');
        };
        await resume();
        if (fixture === 'summer') {
          await sign('Nottingham Forest');
          const current = await read();
          const second = cm.marketForScreen(current).find(p => p.club === 'Nottingham Forest' && p.position !== 'GK'
            && cm.doorRefusal(current, p, 'loan')?.includes('already have a player'));
          assert.ok(second);
          await block(second, /already have a player on loan from Nottingham Forest/, 'same-parent');
          await sign('Crystal Palace');
          await block(card(opening, 'West Ham'), /two domestic loans/, 'two');
          await sign('Real Madrid');
          assert.equal(cm.activeLoans(await read()), 3);
        } else if (fixture === 'january') {
          await block(fifth, /four domestic loans/, 'four');
          await sign('Real Madrid');
        } else {
          await block(keeper, /keeper on loan/, 'keeper');
          const reserve = cm.marketForScreen(s).find(p => p.name === 'Freddie Woodman' && p.club === 'Liverpool');
          assert.ok(reserve);
          await block(reserve, /keeper on loan/, 'reserve');
        }
        assert.deepEqual(errors, []);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
