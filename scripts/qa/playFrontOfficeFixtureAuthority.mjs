import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.FO_FIXTURE_PORT || 45298);
const site = 'http://127.0.0.1:' + port;
const scope = process.env.FO_FIXTURE_SCOPE || 'nfl-nhl';
assert(['nfl-nhl', 'postseason', 'nfl-nhl-scores'].includes(scope), 'Unknown Front Office fixture scope.');
const postseason = scope === 'postseason';
const scored = scope === 'nfl-nhl-scores';
const { outputFiles } = await build({
  stdin: { contents: `
    import { initLeague, REGULAR_WEEKS, runPlayoffs, simGame } from './src/lib/frontOffice';
    import { nflTell } from './src/lib/frontOfficeGameDay';
    import { initNhlLeague, NHL_FO_ROUNDS, runNhlFoPlayoffs, simNhlRound } from './src/lib/nhlFrontOffice';
    import { initMlbLeague, MLB_ROUNDS, runMlbPlayoffs, simMlbRound } from './src/lib/mlbFrontOffice';
    import { initNbaLeague, NBA_ROUNDS, runNbaPlayoffs, simRound } from './src/lib/nbaFrontOffice';
    import { keyedRng } from './src/lib/keyedRng';

    function playedSeason(sport) {
      const rng = keyedRng('front office fixture integrity forwarded ' + sport);
      const mlb = sport === 'mlb';
      const league = mlb ? initMlbLeague(rng) : initNbaLeague(rng);
      const myTeam = Object.keys(league.teams)[0];
      for (let round = 1; round <= (mlb ? MLB_ROUNDS : NBA_ROUNDS); round += 1) {
        league.round = round;
        if (mlb) simMlbRound(league, myTeam, rng);
        else simRound(league, myTeam, rng);
      }
      const playoffs = mlb ? runMlbPlayoffs(league, rng) : runNbaPlayoffs(league, rng);
      league.champions.push({ season: league.season, team: playoffs.champion });
      return { league, myTeam, phase: 'recap', titles: Number(myTeam === playoffs.champion), seasonsPlayed: 1,
        draftClass: null, picksLeft: 0, postseason: { ...playoffs, gradeLine: 'Fixture season verdict' } };
    }

    function scoredFixtures() {
      const footballDraw = keyedRng('NFL classic owned saved fixture');
      const football = initLeague(footballDraw);
      let opener;
      for (let week = 1; week <= REGULAR_WEEKS; week += 1) {
        football.week = week;
        football.schedule[week - 1] = football.schedule[week - 1].map(game =>
          nflTell(simGame(game, football.teams, footballDraw), football.teams, football.season, 'Week ' + week).game);
        if (week === 1) opener = { league: { ...structuredClone(football), week: 2 }, myTeam: 'SEA',
          phase: 'hub', titles: 0, seasonsPlayed: 0 };
      }
      const { rounds, champion } = runPlayoffs(football.teams, footballDraw);
      const toldRounds = rounds.map(round => ({ ...round, games: round.games.map(game =>
        nflTell(game, football.teams, football.season, round.name).game) }));
      football.champions.push({ season: football.season, team: champion });
      const footballRecap = { league: football, myTeam: 'SEA', phase: 'recap', titles: Number(champion === 'SEA'),
        seasonsPlayed: 1, draftClass: null, picksLeft: 0, postseason: { rounds: toldRounds, champion, gradeLine: 'Fixture season verdict' } };

      const hockeyDraw = keyedRng('NHL classic owned saved fixture');
      const hockey = initNhlLeague(hockeyDraw);
      for (let round = 1; round <= NHL_FO_ROUNDS; round += 1) {
        hockey.round = round;
        simNhlRound(hockey, 'BOS', hockeyDraw);
      }
      const cup = runNhlFoPlayoffs(hockey, hockeyDraw);
      hockey.champions.push({ season: hockey.season, team: cup.champion });
      const hockeyRecap = { league: hockey, myTeam: 'BOS', phase: 'recap', titles: Number(cup.champion === 'BOS'),
        seasonsPlayed: 1, draftClass: null, picksLeft: 0, postseason: { ...cup, gradeLine: 'Fixture season verdict' } };

      return [
        ['/front-office', 'front-office-save-v1', opener, save => save.league.schedule[0][0]],
        ['/front-office', 'front-office-save-v1', footballRecap,
          save => save.postseason.rounds.find(round => round.name === 'Super Bowl').games[0]],
        ['/nhl-front-office', 'nhl-front-office-save-v1', hockeyRecap,
          save => save.postseason.series.find(series => series.name === 'Stanley Cup Final')],
      ];
    }

    const rng = () => 0.52;
    const nfl = { league: initLeague(rng), myTeam: 'SEA', phase: 'hub', titles: 0, seasonsPlayed: 0 };
    const firstGame = nfl.league.schedule.flat().find(game => game.home === 'SEA' || game.away === 'SEA');
    nfl.league.week = firstGame.week;
    const nhl = { league: initNhlLeague(rng), myTeam: 'BOS', phase: 'recap', titles: 0, seasonsPlayed: 1 };
    nhl.league.round = NHL_FO_ROUNDS;
    nhl.postseason = { ...runNhlFoPlayoffs(nhl.league, rng), gradeLine: 'Fixture season verdict' };
    nhl.league.champions.push({ season: nhl.league.season, team: nhl.postseason.champion });
    export const cases = ${postseason} ? ['mlb', 'nba'].map(sport => [
      '/' + sport + '-front-office', sport + '-front-office-save-v1', playedSeason(sport),
      save => save.postseason.series.find(series => series.name === (sport === 'mlb' ? 'World Series' : 'NBA Finals')),
    ]) : ${scored} ? scoredFixtures() : [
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
    const recap = saved.phase === 'recap';
    const football = route === '/front-office';
    let modes = ['same club', 'third club'];
    if (postseason) modes = ['partial', 'reversed winner', 'wrong total', 'wrong champion'];
    if (scored && !recap) modes = ['reversed winner', 'unplayed points'];
    if (scored && recap) modes = ['empty recap', 'reversed winner', ...(football ? ['tied box', 'unplayed recap game'] : ['wrong total'])];
    for (const mode of modes) {
      const state = structuredClone(saved);
      const game = gameOf(state);
      assert(game, 'Every control needs the original fixture.');
      if (mode === 'same club') {
        game.away = game.home;
        game.winner = game.home;
      } else if (mode === 'third club') {
        game.winner = Object.keys(state.league.teams).find(club => club !== game.home && club !== game.away);
      } else if (mode === 'partial') {
        state.postseason.series = state.postseason.series.filter(series => series !== game);
      } else if (mode === 'empty recap') {
        if (football) state.postseason.rounds = [];
        else state.postseason.series = [];
      } else if (mode === 'unplayed points') {
        const pending = state.league.schedule[1][0];
        assert.equal(pending.winner, '');
        assert.equal(pending.homeScore + pending.awayScore, 0);
        pending.homeScore = 3;
      } else if (mode === 'tied box') {
        assert.notEqual(game.homeScore, game.awayScore);
        game.awayScore = game.homeScore;
      } else if (mode === 'unplayed recap game') {
        assert.notEqual(game.winner, '');
        Object.assign(game, { homeScore: 0, awayScore: 0, winner: '' });
      } else if (mode === 'wrong total') {
        const total = game.winner === game.home ? 'homeWins' : 'awayWins';
        assert.equal(game[total], 4);
        game[total] -= 1;
      } else {
        const loser = game.winner === game.home ? game.away : game.home;
        assert(game.winner === game.home || game.winner === game.away);
        if (recap) assert.equal(game.winner, state.postseason.champion);
        if (mode === 'wrong champion') state.postseason.champion = loser;
        else game.winner = loser;
      }
      assert.notDeepEqual(state, saved, 'The fixture change must alter the original save.');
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
        const recovery = page.getByRole('alert').filter({
          hasText: postseason ? 'This save has inconsistent postseason results. It is still stored.' : "We couldn't open this save.",
        });
        if (mode === 'original' || mode === 'partial' || mode === 'empty recap') {
          const read = recap
            ? page.getByText('Fixture season verdict', { exact: true }).first()
            : page.getByRole('button', { name: /Roster/ }).first();
          await read.waitFor();
          assert.equal(await recovery.count(), 0);
        } else {
          await recovery.waitFor();
        }
        assert.ok(await page.evaluate(storageKey => localStorage.getItem(storageKey), key) === raw,
          route + ' rewrote an ' + mode + ' save while reading');
        if (scored && !recap && mode === 'original') {
          await page.getByRole('button', { name: /This week/i }).click();
          await page.getByRole('button', { name: 'Play Week 2', exact: true }).waitFor();
          const scores = page.getByRole('region', { name: 'Week 1 league scores', exact: true });
          await scores.waitFor();
          const rendered = await scores.locator('div.grid > div').evaluateAll(rows =>
            rows.map(row => [row.firstElementChild.textContent, row.lastElementChild.textContent]));
          assert.deepEqual(rendered, saved.league.schedule[0].map(game => [
            `${game.home} ${game.homeScore}`, `${game.awayScore} ${game.away}`,
          ]));
          assert.equal(await page.evaluate(storageKey => localStorage.getItem(storageKey), key), raw);
        }
        if (scored && recap && mode === 'original') {
          const game = gameOf(saved);
          const [home, away] = football ? [game.homeScore, game.awayScore] : [game.homeWins, game.awayWins];
          const final = page.locator('[data-verdict-reveal] p').filter({ hasText: football ? /^Super Bowl:/ : /^Cup Final:/ });
          await final.waitFor();
          assert((await final.innerText()).endsWith(Math.max(home, away) + '-' + Math.min(home, away)));
        }
        if ((postseason || scored) && recap && mode === 'original') {
          await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
          await page.waitForFunction(storageKey => JSON.parse(localStorage.getItem(storageKey)).phase === 'draft', key);
          const draft = await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)), key);
          assert.deepEqual(gameOf(draft), gameOf(saved));
          assert.equal(draft.postseason.champion, saved.postseason.champion);
          const damagedDraft = structuredClone(draft);
          const final = gameOf(damagedDraft);
          final.winner = final.winner === final.home ? final.away : final.home;
          assert.notEqual(final.winner, gameOf(draft).winner);
          sets.push({ mode: 'reversed draft winner', state: damagedDraft });
        }
      }
      if (postseason) {
        console.log(`${route} at ${width}px: original reached the draft, the partial recap opened, and four contradictory saves stayed byte for byte.`);
      } else if (scored) {
        const covered = recap ? 'reached the draft and reopened the empty recap' : 'opened the scored week and its upcoming fixtures';
        const refused = sets.filter(({ mode }) => mode !== 'original' && mode !== 'empty recap').length;
        console.log(`${route} at ${width}px: ${covered}, ${refused} contradictory saves stayed byte for byte.`);
      } else {
        console.log(`${route} at ${width}px: accepted the original and held both refused saves byte for byte.`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
