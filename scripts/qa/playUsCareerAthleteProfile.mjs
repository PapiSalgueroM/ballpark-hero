/** Verify the built Classic My Player cards against their four genuine earlier saves. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const { sports: saved } = JSON.parse(await readFile('scripts/data/usBoardFixture.json', 'utf8'));
const cases = [
  { sport: 'NFL', slug: 'nfl', position: 'WR', id: 'burner', style: 'Burner', sibling: ['surgeon', 'Field Surgeon'] },
  { sport: 'NBA', slug: 'nba', position: 'SG', id: 'bucket', style: 'Bucket Getter', sibling: ['paintbeast', 'Paint Beast'] },
  { sport: 'MLB', slug: 'mlb', position: 'CF', id: 'fivetool', style: 'Five-Tool Freak', sibling: ['crafty', 'Crafty Lefty'] },
  { sport: 'NHL', slug: 'nhl', position: 'D', id: 'offensive', style: 'Offensive Defenseman', sibling: ['calm', 'The Statue'] },
].map(({ sport, slug, position, id, style, sibling }) => {
  const original = saved[slug].saves.mid;
  const { c } = JSON.parse(original);
  assert.equal(c.worldId, undefined);
  assert.deepEqual([c.pos, c.archetype.id, c.archetype.label], [position, id, style]);
  assert.notEqual(sibling[0], id);
  const wrong = JSON.parse(original);
  [wrong.c.archetype.id, wrong.c.archetype.label] = sibling;
  const absent = JSON.parse(original);
  delete absent.c.archetype.id;
  return {
    sport, path: `/${slug}-my-career`, key: `${slug}-my-career-save-v1`,
    player: `${c.name} · ${c.pos} · age ${c.age}`, overall: String(c.ovr),
    saves: [[original, [`Playing style · ${style}`]], [JSON.stringify(wrong), []], [JSON.stringify(absent), []]],
  };
});
if (process.argv.includes('--fixture-only')) {
  console.log('Four genuine earlier athlete saves and eight independent style controls.');
  process.exit(0);
}

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.US_CAREER_PROFILE_PORT || 45377);
const origin = 'http://127.0.0.1:' + port;
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact built entry required.');
const { chromium } = await import('../lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'ignore', windowsHide: true });
const witness = 'us-career-profile-sibling';
const witnessBytes = 'unrelated save bytes';
let browser;
let context;
try {
  let served;
  for (let retry = 0; retry < 50 && served !== html; retry++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Loopback must serve the exact built manifest.');
  console.log(`Classic My Player build ${entry}, ${width}px.`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: witness, value: witnessBytes },
    ] }] },
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ witness, keys }) => {
    const tracked = new Set([witness, ...keys]);
    const put = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    window.profileSaveWrites = [];
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && tracked.has(key)) window.profileSaveWrites.push(['write', key]);
      return put.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (this === localStorage && tracked.has(key)) window.profileSaveWrites.push(['remove', key]);
      return remove.call(this, key);
    };
  }, { witness, keys: cases.map(fixture => fixture.key) });

  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const intro = page.getByRole('button', { name: "Let's Play!", exact: true });
  const tile = page.getByRole('button', { name: /My Player/ });
  for (const fixture of cases) {
    for (const [raw, style] of fixture.saves) {
      await page.goto(origin + '/robots.txt', { waitUntil: 'domcontentloaded' });
      await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [fixture.key, raw]);
      await page.goto(origin + fixture.path, { waitUntil: 'domcontentloaded' });
      await intro.or(tile).first().waitFor();
      if (await intro.isVisible()) await intro.click();
      await tile.click();

      const identity = page.getByText(fixture.player, { exact: true });
      await identity.waitFor();
      const card = identity.locator('..');
      await card.getByText(fixture.overall, { exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(({ key, witness }) => ({
        raw: localStorage.getItem(key), witness: localStorage.getItem(witness), writes: window.profileSaveWrites,
      }), { key: fixture.key, witness }), { raw, witness: witnessBytes, writes: [] });
      assert.deepEqual(await card.getByText(/^Playing style/).allTextContents(), style, style.length
        ? `${fixture.sport} My Player must show the saved playing style.`
        : `${fixture.sport} My Player must omit a mismatched or missing style.`);
    }
    console.log(`${fixture.sport}: earlier style, sibling-position control, unset style and exact read bytes.`);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px on all four Classic My Player routes.`);
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
