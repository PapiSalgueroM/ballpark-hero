// Pass the edition's score-free league dates from french2018.py.
// The separate career checks in soccerCareerCoupe2021.mjs use the real winners.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { frenchStart } from './soccerCareerCoupe.mjs';

const league = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const year = Number(league[0][0].slice(0, 4));
assert.ok(year === 2003 || year === 2004 || year === 2005 || year === 2006 || year === 2007 || year === 2008 || year === 2009 || year === 2010 || year === 2011 || year === 2012 || year === 2013 || year === 2014 || year === 2015);
assert.equal(league.length, 380);
const levels = new Map(year === 2003 ? [
  ['Brest', 2], ['Châteauroux', 2], ['Créteil', 2], ['Amiens', 2], ['Caen', 2],
  ['Dijon', 2], ['Reims', 2], ['Brive', 3], ['Bayonne', 3],
] : year === 2004 ? [
  ['Nîmes', 2], ['Clermont', 2], ['Sedan', 2], ['Grenoble', 2],
  ['Albi', 3], ['Boulogne', 3], ['Quevilly', 3],
] : year === 2005 ? [
  ['Montpellier', 2], ['Dijon', 2], ['Bastia', 2], ['Brest', 2],
  ['Vitré', 3], ['Lyon-Duchère', 3], ['Colmar', 3], ['Calais', 3],
] : year === 2006 ? [
  ['Montpellier', 2], ['Libourne', 2], ['Vannes', 2], ['Clermont', 2], ['Montceau', 3],
] : year === 2007 ? [
  ['Dijon', 2], ['Amiens', 2], ['Tours', 2], ['Arles', 2], ['Bastia', 2], ['Angers', 2], ['Sedan', 2], ['Carquefou', 3],
] : year === 2008 ? [
  ['Boulogne', 2], ['AC Ajaccio', 2], ['Dijon', 2], ['Sedan', 2], ['Guingamp', 2], ['Rodez', 2], ['Vitré', 3],
] : year === 2009 ? [
  ['Guingamp', 2], ['Vannes', 2], ['Brest', 2], ['Beauvais', 2], ['Plabennec', 2],
  ['Quevilly', 3], ['Vesoul', 3],
] : year === 2010 ? [
  ['Angers', 2], ['Strasbourg', 2], ['Metz', 2], ['Nantes', 2], ['Reims', 2], ['Le Mans', 2],
  ['Chambéry', 3], ['Martigues', 3], ['Drancy', 3],
] : year === 2011 ? [
  ['GFC Ajaccio', 3], ['Drancy', 4], ['Châteauroux', 2], ['Quevilly', 3], ['Orléans', 3], ['Bourg-Péronnas', 4],
] : year === 2012 ? [
  ['Lens', 2], ['Le Havre', 2], ['Épinal', 3], ["Raon-l'Étape", 4], ['Vénissieux', 5],
] : year === 2013 ? [
  ['Angers', 2], ['CA Bastia', 2], ['Caen', 2], ['Auxerre', 2], ['Lens', 2],
  ['Cannes', 4], ['Moulins', 4], ['Île-Rousse', 5], ['Sète', 5],
] : year === 2014 ? [
  ['Brest', 2], ['Auxerre', 2], ['Boulogne', 3], ['Red Star', 3], ['Le Poiré', 3],
  ['Quevilly', 4], ['Croix', 4], ['Concarneau', 4], ['Yzeure', 4],
] : [
  ['Sochaux', 2], ['Bourg-en-Bresse', 2], ['Saint-Malo', 4], ['Trélissac', 4],
  ['Sarre-Union', 4], ['Granville', 5],
]);
const fixtures = new Map();
for (const [date, , home, away] of league) {
  for (const team of [home, away]) {
    if (!fixtures.has(team)) fixtures.set(team, new Set());
    fixtures.get(team).add(Date.parse(date));
  }
}
assert.equal(fixtures.size, 20);
for (const days of fixtures.values()) assert.equal(days.size, 38);
const start = { ...frenchStart('PSG', year), ['historicalCoupe' + year]: 1 };
seed(11422);
const { ledger } = game.advanceProSeason(start, clubs, true, false, false, true).pendingPlayedLeague;
const finals = new Map();
const pairings = new Set();
let auxerreMove = 0, toulouseMove = 0, monacoMove = 0;
let paris = 0;
let lyonQuarter = 0, lyonSemi = 0;
let montpellier = 0, marseille = 0;
let sochaux = 0, lille = 0, semi = 0, triple = 0;
let nice = 0, early = 0, late = 0;
let metz = 0, monaco = 0, both = 0, unchanged = 0, ties = 0;
const rest = 3 * 86400000;

// Each bit picks the winner of one game before the final. This includes
// every combination of the two possible calendar changes in 2014/15.
for (let mask = 0; mask < 2 ** 14; mask++) {
  let bit = 0;
  const bracket = game.datedCupField(ledger, (tie, r) => ({
    ...tie, winner: tie.teams[r === 3 ? 0 : (mask >> bit++) & 1],
  }));
  assert.equal(bit, 14);
  let moves = 0;
  for (const [r, round] of bracket.entries()) {
    for (const [slot, tie] of round.entries()) {
      ties++;
      assert.equal(tie.legs.length, 1);
      assert.ok(!tie.awayGoals);
      const [{ date, movedFrom }] = tie.legs;
      const [home, away] = tie.teams;
      if (year === 2003 && r < 3) {
        const grounds = {
          'Bayonne|PSG': 'Parc des Princes, Paris', 'Brive|PSG': 'Stade Amédée-Domenech, Brive',
          'Amiens|Dijon': 'Stade de la Licorne, Amiens', 'Monaco|Châteauroux': 'Stade Louis II, Monaco',
          'Nantes|Rennes': 'La Beaujoire, Nantes', 'Nantes|PSG': 'La Beaujoire, Nantes',
          'Châteauroux|Dijon': 'Stade Gaston Petit, Châteauroux',
        };
        assert.equal(tie.venue, grounds[home+'|'+away]);
      }
      if (year === 2004 && r < 3) {
        assert.equal(tie.venue, r === 1 && home === 'Boulogne' && away === 'Auxerre'
          ? 'Stade Félix-Bollaert, Lens' : undefined);
      }
      if (year === 2005 && r < 3) {
        const expected = home === 'Lyon-Duchère' && away === 'PSG' ? 'Stade de Gerland, Lyon'
          : home === 'Calais' && away === 'Nantes' ? 'Stade Félix-Bollaert, Lens'
          : home === 'Colmar' && away === 'Rennes' ? "Stade de l'Ill, Mulhouse" : undefined;
        assert.equal(tie.venue, expected);
      }
      if (year === 2006 && r < 3) {
        const gueugnon = home === 'Montceau' && ['Bordeaux', 'Lens', 'Sochaux'].includes(away);
        assert.equal(tie.venue, gueugnon ? 'Stade Jean Laville, Gueugnon' : undefined);
      }
      if (year === 2007 && r < 3) {
        const nantes = home === 'Carquefou' && (away === 'Marseille' || away === 'PSG');
        assert.equal(tie.venue, nantes ? 'La Beaujoire, Nantes' : undefined);
      }
      if (year === 2009 && r < 3) {
        const expected = home !== 'Quevilly' ? undefined
          : away === 'Rennes' || away === 'Boulogne' ? 'Stade Robert-Diochon, Rouen'
          : away === 'PSG' ? "Stade Michel-d'Ornano, Caen" : undefined;
        assert.equal(tie.venue, expected);
      }
      if (year === 2003 && r === 1 && tie.teams.includes('Auxerre')) {
        assert.deepEqual([movedFrom, date], ['2004-03-16','2004-03-17']);
        auxerreMove++;
      } else if (year === 2003 && r === 1 && tie.teams.includes('Toulouse')) {
        assert.deepEqual([movedFrom, date], ['2004-03-17','2004-03-10']);
        toulouseMove++;
      } else if (year === 2003 && r === 2 && tie.teams.includes('Monaco')) {
        assert.deepEqual([movedFrom, date], ['2004-04-28','2004-04-27']);
        monacoMove++;
      } else if (year === 2004 && r === 1 && tie.teams.includes('PSG')) {
        assert.deepEqual([movedFrom, date], ['2005-04-20', '2005-04-13']);
        paris++;
      } else if (year === 2004 && r === 1 && tie.teams.includes('Nice')) {
        assert.deepEqual([movedFrom, date], ['2005-04-20', '2005-04-19']);
        nice++;
      } else if (year === 2004 && r === 1 && tie.teams.includes('Lyon')) {
        assert.deepEqual([movedFrom, date], ['2005-04-19', '2005-04-20']);
        lyonQuarter++;
      } else if (year === 2005 && r === 1 && tie.teams.includes('Sochaux')) {
        assert.deepEqual([movedFrom, date], ['2006-04-11', '2006-04-12']);
        sochaux++;
      } else if (year === 2005 && r === 3 && tie.teams.some(t => ['Lille', 'Sochaux', 'Lyon', 'Bordeaux', 'Nantes'].includes(t))) {
        assert.deepEqual([movedFrom, date], ['2006-04-29', '2006-04-26']);
        early++;
      } else if (year === 2006 && r === 2 && tie.teams.includes('Bordeaux')) {
        assert.deepEqual([movedFrom, date], ['2007-04-17', '2007-04-25']);
        semi++;
      } else if (year === 2006 && r === 2 && tie.teams.includes('Lyon')) {
        assert.deepEqual([movedFrom, date], ['2007-04-18', '2007-04-25']);
        lyonSemi++;
      } else if (year === 2007 && r === 2 && tie.teams.includes('Marseille')) {
        assert.deepEqual([movedFrom, date], ['2008-05-06', '2008-05-07']);
        semi++;
      } else if (year === 2008 && r === 1 && tie.teams.includes('Lyon')) {
        assert.deepEqual([movedFrom, date], ['2009-03-17', '2009-03-18']);
        lyonQuarter++;
      } else if (year === 2008 && r === 2 && tie.teams.some(t => t === 'PSG' || t === 'Lorient')) {
        assert.deepEqual([movedFrom, date], ['2009-04-21', '2009-04-29']);
        semi++;
      } else if (year === 2008 && r === 2 && tie.teams.includes('Lyon')) {
        assert.deepEqual([movedFrom, date], ['2009-04-22', '2009-04-29']);
        lyonSemi++;
      } else if (year === 2009 && r === 2 && tie.teams.some(t => t === 'Bordeaux' || t === 'Sochaux')) {
        assert.deepEqual([movedFrom, date], ['2010-04-13', '2010-04-21']);
        semi++;
      } else if (year === 2009 && r === 3 && tie.teams.some(t =>
        ['Auxerre', 'Bordeaux', 'Boulogne', 'Lens', 'Rennes', 'Saint-Étienne', 'Sochaux'].includes(t))) {
        assert.deepEqual([movedFrom, date], ['2010-05-01', '2010-05-18']);
        late++;
      } else if (year === 2010 && r === 3 && tie.teams.some(t => ['Lorient', 'Nancy', 'Nice', 'Rennes'].includes(t))) {
        assert.deepEqual([movedFrom, date], ['2011-05-14', '2011-05-25']);
        late++;
      } else if (year === 2011 && r === 2 && tie.teams.includes('Montpellier')) {
        assert.deepEqual([movedFrom, date], ['2012-04-10', '2012-04-04']);
        montpellier++;
      } else if (year === 2011 && r === 2 && tie.teams.includes('Marseille')) {
        assert.deepEqual([movedFrom, date], ['2012-04-11', '2012-04-04']);
        marseille++;
      } else if (year === 2011 && r === 2 && tie.teams.some(t => ['PSG', 'Bordeaux'].includes(t))) {
        assert.deepEqual([movedFrom, date], ['2012-04-10', '2012-04-11']);
        semi++;
      } else if (year === 2011 && r === 3 && tie.teams.some(t =>
        ['Montpellier', 'Marseille', 'Valenciennes', 'PSG', 'Lille', 'Rennes', 'Bordeaux', 'Dijon'].includes(t))) {
        assert.deepEqual([movedFrom, date], ['2012-04-28', '2012-05-26']);
        late++;
      } else if (year === 2012 && r === 1 && (tie.teams.includes('Lille') || tie.teams.includes('Sochaux'))) {
        assert.deepEqual([movedFrom, date], ['2013-04-16', '2013-04-17']);
        if (tie.teams.includes('Lille')) lille++;
        else sochaux++;
      } else if (year === 2012 && r === 2 && tie.teams.includes('Lille')) {
        assert.deepEqual([movedFrom, date], ['2013-05-08', '2013-05-15']);
        semi++;
      } else if (year === 2013 && r === 1 && tie.teams.includes('Nice')) {
        assert.deepEqual([movedFrom, date], ['2014-03-26', '2014-04-02']);
        nice++;
      } else if (year === 2013 && r === 3 && home === 'Lille') {
        assert.deepEqual([movedFrom, date], ['2014-05-03', '2014-05-14']);
        late++;
      } else if (year === 2013 && r === 3 && ['Nice', 'Lyon', 'Montpellier'].includes(away)) {
        assert.deepEqual([movedFrom, date], ['2014-05-03', '2014-04-30']);
        early++;
      } else if (year === 2014 && r === 1 && tie.teams.includes('Metz')) {
        assert.deepEqual([movedFrom, date], ['2015-03-05', '2015-03-04']);
        metz++;
      } else if (year === 2014 && r === 2 && tie.teams.includes('Monaco')) {
        assert.deepEqual([movedFrom, date], ['2015-04-08', '2015-04-15']);
        monaco++;
      } else if (year === 2015 && r === 1 && tie.teams.includes('Monaco')) {
        assert.deepEqual([movedFrom, date], ['2016-03-02', '2016-03-16']);
        monaco++;
      } else assert.equal(movedFrom, undefined);
      if (movedFrom) moves++;
      if (r) {
        const prior = bracket[r - 1].slice(slot * 2, slot * 2 + 2);
        for (const earlier of prior) assert.ok(Date.parse(date) - Date.parse(earlier.legs[0].date) >= rest);
        const expected = prior.map(t => t.winner);
        if (r < 3 && (levels.get(expected[1]) ?? 1) - (levels.get(expected[0]) ?? 1) >= 2) expected.reverse();
        assert.deepEqual(tie.teams, expected);
      }
      if (r === 3) {
        if (year === 2003) assert.equal(date, '2004-05-29');
        else if (year === 2004) assert.equal(date, '2005-06-04');
        else if (year === 2005) assert.equal(movedFrom ?? date, '2006-04-29');
        else if (year === 2006) assert.equal(date, '2007-05-12');
        else if (year === 2007) assert.equal(date, '2008-05-24');
        else if (year === 2008) assert.equal(date, '2009-05-09');
        else if (year === 2009) assert.equal(movedFrom ?? date, '2010-05-01');
        else if (year === 2010) assert.equal(movedFrom ?? date, '2011-05-14');
        else if (year === 2011) assert.equal(movedFrom ?? date, '2012-04-28');
        else if (year === 2012) assert.equal(date, '2013-05-31');
        else if (year === 2013) assert.equal(movedFrom ?? date, '2014-05-03');
        else assert.equal(date, year === 2014 ? '2015-05-30' : '2016-05-21');
        assert.equal(tie.venue, 'Saint-Denis');
        const key = home + '|' + away;
        finals.set(key, 1 + (finals.get(key) ?? 0));
      }
      const key = [date, home, away].join('|');
      if (pairings.has(key)) continue;
      for (const team of tie.teams) {
        assert.notEqual(fixtures.has(team), levels.has(team), team);
        for (const stamp of fixtures.get(team) ?? []) assert.ok(Math.abs(Date.parse(date) - stamp) >= rest, key);
      }
      pairings.add(key);
    }
  }
  if (moves === 3) triple++;
  if (moves === 2) both++;
  if (moves === 0) unchanged++;
}
assert.equal(ties, 245760);
assert.equal(pairings.size, 120);
assert.equal(finals.size, 64);
assert.deepEqual([...new Set(finals.values())], [256]);
if (year === 2003) assert.deepEqual([auxerreMove, toulouseMove, monacoMove, triple, both, unchanged], [8192, 8192, 4096, 1024, 5120, 3072]);
else if (year === 2004) assert.deepEqual([paris, nice, lyonQuarter, triple, both, unchanged], [8192, 8192, 8192, 2048, 6144, 2048]);
else if (year === 2005) assert.deepEqual([sochaux, early, both, unchanged], [8192, 8704, 5120, 4608]);
else if (year === 2006) assert.deepEqual([semi, lyonSemi, both, unchanged], [4096, 4096, 1024, 9216]);
else if (year === 2007) assert.deepEqual([semi, unchanged], [4096, 12288]);
else if (year === 2008) assert.deepEqual([lyonQuarter, semi, lyonSemi, triple, both, unchanged], [8192, 8192, 4096, 2048, 4096, 4096]);
else if (year === 2009) assert.deepEqual([semi, late, both, unchanged], [8 * 1024, 44 * 256, 6912, 3840]);
else if (year === 2010) assert.deepEqual([late, unchanged], [29 * 256, 35 * 256]);
else if (year === 2011) assert.deepEqual([montpellier, marseille, semi, late], [4096, 4096, 6144, 12288]);
else if (year === 2012) assert.deepEqual([lille, sochaux, semi, triple, both, unchanged], [8192, 8192, 4096, 2048, 4096, 4096]);
else if (year === 2013) assert.deepEqual([nice, early, late, both, unchanged], [8192, 5376, 2048, 4608, 5376]);
else assert.deepEqual([metz, monaco, both, unchanged], year === 2014 ? [8192, 4096, 2048, 6144] : [0, 8192, 0, 8192]);
console.log({ year, ties, ...(year === 2003 && { auxerreMove, toulouseMove, monacoMove, triple }), ...(year === 2004 && { paris, niceMoves: nice, lyonQuarter, triple }), ...(year === 2005 && { sochaux }), ...(year === 2006 && { semi, lyonSemi }), ...(year === 2008 && { lyonQuarter, semi, lyonSemi, triple }), ...((year === 2007 || year === 2009) && { semi }), ...(year === 2011 && { montpellier, marseille, semi, triple }), ...(year === 2012 && { lille, sochaux, semi, triple }), nice, early, late, metz, monaco, both, unchanged, finals: finals.size, uniquePairings: pairings.size });
