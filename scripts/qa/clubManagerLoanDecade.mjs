// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs --decade Everton
// Repeat for Liverpool. Only loans and in-game extension offers are
// used. No sacking stays on so the same club can cross both divisions.
import assert from 'node:assert/strict';

export function premierCareer({ game, reload }, club) {
  assert.ok(club === 'Everton' || club === 'Liverpool');
  const { cm } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('domestic loans: ten seasons');
  let state = game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  let windows = 0, extensions = 0, loans = 0, reloads = 0, fixtures = 0;
  const resume = s => {
    const snapshot = value => ({
      season: value.season, week: value.week, cash: value.budget, total: cm.premierLoanQuota(value)?.total,
      registrations: value.squad.filter(p => p.onLoan).map(p => [p.name, p.loanFrom, p.loanBreakFee, p.loanOptionFee]),
    });
    const expected = snapshot(s);
    const actual = reload(s);
    assert.deepEqual(snapshot(actual), expected);
    assert.equal(actual.premierLoanRules, 1);
    reloads++;
    return actual;
  };
  const field = (s, id) => s.leagueOverrides?.[id] ?? cm.REAL_LEAGUES.find(l => l.id === id).clubs;
  const check = (s, total) => {
    const q = cm.premierLoanQuota(s);
    const league = cm.careerLeagueOf(s).id;
    assert.ok(field(s, league).includes(s.clubName));
    assert.equal(league, s.leagueClubs.length === 20 ? 'premier' : 'championship');
    if (league === 'premier') {
      assert.ok(q);
      assert.equal(q.total, total);
      assert.ok(q.total <= 4 && q.active.length <= 2);
      assert.equal(new Set(q.active).size, q.active.length);
    } else {
      assert.equal(q, null);
      assert.equal(s.leagueClubs.length, 24);
    }
    const opening = club === 'Liverpool' && s.season === 1;
    if (opening) assert.equal(s.squad.find(p => p.name === 'Ronald Araujo')?.loanFrom, 'Barcelona');
    assert.equal(cm.activeLoans(s), total + Number(opening));
    assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
    assert.ok(Number.isFinite(s.budget));
    return q;
  };
  let carry = [];
  for (let year = 1; year <= 10; year++) {
    state = resume(state);
    assert.equal(state.season, year);
    assert.equal(cm.worldYear(state), 2025 + year);
    const inherited = club === 'Liverpool' && year === 1 ? ['Ronald Araujo'] : [];
    assert.deepEqual(state.squad.filter(p => p.onLoan).map(p => p.name).sort(), [...carry, ...inherited].sort());
    let used = carry.length;
    check(state, used);
    const before = loans;
    const opening = cm.marketForScreen(state);
    const domestic = club => field(state, 'premier').includes(club) || field(state, 'championship').includes(club);
    const choices = opening.filter(p => p.age <= 29 && p.position !== 'GK' &&
      domestic(p.club) && cm.loanEligible(state, p));
    for (const p of choices) {
      if (used >= 2 || cm.squadPlacesUsed(state) >= 30) break;
      if (cm.doorRefusal(state, p, 'loan')) continue;
      const agreed = cm.loanIn(state, p);
      assert.ok(agreed, 'Available loan refused ' + p.name);
      state = resume(agreed);
      loans++;
      check(state, ++used);
    }
    let january = false;
    carry = [];
    for (let week = 0; week < 160; week++) {
      if (!january && state.transferWindow === 'january') {
        january = true;
        state = resume(state);
        windows++;
        for (const p of state.squad.filter(p => p.onLoan)) {
          const offer = cm.loanExtensionOffer(state, p);
          if (!offer?.quote) continue;
          const signed = cm.requestLoanExtension(state, p.id, offer.quote);
          assert.ok(signed);
          state = resume(signed);
          check(state, used);
          assert.equal(cm.requestLoanExtension(state, p.id, offer.quote), null);
          carry.push(p.name);
          extensions++;
          break;
        }
      }
      const available = cm.withUpcomingMatchAvailability(state).squad;
      const xiIds = cm.autoPickXI(available, cm.FORMATIONS[state.formationIndex], true);
      const result = cm.playNextEntry({ ...state, xiIds }, { skipHalftime: true });
      assert.ok(!result.blocked, result.blocked);
      state = result.state;
      check(state, used);
      if (result.kind === 'seasonOver') break;
      assert.ok(week < 159);
    }
    assert.ok(january);
    state = resume(state);
    const review = cm.finishSeason(state);
    const team = state.table.find(row => row.club === state.clubName);
    const games = team.w + team.d + team.l;
    assert.equal(games, cm.careerLeagueOf(state).id === 'premier' ? 38 : 46);
    assert.equal(team.pts, 3 * team.w + team.d);
    console.log(club, year, 'games', games, 'squad', state.squad.length, 'new', loans - before,
      'extended', carry.join() || 'none', 'points', review.summary.points);
    fixtures += games;
    state = cm.startNextSeason(review.state);
  }
  const finish = resume(state);
  assert.equal(finish.season, 11);
  check(finish, carry.length);
  assert.deepEqual(finish.squad.filter(p => p.onLoan).map(p => p.name).sort(), carry.sort());
  assert.ok(fixtures > 380 && fixtures <= 452);
  assert.equal(windows, 10);
  assert.ok(extensions > 0);
  console.log(club, '10 seasons', { windows, loans, extensions, fixtures, reloads, year: cm.worldYear(finish) });
}
