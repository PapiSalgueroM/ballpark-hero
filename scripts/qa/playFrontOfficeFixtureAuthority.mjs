import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.FO_FIXTURE_PORT || 45298);
const site = 'http://127.0.0.1:' + port;
const { outputFiles } = await build({
  stdin: { contents: `
    import { initLeague } from './src/lib/frontOffice';
    import { initNhlLeague, NHL_FO_ROUNDS, runNhlFoPlayoffs } from './src/lib/nhlFrontOffice';
    const rng = () => 0.52;
    const nfl = { league: initLeague(rng), myTeam: 'SEA', phase: 'hub', titles: 0, seasonsPlayed: 0 };
    const firstGame = nfl.league.schedule.flat().find(game => game.home === 'SEA' || game.away === 'SEA');
    nfl.league.week = firstGame.week;
    const nhl = { league: initNhlLeague(rng), myTeam: 'BOS', phase: 'recap', titles: 0, seasonsPlayed: 1 };
    nhl.league.round = NHL_FO_ROUNDS;
    nhl.postseason = { ...runNhlFoPlayoffs(nhl.league, rng), gradeLine: 'Fixture season verdict' };
    nhl.league.champions.push({ season: nhl.league.season, team: nhl.postseason.champion });
    export const cases = [
      ['/front-office', 'front-office-save-v1', nfl, save => save.league.schedule.flat()
        .find(game => game.home === 'SEA' || game.away === 'SEA')],
      ['/nhl-front-office', 'nhl-front-office-save-v1', nhl, save => save.postseason.series[0]],
    ];
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { cases } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
let browser;

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(res => res.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built site did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const [route, key, saved, gameOf] of cases) {
    const sets = [{ mode: 'original', state: saved }];
    for (const mode of ['same club', 'third club']) {
      const state = structuredClone(saved);
      const game = gameOf(state);
      if (mode === 'same club') {
        game.away = game.home;
        game.winner = game.home;
      } else {
        game.winner = Object.keys(state.league.teams).find(club => club !== game.home && club !== game.away);
      }
      sets.push({ mode, state });
    }
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site, localStorage: [{ name: 'cookie-consent', value: 'essential' }] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(13000);
      await page.goto(site + '/robots.txt');
      for (const { mode, state } of sets) {
        const raw = JSON.stringify(state);
        await page.evaluate(({ storageKey, bytes }) => localStorage.setItem(storageKey, bytes), { storageKey: key, bytes: raw });
        await page.goto(site + route, { waitUntil: 'domcontentloaded' });
        const recovery = page.getByRole('alert').filter({ hasText: "We couldn't open this save." });
        if (mode === 'original') {
          const read = route === '/front-office'
            ? page.getByRole('button', { name: /Roster/ }).first()
            : page.getByText('Fixture season verdict', { exact: true }).first();
          await read.waitFor();
          assert.equal(await recovery.count(), 0);
        } else {
          await recovery.waitFor();
        }
        assert.ok(await page.evaluate(storageKey => localStorage.getItem(storageKey), key) === raw,
          route + ' rewrote an ' + mode + ' save while reading');
      }
      console.log(`${route} at ${width}px: accepted the original and held both refused saves byte for byte.`);
    } finally {
      await context.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
