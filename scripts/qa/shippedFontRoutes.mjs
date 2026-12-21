// PORT must point to a local Vite production preview. A negative check uses
// only a response in a fresh browser context. The build stays untouched.
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';
import { captureShippedFonts, shippedFontSources } from '../lib/captureShippedFonts.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const sources = shippedFontSources();
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const routeName of ['club-manager', 'soccer-career', 'cage-clash']) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
        ? route.continue() : route.abort('blockedbyclient'));
      const page = await context.newPage();
      const verify = captureShippedFonts(page, origin);
      await page.goto(origin + '/' + routeName, { waitUntil: 'domcontentloaded', timeout: 90000 });
      const weights = await page.evaluate(async () => {
        await document.fonts.ready;
        const result = [];
        for (const family of ['Inter', 'Space Grotesk']) for (const weight of [400, 500, 600, 700]) {
          const list = await document.fonts.load(`${weight} 16px "${family}"`, 'Football');
          result.push(list.length > 0 && list.every(face => face.status === 'loaded' && face.family.replaceAll('"', '') === family));
        }
        return result;
      });
      assert.deepEqual(weights, Array(8).fill(true));
      const receipts = await verify();
      assert.ok(receipts.every(row => sources.some(s => s.name + '.woff2' === row.source && s.sha256 === row.sha256)));
      console.log(routeName, weights.length, 'weights, verified', receipts.length, 'responses');
      if (routeName === 'club-manager') {
        // A second file with the right MIME and a valid but different font
        // must fail the same byte check that accepts the actual responses.
        const first = receipts[0];
        const other = receipts.find(row => row.source.startsWith('inter-') !== first.source.startsWith('inter-'));
        assert.ok(other);
        await page.route(first.url + '?mismatch', route => route.fulfill({ path: new URL('../../src/assets/fonts/' + other.source, import.meta.url).pathname,
          contentType: 'font/woff2' }));
        await page.evaluate(async url => {
          const test = new FontFace('Mismatched', 'url(' + url + '?mismatch)');
          await test.load();
        }, first.url);
        await assert.rejects(verify(), /Served font matches checked-in WOFF2 bytes/);
        console.log('Rejected a valid font served under the wrong name');
      }
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
}
