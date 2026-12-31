// Offline career with optional loopback browser check. The historical comparison
// runs independently. No player, date, price or release is inserted into the pool.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export * as r from './src/lib/clubManagerRecruitment';
    export * as watch from './src/lib/clubManagerContractWatch';
    export { changeRivalReleases } from './src/lib/clubManagerRivalReleases';
    export { worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, r, watch, changeRivalReleases, worldRosterOwner, turnOnNoSack, keyedRng } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
Math.random = keyedRng('contract watch');
const key = cm.SAVE_KEY;
const first = turnOnNoSack(cm.startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, {
  latestRosters: true, inSeasonRatings: true, worldRatingTiming: true,
  opening2026Loans: true, opening2026Transfers: true, openingContractTerms: cm.OPENING_CONTRACT_EDITION,
}));
const name = 'Virgil van Dijk';
const original = cm.marketForScreen(first);
const end = watch.marketTerms(first, original);
assert.deepEqual([...end].filter(([, term]) => term.endYear === 2027).map(([p]) => p.name), [name]);
const targets = [name, 'Ross Barkley', 'Freddie Woodman', 'Matz Sels', 'Callum Wilson'];
let c = changeRivalReleases(first, true);
for (const who of targets) {
  c = r.addRecruitment(c, original.find(p => p.name === who));
  assert.ok(c);
}
const reopen = state => {
  const saved = cm.loadCareer(JSON.stringify(state));
  assert.ok(saved);
  assert.equal(r.recruitmentOf(saved).targets.length, targets.length);
  return saved;
};
function completeSeason(career) {
  let state = career;
  for (let i = 0; i < 100 && state.week < state.calendar.length; i++) {
    const result = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!result.blocked);
    state = result.state;
  }
  assert.equal(state.week, state.calendar.length);
  return reopen(cm.startNextSeason(state));
}

c = completeSeason(reopen(c));
const market = cm.marketForScreen(c);
const saved = r.recruitmentOf(c).targets;
const captain = r.resolveRecruitmentTarget(c, saved[0], market);
assert.equal(captain.worldRosterKey, saved[0].worldRosterKey);
assert.deepEqual(watch.marketTerms(c, market).get(captain), { source: 'save', endYear: 2029 });
assert.equal(watch.releasedTarget(c, saved[0]), undefined);
console.log(name, 'renewed at Liverpool through summer 2029. One identity through rollover and reload.');
const agents = saved.slice(1).map(t => {
  const f = watch.releasedTarget(c, t);
  assert.ok(f && f.rivalExit && !t.worldRosterKey, t.name);
  assert.equal(f.rivalExit.club, t.club);
  assert.equal(worldRosterOwner(c, f.worldRosterKey), null);
  assert.equal(r.resolveRecruitmentTarget(c, t, market), null);
  for (const patch of [{ club: 'Wrong club' }, { position: 'RW' }, { cohort: t.cohort + 1 }, { name: 'Other' }]) {
    assert.equal(watch.releasedTarget(c, { ...t, ...patch }), undefined);
  }
  const quote = cm.freeAgentTerms(f, c);
  assert.equal(cm.freeAgentBlock(c, f), null);
  const bought = reopen(cm.signFreeAgent(c, f.name));
  assert.equal(worldRosterOwner(bought, f.worldRosterKey), bought.clubName);
  assert.equal(bought.squad.filter(p => p.name === f.name && p.worldRosterKey === f.worldRosterKey).length, 1);
  assert.equal(watch.releasedTarget(bought, t), undefined);
  assert.equal(cm.signFreeAgent(bought, f.name), null);
  assert.ok(Math.abs(c.budget - quote.fee - bought.budget) < 0.00000001);
  console.log(f.rivalExit.club, 'released', t.name, quote, 'one registration in an independent save');
  return f;
});
const free = agents[0];
const signed = cm.signFreeAgent(c, free.name);
const next = completeSeason(signed);
assert.equal(next.season, 3);
assert.equal(worldRosterOwner(next, free.worldRosterKey), 'Arsenal');
assert.equal(next.squad.filter(p => p.worldRosterKey === free.worldRosterKey).length, 1);
assert.equal(watch.releasedTarget(next, saved[1]), undefined);
console.log('Year three still has one registration for', free.name);
if (!process.argv.includes('--browser')) process.exit(0);

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, height] of [[320, 568], [1300, 609]]) for (const state of [first, c]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', request => new URL(request.request().url()).origin === origin && request.request().method() === 'GET'
      ? request.continue() : request.abort());
    await context.addInitScript(({ key, save, origin }) => {
      if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
    }, { key, save: JSON.stringify(state), origin });
    const press = locator => touch ? locator.tap() : locator.click();
    const button = name => page.getByRole('button', { name, exact: true });
    const resume = async () => {
      if (page.url() === 'about:blank') await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      else await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
    };
    const check = async (el, label) => {
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await el.evaluate(n => n.scrollWidth <= n.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, [label, engine.name(), width].join('-') + '.png') });
    };
    try {
      await resume();
      const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const report = page.getByRole('region', { name: 'Contract watch' });
      if (state === first) {
        const filter = page.getByLabel('Contract ending');
        await filter.selectOption('last');
        assert.equal(await filter.evaluate(el => getComputedStyle(el).appearance), 'none');
        assert.deepEqual(await page.locator('[data-market-name]').allTextContents(), [name]);
        await check(page.locator('[data-market-contract]'), 'final-year');
        const search = page.getByLabel('Search player or club', { exact: true });
        await search.fill('Manchester City');
        await press(button('Clear filters'));
        assert.equal(await filter.inputValue(), 'all');
        assert.equal(await search.inputValue(), 'Manchester City');
        await search.fill(name);
        await press(button('Save ' + name));
        assert.match(await report.innerText(), /Summer 2027.*Final year/);
        await check(report, 'shortlist');
        await resume();
        await press(button('Shortlist'));
        assert.match(await report.innerText(), /Summer 2027.*Final year/);
        assert.equal((await read()).budget, first.budget);
        console.log(engine.name(), width, 'last year filter, combined search, reset, shortlist, reopen');
      } else {
        await press(button('Shortlist'));
        await press(button('View ' + name));
        assert.match(await report.innerText(), /Summer 2029/);
        await check(report, 'renewed');
        await press(button('Back'));
        await press(button('View ' + free.name));
        await check(page.getByRole('article', { name: free.name }), 'released');
        await press(button('View free agent'));
        const query = page.getByRole('searchbox', { name: 'Find a free agent' });
        assert.equal(await query.inputValue(), free.name);
        const sign = page.getByRole('button', { name: /^Sign ·/ });
        await check(sign, 'follow');
        await press(sign);
        await page.waitForFunction(({ key, name }) => JSON.parse(localStorage.getItem(key)).squad.some(p => p.name === name),
          { key, name: free.name });
        await resume();
        const after = await read();
        assert.equal(after.squad.filter(p => p.worldRosterKey === free.worldRosterKey).length, 1);
        assert.equal(after.budget, signed.budget);
        assert.ok(!after.freeAgents.some(f => f.name === free.name));
        console.log(engine.name(), width, 'renewal and free agent handoff, exact charge, one registration on reload');
      }
      assert.deepEqual(errors, []);
    } catch (error) {
      console.error(engine.name(), width, (await page.locator('body').innerText()).slice(0, 500), errors.slice(0, 2));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
