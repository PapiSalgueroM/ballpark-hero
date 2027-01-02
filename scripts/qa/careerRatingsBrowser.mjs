// Run against a local production preview. The fixtures and storage are disposable.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const { value: { engine, saves } } = await bundleTransferBrief();
const skills = { pace: 75, shooting: 75, passing: 75, dribbling: 75, defending: 75, physical: 75, reflexes: 75 };
const start = engine.initCareer('Theo Brooks', 'England', 'GK', '2020-24', skills, 75, 2020, engine.FALLBACK_CLUBS, null, 92);
const playerSave = saves.serializeSoccerCareerSave(start, 1);
const manager = JSON.parse(readFileSync('scripts/data/cmBookSaveEvertonFixture.json', 'utf8'));
const unranked = manager.squad.find(p => p.comp?.league?.goals === 0);
Object.assign(unranked, { name: 'Héctor Sá', seasonGoals: 3 });
unranked.comp.cup = { ...unranked.comp.league, goals: 3 };
const clubKey = 'dukb-club-manager-save';
const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
    await context.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
      ? r.continue() : r.abort());
    await context.addInitScript(({ playerSave, clubSave, clubKey }) => {
      if (localStorage.getItem('fixture')) return;
      localStorage.setItem('fixture', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', playerSave);
      localStorage.setItem(clubKey, clubSave);
    }, { playerSave, clubSave: JSON.stringify(manager), clubKey });
    const page = await context.newPage();
    page.setDefaultTimeout(80000);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const press = async el => {
      await el.scrollIntoViewIfNeeded();
      if (touch) await el.tap();
      else await el.press('Enter');
    };
    const button = name => page.getByRole('button', { name, exact: true });
    const read = key => page.evaluate(key => localStorage.getItem(key), key);
    const inspect = async (el, label) => {
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label);
      assert(await el.evaluate(node => node.scrollWidth <= node.clientWidth + 1), label + ' fits');
      if (process.env.SHOTS) await page.screenshot({
        path: process.env.SHOTS + '/' + label + '-' + width + '.png', animations: 'disabled',
      });
    };
    try {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await press(button('Overall breakdown, 75 OVR'));
      const panel = page.getByRole('region', { name: 'Overall breakdown' });
      await panel.waitFor();
      const before = await read('soccerCareerSave');
      assert.match(await panel.innerText(), /Reflexes 75 → 77/);
      assert.match(await panel.innerText(), /OVR 75 → 76/);
      await inspect(panel, 'skill-rating');
      await panel.getByLabel('Skill to train').selectOption('pace');
      await press(button('50 to 79'));
      assert.match(await panel.innerText(), /Sweeping Speed 75 → 76/);
      assert.match(await panel.innerText(), /OVR 75 → 75/);
      const open = button('Choose a drill at training');
      await press(open);
      const training = page.getByRole('dialog', { name: 'Training ground', exact: true });
      await press(training.getByRole('button', { name: 'Close', exact: true }));
      await training.waitFor({ state: 'detached' });
      assert(await open.evaluate(node => node === document.activeElement), 'return to training button');
      assert.equal(before === await read('soccerCareerSave'), true, 'preview must not spend a session or write the save');

      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      const tiles = page.locator('[data-cm-hub-tiles]');
      await press(tiles.getByRole('button').filter({ has: page.getByText('Stats', { exact: true }) }));
      await press(page.locator('[data-cm-leaders-tile="goals"]'));
      const table = page.locator('[data-cm-board="goals"]');
      const field = table.getByRole('searchbox');
      await field.waitFor();
      const original = await read(clubKey);
      await press(table.getByRole('button', { name: 'Next', exact: true }));
      await field.fill('everton garner');
      const rank = Number(await table.locator('[data-cm-board-place]').innerText());
      assert(rank > 10);
      assert.equal(await table.locator('[data-cm-board-name]').innerText(), 'James Garner');
      await field.fill('Sa Hector');
      await press(table.getByRole('button', { name: /View squad totals/ }));
      assert.equal(await field.inputValue(), 'Sa Hector');
      assert.equal(await table.locator('[data-cm-board-place]').innerText(), 'Unranked');
      assert.match(await table.innerText(), /Cup 3/);
      assert.equal(await table.locator('[data-cm-board-n]').innerText(), '0');
      await inspect(table, 'scorer-lookup');
      await press(button('Clear scorer search'));
      assert(await field.evaluate(node => node === document.activeElement));
      await press(button('League table'));
      assert.equal(await table.locator('[data-cm-board-place]').first().innerText(), '1');
      assert.equal(original === await read(clubKey), true, 'search must leave the save untouched');
      assert.deepEqual(errors, []);
      console.log(width, 'keeper preview, training return, league rank', rank, 'and cup-only search passed');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
