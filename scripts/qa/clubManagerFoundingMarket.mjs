import assert from 'node:assert/strict';
import { build } from 'esbuild';

const beforePool = process.argv.includes('--before-blackpool-2010');
const beforeSun = process.argv.includes('--before-sunderland-2010');
const beforeSpain = process.argv.includes('--before-spain-2010');
const beforeUdinese = process.argv.includes('--before-udinese-2010');
const beforeBologna = process.argv.includes('--before-bologna-2010');
const beforeTransfers = process.argv.includes('--before-transfers-2010');
const beforeFrance = process.argv.includes('--before-promoted-france-2010');
const beforeToulouse = process.argv.includes('--before-toulouse-2010');
const beforeSochaux = process.argv.includes('--before-sochaux-2010');
const beforeMainz = process.argv.includes('--before-mainz-2010');
const beforeGerman = process.argv.includes('--before-bundesliga-2010');
const beforeBari = process.argv.includes('--before-bari-2010');
const bari = process.argv.includes('--bari-2010');
const bologna = bari || process.argv.includes('--bologna-2010');
const transfers = bologna || process.argv.includes('--transfers-2010');
const udinese = transfers || process.argv.includes('--udinese-2010');
const spain = udinese || process.argv.includes('--spain-2010');
const wearside = spain || process.argv.includes('--sunderland-2010');
const pool = wearside || process.argv.includes('--blackpool-2010');
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    ${(pool || process.argv.includes('--cesena-2010')) ? "export { cesenaLoans10 } from './src/data/clubManagerCesena2010';" : ''}
    export { openFoundingMarket } from './src/lib/clubManagerFoundingMarket';
    export { turnOnNoSack, postsScore } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();

function reload(state) {
  const held = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  assert.ok(held);
  assert.equal(held.budget, state.budget);
  assert.equal(held.customClub?.name, state.clubName);
  assert.equal(held.sandbox, true);
  assert.equal(cm.postsScore(held), false);
  assert.deepEqual(held.squad.map(p => p.name), state.squad.map(p => p.name));
  assert.deepEqual(held.xiIds, state.xiIds);
  assert.deepEqual(held.table, state.table);
  return held;
}

function checkOwners(state, deals) {
  const market = cm.marketForScreen(state);
  for (const p of deals) {
    assert.equal(state.squad.filter(s => s.name === p.name).length, 1, p.name);
    assert.equal(market.some(s => s.name === p.name), false, p.name);
    assert.equal(cm.oppRosterFor(state, p.club).some(s => s.n === p.name), false, p.name);
  }
}

function kickoff(state) {
  return cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...state, worldRatingSeason: state.season }));
}

let now = Date.UTC(2026, 7, 1);
Date.now = () => now++;
const matrix = process.argv.includes('--all-historical-leagues');
const starts = [2005, 2010, 2015, 2020, 2026].flatMap(year => {
  const era = year === 2026 ? 'now' : 'era' + year;
  if (era === 'now') return [{ year, era, leagueId: 'premier', matches: 38 }];
  const leagues = cm.eraLeaguesFor(era);
  return leagues.filter(l => matrix || l.clubs.includes('Arsenal'))
    .map(l => ({ year, era, leagueId: l.id, matches: (l.clubs.length - 1) * 2 }));
});
assert.equal(starts.length, matrix ? 21 : 5);
const rivalDeals = new Map();
for (const { year, era, leagueId, matches } of starts) {
  const cesena = year === 2010 && (pool || process.argv.includes('--cesena-2010'));
  const brescia = year === 2010 && (cesena || process.argv.includes('--brescia-2010'))
    && cm.eraLeaguesFor(era).find(l => l.id === leagueId).clubs.includes('Arsenal');
  const club = {
    name: 'Rowan Borough', stadium: 'Rowan Park', leagueId, identity: 'balanced', budgetTier: 'mid',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
  };
  const { replaced } = cm.customBoardPreview(club, era);
  const previous = cm.engineRegistrations();
  Math.random = cm.keyedRng('founding-market|' + year);
  const initial = cm.openFoundingMarket({ ...club, replacedClub: replaced }, era, 150, undefined, {
    latestRosters: true, inSeasonRatings: true, worldRatingTiming: true, europeanSeasonRules: true,
    championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, spanishPlayoffs: true,
    exactSaleBalance: 1, deadlineHistory: 1, academyNameRules: 1,
  });
  assert.ok(initial);
  assert.equal(initial.players.length, 0);
  assert.equal(initial.year, year);
  if (matrix) console.log(year, leagueId, 'replaced', replaced);
  assert.equal(initial.finish(), null);
  assert.equal(initial.offers.some(p => p.club === replaced), false);
  if (cesena) {
    const loans = new Set(cm.cesenaLoans10.map(p => p.name));
    assert.equal(loans.size, 11);
    assert.ok(initial.offers.every(p => !loans.has(p.name)));
    const available = initial.offers.filter(p => p.club === 'Cesena');
    assert.equal(available.length, replaced === 'Cesena' ? 0 : 16);
    if (available.length) {
      const free = available.find(p => !initial.refusal(p));
      const signed = initial.sign(free);
      assert.ok(signed);
      const refunded = signed.remove(free);
      assert.equal(refunded.budget, initial.budget);
      assert.equal(refunded.players.length, 0);
      assert.equal(refunded.offers.filter(p => p.name === free.name).length, 1);
    }
  }
  const checkRefund = player => {
    assert.equal(initial.refusal(player), null);
    const signed = initial.sign(player);
    assert.deepEqual(signed.players[0].positions, player.positions);
    const refunded = signed.remove(player);
    assert.equal(refunded.budget, initial.budget);
    assert.equal(refunded.wages, initial.wages);
    assert.deepEqual(refunded.offers.filter(p => p.name === player.name), [player]);
  };
  const lasPalmas = process.argv.includes('--las-palmas-2015');
  if (year === 2015 && lasPalmas) {
    const held = ['Willian José', 'Mubarak Wakaso'];
    assert.ok(!initial.offers.some(p => held.includes(p.name)));
    const available = initial.offers.filter(p => p.club === 'Las Palmas');
    assert.equal(available.length, replaced === 'Las Palmas' ? 0 : 23);
    for (const player of ['Nabil El Zhar', 'Javier Garrido']) {
      assert.deepEqual(initial.offers.filter(p => p.name === player).map(p => p.club),
        replaced === 'Las Palmas' ? [] : ['Las Palmas']);
    }
    if (available.length) {
      const winger = available.find(p => p.name === 'Nabil El Zhar');
      assert.ok(winger && ['RW', 'LW'].every(pos => winger.positions.includes(pos)));
      checkRefund(winger);
    }
  }
  if (year === 2015 && (lasPalmas || process.argv.includes('--darmstadt-2015'))) {
    const held = ['Felix Platte', 'Luca Caldirola', 'Slobodan Rajković', 'Serge Gnabry'];
    assert.ok(!initial.offers.some(p => held.includes(p.name)));
    const available = initial.offers.filter(p => p.club === 'Darmstadt');
    assert.equal(available.length, replaced === 'Darmstadt' ? 0 : 22);
    if (available.length) {
      const winger = available.find(p => p.name === 'Marcel Heller');
      assert.ok(winger && ['RM', 'RW', 'LM', 'CAM'].every(pos => winger.positions.includes(pos)));
      checkRefund(winger);
    }
  }
  if (year === 2015 && (process.argv.includes('--england-2015') || process.argv.includes('--darmstadt-2015') || lasPalmas)) {
    const withdrawn = ['Serge Gnabry', 'Brown Ideye', 'Sebastián Blanco', 'Georgios Samaras',
      'Iván Marcone', 'Damián Pérez', 'Ramiro Carrera', 'Claudio Corvalán', 'Esteban Andrada',
      'Ezequiel Ruiz', 'Fabián Muñoz', 'Matías Campos Toro'];
    assert.deepEqual(initial.offers.filter(p => withdrawn.includes(p.name)), []);
    for (const [player, club] of [['Gabriel Paulista', 'Arsenal'], ['Joel Campbell', 'Arsenal'],
      ['James McClean', 'West Brom'], ['Graham Dorrans', 'Norwich City'], ['Jonny Evans', 'West Brom'],
      ['Rickie Lambert', 'West Brom'], ['Joleon Lescott', 'Aston Villa']]) {
      assert.deepEqual(initial.offers.filter(p => p.name === player).map(p => p.club),
        replaced === club ? [] : [club], player);
    }
    // The same £150m start puts Rowan one tier below Arsenal in Serie A
    // and two below elsewhere. Campbell will drop one tier. McClean is
    // already at a tier-three club and accepts all five destinations.
    const tier = leagueId === 'seriea2015' ? 2 : 3;
    const held = cm.engineRegistrations();
    try {
      cm.registerCustomClub({ ...club, budgetTier: 'big', replacedClub: replaced }, era);
      assert.equal(cm.eraClubDefFor(club.name, era).tier, tier);
      assert.equal(cm.eraClubDefFor('Arsenal', era).tier, 1);
      assert.equal(cm.eraClubDefFor('West Brom', era).tier, 3);
    } finally {
      cm.restoreEngineRegistrations(held);
    }
    for (const name of ['Joel Campbell', 'James McClean']) {
      const offer = initial.offers.find(p => p.name === name);
      assert.ok(offer.positions.includes('RW') && offer.positions.includes('LW'));
      if (name === 'Joel Campbell' && tier === 3) {
        assert.match(initial.refusal(offer), /wants to stay at a bigger club/);
        assert.equal(initial.sign(offer), null);
        assert.equal(initial.budget, 150);
        assert.equal(initial.wages, 0);
        assert.equal(initial.players.length, 0);
      } else {
        checkRefund(offer);
      }
    }
  }
  if (year === 2015 && (process.argv.includes('--france-2015') || process.argv.includes('--england-2015') || process.argv.includes('--darmstadt-2015') || lasPalmas)) {
    const unavailable = ['Alexandre Coeff', 'Issiaga Sylla', 'Adryan', 'Ermir Lenjani', 'Youssouf Sabaly'];
    assert.deepEqual(initial.offers.filter(p => unavailable.includes(p.name)), []);
    for (const [seller, total, player, role] of [
      ['GFC Ajaccio', 19, 'David Ducourtioux', 'RW'],
      ['Angers', 23, 'Pierrick Capelle', 'LW'],
      ['Nantes', 20, 'Jules Iloki', 'RW'],
    ]) {
      const offers = initial.offers.filter(p => p.club === seller);
      assert.equal(offers.length, replaced === seller ? 0 : total, seller);
      if (offers.length) {
        const offer = offers.find(p => p.name === player);
        assert.ok(offer.positions.includes(role), player);
        checkRefund(offer);
      }
    }
  }
  if (transfers && year === 2010) {
    for (const [name, seller] of [['Yaya Touré', 'Manchester City'], ['Filipe Luís', 'Atlético Madrid'],
      ['Stephen Ireland', 'Aston Villa'], ['Gianni Munari', 'Lecce'], ['Roberto Soldado', 'Valencia']]) {
      assert.deepEqual(initial.offers.filter(p => p.name === name).map(p => p.club), [seller]);
    }
    const midfielder = initial.offers.find(p => p.name === 'Yaya Touré');
    assert.deepEqual(midfielder.positions, ['CM', 'CAM', 'LM', 'RM']);
    const leftBack = initial.offers.find(p => p.name === 'Diego Seoane');
    assert.deepEqual(leftBack.positions, ['RB', 'LB']);
    checkRefund(leftBack);
    if (bari && !beforeGerman && !beforeBari) {
      const unavailable = new Set(['Benny Hoose', 'Niklas Hörber', 'Constant Djakpa', 'Lewis Holtby',
        'Malik Fathi', 'Christian Fuchs', 'Andreas Ivanschitz', 'Marcel Risse', 'Julian Schieber',
        'Mehmet Ekici', 'Jens Hegeler', 'Mato Jajalo', 'Carlos Zambrano', 'Bastian Oczipka',
        'Thomas Kessler', 'Gerald Asamoah']);
      if (!beforeMainz) unavailable.add('Eugen Polanski');
      assert.deepEqual(initial.offers.filter(p => unavailable.has(p.name)), []);
      if (!beforeMainz && !beforeSochaux && !beforeToulouse && !beforeFrance) {
        const loans = ["Granddi N'Goyi", 'Johan Martial', 'Kamel Ghilas', 'Jean-Alain Fanchone', 'Vincent Planté',
          'Rémy Cabella', 'Johnathan', 'Yann Kermorgant', 'Loïc Abenzoar'];
        assert.deepEqual(initial.offers.filter(p => loans.includes(p.name)), []);
        for (const [club, count, name, role] of [['Brest', 23, 'Mario Lička', 'LM'], ['Arles-Avignon', 20, 'Thomas Ayasse', 'RB']]) {
          const sellers = initial.offers.filter(p => p.club === club);
          assert.equal(sellers.length, replaced === club ? 0 : count, club);
          if (sellers.length) {
            const card = sellers.find(p => p.name === name);
            assert.ok(card.positions.includes(role));
            checkRefund(card);
          }
        }
      }
      if (!beforeMainz && !beforeSochaux && !beforeToulouse) {
        const unavailable = ['Adrián Gunino', 'Federico Santander', 'Yannis Tafer', 'Wissam Ben Yedder'];
        assert.deepEqual(initial.offers.filter(p => unavailable.includes(p.name)), []);
        const sellers = initial.offers.filter(p => p.club === 'Toulouse');
        assert.equal(sellers.length, replaced === 'Toulouse' ? 0 : 20);
        if (sellers.length) {
          const wing = sellers.find(p => p.name === 'Adrien Regattin');
          assert.ok(wing.positions.includes('RW'));
          checkRefund(wing);
        }
      }
      if (!beforeMainz && !beforeSochaux && replaced !== 'Sochaux') {
        const sellers = initial.offers.filter(p => p.club === 'Sochaux');
        assert.equal(sellers.length, 26);
        for (const [name, role] of [['Carlão', 'CB'], ['Ryad Boudebouz', 'RW'], ['Mathieu Peybernes', 'CB']]) {
          const offers = sellers.filter(p => p.name === name);
          assert.equal(offers.length, 1, name);
          assert.ok(offers[0].positions.includes(role), name);
          checkRefund(offers[0]);
        }
      }
      for (const [name, team, role] of [['Moritz Stoppelkamp', 'Hannover 96', 'RW'], ['Juri Judt', 'Nürnberg', 'RB']]) {
        const offers = initial.offers.filter(p => p.name === name);
        assert.equal(offers.length, Number(replaced !== team), name);
        if (offers.length) {
          assert.ok(offers[0].positions.includes(role), name);
          checkRefund(offers[0]);
        }
      }
    }
    if (bari) {
      for (const name of ['Nico Pulzetti', 'Daniele Padelli', 'Marco Rossi (1987)', 'Andrea Raggi', "Marco D'Alessandro"]) {
        assert.equal(initial.offers.some(p => p.name === name), false, name);
      }
      assert.deepEqual(initial.offers.filter(p => p.name === 'Marco Rossi').map(p => p.club), ['Genoa']);
      const caputo = initial.offers.find(p => p.name === 'Francesco Caputo');
      if (replaced !== 'Bari') assert.equal(caputo.club, 'Bari');
    }
    if (bologna) {
      const blocked = ['Andrea Esposito', 'Ivan Radovanović', 'Matteo Rubin', 'Luca Siligardi'];
      assert.ok(initial.offers.every(p => !blocked.includes(p.name)));
      const cover = initial.offers.find(p => p.name === 'Federico Casarini');
      assert.deepEqual(cover.positions, ['CM', 'CAM', 'LM', 'RB', 'RM']);
      checkRefund(cover);
    }
    if (leagueId === 'ligue12010') checkRefund(midfielder);
    else {
      assert.match(initial.refusal(midfielder), /wants to stay at a bigger club/);
      assert.equal(initial.sign(midfielder), null);
      assert.equal(initial.budget, 150);
      assert.equal(initial.players.length, 0);
    }
  }
  if (udinese && year === 2010) {
    const out = ['Deco', 'Juliano Belletti', 'Nemanja Matić', 'Gelson Fernandes', 'Marco Silvestri', 'Kévin Constant', 'Roberto Guana', 'Mariano Bogliacino',
      'Marco Motta', 'Simone Pepe', 'Antonio Candreva', 'Jaime Romero'];
    assert.ok(initial.offers.every(p => !out.includes(p.name)));
    for (const [name, club] of [['Fernando Forestieri', 'Udinese'], ['Sebastián Fernández', 'Málaga'],
      ['Salomón Rondón', 'Málaga'], ['Sergio Pellissier', 'Chievo Verona'], ['Yossi Benayoun', 'Chelsea'],
      ['William Gallas', 'Tottenham'], ['Ricardo Carvalho', 'Real Madrid'], ['Ramires', 'Chelsea']]) {
      assert.deepEqual(initial.offers.filter(p => p.name === name).map(p => p.club), [club]);
    }
    const isla = initial.offers.find(p => p.name === 'Mauricio Isla');
    assert.equal(isla.club, 'Udinese');
    assert.deepEqual(isla.positions, ['RB', 'LB', 'RM']);
    const buy = initial.sign(isla);
    assert.deepEqual(buy.players[0].positions, isla.positions);
    const refund = buy.remove(isla);
    assert.equal(refund.budget, initial.budget);
    assert.equal(refund.wages, initial.wages);
    assert.deepEqual(refund.offers.filter(p => p.name === isla.name), [isla]);
  }
  if (spain && year === 2010) {
    const out = ['Waldo Ponce', 'Markus Rosenberg', 'Alexandros Tziolis', 'Henrique', 'Toni Moral', 'Mémé Tchité'];
    assert.ok(initial.offers.every(p => !out.includes(p.name)));
    for (const [name, seller] of [['Sergio Canales', 'Real Madrid'], ['Domingo Cisma', 'Racing Santander'],
      ['Alberto Botía', 'Sporting Gijón'], ['Xisco', 'Newcastle'], ['Míchel Madera', 'Birmingham City']]) {
      assert.deepEqual(initial.offers.filter(p => p.name === name).map(p => p.club), [seller]);
    }
    const lora = initial.offers.find(p => p.name === 'Alberto Lora');
    assert.equal(lora.club, 'Sporting Gijón');
    assert.ok(lora.positions.includes('RB'));
    const buy = initial.sign(lora);
    assert.deepEqual(buy.players[0].positions, lora.positions);
    const refund = buy.remove(lora);
    assert.equal(refund.budget, initial.budget);
    assert.equal(refund.wages, initial.wages);
  }
  if (wearside && year === 2010) {
    const out = ['Nedum Onuoha', 'Danny Welbeck', 'Ahmed Elmohamady', 'John Mensah', 'Nyron Nosworthy', 'Lorik Cana'];
    assert.ok(initial.offers.every(p => !out.includes(p.name)));
    const options = initial.offers.filter(p => p.club === 'Sunderland');
    assert.equal(options.length, 25);
    const jordan = options.find(p => p.name === 'Jordan Henderson');
    assert.deepEqual(jordan.positions, ['CDM', 'CM', 'RM', 'CAM', 'RW']);
    const signed = initial.sign(jordan);
    assert.ok(signed);
    const undo = signed.remove(jordan);
    assert.equal(undo.budget, initial.budget);
    assert.equal(undo.wages, initial.wages);
    assert.deepEqual(undo.offers.filter(p => p.name === jordan.name), [jordan]);
    for (const [name, seller] of [['Kenwyne Jones', 'Stoke City'], ['Titus Bramble', 'Sunderland'],
      ['Antolín Alcaraz', 'Wigan Athletic']]) {
      assert.deepEqual(initial.offers.filter(p => p.name === name).map(p => p.club), [seller]);
    }
  }
  if (pool && year === 2010) {
    assert.ok(initial.offers.every(p => p.name !== 'Luke Varney'));
    const options = initial.offers.filter(p => p.club === 'Blackpool');
    assert.equal(options.length, replaced === 'Blackpool' ? 0 : 29);
    if (options.length) {
      const adam = options.find(p => p.name === 'Charlie Adam');
      assert.deepEqual(adam.positions, ['CM', 'LM', 'RM']);
      const signed = initial.sign(adam);
      assert.ok(signed);
      assert.deepEqual(signed.players[0].positions, ['CM', 'LM', 'RM']);
      assert.equal(signed.offers.some(p => p.name === adam.name), false);
      assert.equal(signed.wages, initial.wages + adam.wage);
      const refunded = signed.remove(adam);
      assert.equal(refunded.budget, initial.budget);
      assert.equal(refunded.players.length, 0);
      assert.equal(refunded.wages, initial.wages);
      assert.deepEqual(refunded.offers.filter(p => p.name === adam.name), [adam]);
    }
  }
  const c = brescia
    ? initial.offers.find(p => p.club === 'Brescia' && p.name === 'Davide Baiocco')
    : initial.offers.find(p => p.fee < 8 && !initial.refusal(p));
  assert.ok(c);
  assert.equal(initial.sign({ ...c, fee: 0 }), null);
  assert.equal(initial.sign({ ...c, club: replaced }), null);
  let draft = initial.sign(c);
  assert.ok(draft);
  assert.equal(draft.sign(c), null);
  const targets = [...draft.formation.slots.map(s => s.allowed), ['GK'], ['CB'], ['CM'], ['ST']];
  for (const roles of targets) {
    const candidates = draft.offers.filter(p => roles.includes(p.position) && p.fee <= 8)
      .sort((a, b) => b.rating - a.rating);
    // Check a winter signing excluded from September, a returned deal and two new signings
    // without changing the default seed or the ordinary five-season comparison.
    const target = brescia && (roles.includes('RB') ? 'Gaetano Berardi'
      : roles.includes('GK') && !draft.players.some(p => p.name === 'Nicola Leali') ? 'Nicola Leali' : null);
    const pick = target ? candidates.find(p => p.name === target && p.club === 'Brescia')
      : candidates.find(p => !draft.refusal(p));
    assert.ok(pick, year + ' ' + roles.join('/'));
    draft = draft.sign(pick);
    assert.ok(draft, pick.name);
    if (draft.players.length < 15) assert.equal(draft.finish(), null);
  }
  const kept = draft.remove(c);
  assert.ok(kept);
  assert.equal(kept.budget, Math.round((draft.budget + c.fee) * 100) / 100);
  assert.equal(kept.wages, draft.wages - c.wage);
  assert.equal(kept.offers.includes(c), true);
  assert.equal(kept.players.length, 15);
  assert.equal(kept.ready, true);
  assert.deepEqual(cm.engineRegistrations(), previous);
  let state = reload(kickoff(kept.finish()));
  if (cesena) assert.equal(state.historicalRoster, beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman ? 20100911 : beforeMainz ? 20100912 : beforeSochaux ? 20100913 : beforeToulouse ? 20100914 : beforeFrance ? 20100915 : 20100916);
  if (brescia) {
    assert.equal(state.historicalRoster, process.argv.includes('--before-cesena-2010') ? 20100903 : beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman ? 20100911 : beforeMainz ? 20100912 : beforeSochaux ? 20100913 : beforeToulouse ? 20100914 : beforeFrance ? 20100915 : 20100916);
    assert.ok(!initial.offers.some(p => p.club === 'Brescia' && p.name === 'Jonathas'));
    const defender = state.squad.find(p => p.name === 'Gaetano Berardi');
    assert.ok(defender && ['RB', 'LB', 'RM', 'LM', 'CM'].every(r => cm.heldPositions(defender).includes(r)));
    assert.ok(state.squad.some(p => p.name === 'Nicola Leali' && p.position === 'GK'));
    console.log('Brescia 2010, refunded', c.name, 'and signed Berardi and Leali');
  }
  const edition = state.historicalRoster ?? state.roster2020;
  if (year === 2015 && process.argv.includes('--france-2015')) assert.equal(edition, 20150903);
  if (year === 2015 && process.argv.includes('--england-2015')) assert.equal(edition, 20150904);
  if (year === 2015 && process.argv.includes('--darmstadt-2015')) assert.equal(edition, 20150905);
  if (year === 2015 && lasPalmas) assert.equal(edition, 20150906);
  if (year === 2026) assert.equal(edition, undefined);
  else {
    assert.ok(Number.isInteger(edition));
    assert.equal(state.customClub.foundingRoster, edition);
    const wrong = { ...state.customClub, foundingRoster: 201009 };
    assert.equal(cm.loadCareer(JSON.stringify({ ...state, customClub: wrong })), null);
    assert.equal(cm.loadCareer(JSON.stringify({ ...state, sandbox: false })), null);
    assert.equal(cm.loadCareer(JSON.stringify({ ...state, customClub: { ...wrong, foundingRoster: undefined } })), null);
    state = reload(state);
  }
  const deals = kept.players;
  for (const offer of deals) {
    const signed = state.squad.find(p => p.name === offer.name);
    if (!process.argv.includes('--before-cesena-2010')) assert.deepEqual(offer.positions, cm.heldPositions(signed), offer.name);
  }
  const expected = Math.round((150 - deals.reduce((sum, p) => sum + p.fee, 0)) * 100) / 100;
  assert.equal(state.budget, expected);
  assert.equal(state.squad.length, 15);
  assert.equal(state.squad.every(p => !p.generated && !!p.role && p.contractYears > 0), true);
  assert.equal(cm.wageBill(state), kept.wages);
  assert.equal(cm.wageCapOf(state), kept.wageCap);
  assert.equal(state.seasonSignings.length, 15);
  const rivals = state.transferLog.filter(t => t.to !== state.clubName && t.from !== state.clubName);
  assert.ok(rivals.every(t => !deals.some(p => p.name === t.name)), 'Rival signed a founding player');
  assert.ok(rivals.every(t => state.goneNames.includes(t.name)), 'Missing rival transfer');
  assert.deepEqual(state.incomingBids, []);
  const listed = cm.marketForScreen(state);
  for (const deal of rivals) {
    assert.equal(listed.filter(p => p.name === deal.name && p.club === deal.to && p.joinedThisSeason).length, 1,
      deal.name + ' at ' + deal.to);
    assert.equal(listed.some(p => p.name === deal.name && p.club === deal.from), false, deal.name);
  }
  rivalDeals.set(year, (rivalDeals.get(year) ?? 0) + rivals.length);
  assert.equal(state.seasonSignings.some(p => p.name === c.name), false);
  assert.equal(cm.oppRosterFor(state, c.club).some(s => s.n === c.name), true);
  assert.equal(cm.marketForScreen(state).some(s => s.name === c.name && s.club === c.club), true);
  assert.equal(state.leagueClubs.includes(replaced), false);
  assert.equal(state.leagueClubs.filter(s => s === club.name).length, 1);
  assert.equal(new Set(state.xiIds).size, 11);
  assert.ok(state.xiIds.includes(state.setPieces.captain));
  assert.deepEqual(cm.resolveXI(state).map(p => p.name), kept.starters);
  checkOwners(state, deals);
  console.log(year, initial.offers.length, 'listings, 15 signed, balance', state.budget, 'wages', kept.wages);
  if (process.argv.includes('--opening')) continue;
  // Retain the appointment to audit the same squad on both sides of the summer.
  state = cm.turnOnNoSack(state);
  for (let n = 0; n < 180 && state.week < state.calendar.length; n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    if (n % 7 === 0) state = reload(state);
  }
  assert.equal(state.week, state.calendar.length);
  const results = state.table.find(r => r.club === club.name);
  const played = results.w + results.d + results.l;
  if (matches !== 38) assert.equal(played, matches);
  else assert.equal(played, 38);
  const review = reload(cm.finishSeason(state).state);
  const next = reload(kickoff(cm.startNextSeason(review)));
  assert.equal(next.season, 2);
  assert.equal(next.customClub.foundingRoster, edition);
  assert.equal(next.historicalRoster ?? next.roster2020, edition);
  assert.equal(next.clubName, club.name);
  assert.equal(next.leagueClubs.includes(replaced), false);
  const retained = deals.filter(p => next.squad.some(s => s.name === p.name));
  for (const p of deals) {
    const original = state.squad.find(s => s.name === p.name);
    if (p.age >= 31 && p.age < 41) {
      assert.equal(original.foundingDeal, true, p.name);
      assert.ok(retained.includes(p), p.name);
    }
  }
  assert.ok(next.squad.every(p => !p.foundingDeal));
  const gone = deals.filter(p => !retained.includes(p));
  for (const p of gone) {
    assert.equal(next.retiredNames.includes(p.name), true, p.name);
    assert.equal(next.retiredLastSummer.some(s => s.name === p.name), true, p.name);
    assert.equal(next.freeAgents.some(t => t.name === p.name), false, p.name);
    assert.equal(cm.marketForScreen(next).some(t => t.name === p.name), false, p.name);
    console.log(year, 'retired', p.name);
  }
  assert.ok(retained.length >= 11);
  checkOwners(next, retained);
  if (brescia) {
    const defender = next.squad.find(p => p.name === 'Gaetano Berardi');
    assert.ok(defender && ['RB', 'LB', 'RM', 'LM', 'CM'].every(r => cm.heldPositions(defender).includes(r)));
    assert.ok(next.squad.some(p => p.name === 'Nicola Leali' && p.position === 'GK'));
  }
  console.log(year, 'played', played, 'retained after summer', retained.length);
}
assert.equal(rivalDeals.size, 5);
for (const [year, count] of rivalDeals) assert.ok(count > 0, year + ' needs rival deals after confirmation');
console.log('Rival registrations after confirmation', JSON.stringify(Object.fromEntries(rivalDeals)));
