// Both intake ages, every Ligue 1 team from 2005/06 through 2025/26.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { build } from 'esbuild';
import { reviewGermanHistory as review } from './soccerCareerGermanSeason.mjs';

const routes = process.argv.includes('--access')
  ? JSON.parse(readFileSync(process.argv[process.argv.indexOf('--access') + 1], 'utf8')) : null;
const access = { in: 0, out: 0, draw: 0, qualify: 0, won: 0, lost: 0, calls: 0 };
const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: "export { frenchOrder } from './src/data/ligue1Seasons';" },
  platform: 'node', format: 'esm', bundle: true, write: false });
const { frenchOrder } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
let signed = 0, reads = 0, outside = 0, starts = 0;
const reload = s => {
  const c = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(s, 1));
  assert.ok(game.isSoccerCareerSave(c));
  reads++;
  return c;
};
const checkDebuts = process.argv.includes('--debuts');
const cup2003 = process.argv.includes('--cup-2003');
const cup2004 = cup2003 || process.argv.includes('--cup-2004');
const cup2005 = cup2004 || process.argv.includes('--cup-2005');
const cup2006 = cup2005 || process.argv.includes('--cup-2006');
const cup2007 = cup2006 || process.argv.includes('--cup-2007');
const cup2008 = cup2007 || process.argv.includes('--cup-2008');
const cup2009 = cup2008 || process.argv.includes('--cup-2009');
const om2009 = cup2009 || process.argv.includes('--2009');
const cup2010 = om2009 || process.argv.includes('--cup-2010');
const lille2010 = cup2010 || process.argv.includes('--2010');
const lyon = lille2010 || process.argv.includes('--cup-2011');
const montpellier = lyon || process.argv.includes('--2011');
const bordeaux = montpellier || process.argv.includes('--cup-2012');
const ajaccio = bordeaux || process.argv.includes('--2012');
const rennes = ajaccio || process.argv.includes('--cup-2013');
const bastia = rennes || process.argv.includes('--2013');
const auxerre = bastia || process.argv.includes('--cup-2014');
const evian = auxerre || process.argv.includes('--2014');
const marseille = evian || process.argv.includes('--cup-2015');
const nantes = marseille || process.argv.includes('--2015');
const lorient = nantes || process.argv.includes('--cup-2016');
const direct = lorient || process.argv.includes('--playoff-2016');
const monaco = direct || process.argv.includes('--2016');
const may = monaco || process.argv.includes('--cup-2017');
const early = may || process.argv.includes('--2017');
const dijon = early || process.argv.includes('--cup-2018');
const final2026 = dijon || process.argv.includes('--cup-2025');
const nice = final2026 || process.argv.includes('--nice');
const final2025 = nice || process.argv.includes('--cup-2024');
const reims = final2025 || process.argv.includes('--reims');
const lille = reims || process.argv.includes('--lille');
const smaller = lille || process.argv.includes('--smaller');
const april = smaller || process.argv.includes('--april');
const reduction = april || process.argv.includes('--reduction');
const returnLeg = reduction || process.argv.includes('--barrage-2021');
const winter = returnLeg || process.argv.includes('--winter');
const rulings = winter || process.argv.includes('--rulings');
const survival = rulings || process.argv.includes('--survival');
const spring = survival || process.argv.includes('--spring');
if (checkDebuts || spring || process.argv.includes('--summers')) {
  let backToBack = 0;
  // Keep the same contract path through the shortened season, relegation,
  // promotion and the 2026 roster handoff. No replacement of saved results.
  if (checkDebuts) assert.ok(routes);
  const selected = checkDebuts ? [
    ['Lille', 2005, 13], ['Monaco', 2005, 16], ['PSG', 2005, 16], ['Lyon', 2018, 13],
    ['Rennes', 2020, 16], ['Monaco', 2021, 13], ['Monaco', 2022, 16], ['Marseille', 2023, 13],
    ['Brest', 2024, 16], ['Lille', 2024, 13], ['Nice', 2025, 16], ['Paris FC', 2025, 13],
  ] : [['PSG', 2005, 13], ['Lyon', 2005, 16], ['Saint-Étienne', 2019, 16], ['Paris FC', 2025, 13]];
  if (cup2003 && !checkDebuts) selected.push(['PSG', 2003, 16]);
  if (cup2004 && !checkDebuts) selected.push(['PSG', 2004, 16]);
  let summers = 0, inLeague = 0, outsideLeague = 0;
  for (const [name, first, age] of selected) {
    const intake = first - 18 + age;
    seed(2311597295);
    const youth = game.initCareer('Jo Fields', 'France', 'ST', intake < 2010 ? '2000s' : intake < 2020 ? '2010s' : '2020s',
      stats, 81, intake, clubs, null, 88, null, null, name, age === 13 ? 13 : undefined, first === 2003 ? 'from2003' : first === 2004 ? 'from2004' : true);
    let state = reload({ ...youth,
      ...(cup2003 && first === 2003 && { frenchCalendar2003: 1, historicalCoupe2003: 1 }),
      ...(cup2004 && first <= 2004 && { frenchCalendar2004: 1, historicalCoupe2004: 1 }),
      ...(marseille && first <= 2015 && { historicalCoupe2015: 1, frenchDiscipline: 1 }),
      ...(auxerre && first <= 2014 && { historicalCoupe2014: 1 }),
      ...(lyon && first <= 2011 && { historicalCoupe2011: 1 }),
      ...(bordeaux && first <= 2012 && { historicalCoupe2012: 1 }),
      ...(rennes && first <= 2013 && { historicalCoupe2013: 1 }),
      ...(cup2005 && first <= 2005 && { historicalCoupe2005: 1, frenchCalendar2005: 1 }),
      ...(cup2006 && first <= 2006 && { historicalCoupe2006: 1, frenchCalendar2006: 1 }),
      ...(cup2007 && first <= 2007 && { historicalCoupe2007: 1, frenchCalendar2007: 1 }),
      ...(cup2008 && first <= 2008 && { historicalCoupe2008: 1, frenchCalendar2008: 1 }),
      ...(cup2009 && first <= 2009 && { historicalCoupe2009: 1 }),
      ...(om2009 && first <= 2009 && { frenchCalendar2009: 1 }),
      ...(cup2010 && first <= 2010 && { historicalCoupe2010: 1 }),
      ...(lille2010 && first <= 2010 && { frenchCalendar2010: 1 }),
      ...(montpellier && first <= 2011 && { frenchCalendar2011: 1 }),
      ...(ajaccio && first <= 2012 && { frenchCalendar2012: 1 }),
      ...(bastia && first <= 2013 && { frenchCalendar2013: 1 }),
      ...(evian && first <= 2014 && { frenchCalendar2014: 1 }),
      ...(nantes && first <= 2015 && { frenchCalendar2015: 1 }),
      ...(monaco && first <= 2016 && { frenchCalendar2016: 1 }),
      ...(lorient && first <= 2016 && { historicalCoupe2016: 1 }),
      ...(direct && first <= 2016 && { frenchSurvival2016: 1 }),
      ...(may && first <= 2017 && { historicalCoupe2017: 1 }),
      ...(early && first <= 2017 && { frenchCalendar2017: 1 }),
      ...(dijon && first <= 2018 && { frenchCalendar2018: 1, historicalCoupe2018: 1, frenchSurvival2018: 1 }),
      ...(final2026 && first <= 2025 && { historicalCoupe2025: 1 }),
      ...(nice && first <= 2025 && { frenchCalendar2025: 1, frenchSurvival2025: 1 }),
      ...(final2025 && first <= 2024 && { historicalCoupe2024: 1 }),
      ...(reims && first <= 2024 && { frenchCalendar2024: 1, frenchSurvival2024: 1 }),
      ...(lille && first <= 2023 && { historicalCoupe2023: 1 }),
      ...(smaller && first <= 2023 && { frenchCalendar2023: 1, frenchSurvival2023: 1 }),
      ...(april && first <= 2022 && { historicalCoupe2022: 1 }),
      ...(reduction && first <= 2022 && { frenchCalendar2022: 1 }),
      ...(returnLeg && first <= 2021 && { frenchSurvival2021: 1 }),
      ...(winter && first <= 2021 && { historicalCoupe2021: 1 }),
      ...(rulings && first <= 2021 && { frenchCalendar2021: 1 }),
      ...(survival && first <= 2020 && { frenchSurvival2020: 1 }),
      ...(spring && first <= 2020 && { frenchCalendar2020: 1, historicalCoupe2020: 1 }),
      ...((checkDebuts || spring) && { frenchOpeningEntry: 1, europeanAccess: 2 }), historicalLeagueFields: 1, historicalLigue1: 1, ...(first <= 2019 && { historicalCoupe2019: 1 }) });
    seed(12309);
    for (let a = age; a < 17; a++) state = reload(game.advanceYouthYear(state, clubs, true));
    seed(12310);
    state = reload(game.acceptOffer(state, state.pendingOffers.find(o => o.isHomegrown)));
    for (let year = first; year <= (checkDebuts ? first + 1 : 2026); year++) {
      let playedQualifier;
      if (checkDebuts && year === first) {
        const entry = game.clubCupEntry(state, year, game.currentCupClub(state));
        assert.equal(entry.status, routes[year][name] ?? 'out');
        if (entry.path) {
          for (let index = 0; index < 4; index++) {
            const next = game.playCareerQualifier(state, index, 'attack');
            if (state === next) break;
            state = reload(next);
          }
          playedQualifier = game.clubCupEntry(state, year, game.currentCupClub(state));
          assert.notEqual(playedQualifier.status, 'draw');
        }
      }
      const tag = [name, year].join(' ');
      const expected = year === 2026 ? (name === 'Saint-Étienne' ? 'Ligue 2' : 'Ligue 1')
        : frenchOrder[year].includes(name) ? 'Ligue 1' : null;
      assert.equal(game.careerPlayedDivision(state, clubs), expected, tag);
      const before = structuredClone(state.seasons);
      seed(11422);
      state = reload(game.advanceProSeason(state, clubs, true, false, false, true));
      if (state.phase === 'retirement_suggestion') state = reload(game.declineRetirementSuggestion(state, clubs));
      const opening = game.readPendingPlayedLeague(state);
      if (expected) {
        assert.ok(opening, tag + ' ' + state.phase);
        assert.equal(opening.league, expected, tag);
        assert.equal(opening.club, name);
        assert.equal(state.currentLeague, expected, tag + ' club profile');
        if (year === 2026 && name === 'Saint-Étienne') assert.ok(!opening.table.some(t => t.club === 'Saint-Etienne'));
        assert.equal(opening.table.filter(t => t.club === name).length, 1);
        assert.equal(opening.table.length, year >= 2023 ? 18 : 20);
        if (reduction && year === 2022) {
          if (april) assert.ok(opening.nextOwn.date && opening.coppa && !opening.hasFrenchPlayoff);
          else assert.ok(opening.nextOwn.date && !opening.coppa && !opening.hasFrenchPlayoff);
          assert.deepEqual([opening.totalRounds, opening.relegationPlaces, opening.table.length], [38, 4, 20]);
        }
        if (nice && year === 2025) {
          assert.deepEqual([opening.totalRounds, opening.relegationPlaces, opening.table.length], [34, 2, 18]);
          assert.ok(opening.nextOwn.date && opening.hasFrenchPlayoff && !opening.frenchPlayoff && !opening.frenchPlayIns);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.date),
            ['2026-04-22', '2026-05-13', '2026-05-13']);
        }
        if (reims && year === 2024) {
          assert.deepEqual([opening.totalRounds, opening.relegationPlaces, opening.table.length], [34, 2, 18]);
          assert.ok(opening.nextOwn.date && opening.hasFrenchPlayoff && !opening.frenchPlayoff && !opening.frenchPlayIns);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.date),
            ['2024-12-18', '2025-04-22']);
        }
        if (reduction && year === 2023) {
          assert.deepEqual([opening.totalRounds, opening.relegationPlaces, opening.table.length], [34, 2, 18]);
          if (smaller) {
            assert.ok(opening.nextOwn.date && opening.hasFrenchPlayoff);
            assert.equal(opening.rounds.flatMap(r => r.matches).length, 306);
            assert.equal(!!opening.coppa, lille);
            assert.ok(!opening.frenchPlayoff && !opening.frenchPlayIns);
          } else {
            assert.equal(opening.nextOwn.date, undefined);
            assert.ok(!opening.coppa && !opening.hasFrenchPlayoff);
          }
        }
        if (cup2003 && year === 2003) {
          assert.equal(opening.nextOwn.date, '2003-08-02');
          assert.ok(!opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [16, 16, 16, 16, 18, 26, 32, 32]);
          assert.ok(opening.table.every(t => !t.discipline && !t.points && !t.pointDeductionDate));
        }
        if (cup2004 && year === 2004) {
          assert.equal(opening.nextOwn.date, '2004-08-07');
          assert.ok(!opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [23, 24, 27, 27, 32]);
          assert.ok(opening.table.every(t => !t.discipline && !t.points && !t.pointDeductionDate));
        }
        if (cup2005 && year === 2005) {
          assert.ok(opening.nextOwn.date.startsWith('2005-07-') && !opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [10, 22, 24, 24, 24, 25, 24, 29, 36, 36]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (cup2006 && year === 2006) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound), [16, 30, 30]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (cup2007 && year === 2007) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [3, 3, 6, 6, 19, 31, 31]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (cup2008 && year === 2008) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff && opening.coppa);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [16, 20, 20, 20, 33]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (om2009 && year === 2009) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, cup2009);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [10, 14, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 15, 18, 25, 14, 26, 30, 35, 35, 30, 34]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (lille2010 && year === 2010) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, cup2010);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound),
            [2, 11, 15, 11, 13, 18, 18, 32, 32, 36, 36]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (montpellier && year === 2011) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, lyon);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound), [22, 22, 22, 23, 30, 32, 32, 34]);
          assert.ok(opening.table.every(t => t.discipline?.points === 0 && !t.points && !t.pointDeductionDate));
        }
        if (ajaccio && year === 2012) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, bordeaux);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound), [10, 10, 33, 33]);
          assert.ok(opening.table.every(team => team.discipline?.points === 0));
          assert.deepEqual(opening.table.filter(t => t.points || t.pointDeductionDate).map(t => [t.club, t.points]), [['AC Ajaccio', -2]]);
        }
        if (bastia && year === 2013) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, rennes);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound), [17, 21, 22, 24, 34, 34, 36, 36]);
          assert.ok(opening.table.every(team => team.discipline?.points === 0));
        }
        if (evian && year === 2014) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, auxerre);
          assert.equal(opening.relegationPlaces, 3);
          assert.deepEqual(opening.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound), [14, 26, 25, 32, 32]);
          assert.ok(opening.table.every(team => team.discipline?.points === 0));
        }
        if (nantes && year === 2015) {
          assert.ok(opening.nextOwn.date && !opening.hasFrenchPlayoff);
          assert.equal(!!opening.coppa, marseille);
          assert.equal(opening.relegationPlaces, 3);
          const games = opening.rounds.flatMap(r => r.matches);
          assert.deepEqual(games.filter(m => m.rescheduled).map(m => m.sourceRound), [7, 9, 27, 28, 35, 35]);
        }
        if (monaco && year === 2016) {
          assert.equal(!!opening.coppa, lorient);
          assert.ok(opening.nextOwn.date && !opening.frenchPlayoff && !opening.frenchPlayIns);
          assert.equal(!!opening.hasFrenchPlayoff, direct);
          const games = opening.rounds.flatMap(r => r.matches);
          assert.deepEqual(games.filter(m => m.rescheduled).map(m => m.sourceRound), [17, 21, 24, 16, 31, 31]);
        }
        if (early && year === 2017) {
          const games = opening.rounds.flatMap(r => r.matches);
          assert.equal(games.length, 380);
          assert.deepEqual(games.filter(m => m.rescheduled).map(m => m.sourceRound), [8, 24, 31, 31, 33]);
          assert.ok(opening.nextOwn.date && !opening.frenchPlayoff);
          assert.equal(!!opening.coppa, may);
        }
        if (dijon && year === 2018) {
          const fixtures = opening.rounds.flatMap(r => r.matches);
          assert.deepEqual([opening.totalRounds, opening.relegationPlaces, opening.table.length], [38, 2, 20]);
          assert.ok(opening.nextOwn.date && opening.hasFrenchPlayoff && !opening.frenchPlayoff && !opening.frenchPlayIns);
          assert.equal(fixtures.length, 380);
          assert.equal(fixtures.filter(m => m.rescheduled).length, 17);
        }
        if ((cup2003 && year === 2003) || (cup2004 && year === 2004) || (cup2005 && year === 2005) || (cup2006 && year === 2006) || (cup2007 && year === 2007) || (cup2008 && year === 2008) || (cup2009 && year === 2009) || (cup2010 && year === 2010) || (lyon && year === 2011) || (bordeaux && year === 2012) || (rennes && year === 2013) || (auxerre && year === 2014) || (marseille && year === 2015) || (lorient && year === 2016) || (may && year === 2017) || (dijon && year === 2018) || (winter && year === 2021) || (april && year === 2022) || (lille && year === 2023) || (final2025 && year === 2024) || (final2026 && year === 2025)) {
          assert.equal(opening.coppa[0].length, 8);
          assert.ok(opening.coppa.flat().every(tie => !tie.result && tie.games.every(g => !g.score)));
        } else assert.equal(!!opening.coppa, year === 2019 || (spring && year === 2020));
        if (year === 2021) {
          assert.equal(!!opening.nextOwn?.date, rulings);
          if (returnLeg) assert.ok(opening.hasFrenchPlayoff);
          else assert.ok(!opening.hasFrenchPlayoff);
          assert.ok(opening.table.every(row => !row.pointDeductionDate));
        }
        if (spring && year === 2020) {
          assert.equal(opening.totalRounds, 38);
          assert.equal(!!opening.hasFrenchPlayoff, survival);
          assert.equal(opening.frenchPlayoff, undefined);
          assert.equal(opening.rounds.flatMap(r => r.matches).length, 380);
          assert.equal(opening.coppa[0].length, 8);
          assert.ok(opening.coppa.flat().every(tie => !tie.result && tie.games.every(g => !g.score)));
        }
        inLeague++;
      } else {
        assert.equal(opening, null, tag);
        assert.notEqual(state.currentLeague, 'Ligue 1');
        outsideLeague++;
      }
      for (let turn = 0; state.phase === 'played_league' && turn < 100; turn++) {
        const view = game.readPendingPlayedLeague(state);
        const action = view.survivalOffer?.cupDate ? { kind: 'sim-barrage', fixture: view.survivalOffer.fixture }
          : view.coppaMatch?.due ? { kind: 'coppa', action: { fixture: view.coppaMatch.day.fixture,
          kind: view.coppaMatch.review ? 'continue' : 'sim' } } : view.state === 'finished' ? { kind: 'finish' }
          : view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
            : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
              : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id } : { kind: 'next-decision' };
        if (action.kind === 'finish') seed(44);
        state = reload(game.advanceCareerPlayedLeague(state, clubs, action));
      }
      for (let i = 0; i < 60 && state.phase !== 'playing'; i++) state = reload(review(game, state));
      assert.equal(state.phase, 'playing', tag);
      assert.equal(state.currentClub, name);
      assert.equal(state.seasons.at(-1).year, year);
      assert.equal(game.nextSeasonYear(state), year + 1);
      assert.deepEqual(state.seasons.slice(0, -1), before);
      if (checkDebuts && year === first) {
        const saved = state.seasons.at(-1).clubCupRun;
        const expectedStatus = playedQualifier?.status ?? routes[year][name] ?? 'out';
        if (expectedStatus !== 'draw') assert.equal(!!saved?.qualified, expectedStatus === 'in', tag);
        if (playedQualifier) assert.deepEqual(saved.qualifying, playedQualifier.path);
        assert.notEqual(game.clubCupEntry(state, year + 1, game.currentCupClub(state)).reason, 'opening');
        console.log('Debut', tag, expectedStatus, saved?.result ?? 'out');
      }
      if (opening) assert.equal(game.readCareerPlayedLeague(state.seasons.at(-1)).club, name);
      for (const row of state.seasons.filter(s => s.playedLeague?.league === 'Ligue 1' &&
        ((cup2005 && s.year === 2005) || (cup2006 && s.year === 2006) || (cup2007 && s.year === 2007) || (cup2008 && s.year === 2008) || (om2009 && s.year === 2009) || (lille2010 && s.year === 2010) || (montpellier && s.year === 2011) || (ajaccio && s.year === 2012) || (bastia && s.year === 2013) || (evian && s.year === 2014)))) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 38);
        assert.ok(archive.table.every(t => t.discipline?.points > 0));
        if (row.year === 2012) {
          const corsica = archive.table.find(t => t.club === 'AC Ajaccio');
          assert.equal(corsica.points, 3 * corsica.wins + corsica.draws - 2);
          assert.equal(corsica.openingDeduction, 2);
        }
        assert.equal(archive.frenchPlayoff, undefined);
      }
      if (monaco) for (const row of state.seasons.filter(s => s.year === 2016 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 38);
        if (direct) {
          assert.deepEqual(archive.frenchPlayIns, []);
          assert.equal(archive.frenchPlayoff.first, 'Troyes');
          assert.equal(archive.frenchPlayoff.second, archive.table[17].club);
        } else assert.equal(archive.frenchPlayoff, undefined);
      }
      if (early) for (const row of state.seasons.filter(s => s.year === 2017 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 38);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.rounds.at(-1).matches.at(-1).date, '2018-05-19');
        assert.equal(archive.rounds.flatMap(r => r.matches).filter(m => m.rescheduled).length, 5);
      }
      if (nice) for (const row of state.seasons.filter(s => s.year === 2025 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 34);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.table.length, 18);
        assert.ok(archive.table.every(t => !t.pointDeductionDate));
        assert.equal(archive.frenchPlayoff.second, archive.table[15].club);
        assert.equal(archive.frenchPlayoff.first, archive.frenchPlayIns[1].winner);
        assert.equal(archive.rounds.at(-1).matches.at(-1).date, '2026-05-17');
      }
      if (reims) for (const row of state.seasons.filter(s => s.year === 2024 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 34);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.table.length, 18);
        assert.ok(archive.table.every(t => !t.pointDeductionDate));
        assert.equal(archive.frenchPlayoff.second, archive.table[15].club);
        assert.equal(archive.frenchPlayoff.first, archive.frenchPlayIns[1].winner);
        assert.equal(archive.rounds.at(-1).matches.at(-1).date, '2025-05-17');
      }
      if (smaller) for (const row of state.seasons.filter(s => s.year === 2023 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 34);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.table.length, 18);
        assert.deepEqual(archive.table.filter(r => r.pointDeductionDate).map(r => r.club), ['Montpellier']);
        assert.equal(archive.frenchPlayoff.second, archive.table[15].club);
        assert.equal(archive.frenchPlayoff.first, archive.frenchPlayIns[1].winner);
        assert.equal(archive.rounds.at(-1).matches.at(-1).date, '2024-05-19');
      }
      if (reduction) for (const row of state.seasons.filter(s => s.year === 2022 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.roundsPlayed, 38);
        assert.equal(archive.relegationPlaces, 4);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.frenchPlayoff, undefined);
        assert.equal(archive.rounds.at(-1).matches.at(-1).date, '2023-06-03');
      }
      for (const row of state.seasons.filter(s => s.year === 2021 && s.playedLeague?.league === 'Ligue 1')) {
        const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
        assert.equal(archive.table.filter(t => t.pointDeductionDate).length, rulings ? 2 : 0);
        assert.equal(archive.ownPlace, row.leagueFinish);
        assert.equal(archive.roundsPlayed, 38);
        if (returnLeg) {
          assert.equal(archive.frenchPlayoff.first, archive.frenchPlayIns[1].winner);
          assert.equal(archive.frenchPlayoff.second, archive.table[17].club);
          assert.deepEqual(archive.frenchPlayIns.map(g => g.date), ['17 May', '20 May']);
        } else assert.equal(archive.frenchPlayoff, undefined);
      }
      for (const row of state.seasons.filter(s => s.cupRun?.coppa)) {
        if (spring && row.year === 2020) {
          assert.equal(row.playedLeague.frenchCalendar, 'ligue-1-v1');
          const archive = game.playedLeagueView(game.readCareerPlayedLeague(row));
          assert.equal(!!archive.frenchPlayoff, survival);
          if (survival) {
            assert.equal(archive.frenchPlayoff.first, archive.frenchPlayIns[1].winner);
            assert.equal(archive.frenchPlayoff.second, archive.table[17].club);
            assert.equal(archive.roundsPlayed, 38);
          }
          assert.equal(row.cupRun.coppa.field[3][0].legs[0].date, '2021-05-19');
        } else if (winter && row.year === 2021) {
          const final = row.cupRun.coppa.field[3][0].legs[0];
          assert.equal(final.date, final.movedFrom ? '2022-05-04' : '2022-05-07');
          assert.equal(row.cupRun.coppa.field[3][0].venue, 'Saint-Denis');
        } else if (april && row.year === 2022) {
          const tie = row.cupRun.coppa.field[3][0];
          assert.equal(tie.venue, 'Saint-Denis');
          assert.equal(tie.legs[0].date, tie.legs[0].movedFrom ? '2023-04-26' : '2023-04-29');
          assert.equal(row.playedLeague.frenchCalendar, 'ligue-1-v1');
        } else if (final2026 && row.year === 2025) {
          const tie = row.cupRun.coppa.field[3][0];
          assert.equal(tie.venue, 'Saint-Denis');
          assert.equal(tie.legs[0].date, '2026-05-22');
          assert.equal(row.playedLeague.rounds.length, 34);
          assert.equal(row.playedLeague.frenchPlayoff, 'ligue-1-2025-v1');
        } else if (final2025 && row.year === 2024) {
          const tie = row.cupRun.coppa.field[3][0];
          assert.equal(tie.venue, 'Saint-Denis');
          assert.equal(tie.legs[0].date, '2025-05-24');
          assert.equal(row.playedLeague.rounds.length, 34);
          assert.equal(row.playedLeague.frenchPlayoff, 'ligue-1-2024-v1');
        } else if (lille && row.year === 2023) {
          const tie = row.cupRun.coppa.field[3][0];
          assert.equal(tie.venue, 'Stade Pierre-Mauroy');
          assert.equal(tie.legs[0].date, '2024-05-25');
          assert.equal(row.playedLeague.rounds.length, 34);
          assert.equal(row.playedLeague.frenchPlayoff, 'ligue-1-2023-v1');
        } else if (cup2003 && row.year === 2003) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2004-05-29');
          assert.equal(row.playedLeague.rounds.length, 38);
          assert.ok(game.playedLeagueView(game.readCareerPlayedLeague(row)).table.every(t => !t.discipline));
        } else if (cup2004 && row.year === 2004) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2005-06-04');
          assert.equal(row.playedLeague.rounds.length, 38);
          assert.ok(game.playedLeagueView(game.readCareerPlayedLeague(row)).table.every(t => !t.discipline));
        } else if (cup2005 && row.year === 2005) {
          const final = row.cupRun.coppa.field[3][0];
          const moved = final.teams.some(c => ['Lille', 'Nantes', 'Sochaux', 'Lyon', 'Bordeaux'].includes(c));
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, moved ? '2006-04-26' : '2006-04-29');
          assert.equal(final.legs[0].movedFrom, moved ? '2006-04-29' : undefined);
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (cup2006 && row.year === 2006) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2007-05-12');
          assert.ok(!final.legs[0].movedFrom);
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (cup2007 && row.year === 2007) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2008-05-24');
          assert.ok(!final.legs[0].movedFrom);
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (cup2008 && row.year === 2008) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2009-05-09');
          assert.ok(!final.legs[0].movedFrom);
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (cup2009 && row.year === 2009) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, final.legs[0].movedFrom ? '2010-05-18' : '2010-05-01');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (cup2010 && row.year === 2010) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, final.legs[0].movedFrom ? '2011-05-25' : '2011-05-14');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (lyon && row.year === 2011) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, final.legs[0].movedFrom ? '2012-05-26' : '2012-04-28');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (bordeaux && row.year === 2012) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2013-05-31');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (rennes && row.year === 2013) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, final.teams[0] === 'Lille' ? '2014-05-14'
            : ['Nice', 'Montpellier', 'Lyon'].includes(final.teams[1]) ? '2014-04-30' : '2014-05-03');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (auxerre && row.year === 2014) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2015-05-30');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (marseille && row.year === 2015) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2016-05-21');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (lorient && row.year === 2016) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2017-05-27');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (may && row.year === 2017) {
          const final = row.cupRun.coppa.field[3][0];
          assert.equal(final.venue, 'Saint-Denis');
          assert.equal(final.legs[0].date, '2018-05-08');
          assert.equal(row.playedLeague.rounds.length, 38);
        } else if (dijon && row.year === 2018) {
          const tie = row.cupRun.coppa.field[3][0];
          assert.equal(tie.venue, 'Saint-Denis');
          assert.equal(tie.legs[0].date, tie.legs[0].movedFrom ? '2019-04-24' : '2019-04-27');
          assert.equal(row.playedLeague.rounds.length, 38);
          assert.equal(row.playedLeague.frenchPlayoff, 'ligue-1-2018-v1');
        } else assert.equal(row.year, 2019);
        assert.deepEqual(game.readCupRun(row), row.cupRun);
      }
      if (spring && year === 2020 && first <= 2019) {
        const pair = state.seasons.slice(-2);
        assert.deepEqual(pair.map(s => s.cupRun.coppa.field[3][0].legs[0].date), ['2020-07-24', '2021-05-19']);
        backToBack++;
      }
      summers++;
      console.log(tag, expected ?? 'outside', 'next year', game.nextSeasonYear(state), 'save length', game.serializeSoccerCareerSave(state, 1).length);
    }
  }
  if (checkDebuts) {
    assert.deepEqual([summers, inLeague, outsideLeague], [24, 24, 0]);
  } else {
    if (cup2003) {
      assert.deepEqual([summers, inLeague, outsideLeague, backToBack], [101, 98, 3, 5]);
    } else if (cup2004) {
      assert.deepEqual([summers, inLeague, outsideLeague, backToBack], [77, 74, 3, 4]);
    } else {
      if (spring) assert.equal(backToBack, 3);
      assert.equal(summers, 54);
      assert.equal(inLeague, 51);
      assert.equal(outsideLeague, 3);
    }
  }
  console.log(JSON.stringify({ summers, inLeague, outsideLeague, reads }));

} else {
  for (let year = 2005; year <= 2025; year++) {
    for (const age of [13, 16]) {
      const intake = year - 18 + age;
      const options = game.frenchAcademyClubs(intake, age);
      assert.deepEqual(options.map(c => c.name).sort(), [...frenchOrder[year]].sort());
      assert.equal(options.length, year < 2023 ? 20 : 18);
      for (const option of options) {
        const name = option.name;
        const tag = [name, age, year].join(' ');
        const era = String(intake - intake % 5) + 's';
        seed(2311597295);
        let state = game.initCareer('Jo Fields', 'France', 'ST', era, stats, 81, intake, clubs, null, 88, null, null, name,
          age === 13 ? 13 : undefined, true);
        state.historicalLeagueFields = 1;
        state.historicalLigue1 = 1;
        if (year <= 2019) state.historicalCoupe2019 = 1;
        state = reload(state);
        assert.equal(state.age, age, tag);
        assert.equal(state.currentClub, name + ' Youth', tag);
        assert.equal(state.currentClubCountry, option.country, tag);
        assert.equal(state.currentClubTier, option.tier, tag);
        if (frenchOrder[intake]) {
          const expected = frenchOrder[intake].includes(name);
          assert.equal(option.league === 'Ligue 1', expected, tag + ' at intake');
          if (!expected) outside++;
        }
        seed(12309);
        while (state.age < 17) {
          const priorAge = state.age;
          state = reload(game.advanceYouthYear(state, clubs));
          assert.equal(state.age, priorAge + 1);
          assert.equal(state.academyClubName, name, tag);
        }
        const offers = state.pendingOffers.filter(o => o.club.name === name);
        assert.equal(offers.length, 1, tag);
        assert.equal(offers[0].isHomegrown, true, tag);
        assert.equal(offers[0].club.league, 'Ligue 1', tag);
        assert.equal(game.leagueSeasonLine(offers[0].club, year), 'Ligue 1, ' + year + '-' + String(year + 1).slice(-2), tag);
        if (routes) {
          state.frenchOpeningEntry = 1;
          state.europeanAccess = 2;
          const expected = routes[year][name] ?? 'out';
          const entry = game.clubCupEntry(state, year, offers[0].club);
          assert.equal(entry.status, expected, tag + ' before accepting');
          assert.equal(entry.league, 'Ligue 1');
          assert.ok(['opening', 'qualifying'].includes(entry.reason));
          if (expected !== 'draw') assert.equal(game.clubCupEntry(state, year, { ...offers[0].club, tier: 1 }).status, expected, tag);
        }
        seed(12310);
        state = reload(game.acceptOffer(state, offers[0]));
        assert.equal(state.currentClub, name, tag);
        assert.equal(game.careerPlayedDivision(state, clubs), 'Ligue 1', tag);
        if (routes) {
          const expected = routes[year][name] ?? 'out';
          const entry = game.clubCupEntry(state, year, game.currentCupClub(state));
          assert.equal(entry.status, expected, tag + ' after signing');
          assert.equal(entry.cup.cup, 'ucl');
          access[expected]++;
          const path = expected === 'draw' && year >= 2021 && year <= 2023;
          assert.equal(!!entry.path, path, tag);
          if (path) {
            access.qualify++;
            for (const call of ['balance', 'attack', 'contain']) {
              let player = state;
              for (let i = 0; i < 4; i++) {
                const current = game.clubCupEntry(player, year, game.currentCupClub(player));
                if (current.status !== 'draw') break;
                const next = game.playCareerQualifier(player, i, call);
                assert.notEqual(next, player, tag);
                player = reload(next);
                assert.equal(game.playCareerQualifier(player, i, call), player);
                access.calls++;
              }
              const final = game.clubCupEntry(player, year, game.currentCupClub(player));
              assert.notEqual(final.status, 'draw', tag);
              const row = { ...player.seasons.at(-1), year, age: 18, type: 'playing', club: name,
                clubCountry: player.currentClubCountry, clubTier: player.currentClubTier };
              seed(12345);
              const outcome = game.simulateUCL(player, row);
              assert.equal(outcome.qualified, final.status === 'in', tag);
              assert.deepEqual(outcome.qualifying, player.qualifyingPath);
            }
          }
          const row = { ...state.seasons.at(-1), year, age: 18, type: 'playing', club: name,
            clubCountry: state.currentClubCountry, clubTier: state.currentClubTier };
          for (const n of [1, 12345, 987654321, 700, 1400, 1969]) {
            seed(n);
            const result = game.simulateUCL(state, row);
            if (expected === 'draw') access[result.qualified ? 'won' : 'lost']++;
            else assert.equal(result.qualified, expected === 'in', tag + ' simulation');
          }
        }
        signed++;
        seed(1388345438);
        state = reload(game.advanceProSeason(state, clubs, true, false, false, true));
        const view = game.readPendingPlayedLeague(state);
        assert.ok(view, tag);
        assert.equal(view.year, year);
        assert.equal(view.league, 'Ligue 1');
        assert.equal(view.club, name);
        assert.deepEqual(view.table.map(t => t.club).sort(), [...frenchOrder[year]].sort(), tag);
        assert.equal(view.totalRounds, year === 2019 ? ['PSG', 'Strasbourg'].includes(name) ? 27 : 28 : year < 2023 ? 38 : 34);
        assert.equal(!!view.coppa, year === 2019);
        starts++;
      }
      console.log(year, age, options.length, 'offers accepted, saved and reopened');
    }
  }
  if (routes) {
    assert.deepEqual([access.in, access.draw, access.out, access.qualify], [94, 36, 698, 6]);
    assert.ok(access.won && access.lost && access.calls);
    console.log(JSON.stringify(access));
  }
  assert.equal(signed, 828);
  assert.equal(starts, signed);
  console.log(JSON.stringify({ signed, reads, starts, outside }));
}
