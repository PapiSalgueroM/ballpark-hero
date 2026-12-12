import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { guardedAdBrowser, isSiteAsset, staticReply } from '../lib/playwrightAdReplay.mjs';

const published = process.argv.includes('--published');
const origin = new URL(published ? 'https://douknowball.com' : process.env.BASE ?? 'http://127.0.0.1:45273');
const entry = process.env.UFC_DIVISION_ENTRY;
assert.match(entry ?? '', /^index-[\w-]+\.js$/);
if (!published) assert.equal(origin.hostname, '127.0.0.1');
const chainBundle = await build({ entryPoints: ['src/data/ufcChainData.ts'], bundle: true, write: false, format: 'esm' });
const { getFightersWhoBeat } = await import('data:text/javascript;base64,' + Buffer.from(chainBundle.outputFiles[0].contents).toString('base64'));
const divisionKey = 'ufc-division-run-v1';
const gameButton = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const guesses = page => page.evaluate(key => localStorage.getItem(key), divisionKey);
const server = published || process.env.BASE ? null : spawn(process.execPath,
  ['scripts/lib/hostLikeServer.mjs', 'dist', origin.port], { stdio: 'inherit', windowsHide: true });
let guard;

try {
  if (!published) {
    for (let attempt = 0; !(await fetch(new URL('/ufc', origin)).then(response => response.ok, () => false)); attempt++) {
      assert(attempt < 49, 'The loopback build did not start');
      await delay(200);
    }
  }
  guard = await guardedAdBrowser();
  for (const width of published ? [1280] : [390, 1280]) {
    const context = await guard.browser.newContext({ viewport: { width, height: 889 }, hasTouch: width === 390,
      timezoneId: 'America/Chicago', serviceWorkers: 'block' });
    try {
      const errors = [];
      await context.addInitScript(() => {
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, updatedAt: Date.now(), advertising: false, analytics: false }));
        localStorage.setItem('ufc-rules-seen', '1');
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        const document = request.resourceType() === 'document' && ['/ufc', '/ufc-chain'].includes(url.pathname) && !url.search;
        if (request.method() !== 'GET' || url.origin !== origin.origin || !(document || isSiteAsset(url))) return route.abort();
        try {
          const reply = await staticReply(url.href);
          if (document) assert(reply.body.toString().includes(`src="/assets/${entry}"`), `Unexpected build on ${url.pathname}`);
          return await route.fulfill(reply);
        } catch (error) { errors.push(error.message); return route.abort(); }
      });

      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/ufc', origin).href, { waitUntil: 'domcontentloaded' });
      const search = page.getByRole('textbox', { name: 'Search for a fighter', exact: true });
      const daily = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key =>
        key.startsWith('ufc-game-daily-')).map(key => [key, localStorage.getItem(key)])));
      await search.fill('Jon Jones');
      await gameButton(page, /^Jon Jones/).click();
      const originalDaily = await daily();
      assert.equal(Object.keys(originalDaily).length, 1);

      await gameButton(page, 'Division run').click();
      await gameButton(page, /^Welterweight/).click();
      const initial = await guesses(page);
      const run = JSON.parse(initial);
      assert(run.pool.length > 10 && run.pool.every(fighter => fighter.weightClass === 'Welterweight'));
      const browse = gameButton(page, 'Browse fighters');
      const roster = page.getByRole('group', { name: 'Welterweight fighters' });
      if (published) assert.equal(await browse.count(), 0, 'Published control must lack a browse action');
      else {
        await browse.click();
        await roster.waitFor();
        const found = await roster.getByRole('button').allTextContents();
        assert.equal(found.length, run.pool.length, 'Every eligible saved fighter should be visible in the browse list');
        assert(run.pool.every(fighter => found.some(label => label.startsWith(fighter.name))));
        assert.equal(await guesses(page), initial);
      }

      await search.fill('Jon Jones');
      await page.getByText(published ? 'No fighters found' : 'No available Welterweight fighters match. Clear your search to browse.', { exact: true }).waitFor();
      assert.equal(await guesses(page), initial);
      await search.fill(run.targets[0]);
      const first = gameButton(page, new RegExp('^' + run.targets[0]));
      await first.waitFor();
      await search.press('Escape');
      await first.waitFor({ state: 'hidden' });
      await search.press('Enter');
      assert.equal(await guesses(page), initial, 'Escape and Enter must leave Division Run picks unchanged');
      if (published) { await search.clear(); await search.fill(run.targets[0]); }
      else await browse.click();
      await first.click();
      await page.getByRole('heading', { name: /Fighter 2 of 3/ }).waitFor();
      const accepted = await guesses(page);
      assert.deepEqual(JSON.parse(accepted), { ...run, picks: [run.targets[0]] });
      assert.equal(await search.evaluate(input => document.activeElement === input), true);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: /Fighter 2 of 3/ }).waitFor();
      if (!published) {
        await browse.click();
        await roster.waitFor();
        assert.equal(await roster.getByRole('button').count(), run.pool.length - 1);
        assert.equal(await first.count(), 0);
      }
      assert.equal(await guesses(page), accepted);
      await gameButton(page, /Unlimited$/).click();
      await search.fill('Jon Jones');
      await gameButton(page, /^Jon Jones/).waitFor();
      assert.equal(await browse.count(), 0);
      assert.deepEqual(await daily(), originalDaily);

      await page.goto(new URL('/ufc-chain', origin).href, { waitUntil: 'domcontentloaded' });
      await gameButton(page, /Unlimited.*Random fighter/).click();
      const current = page.getByRole('heading', { name: 'Current Fighter' }).locator('..').locator('div').first();
      const starter = (await current.textContent()).replace(/⭐ HOF$/, '').trim();
      const opponents = getFightersWhoBeat(starter);
      assert(opponents.length, `A Combat Chain starting fighter needs a tracked opponent: ${starter}`);
      const opponent = opponents[0].name;
      const input = page.getByRole('textbox', { name: 'Search for a fighter who beat them' });
      const score = page.getByText(/^Score: \d+$/);
      await input.fill(opponent);
      const option = gameButton(page, new RegExp('^' + opponent));
      await option.waitFor();
      await input.press('Escape');
      await option.waitFor({ state: 'hidden' });
      await input.press('Enter');
      if (published) await score.filter({ hasNotText: 'Score: 0' }).waitFor();
      else {
        assert.equal(await score.innerText(), 'Score: 0', 'Dismissed Combat Chain search must not play a turn');
        await input.clear();
        await input.fill(opponent);
        await input.press('Enter');
        await score.filter({ hasNotText: 'Score: 0' }).waitFor();
      }
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ entry, width, rosterSize: run.pool.length, browsable: !published,
        ignoredDismissedChainTurn: !published, chainScore: await score.innerText(), divisionPicks: JSON.parse(accepted).picks.length,
        sameDaily: true, exactReload: true, forwardedGameWrites: 0 }));
    } finally { await context.close(); }
  }
} finally {
  try { await guard?.close(); } finally { server?.kill(); }
}
