// TZ=UTC PORT=4173 node scripts/qa/soccerCareerItalianDisciplineBrowser.mjs [--webkit]
// Start with the first matchday. All subsequent saves come from real controls.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { game, clubs } from './soccerCareerSerieA.mjs';
import { fastItalianAction, openItalianSeason, signItalianPlayer } from './soccerCareerItalianDiscipline.mjs';

const view = game.readPendingPlayedLeague;
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'soccerCareerSave';
const sizes = new Map([[320, 568], [390, 844], [1080, 758], [1366, 768]]);
const widths = (process.env.WIDTHS || '320,390,1080,1366').split(',').map(Number);
assert.ok(widths.every(width => sizes.has(width)));

// A saved duel after one caution must not expose the second. A Coppa
// appearance falls between the dismissal and the suspended league game.
function profile() {
  const original = { now: Date.now, random: Math.random };
  try {
    Date.now = () => 1800000000000;
    const name = 'Federico Serra', position = 'CB', round = 13;
    const signed = signItalianPlayer(2025, position, name, 'Inter Milan');
    const opening = openItalianSeason({ ...signed, italianDiscipline: 1 });
    let state = opening;
    const advance = action => {
      const next = game.advanceCareerPlayedLeague(state, clubs, action);
      assert.notEqual(next, state, name + ' ' + action.kind);
      state = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(next, 1));
      assert.ok(game.isSoccerCareerSave(state));
      return state;
    };
    const path = [];
    for (let i = 0; view(state).roundsPlayed < round - 1 && i < 2 * round; i++) {
      const day = view(state);
      assert.ok(!day.coppaMatch?.due);
      const action = day.pending || day.defensePending ? fastItalianAction(day) : { kind: 'round' };
      const next = view(advance(action));
      path.push({ action, played: next.roundsPlayed, pending: !!(next.pending || next.defensePending) });
    }
    const ready = state;
    const fixture = view(state).nextOwn.id;
    assert.equal(view(state).nextOwn.round, round);
    const choice = advance({ kind: 'kickoff', fixture });
    const { live } = view(choice);
    assert.equal(live.stop.kind, 'duel');
    assert.equal(live.stop.minute, 11);
    assert.equal(live.appearance.offAt, 91);
    const first = { kind: 'yellow', minute: 3 };
    assert.deepEqual(live.personalDiscipline.cards, [first]);
    const answered = advance({ kind: 'match-call', id: live.stop.id, choice: 'support' });
    assert.deepEqual(view(answered).live.personalDiscipline.cards, [first, { kind: 'second-yellow', minute: 13 }]);
    assert.equal(view(answered).live.appearance.offAt, 14);
    assert.equal(view(answered).live.stop, null);
    const offer = advance({ kind: 'whistle', fixture });
    const { coppaMatch, discipline } = view(offer);
    assert.equal(discipline.cycle, view(ready).discipline.cycle);
    assert.equal(discipline.yellowCards, view(ready).discipline.yellowCards + 2);
    assert.equal(discipline.redCards, view(ready).discipline.redCards + 1);
    assert.equal(view(offer).nextOwn.personalDiscipline.suspended, 'second-yellow');
    assert.ok(coppaMatch.due);
    assert.equal(coppaMatch.day.opponent, 'Venezia');
    assert.equal(coppaMatch.day.role, 'Starter');
    const cup = advance(fastItalianAction(view(offer)));
    const { review } = view(cup).coppaMatch;
    assert.deepEqual(review.score, [2, 1]);
    assert.deepEqual(review.sheet.appearance, { onAt: 1, offAt: 91 });
    assert.equal(review.sheet.personalDiscipline, undefined);
    const banned = advance(fastItalianAction(view(cup)));
    for (const save of [cup, banned]) {
      assert.deepEqual(view(save).discipline, discipline);
      assert.deepEqual(view(save).stats, view(offer).stats);
      assert.equal(view(save).nextOwn.personalDiscipline.suspended, 'second-yellow');
    }
    const next = view(banned).nextOwn.id;
    const watching = advance({ kind: 'kickoff', fixture: next });
    assert.equal(view(watching).live.stop, null);
    assert.equal(view(watching).live.appearance, null);
    const back = advance({ kind: 'whistle', fixture: next });
    assert.ok(view(back).nextOwn.personalDiscipline.back);
    assert.equal(view(back).discipline.suspensions, discipline.suspensions + 1);
    assert.deepEqual(view(back).stats, view(banned).stats);
    return { name, position, round, opening, path, ready, choice, answered, offer, cup, banned, watching, back };
  } finally { Date.now = original.now; Math.random = original.random; }
}

async function check(browser, width, run) {
  const touch = width <= 1080;
  const context = await browser.newContext({
    viewport: { width, height: sizes.get(width) }, isMobile: touch, hasTouch: touch,
    reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      { name: key, value: game.serializeSoccerCareerSave(run.opening, 1) },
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
    const saved = game.parseSoccerCareerSave(await raw());
    assert.ok(game.isSoccerCareerSave(saved));
    assert.equal(saved.playerName, run.name);
    assert.deepEqual(saved.pendingPlayedLeague.ledger, expected.pendingPlayedLeague.ledger);
    const current = view(saved), reference = view(expected);
    assert.deepEqual(current.coppaMatch, reference.coppaMatch);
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
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/italian-' + label + '-' + stage + '.png' });
  };
  const resume = async () => {
    await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
    await press(page.getByRole('link', { name: 'Resume slot 1' }));
    await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  };
  const card = clock.getByRole('group', { name: 'Your match discipline' });
  const sentOff = '3′ Yellow card · 13′ Second yellow · Sent off';
  const decision = async () => {
    await clock.locator('[data-live-call="support"]').waitFor();
    assert.equal(await clock.getAttribute('data-live-minute'), '11');
    assert.match(await card.innerText(), /3′ Yellow card/);
    assert.doesNotMatch(await clock.innerText(), /Second yellow|Sent off|Substituted|you miss the next league game/i);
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
    const rating = await clock.locator('[data-live-rating]').innerText();
    await press(button('Confirm result'));
    await page.locator(view(next).coppaMatch?.due ? '[data-coppa-match="offer"]' : '[data-played-league-result]').waitFor();
    await checkSave(next);
    return rating;
  };
  try {
    await resume();
    await button('Play 90 minutes').waitFor();
    await checkSave(run.opening);
    await capture(page.getByText(/Your Serie A cards/), 'opening');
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
    await card.getByText(sentOff, { exact: true }).waitFor();
    assert.match(await card.innerText(), /neither counts toward the league limit/);
    assert.doesNotMatch(await clock.innerText(), /Substituted|come off the pitch/);
    const event = clock.locator('ol[aria-live] li').filter({ hasText: 'Second yellow. You’re off.' });
    assert.equal(await event.count(), 1);
    assert.match(await event.innerText(), /-1\.5/);
    await capture(card, 'dismissal');
    const rating = await finish(run.answered, run.offer);
    await resume();
    const coppa = page.locator('[data-coppa-match]');
    const notice = coppa.locator('[data-league-ban]');
    await capture(notice, 'coppa');
    assert.match(await notice.innerText(), /You still miss the next Serie A game/);
    assert.match(await coppa.innerText(), /You’re in the starting XI/);
    assert.ok(await button('Play match').isEnabled());
    await checkSave(run.offer);
    await press(button('Sim match'));
    await button('Back to Serie A').waitFor();
    await checkSave(run.cup);
    await resume();
    await capture(notice, 'coppa-result');
    assert.equal(await coppa.locator('[data-cup-scoreline] strong').innerText(), '2-1');
    assert.match(await coppa.innerText(), /Starter · 90 min/);
    await checkSave(run.cup);
    await press(button('Back to Serie A'));
    await button('Watch 90 minutes').waitFor();
    await checkSave(run.banned);
    await resume();
    await capture(page.getByText('You’re suspended for two yellows in one game.', { exact: true }), 'ban');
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
    assert.match(await report.innerText(), /You missed this game for two yellows in one game/);
    assert.equal(await report.locator('[data-matchday-rating]').count(), 0);
    await page.locator('[data-played-league-round]').selectOption(String(run.round));
    await capture(report.getByText(sentOff, { exact: true }), 'fixture');
    const grade = report.locator('[data-matchday-rating]');
    assert.equal(await grade.locator('summary strong').innerText(), rating);
    assert.match(await grade.textContent(), /Cards this match -1\.8/);
    assert.equal(await raw(), saved);
    assert.deepEqual(errors, []);
    console.log(label, run.name, 'round 13 second yellow, Coppa, ban, return and reports passed', view(run.back).discipline);
  } catch (err) {
    console.error(label, errors, (await page.locator('body').innerText()).slice(0, 1600));
    throw err;
  } finally { await context.close(); }
}

const run = profile();
const browser = await engine.launch({ timeout: 150000,
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }) });
try {
  for (const width of widths) await check(browser, width, run);
} finally { await browser.close(); }
