// Run offline. 36 academy starts through the following summer.
// See docs/GERMAN-SUPERCUP.md for historical qualification and scoring rules.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({ stdin: {
  resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerHistoricalSupercup';
    export * from './src/lib/soccerSeasonCalendar';
    export * from './src/lib/soccerCareerExtraCups';
    export * from './src/lib/soccerCareerPokal';
    export * as E from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export * from './src/lib/soccerSeasonCompetitions';
  `,
}, platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error' });
const history = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { E, saves } = history;
const clubs = E.FALLBACK_CLUBS;

function seed(value) {
  Math.random = () => ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296);
}
let reads = 0, maximum = 0;
function reload(state) {
  const raw = saves.serializeSoccerCareerSave(state, 1);
  maximum = Math.max(maximum, raw.length);
  const parsed = saves.parseSoccerCareerSave(raw);
  assert.ok(saves.isSoccerCareerSave(parsed));
  reads++;
  return parsed;
}
function opening(year, offset) {
  const employer = 'Bayern Munich';
  const player = 'Jo Fields';
  const start = year - 2;
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const era = start < 2005 ? '2000-04' : start < 2010 ? '2005-09' : start < 2015 ? '2010-14' : start < 2020 ? '2015-19' : '2020-24';
  const youth = E.initCareer(player, 'Germany', 'ST', era,
    stats, 81, start, clubs, null, 88, null, null, employer);
  youth.growthCurveVersion = 1;
  Object.assign(youth, { historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1 });
  if (start <= 2022) youth.europeanAccess = 2;
  if (start <= 2019) youth.europeanKnockoutRules = 1;
  if (start < 2009) youth.historicalArrivals = { version: 2, players: [] };
  else if (start === 2010 || start === 2015) youth.historicalArrivals = { version: 3, startYear: start, players: [] };
  seed(12309);
  const offers = E.advanceYouthYear(youth, clubs);
  seed(12310);
  const offer = offers.pendingOffers.find(o => o.club.name === employer);
  assert.ok(offer, employer);
  const signed = E.acceptOffer(offers, offer);
  assert.equal(signed.seasons.at(-1).year + 1, year);
  const career = signed;
  seed(1388345438 + offset);
  const [closed, view] = play(reload(E.advanceProSeason(career, clubs, true, false, false, true)));

  assert.equal(view.rounds.flatMap(r => r.matches).length, 306);
  assert.equal(view.roundsPlayed, 34);
  return { closed, view };
}
function play(c) {
  for (let step = 0; step < 76; step++) {
    const v = E.readPendingPlayedLeague(c);
    assert.ok(v);
    if (v.state === 'finished') return [c, v];
    const action = v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' };
    c = reload(E.advanceCareerPlayedLeague(c, clubs, action));
  }
  assert.fail('League did not finish');
}

function review(c) {
  switch (c.phase) {
    case 'newspaper': return E.dismissNewspaper(c);
    case 'season_summary': return E.dismissSummary(c, clubs);
    case 'ballon_dor': return E.dismissBallonDor(c, clubs);
    case 'international_debut': return E.dismissDebut(c, clubs);
    case 'world_cup': return E.dismissWorldCup(c, clubs);
    case 'rivalry_event': return E.dismissRivalryEvent(c, clubs);
    case 'transfer_window': return c.transferSituation?.type === 'contract_expiry' ? E.signExtension(c) : E.stayAtClub(c);
    case 'social_media_action': return E.dismissSocialMediaPhase(c, clubs);
    case 'random_events': return E.applyEventChoice(c, 0, clubs);
    case 'moral_dilemma': return c.pendingMoralDilemma
      ? E.applyMoralDilemmaChoice(c, c.pendingMoralDilemma.choices.length - 1) : E.dismissMoralDilemma(c, clubs);
    default: assert.fail('Unexpected ' + c.phase);
  }
}

function summer(year, offset) {
  const { closed, view } = opening(year, offset);
  let c = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
  for (let i = 0; i < 25 && c.phase !== 'playing'; i++) {
    seed(233 + i);
    c = reload(review(c));
  }
  assert.equal(c.phase, 'playing');
  const row = c.seasons.at(-1);
  assert.equal(row.year, year);
  assert.deepEqual(E.readCareerPlayedLeague(row), closed.pendingPlayedLeague.ledger);
  const q = history.currentGermanQualification(c);
  if (year === 2008) {
    assert.equal(q, undefined);
    assert.equal(E.openingKickCompetition(c), null);
    return { c };
  }
  assert.equal(q?.historical?.v, 1);
  const league = view.table[0].club;
  const winner = history.readPokalBracket(row)[5][0].winner;
  assert.equal(q.eventYear, year + 1);
  assert.equal(q.cupWinner, winner);
  assert.equal(q.leagueWinner, league);
  assert.equal(q.runnerUp, winner === league ? view.table[1].club : undefined);
  const other = q.runnerUp ?? winner;
  assert.deepEqual(q.entrants.map(e => e.club), [league, other]);
  assert.equal(q.historical.challengerPlace, view.table.find(t => t.club === other)?.place ?? 0);
  assert.deepEqual(c.germanSupercupQualification, q);
  const offer = E.openingKickCompetition(c) === 'german-supercup';
  assert.equal(offer, other === c.currentClub || league === c.currentClub);
  return { c, q, offer };
}

function start(c, prompt = true) {
  seed(1388345438);
  return reload(E.advanceProSeason(reload(c), clubs, true, prompt, false, true));
}

function take(op, kick, direction) {
  assert.equal(op.pendingShieldKick.playLeague, true);
  const held = reload(op);
  assert.deepEqual(E.readPendingShieldKick(held), kick);
  assert.equal(E.resolvePendingShieldKick(held, clubs, kick.id + 'x', direction), held);
  assert.equal(E.advanceProSeason(held, clubs), held);
  seed(9823);
  const next = reload(E.resolvePendingShieldKick(held, clubs, kick.id, direction));
  assert.equal(E.resolvePendingShieldKick(next, clubs, kick.id, direction), next);
  assert.equal(next.age, held.age);
  assert.equal(next.pendingShieldKick, undefined);
  return next;
}

function settle(op, q) {
  const initial = E.readPendingPlayedLeague(op);
  assert.equal(initial?.roundsPlayed, 0);
  const opener = op.pendingPlayedLeague.season.germanSupercup;
  assert.equal(opener.minutes, 90);
  assert.deepEqual(opener.qualification, q);
  const [end, view] = play(op);
  assert.equal(view.roundsPlayed, 34);
  seed(4868);
  const next = reload(E.advanceCareerPlayedLeague(end, clubs, { kind: 'finish' }));
  assert.equal(E.advanceCareerPlayedLeague(next, clubs, { kind: 'finish' }), next);
  const row = next.seasons.at(-1);
  const match = history.readGermanSupercup(row);
  assert.ok(match, 'Missing Supercup ' + q.eventYear);
  const { annualRating, ...actual } = match;
  assert.deepEqual(actual, opener);
  if (match.player.selected) assert.ok(Number.isFinite(annualRating));
  assert.equal(match.eventYear, q.eventYear);
  assert.deepEqual(E.readCareerPlayedLeague(row), end.pendingPlayedLeague.ledger);
  const raw = saves.serializeSoccerCareerSave(next, 1);
  const annual = history.careerOpeningAnnualStats(row);
  assert.ok(annual);
  if (row.clubWorldCup) {
    assert.equal(row.year, 2024);
    console.log('Opening and summer', annual.apps, match.player.apps, row.clubWorldCup.apps, row.apps, annual.rating, row.clubWorldCup.annualRating, row.rating);
    const corrupt = structuredClone(row);
    corrupt.clubWorldCup.goals++;
    assert.equal(history.careerOpeningAnnualStats(corrupt), null);
    assert.equal(history.readGermanSupercup(corrupt), null);
  }
  for (const key of ['apps', 'goals', 'assists', 'cleanSheets']) {
    assert.equal(annual[key] + match.player[key] + (row.clubWorldCup?.[key] ?? 0), row[key], q.eventYear + ' ' + key);
  }
  assert.equal(match.player.title, match.player.selected && row.club === match.winner);
  assert.equal(history.countGermanSupercups(next.seasons), Number(match.player.title));
  assert.equal(history.countGermanSupercups([row, row]), 0);
  const comps = history.savedSeasonCompetitions(next, row);
  const cup = comps.find(comp => comp.id === 'german-supercup');
  assert.equal(cup.matches.length, 1);
  assert.ok(cup.matches[0].note.includes(q.runnerUp ? 'won the double' : 'cup winners'));
  const calendar = history.cupCalendar(comps, 34).filter(m => m.competition === 'german-supercup');
  assert.equal(calendar.length, 1);
  assert.equal(calendar[0].afterLeague, 0);
  const log = history.openingCupShootout(row, 'german-supercup');
  if (match.penalties) {
    assert.equal(match.score[0], match.score[1]);
    assert.deepEqual(log.kicks.at(-1).tally, match.penalties);
    assert.deepEqual(log.playerKick, match.playerKick);
  } else assert.equal(log, null);
  assert.equal(saves.serializeSoccerCareerSave(next, 1), raw);
  return row;
}

const examples = new Map();
function audit() {
  const counters = { starts: 0, entries: 0, offers: 0, doubles: 0, outside: 0, kicks: 0, shootouts: 0, selected: 0, titles: 0 };
  for (let year = 2008; year <= 2025; year++) for (const offset of [0, 7]) {
    const { c, q, offer } = summer(year, offset);
    counters.starts++;
    if (!q) continue;
    counters.entries++;
    if (q.runnerUp) counters.doubles++;
    if (!q.historical.challengerPlace) counters.outside++;
    const opened = start(c);
    if (!offer) {
      assert.equal(opened.pendingPlayedLeague?.season.germanSupercup, undefined);
      assert.equal(E.readPendingShieldKick(opened), null);
      continue;
    }
    counters.offers++;
    if ((year === 2017 && offset === 0) || (year === 2019 && offset === 7)) examples.set(year, c);
    const kick = E.readPendingShieldKick(opened);
    if (kick) counters.kicks++;
    const row = settle(kick ? take(opened, kick, 'centre') : opened, q);
    const match = row.germanSupercup;
    if (match.player.selected) counters.selected++;
    if (match.player.title) counters.titles++;
    if (match.penalties) counters.shootouts++;
    if (kick) {
      const auto = start(c, false);
      const fast = take(opened, kick, 'fast');
      assert.deepEqual(fast.pendingPlayedLeague.season.germanSupercup, auto.pendingPlayedLeague.season.germanSupercup);
      if (year === 2017) {
        const miss = settle(take(opened, kick, 'right'), q);
        assert.equal(miss.germanSupercup.playerKick.scored, false);
        assert.equal(miss.germanSupercup.winner, 'Gladbach');
        assert.deepEqual(miss.germanSupercup.penalties, [4, 5]);
        assert.deepEqual(match.penalties, [8, 7]);
        assert.equal(match.winner, 'Bayern Munich');
        assert.deepEqual(miss.playedLeague, row.playedLeague);
        assert.deepEqual(miss.cupRun, row.cupRun);
        for (const key of ['apps', 'goals', 'assists', 'rating', 'cleanSheets']) assert.equal(miss[key], row[key]);
      }
    }
  }
  assert.deepEqual(counters, { starts: 36, entries: 34, offers: 25, doubles: 5, outside: 4, kicks: 3, shootouts: 4, selected: 21, titles: 15 });
  console.log(counters, { reads, maximum });
}
const random = Math.random;
const clock = Date.now;
try {
  Date.now = () => 1639145249445;
  audit();
} finally {
  Math.random = random;
  Date.now = clock;
}

if (process.argv.includes('--browser')) await inspect();

async function inspect() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = 'soccerCareerSave';
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [year, width, direction, winner, tally] of [
      [2017, 320, 'right', 'Gladbach', [4, 5]], [2019, 1366, 'centre', 'Bayern Munich', [4, 2]],
    ]) {
      const closed = examples.get(year);
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
          { name: key, value: saves.serializeSoccerCareerSave(closed, 1) },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(60000);
      const button = name => page.getByRole('button', { name, exact: true });
      const raw = () => page.evaluate(k => localStorage.getItem(k), key);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await press(page.getByRole('link', { name: 'Resume slot 1' }));
        await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
      };
      const inspectWidth = async (node, label) => {
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1
          && [...el.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/supercup-' + year + '-' + label + '.png' });
      };
      const read = async () => saves.parseSoccerCareerSave(await raw());
      const act = async (node, phase) => {
        const before = await raw();
        await press(node);
        await page.waitForFunction(([k, old]) => localStorage.getItem(k) !== old, [key, before]);
        const saved = await read();
        assert.equal(saved.phase, phase);
        return saved;
      };
      try {
        await resume();
        if (closed.chanceWheel && !closed.chanceWheel.seen) {
          await press(button('Show result'));
          const receipt = closed.chanceWheel;
          assert.equal(await page.locator('[data-wheel-result]').innerText(), receipt.result ? receipt.hit : receipt.miss);
          await act(page.locator('[data-wheel-continue]'), closed.phase);
          assert.equal((await read()).chanceWheel.seen, true);
        }
        const start = button('Play Supercup and league');
        const offer = start.locator('xpath=ancestor::section[1]');
        await inspectWidth(offer, 'offer');
        assert.ok((await offer.innerText()).includes(year === 2019 ? 'won the double' : 'cup winners Gladbach'));
        const open = await act(start, 'shield_kick');
        const pending = E.readPendingShieldKick(open);
        assert.equal(pending.eventYear, year + 1);
        await resume();
        const box = page.locator('[data-soccer-shield-kick="ready"]');
        await box.waitFor();
        assert.deepEqual(E.readPendingShieldKick(await read()), pending);
        assert.ok(await button('Take the kick').isDisabled());
        await press(button('Aim ' + direction));
        await inspectWidth(box, 'aim');
        const next = await act(button('Take the kick'), 'played_league');
        const match = next.pendingPlayedLeague.season.germanSupercup;
        assert.equal(match.playerKick.direction, direction);
        assert.deepEqual(match.penalties, tally);
        assert.equal(match.winner, winner);
        assert.equal(next.age, open.age);
        await resume();
        const result = page.getByRole('region', { name: 'German Supercup result' });
        await result.waitFor();
        assert.ok((await result.innerText()).includes(winner + ' won ' + Math.max(...tally) + '-' + Math.min(...tally)));
        await inspectWidth(result, 'result');
        assert.equal(E.readPendingPlayedLeague(await read()).roundsPlayed, 0);
        const live = await act(button('Play 90 minutes'), 'played_league');
        assert.ok(E.readPendingPlayedLeague(live).live);
        await resume();
        await page.locator('[data-live-minute]').waitFor();
        const continued = await read();
        assert.deepEqual(continued.pendingPlayedLeague.season.germanSupercup, match);
        assert.ok(E.readPendingPlayedLeague(continued).live);
        assert.equal(await result.count(), 0);
        assert.deepEqual(errors, []);
        console.log('Supercup', year + 1, width, winner, tally, 'resumed at league kickoff');
      } catch (e) {
        console.log('Browser failure', year, width, errors, (await page.locator('body').innerText()).slice(0, 1400));
        throw e;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
