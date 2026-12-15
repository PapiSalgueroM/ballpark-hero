import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve the candidate with hostLikeServer. EUROPEAN_CUP_1960_BUNDLE pins its entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const route = new URL('/club-manager', site).href;
const final = 'Real Madrid vs Eintracht Frankfurt';
const spainMatch = 'Atlético de Bilbao vs Atlético de Madrid';
const spainKey = 'dukb-cm-historical-match-v1';
const cupKey = spainKey + ':european-cup-1960-final';
const archive = 'https://datencenter.dfb.de/en/data-center/champions-league/1959-1960/0/real-madrid-eintracht-frankfurt-649669';
const lineups = {
  'Real Madrid': ['Rogelio Domínguez · Goalkeeper', 'Marquitos', 'José Santamaría', 'Pachín', 'José María Vidal', 'José María Zárraga',
    'Canario', 'Luis del Sol', 'Alfredo Di Stéfano', 'Ferenc Puskás', 'Francisco Gento'],
  'Eintracht Frankfurt': ['Egon Loy · Goalkeeper', 'Friedel Lutz', 'Hans-Walter Eigenbrodt', 'Hermann Höfer', 'Hans Weilbächer',
    'Dieter Stinka', 'Richard Kreß', 'Dieter Lindner', 'Erwin Stein', 'Alfred Pfaff', 'Erich Meier'],
};

const root = fileURLToPath(new URL('../../', import.meta.url));
const setup = buildSync({
  stdin: { resolveDir: root, contents: `
    import { leanCareer, startCareer } from './src/lib/clubManager';
    import { packCareerPairs } from './src/lib/clubManagerParkedSave';
    import { parkedKey, SAVE_KEY, SLOTS_INDEX_KEY } from './src/lib/clubManagerSaveKeys';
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

function scenario(lastWord, regulation, extraTime) {
  const words = [0x19600518, 0x48414d50, 0x4652414e, lastWord];
  const seed = words.map(word => word.toString(16).padStart(8, '0')).join('');
  const kickoff = { version: 1, fixtureId: 'european-cup-1960-final', seed, managed: 'away', halves: [] };
  const level = { ...kickoff, halves: [{ tactic: 'attack', home: regulation[0], away: regulation[1] }] };
  const settled = { ...level, halves: [...level.halves, { tactic: 'balanced', home: extraTime[0], away: extraTime[1] }] };
  return { words, kickoff, level, settled };
}

const win = scenario(6, [0, 2], [0, 1]);
const draw = scenario(4, [1, 3], [1, 1]);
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
        const state = window.europeanFinalProbe = { words: null, refuse: false, refused: [] };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === key && state.refuse) {
            state.refused.push(bytes);
            return;
          }
          set.call(this, name, bytes);
        };
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = values => {
          if (state.words && values instanceof Uint32Array && values.length === state.words.length) {
            values.set(state.words);
            state.words = null;
            return values;
          }
          return random(values);
        };
      }, cupKey);

      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const button = name => page.getByRole('button', { name, exact: true });
      const score = value => page.getByText(value, { exact: true }).waitFor();
      const bytes = key => page.evaluate(key => localStorage.getItem(key), key);
      const ordinary = () => page.evaluate(keys => keys.map(key => [key, localStorage.getItem(key)]), keys);
      const archiveLink = page.getByRole('link', { name: 'Match archive', exact: true });
      const openMatch = async name => {
        await page.getByRole('button', { name: /^Historical matches\b/ }).click();
        await page.getByRole('heading', { name: 'Historical matches', exact: true }).waitFor();
        await button(name).click();
        await page.getByRole('heading', { name, exact: true }).waitFor();
      };
      const reopenFinal = async () => {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await openMatch(final);
      };
      const startFinal = async ({ words, kickoff }) => {
        await page.evaluate(words => { window.europeanFinalProbe.words = words; }, words);
        await button('Manage Eintracht Frankfurt').click();
        await score('3-1 · Half-time');
        assert.equal(await bytes(cupKey), JSON.stringify(kickoff));
        assert.equal(await button('Play extra time').count(), 0);
        assert.equal(await button('Play first half').count(), 0);
        assert.equal(await archiveLink.count(), 0);
      };

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const asset = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(asset, 'The European final needs a built entry.');
      if (process.env.EUROPEAN_CUP_1960_BUNDLE) assert.equal(asset, '/assets/' + process.env.EUROPEAN_CUP_1960_BUNDLE);
      assert.equal(await bytes(keys[0]), null);
      await openMatch(final);
      await page.getByText('18 May 1960 · Hampden Park, Glasgow · European Cup final', { exact: true }).waitFor();
      await page.getByText(/either club at neutral Hampden Park/).waitFor();
      await page.getByText('Original starting lineups', { exact: true }).click();
      for (const [side, names] of Object.entries(lineups)) {
        const list = page.getByRole('list', { name: side + ' starting XI', exact: true });
        assert.deepEqual(await list.getByRole('listitem').allTextContents(), names);
      }
      assert.equal(await bytes(cupKey), null);
      await startFinal(win);
      assert.equal(await bytes(spainKey), null);

      await page.evaluate(saves => { for (const [key, value] of saves) localStorage.setItem(key, value); }, saves);
      await page.reload({ waitUntil: 'domcontentloaded' });
      for (const [slot, club] of [[1, 'Everton'], [2, 'Arsenal']]) {
        await page.getByTestId('cm-slot-' + slot).getByText(club, { exact: true }).waitFor();
      }
      const warmedSaves = await ordinary();
      assert.equal(JSON.parse(warmedSaves[0][1]).clubName, 'Everton');
      assert.deepEqual(warmedSaves.slice(1), saves.slice(1));
      await openMatch(spainMatch);
      await button('Manage Atlético de Bilbao').click();
      await score('0-0 · Kickoff');
      await button('Play first half').click();
      await page.getByText(/^\d+-\d+ · Half-time$/).waitFor();
      const spainHalf = await bytes(spainKey);
      assert.equal(JSON.parse(spainHalf).halves.length, 1);
      assert.equal(await bytes(cupKey), JSON.stringify(win.kickoff));

      await button('Back to historical matches').click();
      await button(final).click();
      await score('3-1 · Half-time');
      await button('Attack').click();
      await button('Play second half').click();
      await score('3-3 · Level after 90 minutes');
      assert.equal(await bytes(cupKey), JSON.stringify(win.level));

      await reopenFinal();
      await score('3-3 · Level after 90 minutes');
      assert.equal(await bytes(cupKey), JSON.stringify(win.level));
      await page.evaluate(() => { window.europeanFinalProbe.refuse = true; });
      await button('Play extra time').click();
      await page.getByText('This action could not be saved. Try again.', { exact: true }).waitFor();
      await score('3-3 · Level after 90 minutes');
      assert.equal(await archiveLink.count(), 0);
      assert.equal(await bytes(cupKey), JSON.stringify(win.level));
      const refused = await page.evaluate(() => {
        window.europeanFinalProbe.refuse = false;
        return window.europeanFinalProbe.refused;
      });
      assert.deepEqual(refused, [JSON.stringify(win.settled)]);
      await button('Play extra time').click();
      await score('3-4 · After extra time');
      assert.equal(await bytes(cupKey), refused[0]);

      await reopenFinal();
      await score('3-4 · After extra time');
      assert.equal(await bytes(cupKey), JSON.stringify(win.settled));
      assert.equal(await archiveLink.getAttribute('href'), archive);
      assert.match(await archiveLink.locator('..').innerText(), /^Recorded result Real Madrid 7-3 Eintracht Frankfurt\./);
      await button('Play another replay').click();
      await startFinal(draw);
      await button('Attack').click();
      await button('Play second half').click();
      await score('4-4 · Level after 90 minutes');
      assert.equal(await bytes(cupKey), JSON.stringify(draw.level));
      await button('Balanced').click();
      await button('Play extra time').click();
      await score('5-5 · Replay required');
      await reopenFinal();
      await score('5-5 · Replay required');
      assert.equal(await bytes(cupKey), JSON.stringify(draw.settled));
      assert.equal(await button('Play extra time').count(), 0);
      assert.match(await archiveLink.locator('..').innerText(), /^Recorded result Real Madrid 7-3 Eintracht Frankfurt\./);

      await button('Back to historical matches').click();
      await button(spainMatch).click();
      await button('Play second half').waitFor();
      assert.equal(await bytes(spainKey), spainHalf);
      await button('Back to historical matches').click();
      await button('Back to Club Manager').click();
      assert.deepEqual(await ordinary(), warmedSaves);
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.getByRole('heading', { name: 'Everton', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log('PASS European Cup 1960 ' + width + 'px ' + asset + '. Hampden and 22 starters, 3-1 halftime, tied 90 reload, '
        + 'refused extra time and identical retry, 3-4 and 5-5 replay-required reloads, archived 7-3 separate, 1950 and regular saves intact.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
