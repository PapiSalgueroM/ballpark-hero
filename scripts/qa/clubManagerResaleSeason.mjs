import assert from 'node:assert/strict';

// The season-one contract belongs to the previous employer. Compare
// each sale with its news still visible, then after the feed has filled.
export function checkResales({ cm, year, summer, option, returned, alternative, join, save, fixtures }) {
  const { worldKey: key, name, seller, id } = option;
  const record = state => cm.worldRosterView(state).records.find(r => r.key === key);
  const card = state => cm.marketForScreen(state).find(p => p.worldRosterKey === key);
  for (const [route, source, buyer] of [
    ['exerciseSellBack', returned, seller],
    ['acceptBid', alternative, year === 2005 ? 'Arsenal' : 'Juventus'],
  ]) {
    const before = JSON.stringify(source);
    const held = state => {
      const row = record(state);
      assert.equal(row.owner, buyer);
      assert.equal(row.acquiredSeason, 2);
      assert.equal(row.player.signedTerms?.season, 1);
      const listing = card(state);
      assert.equal(listing?.joinedThisSeason, true);
      assert.match(cm.joinedThisSeasonRefusal(state, listing), /only joined/);
      for (const action of ['buyPlayer', 'payClause', 'loanIn', 'startNegotiation']) {
        assert.equal(cm[action](state, listing), null, action);
      }
      assert.equal(cm.startNegotiation(state, listing, true, true), null);
      assert.equal(cm.exerciseSellBack(state, id), null);
    };
    assert.equal(summer.season, 2);
    const sale = save(source);
    assert.equal(sale.transferLog.filter(t => t.name === name && t.to === buyer && t.season === 2).length, 1);
    for (const capped of [false, true]) {
      let tick = Date.UTC(year + 1, 7, 10);
      Date.now = () => tick++;
      Math.random = cm.keyedRng('sellback report ' + year + (route === 'acceptBid' ? ' bid' : ' return'));
      const full = save({ ...sale, transferLog: Array.from({ length: 80 }, (_, i) => ({
        name: 'Loan ' + (i + 1), from: 'Inter', to: 'Marseille', fee: 0.1, week: 0, season: 2, loan: true,
      })) });
      const first = join(capped ? full : sale, 'Inter Milan');
      const second = join(first, 'Manchester City');
      for (const state of [first, second]) {
        held(state);
        console.log('Held', year, route, buyer, name, state.clubName, capped ? 'capped' : 'news');
      }
      if (!capped) continue;
      for (const appointment of [second, first]) {
        let current = save(appointment);
        let matches = 0, january = false;
        for (let i = 0; i < 160; i++) {
          if (current.transferWindow === 'january' && !january) {
            held(save(current));
            january = true;
          }
          const step = cm.playNextEntry(current, { skipHalftime: true });
          assert.ok(!step.blocked, step.blocked);
          if (step.kind === 'match') matches++;
          current = step.state;
          if (step.kind === 'seasonOver') break;
        }
        assert.ok(january && matches >= 38);
        const next = save(cm.startNextSeason(save(current)));
        assert.equal(next.season, 3);
        const listed = card(next);
        console.log('Following summer', year, route, matches, next.clubName, name, record(next)?.owner,
          listed?.joinedThisSeason, listed && cm.doorRefusal(next, listed, 'talk'));
        assert.ok(listed && !listed.joinedThisSeason);
        assert.equal(cm.joinedThisSeasonRefusal(next, listed), null);
        assert.equal(cm.worldRosterOwner(next, key), buyer);
        // The registration lock expires for both clubs. City in 2005
        // still cannot tempt Cissé down a tier. Inter can approach him.
        if (year === 2010 && appointment === first && buyer === 'Juventus') {
          assert.match(cm.doorRefusal(next, listed, 'talk'), /from a rival/);
          assert.equal(cm.startNegotiation(next, listed), null);
          continue;
        }
        if (year === 2005 && appointment === second) {
          assert.match(cm.doorRefusal(next, listed, 'talk'), /bigger club/);
          assert.equal(cm.startNegotiation(next, listed), null);
          continue;
        }
        assert.equal(cm.doorRefusal(next, listed, 'talk'), null);
        assert.ok(cm.startNegotiation(next, listed));
        if (route === 'exerciseSellBack' && appointment === (year === 2005 ? first : second)) {
          fixtures.push({ year, route, key, name, buyer, second: appointment, summer: next });
        }
      }
    }
    assert.equal(JSON.stringify(source), before);
  }
}
