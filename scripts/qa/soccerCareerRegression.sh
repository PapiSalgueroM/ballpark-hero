#!/usr/bin/env bash
# Run from the repository root with bash scripts/qa/soccerCareerRegression.sh.
# On small hosts, run this before starting browsers, builds or long season sweeps.
# Keep one worker and the normal test deadlines, even for full season UI tests.
set -euo pipefail
cd "$(dirname "$0")/../.."
export TZ=UTC SIM_NETWORK=offline
shopt -s failglob
tests=(
  src/test/soccerCareer{ContinentalLeagues,LiveMatch,HistoricalPremier,HistoricalLaLiga,HistoricalBundesliga,HistoricalLigue1,HistoricalSupercup,PlayedChampionship,ChampionshipPromotionPanel,SaveRetry,LeagueMeetings,SpanishQualifier}.test.tsx
  src/test/soccerCareer{PlayedLeague,ChampionsLeagueForm,LeagueWorld,DomesticFinal,DomesticFinalSettlement,ChampionshipPromotion}.test.ts
  src/lib/soccerCareerPlayedLeague*.test.ts
  src/test/soccerCareer{ItalianAcademy,SpanishAcademy,HistoricalSerieA,EraTitles}.test.ts
  src/test/soccerCareer{CreationRoll,SegundaCreation,GermanAcademy}.test.tsx
  src/test/soccerAcademyFirstTeam.test.ts
  src/lib/soccerCareerAcademy*.test.ts
  src/test/soccerCareer{Copies,SlotPreview,SaveRecovery}.test.tsx
  src/test/soccerCareerCoppa2008.test.ts
  src/test/soccerCareerCoppaLive.test.ts
  src/test/soccerCareerCoppa.test.tsx
  src/test/soccerCareerCopa*.test.ts
  src/test/soccerCareerCup*.test.*
  src/test/soccerSeason{CalendarUi,Competitions}.test.tsx
  src/lib/soccerSeasonCalendar.test.ts
  src/lib/clubManager{CustomContracts,CustomPromotion,WorldRoster,WorldCache}.test.ts
  src/lib/clubManagerSquadCapacity.test.ts
  src/test/clubManagerDealMoment.test.tsx
  src/test/clubManagerSellOns.test.tsx
  src/test/clubManagerJobHunt.test.ts
  src/test/clubLineupUndo.test.tsx
  src/test/clubManagerEmergencyKeeper.test.tsx
  src/test/clubManagerFaCupClock.test.tsx
  src/test/clubManagerFaCupTeamSheet.test.ts
  src/test/clubManagerMinutes.test.ts
  src/test/clubManagerMinutesScreen.test.tsx
  src/test/clubManagerMentoring.test.tsx
  src/test/clubManagerBenchOrder.test.tsx
  src/test/clubManagerHalftimePlan.test.ts
  src/lib/clubManagerWorldCompsReload.test.ts
  src/test/clubManagerLivePenaltyCalls.test.tsx
  src/test/clubManagerPenaltyRoom.test.ts
  src/test/clubManagerDismissalPlan.test.ts
  src/test/clubManagerCornerDelivery.test.ts
  src/test/clubManagerCornerTraining.test.tsx
  src/test/clubManagerCornerCover.test.tsx
  src/test/clubManagerFlank.test.ts
  src/test/clubManagerKickoffFlank.test.tsx
  src/test/clubManagerKickoffBuildupUi.test.tsx
  src/test/clubManagerKickOrders.test.ts
  src/test/clubManager{PhaseShapes,UclRegistration}.test.ts
  src/test/clubManager{PhaseShapes,UclRegistration}Ui.test.tsx
  src/test/{TacticsScreen.freePositions,MatchPlansCard.customPositions,managerMatchPlans}.test.tsx
  src/test/cmCustomTactics{Pitch,PitchMissingPlayer}.test.ts
  src/test/cmCustomTacticsUi.test.tsx
  src/lib/soccerClubWorldCup*.test*
  src/test/soccerCareerCoupe.test.tsx
  src/test/soccerCareerFrenchAcademy.test.ts
  src/test/soccerCareerFrenchEntry.test.ts
  src/test/soccerCareerGermanPlayoff.test.tsx
  src/test/soccerCareerFrenchSurvival.test.ts
  src/test/soccerCareerFrenchDiscipline.test.tsx
  src/test/budget*.test.*
  src/test/clubManagerFoundingMarket*.test.*
  src/test/clubManagerFoundingEnglish.test.ts
  src/test/clubManagerRunIn.test.tsx
  src/test/clubManagerFreeAgentInterest.test.tsx
  src/test/clubManagerReportsDecember25.test.tsx
  src/test/clubManagerIntervalChanges.test.tsx
  src/test/clubManagerPendingSub.test.tsx
  src/test/clubManagerForcedExit.test.ts
  src/test/clubManagerRoleMood.test.ts
  src/test/managerHalftimeLineupsSubsRule.test.ts
  src/test/soccerReportsDecember25.test.ts
)
if [[ ${1:-} == --list ]]; then
  printf '%s\n' "${tests[@]}"
  exit 0
fi

NODE_OPTIONS="--require=$PWD/scripts/lib/offlineTransport.cjs" \
  node node_modules/vitest/vitest.mjs run --no-cache --minWorkers=1 --maxWorkers=1 "${tests[@]}"
