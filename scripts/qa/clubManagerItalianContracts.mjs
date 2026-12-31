// Branch from actual saves after the main simulation. The branches never
// feed a score or a random draw back into the reference career.
import assert from 'node:assert/strict';

export function checkItalianContracts({ game, storage, reopen, hash, checkTable }, slots) {
  const { cm } = game, A = 'seriea2010', B = 'serieb2010';
  const record = { peakChars: 0, reloads: 0, jobs: 0, scores: 0, loans: 0, refusals: 0, dismissals: 0 };
  const read = s => reopen(s, record);
  function open(y, phase) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    Math.random = game.keyedRng('regulation-italy|' + y + '|' + phase);
    const bytes = slots.get(y + phase);
    const s = cm.loadCareer(bytes);
    assert.ok(s);
    return read(s);
  }
  function reject(s, damage) {
    const copy = cm.trimCareer(structuredClone(s));
    damage(copy);
    assert.equal(cm.loadCareer(JSON.stringify(copy)), null);
    record.refusals++;
  }

  function appoint(y, id, club) {
    const s = open(y, 'mid');
    const offer = game.germanOfferRecord(s, club);
    assert.ok(offer && cm.applyTargets(s).some(t => t.club === club));
    const job = { club, league: id, tier: 2, season: y, week: s.week,
      matchesLeft: 2 * (s.leagueOverrides[id].length - 1) - offer.games, roll: 0, status: 'accepted' };
    const waiting = { ...s, jobHunt: { open: job, cooldowns: [], sentSeason: y, sent: 1, summerMove: null } };
    const before = hash(waiting);
    const next = read(game.joinClubNow(waiting));
    assert.equal(hash(waiting), before);
    assert.equal(next.clubName, club);
    assert.equal(next.customClub, undefined);
    assert.equal(cm.careerLeagueOf(next).id, id);
    const row = next.table.find(t => t.club === club);
    assert.equal(row.pts, offer.points);
    assert.equal(row.w + row.d + row.l, offer.games);
    assert.deepEqual(next.italianReserveClubs, s.italianReserveClubs);
    const restore = key => key.replaceAll(s.clubName, s.customClub.replacedClub);
    for (const league of [A, B]) {
      assert.deepEqual(next.leagueOverrides[league], s.leagueOverrides[league].map(restore));
      assert.equal(Object.keys(next.pairResults[league]).length, Object.keys(s.pairResults[league]).length);
      for (const [key, score] of Object.entries(s.pairResults[league])) {
        assert.deepEqual(next.pairResults[league][restore(key)], score);
        record.scores++;
      }
    }
    record.jobs++;
    console.log('JOIN', y, club, offer.games, offer.points, record.scores);
  }

  function loan(y) {
    const current = open(y, 'open');
    const destination = y === 8 ? 'Crotone' : current.leagueOverrides[B].find(t => t !== current.clubName);
    const p = current.squad.find(t => t.contractYears >= 2 && t.age < 26 && !current.xiIds.includes(t.id) && cm.canLeaveSquad(current, t));
    assert.ok(p);
    const sent = cm.loanOutPlayer(current, p.id, destination, undefined, 'straight');
    assert.ok(sent);
    let s = read(sent);
    const check = () => {
      const loans = s.loanedOut.filter(l => l.player.id === p.id);
      assert.equal(loans.length, 1);
      assert.equal(loans[0].club, destination);
      assert.equal(loans[0].player.contractYears, p.contractYears);
      assert.ok(!s.squad.some(t => t.id === p.id));
    };
    check();
    for (let i = 0; i < 160; i++) {
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      s = turn.state;
      if (i === 15) { s = read(s); check(); }
      if (turn.kind === 'seasonOver') {
        const reviewed = cm.finishSeason(read(s));
        checkTable(reviewed);
        s = read(reviewed.state);
        break;
      }
    }
    assert.ok(s.pendingSummary);
    check();
    const before = hash(s);
    const quote = game.summerFinanceQuote(s, s.pendingSummary.position);
    assert.equal(before, hash(s));
    const next = read(cm.startNextSeason(s));
    assert.equal(next.season, y + 1);
    assert.equal(next.budget, quote.opening);
    assert.ok(!next.loanedOut?.some(l => l.player.id === p.id));
    const returned = next.squad.filter(t => t.id === p.id);
    assert.equal(returned.length, 1);
    assert.equal(returned[0].age, p.age + 1);
    assert.equal(returned[0].contractYears, p.contractYears - 1);
    assert.equal(next.squad.filter(t => t.name === p.name).length, 1);
    assert.equal(cm.buildMarket(next).filter(t => t.name === p.name).length, 0);
    if (y === 8) assert.ok(next.italianReserveClubs.includes(destination));
    console.log('LOAN', y, p.name, destination, p.contractYears, returned[0].contractYears);
    record.loans++;
  }

  for (const y of [8, 9, 10]) {
    const s = open(y, 'mid');
    reject(s, bad => { bad.calendar.splice(bad.calendar.findLastIndex(e => e.type === 'league'), 1); });
    reject(s, bad => { bad.calendar.find(e => e.type === 'league').round = 1; });
    reject(s, bad => { bad.world[A].fixtureClubs[0] = s.leagueOverrides[B][0]; });
    if (y >= 9) {
      reject(s, bad => { delete bad.italianReserveClubs; });
      reject(s, bad => { delete bad.italianLeagueSizes; });
      reject(s, bad => { bad.italianReserveClubs[0] = s.clubName; });
    }
    const played = s.calendar.slice(0, s.week).filter(e => e.type === 'league').length;
    for (const count of y === 9 ? [played, played - 1] : [played]) {
      const row = s.table.find(t => t.club !== s.clubName && t.w + t.l + t.d === count);
      assert.ok(row);
      appoint(y, B, row.club);
    }
    appoint(y, A, s.leagueOverrides[A][0]);
    const closed = open(y, 'review');
    const moves = game.italianChanges(closed);
    const target = moves.second.find(c => c !== s.clubName && s.leagueOverrides[B].includes(c));
    const next = read(cm.startNextSeason(closed, target));
    assert.equal(next.clubName, target);
    assert.equal(next.season, y + 1);
    assert.deepEqual(next.leagueOverrides[B], moves.second.map(n => n === s.clubName ? 'Cesena' : n));
    assert.deepEqual(next.italianReserveClubs, moves.waiting);
    // Force a dismissal in a separate copy, then use the ordinary offers.
    const fired = open(y, 'mid');
    delete fired.startOptions.noSack;
    fired.sacked = true;
    fired.boardConfidence = 0;
    let out = read(cm.enterWilderness(fired));
    for (let i = 0; i < 12 && !out.wilderness.offers.length; i++) out = read(cm.wildernessWeek(out));
    const [offer] = out.wilderness.offers;
    assert.ok(offer && offer.club !== s.clubName && offer.club !== 'Cesena');
    const hired = read(cm.acceptWildernessJob(out, offer.club));
    assert.equal(hired.season, y + 1);
    assert.equal(hired.clubName, offer.club);
    assert.equal(hired.wilderness, null);
    assert.ok(hired.italianReserveClubs.every(c => !cm.managerJobAvailable(hired, c)));
    record.dismissals++;
    loan(y);
  }
  assert.deepEqual([record.jobs, record.loans, record.dismissals, record.refusals], [7, 3, 3, 15]);
  console.log('ITALIAN CONTRACTS', JSON.stringify(record));
}
