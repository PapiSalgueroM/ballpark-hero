/** Exercise a saved 2025 Ulsan dugout and its actual 2026 advance in Soccer Career Slot 2. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const key = 'soccerCareerSave-slot-2';
const route = '/soccer-career?slot=2';
const pastSize = 20;
const currentSize = 12;
const clubName = 'Ulsan HD';
const league = 'K League 1';
const splitNote = 'The order only: the K League 1 splits into two groups late in the season, so no points here.';
const fixedTime = Date.parse('2026-12-12T15:00:00Z');
const control = process.env.KLEAGUE_DUGOUT_CONTROL || '';
assert(['', 'hold-20-places'].includes(control));

async function prepare() {
  const bundle = await build({
    stdin: {
      contents: 'export * as engine from "./src/lib/soccerCareerEngine"; export * as codec from "./src/lib/soccerCareerSave"; export { keyedStream, oddFormatFor } from "./src/lib/soccerCareerLeague"; export { SOCCER_CAREER_SAVE, resolveContinueSave } from "./src/data/continueSaves";',
      resolveDir: process.cwd(), loader: 'ts',
    },
    tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
  });
  const source = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const { engine, codec } = source;
  const clubs = engine.FALLBACK_CLUBS;
  const club = clubs.find(row => row.name === clubName);
  assert.equal(club?.league, league);
  assert.equal(clubs.filter(row => row.league === league).length, currentSize);
  const slot = source.resolveContinueSave(source.SOCCER_CAREER_SAVE, '?slot=2');
  assert.deepEqual([slot?.path, slot?.saveKey], [route, key]);
  const odd = source.oddFormatFor(league, 2026);
  assert.deepEqual([odd?.clubs, odd?.games, odd?.after], [12, 33, 5]);
  const realRandom = Math.random;
  try {
    Math.random = source.keyedStream('K League native earlier league field');
    const skills = { pace: 68, shooting: 68, passing: 68, dribbling: 68, defending: 68, physical: 68, reflexes: 68 };
    const player = engine.initCareer('Ulsan Dugout Fixture', 'South Korea', 'CM', '2025', skills, 68, 2025, clubs, null, 85);
    const manager = {
      ...player, retired: true, phase: 'manager_season', seasons: [{ ...player.seasons[0], year: 2024 }],
      managerState: { club: clubName, clubTier: club.tier, season: 0, trophies: 0, promotions: 0, seasonResults: [],
        league, nationalTeamOffer: false, managingNationalTeam: false },
    };
    const of2025 = engine.repairCareer(engine.advanceManagerSeason(manager, clubs));
    assert.equal(engine.managerNextSeasonYear(of2025), 2026);
    const historic = of2025.managerState.seasonResults[0];
    assert.deepEqual([historic.leagueSize, historic.knownRivals, historic.lineupUnknown], [pastSize, 0, true]);
    const encode = career => codec.serializeSoccerCareerSave(career, codec.SOCCER_CAREER_SAVE_VERSION);
    const decode = bytes => codec.decodeSoccerCareerSave(bytes).value;
    const original = encode(of2025);
    const otherSlot = encode(player);
    assert(codec.isSoccerCareerSave(decode(original)));
    assert.equal(JSON.stringify(decode(original).managerState.seasonResults[0]), JSON.stringify(historic));
    assert(Array.isArray(JSON.parse(original).managerState.seasonResults), 'The small fixture must use readable save bytes.');
    const preview = engine.advanceManagerSeason(decode(original), clubs).managerState.seasonResults[1];
    assert.deepEqual([preview.league, preview.leagueSize, preview.knownRivals], [league, currentSize, 11]);
    return { encode, decode, original, otherSlot, historic };
  } finally {
    Math.random = realRandom;
  }
}

const { encode, decode, original, otherSlot, historic } = await prepare();
console.log(JSON.stringify({ route, key, heldSize: historic.leagueSize, firstNewSeason: 2026, newSize: currentSize }));
if (!process.argv.includes('--fixture-only')) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const width = Number(process.env.WIDTH || 390);
  const port = Number(process.env.KLEAGUE_DUGOUT_PORT || 45345);
  const origin = 'http://127.0.0.1:' + port;
  const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
  assert(entry, 'Expected an exact Vite build.');
  const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
  let browser;
  try {
    for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
      if (attempt >= 49) throw new Error('Loopback build did not start.');
      await delay(200);
    }
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' },
        { name: 'rules-gate-seen:/soccer-career', value: '1' },
        { name: 'soccerCareerSave', value: otherSlot },
        { name: key, value: original },
      ] }] },
    });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.clock.setFixedTime(fixedTime);
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const asset = page.waitForResponse(origin + '/' + entry);
    await page.goto(origin + route);
    assert.equal((await asset).status(), 200);
    const admitted = page.locator('[data-soccer-admitted]');
    const advance = page.getByRole('button', { name: 'Next Manager Season', exact: true });
    const readSlot = (where = key) => page.evaluate(where => localStorage.getItem(where), where);
    const checkEarlier = bytes => {
      const rows = decode(bytes).managerState.seasonResults;
      assert.equal(JSON.stringify(rows[0]), JSON.stringify(historic));
      return rows;
    };
    const checkCurrent = row => {
      assert.equal(row?.leagueSize, currentSize, 'Current Ulsan saved field must have 12 places.');
      assert.deepEqual([row.club, row.league, row.knownRivals, row.sizeVerified], [clubName, league, 11, undefined]);
      assert.doesNotMatch(row.result, / of \d| points/);
    };
    await admitted.waitFor({ state: 'attached' });
    await page.getByRole('heading', { name: /Manager Career/ }).waitFor();
    assert.equal(checkEarlier(await readSlot()).length, 1);
    await advance.click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').managerState?.seasonResults.length === 2, key);
    const committed = await readSlot();
    const rows = checkEarlier(committed);
    assert.equal(rows.length, 2);
    checkCurrent(rows[1]);
    await page.getByText(splitNote, { exact: true }).waitFor();

    let reopened = committed;
    if (control) {
      const changed = decode(committed);
      changed.managerState.seasonResults[1].leagueSize = pastSize;
      reopened = encode(changed);
      assert.notEqual(reopened, committed);
      assert.deepEqual(checkEarlier(reopened)[1], { ...rows[1], leagueSize: pastSize });
      await page.evaluate(([key, reopened]) => localStorage.setItem(key, reopened), [key, reopened]);
    }
    await page.reload();
    await admitted.waitFor({ state: 'attached' });
    await page.getByText(splitNote, { exact: true }).waitFor();
    const actual = await readSlot();
    assert.equal(actual, reopened);
    const current = checkEarlier(actual)[1];
    if (control) {
      assert.equal(current.leagueSize, pastSize);
      assert.throws(() => checkCurrent(current), /Current Ulsan saved field must have 12 places/);
      console.log('Effective control: the reopened save retained the deliberately substituted 20-place current result.');
    } else {
      checkCurrent(current);
    }
    assert.equal(await readSlot('soccerCareerSave'), otherSlot);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ entry, width, clubName, currentField: current.leagueSize, namedRivals: current.knownRivals, earlierBytesExact: true, control }));
    await context.close();
  } finally {
    await browser?.close();
    if (server.exitCode === null) {
      const closed = once(server, 'exit');
      server.kill();
      await closed;
    }
  }
}
