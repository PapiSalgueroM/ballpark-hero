// Local, isolated replays. PORT=4173 node scripts/qa/soccerDecemberReports.mjs
// Pass --chromium for a second engine. Only use --published after approval.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { engine, saves } from './soccerBallotFixture.mjs';
import { modernOpening } from './clubManagerOpeningInjuries.mjs';

async function coventryHalf() {
  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      export * as cm from './src/lib/clubManager';
      export { turnOnNoSack } from './src/lib/clubManagerStart';
      export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
      export { keyedRng } from './src/lib/keyedRng';
    ` },
    platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  });
  const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const { cm } = game;
  const random = Math.random, now = Date.now;
  try {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('dec25|35');
    let s = modernOpening(game, 'Manchester United');
    for (let i = 0; i < 22; i++) {
      const turn = cm.playNextEntry(s);
      const live = turn.live;
      if (live && s.calendar[live.week].type === 'cup') {
        assert.equal(live.opponent, 'Coventry City');
        assert.equal(cm.FORMATIONS[live.oppFormationIndex].name, '4-4-2');
        assert.equal(s.resultLog.filter(row => row.competition === 'league').length, 7);
        return { key: cm.SAVE_KEY, names: live.oppXi.map(p => p.n),
          save: JSON.stringify({ ...turn.state, live: { ...live, minute: 45 } }) };
      }
      s = live ? cm.resumeMatch(turn.state).state : turn.state;
    }
    throw Error('Missing FA Cup tie');
  } finally {
    Math.random = random;
    Date.now = now;
  }
}

function playerSlots() {
  const clubs = engine.FALLBACK_CLUBS;
  const skills = { pace: 75, shooting: 91, passing: 88, dribbling: 86, defending: 71, physical: 89, reflexes: 86 };
  const youth = engine.initCareer('Nico Cruz', 'Spain', 'ST', '2020s', skills, 83, 2026, clubs, null, 99, null, null, 'Barcelona');
  const ready = engine.advanceYouthYear(youth, clubs, true);
  const start = engine.acceptOffer(ready, ready.pendingOffers.find(o => o.isHomegrown) ?? ready.pendingOffers[0]);
  const seasons = Array.from({ length: 24 }, (_, i) => ({
    type: 'playing', club: 'Barcelona', clubCountry: 'Spain', clubTier: 1, year: 2026 + i, age: 16 + i,
    apps: 40, goals: 35, assists: 12, cleanSheets: 9, rating: 8.7, yellowCards: 0, redCards: 0, ovr: 85,
    leagueTitle: true, domesticCup: true, championsLeague: i < 5, ballonDor: i < 20, ballonDorRank: i < 20 ? 1 : 2,
  }));
  const ceremony = engine.manualRetire({ ...start, seasons, age: 39, overall: 83, startingOverall: 99, peakOverall: 99 });
  // The old line capped the award points after three wins.
  ceremony.legacy = engine.calculateLegacy({ ...ceremony, seasons: seasons.map((s, i) => ({ ...s, ballonDor: i < 3 })) });
  assert.equal(ceremony.legacy.score, 84);
  const rival = { name: 'Tom Torres', nationality: 'Argentina', position: 'ST', club: 'River Plate', clubTier: 1,
    overall: 94, careerGoals: 110, careerAssists: 40, careerApps: 170, leagueTitles: 2, championsLeagues: 2,
    worldCups: 0, ballonDors: 0, intCaps: 20, intGoals: 12, marketValue: 70, age: 23, retired: false };
  const stale = { id: 107, title: 'Rival Wins Champions League', description: 'You were eliminated in the semis.',
    consequence: 'Morale -5', emoji: '⭐' };
  const event = { ...start, seasons: seasons.slice(0, 8), age: 23, overall: 89, rival,
    rivalCreated: true, phase: 'rivalry_event', pendingRivalryEvent: stale };
  assert.ok(saves.isSoccerCareerSave(ceremony) && saves.isSoccerCareerSave(event));
  return { ceremony, event };
}

const source = process.argv.includes('--published') ? 'https://douknowball.com' : 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const origin = 'https://december-check.invalid';
const cup = await coventryHalf();
const { ceremony, event } = playerSlots();
const chrome = process.argv.includes('--chromium');
const browser = await (chrome ? chromium : webkit).launch({
  executablePath: chrome ? process.env.CHROME_PATH : process.env.WEBKIT_PATH, timeout: 120000,
});
const files = new Map();
async function file(path) {
  const response = await fetch(source + path, { redirect: 'error', signal: AbortSignal.timeout(45000) });
  assert.ok(response.ok, path);
  if (/^\/assets\/(index|SoccerCareer|ClubManager|soccerCareerEngine|clubManager)-[\w-]+\.js$/.test(path)) console.log(path);
  return { body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') };
}
async function replay(name, slot, check) {
  const phone = name === 'ceremony', manager = name === 'cup';
  const key = manager ? cup.key : 'soccerCareerSave';
  const value = manager ? cup.save : saves.serializeSoccerCareerSave(slot, 1);
  const path = manager ? '/club-manager' : '/soccer-career';
  const viewport = phone ? { width: 328, height: 554 } : { width: 1080, height: 758 };
  const context = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, deviceScaleFactor: phone ? 3 : 2,
    serviceWorkers: 'block', timezoneId: phone ? 'Europe/Stockholm' : 'America/Edmonton',
    locale: phone ? 'sv-SE' : 'en-CA', reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value },
    ] }] },
  });
  const errors = [];
  try {
    await context.routeWebSocket('**/*', s => s.close());
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url()), asset = url.pathname;
      if (url.origin !== origin || req.method() !== 'GET'
        || (asset !== path && !/^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(asset))) return route.abort();
      if (!files.has(asset)) files.set(asset, file(asset));
      try { await route.fulfill(await files.get(asset)); }
      catch (error) { errors.push(String(error)); await route.abort().catch(() => {}); }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + path + (manager ? '' : '?view=saves'), { waitUntil: 'domcontentloaded' });
    if (manager) await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
    else await page.getByRole('link', { name: 'Resume slot 1' }).tap();
    await check(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    console.log(name, viewport, 'passed');
  } finally { await context.close(); }
}

try {
  await replay('ceremony', ceremony, async page => {
    await page.getByText(/15 Ballon d.Or wins guarantee/).first().scrollIntoViewIfNeeded();
    const text = await page.locator('body').innerText();
    assert.match(text, /GOAT/);
    assert.match(text, /100\s*\/100/);
    await page.getByRole('button', { name: /Retire and Enjoy Life/ }).tap();
    await page.locator('[data-beat="score"]').waitFor();
    assert.match(await page.locator('[data-beat="score"]').innerText(), /100\s*\/100/);
    assert.match(await page.locator('body').innerText(), /Ballon d.Or record \(20 wins\)/);
  });
  await replay('rival', event, async page => {
    const notice = page.getByText(/story didn't check out/).first();
    await notice.scrollIntoViewIfNeeded();
    assert.doesNotMatch(await page.locator('body').innerText(), /You were eliminated in the semis|Rival Wins Champions League/i);
    await page.getByRole('button', { name: /^Continue/ }).first().tap();
    await notice.waitFor({ state: 'hidden' });
    await page.waitForFunction(old => localStorage.getItem('soccerCareerSave') !== old, saves.serializeSoccerCareerSave(event, 1));
    const saved = saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    assert.notEqual(saved.phase, 'rivalry_event');
    assert.equal(saved.morale, event.morale);
    assert.equal(saved.rival.championsLeagues, 2);
  });
  await replay('cup', null, async page => {
    await page.getByRole('button', { name: /Resume match/i }).first().tap();
    await page.getByRole('button', { name: 'Starting XIs' }).tap();
    await page.getByRole('tab', { name: /Coventry/ }).tap();
    const rows = await page.locator('[data-cm-halftime-player]').allInnerTexts();
    assert.equal(rows.length, 11);
    cup.names.forEach((name, i) => assert.ok(rows[i].includes(name), name));
  });
} finally { await browser.close(); }
