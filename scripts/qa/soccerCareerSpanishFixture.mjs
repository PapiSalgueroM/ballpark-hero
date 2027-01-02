import { build } from 'esbuild';
import assert from 'node:assert/strict';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerEngine';
    export * from './src/lib/soccerCareerDomesticFinal';
    export * from './src/lib/soccerCareerCup';
    export * from './src/lib/soccerCareerCopaField';
    export * from './src/lib/soccerCareerCopaCalendar';
    export * from './src/lib/soccerCareerCopaLeg';
    export { uclTieOutcome } from './src/lib/uclTieRule';
    export { leagueSeasonLine, leagueKeyInYear } from './src/lib/soccerCareerLeague';
    export { clubWorldCupAnnualStats } from './src/lib/soccerClubWorldCup';
    export { cupCalendar } from './src/lib/soccerSeasonCalendar';
    export { playedLeagueOwnResults, playedLeagueStats, playedLeagueView } from './src/lib/soccerCareerPlayedLeague';
    export { leagueShots, leagueControl } from './src/lib/soccerCareerLiveMatch';
    export { historicalLaLigaMembers, historicalLaLigaStrength } from './src/lib/soccerCareerHistoricalLaLiga';
    export * as saves from './src/lib/soccerCareerSave';
    export * from './src/lib/soccerCareerCupPlayback';
    export { clubCupEntry, currentCupClub, playCareerQualifier } from './src/lib/soccerCareerCupEntry';
    export { leaguePathView, qualifyingLegDate, qualifyingLegDay } from './src/lib/soccerEuropeanQualifying';
    export { playerClubPoints } from './src/lib/soccerEuropeanPoints';
    export { savedClubCampaign, savedClubCampaignScoring, savedSeasonCompetitions, clubCampaignAssistLimit } from './src/lib/soccerSeasonCompetitions';` },
  format: 'esm', write: false, platform: 'node', bundle: true, tsconfig: 'tsconfig.app.json',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { saves, FALLBACK_CLUBS: clubs, advanceCareerPlayedLeague: act, readPendingPlayedLeague: view } = game;
function seed(value) {
  Math.random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
export function academyOffer(year, club) {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = year - 2;
  const youth = game.initCareer('Jo Fields', 'Spain', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = game.advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === club);
  return { offers, home, academy: youth.academyClubName };
}
function signed(year, club = 'Real Madrid') {
  const { offers, home } = academyOffer(year, club);
  assert.ok(home, year + ' academy offer for ' + club);
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1,
    historicalLaLiga: 1, spanishCalendarEdition: 2 };
}
function closeLeague(s, value) {
  seed(value);
  const day = game.advanceProSeason(s, clubs, true, false, false, true);
  return completeLeague(day);
}
export function playSpanishFinal(day, reload) {
  const { fixture } = game.domesticFinalView(day, clubs);
  let state = reload(act(day, clubs, { kind: 'cup-start', fixture }));
  for (let i = 0; i < 6; i++) {
    const v = game.domesticFinalView(state, clubs);
    if (v.match.stop) state = reload(act(state, clubs, { kind: 'cup-call', id: v.match.stop.id, choice: 'commit' }));
    else if (v.extraNeeded) state = reload(act(state, clubs, { kind: 'cup-extra', fixture }));
    else if (v.duel && !v.aim) state = reload(act(state, clubs, { kind: 'cup-kick', fixture, aim: 'left' }));
    else break;
  }
  return reload(act(state, clubs, { kind: 'cup-confirm', fixture }));
}

function completeLeague(opening) {
  let day = opening;
  for (let steps = 0; steps < 76; steps++) {
    const v = view(day);
    if (!v) return null;
    if (v.state === 'finished') return day;
    day = act(day, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  throw Error('League did not finish');
}

// Stop on exactly one cup day without showing the next leg or winner.
function nextCopa(opening) {
  let state = opening;
  for (let step = 0; step < 90; step++) {
    const v = view(state);
    assert.ok(v?.copa);
    if (v.copa.due || v.state === 'finished') return state;
    const next = act(state, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
    assert.notEqual(next, state);
    state = next;
  }
  throw Error('No next cup date');
}
function datedMadrid(year, draw, legs = false, edition = 2) {
  const player = { ...signed(year), historicalCopaDraw: edition, historicalCopaCalendar: 1, ...(legs && { historicalCopaLegs: legs === 2 ? 2 : 1 }) };
  seed(draw);
  return game.advanceProSeason(player, clubs, true, false, false, true);
}

export function copaDriver() {
  let reloads = 0;
  function reload(s) {
    const out = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(s, 1));
    assert.ok(saves.isSoccerCareerSave(out));
    if (out.pendingPlayedLeague) assert.ok(view(out)?.copa);
    reloads++;
    return out;
  }
  function turn(day, action) {
    const next = act(day, clubs, action);
    assert.ok(day !== next, JSON.stringify(action));
    return reload(next);
  }
  function play(day, choice, final, beforeConfirmation) {
    const fixture = final ? game.domesticFinalView(day, clubs).fixture : view(day).copa.next.fixture;
    const cmd = action => final ? action : { kind: 'copa-leg', action };
    const start = cmd({ kind: 'cup-start', fixture });
    let state = turn(day, start);
    for (let i = 0; i < 7; i++) {
      const live = final ? game.domesticFinalView(state, clubs) : view(state).copa.live;
      assert.equal(live.match.fixture, fixture);
      for (const blocked of [start, { kind: 'finish' }, { kind: 'copa-sim', fixture: view(day).copa.next.fixture },
        { kind: 'next-decision' }, cmd({ kind: 'cup-confirm', fixture: 'stale' })]) {
        assert.ok(act(state, clubs, blocked) === state, blocked.kind);
      }
      const stop = live.match.stop;
      const next = cmd(stop ? { kind: 'cup-call', id: stop.id, choice }
        : live.extraNeeded ? { kind: 'cup-extra', fixture }
          : live.duel && !live.aim ? { kind: 'cup-kick', aim: 'left', fixture } : { kind: 'cup-confirm', fixture });
      const confirm = cmd({ kind: 'cup-confirm', fixture });
      if (next.kind === 'cup-confirm' || next.action?.kind === 'cup-confirm') {
        beforeConfirmation?.(live);
        state = turn(state, confirm);
        assert.ok(act(state, clubs, confirm) === state);
        return state;
      }
      assert.ok(act(state, clubs, confirm) === state);
      state = turn(state, next);
      assert.ok(act(state, clubs, next) === state);
    }
    throw Error('Cup leg did not finish');
  }
  return { reload, turn, play, get reloads() { return reloads; } };
}

export { game, saves, clubs, act, view, seed, signed, closeLeague, completeLeague, nextCopa, datedMadrid };
