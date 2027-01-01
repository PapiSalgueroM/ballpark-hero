// Point PORT at a local build. Run once with Chromium and again with --webkit.
// Begin on matchday one. The browser earns and serves the ban using real controls.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { act, clubs, saves, view } from './soccerCareerSpanishFixture.mjs';
import { fastSpanishAction, openSpanishSeason, signSpanishPlayer } from './soccerCareerSpanishDiscipline.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'soccerCareerSave';
const sizes = new Map([[320, 568], [390, 844], [1080, 758], [1366, 768]]);
const widths = (process.env.WIDTHS || '320,390,1080,1366').split(',').map(Number);
assert.ok(widths.every(width => sizes.has(width)));

// Keep a reference run outside the browser. Include the tackle that drew a
// red in its own minute and another where play continued before the card.
function profile(position, name, round, decision, red) {
  const original = { now: Date.now, random: Math.random };
  try {
    Date.now = () => 1800000000000;
    const signed = signSpanishPlayer(position, name, 2025);
    let state = openSpanishSeason({ ...signed, spanishDiscipline: 1 }, 2025);
    const opening = state;
    const advance = action => {
      const next = act(state, clubs, action);
      assert.notEqual(next, state, name + ' ' + action.kind);
      state = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(next, 1));
      assert.ok(saves.isSoccerCareerSave(state));
      return state;
    };
    const path = [];
    for (let i = 0; view(state).roundsPlayed < round - 1 && i < 2 * round; i++) {
      const action = fastSpanishAction(view(state));
      const next = view(advance(action));
      path.push({ action, played: next.roundsPlayed, pending: !!(next.pending || next.defensePending) });
    }
    const ready = state;
    const fixture = view(state).nextOwn.id;
    assert.equal(view(state).nextOwn.round, round);
    const choice = advance({ kind: 'kickoff', fixture });
    const { live } = view(choice);
    assert.equal(live.stop.kind, 'duel');
    assert.equal(live.stop.minute, decision);
    assert.equal(live.appearance.offAt, 91);
    assert.deepEqual(live.personalDiscipline.cards, []);
    const answered = advance({ kind: 'match-call', id: live.stop.id, choice: 'support' });
    assert.deepEqual(view(answered).live.personalDiscipline.cards, [{ kind: 'red', minute: red }]);
    assert.equal(view(answered).live.appearance.offAt, red + 1);
    assert.equal(view(answered).live.stop, null);
    const banned = advance({ kind: 'whistle', fixture });
    assert.equal(view(banned).nextOwn.personalDiscipline.suspended, 'red');
    const next = view(banned).nextOwn.id;
    const watching = advance({ kind: 'kickoff', fixture: next });
    assert.equal(view(watching).live.stop, null);
    assert.equal(view(watching).live.appearance, null);
    const back = advance({ kind: 'whistle', fixture: next });
    assert.ok(view(back).nextOwn.personalDiscipline.back);
    assert.equal(view(back).discipline.suspensions, view(banned).discipline.suspensions + 1);
    assert.deepEqual(view(back).stats, view(banned).stats);
    return { name, position, round, decision, red, opening, path, ready, choice, answered, banned, watching, back };
  } finally { Date.now = original.now; Math.random = original.random; }
}

async function check(browser, width, run) {
  const touch = width <= 1080;
  const context = await browser.newContext({
    viewport: { width, height: sizes.get(width) }, isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      { name: key, value: saves.serializeSoccerCareerSave(run.opening, 1) },
    ] }] },
  });
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', route => route.request().method() === 'GET'
    && new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const label = [engine.name(), width, run.position].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const clock = page.locator('[data-live-minute]');
  const raw = () => page.evaluate(k => localStorage.getItem(k), key);
  const checkSave = async expected => {
    const saved = saves.parseSoccerCareerSave(await raw());
    assert.ok(saves.isSoccerCareerSave(saved));
    assert.equal(saved.playerName, run.name);
    assert.deepEqual(saved.pendingPlayedLeague.ledger, expected.pendingPlayedLeague.ledger);
    const current = view(saved), reference = view(expected);
    assert.deepEqual(current.live, reference.live);
    assert.deepEqual(current.discipline, reference.discipline);
    assert.deepEqual(current.stats, reference.stats);
    assert.deepEqual(current.nextOwn, reference.nextOwn);
  };
  const center = async el => {
    await el.waitFor();
    const box = await el.evaluate(async node => {
      await document.fonts.ready;
      node.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(resolve));
      const r = node.getBoundingClientRect();
      return { left: r.left, right: r.right, height: r.height, width: r.width,
        fits: node.scrollWidth <= node.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1 };
    });
    assert.ok(box.fits && box.left >= -1 && box.right <= width + 1, label + ' ' + el + ' ' + JSON.stringify(box));
    return box;
  };
  const press = async el => {
    const box = await center(el);
    assert.ok(box.height >= 44 && box.width >= 44, 'Small target ' + el);
    if (touch) await el.tap(); else await el.press('Enter');
  };
  const capture = async (el, stage) => {
    await center(el);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/spanish-' + label + '-' + stage + '.png' });
  };
  const resume = async () => {
    await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
    await press(page.getByRole('link', { name: 'Resume slot 1' }));
    await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  };
  const decision = async () => {
    await clock.locator('[data-live-call="support"]').waitFor();
    assert.equal(await clock.getAttribute('data-live-minute'), String(run.decision));
    assert.doesNotMatch(await clock.innerText(), /Straight red|Sent off|Substituted|you miss the next league game/i);
    assert.equal(await clock.locator('[data-live-duel]').count(), 1);
    await checkSave(run.choice);
  };
  const finish = async (expected, next) => {
    await press(button('Match speed 1×'));
    await press(button('Match speed 2×'));
    await button('Start second half').waitFor();
    assert.equal(await clock.getAttribute('data-live-minute'), '45');
    await press(button('Start second half'));
    await button('Confirm result').waitFor();
    assert.equal(await clock.getAttribute('data-live-minute'), '90');
    assert.equal(await clock.locator('[data-live-duel]').count(), 0);
    const match = view(next).rounds[view(expected).roundsPlayed].matches.find(m => m.id === view(expected).live.fixture);
    assert.deepEqual(await clock.locator('[data-live-score] > span').allTextContents(),
      [String(match.homeGoals), '–', String(match.awayGoals)]);
    await checkSave(expected);
    await press(button('Confirm result'));
    await page.locator('[data-played-league-result]').waitFor();
    await checkSave(next);
  };
  try {
    await resume();
    await button('Play 90 minutes').waitFor();
    await checkSave(run.opening);
    await capture(page.getByText(/Your La Liga cards/), 'opening');
    for (const step of run.path) {
      await press(step.action.kind === 'round' ? page.locator('[data-played-league-advance]') : button('Let it play'));
      if (step.pending) await button('Let it play').waitFor();
      else await page.getByText(step.played + ' of 38 matchdays played', { exact: true }).waitFor();
    }
    await checkSave(run.ready);
    await press(button('Play 90 minutes'));
    await decision();
    await resume();
    await decision();
    await capture(clock.locator('[data-live-duel]'), 'choice');
    await press(clock.locator('[data-live-call="support"]'));
    await clock.getByText(run.position + ' · Sent off', { exact: true }).waitFor();
    await checkSave(run.answered);
    await resume();
    const card = clock.getByRole('group', { name: 'Your match discipline' });
    await card.getByText(run.red + '′ Straight red · Sent off', { exact: true }).waitFor();
    assert.equal(await clock.locator('ol[aria-live] li').filter({ hasText: 'Straight red. You’re off.' }).count(), 1);
    assert.doesNotMatch(await clock.innerText(), /Substituted|come off the pitch/);
    const rating = await clock.locator('[data-live-rating]').innerText();
    if (run.red === 1) assert.equal(rating, '4.3');
    const cardEvent = clock.locator('ol[aria-live] li').filter({ hasText: 'Straight red. You’re off.' });
    assert.match(await cardEvent.innerText(), /-1\.5/);
    await capture(card, 'dismissal');
    await finish(run.answered, run.banned);
    await resume();
    await capture(page.getByText('You’re suspended for a straight red.', { exact: true }), 'ban');
    await checkSave(run.banned);
    assert.equal(await button('Play 90 minutes').count(), 0);
    await press(button('Watch 90 minutes'));
    await clock.getByText(run.position + ' · Suspended', { exact: true }).waitFor();
    await checkSave(run.watching);
    await resume();
    await capture(clock.getByText('Following from the stands'), 'stands');
    assert.equal(await clock.locator('[data-live-rating]').innerText(), 'N/A');
    await finish(run.watching, run.back);
    await resume();
    await capture(page.getByText('Ban served. The coach still picks the squad.', { exact: true }), 'return');
    await checkSave(run.back);
    assert.ok(await button('Play 90 minutes').isEnabled());
    const saved = await raw();
    await press(button('Fixtures'));
    await press(page.getByText('Your match report', { exact: true }));
    const report = page.locator('[data-played-league-personal-report]');
    assert.match(await report.innerText(), /You missed this game for a straight red/);
    assert.equal(await report.locator('[data-matchday-rating]').count(), 0);
    await page.locator('[data-played-league-round]').selectOption(String(run.round));
    await capture(report.getByText(run.red + '′ Straight red · Sent off', { exact: true }), 'fixture');
    const grade = report.locator('[data-matchday-rating]');
    assert.equal(await grade.locator('summary strong').innerText(), rating);
    assert.match(await grade.textContent(), /Cards this match -1\.5/);
    assert.equal(await raw(), saved);
    assert.deepEqual(errors, []);
    console.log(label, run.name, 'round', run.round, 'decision', run.decision, 'red', run.red,
      'watch, return and reports passed', view(run.back).discipline);
  } catch (err) {
    console.error(label, errors, (await page.locator('body').innerText()).slice(0, 1600));
    throw err;
  } finally { await context.close(); }
}

const sameMinute = profile('CB', 'Ezra Marsh', 8, 1, 1);
const later = profile('ST', 'Max Smith', 23, 6, 13);
const browser = await engine.launch({ timeout: 150000,
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }) });
try {
  for (const width of widths) await check(browser, width, width === 320 || width === 1080 ? sameMinute : later);
} finally { await browser.close(); }
