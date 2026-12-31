// Use the two independent source checks documented in FRENCH-SEASONS.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';
import { frenchStart, checkDamage } from './soccerCareerCoupe.mjs';

import { play } from './soccerCareerFrenchSurvival.mjs';
import { reviewGermanHistory as reviewSeason } from './soccerCareerGermanSeason.mjs';

const leMans = process.argv.includes('--2003');
const istres = process.argv.includes('--2004');
const calais = process.argv.includes('--2005');
const montceau = process.argv.includes('--2006');
const nantes = process.argv.includes('--2007');
const breton = process.argv.includes('--2008');
const paris = process.argv.includes('--2009');
const double = process.argv.includes('--2010');
const lyon = process.argv.includes('--2011');
const bordeaux = process.argv.includes('--2012');
const rennes = process.argv.includes('--2013');
const auxerre = process.argv.includes('--2014');
const marseille = process.argv.includes('--2015');
const lorient = process.argv.includes('--2016');
const troyes = process.argv.includes('--2017');
const dijon = process.argv.includes('--2018');
const april = process.argv.includes('--2022');

const lille = process.argv.includes('--2023');
const reims = process.argv.includes('--2024');
const nice = process.argv.includes('--2025');
const year = leMans ? 2003 : istres ? 2004 : calais ? 2005 : montceau ? 2006 : nantes ? 2007 : breton ? 2008 : paris ? 2009 : double ? 2010 : lyon ? 2011 : bordeaux ? 2012 : rennes ? 2013 : auxerre ? 2014 : marseille ? 2015 : lorient ? 2016 : troyes ? 2017 : dijon ? 2018 : nice ? 2025 : reims ? 2024 : lille ? 2023 : april ? 2022 : 2021;
const opening = club => ({
  ...frenchStart(club, year), ['historicalCoupe' + year]: 1,
  ...([2016, 2018, 2023, 2024, 2025].includes(year) && { ['frenchSurvival' + year]: 1 }),
});
const count = nice || reims || lille ? 34 : 38;
const archive = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const league = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const field = [...new Set(league.map(m => m[2]))].sort();
assert.equal(field.length, nice || reims || lille ? 18 : 20);
assert.equal(league.length, nice || reims || lille ? 306 : 380);
const dates = team => league.filter(([, , home, away]) => home === team || away === team).map(m => m[0]);
const debut = new Map();
for (const [date, home, away] of archive[0]) {
  for (const team of [home, away]) if (field.includes(team)) debut.set(team, date);
}
assert.equal(debut.size, leMans ? 7 : istres ? 9 : calais ? 8 : montceau ? 11 : nantes ? 8 : breton || paris ? 9 : bordeaux ? 11 : double || rennes || auxerre ? 7 : lorient || troyes || reims ? 8 : dijon ? 9 : april ? 11 : 10);

function source(ledger) {
  const games = new Map(archive.flat().map(([date, h, a, winner]) => [h + '|' + a, { date, winner }]));
  assert.equal(games.size, 15);
  const result = game.datedCupField(ledger, tie => {
    const key = tie.teams.join('|');
    const original = games.get(key);
    assert.ok(original, key);
    assert.deepEqual(tie.legs.map(leg => leg.date), [original.date]);
    assert.ok(!tie.legs[0].movedFrom);
    games.delete(key);
    return { ...tie, winner: original.winner };
  });
  assert.equal(games.size, 0);
  const [home, away, winner, date] = {
    2003: ['PSG', 'Châteauroux', 'PSG', '29 May'],
    2004: ['Auxerre', 'Sedan', 'Auxerre', '4 Jun'],
    2005: ['PSG', 'Marseille', 'PSG', '29 Apr'],
    2006: ['Marseille', 'Sochaux', 'Sochaux', '12 May'],
    2007: ['Lyon', 'PSG', 'Lyon', '24 May'],
    2008: ['Rennes', 'Guingamp', 'Guingamp', '9 May'],
    2009: ['Monaco', 'PSG', 'PSG', '1 May'],
    2010: ['PSG', 'Lille', 'Lille', '14 May'],
    2011: ['Lyon', 'Quevilly', 'Lyon', '28 April'],
    2012: ['Evian', 'Bordeaux', 'Bordeaux', '31 May'],
    2013: ['Rennes', 'Guingamp', 'Guingamp', '3 May'],
    2014: ['Auxerre', 'PSG', 'PSG', '30 May'],
    2015: ['Marseille', 'PSG', 'PSG', '21 May'],
    2016: ['Angers', 'PSG', 'PSG', '27 May'],
    2017: ['Les Herbiers', 'PSG', 'PSG', '8 May'],
    2018: ['Rennes', 'PSG', 'Rennes', '27 April'],
    2021: ['Nice', 'Nantes', 'Nantes', '7 May'],
    2022: ['Nantes', 'Toulouse', 'Toulouse', '29 April'],
    2023: ['Lyon', 'PSG', 'PSG', '25 May'],
    2024: ['PSG', 'Reims', 'PSG', '24 May'],
    2025: ['Lens', 'Nice', 'Lens', '22 May'],
  }[year];
  const final = result[3][0];
  assert.equal(final.venue, lille ? 'Stade Pierre-Mauroy' : 'Saint-Denis');
  assert.deepEqual(final.teams, [home, away]);
  assert.equal(final.winner, winner);
  if (lorient) assert.equal(debut.has('Bastia'), false);
  console.log('All 15 source hosts, dates and opponents match through ' + date + '.');
}

// The finalist in 16th still has both playoff legs to play.
// This career reaches the final on its own results, with Lyon facing Nice.

function checkNiceFinal() {
  const advanceSummer = state => {
    for (let i = 0; i < 60 && state.phase !== 'playing'; i++) {
      state = reviewSeason(game, state);
      state = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
      assert.ok(game.isSoccerCareerSave(state));
    }
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, 'Nice');
    return state;
  };
  let start = { ...frenchStart('Nice', 2023), playerName: 'Max Qpda',
    historicalCoupe2023: 1, frenchSurvival2023: 1,
    frenchCalendar2024: 1, historicalCoupe2024: 1, frenchSurvival2024: 1,
    frenchCalendar2025: 1, historicalCoupe2025: 1, frenchSurvival2025: 1 };
  for (const [season, rank] of [[2023, 12], [2024, 13]]) {
    const result = liveSeason(season, 'Nice', 'sim', 11422, undefined, start);
    assert.equal(result.row.leagueFinish, rank);
    start = advanceSummer(result.state);
    assert.equal(game.nextSeasonYear(start), season + 1);
  }
  const result = liveSeason(2025, 'Nice', 'sim', 11422, undefined, start);
  const offer = game.readPendingPlayedLeague(result.before).survivalOffer;
  assert.equal(offer.opponent, 'Saint-Étienne');
  assert.equal(offer.cupDate, undefined);
  const last = result.rounds[3];
  const pending = game.readPendingPlayedLeague(last.state);
  assert.equal(pending.ownPlace, 16);
  assert.equal(last.day.date, '22 May 2026');
  assert.equal(last.day.ground, 'Saint-Denis');
  assert.equal(last.day.opponent, 'Lyon');
  assert.equal(pending.survivalOffer, undefined);
  assert.equal(pending.frenchPlayoff, undefined);
  assert.equal(game.advanceCareerPlayedLeague(last.state, clubs, { kind: 'french-playoff',
    action: { kind: 'cup-start', fixture: offer.fixture } }), last.state);
  assert.equal(result.cup.champion, 'Lyon');
  for (const legs of [false, true]) {
    const state = legs ? play(result.before) : result.state;
    const row = state.seasons.at(-1);
    const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
    assert.equal(!!archive.survival, legs);
    assert.equal(row.leagueFinish, 16);
    assert.deepEqual(archive.table, pending.table);
    assert.deepEqual(game.readCupRun(row), result.row.cupRun);
    assert.equal(row.apps, result.row.apps + (legs ? 2 : 0));
    assert.equal(row.leagueApps, result.row.leagueApps);
    assert.equal(archive.frenchPlayoff.first, 'Saint-Étienne');
    assert.equal(archive.frenchPlayoff.second, 'Nice');
    assert.equal(state.phone.world.cups['Ligue 1'], 'Lyon');
    const summer = advanceSummer(state);
    assert.equal(game.nextSeasonYear(summer), 2026);
    assert.deepEqual(game.readCupRun(summer.seasons.at(-1)), result.row.cupRun);
    console.log('Nice 12th, 13th, 16th. Lost to Lyon. Playoff', legs ? 'live' : 'sim', archive.frenchPlayoff.winner, 'summer checked');
  }
}

if (nice) checkNiceFinal();

const cases = field.flatMap(club => ['fast', 'commit', 'sim'].map(choice => [club, choice, 11422]));
for (const [club, seeds] of leMans ? ['PSG','Toulouse','Auxerre','Monaco','Nantes','Lyon','Rennes']
  // The seven severe injury starts go through the separate save and rehab check below.
  .map(name => [name,Array.from({length:21}, (_,i) => i+1).filter(n =>
    n !== (['PSG','Monaco','Lyon'].includes(name) ? 16 : 12))]) : istres ? [
  ['Auxerre',[1,2,3,4,8,9,10,17,19,20,21]],
  ['PSG',[1,2,3,4,7,8,20]],
  ['Nice',[1,2,3,4,8,9,13,16,24]],
  ['Lyon',[1,2,3,4,5,6,9,14,15,19,22,24,25]],
  ['Nantes',[1,2,3,4,8,14,18]],
  ['Monaco',[1,2,3,4,6,9,11,12,13,14,21,24]],
  ['Lille',[1,2,3,4,8,10,11,17,19]],
  ['Sochaux',[1,2,3,4,5,7,8,9,10,19,20,23,24]],
  ['Rennes',[1,2,3,4,5,9,15,21,23]]
] : calais ? [
  ['Lyon', [2, 6, 9, 11, 13, 17, 18, 19, 23, 24, 25, 30, 32]],
  ['Rennes', [5, 8, 9, 17, 19, 23, 26, 27, 28, 30, 32]],
  ['Lille', [1, 3, 6, 11, 14, 18, 21, 23, 26, 27, 29, 30, 31]],
  ['Nantes', [1, 5, 6, 13, 14, 16, 18, 27, 28]], ['Sochaux', [4, 16, 18, 28]],
  ['PSG', [6, 10, 21, 27, 28, 48, 92, 97, 227]], ['Marseille', [10, 19, 22, 25, 53, 99, 141]],
  ['Bordeaux', [3, 6, 9, 11]],
] : montceau ? [
  ['Bordeaux', [3, 4, 5, 7, 13, 16, 18, 22, 30]], ['Lyon', [2, 4, 5, 10, 18, 21, 26, 27, 30]],
  ['Marseille', [5, 6, 7, 14, 17, 24]], ['Sochaux', [2, 10, 15, 131, 159, 162, 185]],
  ['Lens', [1, 3, 5, 14, 23]], ['PSG', [1, 7, 14, 21, 27]], ['Monaco', [4, 5, 11, 23, 32]],
  ['Nantes', [4, 5, 8, 14]], ['Lille', [5, 8, 17, 21]], ['Sedan', [1, 2]], ['Valenciennes', [29]],
] : nantes ? [
  ['Lyon', [2, 3, 4, 8, 10, 12, 13, 14, 17, 18, 19, 20, 23, 25]], ['PSG', [3, 4, 21]],
  ['Marseille', [2, 3, 4, 5, 6, 7, 9, 11, 17, 19, 21, 22, 24, 25, 26]],
  ['Bordeaux', [5, 13, 16, 17, 20]], ['Sochaux', [5, 8, 10, 23, 26]],
  ['Lille', [1, 10, 11, 17]], ['Lorient', [8, 18]], ['Metz', [8]],
] : breton ? [
  ['Lorient', [1, 8]], ['PSG', [2, 9, 10, 14]], ['Le Mans', [4, 7, 8, 10, 17]],
  ['Lyon', [2, 9, 12, 17, 18]], ['Rennes', [9, 10, 19, 23, 24, 26, 43, 48, 102, 277, 304, 362]],
  ['Lille', [6, 11]], ['Toulouse', [3, 8]], ['Monaco', [13, 14, 16, 19]], ['Grenoble', [9]],
] : paris ? [
  ['PSG', [11, 15, 19]], ['Rennes', [3, 4, 5, 6, 10, 18, 19]], ['Bordeaux', [1, 2, 3, 4, 8, 9, 10, 13]],
  ['Monaco', [11, 20]], ['Lens', [6, 17, 18]], ['Saint-Étienne', [13, 16, 18, 19]], ['Boulogne', [20]],
] : double ? [
  ['PSG', [1, 2, 5, 6, 7, 13, 14]], ['Lille', [1, 6, 7, 10, 11, 13]],
  ['Rennes', [4, 6, 10, 11, 14]], ['Nancy', [1, 2, 6, 11]], ['Sochaux', [1, 2, 3]],
  ['Lorient', [7, 8]], ['Nice', [1, 2, 10, 13]],
] : lyon ? [
  ['Lyon', [1, 2, 5, 6, 12, 13, 14, 15, 17, 24, 28, 31, 51, 60, 65, 66, 253]],
  ['Marseille', [2, 5, 7, 8, 12, 13]], ['Montpellier', [4, 5]], ['Bordeaux', [5, 9]],
  ['PSG', [3, 5, 10, 11, 14]], ['Lille', [2, 4, 5, 7, 11, 14]], ['Evian', [1, 2, 3, 4, 5, 6, 7]],
] : bordeaux ? [
  ['Lille', [1, 3, 4, 5, 6, 8, 9, 10, 13, 16, 24]], ['Sochaux', [1, 2, 4, 6, 10, 11, 15, 24]],
  ['Evian', [1, 2, 6, 18, 29, 30, 38]], ['Bordeaux', [2, 7, 19, 21, 24]],
  ['PSG', [1, 2, 3, 4, 6, 11, 13, 14, 17, 18, 19, 25, 26]], ['Marseille', [9]],
] : rennes ? [
  ['Montpellier', [2, 4, 5, 11, 20]], ['Lille', [2, 4, 5, 6, 9, 20, 22, 25, 29]],
  ['Guingamp', [1, 59, 107]], ['Nice', [2, 3, 6, 11, 19, 24, 26, 28, 31]],
  ['Lyon', [1, 2, 12, 18, 30]], ['Rennes', [7, 15, 20, 21, 31, 62, 155, 158]],
] : auxerre ? [
  ['PSG', [1, 2, 4, 8, 10, 20, 22, 25]], ['Saint-Étienne', [4, 24]],
  ['Monaco', [3, 4, 8, 13, 16, 18, 21, 22, 25]], ['Metz', [6, 10, 15, 18, 23]],
  ['Nantes', [1, 5, 15]], ['Guingamp', [7, 10, 22, 25]],
] : marseille ? [
  ['PSG', [1, 2, 5, 7, 8, 11, 12, 23, 25]], ['Marseille', [5, 6, 13, 17]],
  ['Monaco', [6, 11, 14, 21]], ['Lyon', [9, 23]], ['Nantes', [8]], ['Bordeaux', [10]],
] : lorient ? [
  ['PSG', [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 19, 20, 21, 22, 23]],
  ['Monaco', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  ['Guingamp', [1, 3, 5, 6, 7, 8, 9, 10]],
  ['Angers', [1, 3, 5, 6, 7, 8, 9, 10]],
] : troyes ? [
  ['Strasbourg', [1, 15]], ['PSG', [2, 9, 10, 16, 19, 20, 46, 53, 121, 144, 190]],
  ['Marseille', [10, 11, 24]], ['Caen', [8, 11]], ['Troyes', [8, 9, 24]],
  ['Lyon', [6, 7, 12]], ['Montpellier', [13, 16]], ['Metz', [15]],
] : dijon ? [
  ['PSG', [3, 5, 7, 10, 11, 12, 14, 55]], ['Lyon', [3, 5, 8]], ['Rennes', [3, 9, 73]],
  ['Guingamp', [3, 9, 11, 14]], ['Dijon', [6, 9]], ['Nantes', [9, 13, 14]], ['Caen', [1, 9]], ['Toulouse', [6, 8]],
] : nice ? [
  ['Lens', [1, 7, 13]], ['Nice', [2, 3, 7, 8, 9, 10]], ['Marseille', [1, 10, 11, 14]],
  ['Lyon', [3, 6, 10]], ['Toulouse', [1]], ['Monaco', [3, 14]], ['Rennes', [7, 9, 13]],
  ['Strasbourg', [4, 5, 7]], ['Lorient', [9]],
] : reims ? [
  ['PSG', [11]], ['Reims', [7]], ['Nice', [1, 2, 4, 9]], ['Lille', [4, 6, 8, 9, 14]],
  ['Angers', [2]], ['Brest', [5, 6, 11, 14]], ['Toulouse', [4, 10]], ['Strasbourg', [14]],
] : lille ? [
  ['PSG', [2, 7, 9]], ['Nice', [2]], ['Monaco', [4, 7, 9]],
  ['Montpellier', [36]], ['Le Havre', [90]], ['Strasbourg', [6, 9]],
] : april ? [
  ['Lyon', [1, 6, 7]], ['PSG', [2, 6]], ['Lille', [10, 11]], ['Marseille', [4, 5]],
  ['Angers', [4]], ['Nantes', [8, 10, 11]], ['Reims', [11]], ['Lens', [1]],
] : [
  ['Nice', [7, 32, 100]], ['Nantes', [31, 56, 75]], ['Marseille', [4]], ['Lens', [4, 9]],
  ['PSG', [1, 5]], ['Brest', [1]], ['Saint-Étienne', [1, 7, 8]],
]) for (const n of seeds) cases.push([club, 'fast', n]);

const borrowed = new Set();
let reads = 0, games = 0, finals = 0, extra = 0, earlyKicks = 0, finalKicks = 0, wins = 0, rejected = 0;
let lilleQuarter = 0, lilleSemi = 0, sochauxQuarter = 0;
let originalFinal = 0, aprilFinal = 0, mayFinal = 0, niceMove = 0;
let auxerreParis = 0, metzMoves = 0;
let marseilleParis = 0, monacoMoves = 0;
let sochauxMoves = 0;
let angersParis = 0, vendee = 0, rennesParis = 0, semi = 0;
let parisReims = 0, lensNice = 0;
let scheduled = 0, marville = 0;
let survival = 0, lyonParis = 0, march = 0;
let moved = 0, niceNantes = 0, nantesToulouse = 0, changed = 0, vierzon = 0;
for (const [club, choice, n] of cases) {
  const result = liveSeason(year, club, choice, n, undefined, opening(club));
  const { row, rounds, cup, state, sheets } = result;
  const ledger = row.playedLeague;
  if (!reads) source(ledger);
  assert.equal(ledger.rounds.length, count);
  assert.equal(!!rounds.length, debut.has(club));
  assert.equal(game.coppaField(ledger), null);
  const schedule = dates(club);
  assert.deepEqual(game.coppaLeagueDates(ledger), schedule);
  const entry = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
  assert.equal(entry.name, 'Coupe de France');
  assert.deepEqual(game.cupCalendar([entry], count).map(m => m.afterLeague), rounds.map(r => r.day.afterLeague));
  for (const [i, { day, state: save }] of rounds.entries()) {
    const pending = game.readPendingPlayedLeague(save);
    const own = pending.coppa[i].find(t => t.teams.includes(club));
    assert.ok(own && !own.result && !own.games[0].score);
    assert.equal(day.afterLeague, pending.roundsPlayed);
    const tie = cup.field[i].find(t => t.teams.includes(club));
    const leg = tie.legs[0];
    if (!i) assert.equal(leg.date, debut.get(club));
    if (leMans && club === 'PSG' && !i) {
      assert.equal(day.opponent, 'Bayonne');
      assert.equal(day.ground, 'Parc des Princes, Paris');
      assert.equal(own.games[0].venue, day.ground);
      borrowed.add(club);
    }
    if (istres && i === 1 && club === 'Auxerre' && day.opponent === 'Boulogne') {
      assert.equal(day.ground, 'Stade Félix-Bollaert, Lens');
      assert.equal(own.games[0].venue, day.ground);
      borrowed.add(club);
    }
    if (calais) {
      const ground = day.opponent === 'Lyon-Duchère' && !i ? 'Stade de Gerland, Lyon'
        : day.opponent === 'Colmar' && !i ? "Stade de l'Ill, Mulhouse"
        : day.opponent === 'Calais' && club === 'Nantes' && i === 1 ? 'Stade Félix-Bollaert, Lens' : undefined;
      if (ground) {
        assert.equal(day.ground, ground);
        assert.equal(own.games[0].venue, ground);
        borrowed.add(club);
      }
    }
    if (montceau && day.opponent === 'Montceau' && ['Bordeaux', 'Lens', 'Sochaux'][i] === club) {
      assert.equal(day.ground, 'Stade Jean Laville, Gueugnon');
      assert.equal(own.games[0].venue, day.ground);
      borrowed.add(club);
    }
    if (nantes && day.opponent === 'Carquefou' && ((!i && club === 'Marseille') || (i === 1 && club === 'PSG'))) {
      assert.equal(day.ground, 'La Beaujoire, Nantes');
      assert.equal(own.games[0].venue, day.ground);
      borrowed.add(club);
    }
    if (double && !i && club === 'Nice') {
      assert.equal(day.ground, 'Stade Marville, La Courneuve');
      assert.equal(own.games[0].venue, day.ground);
      assert.equal(day.opponent, 'Drancy');
      marville++;
    }
    assert.equal(day.afterLeague, schedule.filter(date => date < leg.date).length);
    if ((leMans || istres || nantes || ((paris || lyon) && leg.movedFrom) || bordeaux || auxerre || marseille || lorient || nice || lille || reims) && i === 3) {
      assert.ok(!pending.nextOwn && !pending.frenchPlayoff && !pending.survivalOffer);
      assert.equal(game.advanceCareerPlayedLeague(save, clubs, { kind: 'finish' }), save);
    } else assert.equal(pending.nextOwn.date, schedule[day.afterLeague]);
    if (lille && i === 1 && leg.date === '2024-03-13') {
      assert.equal(day.afterLeague, 25);
      assert.equal(pending.coppa[1].filter(t => t.result).length, 3);
      assert.equal(pending.coppa[2].length, 1);
      march++;
    }
    if (i === 3) {
      assert.equal(day.afterLeague, leMans || istres ? 38 : calais ? 35 : montceau ? 36 : nantes ? 38 : breton ? 34 : paris ? leg.movedFrom ? 38 : club === 'Monaco' ? 34 : 35 : double ? leg.movedFrom ? 37 : 35 : lyon ? leg.movedFrom ? 38 : 33 : rennes ? tie.teams[0] === 'Lille' ? 37 : 35 : bordeaux || auxerre || marseille || lorient ? 38 : troyes ? 36 : dijon ? 33 : nice || reims || lille ? 34 : april ? 32 : 35);
      assert.equal(day.ground, lille ? 'Stade Pierre-Mauroy' : 'Saint-Denis');
      assert.equal(entry.matches[i].neutral, true);
      assert.ok(pending.coppa[2].every(t => t.result));
      if (leMans) {
        rejected += checkDamage(result, 'historicalCoupe2003');
        assert.equal(day.date, '29 May 2004');
        assert.equal(leg.movedFrom, undefined);
        assert.equal(pending.roundsPlayed, 38);
        scheduled++;
        if (tie.teams.join('|') === 'PSG|Châteauroux') originalFinal++;
      } else if (istres) {
        rejected += checkDamage(result, 'historicalCoupe2004');
        assert.equal(day.date, '4 Jun 2005');
        assert.equal(leg.movedFrom, undefined);
        assert.equal(pending.roundsPlayed, 38);
        scheduled++;
        if (tie.teams.join('|') === 'Auxerre|Sedan') originalFinal++;
      } else if (calais) {
        rejected += checkDamage(result, 'historicalCoupe2005');
        const change = tie.teams.some(t => ['Nantes', 'Lille', 'Lyon', 'Sochaux', 'Bordeaux'].includes(t));
        assert.ok(pending.nextOwn && pending.roundsPlayed === 35);
        assert.equal(day.date, change ? '26 Apr 2006 (moved from 29 Apr 2006)' : '29 Apr 2006');
        assert.equal(leg.movedFrom, change ? '2006-04-29' : undefined);
        if (change) moved++;
        else scheduled++;
        if (tie.teams.join('|') === 'PSG|Marseille') originalFinal++;
      } else if (montceau) {
        rejected += checkDamage(result, 'historicalCoupe2006');
        assert.equal(day.date, '12 May 2007');
        assert.ok(!leg.movedFrom && pending.nextOwn && pending.roundsPlayed === 36);
        if (tie.teams.join('|') === 'Marseille|Sochaux') originalFinal++;
        scheduled++;
      } else if (nantes) {
        rejected += checkDamage(result, 'historicalCoupe2007');
        assert.equal(day.date, '24 May 2008');
        assert.ok(!leg.movedFrom);
        if (tie.teams.join('|') === 'Lyon|PSG') originalFinal++;
        scheduled++;
      } else if (breton) {
        rejected += checkDamage(result, 'historicalCoupe2008');
        assert.equal(day.date, '9 May 2009');
        assert.ok(!leg.movedFrom);
        if (tie.teams.join('|') === 'Rennes|Guingamp') originalFinal++;
        scheduled++;
      } else if (paris) {
        rejected += checkDamage(result, 'historicalCoupe2009');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2010-05-01');
          assert.equal(day.date, '18 May 2010 (moved from 1 May 2010)');
          moved++;
        } else {
          assert.equal(day.date, '1 May 2010');
          if (club === 'Monaco') {
            // Lyon vs Monaco (R34) was played after both the final and R37.
            assert.equal(pending.nextOwn.date, '2010-05-05');
            assert.equal(schedule[36], '2010-05-12');
          }
          if (tie.teams.join('|') === 'Monaco|PSG') originalFinal++;
          scheduled++;
        }
      } else if (double) {
        rejected += checkDamage(result, 'historicalCoupe2010');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2011-05-14');
          assert.equal(day.date, '25 May 2011 (moved from 14 May 2011)');
          moved++;
        } else {
          assert.equal(day.date, '14 May 2011');
          scheduled++;
        }
        if (tie.teams.join('|') === 'PSG|Lille') {
          assert.equal(leg.date, '2011-05-14');
          assert.equal(pending.nextOwn.date, '2011-05-18');
          originalFinal++;
        }
      } else if (lyon) {
        rejected += checkDamage(result, 'historicalCoupe2011');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2012-04-28');
          assert.equal(day.date, '26 May 2012 (moved from 28 Apr 2012)');
          mayFinal++;
        } else {
          assert.equal(day.date, '28 Apr 2012');
          aprilFinal++;
        }
        if (tie.teams.join('|') === 'Lyon|Quevilly') originalFinal++;
      } else if (bordeaux) {
        rejected += checkDamage(result, 'historicalCoupe2012');
        assert.equal(day.date, '31 May 2013');
        if (tie.teams.join('|') === 'Evian|Bordeaux') originalFinal++;
      } else if (rennes) {
        rejected += checkDamage(result, 'historicalCoupe2013');
        assert.equal(day.date, tie.teams[0] === 'Lille' ? '14 May 2014 (moved from 3 May 2014)'
          : ['Nice', 'Lyon', 'Montpellier'].includes(tie.teams[1]) ? '30 Apr 2014 (moved from 3 May 2014)' : '3 May 2014');
        if (tie.teams.join('|') === 'Rennes|Guingamp') originalFinal++;
        if (leg.date === '2014-04-30') aprilFinal++;
        if (leg.date === '2014-05-14') mayFinal++;
      } else if (auxerre) {
        rejected += checkDamage(result, 'historicalCoupe2014');
        assert.equal(day.date, '30 May 2015');
        assert.ok(!leg.movedFrom);
        if (tie.teams.join('|') === 'Auxerre|PSG') auxerreParis++;
      } else if (marseille) {
        rejected += checkDamage(result, 'historicalCoupe2015');
        assert.equal(day.date, '21 May 2016');
        assert.ok(!leg.movedFrom);
        if (tie.teams.join('|') === 'Marseille|PSG') marseilleParis++;
      } else if (lorient) {
        rejected += checkDamage(result, 'historicalCoupe2016');
        assert.equal(day.date, '27 May 2017');
        assert.ok(!leg.movedFrom);
        if (tie.teams.join('|') === 'Angers|PSG') angersParis++;
      } else if (troyes) {
        rejected += checkDamage(result, 'historicalCoupe2017');
        assert.equal(day.date, '8 May 2018');
        assert.ok(!leg.movedFrom);
        assert.equal(pending.nextOwn.sourceRound, 37);
        if (tie.teams.join('|') === 'Les Herbiers|PSG') vendee++;
      } else if (dijon) {
        rejected += checkDamage(result, 'historicalCoupe2018');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2019-04-27');
          assert.equal(day.date, '24 Apr 2019 (moved from 27 Apr 2019)');
          moved++;
        } else assert.equal(day.date, '27 Apr 2019');
        if (tie.teams.join('|') === 'Rennes|PSG') {
          assert.equal(leg.date, '2019-04-27');
          assert.equal(pending.nextOwn.date, club === 'PSG' ? '2019-04-30' : '2019-05-01');
          rennesParis++;
        }
      } else if (nice) {
        rejected += checkDamage(result, 'historicalCoupe2025');
        assert.equal(day.date, '22 May 2026');
        assert.ok(!leg.movedFrom);
        assert.ok(entry.matches[3].note.includes('22 May 2026 · Saint-Denis'));
        if (tie.teams.join('|') === 'Lens|Nice') lensNice++;
        assert.deepEqual(game.readPendingPlayedLeague(result.before).table, pending.table);
      } else if (reims) {
        rejected += checkDamage(result, 'historicalCoupe2024');
        assert.equal(day.date, '24 May 2025');
        assert.ok(!leg.movedFrom);
        assert.ok(entry.matches[3].note.includes('24 May 2025 · Saint-Denis'));
        if (tie.teams.join('|') === 'PSG|Reims') parisReims++;
        assert.deepEqual(game.readPendingPlayedLeague(result.before).table, pending.table);
      } else if (lille) {
        rejected += checkDamage(result, 'historicalCoupe2023');
        assert.equal(day.date, '25 May 2024');
        assert.ok(!leg.movedFrom);
        assert.ok(entry.matches[3].note.includes('25 May 2024 · Stade Pierre-Mauroy'));
        if (tie.teams.join('|') === 'Lyon|PSG') lyonParis++;
        const after = game.readPendingPlayedLeague(result.before);
        assert.deepEqual(after.table, pending.table);
        if (after.survivalOffer) {
          assert.equal(after.ownPlace, 16);
          const early = { kind: 'french-playoff', action: { kind: 'cup-start', fixture: after.survivalOffer.fixture } };
          assert.equal(game.advanceCareerPlayedLeague(save, clubs, early), save);
          const played = play(result.before).seasons.at(-1);
          const resolved = game.playedLeagueView(game.readCareerPlayedLeague(played));
          assert.deepEqual(resolved.table, pending.table);
          assert.deepEqual(resolved.frenchPlayoff, resolved.survival.tie);
          assert.equal(played.leagueApps, row.leagueApps);
          assert.deepEqual(played.cupRun, row.cupRun);
          assert.deepEqual(game.readCupRun(played), row.cupRun);
          assert.equal(played.apps, row.apps + 2);
          console.log(club, 'cup final followed by both survival legs, saved cup intact');
          survival++;
        }
      } else if (april) {
        rejected += checkDamage(result, 'historicalCoupe2022');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2023-04-29');
          assert.equal(day.date, '26 Apr 2023 (moved from 29 Apr 2023)');
          moved++;
        } else assert.equal(day.date, '29 Apr 2023');
        if (tie.teams.join('|') === 'Nantes|Toulouse') {
          assert.equal(leg.date, '2023-04-29');
          assert.equal(pending.nextOwn.date, club === 'Nantes' ? '2023-05-03' : '2023-05-02');
          nantesToulouse++;
        }
      } else {
        rejected += checkDamage(result, 'historicalCoupe2021');
        if (leg.movedFrom) {
          assert.equal(leg.movedFrom, '2022-05-07');
          assert.equal(day.date, '4 May 2022 (moved from 7 May 2022)');
          moved++;
        } else assert.equal(day.date, '7 May 2022');
        if (tie.teams.join('|') === 'Nice|Nantes') {
          assert.equal(leg.date, '2022-05-07');
          assert.equal(pending.nextOwn.date, '2022-05-11');
          niceNantes++;
        }
      }
      if (leg.extra) extra++;
      if (sheets[i].aim) finalKicks++;
      finals++;
    } else if (sheets[i].aim) earlyKicks++;
  }
  for (const [round, ties] of cup.field.entries()) for (const tie of ties) {
    assert.equal(tie.legs.length, 1);
    const [leg] = tie.legs;
    assert.ok(!tie.awayGoals);
    if (round < 3) {
      if (leMans) {
        const level = { Brest: 2, 'Châteauroux': 2, 'Créteil': 2, Amiens: 2, Caen: 2, Dijon: 2, Reims: 2, Brive: 3, Bayonne: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (istres) {
        const level = { 'Nîmes': 2, Clermont: 2, Sedan: 2, Grenoble: 2, Boulogne: 3, Quevilly: 3, Albi: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (calais) {
        const level = { Montpellier: 2, Dijon: 2, Brest: 2, Bastia: 2, Vitré: 3, Calais: 3, Colmar: 3, 'Lyon-Duchère': 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (montceau) {
        const level = { Montpellier: 2, Libourne: 2, Vannes: 2, Clermont: 2, Montceau: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (nantes) {
        const level = { Amiens: 2, Arles: 2, Angers: 2, Bastia: 2, Tours: 2, Sedan: 2, Dijon: 2, Carquefou: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (breton) {
        const level = { Dijon: 2, 'AC Ajaccio': 2, Boulogne: 2, Sedan: 2, Guingamp: 2, Rodez: 2, Vitré: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (paris) {
        const level = { Guingamp: 2, Vannes: 2, Brest: 2, Beauvais: 2, Plabennec: 2, Vesoul: 3, Quevilly: 3 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (double) {
        const level = { Chambéry: 3, Drancy: 3, Martigues: 3, Angers: 2, Strasbourg: 2, Metz: 2, Reims: 2, Nantes: 2, 'Le Mans': 2 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (lyon) {
        const level = { 'GFC Ajaccio': 3, Drancy: 4, Châteauroux: 2, Quevilly: 3, Orléans: 3, 'Bourg-Péronnas': 4 };
        if (!round && tie.teams.includes('Marseille')) assert.deepEqual(tie.teams, ['Marseille', 'Bourg-Péronnas']);
        else assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (bordeaux) {
        const level = { Lens: 2, 'Le Havre': 2, 'Épinal': 3, "Raon-l'Étape": 4, Vénissieux: 5 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (rennes) {
        const level = { Angers: 2, 'CA Bastia': 2, Caen: 2, Auxerre: 2, Lens: 2, Cannes: 4, Moulins: 4, 'Île-Rousse': 5, Sète: 5 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (auxerre) {
        const level = { Brest: 2, Auxerre: 2, Boulogne: 3, 'Red Star': 3, 'Le Poiré': 3,
          Quevilly: 4, Croix: 4, Concarneau: 4, Yzeure: 4 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (marseille) {
        const level = { Sochaux: 2, 'Bourg-en-Bresse': 2, 'Saint-Malo': 4, Trélissac: 4, 'Sarre-Union': 4, Granville: 5 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (lorient || troyes || dijon) {
        const level = lorient ? { 'CA Bastia': 3, 'Fréjus': 4, Auxerre: 2, 'Quevilly-Rouen': 3,
          Avranches: 3, Strasbourg: 2, Niort: 2, Bergerac: 4 } : troyes ? { Lens: 2, Auxerre: 2, Sochaux: 2, 'Bourg-en-Bresse': 2, 'Les Herbiers': 3,
          Chambly: 3, Grenoble: 3, Granville: 4 } : { Metz: 2, Orléans: 2, Villefranche: 3, 'Lyon-Duchère': 3, Croix: 4, Vitré: 4, Bastia: 5 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (april) {
        assert.notEqual(tie.teams[1], 'Vierzon');
        if (round && tie.teams[0] === 'Vierzon') vierzon++;
      } else if (lille) {
        const level = { Sochaux: 3, Rouen: 3, 'Saint-Priest': 5, 'Le Puy': 4, Valenciennes: 2, Laval: 2 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else if (reims) {
        const level = { Troyes: 2, Dunkerque: 2, Guingamp: 2, 'Le Mans': 3, 'Stade Briochin': 4, Cannes: 4, 'Bourgoin-Jallieu': 5, 'Dives-Cabourg': 5 };
        assert.ok((level[tie.teams[1]] ?? 1) - (level[tie.teams[0]] ?? 1) < 2);
      } else assert.notEqual(tie.teams[0], 'Versailles');
      if (leMans && round === 1 && tie.teams.some(t => ['Auxerre', 'Toulouse'].includes(t))) {
        assert.deepEqual([leg.date, leg.movedFrom], tie.teams.includes('Auxerre') ?
          ['2004-03-17','2004-03-16'] : ['2004-03-10','2004-03-17']);
        moved++;
      } else if (leMans && round === 2 && tie.teams.includes('Monaco')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2004-04-27','2004-04-28']);
        semi++;
      } else if (istres && round === 1 && tie.teams.some(t => ['Nice', 'Lyon', 'PSG'].includes(t))) {
        const target = tie.teams.includes('PSG') ? '13' : tie.teams.includes('Nice') ? '19' : '20';
        assert.deepEqual([leg.date, leg.movedFrom], ['2005-04-' + target, target === '20' ? '2005-04-19' : '2005-04-20']);
        moved++;
      } else if (calais && round === 1 && tie.teams.includes('Sochaux')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2006-04-12', '2006-04-11']);
        sochauxMoves++;
      } else if (montceau && round === 2 && tie.teams.some(t => t === 'Lyon' || t === 'Bordeaux')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2007-04-25', tie.teams.includes('Lyon') ? '2007-04-18' : '2007-04-17']);
        if (tie.teams.includes('Lyon')) semi++;
        else moved++;
      } else if (nantes && round === 2 && tie.teams.includes('Marseille')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2008-05-07', '2008-05-06']);
        semi++;
      } else if (breton && round === 1 && tie.teams.includes('Lyon')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2009-03-18', '2009-03-17']);
        moved++;
      } else if (breton && round === 2 && tie.teams.some(t => ['Lyon', 'Lorient', 'PSG'].includes(t))) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2009-04-29', tie.teams.includes('Lyon') ? '2009-04-22' : '2009-04-21']);
        semi++;
      } else if (paris && round === 2 && tie.teams.some(t => t === 'Bordeaux' || t === 'Sochaux')) {
        assert.deepEqual([leg.date, leg.movedFrom], ['2010-04-21', '2010-04-13']);
        semi++;
      } else if (lyon && round === 2 && tie.teams.some(t => t === 'Montpellier' || t === 'Marseille')) {
        assert.equal(leg.movedFrom, tie.teams.includes('Marseille') ? '2012-04-11' : '2012-04-10');
        assert.equal(leg.date, '2012-04-04');
        moved++;
      } else if (lyon && round === 2 && tie.teams.some(t => t === 'PSG' || t === 'Bordeaux')) {
        assert.equal(leg.movedFrom, '2012-04-10');
        assert.equal(leg.date, '2012-04-11');
        semi++;
      } else if (bordeaux && round === 1 && tie.teams.some(t => t === 'Lille' || t === 'Sochaux')) {
        assert.equal(leg.movedFrom, '2013-04-16');
        assert.equal(leg.date, '2013-04-17');
        if (tie.teams.includes('Lille')) lilleQuarter++;
        else sochauxQuarter++;
      } else if (bordeaux && round === 2 && tie.teams.includes('Lille')) {
        assert.equal(leg.movedFrom, '2013-05-08');
        assert.equal(leg.date, '2013-05-15');
        lilleSemi++;
      } else if (rennes && round === 1 && tie.teams.includes('Nice')) {
        assert.equal(leg.movedFrom, '2014-03-26');
        assert.equal(leg.date, '2014-04-02');
        niceMove++;
      } else if (auxerre && round === 1 && tie.teams.includes('Metz')) {
        assert.equal(leg.movedFrom, '2015-03-05');
        assert.equal(leg.date, '2015-03-04');
        metzMoves++;
      } else if (auxerre && round === 2 && tie.teams.includes('Monaco')) {
        assert.equal(leg.movedFrom, '2015-04-08');
        assert.equal(leg.date, '2015-04-15');
        monacoMoves++;
      } else if (marseille && round === 1 && tie.teams.includes('Monaco')) {
        assert.equal(leg.movedFrom, '2016-03-02');
        assert.equal(leg.date, '2016-03-16');
        assert.ok(tie.teams.includes('Nantes') || tie.teams.includes('Bordeaux'));
        monacoMoves++;
      } else if (dijon && round === 2 && tie.teams.includes('Guingamp')) {
        assert.equal(leg.movedFrom, '2019-04-02');
        assert.equal(leg.date, '2019-04-11');
        semi++;
      } else assert.ok(!leg.movedFrom);
    }
    for (const team of tie.teams) {
      assert.ok(dates(team).every(date => Math.abs(Date.parse(date) - Date.parse(leg.date)) >= (leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || auxerre || marseille || lorient ? 3 : 2) * 86400000));
    }
    const ninety = [0, 0];
    for (const [minute, side] of leg.goals) {
      assert.ok(minute <= (leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || auxerre || marseille || lorient || troyes || dijon || round === 3 ? 120 : 90));
      if (minute <= 90) ninety[side]++;
    }
    assert.equal(!!leg.extra, (leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || auxerre || marseille || lorient || troyes || dijon || round === 3) && ninety[0] === ninety[1]);
    assert.equal(!!tie.pens, leg.score[0] === leg.score[1]);
  }
  reads += result.reads;
  games += rounds.length;
  if (cup.champion === club) wins++;
  if (cup.champion !== (leMans ? 'PSG' : istres ? 'Auxerre' : calais ? 'PSG' : montceau ? 'Sochaux' : nantes ? 'Lyon' : breton ? 'Guingamp' : paris ? 'PSG' : double ? 'Lille' : lyon ? 'Lyon' : bordeaux ? 'Bordeaux' : rennes ? 'Guingamp' : dijon ? 'Rennes' : nice ? 'Lens' : auxerre || marseille || lorient || troyes || lille || reims ? 'PSG' : april ? 'Toulouse' : 'Nantes')) changed++;
  console.log(club, choice, n, rounds.length, 'ties, champion', cup.champion);
}
if (leMans) {
  console.log({ finals, originalFinal, scheduled, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.deepEqual([...borrowed], ['PSG']);
  assert.ok(finals >= 30 && scheduled === finals && moved && semi && extra && earlyKicks && finalKicks && wins && changed);
} else if (istres) {
  console.log({ finals, originalFinal, scheduled, moved, extra, earlyKicks, finalKicks, wins, changed });
  assert.deepEqual([...borrowed], ['Auxerre']);
  assert.ok(finals >= 37 && scheduled === finals && moved && extra && earlyKicks && finalKicks >= 3 && wins && changed);
} else if (calais) {
  console.log({ finals, originalFinal, scheduled, moved, sochauxMoves, extra, earlyKicks, finalKicks, wins, changed });
  assert.deepEqual([...borrowed].sort(), ['Nantes', 'PSG', 'Rennes']);
  assert.ok(finals >= 55 && originalFinal >= 5 && scheduled && moved && sochauxMoves && extra && earlyKicks && finalKicks >= 3 && wins && changed);
  assert.equal(scheduled + moved, finals);
} else if (montceau) {
  console.log({ finals, originalFinal, scheduled, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.deepEqual([...borrowed].sort(), ['Bordeaux', 'Lens', 'Sochaux']);
  assert.ok(finals >= 25 && originalFinal >= 2 && scheduled === finals && moved && semi && extra && earlyKicks && finalKicks && wins && changed);
} else if (nantes) {
  console.log({ finals, originalFinal, scheduled, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.deepEqual([...borrowed].sort(), ['Marseille', 'PSG']);
  assert.ok(finals >= 40 && originalFinal >= 2 && scheduled === finals && !moved && semi && extra && earlyKicks && finalKicks && wins && changed);
} else if (breton) {
  console.log({ finals, originalFinal, scheduled, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 30 && originalFinal && scheduled === finals && moved && semi && extra && earlyKicks && finalKicks >= 4 && wins && changed);
} else if (paris) {
  console.log({ finals, originalFinal, scheduled, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 28 && originalFinal && scheduled && moved && semi && extra && earlyKicks && finalKicks >= 4 && wins && changed);
} else if (double) {
  console.log({ finals, originalFinal, scheduled, moved, marville, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 20 && originalFinal && scheduled && moved && marville && extra >= 2 && earlyKicks && finalKicks >= 2 && wins && changed);
} else if (lyon) {
  console.log({ finals, originalFinal, aprilFinal, mayFinal, moved, semi, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 30 && originalFinal && aprilFinal && mayFinal && moved && semi && extra >= 5 && earlyKicks && finalKicks >= 3 && wins && changed);
} else if (bordeaux) {
  console.log({ finals, originalFinal, lilleQuarter, sochauxQuarter, lilleSemi, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 30 && originalFinal && lilleQuarter && sochauxQuarter && lilleSemi && extra >= 5 && earlyKicks && finalKicks >= 4 && wins && changed);
} else if (rennes) {
  console.log({ finals, originalFinal, aprilFinal, mayFinal, niceMove, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 30 && originalFinal && aprilFinal && mayFinal && niceMove && extra >= 5 && earlyKicks && finalKicks >= 4 && wins && changed);
} else if (auxerre) {
  console.log({ finals, auxerreParis, metzMoves, monacoMoves, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 20 && auxerreParis && metzMoves && monacoMoves && extra >= 4 && earlyKicks >= 4 && finalKicks >= 2 && wins && changed);
} else if (marseille) {
  console.log({ finals, marseilleParis, monacoMoves, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 20 && marseilleParis >= 4 && monacoMoves && extra >= 5 && earlyKicks >= 5 && finalKicks && wins && changed);
} else if (lorient) {
  console.log({ finals, angersParis, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 12 && angersParis && !moved && extra >= 2 && earlyKicks && finalKicks && wins && changed);
} else if (troyes) assert.ok(finals >= 23 && vendee >= 2 && !moved && extra >= 3 && earlyKicks >= 4 && finalKicks >= 3 && wins && changed);
else if (dijon) {
  console.log({ finals, rennesParis, semi, moved, extra, earlyKicks, finalKicks, wins, changed });
  assert.ok(finals >= 18 && rennesParis && semi && moved >= 10 && extra >= 3 && earlyKicks >= 5 && finalKicks >= 2 && wins && changed);
} else if (nice) assert.ok(finals >= 25 && lensNice >= 2 && !moved && extra >= 4 && earlyKicks >= 5 && finalKicks >= 2 && wins && changed);
else if (reims) assert.ok(finals >= 20 && parisReims && !moved && extra >= 2 && earlyKicks >= 5 && finalKicks && wins && changed);
else if (lille) assert.ok(finals >= 10 && survival && lyonParis && march && !moved && extra >= 4 && earlyKicks >= 5 && finalKicks >= 2 && wins && changed);
else if (april) assert.ok(finals >= 12 && nantesToulouse && vierzon && moved >= 10 && extra >= 6 && earlyKicks >= 5 && finalKicks >= 3 && wins && changed);
else assert.ok(finals >= 10 && niceNantes >= 2 && moved >= 4 && extra >= 4 && earlyKicks >= 5 && finalKicks >= 2 && wins && changed);
let rehab = 0;
for (const team of leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || auxerre || marseille || lorient || troyes || dijon || nice || reims || april || lille ? field : ['Nice', 'Nantes', 'Brest', 'Monaco', 'Saint-Étienne', 'Lens', 'Reims', 'Montpellier']) {
  const start = opening(team);
  // Keep the healthy route alongside each severe injury. In 2012/13 PSG
  // start healthy for both 12 and 18. Seed 16 reaches their rehab screen.
  if ((leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux) && team === 'PSG') {
    seed(18);
    const healthy = game.advanceProSeason(start, clubs, true, false, false, true);
    assert.equal(healthy.phase, 'played_league');
    assert.equal(game.readPendingPlayedLeague(healthy).coppa[0].length, 8);
  }
  const injurySeed = leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || auxerre || marseille || lorient || troyes || dijon || nice || reims || lille || april ? ({ ...((leMans || istres || calais) && { Monaco: 16 }), Lyon: 16, Marseille: 16, PSG: leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux ? 16 : 18 }[team] ?? 12) : 12;
  if (injurySeed !== 12) {
    seed(12);
    const healthy = game.advanceProSeason(start, clubs, true, false, false, true);
    assert.equal(healthy.phase, 'played_league');
    assert.equal(game.readPendingPlayedLeague(healthy).coppa[0].length, 8);
  }
  seed(injurySeed);
  const state = game.advanceProSeason(start, clubs, true, false, false, true);
  const saved = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(saved));
  assert.equal(saved.phase, 'rehab_choice');
  assert.ok(saved.pendingRehab && saved.seasons.at(-1).injurySevere);
  assert.equal(game.readPendingPlayedLeague(saved), null);
  rehab++;
}
console.log(JSON.stringify({ careers: cases.length, reads, games, finals, ...(calais && { sochauxMoves }), ...(leMans || istres || calais || montceau || nantes || breton || paris ? { originalFinal, scheduled, semi } : double ? { originalFinal, scheduled, marville } : lyon ? { originalFinal, aprilFinal, mayFinal, semi } : bordeaux ? { originalFinal, lilleQuarter, sochauxQuarter, lilleSemi } : rennes ? { originalFinal, niceMove, aprilFinal, mayFinal } : auxerre ? { auxerreParis, metzMoves, monacoMoves } : marseille ? { marseilleParis, monacoMoves } : lorient ? { angersParis } : troyes ? { vendee } : dijon ? { rennesParis, semi } : nice ? { lensNice } : reims ? { parisReims } : lille ? { survival, lyonParis, march } : april ? { nantesToulouse, vierzon } : { niceNantes }), moved, extra, earlyKicks, finalKicks, wins, changed, rejected, rehab }));
