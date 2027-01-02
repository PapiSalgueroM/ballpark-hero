// Run clubManagerCareerContinuity.mjs --italian-pyramid. Keep the
// original seed, the first 15 signings and the fixtures of the three
// careers that stayed in Serie A before the divisions were connected.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

const cases = [
  ['Lecce', 20, 18, ['Bari', 'Chievo Verona', 'Lecce'], ['Siena', 'Atalanta', 'Livorno']],
  ['AC Milan', 2, 71, ['Cagliari', 'Lecce', 'Cesena'], ['Atalanta', 'Livorno', 'Cittadella']],
  [null, 20, 7, ['Brescia', 'Bari', 'Rowan Borough'], ['Torino', 'Sassuolo', 'Crotone']],
];
const top = 'seriea2010', lower = 'serieb2010';
const entrants = ['Juve Stabia', 'Nocerina', 'Gubbio', 'Hellas Verona'];
const num = scores => Object.keys(scores || {}).length;
export function checkItalianCareer({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const prior = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const record = { signings: 0, peakChars: 0, reloads: 0, seasons: 0, jobs: 0, results: 0, loans: 0, budgets: 0 };
  function read(state) {
    const stamp = s => hash([s.season, s.week, s.clubName, s.leagueClubs, s.leagueOverrides, s.customClub,
      s.table, s.pairResults, s.calendar, s.budget, s.summerBudget, s.squad.map(p => [p.name, p.id, p.age, p.contractYears])]);
    const before = stamp(state);
    const next = reopen(state, record);
    assert.equal(stamp(next), before);
    assert.equal(next.historicalItalianPyramid, 1);
    return next;
  }
  function start(club) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('italian-first|' + club);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    cm.registerLeagueOverrides(null);
    if (club) return game.turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES));
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, record, 'era2010', 83, 'seriea');
    const s = game.turnOnNoSack(fresh);
    assert.equal(s.customClub.replacedClub, 'Cesena');
    assert.equal(s.squad.length, 15);
    assert.equal(s.customClub.foundingItalianLeague, 1);
    return read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: 1 })));
  }
  function finish(state) {
    let s = state;
    for (let i = 0; i < 160; i++) {
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      s = turn.state;
      if (s.customClub && (i % 6 === 0 || s.calendar[s.week - 1]?.coppaDate)) s = read(s);
      if (turn.kind === 'seasonOver') {
        const review = cm.finishSeason(read(s));
        checkTable(review);
        const closed = read(review.state);
        assert.equal(num(closed.pairResults[top]), 380);
        if (s.season > 1) assert.equal(num(closed.pairResults[lower]), 462);
        record.seasons++;
        return closed;
      }
      if (!s.customClub && i % 12 === 0) s = read(s);
    }
    assert.fail('Season stalled');
  }
  function divisions(next) {
    const a = next.leagueOverrides[top], b = next.leagueOverrides[lower];
    assert.equal(a.length, 20);
    assert.equal(b.length, 22);
    assert.equal(new Set([...a, ...b]).size, 42);
    const id = cm.careerLeagueOf(next).id;
    assert.deepEqual(new Set(next.leagueClubs), new Set(next.leagueOverrides[id]));
    assert.equal(next.calendar.filter(e => e.type === 'league').length, id === top ? 38 : 42);
    for (const league of [top, lower]) {
      const table = league === id ? next.table : next.world[league].table;
      assert.deepEqual(new Set(table.map(t => t.club)), new Set(next.leagueOverrides[league]));
      assert.ok(table.every(t => t.w + t.d + t.l === 0));
    }
    if (next.customClub) {
      assert.equal(next.customClub.leagueId, id);
      assert.equal(next.customClub.name, next.clubName);
      assert.ok(![...a, ...b].includes(next.customClub.replacedClub));
    }
    return id;
  }
  function summer(s) {
    const digest = hash(s);
    const quote = game.summerFinanceQuote(s, s.pendingSummary.position);
    const fate = cm.seasonFate(s);
    const from = cm.careerLeagueOf(s).id;
    assert.equal(hash(s), digest);
    const next = read(cm.startNextSeason(s));
    assert.equal(next.season, s.season + 1);
    const to = divisions(next);
    assert.equal(quote.opening, next.budget, s.clubName + ' forecast in year ' + s.season);
    assert.equal(quote.division, cm.careerLeagueOf(next).name);
    if (from !== to) assert.equal(fate, to === top ? 'up' : 'down');
    record.budgets++;
    console.log('SUMMER', s.clubName, s.season, s.pendingSummary.position, s.pendingSummary.points, 'to', next.clubName, to, next.budget);
    return next;
  }
  function appointments(state) {
    let s = state, promoted;
    for (let i = 0; i < 12; i++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    s = read(s);
    for (const id of [top, lower]) {
      const club = s.leagueOverrides[id].find(t => !cm.ERA_LEAGUES.era2010.some(l => l.clubs.includes(t)) && t !== s.clubName);
      assert.ok(cm.applyTargets(s).some(t => t.club === club && t.leagueId === id));
      const offer = game.germanOfferRecord(s, club);
      assert.equal(offer?.league, id === top ? 'Serie A' : 'Serie B');
      const open = { club, league: id, tier: 2, season: 2, week: s.week, matchesLeft: (id === top ? 38 : 42) - offer.games,
        roll: 0, status: 'accepted' };
      const waiting = { ...s, jobHunt: { open, cooldowns: [], sentSeason: 2, sent: 1, summerMove: null } };
      const before = hash(waiting);
      const joined = game.joinClubNow(waiting);
      assert.ok(joined, club);
      assert.equal(hash(waiting), before);
      const next = read(joined);
      assert.equal(next.clubName, club);
      assert.equal(next.customClub, undefined);
      assert.equal(cm.careerLeagueOf(next).id, id);
      const row = next.table.find(t => t.club === club);
      assert.equal(row.pts, offer.points);
      assert.equal(row.w + row.d + row.l, offer.games);
      assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
      for (const league of [top, lower]) {
        const restore = key => key.replace('Rowan Borough', 'Cesena');
        assert.deepEqual(next.leagueOverrides[league], s.leagueOverrides[league].map(restore));
        assert.equal(num(s.pairResults[league]), num(next.pairResults[league]));
        for (const [key, score] of Object.entries(s.pairResults[league])) {
          assert.deepEqual(next.pairResults[league][restore(key)], score);
          record.results++;
        }
      }
      console.log('MOVE', state.clubName, club, offer.league, offer.games, offer.points, 'pts');
      if (id === top) promoted = next;
      record.jobs++;
      s = read(s);
    }
    return promoted;
  }
  const vacancies = [];
  function rehire(snapshot) {
    // Turn the safety setting off in a copy, then use the real weekly
    // offers, dismissal settlement, job acceptance and save boundary.
    Math.random = game.keyedRng('journey|null|' + snapshot.season);
    let s = read(snapshot);
    for (let i = 0; i < 14; i++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    delete s.startOptions.noSack;
    s.sacked = true;
    s.boardConfidence = 0;
    assert.equal(cm.managerJobAvailable(s, s.customClub.replacedClub), false);
    let out = read(cm.enterWilderness(s));
    for (let i = 0; i < 12 && !out.wilderness.offers.length; i++) out = read(cm.wildernessWeek(out));
    const [offer] = out.wilderness.offers;
    assert.ok(offer && offer.club !== s.clubName && offer.club !== s.customClub.replacedClub);
    const before = hash(out);
    const hired = cm.acceptWildernessJob(out, offer.club);
    assert.ok(hired, offer.club);
    assert.equal(hash(out), before);
    const joined = read(hired);
    assert.equal(joined.season, s.season + 1);
    assert.equal(joined.clubName, offer.club);
    assert.equal(joined.customClub, undefined);
    assert.equal(joined.wilderness, null);
    assert.equal(joined.sacked, false);
    const all = [...joined.leagueOverrides[top], ...joined.leagueOverrides[lower]];
    assert.equal(new Set(all).size, 42);
    assert.ok(all.includes('Cesena') && !all.includes(s.clubName));
    if (s.season === 1) {
      const records = game.worldRosterView(joined).records;
      const keys = new Set(game.italianLoanReturns2010(s.worldSeed).filter(l => !l.shared).map(l => l.key));
      assert.equal(keys.size, 78);
      for (const key of keys) assert.equal(records.filter(r => r.key === key).length, 1, key);
    }
    console.log('VACANCY', s.season, s.week, offer.club, joined.season);
  }
  try {
    for (const [club, rank, points, down, up] of cases) {
      const s = start(club);
      if (!club) vacancies.push(structuredClone(s));
      const review = finish(s);
      assert.deepEqual([review.pendingSummary.position, review.pendingSummary.points], [rank, points]);
      const old = structuredClone(review);
      delete old.pairResults[top][Object.keys(old.pairResults[top])[0]];
      assert.equal(cm.startNextSeason(old), old);
      // The new club isn't an employer until its league enters the job list.
      assert.equal(cm.startNextSeason(review, up[0]), review);
      let next = summer(review);
      if (!club) vacancies.push(structuredClone(next));
      assert.ok(down.every(c => next.leagueOverrides[lower].includes(c)));
      assert.ok(up.every(c => next.leagueOverrides[top].includes(c)));
      assert.ok(entrants.every(c => next.leagueOverrides[lower].includes(c)));
      for (const key of new Set(game.italianLoanReturns2010(s.worldSeed).filter(l => !l.shared).map(l => l.key))) {
        const records = game.worldRosterView(next).records.filter(r => r.key === key);
        assert.equal(records.length, 1, key);
        const [r] = records;
        if (r.status === 'owned') assert.ok(r.player.contractYears > 0 && !r.player.onLoan);
        if (!club) assert.notEqual(r.owner, next.clubName);
        record.loans++;
      }
      const corrupt = structuredClone(next);
      corrupt.leagueOverrides[lower][0] = corrupt.leagueOverrides[top][0];
      assert.equal(cm.loadCareer(JSON.stringify(cm.trimCareer(corrupt))), null);
      next = read(next);
      const promoted = appointments(structuredClone(next));
      assert.equal(promoted.clubName, up[0]);
      next = read(next);
      for (let year = 2; year <= 3; year++) next = summer(finish(next));
      if (club === 'AC Milan') {
        // A promoted club appears on the job list once the new field is active.
        let moved = read(promoted);
        for (let year = 2; year <= 3; year++) moved = summer(finish(moved));
      }
    }
    assert.deepEqual([record.jobs, record.loans, record.seasons, record.budgets, record.signings], [6, 234, 11, 11, 15]);
    console.log('ITALIAN PYRAMID', JSON.stringify(record));
    assert.equal(vacancies.length, 2);
    for (const snapshot of vacancies) rehire(snapshot);
  } finally {
    Date.now = now;
    Math.random = random;
    cm.restoreEngineRegistrations(prior);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
