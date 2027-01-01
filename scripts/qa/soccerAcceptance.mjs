// Offline soccer groups from the acceptance log. Keep real default test
// deadlines. No automatic retries, generated snapshots or external writes.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const groups = {
  "Matches and cups": [
    "src/test/soccerCareerLeagueWorld.test.ts",
    "src/test/clubManagerVeteran.test.tsx",
    "src/test/soccerSeasonCompetitions.test.tsx",
    "src/test/soccerCareerContinentalLeagues.test.tsx",
    "src/test/soccerCareerHistoricalPremier.test.tsx",
    "src/test/soccerCareerHistoricalBundesliga.test.tsx",
    "src/test/soccerCareerHistoricalLaLiga.test.tsx",
    "src/test/soccerCareerSpanishQualifier.test.tsx",
    "src/test/soccerCareerGermanPlayoff.test.tsx",
    "src/test/soccerCareerFrenchSurvival.test.ts",
    "src/test/soccerCareerGermanQualifier.test.tsx",
    "src/test/soccerCareerLeagueMeetings.test.tsx",
    "src/test/soccerCareerPlayedChampionship.test.tsx",
    "src/test/soccerCareerLiveMatch.test.tsx",
    "src/test/soccerCareerCupPlayback.test.tsx",
    "src/test/soccerCareerQualifyingShootout.test.tsx",
    "src/test/soccerCareerPokal.test.tsx",
    "src/test/soccerCareerDomesticFinal.test.ts",
    "src/test/soccerCareerDomesticFinalSettlement.test.ts",
    "src/test/soccerCareerCupFirstRotation.test.ts",
    "src/test/soccerCareerContinentalFinal.test.ts",
    "src/test/soccerCareerCupArchive.test.ts",
    "src/test/soccerOpeningCupKicks.test.tsx",
    "src/test/soccerCareerHistoricalSupercup.test.tsx",
    "src/lib/soccerCareerGermanSupercup.test.ts",
    "src/lib/soccerClubWorldCup.test.ts",
    "src/test/soccerCareerPlayedLeague.test.ts",
    "src/test/soccerTournamentRoutes.test.tsx",
    "src/test/soccerEuropeanQualifying.test.tsx",
    "src/test/soccerEventSteps.test.tsx",
    "src/test/clubManagerRivalReleases.test.tsx",
    "src/test/soccerCareerClubEstimates.test.tsx"
  ],
  "History and playoffs": [
    "src/test/soccerEuropeanEraRules.test.ts",
    "src/test/clubManagerEraLeaguePhase.test.ts",
    "src/test/clubManagerLivePenaltyCalls.test.tsx",
    "src/test/clubManagerPenaltyRoom.test.ts",
    "src/test/clubManagerShootoutOrder.test.ts",
    "src/test/clubManagerShootoutResults.test.ts",
    "src/test/clubManagerShootoutTile.test.tsx",
    "src/test/clubManagerShootoutDisplay.test.tsx",
    "src/test/clubManagerShootoutCopy.test.tsx",
    "src/lib/soccerCareerContinental.test.ts",
    "src/test/soccerCareerEraTitles.test.ts",
    "src/lib/soccerCareerLeagueSeasons.test.ts",
    "src/test/soccerHistoricalRealEntry.test.tsx",
    "src/test/clubManagerClubEditions.test.ts",
    "src/test/clubManagerMeetings.test.tsx",
    "src/test/soccerLeagueChampions.test.tsx",
    "src/test/soccerGermanSecondTier.test.tsx",
    "src/test/phonePanelFocus.test.tsx",
    "src/test/phoneLanguage.test.tsx",
    "src/test/soccerPhoneQuiz.test.tsx",
    "src/test/clubManagerSpanishPlayoffs.test.ts",
    "src/test/clubManagerChampionshipPlayoffs.test.ts",
    "src/test/clubManagerFrenchPlayoffs.test.ts",
    "src/test/clubManagerBundesligaPlayoff.test.ts",
    "src/test/historicalIntakes.test.tsx",
    "src/test/clubManagerArrivalSummers.test.ts",
    "src/test/clubManagerHistoricSeason.test.ts",
    "src/test/clubManagerEraMatchday.test.tsx",
    "src/test/clubManagerGermanDivision.test.tsx",
    "src/test/clubManagerGermanMovement.test.ts",
    "src/test/clubManagerGermanMarket.test.tsx",
    "src/test/clubManagerGermanJobs.test.tsx",
    "src/test/clubManagerGermanOpening.test.tsx",
    "src/test/clubManagerGermanAppointment.test.tsx",
    "src/test/clubManagerGermanSupercup.test.tsx",
    "src/test/clubManagerSpanishTable.test.tsx",
    "src/lib/worldOneOffs.test.ts",
    "src/lib/worldNights.test.ts",
    "src/lib/worldCompetition.test.ts",
    "src/lib/clubManagerSubsRule.test.ts"
  ],
  "Long careers and archived draws": [
    "src/test/clubManagerPrimaDivisione.test.tsx",
    "src/test/clubManagerPrimaSeasons.test.tsx",
    "src/test/clubManagerLegaPro.test.ts",
    "src/test/clubManagerLegaProArchive.test.ts",
    "src/test/clubManagerLegaProReview.test.tsx",
    "src/test/clubManagerLegaPro2015.test.ts",
    "src/test/clubManagerLegaPro2015Archive.test.ts",
    "src/test/clubManagerLegaPro2015Review.test.tsx",
    "src/test/clubManagerLegaPro2016.test.ts",
    "src/test/clubManagerLegaCup2016.test.ts",
    "src/test/clubManagerLegaPro2016Career.test.ts",
    "src/test/clubManagerLegaPro2016Archive.test.ts",
    "src/test/clubManagerLegaPro2016Review.test.tsx",
    "src/test/clubManagerItalianBudgetForecast.test.ts",
    "src/test/clubManagerKeeperCover.test.ts",
    "src/lib/clubManagerLongHistory.test.ts",
    "src/lib/clubManagerPortable.test.ts",
    "src/lib/clubManagerSlots.test.ts",
    "src/lib/clubManagerActiveSave.test.ts",
    "src/lib/clubManagerChampionsScorersIntegration.test.ts",
    "src/test/clubManagerCheckpoint.test.tsx"
  ],
  "Registration and saves": [
    "src/test/soccerCareerSaveFence.test.tsx",
    "src/test/clubManagerUclFinalOrder.test.ts",
    "src/lib/clubManagerWorldView.test.ts",
    "src/test/clubManagerFinalNight.test.tsx",
    "src/test/clubManagerModernChampionsLeague.test.ts",
    "src/test/soccerCareerSaveRecovery.test.tsx",
    "src/test/soccerCareerSaveRetry.test.tsx",
    "src/test/clubManagerCalendarInjuries.test.ts",
    "src/test/clubManagerPremierLeagueCalendar.test.ts",
    "src/test/clubManagerFixtureAdjustments.test.tsx",
    "src/lib/clubManagerWindowCalendar.test.ts",
    "src/test/clubManagerStarterFitness.test.ts",
    "src/test/clubManagerRecoveryWeek.test.tsx",
    "src/test/clubManagerTrainingExposure.test.ts",
    "src/test/clubManagerWindowPlan.test.tsx",
    "src/test/clubManagerEraLists.test.tsx",
    "src/test/clubManagerUclRegistrationUi.test.tsx",
    "src/test/clubManagerTrainingHistory.test.tsx",
    "src/test/clubManagerUclRegistration.test.ts",
    "src/test/clubManagerBenchOrder.test.tsx",
    "src/test/soccerCareerSavedLoan.test.ts",
    "src/test/clubManagerForeignPlaces.test.tsx",
    "src/test/clubManagerLoanDevelopment.test.ts",
    "src/test/clubManagerLoanPlanIntegration.test.ts",
    "src/test/clubManagerLoanPlanMounted.test.tsx",
    "src/test/clubManagerLoanRecovery.test.ts"
  ],
  "Award history and match books": [
    "src/test/clubManagerSummerScorers.test.tsx",
    "src/lib/clubManagerClubWorldCup.test.ts",
    "src/test/soccerCareerClubWorldCup.test.ts",
    "src/test/trophyCabinetCampaign.test.tsx",
    "src/test/soccerBallotField.test.tsx",
    "src/test/soccerCareerMatchPreparation.test.ts",
    "src/test/soccerBallonVote.test.tsx",
    "src/test/soccerBallonHistory.test.tsx",
    "src/test/soccerBallotTarget.test.tsx",
    "src/test/soccerBallonFutureDefenders.test.ts",
    "src/test/soccerBallonPoolReadAsAbsent.test.tsx",
    "src/test/soccerBallonPoolRetirement.test.tsx",
    "src/test/soccerBallonPoolNameClash.test.tsx",
    "src/test/soccerRivalBallonDor.test.ts",
    "src/test/clubManagerBallonDorPerformance.test.ts",
    "src/lib/soccerCareerPlayedLeagueBook.test.ts",
    "src/lib/soccerCareerPlayedLeagueBookView.test.ts",
    "src/lib/soccerCareerPlayedLeagueCalendar.test.ts",
    "src/lib/soccerCareerPlayedLeaguePreparation.test.ts",
    "src/lib/soccerCareerPlayedLeagueRoster.test.ts"
  ]
};
const files = Object.values(groups).flat();
assert.equal(new Set(files).size, files.length);
for (const file of files) assert.ok(existsSync(file), 'Missing suite ' + file);
const env = {
  ...process.env, TZ: 'UTC', SIM_NETWORK: 'offline',
  NODE_OPTIONS: '--require=' + JSON.stringify(resolve('scripts/lib/offlineTransport.cjs')),
};
const failures = [];
for (const [name, specs] of Object.entries(groups)) {
  console.log(name, specs.length, 'files');
  try {
    execFileSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', ...specs,
      '--minWorkers=1', '--maxWorkers=1'], { env, stdio: 'inherit' });
  } catch (error) {
    failures.push(name);
    console.error(name, 'failed', error.signal ?? error.status ?? error.message);
  }
}
assert.deepEqual(failures, [], 'All soccer groups must pass in the same run');
