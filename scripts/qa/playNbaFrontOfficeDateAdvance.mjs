import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.NBA_DATE_ADVANCE_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const control = process.env.NBA_DATE_ADVANCE_CONTROL ?? '';
assert(['', 'accept-refused-write'].includes(control));
const key = 'nba-front-office-save-v1';
const digest = value => createHash('sha256').update(value).digest('hex');
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const openPlay = page => page.getByText('Play', { exact: true }).click();
const regular = (page, round) => page.getByRole('button', { name: `Play Round ${round}`, exact: true });
const waitRound = (page, round) => page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round, { key, round });
const datePicker = page => page.getByRole('combobox', { name: 'Advance through date' });
const playThrough = page => page.getByRole('button', { name: 'Play through date', exact: true });
const resetDraws = (page, injuryAt = -1) => page.evaluate(injuryAt => window.nbaDateProbe.resetDraws(injuryAt), injuryAt);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
async function play(width, callback, opening) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(opening ? [{ name: key, value: opening }] : []),
    ] }] },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(({ key, control }) => {
      const set = Storage.prototype.setItem;
      const nativeRandom = Math.random;
      window.nbaDateProbe = {
        hold: false, writes: [], draws: 0, clientDraws: 0,
        resetDraws(injuryAt) {
          let value = 41742;
          this.draws = 0;
          this.clientDraws = 0;
          Math.random = () => {
            // Supabase Auth lazily probes storage on the first recorded activity.
            // Keep its two storage-key draws outside the seeded game stream.
            if (new Error().stack?.split('\n')[2]?.includes('/assets/client-')) {
              this.clientDraws++;
              return nativeRandom();
            }
            value ^= value << 13;
            value ^= value >>> 17;
            value ^= value << 5;
            return this.draws++ === injuryAt ? .001 : .025 + .975 * ((value >>> 0) / 2 ** 32);
          };
        },
      };
      Storage.prototype.setItem = function (name, value) {
        if (name === key) {
          window.nbaDateProbe.writes.push(value);
          if (window.nbaDateProbe.hold && control !== 'accept-refused-write') return;
        }
        return set.call(this, name, value);
      };
    }, { key, control });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(new URL('/nba-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await callback(page);
  } finally {
    await context.close();
  }
}

try {
  for (const width of [390, 1280]) {
    const opening = await play(width, async page => {
      await page.getByRole('button', { name: /Boston Celtics/ }).click();
      await waitRound(page, 1);
      await openPlay(page);
      await resetDraws(page);
      await regular(page, 1).click();
      await waitRound(page, 2);
      const rest = page.getByRole('combobox', { name: 'Rest a starter' });
      await rest.selectOption({ index: 1 });
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.league.restPlan?.round === 2, key);
      const accepted = JSON.parse(await read(page));
      // Exercise a dated save from before the dedicated regular-season stream.
      delete accepted.league.regularRngVersion;
      return JSON.stringify(accepted);
    });

    const ordinary = await play(width, async page => {
      await openPlay(page);
      await resetDraws(page);
      for (const round of [2, 3, 4]) {
        await regular(page, round).click();
        await waitRound(page, round + 1);
      }
      return { raw: await read(page), ...await page.evaluate(() => {
        const { draws, clientDraws } = window.nbaDateProbe;
        return { draws, clientDraws };
      }) };
    }, opening);

    await play(width, async page => {
      await openPlay(page);
      await datePicker(page).waitFor();
      assert.equal(await datePicker(page).locator('option[value="4"]').textContent(), 'Mon 23 Nov · Round 4');
      assert.equal(await datePicker(page).locator('option[value="13"]').count(), 0, 'Keep the last open trade chance.');
      await datePicker(page).selectOption('4');
      assert.equal(await read(page), opening);
      await resetDraws(page);
      await page.evaluate(() => { window.nbaDateProbe.hold = true; });
      await playThrough(page).click();
      await page.waitForFunction(() => window.nbaDateProbe.writes.length === 1);
      assert.equal(digest(await read(page)), digest(opening), 'NBA_DATE_REFUSAL must keep the exact previous accepted bytes.');
      await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
      assert.equal(await page.getByRole('region', { name: 'Round results' }).count(), 0);
      const refused = await page.evaluate(() => window.nbaDateProbe.writes[0]);
      assert.equal(await page.evaluate(() => window.nbaDateProbe.draws), ordinary.draws);
      if (refused !== ordinary.raw) {
        const accepted = JSON.parse(ordinary.raw), prepared = JSON.parse(refused);
        const changed = Object.keys(accepted).filter(field => JSON.stringify(accepted[field]) !== JSON.stringify(prepared[field]));
        assert.fail(`The prepared batch differs from ordinary play in ${changed.join(', ') || 'serialization'}. ${digest(refused)} vs ${digest(ordinary.raw)}.`);
      }

      await page.evaluate(() => { window.nbaDateProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await waitRound(page, 5);
      await regular(page, 5).waitFor();
      assert.deepEqual((await page.evaluate(() => window.nbaDateProbe.writes)).map(digest), [digest(refused), digest(refused)]);
      assert.equal(digest(await read(page)), digest(refused));
      assert.equal(await page.evaluate(() => window.nbaDateProbe.draws), ordinary.draws);
      await page.reload();
      await openPlay(page);
      const results = page.getByRole('region', { name: 'Round results' });
      await results.getByRole('combobox', { name: 'Played round' }).selectOption('2');
      await results.getByText(/rested this round/).waitFor();
      await results.getByRole('combobox', { name: 'Played round' }).selectOption('4');
      assert.equal(await results.getByText(/rested this round/).count(), 0);
      assert.equal(await page.evaluate(() => window.nbaDateProbe.writes.length), 0);
      assert.equal(digest(await read(page)), digest(refused));
      const settled = JSON.parse(refused);
      assert.deepEqual(settled.roundHistory.rounds.map(row => row.round), [1, 2, 3, 4]);
      assert.equal(settled.league.teams.BOS.wins + settled.league.teams.BOS.losses, 16);
      assert.equal(settled.postseason, null);
      console.log(`${width}px: four accepted round tallies, 16 Boston games, ${ordinary.draws} matching game draws (${ordinary.clientDraws} separate client draws), rest only in Round 2, exact retry and reload ${digest(refused)}.`);
    }, opening);

    await play(width, async page => {
      const league = JSON.parse(ordinary.raw).league;
      const eligible = Object.values(league.teams).flatMap(club => club.players).filter(player => player.out === 0);
      const injured = league.teams.BOS.players.find(player => player.out === 0);
      const injuryDraw = eligible.findIndex(player => player.id === injured.id);
      assert(injuryDraw >= 0);
      await openPlay(page);
      await datePicker(page).selectOption('7');
      await resetDraws(page, injuryDraw);
      await playThrough(page).click();
      await waitRound(page, 6);
      await page.getByRole('status').getByText('Stopped after Round 5 for an injury.').waitFor();
      const accepted = JSON.parse(await read(page));
      const recorded = accepted.roundHistory.rounds.at(-1);
      assert.deepEqual([recorded.round, recorded.injuryReport.entries[0].slice(0, 2)], [5, [injured.id, injured.name]]);
      assert(recorded.injuryReport.entries[0][2] >= 1);
      await page.getByRole('region', { name: 'Round results' }).getByRole('list', { name: 'Recorded injuries' }).getByText(injured.name, { exact: false }).waitFor();
      console.log(`${width}px: date advance stopped at Round 5 with the accepted ${injured.name} injury and Round 6 awaiting play.`);
    }, ordinary.raw);

    const undated = JSON.parse(opening);
    delete undated.league.regularCalendar;
    await play(width, async page => {
      await openPlay(page);
      await regular(page, 2).waitFor();
      assert.equal(await datePicker(page).count(), 0);
      assert.equal(await read(page), JSON.stringify(undated));
    }, JSON.stringify(undated));
  }
} finally {
  await browser.close();
}
