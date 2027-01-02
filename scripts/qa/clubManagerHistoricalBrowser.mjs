// Run with PORT pointing at a local Vite production preview. Uses a new
// career in an isolated context. No live saves, accounts or outbound calls.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function createFixture() {
  const folder = await mkdtemp(join(tmpdir(), 'cm-intake-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, startNextSeason, playNextEntry, finishSeason, SAVE_KEY } from '@/lib/clubManager';
        import { ensureEraRosters } from '@/lib/clubManagerEras';
        module.exports = (async () => {
          await Promise.all(['era2015', 'era2010', 'era2020'].map(ensureEraRosters));
          const save = startCareer('Monaco', 'era2015');
          save.wageCap = 5000;
          const rng = Math.random;
          try {
            Math.random = () => 0.6;
            let state = startCareer('Barcelona', 'era2010');
            for (let i = 0; i < 80; i++) {
              const step = playNextEntry(state, { skipHalftime: true });
              state = step.state;
              if (step.kind === 'seasonOver') break;
            }
            if (state.week !== state.calendar.length) throw new Error('2010 season unfinished');
            const expired = startNextSeason(finishSeason(state).state);
            if (!expired.freeAgents.some(p => p.name === 'Lionel Messi' && p.reason === 'expired' && p.age === 23)) throw new Error('Expiry fixture');
            // Skip the fixtures but use both actual summer transitions. The
            // manager turns on arrivals only after the 2022 class is due.
            let intake = startCareer('Barcelona', 'era2020');
            for (const season of [1, 2]) {
              intake = startNextSeason({ ...intake, pendingSummary: { season, club: 'Barcelona', position: 3 } });
            }
            if (intake.season !== 3 || intake.historicalIntake) throw new Error('Intake fixture');
            intake.wageCap = 5000;
            return { key: SAVE_KEY, save: JSON.stringify(save), expired: JSON.stringify(expired), intake: JSON.stringify(intake) };
          } finally { Math.random = rng; }
        })();
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return await createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, expired, intake } = await createFixture();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
async function searchRecords(width, fixture, isIntake) {
  const touch = width < 600;
  const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
    hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
  try {
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, fixture }) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, fixture);
    }, { key, fixture });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.setDefaultTimeout(90000);
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = async el => {
      await el.scrollIntoViewIfNeeded();
      if (touch) await el.tap();
      else await el.press('Enter');
    };
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    const button = name => page.getByRole('button', { name, exact: true });
    const openTab = name => press(page.getByRole('tab', { name, exact: true }));
    const records = page.locator('[data-cm-player-records]');
    await resume();
    const viaMarket = isIntake && !touch;
    await openTab(viaMarket ? 'Market' : 'Squad');
    const field = viaMarket ? page.getByRole('textbox', { name: 'Search player or club' })
      : page.getByRole('searchbox', { name: 'Find a squad player' });
    await field.waitFor();
    const before = await read();
    await field.fill(isIntake ? 'Yamal' : 'Lionel Messi');
    await records.waitFor();
    assert.match(await records.innerText(), isIntake ? /Barcelona · 2022-23 · Historical arrivals are off/ : /Age 23 · Contract expired · Season 2/);
    await records.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert(await records.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, (isIntake ? 'graduate-' : 'expiry-') + width + '.png') });
    if (isIntake) {
      await press(button('Review historical arrivals'));
      const desk = page.locator('[data-historical-arrivals][open]');
      await desk.waitFor();
      assert(await desk.locator('summary').evaluate(el => document.activeElement === el));
      const act = name => press(desk.getByRole('button', { name, exact: true }));
      await act('Set up historical arrivals');
      await act('Cancel');
      assert(before === await read(), 'Cancelling changed the save');
      await act('Set up historical arrivals');
      await act('Enable arrivals');
      await act('Review Lamine Yamal contract');
      await act('Sign player');
      const check = async () => {
        const current = JSON.parse(await read());
        const matches = current.squad.filter(p => p.name === 'Lamine Yamal');
        assert.equal(matches.length, 1);
        assert.equal(matches[0].contractYears, 3);
        assert(matches[0].wage > 0);
        assert.equal(current.historicalIntake.joined.filter(n => n === matches[0].name).length, 1);
      };
      await check();
      await resume();
      await check();
    } else {
      await press(button('View free agents (1)'));
      const free = page.getByRole('searchbox', { name: 'Find a free agent' });
      await free.waitFor();
      assert.equal(await free.inputValue(), 'Lionel Messi');
      await page.getByText(/Too good to sign|same-season return is unavailable/).waitFor();
      assert(await page.locator('[data-sign-index]').isDisabled());
      assert(before === await read(), 'Viewing the free agent changed the save');
    }
    assert.deepEqual(errors, []);
    console.log(width, isIntake ? 'Barcelona graduate signed and reloaded' : 'Barcelona expiry and return refusal verified');
  } finally { await context.close(); }
}
try {
  for (const width of [320, 1366]) {
    await searchRecords(width, expired, false);
    await searchRecords(width, intake, true);
  }
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    }, { key, save });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = el => touch ? el.tap() : el.click();
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    const desk = page.locator('[data-historical-arrivals]');
    const open = async () => {
      await resume();
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      await press(desk.locator('summary'));
    };
    const click = name => press(desk.getByRole('button', { name, exact: true }));
    const check = async () => {
      const held = JSON.parse(await read());
      const players = held.squad.filter(p => p.name === 'Kylian Mbappé');
      assert.equal(players.length, 1);
      assert.equal(players[0].age, 16);
      assert.equal(players[0].contractYears, 3);
      assert.equal(held.budget, JSON.parse(save).budget);
      assert.equal(held.historicalIntake.joined.filter(n => n === players[0].name).length, 1);
      assert.equal(await desk.getByRole('button', { name: /Review Kylian/ }).count(), 0);
      assert.equal(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    };
    try {
      await open();
      const before = await read();
      await click('Set up historical arrivals');
      await click('Cancel');
      assert.equal(await read(), before);
      await click('Set up historical arrivals');
      await click('Enable arrivals');
      await click('Review Kylian Mbappé contract');
      await desk.getByText('Sign player', { exact: true }).waitFor();
      await desk.getByText('Sign player', { exact: true }).evaluate(el => el.scrollIntoView({ block: 'center' }));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'intake-' + width + '.png') });
      await click('Sign player');
      await check();
      await open();
      await check();
      await click('Find Marcus Rashford in Transfers');
      const field = page.getByRole('textbox', { name: 'Search player or club' });
      await field.waitFor();
      assert.equal(await field.inputValue(), 'Marcus Rashford');
      await page.getByRole('button', { name: 'Save Marcus Rashford', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(width, 'Monaco 2015 activation, cancellation, signing, wage contract, reload and rival transfer search passed');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
