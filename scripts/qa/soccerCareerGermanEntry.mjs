// Signed academy offers, season results and next year's European places.
// Run from the repository root. --browser checks a local production preview.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as E from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { historicalBundesligaMembers } from './src/lib/soccerCareerHistoricalBundesliga';
    export { clubCupEntry, currentCupClub, playCareerQualifier } from './src/lib/soccerCareerCupEntry';
    export { leaguePathView, germanLegDate } from './src/lib/soccerEuropeanQualifying';
    export { clubKeyOf } from './src/data/clubRivalries';
    export { playedLeagueFinalOrder } from './src/lib/soccerCareerPlayedLeague';
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { E, saves, historicalBundesligaMembers, clubCupEntry, currentCupClub, playedLeagueFinalOrder } = game;
const fields = JSON.parse(readFileSync(new URL('../../src/data/germanChampionsLeagueEntries.json', import.meta.url)));
const clubs = E.FALLBACK_CLUBS;
const totals = { members: 0, signed: 0, trials: 0, quick: 0, played: 0, ties: 0, places: 0, holders: 0, reads: 0 };
const cases = [];
function seed(x) {
  Math.random = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function reload(career) {
  const result = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(career, 1));
  assert.ok(saves.isSoccerCareerSave(result));
  totals.reads++;
  return result;
}
function offerFor(year, employer) {
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  const youth = E.initCareer('Jo Fields', 'Germany', 'ST', '2020-24', stats, 81, year - 2,
    clubs, null, 88, null, null, employer);
  seed(12309);
  const offers = reload(E.advanceYouthYear({
    ...youth, growthCurveVersion: 1, historicalLeagueFields: 1, historicalPremier: 1,
    historicalBundesliga: 1, historicalPokalPlayer: 1, historicalPokalPlay: 1,
    historicalPokalKicks: 1, historicalPokalExtraTime: 1, historicalPokalCalendar: 1,
    historicalPokalFrom: 2022, germanLeaguePhaseCalendar: 1, germanOpeningEntry: 1,
    historicalLaLiga: 1, historicalLigue1: 1, ...(year <= 2024 && { europeanAccess: 2 }),
  }, clubs));
  assert.equal(offers.phase, 'contract_offer');
  assert.equal(E.nextSeasonYear(offers), year);
  return offers;
}
function play(signed, read = reload, progress = totals) {
  seed(1388345438);
  let current = read(E.advanceProSeason(signed, clubs, true, false, false, true));
  for (let i = 0; i < 100; i++) {
    const view = E.readPendingPlayedLeague(current);
    assert.ok(view, 'Lost the matchday ledger');
    const cup = E.pokalMatchView(current);
    let action;
    if (cup) {
      assert.ok(['result', 'ready'].includes(cup.step));
      if (cup.step === 'result') progress.ties++;
      action = { kind: 'pokal', fixture: cup.fixture, step: cup.step === 'ready' ? 'sim' : 'confirm' };
    } else if (view.state === 'finished') {
      assert.equal(view.roundsPlayed, 34);
      seed(17844);
      return read(E.advanceCareerPlayedLeague(current, clubs, { kind: 'finish' }));
    } else if (view.pending) action = { kind: 'goal', id: view.pending.id, choice: 'fast' };
    else if (view.defensePending) action = { kind: 'defense', id: view.defensePending.id, choice: 'fast' };
    else if (view.tiebreak) action = { kind: 'tiebreak', id: view.tiebreak.id };
    else action = { kind: 'next-decision' };
    const advanced = E.advanceCareerPlayedLeague(current, clubs, action);
    assert.notEqual(current, advanced);
    current = read(advanced);
  }
  assert.fail('Did not finish the season');
}

function checkSeason(done, year, employer, qualified, played) {
  const row = done.seasons.at(-1);
  const run = done.lastUCLResult;
  assert.equal(row.year, year);
  assert.equal(row.club, employer);
  assert.equal(run.seasonYear, year);
  assert.equal(run.club, employer);
  assert.equal(run.qualified, qualified);
  assert.deepEqual(row.clubCupRun, qualified ? run : undefined);
  assert.equal(Boolean(row.playedLeague), played);
  const again = reload(done);
  assert.deepEqual(again.seasons.at(-1), row);
  const finalTable = played && playedLeagueFinalOrder(row.playedLeague);
  if (played) {
    assert.equal(finalTable.length, 18);
    assert.equal(finalTable[row.leagueFinish - 1], employer);
    totals.played++;
  } else totals.quick++;

  const places = year === 2023 ? 5 : 4;
  const winner = run.result === 'Winner' ? employer : run.result === 'Final'
    ? run.matches.find(m => m.round === 'Final')?.opponent : undefined;
  // Quick seasons have only our own finish. A matchday table lets us also
  // check the other 17 clubs as possible transfer destinations.
  for (const name of finalTable || [employer]) {
    const place = played ? finalTable.indexOf(name) + 1 : row.leagueFinish;
    const country = 'Germany';
    const candidate = { name, country, league: 'Bundesliga', tier: 3 };
    const next = clubCupEntry(again, year + 1, candidate);
    const through = name === winner || place <= places;
    assert.equal(next.status, through ? 'in' : 'out', JSON.stringify({ year, employer, name, place, winner, next }));
    if (name === winner) {
      assert.equal(next.reason, 'holders');
      totals.holders++;
    } else {
      assert.ok(next.reason === 'table' || next.reason === 'direct');
      assert.equal(next.rank, place);
    }
    totals.places++;
  }
}

function checkOffers() {
  for (const year of [2022, 2023, 2024, 2025]) {
    const members = historicalBundesligaMembers(year, 'Bayern Munich');
    const participants = [];
    assert.equal(members.length, 18);
    for (const employer of members) {
      const offers = offerFor(year, employer);
      const expected = fields[year].includes(employer);
      const candidate = { name: employer, country: 'Germany', league: 'Bundesliga', tier: 3 };
      const route = clubCupEntry(offers, year, candidate);
      assert.equal(route.reason, 'opening');
      assert.equal(route.status, expected ? 'in' : 'out');
      if (expected) participants.push(employer);
      totals.members++;
      const offer = offers.pendingOffers.find(o => o.club.name === employer);
      if (!offer) continue;
      assert.deepEqual(clubCupEntry(offers, year, offer.club), route);
      seed(12310);
      const signed = reload(E.acceptOffer(offers, offer));
      assert.equal(signed.currentClub, employer);
      assert.deepEqual(clubCupEntry(signed, year, currentCupClub(signed)), route);
      assert.equal(E.canOfferContinentalFinal(signed), expected);
      totals.signed++;
      for (const trial of [17844, 17846, 17848]) {
        seed(trial);
        const result = E.simulateUCL(signed, {
          type: 'playing', year, club: employer, ovr: 81, apps: 31, goals: 14, rating: 7.6, leagueApps: 31,
        });
        assert.equal(result.qualified, expected);
        totals.trials++;
      }
      seed(1388345438);
      const quick = reload(E.advanceProSeason(reload(signed), clubs, true));
      checkSeason(quick, year, employer, expected, false);
      const played = play(reload(signed));
      checkSeason(played, year, employer, expected, true);
      if ((year === 2024 && employer === 'Leverkusen') || (year === 2025 && employer === 'Stuttgart')) {
        cases.push({ year, employer, offers, quick, played, expected });
      }
    }
    assert.deepEqual(participants.sort(), fields[year]);
  }
  assert.equal(totals.signed, 29);
  assert.equal(totals.places, totals.signed * 19);
  assert.equal(cases.length, 2);
}
const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1639145249445;
  checkOffers();
} finally {
  Math.random = original;
  Date.now = clock;
}
console.log('German entry audit', JSON.stringify(totals));
if (process.argv.includes('--browser')) {
  const { verifyGermanEntry } = await import('./soccerCareerGermanEntryBrowser.mjs');
  await verifyGermanEntry(cases, saves);
}
if (process.argv.includes('--academy')) {
  const { verifyAcademy } = await import('./soccerCareerGermanAcademy.mjs');
  let examples;
  try {
    Date.now = () => 1639145249445;
    examples = verifyAcademy(game, play, seed);
  } finally {
    Math.random = original;
    Date.now = clock;
  }
  if (process.argv.includes('--browser')) {
    const { verifyGermanTies } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanTies(examples, game);
  }
}
