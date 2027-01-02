import { clubKeyOf } from '@/data/clubRivalries';
import { historicalMembers, priorStrength } from './soccerCareerHistoricalField';

// Opponents with no matching employer in the career database.
const opponents = new Map([
  ['msv duisburg', 'MSV Duisburg'], ['alemannia aachen', 'Alemannia Aachen'],
  ['tsv alemannia aachen', 'Alemannia Aachen'], ['hansa rostock', 'FC Hansa Rostock'],
  ['fortuna dusseldorf', 'Fortuna Düsseldorf'], ['ingolstadt', 'FC Ingolstadt 04'],
]);

export function historicalBundesligaMembers(year: number, club: string) {
  return historicalMembers('Bundesliga', year, club, opponents);
}

/** For the summer after the academy. A promoted club has no top-flight finish. */
export function previousBundesligaFinish(year: number, club: string): number | undefined {
  const own = clubKeyOf(club);
  const index = referenceOrder[year - 1]?.findIndex(name => clubKeyOf(name) === own);
  return index !== undefined && index >= 0 ? index + 1 : undefined;
}

export function historicalBundesligaStrength(year: number, previous?: readonly string[]) {
  return priorStrength(previous ?? referenceOrder[year - 1] ?? [], 18);
}

// League positions in scripts/data/leagueSeasons/bundesliga.json.
// Never use the closing table of a season to set up its opening day.
const referenceOrder: Readonly<Record<number, readonly string[]>> = {
  2004: ['Bayern Munich', 'Schalke 04', 'Werder Bremen', 'Hertha Berlin', 'Stuttgart', 'Leverkusen', 'Dortmund', 'Hamburg', 'Wolfsburg', 'Hannover 96', 'Mainz', 'Kaiserslautern', 'Arminia Bielefeld', 'Nurnberg', 'Gladbach', 'Bochum', 'FC Hansa Rostock', 'Freiburg'],
  2005: ['Bayern Munich', 'Werder Bremen', 'Hamburg', 'Schalke 04', 'Leverkusen', 'Hertha Berlin', 'Dortmund', 'Nurnberg', 'Stuttgart', 'Gladbach', 'Mainz', 'Hannover 96', 'Arminia Bielefeld', 'Frankfurt', 'Wolfsburg', 'Kaiserslautern', 'Koln', 'MSV Duisburg'],
  2006: ['Stuttgart', 'Schalke 04', 'Werder Bremen', 'Bayern Munich', 'Leverkusen', 'Nurnberg', 'Hamburg', 'Bochum', 'Dortmund', 'Hertha Berlin', 'Hannover 96', 'Arminia Bielefeld', 'Energie Cottbus', 'Frankfurt', 'Wolfsburg', 'Mainz', 'Alemannia Aachen', 'Gladbach'],
  2007: ['Bayern Munich', 'Werder Bremen', 'Schalke 04', 'Hamburg', 'Wolfsburg', 'Stuttgart', 'Leverkusen', 'Hannover 96', 'Frankfurt', 'Hertha Berlin', 'Karlsruhe', 'Bochum', 'Dortmund', 'Energie Cottbus', 'Arminia Bielefeld', 'Nurnberg', 'FC Hansa Rostock', 'MSV Duisburg'],
  2008: ['Wolfsburg', 'Bayern Munich', 'Stuttgart', 'Hertha Berlin', 'Hamburg', 'Dortmund', 'Hoffenheim', 'Schalke 04', 'Leverkusen', 'Werder Bremen', 'Hannover 96', 'Koln', 'Frankfurt', 'Bochum', 'Gladbach', 'Energie Cottbus', 'Karlsruhe', 'Arminia Bielefeld'],
  2009: ['Bayern Munich', 'Schalke 04', 'Werder Bremen', 'Leverkusen', 'Dortmund', 'Stuttgart', 'Hamburg', 'Wolfsburg', 'Mainz', 'Frankfurt', 'Hoffenheim', 'Gladbach', 'Koln', 'Freiburg', 'Hannover 96', 'Nurnberg', 'Bochum', 'Hertha Berlin'],
  2010: ['Dortmund', 'Leverkusen', 'Bayern Munich', 'Hannover 96', 'Mainz', 'Nurnberg', 'Kaiserslautern', 'Hamburg', 'Freiburg', 'Koln', 'Hoffenheim', 'Stuttgart', 'Werder Bremen', 'Schalke 04', 'Wolfsburg', 'Gladbach', 'Frankfurt', 'St. Pauli'],
  2011: ['Dortmund', 'Bayern Munich', 'Schalke 04', 'Gladbach', 'Leverkusen', 'Stuttgart', 'Hannover 96', 'Wolfsburg', 'Werder Bremen', 'Nurnberg', 'Hoffenheim', 'Freiburg', 'Mainz', 'Augsburg', 'Hamburg', 'Hertha Berlin', 'Koln', 'Kaiserslautern'],
  2012: ['Bayern Munich', 'Dortmund', 'Leverkusen', 'Schalke 04', 'Freiburg', 'Frankfurt', 'Hamburg', 'Gladbach', 'Hannover 96', 'Nurnberg', 'Wolfsburg', 'Stuttgart', 'Mainz', 'Werder Bremen', 'Augsburg', 'Hoffenheim', 'Fortuna Düsseldorf', 'Greuther Furth'],
  2013: ['Bayern Munich', 'Dortmund', 'Schalke 04', 'Leverkusen', 'Wolfsburg', 'Gladbach', 'Mainz', 'Augsburg', 'Hoffenheim', 'Hannover 96', 'Hertha Berlin', 'Werder Bremen', 'Frankfurt', 'Freiburg', 'Stuttgart', 'Hamburg', 'Nurnberg', 'Braunschweig'],
  2014: ['Bayern Munich', 'Wolfsburg', 'Gladbach', 'Leverkusen', 'Augsburg', 'Schalke 04', 'Dortmund', 'Hoffenheim', 'Frankfurt', 'Werder Bremen', 'Mainz', 'Koln', 'Hannover 96', 'Stuttgart', 'Hertha Berlin', 'Hamburg', 'Freiburg', 'Paderborn'],
  2015: ['Bayern Munich', 'Dortmund', 'Leverkusen', 'Gladbach', 'Schalke 04', 'Mainz', 'Hertha Berlin', 'Wolfsburg', 'Koln', 'Hamburg', 'FC Ingolstadt 04', 'Augsburg', 'Werder Bremen', 'Darmstadt', 'Hoffenheim', 'Frankfurt', 'Stuttgart', 'Hannover 96'],
  2016: ['Bayern Munich', 'Leipzig', 'Dortmund', 'Hoffenheim', 'Koln', 'Hertha Berlin', 'Freiburg', 'Werder Bremen', 'Gladbach', 'Schalke 04', 'Frankfurt', 'Leverkusen', 'Augsburg', 'Hamburg', 'Mainz', 'Wolfsburg', 'FC Ingolstadt 04', 'Darmstadt'],
  2017: ['Bayern Munich', 'Schalke 04', 'Hoffenheim', 'Dortmund', 'Leverkusen', 'Leipzig', 'Stuttgart', 'Frankfurt', 'Gladbach', 'Hertha Berlin', 'Werder Bremen', 'Augsburg', 'Hannover 96', 'Mainz', 'Freiburg', 'Wolfsburg', 'Hamburg', 'Koln'],
  2018: ['Bayern Munich', 'Dortmund', 'Leipzig', 'Leverkusen', 'Gladbach', 'Wolfsburg', 'Frankfurt', 'Werder Bremen', 'Hoffenheim', 'Fortuna Düsseldorf', 'Hertha Berlin', 'Mainz', 'Freiburg', 'Schalke 04', 'Augsburg', 'Stuttgart', 'Hannover 96', 'Nurnberg'],
  2019: ['Bayern Munich', 'Dortmund', 'Leipzig', 'Gladbach', 'Leverkusen', 'Hoffenheim', 'Wolfsburg', 'Freiburg', 'Frankfurt', 'Hertha Berlin', 'Union Berlin', 'Schalke 04', 'Mainz', 'Koln', 'Augsburg', 'Werder Bremen', 'Fortuna Düsseldorf', 'Paderborn'],
  2020: ['Bayern Munich', 'Leipzig', 'Dortmund', 'Wolfsburg', 'Frankfurt', 'Leverkusen', 'Union Berlin', 'Gladbach', 'Stuttgart', 'Freiburg', 'Hoffenheim', 'Mainz', 'Augsburg', 'Hertha Berlin', 'Arminia Bielefeld', 'Koln', 'Werder Bremen', 'Schalke 04'],
  2021: ['Bayern Munich', 'Dortmund', 'Leverkusen', 'Leipzig', 'Union Berlin', 'Freiburg', 'Koln', 'Mainz', 'Hoffenheim', 'Gladbach', 'Frankfurt', 'Wolfsburg', 'Bochum', 'Augsburg', 'Stuttgart', 'Hertha Berlin', 'Arminia Bielefeld', 'Greuther Furth'],
  2022: ['Bayern Munich', 'Dortmund', 'Leipzig', 'Union Berlin', 'Freiburg', 'Leverkusen', 'Frankfurt', 'Wolfsburg', 'Mainz', 'Gladbach', 'Koln', 'Hoffenheim', 'Werder Bremen', 'Bochum', 'Augsburg', 'Stuttgart', 'Schalke 04', 'Hertha Berlin'],
  2023: ['Leverkusen', 'Stuttgart', 'Bayern Munich', 'Leipzig', 'Dortmund', 'Frankfurt', 'Hoffenheim', 'Heidenheim', 'Werder Bremen', 'Freiburg', 'Augsburg', 'Wolfsburg', 'Mainz', 'Gladbach', 'Union Berlin', 'Bochum', 'Koln', 'Darmstadt'],
  2024: ['Bayern Munich', 'Leverkusen', 'Frankfurt', 'Dortmund', 'Freiburg', 'Mainz', 'Leipzig', 'Werder Bremen', 'Stuttgart', 'Gladbach', 'Wolfsburg', 'Augsburg', 'Union Berlin', 'St. Pauli', 'Hoffenheim', 'Heidenheim', 'Holstein Kiel', 'Bochum'],
};
