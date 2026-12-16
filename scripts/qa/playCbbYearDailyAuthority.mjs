/** Verify the completed Daily survives a held CBB opening and an obsolete Year Reveal. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const date = '2026-12-12';
const stamp = Date.parse(date + 'T15:00:00Z');
const programs = [1, 2].map(number => ({
  id: 'fixture-campus-' + number, school_name: 'Fixture Campus ' + number, common_names: [],
  vibe_word: 'Vibe ' + number, region_hint: 'Region ' + number, conference_hint: 'Conference ' + number,
  tournament_hint: 'Tournament ' + number, championships_hint: 'Championships ' + number, mascot_hint: 'Mascot ' + number,
}));
const answer = programs[1];
const finish = { puzzle_date: date, clues_used: 1, score: 1000, guessed: true, mode: 'daily' };
const yearAnswer = 1980;
const button = (page, name) => page.getByRole('button', { name });
const raw = (page, key) => page.evaluate(key => localStorage.getItem(key), key);

function cbbResponse(url) {
  if (url.pathname === '/rest/v1/cbb_daily') {
    assert.equal(url.searchParams.get('puzzle_date'), 'eq.' + date);
    return [{ program_id: answer.id }];
  }
  if (url.pathname === '/rest/v1/cbb_programs') {
    const id = url.searchParams.get('id');
    if (!id) {
      assert.equal(url.searchParams.get('order'), 'id.asc');
      return programs;
    }
    assert.equal(id, 'eq.' + answer.id);
    return answer;
  }
  return [];
}

async function verifyFixtures() {
  const { PostgrestClient } = await import('@supabase/postgrest-js');
  const { build } = await import('esbuild');
  const stub = new PostgrestClient('https://fixture.invalid/rest/v1', {
    fetch: async url => new Response(JSON.stringify(cbbResponse(new URL(url)))),
  });
  const catalog = await stub.from('cbb_programs').select('*').order('id', { ascending: true });
  const daily = await stub.from('cbb_daily').select('program_id').eq('puzzle_date', date).maybeSingle();
  const program = await stub.from('cbb_programs').select('*').eq('id', daily.data?.program_id).single();
  assert.deepEqual([catalog.data, daily.data, program.data], [programs, { program_id: answer.id }, answer]);
  const bundle = await build({
    stdin: { contents: 'export { getDailyGuessTheYearPuzzle } from "./src/data/guessTheYearPuzzles"; export { dedupePrograms } from "./src/lib/cbbPrograms";', resolveDir: process.cwd(), loader: 'ts' },
    tsconfig: 'tsconfig.app.json', platform: 'node', format: 'esm', bundle: true, write: false,
  });
  const source = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  assert.deepEqual(source.dedupePrograms(catalog.data).programs.map(program => program.id), programs.map(program => program.id));
  assert.notEqual(programs[Number(date.replaceAll('-', '')) % programs.length].id, answer.id, 'Curated answer must differ from fallback.');
  const RealDate = Date;
  try {
    globalThis.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [stamp])); }
      static now() { return stamp; }
    };
    assert.equal(source.getDailyGuessTheYearPuzzle().year, yearAnswer);
  } finally {
    globalThis.Date = RealDate;
  }
  console.log(JSON.stringify({ date, curatedCbb: program.data.id, fallbackCbb: programs[0].id, yearAnswer }));
}

async function setupContext(browser, origin, width, slug, respond) {
  const key = slug + '-daily-' + date;
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' },
      { name: 'rules-gate-seen:/' + slug, value: '1' },
    ] }] },
  });
  await context.clock.setFixedTime(stamp);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      assert.equal(request.method(), 'GET');
      return route.continue();
    }
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'authorization,apikey,content-type,x-client-info',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    return route.fulfill({ status: 200, headers, json: await respond(request, url) });
  });
  return { context, key };
}

async function open(context, origin, slug, entry, errors, obsoleteKey = null) {
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  if (obsoleteKey) {
    await page.addInitScript(key => {
      window.dailyProbe = { writes: 0 };
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (address, value) {
        if (this === localStorage && address === key) window.dailyProbe.writes++;
        return write.call(this, address, value);
      };
      // Keep the older screen open so its next actual action must consult storage.
      window.addEventListener('storage', event => {
        if (event.key === key) event.stopImmediatePropagation();
      }, true);
    }, obsoleteKey);
  }
  const loaded = page.waitForResponse(origin + '/' + entry);
  await page.goto(origin + '/' + slug);
  assert.equal((await loaded).status(), 200);
  return page;
}

async function maskAccepted(page, key, accepted, older) {
  await page.evaluate(({ key, accepted, older }) => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (address) {
      const stored = read.call(this, address);
      if (this !== localStorage || address !== key || stored !== accepted) return stored;
      window.dailyProbe.masked = true;
      Storage.prototype.getItem = read;
      return older;
    };
  }, { key, accepted, older });
}

async function assertReplaced(older, observer, key, accepted) {
  await observer.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').gameStatus === 'playing', key);
  assert.deepEqual(await older.evaluate(() => window.dailyProbe), { writes: 1, masked: true });
  assert.notEqual(await raw(observer, key), accepted);
  return JSON.parse(await raw(observer, key));
}

async function cbb(browser, origin, width, entry, errors, fault) {
  const slug = 'guess-cbb-team';
  const ranking = [];
  let waiting;
  let curatedReads = 0;
  let requested;
  let release;
  const arrived = new Promise(resolve => { requested = resolve; });
  const held = new Promise(resolve => { release = resolve; });
  const { context, key } = await setupContext(browser, origin, width, slug, async (request, url) => {
    if (request.method() === 'POST' && url.pathname === '/rest/v1/cbb_scores') ranking.push(request.postDataJSON());
    if (request.method() !== 'GET') return [];
    if (waiting && request.frame().page() === waiting) {
      if (url.pathname === '/rest/v1/cbb_daily') { requested(); await held; }
      if (url.pathname === '/rest/v1/cbb_programs' && url.searchParams.get('id')) curatedReads++;
    }
    return cbbResponse(url);
  });
  try {
    waiting = await open(context, origin, slug, entry, errors, key);
    await button(waiting, /Daily Challenge/).click();
    await Promise.race([arrived, delay(10000, undefined, { ref: false }).then(() => { throw new Error('The earlier CBB request did not start.'); })]);
    assert.equal(await raw(waiting, key), null);

    const winner = await open(context, origin, slug, entry, errors);
    await button(winner, /Daily Challenge/).click();
    await winner.getByRole('textbox', { name: 'Search college basketball programs' }).fill(answer.school_name);
    await button(winner, /Fixture Campus 2$/).click();
    await winner.getByText(/Guessed in 1 clue: 1,000 pts/).first().waitFor();
    const accepted = await raw(winner, key);
    const result = JSON.parse(accepted);
    assert.deepEqual(result.puzzle, {
      id: answer.id, school_name: answer.school_name, common_names: [],
      clues: [answer.vibe_word, answer.region_hint, answer.conference_hint, answer.tournament_hint, answer.championships_hint, answer.mascot_hint],
    });
    assert.deepEqual([result.v, result.date, result.revealedClues, result.guesses, result.gameStatus, result.score],
      [1, date, 1, [answer.school_name], 'won', 1000]);
    for (let attempt = 0; ranking.length === 0 && attempt < 50; attempt++) await delay(100);
    assert.deepEqual(ranking, [finish]);
    if (fault) await maskAccepted(waiting, key, accepted, null);
    release();

    if (fault) {
      const replaced = await assertReplaced(waiting, winner, key, accepted);
      assert.deepEqual([replaced.puzzle.id, replaced.date, replaced.score], [answer.id, date, 0]);
    } else {
      await waiting.getByText(/Guessed in 1 clue: 1,000 pts/).first().waitFor();
      assert.equal(await raw(winner, key), accepted);
      assert.deepEqual(await waiting.evaluate(() => window.dailyProbe), { writes: 0 });
    }
    assert.equal(curatedReads, 1);
    assert.deepEqual(ranking, [finish]);
    console.log(JSON.stringify({ slug, heldRequest: true, puzzle: answer.id, score: 1000, exactRecord: !fault, rankingPosts: ranking.length, fault }));
  } finally {
    release();
    await context.close();
  }
}

async function year(browser, origin, width, entry, errors, fault) {
  const slug = 'guess-the-year';
  const { context, key } = await setupContext(browser, origin, width, slug, () => []);
  try {
    const older = await open(context, origin, slug, entry, errors, key);
    const reveal = button(older, /^Reveal next clue/);
    await reveal.waitFor();
    const before = await raw(older, key);
    assert.deepEqual(JSON.parse(before), { year: yearAnswer, revealedClues: 1, guesses: [], gameStatus: 'playing', score: 0, v: 1, date });
    const winner = await open(context, origin, slug, entry, errors);
    await older.evaluate(() => { window.dailyProbe.writes = 0; });
    await button(winner, 'Guess 2000').click();
    await button(winner, 'Back ten years').click();
    await button(winner, 'Back ten years').click();
    await button(winner, 'Guess 1980').click();
    await winner.getByText(/You scored 800 points!/).first().waitFor();
    const accepted = await raw(winner, key);
    assert.deepEqual(JSON.parse(accepted), { year: yearAnswer, revealedClues: 2, guesses: [2000, yearAnswer], gameStatus: 'won', score: 800, v: 1, date });
    if (fault) await maskAccepted(older, key, accepted, before);
    await reveal.click();

    if (fault) {
      const replaced = await assertReplaced(older, winner, key, accepted);
      assert.deepEqual([replaced.year, replaced.date, replaced.revealedClues, replaced.guesses, replaced.score],
        [yearAnswer, date, 2, [], 0]);
    } else {
      await older.getByText(/You scored 800 points!/).first().waitFor();
      assert.deepEqual(await older.evaluate(() => window.dailyProbe), { writes: 0 });
      assert.equal(await raw(winner, key), accepted);
      await winner.reload();
      await winner.getByText(/You scored 800 points!/).first().waitFor();
      assert.equal(await raw(winner, key), accepted);
    }
    console.log(JSON.stringify({ slug, guesses: [2000, yearAnswer], score: 800, exactRecord: !fault, fault }));
  } finally {
    await context.close();
  }
}

async function run() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const width = Number(process.env.WIDTH || 390);
  const port = Number(process.env.CBB_YEAR_DAILY_PORT || 45344);
  const control = process.env.CBB_YEAR_DAILY_CONTROL || '';
  assert(['', 'mask-cbb', 'mask-year'].includes(control));
  const origin = 'http://127.0.0.1:' + port;
  const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
  assert(entry, 'Expected an exact Vite build.');
  const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
  const errors = [];
  let browser;
  try {
    for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
      if (attempt >= 49) throw new Error('Loopback build did not start.');
      await delay(200);
    }
    browser = await chromium.launch({ headless: true });
    console.log(JSON.stringify({ entry, width, date, control }));
    if (control !== 'mask-year') await cbb(browser, origin, width, entry, errors, control === 'mask-cbb');
    if (control !== 'mask-cbb') await year(browser, origin, width, entry, errors, control === 'mask-year');
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    if (server.exitCode === null) {
      const closed = once(server, 'exit');
      server.kill();
      await closed;
    }
  }
}

if (process.argv.includes('--fixture-only')) await verifyFixtures();
else await run();
