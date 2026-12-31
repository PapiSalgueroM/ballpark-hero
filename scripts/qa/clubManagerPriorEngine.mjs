import { build } from 'esbuild';

// Read the original engine separately. No current defaults, edited history,
// training initialization or title flag may leak into the old career.
export async function previousEngine(resolveDir) {
  const { outputFiles } = await build({
    stdin: { resolveDir, contents: `
      export * as cm from './src/lib/clubManager';
      export { turnOnNoSack } from './src/lib/clubManagerStart';
      export { ensureAllEraRosters } from './src/lib/clubManagerEras';
      export { keyedRng } from './src/lib/keyedRng';
      export { clubManagerSeasonReport } from './src/lib/clubManagerSeasonReport';
    ` },
    platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
  });
  const prior = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  await prior.ensureAllEraRosters();
  return prior;
}

export function previousOpening(prior, club) {
  const { cm } = prior;
  // CAREER_RULES in useClubManager.ts at 08fa006c3.
  const options = {
    marketFit: true, championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
    spanishPlayoffs: true, inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
    premierLeagueScoring: cm.PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: cm.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    premierLeagueRivalAvailability: cm.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    openingContractTerms: cm.OPENING_CONTRACT_EDITION, premierLeagueReserves: cm.PL_OPENING_RESERVES_2026,
  };
  const opening = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, options);
  return prior.turnOnNoSack(cm.beginLeagueCoachSeason({ ...opening, worldRatingSeason: opening.season }));
}
