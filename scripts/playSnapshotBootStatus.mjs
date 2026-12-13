/** Probe the real snapshot boot with held stylesheet, failed entry and delayed entry. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const dist = process.env.BOOT_STATUS_DIST || 'dist';
const width = Number(process.env.WIDTH || 768);
const port = Number(process.env.BOOT_STATUS_PORT || 45386);
const origin = 'http://127.0.0.1:' + port;
const index = await readFile(dist + '/index.html', 'utf8');
const entry = index.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact build entry required.');
const routes = [
  ['/college-grid', 'College Football Grid mode'],
  ['/football-grid', 'NFL Grid mode'],
];
const fixtures = new Map();
for (const [path, mode] of routes) {
  const raw = await readFile(dist + path + '/index.html', 'utf8');
  const stylesheet = raw.match(/<link rel="stylesheet" crossorigin href="([^"]+)" media="print" data-dukb-app-style/)?.[1];
  assert(stylesheet && raw.includes(entry) && raw.includes('id="dukb-snapshot"'), path + ' requires the exact built snapshot');
  fixtures.set(path, { path, mode, raw, stylesheet });
}

const { chromium } = await import('./lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, String(port)], { stdio: 'ignore', windowsHide: true });
let browser;
let context;
try {
  let served;
  for (let tries = 0; tries < 50 && served !== index; tries++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== index) await delay(150);
  }
  assert.equal(served, index, 'Loopback must serve the exact built manifest.');
  for (const { path, raw } of fixtures.values()) assert.equal(await fetch(origin + path).then(response => response.text()), raw);
  console.log(`Snapshot status build ${entry}, ${width}px.`);

  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 1024 }, serviceWorkers: 'block', reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());

  const label = 'Loading DoUKnowBall';
  async function open(fixture, resource, pretendError, verify) {
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    let hits = 0;
    await page.route(origin + resource, async request => {
      hits++;
      if (pretendError) return request.abort('failed');
      await hold;
      return request.continue();
    });
    const errorMessages = [];
    page.on('pageerror', error => errorMessages.push(error.message));
    try {
      const view = {
        page, release, hits: () => hits,
        cover: page.locator('#dukb-boot'),
        snapshot: page.locator('#dukb-snapshot'),
        app: page.locator(`[aria-label="${fixture.mode}"]`),
      };
      await verify(view);
      assert.equal(hits, 1, 'The intended real built request must be intercepted once.');
      assert.deepEqual(errorMessages, []);
    } finally {
      release();
      await page.close();
    }
  }

  async function checkStatus(fixture, { page, cover, snapshot, app }) {
    await cover.waitFor();
    const text = cover.getByText(label, { exact: true });
    assert.equal(await text.isVisible(), true, fixture.path + ' needs visible pre-app loading text');
    assert.equal(await cover.getAttribute('role'), 'status');
    assert.equal(await cover.locator('img').getAttribute('alt'), '');
    assert.equal(await snapshot.isVisible(), false);
    assert.equal(await app.count(), 0);
    assert(await text.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2) === element;
    }));
    assert((await page.locator('body').innerText()).includes(label));
  }

  async function appOwnsPage({ page, cover, snapshot, app }) {
    await app.waitFor({ state: 'attached' });
    assert.equal(await cover.count(), 0);
    assert.equal(await snapshot.count(), 0);
    assert.equal(await page.getByText(label, { exact: true }).count(), 0);
  }

  async function plainCopy(fixture, { page, cover, snapshot, app }) {
    await snapshot.waitFor();
    assert.equal(await cover.count(), 0);
    assert.equal(await app.count(), 0);
    assert.equal(await page.getByText(label, { exact: true }).count(), 0);
    const links = await snapshot.evaluate((element, html) => {
      const expected = new DOMParser().parseFromString(html, 'text/html').getElementById('dukb-snapshot');
      return {
        exact: expected?.innerHTML === element.innerHTML,
        links: Array.from(element.querySelectorAll('a[href]'), link => link.getAttribute('href')),
      };
    }, fixture.raw);
    assert(links.exact && links.links.some(href => href.startsWith('/')), 'Error fallback must preserve the original snapshot and its links.');
    assert(await snapshot.locator('a[href^="/"]').first().isVisible());
  }

  for (const fixture of fixtures.values()) {
    await open(fixture, fixture.stylesheet, false, async view => {
      await view.page.goto(origin + fixture.path, { waitUntil: 'domcontentloaded' });
      const pending = view.page.locator('link[data-dukb-app-style][media="print"]');
      await pending.waitFor({ state: 'attached' });
      await checkStatus(fixture, view);
      if (fixture.path === '/football-grid') {
        // The existing app timeout must still mount React while the real stylesheet is held.
        await appOwnsPage(view);
        assert.equal(await pending.count(), 1);
        view.release();
      } else {
        assert.equal(view.hits(), 1);
        view.release();
        await appOwnsPage(view);
      }
      console.log(`${fixture.path}: visible status and clean app handover with CSS held.`);
    });
  }

  const college = fixtures.get('/college-grid');
  await open(college, entry, true, async view => {
    await view.page.goto(origin + college.path, { waitUntil: 'domcontentloaded' });
    await plainCopy(college, view);
    console.log('Blocked entry leaves the exact plain snapshot and links visible.');
  });
  await open(college, entry, false, async view => {
    await view.page.goto(origin + college.path, { waitUntil: 'commit' });
    await checkStatus(college, view);
    await plainCopy(college, view);
    assert(await view.page.evaluate(() => performance.now()) > 11000);
    assert.equal(view.hits(), 1);
    view.release();
    await appOwnsPage(view);
    console.log('Late entry recovers after the boot deadline without restoring the loading status.');
  });
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const closed = once(host, 'exit');
    host.kill();
    await closed;
  }
}
