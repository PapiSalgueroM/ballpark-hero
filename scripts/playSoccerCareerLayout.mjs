// Run against a local Vite preview. Uses an isolated context for every width.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from './lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.CAREER_PORT || 45903);
const saves = JSON.parse(fs.readFileSync(new URL('./data/careerLeagueWorldSaves1100.json', import.meta.url), 'utf8')).saves;
const save = saves.find(s => s.kind === 'player').state;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.addInitScript(raw => {
      if (!localStorage.getItem('soccerCareerSave')) {
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('soccerCareerSave', raw);
      }
    }, JSON.stringify(save));
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const read = () => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
    const button = name => page.getByRole('button', { name, exact: true });
    await page.goto(origin + '/soccer-career', { waitUntil: 'domcontentloaded' });
    await button('Classic').waitFor();
    const before = await read();
    assert.equal(await button('Dashboard').getAttribute('aria-pressed'), 'true');
    await button('Classic').click();
    await button('Season tools').click();
    const tools = page.getByRole('heading', { name: 'Season tools' });
    assert(await tools.evaluate(el => el === document.activeElement));
    assert(await page.locator('[data-career-recorded-stats]').evaluate(el => el.getBoundingClientRect().top < document.activeElement.getBoundingClientRect().top));
    await button('Timeline').click();
    assert(await page.getByRole('region', { name: 'Career timeline' }).evaluate(el => el === document.activeElement));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Classic overflow at ' + width);
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await button('Classic').getAttribute('aria-pressed'), 'true');
    await button('Dashboard').click();
    assert.equal(await button('Season tools').count(), 0);
    assert.equal(await read(), before);
    assert.deepEqual(errors, []);
    console.log('PASS', width);
    await context.close();
  }
} finally { await browser.close(); }
