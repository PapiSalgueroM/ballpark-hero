import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve the candidate with hostLikeServer. SPAIN_1950_SEASON_BUNDLE pins the entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const route = new URL('/club-manager', site).href;
const dates = [
  '1950-09-10', '1950-09-17', '1950-09-24', '1950-10-01', '1950-10-08', '1950-10-15', '1950-10-22', '1950-10-29',
  '1950-11-05', '1950-11-12', '1950-11-19', '1950-11-26', '1950-12-03', '1950-12-10', '1950-12-17', '1950-12-31',
  '1951-01-07', '1951-01-14', '1951-01-21', '1951-01-28', '1951-01-30', '1951-02-04', '1951-02-25', '1951-03-04',
  '1951-03-11', '1951-03-18', '1951-03-25', '1951-04-01', '1951-04-08', '1951-04-15', '1951-04-21', '1951-04-22',
];
const historical = 'Atlético de Bilbao vs Atlético de Madrid';
const clubName = 'Real Valladolid Deportivo';
const roundTwoMenu = [
  'Atlético de Madrid vs CF Barcelona', 'Real Murcia vs Atlético de Bilbao', 'Real Valladolid Deportivo vs Sevilla FC',
  'Real Santander vs Deportivo de La Coruña', 'Celta de Vigo vs CD Alcoyano', 'CD Málaga vs UD Lérida',
  'RCD Español vs Valencia CF', 'Real Sociedad vs Real Madrid',
];
const roundTwoLineups = [
  ['Real Murcia', ['Gómez · Goalkeeper', 'Cobo', 'Mateu', 'Salas', 'Almagro', 'Tito Blanco', 'Tito II', 'Juanete',
    'Calsita', 'Hériz', 'De la Vega']],
  ['Atlético de Bilbao', ['Lezama · Goalkeeper', 'Celaya', 'Areta I', 'Canito', 'Manolín', 'Nando', 'Iriondo', 'Venancio',
    'Zarra', 'Panizo', 'Gainza']],
];
const verifyThirdRound = process.argv.includes('--third-round');
const checkThirdRoundEntry = process.argv.includes('--check-third-round-entry');
const roundThreeMenu = [
  'Atlético de Madrid vs Real Murcia', 'Atlético de Bilbao vs Real Valladolid Deportivo', 'Sevilla FC vs Real Santander',
  'Deportivo de La Coruña vs Celta de Vigo', 'CD Alcoyano vs CD Málaga', 'UD Lérida vs RCD Español',
  'Valencia CF vs Real Sociedad', 'CF Barcelona vs Real Madrid',
];
const barcelonaWords = [0x19500924, 0x42415243, 0x4d414452, 3];
const barcelonaSeed = barcelonaWords.map(word => word.toString(16).padStart(8, '0')).join('');
const murciaWords = [0x19500917, 0x4d555243, 0x42494c42, 1];
const murciaSeed = murciaWords.map(word => word.toString(16).padStart(8, '0')).join('');
const source = buildSync({
  stdin: { resolveDir: fileURLToPath(new URL('../../', import.meta.url)), contents: `
    import { leanCareer, startCareer } from './src/lib/clubManager';
    import { beginHistoricalMatch, historicalMatchProgress, historicalMatchSaveKey, playHistoricalPeriod, readHistoricalMatch,
      SPAIN_1950_MATCH, SPAIN_1950_MATCH_SAVE, SPAIN_1950_SECOND_ROUND_MATCHES, SPAIN_1950_THIRD_ROUND_MATCHES } from './src/lib/clubManagerHistoricalMatch';
    import { readableClubManagerSave, SAVE_KEY, SLOTS_INDEX_KEY } from './src/lib/clubManagerSaveKeys';
    const first = beginHistoricalMatch('1950091042494c424d41445200000001', 'away');
    const half = playHistoricalPeriod(first, 0, 'attack');
    export const careerKey = SAVE_KEY;
    export const historicalKey = SPAIN_1950_MATCH_SAVE;
    export const saves = [
      [SAVE_KEY, JSON.stringify(leanCareer(startCareer('Everton')))],
      [SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 1 })],
      [SPAIN_1950_MATCH_SAVE, JSON.stringify(half)],
    ];
    export const valid = readableClubManagerSave(JSON.parse(saves[0][1])) && !!readHistoricalMatch(saves[2][1], SPAIN_1950_MATCH);
    export const progress = historicalMatchProgress(half, SPAIN_1950_MATCH);
    const murcia = SPAIN_1950_SECOND_ROUND_MATCHES.find(match => match.id === 'spain-1950-round-2-real-murcia');
    export const murciaKey = historicalMatchSaveKey(murcia);
    const kickoff = beginHistoricalMatch(${JSON.stringify(murciaSeed)}, 'away', murcia);
    function stages(first, fixture) {
      const halftime = playHistoricalPeriod(first, 0, 'attack');
      const full = playHistoricalPeriod(halftime, 1, 'defend');
      return [first, halftime, full].map(match => {
        const bytes = JSON.stringify(match);
        return { bytes, valid: !!readHistoricalMatch(bytes, fixture), ...historicalMatchProgress(match, fixture) };
      });
    }
    export const murciaStages = stages(kickoff, murcia);
    const barcelona = SPAIN_1950_THIRD_ROUND_MATCHES.find(match => match.id === 'spain-1950-round-3-cf-barcelona');
    export const barcelonaKey = historicalMatchSaveKey(barcelona);
    export const barcelonaStages = stages(beginHistoricalMatch(${JSON.stringify(barcelonaSeed)}, 'away', barcelona), barcelona);
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false,
  tsconfig: fileURLToPath(new URL('../../tsconfig.app.json', import.meta.url)),
});
const { careerKey, historicalKey, saves, valid, progress, murciaKey, murciaStages, barcelonaKey, barcelonaStages } = await import(
  'data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
assert(valid);
assert.deepEqual(progress, { home: 1, away: 0, label: 'Half-time', next: 'Play second half' });
assert.equal(murciaKey, historicalKey + ':spain-1950-round-2-real-murcia');
const murciaStageLabels = murciaStages.map(stage => stage.home + '-' + stage.away + ' · ' + stage.label);
assert.deepEqual(murciaStageLabels, ['0-0 · Kickoff', '1-0 · Half-time', '4-1 · Full-time']);
assert(murciaStages.every(stage => stage.valid));
assert.equal(barcelonaKey, historicalKey + ':spain-1950-round-3-cf-barcelona');
const barcelonaStageLabels = barcelonaStages.map(stage => stage.home + '-' + stage.away + ' · ' + stage.label);
assert.equal(barcelonaStageLabels[0], '0-0 · Kickoff');
assert.notEqual(barcelonaStageLabels[2], '7-2 · Full-time');
assert(barcelonaStages.every(stage => stage.valid));
const widths = (process.env.WIDTHS ?? '320,390,1280').split(',').map(Number);
if (process.argv.includes('--fixture-only')) {
  console.log('PASS season archive fixture check. Readable Everton and Bilbao saves, isolated Murcia 0-0, 1-0 and 4-1 stages, and Barcelona ' + barcelonaStageLabels.join(' / ') + '.');
  process.exit(0);
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 500,
      reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
        { origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' }] },
      ] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', connection => connection.close());
      await context.addInitScript(({ career, match, index }) => {
        const probe = window.seasonArchiveWrites = { armed: false, calls: [], words: null };
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (probe.words && values instanceof Uint32Array && values.length === probe.words.length) {
            values.set(probe.words);
            probe.words = null;
            return values;
          }
          return random(values);
        };
        const guard = (storage, method, key) => {
          if (storage !== localStorage || !probe.armed) return;
          if (method === 'clear' || key === career || key === index || key.startsWith(match) || key.startsWith('dukb-cm-slot-')) {
            probe.calls.push([method, key]);
          }
        };
        for (const method of ['setItem', 'removeItem', 'clear']) {
          const original = Storage.prototype[method];
          Storage.prototype[method] = function (...args) {
            guard(this, method, String(args[0] ?? ''));
            return original.apply(this, args);
          };
        }
      }, { career: careerKey, match: historicalKey, index: saves[1][0] });

      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = name => page.getByRole('button', { name, exact: true });
      const table = page.getByRole('table', { name: 'Recorded standings', exact: true });
      const rows = table.locator('tbody tr');
      const selection = page.getByRole('combobox', { name: 'Standings through', exact: true });
      const scores = page.getByRole('list', { name: 'Recorded scores', exact: true }).getByRole('listitem');
      const data = () => page.evaluate(keys => keys.map(key => [key, localStorage.getItem(key)]), saves.map(([key]) => key));
      const openMenu = () => page.getByRole('button', { name: /^Historical matches\b/ }).click();
      const open = async () => {
        await openMenu();
        await button('1950-51 Spanish season archive').click();
        await page.getByRole('heading', { name: '1950-51 Spanish First Division', exact: true }).waitFor();
        await table.waitFor();
      };
      const requestDate = async (date, label, fixtures, playedThrough) => {
        await selection.selectOption(date);
        assert.equal(await selection.locator('option:checked').textContent(), label);
        assert.equal(await scores.count(), fixtures);
        assert.equal(await rows.count(), 16);
        const appearances = await rows.evaluateAll(rows => rows.reduce((sum, row) => sum + Number(row.cells[2].textContent), 0));
        assert.equal(appearances / 2, playedThrough);
        const layout = await table.evaluate(element => ({
          viewport: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
          right: element.getBoundingClientRect().right,
        }));
        assert(layout.documentWidth <= layout.viewport + 1 && layout.right <= layout.viewport + 1,
          width + 'px horizontal overflow on ' + date + ' ' + JSON.stringify(layout));
      };
      const score = text => scores.filter({ hasText: text }).waitFor();
      const row = async (name, expected) => {
        const target = rows.filter({ has: page.getByRole('rowheader', { name, exact: true }) });
        assert.deepEqual((await target.locator('th, td').allTextContents()).map(text => text.trim()),
          [String(expected[0]), name, ...expected.slice(1).map(String)]);
      };

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const asset = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(asset, 'This test needs a built entry.');
      if (process.env.SPAIN_1950_SEASON_BUNDLE) assert.equal(asset, '/assets/' + process.env.SPAIN_1950_SEASON_BUNDLE);
      assert((await data()).every(([, bytes]) => bytes === null));
      await open();
      assert.equal(await selection.inputValue(), dates[0], 'The selector must start on the first played day.');
      assert.deepEqual(await selection.locator('option').evaluateAll(options => options.map(option => option.value)), dates);
      await requestDate('1950-09-10', '10 September 1950', 8, 8);
      await score('Atlético de Bilbao 4-0 Atlético de Madrid');
      await button('Back to historical matches').click();
      if (checkThirdRoundEntry) {
        await page.getByText('Spanish First Division round 2 · 17 September 1950', { exact: true }).waitFor();
        const third = page.getByText('Spanish First Division round 3 · 24 September 1950', { exact: true });
        assert.equal(await third.count(), 1, 'CM_1950_ROUND_3_ENTRY_MISSING');
        continue;
      }
      await button('Back to Club Manager').click();

      await page.evaluate(entries => { for (const [key, bytes] of entries) localStorage.setItem(key, bytes); }, saves);
      await page.reload({ waitUntil: 'domcontentloaded' });
      const career = page.getByTestId('cm-slot-1');
      await career.getByText('Everton', { exact: true }).waitFor();
      await career.getByRole('button', { name: 'Resume Career', exact: true }).waitFor();
      const warmed = await data();
      assert.equal(JSON.parse(warmed[0][1]).clubName, 'Everton');
      assert.deepEqual(warmed.slice(1), saves.slice(1));
      const control = await page.evaluate(keys => {
        const probe = window.seasonArchiveWrites;
        probe.armed = true;
        for (const key of keys) localStorage.setItem(key, localStorage.getItem(key));
        return probe.calls.splice(0);
      }, [careerKey, historicalKey]);
      assert.deepEqual(control, [['setItem', careerKey], ['setItem', historicalKey]]);
      assert.deepEqual(await data(), warmed);

      await open();
      await requestDate('1950-09-24', '24 September 1950', 8, 24);
      await score('Atlético de Bilbao 1-1 Real Valladolid Deportivo');
      await requestDate('1951-01-14', '14 January 1951', 8, 144);
      await score('Real Valladolid Deportivo 4-2 Atlético de Bilbao');
      await requestDate('1951-01-28', '28 January 1951', 7, 159);
      await score('Real Valladolid Deportivo 4-0 Real Murcia');
      assert.equal(await scores.filter({ hasText: 'Real Madrid 7-0 UD Lérida' }).count(), 0);
      await row('Real Madrid', [10, 19, 9, 2, 8, 58, 54, 20]);

      await requestDate('1951-01-30', '30 January 1951', 1, 160);
      await score('Real Madrid 7-0 UD Lérida');
      await row('Real Madrid', [7, 20, 10, 2, 8, 65, 54, 22]);
      await row('UD Lérida', [16, 20, 3, 1, 16, 29, 98, 7]);
      await requestDate('1951-04-15', '15 April 1951', 8, 232);
      assert.equal(await scores.filter({ hasText: 'CD Alcoyano 1-4 Real Valladolid Deportivo' }).count(), 0);
      await row(clubName, [7, 29, 13, 5, 11, 47, 50, 31]);

      await requestDate('1951-04-21', '21 April 1951', 1, 233);
      await score('CD Alcoyano 1-4 Real Valladolid Deportivo');
      await row(clubName, [4, 30, 14, 5, 11, 51, 51, 33]);
      await row('Atlético de Bilbao', [4, 29, 15, 3, 11, 87, 54, 33]);
      await page.getByText(/Clubs level on points share a place/).waitFor();

      await requestDate('1951-04-22', '22 April 1951', 7, 240);
      await score('Sevilla FC 1-1 Atlético de Madrid');
      await row('Atlético de Madrid', [1, 30, 17, 6, 7, 87, 50, 40]);
      await row(clubName, [6, 30, 14, 5, 11, 51, 51, 33]);
      await row('Atlético de Bilbao', [7, 30, 15, 3, 12, 88, 56, 33]);
      assert.equal(await page.getByText(/Clubs level on points share a place/).count(), 0);

      await button('Back to historical matches').click();
      await button(historical).click();
      await page.getByText('1-0 · Half-time', { exact: true }).waitFor();
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();
      assert.deepEqual(await data(), warmed);
      assert.deepEqual(await page.evaluate(() => {
        window.seasonArchiveWrites.armed = false;
        return window.seasonArchiveWrites.calls;
      }), []);
      console.log('PASS Spanish 1950-51 archive ' + width + 'px ' + asset + '. 32 dates and 16 rows without horizontal overflow, '
        + '159 to 160 (Jan 28/30), 232 to 233 to 240 (Apr 15/21/22), Atlético 40 points, Valladolid 6th and Bilbao 7th, '
        + 'zero career or historical storage writes and exact save bytes preserved.');

      if (width !== 320 || verifyThirdRound) {
        const matchup = 'Real Murcia vs Atlético de Bilbao';
        const disclosure = page.getByText('Spanish First Division round 2 · 17 September 1950', { exact: true });
        const openRoundTwo = async () => {
          await openMenu();
          await disclosure.click();
          assert.deepEqual(await disclosure.locator('..').getByRole('button').allTextContents(), roundTwoMenu);
          await button(matchup).click();
          await page.getByRole('heading', { name: matchup, exact: true }).waitFor();
        };
        const checkStage = async index => {
          await page.getByText(murciaStageLabels[index], { exact: true }).waitFor();
          assert.equal(await page.evaluate(key => localStorage.getItem(key), murciaKey), murciaStages[index].bytes);
        };

        await openRoundTwo();
        await page.getByText('17 September 1950 · Spanish First Division', { exact: true }).waitFor();
        await page.getByText('Original starting lineups', { exact: true }).click();
        for (const [club, lineup] of roundTwoLineups) {
          const list = page.getByRole('list', { name: club + ' starting XI', exact: true });
          assert.deepEqual(await list.getByRole('listitem').allTextContents(), lineup);
        }
        assert.equal(await page.evaluate(key => localStorage.getItem(key), murciaKey), null);
        await page.evaluate(words => { window.seasonArchiveWrites.words = words; }, murciaWords);
        await button('Manage Atlético de Bilbao').click();
        await checkStage(0);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openRoundTwo();
        await checkStage(0);
        await button('Attack').click();
        await button('Play first half').click();
        await checkStage(1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openRoundTwo();
        await checkStage(1);
        await button('Defend').click();
        await button('Play second half').click();
        await checkStage(2);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openRoundTwo();
        await checkStage(2);
        const archive = page.getByRole('link', { name: 'Match archive', exact: true });
        assert.match(await archive.locator('..').innerText(), /^Recorded result Real Murcia 3-6 Atlético de Bilbao\./);
        await button('Back to historical matches').click();
        await button('Back to Club Manager').click();
        assert.deepEqual(await data(), warmed);
        console.log('PASS Spanish 1950-51 round 2 ' + width + 'px ' + asset + '. Eight choices and both original XIs, '
          + 'Gómez and Lezama in goal, 0-0/1-0/4-1 reloads, archived 3-6 separate, earlier save bytes preserved.');
      }

      if (verifyThirdRound) {
        const matchup = 'CF Barcelona vs Real Madrid';
        const disclosure = page.getByText('Spanish First Division round 3 · 24 September 1950', { exact: true });
        const read = key => page.evaluate(name => localStorage.getItem(name), key);
        const openThirdRound = async () => {
          await openMenu();
          await disclosure.click();
          assert.deepEqual(await disclosure.locator('..').getByRole('button').allTextContents(), roundThreeMenu);
          await button(matchup).click();
          await page.getByRole('heading', { name: matchup, exact: true }).waitFor();
        };
        const checkStage = async index => {
          await page.getByText(barcelonaStageLabels[index], { exact: true }).waitFor();
          assert.equal(await read(barcelonaKey), barcelonaStages[index].bytes);
        };

        await openThirdRound();
        await page.getByText('24 September 1950 · Spanish First Division', { exact: true }).waitFor();
        await page.getByText('Original starting lineups', { exact: true }).click();
        const barcelona = page.getByRole('list', { name: 'CF Barcelona starting XI', exact: true });
        const madrid = page.getByRole('list', { name: 'Real Madrid starting XI', exact: true });
        assert.equal(await barcelona.getByRole('listitem').count(), 11);
        assert.equal(await madrid.getByRole('listitem').count(), 11);
        await barcelona.getByText('Szegedi', { exact: true }).waitFor();
        await madrid.getByText('Hon', { exact: true }).waitFor();
        assert.equal(await madrid.getByText('Pont', { exact: true }).count(), 0);
        assert.equal(await read(barcelonaKey), null);
        await page.evaluate(words => { window.seasonArchiveWrites.words = words; }, barcelonaWords);
        await button('Manage Real Madrid').click();
        await checkStage(0);
        await page.evaluate(key => {
          const put = Storage.prototype.setItem;
          window.acceptHistoricalHalf = false;
          Storage.prototype.setItem = function(name, value) {
            if (this === localStorage && name === key && !window.acceptHistoricalHalf && JSON.parse(value).halves.length === 1) {
              window.refusedHistoricalHalf = value;
              return;
            }
            return put.call(this, name, value);
          };
        }, barcelonaKey);
        await button('Attack').click();
        await button('Play first half').click();
        await page.getByRole('status').filter({ hasText: 'This action could not be saved. Try again.' }).waitFor();
        await checkStage(0);
        assert.equal(await page.evaluate(() => window.refusedHistoricalHalf), barcelonaStages[1].bytes);
        await page.evaluate(() => { window.acceptHistoricalHalf = true; });
        await button('Play first half').click();
        await checkStage(1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openThirdRound();
        await checkStage(1);
        await button('Defend').click();
        await button('Play second half').click();
        await checkStage(2);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openThirdRound();
        await checkStage(2);
        await page.getByText(/^Recorded result CF Barcelona 7-2 Real Madrid/).waitFor();
        assert.equal(await read(murciaKey), murciaStages[2].bytes);
        assert.deepEqual(await data(), warmed);
        await button('Back to historical matches').click();
        await button('Back to Club Manager').click();
        console.log('PASS Spanish 1950-51 round 3 ' + width + 'px ' + asset + '. Eight replay choices, verified Hon and Szegedi, '
          + 'exact first-half refusal and retry, ' + barcelonaStageLabels.join(' / ') + ', archived 7-2 and earlier saves kept.');
      }

      await career.getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByRole('heading', { name: 'Everton', exact: true }).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
