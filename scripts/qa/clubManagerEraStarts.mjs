// Exercise fresh historical starts in a local production build without preloading a career.
import assert from 'node:assert/strict';
// --defenders includes the 2005 and 2010 corrections. --webkit switches engines.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'dukb-club-manager-save';
const engine = process.argv.includes('--webkit') ? webkit : chromium;
// Use --prior-2020 only with the build before the Cádiz and Crotone update.
const prior = process.argv.includes('--prior-2020');
// --upgrade loads a real slot from PRIOR_PORT under the same origin.
// --carry-2020 compares two builds that both use the January return rules.
// Keep bare --upgrade for the original pre-Cádiz build.
const carry2020 = process.argv.includes('--carry-2020');
const upgrade = carry2020 || process.argv.includes('--upgrade');
const oldPort = Number(process.env.PRIOR_PORT);
if (upgrade) assert.ok(oldPort > 0 && oldPort < 65536 && oldPort !== Number(process.env.PORT));
// --pairings --upgrade reads seven slots from the Cádiz and Crotone build.
const pairings = process.argv.includes('--pairings');
const promoted = process.argv.includes('--promoted');
// --villa-burnley also checks the five clubs linked to these moves.
// --before-england retains the previous fresh-start checks on that build.
const english = process.argv.includes('--villa-burnley');
const beforeEngland = process.argv.includes('--before-england');
// With --upgrade, create the slots on the Villa and Burnley edition.
// --before-newcastle retains its original fresh start and loan checks.
const newcastle = process.argv.includes('--newcastle-2020');
const beforeNewcastle = process.argv.includes('--before-newcastle');
const getafe = process.argv.includes('--getafe-2020');
const winter = process.argv.includes('--winter-2020');
const beforeWinter = process.argv.includes('--before-winter');
const backLines = process.argv.includes('--back-lines');
const autumn = process.argv.includes('--autumn-2015');
const france05 = process.argv.includes('--france-2005');
const beforeFrance05 = process.argv.includes('--before-france-2005') || (france05 && upgrade);
const bundesliga05 = process.argv.includes('--bundesliga-2005');
const beforeBundesliga05 = process.argv.includes('--before-bundesliga-2005') || (bundesliga05 && upgrade);
const italy05 = process.argv.includes('--italy-2005');
const beforeItaly05 = process.argv.includes('--before-italy-2005') || (italy05 && upgrade);
const siena05 = process.argv.includes('--siena-2005');
const beforeSiena05 = process.argv.includes('--before-siena-2005') || (siena05 && upgrade);
const messina05 = process.argv.includes('--messina-2005');
const beforeMessina05 = process.argv.includes('--before-messina-2005') || (messina05 && upgrade);
const bayer05 = process.argv.includes('--leverkusen-2005');
const beforeBayer05 = process.argv.includes('--before-leverkusen-2005') || (bayer05 && upgrade);
const empoli05 = process.argv.includes('--empoli-2005');
const beforeEmpoli05 = process.argv.includes('--before-empoli-2005') || (empoli05 && upgrade);
const ascoli05 = process.argv.includes('--ascoli-2005');
const beforeAscoli05 = process.argv.includes('--before-ascoli-2005') || (ascoli05 && upgrade);
const racing05 = process.argv.includes('--racing-2005');
const beforeRacing05 = process.argv.includes('--before-racing-2005') || (racing05 && upgrade);
const getafe05 = process.argv.includes('--getafe-2005');
const beforeGetafe05 = process.argv.includes('--before-getafe-2005') || (getafe05 && upgrade);
const westHam05 = process.argv.includes('--west-ham-2005');
const beforeWestHam = process.argv.includes('--before-west-ham') || (westHam05 && upgrade);
async function checkMarketFilters(page, read, width) {
  const names = ['Exact position', 'Age range', 'Price range', 'Selling league', 'Nationality', 'Sort players'];
  const menu = name => page.getByRole('combobox', { name, exact: true });
  const before = JSON.parse(await read());
  const wasLight = await page.evaluate(() => document.documentElement.classList.contains('light'));
  const select = menu(names[0]);
  await select.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  for (const light of [false, true]) {
    await page.evaluate(enable => document.documentElement.classList.toggle('light', enable), light);
    const ratios = [];
    for (const name of names) {
      const info = await menu(name).evaluate(el => {
        const css = getComputedStyle(el);
        const luminance = rgb => {
          const values = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(x => Number(x) / 255)
            .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
          return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
        };
        const text = luminance(css.color), fill = luminance(css.backgroundColor);
        const rect = el.getBoundingClientRect();
        return {
          appearance: css.appearance, light: fill > text,
          ratio: (Math.max(text, fill) + .05) / (Math.min(text, fill) + .05),
          fits: rect.left >= 0 && rect.right <= innerWidth + 1 && rect.height >= 44,
          arrow: el.nextElementSibling?.getAttribute('aria-hidden') === 'true',
        };
      });
      assert.equal(info.appearance, 'none', name);
      assert.equal(info.light, light, name);
      assert.ok(info.ratio >= 4.5 && info.fits && info.arrow, name + ' ' + JSON.stringify(info));
      ratios.push(info.ratio);
    }
    console.log(engine.name(), width, light ? 'light' : 'dark', 'six filters, minimum contrast', Math.min(...ratios).toFixed(2));
    if (process.env.SHOTS) await page.screenshot({
      path: process.env.SHOTS + '/west-ham-filters-' + engine.name() + '-' + width + (light ? '-light' : '-dark') + '.png',
    });
  }
  await page.evaluate(enable => document.documentElement.classList.toggle('light', enable), wasLight);
  for (const name of names) {
    const control = menu(name);
    const prior = await control.inputValue();
    await control.selectOption({ index: 1 });
    assert.notEqual(await control.inputValue(), prior);
    await control.selectOption(prior);
    assert.equal(await control.inputValue(), prior);
  }
  const after = JSON.parse(await read());
  for (const key of ['squad', 'budget', 'loanedOut', 'westHamReturns05', 'week']) assert.deepEqual(after[key], before[key]);
}

const franceStarts05 = [
  ...['AC Ajaccio', 'AC Ajaccio', 'Le Mans', 'Le Mans', 'Lens']
    .map((club, i) => [club, 2005, 'France', 'Ligue 1', i % 2 ? 1366 : 320]),
  ['Juventus', 2005, 'Italy', 'Serie A', 1366],
];
const bundesligaStarts05 = ['Wolfsburg', 'Wolfsburg', 'Hertha BSC', 'Hertha BSC']
  .map((club, i) => [club, 2005, 'Germany', 'Bundesliga', i % 2 ? 1366 : 320]);
const italyStarts05 = ['Cagliari', 'Cagliari', 'Livorno', 'Livorno', 'Inter Milan', 'Juventus', 'Lazio', 'Reggina']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const sienaStarts05 = ['Siena', 'Siena', 'Juventus', 'Reggina']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const messinaStarts05 = ['Messina', 'Messina', 'Juventus', 'AC Milan', 'Roma', 'Udinese']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const bayerStarts05 = ['Bayer Leverkusen', 'Bayer Leverkusen']
  .map((club, i) => [club, 2005, 'Germany', 'Bundesliga', i % 2 ? 1366 : 320]);
const empoliStarts05 = ['Empoli', 'Empoli', 'AC Milan', 'Fiorentina', 'Ascoli', 'Udinese']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const ascoliStarts05 = ['Ascoli', 'Ascoli', 'Udinese', 'Empoli', 'Roma', 'Chievo Verona', 'Livorno', 'Sampdoria']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const racingStarts05 = [
  ...['Racing Santander', 'Racing Santander', 'Sevilla', 'Espanyol', 'Valencia', 'Celta Vigo', 'Atlético Madrid']
    .map((club, i) => [club, 2005, 'Spain', 'La Liga', i % 2 ? 1366 : 320]),
  ['Birmingham City', 2005, 'England', 'Premier League', 1366],
];
const getafeStarts05 = ['Getafe', 'Getafe', 'Málaga', 'Valencia', 'Atlético Madrid', 'Real Betis', 'Mallorca']
  .map((club, i) => [club, 2005, 'Spain', 'La Liga', i % 2 ? 1366 : 320]);
const westHamStarts05 = [
  ['West Ham', 2005, 'England', 'Premier League', 320],
  ['West Ham', 2005, 'England', 'Premier League', 1366],
  ['Manchester United', 2005, 'England', 'Premier League', 320],
  ['Arsenal', 2005, 'England', 'Premier League', 1366],
  ['Coventry City', 2005, 'England', 'Championship', 320],
  ['Treviso', 2005, 'Italy', 'Serie A', 320],
];
const kaiserslautern05 = process.argv.includes('--kaiserslautern-2005');
const beforeKaiserslautern = process.argv.includes('--before-kaiserslautern') || (kaiserslautern05 && upgrade);
const germanStarts05 = [
  ['Kaiserslautern', 2005, 'Germany', 'Bundesliga', 320],
  ['Kaiserslautern', 2005, 'Germany', 'Bundesliga', 1366],
  ['Schalke 04', 2005, 'Germany', 'Bundesliga', 320],
  ['Schalke 04', 2005, 'Germany', 'Bundesliga', 1366],
  ['Treviso', 2005, 'Italy', 'Serie A', 320],
  ['Lazio', 2005, 'Italy', 'Serie A', 1366],
];
const treviso05 = process.argv.includes('--treviso-2005');
const beforeTreviso = process.argv.includes('--before-treviso') || (treviso05 && upgrade);
const trevisoStarts = ['Treviso', 'Treviso', 'Udinese', 'Lazio', 'Lazio', 'Inter Milan']
  .map((club, i) => [club, 2005, 'Italy', 'Serie A', i % 2 ? 1366 : 320]);
const alaves05 = process.argv.includes('--alaves-2005');
const beforeAlaves = process.argv.includes('--before-alaves') || (alaves05 && upgrade);
const alavesStarts = ['Alavés', 'Alavés', 'Mallorca', 'Osasuna', 'Celta Vigo', 'Málaga', 'Barcelona', 'Real Betis']
  .map((club, i) => [club, 2005, 'Spain', 'La Liga', i % 2 ? 1366 : 320]);
const nancy05 = process.argv.includes('--nancy-2005');
const beforeNancy = process.argv.includes('--before-nancy') || (nancy05 && upgrade);
const nancyStarts = [
  ['Nancy', 2005, 'France', 'Ligue 1', 320],
  ['Nancy', 2005, 'France', 'Ligue 1', 1366],
  ['Rennes', 2005, 'France', 'Ligue 1', 320],
  ['AC Ajaccio', 2005, 'France', 'Ligue 1', 1366],
  ['Cádiz', 2005, 'Spain', 'La Liga', 320],
  ['Troyes', 2005, 'France', 'Ligue 1', 1366],
];
const cadiz05 = process.argv.includes('--cadiz-2005');
const beforeCadiz = process.argv.includes('--before-cadiz') || (cadiz05 && upgrade);
const cadizStarts = [
  ['Cádiz', 2005, 'Spain', 'La Liga', 320],
  ['Cádiz', 2005, 'Spain', 'La Liga', 1366],
  ['Real Betis', 2005, 'Spain', 'La Liga', 320],
  ['Valencia', 2005, 'Spain', 'La Liga', 1366],
  ['Racing Santander', 2005, 'Spain', 'La Liga', 320],
  ['Troyes', 2005, 'France', 'Ligue 1', 1366],
];
const troyes05 = process.argv.includes('--troyes-2005');
const beforeTroyes = process.argv.includes('--before-troyes') || (troyes05 && upgrade);
const window05 = process.argv.includes('--window-2005') || troyes05 || cadiz05 || nancy05 || alaves05 || treviso05 || kaiserslautern05 || westHam05 || getafe05 || racing05 || ascoli05 || empoli05 || bayer05 || messina05 || siena05 || italy05 || bundesliga05 || france05;
const troyesStarts = [
  ['Troyes', 2005, 'France', 'Ligue 1', 320],
  ['Troyes', 2005, 'France', 'Ligue 1', 1366],
  ['PSG', 2005, 'France', 'Ligue 1', 320],
  ['Nantes', 2005, 'France', 'Ligue 1', 1366],
  ['Monaco', 2005, 'France', 'Ligue 1', 320],
];
const troyesMoves = [
  ['Sébastien Grax', 'Monaco'], ['Stéphen Drouin', 'Nantes'],
  ['Branko Boskovic', 'PSG'], ['Ibrahima Faye', 'Caen'],
];
const before05 = process.argv.includes('--before-window-2005');
const windowStarts = [
  ['Cádiz', 2005, 'Spain', 'La Liga', 320],
  ['Alavés', 2005, 'Spain', 'La Liga', 1366],
  ['Ascoli', 2005, 'Italy', 'Serie A', 320],
  ['Treviso', 2005, 'Italy', 'Serie A', 1366],
  ['Nancy', 2005, 'France', 'Ligue 1', 1366],
  ['Troyes', 2005, 'France', 'Ligue 1', 320],
  ['Málaga', 2005, 'Spain', 'La Liga', 320],
  ['Köln', 2005, 'Germany', 'Bundesliga', 1366],
];
const england15 = process.argv.includes('--england-2015');
const beforeLasPalmas15 = process.argv.includes('--before-las-palmas-2015');
const beforeDarmstadt15 = process.argv.includes('--before-darmstadt-2015');
const beforeEngland15 = process.argv.includes('--before-england-2015') || (england15 && upgrade);
const englandStarts15 = [
  ...['Arsenal', 'West Brom'].flatMap(club => [320, 1366].map(w => [club, 2015, 'England', 'Premier League', w])),
  ['Norwich City', 2015, 'England', 'Premier League', 320],
  ['Aston Villa', 2015, 'England', 'Premier League', 1366],
  ['Liverpool', 2015, 'England', 'Premier League', 320],
  ['Manchester United', 2015, 'England', 'Premier League', 1366],
  ['Villarreal', 2015, 'Spain', 'La Liga', 320],
];
const france15 = process.argv.includes('--france-2015');
const franceStarts15 = ['GFC Ajaccio', 'Angers', 'Nantes'].flatMap(club =>
  [320, 1366].map(w => [club, 2015, 'France', 'Ligue 1', w]));
const promotedFrance10 = process.argv.includes('--promoted-france-2010');
const beforeFrance10 = process.argv.includes('--before-promoted-france-2010') || (promotedFrance10 && upgrade);
const promotedFranceStarts = ['Brest', 'Arles-Avignon'].flatMap(club =>
  [320, 1366].map(w => [club, 2010, 'France', 'Ligue 1', w]));
const toulouse10 = process.argv.includes('--toulouse-2010');
const beforeToulouse10 = process.argv.includes('--before-toulouse-2010') || (toulouse10 && upgrade);
const toulouseStarts = [320, 1366].map(w => ['Toulouse', 2010, 'France', 'Ligue 1', w]);
const sochaux10 = process.argv.includes('--sochaux-2010');
const beforeSochaux10 = process.argv.includes('--before-sochaux-2010') || (sochaux10 && upgrade);
const sochauxStarts = [320, 1366].map(w => ['Sochaux', 2010, 'France', 'Ligue 1', w]);
const german10 = process.argv.includes('--bundesliga-2010');
const beforeMainz10 = process.argv.includes('--before-mainz-2010') || process.argv.includes('--from-bundesliga');
const beforeGerman10 = process.argv.includes('--before-bundesliga-2010') || (german10 && upgrade && !beforeMainz10);
const germanStarts = ['Hannover 96', 'Nürnberg', 'Mainz', 'Köln', 'St. Pauli']
  .map((c, i) => [c, 2010, 'Germany', 'Bundesliga', i % 2 ? 1366 : 320]);
const bari10 = process.argv.includes('--bari-2010');
const beforeBari = process.argv.includes('--before-bari-2010') || (bari10 && upgrade);
const bariStarts = [320, 1366].map(w => ['Bari', 2010, 'Italy', 'Serie A', w]);
const bologna10 = process.argv.includes('--bologna-2010');
const beforeBologna = process.argv.includes('--before-bologna-2010') || (bologna10 && upgrade);
const bolognaStarts = [320, 1366].map(w => ['Bologna', 2010, 'Italy', 'Serie A', w]);
const transfers10 = process.argv.includes('--transfers-2010');
const beforeTransfers = process.argv.includes('--before-transfers-2010') || (transfers10 && upgrade);
const transfersStarts10 = ['Manchester City', 'Deportivo La Coruña', 'Valencia'].flatMap(c =>
  [320, 1366].map(w => c === 'Manchester City' ? [c, 2010, 'England', 'Premier League', w] : [c, 2010, 'Spain', 'La Liga', w]));
const udinese10 = process.argv.includes('--udinese-2010');
const beforeUdinese = process.argv.includes('--before-udinese-2010') || (udinese10 && upgrade);
const italyStarts10 = ['Udinese', 'Chievo Verona'].flatMap(c =>
  [320, 1366].map(w => [c, 2010, 'Italy', 'Serie A', w]));
const spain10 = process.argv.includes('--spain-2010');
const beforeSpain = process.argv.includes('--before-spain-2010') || (spain10 && upgrade);
const spainStarts = ['Racing Santander', 'Sporting Gijón'].flatMap(c =>
  [320, 1366].map(w => [c, 2010, 'Spain', 'La Liga', w]));
const sun10 = process.argv.includes('--sunderland-2010');
const beforeSun = process.argv.includes('--before-sunderland-2010') || (sun10 && upgrade);
const sunStarts = [320, 1366].map(w => ['Sunderland', 2010, 'England', 'Premier League', w]);
const pool10 = process.argv.includes('--blackpool-2010');
const beforePool = process.argv.includes('--before-blackpool-2010') || (pool10 && upgrade);
const poolStarts = [320, 1366].map(w => ['Blackpool', 2010, 'England', 'Premier League', w]);
const cesena10 = process.argv.includes('--cesena-2010');
const beforeCesena10 = process.argv.includes('--before-cesena-2010') || (cesena10 && upgrade);
const cesenaStarts = [320, 1366].map(width => ['Cesena', 2010, 'Italy', 'Serie A', width]);
cesenaStarts.push(['Genoa', 2010, 'Italy', 'Serie A', 375], ['Udinese', 2010, 'Italy', 'Serie A', 768]);
const brescia10 = process.argv.includes('--brescia-2010');
const beforeBrescia10 = process.argv.includes('--before-brescia-2010') || (brescia10 && upgrade);
const bresciaStarts = [320, 1366].map(width => ['Brescia', 2010, 'Italy', 'Serie A', width]);
const september = process.argv.includes('--september-2010');
const beforeSeptember = process.argv.includes('--before-september');
const septemberStarts = [
  ['Cesena', 2010, 'Italy', 'Serie A', 320],
  ['Blackpool', 2010, 'England', 'Premier League', 1366],
  ['Arles-Avignon', 2010, 'France', 'Ligue 1', 320],
  ['Levante', 2010, 'Spain', 'La Liga', 320],
  ['Málaga', 2010, 'Spain', 'La Liga', 1366],
  ['St. Pauli', 2010, 'Germany', 'Bundesliga', 1366],
];
const autumnStarts = [
  ['Frosinone', 2015, 'Italy', 'Serie A', 320],
  ['Juventus', 2015, 'Italy', 'Serie A', 1366],
  ['Getafe', 2015, 'Spain', 'La Liga', 320],
  ['Atlético Madrid', 2015, 'Spain', 'La Liga', 1366],
  ['Málaga', 2015, 'Spain', 'La Liga', 320],
  ['Watford', 2015, 'England', 'Premier League', 1366],
];
const backStarts = [
  ['Freiburg', 2020, 'Germany', 'Bundesliga', 320],
  ['Union Berlin', 2020, 'Germany', 'Bundesliga', 1366],
  ['Mainz', 2020, 'Germany', 'Bundesliga', 320],
  ['Wolfsburg', 2020, 'Germany', 'Bundesliga', 1366],
  ['Lille', 2020, 'France', 'Ligue 1', 320],
  ['Fiorentina', 2020, 'Italy', 'Serie A', 1366],
];
const winterStarts = ['Getafe', 'Manchester City', 'Atlético Madrid', 'Arsenal'].map((name, i) =>
  [name, 2020, ...(['Arsenal', 'Manchester City'].includes(name) ? ['England', 'Premier League'] : ['Spain', 'La Liga']),
    i % 2 === Number(engine === webkit) ? 320 : 1408]);
const winterLoans = [
  ['Abdoulay Diaby', 'Sporting CP', 'Getafe', '2021-01-17'],
  ['Ante Palaversa', 'Manchester City', 'Getafe', '2021-01-25'],
  ['Víctor Mollejo', 'Atlético Madrid', 'Getafe', '2021-01-31'],
];
const beforeGetafe = process.argv.includes('--before-getafe');
const getafeStarts = ['Getafe', 'Levante', 'Granada', 'Alavés', 'Valencia', 'Chelsea', 'Watford'].map((name, i) =>
  [name, 2020, ...(name === 'Watford' ? ['England', 'Championship'] : name === 'Chelsea'
    ? ['England', 'Premier League'] : ['Spain', 'La Liga']), i % 2 === Number(engine === webkit) ? 320 : 1408]);
const leftGetafe = ['Kenedy', 'Deyverson', 'Peter Etebo', 'Jason Remeseiro', 'Amath Ndiaye', 'Fayçal Fajr', 'Antunes'];
const valladolid = process.argv.includes('--valladolid-2020');
const beforeValladolid = process.argv.includes('--before-valladolid');
const city = 'Manchester City';
const moves = [['Enes Ünal', 'Getafe'], ['Sandro Ramírez', 'Huesca'], ['Matheus Fernandes', 'Barcelona'], ['Pedro Porro', city]];
const valladolidStarts = ['Valladolid', ...moves.map(([, club]) => club)].map((name, i) =>
  [name, 2020, ...(name === city ? ['England', 'Premier League'] : ['Spain', 'La Liga']), i % 2 === Number(engine === webkit) ? 320 : 1408]);
const eibar = process.argv.includes('--eibar-2020');
const beforeEibar = process.argv.includes('--before-eibar');
const eibarStarts = ['Eibar', 'Sevilla', 'Real Sociedad', 'Valladolid', 'Lazio'].map((name, i) =>
  [name, 2020, ...(name === 'Lazio' ? ['Italy', 'Serie A'] : ['Spain', 'La Liga']), i % 2 === Number(engine === webkit) ? 320 : 1408]);
const formerEibar = ['Álvaro Tejero', 'Pablo de Blasis', 'Gonzalo Escalante', 'Fabián Orellana'];
const newcastleStarts = [
  ['Newcastle', 'England', 'Premier League'],
  ['Eintracht Frankfurt', 'Germany', 'Bundesliga'],
  ['Gladbach', 'Germany', 'Bundesliga'],
  ['Inter Milan', 'Italy', 'Serie A'],
  ['Alavés', 'Spain', 'La Liga'],
  ['Eibar', 'Spain', 'La Liga'],
].map(([name, nation, league], i) => [name, 2020, nation, league, i % 2 === Number(engine === webkit) ? 320 : 1408]);
const departures = ['Christian Atsu', 'Danny Rose', 'Jetro Willems', 'Valentino Lazaro', 'Florian Lejeune', 'Yoshinori Muto'];
const englishStarts = [
  ['Aston Villa', 'England', 'Premier League'],
  ['Burnley', 'England', 'Premier League'],
  ['Chelsea', 'England', 'Premier League'],
  ['Brighton', 'England', 'Premier League'],
  ['Newcastle', 'England', 'Premier League'],
  ['Alavés', 'Spain', 'La Liga'],
  ['Schalke 04', 'Germany', 'Bundesliga'],
].map(([name, nation, league], i) => [name, 2020, nation, league, i % 2 === Number(engine === webkit) ? 320 : 1408]);
const revised2020 = [
  ['Elche', 2020, 'Spain', 'La Liga', 320],
  ['Huesca', 2020, 'Spain', 'La Liga', 1408],
  ['Spezia', 2020, 'Italy', 'Serie A', 320],
  ['Sampdoria', 2020, 'Italy', 'Serie A', 1408],
  ['Benevento', 2020, 'Italy', 'Serie A', 320],
  ['Angers', 2020, 'France', 'Ligue 1', 1408],
  ['Crotone', 2020, 'Italy', 'Serie A', 320],
].map(([name, year, nation, league, width]) => [name, year, nation, league,
  engine === chromium ? width : width === 320 ? 1408 : 320]);
const upgradeStarts = [
  ['Cádiz', 2020, 'Spain', 'La Liga', 320],
  ['Crotone', 2020, 'Italy', 'Serie A', 1408],
  ['Torino', 2020, 'Italy', 'Serie A', 320],
  ['Napoli', 2020, 'Italy', 'Serie A', 1408],
  ['Alavés', 2020, 'Spain', 'La Liga', 320],
  ['Granada', 2020, 'Spain', 'La Liga', 1408],
];
const loans = process.argv.includes('--loans') || pairings || english || newcastle || eibar || valladolid || getafe || winter ? [
  ['Ethan Ampadu','Chelsea','Sheffield United','2021-05-31'],
  ['Jeison Murillo','Sampdoria','Celta Vigo','2021-06-30'],
  ['Jesús Vallejo','Real Madrid','Granada','2021-06-30'],
  ['Nehuén Pérez','Atlético Madrid','Granada','2021-06-30'],
  ...(prior || promoted || beforeEngland || beforeNewcastle || beforeEibar || beforeValladolid || beforeGetafe ? [] : [
    ...(!beforeWinter ? winterLoans : []),
    ['Cucho Hernández', 'Watford', 'Getafe', '2021-06-30'],
    ['Darío Poveda', 'Atlético Madrid B', 'Getafe', '2021-06-30'],
    ['Kenedy', 'Chelsea', 'Granada', '2021-06-30'],
    ['Deyverson', 'Palmeiras', 'Alavés', '2021-05-31'],
    ['Hernâni', 'Levante', 'Al-Wehda', '2021-06-30'],
    ['Amath Ndiaye', 'Getafe', 'Mallorca', '2021-06-30'],
  ]),
  ...(prior || promoted || beforeEngland || beforeNewcastle || beforeEibar || beforeValladolid ? [] : [
    ['Jota', 'Benfica', 'Valladolid', '2021-06-30'],
    ['Pedro Porro', city, 'Sporting CP', '2022-06-30'],
  ]),
  ...(prior || promoted || beforeEngland || beforeNewcastle || beforeEibar ? [] : [
    ['Bryan Gil', 'Sevilla', 'Eibar', '2021-06-30'],
    ['Álex Pozo', 'Sevilla', 'Eibar', '2021-06-30'],
    ['Kévin Rodrigues', 'Real Sociedad', 'Eibar', '2021-06-30'],
    ['Recio', 'Leganés', 'Eibar', '2021-06-30'],
    ['Rafa Soares', 'Vitória de Guimarães', 'Eibar', '2021-06-30'],
    ['Álvaro Tejero', 'Eibar', 'Real Zaragoza', '2021-06-30'],
  ]),
  ...(prior || promoted || beforeEngland || beforeNewcastle ? [] : [
    ['Valentino Lazaro', 'Inter Milan', 'Gladbach', '2021-06-30'],
    ['Florian Lejeune', 'Newcastle', 'Alavés', '2021-06-30'],
    ['Yoshinori Muto', 'Newcastle', 'Eibar', '2021-06-30'],
  ]),
  ...(prior || promoted || beforeEngland ? [] : [
    ['Ross Barkley', 'Chelsea', 'Aston Villa', '2021-05-31'],
    ['Ally Samatta', 'Aston Villa', 'Fenerbahçe', '2021-06-30'],
  ]),
  ...(prior || promoted ? [] : [['Jeff Chabot', 'Sampdoria', 'Spezia', '2021-06-30']]),
  ...(prior ? [] : [
    ['Jeremías Ledesma', 'Rosario Central', 'Cádiz', '2021-06-30'],
    ['Lisandro Magallán', 'Ajax', 'Crotone', '2021-06-30'],
    ['Sebastiano Luperto', 'Napoli', 'Crotone', '2021-06-30'],
    ['Koffi Djidji', 'Torino', 'Crotone', '2021-06-30'],
  ]),
] : [];
const loanStarts = [...new Set(loans.flatMap(([, owner, club]) => [owner, club]))]
  .filter(name => !['Palmeiras', 'Atlético Madrid B', 'Al-Wehda', 'Mallorca', 'Benfica', 'Sporting CP', 'Ajax', 'Rosario Central', 'Fenerbahçe', 'Vitória de Guimarães', 'Leganés', 'Real Zaragoza'].includes(name)).map((name, i) => {
  const [nation, league] = ['Sampdoria', 'Napoli', 'Torino', 'Crotone', 'Spezia', 'Inter Milan'].includes(name) ? ['Italy', 'Serie A']
    : name === 'Watford' ? ['England', 'Championship']
    : name === 'Gladbach' ? ['Germany', 'Bundesliga']
    : [city, 'Chelsea', 'Sheffield United', 'Aston Villa', 'Newcastle'].includes(name) ? ['England', 'Premier League'] : ['Spain', 'La Liga'];
  return [name, 2020, nation, league, i % 2 === Number(engine === chromium) ? 320 : 1408];
});
const revised = process.argv.includes('--defenders') ? [
  ['Wigan Athletic', 2005, 'England', 'Premier League', engine === chromium ? 320 : 1408, {
    rating: 69, recorded: 14, players: ['Arjan de Zeeuw', 'Stéphane Henchoz'],
  }],
  ['Osasuna', 2005, 'Spain', 'La Liga', engine === chromium ? 1408 : 320, {
    rating: 68, recorded: 17, estimates: 'Carlos Cuéllar and Miguel Flaño', players: ['Carlos Cuéllar', 'Miguel Flaño'],
  }],
  ['Cagliari', 2005, 'Italy', 'Serie A', engine === chromium ? 320 : 1408, {
    rating: 68, recorded: 13, estimates: 'Francesco Bega', players: ['Francesco Bega', 'Michele Canini'],
  }],
  ['Livorno', 2005, 'Italy', 'Serie A', engine === chromium ? 1408 : 320, {
    rating: 71, recorded: 13, estimates: 'Alessandro Grandoni and Jorge Vargas', players: ['Alessandro Grandoni', 'Jorge Vargas'],
  }],
  ['Duisburg', 2005, 'Germany', 'Bundesliga', engine === chromium ? 320 : 1408, {
    rating: 66, recorded: 14, estimates: 'Uwe Möhrle and Marino Biliškov', players: ['Marino Biliškov', 'Uwe Möhrle'],
  }],
  ['Hércules', 2010, 'Spain', 'La Liga', engine === chromium ? 320 : 1408, {
    rating: 72, recorded: 17, estimates: 'Pamarot and Paz',
    players: ['Abraham Paz', 'Noé Pamarot', 'Sergio Rodri'],
  }],
  ['Lecce', 2010, 'Italy', 'Serie A', engine === chromium ? 1408 : 320, {
    rating: 68, recorded: 13, estimates: 'Ferrario and Fabiano Medina',
    players: ['Fabiano Medina', 'Stefano Ferrario'],
  }],
] : [];
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  timeout: 120000,
});
try {
  for (const [name, year, nation, league, width, expected] of england15 ? englandStarts15 : france15 ? franceStarts15 : promotedFrance10 ? promotedFranceStarts : toulouse10 ? toulouseStarts : sochaux10 ? sochauxStarts : german10 ? germanStarts : bari10 ? bariStarts : bologna10 ? bolognaStarts : transfers10 ? transfersStarts10 : udinese10 ? italyStarts10 : spain10 ? spainStarts : sun10 ? sunStarts : pool10 ? poolStarts : cesena10 ? cesenaStarts : brescia10 ? bresciaStarts : france05 ? franceStarts05 : bundesliga05 ? bundesligaStarts05 : italy05 ? italyStarts05 : siena05 ? sienaStarts05 : messina05 ? messinaStarts05 : bayer05 ? bayerStarts05 : empoli05 ? empoliStarts05 : ascoli05 ? ascoliStarts05 : racing05 ? racingStarts05 : getafe05 ? getafeStarts05 : westHam05 ? westHamStarts05 : kaiserslautern05 ? germanStarts05 : treviso05 ? trevisoStarts : alaves05 ? alavesStarts : nancy05 ? nancyStarts : cadiz05 ? cadizStarts : troyes05 ? troyesStarts : window05 ? windowStarts : september ? septemberStarts : autumn ? autumnStarts : backLines ? backStarts : winter ? winterStarts : getafe ? getafeStarts : valladolid ? valladolidStarts : eibar ? eibarStarts : newcastle ? newcastleStarts : english ? englishStarts : pairings ? revised2020 : upgrade ? upgradeStarts : [
    ...revised,
    ...loanStarts,
    ['Real Madrid', 2020, 'Spain', 'La Liga', 320],
    ['PSG', 2015, 'France', 'Ligue 1', 1366],
    ['Inter Milan', 2010, 'Italy', 'Serie A', 320],
    ['Chelsea', 2005, 'England', 'Premier League', 1366],
  ]) {
    const label = year + '-' + String(year + 1).slice(-2);
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: 820 }, hasTouch: touch, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      ] }] } });
    const loads = new Set();
    // The calendar sim sends its normal activity ping. Keep it offline and
    // wait for the POST before navigating away, including on WebKit.
    const activity = [];
    let previous = upgrade;
    await context.route('**/*', async request => {
      const url = new URL(request.request().url());
      if (toulouse10 && url.hostname.endsWith('.supabase.co') && url.pathname === '/rest/v1/game_completions') {
        const req = request.request();
        const headers = { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': req.headers()['access-control-request-headers'] || '*' };
        if (req.method() === 'OPTIONS') return request.fulfill({ status: 204, headers });
        if (req.method() === 'POST') {
          activity.push(req.postDataJSON().game);
          await request.fulfill({ status: 201, headers, body: '' });
          return;
        }
      }
      if (url.origin !== origin || request.request().method() !== 'GET') return request.abort();
      const era = url.pathname.match(/clubManagerEra(20\d\d)-/);
      if (era) loads.add(era[1]);
      if (previous) {
        url.port = String(oldPort);
        // WebKit leaves gaps between lazy imports. A pooled connection
        // can otherwise be reused just as the old preview closes it.
        const response = await request.fetch({
          url: url.href, maxRedirects: 0, headers: { ...request.request().headers(), connection: 'close' },
        });
        return request.fulfill({ response });
      }
      return request.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(55000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const button = name => page.getByRole('button', { name }).first();
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const closeVisibleDialog = async dialog => {
      const close = dialog.getByRole('button', { name: 'Close', exact: true });
      assert.ok(await close.evaluate(e => {
        const rect = e.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && e.contains(document.elementFromPoint(
          rect.left + rect.width / 2, rect.top + rect.height / 2));
      }));
      if (touch) await close.tap(); else await close.click();
    };
    const fit = async node => {
      assert.ok(await node.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    };
    try {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(button(label));
      await press(button(new RegExp(nation)));
      // A loaded flag adds its country before the team in the accessible name.
      // Match the exact team label whether the image loaded or fell back.
      const team = page.getByRole('button').filter({ has: page.getByText(name, { exact: true }) }).first();
      const division = button(new RegExp('^' + league));
      await team.or(division).first().waitFor();
      if (!(await team.isVisible())) await press(division);
      await press(team);
      if (english && ['Aston Villa', 'Burnley'].includes(name)) {
        const estimate = team.getByText(/has an estimated value/);
        if (upgrade) assert.equal(await estimate.count(), 0);
        else {
          await estimate.waitFor();
          await fit(estimate);
          assert.ok((await estimate.textContent()).includes(name === 'Burnley' ? 'Josh Benson' : 'Jacob Ramsey'));
          assert.ok((await team.innerText()).includes((name === 'Burnley' ? 23 : 24) + ' players recorded'));
        }
      }
      if (expected) {
        const note = team.getByText(/Estimated values for/);
        if (expected.estimates) {
          await note.waitFor();
          assert.ok((await note.textContent()).includes('Estimated values for ' + expected.estimates));
          await fit(note);
        } else assert.equal(await note.count(), 0);
        await fit(team);
        assert.equal(await team.getByText(String(expected.rating), { exact: true }).count(), 1);
        assert.ok((await team.innerText()).includes(expected.recorded + ' players recorded'));
      }
      if (kaiserslautern05 && name === 'Kaiserslautern') {
        await fit(team);
        assert.ok((await team.innerText()).includes((beforeKaiserslautern ? 15 : 27) + ' players recorded'));
        const note = team.getByText(/Estimated values for/);
        if (beforeKaiserslautern) assert.equal(await note.count(), 0);
        else {
          await fit(note);
          const names = (await note.getAttribute('title')).split(/, | and /);
          assert.equal(names.length, 12);
          assert.ok(names.includes('Boubacar Sanogo') && names.includes('Carsten Jancker'));
          assert.ok(!names.includes('Matthias Henn'));
        }
      }
      if (treviso05 && name === 'Treviso') {
        await fit(team);
        assert.ok((await team.innerText()).includes((beforeTreviso ? 9 : 28) + ' players recorded'));
        const note = team.getByText(/Estimated values for/);
        await fit(note);
        const names = (await note.getAttribute('title')).split(/, | and /);
        assert.equal(names.length, beforeTreviso ? 3 : 20);
        assert.equal(names.includes('Dino Fava'), !beforeTreviso);
      }
      if (alaves05 && name === 'Alavés') {
        const note = team.getByText(/Estimated values for/);
        await fit(note);
        await fit(team);
        assert.ok((await team.innerText()).includes((beforeAlaves ? 9 : 26) + ' players recorded'));
        const names = (await note.getAttribute('title')).split(/, | and /);
        assert.equal(names.length, beforeAlaves ? 2 : 15);
        assert.equal(names.includes('Nenê'), !beforeAlaves);
        assert.ok(!names.includes('Rodolfo Bodipo'));
      }
      if (nancy05 && name === 'Nancy') {
        const note = team.getByText(/Estimated values for/);
        await fit(note);
        await fit(team);
        assert.ok((await team.innerText()).includes((beforeNancy ? 6 : 20) + ' players recorded'));
        if (!beforeNancy) {
          assert.ok((await note.innerText()).includes('everyone except Michaël Chrétien, Adrián Sarkisian, Benjamin Gavanon and Pascal Berenguer'));
          const names = (await note.getAttribute('title')).split(/, | and /);
          assert.equal(names.length, 16);
          for (const p of ['Jonathan Brison', 'Monsef Zerka', 'Éli Kroupi', 'Olivier Sorin']) assert.ok(names.includes(p));
          assert.ok(!names.includes('Michaël Chrétien'));
          if (process.env.SHOTS) {
            await team.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await page.screenshot({ path: process.env.SHOTS + '/nancy-pick-' + engine.name() + '-' + width + '.png' });
          }
        }
      }
      if (cadiz05 && name === 'Cádiz') {
        const note = team.getByText(/Estimated values for/);
        await fit(note);
        const estimates = await note.innerText();
        const names = beforeCadiz ? estimates : await note.getAttribute('title');
        for (const p of ['Alejandro Varela', 'Raúl López', 'Fabián Estoyanoff', 'Matías Pavoni']) {
          assert.equal(names.includes(p), !beforeCadiz, p);
        }
        assert.ok(!names.includes('Benjamín'));
        if (!beforeCadiz) {
          assert.ok(estimates.includes('everyone except Benjamín and Fernando Morán'));
          assert.ok((await note.boundingBox()).height <= 160);
        }
        assert.ok((await team.innerText()).includes((beforeCadiz ? 4 : 18) + ' players recorded'));
        if (process.env.SHOTS && !beforeCadiz) {
          await team.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.screenshot({ path: process.env.SHOTS + '/cadiz-pick-' + engine.name() + '-' + width + '.png' });
        }
      }
      if (troyes05 && name === 'Troyes') {
        const note = team.getByText(/Estimated values for/);
        await fit(note);
        const estimates = await note.innerText();
        for (const p of ['Ibrahima Faye', 'Jean-Louis Montero', 'Gharib Amzine', 'Benjamin Nivet', 'Blaise Matuidi', 'Zied Jaziri']) {
          assert.equal(estimates.includes(p), !beforeTroyes, p);
        }
        assert.ok((await team.innerText()).includes((beforeTroyes ? 7 : 13) + ' players recorded'));
      }
      const row = page.locator('[data-cm-job-row]');
      await row.getByText(name, { exact: true }).waitFor();
      await fit(row);
      if (udinese10 || spain10 || sun10 || pool10 || (cesena10 && name === 'Cesena')) {
        const racing = name === 'Racing Santander';
        const home = name === 'Udinese';
        const total = udinese10 ? beforeUdinese ? home ? 15 : 12 : home ? 28 : 29 : spain10 ? (racing ? 16 : 17) + (beforeSpain ? 0 : 8) : sun10 ? beforeSun ? 21 : 29 : pool10 ? beforePool ? 10 : 30 : beforeCesena10 ? 8 : 27;
        assert.ok((await team.innerText()).includes(total + ' players recorded'));
        await press(button(udinese10 || spain10 || sun10 ? 'Compare eras' : 'View squad'));
        const dialog = page.getByRole('dialog');
        if (udinese10 || spain10 || sun10) await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), total);
        assert.equal(await squad.getByText(/^Estimated value /).count(), udinese10 ? beforeUdinese ? 0 : home ? 4 : 5 : spain10 ? beforeSpain ? 0 : racing ? 8 : 10 : sun10 ? beforeSun ? 0 : 3 : pool10 ? beforePool ? 0 : 17 : beforeCesena10 ? 0 : 12);
        assert.equal(await squad.getByText(/^On loan from /).count(), udinese10 ? beforeUdinese || home ? 0 : 5 : spain10 ? beforeSpain || !racing ? 0 : 4 : sun10 ? beforeSun ? 0 : 4 : pool10 ? beforePool ? 0 : 1 : beforeCesena10 ? 0 : 11);
        if (udinese10) {
          const card = squad.getByRole('listitem').filter({ hasText: home ? 'Steve Beleck' : 'Marco Silvestri' });
          assert.equal(await card.count(), Number(!beforeUdinese));
          if (!beforeUdinese) {
            assert.match(await card.innerText(), home ? /Estimated value/ : /On loan from Modena/);
            await fit(card);
          }
        } else if (spain10) {
          const player = racing ? 'Waldo Ponce' : 'Rafel Sastre';
          const card = squad.getByRole('listitem').filter({ hasText: player });
          assert.equal(await card.count(), Number(!beforeSpain));
          if (!beforeSpain) {
            assert.match(await card.innerText(), /Estimated value/);
            if (racing) {
              assert.match(await card.innerText(), /On loan from O'Higgins/);
              assert.match(await card.innerText(), /Loan ends on 31 Dec/);
            }
            await fit(card);
          }
        } else if (sun10) {
          if (!beforeSun) {
            const card = squad.getByRole('listitem').filter({ hasText: 'Danny Welbeck' });
            assert.match(await card.innerText(), /On loan from Manchester United/);
            assert.match(await card.innerText(), /Loan ends on 31 May/);
            await fit(card);
          }
        } else if (pool10 && !beforePool) {
          const card = squad.getByRole('listitem').filter({ hasText: 'Luke Varney' });
          assert.match(await card.innerText(), /On loan from Derby County/);
          assert.match(await card.innerText(), /Back to Derby on 31 May/);
          await fit(card);
        } else if (!pool10 && !beforeCesena10) {
          const loan = squad.getByRole('listitem').filter({ hasText: 'Yuto Nagatomo' });
          assert.match(await loan.innerText(), /On loan from FC Tokyo/);
          assert.match(await loan.innerText(), /Buy before 27 Jan/);
          await loan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(loan);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/cesena-preview-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (brescia10) {
        const total = beforeBrescia10 ? 10 : 27;
        assert.ok((await team.innerText()).includes(total + ' players recorded'));
        await press(button('View squad'));
        const dialog = page.getByRole('dialog');
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), total);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeBrescia10 ? 0 : 11);
        assert.equal(await squad.getByText('Matteo Sereni', { exact: true }).count(), beforeBrescia10 ? 0 : 1);
        assert.equal(await squad.getByText('Jonathas', { exact: true }).count(), 0);
        await closeVisibleDialog(dialog);
      }
      if (france05 && (name === 'AC Ajaccio' || name === 'Le Mans')) {
        const corsica = name === 'AC Ajaccio';
        const total = beforeFrance05 ? (corsica ? 14 : 11) : corsica ? 28 : 27;
        assert.ok((await team.innerText()).includes(total + ' players recorded'));
        await press(button('View squad'));
        const dialog = page.getByRole('dialog');
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), total);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeFrance05 ? (corsica ? 1 : 2) : 14);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeFrance05 ? 0 : corsica ? 1 : 2);
        if (!beforeFrance05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const loan = player(corsica ? 'Daouda Jabi' : 'Davide Chiumiento');
          assert.match(await loan.innerText(), corsica ? /On loan from Lens/ : /On loan from Juventus/);
          if (corsica) assert.match(await player('Martial Robin').innerText(), /left side is an estimate/);
          else assert.match(await player('Luigi Lavecchia').innerText(), /On loan from Juventus/);
          assert.match(await player(corsica ? 'Stéphane Ziani' : 'Laurent Bonnart').innerText(), /Estimated value/);
          assert.doesNotMatch(await player(corsica ? 'Kamel Chafni' : 'Yoann Poulard').innerText(), /Estimated value/);
          await loan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(loan);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/' + name + '-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (bundesliga05) {
        const wolfsburg = name === 'Wolfsburg';
        const total = beforeBundesliga05 ? (wolfsburg ? 16 : 25) : wolfsburg ? 26 : 29;
        assert.ok((await team.innerText()).includes(total + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), total);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeBundesliga05 ? 0 : wolfsburg ? 7 : 4);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeBundesliga05 ? 0 : 1);
        if (!beforeBundesliga05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const loan = player(wolfsburg ? 'Bojan Neziri' : 'Marko Pantelić');
          assert.match(await loan.innerText(), wolfsburg ? /On loan from Metalurh Donetsk/ : /On loan from Red Star Belgrade/);
          if (wolfsburg) assert.match(await player('Christopher Lamprecht').innerText(), /Joins the first team on 1 Oct/);
          else assert.match(await loan.innerText(), /Loan ends 1 Jun/);
          assert.match(await player(wolfsburg ? 'Stefan Schnoor' : 'Pascal Bieler').innerText(), /Estimated value/);
          assert.doesNotMatch(await player(wolfsburg ? 'Simon Jentzsch' : 'Marko Pantelić').innerText(), /Estimated value/);
          await loan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(loan);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/' + name + '-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (italy05 && (name === 'Cagliari' || name === 'Livorno')) {
        const cagliari = name === 'Cagliari';
        const total = beforeItaly05 ? 13 : cagliari ? 24 : 27;
        assert.ok((await team.innerText()).includes(total + ' players recorded'));
        await press(button(cagliari ? 'Compare eras' : 'View squad'));
        const dialog = page.getByRole('dialog');
        if (cagliari) await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), total);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeItaly05 ? (cagliari ? 1 : 2) : cagliari ? 12 : 16);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeItaly05 ? 0 : cagliari ? 1 : 6);
        if (!beforeItaly05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const loan = player(cagliari ? 'Fabián Carini' : 'Zé Rodolpho');
          assert.match(await loan.innerText(), cagliari ? /On loan from Inter Milan/ : /On loan from Juventude/);
          if (!cagliari) assert.match(await loan.innerText(), /Back at Juventude on 31 Dec/);
          assert.match(await player(cagliari ? 'Nicola Lai' : 'Alessandro Gambadori').innerText(), /Estimated value/);
          assert.doesNotMatch(await player(cagliari ? 'Michele Canini' : 'Marco Amelia').innerText(), /Estimated value/);
          await loan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(loan);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/' + name + '-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (siena05 && name === 'Siena') {
        assert.ok((await team.innerText()).includes((beforeSiena05 ? 15 : 27) + ' players recorded'));
        await press(button('View squad'));
        const dialog = page.getByRole('dialog');
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), beforeSiena05 ? 15 : 27);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeSiena05 ? 0 : 10);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeSiena05 ? 0 : 7);
        if (!beforeSiena05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          assert.match(await player('Roberto Nanni').innerText(), /On loan from Dynamo Kyiv/);
          assert.match(await player('Douglas Packer').innerText(), /On loan from Juventus/);
          const keeper = await player('Antonio Mirante').innerText();
          assert.match(keeper, /On loan from Juventus/);
          assert.doesNotMatch(keeper, /Estimated value/);
          const left = player('Jonathan Bachini');
          assert.match(await left.innerText(), /Available from 15 Oct/);
          await left.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(left);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/siena-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (messina05 && name === 'Messina') {
        assert.ok((await team.innerText()).includes((beforeMessina05 ? 13 : 26) + ' players recorded'));
        await press(button('View squad'));
        const dialog = page.getByRole('dialog');
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), beforeMessina05 ? 13 : 26);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeMessina05 ? 0 : 12);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeMessina05 ? 0 : 4);
        if (!beforeMessina05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const donati = player('Massimo Donati');
          assert.match(await donati.innerText(), /On loan from AC Milan/);
          assert.doesNotMatch(await donati.innerText(), /Estimated value/);
          assert.match(await player('Luca Fusco').innerText(), /Estimated value/);
          const muslimovic = await player('Zlatan Muslimović').innerText();
          assert.match(muslimovic, /Estimated value/);
          assert.match(muslimovic, /On loan from Udinese/);
          await donati.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(donati);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/messina-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (bayer05 && name === 'Bayer Leverkusen') {
        assert.ok((await team.innerText()).includes((beforeBayer05 ? 17 : 24) + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), beforeBayer05 ? 17 : 24);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeBayer05 ? 0 : 4);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeBayer05 ? 0 : 1);
        if (!beforeBayer05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const lazovic = player('Danko Lazović');
          assert.match(await lazovic.innerText(), /On loan from Feyenoord/);
          assert.doesNotMatch(await lazovic.innerText(), /Estimated value/);
          assert.match(await player('Jens Nowotny').innerText(), /Estimated value/);
          await lazovic.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(lazovic);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/leverkusen-' + engine.name() + '-' + width + '.png',
          });
        }
        await closeVisibleDialog(dialog);
      }
      if (empoli05 && name === 'Empoli') {
        assert.ok((await team.innerText()).includes((beforeEmpoli05 ? 13 : 23) + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        assert.equal(await squad.getByRole('listitem').count(), beforeEmpoli05 ? 13 : 23);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeEmpoli05 ? 2 : 15);
        assert.equal(await squad.getByText(/^On loan from /).count(), beforeEmpoli05 ? 0 : 2);
        if (!beforeEmpoli05) {
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const pozzi = player('Nicola Pozzi');
          assert.match(await pozzi.innerText(), /On loan from AC Milan/);
          assert.doesNotMatch(await pozzi.innerText(), /Estimated value/);
          assert.match(await player('Christian Riganò').innerText(), /On loan from Fiorentina/);
          await pozzi.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(pozzi);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/empoli-' + engine.name() + '-' + width + '.png',
          });
        }
        if (beforeEmpoli05) await page.keyboard.press('Escape');
        else await closeVisibleDialog(dialog);
        await dialog.waitFor({ state: 'hidden' });
      }
      if (ascoli05 && name === 'Ascoli') {
        assert.ok((await team.innerText()).includes((beforeAscoli05 ? 12 : 29) + ' players recorded'));
        if (!beforeAscoli05) {
          await press(button('View squad'));
          const dialog = page.getByRole('dialog');
          const squad = dialog.getByRole('region', { name: label, exact: true });
          await squad.waitFor();
          await fit(dialog);
          await fit(squad);
          assert.equal(await squad.getByRole('listitem').count(), 29);
          assert.equal(await squad.getByText(/^Estimated value /).count(), 24);
          assert.equal(await squad.getByText(/^On loan from /).count(), 10);
          const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
          const aguilar = player('Abel Aguilar');
          assert.match(await aguilar.innerText(), /Cleared in October.*4 Jan/);
          assert.match(await aguilar.innerText(), /On loan from Udinese/);
          assert.match(await player('Pasquale Foggia').innerText(), /records differ.*Empoli/);
          await aguilar.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(aguilar);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/ascoli-' + engine.name() + '-' + width + '.png',
          });
          await closeVisibleDialog(dialog);
          await dialog.waitFor({ state: 'hidden' });
          await fit(row);
        }
      }
      if (racing05 && name === 'Racing Santander') {
        assert.ok((await team.innerText()).includes((beforeRacing05 ? 14 : 22) + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
        assert.equal(await squad.getByRole('listitem').count(), beforeRacing05 ? 14 : 22);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeRacing05 ? 2 : 13);
        assert.equal(await player('Antoñito').count(), beforeRacing05 ? 0 : 1);
        assert.equal(await player('Javi Guerrero').count(), beforeRacing05 ? 1 : 0);
        if (!beforeRacing05) {
          const target = player('Antoñito');
          assert.match(await target.innerText(), /Sevilla/);
          assert.match(await target.innerText(), /Estimated value £2.8m/);
          assert.doesNotMatch(await player('Óscar Serrano').innerText(), /Estimated value/);
          await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(target);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/racing-compare-' + engine.name() + '-' + width + '.png',
          });
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      if (getafe05 && name === 'Getafe') {
        assert.ok((await team.innerText()).includes((beforeGetafe05 ? 14 : 23) + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
        assert.equal(await squad.getByRole('listitem').count(), beforeGetafe05 ? 14 : 23);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeGetafe05 ? 3 : 12);
        assert.match(await player('Juan Calatayud').innerText(), /Málaga/);
        assert.equal(await player('Jaime Gavilán').count(), beforeGetafe05 ? 0 : 1);
        assert.equal(await player('José Manuel Yanguas').count(), beforeGetafe05 ? 1 : 0);
        if (!beforeGetafe05) {
          assert.match(await player('Jaime Gavilán').innerText(), /Valencia/);
          assert.match(await player('Dani Güiza').innerText(), /Estimated value £1.4m/);
          assert.doesNotMatch(await player('Rubén Pulido').innerText(), /Estimated value/);
          const target = player('Jaime Gavilán');
          await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(target);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/getafe-compare-' + engine.name() + '-' + width + '.png',
          });
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      if (westHam05 && name === 'West Ham') {
        assert.ok((await team.innerText()).includes((beforeWestHam ? 12 : 30) + ' players recorded'));
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
        assert.equal(await squad.getByRole('listitem').count(), beforeWestHam ? 12 : 30);
        assert.equal(await squad.getByText(/^Estimated value /).count(), beforeWestHam ? 0 : 9);
        assert.equal(await player('Stephen Bywater').count(), beforeWestHam ? 1 : 0);
        if (!beforeWestHam) {
          assert.match(await player('David Bellion').innerText(), /Manchester United/);
          assert.match(await player('Jérémie Aliadière').innerText(), /Arsenal/);
          assert.match(await player('Teddy Sheringham').innerText(), /Estimated value £900k/);
          const target = player('David Bellion');
          await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(target);
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/west-ham-compare-' + engine.name() + '-' + width + '.png',
          });
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      if (kaiserslautern05 && nation === 'Germany') {
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
        const home = name === 'Kaiserslautern';
        const twin = player(home ? 'Halil Altıntop' : 'Hamit Altıntop');
        const price = home ? (beforeKaiserslautern ? '3.8' : '2.2') : (beforeKaiserslautern ? '2.3' : '1.8');
        assert.ok((await twin.innerText()).includes('Value £' + price + 'm'));
        assert.equal(await player(home ? 'Hamit Altıntop' : 'Halil Altıntop').count(), 0);
        if (home) {
          assert.equal(await squad.getByRole('listitem').count(), beforeKaiserslautern ? 15 : 27);
          assert.equal(await squad.getByText(/^Estimated value /).count(), beforeKaiserslautern ? 0 : 12);
          assert.equal(await player('Sebastiao').count(), beforeKaiserslautern ? 1 : 0);
          if (!beforeKaiserslautern) {
            assert.ok((await player('Axel Bellinghausen').innerText()).includes('Value £61k'));
            assert.ok((await player('Matthias Henn').innerText()).includes('Value £41k'));
            assert.ok((await player('Boubacar Sanogo').innerText()).includes('Estimated value £1.2m'));
          }
        }
        const target = home && !beforeKaiserslautern ? player('Boubacar Sanogo') : twin;
        await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await fit(target);
        if (process.env.SHOTS && !beforeKaiserslautern) await page.screenshot({
          path: process.env.SHOTS + '/' + (home ? 'kaiserslautern' : 'schalke') + '-compare-' + engine.name() + '-' + width + '.png',
        });
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      if (alaves05 && !beforeAlaves && ['Alavés', 'Mallorca'].includes(name)) {
        await press(button('Compare eras'));
        const dialog = page.getByRole('dialog');
        await press(dialog.getByRole('button', { name: 'See both squads' }));
        const squad = dialog.getByRole('region', { name: label, exact: true });
        await squad.waitFor();
        await fit(dialog);
        await fit(squad);
        const player = who => squad.getByRole('listitem').filter({ has: page.getByText(who, { exact: true }) });
        assert.equal(await squad.getByText(/^Estimated value /).count(), name === 'Alavés' ? 15 : 1);
        const check = name === 'Alavés' ? player('Juanito Gutiérrez') : player('Fernando Navarro');
        if (name === 'Alavés') {
          assert.equal(await squad.getByRole('listitem').count(), 26);
          assert.ok((await player('Nenê').innerText()).includes('Estimated value £400k'));
          assert.ok((await check.innerText()).includes('Value £243k'));
          assert.ok((await player('Rodolfo Bodipo').innerText()).includes('Value £324k'));
        } else {
          assert.ok((await check.innerText()).includes('On loan from Barcelona'));
          assert.ok((await player('Víctor Casadesús').innerText()).includes('Estimated value £1.2m'));
        }
        await check.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await fit(check);
        if (name === 'Alavés') {
          const shorter = dialog.getByRole('region', { name: '2020-21', exact: true });
          const count = await shorter.getByRole('listitem').count();
          assert.ok(count > 0 && count < 26);
          const end = shorter.getByText(/That’s all we have for/);
          await fit(end);
          assert.ok((await end.innerText()).includes(count + ' players on file'));
          const box = await end.boundingBox(), bounds = await dialog.boundingBox();
          assert.ok(box.y >= bounds.y - 1 && box.y + box.height <= bounds.y + bounds.height + 1);
        }
        if (process.env.SHOTS) {
          await page.screenshot({ path: process.env.SHOTS + '/' + (name === 'Alavés' ? 'alaves' : 'mallorca') + '-compare-' + engine.name() + '-' + width + '.png' });
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
      }
      assert.equal(await read(), null);
      await press(button('Take the job'));
      await press(button('Skip: just manage'));
      await page.getByTestId('cm-show-slots').waitFor();
      // The save button mounts while the lazy hub is still loading.
      // Finish loading it before switching builds or reloading WebKit.
      const hub = page.locator('[data-cm-hub-tiles]');
      await hub.waitFor();
      const state = JSON.parse(await read());
      assert.equal(state.clubName, name);
      assert.equal(state.eraId, 'era' + year);
      if (window05) {
        const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
        if (upgrade && !troyes05 && !cadiz05 && !nancy05 && !alaves05 && !treviso05 && !kaiserslautern05 && !westHam05 && !getafe05 && !racing05 && !ascoli05 && !empoli05 && !bayer05 && !messina05 && !siena05 && !italy05 && !bundesliga05 && !france05) {
          assert.equal(state.historicalRoster, 200509);
          assert.equal(state.historicalTransferCover, undefined);
          assert.ok(recorded.filter(p => p.position === 'CB').length < 2);
          if (name === 'Málaga') assert.ok(recorded.some(p => p.name === 'Juan Calatayud'));
          if (name === 'Alavés') assert.ok(recorded.some(p => p.name === 'Aleksandr Mostovoy'));
        } else {
          if (beforeTroyes) assert.equal(state.historicalRoster, 20050902);
          else if (beforeCadiz) assert.equal(state.historicalRoster, 20050903);
          else if (beforeNancy) assert.equal(state.historicalRoster, 20050904);
          else if (beforeAlaves) assert.equal(state.historicalRoster, 20050905);
          else if (beforeTreviso) assert.equal(state.historicalRoster, 20050906);
          else if (beforeKaiserslautern) assert.equal(state.historicalRoster, 20050907);
          else if (beforeWestHam) assert.equal(state.historicalRoster, 20050908);
          else if (beforeGetafe05) assert.equal(state.historicalRoster, 20050909);
          else if (beforeRacing05) assert.equal(state.historicalRoster, 20050910);
          else if (beforeAscoli05) assert.equal(state.historicalRoster, 20050911);
          else if (beforeEmpoli05) assert.equal(state.historicalRoster, 20050912);
          else if (beforeBayer05) assert.equal(state.historicalRoster, 20050913);
          else if (beforeMessina05) assert.equal(state.historicalRoster, 20050914);
          else if (beforeSiena05) assert.equal(state.historicalRoster, 20050915);
          else if (beforeItaly05) assert.equal(state.historicalRoster, 20050916);
          else if (beforeBundesliga05) assert.equal(state.historicalRoster, 20050917);
          else if (beforeFrance05) assert.equal(state.historicalRoster, 20050918);
          else assert.equal(state.historicalRoster, 20050919);
          if (france05) {
            const corsica = name === 'AC Ajaccio' || name === 'Lens';
            const players = corsica ? ['Daouda Jabi'] : ['Davide Chiumiento', 'Luigi Lavecchia'];
            const borrower = corsica ? 'AC Ajaccio' : 'Le Mans';
            if (name === borrower) {
              assert.equal(recorded.length, beforeFrance05 ? (corsica ? 14 : 11) : corsica ? 28 : 27);
              const loans = recorded.filter(p => p.openingLoan);
              assert.deepEqual(loans.map(p => p.name).sort(), beforeFrance05 ? [] : players);
              for (const p of loans) {
                assert.equal(p.loanFrom, corsica ? 'Lens' : 'Juventus');
                assert.equal(p.openingLoan.endDate, '2006-06-30');
              }
            } else {
              const away = state.loanedOut.filter(l => l.club === borrower);
              assert.deepEqual(away.map(l => l.player.name).sort(), beforeFrance05 ? [] : players);
              assert.ok(away.every(l => l.player.openingLoan.endDate === '2006-06-30'));
            }
          }
          if (bundesliga05) {
            const wolf = name === 'Wolfsburg';
            assert.equal(recorded.length, beforeBundesliga05 ? (wolf ? 16 : 25) : wolf ? 25 : 29);
            assert.ok(recorded.every(p => p.name !== 'Christopher Lamprecht'));
            const loans = recorded.filter(p => p.openingLoan);
            assert.equal(loans.length, beforeBundesliga05 ? 0 : 1);
            if (loans.length) {
              assert.equal(loans[0].loanFrom, wolf ? 'Metalurh Donetsk' : 'Red Star Belgrade');
              assert.equal(loans[0].loanOptionFee, wolf ? undefined : 2.1);
              assert.equal(loans[0].openingLoan.endDate, wolf ? '2006-06-30' : '2006-06-01');
            }
          }
          if (italy05) {
            if (name === 'Cagliari') {
              assert.equal(recorded.length, beforeItaly05 ? 13 : 24);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeItaly05 ? 0 : 1);
              assert.equal(recorded.some(p => p.name === 'Theofanis Katergiannakis'), beforeItaly05);
              assert.equal(recorded.some(p => p.name === 'Andrea Capone' && p.age === 23), true);
            } else if (name === 'Livorno') {
              assert.equal(recorded.length, beforeItaly05 ? 13 : 27);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeItaly05 ? 0 : 6);
              assert.deepEqual(state.loanedOut.map(l => l.club).sort(), beforeItaly05 ? ['Ascoli'] : ['Ascoli', 'Lazio', 'Reggina']);
              if (!beforeItaly05) assert.equal(recorded.find(p => p.name === 'Zé Rodolpho').openingLoan.endDate, '2005-12-31');
            } else if (name === 'Inter Milan' || name === 'Juventus') {
              const away = state.loanedOut.filter(l => ['Cagliari', 'Livorno'].includes(l.club));
              assert.deepEqual(away.map(l => l.player.name).sort(), beforeItaly05 ? [] : name === 'Juventus'
                ? ['Raffaele Palladino'] : ['Francesco Coco', 'Fabián Carini'].sort());
            } else {
              const loans = recorded.filter(p => p.name === (name === 'Lazio' ? 'Andrea Giallombardo' : 'Luca Vigiani'));
              assert.equal(loans.length, 1);
              assert.equal(loans[0].loanFrom, beforeItaly05 ? undefined : 'Livorno');
            }
          }
          if (siena05) {
            if (name === 'Siena') {
              assert.equal(recorded.length, beforeSiena05 ? 15 : 26);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeSiena05 ? 0 : 7);
              assert.equal(recorded.some(p => p.name === 'Jonathan Bachini'), false);
              assert.equal(recorded.some(p => p.name === 'Mattia Graffiedi'), beforeSiena05);
              assert.equal(state.loanedOut.filter(l => l.player.name === 'Francesco Cozza').length, beforeSiena05 ? 0 : 1);
            } else if (name === 'Juventus') {
              assert.equal(state.loanedOut.filter(l => l.club === 'Siena').length, beforeSiena05 ? 0 : 6);
            } else if (name === 'Reggina') {
              const cozza = recorded.filter(p => p.name === 'Francesco Cozza');
              assert.equal(cozza.length, 1);
              assert.equal(cozza[0].loanFrom, beforeSiena05 ? undefined : 'Siena');
            }
          }
          if (messina05) {
            const loans = [
              ['AC Milan', 'Massimo Donati'], ['Juventus', 'Giuseppe Sculli'],
              ['Roma', "Gaetano D'Agostino"], ['Udinese', 'Zlatan Muslimović'],
            ];
            if (name === 'Messina') {
              assert.equal(recorded.length, beforeMessina05 ? 13 : 26);
              assert.equal(state.squad.length, beforeMessina05 ? 17 : 26);
              const held = recorded.filter(p => p.openingLoan);
              assert.deepEqual(held.map(p => [p.loanFrom, p.name]).sort(), beforeMessina05 ? [] : loans);
              assert.ok(held.every(p => p.openingLoan.endDate === '2006-06-30'));
              assert.equal(recorded.some(p => p.name === 'Luca Fusco' && p.age === 27), !beforeMessina05);
            } else {
              const away = state.loanedOut.filter(l => l.club === 'Messina').map(l => l.player.name);
              assert.deepEqual(away, beforeMessina05 ? [] : [loans.find(([parent]) => parent === name)[1]]);
            }
          }
          if (bayer05) {
            assert.equal(recorded.length, beforeBayer05 ? 17 : 24);
            assert.equal(recorded.some(p => p.name === 'Landon Donovan'), beforeBayer05);
            assert.equal(recorded.some(p => p.name === 'Clemens Fritz'), !beforeBayer05);
            const loans = recorded.filter(p => p.openingLoan).map(p => [p.name, p.loanFrom, p.openingLoan.endDate]);
            assert.deepEqual(loans, beforeBayer05 ? [] : [['Danko Lazović', 'Feyenoord', '2006-01-26']]);
          }
          if (empoli05) {
            if (name === 'Empoli') {
              assert.equal(recorded.length, beforeEmpoli05 ? 13 : 23);
              assert.equal(state.squad.length, beforeEmpoli05 ? 17 : 23);
              assert.equal(state.loanedOut.filter(l => l.club === 'Ascoli' && l.player.name === 'Pasquale Foggia').length, 1);
              const loans = recorded.filter(p => p.openingLoan).map(p => [p.name, p.loanFrom]).sort();
              assert.deepEqual(loans, beforeEmpoli05 ? [] : [['Christian Riganò', 'Fiorentina'], ['Nicola Pozzi', 'AC Milan']]);
              assert.equal(recorded.some(p => p.name === 'Giorgio Noviello'), !beforeEmpoli05);
            }
            if (name === 'Fiorentina' || name === 'AC Milan') {
              const away = state.loanedOut.filter(l => l.club === 'Empoli').map(l => l.player.name);
              assert.deepEqual(away, beforeEmpoli05 ? [] : [name === 'AC Milan' ? 'Nicola Pozzi' : 'Christian Riganò']);
            }
            if (name === 'Ascoli') assert.equal(recorded.find(p => p.name === 'Pasquale Foggia').loanFrom, 'Empoli');
            if (name === 'Udinese') assert.equal(state.loanedOut.filter(l => l.club === 'Ascoli').length, 3);
          }
          if (ascoli05) {
            assert.equal(state.westHamReturns05, 0);
            assert.equal(state.trevisoKeepers, 'scheduled');
            assert.ok(!recorded.some(p => p.name === 'Abel Aguilar'));
            if (name === 'Ascoli') {
              assert.equal(recorded.length, beforeAscoli05 ? 12 : 28);
              assert.equal(state.squad.length, beforeAscoli05 ? 16 : 28);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeAscoli05 ? 0 : 9);
              assert.equal(recorded.some(p => p.name === 'Marco Capparella'), beforeAscoli05);
              if (!beforeAscoli05) {
                assert.equal(recorded.find(p => p.name === 'Massimo Paci').age, 26);
                assert.equal(recorded.find(p => p.name === 'Pasquale Foggia').loanFrom, 'Empoli');
              }
            } else {
              const count = name === 'Udinese' ? 3 : name === 'Roma' ? 2 : 1;
              const away = state.loanedOut.filter(l => l.club === 'Ascoli');
              assert.equal(away.length, beforeAscoli05 ? 0 : count);
              if (name === 'Udinese' && !beforeAscoli05) {
                assert.deepEqual(away.map(l => l.player.name).sort(), ['Abel Aguilar', 'Fabio Quagliarella', 'Paul Ramírez']);
              }
            }
          }
          if (racing05) {
            assert.equal(state.westHamReturns05, 0);
            assert.equal(state.trevisoKeepers, 'scheduled');
            const player = who => recorded.find(p => p.name === who);
            if (name === 'Racing Santander') {
              assert.equal(recorded.length, beforeRacing05 ? 14 : 22);
              assert.equal(state.squad.length, beforeRacing05 ? 18 : 22);
              assert.equal(player('Antoñito')?.loanFrom, beforeRacing05 ? undefined : 'Sevilla');
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeRacing05 ? 0 : 1);
              assert.equal(!!player('Líbero Parri'), beforeRacing05);
              assert.equal(!!player('Javi Guerrero'), beforeRacing05);
              if (!beforeRacing05) {
                assert.ok(player('Pablo Pinillos').verifiedPositions.includes('LB'));
                assert.equal(player('Toño').position, 'GK');
                assert.equal(player('Óscar Serrano').value, 0.243);
                assert.equal(player('Ayoze Díaz').value, 0.1215);
              }
            }
            if (name === 'Sevilla') {
              const away = state.loanedOut.filter(l => l.player.name === 'Antoñito');
              assert.deepEqual(away.map(l => l.club), beforeRacing05 ? [] : ['Racing Santander']);
            }
            if (name === 'Espanyol') assert.equal(!!player('Óscar Serrano'), beforeRacing05);
            if (name === 'Atlético Madrid') assert.equal(!!player('Javier Arizmendi'), !beforeRacing05);
            if (name === 'Birmingham City') assert.equal(!!player('Mehdi Nafti'), !beforeRacing05);
            if (name === 'Valencia') assert.equal(!!player('Mario Regueiro'), !beforeRacing05);
            if (name === 'Celta Vigo') assert.equal(!!player('Javi Guerrero'), !beforeRacing05);
          }
          if (getafe05) {
            assert.equal(state.westHamReturns05, 0);
            assert.equal(state.trevisoKeepers, 'scheduled');
            const player = who => recorded.find(p => p.name === who);
            if (name === 'Getafe') {
              assert.equal(recorded.length, beforeGetafe05 ? 14 : 23);
              assert.equal(state.squad.length, beforeGetafe05 ? 16 : 23);
              assert.equal(player('Juan Calatayud').loanFrom, 'Málaga');
              assert.equal(player('Jaime Gavilán')?.loanFrom, beforeGetafe05 ? undefined : 'Valencia');
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeGetafe05 ? 1 : 2);
              assert.equal(!!player('José Manuel Yanguas'), beforeGetafe05);
              if (!beforeGetafe05) {
                assert.equal(player('Nano').position, 'LB');
                assert.ok(player('Nano').verifiedPositions.includes('LW'));
                assert.equal(player('Dani Güiza').position, 'ST');
                assert.equal(player('Rubén Pulido').value, 0.648);
              }
            }
            if (name === 'Valencia') {
              const loan = state.loanedOut.filter(l => l.player.name === 'Jaime Gavilán');
              assert.deepEqual(loan.map(l => l.club), beforeGetafe05 ? [] : ['Getafe']);
            }
            if (name === 'Atlético Madrid') assert.equal(!!player('Nano'), beforeGetafe05);
            if (name === 'Real Betis') assert.equal(!!player('Nano Rivas'), !beforeGetafe05);
            if (name === 'Mallorca') assert.equal(!!player('Yordi'), !beforeGetafe05);
          }
          if (westHam05) {
            assert.equal(state.westHamReturns05, beforeWestHam ? undefined : 0);
            assert.equal(state.trevisoKeepers, 'scheduled');
            if (name === 'West Ham') {
              assert.equal(recorded.length, beforeWestHam ? 12 : 30);
              assert.equal(recorded.some(p => p.name === 'Stephen Bywater'), beforeWestHam);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeWestHam ? 0 : 2);
              assert.equal(state.loanedOut.some(l => l.player.name === 'Stephen Bywater'), !beforeWestHam);
            }
          }
          if (kaiserslautern05) {
            assert.equal(state.trevisoKeepers, 'scheduled');
            const player = who => recorded.find(p => p.name === who);
            if (name === 'Kaiserslautern') {
              assert.equal(recorded.length, beforeKaiserslautern ? 15 : 27);
              assert.equal(Boolean(player('Sebastiao')), beforeKaiserslautern);
              assert.equal(player('Halil Altıntop').value, beforeKaiserslautern ? 3.8 : 2.2275);
              if (!beforeKaiserslautern) {
                assert.equal(player('Axel Bellinghausen').value, .06075);
                assert.equal(player('Matthias Henn').value, .0405);
                assert.deepEqual(player('Ingo Hertzsch').verifiedPositions, ['RB']);
                assert.deepEqual(player('Halil Altıntop').verifiedPositions, ['ST', 'RW']);
              }
            }
            if (name === 'Schalke 04') assert.equal(player('Hamit Altıntop').value, beforeKaiserslautern ? 2.3 : 1.782);
            if (name === 'Treviso') assert.equal(recorded.filter(p => p.openingLoan).length, 6);
          }
          if (treviso05) {
            assert.equal(state.trevisoKeepers, beforeTreviso ? undefined : 'scheduled');
            if (name === 'Treviso') {
              assert.equal(recorded.length, beforeTreviso ? 9 : 28);
              assert.equal(recorded.filter(p => p.openingLoan).length, beforeTreviso ? 0 : 6);
              assert.equal(recorded.some(p => p.name === 'Daniele Bellotto'), beforeTreviso);
              assert.equal(recorded.filter(p => p.name.endsWith(' Filippini')).length, 2);
            }
          }
          if (alaves05) {
            const player = who => recorded.find(p => p.name === who);
            if (name === 'Alavés') {
              assert.equal(recorded.length, beforeAlaves ? 9 : 26);
              assert.equal(Boolean(player('Pape Sarr')), beforeAlaves);
              assert.ok(player('Pape Thiaw'));
              for (const who of ['John Aloisi', 'Mehdi Lacen', 'Poli', 'Jandro Castro', 'Juanito Gutiérrez']) {
                assert.equal(Boolean(player(who)), !beforeAlaves, who);
              }
              if (!beforeAlaves) assert.deepEqual(player('Lluís Carreras').verifiedPositions, ['CB', 'CDM']);
            }
            if (name === 'Real Betis') assert.equal(player('Juanito').position, 'CB');
            if (name === 'Málaga') assert.ok(!player('Juanito Gutiérrez'));
            if (name === 'Celta Vigo') assert.equal(Boolean(player('Jandro Castro')), beforeAlaves);
            if (name === 'Osasuna') {
              assert.equal(Boolean(player('John Aloisi')), beforeAlaves);
              assert.equal(Boolean(player('Bernardo Romeo')), !beforeAlaves);
            }
            if (name === 'Mallorca') {
              assert.equal(Boolean(player('Poli')), beforeAlaves);
              assert.equal(Boolean(player('Bernardo Romeo')), beforeAlaves);
              assert.equal(Boolean(player('Andrija Delibasic')), beforeAlaves);
              if (!beforeAlaves) {
                assert.equal(player('Fernando Navarro').loanFrom, 'Barcelona');
                assert.equal(state.loanedOut.find(l => l.player.name === 'Andrija Delibasic').club, 'Braga');
              }
            }
            if (name === 'Barcelona') {
              assert.equal(Boolean(player('Fernando Navarro')), beforeAlaves);
              if (!beforeAlaves) assert.equal(state.loanedOut.find(l => l.player.name === 'Fernando Navarro').club, 'Mallorca');
            }
          }
          if (nancy05) {
            const player = who => recorded.find(p => p.name === who);
            if (name === 'Nancy') {
              assert.equal(recorded.length, beforeNancy ? 6 : 20);
              assert.equal(player('Manuel da Costa'), undefined);
              for (const who of ['Éli Kroupi', 'Olivier Sorin', 'Michaël Chrétien', 'Jonathan Brison', 'Monsef Zerka']) {
                assert.equal(Boolean(player(who)), !beforeNancy, who);
              }
              if (!beforeNancy) {
                assert.deepEqual(player('Jonathan Brison').verifiedPositions, ['LB']);
                assert.deepEqual(player('Monsef Zerka').verifiedPositions, ['RB', 'ST']);
              }
            }
            if (name === 'Rennes') assert.equal(player('Adailton').position, 'CB');
            if (name === 'AC Ajaccio') assert.equal(player('André Luiz').position, 'CAM');
            if (name === 'Cádiz') assert.deepEqual(player('Alejandro Varela').verifiedPositions, ['LB']);
          }
          if (cadiz05) {
            const has = who => recorded.some(p => p.name === who);
            if (name === 'Cádiz') {
              assert.equal(recorded.length, beforeCadiz ? 4 : 18);
              assert.equal(has('Fredi Lobeiras'), beforeCadiz);
              assert.equal(has('Fernando Morán'), !beforeCadiz);
              assert.equal(has('Alejandro Varela'), !beforeCadiz);
              if (!beforeCadiz) assert.deepEqual(recorded.find(p => p.name === 'Alejandro Varela').verifiedPositions, ['LB']);
            }
            if (name === 'Racing Santander') {
              assert.ok(has('Samuel San José'));
              assert.equal(has('Fernando Morán'), beforeCadiz);
            }
            if (name === 'Real Betis') assert.equal(has('Benjamín'), beforeCadiz);
          }
          assert.equal(state.historicalTransferCover, 1);
          if (westHam05 && name === 'Coventry City') {
            // The second tier starts with generated cover. Bywater is its only recorded player.
            assert.deepEqual(recorded.map(p => [p.name, p.position]), beforeWestHam ? [] : [['Stephen Bywater', 'GK']]);
            assert.equal(state.squad.length, beforeWestHam ? 24 : 25);
            assert.equal(state.squad.filter(p => p.position === 'CB').length, 4);
            assert.ok(state.squad.some(p => p.position === 'GK'));
          } else {
            assert.ok(recorded.some(p => p.position === 'GK'));
            assert.ok(recorded.filter(p => p.position === 'CB').length >= 2);
          }
          if (name === 'Troyes') {
            assert.equal(recorded.length, beforeTroyes ? 7 : 13);
            assert.equal(recorded.filter(p => p.openingLoan).length, beforeTroyes ? 2 : 6);
            for (const [player, from] of [['Ronan Le Crom', 'Guingamp'], ['Florian Boucansaud', 'Nice']]) {
              const p = recorded.find(p => p.name === player);
              assert.equal(p.loanFrom, from);
              assert.equal(p.openingLoan.endDate, '2006-06-30');
            }
          }
          if (name === 'Málaga') assert.equal(state.loanedOut.filter(l => l.player.name === 'Juan Calatayud').length, 1);
          if (name === 'Alavés') assert.ok(recorded.some(p => p.name === 'Mauricio Pellegrino'));
        }
      }
      if (england15) {
        assert.equal(state.historicalRoster, beforeEngland15 ? 20150903 : beforeDarmstadt15 ? 20150904 : beforeLasPalmas15 ? 20150905 : 20150906);
        assert.equal(state.februaryReturns15, beforeEngland15 ? undefined : 0);
        assert.equal(state.historicalTransferCover, 1);
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        const checks = {
          Arsenal: [26, 23, ['Ramiro Carrera', 'Iván Marcone', 'Serge Gnabry'], ['Gabriel Paulista', 'Joel Campbell']],
          'West Brom': [20, 21, ['Brown Ideye', 'Joleon Lescott', 'Graham Dorrans', 'Youssouf Mulumbu'],
            ['Serge Gnabry', 'Jonny Evans', 'Rickie Lambert', 'James McClean']],
          'Norwich City': [20, 22, [], ['Graham Dorrans', 'Youssouf Mulumbu']],
          'Aston Villa': [25, 26, [], ['Joleon Lescott']],
          Liverpool: [24, 23, ['Rickie Lambert'], []],
          'Manchester United': [25, 24, ['Jonny Evans'], []],
          Villarreal: [23, 21, ['Gabriel Paulista', 'Joel Campbell'], []],
        };
        const [oldCount, count, out, incoming] = checks[name];
        assert.equal(real.length, beforeEngland15 ? oldCount : count, name);
        for (const n of [...out, ...incoming]) {
          assert.equal(real.filter(p => p.name === n).length, Number(beforeEngland15 ? out.includes(n) : incoming.includes(n)), n);
        }
        assert.equal(real.filter(p => p.openingLoan).length, Number(!beforeEngland15 && name === 'West Brom'));
      }
      if (france15) {
        assert.equal(state.historicalRoster, upgrade ? 20150902 : beforeEngland15 ? 20150903 : beforeDarmstadt15 ? 20150904 : beforeLasPalmas15 ? 20150905 : 20150906);
        assert.equal(state.historicalTransferCover, 1);
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        const gfc = name === 'GFC Ajaccio';
        assert.equal(real.length, upgrade ? (gfc ? 6 : 7) : (gfc ? 21 : 23));
        assert.deepEqual(real.filter(p => p.openingLoan).map(p => p.name).sort(),
          upgrade || name === 'Angers' ? [] : gfc ? ['Alexandre Coeff', 'Issiaga Sylla']
            : ['Adryan', 'Ermir Lenjani', 'Youssouf Sabaly']);
      }
      if (promotedFrance10) {
        assert.equal(state.historicalRoster, beforeFrance10 ? 20100915 : 20100916);
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(real.length, beforeFrance10 ? 12 : name === 'Brest' ? 25 : 27);
        assert.deepEqual(real.filter(p => p.openingLoan).map(p => p.name).sort(),
          beforeFrance10 ? [] : name === 'Brest' ? ["Granddi N'Goyi", 'Johan Martial'] : [
            'Jean-Alain Fanchone', 'Johnathan', 'Kamel Ghilas', 'Loïc Abenzoar', 'Rémy Cabella', 'Vincent Planté', 'Yann Kermorgant']);
      }
      if (toulouse10) {
        assert.equal(state.historicalRoster, beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(real.length, beforeToulouse10 ? 17 : 23);
        assert.equal(real.some(p => p.name === 'Wissam Ben Yedder'), false);
        assert.deepEqual(real.filter(p => p.openingLoan).map(p => p.name).sort(),
          beforeToulouse10 ? [] : ['Adrián Gunino', 'Federico Santander', 'Yannis Tafer']);
      }
      if (sochaux10) {
        assert.equal(state.historicalRoster, beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(real.length, beforeSochaux10 ? 16 : 26);
        assert.equal(real.some(p => p.openingLoan), false);
        for (const player of ['Carlão', 'Cédric Bakambu', 'Mathieu Peybernes', 'Geoffrey Tulasne']) {
          assert.equal(real.filter(p => p.name === player).length, Number(!beforeSochaux10), player);
        }
        assert.deepEqual(real.find(p => p.name === 'Ryad Boudebouz').verifiedPositions ?? [],
          beforeSochaux10 ? [] : ['CM', 'LM', 'RM', 'RW']);
      }
      if (german10) {
        assert.equal(state.historicalRoster, beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const [oldSize, size, count, target, parent] = {
          'Hannover 96': [18, 22, 1, 'Constant Djakpa', 'Bayer Leverkusen'],
          Mainz: [17, 22, 5, 'Lewis Holtby', 'Schalke 04'],
          Nürnberg: [13, 21, 3, 'Jens Hegeler', 'Bayer Leverkusen'],
          Köln: [14, 21, 1, 'Mato Jajalo', 'Siena'],
          'St. Pauli': [12, 21, 4, 'Carlos Zambrano', 'Schalke 04'],
        }[name];
        const real = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(real.length, beforeGerman10 ? oldSize : size);
        assert.equal(real.filter(p => p.openingLoan).length, beforeGerman10 ? 0 : count + Number(name === 'Mainz' && !beforeMainz10));
        if (name === 'Mainz') {
          const legacy = beforeGerman10 || beforeMainz10;
          assert.equal(state.mainzDeal, legacy ? undefined : 'scheduled');
          assert.equal(real.find(p => p.name === 'Eugen Polanski')?.loanFrom, legacy ? undefined : 'Getafe');
        }
        assert.equal(real.find(p => p.name === target)?.loanFrom, beforeGerman10 ? undefined : parent);
        if (name === 'Hannover 96') {
          assert.equal(real.some(p => p.name === 'Benny Hoose'), beforeGerman10);
          assert.deepEqual(real.find(p => p.name === 'Moritz Stoppelkamp').verifiedPositions ?? [],
            beforeGerman10 ? [] : ['RM', 'RW']);
        }
        if (name === 'Nürnberg') assert.equal(real.some(p => p.name === 'Juri Judt' && p.position === 'RB'), !beforeGerman10);
      }
      if (bari10) {
        assert.equal(state.historicalRoster, beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(recorded.length, beforeBari ? 12 : 30);
        assert.equal(state.bariExchange, beforeBari ? undefined : 'scheduled');
        const incoming = recorded.filter(p => p.openingLoan).map(p => [p.name, p.loanFrom]).sort();
        assert.deepEqual(incoming, beforeBari ? [['Jaime Romero', 'Udinese']] : [
          ['Andrea Raggi', 'Palermo'], ['Daniele Padelli', 'Sampdoria'], ['Jaime Romero', 'Udinese'],
          ["Marco D'Alessandro", 'Roma'], ['Marco Rossi (1987)', 'Parma'], ['Nico Pulzetti', 'Livorno'],
        ]);
      }
      if (bologna10) {
        assert.equal(state.historicalRoster, beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(recorded.length, beforeBologna ? 15 : 28);
        assert.equal(recorded.some(p => p.name === 'Gastón Ramírez'), !beforeBologna);
        assert.equal(recorded.some(p => p.name === 'Federico Casarini'), !beforeBologna);
        const incoming = recorded.filter(p => p.openingLoan).map(p => [p.name, p.loanFrom]).sort();
        assert.deepEqual(incoming, beforeBologna ? [] : [
          ['Andrea Esposito', 'Genoa'], ['Ivan Radovanović', 'Atalanta'],
          ['Luca Siligardi', 'Inter Milan'], ['Matteo Rubin', 'Torino'],
        ]);
      }
      if (transfers10) {
        assert.equal(state.historicalRoster, beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
        const has = player => recorded.some(p => p.name === player);
        if (name === 'Manchester City') {
          assert.equal(recorded.length, beforeTransfers ? 26 : 24);
          assert.equal(has('Yaya Touré'), !beforeTransfers);
          assert.equal(has('Stephen Ireland'), beforeTransfers);
          assert.deepEqual(state.loanedOut.map(l => l.player.name), ['Nedum Onuoha']);
        } else if (name === 'Valencia') {
          assert.equal(recorded.length, beforeTransfers ? 25 : 24);
          assert.equal(has('Roberto Soldado'), !beforeTransfers);
          assert.equal(has('Aritz Aduriz'), !beforeTransfers);
          assert.equal(has('Nikola Zigic'), beforeTransfers);
        } else {
          assert.equal(recorded.length, beforeTransfers ? 17 : 16);
          assert.equal(has('Filipe Luís'), beforeTransfers);
          const seoane = recorded.find(p => p.name === 'Diego Seoane');
          assert.ok(seoane);
          assert.equal(!!seoane.verifiedPositions?.includes('LB'), !beforeTransfers);
        }
      }
      if (udinese10) {
        const home = name === 'Udinese';
        assert.equal(state.historicalRoster, beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(recorded.length, beforeUdinese ? home ? 15 : 12 : home ? 28 : 29);
        assert.equal(state.squad.filter(p => p.openingLoan).length, beforeUdinese || home ? 0 : 5);
        assert.equal(state.loanedOut.length, !home ? 0 : beforeUdinese ? 1 : 5);
        if (!beforeUdinese) assert.equal(recorded.length, state.squad.length);
      }
      if (spain10) {
        const racing = name === 'Racing Santander';
        assert.equal(state.historicalRoster, beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        assert.equal(state.squad.filter(p => !p.generated && !p.isYouth).length, (racing ? 16 : 17) + (beforeSpain ? 0 : 8));
        assert.equal(state.squad.filter(p => p.openingLoan).length, beforeSpain || !racing ? 0 : 4);
        assert.equal(state.squad.some(p => p.name === (racing ? 'Sergio Canales' : 'Míchel Madera')), beforeSpain);
      }
      if (sun10) {
        assert.equal(state.historicalRoster, beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        assert.equal(state.squad.filter(p => !p.generated && !p.isYouth).length, beforeSun ? 21 : 29);
        assert.equal(state.squad.filter(p => p.openingLoan).length, beforeSun ? 0 : 4);
        assert.equal(state.squad.some(p => p.name === 'Lorik Cana'), beforeSun);
        assert.equal(state.loanedOut.some(l => l.player.name === 'Nyron Nosworthy'), !beforeSun);
      }
      if (pool10) {
        assert.equal(state.historicalRoster, beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        assert.equal(state.squad.filter(p => !p.generated && !p.isYouth).length, beforePool ? 10 : 30);
        const loan = state.squad.filter(p => p.openingLoan);
        assert.equal(loan.length, beforePool ? 0 : 1);
        if (!beforePool) assert.equal(loan[0].loanFrom, 'Derby County');
      }
      if (cesena10) {
        assert.equal(state.historicalRoster, beforeCesena10 ? 20100903 : beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        assert.equal(state.cesenaReturns10, beforeCesena10 ? undefined : 0);
        if (name === 'Cesena') {
          const registered = state.squad.filter(p => !p.generated && !p.isYouth);
          assert.equal(registered.length, beforeCesena10 ? 8 : 27);
          assert.equal(registered.filter(p => p.openingLoan).length, beforeCesena10 ? 1 : 11);
          if (!beforeCesena10) {
            const player = registered.find(p => p.name === 'Yuto Nagatomo');
            assert.equal(player.loanFrom, 'FC Tokyo');
            assert.equal(player.loanOptionFee, 1.3);
          }
        }
      }
      if (brescia10) {
        assert.equal(state.historicalRoster, beforeBrescia10 ? 20100902 : beforeCesena10 ? 20100903 : beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        const registered = state.squad.filter(p => !p.generated && !p.isYouth);
        assert.equal(registered.length, beforeBrescia10 ? 10 : 27);
        assert.equal(registered.some(p => p.name === 'Nicola Leali'), !beforeBrescia10);
        assert.equal(registered.filter(p => p.name === 'Jonathan Zebina').length, 1);
      }
      if (september) {
        if (upgrade) {
          assert.equal(state.historicalRoster, 201009);
          assert.equal(state.historicalTransferCover, undefined);
          if (name === 'Málaga') assert.ok(state.squad.some(p => p.name === 'Gustavo Munúa'));
          if (name === 'Blackpool') assert.ok(state.squad.some(p => p.name === 'Hamer Bouazza'));
        } else {
          if (beforeBrescia10) assert.equal(state.historicalRoster, 20100902);
          else assert.equal(state.historicalRoster, beforeCesena10 ? 20100903 : beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
          assert.equal(state.historicalTransferCover, 1);
          const recorded = state.squad.filter(p => !p.generated && !p.isYouth);
          assert.ok(recorded.some(p => p.position === 'GK'));
          assert.ok(recorded.filter(p => p.position === 'CB').length >= 2);
          if (name === 'Levante') assert.equal(recorded.find(p => p.name === 'Xavi Torres').openingLoan.endDate, '2012-06-30');
          if (name === 'Cesena') assert.equal(recorded.find(p => p.name === 'Maximiliano Pellegrino').loanFrom, 'Atalanta');
          if (name === 'Málaga') assert.equal(state.loanedOut.filter(l => l.player.name === 'Xavi Torres').length, 1);
          if (name === 'Arles-Avignon') assert.ok(recorded.some(p => p.name === 'Hamer Bouazza'));
        }
      }
      if (expected) {
        if (year === 2010 && !beforeSeptember) {
          if (beforeBrescia10) assert.equal(state.historicalRoster, 20100902);
          else assert.equal(state.historicalRoster, beforeCesena10 ? 20100903 : beforePool ? 20100904 : beforeSun ? 20100905 : beforeSpain ? 20100906 : beforeUdinese ? 20100907 : beforeTransfers ? 20100908 : beforeBologna ? 20100909 : beforeBari ? 20100910 : beforeGerman10 ? 20100911 : beforeMainz10 ? 20100912 : beforeSochaux10 ? 20100913 : beforeToulouse10 ? 20100914 : beforeFrance10 ? 20100915 : 20100916);
        }
        else if (year === 2005 && !before05 && !beforeTroyes && !beforeCadiz && !beforeNancy && !beforeAlaves) assert.equal(state.historicalRoster, beforeTreviso ? 20050906 : beforeKaiserslautern ? 20050907 : beforeWestHam ? 20050908 : beforeGetafe05 ? 20050909 : beforeRacing05 ? 20050910 : beforeAscoli05 ? 20050911 : beforeEmpoli05 ? 20050912 : beforeBayer05 ? 20050913 : beforeMessina05 ? 20050914 : beforeSiena05 ? 20050915 : beforeItaly05 ? 20050916 : beforeBundesliga05 ? 20050917 : beforeFrance05 ? 20050918 : 20050919);
        else if (year === 2005 && !before05 && !beforeTroyes && !beforeCadiz && !beforeNancy) assert.equal(state.historicalRoster, 20050905);
        else if (year === 2005 && !before05 && !beforeTroyes && !beforeCadiz) assert.equal(state.historicalRoster, 20050904);
        else if (year === 2005 && !before05 && !beforeTroyes) assert.equal(state.historicalRoster, 20050903);
        else if (year === 2005 && !before05) assert.equal(state.historicalRoster, 20050902);
        else assert.equal(state.historicalRoster, year === 2005 ? 200509 : 201009);
        const centre = state.squad.filter(p => p.position === 'CB' && !p.isYouth);
        assert.deepEqual(centre.map(p => p.name).sort(), expected.players);
      }
      assert.equal(state.historicalAcademyIds, 1);
      assert.equal(state.historicalWorldScoring, 1);
      assert.equal(state.historicalEuropeanLists, 1);
      assert.equal(state.historicalFrenchCalendar, 1);
      assert.equal(state.historicalFrenchPyramid, 1);
      assert.equal(state.historicalFrenchPlayoffs, 1);
      assert.equal(state.leagueOverrides?.['ligue2' + year], undefined);
      assert.equal(state.clubWorldCup2025, undefined);
      const clubs = league === 'Championship' ? 24 : league === 'Bundesliga' ? 18 : 20;
      assert.equal(state.leagueClubs.length, clubs);
      assert.equal(state.calendar.filter(e => e.type === 'league').length, (clubs - 1) * 2);
      assert.ok(state.squad.length >= 16);
      assert.equal(new Set(state.squad.map(p => p.id)).size, state.squad.length);
      const entry = () => page.locator('script[type="module"][src^="/assets/index-"]').first().getAttribute('src');
      const before = upgrade ? await entry() : undefined;
      // Let the initial navigation finish before switching the source of
      // requests. WebKit can otherwise interrupt reload during late loads.
      await page.waitForLoadState('load');
      previous = false;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await hub.waitFor();
      const saved = JSON.parse(await read());
      for (const key of ['clubName', 'eraId', 'historicalRoster', 'roster2020', 'januaryReturns20', 'westHamReturns05', 'worldSeed', 'historicalAcademyIds', 'historicalWorldScoring',
        'historicalEuropeanLists', 'historicalFrenchCalendar', 'historicalFrenchPyramid', 'historicalFrenchPlayoffs',
        'leagueClubs', 'calendar', 'table', 'squad']) assert.deepEqual(saved[key], state[key], key);
      if (england15 || france15 || promotedFrance10 || toulouse10 || sochaux10 || german10 || bari10 || bologna10 || transfers10 || udinese10 || spain10 || sun10 || pool10 || cesena10 || brescia10 || september || window05) {
        assert.equal(saved.budget, state.budget);
        assert.deepEqual(saved.loanedOut, state.loanedOut);
        assert.equal(saved.historicalTransferCover, state.historicalTransferCover);
        if (udinese10 || spain10 || sun10 || pool10 || cesena10) {
          assert.equal(saved.cesenaReturns10, state.cesenaReturns10);
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          const plan = page.getByRole('region', { name: 'Loan returns' });
          await button(/^Free agents [(]/).waitFor();
          if (udinese10 ? name !== 'Udinese' : spain10 ? beforeSpain || name !== 'Racing Santander' : sun10 ? beforeSun : pool10 ? beforePool : beforeCesena10) assert.equal(await plan.count(), 0);
          else {
            await plan.waitFor();
            await fit(plan);
            const dates = await plan.locator('time').evaluateAll(all => all.map(el => el.dateTime));
            assert.deepEqual(dates, spain10 ? ['2010-12-31'] : sun10 ? ['2011-04-16', ...Array(4).fill('2011-05-31')] : pool10 ? ['2011-05-31'] : name === 'Cesena' ? ['2010-12-01', '2010-12-31', '2011-01-24', '2011-01-27']
              : name === 'Genoa' ? ['2010-12-31'] : ['2010-12-01']);
            if (sun10) assert.match(await plan.innerText(), /Back from Sheffield United/);
            assert.match(await plan.innerText(), spain10 ? /Returns to O'Higgins/ : sun10 ? /Returns to Manchester United/ : pool10 ? /Returns to Derby County/ : name === 'Cesena' ? /Returns to FC Tokyo/ : /Back from Cesena/);
            await plan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS) await page.screenshot({
              path: process.env.SHOTS + (udinese10 ? '/ighalo-returns-' : spain10 ? '/ponce-returns-' : sun10 ? '/sunderland-returns-' : pool10 ? '/blackpool-returns-' : '/cesena-returns-') + engine.name() + '-' + width + '.png',
            });
          }
        }
        if (ascoli05 && !beforeAscoli05 && name === 'Ascoli') {
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          const plan = page.getByRole('region', { name: 'Loan returns' });
          await plan.waitFor();
          await fit(plan);
          assert.match(await plan.innerText(), /One spot held for Abel Aguilar until his permit clears in October/);
          assert.equal(await plan.locator('time').getAttribute('datetime'), '2006-01-04');
          await plan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/permit-' + engine.name() + '-' + width + '.png',
          });
        }
        if (westHam05 && nation === 'England') {
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          const plan = page.getByRole('region', { name: 'Loan returns' });
          await button(/^Free agents [(]/).waitFor();
          if (beforeWestHam) assert.equal(await plan.count(), 0);
          else {
            await plan.waitFor();
            await fit(plan);
            const expected = [
              ['Stephen Bywater', 'Coventry City', 'West Ham', '2005-10-20'],
              ['David Bellion', 'West Ham', 'Manchester United', '2006-01-09'],
              ['Jérémie Aliadière', 'West Ham', 'Arsenal', '2006-01-31'],
            ].filter(([, borrower, owner]) => name === borrower || name === owner);
            assert.equal(await plan.getByRole('listitem').count(), expected.length);
            for (const [player, borrower, owner, day] of expected) {
              const line = plan.getByRole('listitem').filter({ hasText: player });
              assert.equal(await line.locator('time').getAttribute('datetime'), day);
              assert.ok((await line.innerText()).includes(owner === name ? 'Back from ' + borrower : 'Returns to ' + owner));
            }
            assert.deepEqual(JSON.parse(await read()).squad, saved.squad);
            if (name === 'West Ham') {
              await plan.getByText(/Players can come back to a full squad/).waitFor();
              await plan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
              if (process.env.SHOTS) await page.screenshot({
                path: process.env.SHOTS + '/west-ham-loans-' + engine.name() + '-' + width + '.png',
              });
              if (process.argv.includes('--filters')) await checkMarketFilters(page, read, width);
            }
          }
        }
        if (england15) {
          assert.deepEqual(saved.worldRoster, state.worldRoster);
          assert.equal(saved.februaryReturns15, state.februaryReturns15);
          if (['West Brom', 'Arsenal'].includes(name)) {
            await press(page.getByRole('tab', { name: 'Market', exact: true }));
            await button(/^Free agents [(]/).waitFor();
            const panel = page.getByRole('region', { name: 'Loan returns' });
            assert.equal(await panel.count(), Number(!beforeEngland15));
            if (!beforeEngland15) {
              assert.equal(await panel.locator('time[datetime="2016-02-01"]').count(), 1);
              assert.match(await panel.innerText(), /1 Feb/);
              assert.match(await panel.innerText(), /Serge Gnabry/);
              assert.match(await panel.innerText(), name === 'Arsenal' ? /Back from West Brom/ : /Returns to Arsenal/);
              await fit(panel);
              await panel.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
              if (process.env.SHOTS) await page.screenshot({
                path: process.env.SHOTS + '/' + name + '-loan-' + engine.name() + '-' + width + '.png',
              });
            }
          }
        }
        if (france15) {
          assert.deepEqual(saved.worldRoster, state.worldRoster);
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          const desk = page.locator('[data-contracts-desk]');
          await desk.waitFor();
          const cards = desk.locator('[data-cm-opening-loan]');
          const gfc = name === 'GFC Ajaccio';
          assert.equal(await cards.count(), upgrade || name === 'Angers' ? 0 : gfc ? 2 : 3);
          if (!upgrade && name !== 'Angers') {
            const card = cards.filter({ hasText: gfc ? 'Alexandre Coeff' : 'Youssouf Sabaly' });
            await fit(card);
            assert.equal(await cards.locator('time[datetime="2016-06-30"]').count(), gfc ? 1 : 3);
            if (gfc) {
              assert.match(await card.innerText(), /Udinese[\s\S]*exact return date is unknown/);
              assert.equal(await card.locator('time').count(), 0);
            } else {
              assert.match(await card.innerText(), /PSG[\s\S]*30 June 2016/);
            }
            await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS) await page.screenshot({
              path: process.env.SHOTS + '/' + name + '-contracts-' + engine.name() + '-' + width + '.png',
            });
          }
          assert.deepEqual(JSON.parse(await read()).squad, saved.squad);
        }
        if (promotedFrance10) {
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          const desk = page.locator('[data-contracts-desk]');
          await desk.waitFor();
          const cards = desk.locator('[data-cm-opening-loan]');
          assert.equal(await cards.count(), beforeFrance10 ? 0 : name === 'Brest' ? 2 : 7);
          if (!beforeFrance10) {
            const target = cards.filter({ hasText: name === 'Brest' ? 'Johan Martial' : 'Jean-Alain Fanchone' });
            await fit(target);
            const text = (await target.innerText()).replace(/\s+/g, ' ');
            if (name === 'Brest') {
              assert.match(text, /Bastia.*30 June.*separate deal/);
              assert.equal(text.match(/30 June/g)?.length, 1);
              assert.equal(await cards.locator('time[datetime="2011-06-30"]').count(), 2);
            } else {
              assert.match(text, /Strasbourg.*no buy option.*unknown/);
              assert.equal(await cards.locator('[data-cm-season-loan]').count(), 3);
              assert.equal(await cards.locator('time[datetime="2011-06-30"]').count(), 4);
              assert.equal(await target.locator('time').count(), 0);
            }
            await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS) await page.screenshot({
              path: process.env.SHOTS + '/' + name + '-contracts-' + engine.name() + '-' + width + '.png',
            });
          }
          assert.deepEqual(JSON.parse(await read()).squad, saved.squad);
        }
        if (toulouse10) {
          if (!beforeToulouse10) {
            await press(hub.getByRole('button', { name: /Calendar/ }));
            const grid = page.getByTestId('cm-calendar-grid');
            await grid.waitFor();
            const august = grid.getByRole('button', { name: / 20 Aug:/ });
            if (!await august.count()) await press(button('Next month'));
            await press(august);
            const activityResponse = page.waitForResponse(res => res.request().method() === 'POST'
              && new URL(res.url()).pathname === '/rest/v1/game_completions');
            await press(page.getByTestId('cm-calendar-day').getByRole('button', { name: /^Sim to/ }));
            await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).week > 0, key);
            await (await activityResponse).finished();
            assert.deepEqual(activity, ['club-manager']);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
            await hub.waitFor();
          }
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          const reserve = page.locator('[data-cm-toulouse-reserve]');
          const call = button('Call up Ben Yedder');
          await press(button(/Contracts · Renew/));
          const desk = page.locator('[data-contracts-desk]');
          await desk.waitFor();
          if (beforeToulouse10) {
            assert.equal(await reserve.count(), 0);
            assert.equal(await desk.locator('[data-cm-opening-loan]').count(), 0);
          } else {
            const cards = desk.locator('[data-cm-opening-loan]');
            assert.equal(await cards.count(), 3);
            const gunino = cards.filter({ hasText: 'Adrián Gunino' });
            await fit(gunino);
            assert.match((await gunino.innerText()).replace(/\s+/g, ' '), /Boca Juniors.*Danubio.*unclear/);
            assert.doesNotMatch(await gunino.innerText(), /from Danubio/);
            assert.match(await cards.filter({ hasText: 'Federico Santander' }).innerText(), /price is unknown/);
            assert.match(await cards.filter({ hasText: 'Yannis Tafer' }).innerText(), /On loan from Lyon to Toulouse/);
            await call.waitFor();
            await fit(call);
            const budget = JSON.parse(await read()).budget;
            await press(call);
            await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).squad.some(p => p.name === 'Wissam Ben Yedder'), key);
            const called = JSON.parse(await read());
            assert.equal(called.budget, budget);
            assert.equal(called.squad.filter(p => p.name === 'Wissam Ben Yedder').length, 1);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
            await hub.waitFor();
            await press(page.getByRole('tab', { name: 'Squad', exact: true }));
            await reserve.waitFor();
            await fit(reserve);
            assert.equal(await reserve.getAttribute('data-cm-toulouse-reserve'), 'selected');
            assert.equal(await call.count(), 0);
            assert.deepEqual(JSON.parse(await read()).squad, called.squad);
            await reserve.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS) await page.screenshot({
              path: process.env.SHOTS + '/ben-yedder-' + engine.name() + '-' + width + '.png',
            });
          }
        }
        if (german10 && !beforeGerman10) {
          assert.equal(saved.mainzDeal, state.mainzDeal);
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          const desk = page.locator('[data-contracts-desk]');
          await desk.waitFor();
          const target = saved.squad.find(p => p.openingLoan);
          const text = await desk.innerText();
          assert.ok(text.includes(target.name) && text.includes(target.loanFrom));
          const label = desk.getByText(target.name, { exact: true }).first();
          await label.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (process.env.SHOTS) await page.screenshot({
            path: process.env.SHOTS + '/loans-' + name + '-' + engine.name() + '-' + width + '.png',
          });
        }
        if (bari10) {
          assert.equal(saved.bariExchange, state.bariExchange);
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          await page.locator('[data-contracts-desk]').waitFor();
          const plan = page.getByRole('region', { name: 'January midfield loans' });
          if (beforeBari) assert.equal(await plan.count(), 0);
          else {
            await plan.waitFor();
            await fit(plan);
            assert.match(await plan.innerText(), /25 January.*Pulzetti.*Bentivoglio/);
            await plan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS) await page.screenshot({
              path: process.env.SHOTS + '/bari-swap-' + engine.name() + '-' + width + '.png',
            });
            await press(plan.getByRole('button', { name: 'Call off the swap' }));
            await plan.getByText(/You called off/).waitFor();
            assert.equal(JSON.parse(await read()).bariExchange, 'declined');
            await press(plan.getByRole('button', { name: 'Restore the swap' }));
            await plan.getByText(/On 25 January/).waitFor();
            const restored = JSON.parse(await read());
            assert.equal(restored.bariExchange, 'scheduled');
            assert.equal(restored.budget, saved.budget);
            assert.deepEqual(restored.squad, saved.squad);
          }
        }
        if (treviso05 || ((kaiserslautern05 || westHam05) && nation === 'Italy')) {
          assert.equal(saved.trevisoKeepers, state.trevisoKeepers);
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          const plan = page.getByRole('region', { name: 'January keeper loans' });
          const deals = page.locator('[data-cm-opening-loan]');
          await page.locator('[data-contracts-desk]').waitFor();
          if (beforeTreviso || name === 'Inter Milan') assert.equal(await plan.count(), 0);
          else {
            await plan.waitFor();
            await fit(plan);
            assert.match(await plan.innerText(), /Handanović.*Sereni/);
            await plan.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (process.env.SHOTS && name === 'Treviso') await page.screenshot({
              path: process.env.SHOTS + '/treviso-loans-' + engine.name() + '-' + width + '.png',
            });
            await press(plan.getByRole('button', { name: 'Call off the deal' }));
            await plan.getByText(/You called off/).waitFor();
            assert.equal(JSON.parse(await read()).trevisoKeepers, 'declined');
            await press(plan.getByRole('button', { name: 'Restore the deal' }));
            await plan.getByText(/On 30 January/).waitFor();
            const restored = JSON.parse(await read());
            assert.equal(restored.trevisoKeepers, 'scheduled');
            assert.equal(restored.budget, saved.budget);
            assert.deepEqual(restored.squad, saved.squad);
          }
          for (const [who, parent] of [['Samir Handanović', 'Udinese'], ['Raffaele De Martino', 'Udinese'],
            ['Gustavo Lazzaretti', 'Botafogo'], ['Paolo Dellafiore', 'Inter Milan'],
            ['André Pinga', 'Torino'], ['Andrea Russotto', 'Bellinzona']]) {
            const card = deals.filter({ hasText: who });
            if (beforeTreviso || (name !== parent && name !== 'Treviso')) assert.equal(await card.count(), 0);
            else {
              assert.ok((await card.innerText()).includes('On loan from ' + parent + ' to Treviso'));
              assert.equal(await card.locator('time').getAttribute('datetime'), '2006-06-30');
              await fit(card);
            }
          }
        }
        if (alaves05 && name === 'Alavés' && !beforeAlaves) {
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          const player = saved.squad.find(p => p.name === 'Juanito Gutiérrez');
          const card = page.locator('[data-cm-squad-row="' + player.id + '"]');
          await card.waitFor();
          await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(card);
          assert.ok((await card.innerText()).includes('Gutiérrez'));
          assert.deepEqual(player.verifiedPositions, ['CB']);
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/alaves-squad-' + engine.name() + '-' + width + '.png' });
        }
        if (nancy05 && name === 'Nancy' && !beforeNancy) {
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          const player = saved.squad.find(p => p.name === 'Monsef Zerka');
          const card = page.locator('[data-cm-squad-row="' + player.id + '"]');
          await card.waitFor();
          await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await fit(card);
          assert.ok((await card.innerText()).includes('Zerka'));
          if (width === 320) {
            await page.evaluate(() => document.fonts.ready);
            for (const fullName of ['Emmanuel Duchemin', 'Gennaro Bracigliano', 'Sébastien Puygrenier', 'Pascal Berenguer']) {
              const nameTag = page.locator('[data-cm-squad-row] span[title="' + fullName + '"]');
              assert.equal(await nameTag.innerText(), fullName);
              const splitWords = await nameTag.evaluate(el => {
                const text = el.firstChild;
                return Array.from(text.textContent.matchAll(/\S+/g)).filter(match => {
                  const range = document.createRange();
                  range.setStart(text, match.index);
                  range.setEnd(text, match.index + match[0].length);
                  return range.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5;
                }).map(match => match[0]);
              });
              assert.deepEqual(splitWords, [], fullName);
            }
            const sort = page.getByRole('combobox', { name: 'Sort squad' });
            const initial = await sort.inputValue();
            for (const stat of ['form', 'wage', 'deal', 'worth', 'pot']) {
              await sort.selectOption(stat);
              const extra = card.locator('[data-cm-phone-key="' + stat + '"]');
              await fit(extra);
              const rating = await card.locator('[data-cm-cell="ovr"]').boundingBox();
              const metric = await extra.boundingBox();
              assert.ok(metric.y >= rating.y + rating.height - 1, stat);
            }
            await sort.selectOption(initial);
            await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          }
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/nancy-squad-' + engine.name() + '-' + width + '.png' });
        }
        if (cadiz05 && ['Cádiz', 'Real Betis', 'Valencia'].includes(name)) {
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          const renewal = page.getByRole('combobox', { name: 'Extend a contract early' });
          await renewal.waitFor();
          await fit(renewal);
          // WebKit can paint a native light button behind the dark theme's light text.
          // Check the displayed placeholder and a real selection in both themes.
          if (name === 'Cádiz') {
            const original = await page.locator('html').evaluate(el => el.classList.contains('light'));
            for (const light of [false, true]) {
              await page.locator('html').evaluate((el, on) => el.classList.toggle('light', on), light);
              await renewal.selectOption({ index: light ? 1 : 0 });
              const ratio = await renewal.evaluate(async el => {
                await Promise.all(el.getAnimations().map(a => a.finished.catch(() => null)));
                const css = getComputedStyle(el);
                if (css.appearance !== 'none') return 0;
                const luminance = color => {
                  const rgb = color.match(/[0-9.]+/g).slice(0, 3).map(v => Number(v) / 255)
                    .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
                  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
                };
                const a = luminance(css.color), b = luminance(css.backgroundColor);
                return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
              });
              assert.ok(ratio >= 4.5, 'Early renewal contrast ' + ratio);
              assert.equal(Boolean(await renewal.inputValue()), light);
              await fit(renewal);
            }
            await renewal.selectOption({ index: 0 });
            await page.locator('html').evaluate((el, on) => el.classList.toggle('light', on), original);
          }
          for (const [who, parent] of [['Fabián Estoyanoff', 'Valencia'], ['Benjamín', 'Real Betis']]) {
            if (name !== 'Cádiz' && name !== parent) continue;
            const card = page.locator('[data-cm-opening-loan]').filter({ hasText: who });
            assert.equal(saved.squad.filter(p => p.name === who && p.onLoan).length, Number(!beforeCadiz && name === 'Cádiz'));
            assert.equal(saved.loanedOut.filter(l => l.player.name === who).length, Number(!beforeCadiz && name === parent));
            if (beforeCadiz) {
              assert.equal(await card.count(), 0);
              continue;
            }
            await card.waitFor();
            assert.ok((await card.innerText()).includes('On loan from ' + parent + ' to Cádiz'));
            assert.equal(await card.locator('time').getAttribute('datetime'), '2006-06-30');
            await fit(card);
            if (process.env.SHOTS && name === 'Cádiz' && parent === 'Valencia') {
              await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
              await page.screenshot({ path: process.env.SHOTS + '/cadiz-loans-' + engine.name() + '-' + width + '.png' });
            }
          }
        }
        if (troyes05) {
          await press(page.getByRole('tab', { name: 'Squad', exact: true }));
          await press(button(/Contracts · Renew/));
          for (const [who, parent] of troyesMoves) {
            if (name !== 'Troyes' && name !== parent) continue;
            const card = page.locator('[data-cm-opening-loan]').filter({ hasText: who });
            const inSquad = saved.squad.filter(p => p.name === who);
            const away = saved.loanedOut.filter(l => l.player.name === who);
            assert.equal(inSquad.length, Number(name === 'Troyes' && (!beforeTroyes || who !== 'Ibrahima Faye')), who);
            assert.equal(away.length, Number(!beforeTroyes && name === parent), who);
            if (beforeTroyes) {
              assert.ok(!inSquad[0]?.onLoan);
              assert.equal(await card.count(), 0);
              continue;
            }
            await card.waitFor();
            assert.ok((await card.innerText()).includes('On loan from ' + parent + ' to Troyes'));
            assert.equal(await card.locator('time').getAttribute('datetime'), '2006-06-30');
            await fit(card);
          }
        }
        if (upgrade) {
          assert.ok(before);
          assert.notEqual(await entry(), before);
          console.log(name, before, 'to', await entry());
        }
      } else if (carry2020) {
        assert.ok(before);
        assert.notEqual(await entry(), before);
        assert.equal(state.roster2020, 2020103110);
        assert.equal(saved.januaryReturns20, 0);
        assert.deepEqual(saved.loanedOut, state.loanedOut);
        assert.deepEqual(saved.worldRoster, state.worldRoster);
        assert.equal(saved.budget, state.budget);
        for (const [player, team, lender] of [
          ['Jeremías Ledesma', 'Cádiz', 'Rosario Central'],
          ['Lisandro Magallán', 'Crotone', 'Ajax'],
          ['Sebastiano Luperto', 'Crotone', 'Napoli'],
          ['Koffi Djidji', 'Crotone', 'Torino'],
        ]) {
          const held = saved.squad.filter(p => p.name === player);
          assert.equal(held.length, Number(team === name), player);
          if (team === name) {
            assert.equal(held[0].loanFrom, lender);
            assert.equal(held[0].openingLoan.endDate, '2021-06-30');
          }
        }
        console.log(name, before, 'to', await entry());
      } else if (upgrade) {
        assert.ok(before);
        assert.notEqual(await entry(), before);
        if (winter) {
          assert.equal(state.roster2020, 2020103108);
          assert.equal(saved.januaryReturns20, undefined);
          for (const [player] of winterLoans) assert.ok(!saved.squad.some(p => p.name === player));
          if (name === 'Getafe') assert.equal(saved.squad.filter(p => !p.generated && !p.isYouth).length, 20);
        } else if (getafe) assert.equal(state.roster2020, 2020103107);
        else if (valladolid) assert.equal(state.roster2020, 2020103106);
        else if (eibar) assert.equal(state.roster2020, 2020103105);
        else if (newcastle) assert.equal(state.roster2020, 2020103104);
        else if (english) assert.equal(state.roster2020, 2020103103);
        else if (pairings) assert.equal(state.roster2020, 2020103102);
        else assert.equal(state.roster2020, 20201031);
        assert.deepEqual(saved.loanedOut, state.loanedOut);
        assert.deepEqual(saved.worldRoster, state.worldRoster);
        assert.equal(saved.budget, state.budget);
        const former = { Torino: 'Koffi Djidji', Napoli: 'Sebastiano Luperto', Alavés: 'Lisandro Magallán' }[name];
        // The original upgrade set predates the Ajax to Crotone loan.
        // The Villa and Burnley source already has Magallán off the Alavés sheet.
        if ((english || newcastle || getafe) && name === 'Alavés') {
          if (getafe) assert.equal(saved.squad.filter(p => p.name === 'Jota Peleteiro').length, 1);
          assert.equal(state.squad.filter(p => p.name === former).length, 0);
          assert.equal(saved.squad.filter(p => p.name === former).length, 0);
        } else if (former) assert.equal(saved.squad.filter(p => p.name === former).length, 1);
        if (getafe) {
          for (const p of leftGetafe) assert.equal(saved.squad.filter(row => row.name === p).length, Number(name === 'Getafe'), p);
          for (const p of ['Hernâni', 'Erick Cabaco']) {
            assert.equal(saved.squad.filter(row => row.name === p).length, Number(name === 'Levante'), p);
          }
          assert.ok(!saved.squad.some(p => p.name === 'Cucho Hernández'));
        } else if (valladolid) {
          for (const [player] of moves) {
            assert.equal(saved.squad.filter(p => p.name === player).length, Number(name === 'Valladolid'), player);
          }
          assert.ok(!saved.squad.some(p => p.name === 'Jota'));
          assert.ok(!saved.loanedOut?.some(l => l.player.name === 'Pedro Porro'));
        } else if (eibar) {
          for (const player of formerEibar) {
            assert.equal(saved.squad.filter(p => p.name === player).length, Number(name === 'Eibar'));
          }
          if (name === 'Eibar') assert.deepEqual(saved.squad.filter(p => p.openingLoan).map(p => p.name), ['Yoshinori Muto']);
        } else if (newcastle) {
          for (const player of departures) {
            assert.equal(saved.squad.filter(p => p.name === player).length, name === 'Newcastle' ? 1 : 0);
          }
          assert.equal(saved.loanedOut?.length ?? 0, 0);
          if (name === 'Newcastle') assert.equal(saved.squad.find(p => p.name === 'Joelinton').position, 'CM');
        } else if (english) {
          const former = { 'Aston Villa': 'Ally Samatta', Burnley: 'Jeff Hendrick', Brighton: 'Dale Stephens', Newcastle: 'Nabil Bentaleb' }[name];
          if (former) assert.equal(saved.squad.filter(p => p.name === former).length, 1);
          if (name === 'Aston Villa') assert.ok(!saved.squad.find(p => p.name === 'Ross Barkley').onLoan);
          if (name === 'Chelsea') assert.deepEqual(saved.loanedOut.map(l => l.player.name), ['Ethan Ampadu']);
          if (name === 'Alavés') assert.ok(!saved.squad.some(p => p.name === 'Jota Peleteiro'));
          if (name === 'Schalke 04') assert.ok(!saved.squad.some(p => p.name === 'Nabil Bentaleb'));
        } else if (pairings) {
          if (name === 'Crotone') {
            assert.equal(saved.squad.filter(p => p.openingLoan).length, 3);
            assert.ok(!saved.squad.some(p => ['Marco Festa', 'Gian Marco Crespi'].includes(p.name)));
          } else if (name === 'Sampdoria') {
            assert.equal(saved.squad.filter(p => p.name === 'Jeff Chabot').length, 1);
            assert.deepEqual(saved.loanedOut.map(l => l.player.name), ['Jeison Murillo']);
          } else assert.equal(saved.squad.filter(p => p.position === 'CB' && !p.generated && !p.isYouth).length, 0);
        } else if (name === 'Cádiz' || name === 'Crotone') assert.ok(!saved.squad.some(p => p.openingLoan));
        if (name === 'Granada') assert.equal(saved.squad.filter(p => p.openingLoan).length, 2);
        console.log(name, before, 'to', await entry());
      } else if (autumn) {
        if (process.argv.includes('--before-france-2015')) assert.equal(saved.historicalRoster, 20150902);
        else assert.equal(saved.historicalRoster, beforeEngland15 ? 20150903 : beforeDarmstadt15 ? 20150904 : beforeLasPalmas15 ? 20150905 : 20150906);
        assert.equal(saved.historicalTransferCover, 1);
        const deal = {
          Frosinone: ['Nicola Leali', 'Juventus', 'Frosinone'], Juventus: ['Nicola Leali', 'Juventus', 'Frosinone'],
          Getafe: ['Emiliano Velázquez', 'Atlético Madrid', 'Getafe'],
          'Atlético Madrid': ['Emiliano Velázquez', 'Atlético Madrid', 'Getafe'],
          'Málaga': ['Raúl Albentosa', 'Derby County', 'Málaga'],
        }[name];
        assert.ok(saved.squad.some(p => p.position === 'GK' && !p.generated && !p.isYouth));
        assert.ok(saved.squad.filter(p => p.position === 'CB' && !p.generated && !p.isYouth).length >= 2);
        await press(page.getByRole('tab', { name: 'Squad', exact: true }));
        if (deal) {
          const [who, owner, club] = deal;
          assert.equal(saved.squad.filter(p => p.name === who && p.onLoan).length, Number(name === club));
          await press(button(/Contracts · Renew/));
          const card = page.locator('[data-cm-opening-loan]').filter({ hasText: who });
          await card.waitFor();
          assert.ok((await card.innerText()).includes('On loan from ' + owner + ' to ' + club));
          assert.equal(await card.locator('time').getAttribute('datetime'), '2016-06-30');
          await fit(card);
        } else {
          const keeper = saved.squad.find(p => p.name === 'Heurelho Gomes');
          const cell = page.locator('[data-cm-squad-row="' + keeper.id + '"]');
          await cell.waitFor();
          assert.ok((await cell.innerText()).includes(keeper.name));
        }
      } else if (backLines) {
        assert.equal(saved.roster2020, 2020103110);
        const names = {
          Freiburg: ['Keven Schlotterbeck', 'Manuel Gulde', 'Philipp Lienhart'],
          'Union Berlin': ['Nico Schlotterbeck'],
          Mainz: ['Moussa Niakhaté', 'Jeremiah St. Juste'],
          Wolfsburg: ['Jeffrey Bruma'], Lille: ['José Fonte', 'Sven Botman'],
          Fiorentina: ['Germán Pezzella', 'Lucas Martínez Quarta'],
        }[name];
        assert.ok(saved.squad.filter(p => p.position === 'CB' && !p.generated && !p.isYouth).length >= 2);
        await press(page.getByRole('tab', { name: 'Squad', exact: true }));
        for (const player of names) {
          const rows = saved.squad.filter(p => p.name === player);
          assert.equal(rows.length, 1);
          const cell = page.locator('[data-cm-squad-row="' + rows[0].id + '"]');
          await cell.waitFor();
          assert.ok((await cell.innerText()).includes(player));
          await fit(cell);
        }
        if (name === 'Freiburg' || name === 'Union Berlin') {
          await press(button(/Contracts · Renew/));
          const card = page.locator('[data-cm-opening-loan]').filter({ hasText: 'Nico Schlotterbeck' });
          await card.waitFor();
          assert.ok((await card.innerText()).includes('On loan from Freiburg to Union Berlin'));
          assert.equal(await card.locator('time').getAttribute('datetime'), '2021-06-30');
          await fit(card);
        }
      } else if (year === 2020 && loans.length) {
        if (prior) assert.equal(saved.roster2020, 20201031);
        else if (promoted) assert.equal(saved.roster2020, 2020103102);
        else if (beforeEngland) assert.equal(saved.roster2020, 2020103103);
        else if (beforeNewcastle) assert.equal(saved.roster2020, 2020103104);
        else if (beforeEibar) assert.equal(saved.roster2020, 2020103105);
        else if (beforeValladolid) assert.equal(saved.roster2020, 2020103106);
        else if (beforeGetafe) assert.equal(saved.roster2020, 2020103107);
        else if (beforeWinter) assert.equal(saved.roster2020, 2020103108);
        else {
          if (process.argv.includes('--january-edition')) assert.equal(saved.roster2020, 2020103109);
          else assert.equal(saved.roster2020, 2020103110);
          assert.equal(saved.januaryReturns20, 0);
        }
        assert.deepEqual(saved.loanedOut, state.loanedOut);
        await press(page.getByRole('tab', { name: 'Squad', exact: true }));
        if ((getafe || winter) && !beforeGetafe) {
          if (name === 'Getafe' || name === 'Levante') {
            const recorded = saved.squad.filter(p => !p.generated && !p.isYouth);
            if (beforeWinter) assert.equal(recorded.length, name === 'Getafe' ? 20 : 24);
            else assert.equal(recorded.length, name === 'Getafe' ? 23 : 24);
            assert.equal(recorded.filter(p => p.position === 'CB').length, 4);
            assert.ok(!recorded.some(p => leftGetafe.includes(p.name) || p.name === 'Hernâni'));
          }
          for (const [player, club] of [['Kenedy', 'Granada'], ['Jason Remeseiro', 'Valencia'],
            ['Erick Cabaco', 'Getafe'], ['Deyverson', 'Alavés'], ['Cucho Hernández', 'Getafe']]) {
            assert.equal(saved.squad.filter(p => p.name === player).length, Number(name === club), player);
          }
        } else if (valladolid && !beforeValladolid) {
          if (name === 'Valladolid') {
            assert.equal(saved.squad.length, 24);
            assert.equal(saved.squad.filter(p => p.position === 'CB' && !p.generated).length, 5);
            assert.deepEqual(saved.squad.find(p => p.name === 'Joaquín Fernández').verifiedPositions, ['CDM']);
          }
          for (const [player, target] of moves) {
            assert.equal(saved.squad.filter(p => p.name === player).length, Number(name === target && name !== city), player);
          }
        } else if (eibar && !beforeEibar) {
          if (name === 'Eibar') {
            assert.equal(saved.squad.length, 24);
            assert.equal(saved.squad.filter(p => p.position === 'CB' && !p.generated).length, 4);
            assert.ok(!saved.squad.some(p => formerEibar.includes(p.name)));
            assert.deepEqual(saved.squad.find(p => p.name === 'Anaitz Arbilla').verifiedPositions, ['LB', 'RB']);
          }
          for (const [target, player] of [['Valladolid', 'Fabián Orellana'], ['Lazio', 'Gonzalo Escalante']]) {
            assert.equal(saved.squad.filter(p => p.name === player).length, Number(name === target));
          }
        } else if (newcastle) {
          if (name === 'Newcastle') {
            assert.equal(saved.squad.length, 26);
            assert.ok(!saved.squad.some(p => departures.includes(p.name)));
            assert.equal(saved.squad.find(p => p.name === 'Joelinton').position, 'ST');
            for (const player of ['Fabian Schär', 'Jamaal Lascelles', 'Jamal Lewis', 'Jacob Murphy', 'Mark Gillespie', 'Ryan Fraser']) {
              assert.equal(saved.squad.filter(p => p.name === player && !p.generated).length, 1);
            }
          }
          if (name === 'Eintracht Frankfurt') assert.equal(saved.squad.find(p => p.name === 'Jetro Willems').position, 'LB');
        } else if (english) {
          const arrivals = {
            'Aston Villa': ['Ezri Konsa', 'Ollie Watkins', 'Matty Cash', 'Kortney Hause', 'Keinan Davis', 'Jacob Ramsey'],
            Burnley: ['Ben Mee', 'Kevin Long', 'Jimmy Dunne', 'Dale Stephens', 'Phil Bardsley', 'Jack Cork', 'Will Norris', 'Josh Benson'],
            Newcastle: ['Jeff Hendrick', 'Karl Darlow'], 'Alavés': ['Jota Peleteiro'], 'Schalke 04': ['Nabil Bentaleb'],
          };
          for (const player of arrivals[name] ?? []) {
            assert.equal(saved.squad.filter(p => p.name === player && !p.generated).length, 1, player);
          }
          if (name === 'Brighton') assert.ok(!saved.squad.some(p => p.name === 'Dale Stephens'));
          if (name === 'Aston Villa') for (const [player, pos] of [['Ezri Konsa', 'RB'], ['Ross Barkley', 'CAM']]) {
            const row = saved.squad.find(p => p.name === player);
            const badge = page.locator('[data-cm-squad-row="' + row.id + '"] [data-cm-second-position]');
            await badge.waitFor();
            assert.deepEqual(await badge.allTextContents(), [pos]);
            await fit(badge);
          }
        } else if (pairings) {
          const expected = { Elche: 4, Huesca: 3, Benevento: 4, Angers: 3, Spezia: 4, Sampdoria: 3, Crotone: 6 };
          assert.equal(saved.squad.filter(p => p.position === 'CB' && !p.generated && !p.isYouth).length, expected[name]);
          if (name === 'Crotone') assert.equal(saved.squad.filter(p => p.position === 'GK' && !p.generated).length, 3);
          const flank = { Elche: ['Josema', 'LB'], Huesca: ['Jorge Pulido', 'RB'], Benevento: ['Federico Barba', 'LB'] }[name];
          if (flank) {
            const player = saved.squad.find(p => p.name === flank[0]);
            const badge = page.locator('[data-cm-squad-row="' + player.id + '"] [data-cm-second-position]');
            await badge.waitFor();
            assert.deepEqual(await badge.allTextContents(), [flank[1]]);
            await fit(badge);
          }
        }
        await press(button(/Contracts · Renew/));
        const cards = page.locator('[data-cm-opening-loan]');
        const registered = loans.filter(([, parent, club]) => name === parent || name === club);
        if (registered.length) await cards.first().waitFor();
        assert.equal(await cards.count(), registered.length);
        for (const [player, parent, club, date] of registered) {
          const card = cards.filter({ hasText: player });
          const registeredPlayer = (name === parent ? saved.loanedOut.map(r => r.player) : saved.squad)
            .filter(p => p.name === player);
          assert.equal(registeredPlayer.length, 1);
          assert.ok(registeredPlayer[0].worldRosterKey);
          assert.equal(registeredPlayer[0].openingLoan.endDate, date);
          assert.equal(await card.count(), 1);
          assert.ok((await card.innerText()).includes('On loan from ' + parent + ' to ' + club));
          assert.equal(await card.locator('time').getAttribute('datetime'), date);
          assert.match(await card.innerText(), /Game wage [\d.]+k a week/);
          await fit(card);
        }
      }
      if (bundesliga05 && !beforeBundesliga05 && name === 'Hertha BSC') {
        await press(page.getByRole('tab', { name: 'Market', exact: true }));
        await press(button(/^Sell( [0-9]+)?$/));
        const buy = button(/^Buy him/);
        await buy.waitFor();
        await fit(buy);
        assert.ok(await buy.isEnabled());
        assert.match(await buy.innerText(), /2\.1/);
        assert.equal(await page.getByText('Buy before 1 Jun, even outside the window.').count(), 1);
        await press(buy);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.pantelicBought05, key);
        const next = JSON.parse(await read());
        assert.equal(next.budget, Math.round((saved.budget - 2.1) * 100) / 100);
        assert.equal(next.squad.filter(p => p.name === 'Marko Pantelić' && !p.onLoan).length, 1);
        await buy.waitFor({ state: 'hidden' });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await hub.waitFor();
        const restored = JSON.parse(await read());
        assert.equal(restored.pantelicBought05, true);
        assert.deepEqual(restored.squad, next.squad);
        assert.equal(restored.budget, next.budget);
      }
      if (toulouse10) assert.deepEqual(activity, beforeToulouse10 ? [] : ['club-manager']);
      assert.deepEqual(errors, []);
      console.log(width, name, label, 'resumed', state.squad.length, 'players and', (clubs - 1) * 2, 'league games');
    } catch (error) {
      console.error(name, width, [...loads], errors, (await page.locator('body').innerText()).slice(0, 710));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
