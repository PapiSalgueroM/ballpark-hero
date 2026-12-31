// Offline careers from academy offers through the shortened league and July cup final.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';

const entrants = ['PSG', 'Saint-Étienne', 'Lyon', 'Strasbourg', 'Rennes', 'Dijon', 'Montpellier', 'Nice', 'Marseille', 'Monaco', 'Angers', 'Lille'];
const others = ['Reims', 'Bordeaux', 'Nantes', 'Brest', 'Metz', 'Nîmes', 'Amiens', 'Toulouse'];
export function frenchStart(club, year = 2019, position = 'ST') {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  if (position === 'GK') stats.reflexes = 84;
  if (position === 'CB') stats.defending = 84;
  const youth = game.initCareer('Jo Fields', 'France', position, year < 2012 ? '2000s' : year >= 2022 ? '2020s' : '2010s', stats, 81, year - 2, clubs, null, 88, null, null, club, undefined, year === 2003 ? 'from2003' : year === 2004 ? 'from2004' : true);
  seed(12309);
  const offers = game.advanceYouthYear(youth, clubs);
  assert.equal(youth.currentClub, club + ' Youth');
  assert.equal(offers.pendingOffers.filter(o => o.club.name === club && o.isHomegrown).length, 1);
  const home = offers.pendingOffers.find(o => o.club.name === club);
  assert.ok(home, 'Academy offer for ' + club);
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalLigue1: 1,
    ...(year === 2019 ? { historicalCoupe2019: 1 } : { frenchOpeningEntry: 1, europeanAccess: 2 }),
    ...(year === 2003 && { frenchCalendar2003: 1, frenchDiscipline: 1 }),
    ...(year === 2004 && { frenchCalendar2004: 1, frenchDiscipline: 1 }),
    ...(year === 2005 && { frenchCalendar2005: 1, frenchDiscipline: 1 }),
    ...(year === 2006 && { frenchCalendar2006: 1, frenchDiscipline: 1 }),
    ...(year === 2007 && { frenchCalendar2007: 1, frenchDiscipline: 1 }),
    ...(year === 2008 && { frenchCalendar2008: 1, frenchDiscipline: 1 }),
    ...(year === 2009 && { frenchCalendar2009: 1, frenchDiscipline: 1 }),
    ...(year === 2010 && { frenchCalendar2010: 1, frenchDiscipline: 1 }),
    ...(year === 2011 && { frenchCalendar2011: 1, frenchDiscipline: 1 }),
    ...(year === 2012 && { frenchCalendar2012: 1, frenchDiscipline: 1 }),
    ...(year === 2013 && { frenchCalendar2013: 1, frenchDiscipline: 1 }),
    ...(year === 2014 && { frenchCalendar2014: 1, frenchDiscipline: 1 }),
    ...(year === 2015 && { frenchCalendar2015: 1, frenchDiscipline: 1 }),
    ...(year === 2016 && { frenchCalendar2016: 1 }),
    ...(year === 2017 && { frenchCalendar2017: 1 }),
    ...(year === 2018 && { frenchCalendar2018: 1 }),
    ...(year === 2020 && { frenchCalendar2020: 1, historicalCoupe2020: 1 }),
    ...(year === 2025 && { frenchCalendar2025: 1 }),
    ...(year === 2024 && { frenchCalendar2024: 1 }),
    ...(year === 2023 && { frenchCalendar2023: 1 }),
    ...(year === 2022 && { frenchCalendar2022: 1, historicalCoupe2022: 1 }),
    ...(year === 2021 && { frenchCalendar2021: 1, historicalCoupe2021: 1 }) };
}

export function frenchSeason(club, pick, n) {
  return liveSeason(2019, club, pick, n, undefined, frenchStart(club));
}

function checkSource(league, archive) {
  // The source contains real scores. Use them only here to follow the archived draw.
  const text = archive.split('1/8 Finals').find(part => part.includes('Final [Jul 24, Saint-Denis]'));
  assert.ok(text);
  const months = { Jan: '01', Feb: '02', Mar: '03', Jul: '07' };
  const name = team => ({ 'Saint-Etienne': 'Saint-Étienne', 'Epinal': 'Épinal', 'Paris-Saint-Germain': 'PSG' })[team] ?? team;
  const expected = new Map();
  let date;
  for (const line of text.split('</pre>')[0].split('\n')) {
    const when = line.match(/\[(Jan|Feb|Mar|Jul) (\d+)/);
    if (when) date = '2020-' + months[when[1]] + '-' + when[2].padStart(2, '0');
    const match = line.match(/^([\w-]+)\s+(\d+)-(\d+)\s+([\w-]+)(.*)$/);
    if (!match) continue;
    const [, a, x, y, b, extra] = match;
    const pens = extra.match(/(\d+)-(\d+) pen/);
    const one = pens ? +pens[1] : +x, two = pens ? +pens[2] : +y;
    assert.notEqual(one, two);
    expected.set(name(a) + '|' + name(b), { date, winner: name(one > two ? a : b) });
  }
  assert.equal(expected.size, 15);
  const historical = game.datedCupField(league, tie => {
    const key = tie.teams.join('|');
    const original = expected.get(key);
    assert.ok(original, key);
    assert.deepEqual(tie.legs.map(leg => leg.date), [original.date]);
    expected.delete(key);
    return { ...tie, winner: original.winner };
  });
  assert.equal(expected.size, 0);
  assert.equal(historical[3][0].venue, 'Saint-Denis');
  assert.equal(historical[3][0].winner, 'PSG');
  console.log('RSSSF: 15 hosts, opponents, single ties, dates and paths to the July final match.');
}

export function checkDamage({ state, row, rounds, before }, flag = 'historicalCoupe2019') {
  const original = game.readPlayedLeague(row.playedLeague);
  let rejected = 0;
  for (const damage of [
    c => { c.field[3][0].legs[0].date = '2020-06-30'; },
    c => { c.field[3][0].venue = 'Rome'; },
    c => { c.field[2][0].legs.push(c.field[2][0].legs[0]); },
    c => { c.field[1][1].teams.reverse(); },
    c => { c.field[3][0].awayGoals = true; },
    c => { c.record.entries[0].fixture += '|stale'; },
    c => { c.record.entries.pop(); },
    c => { c.record.plan.injuryLength++; },
    c => { c.field[3][0].legs[0].sheet.shots.pop(); },
  ]) {
    const corrupted = structuredClone(row);
    damage(corrupted.cupRun.coppa);
    assert.equal(game.readCupRun(corrupted), null);
    assert.equal(game.recordedCupTotals(corrupted), null);
    assert.deepEqual(game.readPlayedLeague(corrupted.playedLeague), original);
    assert.ok(!game.savedSeasonCompetitions(state, corrupted).some(c => c.id === 'domestic' && c.matches.length));
    rejected++;
  }
  for (const pending of [rounds[0].state, rounds.at(-1).state, before]) {
    assert.equal(game.readPendingPlayedLeague({ ...pending, [flag]: undefined }), null);
    const copy = structuredClone(pending);
    delete copy.pendingPlayedLeague.coppa;
    assert.equal(game.readPendingPlayedLeague(copy), null);
    assert.ok(game.readPendingPlayedLeague(pending));
    rejected += 2;
  }
  return rejected;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cases = [...entrants, ...others].flatMap(club => ['fast', 'commit', 'sim'].map(pick => [club, pick]));
  cases.push(['PSG', 'fast', 6], ['Saint-Étienne', 'fast', 1], ['Saint-Étienne', 'fast', 7], ['Strasbourg', 'fast', 6], ['Lyon', 'fast', 13]);
  let reads = 0, played = 0, extra = 0, kicks = 0, finals = 0, wins = 0, rejected = 0, academy = 0;
  const lower = new Map([['Pau', 3], ['Belfort', 4], ['Épinal', 4], ['Limonest', 5]]);
  for (const [club, pick, n] of cases) {
    const result = frenchSeason(club, pick, n);
    const { row, state, cup, rounds } = result;
    const league = row.playedLeague;
    const total = ['Strasbourg', 'PSG'].includes(club) ? 27 : 28;
    const competition = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
    assert.equal(competition.name, 'Coupe de France');
    assert.equal(league.rounds.length, total);
    assert.equal(entrants.includes(club), !!rounds.length);
    assert.equal(game.coppaField(league), null);
    assert.equal(game.coppaLeagueDates(league).length, total);
    assert.deepEqual(game.cupCalendar([competition], total).map(m => m.afterLeague), rounds.map(r => r.day.afterLeague));
    if (!reads && process.argv[2]) checkSource(league, (await import('node:fs')).readFileSync(process.argv[2], 'latin1'));
    for (const [i, { day, state: saved }] of rounds.entries()) {
      assert.equal(day.afterLeague, [21, 24, 27, total][i]);
      const view = game.readPendingPlayedLeague(saved);
      const own = view.coppa[i].find(t => t.teams.includes(club));
      assert.ok(own);
      assert.equal(own.result, undefined);
      assert.equal(own.games[0].score, undefined);
      if (i === 3) {
        assert.equal(day.ground, 'Saint-Denis');
        assert.equal(day.date, '24 Jul 2020');
        assert.ok(view.coppa[2].every(t => t.result));
        assert.equal(competition.matches[3].neutral, true);
        assert.match(competition.matches[3].note, /24 Jul 2020 · Saint-Denis/);
        rejected += checkDamage(result);
        finals++;
      }
    }
    for (const [i, field] of cup.field.entries()) for (const tie of field) {
      const [a, b] = tie.teams;
      if (i !== 3) assert.ok((lower.get(b) ?? 1) - (lower.get(a) ?? 1) < 2);
      assert.equal(tie.legs.length, 1);
      const [leg] = tie.legs;
      assert.ok(!leg.movedFrom && !tie.awayGoals);
      const score = [0, 0];
      for (const [minute, team] of leg.goals) if (minute <= 90) score[team]++;
      assert.equal(!!leg.extra, score[0] === score[1]);
      assert.equal(!!tie.pens, leg.score[0] === leg.score[1]);
      if (leg.extra) extra++;
      if (tie.pens) kicks++;
    }
    reads += result.reads;
    played += rounds.length;
    academy++;
    if (club === cup.champion) wins++;
    console.log(club, 'academy', pick, n ?? 1388345438, total, 'league,', rounds.length, 'cup, champion', cup.champion);
  }
  assert.ok(wins && extra && kicks && finals >= 4);
  console.log(JSON.stringify({ careers: cases.length, academy, reads, played, extra, kicks, finals, wins, rejected }));
}
