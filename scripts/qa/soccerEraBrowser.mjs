// Exercise actual creation, reopen and older-device download flows on a
// local build. All storage, files and network traffic stay in the test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { packCareerPairs, restoreParkedCareer } from './src/lib/clubManagerParkedSave';
    export { parkedKey } from './src/lib/clubManagerSaveKeys';
    export { parseSoccerCareerSave, isSoccerCareerSave } from './src/lib/soccerCareerSave';
  ` }, format: 'esm', platform: 'node', write: false, bundle: true, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const browser = await chromium.launch({ timeout: 150000 });

async function visit(width, path, storage, check) {
  const context = await browser.newContext({
    viewport: { width, height: 850 }, reducedMotion: 'reduce', hasTouch: width < 500,
    serviceWorkers: 'block', acceptDownloads: true,
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, ...storage,
    ] }] },
  });
  await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(45000);
  const press = async target => {
    await target.scrollIntoViewIfNeeded();
    if (width < 500) await target.tap();
    // A keyboard press, unlike a tap, does not wait for a button to
    // unlock. The potential roll must finish before Begin Career.
    else await target.and(page.locator(':not(:disabled)')).press('Enter');
  };
  try {
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    await check(page, press);
    assert.deepEqual(errors, []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  } catch (error) {
    console.error(width, path, errors, (await page.locator('body').innerText()).slice(0,800));
    throw error;
  } finally { await context.close(); }
}

async function debut(width, year) {
  await visit(width, '/soccer-career?slot=1', [], async (page, press) => {
    const choose = async (field, label) => {
      await press(page.locator('#soccer-career-' + field));
      await press(page.getByRole('option', { name: label }));
    };
    await page.locator('#pname').fill('Alex Silva');
    await choose('nationality', /^Spain\b/);
    await choose('position', 'Central Mid (CM)');
    await choose('era', String(year) + ' start');
    assert.equal(await page.locator('[data-era-fields]').count(), year < 2026 ? 1 : 0);
    await press(page.getByRole('button', { name: /Generate Starting Potential|Roll again/ }));
    await press(page.getByRole('button', { name: /Begin Career/ }));
    await page.waitForFunction(() => !!localStorage.getItem('soccerCareerSave'));
    const read = async () => game.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    const created = await read();
    assert.ok(game.isSoccerCareerSave(created));
    assert.equal(created.seasons[0].year, year);
    assert.equal(created.historicalLeagueFields, year < 2026 ? 1 : undefined);
    assert.equal(created.position, 'CM');
    assert.equal(created.phase, 'youth');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByText('Alex Silva', { exact: false }).first().waitFor();
    const reopened = await read();
    assert.equal(reopened.historicalLeagueFields, created.historicalLeagueFields);
    assert.deepEqual(reopened.seasons, created.seasons);
    console.log('Player', width, year, 'created and restored', reopened.era);
  });
}

async function moveCareer(width) {
  const [sample] = JSON.parse(readFileSync('src/test/fixtures/clubManagerScorerDraws.json','utf8'));
  const history = Array.from({length:25}, (_,i) => ({
    season:i+1, club:sample.club, position:1+i%4, points:i+40, trophies:i%2 ? ['Cup'] : [], futureDetail:['Ángel','東京',i],
  }));
  const raw = game.packCareerPairs({ ...sample.value, season:26, history, pairResults:{} });
  assert.equal(JSON.parse(raw).saveVersion, 'parked-pairs-2');
  const original = game.parkedKey(3), imported = game.parkedKey(2);
  await visit(width, '/club-manager', [{ name: original, value: raw }], async (page, press) => {
    await press(page.getByRole('button', { name: 'Save files', exact: true }));
    const dialog = page.getByRole('dialog', { name: 'Save files' });
    const waiting = page.waitForEvent('download');
    await press(dialog.getByRole('button', { name:'Download slot 3' }));
    const file = await waiting;
    const bytes = readFileSync(await file.path());
    const copy = JSON.parse(JSON.parse(bytes.toString()).save);
    assert.equal(copy.saveVersion, 'parked-pairs-1');
    assert.deepEqual(copy.history, history);
    const picking = page.waitForEvent('filechooser');
    await press(dialog.getByRole('button', { name: 'Import into slot 2' }));
    await (await picking).setFiles({ name:file.suggestedFilename(), mimeType:'application/json', buffer:bytes });
    await dialog.getByRole('status').filter({ hasText: 'Career imported into slot 2.' }).waitFor();
    await dialog.getByRole('link', { name: 'Open slot 2' }).waitFor();
    const get = key => page.evaluate(k => localStorage.getItem(k), key);
    assert.equal(await get(original), raw);
    const restored = game.restoreParkedCareer(JSON.parse(await get(imported)));
    assert.equal(restored.importedFromFile, true);
    assert.deepEqual(restored.history, history);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.getByTestId('cm-slot-2').getByText(sample.club, {exact:false}).first().waitFor();
    assert.equal(await get(original), raw);
    console.log('Manager', width, 'exported and imported all 25 seasons without overwriting the source slot');
  });
}

try {
  for (const [width, year] of [[320,2005],[1366,2020],[390,1990],[1366,2026]]) await debut(width, year);
  for (const width of [320,1366]) await moveCareer(width);
} finally { await browser.close(); }
