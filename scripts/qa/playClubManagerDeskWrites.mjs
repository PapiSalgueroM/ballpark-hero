import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = 45289;
const site = `http://127.0.0.1:${port}`;
const holderUrl = site + '/__club_desk_write_holder';
const { outputFiles } = await build({stdin: {resolveDir: process.cwd(), loader: 'ts', contents: `
  import { startCareer } from './src/lib/clubManager';
  import { facilitiesOf } from './src/lib/clubManagerFacilities';
  import { SAVE_KEY } from './src/lib/clubManagerSaveKeys';
  import { CLUB_MANAGER_SAVE_LOCK } from './src/lib/careerSaveLock';
  const career = { ...startCareer('Brentford'), budget: 400 };
  const prospect = { id: 'desk-save-prospect', name: 'Fixture Academy Prospect', position: 'CM',
    age: 17, rating: 58, potential: 78, lowGuess: 70, highGuess: 82, source: 'Academy', flag: '', fee: 0.5, season: 1 };
  career.academy = { recruitment: 5, coaching: 5, facilities: 5, scouts: [], candidates: [],
    prospects: [prospect], lastIntakeSeason: career.season };
  export const data = {
    bytes: JSON.stringify(career), prospect: prospect.id, name: prospect.name, level: facilitiesOf(career).trainingGround,
    key: SAVE_KEY, lock: CLUB_MANAGER_SAVE_LOCK,
  };
`}, bundle: true, write: false, format: 'esm', platform: 'node'});
const { data } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {stdio: 'inherit', windowsHide: true});
const read = page => page.evaluate(key => localStorage.getItem(key), data.key);
let browser;

async function open(page, panel) {
  await page.goto(site + '/club-manager', {waitUntil: 'domcontentloaded'});
  await page.getByTestId('cm-slot-1').getByRole('button', {name: 'Resume Career', exact: true}).click();
  await page.getByRole('button').filter({has: page.getByText(panel, {exact: true})}).click();
  if (panel === 'Facilities') await page.locator('[data-facility="trainingGround"]').waitFor();
  else await page.locator('[data-desk-cue-live="cm-academy-cue"]').waitFor({state: 'attached'});
}

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built app did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const panel of ['Facilities', 'Academy']) {
    const context = await browser.newContext({viewport: {width, height: 800}, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: {cookies: [], origins: [{origin: site, localStorage: [
        {name: data.key, value: data.bytes}, {name: 'cookie-consent', value: 'essential'},
      ]}]}});
    const facility = panel === 'Facilities';
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.route(holderUrl, request => request.fulfill({contentType:'text/html', body:'<title>Desk lock holder</title>'}));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(key => {
        window.deskWriteProof = {refuse: false, refused: 0, writes: 0};
        const native = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key && window.deskWriteProof.refuse) {
            window.deskWriteProof.refused++;
            throw new DOMException('Desk quota proof', 'QuotaExceededError');
          }
          const result = native.call(this, name, value);
          if (this === localStorage && name === key) window.deskWriteProof.writes++;
          return result;
        };
      }, data.key);
      const page = await context.newPage();
      const holder = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await holder.goto(holderUrl);
      await open(page, panel);
      const ground = page.locator('[data-facility="trainingGround"]');
      const button = facility ? ground.getByRole('button', {name: /Upgrade/}) : page.getByRole('button', {name: 'Sign him: ' + data.name});
      const cue = page.locator(facility ? '[data-desk-cue-live="cm-facilities-cue"]' : '[data-desk-cue-live="cm-academy-cue"]');
      const before = await read(holder);
      const beforeWrites = await page.evaluate(() => window.deskWriteProof.writes);

      await holder.evaluate(name => {
        void navigator.locks.request(name, () => new Promise(resolve => { window.releaseDeskTest = resolve; }));
      }, data.lock);
      await holder.waitForFunction(() => typeof window.releaseDeskTest === 'function');
      await page.evaluate(() => { window.deskWriteProof.refuse = true; });
      await button.click();
      await page.waitForFunction(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), data.lock);
      assert.equal(await read(holder), before);
      if (facility) assert.equal(await ground.getAttribute('data-facility-level'), String(data.level), 'A facilities level was displayed before the write');
      else assert.ok(await button.isVisible(), 'The academy prospect disappeared before the write occurred');
      assert.equal((await cue.textContent()).trim(), '');

      await holder.evaluate(() => window.releaseDeskTest());
      await page.waitForFunction(async name => {
        const locks = await navigator.locks.query();
        return window.deskWriteProof.refused > 0 && ![...locks.pending, ...locks.held].some(lock => lock.name === name);
      }, data.lock);
      assert.equal(await read(holder), before);
      if (facility) assert.equal(await ground.getAttribute('data-facility-level'), String(data.level));
      else assert.ok(await button.isVisible());
      assert.equal((await cue.textContent()).trim(), '');

      await page.evaluate(() => { window.deskWriteProof.refuse = false; });
      await button.click();
      await page.waitForFunction(({key, before}) => localStorage.getItem(key) !== before, {key:data.key, before});
      const accepted = await read(holder);
      assert.equal(await page.evaluate(() => window.deskWriteProof.writes), beforeWrites + 1);
      const state = JSON.parse(accepted);
      if (facility) {
        assert.equal(state.facilities.trainingGround, data.level + 1);
        await page.waitForFunction(() => !!document.querySelector('[data-desk-cue-live="cm-facilities-cue"]').textContent.trim());
      } else {
        assert.ok(state.squad.some(player => player.name === data.name && player.academyGrad));
        assert.ok(!state.academy.prospects.some(person => person.id === data.prospect));
        await page.waitForFunction(() => !!document.querySelector('[data-desk-cue-live="cm-academy-cue"]').textContent.trim());
      }
      await open(page, panel);
      assert.ok((await read(holder)) === accepted, 'Reload changed the accepted ' + panel.toLowerCase() + ' save');
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({width, panel, held: true, quotaRefused: true, reloadExact: true}));
    } finally {
      await context.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
