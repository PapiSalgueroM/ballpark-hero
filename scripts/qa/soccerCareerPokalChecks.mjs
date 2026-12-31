// Keep the history suite and each Chromium pass on separate turns.
// The career UI tests use Vitest's normal deadline, including cold starts.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const specs = [
  'src/test/cupScoringReport.test.tsx',
  'src/test/soccerCareerChampionsLeagueForm.test.ts',
  'src/test/soccerCareerDomesticFinal.test.ts',
  'src/test/soccerCareerEuropeanFinal.test.ts',
  'src/test/soccerCareerDomesticFinalSettlement.test.ts',
  'src/test/soccerCareerPokal.test.tsx',
  'src/test/soccerCareerPokalCalendar.test.tsx',
  'src/test/soccerCareerLiveMatch.test.tsx',
  'src/test/soccerCareerPlayedLeague.test.ts',
  'src/test/soccerCareerSaveFence.test.tsx',
  'src/test/soccerCareerSaveRetry.test.tsx',
  'src/lib/soccerSeasonCalendar.test.ts',
  'src/test/soccerSeasonCalendarUi.test.tsx',
  'src/test/soccerCareerRecords.test.tsx',
  'src/test/soccerSeasonCompetitions.test.tsx',
  'src/test/soccerCareerCompletedRecords.test.tsx',
  'src/test/soccerCareerCompletedRecordsBoundary.test.tsx',
  'src/test/soccerCareerCompletedRecordsHelper.test.ts',
  'src/test/soccerCareerPokalPlayer.test.tsx',
  'src/test/soccerCareerGermanPlayoff.test.tsx',
  'src/test/soccerGermanKnockout.test.tsx',
  'src/test/soccerGermanGroups.test.ts',
  'src/test/soccerCareerGroupPlan.test.ts',
  'src/test/soccerCareerTiePlan.test.ts',
  'src/test/soccerCareerGermanQualifier.test.tsx',
  'src/test/soccerCareerGermanAcademy.test.tsx',
  'src/test/soccerCareerContinentalFinal.test.ts',
  'src/test/soccerCareerContinentalLeagues.test.tsx',
  'src/test/soccerCareerHistoricalBundesliga.test.tsx',
  'src/test/soccerCareerHistoricalLigue1.test.tsx',
  'src/test/soccerCareerHistoricalSupercup.test.tsx',
  'src/test/soccerHistoricalRealEntry.test.tsx',
];

const browser = process.argv.includes('--browser');
const env = { ...process.env, TZ: 'UTC' };
function run(args, settings = env) {
  execFileSync(process.execPath, args, { env: settings, stdio: 'inherit' });
}
run([resolve('node_modules/vitest/vitest.mjs'), 'run', '--minWorkers=1', '--maxWorkers=1', ...specs], {
  ...env, SIM_NETWORK: 'offline',
  NODE_OPTIONS: '--require=' + JSON.stringify(resolve('scripts/lib/offlineTransport.cjs')),
});
run(['scripts/qa/soccerCareerPokal.mjs', '--player-audit', '--playable', '--kicks', '--extra-time', '--dates', ...(browser ? ['--browser'] : [])]);
run(['scripts/qa/soccerCareerGermanEntry.mjs', '--academy', ...(browser ? ['--browser'] : [])]);
run(['scripts/qa/soccerCareerBundesliga.mjs', ...(browser ? ['--browser'] : [])]);
if (browser) {
  run(['scripts/qa/gameOpening.mjs']);
  run(['scripts/qa/clubManagerTakeJob.mjs', '--first-screen']);
  // Repeat the original player reports against the same local build.
  run(['scripts/qa/soccerReportParity.mjs']);
}
