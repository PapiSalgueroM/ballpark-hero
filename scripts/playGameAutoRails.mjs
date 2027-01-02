/* Production-build replay. Intercept the publisher loader; never request a live ad. */
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { adVisitOrigin, guardedAdBrowser, openAdChoices, replaySiteRequest } from './lib/playwrightAdReplay.mjs';
import { approachHubAd, footerClearance, waitForRailContent } from './lib/hubEndAdCheck.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1');
const vendor = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
const publisherTag = vendor + '?client=ca-pub-2929318086316376';
const result = await build({
  stdin: { resolveDir: process.cwd(), contents: "export { DESKTOP_RAIL_MEDIA } from './src/components/ads/publicAdEligibility'; export { ALL_GAMES } from './src/data/gameRegistry'; export { HUB_NAV } from './src/lib/sportHubNav'; export { EDITORIAL_RAIL_ROUTES } from './src/components/ads/editorialRailRoutes';" },
  bundle: true, format: 'esm', platform: 'node', write: false,
});
const { ALL_GAMES, HUB_NAV, EDITORIAL_RAIL_ROUTES, DESKTOP_RAIL_MEDIA } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
const paths = [...new Set(['/', ...ALL_GAMES.map(game => game.path), ...HUB_NAV.map(hub => hub.route), ...EDITORIAL_RAIL_ROUTES])];
assert(paths.length > 100);
const guard = await guardedAdBrowser();
const { browser } = guard;

async function check(path, { width = 1280, advertising = true, expected = 1, gpc = false, accept = false, footerSlot = false, hasTouch = false, desktop } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch, serviceWorkers: 'block' });
  try {
    await context.addInitScript(({ advertising, gpc }) => {
      if (gpc) Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
      if (advertising !== null) {
        const now = Date.now();
        localStorage.setItem('cookie-consent-v2', JSON.stringify({
          version: 2, advertising, analytics: false, updatedAt: now, ...(advertising ? { advertisingConfirmedAt: now } : {}),
        }));
      }
    }, { advertising, gpc });

    const intercepted = [];
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin + url.pathname === vendor) {
        intercepted.push(url.href);
        return route.fulfill({ contentType: 'text/javascript', body: 'window.__loadedGameAdFixture = true;' });
      }
      return replaySiteRequest(route, base);
    });
    const page = await context.newPage();
    await page.goto(new URL(path, adVisitOrigin).href, { waitUntil: 'load' });
    await page.locator('footer').waitFor();
    if (accept) {
      const choices = await openAdChoices(page);
      assert.deepEqual(intercepted, [], 'An ad request preceded consent');
      await choices.getByRole('button', { name: 'Accept all', exact: true }).click();
    }
    if (expected) {
      // Several games open the rules on a first visit. A blocking dialog
      // can defer even the publisher until the game is visible.
      await page.locator('[data-game-help-pending]').first().waitFor({ state: 'detached' });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const dialog = page.getByRole('dialog').first();
      if (await dialog.isVisible()) {
        assert.equal(await page.locator('[data-dukb-manual-ad] ins.adsbygoogle').count(), 0, path + ': ad behind rules');
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await page.locator('[data-ad-blocking-backdrop]').first().waitFor({ state: 'hidden' });
      }
      await page.waitForFunction(() => window.__loadedGameAdFixture, null, { timeout: 6000 })
        .catch(error => { throw new Error(path + ': publisher tag did not start', { cause: error }); });
      assert.equal(await page.evaluate(() => window.adsbygoogle?.requestNonPersonalizedAds), 1, path);
      assert.deepEqual(intercepted, [publisherTag], path + ': exact publisher URL once');
      const attributes = await page.locator('script[src*="adsbygoogle.js"]').evaluate(el => ({ async: el.async, crossOrigin: el.crossOrigin }));
      assert.deepEqual(attributes, { async: true, crossOrigin: 'anonymous' }, path + ': standard publisher tag settings');
      await waitForRailContent(page);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await approachHubAd(page, false, true);
      const inventory = await page.waitForFunction(() => {
        const slots = document.querySelectorAll('[data-dukb-manual-ad] ins.adsbygoogle').length;
        return slots > 0 && slots === window.adsbygoogle?.length && {
          slots, footer: document.querySelectorAll('[data-public-footer-ad] ins.adsbygoogle').length,
          sides: document.querySelectorAll('[data-ad-rail] ins.adsbygoogle').length,
        };
      }, null, { timeout: 6000 }).catch(async error => {
        const state = await page.evaluate(() => [window.adsbygoogle?.length, document.querySelectorAll('[data-dukb-manual-ad] ins.adsbygoogle').length]);
        throw new Error(path + ': slot requests and actual placements disagree: ' + state, { cause: error });
      });
      const { slots, footer, sides } = await inventory.jsonValue();
      const eligible = await page.evaluate(query => matchMedia(query).matches, DESKTOP_RAIL_MEDIA);
      if (desktop !== undefined) assert.equal(eligible, desktop, path + ': expected desktop input and width');
      assert(eligible ? slots === 1 || slots === 3 : slots === 1, path + ': complete pair or footer alone');
      const edges = await page.locator('[data-ad-rail]:has(ins.adsbygoogle)').evaluateAll(nodes =>
        nodes.map(node => node.getAttribute('data-ad-rail')).sort());
      assert.deepEqual(edges, slots === 3 ? ['left', 'right'] : [], path + ': one placement per side');
      assert.equal(footer, 1, path + ': one footer');
      assert.equal(sides, slots - 1, path + ': desktop side slots');
    } else {
      // The check runs after the app and its footer have mounted, including the rail eligibility effect.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    assert.equal(intercepted.length, expected, path);
    if (footerSlot) {
      const slot = page.locator('[data-public-footer-ad] ins.adsbygoogle[data-ad-slot="7540487748"]');
      await slot.waitFor({ state: 'visible' });
      assert.equal(await slot.count(), 1);
      const box = await slot.boundingBox();
      assert(box && await footerClearance(page) >= 149, path + ': footer safety gap');
      assert(box.x >= 0 && box.x + box.width <= width, path + ': footer slot is within viewport');
    }
  } catch (error) {
    throw new Error(path + ' at ' + width + 'px: ' + error.message, { cause: error });
  } finally {
    await context.close();
  }
}

try {
  await Promise.all(Array.from({ length: 4 }, async (_, thread) => {
    for (const path of paths.filter((_, i) => i % 4 === thread)) await check(path);
  }));
  console.log(`${paths.length} game, hub, and editorial routes loaded exactly one mocked publisher tag with desktop clearance and consent`);
  for (const path of ['/soccer-career', '/nba-my-career', '/nfl-my-career', '/stadium-tycoon', '/world-cup-bracket', '/soccer']) {
    await check(path, { advertising: false, expected: 0 });
  }
  for (const path of ['/soccer-career', '/club-manager', '/soccer', '/nba-my-career']) {
    for (const width of [320, 390, 1280, 1366]) await check(path, { width, footerSlot: true });
  }
  // Desktop pointer input qualifies from 1254px. At 1279px a touch
  // viewport must still request just the footer. Test both in Chromium.
  await check('/soccer-career', { width: 1253, desktop: false, footerSlot: true });
  await check('/soccer-career', { width: 1254, desktop: true, footerSlot: true });
  await check('/soccer-career', { width: 1279, desktop: true, footerSlot: true });
  await check('/soccer-career', { width: 1279, hasTouch: true, desktop: false, footerSlot: true });
  await check('/soccer-career', { width: 1280, hasTouch: true, desktop: true, footerSlot: true });
  await check('/soccer-career', { width: 390, advertising: false, expected: 0 });
  await check('/soccer-career', { width: 390, advertising: null, accept: true, footerSlot: true });
  await check('/soccer-career?view=saves', { expected: 0 });
  await check('/soccer-career#shared', { expected: 0 });
  await check('/soccer-career', { gpc: true, expected: 0 });
  await check('/soccer-career', { advertising: null, accept: true });
  for (const path of ['/privacy', '/reset-password', '/admin/login', '/missing-game-rail-test']) {
    await check(path, { expected: 0 });
  }
  console.log('Manual placement counts, declined, pending, GPC, private, footer, query and fragment cases passed');
} finally {
  await guard.close();
}
