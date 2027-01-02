// Run through clubManagerCareerContinuity.mjs --villa-burnley.
// Follow both jobs into the Championship without overriding any score or table.
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

// Keep this historical relegation comparison on the Villa and Burnley edition.
const opts = { ...historicalRules, roster2020: 2020103104, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
  faCupClock: 1, playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };

export function checkVillaBurnley({ game, storage, reopen, checkTable, seasonEnd, hash }) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0, sales: 0, seasons: 0, leagueMatches: 0 };
  const init = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));

  function open(club, seed) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('158|' + club + '|' + seed);
    const start = cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, opts);
    return reopen(game.turnOnNoSack(init(start)), log);
  }

  function sell(s, name) {
    const player = s.squad.find(p => p.name === name);
    const listed = cm.setTransferStatus(s, player.id, 'listed');
    const quote = cm.findSaleBuyers(listed, player.id, 'quick');
    assert.ok(quote?.buyers.length, name);
    for (const buyer of quote.buyers) {
      const send = cm.approachSaleBuyer(listed, player.id, buyer.club, 'quick', quote.fee);
      if (!send) continue;
      let answer = reopen(send, log);
      for (let i = 0; i < 12 && answer.saleApproach?.result === 'pending'; ++i) {
        const turn = cm.playNextEntry(answer, { skipHalftime: true });
        assert.ok(!turn.blocked);
        answer = turn.state;
      }
      const bid = answer.incomingBids?.find(b => b.playerId === player.id && b.club === buyer.club);
      if (!bid) continue;
      // A normal bid may arrive first, including from the same club. Only
      // count a reply to this exact quote as a successful sale approach.
      if (answer.saleApproach?.result === 'other') {
        // A transfer-list bid shares the listing flag but sets 'other'
        // before the approached club gets the chance to answer.
        assert.equal(bid.status, 'open');
        assert.ok(bid.offer > 0);
        assert.equal(answer.saleApproach.fee, quote.fee);
        continue;
      }
      assert.equal(answer.saleApproach?.result, 'bid');
      assert.equal(bid.listedSale, true);
      assert.equal(bid.offer, quote.fee);
      const sale = cm.acceptBid(reopen(answer, log), player.id);
      if (!sale) continue;
      const sold = reopen(sale, log);
      assert.ok(!sold.squad.some(p => p.name === name));
      const recipients = cm.oppRosterFor(sold, buyer.club).filter(p => p.n === name);
      assert.equal(recipients.length, 1);
      assert.equal(game.worldRosterOwner(sold, recipients[0].worldRosterKey), buyer.club);
      assert.equal(cm.acceptBid(sold, player.id), null);
      assert.ok(cm.marketForScreen(sold).some(p => p.name === name && p.club === buyer.club && p.joinedThisSeason));
      log.sales++;
      console.log('Sale', s.clubName, name, buyer.club, bid.offer, log.reloads);
      return;
    }
    assert.fail('No accepted bid for ' + name);
  }

  function play(club, players) {
    let s = open(club, 0);
    const seasons = [];
    for (let i = 0; i < 4; ++i) {
      const league = cm.careerLeagueOf(s).id;
      const fixtures = s.calendar.filter(e => e.type === 'league');
      assert.equal(s.roster2020, 2020103104);
      if (i === 0) {
        assert.equal(league, 'premier2020');
        for (const name of players) assert.equal(s.squad.filter(p => p.name === name).length, 1);
      }
      if (i === 1) assert.equal(league, 'championship2020');
      const games = (s.leagueClubs.length - 1) * 2;
      assert.equal(fixtures.length, games);
      if (league === 'premier2020') assert.equal(games, 38);
      if (league === 'championship2020') assert.equal(games, 46);
      const finished = seasonEnd(s);
      checkTable(finished);
      const end = reopen(finished.state, log);
      const change = cm.historicEnglishChange(end);
      for (const row of end.table) assert.equal(row.w + row.d + row.l, games);
      const next = reopen(init(cm.startNextSeason(end)), log);
      assert.equal(next.season, i + 2);
      assert.equal(next.clubName, club);
      assert.ok(!next.squad.some(p => p.openingLoan));
      assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
      assert.ok(next.history.some(row => row.club === club && row.season === end.season && row.points === finished.summary.points));
      if (i === 0) {
        assert.ok(finished.summary.position >= 18);
        assert.ok(change.down.includes(club));
        if (club === 'Aston Villa') {
          assert.equal(next.squad.filter(p => p.name === 'Ally Samatta' && !p.onLoan).length, 1);
          assert.ok(!next.squad.some(p => p.name === 'Ross Barkley'));
          assert.equal(cm.oppRosterFor(next, 'Chelsea').filter(p => p.n === 'Ross Barkley').length, 1);
        }
      }
      if (i === 1) {
        assert.equal(finished.summary.position, club === 'Aston Villa' ? 1 : 3);
        assert.equal(cm.careerLeagueOf(next).id, club === 'Aston Villa' ? 'premier2020' : 'championship2020');
      }
      seasons.push([league, finished.summary.position, finished.summary.points, finished.summary.gf,
        finished.summary.ga, next.budget, hash(next.squad.map(p => [p.name, p.rating, p.contractYears]))]);
      s = next;
      log.leagueMatches += games;
      log.seasons++;
    }
    return seasons;
  }

  for (const [club, players] of [['Aston Villa', ['Ezri Konsa', 'Kortney Hause']], ['Burnley', ['Ben Mee', 'Kevin Long', 'Jimmy Dunne']]]) {
    for (const player of players) sell(open(club, 'sale'), player);
    const run = play(club, players);
    assert.deepEqual(play(club, players), run);
    console.log(club, hash(run), run.map(s => s.slice(0, 3)));
  }
  assert.equal(log.seasons, 16);
  assert.equal(log.sales, 5);
  console.log('Villa and Burnley', log);
}
