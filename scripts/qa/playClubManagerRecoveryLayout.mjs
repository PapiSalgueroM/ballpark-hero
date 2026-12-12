/* Play the mobile Club Manager setup with a real recovery offer. The fixed-banner control must fail. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { answerConsent } from '../lib/answerConsent.mjs';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.CM_RECOVERY_LAYOUT_PORT || 4347);
const origin = `http://127.0.0.1:${port}`;
const control = process.env.CM_RECOVERY_LAYOUT_CONTROL;
assert(control === undefined || control === 'fixed-banner', 'Unknown Club Manager recovery layout control.');
const slotOneBackup = saveKey + '.broken-2026-12-01T10-00-00';
const slotTwoBackup = saveKey + '.broken-2026-12-02T10-00-00';
const saves = await build({
  stdin: { contents: "export { startCareer } from './src/lib/clubManager';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'iife', globalName: 'managerRecoveryFixture', platform: 'browser', write: false,
});

function recovery(page) {
  return page.getByRole('region', { name: 'Your kept aside save' });
}

function pointers(locator) {
  return locator.evaluate(target => {
    const { x, y, width, height } = target.getBoundingClientRect();
    const fractions = [.1, .3, .5, .7, .9];
    let reachable = 0;
    let intercepted = 0;
    for (const horizontal of fractions) {
      for (const vertical of fractions) {
        const point = document.elementFromPoint(x + width * horizontal, y + height * vertical);
        if (target.contains(point)) reachable++;
        else if (point?.closest('[data-dukb-set-aside]')) intercepted++;
      }
    }
    return { reachable, intercepted, center: [x + width / 2, y + height / 2] };
  });
}

async function checkDock(page, name, width) {
  const action = page.getByRole('button', { name, exact: true });
  const banner = recovery(page);
  await action.waitFor();
  await banner.waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert(await action.isEnabled(), `${width}px ${name} is enabled.`);
  const before = await pointers(action);
  if (control === 'fixed-banner') {
    assert.equal(before.reachable, 25, 'The unmodified action must be reachable before forcing the control.');
    const original = await banner.boundingBox();
    await banner.evaluate(card => {
      // Put the real offer back in its original viewport position, clear of any new dock ancestor.
      document.body.append(card);
      for (const [property, value] of Object.entries({
        position: 'fixed', inset: 'auto 16px 16px', 'z-index': '45', width: 'auto',
        'max-width': 'none', 'max-height': 'none', overflow: 'visible', margin: '0', transform: 'none', translate: 'none',
      })) card.style.setProperty(property, value, 'important');
    });
    const forced = await banner.boundingBox();
    assert.notDeepEqual(forced, original, 'The negative control must move the real offer.');
    assert(Math.abs(forced.y + forced.height - (page.viewportSize().height - 16)) < 1);
    const obscured = await pointers(action);
    assert.equal(obscured.intercepted, 25, 'The original fixed geometry must intercept the measured points.');
    console.log(`CONTROL FIRED: the fixed recovery offer intercepts ${obscured.intercepted} of 25 points on ${name}.`);
  }
  const { reachable, intercepted } = await pointers(action);
  assert.equal(reachable, 25, `${width}px ${name} has ${reachable}/25 touch points, ${intercepted} intercepted by recovery.`);
  // The in-flow recovery card can be farther down a long list, while the game action remains pinned.
  await banner.evaluate(card => card.scrollIntoView({ block: 'center', behavior: 'instant' }));
  for (const choice of ['Put that save back', 'Leave it aside']) {
    const target = banner.getByRole('button', { name: choice, exact: true });
    assert.equal((await pointers(target)).reachable, 25, `${width}px ${name} leaves ${choice} reachable.`);
  }
  const { center, reachable: together } = await pointers(action);
  assert.equal(together, 25, `${width}px ${name} stays reachable while both recovery buttons are in view.`);
  await page.touchscreen.tap(...center);
  await page.getByRole('heading', { name: 'Who is in the dugout?' }).waitFor();
  await banner.waitFor();
  console.log(`${width}px: ${name} and both recovery buttons each reachable at 25 points, native tap opened manager setup.`);
}

async function checkViewport(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await fixtureFlagImages(context);
    const fixtureUrl = origin + '/__cm_recovery_layout_fixture';
    await context.route(fixtureUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>Career fixture</title>' }));
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(fixtureUrl);
    await page.addScriptTag({ content: saves.outputFiles[0].text });
    const original = await page.evaluate(({ saveKey, slotOneBackup, slotTwoBackup }) => {
      localStorage.setItem('cookie-consent', 'essential');
      const { startCareer } = managerRecoveryFixture;
      const active = JSON.stringify(startCareer('Everton'));
      const first = JSON.stringify(startCareer('Brentford'));
      const second = JSON.stringify(startCareer('Brighton'));
      localStorage.setItem(saveKey, active);
      localStorage.setItem(slotOneBackup, first);
      localStorage.setItem(slotTwoBackup, second);
      localStorage.setItem('dukb-set-aside-slot', JSON.stringify({ [slotOneBackup]: 1, [slotTwoBackup]: 2 }));
      return [first, second];
    }, { saveKey, slotOneBackup, slotTwoBackup });

    await page.goto(origin + '/club-manager?resume=active');
    await answerConsent(page);
    const help = page.getByRole('button', { name: /let.s play|close the help/i }).first();
    if (await help.isVisible()) await help.tap();
    const quick = page.locator('[data-cm-way="quick"]');
    await quick.waitFor();
    await recovery(page).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const home = await pointers(quick);
    assert.equal(home.reachable, 25, `${width}px Quick Sim is reachable on Home without scrolling or dismissing recovery.`);
    console.log(`${width}px: Quick Sim is reachable at 25 points on the initial Home view.`);
    await page.getByTestId('cm-show-slots').tap();
    await page.getByTestId('cm-slot-2').getByRole('button', { name: 'New manager' }).tap();
    await page.waitForFunction(key => localStorage.getItem(key) === null
      && JSON.parse(localStorage.getItem('dukb-cm-slots')).active === 2, saveKey);
    const parked = await page.evaluate(() => localStorage.getItem('dukb-cm-slot-1'));
    assert.equal(JSON.parse(parked).clubName, 'Everton');

    await page.getByRole('button', { name: /2026-27/ }).first().tap();
    await page.getByRole('button', { name: /^England/ }).tap();
    await page.getByRole('button', { name: /^Premier League/ }).tap();
    await page.locator('[data-cm-club-grid]').getByRole('button', { name: /Everton/ }).tap();
    await checkDock(page, 'Take the job', width);
    await page.getByRole('button', { name: 'Everton', exact: true }).tap();
    await page.getByRole('button', { name: /Create your own club/ }).tap();
    const name = page.getByLabel('Club name', { exact: true });
    await name.fill('Oakford Town');
    await name.press('Tab');
    await checkDock(page, 'Found the club', width);
    assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)),
      [slotOneBackup, slotTwoBackup, 'dukb-cm-slot-1', saveKey]), [...original, parked, null]);
    assert.deepEqual(errors, []);
    console.log(`${width}px: both kept-aside saves and the parked Everton career remain byte-identical.`);
  } finally {
    await context.close();
  }
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
  });
  browser = await chromium.launch({ headless: true });
  await checkViewport(browser, 320, 720);
  await checkViewport(browser, 390, 844);
} finally {
  await browser?.close();
  server.kill();
}
