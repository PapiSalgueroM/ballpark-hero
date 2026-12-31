// Run with TZ=UTC and pass the previous checkout as the only argument.
// Compare every step, including the caller's state, without writing a baseline.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { build } from 'esbuild';

const prior = realpathSync(process.argv[2]);
const current = realpathSync(process.cwd());
assert.notEqual(prior, current, 'Supply a separate previous checkout');
const starts = [
  ['Everton', 'now'], ['Arsenal', 'now'], ['Barcelona', 'now'],
  ['Cádiz', 'era2005', 20050903], ['Troyes', 'era2005', 20050903],
  ['Valencia', 'era2005', 20050902], ['Racing Santander', 'era2005', 20050903],
  ['Hércules', 'era2010', 20100902], ['Bournemouth', 'era2015', 20150902], ['Cádiz', 'era2020'],
  ['Nancy', 'era2005', 20050904], ['Cádiz', 'era2005', 20050904], ['Rennes', 'era2005', 20050904],
  ...['Alavés', 'Mallorca', 'Celta Vigo', 'Osasuna', 'Málaga', 'Real Betis', 'Nancy', 'Barcelona'].map(club => [club, 'era2005', 20050905]),
  ...['Treviso', 'Udinese', 'Inter Milan', 'Lazio', 'Alavés'].map(club => [club, 'era2005', 20050906]),
  ...['Kaiserslautern', 'Schalke 04', 'Treviso', 'Lazio', 'Udinese', 'Inter Milan'].map(club => [club, 'era2005', 20050907]),
  ...['West Ham', 'Arsenal', 'Manchester United', 'Portsmouth', 'Charlton Athletic', 'Racing Santander', 'Kaiserslautern', 'Treviso'].map(club => [club, 'era2005', 20050908]),
  ...['Getafe', 'Málaga', 'Valencia', 'Atlético Madrid', 'Mallorca', 'Real Betis', 'West Ham', 'Treviso'].map(club => [club, 'era2005', 20050909]),
  ...['Racing Santander', 'Sevilla', 'Espanyol', 'Valencia', 'Birmingham City', 'Celta Vigo', 'Atlético Madrid', 'Getafe'].map(club => [club, 'era2005', 20050910]),
  ...['Ascoli', 'Udinese', 'Roma', 'Chievo Verona', 'Livorno', 'Empoli', 'Sampdoria', 'West Ham', 'Treviso'].map(club => [club, 'era2005', 20050911]),
  ...['Empoli', 'AC Milan', 'Fiorentina', 'Ascoli', 'Udinese', 'Roma'].map(club => [club, 'era2005', 20050912]),
  ...['Bayer Leverkusen', 'Empoli', 'AC Milan', 'Fiorentina', 'West Ham', 'Ascoli', 'Udinese'].map(club => [club, 'era2005', 20050913]),
  ...['Messina', 'Udinese', 'Juventus', 'Roma', 'AC Milan', 'Bayer Leverkusen', 'Empoli'].map(club => [club, 'era2005', 20050914]),
  ...['Siena', 'Reggina', 'Juventus', 'Messina', 'Treviso', 'Ascoli', 'Bayer Leverkusen'].map(club => [club, 'era2005', 20050915]),
  ...['Cagliari', 'Livorno', 'Inter Milan', 'Juventus', 'Reggina', 'Lazio', 'Siena', 'Treviso'].map(club => [club, 'era2005', 20050916]),
  ...['Wolfsburg', 'Hertha BSC', 'Livorno', 'Siena'].map(club => [club, 'era2005', 20050917]),
  ...['AC Ajaccio', 'Le Mans', 'Lens', 'Juventus', 'Wolfsburg', 'Hertha BSC'].map(club => [club, 'era2005', 20050918]),
  ...['Brescia', 'Cesena', 'Levante', 'Málaga', 'Inter Milan'].map(club => [club, 'era2010', 20100902]),
  ...['Cesena', 'Genoa', 'Parma', 'Palermo', 'Udinese', 'Inter Milan'].map(club => [club, 'era2010', 20100903]),
  ...['Blackpool', 'Cesena', 'Genoa', 'Udinese', 'Levante', 'Arsenal'].map(club => [club, 'era2010', 20100904]),
  ...['Sunderland', 'Stoke City', 'Manchester City', 'Wigan Athletic', 'Manchester United', 'Blackpool', 'Lyon', 'Cesena']
    .map(club => [club, 'era2010', 20100905]),
  ...['Racing Santander', 'Sporting Gijón', 'Real Madrid', 'Almería', 'Villarreal', 'Newcastle',
    'Birmingham City', 'Barcelona', 'Werder Bremen', 'Sunderland'].map(club => [club, 'era2010', 20100906]),
  ...['Udinese', 'Chievo Verona', 'Juventus', 'Málaga', 'Bari', 'Parma', 'Palermo', 'Napoli',
    'Saint-Étienne', 'Racing Santander', 'Sporting Gijón', 'Cesena', 'Chelsea',
    'Arsenal', 'Liverpool', 'Tottenham', 'Real Madrid'].map(club => [club, 'era2010', 20100907]),
  ...[
    'Almería', 'Arsenal', 'Aston Villa', 'Atlético Madrid', 'Barcelona', 'Birmingham City',
    'Blackburn Rovers', 'Bolton Wanderers', 'Chievo Verona', 'Deportivo La Coruña', 'Espanyol',
    'Everton', 'Fulham', 'Getafe', 'Hércules', 'Lecce', 'Liverpool', 'Mallorca', 'Manchester City',
    'Manchester United', 'Newcastle', 'Osasuna', 'Real Madrid', 'Real Sociedad', 'Sevilla',
    'Udinese', 'Valencia', 'Villarreal', 'West Brom', 'West Ham', 'Wigan Athletic', 'Zaragoza',
  ].map(club => [club, 'era2010', 20100908]),
  ...['Bologna', 'Genoa', 'Inter Milan', 'Bari', 'Cesena', 'Deportivo La Coruña', 'Manchester City']
    .map(club => [club, 'era2010', 20100909]),
  ...['Bari', 'Chievo Verona', 'Roma', 'Sampdoria', 'Parma', 'Palermo', 'Genoa', 'Bologna']
    .map(club => [club, 'era2010', 20100910]),
  ...['Hannover 96', 'Mainz', 'Nürnberg', 'Köln', 'St. Pauli', 'Bayer Leverkusen', 'Bayern Munich',
    'Stuttgart', 'Schalke 04', 'Bari', 'Chievo Verona'].map(club => [club, 'era2010', 20100911]),
  ...['Mainz', 'Getafe', 'Köln', 'Nürnberg', 'St. Pauli', 'Bari', 'Hannover 96', 'Chievo Verona']
    .map(club => [club, 'era2010', 20100912]),
  ...['Sochaux', 'PSG', 'Toulouse', 'Brest', 'Arles-Avignon', 'Mainz', 'Getafe', 'Bari']
    .map(club => [club, 'era2010', 20100913]),
  ...['Toulouse', 'Lyon', 'Sochaux', 'Brest', 'Arles-Avignon', 'Mainz', 'Getafe', 'Bari']
    .map(club => [club, 'era2010', 20100914]),
  ...['Brest', 'Arles-Avignon', 'PSG', 'Saint-Étienne', 'Montpellier', 'Lyon', 'Toulouse', 'Sochaux']
    .map(club => [club, 'era2010', 20100915]),
  ...['GFC Ajaccio', 'Angers', 'Nantes', 'PSG', 'Rennes', 'Udinese', 'Toulouse', 'Arsenal']
    .map(club => [club, 'era2015', 20150902]),
  ...['Arsenal', 'West Brom', 'Villarreal', 'Liverpool', 'Manchester United', 'Norwich City', 'Aston Villa', 'Nantes']
    .map(club => [club, 'era2015', 20150903]),
  ...['Darmstadt', 'Schalke 04', 'Werder Bremen', 'Arsenal', 'West Brom', 'Nantes', 'GFC Ajaccio', 'Aston Villa']
    .map(club => [club, 'era2015', 20150904]),
  ...['Las Palmas', 'Levante', 'Norwich City', 'Aston Villa', 'Darmstadt', 'Schalke 04', 'Werder Bremen', 'West Brom']
    .map(club => [club, 'era2015', 20150905]),
  ...['Norwich City', 'Aston Villa', 'West Brom', 'Las Palmas', 'Levante', 'Darmstadt', 'Frosinone', 'Barcelona']
    .map(club => [club, 'era2015', 20150906]),
];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function engine(resolveDir) {
  const { outputFiles } = await build({
    stdin: { resolveDir, contents: `
      export * as cm from './src/lib/clubManager';
      export { turnOnNoSack } from './src/lib/clubManagerStart';
      export { ensureAllEraRosters } from './src/lib/clubManagerEras';
      export { keyedRng } from './src/lib/keyedRng';
      export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    ` },
    platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  });
  const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  await game.ensureAllEraRosters();
  return game;
}

function simulate(game, team, era, edition) {
  const { cm } = game;
  const setup = {
    inSeasonRatings: true, marketFit: true, historicalMatchdayCover: 1,
    ...(edition ? { historicalRoster: edition, historicalTransferCover: 1 } : { latestRosters: true }),
  };
  Math.random = game.keyedRng('compare season|' + team + '|' + era);
  let clock = Date.UTC(2026, 7, 1);
  Date.now = () => clock++;
  let state = cm.startCareer(team, era, undefined, undefined, undefined, undefined, setup);
  state = game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...state, worldRatingSeason: state.season })));
  if (edition) assert.equal(state.historicalRoster, edition);
  const hashes = [digest(state)];
  let matches = 0;
  for (let i = 0; i < 100; i++) {
    const before = digest(state);
    const result = cm.playNextEntry(state, { skipHalftime: true });
    assert.equal(digest(state), before, team + ' input changed at step ' + i);
    assert.ok(!result.blocked);
    if (result.kind === 'match') matches++;
    hashes.push(digest(result));
    state = result.state;
    if (result.kind === 'seasonOver') {
      assert.ok(i > 20 && matches > 20);
      return { hashes, matches };
    }
  }
  assert.fail('Season did not finish at ' + team);
}

const original = { random: Math.random, now: Date.now };
try {
  const before = await engine(prior);
  const after = await engine(current);
  for (const args of starts) {
    const previous = simulate(before, ...args);
    const next = simulate(after, ...args);
    const label = args[0] + ' ' + args[1];
    assert.equal(next.matches, previous.matches, label);
    assert.equal(next.hashes.length, previous.hashes.length, label);
    previous.hashes.forEach((value, index) => assert.equal(next.hashes[index], value, label + ' at step ' + index));
    console.log(label, next.hashes.length - 2, next.matches,
      createHash('sha256').update(next.hashes.join('')).digest('hex'));
  }
} finally {
  Math.random = original.random;
  Date.now = original.now;
}
