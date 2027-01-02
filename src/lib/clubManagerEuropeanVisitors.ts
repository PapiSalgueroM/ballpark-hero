// UEFA draw announcements, 25 August 2022 and 31 August 2023. Only clubs
// from outside the five simulated leagues. No results or future ratings.
// https://www.uefa.com/uefachampionsleague/news/0278-15f3603078f7-909c4310d18c-1000--champions-league-group-stage-draw-pots-confirmed/
// https://www.uefa.com/uefachampionsleague/news/0284-18dd7960fa09-4e1923dabdbf-1000--group-stage-draw-pots-confirmed/
const GROUP_VISITORS: Record<number, readonly (readonly [string, string])[]> = {
  2022: [
    ['Porto', 'Portugal'], ['Ajax', 'Netherlands'], ['RB Salzburg', 'Austria'],
    ['Shakhtar Donetsk', 'Ukraine'], ['Benfica', 'Portugal'], ['Sporting CP', 'Portugal'],
    ['Rangers', 'Scotland'], ['Dinamo Zagreb', 'Croatia'], ['Copenhagen', 'Denmark'],
    ['Club Brugge', 'Belgium'], ['Celtic', 'Scotland'], ['Viktoria Plzeň', 'Czechia'],
    ['Maccabi Haifa', 'Israel'],
  ],
  2023: [
    ['Benfica', 'Portugal'], ['Feyenoord', 'Netherlands'], ['Porto', 'Portugal'],
    ['Shakhtar Donetsk', 'Ukraine'], ['RB Salzburg', 'Austria'], ['Braga', 'Portugal'],
    ['PSV', 'Netherlands'], ['Red Star Belgrade', 'Serbia'], ['Copenhagen', 'Denmark'],
    ['Young Boys', 'Switzerland'], ['Galatasaray', 'Turkey'], ['Celtic', 'Scotland'],
    ['Antwerp', 'Belgium'],
  ],
};

// https://www.uefa.com/uefachampionsleague/news/026c-1317064936b6-87d706b186bc-1000--group-stage-draw-pots-confirmed/
// UEFA draw of 26 August 2021. Kept separate for pre-qualifying saves.
const visitors2021 = new Map([
  ['Club Brugge', 'Belgium'], ['Porto', 'Portugal'], ['Ajax', 'Netherlands'],
  ['Sporting CP', 'Portugal'], ['Beşiktaş', 'Turkey'], ['Sheriff Tiraspol', 'Moldova'],
  ['Shakhtar Donetsk', 'Ukraine'], ['Benfica', 'Portugal'], ['Dynamo Kyiv', 'Ukraine'],
  ['Young Boys', 'Switzerland'], ['RB Salzburg', 'Austria'], ['Zenit', 'Russia'], ['Malmö', 'Sweden'],
]);
// The team moved into the groups by the Champions League holder's vacancy
// is listed last. In a simulated year the holder can still need that place.
const previousVisitors: Record<number, readonly (readonly [string, string])[]> = {
  2018: [
    ['Lokomotiv Moscow','Russia'], ['CSKA Moscow','Russia'], ['Porto','Portugal'],
    ['Shakhtar Donetsk','Ukraine'], ['Club Brugge','Belgium'], ['Galatasaray','Turkey'],
    ['PSV','Netherlands'], ['AEK Athens','Greece'], ['Young Boys','Switzerland'],
    ['Red Star Belgrade','Serbia'], ['Ajax','Netherlands'], ['Benfica','Portugal'],
    ['Viktoria Plzeň','Czechia'],
  ],
  2019: [
    ['Zenit','Russia'], ['Lokomotiv Moscow','Russia'], ['Benfica','Portugal'],
    ['Shakhtar Donetsk','Ukraine'], ['Genk','Belgium'], ['Galatasaray','Turkey'],
    ['Ajax','Netherlands'], ['Slavia Prague','Czechia'], ['Dinamo Zagreb','Croatia'],
    ['Red Star Belgrade','Serbia'], ['Olympiacos','Greece'], ['Club Brugge','Belgium'],
    ['RB Salzburg','Austria'],
  ],
  2020: [
    ['Zenit','Russia'], ['Lokomotiv Moscow','Russia'], ['Porto','Portugal'],
    ['Shakhtar Donetsk','Ukraine'], ['Club Brugge','Belgium'], ['İstanbul Başakşehir','Turkey'],
    ['RB Salzburg','Austria'], ['Olympiacos','Greece'], ['Ferencváros','Hungary'],
    ['FC Midtjylland','Denmark'], ['Krasnodar','Russia'], ['Dynamo Kyiv','Ukraine'],
    ['Ajax','Netherlands'],
  ],
};
const previousAssociations = new Map(Object.values(previousVisitors).flat());

const associations = new Map(Object.values(GROUP_VISITORS).flat());

export function visitorAssociation(name: string, access?: 1 | 2): string | undefined {
  // A winner may defend its title in a different season.
  return associations.get(name) ?? (access === 1 || access === 2 ? visitors2021.get(name) : undefined)
    ?? (access === 2 ? previousAssociations.get(name) : undefined);
}

export function historicalGroupVisitors(year: number, access?: 1 | 2): string[] | null {
  if (access === 2 && previousVisitors[year]) return previousVisitors[year].map(([club]) => club);
  if ((access === 1 || access === 2) && year === 2021) return [...visitors2021.keys()];
  return GROUP_VISITORS[year]?.map(([club]) => club) ?? null;
}

// UEFA, 2 May 2022. The game admits clubs once per season. Leave 2021-22
// in place and retain the restriction until a later decision is recorded.
// https://www.uefa.com/news-media/news/0275-150c9887cacb-882c686f407f-1000--uefa-decisions-for-upcoming-competitions-relating-to-the-ong/
export const HISTORICAL_ACCESS_YEAR = 2022;
