// Complete the previous season with an academy graduate and earn the place.
// No injected standings, paths, injury flags, opponents or results.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';
import { game, saves, clubs, act, seed, signed, playSpanishFinal, completeLeague } from './soccerCareerSpanishFixture.mjs';

const cases = [
  [2006, 3, 101, 'Red Bull Salzburg', false], [2006, 4, 116, 'Hamburg', false],
  [2007, 3, 109, 'AEK Athens', true], [2007, 4, 118, 'Elfsborg', true],
  [2008, 3, 105, 'Wisła Kraków', true], [2008, 4, 126, 'Schalke 04', false],
  [2009, 4, 121, 'Panathinaikos', false], [2010, 4, 129, 'Braga', false],
  [2011, 4, 131, 'Odense', false], [2012, 4, 105, 'Panathinaikos', true],
  [2013, 4, 125, 'Lyon', false], [2014, 4, 145, 'Napoli', false],
  [2015, 4, 101, 'Monaco', true], [2016, 4, 121, 'Monaco', true],
  [2017, 4, 105, 'İstanbul Başakşehir', false],
];
// The original 2007 third-place save ends with a severe injury. Include
// another earned third place that reaches league matchday 38 as well.
if (process.argv.includes('--calendar')) cases.push([2007, 3, 121, 'AEK Athens', true]);
let loads = 0, won = 0;
const reload = state => {
  const saved = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(state, 1));
  assert.ok(saves.isSoccerCareerSave(saved));
  loads++;
  return saved;
};
const matches = state => game.savedSeasonCompetitions(state, state.seasons.at(-1)).find(c => c.id === 'qualifying');
function play([year, rank, draw, opponent, home]) {
  const start = signed(year - 1);
  seed(draw);
  const opening = game.advanceProSeason(start, clubs, true, false, false, true);
  const day = completeLeague(opening);
  assert.ok(day && !game.domesticFinalView(day, clubs));
  let state = reload(act(day, clubs, { kind: 'finish' }));
  assert.equal(state.seasons.at(-1).leagueFinish, rank);
  assert.equal(game.readCareerPlayedLeague(state.seasons.at(-1)).rounds.length, 38);
  for (let i = 0; state.phase !== 'playing' && i < 45; i++) state = reload(offseason(game, state));
  assert.equal(state.phase, 'playing');
  const entry = game.clubCupEntry(state, year, game.currentCupClub(state));
  assert.equal(entry.path.spanish, rank);
  const mid = reload(game.playCareerQualifier(state, 0, 'attack'));
  const next = reload(game.playCareerQualifier(mid, 1, 'contain'));
  const path = next.qualifyingPath;
  const result = game.leaguePathView(path);
  const tie = result.rounds[0][0];
  const injured = year === 2007 && rank === 3 && draw === 109;
  if (process.argv.includes('--calendar') && !injured) {
    const opened = reload(game.advanceProSeason(next, clubs, true, false, false, true));
    assert.equal(opened.phase, 'played_league');
    const finished = reload(completeLeague(opened));
    const played = game.domesticFinalView(finished, clubs)
      ? playSpanishFinal(finished, reload) : reload(act(finished, clubs, { kind: 'finish' }));
    const row = played.seasons.at(-1);
    const ledger = game.readCareerPlayedLeague(row);
    assert.equal(ledger.spanishCalendar, 'laliga-v1');
    const leagueDays = game.playedLeagueOwnResults(ledger).map(fixture => fixture.date);
    assert.equal(leagueDays.length, 38);
    const cup = matches(played);
    assert.equal(cup.matches[0].opponent, opponent);
    assert.equal(cup.matches[0].home, home);
    assert.equal(cup.matches[1].home, !home);
    assert.equal(cup.result, result.through ? 'Through' : 'Out');
    const calendar = game.cupCalendar([cup], 38);
    assert.equal(calendar.length, 2);
    assert.deepEqual(game.cupCalendar([cup], 34), []);
    assert.deepEqual(calendar.map(game => game.previous), [null, 'qualifying:0']);
    const [first, second] = cup.matches;
    assert.deepEqual(game.cupCalendar([{ ...cup, matches: [second, first] }], 38), []);
    assert.deepEqual(game.cupCalendar([{ ...cup, matches: [first] }], 38), []);
    assert.deepEqual(game.cupCalendar([{ ...cup, matches: [first, { ...second, spanishQualifyingAfter: 39 }] }], 38), []);
    const slots = calendar.map(({ match, dateLabel, afterLeague }, i) => {
      const day = game.qualifyingLegDay(path, i + 1);
      assert.equal(match.qualifyingDay, day);
      assert.equal(dateLabel, game.qualifyingLegDate(path, i + 1));
      assert.equal(match.germanMatchday, undefined);
      assert.ok(leagueDays.every(d => d && d !== day));
      assert.equal(afterLeague, leagueDays.filter(d => d < day).length);
      return afterLeague;
    });
    if (year === 2007 && rank === 3) {
      assert.equal(calendar[1].dateLabel, '3 Sep 2007');
      assert.deepEqual(slots, [0, 2]);
    }
    console.log('CALENDAR', year, rank, slots.join('/'), calendar.map(g => g.dateLabel).join(', '));
    if (result.through) won++;
    const { steps } = game.savedCupReplay(played, row, cup, 1);
    return { end: played, record: cup, steps, total: home ? tie.aggregate : [...tie.aggregate].reverse() };
  }
  const closed = reload(game.advanceProSeason(next, clubs));
  assert.equal(closed.phase, injured ? 'rehab_choice' : 'newspaper');
  let end = closed;
  if (injured) {
    const old = structuredClone(closed);
    delete old.seasons.at(-1).playedSpanishQualifier;
    assert.deepEqual(matches(old), matches(closed));
    delete old.qualifyingPath;
    assert.equal(matches(old), undefined);
    for (const k of [0, 1, 2]) {
      const healed = reload(game.applyRehabChoice(closed, k, clubs));
      assert.equal(healed.seasons.at(-1).clubCupRun, undefined);
      assert.equal(healed.seasons.at(-1).championsLeague, false);
      assert.deepEqual(healed.seasons.at(-1).playedSpanishQualifier, path);
      if (k === 1) end = structuredClone(healed);
      delete healed.qualifyingPath;
      assert.deepEqual(matches(reload(healed)), matches(closed));
    }
    console.log('REHAB', year, opponent, 'three choices, old slot and missing calls checked');
  }
  const raw = JSON.stringify(end);
  const row = end.seasons.at(-1);
  assert.equal(row.year, year);
  assert.deepEqual(injured ? row.playedSpanishQualifier : row.clubCupRun.qualifying, path);
  const record = matches(end);
  assert.equal(record.result, result.through ? 'Through' : 'Out');
  assert.equal(record.matches.length, 2);
  const side = Number(!home);
  const total = [tie.aggregate[side], tie.aggregate[1 - side]];
  const steps = [];
  for (const [i, line] of record.matches.entries()) {
    assert.equal(line.opponent, opponent);
    assert.equal(line.qualifyingDateLabel, game.qualifyingLegDate(path, i + 1));
    assert.ok(line.note.includes(line.qualifyingDateLabel));
    if (injured && i === 1) assert.equal(line.qualifyingDateLabel, '3 Sep 2007');
    assert.equal(line.home, i ? !home : home);
    for (const field of ['playerGoals', 'playerAssists', 'germanMatchday', 'qualifyingDay']) assert.equal(line[field], undefined);
    const leg = tie.legs[i], mine = Number(!line.home);
    assert.deepEqual([line.goalsFor, line.goalsAgainst], [mine, 1 - mine].map(k => leg.goals[k] + (leg.extra?.[k] ?? 0)));
    const review = game.savedCupReplay(end, row, record, i);
    assert.deepEqual(review.notes, []);
    assert.deepEqual(review.steps, game.savedCupSteps(end, row, record, i));
    if (i === 1) {
      steps.push(...review.steps);
      assert.deepEqual(steps[0].score, [record.matches[0].goalsFor, record.matches[0].goalsAgainst]);
      assert.deepEqual(game.runningAggregate(steps, review.returnLeg, steps.length - 1), total);
      assert.ok(line.note.includes(total.join('-') + ' on aggregate'));
    }
  }
  assert.deepEqual(game.cupCalendar([record], 38), []);
  assert.equal(JSON.stringify(end), raw);

  if (result.through) won++;
  console.log('SPAIN', year, rank, opponent, home ? 'home first' : 'away first', total.join('-'), record.result);
  return { end, record, steps, total };
}

async function onPhone(browser, test, [year, rank, draw], width) {
  const { end, record, steps, total } = test;
  const { context, page, errors, photo, tap, read, resume } =
    await phone(browser, saves, end, width, 'spain-' + year + '-' + rank + (year === 2007 && rank === 3 && draw === 121 ? '-dated' : ''));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const replay = page.getByRole('region', { name: 'Cup replay' });
  try {
    await resume();
    const receipt = end.chanceWheel;
    if (receipt && !receipt.seen) {
      await tap(button('Show result'));
      assert.equal(await page.locator('[data-wheel-result]').innerText(), receipt.result ? receipt.hit : receipt.miss);
      await tap(page.locator('[data-wheel-continue]'));
      await page.locator('[data-career-chance-wheel]').waitFor({ state: 'detached' });
      assert.equal((await read()).chanceWheel.seen, true);
    }
    await tap(button(/Season replays/i));
    await tap(button(new RegExp('^' + year + '/.* · Real Madrid')));
    await tap(page.locator('[data-centre-competition="qualifying"]').first());
    const panel = page.getByRole('dialog', { name: 'Champions League qualifying', exact: true });
    assert.equal(await panel.locator('[data-centre-cup-open]').count(), 2);
    for (const [i, match] of record.matches.entries()) {
      const open = panel.locator('[data-centre-cup-open="' + i + '"]');
      const label = match.qualifyingDateLabel + ' · ' + (match.home ? 'Home' : 'Away');
      const text = await open.innerText();
      assert.ok(text.includes(label));
      if (match.spanishQualifyingAfter === undefined) assert.doesNotMatch(text, /league opener|league game/);
      else assert.ok(text.includes(match.spanishQualifyingAfter === 0
        ? 'Before your league opener' : 'After league game ' + match.spanishQualifyingAfter));
      assert.equal(await panel.getByText('Pick a leg to watch it back.').count(), 1);
      assert.ok(await open.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    const second = panel.locator('[data-centre-cup-open="1"]');
    await second.scrollIntoViewIfNeeded();
    await photo('dates');
    await tap(panel.locator('[data-centre-cup-open="1"]'));
    await tap(button('Replay cup tie'));
    await replay.getByText('First leg', { exact: true }).waitFor();
    assert.equal(await replay.locator('strong').innerText(), steps[0].score.join('-'));
    assert.equal(await replay.locator('[data-cup-aggregate]').count(), 0);
    for (const step of steps.slice(1)) {
      await replay.getByRole('button', { name: 'Next moment' }).tap();
      await replay.getByText(step.label, { exact: true }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), step.score.join('-'));
    }
    const badge = replay.locator('[data-cup-aggregate]');
    assert.equal(await badge.innerText(), total.join('-') + ' on aggregate');
    assert.ok((await replay.innerText()).includes(record.result + ' on'));
    assert.ok(await badge.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }));
    await photo('score');
    const bookmark = button('Bookmark this moment');
    await bookmark.tap();
    await page.locator('[aria-label="Bookmark this moment"][aria-pressed="true"]').waitFor();
    await resume();
    await tap(button(/Season replays/i));
    await tap(button(/Saved cup moments/));
    await tap(button(new RegExp('Moment ' + steps.length + '$')));
    await replay.locator('progress[value="' + steps.length + '"]').waitFor();
    assert.equal(await badge.innerText(), total.join('-') + ' on aggregate');
    assert.deepEqual((await read()).seasons, end.seasons);
    assert.deepEqual(errors, []);
    console.log('PHONE', width, year, rank, 'both legs and bookmark intact');
  } catch (e) {
    await photo('failure').catch(() => {});
    throw e;
  } finally { await context.close(); }
}
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = process.argv.includes('--browser')
  ? await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {}) : null;
try {
  for (const test of cases) {
    const outcome = play(test);
    const width = ({ '2006-3': 320, '2007-3': 328, '2007-4': 390, '2017-4': 320 })[test.slice(0, 2).join('-')];
    if (browser && width) await onPhone(browser, outcome, test, width);
  }
  console.log('SPANISH QUALIFYING', cases.length, 'advanced', won, 'out', cases.length - won, 'reloads', loads);
} finally { await browser?.close(); }
