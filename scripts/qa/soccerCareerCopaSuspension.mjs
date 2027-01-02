// League play can continue between the two dates. Keep one match, one set of calls and one score.
import assert from 'node:assert/strict';
import { checkCoach } from './soccerCareerCupCoach.mjs';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { checkReplayScreen } from './soccerCareerCopaReplay.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';
import { act, clubs, copaDriver, game, nextCopa, seed, signed, view } from './soccerCareerSpanishFixture.mjs';

const driver = copaDriver();
const { reload, turn } = driver;
const leg = action => ({ kind: 'copa-leg', action });

function derby(club, draw, year = 2006) {
  const player = { ...signed(year, club), historicalCopaDraw: year === 2005 ? 10 : 9, historicalCopaCalendar: 1, historicalCopaLegs: 2 };
  seed(draw);
  let day = nextCopa(game.advanceProSeason(player, clubs, true, false, false, true));
  for (let i = 0; i < 3; i++) day = skip(day);
  return reload(day);
}

function skip(day) {
  const fixture = view(day).copa.next.fixture;
  const reviewed = turn(day, { kind: 'copa-sim', fixture });
  return nextCopa(turn(reviewed, { kind: 'copa-continue', fixture }));
}

function check(opening, live, choice) {
  const { copa, roundsPlayed } = view(opening);
  const { fixture, date, interruption } = copa.next;
  const winter = view(opening).year === 2005;
  if (winter) {
    assert.equal(date, '2006-01-25');
    assert.equal(roundsPlayed, 20);
    assert.deepEqual(interruption, { minute: 44, resumes: '2006-02-01', venue: 'Valencia', closedDoors: true });
  } else {
    assert.equal(date, '2007-02-28');
    assert.equal(roundsPlayed, 24);
    assert.deepEqual(interruption, { minute: 56, resumes: '2007-03-20', venue: 'Getafe' });
  }
  const minuteAtHalt = interruption.minute;
  const start = leg({ kind: 'cup-start', fixture });
  const sim = { kind: 'copa-sim', fixture };
  const confirm = leg({ kind: 'cup-confirm', fixture });
  const suspend = { kind: 'copa-suspend', fixture };
  const leave = { kind: 'copa-leave', fixture };
  const resume = { kind: 'copa-resume', fixture };
  const done = { kind: 'copa-continue', fixture };
  const call = id => leg({ kind: 'cup-call', choice, id });
  let s = opening;
  const blocked = (...actions) => {
    for (const action of actions) assert.ok(act(s, clubs, action) === s, JSON.stringify(action));
  };
  blocked(suspend, leave, resume, confirm);
  let score, first, before;
  if (live) {
    s = turn(s, start);
    blocked(suspend, sim, confirm);
    first = view(s).copa.live.match.stop;
    assert.ok(first.minute < interruption.minute);
    s = turn(s, call(first.id));
    before = view(s).copa.live;
    assert.equal(before.playoff.interruptAt, minuteAtHalt);
    assert.ok(!before.match.stop && !before.extraNeeded && !before.playoff.verdict);
    assert.ok(before.shots.every(([minute]) => minute <= minuteAtHalt));
    assert.ok(before.match.goals.every(g => g.minute <= minuteAtHalt));
    score = [0, 0];
    for (const g of before.match.goals) score[(g.side === 'home') === before.match.home ? 0 : 1]++;
    blocked(start, leave, resume, sim, call(first.id), confirm, leg({ kind: 'cup-extra', fixture }));
    s = turn(s, suspend);
  } else s = turn(s, sim);
  const notice = view(s).copa;
  assert.ok(notice.due && !notice.review && !notice.live && !notice.canPlayLeg);
  assert.deepEqual(notice.done, copa.done);
  assert.equal(notice.pause.notice, true);
  assert.equal(notice.pause.played, live);
  if (live) assert.equal(notice.pause.score, score.join('-'));
  assert.equal(s.pendingPlayedLeague.copa.opening.length, 3);
  blocked(start, sim, suspend, confirm, resume, done, { kind: 'next-decision' }, { ...leave, fixture: 'old' });
  const corrupt = structuredClone(s);
  corrupt.pendingPlayedLeague.copa.suspended.fixture += '-changed';
  assert.ok(!view(corrupt));
  s = turn(s, leave);
  blocked(start, sim, suspend, confirm, resume, done, leave);
  const between = view(s).copa;
  assert.ok(!between.due && !between.review);
  assert.equal(between.next.fixture, fixture);
  assert.ok(between.next.afterLeague > roundsPlayed);
  s = reload(nextCopa(s));
  assert.equal(view(s).roundsPlayed, between.next.afterLeague);
  assert.equal(view(s).copa.pause.score, notice.pause.score);
  assert.equal(view(s).copa.pause.notice, false);
  assert.deepEqual(view(s).copa.done, copa.done);
  blocked(start, sim, suspend, confirm, done, leave, { ...resume, fixture: 'old' });
  s = turn(s, resume);
  blocked(start, sim, suspend, resume, leave);
  if (live) {
    const restart = view(s).copa.live;
    assert.equal(restart.match.startMinute, minuteAtHalt);
    assert.equal(restart.match.fixture, fixture);
    assert.ok(!restart.playoff.interruptAt && restart.match.stop.minute > Math.max(45, minuteAtHalt));
    assert.deepEqual(restart.match.goals.filter(g => g.minute <= minuteAtHalt), before.match.goals);
    assert.deepEqual(restart.shots.filter(([minute]) => minute <= minuteAtHalt), before.shots);
    assert.deepEqual(restart.match.plays, before.match.plays);
    blocked(call(first.id), confirm);
    for (let i = 0; i < 5; i++) {
      const detail = view(s).copa.live;
      const stop = detail.match.stop;
      if (stop) s = turn(s, call(stop.id));
      else if (detail.extraNeeded) s = turn(s, leg({ kind: 'cup-extra', fixture }));
      else if (detail.duel && !detail.aim) s = turn(s, leg({ kind: 'cup-kick', fixture, aim: 'left' }));
      else break;
    }
    s = turn(s, confirm);
  }
  const review = view(s).copa;
  const result = review.done[3];
  assert.ok(review.review && !review.pause && !review.live && !s.pendingPlayedLeague.copa.suspended);
  assert.equal(review.done.length, 4);
  assert.equal(result.fixture, fixture);
  assert.equal(!!result.mark, live);
  assert.equal(result.afterLeague, between.next.afterLeague);
  assert.equal(s.pendingPlayedLeague.copa.opening.length, 4);
  blocked(sim, suspend, resume, confirm, leave);
  s = nextCopa(turn(s, done));
  while (view(s).copa.due) s = skip(s);
  assert.equal(view(s).state, 'finished');
  const { ledger, baseline } = s.pendingPlayedLeague;
  const closed = turn(s, { kind: 'finish' });
  assert.deepEqual(closed.seasons.slice(0, -1), opening.seasons);
  const row = closed.seasons.at(-1);
  const stats = game.playedLeagueStats(ledger);
  const annual = game.clubWorldCupAnnualStats(row);
  assert.equal(annual.apps, stats.apps + baseline.otherApps);
  const sheet = game.copaGameFor(game.readCupRun(row).copa, row.club, 'QF').sheets[1];
  assert.equal(!!sheet.player, live);
  if (live) {
    assert.equal(sheet.player.fixture, fixture);
    assert.equal(sheet.player.calls.filter((_, i) => sheet.player.plays[i]?.minute <= minuteAtHalt).length, 1);
    assert.deepEqual(game.copaMark(sheet), result.mark);
    assert.equal(annual.goals, stats.goals + Math.round(baseline.otherGoals * (baseline.otherApps - 1) / baseline.otherApps) + result.mark.scored);
  }
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  const replay = game.savedCupSteps(closed, row, report, 1);
  const second = replay.filter(e => e.label.startsWith('Leg 2 · '));
  checkLegReplay(second, sheet, 1);
  const coachReview = game.savedCupReplay(closed, row, report, 1);
  assert.deepEqual(coachReview.steps, replay);
  assert.equal(coachReview.notes.length, 2);
  checkCoach(coachReview, coachReview.notes[1], sheet, game.copaMark(sheet), coachReview.steps.filter(e => e.label.startsWith('Leg 2 · ')), 2, minuteAtHalt);
  const pause = replay.filter(r => /suspended|Restart/.test(r.label));
  const half = second.findIndex(e => e.label.endsWith('Half-time'));
  const halt = second.indexOf(pause[0]);
  assert.ok(half >= 0 && halt > 0);
  assert.equal(halt < half, minuteAtHalt < 45, 'The stoppage must be in the right half');
  assert.equal(second[halt + 1], pause[1]);
  const used = sheet.shots.filter(([minute]) => minute <= minuteAtHalt);
  const count = (...kinds) => [0, 1].map(team => used.filter(([, side, kind]) => side === team && kinds.includes(kind)).length);
  const shots = count('save', 'goal', 'block', 'wide'), onTarget = count('save', 'goal');
  const saves = count('save').reverse(), blocks = count('block').reverse();
  for (const entry of pause) assert.deepEqual(entry.attempts, { shots, saves, onTarget, blocks });
  assert.deepEqual(pause.map(r => r.label), winter
    ? ['Leg 2 · 44′ · Match suspended', 'Leg 2 · Restart in Valencia · 1 Feb 2006']
    : ['Leg 2 · 56′ · Match suspended', 'Leg 2 · Restart in Getafe · 20 Mar 2007']);
  for (const r of pause) assert.equal(r.score.join('-'), notice.pause.score);
  assert.equal(replay.find(e => e.label === 'On aggregate').score.join('-'), result.aggregate);
  console.log(row.club, live ? choice : 'sim', roundsPlayed, result.afterLeague, notice.pause.score, result.score, result.aggregate);
  return { league: row.playedLeague, score: result.score, pause: notice.pause.score };
}

async function mobile(opening) {
  const winter = view(opening).year === 2005;
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const { phone } = await import('./soccerCareerGermanEntryBrowser.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    const { page, errors, photo, show, tap, resume, read, key } =
      await phone(browser, game.saves, opening, 320, (winter ? 'copa-valencia-' : 'copa-derby-') + engine.name());
    const button = name => page.getByRole('button', { name, exact: true });
    const speed = async () => {
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
    };
    const advance = async target => {
      const save = await page.evaluate(k => localStorage.getItem(k), key);
      await tap(target);
      await page.waitForFunction(([k, before]) => localStorage.getItem(k) !== before, [key, save]);
    };
    const marker = page.locator('[data-copa-restart]');
    await resume();
    await tap(button('Play second leg'));
    await speed();
    await tap(button('Let it play'));
    if (!winter) await tap(button('Start second half'));
    const halt = button('Match suspended · See restart');
    await show(halt);
    assert.equal(await page.locator('[data-live-minute]').getAttribute('data-live-minute'), winter ? '44' : '56');
    await photo('halt');
    await advance(halt);
    await resume();
    await show(marker);
    assert.match(await marker.innerText(), winter
      ? /Stopped at 44′ on 25 Jan 2006 · Restart in Valencia on 1 Feb 2006 · Behind closed doors/
      : /Stopped at 56′ on 28 Feb 2007 · Restart in Getafe on 20 Mar 2007/);
    assert.equal(await page.locator('[data-copa-score]').innerText(), winter ? '1-1' : '0-1');
    await photo('notice');
    await advance(button('Back to La Liga'));
    await resume();
    const trail = page.locator('[data-copa-trail]');
    await show(trail);
    assert.match(await trail.innerText(), winter ? /1 Feb 2006/ : /20 Mar 2007/);
    for (let i = 0; i < 12; i++) {
      const v = view(await read());
      if (v.copa.due) break;
      await advance(v.pending || v.defensePending ? button('Let it play') : page.locator('[data-played-league-next-decision]'));
    }
    await show(button('Resume match'));
    assert.equal(view(await read()).roundsPlayed, winter ? 21 : 27);
    await photo('restart');
    await advance(button('Resume match'));
    await resume();
    await show(page.locator('[data-live-final-ground]'));
    const restored = view(await read()).copa.live;
    assert.equal(restored.match.startMinute, winter ? 44 : 56);
    assert.equal(restored.match.stop.minute, winter ? 81 : 80);
    assert.match(await page.locator('[data-live-final-ground]').innerText(), winter ? /Valencia · 1 Feb 2006/ : /Getafe · 20 Mar 2007/);
    if (winter) await tap(button('Start second half'));
    await speed();
    await tap(button('Let it play'));
    await advance(button('Confirm result'));
    await show(button('Back to La Liga'));
    assert.equal(await page.locator('[data-copa-score]').innerText(), winter ? '2-2' : '1-2');
    assert.match(await marker.innerText(), winter ? /Finished in Valencia/ : /Finished in Getafe/);
    assert.equal(view(await read()).copa.done.length, 4);
    assert.deepEqual(errors, []);
    await photo('full');
    // Finish this same calendar and open its saved replay after another reload.
    await advance(button('Back to La Liga'));
    let day = nextCopa(await read());
    while (view(day).copa.due) day = skip(day);
    assert.equal(view(day).state, 'finished');
    const closed = turn(day, { kind: 'finish' });
    await page.evaluate(({ key, save }) => localStorage.setItem(key, save),
      { key, save: game.saves.serializeSoccerCareerSave(closed, 1) });
    await resume();
    await tap(page.getByRole('button', { name: /Season replays/i }));
    await tap(page.locator('[data-replay-row]').first());
    await tap(page.locator('[data-centre-competition="domestic"]').first());
    const dialog = page.getByRole('dialog', { name: 'Copa del Rey', exact: true });
    await tap(dialog.locator('[data-centre-cup-open="1"]'));
    await tap(dialog.getByRole('button', { name: 'Replay cup tie' }));
    const replay = dialog.getByRole('region', { name: 'Cup replay' });
    await checkReplayScreen({ page, replay, closed, index: 1, photo, label: winter ? 'Valencia' : 'Real Betis' });
    await tap(replay.getByRole('button', { name: 'Skip to end' }));
    await replay.getByText('Replay complete', { exact: true }).waitFor();
    assert.equal(await replay.locator('dl').count(), 0);
    assert.deepEqual((await read()).seasons.at(-1), closed.seasons.at(-1));
    assert.deepEqual(errors, []);
    console.log(engine.name(), '320px', restored.match.startMinute, 'minutes at restart, one full-time result');
  } catch (error) {
    const p = browser.contexts()[0]?.pages()[0];
    if (p && process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/failed.png' });
    throw error;
  } finally {
    await browser.close();
  }
}

const random = Math.random, now = Date.now;
let phoneOpening, winterOpening;
try {
  Date.now = () => 1800000000000;
  for (const [club, draw, year] of [['Real Betis', 11583], ['Sevilla', 11755], ['Valencia', 11573, 2005], ['Deportivo', 11559, 2005]]) {
    const opening = derby(club, draw, year);
    if (club === 'Valencia') winterOpening = opening;
    if (club === 'Real Betis') phoneOpening = opening;
    const sim = check(opening, false);
    const played = check(opening, true, 'fast');
    assert.deepEqual(played, sim);
    for (const choice of ['commit', 'support']) assert.deepEqual(check(opening, true, choice).league, sim.league);
  }
  console.log('Derby reloads', driver.reloads);
  // Follow one contract across the edition boundary, including the offseason.
  const player = { ...signed(2005, 'Real Betis'), historicalCopaDraw: 10, historicalCopaCalendar: 1, historicalCopaLegs: 2 };
  seed(11422);
  let day = nextCopa(game.advanceProSeason(player, clubs, true, false, false, true));
  while (view(day).copa.due) day = skip(day);
  let career = turn(day, { kind: 'finish' });
  for (let i = 0; career.phase !== 'playing' && i < 45; i++) career = reload(offseason(game, career));
  assert.equal(career.currentClub, 'Real Betis');
  assert.equal(game.readCupRun(career.seasons.at(-1)).copa.year, 2005);
  seed(11437);
  day = nextCopa(game.advanceProSeason(career, clubs, true, false, false, true));
  for (let i = 0; i < 3; i++) day = skip(day);
  const secondSeason = check(day, true, 'fast');
  assert.deepEqual([secondSeason.pause, secondSeason.score], ['1-0', '2-0']);
  console.log('Including the 2005-07 career', driver.reloads);
} finally {
  Date.now = now;
  Math.random = random;
}
if (process.argv.includes('--phone')) await mobile(process.argv.includes('--valencia') ? winterOpening : phoneOpening);
