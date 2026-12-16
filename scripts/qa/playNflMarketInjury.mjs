import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const key = 'front-office-save-v1';
const route = '/front-office';
const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.NFL_MARKET_INJURY_PORT || 45460));
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use loopback.');
const { outputFiles } = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { aiWeeklyMoves, initLeague, injuryPass, releasePlayer, runPlayoffs, simGame, type LeagueState } from './src/lib/frontOffice';
    import { isFrontOfficeSave } from './src/lib/frontOfficeSave';
    import { archiveNflRegularSeason } from './src/lib/nflRegularSeasonArchive';
    import { keyedRng } from './src/lib/keyedRng';
    const myTeam = 'ARI';
    function playWeek(league: LeagueState, rng: () => number) {
      const week = league.week - 1;
      league.schedule[week] = league.schedule[week].map(game => simGame(game, league.teams, rng));
      injuryPass(league.teams, rng);
      aiWeeklyMoves(league, myTeam, rng);
      league.week++;
    }
    const rng = keyedRng('market-injury-NFL-0');
    const league = initLeague(rng);
    while (league.week < 17) playWeek(league, rng);
    export const injured = league.teams[myTeam].players.find(player => player.name === 'Isaac Seumalo')!;
    const save = { league, myTeam, phase: 'hub', trust: 100, titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 };
    if (!isFrontOfficeSave(save, 'NFL', 17)) throw new Error('Active injury save refused');
    export const active = JSON.stringify(save);
    export function settleCut(bytes: string) {
      const held = JSON.parse(bytes);
      const close = keyedRng('market-injury-end-NFL-0');
      playWeek(held.league, close);
      const { rounds, champion } = runPlayoffs(held.league.teams, close);
      held.league.champions.push({ season: held.league.season, team: champion });
      const recap = { ...held, phase: 'recap', seasonsPlayed: 1, titles: Number(champion === myTeam),
        postseason: { rounds, champion, gradeLine: 'Saved season verdict' } };
      if (!isFrontOfficeSave(recap, 'NFL', 17)) throw new Error('Completed save refused');
      return { recap, archive: archiveNflRegularSeason(recap.league, recap.postseason, myTeam) };
    }
    const cut = JSON.parse(active);
    if (!releasePlayer(cut.league.teams[myTeam], cut.league.freeAgents, injured.id)) throw new Error('Active injury cut refused');
    export const fixture = settleCut(JSON.stringify(cut));`
  }, tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
});
const { active, injured, settleCut, fixture } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
assert.deepEqual([injured.age, injured.out], [32, 1]);
assert.equal(fixture.recap.league.freeAgents.find(player => player.id === injured.id).out, 1);
assert.equal(fixture.archive[0].weeks.flat().length, 272);
assert.equal(fixture.archive[0].playoffs.played.length, 13);
if (process.argv.includes('--fixture-only')) {
  console.log('Accepted simulated injury and market exit, 272 regular-season scores, 13 playoff scores.');
  process.exit(0);
}

const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const { chromium } = await import('../lib/playwrightLoader.mjs');
const control = process.env.NFL_MARKET_INJURY_CONTROL === 'remove-reset';
const failures = [];
const resetLoop = /for\(const ([\w$]+) of [\w$]+\.freeAgents\)[\w$]+\.has\(\1\)&&\(\1\.age\+=1,\1\.out=0\)/g;
let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(response => response.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The loopback server must serve the local build.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + route, value: '1' }, { name: key, value: active },
      ] }] } });
    let substituted = 0;
    try {
      await context.route('**/*', async request => {
        const url = new URL(request.request().url());
        if (url.origin !== site.origin) return request.abort();
        if (!control || !/^\/assets\/FrontOffice-[\w-]+\.js$/.test(url.pathname)) return request.continue();
        const response = await request.fetch();
        const code = await response.text();
        assert.equal([...code.matchAll(resetLoop)].length, 1, 'The control must match the actual NFL market reset once.');
        const changed = code.replace(resetLoop, (loop, player) => loop.replace(',' + player + '.out=0', ''));
        assert.notEqual(changed, code);
        substituted++;
        return request.fulfill({ response, body: changed });
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const button = name => page.getByRole('button', { name });
      const rosterRow = page.locator('[data-roster-row="' + injured.id + '"]');
      const marketRow = page.locator('[data-fa-row="' + injured.id + '"]');
      const load = () => page.reload({ waitUntil: 'domcontentloaded' });
      const watch = (label, fitted) => { if (!fitted) failures.push(width + 'px ' + label); };

      await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
      await button(/Roster 1 unavailable/).click();
      assert.match(await rosterRow.textContent(), /Isaac Seumalo \(out 1w\)/);
      assert.ok(await raw() === active);
      await rosterRow.getByRole('button', { name: /^Cut, / }).click();
      await rosterRow.getByRole('button', { name: 'Cut him', exact: true }).click();
      await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).league.freeAgents.some(p => p.id === id),
        { key, id: injured.id });
      const cut = await raw();
      assert.equal(JSON.parse(cut).league.freeAgents.find(p => p.id === injured.id).out, 1);
      await load();
      await button(/Free agency/).click();
      assert.ok(await marketRow.getByRole('button', { name: 'Sign', exact: true }).isDisabled());
      assert.ok(await raw() === cut);

      const { recap, archive } = settleCut(cut);
      const closed = JSON.stringify(recap);
      assert.deepEqual(archive, fixture.archive);
      assert.equal(recap.league.freeAgents.find(p => p.id === injured.id).out, 1);
      await page.evaluate(({ key, closed }) => localStorage.setItem(key, closed), { key, closed });
      await load();
      const draft = button(/^Go to the draft$/);
      await draft.waitFor();
      assert.ok(await raw() === closed);
      await draft.click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).phase === 'draft', key);
      for (let pick = 0; pick < 8; pick++) {
        const before = await raw();
        if (JSON.parse(before).league.season > recap.league.season) break;
        await page.locator('button[data-draft-prospect]').first().click();
        await button(/^Confirm draft$/).click();
        await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before, { key, before });
      }
      const accepted = await raw();
      const season = JSON.parse(accepted).league;
      const agent = season.freeAgents.find(p => p.id === injured.id);
      assert.deepEqual([season.season, season.week, agent?.age], [2027, 1, 33]);
      assert.deepEqual(season.regularSeasonArchive, archive);
      watch('opening market still marks the released player injured', agent.out === 0);
      await load();
      await button(/Free agency/).click();
      assert.match(await marketRow.textContent(), /33y/);
      assert.ok(await raw() === accepted);
      await marketRow.getByRole('button', { name: 'Sign', exact: true }).click();
      await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key)).league.teams.ARI.players.some(p => p.id === id),
        { key, id: injured.id });
      const signed = await raw();
      assert.deepEqual(JSON.parse(signed).league.regularSeasonArchive, archive);
      await load();
      await button(/Roster/).click();
      watch('opening roster still displays the old injury after signing', !(await rosterRow.textContent()).includes('(out'));
      assert.ok(await raw() === signed);
      await load();
      await page.getByRole('button').filter({ has: page.getByText('This week', { exact: true }) }).click();
      await page.getByRole('combobox', { name: 'Played week' }).selectOption('1');
      const scoreGrid = page.getByRole('region', { name: '2026 · Week 1 league scores', exact: true });
      assert.deepEqual(await scoreGrid.locator('div.grid > div').evaluateAll(rows =>
        rows.map(row => [row.firstElementChild.textContent, row.lastElementChild.textContent])),
      archive[0].weeks[0].map(([home, away, hs, as]) => [home + ' ' + hs, as + ' ' + away]));
      assert.ok(await raw() === signed && errors.length === 0);
      if (control) assert(substituted > 0, 'The actual changed asset must have loaded.');
      console.log(width + 'px active injury and accepted market/score bytes checked, opening timer ' + agent.out);
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
} finally {
  try { await browser?.close(); } finally { host?.kill(); }
}
