// Extended Club Manager continuity. Loaded by clubManagerCareerContinuity.mjs --eras.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rules = {
  europeanSeasonRules: true, europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
  historicalMatchdayCover: 1, historicalGermanTier: 1, historicalGermanPyramid: 1, historicalGermanSeasons: 1,
  historicalSpanishTable: 1, historicalFrenchCalendar: 1, historicalFrenchPyramid: 1, historicalFrenchPlayoffs: 1,
  historicalEuropeanLists: 1, historicalWorldScoring: 1, historicalAcademyIds: 1, historicUclField: true,
  marketFit: true, championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
  spanishPlayoffs: true, inSeasonRatings: true, worldRatingTiming: true,
};

export { rules as historicalRules };
export const latest = {
  ...rules, latestRosters: true, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
  playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1,
};

// Preserve the previous edition's eight starts, transfers and job outcomes.
const october = { ...latest, latestRosters: false, roster2020: 20201031 };
const pairingEdition = { ...latest, latestRosters: false, roster2020: 2020103103 };
const promotedEdition = { ...latest, latestRosters: false, roster2020: 2020103102 };
const speziaLoan = ['Jeff Chabot', 'Sampdoria', 'Spezia'];
const external = new Set(['Derby County', 'Ajax', 'Rosario Central', 'Leganés', 'Vitória de Guimarães']);
const promotedDeals = [
  ['Jeremías Ledesma', 'Rosario Central', 'Cádiz'],
  ['Lisandro Magallán', 'Ajax', 'Crotone'],
  ['Sebastiano Luperto', 'Napoli', 'Crotone'],
  ['Koffi Djidji', 'Torino', 'Crotone'],
];

const deals = [
  ['Ethan Ampadu', 'Chelsea', 'Sheffield United'],
  ['Jeison Murillo', 'Sampdoria', 'Celta Vigo'],
  ['Jesús Vallejo', 'Real Madrid', 'Granada'],
  ['Nehuén Pérez', 'Atlético Madrid', 'Granada'],
];

const newcastleLoans = [
  ['Valentino Lazaro', 'Inter Milan', 'Gladbach'],
  ['Yoshinori Muto', 'Newcastle', 'Eibar'],
  ['Florian Lejeune', 'Newcastle', 'Alavés'],
];
function loanScenario(promoted, pairings, newcastle, eibar) {
  if (eibar) {
    const selected = [
      ['Álex Pozo', 'Sevilla', 'Eibar'], ['Bryan Gil', 'Sevilla', 'Eibar'],
      ['Kévin Rodrigues', 'Real Sociedad', 'Eibar'], ['Recio', 'Leganés', 'Eibar'],
      ['Rafa Soares', 'Vitória de Guimarães', 'Eibar'],
    ];
    return { selected, settings: { ...latest, latestRosters: false, roster2020: 2020103106 }, all: [...loanScenario(false, false, true).all, ...selected] };
  }
  if (newcastle) return {
    selected: newcastleLoans, settings: { ...latest, latestRosters: false, roster2020: 2020103105 },
    all: [...deals, ...promotedDeals, speziaLoan, ['Ross Barkley', 'Chelsea', 'Aston Villa'], ...newcastleLoans],
  };
  if (pairings) return { selected: [speziaLoan], all: [...deals, ...promotedDeals, speziaLoan], settings: pairingEdition };
  if (promoted) return { selected: promotedDeals, all: [...deals, ...promotedDeals], settings: promotedEdition };
  return { selected: deals, all: deals, settings: october };
}

export const januaryEdition = process.argv.includes('--january-edition');
export const winterSettings = januaryEdition ? { ...latest, latestRosters: false, roster2020: 2020103109 } : latest;
const getafeEdition = { ...latest, latestRosters: false, roster2020: 2020103108 };
const getafeLoans = [
  ['Cucho Hernández', 'Watford', 'Getafe'], ['Darío Poveda', 'Atlético Madrid B', 'Getafe'],
  ['Kenedy', 'Chelsea', 'Granada'], ['Deyverson', 'Palmeiras', 'Alavés'],
  ['Hernâni', 'Levante', 'Al-Wehda'], ['Amath Ndiaye', 'Getafe', 'Mallorca'],
];

export function checkGetafeLoans({ game, storage, reopen, seasonEnd, checkTable }) {
  const { cm } = game, log = { reloads: 0, peakChars: 0, moves: 0 };
  const save = s => reopen(s, log);
  const kickOff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  function check(s) {
    assert.equal(s.roster2020, 2020103108);
    const market = cm.buildMarket(s);
    for (const [name, parent, club] of getafeLoans) {
      const opening = s.season === 1;
      const location = opening ? club : parent;
      const rows = s.squad.filter(p => p.name === name);
      assert.equal(rows.length, Number(location === s.clubName), name);
      const away = (s.loanedOut ?? []).filter(l => l.player.name === name);
      assert.equal(away.length, Number(opening && s.clubName === parent), name);
      if (away.length) assert.equal(away[0].club, club);
      for (const player of [...rows, ...away.map(l => l.player)]) {
        assert.equal(game.worldRosterOwner(s, player.worldRosterKey), parent);
        assert.equal(!!player.openingLoan, opening);
        if (name === 'Cucho Hernández') assert.deepEqual(cm.heldPositions(player), ['ST', 'RW']);
      }
      assert.deepEqual(market.filter(p => p.name === name).map(p => p.club),
        opening || parent === s.clubName ? [] : [parent], name);
    }
  }
  const summer = s => {
    const result = seasonEnd(s);
    checkTable(result);
    const next = save(kickOff(cm.startNextSeason(save(result.state))));
    assert.equal(next.season, 2);
    check(next);
  };
  for (const club of ['Getafe', 'Levante', 'Granada', 'Alavés', 'Watford', 'Chelsea', 'Arsenal']) {
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('getafe|' + club);
    let s = save(game.turnOnNoSack(kickOff(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, getafeEdition))));
    assert.equal(s.clubName, club);
    check(s);
    for (let i = 0; i < 7; i++) {
      const t = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!t.blocked);
      s = t.state;
    }
    check(save(s));
    // Only an English start links the Championship in this era.
    const move = { Arsenal: 'Watford', Watford: 'Getafe', Granada: 'Chelsea', Chelsea: 'Granada' }[club];
    if (move) {
      const joined = save(acceptJob(game, structuredClone(s), move));
      assert.equal(joined.clubName, move);
      check(joined);
      summer(joined);
      log.moves++;
    }
    summer(s);
  }
  assert.equal(log.moves, 4);
  console.log('Getafe loans', log);
}

// A single-season loan and a two-season loan share an opening date.
// Check both ends again after changing jobs in either season.
export function check2010Loans({ game, storage, reopen, checkTable, seasonEnd }, brescia = false) {
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, jobs: 0, summers: 0, transfers: 0 };
  const save = s => reopen(s, log);
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  function check(s) {
    if (brescia) assert.equal(s.historicalRoster, 20100903);
    else assert.equal(s.historicalRoster, 20100902);
    assert.equal(s.historicalTransferCover, 1);
    const market = cm.buildMarket(s);
    for (const [name, owner, club, term] of [
      ['Maximiliano Pellegrino', 'Atalanta', 'Cesena', 1], ['Xavi Torres', 'Málaga', 'Levante', 2],
    ]) {
      if (s.season > term + 1) continue;
      const active = s.season <= term;
      const players = s.squad.filter(p => p.name === name);
      const out = (s.loanedOut ?? []).filter(r => r.player.name === name);
      assert.equal(players.length, Number(s.clubName === (active ? club : owner)), name);
      assert.equal(out.length, Number(active && s.clubName === owner), name);
      if (out.length) assert.equal(out[0].club, club);
      for (const p of [...players, ...out.map(r => r.player)]) {
        assert.equal(game.worldRosterOwner(s, p.worldRosterKey), owner);
        assert.equal(p.openingLoan?.endDate, active ? (2010 + term) + '-06-30' : undefined);
      }
      if (club !== s.clubName) assert.equal(cm.oppRosterFor(s, club).filter(p => p.n === name).length, Number(active));
      assert.deepEqual(market.filter(p => p.name === name).map(p => p.club), active || owner === s.clubName ? [] : [owner], name);
    }
  }
  function summer(s) {
    const result = seasonEnd(s);
    checkTable(result);
    const next = save(start(cm.startNextSeason(save(result.state))));
    assert.equal(next.season, s.season + 1);
    check(next);
    log.summers++;
    return next;
  }
  for (const club of ['Cesena', 'Levante', 'Málaga', 'Arsenal']) {
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('2010 loan|' + club);
    let s = save(game.turnOnNoSack(start(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined,
      { ...rules, historicalRoster: brescia ? 20100903 : 20100902, historicalTransferCover: 1 }))));
    for (let year = 1; year <= 2; year++) {
      check(s);
      for (let i = 0; i < 6; i++) {
        const tick = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!tick.blocked);
        s = tick.state;
      }
      check(save(s));
      if (club === 'Levante' || club === 'Málaga') {
        const other = club === 'Levante' ? 'Málaga' : 'Levante';
        const joined = save(acceptJob(game, structuredClone(s), other));
        assert.equal(joined.clubName, other);
        check(joined);
        summer(joined);
        log.jobs++;
      }
      s = summer(s);
    }
    if (club === 'Arsenal') {
      const card = cm.buildMarket(s).find(p => p.name === 'Xavi Torres');
      assert.equal(card.club, 'Málaga');
      const bought = save(cm.buyPlayer(s, card));
      assert.equal(game.worldRosterOwner(bought, card.worldRosterKey), 'Arsenal');
      assert.equal(bought.squad.filter(p => p.name === card.name && !p.onLoan).length, 1);
      assert.equal(cm.buyPlayer(bought, card), null);
      log.transfers++;
    }
  }
  assert.equal(log.summers, 12);
  assert.equal(log.jobs, 4);
  assert.equal(log.transfers, 1);
  console.log('2010 opening loans', log);
}

const summer05 = [
  ['Ronan Le Crom', 'Guingamp', 'Troyes'], ['Florian Boucansaud', 'Nice', 'Troyes'],
  ['Juan Calatayud', 'Málaga', 'Getafe'], ['Matías Lequi', 'Lazio', 'Celta Vigo'],
  ['Cribari', 'Udinese', 'Lazio'], ['Javier Pinola', 'Atlético Madrid', 'Nürnberg', 2],
];

// Run the 20050902 edition with the transfer rule it had at creation.
const defenceEdition05 = { ...latest, latestRosters: false, historicalRoster: 20050902, historicalTransferCover: 1 };
const troyes05 = [
  ...summer05, ['Sébastien Grax', 'Monaco', 'Troyes'], ['Branko Boskovic', 'PSG', 'Troyes'],
  ['Stéphen Drouin', 'Nantes', 'Troyes'], ['Ibrahima Faye', 'Caen', 'Troyes'],
];

const troyesEdition05 = { ...defenceEdition05, historicalRoster: 20050903 };
const cadiz05 = [
  ...troyes05, ['Fabián Estoyanoff', 'Valencia', 'Cádiz'], ['Benjamín', 'Real Betis', 'Cádiz'],
];
const cadizEdition05 = { ...defenceEdition05, historicalRoster: 20050904 };
const nancyEdition05 = { ...defenceEdition05, historicalRoster: 20050905 };
const alavesEdition05 = { ...defenceEdition05, historicalRoster: 20050906 };
const alavesLoans05 = [
  ...cadiz05, ['Fernando Navarro', 'Barcelona', 'Mallorca'], ['Andrija Delibasic', 'Mallorca', 'Braga'],
];
// Replay the Santander scenarios on the edition that produced their histories.
export const bundesligaEdition05 = { ...defenceEdition05, historicalRoster: 20050918 };
export const italyEdition05 = { ...defenceEdition05, historicalRoster: 20050917 };
export const sienaEdition05 = { ...defenceEdition05, historicalRoster: 20050916 };
export const messinaEdition05 = { ...defenceEdition05, historicalRoster: 20050915 };
export const bayerEdition05 = { ...defenceEdition05, historicalRoster: 20050914 };
export const empoliEdition05 = { ...defenceEdition05, historicalRoster: 20050913 };
export const ascoliEdition05 = { ...defenceEdition05, historicalRoster: 20050912 };
export const racingEdition05 = { ...defenceEdition05, historicalRoster: 20050911 };
const getafeEdition05 = { ...defenceEdition05, historicalRoster: 20050910 };
const londonEdition05 = { ...defenceEdition05, historicalRoster: 20050909 };
const germanEdition05 = { ...defenceEdition05, historicalRoster: 20050908 };
const trevisoEdition05 = { ...defenceEdition05, historicalRoster: 20050907 };
const trevisoLoans05 = [
  ['Samir Handanović', 'Udinese', 'Treviso'], ['Paolo Dellafiore', 'Inter Milan', 'Treviso'],
  ['Gustavo Lazzaretti', 'Botafogo', 'Treviso'], ['Raffaele De Martino', 'Udinese', 'Treviso'],
  ['André Pinga', 'Torino', 'Treviso'], ['Andrea Russotto', 'Bellinzona', 'Treviso'],
];
function edition05(cadiz, troyes, nancy = false, alaves = false, treviso = false, kaiserslautern = false) {
  if (treviso || kaiserslautern) return { all: [...alavesLoans05, ...trevisoLoans05], settings: kaiserslautern ? germanEdition05 : trevisoEdition05 };
  if (alaves) return { all: alavesLoans05, settings: alavesEdition05 };
  if (nancy) return { all: cadiz05, settings: nancyEdition05 };
  if (cadiz) return { all: cadiz05, settings: cadizEdition05 };
  if (troyes) return { all: troyes05, settings: troyesEdition05 };
  return { all: summer05, settings: defenceEdition05 };
}

// The historical loans end in June. Later purchases belong to the
// simulated world, even where the clubs eventually agreed a transfer.
export function check2005Loans({ game, storage, reopen, seasonEnd, checkTable, troyes = false, cadiz = false, alaves = false }) {
  const { all, settings } = edition05(cadiz, troyes, false, alaves);
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, jobs: 0, summers: 0, transfers: 0 };
  const save = s => reopen(s, log);
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const check = s => {
    if (alaves) assert.equal(s.historicalRoster, 20050906);
    else if (cadiz) assert.equal(s.historicalRoster, 20050904);
    else if (troyes) assert.equal(s.historicalRoster, 20050903);
    else assert.equal(s.historicalRoster, 20050902);
    assert.equal(s.historicalTransferCover, 1);
    const market = cm.buildMarket(s);
    for (const [name, parent, borrower, term = 1] of all) {
      if (s.season > term + 1) continue;
      const active = s.season <= term;
      const at = active ? borrower : parent;
      const owned = s.squad.filter(p => p.name === name);
      assert.equal(owned.length, Number(at === s.clubName), name);
      const out = (s.loanedOut ?? []).filter(r => r.player.name === name);
      assert.deepEqual(out.map(r => r.club), active && parent === s.clubName ? [borrower] : []);
      for (const p of [...owned, ...out.map(r => r.player)]) {
        assert.equal(game.worldRosterOwner(s, p.worldRosterKey), parent);
        assert.equal(p.openingLoan?.endDate, active ? (2005 + term) + '-06-30' : undefined);
      }
      if (s.clubName !== borrower) assert.equal(cm.oppRosterFor(s, borrower).filter(p => p.n === name).length, Number(active));
      assert.deepEqual(market.filter(p => p.name === name).map(p => p.club), active || parent === s.clubName ? [] : [parent], name);
    }
  };
  function summer(s) {
    const result = seasonEnd(s);
    checkTable(result);
    const next = save(start(cm.startNextSeason(save(result.state))));
    assert.equal(next.season, s.season + 1);
    check(next);
    log.summers++;
    return next;
  }
  const moves = { 'Nürnberg': 'Atlético Madrid', 'Atlético Madrid': 'Nürnberg', Troyes: 'Nice', Nice: 'Troyes', Getafe: 'Málaga', 'Málaga': 'Getafe', 'Celta Vigo': 'Lazio', Lazio: 'Celta Vigo' };
  if (alaves) Object.assign(moves, { 'Alavés': 'Osasuna', Osasuna: 'Alavés', Mallorca: 'Barcelona', Barcelona: 'Mallorca' });
  if (cadiz || alaves) Object.assign(moves, { 'Cádiz': 'Real Betis', 'Real Betis': 'Cádiz', Valencia: 'Cádiz' });
  if (troyes || cadiz || alaves) Object.assign(moves, { PSG: 'Troyes', Nantes: 'Troyes', Monaco: 'Troyes' });
  for (const club of [...Object.keys(moves), 'Arsenal']) {
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('2005 loan|' + club);
    let s = save(game.turnOnNoSack(start(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings))));
    check(s);
    for (let i = 0; i < 6; i++) {
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!tick.blocked);
      s = tick.state;
    }
    check(save(s));
    if (moves[club]) {
      const joined = save(acceptJob(game, structuredClone(s), moves[club]));
      assert.equal(joined.clubName, moves[club]);
      check(joined);
      summer(joined);
      log.jobs++;
    }
    const next = summer(s);
    if (club === 'Nürnberg' || club === 'Atlético Madrid') {
      const joined = save(acceptJob(game, structuredClone(next), moves[club]));
      assert.equal(joined.clubName, moves[club]);
      check(joined);
      summer(joined);
      summer(next);
      log.jobs++;
    }
    if (club === 'Arsenal') {
      const card = cm.buildMarket(next).find(p => p.name === 'Florian Boucansaud');
      assert.equal(card.club, 'Nice');
      const bought = save(cm.buyPlayer(next, card));
      assert.equal(game.worldRosterOwner(bought, card.worldRosterKey), club);
      assert.equal(bought.squad.filter(p => p.name === card.name && !p.onLoan).length, 1);
      assert.equal(cm.buyPlayer(bought, card), null);
      log.transfers++;
    }
  }
  if (alaves) {
    assert.equal(log.summers, 41);
    assert.equal(log.jobs, 20);
  } else if (cadiz) {
    assert.equal(log.summers, 33);
    assert.equal(log.jobs, 16);
  } else if (troyes) {
    assert.equal(log.summers, 27);
    assert.equal(log.jobs, 13);
  } else {
    assert.equal(log.summers, 21);
    assert.equal(log.jobs, 10);
  }
  assert.equal(log.transfers, 1);
  console.log('2005 opening loans', log);
}

const autumnLoans = {
  all: [['Nicola Leali', 'Juventus', 'Frosinone'], ['Emiliano Velázquez', 'Atlético Madrid', 'Getafe'],
    ['Raúl Albentosa', 'Derby County', 'Málaga']], settings: { ...rules, historicalRoster: 20150902, historicalTransferCover: 1 },
};

// Keep the board active and accept the first valid offer after dismissal.
export function checkLoanCareers({ game, storage, reopen, hash, newcastle = false, eibar = false, valladolid = false, getafe = false, winter = false, defences = false, autumn = false, september = false, opening05 = false, troyes = false, cadiz = false, nancy = false, alaves = false, treviso = false, kaiserslautern = false, westHam = false, getafe05 = false, racing05 = false }, promoted = false, pairings = false) {
  const madridLoans = [...alavesLoans05, ...trevisoLoans05, ['Jaime Gavilán', 'Valencia', 'Getafe']];
  const { all: registrations, settings } = racing05
    ? { all: [...madridLoans, ['Antoñito', 'Sevilla', 'Racing Santander']], settings: racingEdition05 }
    : getafe05 ? { all: madridLoans, settings: getafeEdition05 }
    : westHam ? { all: [...alavesLoans05, ...trevisoLoans05], settings: londonEdition05 }
    : opening05 ? edition05(cadiz, troyes, nancy, alaves, treviso, kaiserslautern) : september ? {
    all: [['Maximiliano Pellegrino', 'Atalanta', 'Cesena'], ['Xavi Torres', 'Málaga', 'Levante']],
    settings: { ...rules, historicalRoster: 20100902, historicalTransferCover: 1 },
  } : autumn ? autumnLoans : valladolid || getafe
    ? { all: [...loanScenario(false, false, false, true).all, ['Jota', 'Benfica', 'Valladolid'], ...(getafe ? getafeLoans : [])],
        settings: winter ? winterSettings : getafe ? getafeEdition : { ...latest, latestRosters: false, roster2020: 2020103107 } }
    : loanScenario(promoted, pairings, newcastle, eibar);
  if (defences) {
    assert.ok(winter && !januaryEdition);
    registrations.push(['Nico Schlotterbeck', 'Freiburg', 'Union Berlin']);
  }
  const starts = racing05 ? ['Racing Santander', 'Sevilla', 'Espanyol', 'Birmingham City', 'Celta Vigo', 'Valencia', 'Atlético Madrid']
    : getafe05 ? ['Getafe', 'Málaga', 'Valencia', 'Atlético Madrid', 'Real Betis', 'Mallorca', 'West Ham']
    : westHam ? ['West Ham', 'Arsenal', 'Coventry City', 'Manchester United', 'Racing Santander', 'Charlton Athletic', 'Portsmouth']
    : kaiserslautern ? ['Kaiserslautern', 'Schalke 04', 'Köln', 'Nürnberg', 'Treviso', 'Lazio', 'Udinese']
    : treviso ? ['Treviso', 'Udinese', 'Lazio', 'Inter Milan', 'AC Milan', 'Alavés', 'Celta Vigo']
    : alaves ? ['Alavés', 'Osasuna', 'Mallorca', 'Barcelona', 'Celta Vigo', 'Málaga', 'Real Betis']
    : nancy ? ['Nancy', 'AC Ajaccio', 'Rennes', 'Cádiz', 'Troyes', 'Valencia', 'Real Betis']
    : cadiz ? ['Cádiz', 'Real Betis', 'Valencia', 'Racing Santander', 'Troyes', 'Ascoli', 'Köln']
    : opening05 ? ['Troyes', 'Cádiz', 'Ascoli', 'Köln', 'Liverpool', 'Getafe', 'Celta Vigo']
    : september ? ['Cesena', 'Levante', 'Málaga', 'Blackpool', 'Arles-Avignon', 'St. Pauli', 'Zaragoza']
    : autumn ? ['Frosinone', 'Juventus', 'Málaga', 'Getafe', 'Atlético Madrid', 'Eintracht Frankfurt', 'Chelsea']
    : defences ? ['Freiburg', 'Union Berlin', 'Mainz', 'Wolfsburg', 'Lille', 'Genoa', 'Cagliari']
    : winter ? ['Getafe', 'Manchester City', 'Atlético Madrid', 'Arsenal', 'Watford', 'Chelsea', 'Valencia']
    : getafe ? ['Getafe', 'Levante', 'Granada', 'Alavés', 'Watford', 'Chelsea', 'Valencia']
    : valladolid ? ['Valladolid', 'Manchester City', 'Getafe', 'Huesca', 'Barcelona']
    : eibar ? ['Eibar', 'Sevilla', 'Real Sociedad', 'Valladolid', 'Lazio']
    : newcastle ? ['Newcastle', 'Eibar', 'Alavés', 'Gladbach', 'Inter Milan', 'Eintracht Frankfurt']
    : pairings ? ['Spezia', 'Sampdoria', 'Angers', 'Huesca', 'Elche', 'Benevento', 'Crotone'] : promoted ? ['Cádiz', 'Crotone', 'Napoli', 'Torino'] : ['Sheffield United', 'Granada', 'Celta Vigo'];
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, seasons: 0, reviews: 0, hires: 0, offers: 0, matches: 0 };
  const record = s => [s.roster2020, s.historicalRoster, s.historicalTransferCover, s.eraId, s.season, s.table, s.resultLog, s.worldSeed, s.history, s.sacked, s.wilderness];
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  function save(s) {
    if (opening05) {
      if (westHam || getafe05 || racing05) {
        assert.equal(s.historicalRoster, racing05 ? 20050911 : getafe05 ? 20050910 : 20050909);
        if (s.season === 1) assert.ok([0, 1, 2, 3].includes(s.westHamReturns05));
        else assert.equal(s.westHamReturns05, undefined);
      } else if (kaiserslautern) assert.equal(s.historicalRoster, 20050908);
      else if (treviso) assert.equal(s.historicalRoster, 20050907);
      else if (alaves) assert.equal(s.historicalRoster, 20050906);
      else if (nancy) assert.equal(s.historicalRoster, 20050905);
      else if (cadiz) assert.equal(s.historicalRoster, 20050904);
      else if (troyes) assert.equal(s.historicalRoster, 20050903);
      else assert.equal(s.historicalRoster, 20050902);
      assert.equal(s.historicalTransferCover, 1);
    } else if (september) {
      assert.equal(s.historicalRoster, 20100902);
      assert.equal(s.historicalTransferCover, 1);
    } else if (autumn) {
      assert.equal(s.historicalRoster, 20150902);
      assert.equal(s.historicalTransferCover, 1);
    } else if (winter) {
      if (januaryEdition) assert.equal(s.roster2020, 2020103109);
      else assert.equal(s.roster2020, 2020103110);
      if (s.season > 1) assert.equal(s.januaryReturns20, undefined);
    } else if (getafe) assert.equal(s.roster2020, 2020103108);
    else if (valladolid) assert.equal(s.roster2020, 2020103107);
    else if (eibar) assert.equal(s.roster2020, 2020103106);
    else if (newcastle) assert.equal(s.roster2020, 2020103105);
    else if (pairings) assert.equal(s.roster2020, 2020103103);
    else if (promoted) assert.equal(s.roster2020, 2020103102);
    else assert.equal(s.roster2020, 20201031);
    assert.ok(!s.startOptions?.noSack);
    assert.equal(s.squad.length, new Set(s.squad.map(p => p.id)).size);
    const all = s.squad.concat((s.loanedOut ?? []).map(l => l.player));
    const deals = (racing05 || getafe05 || westHam || treviso || kaiserslautern) && s.trevisoKeepers === 'completed'
      ? [...registrations.filter(([name]) => name !== 'Samir Handanović'),
        ['Samir Handanović', 'Udinese', 'Lazio'], ['Matteo Sereni', 'Lazio', 'Treviso']] : registrations;
    for (const [name, parent, borrower] of deals) {
      const rows = all.filter(p => p.name === name);
      assert.ok(rows.length <= 1, name);
      if (((september && name === 'Xavi Torres') || (opening05 && name === 'Javier Pinola')) && s.season === 2) {
        if (borrower === s.clubName && !s.sacked) assert.equal(rows[0]?.loanFrom, parent);
      } else if (s.season > 1) assert.ok(rows.every(p => !p.openingLoan), name);
      if (s.season === 1 && borrower === s.clubName && !s.sacked) assert.equal(rows[0]?.loanFrom, parent);
    }
    const before = hash(record(s));
    const out = reopen(s, log);
    assert.equal(hash(record(out)), before);
    return out;
  }
  for (const club of starts) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('150|career-' + club);
    let s = save(start(cm.startCareer(club, opening05 ? 'era2005' : september ? 'era2010' : autumn ? 'era2015' : 'era2020', undefined, undefined, undefined, undefined,
      autumn || september || opening05 ? settings : { ...settings, faCupClock: 1 })));
    for (let year = 1; year <= 8; year++) {
      assert.equal(s.season, year);
      if (opening05) assert.equal(cm.worldYear(s), 2004 + year);
      else if (september) assert.equal(cm.worldYear(s), 2009 + year);
      else if (autumn) assert.equal(cm.worldYear(s), 2014 + year);
      else assert.equal(cm.worldYear(s), 2019 + year);
      assert.ok(!s.sacked && !s.wilderness);
      const archived = s.history.map(h => [h.season, h.club, h.points, h.champion]);
      let completed = false;
      for (let i = 0; i < 170 && !s.sacked; i++) {
        const t = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!t.blocked, t.blocked);
        s = t.state;
        if (t.kind === 'seasonOver') {
          assert.equal(s.week, s.calendar.length);
          s = cm.finishSeason(s).state;
          completed = true;
          log.reviews++;
          break;
        }
        if (t.report?.competition === 'league') log.matches++;
        if (i % 12 === 6) s = save(s);
      }
      assert.ok(s.sacked || completed);
      s = save(s);
      if (year === 1) console.log(club, s.squad.filter(p => p.openingLoan).map(p => [p.name, p.apps]));
      if (s.sacked) {
        let out = save(cm.enterWilderness(s));
        assert.ok(out.sacked);
        for (let i = 0; i < 12 && !out.wilderness.offers.length; i++) out = save(cm.wildernessWeek(out));
        const [offer] = out.wilderness.offers;
        assert.ok(offer && offer.club !== s.clubName);
        log.offers += out.wilderness.offers.length;
        assert.equal(cm.acceptWildernessJob(out, s.clubName), null);
        s = cm.acceptWildernessJob(out, offer.club);
        assert.equal(s.clubName, offer.club);
        assert.equal(cm.acceptWildernessJob(s, offer.club), null);
        log.hires++;
      } else s = cm.startNextSeason(s);
      s = save(start(s));
      assert.equal(s.season, year + 1);
      assert.ok(s.table.some(t => t.club === s.clubName));
      assert.deepEqual(s.history.slice(0, archived.length).map(h => [h.season, h.club, h.points, h.champion]), archived);
      log.seasons++;
    }
  }
  if (autumn || september || opening05) assert.equal(log.seasons, 56);
  else if (getafe) assert.equal(log.seasons, 56);
  else if (valladolid || eibar) assert.equal(log.seasons, 40);
  else if (newcastle) assert.equal(log.seasons, 48);
  else if (pairings) assert.equal(log.seasons, 56);
  else if (promoted) assert.equal(log.seasons, 32);
  else assert.equal(log.seasons, 24);
  assert.ok(log.hires && log.reviews);
  console.log(opening05 ? '2005 loan careers' : september ? '2010 loan careers' : autumn ? '2015 loan careers' : '2020 loan careers', log);
}

export function checkCityMove(game, s, save) {
  const club = 'Manchester City';
  for (let i = 0; i < 6; i++) {
    const tick = game.cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!tick.blocked);
    s = tick.state;
  }
  const joined = save(acceptJob(game, s, club));
  assert.equal(joined.clubName, club);
  assert.ok(joined.eflSummer);
  assert.deepEqual(joined.eflSummer, s.eflSummer);
  const corrupt = { ...joined, eflSummer: undefined };
  assert.equal(game.cm.loadCareer(JSON.stringify(corrupt)), null);
  return joined;
}

export function acceptedApplication(game, s, club) {
  const { cm } = game;
  const league = cm.worldLeagueDefs(s).find(l => l.clubs.includes(club)).id;
  const open = { club, league, tier: 3, season: s.season, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
  const jobHunt = { open, cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null };
  return { ...s, jobHunt };
}

export function acceptJob(game, s, club) {
  const joined = game.joinClubNow(acceptedApplication(game, s, club));
  assert.ok(joined, club);
  return joined;
}

// Start on both sides, change jobs on a separate branch, then play to the summer.
export function checkOpeningLoans({ game, storage, reopen, checkTable, seasonEnd, newcastle = false, eibar = false, autumn = false }, promoted = false, pairings = false) {
  const { selected, all, settings } = autumn ? { ...autumnLoans, selected: autumnLoans.all }
    : loanScenario(promoted, pairings, newcastle, eibar);
  const signings = [];
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, jobs: 0, summers: 0, transfers: 0 };
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const save = s => reopen(s, log);
  function check(s) {
    if (autumn) {
      assert.equal(s.historicalRoster, 20150902);
      assert.equal(s.historicalTransferCover, 1);
    } else if (eibar) assert.equal(s.roster2020, 2020103106);
    else if (newcastle) assert.equal(s.roster2020, 2020103105);
    else if (pairings) assert.equal(s.roster2020, 2020103103);
    else if (promoted) assert.equal(s.roster2020, 2020103102);
    else assert.equal(s.roster2020, 20201031);
    const market = cm.buildMarket(s);
    if (eibar && s.clubName === 'Eibar') {
      const player = 'Álvaro Tejero';
      assert.equal((s.loanedOut ?? []).filter(l => l.player.name === player && l.club === 'Real Zaragoza').length, Number(s.season === 1));
      assert.equal(s.squad.filter(p => p.name === player).length, Number(s.season > 1));
    }
    for (const [name, owner, club] of all) {
      const first = s.season === 1;
      const rows = team => team === s.clubName ? s.squad.filter(p => p.name === name)
        : cm.oppRosterFor(s, team).filter(p => p.n === name);
      const playing = rows(first ? club : owner);
      assert.equal(playing.length, 1, name);
      assert.equal(rows(first ? owner : club).length, 0, name);
      assert.equal(game.worldRosterOwner(s, playing[0].worldRosterKey), owner);
      if (s.clubName === owner) assert.equal((s.loanedOut ?? []).filter(l => l.player.name === name).length, Number(first));
      if (s.clubName === (first ? club : owner)) {
        assert.equal(!!playing[0].openingLoan, first);
        assert.equal(!!playing[0].onLoan, first);
      }
      assert.deepEqual(market.filter(p => p.name === name).map(p => p.club), first || s.clubName === owner ? [] : [owner]);
    }
  }
  for (const team of new Set(['Arsenal', ...selected.flatMap(d => d.slice(1))])) {
    if (external.has(team)) continue;
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('150|summer-' + team);
    let s = save(game.turnOnNoSack(start(cm.startCareer(team, autumn ? 'era2015' : 'era2020', undefined, undefined, undefined, undefined, settings))));
    check(s);
    for (let i = 0; i < 180; ++i) {
      const entry = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!entry.blocked);
      s = entry.state;
      if (entry.kind === 'seasonOver') {
        const result = cm.finishSeason(s);
        checkTable(result);
        s = save(result.state);
        break;
      }
      if (i % 12 === 4) { s = save(s); check(s); }
      if (i !== 5) continue;
      for (const [, owner, borrower] of selected) {
        if (external.has(owner)) continue;
        if (team !== owner && team !== borrower) continue;
        const club = team === owner ? borrower : owner;
        const joined = save(acceptJob(game, s, club));
        assert.equal(joined.clubName, club);
        check(joined);
        assert.equal(joined.startOptions.noSack, 1);
        const result = seasonEnd(joined);
        checkTable(result);
        const next = save(start(cm.startNextSeason(save(result.state))));
        assert.equal(next.season, 2);
        check(next);
        log.jobs++;
      }
    }
    s = save(start(cm.startNextSeason(s)));
    assert.equal(s.season, 2);
    check(s);
    log.summers++;
    if (team === 'Napoli') {
      // Arsenal cannot sign him from Chelsea. A non-rival can buy him or
      // take a fresh loan without losing his documented centre-back role.
      const card = cm.buildMarket(s).find(p => p.name === 'Ethan Ampadu');
      assert.equal(card.club, 'Chelsea');
      for (const [move, owner] of [[cm.buyPlayer, team], [cm.loanIn, 'Chelsea']]) {
        const transfer = move(s, card);
        assert.ok(transfer);
        const settled = save(transfer);
        const p = settled.squad.find(row => row.name === card.name);
        assert.deepEqual(cm.heldPositions(p), ['CDM', 'CB']);
        assert.equal(!!p.onLoan, owner === 'Chelsea');
        assert.equal(game.worldRosterOwner(settled, p.worldRosterKey), owner);
      }
    }
    if (team === 'Arsenal') for (const [name, owner] of selected) {
      const card = cm.buildMarket(s).find(p => p.name === name);
      const deal = cm.buyPlayer(s, card);
      if (owner === 'Chelsea') {
        assert.match(cm.transferApproach(s, card).refusal, /won't join Arsenal from a rival/);
        assert.equal(deal, null);
        continue;
      }
      assert.ok(deal, name);
      const bought = save(deal);
      assert.equal(game.worldRosterOwner(bought, card.worldRosterKey), team);
      assert.equal(bought.squad.filter(p => p.name === name).length, 1);
      const signed = bought.squad.find(p => p.name === name);
      if (name === 'Bryan Gil') assert.deepEqual(cm.heldPositions(signed), ['LW', 'RW', 'LM', 'CAM']);
      if (name === 'Álex Pozo') assert.deepEqual(cm.heldPositions(signed), ['RB', 'RW', 'LW', 'RM']);
      if (name === 'Kévin Rodrigues') assert.deepEqual(cm.heldPositions(signed), ['LB', 'LM', 'LW', 'RM']);
      if (name === 'Recio') assert.deepEqual(cm.heldPositions(signed), ['CM', 'CAM', 'LM']);
      if (name === 'Valentino Lazaro') assert.deepEqual(cm.heldPositions(signed), ['RM', 'RB']);
      if (name === 'Yoshinori Muto') assert.deepEqual(cm.heldPositions(signed), ['ST', 'LW', 'RW']);
      if (name === 'Florian Lejeune') assert.deepEqual(cm.heldPositions(signed), ['CB', 'CDM']);
      if (name === 'Sebastiano Luperto') assert.deepEqual(cm.heldPositions(signed), ['CB', 'LB']);
      if (name === 'Koffi Djidji') assert.deepEqual(cm.heldPositions(signed), ['CB', 'RM']);
      if (name === 'Jesús Vallejo') assert.deepEqual(cm.heldPositions(signed), ['CB', 'RB', 'CDM']);
      if (signed.verifiedPositions?.length) signings.push({
        name, id: signed.id, key: cm.SAVE_KEY, save: storage.get(cm.SAVE_KEY), roles: signed.verifiedPositions,
      });
      assert.ok(!cm.oppRosterFor(bought, owner).some(p => p.n === name));
      log.transfers++;
    }
  }
  if (autumn) {
    assert.equal(log.summers, 6);
    assert.equal(log.transfers, 3);
    assert.equal(log.jobs, 4);
  } else if (eibar) {
    assert.equal(log.summers, 4);
    assert.equal(log.transfers, 5);
    assert.equal(log.jobs, 6);
  } else if (newcastle) {
    assert.equal(log.summers, 6);
    assert.equal(log.transfers, 3);
    assert.equal(log.jobs, 6);
  } else if (pairings) {
    assert.equal(log.summers, 3);
    assert.equal(log.transfers, 1);
    assert.equal(log.jobs, 2);
  } else if (promoted) {
    assert.equal(log.summers, 5);
    assert.equal(log.transfers, 4);
    assert.equal(log.jobs, 4);
  } else {
    assert.equal(log.summers, 8);
    assert.equal(log.transfers, 3);
    assert.equal(log.jobs, 8);
  }
  console.log(autumn ? '2015 opening loans' : '2020 opening loans', log);
  return signings;
}

const starts = [
  [2005, 'Borussia Dortmund', 'Tomas Rosicky', 'Jan Koller'],
  [2010, 'Juventus', 'Gianluigi Buffon', 'Giorgio Chiellini'],
  [2015, 'Barcelona', 'Lionel Messi', 'Neymar'],
  [2020, 'Lyon', 'Memphis Depay', 'Houssem Aouar'],
];

// The 2019/20 French top flight ended before the return fixtures.
// Compare the archive independently of the engine's schedule generator.
// Promoted clubs fill absent clubs' slots in the simulated world.
function checkInterruptedFrance(cm, state, key, log) {
  assert.equal(state.historicalFrenchCalendar, 1);
  assert.equal(cm.careerFixtureCoverage(state).key, 'france-2019');
  const archive = JSON.parse(readFileSync('src/test/fixtures/french2019.json', 'utf8'));
  assert.equal(archive.length, 279);
  const field = new Set(state.table.map(r => r.club));
  assert.equal(field.size, 20);
  const rounds = state.calendar.filter(m => m.type === 'league');
  assert.equal(rounds.length, 29, key);
  const scheduled = new Map([...field].map(club => [club, 0]));
  const fixtures = new Set();
  const slots = new Map();
  const sizes = [10,10,10,10,10,10,10,10,10,10,10,9,10,10,9,9,10,10,10,10,3,10,10,10,10,10,10,10,9];
  let index = 0;
  for (const [i, round] of rounds.entries()) {
    assert.equal(round.round, i);
    const pairs = cm.careerRoundPairs(state, i);
    assert.equal(pairs.length, sizes[i], key);
    assert.equal(new Set(pairs.flat()).size, 2 * sizes[i]);
    for (const pair of pairs) {
      const [date, , home, away] = archive[index++];
      assert.equal(date === '2020-01-15', i === 20);
      for (const [slot, club] of [[home, pair[0]], [away, pair[1]]]) {
        assert.ok(field.has(club), club);
        if (field.has(slot)) assert.equal(club, slot, key);
        if (slots.has(slot)) assert.equal(club, slots.get(slot), key);
        slots.set(slot, club);
        scheduled.set(club, scheduled.get(club) + 1);
      }
      fixtures.add(pair.join('|'));
    }
  }
  assert.equal(index, 279);
  assert.equal(fixtures.size, 279);
  assert.equal(new Set(slots.values()).size, 20);
  assert.deepEqual(cm.careerRoundPairs(state, 29), []);
  for (const [slot, club] of slots) {
    assert.equal(scheduled.get(club), ['PSG', 'Strasbourg'].includes(slot) ? 27 : 28, club);
  }
  const count = scheduled.get(state.clubName);
  log.byes += rounds.length - count;
  console.log(key, 'interrupted season', count, 'games from', fixtures.size, 'fixtures');
  return { count, scheduled, fixtures };
}

// A calendar includes every round even if the manager has a bye. Count
// fixtures independently and verify the return leg for every ordered pair.
function checkFixtures(cm, state, key, log) {
  const members = state.table.map(row => row.club);
  assert.equal(new Set(members).size, members.length, key);
  const rounds = state.calendar.filter(m => m.type === 'league');
  const expected = new Set(members.flatMap(home =>
    members.filter(away => away !== home).map(away => JSON.stringify([home, away]))));
  const odd = members.length % 2;
  if (odd) {
    if (state.eraId === 'era2005') {
      assert.equal(cm.careerLeagueOf(state).id, 'national2005', key);
      assert.equal(state.startYear, 2005, key);
    } else if (state.eraId === 'era2010' || state.eraId === 'era2015') {
      // The pyramid keeps the opening edition in the league ID after relegation.
      const year = state.eraId === 'era2010' ? 2010 : 2015;
      assert.equal(cm.careerLeagueOf(state).id, 'national' + year, key);
      assert.equal(state.startYear, year, key);
      assert.equal(state.historicalFrenchPlayoffs, 1, key);
      assert.ok(cm.worldYear(state) >= 2024, key);
      const levels = ['ligue1', 'ligue2', 'national'].map(id => state.leagueOverrides[id + year]);
      assert.deepEqual(levels.map(field => field.length), [18, 18, 17], key);
      assert.equal(new Set(levels.flat()).size, 53, key);
      assert.deepEqual(new Set(members), new Set(levels[2]), key);
      log.nationalSeasons = (log.nationalSeasons ?? 0) + 1;
    } else assert.equal(cm.careerLeagueOf(state).id, 'national2020', key);
    assert.equal(members.length, 17, key);
  }
  assert.equal(rounds.length, 2 * (members.length - 1 + odd), key);
  let count = 0;
  for (const [i, round] of rounds.entries()) {
    assert.equal(round.round, i, key);
    const pairs = cm.careerRoundPairs(state, i);
    const clubs = new Set(pairs.flat());
    assert.equal(pairs.length, Math.floor(members.length / 2), key);
    assert.equal(clubs.size, members.length - odd, key);
    for (const pair of pairs) assert.ok(expected.delete(JSON.stringify(pair)), key + ' ' + pair);
    count += Number(clubs.has(state.clubName));
  }
  assert.equal(expected.size, 0, key);
  assert.equal(count, 2 * (state.table.length - 1), key);
  assert.equal(rounds.length - count, odd ? 2 : 0, key);
  log.byes += rounds.length - count;
  return count;
}

export function checkHistoricalCareers({ game, storage, reopen, seasonEnd, checkTable, hash, kaiserslautern = false, westHam = false, getafe05 = false, racing05 = false, ascoli05 = false, empoli05 = false, bayer05 = false, messina05 = false, siena05 = false, italy05 = false, bundesliga05 = false, france05 = false, brescia10 = false, cesena10 = false, blackpool10 = false, sunderland10 = false, spain10 = false, udinese10 = false, transfers10 = false, bologna10 = false, lasPalmas15 = false, darmstadt15 = false, england15 = false, france15 = false, promotedFrance10 = false, toulouse10 = false, sochaux10 = false, mainz10 = false, german10 = false, bari10 = false }, september05 = false, promoted, nancy05 = false, alaves05 = false, treviso = false) {
  const selected = lasPalmas15 ? [
    [2015, 'Las Palmas', 'Javier Garrido', 'Nabil El Zhar', 'Mubarak Wakaso', 'Willian José', 'Tana'],
    [2015, 'Levante'],
    [2015, 'Norwich City'],
  ] : darmstadt15 ? [
    [2015, 'Darmstadt', 'Sandro Sirigu', 'Luca Caldirola', 'Christian Mathenia', 'Sandro Wagner'],
    [2015, 'Schalke 04', 'Felix Platte'],
    [2015, 'Werder Bremen'],
  ] : england15 ? [
    [2015, 'Arsenal', 'Joel Campbell', 'Gabriel Paulista', 'Alexis Sánchez', 'David Ospina'],
    [2015, 'West Brom', 'Serge Gnabry', 'James McClean', 'Jonny Evans', 'Rickie Lambert'],
  ] : france15 ? [
    [2015, 'GFC Ajaccio', 'Issiaga Sylla', 'Alexandre Coeff', 'Issiar Dia', 'David Ducourtioux'],
    [2015, 'Angers', 'Romain Saïss', 'Pierrick Capelle', 'Thomas Mangani'],
    [2015, 'Nantes', 'Jules Iloki', 'Ermir Lenjani', 'Youssouf Sabaly', 'Adryan'],
  ] : promotedFrance10 ? [
    [2010, 'Brest', 'Johan Martial', "Granddi N'Goyi", 'Mario Lička', 'Paul Baysse'],
    [2010, 'Arles-Avignon', 'Kamel Ghilas', 'Loïc Abenzoar', 'Jean-Alain Fanchone', 'Vincent Planté', 'Rémy Cabella'],
  ] : toulouse10 ? [
    [2010, 'Toulouse', 'Ali Ahamada', 'Xavier Pentecôte', 'Yannis Tafer', 'Federico Santander', 'Adrián Gunino'],
    [2010, 'Lyon'],
  ] : sochaux10 ? [
    [2010, 'Sochaux', 'Carlão', 'Mathieu Peybernes', 'Cédric Bakambu', 'Geoffrey Tulasne'],
  ] : mainz10 ? [
    [2010, 'Mainz', 'Eugen Polanski', 'Lewis Holtby'], [2010, 'Getafe'],
  ] : german10 ? [
    [2010, 'Hannover 96', 'Constant Djakpa', 'Moritz Stoppelkamp', 'Lars Stindl'],
    [2010, 'Nürnberg', 'Juri Judt', 'Jens Hegeler', 'Julian Schieber', 'Mehmet Ekici'],
    [2010, 'St. Pauli', 'Carlos Zambrano', 'Bastian Oczipka', 'Gerald Asamoah'],
    [2010, 'Mainz', 'Lewis Holtby', 'Christian Fuchs', 'Malik Fathi'],
    [2010, 'Köln', 'Mato Jajalo', 'Lukas Podolski', 'Kevin McKenna'],
  ] : bari10 ? [
    [2010, 'Bari', 'Nico Pulzetti', 'Jaime Romero', 'Andrea Raggi', "Marco D'Alessandro"],
  ] : bologna10 ? [
    [2010, 'Bologna', 'Gastón Ramírez', 'Federico Casarini', 'Luca Siligardi', 'Andrea Esposito'],
  ] : transfers10 ? [
    [2010, 'Manchester City', 'Yaya Touré', 'David Silva', 'James Milner', 'Kolo Touré'],
    [2010, 'Valencia', 'Roberto Soldado', 'Aritz Aduriz'],
    [2010, 'Deportivo La Coruña', 'Diego Seoane', 'Manuel Pablo'],
  ] : udinese10 ? [
    [2010, 'Udinese', 'Mauricio Isla', 'Fernando Forestieri', 'Steve Beleck', 'Alexis Sánchez'],
    [2010, 'Chievo Verona', 'Kévin Constant', 'Marco Silvestri', 'Roberto Guana', 'Gelson Fernandes'],
  ] : spain10 ? [
    [2010, 'Racing Santander', 'Henrique', 'Francis Pérez', 'Waldo Ponce', 'Domingo Cisma'],
    [2010, 'Sporting Gijón', 'Alberto Lora', 'Sebastián Eguren', 'Alberto Botía', 'Rafel Sastre'],
  ] : sunderland10 ? [
    [2010, 'Sunderland', 'Danny Welbeck', 'Jordan Henderson', 'Simon Mignolet', 'Titus Bramble'],
  ] : blackpool10 ? [
    [2010, 'Blackpool', 'Luke Varney', 'Keith Southern', 'Charlie Adam', 'Matt Phillips'],
  ] : cesena10 ? [
    [2010, 'Cesena', 'Yuto Nagatomo', 'Gabriele Paonessa', 'Nicolás Gorobsov', 'Odion Ighalo'],
  ] : brescia10 ? [
    [2010, 'Brescia', 'Matteo Sereni', 'Përparim Hetemaj', 'Éder', 'Nicola Leali'],
  ] : france05 ? [
    [2005, 'AC Ajaccio', 'Daouda Jabi', 'Martial Robin', 'Kamel Chafni', 'Stéphane Ziani'],
    [2005, 'Le Mans', 'Laurent Bonnart', 'Yoann Poulard', 'Grégory Cerdan', 'Luigi Lavecchia', 'Davide Chiumiento'],
  ] : bundesliga05 ? [
    [2005, 'Wolfsburg', 'Simon Jentzsch', 'Stefan Schnoor', 'Bojan Neziri', 'Matthias Langkamp'],
    [2005, 'Hertha BSC', 'Gilberto', 'Marko Pantelić'],
  ] : italy05 ? [
    [2005, 'Cagliari', 'Fabián Carini', 'Andrea Capone', 'Nicola Lai', 'Francesco Pisano'],
    [2005, 'Livorno', 'Zé Rodolpho', 'Raffaele Palladino', 'Nikola Lazetić', 'Alessandro Gambadori'],
  ] : siena05 ? [[2005, 'Siena', 'Antonio Mirante', 'Douglas Packer', 'Roberto Nanni', 'Matteo Paro']]
    : messina05 ? [[2005, 'Messina', 'Marco Storari', 'Domenico Giampà', 'Rafael Pereira da Silva', 'Luca Fusco']]
    : bayer05 ? [[2005, 'Bayer Leverkusen', 'Dimitar Berbatov', 'Danko Lazović', 'Clemens Fritz', 'René Adler']]
    : empoli05 ? [[2005, 'Empoli', 'Gianluca Berti', 'Nicola Pozzi', 'Christian Riganò', 'Giorgio Noviello']]
    : ascoli05 ? [[2005, 'Ascoli', 'Massimo Paci', 'Pasquale Foggia', 'Ferdinando Coppola', 'Paul Ramírez']]
    : racing05 ? [[2005, 'Racing Santander', 'Dudu Aouate', 'Toño', 'Óscar Serrano', 'Antoñito', 'Vitolo', 'Felipe Melo']]
    : getafe05 ? [[2005, 'Getafe', 'Dani Güiza', 'Riki', 'Jaime Gavilán', 'Juan Calatayud', 'Nano', 'Rubén Pulido']]
    : westHam ? [[2005, 'West Ham', 'Bobby Zamora', 'Teddy Sheringham', 'David Bellion', 'Jérémie Aliadière', 'Roy Carroll', 'Matt Reed']]
    : kaiserslautern ? [[2005, 'Kaiserslautern', 'Halil Altıntop', 'Hervé Lembi', 'Ingo Hertzsch', 'Boubacar Sanogo', 'Carsten Jancker']]
    : treviso ? [[2005, 'Treviso', 'Samir Handanović', 'Emanuele Filippini', 'Antonio Filippini', 'Carlos Valdez']]
    : alaves05 ? [[2005, 'Alavés', 'John Aloisi', 'Juanito Gutiérrez', 'Mehdi Lacen', 'Nenê', 'Lluís Carreras']]
    : nancy05 ? [[2005, 'Nancy', 'Michaël Chrétien', 'Jonathan Brison', 'Éli Kroupi', 'Monsef Zerka', 'Olivier Sorin']]
    : promoted === 'Cádiz' ? [[2020, 'Cádiz', 'David Gil', 'Jeremías Ledesma', 'Marcos Mauro']]
    : promoted === 'Crotone' ? [[2020, 'Crotone', 'Alex Cordaz', 'Lisandro Magallán', 'Luca Marrone']]
    : september05 ? [
    [2005, 'Wigan Athletic', 'Arjan de Zeeuw', 'Stéphane Henchoz'],
    [2005, 'Cagliari', 'Francesco Bega', 'Michele Canini'],
  ] : starts;
  const prior10 = brescia10 ? 20100903 : cesena10 ? 20100904 : blackpool10 ? 20100905 : sunderland10 ? 20100906 : spain10 ? 20100907 : udinese10 ? 20100908 : transfers10 ? 20100909 : null;
  const settings = prior10 ? { ...latest, latestRosters: false, historicalRoster: prior10, historicalTransferCover: 1 }
    : bologna10 ? { ...latest, latestRosters: false, historicalRoster: 20100910, historicalTransferCover: 1 }
    : bari10 ? { ...latest, latestRosters: false, historicalRoster: 20100911, historicalTransferCover: 1 }
    : german10 ? { ...latest, latestRosters: false, historicalRoster: 20100912 }
    : mainz10 ? { ...latest, latestRosters: false, historicalRoster: 20100913, historicalTransferCover: 1 }
    : sochaux10 ? { ...latest, latestRosters: false, historicalRoster: 20100914, historicalTransferCover: 1 }
    : toulouse10 ? { ...latest, latestRosters: false, historicalRoster: 20100915, historicalTransferCover: 1 }
    : france15 ? { ...latest, latestRosters: false, historicalRoster: 20150903, historicalTransferCover: 1 }
    : england15 ? { ...latest, latestRosters: false, historicalRoster: 20150904, historicalTransferCover: 1 }
    : darmstadt15 ? { ...latest, latestRosters: false, historicalRoster: 20150905, historicalTransferCover: 1 }
    : lasPalmas15 || promotedFrance10 || france05 ? latest : bundesliga05 ? bundesligaEdition05 : italy05 ? italyEdition05 : siena05 ? sienaEdition05 : messina05 ? messinaEdition05 : bayer05 ? bayerEdition05 : empoli05 ? empoliEdition05 : ascoli05 ? ascoliEdition05 : racing05 ? racingEdition05 : getafe05 ? getafeEdition05 : westHam ? londonEdition05 : kaiserslautern ? germanEdition05 : treviso ? trevisoEdition05 : alaves05 ? alavesEdition05 : nancy05 ? nancyEdition05 : promoted ? promotedEdition : september05 ? { ...latest, latestRosters: false, historicalRoster: 200509 } : rules;
  const { cm } = game;
  const kickoff = state => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...state, worldRatingSeason: state.season }));
  const records = s => s.history.map(h => [h.season, h.club, h.points, h.position, h.leagueId, h.leagueSize, h.trophies]);
  const years = 22;
  function run([start, club, ...names]) {
    const era = 'era' + start;
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('historical-career|' + start + '|' + club);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let s = game.turnOnNoSack(kickoff(cm.startCareer(club, era, undefined, undefined, undefined, undefined, settings)));
    assert.ok(s);
    for (const name of names) assert.equal(s.squad.filter(p => p.name === name).length, 1, name);
    const log = { club, start, years, reloads: 0, peakChars: 0, league: 0, byes: 0, checks: 0 };
    const history = [], results = [];
    for (let i = 0; i < years; i++) {
      const key = club + ' ' + (start + i);
      console.log('Checking season', key);
      if (september05) assert.equal(s.historicalRoster, 200509, key);
      if (lasPalmas15) {
        assert.equal(s.historicalRoster, 20150906, key);
        if (i < 2) {
          for (const [name, parent] of [['Mubarak Wakaso', 'Rubin Kazan'], ['Willian José', 'Deportivo Maldonado']]) {
            const loan = s.squad.filter(p => p.name === name && p.openingLoan);
            assert.equal(loan.length, Number(!i && club === 'Las Palmas'), key);
            if (loan.length) {
              assert.equal(loan[0].loanFrom, parent, key);
              assert.equal(loan[0].openingLoan.endDate, '2016-06-30', key);
            }
            assert.equal(cm.worldRosterFor(s, parent).filter(p => p.n === name).length, i, key);
            assert.equal(cm.worldRosterFor(s, 'Las Palmas').filter(p => p.n === name).length, 1 - i, key);
          }
        }
        if (!i) {
          for (const [name, previous] of [['Nabil El Zhar', 'Levante'], ['Javier Garrido', 'Norwich City']]) {
            assert.equal(cm.worldRosterFor(s, previous).filter(p => p.n === name).length, 0, key);
            assert.equal(cm.worldRosterFor(s, 'Las Palmas').filter(p => p.n === name).length, 1, key);
            assert.equal(s.squad.filter(p => p.name === name).length, Number(club === 'Las Palmas'), key);
          }
        }
      }
      if (darmstadt15) {
        assert.equal(s.historicalRoster, 20150905, key);
        assert.equal(s.februaryReturns15, i ? undefined : 0, key);
        const loan = s.squad.filter(p => p.openingLoan);
        const away = s.loanedOut.filter(l => l.player.openingLoan);
        const name = i === 0 ? 'Luca Caldirola' : 'Felix Platte';
        assert.deepEqual(loan.map(p => p.name), club === 'Darmstadt' && i < 2 ? [name] : [], key);
        assert.deepEqual(away.map(l => l.player.name), (i === 0 && club === 'Werder Bremen')
          || (i === 1 && club === 'Schalke 04') ? [name] : [], key);
        if (i === 1 && club === 'Werder Bremen') assert.equal(s.squad.filter(p => p.name === 'Luca Caldirola').length, 1);
        if (i === 2 && club === 'Schalke 04') assert.equal(s.squad.filter(p => p.name === 'Felix Platte').length, 1);
      }
      if (england15) {
        assert.equal(s.historicalRoster, 20150904, key);
        assert.equal(s.februaryReturns15, i ? undefined : 0, key);
        const west = club === 'West Brom';
        assert.deepEqual(s.squad.filter(p => p.openingLoan).map(p => p.name), !i && west ? ['Serge Gnabry'] : [], key);
        if (!i) assert.equal(s.squad.filter(p => !p.generated && !p.isYouth).length, west ? 21 : 23, key);
      }
      if (france15) {
        assert.equal(s.historicalRoster, 20150903, key);
        const loans = club === 'GFC Ajaccio' ? ['Alexandre Coeff', 'Issiaga Sylla']
          : club === 'Nantes' ? ['Adryan', 'Ermir Lenjani', 'Youssouf Sabaly'] : [];
        assert.deepEqual(s.squad.filter(p => p.openingLoan).map(p => p.name).sort(), i ? [] : loans, key);
        if (!i) assert.equal(s.squad.filter(p => !p.generated && !p.isYouth).length, club === 'GFC Ajaccio' ? 21 : 23);
      }
      if (promotedFrance10) {
        assert.equal(s.historicalRoster, 20100916, key);
        const loans = club === 'Brest' ? ["Granddi N'Goyi", 'Johan Martial'] : ['Jean-Alain Fanchone',
          'Johnathan', 'Kamel Ghilas', 'Loïc Abenzoar', 'Rémy Cabella', 'Vincent Planté', 'Yann Kermorgant'];
        assert.deepEqual(s.squad.filter(p => loans.includes(p.name) && p.openingLoan).map(p => p.name).sort(),
          !i ? loans : [], key);
        if (!i) assert.equal(s.squad.filter(p => !p.generated && !p.isYouth).length, club === 'Brest' ? 25 : 27);
        assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
      }
      if (toulouse10) {
        assert.equal(s.historicalRoster, 20100915, key);
        const loans = ['Adrián Gunino', 'Federico Santander', 'Yannis Tafer'];
        assert.deepEqual(s.squad.filter(p => loans.includes(p.name) && p.openingLoan).map(p => p.name).sort(),
          !i && club === 'Toulouse' ? loans : [], key);
        if (!i && club === 'Lyon') assert.equal(s.loanedOut.filter(l => l.player.name === 'Yannis Tafer').length, 1);
        if (!i && club === 'Toulouse') assert.equal(s.squad.length, 23);
        assert.ok(s.squad.filter(p => p.name === 'Wissam Ben Yedder').length <= 1);
      }
      if (sochaux10) {
        assert.equal(s.historicalRoster, 20100914, key);
        if (!i) {
          assert.equal(s.squad.filter(p => !p.generated && !p.isYouth).length, 26, key);
          assert.equal(s.squad.filter(p => p.openingLoan).length, 0, key);
          assert.deepEqual(s.squad.find(p => p.name === 'Carlão').verifiedPositions, ['CB', 'CM', 'LM', 'RM']);
        }
      }
      if (mainz10) {
        assert.equal(s.historicalRoster, 20100913, key);
        assert.equal(s.mainzDeal, i ? undefined : 'scheduled', key);
        if (!i) {
          assert.equal(s.squad.filter(p => p.name === 'Eugen Polanski' && p.onLoan).length, Number(club === 'Mainz'));
          assert.equal(s.loanedOut.filter(l => l.player.name === 'Eugen Polanski').length, Number(club === 'Getafe'));
        }
      }
      if (german10) {
        assert.equal(s.historicalRoster, 20100912, key);
        const expected = !i ? { 'Hannover 96': 1, Mainz: 5, Nürnberg: 3, Köln: 1, 'St. Pauli': 4 }[club]
          : Number(i === 1 && ['Nürnberg', 'St. Pauli'].includes(club));
        assert.equal(s.squad.filter(p => p.openingLoan).length, expected, key);
        if (!i) assert.ok(s.squad.every(p => !p.generated && !p.isYouth), key);
        if (i === 1 && expected) assert.equal(s.squad.find(p => p.openingLoan).name,
          club === 'Nürnberg' ? 'Jens Hegeler' : 'Carlos Zambrano', key);
      }
      if (bari10) {
        assert.equal(s.historicalRoster, 20100911, key);
        assert.equal(s.bariExchange, i ? undefined : 'scheduled', key);
        if (!i) {
          assert.equal(s.squad.length, 30);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.equal(s.squad.filter(p => p.openingLoan).length, 6);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (bologna10) {
        assert.equal(s.historicalRoster, 20100910, key);
        if (!i) {
          assert.equal(s.squad.length, 28);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.equal(s.squad.filter(p => p.openingLoan).length, 4);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (transfers10) {
        assert.equal(s.historicalRoster, 20100909, key);
        if (!i) {
          const gone = club === 'Manchester City' ? ['Martin Petrov', 'Stephen Ireland', 'Benjani']
            : club === 'Valencia' ? ['Nikola Zigic', 'Alexis Ruano', 'Carlos Marchena'] : ['Filipe Luís'];
          assert.ok(s.squad.every(p => !gone.includes(p.name)), key);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (udinese10) {
        assert.equal(s.historicalRoster, 20100908, key);
        const home = s.clubName === 'Udinese';
        if (!i) {
          assert.equal(s.squad.length, home ? 28 : 29, key);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.equal(s.squad.filter(p => p.openingLoan).length, home ? 0 : 5, key);
          assert.equal(s.loanedOut.length, home ? 5 : 0, key);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (spain10) {
        assert.equal(s.historicalRoster, 20100907, key);
        const racing = s.clubName === 'Racing Santander';
        if (!i) {
          assert.equal(s.squad.length, racing ? 24 : 25, key);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.equal(s.squad.filter(p => p.openingLoan).length, racing ? 4 : 0, key);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (sunderland10) {
        assert.equal(s.historicalRoster, 20100906, key);
        if (!i) {
          assert.equal(s.squad.length, 29, key);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.equal(s.squad.filter(p => p.openingLoan).length, 4);
          assert.deepEqual(s.loanedOut.map(l => l.player.name), ['Nyron Nosworthy']);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (blackpool10) {
        assert.equal(s.historicalRoster, 20100905, key);
        if (!i) {
          assert.equal(s.squad.length, 30, key);
          assert.ok(s.squad.every(p => !p.isYouth && !p.generated));
          assert.deepEqual(s.squad.filter(p => p.openingLoan).map(p => p.name), ['Luke Varney']);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (cesena10) {
        assert.equal(s.historicalRoster, 20100904, key);
        if (!i) {
          assert.equal(s.squad.length, 27, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
          assert.equal(s.squad.filter(p => p.openingLoan).length, 11, key);
        } else {
          assert.ok(s.squad.every(p => !p.openingLoan), key);
          assert.equal(s.cesenaReturns10, undefined, key);
        }
      }
      if (brescia10) {
        assert.equal(s.historicalRoster, 20100903, key);
        if (!i) {
          assert.equal(s.squad.length, 27, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && !p.openingLoan));
        }
      }
      if (france05) {
        assert.equal(s.historicalRoster, 20050919, key);
        const corsica = club === 'AC Ajaccio';
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : corsica ? 1 : 2, key);
        if (!i) {
          assert.equal(s.squad.length, corsica ? 28 : 27, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
        }
      }
      if (bundesliga05) {
        assert.equal(s.historicalRoster, 20050918, key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 1, key);
        if (!i) {
          assert.equal(s.squad.length, club === 'Wolfsburg' ? 25 : 29, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && p.name !== 'Christopher Lamprecht'));
        }
        if (i === 1) assert.ok(s.squad.every(p => p.name !== 'Marko Pantelić' && p.name !== 'Bojan Neziri'));
      }
      if (italy05) {
        assert.equal(s.historicalRoster, 20050917, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : club === 'Cagliari' ? 1 : 6, key);
        if (!i) {
          assert.equal(s.squad.length, club === 'Cagliari' ? 24 : 27, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
          if (club === 'Livorno') assert.deepEqual(s.loanedOut.map(l => l.club).sort(), ['Ascoli', 'Lazio', 'Reggina']);
        }
      }
      if (siena05) {
        assert.equal(s.historicalRoster, 20050916, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i === 0 ? 7 : i === 1 ? 1 : 0, key);
        if (!i) {
          assert.equal(s.squad.length, 26, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && p.name !== 'Jonathan Bachini'));
          assert.equal(s.loanedOut.filter(l => l.player.name === 'Francesco Cozza').length, 1);
        }
      }
      if (messina05) {
        assert.equal(s.historicalRoster, 20050915, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 4, key);
        if (!i) {
          assert.equal(s.squad.length, 26, key);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
        }
      }
      if (bayer05) {
        assert.equal(s.historicalRoster, 20050914, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 1, key);
        if (!i) {
          assert.equal(s.squad.length, 24);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && p.name !== 'Landon Donovan'));
          assert.equal(s.squad.find(p => p.name === 'Danko Lazović').loanFrom, 'Feyenoord');
        }
      }
      if (empoli05) {
        assert.equal(s.historicalRoster, 20050913, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 2, key);
        if (!i) {
          assert.equal(s.squad.length, 23);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && p.name !== 'Pasquale Foggia'));
          assert.equal(s.loanedOut.filter(l => l.club === 'Ascoli' && l.player.name === 'Pasquale Foggia').length, 1);
        }
      }
      if (ascoli05) {
        assert.equal(s.historicalRoster, 20050912, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 9, key);
        if (!i) {
          assert.equal(s.squad.length, 28);
          assert.equal(cm.squadPlacesUsed(s), 29);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth && p.name !== 'Abel Aguilar'));
        }
      }
      if (racing05) {
        assert.equal(s.historicalRoster, 20050911, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 1, key);
        if (!i) {
          assert.equal(s.squad.length, 22);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
          assert.equal(s.squad.find(p => p.name === 'Antoñito').loanFrom, 'Sevilla');
        }
      }
      if (getafe05) {
        assert.equal(s.historicalRoster, 20050910, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 2, key);
        if (!i) {
          assert.equal(s.squad.length, 23);
          assert.ok(s.squad.every(p => !p.generated && !p.isYouth));
          assert.equal(s.squad.find(p => p.name === 'Jaime Gavilán').loanFrom, 'Valencia');
          assert.equal(s.squad.find(p => p.name === 'Juan Calatayud').loanFrom, 'Málaga');
        }
      }
      if (westHam) {
        assert.equal(s.historicalRoster, 20050909, key);
        assert.equal(s.westHamReturns05, i ? undefined : 0, key);
        if (!i) {
          assert.equal(s.squad.length, 30);
          assert.equal(s.squad.filter(p => p.openingLoan).length, 2);
          assert.equal(s.loanedOut.find(l => l.player.name === 'Stephen Bywater').club, 'Coventry City');
        }
      }
      if (kaiserslautern) {
        assert.equal(s.historicalRoster, 20050908, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        if (!i) {
          assert.equal(s.squad.length, 27);
          assert.equal(s.squad.filter(p => p.generated || p.isYouth || p.openingLoan).length, 0);
        }
        for (const [name, position] of [['Halil Altıntop', 'ST'], ['Hervé Lembi', 'RB'], ['Ingo Hertzsch', 'RB']]) {
          const original = s.squad.find(p => !p.generated && !p.isYouth && p.name === name);
          if (original) assert.ok(original.verifiedPositions?.includes(position), key + ' ' + name);
        }
      }
      if (treviso) {
        assert.equal(s.historicalRoster, 20050907, key);
        assert.equal(s.trevisoKeepers, i ? undefined : 'scheduled', key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i ? 0 : 6, key);
        if (!i) assert.equal(s.squad.filter(p => !p.generated && !p.isYouth).length, 28);
      }
      if (alaves05) {
        assert.equal(s.historicalRoster, 20050906, key);
        if (!i) {
          assert.equal(s.squad.filter(p => !p.isYouth && !p.generated).length, 26);
          assert.ok(!s.squad.some(p => p.name === 'Pape Sarr'));
        }
        for (const [name, roles] of [['Edu Alonso', ['RB']], ['Juanito Gutiérrez', ['CB']], ['Lluís Carreras', ['CB', 'CDM']]]) {
          const original = s.squad.find(p => !p.generated && !p.isYouth && p.name === name);
          if (original) assert.deepEqual(original.verifiedPositions, roles, key);
        }
      }
      if (nancy05) {
        assert.equal(s.historicalRoster, 20050905, key);
        if (!i) {
          assert.equal(s.squad.filter(p => !p.isYouth && !p.generated).length, 20);
          assert.ok(!s.squad.some(p => /da Costa/i.test(p.name)));
        }
        for (const [name, roles] of [['Jonathan Brison', ['LB']], ['Monsef Zerka', ['RB', 'ST']]]) {
          const original = s.squad.find(p => !p.generated && !p.isYouth && p.name === name);
          if (original) assert.deepEqual(original.verifiedPositions, roles, key);
        }
      }
      if (promoted) {
        assert.equal(s.roster2020, 2020103102, key);
        assert.equal(s.squad.filter(p => p.openingLoan).length, i > 0 ? 0 : club === 'Cádiz' ? 1 : 3, key);
      }
      assert.equal(s.eraId, era, key);
      assert.equal(s.clubName, club, key);
      assert.equal(s.season, i + 1, key);
      assert.equal(cm.worldYear(s), start + i, key);
      assert.equal(s.historicalEuropeanLists, 1, key);
      assert.equal(s.startOptions.noSack, 1, key);
      assert.ok(Number.isFinite(s.budget));
      assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
      const league = cm.careerLeagueOf(s).id;
      const short = start + i === 2019 && league === 'ligue1' + start
        ? checkInterruptedFrance(cm, s, key, log) : null;
      const count = short ? short.count : checkFixtures(cm, s, key, log);
      const outcome = seasonEnd(reopen(s, log));
      checkTable(outcome);
      const { state, summary } = outcome;
      if (france05 && !i) {
        const loans = state.squad.filter(p => p.openingLoan);
        assert.deepEqual(loans.map(p => p.loanFrom), club === 'AC Ajaccio' ? ['Lens'] : ['Juventus', 'Juventus']);
        assert.ok(loans.every(p => p.openingLoan.endDate === '2006-06-30'));
      }
      if (bundesliga05 && !i) {
        assert.equal(state.trevisoKeepers, 'completed', key);
        assert.equal(state.squad.filter(p => p.name === 'Christopher Lamprecht').length, club === 'Wolfsburg' ? 1 : 0);
        assert.ok(state.squad.every(p => !p.openingLoan || p.name === 'Bojan Neziri' || p.name === 'Marko Pantelić'));
      }
      if (italy05 && !i) {
        assert.equal(state.westHamReturns05, 7, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        assert.ok(state.squad.every(p => p.name !== 'Zé Rodolpho'));
        const borrowed = state.squad.filter(p => p.openingLoan);
        assert.deepEqual(borrowed.map(p => p.loanFrom).sort(), club === 'Cagliari' ? ['Inter Milan']
          : ['AlbinoLeffe', 'Hellas Verona', 'Inter Milan', 'Juventus', 'Torino']);
        assert.ok(borrowed.every(p => p.openingLoan.endDate === '2006-06-30'));
      }
      if (siena05 && !i) {
        assert.equal(state.westHamReturns05, 6, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        assert.ok(state.squad.every(p => p.name !== 'Roberto Nanni'));
        assert.equal(state.squad.filter(p => p.name === 'Jonathan Bachini').length, 1);
        const borrowed = state.squad.filter(p => p.openingLoan);
        assert.equal(borrowed.length, 6);
        assert.ok(borrowed.every(p => p.loanFrom === 'Juventus'));
      }
      if (messina05 && !i) {
        assert.equal(state.westHamReturns05, 5, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        const borrowed = state.squad.filter(p => p.openingLoan);
        assert.deepEqual(borrowed.map(p => p.loanFrom).sort(), ['AC Milan', 'Juventus', 'Roma', 'Udinese']);
        assert.ok(borrowed.every(p => p.openingLoan.endDate === '2006-06-30'));
      }
      if (bayer05 && !i) {
        assert.equal(state.westHamReturns05, 5, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        assert.ok(state.squad.every(p => !p.openingLoan && p.name !== 'Danko Lazović'));
        assert.equal(state.worldRoster.records.find(r => r.player.name === 'Danko Lazović')?.owner, 'Feyenoord');
      }
      if (empoli05 && !i) {
        assert.equal(state.westHamReturns05, 4, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        const loans = state.squad.filter(p => p.openingLoan);
        assert.deepEqual(loans.map(p => p.name).sort(), ['Christian Riganò', 'Nicola Pozzi']);
        assert.ok(loans.every(p => p.openingLoan.endDate === '2006-06-30'));
      }
      if (ascoli05 && !i) {
        assert.equal(state.westHamReturns05, 4, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        const borrowed = state.squad.filter(p => p.openingLoan);
        assert.equal(borrowed.length, 9);
        assert.ok(borrowed.every(p => p.openingLoan.endDate === '2006-06-30'));
        assert.equal(cm.worldRosterFor(state, 'Udinese').filter(p => p.n === 'Abel Aguilar').length, 1);
      }
      if ((racing05 || getafe05 || westHam) && !i) {
        assert.equal(state.westHamReturns05, 3, key);
        assert.equal(state.trevisoKeepers, 'completed', key);
        if (racing05) {
          assert.deepEqual(state.squad.filter(p => p.openingLoan).map(p => [p.name, p.openingLoan.endDate]),
            [['Antoñito', '2006-06-30']]);
        }
        if (westHam) assert.ok(state.squad.every(p => !p.openingLoan));
        if (getafe05) {
          // June returns belong to the summer, after the final league match.
          const borrowed = state.squad.filter(p => p.openingLoan);
          assert.deepEqual(borrowed.map(p => p.name).sort(), ['Jaime Gavilán', 'Juan Calatayud']);
          assert.ok(borrowed.every(p => p.openingLoan.endDate === '2006-06-30'));
        }
      }
      if (kaiserslautern && !i) assert.equal(state.trevisoKeepers, 'completed', key);
      if (treviso && !i) {
        assert.equal(state.trevisoKeepers, 'completed', key);
        assert.equal(state.squad.filter(p => p.name === 'Matteo Sereni' && p.loanFrom === 'Lazio').length, 1);
        assert.equal(state.squad.filter(p => p.name === 'Samir Handanović').length, 0);
      }
      if (short) {
        assert.deepEqual(new Set(Object.keys(state.pairResults[league])), short.fixtures);
        const sorted = cm.sortedWorldTable(state, league, state.table);
        for (const [j, row] of sorted.entries()) {
          const games = short.scheduled.get(row.club);
          assert.equal(row.w + row.l + row.d, games, row.club);
          const prev = sorted[j - 1];
          if (prev) assert.ok(prev.pts * games >= row.pts * short.scheduled.get(prev.club), row.club);
        }
      } else {
        for (const row of state.table) assert.equal(row.w + row.l + row.d, count, key + ' ' + row.club);
      }
      log.league += count;
      const closed = records(state);
      assert.deepEqual(closed.slice(0, -1), history);
      const last = closed.at(-1);
      assert.deepEqual(last.slice(0, 3), [i + 1, club, summary.points]);
      assert.equal(last[5], state.table.length);
      history.push(structuredClone(last));
      const review = reopen(state, log);
      if (england15 && club === 'Arsenal' && start + i === 2022) {
        // A 2022 English playoff calendar is legal before the first French
        // draw. Its actual rounds, seeds and results still have to agree.
        assert.equal(review.frenchPlayoffs, undefined);
        assert.equal(review.pendingSummary.position, 5);
        assert.equal(review.championshipPlayoffs.seeds[2], 'Arsenal');
        assert.deepEqual(review.calendar.filter(e => e.type === 'promotion').map(e => e.round), [1, 2]);
        for (const corrupt of [
          bad => { bad.championshipPlayoffs.ties = []; },
          bad => { bad.championshipPlayoffs.seeds[2] = 'Liverpool'; },
          bad => { bad.calendar.find(e => e.type === 'promotion').round = 2; },
          bad => { bad.resultLog.find(e => e.competition === 'promotion').score = '88-0'; },
          bad => { bad.frenchPlayoffs = { season: 8 }; },
        ]) {
          const bad = structuredClone(review);
          corrupt(bad);
          assert.equal(cm.loadCareer(JSON.stringify(cm.trimCareer(bad))), null);
        }
      }
      assert.deepEqual(records(review), history, key);
      assert.equal(review.pendingSummary.points, summary.points);
      assert.equal(review.pendingSummary.champion, summary.champion);
      const next = cm.startNextSeason(review);
      assert.equal(next.season, i + 2, key + ' summer');
      if ((italy05 || france05) && !i) {
        for (const p of state.squad.filter(p => p.openingLoan)) {
          assert.ok(next.squad.every(row => row.worldRosterKey !== p.worldRosterKey));
          assert.equal(cm.worldRosterFor(next, p.loanFrom).filter(row => row.worldRosterKey === p.worldRosterKey).length, 1, p.name);
        }
        if (club === 'Livorno') {
          for (const name of ['Nicolás Córdova', 'Andrea Giallombardo', 'Luca Vigiani']) {
            assert.equal(next.squad.filter(p => p.name === name && !p.openingLoan).length, 1, name);
          }
        }
      }
      if (siena05 && i < 2) {
        const loans = next.squad.filter(p => p.openingLoan);
        assert.deepEqual(loans.map(p => [p.name, p.openingLoan.endDate]), i === 0 ? [['Douglas Packer', '2007-06-30']] : []);
        if (i === 0) assert.equal(next.squad.filter(p => p.name === 'Francesco Cozza').length, 1);
        for (const p of state.squad.filter(p => p.openingLoan && p.openingLoan.endDate.startsWith(String(start + i + 1)))) {
          assert.ok(next.squad.every(row => row.worldRosterKey !== p.worldRosterKey));
          assert.equal(cm.worldRosterFor(next, p.loanFrom).filter(row => row.worldRosterKey === p.worldRosterKey).length, 1, p.name);
        }
      }
      if (messina05 && !i) {
        for (const p of state.squad.filter(p => p.openingLoan)) {
          assert.ok(next.squad.every(row => row.worldRosterKey !== p.worldRosterKey));
          assert.equal(cm.worldRosterFor(next, p.loanFrom).filter(row => row.worldRosterKey === p.worldRosterKey).length, 1, p.name);
        }
      }
      if (bayer05 && !i) {
        assert.ok(next.squad.every(p => !p.openingLoan));
        assert.ok(next.squad.every(p => p.name !== 'Danko Lazović'));
      }
      if (empoli05 && !i) {
        assert.ok(next.squad.every(p => !p.openingLoan));
        assert.equal(next.squad.filter(p => p.name === 'Pasquale Foggia').length, 1);
        for (const [name, lender] of [['Nicola Pozzi', 'AC Milan'], ['Christian Riganò', 'Fiorentina']]) {
          assert.equal(cm.worldRosterFor(next, lender).filter(p => p.n === name).length, 1, name);
          assert.ok(next.squad.every(p => p.name !== name));
        }
      }
      if (ascoli05 && !i) {
        assert.ok(next.squad.every(p => !p.openingLoan));
        for (const loan of state.squad.filter(p => p.openingLoan)) {
          assert.ok(next.squad.every(p => p.worldRosterKey !== loan.worldRosterKey));
          if (loan.loanFrom !== 'Genoa') {
            assert.equal(cm.worldRosterFor(next, loan.loanFrom).filter(p => p.n === loan.name).length, 1, loan.name);
          }
        }
      }
      if (racing05 && !i) {
        assert.ok(next.squad.every(p => !p.openingLoan && p.name !== 'Antoñito'));
        assert.equal(cm.worldRosterFor(next, 'Sevilla').filter(p => p.n === 'Antoñito').length, 1);
      }
      if (getafe05 && !i) {
        assert.ok(next.squad.every(p => !p.openingLoan));
        for (const [name, parent] of [['Jaime Gavilán', 'Valencia'], ['Juan Calatayud', 'Málaga']]) {
          assert.equal(cm.worldRosterFor(next, parent).filter(p => p.n === name).length, 1);
        }
      }
      s = reopen(kickoff(next), log);
      assert.equal(cm.worldYear(s), start + i + 1, key);
      assert.deepEqual(records(s), history, key);
      log.checks += history.length;
      results.push([last, summary.champion, summary.gf, summary.ga, s.budget,
        s.squad.map(p => [p.name, p.age, p.rating, p.contractYears])]);
    }
    if (sochaux10) assert.ok(log.nationalSeasons > 0, 'Sochaux must play through National');
    if (club === 'Lyon') assert.ok(log.byes >= 2, 'Must play through National');
    if (nancy05) assert.ok(log.byes >= 3, 'Must play through the short season and National');
    assert.equal(log.reloads, years * 3);
    assert.equal(log.checks, years * (years + 1) / 2);
    console.log(JSON.stringify({ ...log, digest: hash(results) }));
    return results;
  }

  for (const start of selected) {
    const expected = run(start);
    const replay = run(start);
    for (const [i, row] of expected.entries()) {
      assert.deepEqual(replay[i], row, start[1] + ' replay in ' + (start[0] + i));
    }
  }
  console.log('Historical manager careers passed twice', selected.length * years, 'seasons per run');
}

// Real applications during the season, then the board's actual decisions.
// Keep the same rules as the long histories, with dismissals enabled.
export function checkJobChanges({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0, joined: 0, declined: 0, fired: 0, waits: 0, seasons: 0 };
  const changes = [];
  let firstOffer;
  const history = s => s.history.map(h => [h.season, h.club, h.points, h.champion]);
  function save(s) {
    const active = v => [v.week, !!v.sacked, v.wilderness ?? null, v.managerXp ?? game.defaultXp(), v.careerStats.clubsManaged,
      v.table.map(t => [t.club, t.w, t.d, t.l, t.pts, t.gf, t.ga])];
    const expected = hash(active(s));
    const loaded = reopen(s, log);
    assert.equal(hash(active(loaded)), expected, 'Week, job, experience or standings changed on reload');
    return loaded;
  }
  function join(s) {
    const before = save(s);
    const target = before.jobHunt.open.club;
    const next = game.joinClubNow(before);
    assert.ok(next, target);
    assert.equal(next.clubName, target);
    assert.equal(next.eraId, before.eraId);
    assert.equal(next.season, before.season);
    assert.equal(next.worldSeed, before.worldSeed);
    assert.deepEqual(next.managerXp, before.managerXp);
    assert.deepEqual(history(next), history(before));
    assert.ok(next.week > 0 && next.week < next.calendar.length);
    assert.ok(next.careerStats.clubsManaged.includes(before.clubName));
    assert.ok(next.careerStats.clubsManaged.includes(target));
    const hired = save(next);
    assert.equal(game.joinClubNow(hired), null, 'Accepted the same application twice');
    changes.push(['join', before.clubName, target, before.week, next.week]);
    log.joined++;
    return hired;
  }
  function replace(s) {
    let out = save(cm.enterWilderness(s));
    assert.ok(out.sacked);
    const previousClub = s.clubName;
    for (let i = 0; i < 12 && !out.wilderness.offers.length; i++) {
      const waiting = save(cm.wildernessWeek(out));
      assert.equal(waiting.wilderness.weeksOut, out.wilderness.weeksOut + 1);
      assert.equal(waiting.season, out.season);
      assert.deepEqual(history(waiting), history(out));
      out = waiting;
      log.waits++;
    }
    const offer = out.wilderness.offers[0];
    assert.ok(offer, previousClub);
    assert.notEqual(offer.club, previousClub);
    assert.equal(cm.acceptWildernessJob(out, previousClub), null);
    firstOffer ??= storage.get(cm.SAVE_KEY);
    const hired = cm.acceptWildernessJob(out, offer.club);
    assert.ok(hired, previousClub + ' to ' + offer.club);
    assert.equal(hired.clubName, offer.club);
    assert.equal(hired.sacked, false);
    assert.equal(hired.wilderness, null);
    assert.equal(cm.acceptWildernessJob(hired, offer.club), null);
    changes.push(['rehired', previousClub, offer.club, out.season, out.wilderness.weeksOut]);
    log.fired++;
    return hired;
  }
  for (const [start, club, mode] of [[2015, 'Barcelona', 'autumn'], [2005, 'Borussia Dortmund', 'newYear'],
    [2010, 'Juventus', 'runIn'], [2020, 'Lyon', 'newYear']]) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('job-check|' + start + '|' + club + '|0');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const era = 'era' + start;
    let s = game.startMidSeason(cm.startCareer(club, era, undefined, undefined, undefined, undefined, rules), mode);
    assert.ok(s.week > 0 && s.week < s.calendar.length);
    assert.equal(s.history.length, 0);
    const priorJoins = log.joined, priorSacks = log.fired;
    for (let i = 1; i <= 8; i++) {
      const key = [start, club, i].join(' ');
      console.log('Job continuity', key, s.clubName);
      assert.equal(s.season, i, key);
      assert.equal(cm.worldYear(s), start + i - 1, key);
      assert.equal(s.eraId, era, key);
      assert.ok(!s.startOptions?.noSack && !s.sacked && !s.wilderness, key);
      s = save(s);
      const archived = history(s);
      let completed = false;
      for (let step = 0; step < 280 && !s.sacked; step++) {
        if (!s.jobHunt?.open && s.clubName === club && s.week > 5 && i === 1) {
          const target = cm.applyTargets(s)
            .filter(t => s.table.some(r => r.club === t.club) && !cm.jobApplyRefusal(s, t.club))
            .map(t => ({ club: t.club, odds: cm.applicationOdds(s, t.club) }))
            .sort((a, b) => b.odds - a.odds)[0];
          if (target) {
            s = save(cm.applyForJob(s, target.club));
            assert.equal(s.jobHunt.open.club, target.club);
            assert.equal(s.jobHunt.open.status, 'pending');
            assert.equal(game.joinClubNow(s), null, 'Joined without an answer');
          }
        }
        if (s.jobHunt?.open?.status === 'accepted') s = join(s);
        const pending = s.jobHunt?.open?.status === 'pending';
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        s = turn.state;
        if (pending && !s.jobHunt?.open && !s.sacked) log.declined++;
        if (turn.kind === 'seasonOver') {
          const end = cm.finishSeason(s);
          checkTable(end);
          s = end.state;
          completed = true;
          break;
        }
      }
      assert.ok(completed || s.sacked, key);
      assert.deepEqual(history(s).slice(0, archived.length), archived, key);
      s = save(s);
      const closed = history(s);
      const next = s.sacked ? replace(s) : cm.startNextSeason(s);
      s = save(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...next, worldRatingSeason: next.season })));
      assert.equal(s.season, i + 1, key);
      assert.equal(s.eraId, era, key);
      assert.deepEqual(history(s).slice(0, closed.length), closed, key);
      assert.ok(s.table.some(t => t.club === s.clubName), key);
      assert.equal(s.squad.length, new Set(s.squad.map(p => p.id)).size, key);
      log.seasons++;
    }
    assert.equal(log.joined, priorJoins + 1, club);
    assert.ok(log.fired > priorSacks, club);
  }
  assert.ok(log.declined > 0 && log.waits > 0);
  console.log('Appointment records', JSON.stringify(changes));
  console.log('Job checks', JSON.stringify(log));
  assert.ok(firstOffer);
  return firstOffer;
}
