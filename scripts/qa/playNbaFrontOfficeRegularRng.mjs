import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.NBA_ROUND_RNG_BUNDLE ?? process.env.NBA_DATE_ADVANCE_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const postseason = process.argv.includes('--postseason');
const control = process.env.NBA_ROUND_RNG_CONTROL ?? '';
assert(['', postseason ? 'ignore-postseason-version' : 'ignore-version'].includes(control));
const key = 'nba-front-office-save-v1';
const world = '00000000000000000000000000000001';
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const openPlay = page => page.getByText('Play', { exact: true }).click();
const roundButton = (page, round) => page.getByRole('button', { name: `Play Round ${round}`, exact: true });
const teamIds = league => Object.values(league.teams).flatMap(club => club.players.map(player => player.id));
const injuryIds = rounds => rounds.flatMap(round => round.injuryReport?.entries.map(([id]) => id) ?? []);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
async function play(width, run, raw) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(raw ? [{ name: key, value: raw }] : []),
    ] }] },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(key => {
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = values => {
        if (values instanceof Uint32Array && values.length === 4) {
          values.set([0, 0, 0, 1]);
          return values;
        }
        return random(values);
      };
      const set = Storage.prototype.setItem;
      window.nbaRoundRngProbe = { hold: false, attempts: [] };
      Storage.prototype.setItem = function (name, value) {
        if (name === key) {
          window.nbaRoundRngProbe.attempts.push(value);
          if (window.nbaRoundRngProbe.hold) return;
        }
        return set.call(this, name, value);
      };
    }, key);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(new URL('/nba-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await run(page);
  } finally {
    await context.close();
  }
}

async function regular(page, round) {
  await roundButton(page, round).click();
  await page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round + 1, { key, round });
}

async function draft(page) {
  await page.reload();
  await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
  await page.locator('[data-lottery-continue]').click();
  await page.locator('[data-gm-draft-staff]').click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.season === 2027, key);
  return read(page);
}

try {
  for (const width of [390, 1280]) {
    const opening = await play(width, async page => {
      await page.getByRole('button', { name: /Boston Celtics/ }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.round === 1, key);
      const fresh = JSON.parse(await read(page));
      assert.equal(fresh.worldId, world);
      assert.equal(fresh.league.regularRngVersion, 1, 'NBA_REGULAR_RNG_MARKER is required on the accepted new world.');
      if (postseason) assert.equal(fresh.league.postseasonRngVersion, 1, 'NBA_POSTSEASON_RNG_MARKER is required on the accepted new world.');
      assert.equal(fresh.league.regularCalendar.opening, '2026-10-20');
      assert(!teamIds(fresh.league).some(id => id.startsWith('nba-tipoff-')));
      if (control === 'ignore-version') delete fresh.league.regularRngVersion;
      if (control === 'ignore-postseason-version') delete fresh.league.postseasonRngVersion;
      return JSON.stringify(fresh);
    });

    const { ordinary, preFinal, recapRaw, rollover, earlierIds, reserveCount } = await play(width, async page => {
      await openPlay(page);
      await page.evaluate(() => {
        window.nbaRoundRngProbe.originalRandom = Math.random;
        Math.random = () => .84;
      });
      for (const round of [1, 2, 3]) await regular(page, round);
      const ordinary = await read(page);
      const ids = teamIds(JSON.parse(ordinary).league);
      const reserveCount = ids.filter(id => id.startsWith(`nba-tipoff-${world}-2026-`)).length;
      assert.equal(new Set(ids).size, ids.length);
      if (control === 'ignore-version') return { ordinary, reserveCount };
      await page.evaluate(() => { Math.random = window.nbaRoundRngProbe.originalRandom; });
      for (let round = 4; round < 20; round++) await regular(page, round);
      const preFinal = await read(page);
      if (postseason) await page.evaluate(() => { Math.random = () => .001; });
      await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'recap', key);
      const recapRaw = await read(page);
      const recap = JSON.parse(recapRaw);
      assert.equal(recap.postseason.series.length, 21);
      const earlierIds = injuryIds(recap.roundHistory.rounds);
      assert(earlierIds.length > 0, 'Check nonempty archived player identities.');
      if (control === 'ignore-postseason-version') return { ordinary, preFinal, recapRaw, earlierIds, reserveCount };
      const rollover = await draft(page);
      const next = JSON.parse(rollover);
      assert.equal(next.worldId, world);
      assert.equal(next.league.round, 1);
      assert.deepEqual(injuryIds(next.league.roundArchive[0].rounds), earlierIds);
      return { ordinary, preFinal, recapRaw, rollover, earlierIds, reserveCount };
    }, opening);

    if (postseason) {
      await play(width, async page => {
        await openPlay(page);
        await page.evaluate(() => { Math.random = () => .999; window.nbaRoundRngProbe.hold = true; });
        await page.getByRole('button', { name: 'Final stretch + playoffs', exact: true }).click();
        await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
        assert.equal(digest(await read(page)), digest(preFinal));
        assert.equal(await page.getByText(/win the 2026 title/).count(), 0);
        const [prepared] = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
        assert.equal(digest(prepared), digest(recapRaw), 'NBA_POSTSEASON_RNG_PARITY requires an exact committed recap across documents.');
        await page.evaluate(() => { window.nbaRoundRngProbe.hold = false; Math.random = () => .33; });
        await page.getByRole('button', { name: 'Retry save', exact: true }).click();
        await page.getByText(/win the 2026 title/).waitFor();
        const attempts = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
        assert.deepEqual(attempts.map(digest), [digest(recapRaw), digest(recapRaw)]);
        assert.equal(digest(await read(page)), digest(recapRaw));
        const recap = JSON.parse(recapRaw);
        assert.equal(recap.league.champions.at(-1).team, recap.postseason.champion);
        assert.equal(recap.roundHistory.rounds.length, 20);
        assert.equal(recap.league.cap, JSON.parse(preFinal).league.cap);
        const accepted = JSON.parse(await draft(page));
        assert.deepEqual(accepted.league.roundArchive[0], JSON.parse(rollover).league.roundArchive[0]);
        assert.equal(accepted.league.roundArchive[0].postseason.series.length, 21);
        console.log(`${width}px: exact ${recap.postseason.champion} recap and tax, 20 regular receipts, 21 playoff series, and matching archive ${digest(recapRaw)}.`);
      }, preFinal);
    }

    await play(width, async page => {
      await openPlay(page);
      await page.getByRole('combobox', { name: 'Advance through date' }).selectOption('3');
      await page.evaluate(() => { Math.random = () => .11; window.nbaRoundRngProbe.hold = true; });
      await page.getByRole('button', { name: 'Play through date', exact: true }).click();
      await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
      assert.equal(digest(await read(page)), digest(opening));
      const [first] = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
      assert.equal(digest(first), digest(ordinary), 'NBA_REGULAR_RNG_PARITY from the same pre-tipoff save must survive ambient draws.');
      assert(reserveCount > 20);
      await page.evaluate(() => { window.nbaRoundRngProbe.hold = false; Math.random = () => .96; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await roundButton(page, 4).waitFor();
      const attempts = await page.evaluate(() => window.nbaRoundRngProbe.attempts);
      assert.deepEqual(attempts.map(digest), [digest(ordinary), digest(ordinary)]);
      assert.equal(digest(await read(page)), digest(ordinary));
      console.log(`${width}px: pre-tipoff ordinary and dated paths kept ${reserveCount} stable minimum-player IDs and exact retry ${digest(ordinary)}.`);
    }, opening);

    const later = async random => play(width, async page => {
      await openPlay(page);
      await page.evaluate(value => { Math.random = () => value; }, random);
      await regular(page, 1);
      const raw = await read(page);
      const accepted = JSON.parse(raw);
      assert.equal(accepted.league.regularRngVersion, 1);
      assert.equal(accepted.league.regularCalendar.opening, '2027-10-20');
      assert.deepEqual(injuryIds(accepted.league.roundArchive[0].rounds), earlierIds);
      return raw;
    }, rollover);
    const next = await later(.29);
    assert.equal(digest(await later(.91)), digest(next));
    console.log(`${width}px: accepted 2027 Round 1 from two new documents and kept ${earlierIds.length} archived injury IDs with exact save ${digest(next)}.`);
  }
} finally {
  await browser.close();
}
