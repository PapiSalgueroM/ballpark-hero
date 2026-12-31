import type { CareerState } from './clubManager';

export type OpeningNation = 'spain' | 'italy';
type Context = Pick<CareerState, 'eraId' | 'startYear' | 'season' | 'clubName' | 'customClub' | 'leagueClubs'
  | 'editionDates' | 'italianDates' | 'historicalSpanishCalendar' | 'historicalSpanishWorld' | 'historicalItalianCalendar' | 'historicalItalianWorld'>;
type Game = { home: string; away: string; date: string };
type Year = 2005 | 2010 | 2015 | 2020;
type Archive = Record<Year, { clubs: string[]; rounds: string[] }>;
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const openingFields = {
  spain: {
    prefix: 'laliga', label: 'La Liga', cup: 'Copa del Rey', flag: 'historicalSpanishCalendar',
    background: 'historicalSpanishWorld', awayCup: 'spanishAwayCup', code: 'SP1', path: 't',
  },
  italy: {
    prefix: 'seriea', label: 'Serie A', cup: 'Coppa Italia', flag: 'historicalItalianCalendar',
    background: 'historicalItalianWorld', awayCup: 'italianAwayCup', code: 'I1', path: 'tita',
  },
} as const;

export const openingNations = ['spain', 'italy'] as const;

// Cache the published draw by season, never a user's replacements or scores.
export function openingCalendar<N extends OpeningNation>(nation: N, archive: Archive, identity: (year: Year, name: string) => string) {
  const { prefix, label, cup, flag, background, code, path } = openingFields[nation];
  // Use the published round for postponed games too. The manager simulates a
  // complete round at a time, whereas Soccer Career can play in date order.
  function decode(year: Year) {
    const field = archive[year];
    const clubs = field.clubs.map(name => identity(year, name));
    const rounds = field.rounds.map(line => line.split(' ').map(code => {
      const month = Number(code.slice(0, 2)), day = Number(code.slice(2, 4));
      const date = day + ' ' + months[month - 1] + ' ' + (year + Number(month < 8));
      return { home: clubs[code.charCodeAt(4) - 97], away: clubs[code.charCodeAt(5) - 97], date };
    }));
    return { clubs, rounds };
  }

  const fields = new Map<number, ReturnType<typeof decode>>();
  function fieldFor(year: number) {
    if (year !== 2005 && year !== 2010 && year !== 2015 && year !== 2020) return null;
    if (!fields.has(year)) fields.set(year, decode(year));
    return fields.get(year)!;
  }

  function field(s: Pick<Context, 'startYear' | 'season' | 'eraId'>) {
    const year = s.startYear;
    if (!year || s.season !== 1 || s.eraId !== 'era' + year) return;
    const field = fieldFor(year);
    if (!field) return;
    const id = prefix + year;
    return { nation, ids: [id], members: { [id]: [...field.clubs] }, name: cup, french: false };
  }

  // The save supplies the replacement, never the globally active career.
  // Nothing from a user's save lives in the shared archive.
  function draw(s: Context, id: string, members: string[]) {
    const year = s.startYear;
    if ((s[flag] !== 1 && s[background] !== 1) || s.season !== 1 || !year || id !== prefix + year || s.eraId !== 'era' + year) return null;
    const field = fieldFor(year);
    if (!field || !Array.isArray(members) || members.length !== 20 || new Set(members).size !== 20) return null;
    const custom = s[flag] === 1 ? s.customClub : undefined;
    if (custom && (custom.leagueId !== id || custom.name !== s.clubName || !field.clubs.includes(custom.replacedClub)
        || field.clubs.includes(custom.name))) return null;
    const slot = (club: string) => custom && club === custom.replacedClub ? custom.name : club;
    if (!field.clubs.every(club => members.includes(slot(club)))) return null;
    return { field, slot };
  }

  function pairs(s: Context, id: string, clubs: string[], round: number): [string, string][] | null {
    const calendar = draw(s, id, clubs);
    if (!calendar) return null;
    return calendar.field.rounds[round]?.map(({ home, away }): [string, string] =>
      [calendar.slot(home), calendar.slot(away)]) ?? null;
  }

  function coverage(s: Context) {
    if (s[flag] !== 1 || !draw(s, prefix + s.startYear, s.leagueClubs) || !s.leagueClubs.includes(s.clubName)) return null;
    const year = s.startYear!;
    const season = year + '/' + String(year + 1).slice(2);
    const details = s.editionDates || year === 2010 && (prefix === 'laliga' ? s.italianDates?.linked : s.italianDates?.fixtures)
      ? ' Your league games use the original dates. Cup games and scores are simulated.'
      : ' Your dates and scores are simulated.';
    const slot = s.customClub ? ' Your club takes ' + s.customClub.replacedClub + '’s place.' : '';
    return {
      key: prefix + '-' + year + '-rounds-v1',
      label: season + ' ' + label + ' matchdays with the original home and away fixtures.' + slot + details,
      sources: [
        { label: 'BDFutbol', url: 'https://www.bdfutbol.com/en/t/' + path + season.replace('/', '-') + '.html' },
        { label: 'Football-Data', url: 'https://www.football-data.co.uk/mmz4281/' + season.slice(2).replace('/', '') + '/' + code + '.csv' },
      ],
    };
  }

  function games(s: Context) {
    if (s[flag] !== 1) return null;
    const calendar = draw(s, prefix + s.startYear, s.leagueClubs);
    if (!calendar || !s.leagueClubs.includes(s.clubName)) return null;
    const { field, slot } = calendar;
    const original = s.customClub?.replacedClub ?? s.clubName;
    return field.rounds.map((matches): Game => {
      const game = matches.find(m => m.home === original || m.away === original)!;
      return { home: slot(game.home), away: slot(game.away), date: game.date };
    });
  }

  // Numeric dates let the manager clock use the fixture archive directly.
  // Match IDs keep the archive's original round even when kickoff moves.
  function matchdays(year: Year) {
    const data = archive[year];
    return data.rounds.map(line => line.split(' ').map(code => ({
      home: identity(year, data.clubs[code.charCodeAt(4) - 97]),
      away: identity(year, data.clubs[code.charCodeAt(5) - 97]),
      day: Number(code.slice(0, 4)),
    })));
  }

  return { field, pairs, coverage, games, matchdays };
}
