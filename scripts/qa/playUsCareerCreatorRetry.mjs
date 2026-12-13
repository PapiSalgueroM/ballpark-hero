/** Check native creator retries on exact built NFL and NBA entry routes. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const dist = process.env.CREATOR_DRAFT_DIST || 'dist';
const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.CREATOR_DRAFT_PORT || 45407);
const origin = 'http://127.0.0.1:' + port;
const home = await readFile(dist + '/index.html', 'utf8');
const entry = home.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact built entry required.');
const nflOnly = process.argv.includes('--nfl-only');
const routes = nflOnly ? ['nfl'] : ['nfl', 'nba'];
const snapshots = new Map();
for (const sport of routes) {
  const html = await readFile(`${dist}/${sport}-my-career/index.html`, 'utf8');
  assert(html.includes(entry), sport + ' snapshot needs the exact built entry.');
  snapshots.set(sport, html);
}
const { chromium } = await import('../lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, String(port)], { stdio: 'ignore', windowsHide: true });
const siblingKey = 'dukb-mlb-career-creator-v1';
const siblingBytes = 'unrelated creator bytes';
let browser;
try {
  let served;
  for (let retry = 0; retry < 50 && served !== home; retry++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== home) await delay(150);
  }
  assert.equal(served, home, 'Loopback must serve the exact built manifest.');
  for (const [sport, html] of snapshots) {
    assert.equal(await fetch(`${origin}/${sport}-my-career`).then(response => response.text()), html);
  }
  console.log(`My Career creator build ${entry}, ${width}px`);
  browser = await chromium.launch({ headless: true });
  for (const sport of routes) {
    const key = `dukb-${sport}-career-creator-v1`;
    const careerKey = `${sport}-my-career-save-v1`;
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: siblingKey, value: siblingBytes },
      ] }] },
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(key => {
        const nativeWrite = Storage.prototype.setItem;
        window.creatorProbe = { mode: 'accept', attempts: [], accepted: [] };
        Storage.prototype.setItem = function (name, bytes) {
          if (this !== localStorage || name !== key) return nativeWrite.call(this, name, bytes);
          const probe = window.creatorProbe;
          probe.attempts.push([probe.mode, bytes]);
          if (probe.mode === 'quota') throw new DOMException('Fixture creator quota', 'QuotaExceededError');
          if (probe.mode === 'ignore') return;
          nativeWrite.call(this, name, bytes);
          probe.accepted.push(bytes);
        };
      }, key);
      const errors = [];
      const player = page => page.getByRole('textbox', { name: 'Your player name' });
      const button = (page, name) => page.getByRole('button', { name });
      async function open(page) {
        page.setDefaultTimeout(15000);
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(`${origin}/${sport}-my-career`, { waitUntil: 'domcontentloaded' });
        const welcome = button(page, "Let's Play!");
        await player(page).or(welcome).first().waitFor();
        if (await welcome.isVisible()) await welcome.click();
        await player(page).waitFor();
      }
      const page = await context.newPage();
      await open(page);
      const raw = item => page.evaluate(item => localStorage.getItem(item), item);
      const setMode = mode => page.evaluate(mode => { window.creatorProbe.mode = mode; }, mode);

      await button(page, sport === 'nfl' ? /^WR$/ : /^C$/).click();
      await button(page, sport === 'nfl' ? /Alpha X/ : /Defensive Anchor/).click();
      const savedName = sport === 'nfl' ? 'Fixture Receiver' : 'Fixture Center';
      await player(page).fill(savedName);
      const initial = await raw(key);
      assert.equal(JSON.parse(initial).nameInput, savedName);
      assert.equal(JSON.parse(initial).archetypeId, sport === 'nfl' ? 'alpha' : 'anchor');
      assert.equal(await raw(careerKey), null);
      await page.evaluate(() => {
        window.creatorProbe.attempts = [];
        window.creatorProbe.accepted = [];
      });

      await setMode('quota');
      const localName = sport === 'nfl' ? 'Held Draft Change' : 'Latest Center Setup';
      await player(page).fill(localName);
      const localBytes = JSON.stringify({ ...JSON.parse(initial), nameInput: localName });
      assert.equal(await raw(key), initial);
      assert.deepEqual(await page.evaluate(() => window.creatorProbe.attempts), [['quota', localBytes]]);

      if (sport === 'nfl') {
        await page.locator('[data-dukb-storage-notice="full"]').waitFor();
        const peer = await context.newPage();
        const newerName = 'Newer Accepted Setup';
        let newer;
        try {
          await open(peer);
          assert.equal(await player(peer).inputValue(), savedName);
          await player(peer).fill(newerName);
          newer = await peer.evaluate(key => localStorage.getItem(key), key);
          assert.equal(newer, JSON.stringify({ ...JSON.parse(initial), nameInput: newerName }));
        } finally {
          await peer.close();
        }
        await setMode('accept');
        await player(page).click();
        await page.waitForTimeout(500);
        assert.equal(await raw(key), newer, 'NFL storage recovery must keep the newer accepted setup.');
        await button(page, 'Retry setup save').click();
        await page.getByRole('alert').filter({ hasText: 'The saved setup or career changed.' }).waitFor();
        assert.equal(await player(page).inputValue(), localName);
        assert.equal(await raw(key), newer);
        assert.deepEqual(await page.evaluate(() => window.creatorProbe.accepted), []);
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(await player(page).inputValue(), newerName);
        assert.equal(await raw(key), newer);
        console.log('NFL: a genuinely saved sibling-tab setup survived automatic recovery, retry and reopening.');
      } else {
        const retry = button(page, 'Retry setup save');
        await setMode('ignore');
        await retry.click();
        assert.equal(await raw(key), initial);
        await page.getByRole('alert').filter({ hasText: 'Your setup could not be saved.' }).waitFor();
        await setMode('accept');
        await retry.click();
        assert.equal(await raw(key), localBytes);
        assert.deepEqual(await page.evaluate(() => window.creatorProbe.attempts), [
          ['quota', localBytes], ['ignore', localBytes], ['accept', localBytes],
        ]);
        assert.deepEqual(await page.evaluate(() => window.creatorProbe.accepted), [localBytes]);
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(await player(page).inputValue(), localName);
        assert.equal(await raw(key), localBytes);
        console.log('NBA: quota and silent write refusal kept the prior bytes; explicit Retry committed the exact draft.');
      }
      assert.equal(await raw(careerKey), null);
      assert.equal(await raw(siblingKey), siblingBytes);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log(`PASS My Career creator ${width}px.`);
} finally {
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const closed = once(host, 'exit');
    host.kill();
    await closed;
  }
}
