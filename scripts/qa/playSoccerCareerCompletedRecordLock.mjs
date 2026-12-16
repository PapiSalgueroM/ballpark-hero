import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';

// Generate fixtures first with --fixtures. Then serve the built app on loopback.
const inputPath = process.env.SC_ARCHIVE_INPUTS;
assert(inputPath, 'Set SC_ARCHIVE_INPUTS to the fixture receipt path.');
const bookKey = 'soccerCareerRecords:v1';
const archiveLock = 'dukb-career-save:' + bookKey;
const emptyBook = '{"version":1,"nextSequence":1,"records":[]}';
const routePath = '/soccer-career';
const slots = ['soccerCareerSave', 'soccerCareerSave-slot-2'];
const sha = value => createHash('sha256').update(value).digest('hex');

async function writeFixtures() {
  await import('../lib/seedRandom.mjs');
  const { build } = await import('esbuild');
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const bundle = await build({
    stdin: {
      contents: [
        "export { FALLBACK_CLUBS, initCareer, advanceYouthYear, acceptOffer, advanceProSeason, manualRetire, choosePostRetirement, repairCareer, getCareerTotals } from './src/lib/soccerCareerEngine';",
        "export { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from './src/lib/soccerCareerSave';",
      ].join('\n'),
      resolveDir: root,
    },
    bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
    alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) },
  });
  const source = bundle.outputFiles[0].contents;
  const engine = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const clubs = engine.FALLBACK_CLUBS;
  const skills = { pace: 61, shooting: 64, passing: 62, dribbling: 63, defending: 58, physical: 63, reflexes: 58 };
  const careers = ['Archive First Keeper', 'Archive Second Keeper'].map(name => {
    const youth = engine.initCareer(name, 'England', 'ST', '2020-24', skills, 62, 2020, clubs, null, 88);
    const offers = engine.advanceYouthYear(youth, clubs);
    const signed = engine.acceptOffer(offers, offers.pendingOffers[0]);
    assert.equal(signed.phase, 'playing');
    const played = engine.advanceProSeason(signed, clubs);
    const senior = played.seasons.at(-1);
    assert(senior.type === 'playing' && senior.apps > 0);
    const retired = engine.choosePostRetirement(engine.manualRetire(played), 'retire', clubs);
    const serialize = state => engine.serializeSoccerCareerSave(state, engine.SOCCER_CAREER_SAVE_VERSION);
    const repaired = engine.repairCareer(engine.parseSoccerCareerSave(serialize(retired)));
    const raw = serialize(repaired);
    const decoded = engine.parseSoccerCareerSave(raw);
    assert(engine.isSoccerCareerSave(decoded));
    assert.equal(decoded.phase, 'retired');
    assert.equal(decoded.retired, true);
    assert.equal(serialize(engine.repairCareer(decoded)), raw);
    return { name, raw, sha256: sha(raw), year: senior.year, goals: engine.getCareerTotals(decoded.seasons).goals,
      score: decoded.legacy.score };
  });
  assert.notEqual(careers[0].raw, careers[1].raw);
  writeFileSync(inputPath, JSON.stringify({ engine: sha(source), careers }) + '\n', { flag: 'wx' });
  console.log('Generated two distinct retired fixtures through the real engine and versioned save codec.');
}

async function runBrowser() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
  assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
  const { careers } = JSON.parse(readFileSync(inputPath, 'utf8'));
  assert.equal(careers.length, 2);
  assert.equal(new Set(careers.map(career => career.name)).size, 2);
  for (const { name, raw, sha256 } of careers) {
    const state = JSON.parse(raw);
    assert.deepEqual([state.playerName, state.retired, state.phase, sha(raw)], [name, true, 'retired', sha256]);
  }
  const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  try {
    for (const width of [390, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block',
        reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + routePath, value: '1' },
          { name: bookKey, value: emptyBook }, ...slots.map((name, i) => ({ name, value: careers[i].raw })),
        ] }] } });
      try {
        const lockPage = new URL('/__qa_soccer_archive', site).href;
        await context.route('**/*', route => new URL(route.request().url()).origin === site.origin &&
          ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
        await context.route(lockPage, route => route.fulfill({ contentType: 'text/html', body: '<title>Archive lock holder</title>' }));
        await fixtureFlagImages(context);
        await context.routeWebSocket('**/*', socket => socket.close());
        const owner = await context.newPage();
        await owner.goto(lockPage);
        const read = () => owner.evaluate(keys => keys.map(key => localStorage.getItem(key)), [bookKey, ...slots]);
        const sourceSlots = careers.map(career => career.raw);
        assert.deepEqual(await read(), [emptyBook, ...sourceSlots]);
        await owner.evaluate(name => new Promise((ready, reject) => {
          void navigator.locks.request(name, { mode: 'exclusive' }, () => new Promise(release => {
            window.releaseArchiveFixture = release;
            ready();
          })).catch(reject);
        }), archiveLock);

        const errors = [];
        const pages = await Promise.all(slots.map(() => context.newPage()));
        const checkAdmitted = async i => {
          await pages[i].locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
          await pages[i].locator('[data-soccer-record-status="kept"]').waitFor();
        };
        let entry;
        try {
          await Promise.all(pages.map(async (page, i) => {
            page.setDefaultTimeout(12000);
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(new URL(routePath + (i ? '?slot=2' : ''), site).href, { waitUntil: 'domcontentloaded' });
            const builtEntry = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
            assert(builtEntry);
            if (process.env.SC_ARCHIVE_BUNDLE) assert.equal(builtEntry, '/assets/' + process.env.SC_ARCHIVE_BUNDLE);
            if (entry) assert.equal(builtEntry, entry);
            entry = builtEntry;
            await page.locator('[data-career-player-row]').getByRole('heading', { name: careers[i].name }).waitFor();
          }));
          await owner.waitForFunction(async ({ archiveLock, bookKey, emptyBook }) => {
            const queue = await navigator.locks.query();
            return queue.pending.filter(lock => lock.name === archiveLock).length === 2 || localStorage.getItem(bookKey) !== emptyBook;
          }, { archiveLock, bookKey, emptyBook });
          const [archive, ...heldSources] = await read();
          assert.equal(archive === emptyBook, true, 'SC_COMPLETED_ARCHIVE_EXCLUSIVITY: a retired slot wrote while the shared archive lock was still held.');
          assert.deepEqual(heldSources, sourceSlots);
          const locks = await owner.evaluate(() => navigator.locks.query());
          const waiting = locks.pending.filter(lock => lock.name === archiveLock && lock.mode === 'exclusive');
          assert.equal(locks.held.filter(lock => lock.name === archiveLock && lock.mode === 'exclusive').length, 1);
          assert.equal(waiting.length, 2);
          assert.equal(new Set(waiting.map(lock => lock.clientId)).size, 2);
          assert(![...locks.held, ...locks.pending].some(lock => slots.some(slot => lock.name === 'dukb-soccer-save:' + slot)));
          for (const page of pages) assert.equal(await page.locator('[data-soccer-admitted]').count(), 0);
        } finally {
          await owner.evaluate(() => window.releaseArchiveFixture());
        }

        await Promise.all(pages.map((_, i) => checkAdmitted(i)));
        const [accepted, ...afterSlots] = await read();
        const book = JSON.parse(accepted);
        assert.deepEqual(afterSlots, sourceSlots);
        assert.equal(book.version, 1);
        assert.equal(book.nextSequence, 3);
        assert.equal(book.records.length, 2);
        assert.equal(new Set(book.records.map(record => record.key)).size, 2);
        assert.deepEqual(book.records.map(record => record.ackSequence).sort(), [1, 2]);
        for (const career of careers) {
          const row = book.records.find(record => record.profile[0] === career.name);
          assert(row);
          assert.deepEqual([row.firstYear, row.lastYear, row.goals, row.legacy.score],
            [career.year, career.year, career.goals, career.score]);
        }
        await Promise.all(pages.map(async (page, i) => {
          await page.reload({ waitUntil: 'domcontentloaded' });
          await checkAdmitted(i);
          await page.getByRole('button', { name: 'Past careers', exact: true }).click();
          const cards = page.locator('[data-past-career-record]');
          for (const career of careers) await cards.getByText(career.name, { exact: true }).waitFor();
          assert.equal(await cards.count(), 2);
        }));
        assert.deepEqual(await read(), [accepted, ...sourceSlots]);
        assert.deepEqual(errors, []);
        console.log(`PASS ${width}px ${entry}: 2 distinct native lock waiters, 2 saved cards, exact slots and archive through reload. Archive SHA256 ${sha(accepted)}.`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

if (process.argv.includes('--fixtures')) await writeFixtures();
else await runBrowser();
