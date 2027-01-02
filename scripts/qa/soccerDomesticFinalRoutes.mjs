// Follow a played domestic final into the next season through public
// career actions. Use the same save codec as the in-browser career.
import assert from 'node:assert/strict';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const { value: { engine: E, saves } } = await bundleTransferBrief();
const clubs = E.FALLBACK_CLUBS;
function seeded(seed, fn) {
  const now = Date.now, original = Math.random;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return fn(); } finally { Date.now = now; Math.random = original; }
}
function reload(c) {
  const next = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(c, 1));
  assert.ok(saves.isSoccerCareerSave(next));
  return next;
}
function sign(club, country) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => E.initCareer('Alex', country, 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => E.advanceYouthYear(youth, clubs));
  const offer = offers.pendingOffers.find(o => o.club.name === club);
  assert.ok(offer, club);
  const signed = seeded(12310, () => E.acceptOffer(offers, offer));
  if (club === 'Middlesbrough') signed.championshipPromotionRules = 'championship-promotion-2026-27-v1';
  return signed;
}

function play(c, action) {
  const next = seeded(11356, () => E.advanceCareerPlayedLeague(c, clubs, action));
  assert.notEqual(next, c, 'Rejected ' + action.kind);
  return reload(next);
}
function reach(signed, seed) {
  let c = seeded(seed, () => E.advanceProSeason(structuredClone(signed), clubs, true, false, false, true));
  const row = c.pendingPlayedLeague?.season;
  if (!row || row.injury || !row.domesticCup) return;
  for (let i = 0; i < 100; i++) {
    const v = E.readPendingPlayedLeague(c);
    if (v.state === 'finished') return c;
    c = play(c, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
      : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  assert.fail('League did not finish');
}
function finish(c, aim) {
  const { fixture } = E.domesticFinalView(c, clubs);
  c = play(c, { kind: 'cup-start', fixture });
  for (let i = 0; i < 6; i++) {
    const v = E.domesticFinalView(c, clubs);
    if (v.match.stop) c = play(c, { kind: 'cup-call', id: v.match.stop.id, choice: 'commit' });
    else if (v.extraNeeded) c = play(c, { kind: 'cup-extra', fixture });
    else if (v.duel && !v.duel.result) c = play(c, { kind: 'cup-kick', fixture, aim });
    else return play(c, { kind: 'cup-confirm', fixture });
  }
  assert.fail('Final did not finish');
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

function followingSummer(c, row) {
  for (let i = 0; i < 25 && c.phase !== 'playing'; i++) c = reload(seeded(233 + i, () => review(c)));
  assert.equal(c.phase, 'playing');
  assert.equal(c.currentClub, row.club);
  assert.deepEqual(c.seasons.at(-1).playedDomesticFinal, row.playedDomesticFinal);
  return c;
}

function check(c, closing, worldKey) {
  const row = c.seasons.at(-1);
  const winner = row.domesticCup ? row.club : row.playedDomesticFinal.opponent;
  const original = structuredClone(row.cupRun);
  assert.equal(c.phone.world.cups[worldKey], winner);
  assert.deepEqual(E.readCareerPlayedLeague(row), closing.pendingPlayedLeague.ledger);
  assert.equal(E.getCareerTotals([row]).domesticCups, Number(row.domesticCup));
  if (!['Bundesliga', 'Premier League'].includes(worldKey)) {
    c = followingSummer(c, row);
    assert.equal(E.openingKickCompetition(c), null);
    const next = reload(seeded(19888, () => E.advanceProSeason(c, clubs, true)));
    assert.equal(next.seasons.at(-1).year, row.year + 1);
    assert.deepEqual(next.seasons.at(-2).cupRun, original);
    assert.deepEqual(next.seasons.at(-2).playedDomesticFinal, row.playedDomesticFinal);
    assert.equal(next.seasons.at(-2).domesticCup, row.domesticCup);
    console.log(row.club, row.playedLeague.league, row.cupRun.cup, winner, row.cupRun.final.for, row.cupRun.final.against);
    return;
  }
  const german = worldKey === 'Bundesliga';
  const q = german ? c.germanSupercupQualification : c.extraCupQualification;
  assert.equal(q.status, 'ready');
  assert.equal(q.cupWinner, winner);
  assert.equal(q.eventYear, row.year + 1);
  assert.equal(q.entrants[1].club, winner === q.leagueWinner ? q.runnerUp : winner);
  assert.equal(q.entrants[1].via, winner === q.leagueWinner ? 'league-runner-up' : german ? 'dfb-pokal-winner' : 'fa-cup-winner');
  c = followingSummer(c, row);
  assert.equal(E.openingKickCompetition(c), q.entrants.some(e => e.club === c.currentClub) ? q.competition : null);
  const next = reload(seeded(19888, () => E.advanceProSeason(c, clubs, true)));
  assert.deepEqual(next.seasons.at(-2).cupRun, original);
  assert.deepEqual(next.seasons.at(-2).playedDomesticFinal, row.playedDomesticFinal);
  const match = german ? next.seasons.at(-1).germanSupercup : next.seasons.at(-1).extraCups?.[0];
  assert.equal(match.eventYear, q.eventYear);
  assert.deepEqual(match.entrants, q.entrants);
  console.log(row.club, row.playedLeague.league, row.cupRun.cup, winner, '=>', q.eventYear, q.competition, JSON.stringify(match.entrants), match.score);
  return match;
}
for (const [club, country, worldKey, league] of [
  ['Bayern Munich', 'Germany', 'Bundesliga', 'Bundesliga'], ['Wolfsburg', 'Germany', 'Bundesliga', '2. Bundesliga'],
  ['Arsenal', 'England', 'Premier League', 'Premier League'], ['Middlesbrough', 'England', 'Premier League', 'Championship'],
  ['Real Madrid', 'Spain', 'La Liga', 'La Liga'], ['Real Oviedo', 'Spain', 'La Liga', 'Segunda Division'],
  ['Inter Milan', 'Italy', 'Serie A', 'Serie A'], ['Cremonese', 'Italy', 'Serie A', 'Serie B'],
  ['PSG', 'France', 'Ligue 1', 'Ligue 1'], ['Metz', 'France', 'Ligue 1', 'Ligue 2'],
]) {
  const signed = sign(club, country);
  assert.equal(E.careerPlayedDivision(signed, clubs), league);
  if (club === 'Bayern Munich') {
    const c = reach(signed, 1388356951);
    for (const aim of ['left', 'centre']) {
      const history = finish(c, aim);
      assert.equal(history.seasons.at(-1).domesticCup, aim === 'centre');
      check(history, c, worldKey);
    }
    continue;
  }
  if (['Wolfsburg', 'Arsenal', 'Middlesbrough'].includes(club)) {
    const [seed, opponent, score] = {
      Wolfsburg: [1388362906, 'Dortmund', [5, 0]],
      Arsenal: [1388346629, 'Liverpool', [1, 2]],
      Middlesbrough: [1388366876, 'Man United', [1, 0]],
    }[club];
    const c = reach(signed, seed);
    const history = finish(c, 'centre');
    assert.equal(history.seasons.at(-1).domesticCup, true);
    const opener = check(history, c, worldKey);
    assert.equal(opener.entrants[0].club, opponent);
    assert.deepEqual(opener.score, score);
    continue;
  }
  // Pin every final encountered in the discovery run. A search for
  // the first win alone could hide a changed draw or a missing loss.
  const fixtures = {
    'Real Madrid': [[1388346232, 2, 1, true]],
    'Real Oviedo': [[1388350599, 0, 4, false],
      [1388362906, 1, 2, false],
      [1388364891, 0, 1, false],
      [1388377198, 1, 1, false],
      [1388385535, 0, 1, false],
      [1388387520, 1, 4, false],
      [1388395857, 0, 3, false],
      [1388397842, 1, 0, true]],
    'Inter Milan': [[1388346629, 3, 1, true]],
    'Cremonese': [[1388346232, 1, 5, false],
      [1388350599, 4, 0, true]],
    'PSG': [[1388346232, 1, 2, false],
      [1388346629, 0, 2, false],
      [1388348217, 3, 1, true]],
    'Metz': [[1388350599, 0, 3, false],
      [1388362906, 2, 0, true]],
  }[club];
  let found = false;
  for (const [seed, gf, ga, won] of fixtures) {
    const c = reach(signed, seed);
    assert.ok(c, club + ' ' + seed);
    const history = finish(c, 'centre');
    const season = history.seasons.at(-1);
    assert.deepEqual([season.cupRun.final.for, season.cupRun.final.against, season.domesticCup], [gf, ga, won]);
    check(history, c, worldKey);
    found ||= won;
  }
  assert.ok(found, club);
}
