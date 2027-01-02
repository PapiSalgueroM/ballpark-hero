// Ensure the team-picker spelling follows the selected archive, with no save writes.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 120000 });
try {
  const context = await browser.newContext({ viewport: { width: 360, height: 748 }, hasTouch: true, reducedMotion: 'reduce',
    serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
    ] }] } });
  await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
    ? r.continue() : r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = async name => {
    const button = page.getByRole('button', { name }).first();
    await button.waitFor();
    await button.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await button.tap();
  };
  try {
    await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
    await press(/2015-16/);
    await press(/Italy/);
    await press(/Serie A/);
    const selection = page.locator('[data-cm-job-row]');
    await press(/^Carpi\b/);
    await selection.getByText('Carpi', { exact: true }).waitFor();
    assert.equal(await selection.getByText('Compare eras').count(), 0);
    await press(/^Hellas Verona\b/);
    await press('Compare eras');
    const seasons = page.getByRole('combobox', { name: 'Compare with season' });
    await seasons.waitFor();
    assert.deepEqual(await seasons.locator('option').allTextContents(), ['2020-21']);
    await press('Select 2020-21 instead');
    await selection.getByText('Verona', { exact: true }).waitFor();
    await page.getByText('2020-21 · 5 leagues · 98 clubs', { exact: true }).waitFor();
    await press('Compare eras');
    await seasons.waitFor();
    assert.deepEqual(await seasons.locator('option').allTextContents(), ['2015-16']);
    await press('Select 2015-16 instead');
    await selection.getByText('Hellas Verona', { exact: true }).waitFor();
    await press(/^Chievo Verona\b/);
    await press('Compare eras');
    await seasons.waitFor();
    const choices = await seasons.locator('option').allTextContents();
    assert.ok(choices.length && !choices.includes('2020-21'));
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
    assert.deepEqual(errors, []);
    console.log('Carpi single season, Verona round trip, Chievo options', choices, 'no save written');
  } catch (error) {
    console.log((await page.locator('body').innerText()).slice(0, 380), errors);
    throw error;
  } finally { await context.close(); }
} finally { await browser.close(); }
