// Source check for the format change in 2008/09. Supply a local copy of
// Roberto Di Maggio, RSSSF, https://www.rsssf.org/tablesi/italcup09.html
// The historical winners only check how the real fixture slots connect.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSerieA.mjs';

const year = 2008;
const data = readFileSync(process.argv[2], 'latin1');
assert.ok(data.includes('Italy Cup 2008/09'));
const names = { Milan: 'AC Milan', Inter: 'Inter Milan' };
const matches = new Map();
const rounds = data.split('1/8 Finals')[1].split('Lazio: Muslera')[0];
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
let slot;
for (const line of rounds.split('\n')) {
  const day = /\[([A-Z][a-z]{2}) (\d+)(?:,|\])/.exec(line);
  if (day) {
    const month = 1 + months.indexOf(day[1]);
    assert.ok(month);
    slot = [year + Number(month < 8), String(month).padStart(2, '0'), day[2].padStart(2, '0')].join('-');
  }
  const game = /^([A-Za-z]+)\s+(\d+)-(\d+)\s+([A-Za-z]+)(?:\s+\[aet(?:, (\d+)-(\d+) pen)?\])?\s*$/.exec(line);
  if (!game) continue;
  const [, a, home, away, b, homePens, awayPens] = game;
  const key = [slot, names[a] ?? a, names[b] ?? b].join('|');
  assert.ok(!matches.has(key), key);
  assert.equal(home === away, !!homePens);
  matches.set(key, { margin: Number(home) - Number(away), penalties: homePens ? Number(homePens) - Number(awayPens) : 0 });
}
assert.equal(matches.size, 17);
assert.match(rounds, /Final \[May 13, Stadio Olimpico, Roma\]/);
const clubs = game.historicalSerieAMembers(year, 'Inter Milan');
const last16 = [
  ['AC Milan', 'Lazio', '2008-12-03'], ['Fiorentina', 'Torino', '2008-12-17'],
  ['Juventus', 'Catania', '2009-01-14'], ['Napoli', 'Salernitana', '2008-11-12'],
  ['Udinese', 'Reggina', '2008-11-12'], ['Sampdoria', 'Empoli', '2008-11-12'],
  ['Inter Milan', 'Genoa', '2009-01-13'], ['Roma', 'Bologna', '2008-12-17'],
];
const participants = new Set(last16.flatMap(([a, b]) => [a, b]));
assert.equal(participants.size, 16);
assert.equal(clubs.filter(c => participants.has(c)).length, 14);
const dates = [
  last16.map(t => [t[2]]),
  [['2009-01-22'], ['2009-02-04'], ['2009-01-21'], ['2009-01-21']],
  [['2009-03-03', '2009-04-22'], ['2009-03-04', '2009-04-23']],
  [['2009-05-13']],
];
// Compare the engine's slots with the independent list before tracing
// the actual winners. No historical winner is fed to the simulation.
const mmdd = d => d.slice(5).replace('-', '');
assert.deepEqual(game.coppa2008.last16, last16.map(([a, b, d]) => [a, b, mmdd(d)]));
assert.deepEqual([game.coppa2008.quarters, game.coppa2008.semis, [game.coppa2008.final]],
  dates.slice(1).map(round => round.map(slots => slots.map(mmdd))));
const calendars = new Map(clubs.map(club => {
  const games = game.italianCalendar(year, club).flat().filter(m => m.pair.includes(clubs.indexOf(club)));
  assert.equal(games.length, 38);
  return [club, games.map(m => m.date)];
}));
let field = [...participants];
let penalties = 0;
for (const [round, ties] of dates.entries()) {
  const winners = [];
  for (const [i, pair] of ties.entries()) {
    const a = field[2 * i], b = field[2 * i + 1];
    let margin = 0;
    for (const [leg, date] of pair.entries()) {
      const key = [date, leg ? b : a, leg ? a : b].join('|');
      const saved = matches.get(key);
      assert.ok(saved, key);
      matches.delete(key);
      if (saved.penalties) penalties++;
      margin += (leg ? -1 : 1) * (saved.margin || saved.penalties);
      const after = [a, b].map(club => {
        const days = calendars.get(club);
        if (!days) return 'outside Serie A';
        assert.ok(!days.includes(date), club + ' clash on ' + date);
        return days.filter(d => d < date).length;
      });
      console.log(key, 'after league games for', a, after[0], 'and', b, after[1]);
    }
    assert.notEqual(margin, 0);
    winners.push(margin > 0 ? a : b);
  }
  field = winners;
  assert.equal(field.length, 8 >> round);
}
assert.equal(matches.size, 0);
assert.deepEqual(field, ['Lazio']);
assert.equal(penalties, 4);
console.log('2008/09 matched 17 dates and pairings, 4 shootouts, 14 Serie A clubs and the Rome final');
