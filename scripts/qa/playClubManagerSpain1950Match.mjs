import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve the candidate with hostLikeServer. SPAIN_1950_BUNDLE pins the app entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const route = new URL('/club-manager', site).href;
const home = 'Atlético de Bilbao';
const away = 'Atlético de Madrid';
const seedWords = [0x19500910, 0x42494c42, 0x4d414452, 1];
const seed = seedWords.map(word => word.toString(16).padStart(8, '0')).join('');

const source = buildSync({
  stdin: { resolveDir: fileURLToPath(new URL('../../', import.meta.url)), loader: 'ts', contents: `
    import { leanCareer, startCareer } from './src/lib/clubManager';
    import { packCareerPairs } from './src/lib/clubManagerParkedSave';
    import { parkedKey, SAVE_KEY, SLOTS_INDEX_KEY } from './src/lib/clubManagerSaveKeys';
    import { beginHistoricalMatch, playHistoricalPeriod, historicalMatchSaveKey, SPAIN_1950_MATCH_SAVE, SPAIN_1950_MATCHES } from './src/lib/clubManagerHistoricalMatch';
    export function ordinarySaves() {
      return [
        [SAVE_KEY, JSON.stringify(leanCareer(startCareer('Everton')))],
        [parkedKey(2), packCareerPairs(startCareer('Arsenal'))],
        [parkedKey(3), packCareerPairs(startCareer('Brighton'))],
        [SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 1 })],
      ];
    }
    export { beginHistoricalMatch, playHistoricalPeriod, historicalMatchSaveKey, SPAIN_1950_MATCH_SAVE, SPAIN_1950_MATCHES };
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false,
  tsconfig: fileURLToPath(new URL('../../tsconfig.app.json', import.meta.url)),
});
const { ordinarySaves, beginHistoricalMatch, playHistoricalPeriod, historicalMatchSaveKey, SPAIN_1950_MATCH_SAVE: saveKey, SPAIN_1950_MATCHES: fixtures } = await import(
  'data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
const savedManagers = ordinarySaves();
assert(savedManagers.every(([key, value]) => typeof key === 'string' && typeof value === 'string' && value.length > 0));
const digest = saves => saves.map(([key, value]) => [key, value === null ? null : createHash('sha256').update(value).digest('hex')]);
const opening = beginHistoricalMatch(seed, 'away');
const half = playHistoricalPeriod(opening, 0, 'attack');
const completed = playHistoricalPeriod(half, 1, 'defend');
const alternate = fixtures.find(fixture => fixture.home === 'CF Barcelona' && fixture.away === 'Real Sociedad');
assert(alternate);
const alternateKey = historicalMatchSaveKey(alternate);
const alternateStart = beginHistoricalMatch(seed, 'home', alternate);
const alternateHalf = playHistoricalPeriod(alternateStart, 0, 'balanced');
assert.notEqual(alternateKey, saveKey);
const score = match => ['home', 'away'].map(side => match.halves.reduce((sum, period) => sum + period[side], 0)).join('-');
assert.notEqual(score(completed), '4-0', 'The simulated score must differ from the archived score in this fixture.');

const lineups = [
  [home, ['Cayetano · Goalkeeper', 'Celaya', 'Areta I', 'Canito', 'Manolín', 'Nando', 'Iriondo', 'Venancio', 'Zarra', 'Artetxe', 'Gainza']],
  [away, ['Marcel Domingo · Goalkeeper', 'Tinte', 'Polo', 'Lozano', 'Hernández', 'Mújica', 'Juncosa', 'Mascaró', 'Pérez Payá', 'Carlsson', 'Escudero']],
];
const archive = 'https://www.athletic-club.eus/en/teams/athletic-club/1950-51/matches/1_428/';
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });

try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width === 390,
      reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
        { origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] },
      ] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', connection => connection.close());
      await context.addInitScript(({ key, words }) => {
        window.spain1950Probe = { refuse: false, attempts: [], pinId: false };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === key) {
            const { refuse, attempts } = window.spain1950Probe;
            attempts.push({ bytes, refused: refuse });
            if (refuse) return;
          }
          set.call(this, name, bytes);
        };
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (window.spain1950Probe.pinId && values instanceof Uint32Array && values.length === words.length) {
            window.spain1950Probe.pinId = false;
            values.set(words);
            return values;
          }
          return random(values);
        };
      }, { key: saveKey, words: seedWords });
      const errors = [];
      const watch = page => page.on('pageerror', error => errors.push(error.message));
      const page = await context.newPage();
      watch(page);
      const button = (name, tab = page) => tab.getByRole('button', { name, exact: true });
      const openMenu = async (tab = page) => {
        await tab.getByRole('button', { name: /^Historical matches\b/ }).click();
        await tab.getByRole('heading', { name: 'Historical matches', exact: true }).waitFor();
      };
      const open = async (tab = page) => {
        await openMenu(tab);
        await button(home + ' vs ' + away, tab).click();
        await tab.getByRole('heading', { name: home + ' vs ' + away, exact: true }).waitFor();
      };
      const bytes = (tab = page, key = saveKey) => tab.evaluate(key => localStorage.getItem(key), key);
      const managers = (tab = page) => tab.evaluate(keys => keys.map(key => [key, localStorage.getItem(key)]), savedManagers.map(([key]) => key));
      const readScore = (text, tab = page) => tab.getByText(text, { exact: true }).waitFor();

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const asset = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(asset, 'The historical fixture must be tested against a built entry.');
      if (process.env.SPAIN_1950_BUNDLE) assert.equal(asset, '/assets/' + process.env.SPAIN_1950_BUNDLE);
      await open();
      await button('Manage ' + home).waitFor();
      assert.equal(await bytes(), null);
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();

      await page.evaluate(saves => { for (const [key, value] of saves) localStorage.setItem(key, value); }, savedManagers);
      await page.reload({ waitUntil: 'domcontentloaded' });
      for (const [slot, club] of [[1, 'Everton'], [2, 'Arsenal'], [3, 'Brighton']]) {
        const card = page.getByTestId('cm-slot-' + slot);
        await card.getByText(club, { exact: true }).waitFor();
        await card.getByRole('button', { name: 'Resume Career', exact: true }).waitFor();
      }
      // Give the regular boot its normal save normalization before measuring replay isolation.
      const warmedManagers = await managers();
      assert.equal(JSON.parse(warmedManagers[0][1]).clubName, 'Everton');
      assert.deepEqual(digest(warmedManagers.slice(1)), digest(savedManagers.slice(1)));
      await open();
      await page.getByText('Original starting lineups', { exact: true }).click();
      for (const [club, starters] of lineups) {
        const list = page.getByRole('list', { name: club + ' starting XI' });
        await list.getByText(starters[0], { exact: true }).waitFor();
        assert.deepEqual(await list.getByRole('listitem').allTextContents(), starters);
      }
      await page.evaluate(() => { window.spain1950Probe.pinId = true; });
      await button('Manage ' + away).click();
      await readScore('0-0 · Kickoff');
      assert.equal(await bytes(), JSON.stringify(opening));

      const peer = await context.newPage();
      watch(peer);
      await peer.goto(route, { waitUntil: 'domcontentloaded' });
      await open(peer);
      await readScore('0-0 · Kickoff', peer);
      assert.equal(await peer.evaluate(() => typeof navigator.locks?.request), 'function');

      await button('Attack').click();
      await page.evaluate(() => { window.spain1950Probe.refuse = true; });
      await button('Play first half').click();
      await page.getByText('This action could not be saved. Try again.', { exact: true }).waitFor();
      await readScore('0-0 · Kickoff');
      assert.equal(await page.getByRole('button', { name: 'Play second half', exact: true }).count(), 0);
      assert.equal(await page.getByText('Match archive', { exact: true }).count(), 0);
      assert.equal(await bytes(), JSON.stringify(opening));
      const refused = await page.evaluate(() => window.spain1950Probe.attempts.filter(attempt => attempt.refused));
      assert.deepEqual(refused, [{ bytes: JSON.stringify(half), refused: true }]);
      await page.evaluate(() => { window.spain1950Probe.refuse = false; });
      await button('Play first half').click();
      await readScore(score(half) + ' · Half-time');
      assert.equal(await bytes(), refused[0].bytes);

      await button('Defend', peer).click();
      await button('Play first half', peer).click();
      await peer.getByText('Another tab changed this match. This is the latest save.', { exact: true }).waitFor();
      await readScore(score(half) + ' · Half-time', peer);
      assert.equal(await bytes(peer), JSON.stringify(half));
      assert.deepEqual(await peer.evaluate(() => window.spain1950Probe.attempts), []);
      await peer.close();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await readScore(score(half) + ' · Half-time');
      assert.equal(await bytes(), JSON.stringify(half));
      await button('Defend').click();
      await button('Play second half').click();
      await readScore(score(completed) + ' · Full-time');
      assert.equal(await bytes(), JSON.stringify(completed));

      await page.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await readScore(score(completed) + ' · Full-time');
      assert.equal(await bytes(), JSON.stringify(completed));
      const archiveLink = page.getByRole('link', { name: 'Match archive', exact: true });
      assert.equal(await archiveLink.getAttribute('href'), archive);
      assert((await archiveLink.locator('..').innerText()).startsWith('Recorded result ' + home + ' 4-0 ' + away + '.'));
      await button('Back to historical matches').click();
      assert.equal(fixtures.length, 8);
      for (const fixture of fixtures) await button(fixture.home + ' vs ' + fixture.away).waitFor();
      await button(alternate.home + ' vs ' + alternate.away).click();
      assert.equal(await bytes(page, alternateKey), null);
      await page.evaluate(() => { window.spain1950Probe.pinId = true; });
      await button('Manage ' + alternate.home).click();
      await readScore('0-0 · Kickoff');
      assert.equal(await bytes(page, alternateKey), JSON.stringify(alternateStart));
      await button('Play first half').click();
      await readScore(score(alternateHalf) + ' · Half-time');
      assert.equal(await bytes(page, alternateKey), JSON.stringify(alternateHalf));
      assert.equal(await bytes(), JSON.stringify(completed));
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();
      assert.deepEqual(digest(await managers()), digest(warmedManagers));
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByRole('heading', { name: 'Everton', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log('PASS Spain 1950 ' + width + 'px ' + asset + '. Two original XIs, refusal and exact retry, stale tab denied, reloads at '
        + score(half) + ' and ' + score(completed) + ', archived 4-0 separate, eight matches, independent Barcelona replay, three manager saves intact.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
