/* Read world IDs from actual careers created and reopened in the built app. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CM_WORLD_ID_PORT || 4360);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const hub = page => page.locator('[data-cm-hub]');
const slot = (page, number) => page.getByTestId(`cm-slot-${number}`);
const parked = number => `dukb-cm-slot-${number}`;
const idForm = /^[0-9a-f]{32}$/;

async function league(page, year) {
  await button(page, new RegExp(year)).first().click();
  await button(page, /^England/).click();
  await button(page, /^Premier League/).click();
  await page.locator('[data-cm-club-grid]').waitFor();
}

async function finishOpening(page, club) {
  await button(page, /Skip: just manage/i).click();
  const generated = button(page, /Start on generated fixtures/i);
  await hub(page).or(generated).first().waitFor();
  if (await generated.isVisible()) await generated.click();
  await hub(page).waitFor();
  await page.waitForFunction(({ key, club }) => JSON.parse(localStorage.getItem(key))?.clubName === club, { key: saveKey, club });
  const raw = await managerRaw(page);
  const data = decodeManager(raw);
  assert.match(data.worldId, idForm, `New ${club} needs a stored world ID.`);
  assert.ok(Number.isSafeInteger(data.worldSeed));
  return { raw, data };
}

async function ordinary(page, year) {
  await league(page, year);
  await button(page.locator('[data-cm-club-grid]'), /Everton/).click();
  await button(page, 'Take the job').click();
  return finishOpening(page, 'Everton');
}

async function newSlot(page, number) {
  await page.getByTestId('cm-show-slots').click();
  await button(slot(page, number), 'New manager').click();
}

async function resume(page, number) {
  await button(slot(page, number), 'Resume Career').click();
  await hub(page).waitFor();
}

async function runContext(browser, width, action, initial = []) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, ...initial,
    ] }] } });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
    const value = await action(page);
    assert.deepEqual(errors, []);
    return value;
  } finally { await context.close(); }
}

function sameWorld(raw, expected) {
  const actual = decodeManager(raw);
  assert.equal(actual.worldId, expected.worldId, 'The saved world ID changed.');
  assert.equal(actual.worldSeed, expected.worldSeed, 'The simulation seed changed.');
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    const legacy = await runContext(browser, width, async page => {
      const first = await ordinary(page, '2026-27');
      await newSlot(page, 2);
      const second = await ordinary(page, '2026-27');
      assert.notEqual(second.data.worldId, first.data.worldId, 'Two appointments at Everton need separate worlds.');
      sameWorld(await managerRaw(page, parked(1)), first.data);
      await newSlot(page, 3);
      const historical = await ordinary(page, '2010-11');
      assert.equal(historical.data.eraId, 'era2010');
      assert.equal(new Set([first.data.worldId, second.data.worldId, historical.data.worldId]).size, 3);
      sameWorld(await managerRaw(page, parked(2)), second.data);

      if (process.env.CM_WORLD_ID_CONTROL === 'replace-parked') {
        const altered = await page.evaluate(key => {
          const actual = JSON.parse(localStorage.getItem(key));
          const old = actual.worldId;
          actual.worldId = 'f'.repeat(32) === old ? 'e'.repeat(32) : 'f'.repeat(32);
          localStorage.setItem(key, JSON.stringify(actual));
          return JSON.parse(localStorage.getItem(key)).worldId !== old;
        }, parked(1));
        assert.ok(altered, 'The control must replace the first world ID.');
        console.log('CONTROL INSERTED: replaced the first parked world ID.');
      }

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page, 1);
      const reopenedFirst = await managerRaw(page);
      sameWorld(reopenedFirst, first.data);
      await page.getByTestId('cm-show-slots').click();
      await resume(page, 3);
      sameWorld(await managerRaw(page), historical.data);
      sameWorld(await managerRaw(page, parked(2)), second.data);
      console.log(`${width}px: two Everton careers and a 2010-11 career had separate world IDs, with each seed and ID preserved across slots and reload.`);

      // The first cold open fills existing optional fields. Keep that established save as the legacy fixture.
      const older = JSON.parse(reopenedFirst);
      assert.ok(delete older.worldId && first.data.worldId, 'The legacy fixture must remove an existing ID.');
      return JSON.stringify(older);
    });

    await runContext(browser, width, async page => {
      await resume(page, 1);
      assert.equal(await managerRaw(page), legacy, 'Opening an older career must keep its bytes.');
      await newSlot(page, 2);
      await league(page, '2026-27');
      await button(page, /Create your own club/i).click();
      await page.getByLabel('Club name', { exact: true }).fill('Oakford Town');
      await button(page, 'Found the club').click();
      const custom = await finishOpening(page, 'Oakford Town');
      assert.equal(custom.data.customClub?.name, 'Oakford Town');
      assert.equal(decodeManager(await managerRaw(page, parked(1))).worldId, undefined);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page, 2);
      const reopenedCustom = await managerRaw(page);
      sameWorld(reopenedCustom, custom.data);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page, 2);
      assert.equal(await managerRaw(page), reopenedCustom, 'The established created club save must reopen exactly.');
      console.log(`${width}px: a founded club received a world ID and reopened exactly. An older career remained without one.`);
    }, [{ name: saveKey, value: legacy }]);
  }
} finally {
  await browser?.close();
  server?.kill();
}
