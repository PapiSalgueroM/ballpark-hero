import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
const bundle = process.env.SOCCER_SIGNING_BUNDLE;
const widthOverride = process.env.SOCCER_SIGNING_WIDTH;
const predecessor = process.argv.includes('--predecessor');
const historyControl = process.argv.includes('--predecessor-history');
const usesHistory = historyControl || process.argv.includes('--history');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
assert(/^index-[\w-]+\.js$/.test(bundle));
const widths = widthOverride ? [Number(widthOverride)] : [390, 1280];
assert(widths.every(width => [390, 1280].includes(width)));
const key = 'soccerCareerSave';

const fixtureModule = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    import { FALLBACK_CLUBS, initCareer, repairCareer } from './src/lib/soccerCareerEngine';
    import { serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from './src/lib/soccerCareerSave';
    export function fixture(kind, usesHistory) {
      const arsenal = FALLBACK_CLUBS.find(row => row.name === 'Arsenal');
      const wolves = FALLBACK_CLUBS.find(row => row.name === 'Wolves');
      const ratings = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 };
      const academy = initCareer('Contract Tester', 'England', 'CM', '2020-24', ratings, 70, 2020, FALLBACK_CLUBS, null, 88);
      const loan = kind === 'loan';
      const extension = kind === 'extension';
      const offer = { club: wolves, contractYears: loan ? 1 : 3, wage: 32000, transferFee: 0, isLoan: loan };
      const world = { ...academy, age: 23, currentClub: arsenal.name, currentClubCountry: arsenal.country,
        currentClubTier: arsenal.tier, currentClubColor: arsenal.color, currentLeague: arsenal.league,
        phase: 'transfer_window', weeklyWage: 26000, contractYearsLeft: extension ? 0 : 2,
        transferSituation: extension ? { type: 'contract_expiry', offers: [] }
          : loan ? { type: 'no_interest' } : { type: 'one_offer', offer },
        pendingLoanOffers: loan ? [offer] : null };
      if (usesHistory) world.playedMatchArchive = { worldId: '00000000000000000000000000000521', events: [] };
      return serializeSoccerCareerSave(repairCareer(world), SOCCER_CAREER_SAVE_VERSION);
    }
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, alias: { '@': './src' },
}).outputFiles[0].text;
const { fixture } = await import('data:text/javascript;base64,' + Buffer.from(fixtureModule).toString('base64'));
const browser = await chromium.launch({
  args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--disk-cache-size=1048576', '--media-cache-size=1048576'],
});
const cases = [
  ['extension', /Sign Extension with Arsenal/, 'Contract extended!', 'Arsenal'],
  ['loan', /Go on loan/, 'Off on loan to Wolves for the season', 'Wolves'],
  ['transfer', 'Sign contract', 'Signed with Wolves!', 'Wolves'],
];

try {
  for (const width of widths) {
    for (const [kind, label, message, club] of cases) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce',
        serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
          { name: key, value: fixture(kind, usesHistory) },
        ] }] },
      });
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        await context.addInitScript(saveKey => {
          const write = Storage.prototype.setItem;
          window.signingProbe = { hold: false, proposed: [] };
          Storage.prototype.setItem = function (name, value) {
            if (this === localStorage && name === saveKey) {
              window.signingProbe.proposed.push(value);
              if (window.signingProbe.hold) return;
            }
            return write.call(this, name, value);
          };
        }, key);
        const page = await context.newPage();
        await page.goto(new URL('/soccer-career', base).href);
        assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
        const ready = () => page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
        const read = () => page.evaluate(name => localStorage.getItem(name), key);
        const slip = page.locator('[data-signed-slip]');
        const toast = page.locator('[data-sonner-toast]').filter({ hasText: message });
        await ready();
        if (kind === 'transfer') await page.getByRole('button', { name: 'Review contract with Wolves' }).click();
        const old = await read();
        await page.evaluate(() => { window.signingProbe.hold = true; window.signingProbe.proposed = []; });
        await page.getByRole('button', { name: label }).click();
        const retry = page.getByRole('button', { name: 'Retry save', exact: true });
        await retry.waitFor();
        const [proposed] = await page.evaluate(() => window.signingProbe.proposed);
        assert(proposed && proposed !== old);
        assert.equal(JSON.parse(proposed).currentClub, club);
        assert.equal(await read(), old);
        assert.equal(await slip.count(), 0, 'SOCCER_SIGNING_CONFIRMED_WITHOUT_SAVE');
        assert.equal(await toast.count(), 0, 'SOCCER_SIGNING_TOAST_WITHOUT_SAVE');
        if (usesHistory) assert.equal(await page.getByText('Career deals', { exact: true }).count(), 0);
        assert(!predecessor, 'The predecessor should have shown an unaccepted confirmation.');
        await page.evaluate(() => { window.signingProbe.hold = false; });
        await retry.click();
        await ready();
        await slip.waitFor();
        await toast.waitFor();
        assert.equal(await toast.count(), 1);
        assert.equal(await read(), proposed);
        assert.deepEqual(await page.evaluate(() => window.signingProbe.proposed), [proposed, proposed]);
        await page.reload();
        await ready();
        assert.equal(await read(), proposed);
        assert.equal(await toast.count(), 0);
        if (usesHistory) {
          const saved = JSON.parse(proposed);
          assert.equal(saved.dealHistory?.deals.length, 1, 'SOCCER_SIGNING_HISTORY_REQUIRED');
          assert.equal(saved.dealHistory.deals[0].kind, kind);
          assert.equal(saved.dealHistory.deals[0].club, club);
          assert.equal(saved.dealHistory.deals[0].weeklyWage, saved.weeklyWage);
          assert(!historyControl, 'The predecessor should lack the accepted deal history.');
          await page.getByText('Career deals', { exact: true }).click();
          const deal = page.locator(`[data-career-deal="${kind}"]`);
          await deal.waitFor();
          assert((await deal.innerText()).includes(club));
        }
        const digest = createHash('sha256').update(proposed).digest('hex');
        console.log(`${width}px ${kind} accepted once and reopened ${digest}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
