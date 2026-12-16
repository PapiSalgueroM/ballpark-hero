import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:45527');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const key = 'dukb-club-manager-save';
const player = 'Erling Haaland';
const entryBundle = process.env.CM_CLAUSE_BUNDLE;
const newClubClause = process.env.CM_NEW_CLUB_CLAUSE === '1';

function changedFields(before, after, path = '') {
  if (Object.is(before, after)) return [];
  const matchingObjects = before && after && typeof before === 'object' && typeof after === 'object'
    && Array.isArray(before) === Array.isArray(after);
  if (!matchingObjects) return [path];
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .flatMap(key => changedFields(before[key], after[key], `${path}/${key}`));
}
const source = buildSync({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { buildMarket, leanCareer, startCareer } from './src/lib/clubManager';
    import { ensureEraRosters } from './src/lib/clubManagerEras';
    import { keyedRng } from './src/lib/keyedRng';
    export async function historicalStart() {
      await ensureEraRosters('era2020');
      Math.random = keyedRng('historical release clause browser');
      const career = { ...startCareer('Chelsea', 'era2020'), season: 3, budget: 250 };
      const target = buildMarket(career).find(p => p.name === 'Erling Haaland' && p.club === 'Borussia Dortmund');
      if (!target || target.price <= 51) throw new Error('Missing historical transfer market target');
      return JSON.stringify(leanCareer(career));
    }
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json',
});
const { historicalStart } = await import('data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
const opening = await historicalStart();
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: key, value: opening }, { name: 'cookie-consent', value: 'essential' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const open = () => page.getByRole('button', { name: 'Resume Career', exact: true }).first().click();
      const read = () => page.evaluate(key => localStorage.getItem(key), key);
      await page.goto(new URL('/club-manager', site).href);
      await open();
      if (entryBundle) assert(await page.locator('script[type="module"][src$="/' + entryBundle + '"]').count());
      await page.getByRole('tab', { name: 'Market', exact: true }).click();
      await page.getByLabel('Search player or club').fill(player);
      const initial = JSON.parse(await read());
      await page.getByRole('button', { name: 'Open release-clause talks for ' + player, exact: true }).click();
      await page.getByText(/Release clause £51m to Borussia Dortmund/).waitFor();
      const held = await read();
      const heldGeneration = await page.evaluate(key => localStorage.getItem('dukb-fence:' + key), key);
      const unsold = JSON.parse(held);
      assert.equal(unsold.budget, initial.budget);
      assert.equal(unsold.negotiation.agreedFee, 51);
      assert.equal(unsold.squad.some(row => row.name === player), false);

      const bonus = Math.round((unsold.negotiation.terms.want.bonus + 4.5) * 10) / 10;
      const input = page.getByRole('spinbutton', { name: 'Signing bonus in millions' });
      await input.fill('');
      assert.equal(await input.inputValue(), '');
      await input.fill(String(bonus));
      await page.getByRole('button', { name: '5y', exact: true }).click();
      const askedWage = unsold.negotiation.terms.want.wage;
      const wage = newClubClause ? Math.max(1, Math.round(askedWage * 0.88)) : askedWage;
      const listing = unsold.negotiation.player;
      const clausePrice = newClubClause ? Math.round(Math.max(0.3, Math.round((listing.value ?? listing.price) * 9) / 10) * 15) / 10 : undefined;
      const newClause = page.getByRole('checkbox', { name: /release clause to his new contract/ });
      if (newClubClause) {
        await newClause.check();
        assert.equal(await page.getByRole('spinbutton', { name: 'Weekly wage in thousands' }).inputValue(), String(wage));
      }
      await page.evaluate(({ key, silently }) => {
        const setItem = Storage.prototype.setItem;
        window.clauseProbe = { refuse: true, blocked: [] };
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === key && JSON.parse(bytes).negotiation?.status === 'agreed' && window.clauseProbe.refuse) {
            window.clauseProbe.blocked.push(bytes);
            if (silently) return;
            throw new DOMException('Clause fixture quota', 'QuotaExceededError');
          }
          setItem.call(this, name, bytes);
        };
      }, { key, silently: newClubClause });
      const submit = page.getByRole('button', { name: 'Put it to him', exact: true });
      await submit.click();
      await page.getByText('The release-clause offer could not be saved. Try these terms again.', { exact: true }).waitFor();
      const blocked = await page.evaluate(() => window.clauseProbe.blocked);
      assert(blocked.length > 0);
      for (const attempt of blocked) {
        const rejected = JSON.parse(attempt);
        assert.equal(rejected.seasonSignings.at(-1).fee, 51);
        assert.equal(rejected.seasonSignings.at(-1).bonus, bonus);
        assert.equal(rejected.squad.find(row => row.name === player).releaseClause, clausePrice);
      }
      assert.equal(await read(), held);
      if (newClubClause) {
        assert(await newClause.isChecked());
        assert.equal(await page.evaluate(key => localStorage.getItem('dukb-fence:' + key), key), heldGeneration);
      }
      assert.equal(await input.inputValue(), String(bonus));
      await page.evaluate(() => { window.clauseProbe.refuse = false; });
      await submit.click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.negotiation?.status === 'agreed', key);
      const accepted = await read();
      const signed = JSON.parse(accepted);
      const joined = signed.squad.find(row => row.name === player);
      assert.equal(joined.contractYears, 5);
      assert.equal(joined.wage, wage);
      assert.equal(joined.releaseClause, clausePrice);
      assert.equal(signed.budget, Math.round((unsold.budget - 51 - bonus) * 10) / 10);
      assert.deepEqual(signed.seasonSignings.filter(row => row.name === player).map(({ fee, bonus }) => [fee, bonus]), [[51, bonus]]);
      await page.reload();
      await open();
      const reopened = await read();
      const resumed = JSON.parse(reopened);
      if (joined.lastTen === undefined) joined.lastTen = [];
      assert.deepEqual(changedFields(signed, resumed), [], 'Fields changed after reloading the accepted deal');
      await page.reload();
      await open();
      assert.equal(await read() === reopened, true, 'The reopened save should now be stable');
      const terms = clausePrice ? `, £${clausePrice}m future exit clause and ${wage}k wage` : '';
      console.log(`${width}px accepted £51m plus the separate £${bonus}m bonus and five-year deal${terms} after a refused save.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
