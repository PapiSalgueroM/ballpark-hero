// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --founder-starts
import assert from 'node:assert/strict';
import { checkFounderReturn } from './clubManagerFoundingCup.mjs';

// Each row uses the real promoted club. First shop immediately, then repeat
// after waiting the same number of calendar entries as the sale comparison.
// For each wait use value first, then at most one addition per position.
// Entries are league position, points, purchases and the next opening balance.
const reference = {
  2005: [[3, 68, 7, 189.72], [7, 56, 6, 169.97], [4, 61, 7, 205.8], [3, 68, 7, 203.93]],
  2010: [[18, 36, 6, 129.07], [19, 26, 6, 116.48], [20, 28, 6, 137.82], [20, 24, 6, 129.4]],
  2015: [[19, 22, 4, 61.64], [19, 22, 4, 61.64], [17, 39, 4, 61.98], [19, 27, 4, 60.23]],
  2020: [[20, 10, 7, 65.23], [20, 12, 7, 63.63], [19, 14, 7, 67.59], [20, 5, 6, 66.6]],
};
const caps = { 2005: [5, 2], 2010: [5, 1], 2015: [4, 0], 2020: [5, 2] };

export function checkFounderStarts(context, rules) {
  const { game, storage, checkTable, reopen, hash, improveXI } = context;
  const { cm } = game;
  const now = Date.now, random = Math.random;
  const log = { seasons: 0, games: 0, reloads: 0, peakChars: 0 };
  const original = { hires: 0, starts: 0, apps: 0, minutes: 0 };
  const lines = s => s.squad.map(p => [p.id, p.name, p.apps, p.comp]);
  const checkpoint = s => {
    const before = hash(lines(s));
    const after = reopen(s, log);
    assert.equal(after.competitionStarts, 1);
    assert.equal(hash(lines(after)), before);
    return after;
  };

  function play(bytes, year, wait, policy, resume) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let time = Date.UTC(2027, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('back|' + year + '|flex');
    let s = cm.loadCareer(bytes);
    assert.ok(s?.startOptions.noSack && s.competitionStarts === 1 && s.competitionMinutes === 1);
    const openings = new Map(), done = new Set(), hires = [], purchases = new Map();
    const trace = [], starts = new Map();
    let games = 0;
    for (let i = 0; i < 160; i++) {
      s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad,
        cm.FORMATIONS[s.formationIndex], true) };
      const window = s.transferWindow;
      if (window && !done.has(window)) {
        if (!openings.has(window)) openings.set(window, i);
        const winter = window === 'january';
        const lag = wait ? (winter && year === 2010 ? 2 : 1) : 0;
        if (i - openings.get(window) === lag) {
          done.add(window);
          const before = new Set(s.squad.map(p => p.id));
          const index = hires.length;
          s = improveXI(game, s, policy, hires, caps[year][Number(winter)]);
          const arrivals = s.squad.filter(p => !before.has(p.id));
          assert.equal(arrivals.length, hires.length - index);
          for (const player of arrivals) {
            assert.ok(!purchases.has(player.id) && !player.comp?.league?.apps);
            purchases.set(player.id, [window, player.name, player.position]);
          }
          if (resume) s = checkpoint(s);
        }
      }

      // The first pass plays straight through. On the second, observe the
      // actual XI at kickoff, before any changes, and resume with the same AI.
      const opening = cm.playNextEntry(s, { skipHalftime: !resume });
      assert.ok(!opening.blocked);
      const live = opening.live;
      if (resume && live && (games === 0 || games === 19)) opening.state = checkpoint(opening.state);
      const turn = opening.kind === 'halftime' ? cm.playNextEntry(opening.state, { skipHalftime: true }) : opening;
      assert.ok(!turn.blocked);
      s = turn.state;
      if (turn.report?.competition === 'league') {
        games++;
        if (resume) {
          const xi = new Set(live.startXi);
          assert.equal(xi.size, 11);
          for (const id of xi) {
            assert.ok(s.squad.some(p => p.id === id));
            starts.set(id, (starts.get(id) ?? 0) + 1);
          }
          for (const p of s.squad) {
            const line = p.comp?.league;
            assert.equal(line?.apps ? line.starts : 0, starts.get(p.id) ?? 0, p.name);
            if (line?.apps) assert.ok(line.starts >= 0 && line.starts <= line.apps);
          }
        }
      }
      trace.push(hash([s.week, s.budget, s.table, s.transferLog, lines(s)]));
      if (turn.kind === 'seasonOver') break;
      assert.ok(i < 159);
    }
    assert.equal(games, 38);
    assert.deepEqual([...done], ['summer', 'january']);
    if (policy === 'spread') assert.equal(new Set(hires.map(h => h.position)).size, hires.length);
    const use = [];
    for (const [id, [window, name, position]] of purchases) {
      const p = s.squad.find(row => row.id === id);
      assert.equal(p.name, name);
      const line = p.comp?.league;
      const { starts = 0, apps = 0, minutes = 0 } = line ?? {};
      if (apps) assert.ok(Number.isSafeInteger(line.minutes) && Number.isSafeInteger(line.starts));
      use.push({ id, name, window, position, starts, apps, minutes });
    }
    const end = cm.finishSeason(s);
    checkTable(end);
    const { position, points } = end.summary;
    const quote = game.summerFinanceQuote(end.state, position);
    const next = checkpoint(game.openTrainingYear(cm.startNextSeason(end.state)));
    assert.equal(next.budget, quote.opening);
    assert.equal(cm.careerLeagueOf(next).id, (position > 17 ? 'championship' : 'premier') + year);
    assert.ok(next.squad.every(p => !p.apps && !Object.keys(p.comp ?? {}).length));
    log.seasons++;
    log.games += games;
    return { year, wait, policy, position, points, budget: next.budget, use,
      replay: hash([hires, trace, lines(next)]) };
  }

  function follow(year, bytes) {
    for (const wait of [false, true]) for (const policy of ['flex', 'spread']) {
      const result = play(bytes, year, wait, policy, false);
      assert.deepEqual(play(bytes, year, wait, policy, true), result);
      const { use, position, points, budget } = result;
      assert.deepEqual([position, points, use.length, budget], reference[year][Number(wait) * 2 + Number(policy === 'spread')]);
      for (const p of use) {
        if (!wait && policy === 'flex') {
          original.hires++;
          original.starts += p.starts;
          original.apps += p.apps;
          original.minutes += p.minutes;
        }
        console.log('League use', year, wait, policy, JSON.stringify(p));
      }
      console.log('After promotion', year, wait, policy, position, points, use.length, budget);
    }
  }

  try {
    checkFounderReturn(context, { ...rules, foundingWindowTier: 1, buyerSquadLimit: 1, competitionStarts: 1 }, false, follow);
    assert.deepEqual(original, { hires: 24, starts: 469, apps: 487, minutes: 40678 });
    assert.equal(log.seasons, 32);
    assert.equal(log.games, 1216);
    console.log('Original purchases', JSON.stringify(original));
    console.log('Starts audit', JSON.stringify(log));
  } finally {
    Date.now = now;
    Math.random = random;
  }
}
