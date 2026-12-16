import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve an immutable built directory on loopback with hostLikeServer.
// SC_START_AGE_CONTROL=original runs the same check against a pre-selector build.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const control = process.env.SC_START_AGE_CONTROL ?? '';
assert(control === '' || control === 'original');
const openingYear = Number(process.env.SC_START_AGE_ERA ?? 2020);
assert([1989, 2020].includes(openingYear));
const eraOption = openingYear === 1989 ? '1989 English academy' : '2020s (2020 start)';
const routePath = '/soccer-career';
const key = 'soccerCareerSave';
const byButton = (page, name) => page.getByRole('button', { name, exact: true });
const stored = async (page, age) => {
  await page.waitForFunction(({ key, age }) => JSON.parse(localStorage.getItem(key))?.age === age, { key, age });
  const raw = await page.evaluate(key => localStorage.getItem(key), key);
  const value = JSON.parse(raw);
  assert.equal(value.saveVersion, 1);
  await page.locator('[data-career-player-row]').getByText(new RegExp(`^ST · Age ${age}\\b`)).waitFor();
  return { raw, value };
};
const reopen = async (page, accepted) => {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  const after = await stored(page, accepted.value.age);
  assert.equal(after.raw, accepted.raw, 'Reload keeps the exact accepted save.');
};
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
let failures = 0;
let passes = 0;
try {
  for (const width of [390, 1280]) {
    for (const age of [16, 13]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width === 390,
        serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [
          { origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' },
            { name: 'rules-gate-seen:' + routePath, value: '1' }, { name: 'academy-other-slot', value: 'keep' }] },
        ] } });
      try {
        await seedPages(context, 87913);
        await context.route('**/*', route => new URL(route.request().url()).origin === site.origin &&
          ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
        await fixtureFlagImages(context);
        await context.routeWebSocket('**/*', socket => socket.close());
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', request => {
          if (new URL(request.url()).origin === site.origin) errors.push(request.url());
        });
        await page.goto(new URL(routePath, site).href, { waitUntil: 'domcontentloaded' });
        const build = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
        assert(build);
        if (process.env.SC_START_AGE_BUNDLE) assert.equal(build, '/assets/' + process.env.SC_START_AGE_BUNDLE);
        const name = `Academy Age ${age}`;
        await page.getByLabel('Player Name').fill(name);
        if (openingYear === 1989) {
          await page.getByRole('combobox', { name: 'Nationality' }).click();
          await page.getByRole('option', { name: /France$/ }).click();
          await page.getByRole('combobox', { name: 'Starting Era' }).click();
          assert(await page.getByRole('option', { name: eraOption, exact: true }).isDisabled());
          await page.keyboard.press('Escape');
        }
        for (const [label, option] of [['Nationality', /England$/], ['Position', /^Striker/], ['Starting Era', eraOption]]) {
          await page.getByRole('combobox', { name: label }).click();
          await page.getByRole('option', { name: option }).click();
        }
        const startsAt13 = page.getByRole('radio', { name: '13', exact: true });
        if (age === 13 && await startsAt13.count() === 0) {
          assert.deepEqual(errors, []);
          console.log(`FAIL SC_ACADEMY_START_13_REACHABLE ${width}px ${build}: the real creator has no age-13 option.`);
          failures++;
          continue;
        }
        if (!control) assert(await page.getByRole('radio', { name: '16', exact: true }).isChecked());
        if (age === 13) await startsAt13.check();
        await page.getByRole('button', { name: /Generate Starting Potential/ }).click();
        await page.getByRole('button', { name: /Begin Career/ }).click();
        let accepted = await stored(page, age);
        const academy = accepted.value.currentClub;
        assert.deepEqual([accepted.value.playerName, accepted.value.phase, accepted.value.seasons.length,
          accepted.value.seasons[0].year, accepted.value.seasons[0].age, accepted.value.seasons[0].apps], [name, 'youth', 1, openingYear, age, 0]);
        const trail = [`${openingYear}/${age}`];
        for (let current = age; current < 17; current++) {
          await byButton(page, 'Next Year').waitFor();
          const placement = page.getByRole('checkbox', { name: /Train with the first team/ });
          assert.equal(await placement.isVisible(), current === 16, 'First-team training appears in the final academy year.');
          await byButton(page, 'Next Year').click();
          const stepped = await stored(page, current + 1);
          const row = stepped.value.seasons.at(-1);
          assert.deepEqual(stepped.value.seasons.slice(0, -1), accepted.value.seasons);
          assert.deepEqual([row.year, row.age, row.type, row.club, stepped.value.intStats.caps],
            [openingYear + 1 + current - age, current + 1, 'youth', academy, 0]);
          assert(row.apps > 0);
          assert.equal(stepped.value.phase, current === 16 ? 'contract_offer' : 'youth');
          assert.equal(stepped.value.pendingOffers.length > 0, current === 16);
          await reopen(page, stepped);
          accepted = stepped;
          trail.push(`${row.year}/${row.age}`);
        }
        const offer = accepted.value.pendingOffers[0];
        await byButton(page, `Review contract with ${offer.club.name}`).click();
        await byButton(page, 'Sign contract').click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'playing', key);
        const signed = await stored(page, 17);
        assert.deepEqual(signed.value.seasons, accepted.value.seasons);
        assert.deepEqual([signed.value.currentClub, signed.value.pendingOffers.length],
          [offer.club.name, 0]);
        assert(signed.value.weeklyWage > 0);
        await reopen(page, signed);
        assert(await byButton(page, 'Next Season').isVisible());
        assert.equal(await page.evaluate(() => localStorage.getItem('academy-other-slot')), 'keep');
        assert.deepEqual(errors, []);
        const receipt = createHash('sha256').update(signed.raw).digest('hex');
        console.log(`PASS ${width}px ${build}: ${trail.join(', ')}, signed ${signed.value.currentClub}, accepted bytes ${receipt} kept.`);
        passes++;
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (control === 'original') {
  assert.deepEqual([passes, failures], [2, 2], 'Only the two named age-13 reachability checks may fail on the original build.');
  process.exitCode = 1;
} else assert.deepEqual([passes, failures], [4, 0], 'Every native creation path must reach an accepted senior contract.');
