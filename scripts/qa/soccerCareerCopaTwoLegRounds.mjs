// Run in UTC. Each match resumes from serialized career data.
import assert from 'node:assert/strict';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { game, act, view, clubs, signed, seed, saves, completeLeague, copaDriver, datedMadrid, nextCopa } from './soccerCareerSpanishFixture.mjs';

const driver = copaDriver();
const { reload, turn, play } = driver;
const totals = { seasons: 0, legs: 0, starts: 0, shots: 0, extra: 0, away: 0, kicks: 0, goals: 0, assists: 0, finals: 0 };
const rounds = ['Round of 16', 'Quarter-final', 'Semi-final'];
const fast = Array(7).fill('fast');

function season(draw, calls, year = 2018) {
  let day = reload(datedMadrid(year, draw, 2, year === 2005 ? 10 : year === 2006 ? 9 : year < 2010 ? 8 : year <= 2011 ? 7 : year <= 2015 ? 6 : year === 2016 ? 5 : year === 2017 ? 4 : 3));
  const reviews = [];
  for (let i = 0; i < 7; i++) {
    day = nextCopa(day);
    const { copa } = view(day);
    if (!copa.due) break;
    const { next } = copa;
    assert.deepEqual(copa.done, reviews);
    assert.equal(next.score, undefined);
    assert.equal(next.round, i === 6 ? 'Final' : rounds[i >> 1] + ' · Leg ' + (i % 2 + 1));
    if (i % 2) {
      const previous = reviews[i - 1];
      assert.equal(next.opponent, previous.opponent);
      assert.notEqual(next.ground, previous.ground);
      assert.equal(next.firstLeg, previous.score);
      assert.ok(next.date > previous.date);
    } else assert.equal(next.firstLeg, undefined);
    if (i === 6) assert.equal(next.ground, 'Neutral');
    else assert.ok(copa.canPlayLeg);
    const fixture = next.fixture;
    const stale = { kind: 'copa-leg', action: { kind: 'cup-start', fixture: reviews.at(-1)?.fixture ?? 'stale' } };
    assert.ok(act(day, clubs, stale) === day);
    day = calls[i] ? play(day, calls[i], i === 6) : turn(day, { kind: 'copa-sim', fixture });
    const review = view(day).copa;
    const last = review.done.at(-1);
    assert.ok(review.review);
    assert.equal(last.fixture, fixture);
    assert.equal(last.opponent, next.opponent);
    if (i < 6) {
      if (!(i % 2)) {
        assert.equal(last.outcome, 'First leg');
        assert.equal(last.aggregate, undefined);
        assert.equal(last.decision, undefined);
        assert.equal(review.next.opponent, last.opponent);
      } else {
        const goals = last.score.split('-').map(Number);
        const first = reviews[i - 1].score.split('-').map(Number);
        assert.equal(last.aggregate, goals.map((n, j) => n + first[j]).join('-'));
        if (last.outcome === 'Out') assert.equal(review.next, undefined);
        else assert.ok(review.next && review.next.opponent !== last.opponent);
      }
    }
    day = turn(day, { kind: 'copa-continue', fixture });
    assert.deepEqual(view(day).copa.next, review.next);
    reviews.push(last);
  }
  day = nextCopa(day);
  assert.equal(view(day).state, 'finished');
  const { ledger, baseline, copa } = day.pendingPlayedLeague;
  const closed = turn(day, { kind: 'finish' });
  const row = closed.seasons.at(-1);
  const path = game.readCupRun(row);
  assert.equal(path.copa.year, year);
  assert.equal(path.copa.legs.length, Math.floor(reviews.length / 2));
  assert.equal(game.copaChampion(path, row.club), closed.phone.world.cups['La Liga']);
  const receipts = [...copa.opening, ...copa.sheets];
  const marks = receipts.map(game.copaMark).filter(Boolean);
  assert.equal(marks.length, calls.slice(0, receipts.length).filter(Boolean).length);
  if (calls[6] && reviews.length === 7) {
    marks.push(game.readDomesticFinal(row).mark);
    totals.finals++;
  }
  const annual = game.clubWorldCupAnnualStats(row);
  const stats = game.playedLeagueStats(ledger);
  const n = baseline.otherApps;
  assert.equal(annual.apps, stats.apps + n);
  for (const [key, base, credit] of [['goals', 'otherGoals', 'scored'], ['assists', 'otherAssists', 'assists'], ['cleanSheets', 'otherSheets', 'clean']]) {
    assert.equal(annual[key], stats[key] + Math.round(baseline[base] * (n - marks.length) / n)
      + marks.reduce((v, m) => v + Number(m[credit]), 0));
  }
  const reserved = marks.reduce((n, m) => n + m.assists, 0);
  assert.equal(game.clubCampaignAssistLimit(row, 'saved'), annual.assists - stats.assists - reserved);
  const report = game.savedSeasonCompetitions(closed, row).find(c => c.id === 'domestic');
  for (const [index, legs] of path.copa.legs.entries()) {
    const fixture = game.copaGameFor(path.copa, row.club, legs.stage);
    const replay = game.savedCupSteps(closed, row, report, index);
    for (const step of replay) {
      if (!step.label.startsWith('Leg ')) assert.equal(step.attempts, undefined, step.label);
    }
    const note = report.matches[index].note;
    const result = reviews[index * 2 + 1];
    assert.equal(report.matches[index].opponent, result.opponent);
    assert.equal(report.matches[index].result, result.outcome);
    assert.equal(replay.find(e => e.label === 'On aggregate').score.join('-'), result.aggregate);
    assert.deepEqual(fixture.sheets, receipts.slice(index * 2, index * 2 + 2));
    if (legs.awayGoals) {
      assert.equal(result.decision, 'Away goals');
      assert.ok(replay.at(-1).detail.includes('on away goals'));
      totals.away++;
    }
    if (fixture.kicks) {
      const kicks = replay.filter(e => e.label.startsWith('Kick '));
      assert.equal(kicks.length, fixture.kicks.length);
      assert.equal(kicks.filter(e => e.detail.includes('You aimed left')).length, Number(!!fixture.sheets[1].player));
      assert.equal(replay.at(-1).score.join('-') + ' on penalties', result.decision);
      totals.kicks += kicks.length;
    }
    for (const [leg, sheet] of fixture.sheets.entries()) {
      const prefix = 'Leg ' + (leg + 1) + ' · ';
      const events = replay.filter(e => e.label.startsWith(prefix));
      checkLegReplay(events, sheet, leg);
      const played = reviews[index * 2 + leg];
      const mark = game.copaMark(sheet);
      assert.ok(note.includes(game.copaDayText(played.date)));
      assert.ok(events[0].detail.startsWith(played.ground));
      assert.equal(events.at(-1).score.join('-'), played.score);
      assert.deepEqual(played.mark, mark);
      if (mark) {
        assert.ok(note.includes(prefix + 'Rating ' + mark.value.toFixed(1)));
        assert.equal(mark.minutes, sheet.extra ? 120 : 90);
        assert.equal(sheet.player.fixture, played.fixture);
        for (const call of sheet.player.plays) assert.ok(events.some(e => e.label.endsWith(call.label)));
      }
      if (sheet.extra) {
        assert.equal(leg, 1);
        assert.deepEqual(events.find(e => e.label.endsWith('90 minutes')).score, legs.at90);
        totals.extra++;
      }
      const labels = { goal: 'Goal', save: 'Shot saved', wide: 'Shot wide', block: 'Shot blocked' };
      for (const [minute, team, kind] of sheet.shots) {
        const name = team ? played.opponent : row.club;
        assert.ok(events.some(e => e.label === prefix + minute + '′ · ' + labels[kind] && e.detail.startsWith(name)));
      }
      assert.equal(events.filter(e => e.detail?.includes('You scored')).length, mark?.scored ?? 0);
      assert.equal(events.filter(e => e.detail?.includes('Your assist')).length, mark?.assists ?? 0);
      totals.legs++;
      totals.starts += Number(!!mark);
      totals.goals += mark?.scored ?? 0;
      totals.assists += mark?.assists ?? 0;
      totals.shots += sheet.shots.length;
      const bad = structuredClone(row);
      game.copaGameFor(bad.cupRun.copa, row.club, legs.stage).sheets[leg].shots[0][0] = 121;
      assert.equal(game.readCupRun(bad), null);
    }
  }
  totals.seasons++;
  console.log(draw, reviews.map(r => [r.score, r.decision].filter(Boolean).join(' ')).join(', '));
  return { reviews, row, path };
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  const old = datedMadrid(2018, 11422, 2, 2);
  assert.ok(view(old) && !view(old).copa);
  const legacy = completeLeague(old);
  assert.ok(legacy);
  const archived = turn(legacy, { kind: 'finish' });
  assert.equal(game.readCupRun(archived.seasons.at(-1)).copa.v, 1);
  const oldRow = archived.seasons.at(-1);
  const oldReport = game.savedSeasonCompetitions(archived, oldRow).find(c => c.id === 'domestic');
  const oldReplay = game.savedCupSteps(archived, oldRow, oldReport, 0);
  assert.equal(oldReplay[0].label, 'First leg');
  assert.equal(oldReplay[1].label, 'Second leg');
  assert.ok(oldReplay.every(event => !event.attempts));
  for (const draw of [11422, 11423, 11451, 11470, 11471, 11593, 11606, 11420]) {
    const played = season(draw, fast);
    const sim = season(draw, []);
    assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
    for (let i = 0; i < played.reviews.length; i++) {
      const result = played.reviews[i];
      if (i === 6 || result.decision?.includes('penalties')) break;
      assert.equal(result.score, sim.reviews[i].score);
      assert.equal(result.opponent, sim.reviews[i].opponent);
    }
    if (draw === 11422) {
      assert.equal(played.reviews[1].decision, 'Away goals');
      assert.equal(played.reviews[6].outcome, 'Cup winners');
    }
    if (draw === 11451) assert.equal(played.reviews[3].outcome, 'Out');
    if (draw === 11471) assert.equal(played.reviews[1].decision, '6-7 on penalties');
  }
  // Play just one leg. Simulate the rest so an unrelated
  // call, final or shootout cannot explain a change of opponent.
  for (const [draw, step, call, wasThrough] of [
    [11431, 0, 'commit', true], [11589, 0, 'support', false], [11471, 1, 'commit', false],
    [12062, 1, 'commit', true], [12121, 2, 'commit', false], [11423, 3, 'commit', true],
    [11603, 3, 'commit', false],
  ]) {
    const stage = Math.floor(step / 2);
    const base = season(draw, []);
    const calls = [];
    calls[step] = call;
    const changed = season(draw, calls);
    assert.equal(base.path.stages[stage].won, wasThrough);
    assert.equal(changed.path.stages[stage].won, !wasThrough);
    assert.deepEqual(base.row.playedLeague, changed.row.playedLeague);
    assert.deepEqual(base.reviews.slice(0, step), changed.reviews.slice(0, step));
    const sameRound = p => p.copa.games.slice(0, stage ? 12 : 8)
      .filter(m => m.a !== 'Real Madrid' && m.b !== 'Real Madrid');
    assert.deepEqual(sameRound(base.path), sameRound(changed.path));
    const through = wasThrough ? base : changed;
    const next = stage + 1;
    assert.equal(through.path.stages[next].opp, through.reviews[next * 2].opponent);
    assert.equal((wasThrough ? changed : base).reviews.length, next * 2);
  }
  assert.ok(totals.starts && totals.goals && totals.assists && totals.finals && totals.away && totals.kicks);
  console.log('Copa two-leg seasons', JSON.stringify({ ...totals, reloads: driver.reloads }));
  const previous = datedMadrid(2017, 11422, 2, 3);
  assert.ok(view(previous) && !view(previous).copa);
  const saved = turn(completeLeague(previous), { kind: 'finish' });
  assert.equal(game.readCupRun(saved.seasons.at(-1)).copa.v, 1);
  for (const draw of [11422, 11423, 11451, 11470, 11471, 11593, 11606, 11420]) {
    const played = season(draw, fast, 2017);
    const sim = season(draw, [], 2017);
    assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
    const [away, home, , quarter] = played.reviews;
    assert.deepEqual([away.date, away.opponent, away.ground], ['2018-01-04', 'Numancia', 'Away']);
    assert.deepEqual([home.date, home.opponent, home.ground], ['2018-01-10', 'Numancia', 'Home']);
    for (const [i, result] of played.reviews.entries()) {
      if (i === 6 || result.decision?.includes('penalties')) break;
      assert.equal(result.score, sim.reviews[i].score);
      assert.equal(result.opponent, sim.reviews[i].opponent);
    }
    if (draw === 11422) {
      assert.deepEqual([quarter.aggregate, quarter.decision, quarter.outcome], ['4-4', 'Away goals', 'Through']);
      assert.equal(played.reviews[6].date, '2018-04-21');
    }
    if (draw === 11451) {
      assert.equal(quarter.decision, '5-4 on penalties');
      assert.equal(played.reviews[5].decision, 'After extra time');
      assert.equal(played.reviews[6].movedFrom, '2018-04-21');
      assert.equal(played.reviews[6].date, '2018-04-24');
    }
    if (draw === 11420) assert.deepEqual([quarter.decision, quarter.outcome], ['After extra time', 'Out']);
  }
  assert.equal(totals.seasons, 46);
  console.log('Both two-leg seasons', JSON.stringify({ ...totals, reloads: driver.reloads }));
  const v4 = datedMadrid(2016, 11422, 2, 4);
  assert.ok(view(v4) && !view(v4).copa);
  const before = turn(completeLeague(v4), { kind: 'finish' });
  assert.equal(game.readCupRun(before.seasons.at(-1)).copa.v, 1);
  for (const draw of [11422, 11423, 11451, 11470, 11471, 11593, 11606, 11420]) {
    const played = season(draw, fast, 2016);
    const sim = season(draw, [], 2016);
    assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
    const [home, away, , quarter, , semi, final] = played.reviews;
    assert.deepEqual([home.date, home.opponent, home.ground], ['2017-01-04', 'Sevilla', 'Home']);
    assert.deepEqual([away.date, away.opponent, away.ground], ['2017-01-12', 'Sevilla', 'Away']);
    for (const [i, result] of played.reviews.entries()) {
      if (i === 6 || result.decision?.includes('penalties')) break;
      assert.equal(result.score, sim.reviews[i].score);
      assert.equal(result.opponent, sim.reviews[i].opponent);
    }
    if (draw === 11422) assert.deepEqual([quarter.movedFrom, quarter.date], ['2017-01-26', '2017-01-25']);
    if (draw === 11451) assert.deepEqual([semi.movedFrom, semi.date], ['2017-02-07', '2017-02-08']);
    if (draw === 11593) {
      assert.deepEqual([quarter.decision, quarter.outcome], ['Away goals', 'Through']);
      assert.deepEqual([final.date, final.outcome], ['2017-05-27', 'Cup winners']);
    }
    if (draw === 11606) assert.deepEqual([away.decision, away.outcome], ['Away goals', 'Out']);
    if (draw === 11420) {
      assert.equal(away.decision, '6-5 on penalties');
      assert.equal(semi.decision, 'After extra time');
      assert.equal(final.outcome, 'Runners-up');
    }
  }
  assert.equal(totals.seasons, 62);
  console.log('All three two-leg seasons', JSON.stringify({ ...totals, reloads: driver.reloads }));
  for (const [draw, weeks] of [[11425, 3], [11433, 8]]) {
    const day = nextCopa(reload(datedMadrid(2016, draw, 2, 5)));
    assert.equal(day.pendingPlayedLeague.season.injuryWeeks, weeks);
    const { next, canPlayLeg, due } = view(day).copa;
    assert.ok(due && !canPlayLeg);
    assert.equal(act(day, clubs, { kind: 'copa-leg', action: { kind: 'cup-start', fixture: next.fixture } }), day);
    const review = turn(day, { kind: 'copa-sim', fixture: next.fixture });
    assert.equal(view(review).copa.done[0].mark, undefined);
    assert.equal(view(review).copa.next.firstLeg, view(review).copa.done[0].score);
  }
  const v5 = datedMadrid(2015, 11422, 2, 5);
  assert.ok(view(v5) && !view(v5).copa);
  const oldSeason = turn(completeLeague(v5), { kind: 'finish' });
  assert.equal(game.readCupRun(oldSeason.seasons.at(-1)).copa.v, 1);
  for (const draw of [11422, 11423, 11451, 11470, 11471, 11593, 11606, 11420]) {
    const played = season(draw, fast, 2015);
    const sim = season(draw, [], 2015);
    assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
    const [home, away, , quarter, , , final] = played.reviews;
    assert.deepEqual([home.date, home.opponent, home.ground], ['2016-01-07', 'Celta Vigo', 'Home']);
    assert.deepEqual([away.date, away.opponent, away.ground], ['2016-01-13', 'Celta Vigo', 'Away']);
    assert.ok(!played.path.copa.games.some(g => g.a === 'Cádiz' || g.b === 'Cádiz'));
    for (const [i, result] of played.reviews.entries()) {
      if (i === 6 || result.decision?.includes('penalties')) break;
      assert.equal(result.score, sim.reviews[i].score);
      assert.equal(result.opponent, sim.reviews[i].opponent);
    }
    if (draw === 11593) assert.deepEqual([final.date, final.opponent, final.outcome],
      ['2016-05-22', 'Sevilla', 'Cup winners']);
    if (draw === 11606) assert.deepEqual([away.aggregate, away.decision, away.outcome], ['4-4', 'Away goals', 'Out']);
    if (draw === 11420) assert.deepEqual([quarter.aggregate, quarter.decision, quarter.outcome], ['3-3', 'Away goals', 'Out']);
  }
  assert.equal(totals.seasons, 78);
  console.log('Four two-leg seasons', JSON.stringify({ ...totals, reloads: driver.reloads }));
  for (const [year, opponent, ground, start, end, cupDraw, date] of [
    [2012, 'Celta Vigo', 'Away', '2012-12-12', '2013-01-09', 11606, '2013-05-17'],
    [2013, 'Osasuna', 'Home', '2014-01-09', '2014-01-15', 11422, '2014-04-16'],
    [2014, 'Atletico Madrid', 'Away', '2015-01-07', '2015-01-15', 11470, '2015-05-30'],
    [2010, 'Levante', 'Home', '2010-12-22', '2011-01-06', 11451, '2011-04-20'],
    [2011, 'Malaga', 'Home', '2012-01-03', '2012-01-10', 11606, '2012-05-25'],
    [2007, 'Mallorca', 'Away', '2008-01-10', '2008-01-16', 11503, '2008-04-16'],
    [2008, 'Real Betis', 'Home', '2009-01-07', '2009-01-14', 11507, '2009-05-13'],
    [2009, 'Racing Santander', 'Home', '2010-01-06', '2010-01-13', 11422, '2010-05-19'],
  ]) {
    if (year === 2010) assert.equal(totals.seasons, 126);
    if (year === 2007) assert.equal(totals.seasons, 158);
    if (year < 2010) {
      const v7 = datedMadrid(year, 11422, 2, 7);
      assert.ok(view(v7) && !view(v7).copa);
      const old = turn(completeLeague(v7), { kind: 'finish' });
      assert.equal(game.readCupRun(old.seasons.at(-1)).copa.v, 1);
    }
    const v5 = datedMadrid(year, 11422, 2, 5);
    assert.ok(view(v5) && !view(v5).copa);
    const oldSeason = turn(completeLeague(v5), { kind: 'finish' });
    assert.equal(game.readCupRun(oldSeason.seasons.at(-1)).copa.v, 1);
    if (year <= 2011) {
      const v6 = datedMadrid(year, 11422, 2, 6);
      assert.ok(view(v6) && !view(v6).copa);
      const last = turn(completeLeague(v6), { kind: 'finish' });
      assert.equal(game.readCupRun(last.seasons.at(-1)).copa.v, 1);
    }
    const seeds = [11422, 11423, 11451, 11470, 11471, 11593, 11606, 11420];
    if (year === 2008) seeds.push(11507);
    if (year === 2007) seeds.push(11450, 11503);
    for (const draw of seeds) {
      const played = season(draw, fast, year);
      const sim = season(draw, [], year);
      assert.deepEqual(played.row.playedLeague, sim.row.playedLeague);
      const [first, back] = played.reviews;
      assert.deepEqual([first.date, first.opponent, first.ground, back.date], [start, opponent, ground, end]);
      assert.ok(back.afterLeague >= first.afterLeague);
      if (year === 2012) assert.ok(back.afterLeague > first.afterLeague);
      if (year === 2007) assert.deepEqual([first.afterLeague, back.afterLeague], [18, 19]);
      else if (year === 2008) assert.deepEqual([first.afterLeague, back.afterLeague], [17, 18]);
      else if (year <= 2011) assert.deepEqual([first.afterLeague, back.afterLeague], [16, 17]);
      if (year === 2007 && draw === 11451) {
        // In the corrected March calendar the player loses the final, while the team simulation wins.
        assert.deepEqual([played.reviews[6].date, played.reviews[6].score, played.reviews[6].outcome],
          ['2008-04-16', '1-2', 'Runners-up']);
        assert.deepEqual([sim.reviews[6].score, sim.reviews[6].outcome], ['3-2', 'Cup winners']);
      }
      if (year === 2007 && draw === 11450) {
        assert.deepEqual([back.decision, back.outcome], ['3-1 on penalties', 'Through']);
        assert.deepEqual([sim.reviews[1].decision, sim.reviews[1].outcome], ['4-2 on penalties', 'Through']);
      }
      if (year === 2008 && draw === 11606) assert.deepEqual([back.decision, back.outcome], ['Away goals', 'Out']);
      if (year === 2009 && draw === 11420) assert.deepEqual([back.decision, back.outcome], ['After extra time', 'Out']);
      if (year === 2010 && draw === 11471) assert.deepEqual([back.decision, back.outcome], ['Away goals', 'Through']);
      if (year === 2011 && draw === 11606) assert.deepEqual([back.decision, back.outcome], ['After extra time', 'Through']);
      if (draw === cupDraw) {
        const final = played.reviews[6];
        assert.equal(final.date, date);
        assert.equal(final.outcome, 'Cup winners');
        if (year === 2014) assert.equal(final.decision, '5-4 on penalties');
      }
      for (const [i, result] of played.reviews.entries()) {
        if (i === 6 || result.decision?.includes('penalties')) break;
        assert.equal(result.score, sim.reviews[i].score);
        assert.equal(result.opponent, sim.reviews[i].opponent);
      }
    }
  }
  assert.equal(totals.seasons, 212);
  const v8 = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(datedMadrid(2006, 11422, 2, 8), 1));
  assert.ok(saves.isSoccerCareerSave(v8) && view(v8) && !view(v8).copa);
  const prior = turn(completeLeague(v8), { kind: 'finish' });
  assert.equal(game.readCupRun(prior.seasons.at(-1)).copa.v, 1);
  for (const draw of [11420, 11422, 11423, 11451, 11470, 11471, 11593, 11606]) {
    const live = season(draw, fast, 2006);
    const sim = season(draw, [], 2006);
    assert.deepEqual(live.row.playedLeague, sim.row.playedLeague);
    for (const { reviews } of [live, sim]) {
      assert.deepEqual(reviews.slice(0, 2).map(m => [m.date, m.ground, m.opponent, m.afterLeague]),
        [['2007-01-11', 'Away', 'Real Betis', 17], ['2007-01-18', 'Home', 'Real Betis', 18]]);
      if (reviews.length > 2) assert.equal(reviews[3].date, '2007-02-28');
      if (draw === 11420) assert.deepEqual([reviews[6].date, reviews[6].outcome], ['2007-06-23', 'Runners-up']);
    }
    if (draw === 11422) assert.deepEqual([live.reviews[3].decision, sim.reviews[3].decision], ['3-5 on penalties', '5-6 on penalties']);
  }
  assert.equal(totals.seasons, 228);
  const v9 = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(datedMadrid(2005, 11593, 2, 9), 1));
  assert.ok(saves.isSoccerCareerSave(v9) && view(v9) && !view(v9).copa);
  const old09 = turn(completeLeague(v9), { kind: 'finish' });
  assert.equal(game.readCupRun(old09.seasons.at(-1)).copa.v, 1);
  for (const draw of [11420, 11422, 11423, 11451, 11470, 11471, 11593, 11606]) {
    const live = season(draw, fast, 2005);
    const sim = season(draw, [], 2005);
    assert.deepEqual(live.row.playedLeague, sim.row.playedLeague);
    for (const { reviews } of [live, sim]) {
      assert.deepEqual(reviews.slice(0, 2).map(m => [m.date, m.ground, m.opponent, m.afterLeague]),
        [['2006-01-03', 'Away', 'Athletic Bilbao', 17], ['2006-01-12', 'Home', 'Athletic Bilbao', 18]]);
      if (draw === 11470) assert.deepEqual(reviews.slice(2, 4).map(m => m.date), ['2006-01-26', '2006-02-01']);
      if (draw === 11593) {
        assert.equal(reviews[1].decision, 'Away goals');
        assert.deepEqual([reviews[6].date, reviews[6].afterLeague], ['2006-04-12', 32]);
      }
    }
  }
  assert.equal(totals.seasons, 244);
  const unavailable = reload(nextCopa(datedMadrid(2008, 11500, 2, 8)));
  const waiting = view(unavailable).copa;
  assert.ok(waiting.due && !waiting.canPlayLeg);
  assert.equal(waiting.next.opponent, 'Real Betis');
  const fixture = waiting.next.fixture;
  assert.equal(act(unavailable, clubs, { kind: 'copa-leg', action: { kind: 'cup-start', fixture } }) === unavailable, true);
  const teamResult = turn(unavailable, { kind: 'copa-sim', fixture });
  const record = view(teamResult).copa;
  assert.equal(record.done.length, 1);
  assert.equal(record.done[0].mark, undefined);
  const returnDay = nextCopa(turn(teamResult, { kind: 'copa-continue', fixture }));
  assert.equal(view(returnDay).copa.next.firstLeg, record.done[0].score);
  console.log('Fourteen two-leg seasons', JSON.stringify({ ...totals, reloads: driver.reloads }));
  // Use the academy and a real first offer. A simulated field entry alone
  // cannot establish that the club can be signed in a particular summer.
  const alternates = [
    [2005, 'Alaves', 'Barcelona'], [2005, 'Real Sociedad', 'Barcelona'], [2005, 'Malaga', 'Real Betis'],
    [2005, 'Racing Santander', 'Sevilla'], [2005, 'Mallorca', 'Real Zaragoza'],
    [2006, 'Celta Vigo', 'Barcelona'], [2006, 'Levante', 'Osasuna'],
    [2006, 'Espanyol', 'Sevilla'], [2006, 'Real Sociedad', 'Real Zaragoza'],
    [2006, 'Gimnàstic de Tarragona', 'Villarreal'], [2006, 'Racing Santander', 'Mallorca'],
    [2006, 'Recreativo Huelva', 'Real Madrid'], [2006, 'Athletic Bilbao', 'Deportivo'],
    [2007, 'Almería', 'Getafe'],
    [2007, 'Real Murcia', 'Atletico Madrid'],
    [2007, 'Osasuna', 'Real Madrid'],
    [2007, 'Deportivo', 'Athletic Bilbao'],
    [2008, 'Villarreal', 'Espanyol'],
    [2008, 'Recreativo Huelva', 'Osasuna'],
    [2008, 'Getafe', 'Athletic Bilbao'],
    [2008, 'Numancia', 'Real Valladolid'],
    [2008, 'Malaga', 'Almería'],
    [2008, 'Real Madrid', 'Real Betis'],
    [2009, 'Sporting Gijón', 'Atletico Madrid'],
    [2009, 'Real Madrid', 'Racing Santander'],
    [2009, 'Athletic Bilbao', 'Mallorca'],
    [2009, 'Tenerife', 'Villarreal'],
    [2009, 'Almería', 'Osasuna'],
    [2009, 'Xerez', 'Hércules'],
    [2009, 'Real Zaragoza', 'Getafe'],
    [2009, 'Espanyol', 'Malaga'],
    [2009, 'Real Valladolid', 'Rayo Vallecano'],
    [2010, 'Sporting Gijón', 'Almería'], [2010, 'Hercules', 'Sevilla'],
    [2010, 'Racing Santander', 'Deportivo'], [2010, 'Real Zaragoza', 'Getafe'],
    [2010, 'Real Sociedad', 'Mallorca'], [2010, 'Osasuna', 'Córdoba'],
    [2011, 'Atletico Madrid', 'Athletic Bilbao'], [2011, 'Real Zaragoza', 'Levante'],
    [2011, 'Villarreal', 'Racing Santander'], [2011, 'Real Betis', 'Espanyol'],
    [2011, 'Getafe', 'Real Madrid'], [2011, 'Rayo Vallecano', 'Mirandés'],
    [2011, 'Sporting Gijón', 'Real Sociedad'], [2011, 'Granada', 'Mallorca'],
    [2012, 'Granada', 'Levante'],
    [2012, 'Rayo Vallecano', 'Real Betis'],
    [2012, 'Athletic Bilbao', 'Malaga'],
    [2012, 'Real Valladolid', 'Las Palmas'],
    [2012, 'Real Sociedad', 'Barcelona'],
    [2012, 'Espanyol', 'Mallorca'],
    [2012, 'Deportivo', 'Sevilla'],
    [2013, 'Elche', 'Real Sociedad'],
    [2013, 'Sevilla', 'Almería'],
    [2013, 'Real Valladolid', 'Levante'],
    [2013, 'Celta Vigo', 'Real Betis'],
    [2013, 'Granada', 'Espanyol'],
    [2013, 'Malaga', 'Real Madrid'],
    [2014, 'Deportivo', 'Levante'],
    [2014, 'Córdoba', 'Sevilla'],
    [2014, 'Rayo Vallecano', 'Espanyol'],
    [2014, 'Eibar', 'Almería'],
    [2015, 'Getafe', 'Atletico Madrid'], [2015, 'Sporting Gijón', 'Sevilla'],
    [2015, 'Real Madrid', 'Celta Vigo'], [2015, 'Malaga', 'Deportivo'],
    [2015, 'Levante', 'Barcelona'], [2015, 'Real Sociedad', 'Eibar'],
    // The real opponent should still face Cádiz if Madrid is not managed.
    [2015, 'Celta Vigo', 'Cádiz'],
    [2016, 'Leganés', 'Celta Vigo'], [2016, 'Espanyol', 'Córdoba'],
    [2016, 'Sporting Gijón', 'Osasuna'], [2016, 'Real Betis', 'Alaves'],
    [2016, 'Malaga', 'Alcorcón'], [2016, 'Granada', 'Eibar'],
    [2017, 'Eibar', 'Barcelona'], [2018, 'Eibar', 'Valencia'], [2018, 'Huesca', 'Sevilla'],
    [2017, 'Athletic Bilbao', 'Alaves'], [2017, 'Deportivo', 'Valencia'],
    [2017, 'Getafe', 'Formentera'], [2017, 'Girona', 'Espanyol'],
    [2017, 'Malaga', 'Real Madrid'], [2017, 'Real Betis', 'Sevilla'],
    [2017, 'Real Sociedad', 'Atletico Madrid'], [2018, 'Alaves', 'Atletico Madrid'],
    [2018, 'Celta Vigo', 'Real Betis'], [2018, 'Rayo Vallecano', 'Real Madrid'],
  ];
  for (const [year, club, opponent] of alternates) {
    const state = signed(year, club);
    assert.equal(state.currentClub, club);
    seed(11422);
    const start = game.advanceProSeason({ ...state, historicalCopaDraw: year === 2005 ? 10 : year === 2006 ? 9 : year < 2010 ? 8 : year <= 2011 ? 7 : year <= 2015 ? 6 : year === 2016 ? 5 : 4, historicalCopaCalendar: 1, historicalCopaLegs: 2 },
      clubs, true, false, false, true);
    let day = nextCopa(reload(start));
    for (const leg of [1, 2]) {
      const { next, due, canPlayLeg } = view(day).copa;
      assert.ok(due && canPlayLeg);
      assert.equal(next.opponent, opponent);
      assert.equal(next.round, 'Round of 16 · Leg ' + leg);
      day = play(day, 'fast', false);
      const results = view(day).copa.done;
      assert.equal(results.length, leg);
      assert.ok(results.at(-1).mark);
      if (leg === 2) {
        assert.notEqual(results[0].ground, results[1].ground);
        assert.ok(results[1].aggregate);
      }
      day = nextCopa(turn(day, { kind: 'copa-continue', fixture: next.fixture }));
    }
    console.log(year, club, opponent, view(day).copa.done[1].outcome);
  }
  console.log('First offers, including real Celta Vigo draw', alternates.length, 'total reloads', driver.reloads);
} finally {
  Date.now = clock;
  Math.random = random;
}
