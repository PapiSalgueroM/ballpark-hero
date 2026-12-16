import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const id = 'cl-2015-final-barca';
const key = 'missing-xi-full-v1-' + id;
const port = Number(process.env.MISSING_XI_RECALL_PORT || 45450);
const root = 'http://127.0.0.1:' + port;
const fixture = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { LINEUPS } from './src/lib/missingXi';
    import { newRecallSheet } from './src/lib/missingXiRecall';
    export const original = newRecallSheet(LINEUPS.find(row => row.id === '${id}')!);
  ` },
  tsconfig: 'tsconfig.app.json', bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env': '{}' },
});
const { original } = await import('data:text/javascript;base64,' + Buffer.from(fixture.outputFiles[0].text).toString('base64'));
const players = ['Marc-Andre ter Stegen', 'Lionel Messi', 'Neymar'];
const slots = players.map(name => original.starters.findIndex(row => row.name === name));
assert(slots.every(index => index >= 0));
original.starters[slots[0]].aliases = [];
const initial = JSON.stringify(original);

const html = await readFile('dist/index.html', 'utf8');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { windowsHide: true, stdio: 'ignore' });
let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(root + '/').then(r => r.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Use the exact build.');
  console.log('entry ' + served.match(/\/assets\/index-[\w-]+\.js/)?.[0]);
  browser = await chromium.launch();
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: root, localStorage: [{ name: key, value: initial }, { name: 'cookie-consent', value: 'essential' }] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === root ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const first = await context.newPage();
      const second = await context.newPage();
      const errors = [];
      for (const page of [first, second]) {
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(root + '/missing-xi');
        if (page === first) await page.getByRole('button', { name: "Let's Play!", exact: true }).click();
        await page.getByRole('button', { name: 'Full XI', exact: true }).click();
        await page.getByLabel('Match and team').selectOption(id);
        await page.getByRole('button', { name: 'Open team sheet', exact: true }).click();
        await page.getByRole('region', { name: 'Full XI team sheet' }).getByText('0/11 named').waitFor();
      }
      const raw = () => second.evaluate(key => localStorage.getItem(key), key);
      const input = page => page.getByLabel('Name a starter', { exact: true });
      const guess = async (page, text) => { await input(page).fill(text); await input(page).press('Enter'); };
      const lock = count => second.waitForFunction(({ key, count }) => navigator.locks.query().then(state =>
        state.pending.filter(row => row.name === key).length === count), { key, count });
      await second.evaluate(key => {
        navigator.locks.request(key, () => new Promise(resolve => { window.releaseXi = resolve; }));
      }, key);
      await second.waitForFunction(() => typeof window.releaseXi === 'function');
      await guess(first, 'ter Stegen');
      assert.equal(await raw(), initial, 'A held browser lock must prevent an early Full XI save.');
      await lock(1);
      await guess(second, 'Lionel Messi');
      await lock(2);
      assert.equal(await raw(), initial);
      await second.evaluate(() => window.releaseXi());
      await second.getByText('Another tab updated this sheet. Try your move again.', { exact: true }).waitFor();
      const firstAccepted = JSON.stringify({ ...original, found: [slots[0]] });
      assert.equal(await input(second).inputValue(), 'Lionel Messi');
      assert.equal(await raw(), firstAccepted);
      await input(second).press('Enter');
      await second.getByText('2/11 named', { exact: true }).waitFor();
      const secondAccepted = JSON.stringify({ ...original, found: slots.slice(0, 2) });
      assert.equal(await raw(), secondAccepted);

      await second.evaluate(key => {
        const put = Storage.prototype.setItem;
        window.blockXi = true;
        Storage.prototype.setItem = function(storageKey, value) {
          if (this === localStorage && storageKey === key && window.blockXi) throw new DOMException('Full XI quota control', 'QuotaExceededError');
          return put.call(this, storageKey, value);
        };
      }, key);
      await guess(second, 'Neymar');
      await second.getByText('This move could not be saved. Try again.', { exact: true }).waitFor();
      assert.equal(await input(second).inputValue(), 'Neymar');
      assert.equal(await raw(), secondAccepted);
      await second.evaluate(() => { window.blockXi = false; });
      await input(second).press('Enter');
      await second.getByText('3/11 named', { exact: true }).waitFor();
      const final = JSON.stringify({ ...original, found: slots });
      assert.equal(await raw(), final);
      await second.reload();
      await second.getByText('3/11 named', { exact: true }).waitFor();
      assert.equal(await raw(), final);
      assert.deepEqual(errors, []);
      console.log(width + 'px: held lock, exact stale retry, rejected quota write and all three accepted starters after reload.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host.kill();
}
