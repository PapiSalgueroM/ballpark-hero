import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert.equal(site.protocol, 'http:');
assert.equal(site.hostname, '127.0.0.1');
const widths = (process.env.WIDTHS ?? '320,390,1280').split(',').map(Number);
const predecessor = process.argv.includes('--check-october-entry');
const rounds = [
  {
    title: 'Spanish First Division round 4 · 1 October 1950',
    cards: [
      'Real Murcia vs CF Barcelona', 'Real Valladolid Deportivo vs Atlético de Madrid', 'Real Santander vs Atlético de Bilbao',
      'Celta de Vigo vs Sevilla FC', 'CD Málaga vs Deportivo de La Coruña', 'RCD Español vs CD Alcoyano',
      'Real Sociedad vs UD Lérida', 'Real Madrid vs Valencia CF',
    ],
    selected: 'Real Madrid vs Valencia CF', managed: 'Valencia CF', known: 'Molowny', conflict: 'Montalvo',
    archive: 'Real Madrid 3-2 Valencia CF', fixture: 'spain-1950-round-4-real-madrid',
    words: [0x19501001, 0x524d4144, 0x56414c45, 4], refuseHalf: 1,
  },
  {
    title: 'Spanish First Division round 5 · 8 October 1950',
    cards: [
      'Real Murcia vs Real Valladolid Deportivo', 'Atlético de Madrid vs Real Santander', 'Atlético de Bilbao vs Celta de Vigo',
      'Sevilla FC vs CD Málaga', 'Deportivo de La Coruña vs RCD Español', 'CD Alcoyano vs Real Sociedad',
      'UD Lérida vs Real Madrid', 'CF Barcelona vs Valencia CF',
    ],
    selected: 'Atlético de Bilbao vs Celta de Vigo', managed: 'Celta de Vigo', known: 'Garay', conflict: 'Celaya',
    archive: 'Atlético de Bilbao 9-4 Celta de Vigo', fixture: 'spain-1950-round-5-atletico-de-bilbao',
    words: [0x19501008, 0x42494c42, 0x43454c54, 5], refuseHalf: 2,
  },
];
const root = fileURLToPath(new URL('../../', import.meta.url));
const source = buildSync({
  stdin: { resolveDir: root, contents: `
    import { leanCareer, startCareer } from './src/lib/clubManager';
    import {
      beginHistoricalMatch, historicalMatchProgress, historicalMatchSaveKey, playHistoricalPeriod, readHistoricalMatch,
      SPAIN_1950_MATCH, SPAIN_1950_SECOND_ROUND_MATCHES, SPAIN_1950_THIRD_ROUND_MATCHES, SPAIN_1950_FOURTH_ROUND_MATCHES,
      SPAIN_1950_FIFTH_ROUND_MATCHES,
    } from './src/lib/clubManagerHistoricalMatch';
    import { SAVE_KEY, SLOTS_INDEX_KEY } from './src/lib/clubManagerSaveKeys';
    const previous = [SPAIN_1950_MATCH, SPAIN_1950_SECOND_ROUND_MATCHES[1], SPAIN_1950_THIRD_ROUND_MATCHES[7]];
    export const saves = [
      [SAVE_KEY, JSON.stringify(leanCareer(startCareer('Everton')))],
      [SLOTS_INDEX_KEY, JSON.stringify({v: 1, active: 1})],
      ...previous.map(fixture => {
        const match = playHistoricalPeriod(beginHistoricalMatch('d'.repeat(32), 'home', fixture), 0, 'attack');
        return [historicalMatchSaveKey(fixture), JSON.stringify(match)];
      }),
    ];
    export const expected = ${JSON.stringify(rounds.map(({ fixture, words }) => ({ fixture, seed: words.map(n => n.toString(16).padStart(8, '0')).join('') })))}.map(test => {
      const fixture = [...SPAIN_1950_FOURTH_ROUND_MATCHES, ...SPAIN_1950_FIFTH_ROUND_MATCHES].find(match => match.id === test.fixture);
      const kickoff = beginHistoricalMatch(test.seed, 'away', fixture);
      const half = playHistoricalPeriod(kickoff, 0, 'attack');
      const full = playHistoricalPeriod(half, 1, 'defend');
      const stages = [kickoff, half, full].map(match => {
        const bytes = JSON.stringify(match);
        return { ...historicalMatchProgress(match, fixture), bytes, valid: !!readHistoricalMatch(bytes, fixture) };
      });
      return { key: historicalMatchSaveKey(fixture), stages };
    });
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false,
  tsconfig: root + 'tsconfig.app.json',
});
const { saves, expected } = await import('data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
for (const [i, { stages }] of expected.entries()) {
  assert(stages.every(stage => stage.valid));
  assert.equal(stages[0].home + '-' + stages[0].away, '0-0');
  assert.notEqual(stages[2].home + '-' + stages[2].away, i === 0 ? '3-2' : '9-4');
}
if (process.argv.includes('--fixture-only')) {
  console.log(expected.map(({ key, stages }) => key + ': ' + stages.map(stage => stage.home + '-' + stage.away).join(' / ')).join('\n'));
  process.exit(0);
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, hasTouch: width < 500, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, ...saves.map(([name, value]) => ({ name, value })),
      ] }] },
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(() => {
        const { getRandomValues } = crypto;
        crypto.getRandomValues = function(values) {
          const words = window.octoberReplayWords;
          if (words && values instanceof Uint32Array && words.length === values.length) {
            values.set(words);
            window.octoberReplayWords = null;
            return values;
          }
          return getRandomValues.call(this, values);
        };
      });
      const page = await context.newPage();
      page.setDefaultTimeout(16000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
      const raw = key => page.evaluate(name => localStorage.getItem(name), key);
      const readOld = () => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), saves.map(([key]) => key));
      const menu = () => button(/^Historical matches\b/).click();
      const open = async (round, match = round.selected) => {
        await menu();
        const disclosure = page.getByText(round.title, { exact: true });
        await disclosure.click();
        assert.deepEqual(await disclosure.locator('..').getByRole('button').allTextContents(), round.cards);
        await button(match).click();
        await page.getByRole('heading', { name: match, exact: true }).waitFor();
      };

      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      const entry = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert.ok(entry);
      if (process.env.SPAIN_1950_OCTOBER_BUNDLE) assert.equal(entry, '/assets/' + process.env.SPAIN_1950_OCTOBER_BUNDLE);
      await page.getByTestId('cm-slot-1').getByText('Everton', { exact: true }).waitFor();
      const older = await readOld();
      assert.equal(JSON.parse(older[0]).clubName, 'Everton');
      assert.deepEqual(older.slice(1), saves.slice(1).map(([, value]) => value));
      if (predecessor) {
        await menu();
        await page.getByText('Spanish First Division round 3 · 24 September 1950', { exact: true }).waitFor();
        assert.equal(await page.getByText(rounds[0].title, { exact: true }).count(), 1, 'CM_1950_OCTOBER_1_ENTRY_MISSING');
        continue;
      }

      await open(rounds[1], 'Atlético de Madrid vs Real Santander');
      await page.getByText(/Ortega replaced Juanito in goal for Real Santander at 81 minutes/).waitFor();
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();

      for (const [i, round] of rounds.entries()) {
        const { key, stages } = expected[i];
        const check = async stage => {
          const result = stages[stage];
          await page.getByText(result.home + '-' + result.away + ' · ' + result.label, { exact: true }).waitFor();
          assert.equal(await raw(key), result.bytes);
        };
        await open(round);
        assert.equal(await raw(key), null);
        await page.getByText('Original starting lineups', { exact: true }).click();
        const [home] = round.selected.split(' vs ');
        const list = page.getByRole('list', { name: home + ' starting XI', exact: true });
        await list.getByText(round.known, { exact: true }).waitFor();
        assert.equal(await list.getByText(round.conflict, { exact: true }).count(), 0);
        assert.equal(await list.getByRole('listitem').count(), 11);
        if (i === 1) await page.getByText(/Lobato replaced Simón in goal for Celta de Vigo at 20 minutes/).waitFor();
        await page.evaluate(words => { window.octoberReplayWords = words; }, round.words);
        await button('Manage ' + round.managed).click();
        await check(0);
        for (const half of [1, 2]) {
          const play = button(half === 1 ? 'Play first half' : 'Play second half');
          await button(half === 1 ? 'Attack' : 'Defend').click();
          if (half === round.refuseHalf) {
            await page.evaluate(({ key, half }) => {
              const put = Storage.prototype.setItem;
              window.octoberAllowSave = false;
              Storage.prototype.setItem = function(name, value) {
                if (this === localStorage && name === key && !window.octoberAllowSave && JSON.parse(value).halves.length === half) {
                  window.octoberRefusedBytes = value;
                  return;
                }
                return put.call(this, name, value);
              };
            }, { key, half });
            await play.click();
            await page.getByRole('status').filter({ hasText: 'This action could not be saved. Try again.' }).waitFor();
            await check(half - 1);
            assert.equal(await page.evaluate(() => window.octoberRefusedBytes), stages[half].bytes);
            await page.evaluate(() => { window.octoberAllowSave = true; });
          }
          await play.click();
          await check(half);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await open(round);
          await check(half);
        }
        const archive = page.getByRole('link', { name: 'Match archive', exact: true });
        assert.ok((await archive.locator('..').innerText()).startsWith('Recorded result ' + round.archive + '.'));
        if (i === 1) assert.equal(await raw(expected[0].key), expected[0].stages[2].bytes);
        assert.deepEqual(await readOld(), older);
        assert.deepEqual(errors, []);
        await button('Back to historical matches').click();
        await button('Back to Club Manager').click();
        console.log(width + 'px ' + entry + ' ' + round.title + ': eight cards, recorded ' + round.archive
          + ', refused half ' + round.refuseHalf + ', exact retry and reopen with past saves intact');
      }
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByRole('heading', { name: 'Everton', exact: true }).waitFor();
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
