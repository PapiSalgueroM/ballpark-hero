// Run against the built app on loopback. Each fixture comes from a real saved career.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import { game } from './soccerCareerSerieA.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';

const leMans = process.argv.includes('--france-2003');
const istres = process.argv.includes('--france-2004');
const calais = process.argv.includes('--france-2005');
const montceau = process.argv.includes('--france-2006');
const nantes = process.argv.includes('--france-2007');
const breton = process.argv.includes('--france-2008');
const paris = process.argv.includes('--france-2009');
const double = process.argv.includes('--france-2010');
const lyon = process.argv.includes('--france-2011');
const bordeaux = process.argv.includes('--france-2012');
const rennes = process.argv.includes('--france-2013');
const earlyFrance = leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes || process.argv.includes('--france-2014-2015');
const spring = process.argv.includes('--france-2020');
const winter = process.argv.includes('--france-2021');
const april = process.argv.includes('--france-2022');
const lille = process.argv.includes('--france-2023');
const directCup = lille || april || winter || spring;
const french = earlyFrance || directCup || process.argv.includes('--france');
const { frenchSeason, frenchStart } = await import('./soccerCareerCoupe.mjs');
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [name, year, width, leg, club, pick, n] of leMans ? [
    ['bayonne-paris', 2003, 320, 0, 'PSG', 'fast', 3],
    ['brive-paris', 2003, 328, 1, 'PSG', 'fast', 3],
    ['nantes-toulouse', 2003, 390, 1, 'Nantes', 'fast', 1],
    ['auxerre-paris-2004-injured', 2003, 1080, 1, 'Auxerre', 'fast', 2],
    ['auxerre-paris-2004', 2003, 1080, 1, 'Auxerre', 'fast', 3],
    ['chateauroux-monaco', 2003, 320, 1, 'Monaco', 'fast', 3],
    ['amiens-monaco-kicks', 2003, 328, 2, 'Monaco', 'fast', 3],
    ['paris-rennes-2004', 2003, 390, 2, 'PSG', 'fast', 3],
    ['nantes-monaco-2004', 2003, 320, 3, 'Nantes', 'fast', 1],
    ['paris-lyon-2004', 2003, 1080, 3, 'PSG', 'fast', 3],
    ['lyon-rennes-2004-kicks', 2003, 320, 3, 'Lyon', 'fast', 4],
  ] : istres ? [
    ['boulogne-nantes', 2004, 320, 0, 'Nantes', 'fast', 1],
    ['lens-auxerre', 2004, 328, 1, 'Auxerre', 'fast', 8],
    ['paris-nantes-qf', 2004, 390, 1, 'PSG', 'fast', 1],
    ['nice-albi', 2004, 1080, 1, 'Nice', 'fast', 3],
    ['lyon-rennes-qf', 2004, 320, 1, 'Lyon', 'fast', 2],
    ['rennes-lyon-qf-kicks', 2004, 328, 1, 'Rennes', 'fast', 4],
    ['monaco-quevilly', 2004, 390, 2, 'Monaco', 'fast', 2],
    ['paris-rennes-2005', 2004, 320, 3, 'PSG', 'fast', 1],
    ['monaco-paris-2005-kicks', 2004, 1080, 3, 'Monaco', 'fast', 2],
    ['auxerre-monaco-kicks', 2004, 320, 3, 'Auxerre', 'fast', 146],
  ] : calais ? [
    ['gerland-paris', 2005, 320, 0, 'PSG', 'fast', 6],
    ['mulhouse-rennes', 2005, 328, 0, 'Rennes', 'fast', 5],
    ['lens-nantes', 2005, 390, 1, 'Nantes', 'fast', 1],
    ['sochaux-injured', 2005, 1080, 0, 'Sochaux', 'fast', 18],
    ['sochaux-bastia', 2005, 320, 1, 'Sochaux', 'fast', 16],
    ['lyon-sochaux-kicks', 2005, 390, 1, 'Lyon', 'fast', 6],
    ['rennes-lyon-semi-kicks', 2005, 328, 2, 'Rennes', 'fast', 5],
    ['lyon-lille-final', 2005, 320, 3, 'Lyon', 'fast', 11],
    ['om-paris', 2005, 390, 3, 'Marseille', 'fast', 53],
    ['paris-om-kicks', 2005, 320, 3, 'PSG', 'fast', 227],
  ] : montceau ? [
    ['montceau-bordeaux-kicks', 2006, 320, 0, 'Bordeaux', 'fast', 3],
    ['montceau-lens', 2006, 328, 1, 'Lens', 'fast', 3],
    ['montceau-sochaux', 2006, 390, 2, 'Sochaux', 'fast', 131],
    ['bordeaux-monaco', 2006, 320, 2, 'Bordeaux', 'fast', 3],
    ['bordeaux-psg-kicks', 2006, 390, 2, 'Bordeaux', 'fast', 4],
    ['lyon-lille-kicks', 2006, 328, 2, 'Lyon', 'fast', 4],
    ['lyon-nantes-injured', 2006, 1080, 2, 'Lyon', 'fast', 2],
    ['sochaux-marseille', 2006, 390, 3, 'Sochaux', 'fast', 159],
    ['lens-injured', 2006, 328, 3, 'Lens', 'fast', 5],
    ['psg-lyon-kicks', 2006, 320, 3, 'PSG', 'fast', 7],
  ] : nantes ? [
    ['carquefou-om', 2007, 320, 0, 'Marseille', 'fast', 1],
    ['carquefou-injured', 2007, 390, 0, 'Marseille', 'fast', 2],
    ['carquefou-psg', 2007, 328, 1, 'PSG', 'fast', 3],
    ['om-psg', 2007, 1080, 1, 'Marseille', 'fast', 3],
    ['om-injured', 2007, 320, 1, 'Marseille', 'fast', 2],
    ['om-dijon', 2007, 390, 2, 'Marseille', 'fast', 2],
    ['om-dijon-kicks', 2007, 320, 2, 'Marseille', 'fast', 3],
    ['lyon-bordeaux', 2007, 328, 2, 'Lyon', 'fast', 2],
    ['lyon-psg', 2007, 390, 3, 'Lyon', 'fast', 23],
    ['lyon-rested', 2007, 328, 3, 'Lyon', 'fast', 2],
    ['lyon-amiens-kicks', 2007, 320, 3, 'Lyon', 'fast', 14],
  ] : breton ? [
    ['rodez-paris', 2008, 320, 0, 'PSG', 'fast', 2],
    ['le-mans-sedan', 2008, 328, 1, 'Le Mans', 'fast', 4],
    ['lyon-toulouse', 2008, 390, 1, 'Lyon', 'fast', 12],
    ['lorient-dijon', 2008, 1080, 2, 'Lorient', 'fast', 1],
    ['psg-grenoble', 2008, 320, 2, 'PSG', 'fast', 9],
    ['lyon-sedan', 2008, 328, 2, 'Lyon', 'fast', 12],
    ['breton-final', 2008, 390, 3, 'Rennes', 'fast', 362],
    ['rennes-lyon-kicks', 2008, 320, 3, 'Rennes', 'fast', 48],
  ] : paris ? [
    ['rouen-rennes', 2009, 320, 0, 'Rennes', 'fast', 6],
    ['lens-brest', 2009, 328, 0, 'Lens', 'fast', 1],
    ['auxerre-paris', 2009, 390, 1, 'PSG', 'fast', 11],
    ['caen-paris', 2009, 1080, 2, 'PSG', 'fast', 19],
    ['lens-bordeaux', 2009, 320, 2, 'Lens', 'fast', 1],
    ['paris-monaco', 2009, 328, 3, 'PSG', 'fast', 11],
    ['bordeaux-boulogne', 2009, 390, 3, 'Bordeaux', 'fast', 1],
    ['paris-bordeaux-kicks', 2009, 320, 3, 'PSG', 'fast', 19],
  ] : double ? [
    ['drancy-nice', 2010, 320, 0, 'Nice', 'fast', 2],
    ['paris-nancy', 2010, 328, 1, 'PSG', 'fast', 1],
    ['nice-lille', 2010, 390, 2, 'Nice', 'fast', 2],
    ['chambery-paris', 2010, 1080, 2, 'PSG', 'fast', 11422],
    ['paris-lille', 2010, 328, 3, 'PSG', 'fast', 11422],
    ['chambery-injured', 2010, 390, 2, 'PSG', 'fast', 2],
    ['final-injured', 2010, 320, 3, 'PSG', 'fast', 2],
    ['lille-nancy', 2010, 320, 3, 'Lille', 'fast', 1],
  ] : lyon ? [
    ['montpellier-paris', 2011, 320, 2, 'Montpellier', 'fast', 4],
    ['marseille-lille', 2011, 328, 2, 'Marseille', 'fast', 5],
    ['paris-ajaccio', 2011, 390, 2, 'PSG', 'fast', 10],
    ['lyon-quevilly', 2011, 1080, 3, 'Lyon', 'fast', 253],
    ['lyon-paris-kicks', 2011, 320, 1, 'Lyon', 'fast', 2],
    ['lyon-marseille-kicks', 2011, 328, 3, 'Lyon', 'fast', 5],
  ] : bordeaux ? [
    ['sochaux-nancy', 2012, 320, 1, 'Sochaux', 'fast', 1],
    ['lille-brest', 2012, 390, 1, 'Lille', 'fast', 6],
    ['lille-psg', 2012, 1080, 2, 'Lille', 'fast', 5],
    ['evian-bordeaux', 2012, 328, 3, 'Evian', 'fast', 38],
    ['evian-kicks', 2012, 320, 1, 'Evian', 'fast', 6],
    ['bordeaux-kicks', 2012, 328, 3, 'Bordeaux', 'fast', 24],
  ] : rennes ? [
    ['nice-lyon', 2013, 320, 1, 'Nice', 'fast', 2],
    ['rennes-guingamp', 2013, 328, 3, 'Rennes', 'fast', 158],
    ['nice-rennes', 2013, 390, 3, 'Nice', 'fast', 6],
    ['lille-lyon', 2013, 1080, 3, 'Lille', 'fast', 2],
    ['lille-kicks-2014', 2013, 320, 3, 'Montpellier', 'fast', 5],
    ['rennes-kicks', 2013, 328, 3, 'Rennes', 'fast', 62],
  ] : earlyFrance ? [
    ['metz-moved', 2014, 320, 1, 'Metz', 'fast', 6],
    ['monaco-moved', 2014, 390, 2, 'Monaco', 'fast', 8],
    ['auxerre-paris', 2014, 320, 3, 'PSG', 'fast', 2],
    ['guingamp-kicks', 2014, 328, 3, 'Guingamp', 'fast', 10],
    ['nantes-or-bordeaux', 2015, 390, 1, 'Monaco', 'fast', 2],
    ['marseille-paris', 2015, 320, 3, 'PSG', 'fast', 2],
  ] : lille ? [
    ['final-barrage', 2023, 320, 3, 'Montpellier', 'fast', 36],
    ['rouen', 2023, 328, 0, 'Monaco', 'fast', 11422],
    ['le-puy', 2023, 390, 1, 'Rennes', 'fast', 11422],
    ['march-paris', 2023, 320, 1, 'PSG', 'fast', 7],
    ['sochaux', 2023, 390, 2, 'Montpellier', 'fast', 36],
    ['lille-extra', 2023, 390, 3, 'PSG', 'fast', 2],
    ['lille-kicks', 2023, 328, 3, 'Nice', 'fast', 2],
    ['lyon-paris', 2023, 1080, 3, 'PSG', 'fast', 7],
  ] : april ? [
    ['lorient-kicks', 2022, 328, 0, 'Lens', 'fast', 1],
    ['vierzon', 2022, 320, 1, 'Lyon', 'fast', 1],
    ['rodez', 2022, 390, 1, 'Toulouse', 'fast', 11422],
    ['april-semi', 2022, 320, 2, 'Nantes', 'fast', 8],
    ['april-extra', 2022, 390, 3, 'Lyon', 'fast', 1],
    ['april-kicks', 2022, 328, 3, 'PSG', 'fast', 2],
    ['april-final', 2022, 1080, 3, 'Nantes', 'fast', 8],
  ] : winter ? [
    ['velodrome', 2021, 328, 0, 'Marseille', 'fast', 11422],
    ['quarter-kicks', 2021, 320, 1, 'Nice', 'fast', 32],
    ['versailles', 2021, 390, 2, 'Nice', 'fast', 7],
    ['brest-final', 2021, 328, 3, 'Brest', 'fast', 1],
    ['paris-final', 2021, 320, 3, 'PSG', 'fast', 1],
    ['nice-final', 2021, 328, 3, 'Nice', 'fast', 100],
    ['nantes-final', 2021, 1080, 3, 'Nantes', 'fast', 75],
  ] : spring ? [
    ['lille', 2020, 320, 0, 'PSG', 'fast', 1],
    ['angers', 2020, 328, 1, 'PSG', 'fast', 4],
    ['chateaubriant', 2020, 320, 0, 'Montpellier', 'fast', 7],
    ['may-semi', 2020, 390, 2, 'Monaco', 'fast', 1],
    ['may-aet', 2020, 320, 3, 'PSG', 'fast', 6],
    ['may-pens', 2020, 328, 3, 'Angers', 'fast', 13],
    ['may-title', 2020, 1080, 3, 'PSG', 'fast', 4],
  ] : french ? [
    ['pau', 2019, 320, 0, 'PSG', 'fast'],
    ['limonest', 2019, 328, 1, 'PSG', 'fast'],
    ['march', 2019, 390, 2, 'PSG', 'fast', 6],
    ['july', 2019, 320, 3, 'PSG', 'fast', 6],
    ['les-verts', 2019, 328, 3, 'Saint-Étienne', 'fast', 1],
    ['alsace', 2019, 390, 3, 'Strasbourg', 'fast', 6],
    ['rhone', 2019, 1080, 3, 'Lyon', 'fast', 13],
  ] : process.argv.includes('--modern') ? [
    ['restart', 2019, 328, 3, 'Inter Milan', 'fast', 11],
    ['naples', 2019, 390, 3, 'Napoli', 'fast', 4],
    ['june', 2019, 320, 4, 'Juventus', 'fast', 8],
    ['reggio', 2020, 328, 4, 'Atalanta', 'fast'],
    ['away', 2021, 320, 3, 'AC Milan', 'fast', 39],
    ['aggregate', 2022, 390, 3, 'Inter Milan', 'fast', 2],
    ['lazio', 2024, 328, 3, 'Lazio', 'fast', 1],
    ['udinese', 2024, 320, 3, 'Udinese', 'fast', 10],
    ['monza', 2024, 328, 0, 'Monza', 'fast'],
    ['atalanta', 2025, 320, 1, 'Atalanta', 'fast'],
    ['latest', 2025, 320, 4, 'Roma', 'fast'],
  ] : process.argv.includes('--extended') ? [
    ['livorno', 2009, 320, 0, 'Inter Milan', 'fast'],
    ['genoa', 2009, 328, 0, 'Genoa', 'fast'],
    ['catania', 2009, 390, 0, 'Catania', 'commit'],
    ['florence', 2009, 320, 4, 'Fiorentina', 'fast'],
    ['lastday', 2011, 328, 4, 'AC Milan', 'fast'],
    ['moved-semi', 2014, 328, 3, 'Udinese', 'fast'],
    ['moved-quarter', 2015, 320, 1, 'Torino', 'fast'],
    ['spring', 2018, 320, 4, 'Inter Milan', 'fast'],
  ] : process.argv.includes('--2008') ? [
    ['empoli', 2008, 320, 0, 'Sampdoria', 'commit'],
    ['december', 2008, 328, 0, 'Roma', 'fast'],
    ['return', 2008, 390, 0, 'Bologna', 'fast'],
    ['udine', 2008, 320, 1, 'Sampdoria', 'fast'],
    ['semi', 2008, 328, 3, 'Sampdoria', 'fast'],
    ['olimpico', 2008, 320, 4, 'Sampdoria', 'fast'],
  ] : [
    ['parma', 2005, 320, 0, 'Inter Milan', 'commit'],
    ['injury', 2006, 390, 0, 'Parma', 'sim'],
    ['bench', 2007, 328, 0, 'Inter Milan', 'fast'],
    ['kicks', 2005, 320, 1, 'Inter Milan', 'fast', 95],
    ['rome', 2007, 328, 6, 'Inter Milan', 'fast'],
  ]) {
    const { rounds, sheets, steps, row } = earlyFrance ? liveSeason(year, club, pick, n, undefined, {
      ...frenchStart(club, year), ['historicalCoupe' + year]: 1,
    }) : directCup ? liveSeason(year, club, pick, n, undefined,
      lille ? { ...frenchStart(club, year), historicalCoupe2023: 1, frenchSurvival2023: 1 } : frenchStart(club, year))
      : french ? frenchSeason(club, pick, n) : liveSeason(year, club, pick, n);
    const { state, day } = rounds[leg];
    const modern = year >= 2019;
    const direct = directCup ? leg < 3 : (!french && year === 2019 && leg >= 2) || (year >= 2024 && leg <= 1);
    const frenchFinal = french && leg === 3;
    const beforeLeagueEnd = calais || montceau || breton || double || name === 'paris-monaco';
    const frenchMatches = earlyFrance ? 38 : lille ? 34 : club === 'PSG' || club === 'Strasbourg' ? 27 : 28;
    const finalCity = lille ? 'Stade Pierre-Mauroy' : french ? 'Saint-Denis' : year === 2020 ? 'Reggio Emilia' : 'Rome';
    const tag = [name, engine.name(), width].join('-');
    const { context, page, resume, tap, show, errors, read, key } = await phone(browser, game, state, width, tag);
    const photo = async part => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + part + '.png' });
    const view = async () => game.readPendingPlayedLeague(await read()).coppaMatch;
    const saved = predicate => page.waitForFunction(predicate, key);
    const offer = page.locator('[data-coppa-match="offer"]');
    const result = page.locator('[data-coppa-match="result"]');
    const live = page.locator('[data-live-minute]');
    const button = text => live.getByRole('button', { name: text, exact: true });
    const first = async () => {
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
    };
    try {
      await resume();
      await show(offer);
      const text = await offer.innerText();
      assert.ok(text.includes(day.date) && text.includes(day.opponent));
      if (lille) {
        assert.ok(text.includes('Coupe de France'));
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome|Saint-Denis/);
        assert.ok(day.single);
        assert.equal(day.afterLeague, [20, name === 'le-puy' ? 23 : 25, 27, 34][leg]);
        assert.equal(day.date, ['8 Feb 2024', name === 'le-puy' ? '29 Feb 2024' : '13 Mar 2024', '3 Apr 2024', '25 May 2024'][leg]);
        if (name === 'rouen') assert.deepEqual([day.opponent, day.ground], ['Rouen', 'Away']);
        if (name === 'le-puy') assert.deepEqual([day.opponent, day.ground], ['Le Puy', 'Away']);
        if (name === 'march-paris') assert.equal(day.opponent, 'Nice');
        if (frenchFinal) {
          const pending = game.readPendingPlayedLeague(state);
          assert.match(text, /Stade Pierre-Mauroy · Neutral ground/);
          assert.equal(pending.coppa[3][0].result, undefined);
          assert.ok(!pending.nextOwn && !pending.survivalOffer && !pending.frenchPlayoff);
          if (name === 'lyon-paris') assert.equal(day.opponent, 'Lyon');
        }
      } else if (april) {
        assert.ok(text.includes('Coupe de France'));
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome/);
        assert.ok(day.single);
        assert.equal(day.afterLeague, [22, 25, 29, 32][leg]);
        assert.equal(day.date, ['9 Feb 2023', name === 'vierzon' ? '28 Feb 2023' : '1 Mar 2023', '5 Apr 2023',
          name === 'april-final' ? '29 Apr 2023' : '26 Apr 2023 (moved from 29 Apr 2023)'][leg]);
        if (name === 'vierzon') assert.deepEqual([day.opponent, day.ground], ['Vierzon', 'Away']);
        if (frenchFinal) {
          const pending = game.readPendingPlayedLeague(state);
          assert.match(text, /Saint-Denis · Neutral ground/);
          assert.equal(pending.coppa[3][0].result, undefined);
          assert.equal(pending.nextOwn.date, club === 'Lyon' ? '2023-04-28' : club === 'Nantes' ? '2023-05-03' : '2023-04-30');
          if (name === 'april-final') assert.equal(day.opponent, 'Toulouse');
        }
      } else if (winter) {
        assert.ok(text.includes('Coupe de France'));
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome/);
        assert.ok(day.single);
        const moved = name === 'brest-final' || name === 'paris-final';
        assert.equal(day.afterLeague, [21, 23, 26, 35][leg]);
        assert.equal(day.date, ['29 Jan 2022', '9 Feb 2022', '1 Mar 2022',
          moved ? '4 May 2022 (moved from 7 May 2022)' : '7 May 2022'][leg]);
        if (name === 'versailles') assert.deepEqual([day.opponent, day.ground], ['Versailles', 'Home']);
        if (frenchFinal) {
          assert.match(text, /Saint-Denis · Neutral ground/);
          const pending = game.readPendingPlayedLeague(state);
          assert.equal(pending.coppa[3][0].result, undefined);
          assert.equal(pending.nextOwn.date, moved ? club === 'Brest' ? '2022-05-07' : '2022-05-08' : '2022-05-11');
          if (!moved) assert.equal(day.opponent, club === 'Nice' ? 'Nantes' : 'Nice');
        }
      } else if (spring) {
        assert.ok(text.includes('Coupe de France'));
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome/);
        assert.equal(day.afterLeague, [name === 'lille' ? 29 : 31, 33, 36, 37][leg]);
        assert.equal(day.date, [name === 'lille' ? '17 Mar 2021' : '7 Apr 2021', '21 Apr 2021', '13 May 2021', '19 May 2021'][leg]);
        assert.ok(day.single);
        if (frenchFinal) {
          assert.match(text, /Saint-Denis · Neutral ground/);
          assert.equal(game.readPendingPlayedLeague(state).coppa[3][0].result, undefined);
        }
      } else if (leMans || istres || calais || montceau || nantes || breton || paris || double || lyon || bordeaux || rennes) {
        assert.ok(text.includes('Coupe de France') && day.single);
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome|Straight to penalties/);
        const expected = {
          'bayonne-paris': ['Bayonne', 23, '10 Feb 2004'],
          'brive-paris': ['Brive', 28, '16 Mar 2004'],
          'nantes-toulouse': ['Toulouse', 27, '10 Mar 2004 (moved from 17 Mar 2004)'],
          'auxerre-paris-2004-injured': ['PSG', 28, '17 Mar 2004 (moved from 16 Mar 2004)'],
          'auxerre-paris-2004': ['PSG', 28, '17 Mar 2004 (moved from 16 Mar 2004)'],
          'chateauroux-monaco': ['Châteauroux', 28, '17 Mar 2004'],
          'amiens-monaco-kicks': ['Amiens', 33, '27 Apr 2004 (moved from 28 Apr 2004)'],
          'paris-rennes-2004': ['Rennes', 33, '28 Apr 2004'],
          'nantes-monaco-2004': ['Monaco', 38, '29 May 2004'],
          'paris-lyon-2004': ['Lyon', 38, '29 May 2004'],
          'lyon-rennes-2004-kicks': ['Rennes', 38, '29 May 2004'],
          'boulogne-nantes': ['Boulogne', 29, '16 Mar 2005'],
          'lens-auxerre': ['Boulogne', 32, '20 Apr 2005'],
          'paris-nantes-qf': ['Nantes', 32, '13 Apr 2005 (moved from 20 Apr 2005)'],
          'nice-albi': ['Albi', 33, '19 Apr 2005 (moved from 20 Apr 2005)'],
          'lyon-rennes-qf': ['Rennes', 33, '20 Apr 2005 (moved from 19 Apr 2005)'],
          'rennes-lyon-qf-kicks': ['Lyon', 33, '20 Apr 2005 (moved from 19 Apr 2005)'],
          'monaco-quevilly': ['Quevilly', 35, '11 May 2005'],
          'paris-rennes-2005': ['Rennes', 38, '4 Jun 2005'],
          'monaco-paris-2005-kicks': ['PSG', 38, '4 Jun 2005'],
          'auxerre-monaco-kicks': ['Monaco', 38, '4 Jun 2005'],
          'gerland-paris': ['Lyon-Duchère', 30, '14 Mar 2006'],
          'mulhouse-rennes': ['Colmar', 31, '21 Mar 2006'],
          'lens-nantes': ['Calais', 34, '12 Apr 2006'],
          'sochaux-injured': ['Marseille', 30, '22 Mar 2006'],
          'sochaux-bastia': ['Bastia', 33, '12 Apr 2006 (moved from 11 Apr 2006)'],
          'lyon-sochaux-kicks': ['Sochaux', 33, '12 Apr 2006 (moved from 11 Apr 2006)'],
          'rennes-lyon-semi-kicks': ['Lyon', 35, '20 Apr 2006'],
          'lyon-lille-final': ['Lille', 35, '26 Apr 2006 (moved from 29 Apr 2006)'],
          'om-paris': ['PSG', 35, '29 Apr 2006'],
          'paris-om-kicks': ['Marseille', 35, '29 Apr 2006'],
          'montceau-bordeaux-kicks': ['Montceau', 22, '31 Jan 2007'],
          'montceau-lens': ['Montceau', 26, '28 Feb 2007'],
          'montceau-sochaux': ['Montceau', 32, '17 Apr 2007'],
          'bordeaux-monaco': ['Monaco', 33, '25 Apr 2007 (moved from 17 Apr 2007)'],
          'bordeaux-psg-kicks': ['PSG', 33, '25 Apr 2007 (moved from 17 Apr 2007)'],
          'lyon-lille-kicks': ['Lille', 33, '25 Apr 2007 (moved from 18 Apr 2007)'],
          'lyon-nantes-injured': ['Nantes', 33, '25 Apr 2007 (moved from 18 Apr 2007)'],
          'sochaux-marseille': ['Marseille', 36, '12 May 2007'],
          'lens-injured': ['Marseille', 36, '12 May 2007'],
          'psg-lyon-kicks': ['Lyon', 36, '12 May 2007'],
          'carquefou-injured': ['Carquefou', 29, '19 Mar 2008'],
          'om-injured': ['PSG', 33, '16 Apr 2008'],
          'lyon-rested': ['PSG', 38, '24 May 2008'],
          'carquefou-om': ['Carquefou', 29, '19 Mar 2008'],
          'carquefou-psg': ['Carquefou', 33, '16 Apr 2008'],
          'om-psg': ['PSG', 33, '16 Apr 2008'],
          'om-dijon': ['Dijon', 36, '7 May 2008 (moved from 6 May 2008)'],
          'om-dijon-kicks': ['Dijon', 36, '7 May 2008 (moved from 6 May 2008)'],
          'lyon-bordeaux': ['Bordeaux', 36, '7 May 2008'],
          'lyon-psg': ['PSG', 38, '24 May 2008'],
          'lyon-amiens-kicks': ['Amiens', 38, '24 May 2008'],
          'rodez-paris': ['Rodez', 26, '4 Mar 2009'],
          'le-mans-sedan': ['Sedan', 28, '17 Mar 2009'],
          'lyon-toulouse': ['Toulouse', 28, '18 Mar 2009 (moved from 17 Mar 2009)'],
          'lorient-dijon': ['Dijon', 33, '29 Apr 2009 (moved from 21 Apr 2009)'],
          'psg-grenoble': ['Grenoble', 33, '29 Apr 2009 (moved from 21 Apr 2009)'],
          'lyon-sedan': ['Sedan', 33, '29 Apr 2009 (moved from 22 Apr 2009)'],
          'breton-final': ['Guingamp', 34, '9 May 2009'],
          'rennes-lyon-kicks': ['Lyon', 34, '9 May 2009'],
          'rouen-rennes': ['Quevilly', 23, '9 Feb 2010'],
          'lens-brest': ['Brest', 24, '17 Feb 2010'],
          'auxerre-paris': ['Auxerre', 29, '23 Mar 2010'],
          'caen-paris': ['Quevilly', 32, '14 Apr 2010'],
          'lens-bordeaux': ['Bordeaux', 33, '21 Apr 2010 (moved from 13 Apr 2010)'],
          'paris-monaco': ['Monaco', 35, '1 May 2010'],
          'bordeaux-boulogne': ['Boulogne', 38, '18 May 2010 (moved from 1 May 2010)'],
          'paris-bordeaux-kicks': ['Bordeaux', 38, '18 May 2010 (moved from 1 May 2010)'],
          'drancy-nice': ['Drancy', 21, '2 Feb 2011'],
          'paris-nancy': ['Nancy', 25, '2 Mar 2011'],
          'nice-lille': ['Lille', 31, '19 Apr 2011'],
          'chambery-paris': ['Chambéry', 31, '20 Apr 2011'],
          'paris-lille': ['Lille', 35, '14 May 2011'],
          'chambery-injured': ['Chambéry', 31, '20 Apr 2011'],
          'final-injured': ['Lille', 35, '14 May 2011'],
          'lille-nancy': ['Nancy', 37, '25 May 2011 (moved from 14 May 2011)'],
          'montpellier-paris': ['PSG', 29, '4 Apr 2012 (moved from 10 Apr 2012)'],
          'marseille-lille': ['Lille', 29, '4 Apr 2012 (moved from 11 Apr 2012)'],
          'paris-ajaccio': ['GFC Ajaccio', 31, '11 Apr 2012 (moved from 10 Apr 2012)'],
          'lyon-quevilly': ['Quevilly', 33, '28 Apr 2012'],
          'lyon-paris-kicks': ['PSG', 28, '21 Mar 2012'],
          'lyon-marseille-kicks': ['Marseille', 38, '26 May 2012 (moved from 28 Apr 2012)'],
          'sochaux-nancy': ['Nancy', 32, '17 Apr 2013 (moved from 16 Apr 2013)'],
          'lille-brest': ['Brest', 32, '17 Apr 2013 (moved from 16 Apr 2013)'],
          'lille-psg': ['PSG', 36, '15 May 2013 (moved from 8 May 2013)'],
          'evian-bordeaux': ['Bordeaux', 38, '31 May 2013'],
          'evian-kicks': ['PSG', 32, '17 Apr 2013'],
          'bordeaux-kicks': ['Lille', 38, '31 May 2013'],
          'nice-lyon': ['Lyon', 31, '2 Apr 2014 (moved from 26 Mar 2014)'],
          'rennes-guingamp': ['Guingamp', 35, '3 May 2014'],
          'nice-rennes': ['Rennes', 35, '30 Apr 2014 (moved from 3 May 2014)'],
          'lille-lyon': ['Lyon', 37, '14 May 2014 (moved from 3 May 2014)'],
          'lille-kicks-2014': ['Lille', 37, '14 May 2014 (moved from 3 May 2014)'],
          'rennes-kicks': ['Île-Rousse', 35, '3 May 2014'],
        };
        assert.deepEqual([day.opponent, day.afterLeague, day.date], expected[name]);
        if (leMans && name === 'bayonne-paris') {
          assert.equal(day.host, 'Bayonne');
          assert.equal(day.ground, 'Parc des Princes, Paris');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), [day.host, club]);
          assert.ok(text.includes(day.ground));
        }
        if (leMans && (name === 'brive-paris' || name === 'chateauroux-monaco')) {
          const away = name === 'brive-paris';
          assert.equal(day.host, away ? 'Brive' : 'Monaco');
          assert.equal(day.ground, away ? 'Stade Amédée-Domenech, Brive' : 'Stade Louis II, Monaco');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(),
            away ? ['Brive', 'PSG'] : ['Monaco', 'Châteauroux']);
          assert.ok(text.includes(day.ground));
          assert.doesNotMatch(text, /Neutral ground/);
        }
        if (istres && name === 'lens-auxerre') {
          assert.equal(day.host, 'Boulogne');
          assert.equal(day.ground, 'Stade Félix-Bollaert, Lens');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), [day.host, club]);
          assert.ok(text.includes(day.ground));
        }
        if (calais && ['gerland-paris', 'mulhouse-rennes', 'lens-nantes'].includes(name)) {
          assert.equal(day.host, day.opponent);
          assert.equal(day.ground, { 'gerland-paris': 'Stade de Gerland, Lyon',
            'mulhouse-rennes': "Stade de l'Ill, Mulhouse", 'lens-nantes': 'Stade Félix-Bollaert, Lens' }[name]);
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), [day.host, club]);
          assert.ok(text.includes(day.ground));
          assert.doesNotMatch(text, /Neutral ground/);
        }
        if (name.startsWith('montceau-')) {
          assert.equal(day.host, 'Montceau');
          assert.equal(day.ground, 'Stade Jean Laville, Gueugnon');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), ['Montceau', club]);
          assert.ok(text.includes(day.ground));
          assert.doesNotMatch(text, /Neutral ground/);
        }
        if (name.startsWith('carquefou-')) {
          assert.equal(day.host, 'Carquefou');
          assert.equal(day.ground, 'La Beaujoire, Nantes');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), ['Carquefou', club]);
          assert.ok(text.includes(day.ground));
          assert.doesNotMatch(text, /Neutral ground/);
        }
        if (name === 'rouen-rennes' || name === 'caen-paris') {
          assert.equal(day.ground, name === 'rouen-rennes' ? 'Stade Robert-Diochon, Rouen' : "Stade Michel-d'Ornano, Caen");
          assert.equal(day.host, 'Quevilly');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), ['Quevilly', club]);
          assert.ok(text.includes(day.ground));
          assert.doesNotMatch(text, /Neutral ground/);
        }
        if (name === 'drancy-nice') {
          assert.equal(day.ground, 'Stade Marville, La Courneuve');
          assert.equal(day.host, 'Drancy');
          assert.deepEqual(await offer.locator('[data-cup-scoreline] span').allTextContents(), ['Drancy', 'Nice']);
          assert.match(text, /Stade Marville, La Courneuve/);
          assert.doesNotMatch(text, /Neutral ground|Play the final/);
          assert.match(text, /Play match/);
        }
        if (name === 'paris-lille' || name === 'final-injured') assert.equal(game.readPendingPlayedLeague(state).nextOwn.date, '2011-05-18');
        if (frenchFinal) {
          assert.match(text, /Saint-Denis · Neutral ground/);
          assert.equal(game.readPendingPlayedLeague(state).coppa[3][0].result, undefined);
        }
      } else if (earlyFrance) {
        assert.ok(text.includes('Coupe de France') && day.single);
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome|Straight to penalties/);
        const when = {
          'metz-moved': '4 Mar 2015 (moved from 5 Mar 2015)',
          'monaco-moved': '15 Apr 2015 (moved from 8 Apr 2015)',
          'nantes-or-bordeaux': '16 Mar 2016 (moved from 2 Mar 2016)',
        };
        if (frenchFinal) {
          assert.equal(day.afterLeague, 38);
          assert.equal(day.date, year === 2014 ? '30 May 2015' : '21 May 2016');
          assert.match(text, /Saint-Denis · Neutral ground/);
          assert.equal(game.readPendingPlayedLeague(state).coppa[3][0].result, undefined);
          assert.equal(day.opponent, club === 'Guingamp' ? 'PSG' : year === 2014 ? 'Auxerre' : 'Marseille');
        } else assert.equal(day.date, when[name]);
      } else if (french) {
        assert.ok(text.includes('Coupe de France'));
        assert.doesNotMatch(text, /Serie A|Coppa Italia|Rome|Straight to penalties/);
        assert.equal(day.afterLeague, [21, 24, 27, frenchMatches][leg]);
        assert.equal(day.date, ['29 Jan 2020', '12 Feb 2020', '4 Mar 2020', '24 Jul 2020'][leg]);
        assert.ok(day.single);
        if (name === 'les-verts') {
          assert.equal(day.opponent, 'PSG');
          assert.equal(row.domesticCup, true);
        }
        if (frenchFinal) {
          assert.match(text, /Saint-Denis · Neutral ground/);
          assert.equal(game.readPendingPlayedLeague(state).coppa[3][0].result, undefined);
        }
      }
      if (leMans || istres || calais || montceau || nantes || year >= 2008) {
        assert.equal(text.includes('Leg '), !day.single);
        assert.equal(text.includes(finalCity), frenchFinal || name === 'olimpico' || year > 2008 && leg === 4);
        assert.equal(text.includes(year >= 2022 ? 'No away goals rule.' : 'Away goals'), !day.single);
        if (modern) {
          assert.equal(text.includes('Straight to penalties.'), direct);
          if (leg === 4) assert.ok(text.includes(finalCity + ' · Neutral ground'));
          if (name === 'restart' || name === 'naples') {
            assert.equal(day.date, '13 Jun 2020');
            assert.equal(day.afterLeague, name === 'restart' ? 25 : 26);
            assert.equal(day.opponent, name === 'restart' ? 'Napoli' : 'Inter Milan');
          }
          if (name === 'lazio' || name === 'udinese') assert.equal(day.date, '25 Apr 2025 (moved from 23 Apr 2025)');
        }
        if (name === 'livorno') assert.equal(day.afterLeague, 16);
        if (name === 'genoa') assert.equal(day.afterLeague, 18);
        if (name === 'catania') assert.equal(day.afterLeague, 19);
        if (name === 'lastday') assert.equal(day.afterLeague, 38);
        if (name === 'moved-semi') assert.equal(day.date, '10 Apr 2015 (moved from 8 Apr 2015)');
        if (name === 'moved-quarter') assert.equal(day.date, '22 Jan 2016 (moved from 20 Jan 2016)');
        if (name === 'empoli') assert.equal(day.afterLeague, 10);
        if (name === 'december') assert.equal(day.afterLeague, 15);
        if (name === 'return') assert.equal(day.afterLeague, 16);
        assert.ok(text.includes(day.ground));
      }
      await photo('offer');
      // The two PSG paths have the same opponents. Seed 2 is hurt
      // after the quarter-final. Keep both its saved reviews as well.
      const injured = name === 'auxerre-paris-2004-injured' || name === 'sochaux-injured' || name === 'lyon-nantes-injured' || name === 'lens-injured' || name === 'carquefou-injured' || name === 'om-injured' || name === 'chambery-injured' || name === 'final-injured';
      if (injured) assert.equal(day.role, 'Injured');
      if (leMans && !injured) assert.equal(day.role, name === 'nantes-toulouse' ? 'Substitute' : 'Starter');
      if (pick === 'sim' || injured || name === 'lyon-rested') {
        if (name === 'lyon-rested') {
          assert.equal(day.role, 'Rested');
          assert.ok(text.includes('resting you'));
        } else assert.ok(text.includes('injury'));
        assert.equal(await offer.getByRole('button').count(), 1);
        await tap(offer.getByRole('button', { name: 'Sim match' }));
      } else {
        await tap(offer.getByRole('button', { name: day.ground === finalCity ? 'Play the final' : day.single ? 'Play match' : 'Play leg ' + day.leg }));
        await live.waitFor();
        if (leMans || istres || calais || montceau || nantes || year >= 2008) {
          const rules = await live.locator('[data-live-playoff]').innerText();
          assert.equal(rules.includes(year >= 2022 ? 'No away goals rule.' : 'Away goals'), !day.single);
          if (modern) assert.equal(rules.includes('Straight to penalties.'), direct);
          assert.equal(rules.includes('Aggregate'), !!day.first);
          assert.ok((await live.locator('[data-live-final-ground]').innerText()).includes(day.ground));
        }
        if (name === 'lille' || name === 'pau' || name === 'parma' || name === 'empoli' || name === 'livorno') {
          await page.waitForFunction(() => Number(document.querySelector('[data-live-minute]')?.getAttribute('data-live-minute')) > 0);
          await tap(button('Pause'));
          await button('Resume').waitFor();
          await saved(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.coppa.active?.clock?.paused);
          const at = await live.getAttribute('data-live-minute');
          await resume();
          await show(button('Resume'));
          assert.equal(await live.getAttribute('data-live-minute'), at);
          assert.equal((await view()).live.match.startMinute, Number(at));
          assert.ok(await button('Next event').isDisabled());
          await photo('paused');
          await tap(button('Resume'));
        }
        await first();
        let calls = 0;
        for (let i = 0; i < 12; i++) {
          const stop = live.getByRole('button', { name: /^(Start second half|Let it play|Confirm result|Play extra time|Left)$/ });
          await stop.waitFor();
          const label = await stop.innerText();
          if (label === 'Let it play') {
            const call = pick === 'fast' ? stop : live.locator('[data-live-call="commit"]');
            await show(call);
            if (!calls) await photo('decision');
            await tap(call);
            calls++;
            await page.waitForFunction(([k, count]) => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.coppa.active.calls.length === count, [key, calls]);
            if ((name === 'lille' || name === 'pau' || name === 'parma' || name === 'empoli' || name === 'livorno') && calls === 1) {
              await resume();
              await live.waitFor();
              assert.equal((await view()).live.match.plays.length, 1);
              await first();
            }
          } else if (label === 'Play extra time') {
            assert.ok(!direct);
            await tap(stop);
            await first();
          } else if (label === 'Left') {
            if (french && !direct) assert.equal(await live.getAttribute('data-live-minute'), '120');
            if (direct) assert.equal(await live.getAttribute('data-live-minute'), '90');
            await photo('shootout');
            await tap(stop);
            await saved(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.coppa.active.aim === 'left');
            await resume();
            await show(button('Confirm result'));
            assert.ok((await live.innerText()).includes('You aimed left'));
            await photo('penalties');
          } else if (label === 'Confirm result') {
            assert.equal(calls, sheets[leg].plays.length);
            await tap(stop);
            break;
          } else {
            assert.equal(label, 'Start second half');
            await tap(stop);
          }
        }
      }
      await result.waitFor();
      await saved(k => JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.coppa.review);
      await resume();
      await show(result);
      assert.deepEqual((await view()).review.sheet, sheets[leg]);
      const body = await result.innerText();
      assert.ok(body.includes(day.role));
      assert.doesNotMatch(body, /\b1 (goals|assists)\b/);
      // A named ground replaces the generic Away label, including a trip to Brive.
      const borrowed = (leMans && ['bayonne-paris', 'brive-paris'].includes(name)) || (istres && name === 'lens-auxerre') || (calais && ['gerland-paris', 'mulhouse-rennes', 'lens-nantes'].includes(name)) || name.startsWith('montceau-') || name === 'rouen-rennes' || name === 'caen-paris' || name.startsWith('carquefou-');
      const side = Number(day.ground === 'Away' || name === 'drancy-nice' || borrowed);
      if (borrowed) {
        assert.equal(sheets[leg].home, false);
        const scoreline = result.locator('[data-cup-scoreline]');
        assert.deepEqual(await scoreline.locator('span').allTextContents(), [leMans || istres || calais ? day.host : name.startsWith('montceau-') ? 'Montceau' : name.startsWith('carquefou-') ? 'Carquefou' : 'Quevilly', club]);
        const scores = (await view()).review.score;
        assert.equal(await scoreline.locator('strong').innerText(), [scores[1], scores[0]].join('-'));
      }
      if (name === 'drancy-nice') {
        assert.equal(sheets[leg].home, false);
        const scoreline = result.locator('[data-cup-scoreline]');
        assert.deepEqual(await scoreline.locator('span').allTextContents(), ['Drancy', 'Nice']);
        const scores = (await view()).review.score;
        assert.equal(await scoreline.locator('strong').innerText(), [scores[1], scores[0]].join('-'));
      }
      const shots = [side, 1 - side].map(i => sheets[leg].shots.filter(s => s[1] === i).length);
      const line = result.locator('[data-final-attempts] div').first();
      await show(line);
      assert.deepEqual((await line.locator('strong').allTextContents()).map(Number), shots);
      if (leMans || istres || calais || montceau || nantes || year >= 2008) {
        assert.equal(body.includes('Aggregate'), !!day.first);
        assert.equal(body.includes(finalCity), frenchFinal || name === 'olimpico' || year > 2008 && leg === 4);
      }
      if (lille) {
        assert.equal((await view()).review.extra, ['lille-extra', 'lille-kicks'].includes(name));
        if (['rouen', 'march-paris', 'sochaux', 'lille-kicks'].includes(name)) {
          assert.equal(sheets[leg].aim, 'left');
          assert.match(body, /on penalties/);
        }
      }
      if ((leMans || istres || calais || montceau) && name.endsWith('-kicks')) {
        assert.equal(sheets[leg].aim, 'left');
        assert.match(body, /on penalties/);
      }
      if (april) {
        assert.equal((await view()).review.extra, ['april-extra', 'april-kicks'].includes(name));
        if (['lorient-kicks', 'rodez', 'april-semi', 'april-kicks'].includes(name)) {
          assert.equal(sheets[leg].aim, 'left');
          assert.match(body, /on penalties/);
        }
        if (name === 'april-final') assert.equal(row.domesticCup, true);
      }
      if (winter) {
        assert.equal((await view()).review.extra, ['brest-final', 'paris-final', 'nice-final'].includes(name));
        if (['velodrome', 'quarter-kicks', 'paris-final'].includes(name)) {
          assert.equal(sheets[leg].aim, 'left');
          assert.match(body, /on penalties/);
        }
      }
      if (name === 'may-aet') assert.ok((await view()).review.extra);
      if (name === 'may-title') assert.equal(row.domesticCup, true);
      if (['angers', 'chateaubriant', 'may-pens'].includes(name)) {
        assert.equal(sheets[leg].aim, 'left');
        assert.match(body, /on penalties/);
        assert.equal((await view()).review.extra, name === 'may-pens');
      }
      if (['lyon-amiens-kicks', 'om-dijon-kicks', 'rodez-paris', 'lyon-toulouse', 'rennes-lyon-kicks'].includes(name) || name === 'paris-nancy' || name === 'lille-nancy' || name === 'lyon-paris-kicks' || name === 'lyon-marseille-kicks' || name === 'limonest' || name === 'guingamp-kicks' || name === 'lille-kicks-2014' || name === 'rennes-kicks' || name === 'evian-kicks' || name === 'bordeaux-kicks') {
        assert.equal(sheets[leg].aim, 'left');
        assert.ok((await view()).review.extra);
        assert.match(body, /on penalties/);
      }
      if (name === 'away') assert.match(body, /on away goals/);
      if (name === 'aggregate') assert.match(body, /after extra time/i);
      if (['june', 'restart', 'monza', 'atalanta'].includes(name)) {
        assert.equal(sheets[leg].aim, 'left');
        assert.match(body, /on penalties/);
        assert.ok(!(await view()).review.extra);
      }
      if (name === 'kicks' || name === 'udine') assert.match(body, /on penalties/);
      if (name === 'rome') assert.ok(body.includes('Rome') && !body.includes('Aggregate'));
      await photo('result');
      await tap(result.getByRole('button', { name: french
        ? frenchFinal && !beforeLeagueEnd && name !== 'lyon-quevilly' && !rennes && (!directCup || lille) ? 'Back to season review' : name === 'march' ? 'Continue' : 'Back to Ligue 1'
        : day.afterLeague === 38 ? 'Back to season review' : 'Back to Serie A' }));
      await result.waitFor({ state: 'hidden' });
      await saved(k => !JSON.parse(localStorage.getItem(k)).pendingPlayedLeague.coppa.review);
      const back = await read();
      assert.deepEqual(back.pendingPlayedLeague.ledger, state.pendingPlayedLeague.ledger);
      assert.equal(back.pendingPlayedLeague.coppa.entries.length, leg + 1);
      if (name === 'march') {
        await resume();
        await show(offer);
        assert.equal((await view()).day.date, '24 Jul 2020');
        assert.ok(!(await view()).review);
        assert.equal(game.readPendingPlayedLeague(await read()).roundsPlayed, 27);
      }
      if (name === 'december' || name === 'livorno') {
        await resume();
        const board = page.locator('[data-coppa-board]');
        await show(board);
        assert.equal(game.readPendingPlayedLeague(await read()).coppaWaiting, 'Quarter-final');
        assert.ok((await board.innerText()).includes('Waiting for the other result'));
        await photo('waiting');
      }
      if (name === 'rome' || frenchFinal || name === 'olimpico' || year > 2008 && leg === 4) {
        if (frenchFinal && !beforeLeagueEnd && name !== 'lyon-quevilly' && !rennes && (!directCup || lille)) {
          const last = game.readPendingPlayedLeague(back);
          assert.equal(last.roundsPlayed, frenchMatches);
          if (name === 'final-barrage') {
            assert.equal(last.ownPlace, 16);
            assert.ok(last.survivalOffer);
            await resume();
            await show(page.locator('[data-play-survival]'));
            assert.deepEqual(game.readPendingPlayedLeague(await read()).survivalOffer, last.survivalOffer);
            await photo('next-leg');
          }
          assert.ok(last.coppa[3][0].result);
          assert.ok(!last.coppaMatch);
        } else if (beforeLeagueEnd || name === 'lyon-quevilly' || rennes || modern || name === 'olimpico' || name === 'florence' || name === 'spring') {
          assert.equal(day.afterLeague, leMans || istres ? 38 : calais ? 35 : montceau ? 36 : breton ? 34 : name === 'paris-monaco' ? 35 : double ? name === 'lille-nancy' ? 37 : 35 : name === 'lyon-quevilly' ? 33 : rennes ? ['lille-lyon', 'lille-kicks-2014'].includes(name) ? 37 : 35 : april ? 32 : winter ? 35 : spring ? 37 : name === 'olimpico' ? 35 : name === 'june' ? 26 : name === 'reggio' ? 37 : 36);
          for (let turn = 0; turn < (name === 'june' ? 36 : 12); turn++) {
            const prior = game.readPendingPlayedLeague(await read());
            assert.ok(!prior.coppaMatch);
            if (prior.state === 'finished') break;
            const previous = await page.evaluate(k => localStorage.getItem(k), key);
            await tap(page.locator(prior.pending ? '[data-played-league-simulate]' : '[data-played-league-next-decision]'));
            await page.waitForFunction(([k, previous]) => localStorage.getItem(k) !== previous,
              [key, previous]);
          }
          const last = game.readPendingPlayedLeague(await read());
          assert.equal(last.roundsPlayed, 38);
          assert.ok(last.coppa[3][0].result);
        }
        await tap(page.getByRole('button', { name: 'Finish season', exact: true }));
        await saved(k => !JSON.parse(localStorage.getItem(k)).pendingPlayedLeague);
        const final = (await read()).seasons.at(-1);
        assert.deepEqual(final.cupRun, row.cupRun);
        assert.deepEqual(final.playedLeague, row.playedLeague);
        await resume();
        await tap(page.getByRole('button', { name: /Season replays/i }));
        await tap(page.locator('[data-replay-row]').first());
        await tap(page.locator('[data-centre-competition="domestic"]').first());
        const detail = page.getByRole('dialog', { name: french ? 'Coupe de France' : 'Coppa Italia', exact: true });
        if (leMans || istres || calais || montceau || nantes || year >= 2008) {
          const panel = detail.locator('[data-coppa-board]');
          await tap(panel.locator('summary'));
          assert.equal(await panel.locator('li').count(), 15);
          assert.equal(await panel.locator('li strong').count(), french ? 15 : 17);
          assert.ok((await panel.innerText()).includes(lille ? 'Only the final at Stade Pierre-Mauroy has extra time.' : directCup ? 'Only the final in Saint-Denis has extra time.' : french ? 'One match per round. Extra time, then penalties if needed.' : 'One game per round except the semi-finals.'));
          if (earlyFrance || modern) assert.ok((await panel.locator('li').last().innerText()).includes(finalCity));
          await show(panel.locator('li').last());
          await photo('bracket');
          await tap(panel.locator('summary'));
        }
        await tap(detail.locator('[data-centre-cup-open="3"]'));
        await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
        const replay = detail.getByRole('region', { name: 'Cup replay' });
        await tap(replay.getByRole('button', { name: 'Skip to end' }));
        await replay.getByText('Replay complete', { exact: true }).waitFor();
        assert.equal(await replay.locator('strong').innerText(), steps[3].at(-1).score.join('-'));
        await show(replay);
        await photo('replay');
        assert.deepEqual((await read()).seasons.at(-1), final);
      }
      assert.deepEqual(errors, []);
      console.log(tag, day.date, day.role, sheets[leg].plays.length, 'decisions, saved review, league unchanged');
    } catch (error) {
      // A closed renderer cannot supply a screenshot. Keep the first
      // failure visible even if collecting diagnostics fails too.
      console.error(tag, errors, error);
      try {
        console.error((await page.locator('body').innerText()).slice(-1100));
        await photo('failure');
      } catch (diagnosticError) {
        console.error('Could not capture the cup screen', diagnosticError);
      }
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
