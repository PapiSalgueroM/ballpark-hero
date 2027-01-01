// Follow real academy offers and earned finishes. Never insert a table, a
// draw, a match score or an injury into the saved history.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';
import { game, saves, clubs, seed, act, view, completeLeague } from './soccerCareerSpanishFixture.mjs';

const archive = JSON.parse(readFileSync('scripts/data/germanLeaguePhaseDates.json', 'utf8'));
const groupKnockouts = process.argv.includes('--group-knockouts');
const legacyLille = process.argv.includes('--legacy-lille');
// This save predates the suspension rule but already uses four draw pots.
const threeDirect = process.argv.includes('--three-direct');
const priorDirect = process.argv.includes('--prior-direct');
const continuity = process.argv.includes('--continuity');
const earlyThird = process.argv.includes('--early-third');
const earlyDirect = process.argv.includes('--early-direct');
const playoffs = process.argv.includes('--playoffs');
const olderDirect = process.argv.includes('--older-direct');
const firstPlayoffs = process.argv.includes('--first-playoffs');
const firstDirect = process.argv.includes('--first-direct');
const thirdRound = process.argv.includes('--third-round');
const thirdDirect = process.argv.includes('--third-direct');
const firstThird = process.argv.includes('--first-third');
const openingDirect = process.argv.includes('--opening-direct');
const early = firstThird || openingDirect || thirdRound || thirdDirect || earlyThird || earlyDirect || playoffs || olderDirect || firstPlayoffs || firstDirect;
const earlyEdition = firstThird || openingDirect ? 2003 : thirdRound || thirdDirect ? 2005 : firstPlayoffs || firstDirect ? 2009 : playoffs || olderDirect ? 4 : 3;
const thirdSlots = {
  2003: { days: [13, 27], rivals: ['Austria Wien'], positions: [2, 4], home: [false, true] },
  2004: { days: [11, 24], rivals: ['Gorica'], positions: [1, 3], home: [false, true] },
  2005: { days: [9, 23], rivals: ['Real Betis'], positions: [2, 4], home: [false, true] },
  2006: { days: [9, 23], rivals: ['Rabotnički'], positions: [1, 3], home: [true, false] },
  2007: { days: [15, 28], rivals: ['Liverpool'], positions: [2, 4], home: [true, false] },
  2008: { days: [13, 27], rivals: ['Brann'], positions: [1, 3], home: [false, true] },
  2009: { days: [19, 25], rivals: ['Anderlecht'], positions: [2, 3], home: [true, false] },
  2010: { days: [17, 25], rivals: ['Zenit Saint Petersburg'], positions: [2, 3], home: [false, true] },
  2011: { days: [16, 24], rivals: ['Rubin Kazan'], positions: [2, 3], home: [true, false] },
  2012: { days: [21, 29], rivals: ['Copenhagen'], positions: [2, 3], home: [false, true] },
  2013: { days: [30, 6, 20, 28], rivals: ['Grasshoppers', 'Real Sociedad'], positions: [0, 0, 2, 3], home: [true, false, true, false] },
  2014: { days: [30, 5, 20, 26], rivals: ['Grasshoppers', 'Porto'], positions: [0, 0, 2, 3], home: [false, true, true, false] },
  2015: { days: [28, 4, 19, 25], rivals: ['Young Boys', 'Valencia'], positions: [0, 0, 2, 3] },
  2016: { days: [27, 3, 17, 23], rivals: ['Fenerbahçe', 'Villarreal'], positions: [0, 0, 1, 2] },
  2017: { days: [26, 2, 16, 22], rivals: ['Ajax', 'Napoli'], positions: [0, 0, 2, 3] },
};
function earlySlot(year, club, i) {
  const moved = year === 2010 && i === 0 && ['Monaco', 'Montpellier'].includes(club);
  const day = moved ? 19 : thirdSlots[year].days[i];
  const august = i > 0 || year <= 2012;
  return {
    date: year + (august ? '-08-' : '-07-') + String(day).padStart(2, '0'),
    label: day + (august ? ' Aug ' : ' Jul ') + year + (moved ? ' (simulated move for Ligue 1)' : ''),
  };
}
const groups = early || process.argv.includes('--groups') || groupKnockouts || legacyLille || threeDirect || continuity;
const knockouts = process.argv.includes('--knockouts');
const dated = process.argv.includes('--calendar');
const directCalendar = process.argv.includes('--direct-calendar');
const fourth = dated || knockouts || directCalendar || process.argv.includes('--fourth');
let loads = 0;
function reload(s) {
  const state = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(s, 1));
  assert.ok(saves.isSoccerCareerSave(state));
  loads++;
  return state;
}

function signed(year, club, player = 'Jo Fields') {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const youth = game.initCareer(player, 'France', 'ST', '2010s', stats, 81, year - 2, clubs,
    null, 88, null, null, club, undefined, year === 2003 ? 'from2003' : year === 2004 ? 'from2004' : true);
  const intake = reload(game.advanceYouthYear({ ...youth, historicalLigue1: 1, historicalLeagueFields: 1,
    frenchOpeningEntry: 1, europeanAccess: 2, ...(early && { frenchGroupPots: earlyEdition }), ...(fourth && { frenchFourthEntry: 1 }) }, clubs));
  const home = intake.pendingOffers.find(o => o.isHomegrown);
  assert.equal(home.club.name, club);
  return reload(game.acceptOffer(intake, home));
}

function earned(year, full, club = 'Lyon', seasonSeed) {
  const start = signed(year - 1, club);
  if (seasonSeed !== undefined) seed(seasonSeed);
  else if (fourth) seed(year === 2025 ? 130 : full ? 104 : 101);
  else seed((full ? [110, 120, 132] : [123, 107, 130])[year - 2021]);
  let state = game.advanceProSeason(start, clubs, true, false, false, full);
  if (full) {
    assert.equal(state.phase, 'played_league');
    const day = completeLeague(state);
    assert.ok(day && !game.domesticFinalView(day, clubs));
    state = act(day, clubs, { kind: 'finish' });
  }
  state = reload(state);
  const row = state.seasons.at(-1);
  assert.equal(row.leagueFinish, fourth ? 4 : 3);
  assert.equal(row.playedLeague?.rounds.length, full ? (fourth ? 34 : 38) : undefined);
  for (let i = 0; state.phase !== 'playing' && i < 45; i++) state = reload(offseason(game, state));
  assert.equal(state.currentClub, club);
  return state;
}

const cup = s => game.savedSeasonCompetitions(s, s.seasons.at(-1)).find(c => c.id === 'qualifying');
function play(year, start, calls, expected, result, injury = false, injurySeed = 12) {
  let player = start;
  const entry = s => game.clubCupEntry(s, year, game.currentCupClub(s));
  assert.equal(entry(start).rank, fourth ? 4 : 3);
  for (const [i, call] of calls.entries()) {
    assert.equal(entry(player).status, 'draw');
    player = reload(game.playCareerQualifier(player, i, call));
    assert.equal(player.qualifyingPath.calls.length, i + 1);
    assert.equal(game.playCareerQualifier(player, i, call), player);
  }
  const path = player.qualifyingPath;
  assert.equal(entry(player).status, result === 'Through' ? 'in' : 'out');
  const ties = game.leaguePathView(path).rounds.flat().filter(t => t.teams.includes(path.club));
  assert.equal(ties.length, expected.length);
  if (injury && injurySeed !== null) seed(injurySeed);
  let end = reload(game.advanceProSeason(player, clubs));
  assert.equal(end.phase === 'rehab_choice', injury);
  if (injury) {
    const old = structuredClone(end);
    delete old.seasons.at(-1).playedFrenchQualifier;
    assert.deepEqual(cup(reload(old)), cup(end));
    delete old.qualifyingPath;
    assert.equal(cup(reload(old)), undefined);
    const closed = end;
    for (const k of [0, 1, 2]) {
      const healed = reload(game.applyRehabChoice(closed, k, clubs));
      assert.equal(healed.seasons.at(-1).clubCupRun, undefined);
      assert.equal(healed.seasons.at(-1).championsLeague, false);
      assert.deepEqual(healed.seasons.at(-1).playedFrenchQualifier, path);
      delete healed.qualifyingPath;
      assert.deepEqual(cup(reload(healed)), cup(closed));
      if (k === 1) end = healed;
    }
  }
  const raw = JSON.stringify(end);
  const row = end.seasons.at(-1);
  assert.equal(row.year, year);
  assert.deepEqual(injury ? row.playedFrenchQualifier : row.clubCupRun.qualifying, path);
  const record = cup(end);
  assert.equal(record.result, result);
  assert.equal(record.matches.length, calls.length);
  for (const [i, match] of record.matches.entries()) {
    const round = Math.floor(i / 2), leg = i % 2;
    const tie = ties[round], gameLeg = tie.legs[leg];
    assert.equal(match.opponent, expected[round]);
    assert.equal(match.home, gameLeg.home === row.club);
    assert.equal(match.round, (round || (year >= 2009 && year <= 2012) ? 'Playoff' : 'Third qualifying round') + ', leg ' + (leg + 1));
    const mine = Number(!match.home);
    const ours = score => [score[mine], score[1 - mine]];
    const normal = ours(gameLeg.goals);
    const final = normal.map((g, j) => g + (gameLeg.extra ? ours(gameLeg.extra)[j] : 0));
    assert.deepEqual([match.goalsFor, match.goalsAgainst], final);
    if (path.frenchDirect) {
      const dates = year === 2024 ? [6, 13, 20, 28] : [6, 12, 20, 27];
      assert.equal(match.qualifyingDateLabel, dates[i] + ' Aug ' + year);
      assert.equal(match.home, year === 2024 || i < 2 ? !leg : !!leg);
      assert.ok(match.note.startsWith(match.qualifyingDateLabel));
    } else if (path.frenchThird) {
      assert.equal(match.qualifyingDateLabel, earlySlot(year, row.club, i).label);
      assert.equal(match.home, thirdSlots[year].home?.[i] ?? [year === 2017, year !== 2017, false, true][i]);
    } else assert.equal(match.qualifyingDateLabel, undefined);
    for (const field of ['playerGoals', 'playerAssists', 'germanMatchday', 'qualifyingDay']) {
      assert.equal(match[field], undefined);
    }
    const review = game.savedCupReplay(end, row, record, i);
    const steps = [];
    if (leg) {
      const first = record.matches[i - 1];
      assert.notEqual(first.home, match.home);
      const opening = [first.goalsFor, first.goalsAgainst];
      steps.push({ label: 'First leg', score: opening });
      const total = final.map((g, j) => g + opening[j]);
      const outcome = tie.winner === row.club ? 'Through' : 'Out';
      assert.equal(match.result, outcome);
      assert.equal(review.returnLeg.qualifier.decision, outcome + (gameLeg.shootout ? ' on penalties'
        : tie.byAwayGoals ? ' on away goals' : gameLeg.extra ? ' after extra time' : ' on aggregate'));
      assert.ok(match.note.includes(total.join('-') + ' on aggregate'));
      assert.deepEqual(game.runningAggregate(review.steps, review.returnLeg, review.steps.length - 1), total);
      assert.deepEqual(game.runningAggregate(review.steps, review.returnLeg, 1), normal.map((g, j) => g + opening[j]));
    } else {
      assert.equal(match.result, undefined);
      assert.equal(review.returnLeg, undefined);
    }
    steps.push({ label: '90 minutes', score: normal });
    if (gameLeg.extra) steps.push({ label: 'After extra time', score: final });
    if (gameLeg.shootout) steps.push({ label: 'Penalty result', score: ours(gameLeg.shootout.score), shootout: true });
    assert.deepEqual(review.steps, steps);
    assert.deepEqual(review.notes, []);
    assert.deepEqual(game.qualifyingShootout(end, row, record, i), gameLeg.shootout
      ? { home: gameLeg.home, away: gameLeg.away, kicks: gameLeg.shootout.kicks, score: gameLeg.shootout.score }
      : null);
  }
  assert.deepEqual(game.cupCalendar([record], fourth ? 34 : 38), []);
  if (path.frenchDirect && !injury) {
    const club = game.savedSeasonCompetitions(end, row).find(c => c.id === 'club');
    assert.equal(!!club, result === 'Through');
    if (club) {
      const stage = row.clubCupRun.firstStage.stages[0];
      const table = new Set(stage.table.map(r => r.club));
      assert.equal(table.size, 36);
      assert.equal(stage.leagueScores.length, 288);
      assert.equal(stage.games.filter(m => m.home).length, 4);
      assert.equal(new Set(stage.games.map(m => m.opponent)).size, 8);
      const view = game.leaguePathView(path);
      for (const name of [...path.frenchDirect, ...view.winners]) assert.ok(table.has(name));
      for (const tie of view.rounds.flat()) for (const name of tie.teams) {
        assert.equal(table.has(name), view.winners.includes(name));
      }
      for (const match of row.clubCupRun.matches) assert.ok(table.has(match.opponent));
      console.log('PHASE', year, view.winners, stage.position, row.clubCupRun.result);
    }
  }
  assert.equal(JSON.stringify(end), raw);
  console.log('FRANCE', year, row.club, injury ? 'rehab' : 'season', calls.length,
    record.matches.filter(m => m.result).map(m => m.opponent + ': ' + m.result + ' ' + m.note).join(' / '));
  return { start, end, record };
}

async function onPhone(browser, { end, record }, index, width) {
  const row = end.seasons.at(-1);
  const { year, club } = row;
  const { steps, returnLeg } = game.savedCupReplay(end, row, record, index);
  const total = game.runningAggregate(steps, returnLeg, steps.length - 1);
  const { context, page, errors, photo, tap, read, resume } =
    await phone(browser, saves, end, width, 'fr-' + year + '-' + index + '-' + end.phase + '-' + width);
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
    await tap(button(new RegExp('^' + year + '/.* · ' + club)));
    await tap(page.locator('[data-centre-competition="qualifying"]').first());
    const panel = page.getByRole('dialog', { name: 'Champions League qualifying', exact: true });
    assert.equal(await panel.locator('[data-centre-cup-open]').count(), record.matches.length);
    assert.equal(await panel.locator('[data-centre-cup-round]').count(), record.matches.length / 2);
    for (const [i, match] of record.matches.entries()) {
      const open = panel.locator('[data-centre-cup-open="' + i + '"]');
      const text = await open.innerText();
      assert.ok(text.includes(match.home ? 'Home' : 'Away'));
      assert.ok(text.includes(match.opponent));
      if (match.result) {
        assert.ok(text.includes(match.result));
        if (match.qualifyingDateLabel) {
          assert.ok(text.includes(match.qualifyingDateLabel));
          assert.ok(text.includes(match.note.slice(match.qualifyingDateLabel.length + 3)));
        } else assert.ok(text.includes(match.note));
      }
      assert.ok(await open.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    const target = panel.locator('[data-centre-cup-open="' + index + '"]');
    await target.scrollIntoViewIfNeeded();
    await photo('round');
    await tap(target);
    const kicks = game.qualifyingShootout(end, row, record, index);
    const penalties = panel.getByRole('region', { name: 'Qualifying shootout' });
    assert.equal(await penalties.count(), kicks ? 1 : 0);
    if (kicks) {
      const control = name => penalties.getByRole('button', { name, exact: true });
      await tap(control('Replay shootout'));
      const status = penalties.getByRole('status');
      assert.ok((await status.innerText()).includes(kicks.home + ' take the first kick.'));
      const score = [0, 0], teams = [kicks.home, kicks.away], side = teams.indexOf(club);
      for (const [n, kick] of [...kicks.kicks].entries()) {
        await tap(control('Next kick'));
        if (kick === '1') score[n % 2]++;
        const line = 'Kick ' + (n + 1) + ' · ' + teams[n % 2] + (kick === '1' ? ' scored' : ' missed');
        assert.ok((await status.innerText()).startsWith(line + ' · ' + score[side] + '–' + score[1 - side]));
        assert.ok(await penalties.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      }
      assert.deepEqual(score, kicks.score);
      assert.ok((await status.innerText()).includes(teams[score[0] > score[1] ? 0 : 1] + ' won on penalties.'));
      await photo('penalties');
      await tap(control('Replay again'));
      await tap(control('Show all kicks'));
      await tap(control('Close shootout replay'));
      assert.deepEqual((await read()).seasons, end.seasons);
      console.log('QUALIFYING KICKS', width, year, club, kicks.kicks.length, score.join('-'));
    }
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
    assert.ok((await replay.innerText()).includes(returnLeg.qualifier.decision));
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
    assert.ok((await replay.innerText()).includes(returnLeg.qualifier.decision));
    assert.deepEqual((await read()).seasons, end.seasons);
    assert.deepEqual(errors, []);
    console.log('PHONE', width, year, club, index, returnLeg.qualifier.decision, 'bookmark intact');
  } catch (e) {
    await photo('failure').catch(() => {});
    throw e;
  } finally { await context.close(); }
}
async function liveFourth(browser, { start, record, end }, width) {
  const { year, club } = end.seasons.at(-1);
  const path = end.seasons.at(-1).clubCupRun.qualifying;
  const labels = { balance: 'Balanced', attack: 'Push forward', contain: 'Stay compact' };
  const { page, context, show, tap, read, photo, resume, errors, key } =
    await phone(browser, saves, start, width, 'fr-live-' + year + '-' + width);
  const area = page.getByRole('region', { name: 'Champions League qualifying' });
  const button = name => area.getByRole('button', { name, exact: true });
  try {
    await resume();
    for (const [index, match] of record.matches.entries()) {
      await show(area.getByText((match.home ? 'Home to ' : 'Away at ') + match.opponent, { exact: true }));
      assert.ok((await area.innerText()).includes(match.qualifyingDateLabel));
      if (year < 2009) {
        assert.match(await area.innerText(), /Third qualifying round · Leg/i);
        assert.doesNotMatch(await area.innerText(), /Playoff/i);
      } else if (year <= 2012) {
        assert.doesNotMatch(await area.innerText(), /Third qualifying round/i);
        assert.match(await area.innerText(), /Playoff · Leg/i);
      }
      const play = button('Play leg ' + (1 + index % 2));
      assert.ok(await play.isDisabled());
      await tap(button(labels[path.calls[index]]));
      await show(play);
      if (index === 0 || index === 3) await photo('leg-' + (index + 1));
      await tap(play);
      await page.waitForFunction(({ key, index }) =>
        JSON.parse(localStorage.getItem(key))?.qualifyingPath?.calls.length === index + 1, { key, index });
      await resume();
      await area.waitFor();
      const state = await read();
      assert.equal(state.currentClub, club);
      assert.deepEqual(state.qualifyingPath, { ...path, calls: path.calls.slice(0, index + 1) });
      assert.deepEqual(state.seasons, start.seasons);
    }
    const message = record.result === 'Through' ? (path.frenchThird ? 'You made the group stage!' : 'You made the league phase!')
      : 'Your run ends in qualifying.';
    await show(area.getByText(message, { exact: true }));
    await photo('result');
    assert.equal(await area.getByRole('button', { name: /Play leg/ }).count(), 0);
    assert.deepEqual(errors, []);
    console.log('LIVE', width, year, club, record.matches.length, 'legs resumed', message);
  } catch (error) {
    await photo('error').catch(() => {});
    throw error;
  } finally { await context.close(); }
}

async function verifyFourth(browser) {
  const attack = Array(4).fill('attack');
  const lille = ['Fenerbahçe', 'Union Saint-Gilloise'];
  const nice = ['Benfica', 'Feyenoord'];
  const extra = ['attack', 'contain', 'attack', 'attack'];
  const win = play(2024, signed(2024, 'Lille', 'Alex Fox'), extra, lille, 'Through');
  const pens = play(2024, signed(2024, 'Lille', 'Alex Fox'), [...extra.slice(0, 3), 'balance'], lille, 'Out');
  assert.match(pens.record.matches[3].note, /on penalties/);
  play(2024, signed(2024, 'Lille', 'Eden Hall'), attack, lille, 'Through');
  const playoff = play(2025, signed(2025, 'Nice'), [...attack.slice(0, 3), 'balance'], nice, 'Through');
  const exit = play(2025, signed(2025, 'Nice'), attack, nice, 'Out');
  play(2025, signed(2025, 'Nice', 'Leo Silva'), attack, ['Benfica', 'Fenerbahçe'], 'Through');
  const first = play(2025, signed(2025, 'Nice', 'Leo Silva'), ['attack', 'balance'], ['Benfica'], 'Out');
  play(2025, signed(2025, 'Nice'), [...attack.slice(0, 3), 'balance'], nice, 'Through', true);
  for (const year of [2024, 2025]) for (const full of [false, true]) {
    const state = earned(year, full);
    const { end } = play(year, state, attack.slice(0, 2), [year === 2024 ? 'Fenerbahçe' : 'Benfica'], 'Out');
    const expected = year === 2024
      ? full ? ['Rennes', 'Monaco', 'Clermont'] : ['PSG', 'Monaco', 'Brest']
      : full ? ['Brest', 'PSG', 'Lens'] : ['PSG', 'Marseille', 'Monaco'];
    assert.deepEqual(end.seasons.at(-1).clubCupRun.qualifying.frenchDirect, expected);
  }
  if (browser) {
    await liveFourth(browser, win, 320);
    await liveFourth(browser, playoff, 328);
    await liveFourth(browser, first, 390);
    for (const [outcome, index, width] of [
      [win, 3, 320], [pens, 3, 328], [first, 1, 320], [exit, 3, 390], [playoff, 3, 320],
    ]) await onPhone(browser, outcome, index, width);
  }
  console.log('FRANCE FOURTH CHECK', loads, 'reloads');
}

function groupArchive(year) {
  const load = (folder, file) => JSON.parse(readFileSync(folder + '/' + file + '.json', 'utf8'))[year];
  if (year === 2003 || year === 2004) {
    return { ...load('scripts/data', 'frenchEuropeanWindows2003'), pots: load('src/data', 'frenchEuropeanDraw2003') };
  }
  if (year < 2008) {
    const archive = name => JSON.parse(readFileSync('scripts/data/' + name + year + '.json', 'utf8'));
    const group = archive('germanGroupWindows').filter(row => row.round.startsWith('Group ')).map(row => ({ dates: row.days }));
    const ties = archive('germanKnockoutWindows').filter(row => !row.round.startsWith('Pokal '));
    const later = ties.find(row => row.round === 'Later second leg');
    const windows = group.concat(ties.filter(row => row !== later));
    assert.equal(windows.length, 13);
    return { windows, later, pots: load('src/data', 'germanEuropeanDraw') };
  }
  if (year >= 2018) return load('scripts/data', year <= 2021 ? 'germanEuropeanWindows2018' : 'germanCalendars2022');
  return {
    windows: load('scripts/data', 'germanEuropeanWindows' + (year - year % 2)),
    pots: load('src/data', 'germanEuropeanDraw'),
  };
}

function checkGroups(row, dates, phase, route, previousGame, order) {
  const year = row.year;
  const { windows, pots } = groupArchive(year);
  const run = row.clubCupRun;
  const { games } = run.firstStage.stages[0];
  assert.equal(run.firstStage.kind, 'groups');
  assert.equal(games.length, 6);
  assert.equal(phase.length, 6);
  for (const [i, fixture] of games.entries()) {
    const slot = phase[i];
    const free = windows[i].dates.filter(day => !dates.includes(day));
    assert.ok(free.length);
    assert.equal(slot.match.frenchPhase.start, free[0]);
    assert.equal(slot.match.frenchPhase.end, free.at(-1));
    for (const day of free) assert.equal(slot.afterLeague, dates.filter(d => d < day).length);
    assert.equal(slot.previous, i === 0 ? previousGame : 'club:' + (i - 1));
    for (const key of ['home', 'opponent', 'goalsFor', 'goalsAgainst']) assert.equal(slot.match[key], fixture[key]);
    assert.equal(games.filter(g => g.opponent === fixture.opponent && g.home !== fixture.home).length, 1);
  }
  if (groups) {
    // Independent archive check for the direct and qualifier samples below.
    const slots = { 2003: ['Marseille'], 2004: ['Monaco'], 2005: ['Real Betis'], 2006: ['Lille'], 2007: ['Liverpool'], 2008: ['Marseille'],
      2009: ['Lyon'], 2010: ['Auxerre'], 2011: ['Lyon'], 2012: ['Lille'], 2013: ['Real Sociedad'], 2014: ['Porto'],
      2015: ['Valencia'], 2016: ['Monaco'], 2017: ['Napoli'],
      2021: ['Shakhtar Donetsk', 'Benfica'], 2022: ['Benfica', 'Rangers'], 2023: ['PSV Eindhoven', 'Braga'] };
    const countries = { 'Dynamo Kyiv': 'Ukraine', Rangers: 'Scotland', Benfica: 'Portugal' };
    const field = new Map();
    // The two seasons around the 2019 final used pot three for third place.
    const places = year <= 2019 ? [1, 3, 2] : [1, 2, 3];
    for (const [i, pot] of pots.entries()) {
      for (const [name, nation] of pot) {
        if (order && nation === 'France') {
          field.set(order[places.shift() - 1], { country: nation, pot: i });
          continue;
        }
        const side = slots[year]?.indexOf(name);
        const winner = route.winners?.[side];
        const country = winner === row.club ? 'France' : countries[winner] ?? nation;
        field.set(winner ?? (name === 'Paris Saint-Germain' ? 'PSG' : name), { country, pot: i });
      }
    }
    const drawn = [row.club, ...new Set(games.map(g => g.opponent))];
    assert.equal(drawn.length, 4);
    const ownSlot = route.winners ? field.get(slots[year][route.winners.indexOf(row.club)]) : null;
    if (route.winners) {
      if ([2003, 2004, 2008].includes(year)) assert.deepEqual(ownSlot, { country: 'France', pot: 2 });
      else if (year <= 2011 && row.club === slots[year][0]) {
        assert.deepEqual(ownSlot, { country: 'France', pot: year === 2010 ? 3 : 1 });
      } else if (year === 2012 && row.club === 'Lille') assert.deepEqual(ownSlot, { country: 'France', pot: 2 });
      else if (year === 2016 && row.club === 'Monaco') assert.deepEqual(ownSlot, { country: 'France', pot: 3 });
      else assert.equal(ownSlot, undefined);
    }
    const teams = drawn.map(name => field.get(name));
    assert.equal(new Set(teams.map(t => t.pot)).size, 4);
    assert.equal(new Set(teams.map((t, i) => year === 2005 && drawn[i] === 'Liverpool' ? 'holders' : t.country)).size, 4);
    for (const match of run.matches) {
      if (match.round === 'R16') assert.notEqual(field.get(match.opponent)?.country, 'France');
      assert.ok(!drawn.includes(match.opponent));
      if (year <= 2020) assert.ok(field.has(match.opponent));
      else assert.ok(field.has(match.opponent) || ['Lyon', 'Marseille', 'Monaco', 'Lille'].includes(match.opponent));
    }
    console.log('POTS', year, drawn.join(' / '), teams.map(t => t.pot + 1).join('/'));
  }
  console.log('GROUPS', year, row.club, phase.map(g => g.afterLeague).join('/'), previousGame, 'six saved scores checked');
}

function checkEarlierKnockouts(state, schedule, dates, knockout) {
  const row = state.seasons.at(-1);
  const { year, club, clubCupRun: run } = row;
  const { windows, later } = groupArchive(year);
  assert.equal(knockout.length, run.matches.length);
  assert.equal(game.savedClubCampaignScoring(run).goals, run.playerGoals);
  const points = game.playerClubPoints(run);
  if (year >= 2021) assert.equal(points.games, 6 + run.matches.length);
  else assert.equal(points, null); // No coefficient table for these earlier editions.
  for (const [i, match] of run.matches.entries()) {
    const game = knockout[i];
    const slot = game.match.frenchKnockout;
    const round = ['R16', 'QF', 'SF', 'Final'].indexOf(match.round);
    assert.ok(round >= 0);
    assert.equal(game.previous, 'club:' + (i + 5));
    assert.equal(game.matchIndex, i + 6);
    for (const key of ['opponent', 'goalsFor', 'goalsAgainst']) assert.equal(game.match[key], match[key]);
    const delayed = later && i === 1 && !match.home && match.opponent === 'Inter Milan' && !dates.includes(later.dates[0]);
    const legs = year < 2009 ? [windows[6 + i], ...(delayed ? [later] : [])]
      : round === 0 ? windows.slice(4 + 2 * match.leg, 6 + 2 * match.leg)
      : [windows[year === 2019 ? 9 + round : 7 + 2 * round + match.leg]];
    const days = legs.flatMap(w => w.dates).filter(d => !dates.includes(d));
    assert.ok(days.length);
    const counts = new Set(days.map(day => dates.filter(d => d < day).length));
    assert.equal(game.afterLeague, Math.max(...counts));
    if (round === 0 && (year >= 2009 || delayed)) {
      if (year === 2019 && match.leg === 2) {
        assert.equal(counts.size, 1);
        assert.equal(game.afterLeague, dates.length);
        assert.match(game.match.note, /March or August 2020/);
      } else if (year <= 2017) {
        const windowsPlayed = legs.map(week => dates.filter(d => d < week.dates.find(day => !dates.includes(day))).length);
        assert.deepEqual(counts, new Set(windowsPlayed));
      } else assert.equal(counts.size, 2);
      assert.deepEqual(Object.keys(slot), ['afterLeague']);
      assert.equal(game.dateLabel, undefined);
      assert.match(game.match.note, /Match week not recorded/);
      assert.doesNotMatch(game.match.note, /After league game/);
    } else {
      assert.equal(counts.size, 1);
      assert.equal(slot.start, days[0]);
      assert.equal(slot.end, days.at(-1));
      assert.equal(game.dateLabel, slot.label);
    }
    if (match.round === 'Final') {
      assert.equal(game.match.neutral, true);
      if (year < 2009) {
        assert.equal(game.dateLabel, { 2003: '26 May 2004', 2004: '25 May 2005', 2005: '17 May 2006', 2006: '23 May 2007', 2007: '21 May 2008', 2008: '27 May 2009' }[year]);
        assert.equal(game.afterLeague, year === 2003 || year === 2005 || year === 2007 ? 38 : 37);
      } else if (year === 2010 || year === 2011) {
        assert.equal(game.dateLabel, year === 2010 ? '28 May 2011' : '19 May 2012');
        assert.equal(dates.at(-1), year === 2010 ? '2011-05-29' : '2012-05-20');
        assert.equal(game.afterLeague, 37);
      } else if (year === 2012) {
        assert.equal(game.dateLabel, '25 May 2013');
        assert.equal(dates.at(-1), '2013-05-26');
        assert.equal(game.afterLeague, 37);
      } else assert.equal(game.afterLeague, dates.length);
      assert.equal(game.match.home, undefined);
    } else if (year === 2019 && round > 0) {
      assert.equal(match.leg, 1);
      assert.equal(game.match.neutral, true);
      assert.equal(game.match.home, undefined);
      assert.doesNotMatch(game.match.round, /leg/);
      assert.match(game.match.note, /One game in Lisbon/);
      assert.doesNotMatch(game.match.note, /aggregate/);
    } else assert.equal(game.match.home, match.home);
  }
  const order = schedule.map(g => g.match.frenchCupDay || g.match.frenchKnockout?.start
    || g.match.frenchPhase?.start || g.match.qualifyingDay).filter(Boolean);
  assert.deepEqual(order, [...order].sort());
  if (run.frenchSuspension) {
    assert.equal(run.matches[0].returnCancelled, true);
    assert.equal(run.matches[1].round, 'QF');
    assert.equal(points.stages[1].games, 1);
    assert.equal(points.stages[1].earned, 0);
    assert.match(knockout[0].match.note, /No return leg/);
    for (const patch of [{ opponent: 'Ajax' }, { returnCancelled: undefined }, { aggAgainst: 1 }]) {
      const bad = structuredClone(row);
      Object.assign(bad.clubCupRun.matches[0], patch);
      assert.equal(game.savedClubCampaign({}, bad), null);
      assert.equal(game.playerClubPoints(bad.clubCupRun), null);
    }
    console.log('SUSPENSION', year, club, run.matches[0].opponent, points.games, 'games counted, one round of 16 leg');
  }
  console.log('EARLY KNOCKOUT', year, club, run.result, knockout.length, knockout.map(g => g.dateLabel ?? 'undated').join('/'));
}

function playDatedLeague(state, length, draw) {
  const advance = action => {
    const next = act(state, clubs, action);
    assert.notEqual(next, state, action.kind);
    state = reload(next);
  };
  seed(draw);
  state = reload(game.advanceProSeason(state, clubs, true, false, false, true));
  assert.equal(state.phase, 'played_league');
  const dates = [];
  for (let round = 0; round <= length; round++) {
    while (view(state).coppaMatch?.due) {
      const { day, review } = view(state).coppaMatch;
      advance({ kind: 'coppa', action: { fixture: day.fixture, kind: review ? 'continue' : 'sim' } });
    }
    if (round === length) break;
    const { id: fixture, date } = view(state).nextOwn;
    assert.ok(date);
    dates.push(date);
    advance({ kind: 'kickoff', fixture });
    let live = view(state).live;
    while (live.stop) {
      const { kind, id, role } = live.stop;
      advance({ kind: 'match-call', id, choice: kind === 'duel' ? 'support'
        : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier' });
      live = view(state).live;
    }
    advance({ kind: 'whistle', fixture });
  }
  if (view(state).tiebreak) advance({ kind: 'tiebreak', id: view(state).tiebreak.id });
  assert.equal(view(state).state, 'finished');
  advance({ kind: 'finish' });
  return { state, dates };
}

// Carry the same team across the short season and the return to two
// direct entries. Recheck every earlier campaign after every summer.
function verifyFrenchContinuity() {
  const savedGames = (state, row, rounds) => game.cupCalendar(game.savedSeasonCompetitions(state, row), rounds)
    .filter(g => g.competition === 'club');
  for (const [draw, ranks] of [
    [1388345438, [4, 3, 1, 1]], [1388345439, [1, 1, 5, 3]],
    [1388345440, [1, 1, 1, 3]], [1388345443, [1, 2, 1, 1]],
  ]) {
    let state = { ...signed(2018, 'PSG'), frenchGroupPots: 2, frenchMatchModel: 1, europeanKnockoutRules: 1 };
    for (const year of [2018, 2019, 2020, 2021]) {
      state['historicalCoupe' + year] = 1;
      if (year !== 2019) {
        state['frenchCalendar' + year] = 1;
        state['frenchSurvival' + year] = 1;
      }
    }
    const archive = [];
    for (const [i, rank] of ranks.entries()) {
      const year = 2018 + i;
      const length = year === 2019 ? 27 : 38;
      const access = game.clubCupEntry(state, year, game.currentCupClub(state));
      const prior = i ? game.readCareerPlayedLeague(state.seasons.at(-1)) : null;
      const order = prior ? game.playedLeagueView(prior).table.map(r => r.club) : null;
      const qualified = !i || ranks[i - 1] <= (year === 2021 ? 2 : 3);
      assert.equal(access.status, qualified ? 'in' : 'out');
      assert.equal(access.reason, !i ? 'opening' : year === 2021 ? 'table' : 'vacancy');
      assert.equal(access.rank, ranks[i - 1]);
      if (i) assert.equal(order.indexOf('PSG') + 1, access.rank);
      const season = playDatedLeague(state, length, draw);
      state = season.state;
      const raw = JSON.stringify(state);
      const row = state.seasons.at(-1);
      assert.equal(row.leagueFinish, rank);
      assert.equal(row.year, year);
      const league = game.readCareerPlayedLeague(row);
      assert.deepEqual(game.playedLeagueOwnResults(league).map(m => m.date), season.dates);
      const games = savedGames(state, row, length);
      assert.equal(!!row.clubCupRun?.qualified, qualified);
      if (qualified) {
        checkGroups(row, season.dates, games.filter(g => g.match.frenchPhase), {}, null, order);
        checkEarlierKnockouts(state, games, season.dates, games.filter(g => g.match.frenchKnockout));
      } else assert.deepEqual(games, []);
      assert.equal(JSON.stringify(state), raw);
      archive.push({ year, row: structuredClone(row), length, games: structuredClone(games) });
      for (let step = 0; step < 45 && state.phase !== 'playing'; step++) state = reload(offseason(game, state));
      assert.equal(state.phase, 'playing');
      assert.equal(state.currentClub, 'PSG');
      for (const old of archive) {
        const saved = state.seasons.find(r => r.year === old.year);
        assert.deepEqual(saved, old.row);
        assert.deepEqual(savedGames(state, saved, old.length), old.games);
      }
      console.log('SUMMER', draw, year, rank, access.status, games.length, 'European fixtures');
    }
  }
  console.log('FOUR FRENCH CAREERS', loads, 'reloads');
}

function datedCareer(year, club, name, calls, result, previous, draw = 1388345438) {
  const length = year === 2019 ? (['PSG', 'Strasbourg'].includes(club) ? 27 : 28) : year < 2023 ? 38 : 34;
  const entry = previous ?? signed(year, club, name);
  assert.equal(entry.currentClub, club);
  const direct = result === 'Direct';
  const access = game.clubCupEntry(entry, year, game.currentCupClub(entry));
  if (direct) {
    assert.equal(access.status, 'in');
    assert.equal(access.reason, 'opening');
    assert.equal(access.league, 'Ligue 1');
    assert.equal(access.path, undefined);
  } else assert.equal(access.rank, year < 2024 ? 3 : 4);
  let state = {
    ...entry, ...((groups || priorDirect) && { frenchGroupPots: early ? earlyEdition : threeDirect ? 2 : 1 }), frenchMatchModel: 1, europeanKnockoutRules: 1,
    ...(year !== 2019 && { ['frenchCalendar' + year]: 1 }), ['historicalCoupe' + year]: 1,
    ...(year !== 2019 && year !== 2022 && { ['frenchSurvival' + year]: 1 }),
  };
  for (const [i, call] of calls.entries()) state = reload(game.playCareerQualifier(state, i, call));
  const path = state.qualifyingPath;
  const route = direct ? { through: access.status === 'in' } : game.leaguePathView(path);
  const played = playDatedLeague(state, length, draw);
  state = played.state;
  const { dates } = played;
  const raw = JSON.stringify(state);
  const row = state.seasons.at(-1);
  assert.deepEqual(row.clubCupRun.qualifying, path);
  assert.equal(row.clubCupRun.qualified, route.through);
  const ledger = game.readCareerPlayedLeague(row);
  assert.equal(ledger.frenchCalendar, year === 2019 ? undefined : 'ligue-1-v1');
  assert.deepEqual(game.playedLeagueOwnResults(ledger).map(m => m.date), dates);
  const competitions = game.savedSeasonCompetitions(state, row);
  const record = competitions.find(c => c.id === 'qualifying');
  if (direct) {
    assert.equal(path, undefined);
    assert.equal(record, undefined);
  } else {
    assert.equal(record.matches.length, calls.length);
    assert.equal(record.result, result);
  }
  assert.equal(competitions.some(c => c.id === 'club'), route.through);
  assert.equal(dates.length, length);
  const schedule = game.cupCalendar(competitions, length);
  const third = {
    2021: [3, 10, 17, 25],
    2022: [2, 9, 16, 24],
    2023: [9, 15, 23, 29],
  }[year];
  const slots = schedule.filter(g => g.competition === 'qualifying');
  assert.equal(slots.length, calls.length);
  for (const [i, slot] of slots.entries()) {
    const first = thirdSlots[year];
    const day = first ? earlySlot(year, club, i).date
      : third ? year + '-08-' + String(third[i]).padStart(2, '0')
      : game.qualifyingLegDay(path, 1 + i % 2, Math.floor(i / 2));
    if (first) {
      assert.equal(slot.match.home, first.home?.[i] ?? [year === 2017, year !== 2017, false, true][i]);
      assert.equal(slot.match.opponent, first.rivals[Math.floor(i / 2)]);
      assert.equal(slot.dateLabel, earlySlot(year, club, i).label);
    } else if (third) {
      assert.equal(slot.match.home, [year === 2022, year !== 2022, year === 2021, year !== 2021][i]);
      assert.equal(slot.dateLabel, third[i] + ' Aug ' + year);
    }
    assert.ok(!dates.includes(day));
    assert.equal(slot.dateLabel, record.matches[i].qualifyingDateLabel);
    assert.equal(slot.match.qualifyingDay, day);
    assert.equal(slot.afterLeague, dates.filter(d => d < day).length);
    assert.equal(slot.previous, i ? 'qualifying:' + (i - 1) : null);
    assert.equal(slot.match.spanishQualifyingAfter, undefined);
    assert.equal(slot.match.germanMatchday, undefined);
  }
  const expected = thirdSlots[year]?.positions ?? (year === 2021 && ['Marseille', 'Nice'].includes(club) ? [0, 1, 2, 2]
    : year === 2022 && ['Lorient', 'Lyon'].includes(club) ? [0, 1, 1, 2]
      : third ? [0, 1, 2, 3] : [0, 0, 1, 2]);
  assert.deepEqual(slots.map(m => m.afterLeague), expected.slice(0, calls.length));
  const previousGame = direct ? null : year <= 2012 ? 'qualifying:1' : 'qualifying:3';
  if (route.through) assert.equal(schedule.find(g => g.competition === 'club').previous, previousGame);
  const bad = structuredClone(state);
  bad.seasons.at(-1).playedLeague.rounds.pop();
  assert.equal(game.readCareerPlayedLeague(bad.seasons.at(-1)), null);
  if (direct) assert.equal(cup(bad), undefined);
  else assert.deepEqual(game.cupCalendar([cup(bad)], length), []);
  assert.equal(JSON.stringify(state), raw);
  console.log('DATED', year, club, result, dates.length, slots.map(m => m.afterLeague).join('/'));
  const phase = schedule.filter(slot => slot.match.frenchPhase);
  if (year >= 2024 && route.through) {
    const positions = year === 2024 ? [4, 6, 8, 10, 12, 14, 18, 19] : [4, 6, 8, 11, 13, 15, 18, 19];
    assert.deepEqual(phase.map(slot => slot.afterLeague), positions);
    const games = row.clubCupRun.firstStage.stages[0].games;
    for (const [i, game] of games.entries()) {
      assert.equal(phase[i].previous, i === 0 ? previousGame : 'club:' + (i - 1));
      assert.equal(phase[i].match.opponent, game.opponent);
      assert.equal(phase[i].match.home, game.home);
      assert.equal(phase[i].match.goalsFor, game.goalsFor);
      assert.equal(phase[i].match.goalsAgainst, game.goalsAgainst);
    }
    assert.equal(game.savedSeasonCompetitions(bad, bad.seasons.at(-1)).some(c => c.matches.some(m => m.frenchPhase)), false);
    assert.equal(JSON.stringify(state), raw);
    console.log('PHASE', year, club, positions.join('/'), 'all eight scores and links kept');
  } else if (route.through) {
    checkGroups(row, dates, phase, route, previousGame);
    assert.equal(game.savedSeasonCompetitions(bad, bad.seasons.at(-1)).some(c => c.matches.some(m => m.frenchPhase)), false);
    assert.equal(JSON.stringify(state), raw);
  } else assert.deepEqual(phase, []);
  const knockout = schedule.filter(slot => slot.match.frenchKnockout);
  if (phase.length === 8) {
    const saved = row.clubCupRun.matches;
    assert.equal(knockout.length, saved.length);
    const table = archive[year].europe;
    for (const [i, match] of saved.entries()) {
      const slot = knockout[i];
      const round = ['PO', 'R16', 'QF', 'SF', 'Final'].indexOf(match.round);
      assert.ok(round >= 0);
      const days = table[8 + 2 * round + match.leg - 1].dates;
      assert.equal(slot.match.frenchKnockout.start, days[0]);
      assert.equal(slot.match.frenchKnockout.end, days.at(-1));
      for (const day of days) {
        assert.ok(!dates.includes(day));
        assert.equal(slot.afterLeague, dates.filter(d => d < day).length);
      }
      assert.equal(slot.previous, 'club:' + (7 + i));
      assert.equal(slot.matchIndex, i + 8);
      assert.equal(slot.match.opponent, match.opponent);
      assert.equal(slot.match.goalsFor, match.goalsFor);
      assert.equal(slot.match.goalsAgainst, match.goalsAgainst);
      if (match.round === 'Final') {
        assert.equal(slot.match.neutral, true);
        assert.equal(slot.afterLeague, 34);
        assert.equal(slot.match.home, undefined);
      } else assert.equal(slot.match.home, match.home);
    }
    const sequence = schedule.map(g => g.match.frenchCupDay || g.match.frenchPhase?.start
      || g.match.frenchKnockout?.start || g.match.qualifyingDay).filter(Boolean);
    assert.deepEqual(sequence, [...sequence].sort());
    assert.equal(game.savedSeasonCompetitions(bad, bad.seasons.at(-1)).some(c => c.matches.some(m => m.frenchKnockout)), false);
    assert.equal(JSON.stringify(state), raw);
    console.log('KNOCKOUT', year, club, row.clubCupRun.result, knockout.length, knockout.map(g => g.afterLeague).join('/'));
  } else if (phase.length === 6) {
    checkEarlierKnockouts(state, schedule, dates, knockout);
    assert.equal(game.savedSeasonCompetitions(bad, bad.seasons.at(-1)).some(c => c.matches.some(m => m.frenchKnockout)), false);
    assert.equal(JSON.stringify(state), raw);
  } else assert.deepEqual(knockout, []);
  return { end: state, record, slots, phase, knockout };
}

async function onFixturePhone(browser, { end, record, slots, phase, knockout }, width) {
  const { year, club } = end.seasons.at(-1);
  const { context, page, errors, photo, tap, read, resume, show } =
    await phone(browser, saves, end, width, 'fr-calendar-' + year + '-' + width);
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const fixtureList = page.getByRole('region', { name: 'Champions League qualifying fixtures' });
  const rows = fixtureList.getByRole('button', { name: /Watch replay|View report/ });
  try {
    await resume();
    if (end.chanceWheel && !end.chanceWheel.seen) {
      await tap(button('Show result'));
      await tap(page.locator('[data-wheel-continue]'));
      await page.locator('[data-career-chance-wheel]').waitFor({ state: 'detached' });
    }
    await tap(button(/Season replays/i));
    await tap(button(new RegExp('^' + year + '/.* · ' + club)));
    await tap(button('Fixtures'));
    if (slots.length) await fixtureList.waitFor();
    else assert.equal(await fixtureList.count(), 0);
    const picker = page.locator('[data-played-league-round]');
    assert.equal(await picker.inputValue(), '1');
    await picker.selectOption('2');
    const phaseList = page.getByRole('region', { name: 'Champions League fixtures', exact: true });
    const bracket = page.getByRole('region', { name: 'Champions League knockouts', exact: true });
    for (const [i, slot] of slots.entries()) {
      assert.equal(await bracket.count(), 0);
      assert.equal(await phaseList.count(), 0);
      if (i > 0) await tap(button('Show next fixture'));
      await rows.nth(i).waitFor();
      assert.equal(await rows.count(), i + 1);
      const label = await rows.nth(i).innerText();
      assert.ok(label.includes(i % 2 ? 'Watch replay' : 'View report'));
      assert.ok(label.includes(slot.dateLabel) && label.includes(slot.match.opponent), label);
      assert.ok(label.includes(slot.afterLeague ? 'After league game ' + slot.afterLeague : 'Before your league opener'));
      assert.doesNotMatch(label, /aggregate|Through|Out|\d+-\d+/);
      await show(rows.nth(i));
      if (i === slots.length - 1) await photo('schedule');
      await tap(rows.nth(i));
      const gameCard = page.locator('[data-centre-cup-game="' + i + '"]');
      await gameCard.waitFor();
      assert.equal(await gameCard.locator('[data-centre-cup-score]').innerText(),
        record.matches[i].goalsFor + '-' + record.matches[i].goalsAgainst);
      if (i % 2 === 1) {
        await tap(button('Replay cup tie'));
        const replay = page.getByRole('region', { name: 'Cup replay' });
        await replay.getByText('First leg', { exact: true }).waitFor();
        assert.equal(await replay.locator('strong').innerText(),
          record.matches[i - 1].goalsFor + '-' + record.matches[i - 1].goalsAgainst);
        await tap(button('Close cup replay'));
      } else {
        assert.equal(await button('Replay cup tie').count(), 0);
        assert.deepEqual(game.savedCupReplay(end, end.seasons.at(-1), record, i).steps,
          [{ label: '90 minutes', score: [slot.match.goalsFor, slot.match.goalsAgainst] }]);
      }
      await tap(button('‹ Fixtures'));
      await fixtureList.waitFor();
      assert.equal(await picker.inputValue(), '2');
      assert.equal(await rows.count(), i + 1);
    }
    if (slots.length === 2 && year > 2012) {
      await tap(button('Show next fixture'));
      await fixtureList.getByText('That’s your last qualifier.', { exact: true }).waitFor();
    }
    assert.equal(await button('Show next fixture').count(), 0);
    assert.equal(await phaseList.count(), phase.length ? 1 : 0);
    for (const [i, slot] of phase.entries()) {
      assert.equal(await bracket.count(), 0);
      const previous = phaseList.getByRole('button', { name: 'Previous', exact: true });
      const next = phaseList.getByRole('button', { name: 'Next game', exact: true });
      if (i) await tap(next);
      assert.equal(await previous.isDisabled(), i === 0);
      assert.equal(await next.isDisabled(), year < 2024 ? i === 5 : i === 7);
      assert.ok((await phaseList.innerText()).includes(year < 2024 ? 'Group stage' : 'League phase'));
      const report = phaseList.getByRole('button', { name: /View report/ });
      const label = await report.innerText();
      assert.ok(label.includes(slot.dateLabel) && label.includes(slot.match.opponent), label);
      assert.ok(label.includes('After league game ' + slot.afterLeague), label);
      assert.doesNotMatch(label, /Through|Out|\d+-\d+/);
      await show(report);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      if (i === 0 || i === 6 || (year < 2024 && i === 5)) await photo('phase-' + (i + 1));
      await tap(report);
      const card = page.locator('[data-centre-cup-game="' + i + '"]');
      await card.waitFor();
      assert.equal(await card.locator('[data-centre-cup-score]').innerText(),
        slot.match.goalsFor + '-' + slot.match.goalsAgainst);
      assert.ok((await card.innerText()).includes(slot.dateLabel));
      if (year < 2024 && i === 0) {
        const help = button('How saved competitions work');
        await tap(help);
        await page.getByText(/The top two went through/).waitFor();
        const holders = groups && year === 2005;
        assert.equal(await page.getByText(/different pot and association/).count(), groups && !holders ? 1 : 0);
        assert.equal(await page.getByText(/different pot\. Liverpool could face another English club as defending champions/).count(), holders ? 1 : 0);
        await tap(help);
        await card.waitFor();
      }
      await tap(button('‹ Fixtures'));
      await phaseList.waitFor();
      assert.equal(await picker.inputValue(), '2');
      assert.equal(await report.innerText(), label);
      assert.ok(await report.evaluate(node => node === document.activeElement));
      if (i === 5 && year < 2024) {
        await tap(previous);
        assert.ok((await report.innerText()).includes(phase[4].dateLabel));
      }
      if (i === 7) {
        await tap(previous);
        assert.ok((await report.innerText()).includes(phase[6].dateLabel));
      }
    }
    assert.equal(await bracket.count(), knockout.length ? 1 : 0);
    const previous = bracket.getByRole('button', { name: 'Previous', exact: true });
    const next = bracket.getByRole('button', { name: 'Next game', exact: true });
    const report = bracket.getByRole('button', { name: /View report/ });
    const row = end.seasons.at(-1);
    const competition = game.savedSeasonCompetitions(end, row).find(c => c.id === 'club');
    let moments = 0;
    let bookmark;
    for (const [i, slot] of knockout.entries()) {
      const match = row.clubCupRun.matches[i];
      if (i) await tap(next);
      assert.equal(await previous.isDisabled(), i === 0);
      assert.equal(await next.isDisabled(), true);
      const label = await report.innerText();
      if (year <= 2023 && match.round === 'R16' && (year >= 2009 || !slot.dateLabel)) {
        assert.ok(label.includes('Match week not recorded') && label.includes(match.opponent), label);
        assert.doesNotMatch(label, /After league game|suspended|No return leg/);
      } else {
        assert.ok(label.includes(slot.dateLabel) && label.includes(match.opponent), label);
        assert.ok(label.includes('After league game ' + slot.afterLeague), label);
      }
      assert.ok((await bracket.innerText()).includes(slot.match.round));
      assert.doesNotMatch(await bracket.innerText(), /Through|Winners|Out|aggregate|penalties|\d+-\d+|\d+ of \d+/);
      if (match.round === 'Final') assert.ok(label.includes('Neutral ground'));
      if (year === 2019 && ['QF', 'SF'].includes(match.round)) {
        assert.match(label, /Neutral ground/);
        assert.doesNotMatch(label, /Final vs|Home to|Away at/);
      }
      if (i === 0 || match.round === 'Final' || (year <= 2023 && match.round === 'QF' && match.leg === 1)) {
        await show(report);
        await photo('knockout-' + match.round);
      }
      await tap(report);
      const card = page.locator('[data-centre-cup-game="' + slot.matchIndex + '"]');
      await card.waitFor();
      assert.equal(await card.locator('[data-centre-cup-score]').innerText(), match.goalsFor + '-' + match.goalsAgainst);
      assert.ok((await card.innerText()).includes(slot.dateLabel ?? 'Match week not recorded'));
      if (year === 2019 && match.round !== 'R16') {
        assert.match(await card.innerText(), /One game in Lisbon/);
        assert.doesNotMatch(await card.innerText(), /on aggregate/);
      }
      if (year === 2019 && match.round === 'R16' && match.leg === 2) {
        assert.match(await card.innerText(), /March or August 2020/);
        await show(card);
        await photo('delayed-return');
      }
      if (match.decidedBy === 'awayGoals') {
        assert.match(await card.innerText(), /Settled on away goals/);
        await show(card);
        await photo('away-goals');
      }
      if (match.returnCancelled) {
        assert.match(await card.innerText(), /No return leg. UEFA suspended Russian clubs on 28 Feb 2022/);
        assert.doesNotMatch(await card.innerText(), /on aggregate|penalties/);
        await show(card);
        await photo('suspension');
      }
      if (i === 0) {
        const help = button('How saved competitions work');
        await tap(help);
        await page.getByText(year < 2009 ? /The round of 16 had two legs/ : year <= 2023 ? /Each round of 16 leg had two possible weeks/ : /Dates follow the Champions League match windows/).waitFor();
        await tap(help);
        await card.waitFor();
      }
      const replay = page.getByRole('region', { name: 'Cup replay' });
      const { steps } = game.savedCupReplay(end, row, competition, slot.matchIndex);
      if (match.leg === 2) {
        const first = row.clubCupRun.matches[i - 1];
        assert.equal(steps[0].label, 'First leg');
        assert.deepEqual(steps[0].score, [first.goalsFor, first.goalsAgainst]);
        assert.ok((await card.innerText()).includes(match.aggFor + '-' + match.aggAgainst + ' on aggregate'));
      }
      if (match.afterExtraTime) {
        assert.deepEqual(steps.find(s => s.label === '90 minutes').score,
          [match.goalsFor - match.etFor, match.goalsAgainst - match.etAgainst]);
        assert.deepEqual(steps.find(s => s.label === 'After extra time').score, [match.goalsFor, match.goalsAgainst]);
      }
      if (match.decidedBy === 'penalties') assert.deepEqual(steps.at(-1).score, [match.pensFor, match.pensAgainst]);
      if (steps.length > 1) {
        await tap(button('Replay cup tie'));
        for (const [at, step] of steps.entries()) {
          if (at) await tap(replay.getByRole('button', { name: 'Next moment' }));
          await replay.getByRole('heading', { name: step.label, exact: true }).waitFor();
          assert.equal(await replay.locator('strong').innerText(), step.score.join('-'));
          const aggregate = replay.locator('[data-cup-aggregate]');
          if (match.leg === 2 && at > 0) {
            const goals = step.shootout ? steps[at - 1].score : step.score;
            const total = goals.map((n, team) => n + steps[0].score[team]).join('-') + ' on aggregate';
            assert.equal(await aggregate.innerText(), total);
            assert.equal((await replay.innerText()).split(total).length, 2);
          } else assert.equal(await aggregate.count(), 0);
          moments++;
        }
        if (match.afterExtraTime) {
          await show(button('Close cup replay'));
          await photo('decision-' + match.round);
          if (match.decidedBy === 'penalties' && !bookmark) {
            const save = button('Bookmark this moment');
            assert.equal(await save.getAttribute('aria-pressed'), 'false');
            await tap(save);
            assert.equal(await save.getAttribute('aria-pressed'), 'true');
            bookmark = { match, moment: steps.length };
          }
        }
        await tap(button('Close cup replay'));
      } else assert.equal(await button('Replay cup tie').count(), 0);
      await tap(button('‹ Fixtures'));
      await bracket.waitFor();
      assert.equal(await picker.inputValue(), '2');
      assert.equal(await report.innerText(), label);
      await report.evaluate(el => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(await report.evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= innerHeight && el === document.activeElement
          && document.documentElement.scrollWidth <= innerWidth + 1;
      }), 'returned to the same visible knockout fixture');
      assert.equal(await next.isDisabled(), i === knockout.length - 1);
    }
    if (knockout.length) {
      await tap(previous);
      assert.ok((await report.innerText()).includes(knockout.at(-2).dateLabel ?? 'Match week not recorded'));
      assert.ok((await bracket.innerText()).includes(knockout.at(-2).match.round));
      await tap(report);
      await tap(button('› Next game'));
      await tap(button('‹ Fixtures'));
      await bracket.waitFor();
      assert.ok((await report.innerText()).includes(knockout.at(-1).dateLabel ?? 'Match week not recorded'));
      assert.ok((await bracket.innerText()).includes(knockout.at(-1).match.round));
      assert.equal(await picker.inputValue(), '2');
      console.log('TIES', width, year, club, knockout.length, 'reports', moments, 'moments, returns and focus checked');
    }
    if (bookmark) {
      await resume();
      await tap(button(/Season replays/i));
      await tap(button(/Saved cup moments/));
      await tap(button(new RegExp('Moment ' + bookmark.moment + '$')));
      const replay = page.getByRole('region', { name: 'Cup replay' });
      const { match } = bookmark;
      await replay.getByRole('heading', { name: 'Penalty result' }).waitFor();
      assert.equal(await replay.locator('strong').innerText(), match.pensFor + '-' + match.pensAgainst);
      if (match.round === 'Final') {
        assert.notEqual(match.leg, 2);
        assert.equal(match.goalsFor, match.goalsAgainst);
        assert.equal(await replay.locator('[data-cup-aggregate]').count(), 0);
        assert.doesNotMatch(await replay.innerText(), /on aggregate/);
      } else {
        assert.equal(match.leg, 2);
        assert.equal(await replay.locator('[data-cup-aggregate]').innerText(), match.aggFor + '-' + match.aggAgainst + ' on aggregate');
      }
      const save = button('Bookmark this moment');
      assert.equal(await save.getAttribute('aria-pressed'), 'true');
      await tap(save);
      assert.equal(await save.getAttribute('aria-pressed'), 'false');
      console.log('BOOKMARK', year, club, match.round, 'shootout restored and removed');
    }
    if (phase.length) console.log('PHASE REPORTS', width, year, club, phase.length, 'returns kept the league game');
    assert.deepEqual((await read()).seasons, end.seasons);
    assert.deepEqual(errors, []);
    console.log('FIXTURES', width, year, club, slots.length, 'reports, replays and returns');
  } catch (e) {
    await photo('failure').catch(() => {});
    throw e;
  } finally { await context.close(); }
}

async function verifyGroupKnockouts(browser) {
  const samples = [
    [2021, 'Lille', 320, 1388345444, 'Quarter-final', 3],
    [2021, 'PSG', 390, 1388345450, 'Final', 7],
    [2022, 'PSG', 328, 1388345446, 'Quarter-final', 4],
    [2023, 'PSG', 375, 1388345450, 'Semi-final', 6],
  ];
  for (const [year, club, width, draw, result, length] of samples) {
    const season = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, draw);
    const run = season.end.seasons.at(-1).clubCupRun;
    assert.equal(run.result, result);
    assert.equal(season.knockout.length, length);
    if (club === 'Lille') {
      assert.equal(run.matches[0].opponent, 'Zenit Saint Petersburg');
      assert.deepEqual([run.matches[0].goalsFor, run.matches[0].goalsAgainst], [0, 1]);
      assert.equal(run.frenchSuspension, 1);
      assert.equal(run.matches[2].decidedBy, 'extraTime');
    } else if (year === 2021) assert.equal(run.matches[5].decidedBy, 'penalties');
    else if (year === 2022) assert.equal(run.matches[3].decidedBy, 'penalties');
    else assert.deepEqual(season.knockout.slice(2).map(g => g.afterLeague), [28, 28, 31, 31]);
    if (browser) await onFixturePhone(browser, season, width);
  }
  console.log('FRENCH GROUP KNOCKOUTS', loads, 'reloads');
}

async function verifyEarlierSave(browser, path) {
  const end = saves.parseSoccerCareerSave(readFileSync(path, 'utf8'));
  const row = end.seasons.at(-1);
  const run = row.clubCupRun;
  assert.equal(row.year, 2021);
  assert.equal(row.club, 'Lille');
  assert.equal(end.frenchGroupPots, 1);
  assert.equal(run.frenchSuspension, undefined);
  assert.equal(run.matches.length, 2);
  assert.ok(run.matches.every(m => m.opponent === 'Zenit Saint Petersburg' && m.returnCancelled === undefined));
  const schedule = game.cupCalendar(game.savedSeasonCompetitions(end, row), 38);
  const phase = schedule.filter(g => g.match.frenchPhase);
  const knockout = schedule.filter(g => g.match.frenchKnockout);
  const dates = game.playedLeagueOwnResults(game.readCareerPlayedLeague(row)).map(g => g.date);
  checkEarlierKnockouts(end, schedule, dates, knockout);
  assert.deepEqual(reload(end).seasons, end.seasons);
  if (browser) await onFixturePhone(browser, { end, phase, slots: [], knockout }, 328);
  console.log('LEGACY LILLE', run.matches.length, 'stored legs retained');
}

// Recreate an older pending offer on a real 38-match season. Only the
// event queue is supplied. The match records and scores come from play.
async function verifyClosedOffer(browser) {
  let state = { ...signed(2009, 'Lyon', 'Ben 37'), frenchGroupPots: 2009, frenchCalendar2009: 1,
    historicalCoupe2009: 1, frenchSurvival2009: 1, frenchMatchModel: 1, europeanKnockoutRules: 1 };
  for (let i = 0; i < 2; i++) state = reload(game.playCareerQualifier(state, i, 'balance'));
  const played = playDatedLeague(state, 38, 1388345443).state;
  const row = played.seasons.at(-1);
  assert.equal(row.goals, 16);
  assert.equal(row.playedLeague.rounds.length, 38);
  seed(51);
  let offer;
  for (let i = 0; i < 50 && !offer; i++) {
    offer = game.getAllEvents(state).find(e => e.id === 333);
    assert.ok(!game.getAllEvents(played).some(e => e.id === 333));
  }
  assert.ok(offer);
  const next = game.getAllEvents(played).find(e => e.id === 1);
  assert.ok(next);
  const queued = reload({ ...played, phase: 'random_events', pendingEvents: [offer, next] });
  const check = saved => {
    assert.deepEqual(saved.seasons, played.seasons);
    assert.deepEqual(saved.pendingEvents.map(e => e.id), [next.id]);
    assert.deepEqual(saved.lifeFlags, queued.lifeFlags);
    assert.equal(saved.corruptionHeat, queued.corruptionHeat);
    assert.equal(saved.integrityBonus, queued.integrityBonus);
    assert.deepEqual(saved.events, queued.events);
  };
  check(reload(game.applyEventChoice(queued, 0, clubs)));
  if (browser) {
    const { page, context, show, tap, read, resume, photo, errors, key } = await phone(browser, saves, queued, 320, 'fr-closed-offer');
    try {
      await resume();
      const notice = page.getByRole('region', { name: 'Closed offer' });
      const button = notice.getByRole('button', { name: 'Continue', exact: true });
      await show(button);
      assert.match(await notice.innerText(), /Golden Boot offer has expired/);
      assert.equal(await page.getByText('Take the deal', { exact: true }).count(), 0);
      await photo('expired');
      await tap(button);
      await page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key))?.pendingEvents[0]?.id === id, { key, id: next.id });
      await page.getByRole('heading', { name: next.title, exact: true }).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(), /\+4 goals this season/);
      check(await read());
      await resume();
      await page.getByRole('heading', { name: next.title, exact: true }).waitFor();
      check(await read());
      assert.deepEqual(errors, []);
    } catch (err) {
      await photo('failure').catch(() => {});
      throw err;
    } finally { await context.close(); }
  }
  console.log('CLOSED OFFER', row.year, row.club, row.goals, 'goals, 38 rounds, next event kept');
}

async function verifyThirdRound(browser) {
  for (const [year, club, name, width, draw, reason] of firstThird ? [
    [2003, 'Marseille', 'Jules 11', 320, 1388345450, /on penalties/],
    [2004, 'Monaco', 'Jules 7', 328, 1388345450, /After extra time/],
  ] : [
    [2005, 'Monaco', 'Jules 50', 320, 1388345450, /on penalties/],
    [2006, 'Lille', 'Jules 22', 328, 1388345452, /on away goals/],
    [2007, 'Toulouse', 'Jules 77', 375, 1388345452, /After extra time/],
    [2008, 'Marseille', 'Jules 81', 360, 1388345450, /on penalties/],
  ]) {
    const calls = ['balance', 'balance'];
    const live = play(year, signed(year, club, name), calls, thirdSlots[year].rivals, 'Through');
    assert.match(live.record.matches[1].note, reason);
    const run = datedCareer(year, club, name, calls, 'Through', undefined, draw);
    assert.deepEqual(run.record.matches.map(g => g.note), live.record.matches.map(g => g.note));
    assert.equal(run.phase[0].previous, 'qualifying:1');
    assert.equal(run.knockout.at(-1).match.round, 'Final');
    assert.equal(run.knockout.at(-1).afterLeague, year % 2 ? 38 : 37);
    if (browser) {
      await liveFourth(browser, live, width);
      await onPhone(browser, live, 1, width);
      await onFixturePhone(browser, run, width);
    }
  }
  for (const [year, club, name, width, reason] of firstThird ? [
    [2003, 'Marseille', 'Jules 30', 390, /away goals/],
    [2004, 'Monaco', 'Jules 17', 375, /on penalties/],
  ] : [
    [2005, 'Monaco', 'Jules 4', 390, /away goals/],
    [2006, 'Lille', 'Jules 12', 360, /on penalties/],
    [2007, 'Toulouse', 'Jules 22', 320, /after extra time/i],
    [2008, 'Marseille', 'Jules 26', 328, /away goals/],
  ]) {
    const exit = datedCareer(year, club, name, ['balance', 'balance'], 'Out');
    assert.match(exit.record.matches[1].note, reason);
    assert.equal(exit.phase.length + exit.knockout.length, 0);
    if (browser) await onFixturePhone(browser, exit, width);
  }
  console.log(firstThird ? 'FIRST THIRD' : 'THIRD ROUND', loads, 'reloads');
}

async function verifyThirdDirect(browser) {
  for (const [year, club, width, draw] of openingDirect ? [
    [2003, 'Lyon', 320, 1388345439], [2003, 'Monaco', 390, 1388345439],
    [2004, 'Lyon', 328, 1388345439], [2004, 'PSG', 375, 1388345443],
  ] : [
    [2005, 'Lyon', 0, 1388345439], [2005, 'Lille', 320, 1388345438],
    [2006, 'Lyon', 0, 1388345439], [2006, 'Bordeaux', 328, 1388345438],
    [2007, 'Lyon', 375, 1388345439], [2007, 'Marseille', 0, 1388345439],
    [2008, 'Lyon', 0, 1388345439], [2008, 'Bordeaux', 360, 1388345438],
  ]) {
    const run = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, draw);
    assert.equal(run.end.frenchGroupPots, openingDirect ? 2003 : 2005);
    assert.deepEqual(reload(run.end).seasons, run.end.seasons);
    assert.equal(run.knockout.length, year === 2004 && club === 'PSG' ? 6 : 4);
    if (browser && width) await onFixturePhone(browser, run, width);
  }
  console.log(openingDirect ? 'OPENING DIRECT' : 'THIRD DIRECT', loads, 'reloads');
}

async function verifyFirstPlayoffs(browser) {
  for (const [year, club, name, width, draw, reason] of [
    [2009, 'Lyon', 'Ben 88', 320, 1388345450, /on penalties/],
    [2010, 'Auxerre', 'Ben 5', 328, 1388345452, /on away goals/],
    [2011, 'Lyon', 'Ben 10', 375, 1388345450, /After extra time/],
  ]) {
    const calls = ['balance', 'balance'];
    const live = play(year, signed(year, club, name), calls, thirdSlots[year].rivals, 'Through');
    assert.match(live.record.matches[1].note, reason);
    const run = datedCareer(year, club, name, calls, 'Through', undefined, draw);
    assert.deepEqual(run.record.matches.map(g => g.note), live.record.matches.map(g => g.note));
    assert.equal(run.phase[0].previous, 'qualifying:1');
    assert.equal(run.knockout.at(-1).match.round, 'Final');
    assert.equal(run.knockout.at(-1).afterLeague, year === 2009 ? 38 : 37);
    if (browser) {
      await liveFourth(browser, live, width);
      await onPhone(browser, live, 1, width);
      await onFixturePhone(browser, run, width);
    }
  }
  for (const [year, club, name, width, reason] of [
    [2009, 'Lyon', 'Ben 37', 390, /away goals/],
    [2010, 'Auxerre', 'Ben 47', 360, /on penalties/],
    [2011, 'Lyon', 'Ben 4', 320, /away goals/],
  ]) {
    const exit = datedCareer(year, club, name, ['balance', 'balance'], 'Out');
    assert.match(exit.record.matches[1].note, reason);
    assert.equal(exit.phase.length + exit.knockout.length, 0);
    if (browser) await onFixturePhone(browser, exit, width);
  }
  console.log('FIRST PLAYOFFS', loads, 'reloads');
}

async function verifyFirstDirect(browser) {
  for (const [year, club, width, draw] of [
    [2009, 'Bordeaux', 320, 1388345438], [2009, 'Marseille', 0, 1388345438],
    [2010, 'Marseille', 328, 1388345441], [2010, 'Lyon', 0, 1388345438],
    [2011, 'Lille', 375, 1388345438], [2011, 'Marseille', 0, 1388345438],
  ]) {
    const run = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, draw);
    assert.equal(run.end.frenchGroupPots, 2009);
    assert.deepEqual(reload(run.end).seasons, run.end.seasons);
    if (width) assert.equal(run.knockout.length, 4);
    if (browser && width) await onFixturePhone(browser, run, width);
  }
  console.log('FIRST DIRECT', loads, 'reloads');
}

async function verifyPlayoffs(browser) {
  for (const [year, club, name, width, draw, reason] of [
    [2012, 'Lille', 'Max 272', 320, 1388345452, /After extra time/],
    [2013, 'Lyon', 'Ben 26', 328, 1388345438, /on penalties/],
    [2014, 'Lille', 'Ben 82', 375, 1388345441, /on away goals/],
  ]) {
    const expected = thirdSlots[year];
    const calls = Array(expected.days.length).fill('balance');
    const quick = play(year, signed(year, club, name), calls, expected.rivals, 'Through');
    const at = calls.length - 1;
    assert.match(quick.record.matches[at].note, reason);
    const season = datedCareer(year, club, name, calls, 'Through', undefined, draw);
    assert.deepEqual(season.record.matches.map(g => g.note), quick.record.matches.map(g => g.note));
    if (year === 2012) {
      assert.deepEqual(quick.record.matches.map(g => [g.goalsFor, g.goalsAgainst]), [[0, 1], [2, 0]]);
      assert.equal(season.knockout.at(-1).match.round, 'Final');
      assert.equal(season.knockout.at(-1).afterLeague, 37);
      assert.equal(season.phase[0].previous, 'qualifying:1');
    }
    if (browser) {
      await liveFourth(browser, quick, width);
      await onPhone(browser, quick, at, width);
      await onFixturePhone(browser, season, width);
    }
  }
  for (const [year, club, name, legs, width] of [
    [2012, 'Lille', 'Ben 23', 2, 390], [2013, 'Lyon', 'Ben 32', 2, 360], [2014, 'Lille', 'Ben 16', 4, 320],
  ]) {
    const out = datedCareer(year, club, name, Array(legs).fill('balance'), 'Out');
    assert.match(out.record.matches.at(-1).note, /away goals/);
    assert.equal(out.phase.length + out.knockout.length, 0);
    if (browser) await onFixturePhone(browser, out, width);
  }
  console.log('FRENCH PLAYOFFS', loads, 'reloads');
}

async function verifyOlderDirect(browser) {
  for (const [year, club, width, draw] of [
    [2012, 'Montpellier', 0, 1388345438], [2012, 'PSG', 328, 1388345449],
    [2013, 'PSG', 0, 1388345438], [2013, 'Marseille', 320, 1388345438],
    [2014, 'PSG', 375, 1388345438], [2014, 'Monaco', 0, 1388345438],
  ]) {
    const season = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, draw);
    assert.equal(season.end.frenchGroupPots, 4);
    assert.deepEqual(reload(season.end).seasons, season.end.seasons);
    if (year === 2012 && club === 'PSG') assert.equal(season.end.seasons.at(-1).clubCupRun.matches[1].decidedBy, 'awayGoals');
    if (browser && width) await onFixturePhone(browser, season, width);
  }
  console.log('OLDER DIRECT', loads, 'reloads');
}

async function verifyEarlyThird(browser) {
  const balanced = Array(4).fill('balance');
  for (const [year, club, name, width, at] of [
    [2015, 'Monaco', 'Lou 60', 320, 3],
    [2016, 'Monaco', 'Lou 117', 375, 3],
    [2017, 'Nice', 'Lou 2', 328, 1],
  ]) {
    const expected = thirdSlots[year].rivals;
    const quick = play(year, signed(year, club, name), balanced, expected, 'Through');
    assert.match(quick.record.matches[at].note, year === 2016 ? /on penalties/ : /on away goals/);
    const played = datedCareer(year, club, name, balanced, 'Through', undefined, year === 2017 ? 1388345441 : 1388345438);
    assert.deepEqual(played.record.matches.map(m => m.note), quick.record.matches.map(m => m.note));
    if (browser) {
      await liveFourth(browser, quick, width);
      await onPhone(browser, quick, at, width);
      await onFixturePhone(browser, played, width);
    }
  }
  const out = datedCareer(2017, 'Nice', 'Lou 19', balanced.slice(0, 2), 'Out');
  assert.match(out.record.matches[1].note, /3-3 on aggregate .*away goals/);
  const playoff = datedCareer(2015, 'Monaco', 'Lou 10', balanced, 'Out');
  assert.match(playoff.record.matches[3].note, /away goals/);
  if (browser) {
    await onFixturePhone(browser, out, 390);
    await onFixturePhone(browser, playoff, 360);
  }
  for (const [year, full, draw, ties, result] of [
    [2015, false, 101, 1, 'Out'], [2015, true, 103, 1, 'Out'],
    [2016, false, 121, 2, 'Through'], [2016, true, 120, 1, 'Out'],
    [2017, false, 131, 1, 'Out'], [2017, true, 105, 2, 'Through'],
  ]) {
    const previous = earned(year, full, 'Lyon', draw);
    // This summer naturally leads to a rehab choice. Check all three
    // options, then play the same qualifier into an uninterrupted season.
    if (year === 2016 && !full) play(year, previous, balanced, thirdSlots[year].rivals, result, true, null);
    seed(1388345438);
    const route = play(year, previous, balanced.slice(0, 2 * ties), thirdSlots[year].rivals.slice(0, ties), result);
    assert.equal(route.end.seasons.at(-1).clubCupRun.qualified, result === 'Through');
    console.log('EARNED', year, full ? 'played' : 'quick', 'third place', result);
  }
  console.log('EARLY THIRD', loads, 'reloads');
}

async function verifyEarlyDirect(browser) {
  for (const [year, club, width] of [
    [2015, 'PSG', 320], [2015, 'Lyon', 0], [2016, 'PSG', 0], [2016, 'Lyon', 375],
    [2017, 'Monaco', 328], [2017, 'PSG', 0],
  ]) {
    const season = datedCareer(year, club, 'Jo Fields', [], 'Direct');
    assert.equal(season.end.frenchGroupPots, 3);
    assert.deepEqual(reload(season.end).seasons, season.end.seasons);
    if (browser && width) await onFixturePhone(browser, season, width);
  }
  console.log('EARLY DIRECT', loads, 'reloads');
}

async function verifyThreeDirect(browser, previous) {
  const cases = [
    [2018, 'PSG', 320, 1388345438],
    [2018, 'Monaco', 0, 1388345439],
    [2018, 'Lyon', 375, 1388345439],
    [2019, 'PSG', 390, 1388345443],
    [2019, 'Lille', 328, 1388345438],
    [2019, 'Lyon', 0, 1388345439],
    [2020, 'Marseille', 320, 1388345438],
    [2020, 'PSG', 0, 1388345443],
    [2020, 'Rennes', 375, 1388345438],
  ];
  for (const [year, club, width, draw] of cases) {
    const season = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, previous ? 1388345438 : draw);
    const row = season.end.seasons.at(-1);
    const run = row.clubCupRun;
    const opponents = run.firstStage.stages[0].games.slice(0, 3).map(m => m.opponent);
    assert.equal(season.end.frenchGroupPots, previous ? 1 : 2);
    assert.deepEqual(reload(season.end).seasons, season.end.seasons);
    if (year === 2020 && club === 'Marseille') {
      assert.deepEqual(opponents, previous ? ['Ajax', 'Arsenal', 'PSG'] : ['Porto', 'Olympiacos', 'Manchester United']);
      assert.deepEqual(season.phase.map(g => g.afterLeague), [7, 8, 8, 9, 10, 11]);
    }
    if (!previous) {
      if (year === 2018 && club === 'Lyon') assert.equal(run.matches[1].decidedBy, 'awayGoals');
      if (year === 2019 && club === 'PSG') {
        assert.equal(run.result, 'Winner');
        assert.deepEqual(run.matches.map(m => m.round), ['R16', 'R16', 'QF', 'SF', 'Final']);
        assert.deepEqual(season.knockout.slice(2).map(g => g.dateLabel), ['12 to 15 Aug 2020', '18 to 19 Aug 2020', '23 Aug 2020']);
      }
    }
    const phoneWidth = previous ? (club === 'Marseille' || (year === 2019 && club === 'Lille') ? width : 0) : width;
    if (browser && phoneWidth) await onFixturePhone(browser, season, phoneWidth);
  }
  console.log('FRENCH THREE DIRECT', previous ? 'previous' : 'new', loads, 'reloads');
}

async function verifyGroups(browser) {
  const attack = Array(4).fill('attack');
  const cases = [
    [datedCareer(2021, 'Lille', 'Jo Fields', [], 'Direct'), 375],
    [datedCareer(2022, 'PSG', 'Jo Fields', [], 'Direct'), 390],
    [datedCareer(2023, 'Lens', 'Jo Fields', [], 'Direct'), 320],
    [datedCareer(2021, 'Monaco', 'Jo Fields', attack, 'Through'), 320],
    [datedCareer(2022, 'Lyon', 'Jo Fields', attack, 'Through', earned(2022, false)), 375],
    [datedCareer(2023, 'Marseille', 'Leo Silva', attack, 'Through'), 328],
  ];
  if (browser) for (const [season, width] of cases) await onFixturePhone(browser, season, width);
  console.log('FRENCH GROUPS', loads, 'reloads');
}

async function verifyThirdCalendar(browser) {
  const attack = Array(4).fill('attack');
  const cases = [
    [datedCareer(2021, 'Monaco', 'Jo Fields', attack, 'Through'), 320],
    [datedCareer(2022, 'Monaco', 'Jo Fields', attack, 'Out'), 328],
    [datedCareer(2022, 'Monaco', 'Jo Fields', ['contain', 'attack'], 'Out'), 390],
    [datedCareer(2023, 'Marseille', 'Jo Fields', attack, 'Out'), 320],
    [datedCareer(2022, 'Lyon', 'Jo Fields', attack, 'Through', earned(2022, false)), 375],
    [datedCareer(2021, 'Marseille', 'Jo Fields', ['balance', 'attack', 'attack', 'balance'], 'Through',
      earned(2021, false, 'Marseille', 231)), 328],
  ];
  if (browser) for (const [season, width] of cases) await onFixturePhone(browser, season, width);
  console.log('FRENCH THIRD CALENDAR', loads, 'reloads');
}

async function verifyDated(browser) {
  const long = ['attack', 'contain', 'attack'];
  const cases = [
    [datedCareer(2024, 'Lille', 'Alex Fox', [...long, 'attack'], 'Through'), 320],
    [datedCareer(2024, 'Lille', 'Alex Fox', [...long, 'balance'], 'Out'), 390],
    [datedCareer(2025, 'Nice', 'Jo Fields', ['attack', 'attack', 'attack', 'balance'], 'Through'), 328],
    [datedCareer(2025, 'Nice', 'Leo Silva', ['attack', 'balance'], 'Out'), 320],
  ];
  if (browser) for (const [season, width] of cases) await onFixturePhone(browser, season, width);
  console.log('FRENCH CALENDAR', loads, 'reloads');
}

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = process.argv.includes('--browser')
  ? await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {}) : null;
async function verifyThird(browser) {
  const attack = Array(4).fill('attack');
  const prague = ['Sparta Prague', 'Genk'];
  const psv = ['PSV', 'Rangers'];
  const athens = ['Panathinaikos', 'Braga'];
  const win = play(2021, signed(2021, 'Monaco'), attack, prague, 'Through');
  const loss = play(2021, signed(2021, 'Monaco'), ['attack', 'attack', 'balance', 'attack'], prague, 'Out');
  play(2022, signed(2022, 'Monaco'), attack, psv, 'Out');
  const pens = play(2022, signed(2022, 'Monaco'), ['contain', 'attack'], ['PSV'], 'Out');
  const rehab = play(2022, signed(2022, 'Monaco'), ['contain', 'balance'], ['PSV'], 'Out', true);
  play(2021, signed(2021, 'Monaco'), attack, prague, 'Through', true);
  const om = play(2023, signed(2023, 'Marseille'), attack, athens, 'Out');
  play(2021, earned(2021, false), attack, prague, 'Out');
  play(2022, earned(2022, false), attack, psv, 'Through');
  play(2023, earned(2023, false), attack, athens, 'Through');
  play(2021, earned(2021, true), attack, prague, 'Out');
  play(2022, earned(2022, true), attack.slice(0, 2), ['PSV'], 'Out');
  const shootout = play(2023, earned(2023, true), attack, ['Panathinaikos', 'TSC'], 'Out');
  assert.match(shootout.record.matches[3].note, /0-0 on aggregate .*5-6 on penalties/);
  if (browser) for (const [outcome, index, width] of [
    [win, 3, 320], [loss, 1, 328], [loss, 3, 390], [pens, 1, 320], [rehab, 1, 328],
    [om, 3, 320], [shootout, 1, 390], [shootout, 3, 328],
  ]) await onPhone(browser, outcome, index, width);
  console.log('FRANCE REPLAY CHECK', loads, 'reloads');
}
try {
  if (process.argv.includes('--closed-offer')) await verifyClosedOffer(browser);
  else if (thirdRound || firstThird) await verifyThirdRound(browser);
  else if (thirdDirect || openingDirect) await verifyThirdDirect(browser);
  else if (firstPlayoffs) await verifyFirstPlayoffs(browser);
  else if (firstDirect) await verifyFirstDirect(browser);
  else if (playoffs) await verifyPlayoffs(browser);
  else if (olderDirect) await verifyOlderDirect(browser);
  else if (earlyThird) await verifyEarlyThird(browser);
  else if (earlyDirect) await verifyEarlyDirect(browser);
  else if (process.argv.includes('--third-calendar')) await verifyThirdCalendar(browser);
  else if (continuity) verifyFrenchContinuity();
  else if (threeDirect || priorDirect) await verifyThreeDirect(browser, priorDirect);
  else if (groupKnockouts) await verifyGroupKnockouts(browser);
  else if (legacyLille) await verifyEarlierSave(browser, process.argv[process.argv.indexOf('--legacy-lille') + 1]);
  else if (groups) await verifyGroups(browser);
  else if (knockouts) {
    for (const [year, club, width, draw, result, lengths] of [
      [2024, 'Monaco', 320, 1388345441, 'Winner', 7],
      [2025, 'Marseille', 328, 1388345442, 'Quarter-final', 6],
      [2025, 'PSG', 390, 1388345445, 'Winner', 7],
      [2024, 'Monaco', 375, 1388345440, 'Play-off', 2],
      [2025, 'Marseille', 320, 1388345449, 'League Phase', 0],
    ]) {
      const season = datedCareer(year, club, 'Jo Fields', [], 'Direct', undefined, draw);
      const run = season.end.seasons.at(-1).clubCupRun;
      assert.equal(run.result, result);
      assert.equal(season.knockout.length, lengths);
      if (draw === 1388345441 || draw === 1388345442) assert.equal(run.matches[3].decidedBy, 'penalties');
      if (club === 'PSG') assert.equal(run.matches[5].decidedBy, 'extraTime');
      if (browser) await onFixturePhone(browser, season, width);
    }
    console.log('FRENCH KNOCKOUTS', loads, 'reloads');
  } else if (directCalendar) {
    for (const [year, name, width] of [[2024, 'Monaco', 320], [2025, 'Marseille', 328]]) {
      const season = datedCareer(year, name, 'Jo Fields', [], 'Direct');
      if (browser) await onFixturePhone(browser, season, width);
    }
    console.log('DIRECT CALENDAR', loads, 'reloads');
  } else if (dated) await verifyDated(browser);
  else if (fourth) await verifyFourth(browser);
  else await verifyThird(browser);
} finally { await browser?.close(); }
