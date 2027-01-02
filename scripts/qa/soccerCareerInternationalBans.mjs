// Run with TZ=UTC. These careers earn the dismissal before the move.
// No completed record is edited to introduce a suspension.
import assert from 'node:assert/strict';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { fastItalianAction, italianSummer, openItalianSeason } from './soccerCareerItalianDiscipline.mjs';
import { signSpanishPlayer } from './soccerCareerSpanishDiscipline.mjs';
import { reviewGermanHistory } from './soccerCareerGermanSeason.mjs';

const view = game.readPendingPlayedLeague;
const rules = { italianDiscipline: 1, italianMatchModel: 1, spanishMatchStats: 1, spanishDiscipline: 1, internationalDiscipline: 1 };
const english = { playedLeaguePreparation: 'premier-league-player-preparation-v1',
  playedLeagueScoring: game.PLAYED_PREMIER_SCORING_2026_V2, playedLeagueBook: 'premier-league-match-book-v1',
  playedLeagueDepth: 'premier-league-squad-depth-v2', playedPremierStrength: 'played-premier-club-strength-2026-v1',
  playedPremierClock: 'premier-clock-v2' };

Date.now = () => 1800000000000;
let reads = 0;
function reload(state) {
  const decoded = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(decoded));
  reads++;
  return decoded;
}

function act(state, action) {
  const next = game.advanceCareerPlayedLeague(state, clubs, action);
  assert.notEqual(next, state, state.currentLeague + ' ' + action.kind);
  return reload(next);
}

function summer(state) {
  for (let i = 0; state.phase !== 'playing' && i < 45; i++) state = reload(reviewGermanHistory(game, state));
  assert.equal(state.phase, 'playing');
  return state;
}

function finish(state) {
  for (let i = 0; i < 120; i++) {
    const board = view(state);
    assert.ok(board, state.currentLeague);
    if (board.preparation?.phase === 'choose') {
      state = act(state, { kind: 'prepare', choice: 'train' });
      const moment = view(state).preparation?.current?.moment;
      if (moment) state = act(state, { kind: 'preparation-decision', id: moment.id, choice: moment.choices[0] });
      state = act(state, { kind: 'round' });
      continue;
    }
    const action = fastItalianAction(board);
    if (action.kind === 'finish') seed(44 + board.year);
    state = act(state, action);
    if (action.kind === 'finish') return state;
  }
  assert.fail('Career did not finish');
}

function transfer(state, league) {
  seed(24);
  const [offer] = game.generateContractOffers(clubs.filter(c => c.league === league), state.overall, state.age);
  const moved = reload(game.acceptOffer(reload(state), offer));
  assert.equal(moved.currentLeague, league);
  return moved;
}

function verifyMove(original, league, origin, reason, preparation = false) {
  const incoming = transfer(original, league);
  const ban = { origin, reason };
  const field = origin === 'Spain' ? 'pendingSpanishDismissal' : 'pendingItalianBan';
  assert.equal(incoming[field], reason);
  seed(1388345439);
  const annual = reload(game.advanceProSeason(reload(incoming), clubs));
  const first = annual.seasons.at(-1);
  assert.deepEqual(first.transferredBan, ban);
  assert.equal(first.leagueSuspensions, 1);
  assert.equal(first.suspensionMatches, undefined);
  assert.equal(annual[field], undefined);

  const next = reload(openItalianSeason(incoming, 1));
  const { ledger } = next.pendingPlayedLeague;
  assert.deepEqual(ledger.transferredBan, ban);
  assert.equal(ledger.player.appearances[0], null);
  assert.ok(ledger.transferBanSeal);
  for (const edit of [{ transferBanSeal: undefined }, { transferredBan: undefined },
    { transferredBan: { ...ban, reason: 'changed' } }]) {
    assert.equal(game.readPlayedLeague({ ...ledger, ...edit }), null);
  }
  assert.equal(view({ ...next, [field]: undefined }), null);
  assert.equal(view({ ...next, [field]: [reason] }), null);
  assert.equal(view({ ...next, pendingPlayedLeague: { ...next.pendingPlayedLeague,
    season: { ...next.pendingPlayedLeague.season, servedItalianBan: 'red' } } }), null);
  const start = view(next);
  assert.equal(start.nextOwn.personalDiscipline.transferredFrom, origin);
  assert.equal(start.nextOwn.personalDiscipline.suspended, reason);
  assert.deepEqual(start.nextOwn.personalDiscipline.cards, []);
  if (preparation) {
    // The first-season preparation chapter stays closed after a full
    // Italian season. Also test the selection rules on the same roster.
    assert.equal(incoming.playedLeagueCareer, true);
    assert.equal(ledger.preparation, undefined);
    assert.ok(ledger.book);
    assert.equal(game.openPlayedLeague(ledger, true, [true, true, true]), null);
    const chapter = game.openPlayedLeague(ledger, true, [false, true, true]);
    assert.equal(chapter.preparation.eligible[0], false);
    assert.equal(game.playedLeagueView(chapter).preparation.phase, 'choose');
    for (const choice of ['recover', 'train']) {
      const prepared = game.preparePlayedLeagueMatch(chapter, choice);
      const played = game.playLeagueMinutes(prepared, { kind: 'kickoff', fixture: start.nextOwn.id });
      assert.equal(game.playedLeagueView(played).live.appearance, null);
      assert.equal(game.playedLeagueView(played).live.stop, null);
    }
  }
  const jumped = act(next, { kind: 'next-decision' });
  assert.equal(view(jumped).roundsPlayed, 1);
  const live = act(next, { kind: 'kickoff', fixture: start.nextOwn.id });
  assert.equal(view(live).live.appearance, null);
  assert.equal(view(live).live.stop, null);
  assert.equal(view(live).live.personalDiscipline.suspended, reason);
  const served = act(live, { kind: 'whistle', fixture: start.nextOwn.id });
  assert.deepEqual(view(served).stats, start.stats);
  assert.equal(view(served).roundsPlayed, 1);
  assert.equal(view(served).nextOwn.personalDiscipline.back, true);
  const completed = finish(served);
  const row = completed.seasons.at(-1);
  assert.equal(completed[field], undefined);
  assert.deepEqual(row.transferredBan, ban);
  assert.ok(row.leagueSuspensions >= 1);
  assert.equal(row.playedLeague.rounds[0].appearance, null);
  assert.ok(game.readCareerPlayedLeague(row));
  for (const edit of [{ apps: 0 }, { goals: -1 }, { assists: -1 }, { cleanSheets: -1 },
    { goals: [row.goals] }, { servedItalianBan: 'red' }]) {
    assert.equal(game.readCareerPlayedLeague({ ...row, ...edit }), null);
  }
  const damaged = [undefined, { ...ban, origin: [origin] }, { ...ban, reason: [reason] },
    { ...ban, extra: true }, { ...ban, origin: origin === 'Italy' ? 'Spain' : 'Italy' }];
  for (const transferredBan of damaged) {
    assert.equal(game.readPlayedLeague({ ...ledger, transferredBan }), null);
    assert.equal(game.readCareerPlayedLeague({ ...row, transferredBan }), null);
  }
  assert.equal(game.readCareerPlayedLeague({ ...row, leagueSuspensions: row.leagueSuspensions + 1 }), null);
  for (const end of [annual, completed]) {
    const returned = transfer(summer(end), origin === 'Spain' ? 'La Liga' : 'Serie A');
    seed(1388345440);
    const third = reload(game.advanceProSeason(returned, clubs));
    assert.equal(third[field], undefined);
    assert.equal(third.seasons.at(-1).leagueSuspensions, undefined);
    assert.deepEqual(third.seasons.at(-2).transferredBan, ban);
    for (const transferredBan of damaged) {
      const seasons = [...returned.seasons.slice(0, -1), { ...returned.seasons.at(-1), transferredBan }];
      seed(1388345440);
      const repaired = reload(game.advanceProSeason({ ...returned, seasons }, clubs));
      assert.equal(repaired.seasons.at(-1).leagueSuspensions, undefined);
      assert.equal(repaired[field], undefined);
    }
  }
  console.log(origin, reason, 'served at', incoming.currentClub, 'in', league, 'played and annual, no repeat on return');
}

const italy = italianSummer('Enzo Ferri', rules);
assert.equal(italy.pendingItalianBan, 'accumulation');
for (const league of ['Premier League', 'La Liga', 'Ligue 1', 'Bundesliga']) verifyMove(italy, league, 'Italy', 'accumulation');
const booked = italianSummer('Francesco Romano', { ...rules, ...english });
assert.equal(booked.pendingItalianBan, 'second-yellow');
verifyMove(booked, 'Premier League', 'Italy', 'second-yellow', true);

const madrid = { ...signSpanishPlayer('CB', 'Drew Young', 2025), ...rules };
const spain = summer(finish(reload(openItalianSeason(madrid))));
assert.equal(spain.pendingSpanishDismissal, 'red');
for (const league of ['Serie A', 'Premier League']) verifyMove(spain, league, 'Spain', 'red');
console.log('International suspension reloads', reads);
