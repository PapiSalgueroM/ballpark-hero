import { keyedRng } from './keyedRng';
import { simulateShootout } from './soccerCareerCupMoments';
import { poissonGoals } from './soccerInternational';
import { simulateSurvivalTie, type Score } from './soccerSurvivalTie';

// Third advanced directly in 2016/17 (LFP article 505 ter). Later editions
// have two Ligue 2 play-ins independent of the top-flight results.
const seasons = {
  2016: { place: 18, version: 'ligue-1-2016-v1', third: 'Troyes', away: '25 May', home: '28 May' },
  2018: { place: 18, straightToPenalties: false, version: 'ligue-1-2018-v1', third: 'Troyes', fourth: 'Paris FC', fifth: 'Lens',
    opener: '21 May', decider: '24 May', away: '30 May', home: '2 Jun' },
  2020: { place: 18, straightToPenalties: false, version: 'ligue-1-2020-v1', third: 'Toulouse', fourth: 'Grenoble', fifth: 'Paris FC',
    opener: '18 May', decider: '21 May', away: '27 May', home: '30 May' },
  2021: { place: 18, straightToPenalties: false, version: 'ligue-1-2021-v1', third: 'Auxerre', fourth: 'Paris FC', fifth: 'Sochaux',
    opener: '17 May', decider: '20 May', away: '26 May', home: '29 May' },
  2023: { place: 16, straightToPenalties: true, version: 'ligue-1-2023-v1', third: 'Saint-Étienne', fourth: 'Rodez', fifth: 'Paris FC',
    opener: '21 May', decider: '24 May', away: '30 May', home: '2 Jun' },
  2024: { place: 16, straightToPenalties: true, version: 'ligue-1-2024-v1', third: 'Metz', fourth: 'Dunkerque', fifth: 'Guingamp',
    opener: '14 May', decider: '17 May', away: '21 May', home: '29 May' },
  2025: { place: 16, straightToPenalties: true, version: 'ligue-1-2025-v1', third: 'Saint-Étienne', fourth: 'Red Star', fifth: 'Rodez',
    opener: '12 May', decider: '15 May', away: '26 May', home: '29 May' },
} as const;
type Season = (typeof seasons)[keyof typeof seasons];
export type FrenchPlayoffVersion = Season['version'];

// A 2017 cup finalist needs two full rest days on each side of 27 May.
// Only this alternate result moves the tie. The actual dates stay in seasons.
export function frenchPlayoffDates(year: number, moved?: boolean) {
  const season = frenchPlayoffSeason(year);
  return year === 2016 && moved && season ? { ...season, away: '24 May', home: '30 May' } : season;
}

export function frenchPlayoffSeason(year: number) {
  return year === 2016 || year === 2018 || year === 2020 || year === 2021 || year === 2023 || year === 2024 || year === 2025 ? seasons[year] : undefined;
}

export function frenchPlayoffVersion(career: { frenchSurvival2016?: 1; frenchSurvival2018?: 1; frenchSurvival2020?: 1; frenchSurvival2021?: 1; frenchSurvival2023?: 1; frenchSurvival2024?: 1; frenchSurvival2025?: 1 }, year: number) {
  const enabled = year === 2016 ? career.frenchSurvival2016 : year === 2018 ? career.frenchSurvival2018
    : year === 2020 ? career.frenchSurvival2020 : year === 2021 ? career.frenchSurvival2021
    : year === 2023 ? career.frenchSurvival2023 : year === 2024 ? career.frenchSurvival2024
    : year === 2025 ? career.frenchSurvival2025 : undefined;
  return enabled === 1 ? frenchPlayoffSeason(year)?.version : undefined;
}

export function frenchPlayIns(edition: string, season: Season = seasons[2020]) {
  if (!('opener' in season)) return [] as const;
  const { straightToPenalties } = season;
  const rng = keyedRng(JSON.stringify(['ligue-2-playoff-1', edition]));
  function play(date: string, home: string, away: string) {
    const score: [number, number] = [poissonGoals(1.55, rng), poissonGoals(1.05, rng)];
    const extra = !straightToPenalties && score[0] === score[1];
    if (extra) {
      score[0] += poissonGoals(.5, rng);
      score[1] += poissonGoals(.35, rng);
    }
    const pens = score[0] === score[1] ? simulateShootout(rng).score : undefined;
    const [a, b] = pens ?? score;
    return { date, home, away, score, extra, pens, winner: a > b ? home : away };
  }
  const opener = play(season.opener, season.fourth, season.fifth);
  return [opener, play(season.decider, season.third, opener.winner)] as const;
}

export function drawFrenchPlayoff(year: number, second: string, edition: string,
  version: FrenchPlayoffVersion = seasons[2020].version) {
  const season = frenchPlayoffSeason(year);
  if (!season || version !== season.version || !edition || !second || second === season.third
    || ('opener' in season && (season.fourth === second || season.fifth === second))) return null;
  const first = frenchPlayIns(edition, season)[1]?.winner ?? season.third;
  const rng = keyedRng(JSON.stringify(['ligue-1-playoff-1', edition, year, first, second]));
  const leg1: Score = [poissonGoals(1.35, rng), poissonGoals(1.35, rng)];
  const leg2: Score = [poissonGoals(1.65, rng), poissonGoals(1.05, rng)];
  const extraGoals: Score = [poissonGoals(.55, rng), poissonGoals(.35, rng)];
  return { first, second, leg1, leg2, extraGoals, rng };
}

export function simulateFrenchPlayoff(year: number, second: string, edition: string, version?: FrenchPlayoffVersion) {
  const draw = drawFrenchPlayoff(year, second, edition, version);
  return draw && simulateSurvivalTie(year, draw.first, draw, 'Ligue 1');
}
