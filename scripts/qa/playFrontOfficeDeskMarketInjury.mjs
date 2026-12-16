import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.FO_DESK_MARKET_INJURY_PORT || 45461));
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use loopback.');
const { outputFiles } = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { mlbMarketInjuryFixture, nhlMarketInjuryFixture } from './src/test/helpers/frontOfficeMarketInjuryFixtures';
    import { isFrontOfficeSave, isSavedFrontOfficePostseason } from './src/lib/frontOfficeSave';
    const make = ({ league, myTeam, gm, player, postseason }: ReturnType<typeof mlbMarketInjuryFixture> | ReturnType<typeof nhlMarketInjuryFixture>) => ({
      player,
      save: { league, myTeam, gm, postseason: { ...postseason, gradeLine: 'Saved season verdict' },
        phase: 'recap', titles: league.champions.filter(c => c.team === myTeam).length,
        seasonsPlayed: league.champions.length, trust: 100, draftClass: null, picksLeft: 0 },
    });
    export const fixtures = { mlb: make(mlbMarketInjuryFixture()), nhl: make(nhlMarketInjuryFixture()) };
    if (!isSavedFrontOfficePostseason(fixtures.mlb.save.postseason, fixtures.mlb.save.league, 'MLB')
      || !isFrontOfficeSave(fixtures.nhl.save, 'NHL', 20)) throw new Error('An actual completed save was refused.');
  ` }, tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
});
const { fixtures } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
assert.deepEqual([fixtures.mlb.player.age, fixtures.mlb.player.out, fixtures.mlb.player.years], [28, 2, 1]);
assert.deepEqual([fixtures.nhl.player.age, fixtures.nhl.player.out, fixtures.nhl.player.years], [31, 1, 1]);
if (process.argv.includes('--fixture-only')) {
  console.log('Both saved postseason brackets and genuinely injured expiring players were accepted.');
  process.exit(0);
}

const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const { chromium } = await import('../lib/playwrightLoader.mjs');
const control = process.env.FO_DESK_MARKET_INJURY_CONTROL === 'remove-reset';
const resetLoop = /for\(const ([\w$]+) of [\w$]+\.freeAgents\)\(!([\w$]+)\|\|\2\.has\(\1\)\)&&\(\1\.age\+=1,\2&&\(\1\.out=0\)\)/g;
const failures = [];
let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(response => response.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The loopback server must serve the exact local build.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const [sport, { save, player }] of Object.entries(fixtures)) {
    const route = '/' + sport + '-front-office';
    const key = sport + '-front-office-save-v1';
    const chunk = new RegExp('^/assets/' + (sport === 'mlb' ? 'Mlb' : 'Nhl') + 'FrontOffice-[\\w-]+\\.js$');
    const original = JSON.stringify(save);
    const { myTeam, league } = save;
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + route, value: '1' }, { name: key, value: original },
      ] }] } });
    let changes = 0;
    try {
      await context.route('**/*', async request => {
        const url = new URL(request.request().url());
        if (url.origin !== site.origin) return request.abort();
        if (!control || !chunk.test(url.pathname)) return request.continue();
        const response = await request.fetch();
        const code = await response.text();
        assert.equal([...code.matchAll(resetLoop)].length, 1, 'The reset control must match exactly once in ' + url.pathname);
        const changed = code.replace(resetLoop, (loop, row, market) => loop.replace(',' + market + '&&(' + row + '.out=0)', ''));
        assert.notEqual(changed, code);
        changes++;
        return request.fulfill({ response, body: changed });
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const reload = () => page.reload({ waitUntil: 'domcontentloaded' });
      const decision = () => page.locator('[data-resign-tile]').filter({ hasText: player.name });
      const watch = (label, actual) => { if (!actual) failures.push(route + ' at ' + width + 'px ' + label); };
      const peek = () => page.getByRole('button', { name: 'Go to the draft', exact: true });

      await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
      await peek().waitFor();
      assert.ok(await raw() === original, 'Reading the earlier recap keeps the original exact bytes.');
      await page.getByRole('button', { name: /Re-sign desk/ }).click();
      await decision().click();
      await page.getByRole('button', { name: /^Let him go\. He joins the free agent pool/ }).click();
      await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).gm.blocks.contracts.decisions.some(d =>
        d.id === id && d.kind === 'release'), { key, id: player.id });
      const declined = await raw();
      const advance = JSON.parse(declined);
      assert.deepEqual(advance.postseason, save.postseason);
      assert.equal(advance.league.teams[myTeam].players.find(p => p.id === player.id).out, player.out);
      await reload();
      await peek().waitFor();
      assert.ok(await raw() === declined, 'Reading the accepted decision keeps its exact bytes.');
      await page.evaluate(() => {
        let seed = 5217;
        Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) + 0.5) / 4294967296;
      });
      await peek().click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).phase === 'draft', key);
      for (let pick = 0; pick < 8; pick++) {
        const before = await raw();
        const draft = JSON.parse(before);
        if (draft.league.season > league.season) break;
        const labels = new Set(draft.draftClass.map(prospect => prospect.name));
        const available = page.getByRole('button').filter({ has: page.locator('span.block.font-bold, span.block.text-sm.font-bold') });
        const names = await available.evaluateAll(controls => controls.map(button => button.querySelector('span.block.font-bold, span.block.text-sm.font-bold')?.textContent));
        const name = names.find(label => labels.has(label));
        assert.ok(name, 'The built draft must offer an actual available prospect.');
        await page.getByRole('button').filter({ has: page.getByText(name, { exact: true }) }).click();
        await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before, { key, before });
      }
      const opened = await raw();
      const next = JSON.parse(opened);
      const agent = next.league.freeAgents.find(p => p.id === player.id);
      assert.deepEqual([next.league.season, next.league.round, agent?.age], [league.season + 1, 1, player.age + 1]);
      assert.deepEqual(next.league.champions, league.champions);
      watch('opening market retains a prior injury', agent.out === 0);
      await reload();
      await page.getByRole('button', { name: /Free agency/ }).click();
      const market = page.locator('[data-fa-row="' + player.id + '"]');
      if (sport === 'mlb') await page.getByRole('searchbox', { name: 'Search free agents' }).fill(player.name);
      assert.match(await market.textContent(), new RegExp(agent.age + 'y'));
      assert.ok(await raw() === opened, 'Browsing the new market must leave it exact.');
      await market.getByRole('button', { name: 'Sign', exact: true }).click();
      await page.waitForFunction(({ key, id, myTeam }) => JSON.parse(localStorage.getItem(key)).league.teams[myTeam].players.some(p =>
        p.id === id), { key, id: player.id, myTeam });
      const signed = await raw();
      assert.deepEqual(JSON.parse(signed).league.champions, league.champions);
      await reload();
      await page.getByRole('button').filter({ has: page.getByText('Roster', { exact: true }) }).click();
      const roster = await page.locator('[data-roster-row="' + player.id + '"]').textContent();
      assert.ok(roster.includes(player.name));
      watch('new roster still displays the prior injury', !/\((?:IL|out) \d+r\)/.test(roster));
      assert.ok(await raw() === signed, 'After signing, reloading the accepted roster must keep its bytes.');
      if (control) assert.ok(changes > 0, 'The changed asset must load in the actual route.');
      assert.deepEqual(errors, []);
      console.log(route + ' at ' + width + 'px: actual expired decision and draft accepted, market countdown ' + agent.out + ', exact replay bytes.');
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
} finally {
  try { await browser?.close(); } finally { host?.kill(); }
}
