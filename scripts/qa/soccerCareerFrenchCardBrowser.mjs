// Start from a real signed career. Every action in the selected fixture goes
// through the built page, including both pauses and save restoration.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { game, clubs } from './soccerCareerSerieA.mjs';
import { startFrenchSeason, sumCards } from './soccerCareerFrenchCards.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
function opening(year, round) {
  const now = Date.now, rng = Math.random;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  try {
    let c = startFrenchSeason(year);
    const act = action => { c = game.advanceCareerPlayedLeague(c, clubs, action); };
    const view = () => game.readPendingPlayedLeague(c);
    for (let i = 1; i < round; i++) {
      act({ kind: 'round' });
      const { pending, defensePending, roundsPlayed } = view();
      if (pending || defensePending) act({ kind: pending ? 'goal' : 'defense', id: (pending ?? defensePending).id, choice: 'fast' });
      else assert.equal(roundsPlayed, i);
    }
    const { nextOwn: match, table } = view();
    assert.equal(match.round, round);
    assert.ok(!match.cards);
    const save = game.serializeSoccerCareerSave(c, 1);
    const fixture = match.id;
    act({ kind: 'kickoff', fixture });
    while (view().live.stop) act({ kind: 'match-call', id: view().live.stop.id, choice: 'fast', fixture });
    const { bookings, appearance } = view().live;
    act({ kind: 'whistle', fixture });
    const final = view().rounds[round - 1].matches.find(m => m.id === fixture);
    assert.deepEqual(sumCards(bookings), final.cards);
    return { save, match, bookings, appearance, final, table };
  } finally { Date.now = now; Math.random = rng; }
}

const browser = await engine.launch({ timeout: 150000,
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }) });
try {
  // A dismissal on 45, a game without an appearance, a 90th minute booking.
  for (const [year, round, width, height, minutes] of [
    [2005, 11, 320, 568, [6, 17, 34, 43, 45, 69, 77]],
    [2016, 1, 328, 554, [44, 84, 87]],
    [2012, 26, 1366, 768, [8, 12, 15, 41, 59, 90]],
  ]) {
    const { save, match, bookings, appearance, final, table } = opening(year, round);
    assert.deepEqual(bookings.map(b => b.minute), minutes);
    assert.equal(!appearance, year === 2016);
    const touch = width < 400;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    await context.addInitScript(raw => {
      if (localStorage.getItem('fixture')) return;
      localStorage.setItem('fixture', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('seasonCentre:help', '1');
      localStorage.setItem('soccerCareerSave', raw);
    }, save);
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const button = name => page.getByRole('button', { name, exact: true });
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap(); else await el.press('Enter');
    };
    const raw = () => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
    const view = async () => game.readPendingPlayedLeague(game.parseSoccerCareerSave(await raw()));
    const resume = async () => {
      await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: 'Resume slot 1' }));
      await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
    };
    const capture = async (el, name) => {
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await el.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (width === 320 && process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '-320.png' });
    };
    const clock = page.locator('[data-live-minute]');
    const lines = root => root.locator('[data-league-bookings]');
    const tally = async (root, minute) => {
      const values = await lines(root).locator('strong').evaluateAll(nodes => nodes.map(n => Number(n.lastChild.textContent)));
      const visible = bookings.filter(b => b.minute <= minute);
      const { home, away } = sumCards(visible);
      assert.deepEqual(values, [home.yellow, away.yellow, home.red, away.red]);
      return visible.map(b => b.minute + '′' + match[b.side] + (b.colour === 'red' ? ' · Red card' : ' · Yellow card'));
    };
    const inspect = async minute => {
      assert.equal(await clock.getAttribute('data-live-minute'), String(minute));
      const labels = await tally(clock, minute);
      const feed = await clock.locator('ol[aria-live] li').allTextContents();
      assert.deepEqual(feed.filter(text => / · (Yellow|Red) card$/.test(text)), labels.reverse());
      assert.deepEqual((await view()).table, table);
    };
    const report = async name => {
      const box = page.locator('[data-team-card-report]');
      await press(box.locator('summary'));
      const labels = await tally(box, 90);
      assert.deepEqual(await box.locator('li').allTextContents(), labels);
      assert.ok(await box.locator('summary').evaluate(el => el.offsetHeight >= 44));
      await capture(box, name);
    };
    try {
      await resume();
      await press(page.locator('[data-live-kickoff]'));
      await press(button('Pause'));
      await inspect(Number(await clock.getAttribute('data-live-minute')));
      await press(button('Match speed 1×'));
      await press(button('Match speed 2×'));
      await press(button('Resume'));
      let calls = 0;
      for (let step = 0; step < 5; step++) {
        const action = clock.getByRole('button', { name: /^(Let it play|Start second half|Confirm result)$/ });
        await action.waitFor();
        const minute = Number(await clock.getAttribute('data-live-minute'));
        const label = await action.innerText();
        await inspect(minute);
        if (label === 'Start second half') {
          assert.equal(minute, 45);
          await capture(lines(clock), 'half');
        } else if (label === 'Confirm result') {
          assert.equal(minute, 90);
          await capture(lines(clock), 'full');
          await press(action);
          break;
        } else {
          calls++;
          if (calls === 1) {
            await resume();
            await clock.getByRole('button', { name: 'Let it play' }).waitFor();
            await inspect(minute);
          }
        }
        await press(action);
        await action.waitFor({ state: 'hidden' });
      }
      assert.equal(calls, appearance ? 2 : 0);
      await page.locator('[data-team-card-report]').waitFor();
      await resume();
      await report('matchday');
      const after = await view();
      assert.equal(after.roundsPlayed, round);
      assert.deepEqual(after.rounds[round - 1].matches.find(m => m.id === match.id), final);
      const unchanged = await raw();
      await press(button('Fixtures'));
      await press(page.getByText('Your match report', { exact: true }));
      await report('fixture');
      await press(button('Table'));
      const points = after.table.find(t => t.club === after.club).discipline.points;
      await page.getByText('League cards · ' + after.club + ' · ' + points + ' pts', { exact: true }).waitFor();
      assert.equal(await raw(), unchanged);
      assert.deepEqual(errors, []);
      console.log(engine.name(), year, width, match.home, match.away, calls, 'calls. Half, full, reload and two reports matched', minutes.join(','), 'points', points);
    } catch (err) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(0, 1350));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
