// Run from the repo root. --prior compares saved seasons before the live card display.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';

export function startFrenchSeason(year, club = 'PSG') {
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  let c = game.initCareer('Jo Fields', 'France', 'ST', year < 2012 ? '2000s' : '2010s',
    stats, 81, year - 2, clubs, null, 88, null, null, club, undefined, true);
  Object.assign(c, { historicalLeagueFields: 1, historicalLigue1: 1, frenchDiscipline: 1,
    ['frenchCalendar' + year]: 1, frenchOpeningEntry: 1, europeanAccess: 2 });
  seed(12309);
  c = game.advanceYouthYear(c, clubs, true);
  seed(12310);
  c = game.acceptOffer(c, c.pendingOffers.find(o => o.isHomegrown));
  seed(11422);
  c = game.advanceProSeason(c, clubs, true, false, false, true);
  const view = game.readPendingPlayedLeague(c);
  assert.equal(view?.club, club);
  assert.equal(view.year, year);
  assert.equal(view.rounds.length, 38);
  assert.ok(view.table.every(t => t.discipline?.points === 0));
  assert.ok(view.rounds.every(r => r.matches.every(m => m.cards === undefined)));
  return c;
}

export const sumCards = bookings => {
  const totals = { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } };
  for (const { side, colour, minute } of bookings) {
    assert.ok(Number.isInteger(minute) && minute >= 1 && minute <= 90);
    totals[side][colour]++;
  }
  return totals;
};

function audit(prior) {
  const raw = createHash('sha256');
  let reads = 0, stops = 0, yellow = 0, red = 0, empty = 0, bench = 0, early = 0, placed = 0, checked = 0;
  for (let year = 2005; year <= 2016; year++) {
    let c = startFrenchSeason(year);
    const view = () => game.readPendingPlayedLeague(c);
    const act = action => {
      const next = game.advanceCareerPlayedLeague(c, clubs, action);
      assert.notEqual(next, c);
      const saved = game.serializeSoccerCareerSave(next, 1);
      c = game.parseSoccerCareerSave(saved);
      assert.ok(game.isSoccerCareerSave(c));
      assert.ok(!Object.hasOwn(c.pendingPlayedLeague?.ledger.inPlay ?? {}, 'bookings'));
      reads++;
    };
    const completed = [];
    for (let round = 0; round < 38; round++) {
      const before = view(), fixture = before.nextOwn.id;
      act({ kind: 'kickoff', fixture });
      let live = view().live;
      assert.equal(live.fixture, fixture);
      assert.equal(view().roundsPlayed, round);
      assert.equal(view().rounds[round].matches.find(m => m.id === fixture).cards, undefined);
      assert.deepEqual(view().table, before.table);
      if (!live.appearance) bench++;
      while (live.stop) {
        const { id, minute } = live.stop;
        const prefix = live.bookings;
        if (!prior) assert.ok(prefix.every(b => b.minute <= minute));
        act({ kind: 'match-call', id, choice: 'fast', fixture });
        live = view().live;
        if (!prior) assert.deepEqual(live.bookings.filter(b => b.minute <= minute), prefix);
        stops++;
      }
      assert.deepEqual(view().table, before.table);
      act({ kind: 'whistle', fixture });
      const after = view();
      assert.equal(after.roundsPlayed, round + 1);
      const final = after.rounds[round].matches.find(m => m.id === fixture);
      if (!prior) {
        assert.deepEqual(sumCards(live.bookings), final.cards);
        const home = live.home;
        assert.equal(final[home ? 'home' : 'away'], before.club);
        if (live.bookings.length === 0) empty++;
        for (const b of live.bookings) {
          if (b.minute <= 45) early++;
          if (b.colour === 'red') red++;
          else yellow++;
        }
        const sequence = live.bookings.map(b => b.minute);
        assert.deepEqual(sequence, [...sequence].sort((a, b) => a - b));
        if (process.argv.includes('--find') && final.cards.home.red + final.cards.away.red > 0) {
          console.log(year, round + 1, final.home, final.away, final.appearance?.onAt ?? 'out',
            JSON.stringify(live.bookings.map(b => [b.minute, b.side[0], b.colour[0]])), live.plays.map(p => p.minute));
        }
      }
      completed.push(final);
      const points = new Map(after.table.map(t => [t.club, 0]));
      for (const { matches } of after.rounds.slice(0, round + 1)) {
        for (const match of matches) {
          for (const side of ['home', 'away']) {
            const team = match[side], cards = match.cards[side];
            points.set(team, points.get(team) + cards.yellow + 3 * cards.red);
          }
        }
      }
      for (const team of after.table) {
        assert.equal(points.get(team.club), team.discipline.points);
        checked++;
      }
    }
    while (view().tiebreak) act({ kind: 'tiebreak', id: view().tiebreak.id });
    assert.equal(view().state, 'finished');
    const table = view().table;
    act({ kind: 'finish' });
    const record = game.readCareerPlayedLeague(c.seasons.at(-1));
    assert.ok(record);
    const replay = game.playedLeagueView(record);
    assert.deepEqual(replay.table, table);
    assert.deepEqual(replay.rounds.map(r => r.matches.find(m => m.home === replay.club || m.away === replay.club)), completed);
    assert.ok(!JSON.stringify(record).includes('"bookings"'));
    raw.update(JSON.stringify([record, replay.rounds, replay.table]));
    placed += replay.table.length;
    console.log('Season', year, completed.length, 'live fixtures archived', reads, 'cumulative save reloads');
  }
  if (!prior) {
    console.log('Team cards', { yellow, red, early, empty, bench });
    assert.ok(empty && bench && early && red && yellow > red);
  }
  assert.equal(placed, 240);
  assert.equal(checked, 9120);
  console.log('Replayed saves and league reports', reads, stops, placed, checked, raw.digest('hex'));
}

if (process.argv.includes('--prior') || process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  audit(process.argv.includes('--prior'));
}
