// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs --balance Everton 0 recruit [protected]
// Use Liverpool or Everton, seed 0 or 1. Active builds on capped with press,
// talks, mentality and wage requests. Clauses adds January purchases.
// Purchase-first tries binding offers instead of summer buys and plain loans.
// Recruit and loans use the original decisions. Stop at a
// dismissal in ordinary careers. Protected uses the in-game No sacking
// option for an uninterrupted comparison with --decade.
import assert from 'node:assert/strict';

export function balance({ game, reload }, club, seed, policy, protection) {
  assert.ok(['Everton', 'Liverpool'].includes(club));
  assert.ok(['0', '1'].includes(seed));
  assert.ok(['recruit', 'capped', 'loans', 'active', 'clauses', 'purchase-first'].includes(policy));
  const first = policy === 'purchase-first';
  const active = policy === 'active' || policy === 'clauses' || first;
  const capped = active || policy === 'capped';
  const decisions = { answers: 0, talks: 0, defensive: 0, attacking: 0, requests: 0, approved: 0, booked: 0, paid: 0 };
  assert.ok(!protection || protection === 'protected');
  const { cm } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng(seed === '0' ? 'domestic loans: ten seasons' : 'second loan comparison');
  let s = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: seed === '0' ? 143 : 461 });
  if (protection) s = game.turnOnNoSack(s);
  let reloads = 0, fixtures = 0, seasons = 0, extensions = 0, purchases = 0, renewals = 0, loans = 0, splits = 0;
  const label = [club, seed, policy, protection || 'ordinary'].join('/');
  const inspect = state => ({
    club: state.clubName, season: state.season, week: state.week, cash: state.budget, board: state.boardConfidence,
    league: cm.careerLeagueOf(state).id, sacked: state.sacked, wage: cm.wageBill(state),
    roster: state.squad.map(p => [p.id, p.name, p.wage, p.contractYears, p.onLoan, p.loanFrom]),
    agreements: JSON.parse(JSON.stringify(state.loanExtensions ?? [])),
  });
  function resume(state) {
    const before = inspect(state);
    const current = reload(state);
    assert.deepEqual(inspect(current), before);
    assert.equal(game.boardMaySack(current), !protection);
    reloads++;
    return current;
  }
  function check() {
    assert.equal(s.clubName, club);
    assert.ok(Number.isFinite(s.budget));
    assert.ok(Number.isSafeInteger(cm.wageBill(s)) && cm.wageBill(s) > 0);
    const quota = cm.premierLoanQuota(s);
    if (quota) {
      assert.ok(quota.total <= 4 && quota.active.length <= 2);
      assert.equal(quota.active.length, new Set(quota.active).size);
    }
    assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
    for (const row of s.loanExtensions ?? []) {
      if (row.ended || !row.parentWage || row.club !== club) continue;
      const matches = s.squad.filter(p => p.worldRosterKey === row.key && p.onLoan);
      assert.equal(matches.length, 1);
      assert.equal(matches[0].wage, row.wage);
      assert.equal(matches[0].loanFrom, row.parent);
      assert.equal(game.worldRosterOwner(s, row.key), row.parent);
    }
  }
  const team = () => s.table.find(t => t.club === club);
  const recruit = () => {
    // Renew up to two starters and improve up to two starting positions.
    // Use the same transfer market and prices as the manager, no cash edits.
    for (const p of cm.expiringPlayers(s).filter(p => p.age <= 32).slice(0, 2)) {
      const next = cm.renewContract(s, p.id);
      if (!next || cm.wageBill(next) > cm.wageCapOf(s)) continue;
      s = resume(next);
      renewals++;
    }
    if (first) return;
    for (let step = 0; step < 2 && cm.squadPlacesUsed(s) < 29; step++) {
      const formation = cm.FORMATIONS[s.formationIndex];
      const xi = cm.autoPickXI(s.squad, formation);
      const ratings = formation.slots.map((slot, i) => ({
        positions: slot.allowed, rating: s.squad.find(p => p.id === xi[i])?.rating ?? 50,
      }));
      const gain = p => p.rating - Math.min(...ratings.filter(r => r.positions.includes(p.position)).map(r => r.rating));
      const choices = cm.marketForScreen(s).filter(p => p.age <= 28 && p.price <= s.budget && gain(p) >= 2)
        .sort((a, b) => gain(b) - gain(a) || a.price - b.price);
      let bought = false;
      for (const p of choices) {
        if (cm.doorRefusal(s, p, 'buy')) continue;
        const ask = cm.transferApproach(s, p).askingFee;
        if (cm.wageBill(s) + cm.wageFor({ ...p, isYouth: false }) > cm.wageCapOf(s)) continue;
        const next = cm.buyPlayer(s, p);
        if (!next) continue;
        assert.ok(Math.abs(s.budget - next.budget - ask) < 1e-6);
        s = resume(next);
        purchases++;
        bought = true;
        break;
      }
      if (!bought) break;
    }
  };
  for (let year = 1; year <= 10; year++) {
    s = resume(s);
    assert.equal(s.season, year);
    check();
    if (policy !== 'loans') recruit();
    const members = id => s.leagueOverrides?.[id] ?? cm.REAL_LEAGUES.find(l => l.id === id).clubs;
    const domestic = new Set([...members('premier'), ...members('championship')]);
    let winterRise = 0;
    const inherited = club === 'Liverpool' && year === 1 ? 1 : 0;
    const choices = cm.marketForScreen(s).filter(p => p.age <= 29 && p.position !== 'GK' &&
      domestic.has(p.club) && cm.loanEligible(s, p));
    for (const p of choices) {
      if (cm.activeLoans(s) - inherited >= 2 || cm.squadPlacesUsed(s) >= 30) break;
      if (cm.doorRefusal(s, p, 'loan')) continue;
      const share = policy !== 'loans' && cm.loanWageQuotes(s, p).filter(q => q.fee <= s.budget).at(-1);
      // Same recruitment decisions, but respect the wage forecast on loans too.
      const weekly = share ? share.wage - share.parentWage : cm.wageFor({ ...p, isYouth: false });
      if (capped && cm.wageBill(s) + winterRise + weekly > cm.wageCapOf(s)) continue;
      const purchase = (policy === 'clauses' || first) && share && cm.loanPurchaseChoices(s, p)?.january;
      const commit = purchase && purchase.fee + share.fee <= s.budget &&
        cm.wageBill(s) + winterRise + share.wage <= cm.wageCapOf(s) ? purchase : null;
      if (first && !commit) continue;
      const next = cm.loanIn(s, p, true, share ? share.quote : undefined, commit?.quote);
      assert.ok(next, 'Refused listed player ' + p.name);
      if (capped) assert.ok(cm.wageBill(next) <= cm.wageCapOf(s));
      if (commit) {
        assert.ok(Math.abs(s.budget - next.budget - share.fee - commit.fee) < 1e-6);
        winterRise += share.parentWage;
        decisions.booked++;
      }
      if (share) {
        assert.equal(cm.wageBill(next) - cm.wageBill(s), share.wage - share.parentWage);
        splits++;
      }
      s = resume(next);
      loans++;
      check();
    }
    const league = cm.careerLeagueOf(s).id;
    let winter = false, overCap = 0, matches = 0;
    const recent = [];
    const target = cm.seasonExpectation(s, cm.clubDefFor(club, s));
    for (let week = 0; week < 160; week++) {
      if (!winter && s.transferWindow === 'january') {
        winter = true;
        s = resume(s);
        for (const row of s.loanExtensions ?? []) {
          if (row.januaryPurchase && row.club === club) {
            assert.equal(row.settlement, 'purchase');
            assert.equal(game.worldRosterOwner(s, row.key), club);
            decisions.paid++;
          }
        }
        for (const p of s.squad.filter(p => p.onLoan)) {
          const offer = cm.loanExtensionOffer(s, p);
          if (!offer?.quote) continue;
          const next = cm.requestLoanExtension(s, p.id, offer.quote);
          assert.ok(next);
          s = resume(next);
          extensions++;
          break;
        }
      }
      const available = cm.withUpcomingMatchAvailability(s).squad;
      const xiIds = cm.autoPickXI(available, cm.FORMATIONS[s.formationIndex], true);
      if (active) {
        s = { ...s, xiIds };
        const pending = cm.pressOf(s).pending;
        if (pending) {
          // First answer that makes no pledge and lists nobody for sale.
          const index = pending.options.findIndex(o => !o.list && !o.promise);
          s = cm.answerPress(s, Math.max(0, index));
          decisions.answers++;
        }
        const brief = game.fundingBrief(s);
        const wages = brief?.options.find(o => o.use === 'wages' && !o.stretch);
        if (wages?.available && wages.chance >= 50 && brief.bill >= 0.9 * brief.cap) {
          const next = game.requestFunding(s, 'wages', false);
          assert.ok(next);
          const approved = cm.wageCapOf(next) > brief.cap;
          assert.equal(cm.wageCapOf(next), approved ? wages.balance : brief.cap);
          assert.equal(next.budget, s.budget);
          assert.equal(game.requestFunding(next, 'wages', false), null);
          decisions.requests++;
          if (approved) decisions.approved++;
          s = resume(next);
        }
        const edge = cm.matchEdge(s);
        if (edge !== null) {
          s.mentality = edge > 3 ? 'attacking' : edge < -3 ? 'defensive' : 'balanced';
          if (s.mentality !== 'balanced') decisions[s.mentality]++;
          s = cm.setTeamTalk(s, edge > 4 ? 'demand' : edge < -4 ? 'calm' : 'rally');
          decisions.talks++;
        }
      }
      const confidence = s.boardConfidence;
      const result = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
      assert.ok(!result.blocked, result.blocked);
      s = result.state;
      check();
      if (result.report) {
        const { home, away, homeGoals, awayGoals, competition, confidenceDelta } = result.report;
        const wage = cm.wageBill(s), cap = cm.wageCapOf(s);
        matches++;
        if (wage > cap) overCap++;
        recent.push({ game: [home, homeGoals, awayGoals, away].join(' '), competition,
          confidence: +confidence.toFixed(2), confidenceDelta, remaining: +s.boardConfidence.toFixed(2), wage, cap });
        if (recent.length > 5) recent.shift();
      }
      if (s.sacked || result.kind === 'seasonOver') break;
      assert.ok(week < 159);
    }
    s = resume(s);
    if (s.sacked) {
      assert.equal(s.boardConfidence, 0);
      console.log('Dismissal', JSON.stringify({ label, year, target, rank: cm.leaguePosition(s), matches, overCap, recent }));
    }
    const { w, d, l, pts } = team();
    const games = w + d + l;
    assert.equal(pts, 3 * w + d);
    fixtures += games;
    console.log(label, year, league, games, 'games', pts, 'pts', 'rank', cm.leaguePosition(s), 'board', s.boardConfidence,
      'squad', s.squad.length, 'buys', purchases, 'loans', loans, 'splits', splits, s.sacked ? 'dismissed' : 'finished');
    if (s.sacked) break;
    assert.equal(games, league === 'premier' ? 38 : 46);
    assert.ok(winter);
    const review = cm.finishSeason(s);
    seasons++;
    if (review.state.sacked) { s = resume(review.state); break; }
    s = cm.startNextSeason(review.state);
  }
  assert.ok(seasons === 10 || !protection && s.sacked);
  if (first && protection) {
    assert.ok(decisions.booked > 0);
    assert.equal(decisions.booked, decisions.paid);
  }
  console.log(JSON.stringify({ label, fixtures, seasons, dismissed: s.sacked, purchases, renewals, loans, splits, extensions, reloads, ...(active && { decisions }) }));
}
