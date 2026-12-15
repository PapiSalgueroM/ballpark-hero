import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = new URL(process.env.BASE ?? 'http://127.0.0.1:45521');
assert(origin.protocol === 'http:' && origin.hostname === '127.0.0.1');
const key = 'dukb-game-picks-v1';
const siblingKey = 'nba-connections-notes-v1:daily';
const older = '["/nhl-connections"]';
const newer = '["/nba-connections"]';
const accepted = '["/nba-connections","/footle","/nba-grid"]';
const notice = 'Picks last for this visit. This browser could not save them.';
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });

try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin: origin.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' },
        { name: key, value: older },
        { name: siblingKey, value: 'held daily notes' },
      ] }] },
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const first = await context.newPage();
      const peer = await context.newPage();
      const read = page => page.evaluate(key => localStorage.getItem(key), key);
      const search = (page, title) => page.goto(new URL('/search?q=' + encodeURIComponent(title), origin).href);
      const button = (page, name) => page.getByRole('button', { name, exact: true });

      await search(first, 'Footle');
      await button(first, 'Pin Footle').waitFor();
      await first.evaluate(key => {
        const original = Storage.prototype.setItem;
        window.pickSaveProbe = { blocked: true, peerEvents: [] };
        Storage.prototype.setItem = function(name, value) {
          if (this === localStorage && name === key && window.pickSaveProbe.blocked) throw new DOMException('Pick quota', 'QuotaExceededError');
          return original.call(this, name, value);
        };
        window.addEventListener('storage', event => {
          if (event.key === key) window.pickSaveProbe.peerEvents.push(event.newValue);
        });
      }, key);
      await button(first, 'Pin Footle').click();
      await first.getByText(notice, { exact: true }).first().waitFor();
      assert.equal(await read(first), older);

      await search(peer, 'NHL Connections');
      await button(peer, 'Unpin NHL Connections').click();
      assert.equal(await read(peer), '[]');
      await search(peer, 'NBA Connections');
      await button(peer, 'Pin NBA Connections').click();
      assert.equal(await read(peer), newer);
      await first.waitForFunction(bytes => window.pickSaveProbe.peerEvents.includes(bytes), newer);
      await first.evaluate(() => { window.pickSaveProbe.blocked = false; });
      await first.getByRole('textbox', { name: 'Search games' }).fill('NBA Franchise Grid');
      await button(first, 'Pin NBA Franchise Grid').click();
      assert.equal(await read(first), accepted, 'Retry must keep the peer addition and removal with the held local pin.');
      await first.waitForFunction(() => new URL(location.href).searchParams.get('q') === 'NBA Franchise Grid');
      await first.reload();
      await button(first, 'Unpin NBA Franchise Grid').waitFor();
      assert.equal(await read(first), accepted);
      assert.equal(await first.evaluate(key => localStorage.getItem(key), siblingKey), 'held daily notes');
      console.log(`${width}px game picks kept the held pin and both newer tab changes after reload.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
