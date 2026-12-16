import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

// Use hostLikeServer and EUROPEAN_CUP_ERA_FINALS_BUNDLE to verify the frozen entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const route = new URL('/club-manager', site).href;
const prefix = 'dukb-cm-historical-match-v1';
const spainName = 'Atlético de Bilbao vs Atlético de Madrid';
const madridName = 'Real Madrid vs Eintracht Frankfurt';
const madridKey = prefix + ':european-cup-1960-final';

const root = fileURLToPath(new URL('../../', import.meta.url));
const setup = buildSync({
  stdin: { resolveDir: root, contents: `
    import { leanCareer, startCareer } from './src/lib/clubManager';
    import { parkedKey, SAVE_KEY, SLOTS_INDEX_KEY } from './src/lib/clubManagerSaveKeys';
    import { packCareerPairs } from './src/lib/clubManagerParkedSave';
    export const saves = [
      [SAVE_KEY, JSON.stringify(leanCareer(startCareer('Everton')))],
      [parkedKey(2), packCareerPairs(startCareer('Arsenal'))],
      [SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 1 })],
    ];
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false,
  tsconfig: fileURLToPath(new URL('../../tsconfig.app.json', import.meta.url)),
});
const { saves } = await import('data:text/javascript;base64,' + Buffer.from(setup.outputFiles[0].contents).toString('base64'));
const keys = saves.map(([key]) => key);

const historicalSave = (fixtureId, seed, managed, halves = []) => ({ version: 1, fixtureId, seed, managed, halves });
const spainSave = JSON.stringify(historicalSave('spain-1950-bilbao-madrid', '1950091042494c424d41445200000001',
  'away', [{ tactic: 'attack', home: 1, away: 0 }]));
const madridSave = JSON.stringify(historicalSave('european-cup-1960-final', '1960051848414d504652414e00000006',
  'away', [{ tactic: 'attack', home: 0, away: 2 }]));

function fixture(year, name, club, managed, words, halftime, secondHalfGoals) {
  const id = 'european-cup-' + year + '-final';
  const seed = words.map(word => word.toString(16).padStart(8, '0')).join('');
  const half = historicalSave(id, seed, managed);
  const ninety = { ...half, halves: [{ tactic: 'attack', home: secondHalfGoals, away: secondHalfGoals }] };
  const extraTime = { ...ninety, halves: [...ninety.halves, { tactic: 'balanced', home: 0, away: 0 }] };
  return { name, club, words, halftime, key: prefix + ':' + id, half, ninety, extraTime };
}

const brussels = fixture(1974, 'Bayern Munich vs Atlético de Madrid', 'Bayern Munich', 'home',
  [0x19740515, 0x42525553, 0x46494e4c, 6], '0-0', 2);
const rome = fixture(1984, 'Liverpool vs AS Roma', 'AS Roma', 'away',
  [0x19840530, 0x524f4d45, 0x46494e4c, 27], '1-1', 1);
const wembley = fixture(1992, 'FC Barcelona vs UC Sampdoria', 'UC Sampdoria', 'away',
  [0x19920520, 0x57454d42, 0x46494e4c, 146], '0-0', 2);
const shootoutSave = JSON.stringify({ ...rome.extraTime, shootout: { home: 4, away: 5 } });
const wembleyShootoutSave = JSON.stringify({ ...wembley.extraTime, shootout: { home: 3, away: 4 } });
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
      await context.addInitScript(key => {
        const probe = window.cupEraProbe = { words: null, refuse: false, refused: [] };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === key && probe.refuse) {
            probe.refused.push(bytes);
            return;
          }
          set.call(this, name, bytes);
        };
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (probe.words && values instanceof Uint32Array && values.length === probe.words.length) {
            values.set(probe.words);
            probe.words = null;
            return values;
          }
          return random(values);
        };
      }, rome.key);

      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = name => page.getByRole('button', { name, exact: true });
      const score = value => page.getByText(value, { exact: true }).waitFor();
      const archiveLink = page.getByRole('link', { name: 'Match archive', exact: true });
      const shootout = page.getByText('Simulated shootout Liverpool 4-5 AS Roma.', { exact: true });
      const bytes = key => page.evaluate(key => localStorage.getItem(key), key);
      const ordinary = () => page.evaluate(keys => keys.map(key => [key, localStorage.getItem(key)]), keys);
      const open = async name => {
        await page.getByRole('button', { name: /^Historical matches\b/ }).click();
        await page.getByRole('heading', { name: 'Historical matches', exact: true }).waitFor();
        await button(name).click();
        await page.getByRole('heading', { name, exact: true }).waitFor();
      };
      const reload = async name => {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await open(name);
      };
      const start = async (entry, venue, lineups) => {
        await page.getByText(venue, { exact: true }).waitFor();
        await page.getByText('Original starting lineups', { exact: true }).click();
        for (const [club, keeper, outfield] of lineups) {
          const starters = page.getByRole('list', { name: club + ' starting XI', exact: true });
          const goalkeeper = keeper + ' · Goalkeeper';
          await starters.getByText(goalkeeper, { exact: true }).waitFor();
          const names = await starters.getByRole('listitem').allTextContents();
          assert.equal(names.length, 11);
          if (outfield) assert.deepEqual(names, [goalkeeper, ...outfield]);
        }
        assert.equal(await bytes(entry.key), null);
        await page.evaluate(words => { window.cupEraProbe.words = words; }, entry.words);
        await button('Manage ' + entry.club).click();
        await score(entry.halftime + ' · Half-time');
        assert.equal(await bytes(entry.key), JSON.stringify(entry.half));
        assert.equal(await button('Play first half').count(), 0);
        assert.equal(await button('Play shootout').count(), 0);
      };
      const playRegulation = async entry => {
        await button('Attack').click();
        await button('Play second half').click();
        await score('2-2 · Level after 90 minutes');
        assert.equal(await bytes(entry.key), JSON.stringify(entry.ninety));
        assert.equal(await button('Play shootout').count(), 0);
        await button('Balanced').click();
        await button('Play extra time').click();
      };

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const asset = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(asset, 'The Cup finals need a built entry.');
      if (process.env.EUROPEAN_CUP_ERA_FINALS_BUNDLE) assert.equal(asset, '/assets/' + process.env.EUROPEAN_CUP_ERA_FINALS_BUNDLE);
      assert.equal(await bytes(keys[0]), null);

      await open(brussels.name);
      await start(brussels, '15 May 1974 · Heysel Stadium, Brussels · European Cup final',
        [['Bayern Munich', 'Sepp Maier'], ['Atlético de Madrid', 'Miguel Reina']]);
      await playRegulation(brussels);
      await score('2-2 · Replay required');
      assert.equal(await bytes(brussels.key), JSON.stringify(brussels.extraTime));
      assert.equal(await bytes(rome.key), null);
      await reload(brussels.name);
      await score('2-2 · Replay required');
      assert.equal(await bytes(brussels.key), JSON.stringify(brussels.extraTime));
      assert.equal(await button('Play shootout').count(), 0);
      await archiveLink.waitFor();
      assert.match(await archiveLink.locator('..').innerText(), /^Recorded result Bayern Munich 1-1 Atlético de Madrid\./);
      await score('Recorded replay on 17 May 1974. Bayern Munich 4-0 Atlético de Madrid.');
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();
      assert.equal(await bytes(keys[0]), null);

      await open(rome.name);
      await page.getByText("AS Roma's home ground.", { exact: false }).waitFor();
      await start(rome, '30 May 1984 · Stadio Olimpico, Rome · European Cup final',
        [['Liverpool', 'Bruce Grobbelaar'], ['AS Roma', 'Franco Tancredi']]);
      await page.evaluate(saved => { for (const [key, value] of saved) localStorage.setItem(key, value); },
        [...saves, [prefix, spainSave], [madridKey, madridSave]]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      for (const [slot, club] of [[1, 'Everton'], [2, 'Arsenal']]) {
        await page.getByTestId('cm-slot-' + slot).getByText(club, { exact: true }).waitFor();
      }
      const warmedSaves = await ordinary();
      assert.equal(JSON.parse(warmedSaves[0][1]).clubName, 'Everton');
      assert.deepEqual(warmedSaves.slice(1), saves.slice(1));
      await open(rome.name);
      await score('1-1 · Half-time');
      await playRegulation(rome);
      await score('2-2 · Level after extra time');
      assert.equal(await bytes(rome.key), JSON.stringify(rome.extraTime));
      await reload(rome.name);
      await score('2-2 · Level after extra time');
      assert.equal(await bytes(rome.key), JSON.stringify(rome.extraTime));
      assert.equal(await page.getByRole('group', { name: 'Match approach', exact: true }).count(), 0);
      await page.evaluate(() => { window.cupEraProbe.refuse = true; });
      await button('Play shootout').click();
      await page.getByText('This action could not be saved. Try again.', { exact: true }).waitFor();
      await score('2-2 · Level after extra time');
      assert.equal(await archiveLink.count(), 0);
      assert.equal(await shootout.count(), 0);
      assert.equal(await bytes(rome.key), JSON.stringify(rome.extraTime));
      const refused = await page.evaluate(() => {
        window.cupEraProbe.refuse = false;
        return window.cupEraProbe.refused;
      });
      assert.deepEqual(refused, [shootoutSave]);
      await button('Play shootout').click();
      await score('2-2 · After penalties');
      await shootout.waitFor();
      assert.equal(await bytes(rome.key), refused[0]);

      await reload(rome.name);
      await score('2-2 · After penalties');
      await shootout.waitFor();
      assert.equal(await bytes(rome.key), shootoutSave);
      assert.equal(await button('Play shootout').count(), 0);
      await archiveLink.waitFor();
      assert.match(await archiveLink.locator('..').innerText(), /^Recorded result Liverpool 1-1 AS Roma\./);
      await score('Recorded shootout Liverpool 4-2 AS Roma.');

      await button('Back to historical matches').click();
      await button(wembley.name).click();
      await start(wembley, '20 May 1992 · Wembley Stadium, London · European Cup final', [
        ['FC Barcelona', 'Andoni Zubizarreta', ['Nando', 'Ronald Koeman', 'Albert Ferrer', 'Juan Carlos Rodríguez',
          'José Mari Bakero', 'Michael Laudrup', 'Josep Guardiola', 'Eusebio Sacristán', 'Julio Salinas', 'Hristo Stoichkov']],
        ['UC Sampdoria', 'Gianluca Pagliuca', ['Moreno Mannini', 'Marco Lanna', 'Pietro Vierchowod', 'Fausto Pari',
          'Attilio Lombardo', 'Toninho Cerezo', 'Srečko Katanec', 'Ivano Bonetti', 'Gianluca Vialli', 'Roberto Mancini']],
      ]);
      await playRegulation(wembley);
      await score('2-2 · Level after extra time');
      assert.equal(await bytes(wembley.key), JSON.stringify(wembley.extraTime));
      await reload(wembley.name);
      await score('2-2 · Level after extra time');
      assert.equal(await bytes(wembley.key), JSON.stringify(wembley.extraTime));
      await button('Play shootout').click();
      await score('2-2 · After penalties');
      await score('Simulated shootout FC Barcelona 3-4 UC Sampdoria.');
      assert.equal(await bytes(wembley.key), wembleyShootoutSave);
      await reload(wembley.name);
      await score('2-2 · After penalties');
      await score('Simulated shootout FC Barcelona 3-4 UC Sampdoria.');
      assert.equal(await bytes(wembley.key), wembleyShootoutSave);
      assert.equal(await button('Play shootout').count(), 0);
      await archiveLink.waitFor();
      assert.match(await archiveLink.locator('..').innerText(), /^Recorded result FC Barcelona 1-0 UC Sampdoria\./);
      assert.equal(await page.getByText(/^Recorded shootout/).count(), 0);
      assert.equal(await page.getByText(/^Recorded replay/).count(), 0);

      for (const [name, value, key, saved] of [
        [rome.name, '2-2 · After penalties', rome.key, shootoutSave],
        [brussels.name, '2-2 · Replay required', brussels.key, JSON.stringify(brussels.extraTime)],
        [madridName, '3-3 · Level after 90 minutes', madridKey, madridSave],
        [spainName, '1-0 · Half-time', prefix, spainSave],
      ]) {
        await button('Back to historical matches').click();
        await button(name).click();
        await score(value);
        assert.equal(await bytes(key), saved);
      }
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();
      assert.deepEqual(await ordinary(), warmedSaves);
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByRole('heading', { name: 'Everton', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log('PASS European Cup 1974/1984/1992 ' + width + 'px ' + asset + '. Venues and starting XIs, '
        + '1974 tied 2-2 with archived replay 4-0, 1984 tied 2-2 with saved 4-5 penalties and archived 4-2, '
        + '1992 tied 2-2 with saved 3-4 penalties and archived 1-0, silent write refusal and exact retry, '
        + 'independent 1950, 1960 and career saves.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
