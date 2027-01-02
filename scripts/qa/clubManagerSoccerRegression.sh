#!/usr/bin/env bash
# Run from the repository root with bash scripts/qa/clubManagerSoccerRegression.sh.
# Keep CPU-heavy career simulations out of the timed UI and hook tests.
set -euo pipefail
cd "$(dirname "$0")/../.."
export TZ=UTC SIM_NETWORK=offline
shopt -s failglob
tests=(
  src/test/compactPanelReveal.test.tsx
  src/test/clubManager{ForeignPlaces,WindowPlan}.test.tsx
  src/lib/clubManagerAsianSquads.test.ts
  src/lib/clubManager{LeagueBoards,BoardVerdict,MatchPress,StartPromises,Difficulty}.test.ts
  src/test/clubManager{TrainingHistory,RecoveryWeek,ReturnPressUi}.test.tsx
  src/test/clubManager{ReturnPress,TrainingExposure}.test.ts
  src/test/clubManagerVillaRatings.test.tsx
  src/test/clubManagerPlayerForm.test.tsx
  src/test/clubManager{TreatmentPanel,ReturnToPlayUi}.test.tsx
  src/test/clubManager{CalendarInjuries,MajorInjury,HubLines}.test.ts
  src/test/cmPlayerCard.test.tsx
  src/test/cmPlayerCardLeagueOvr.test.tsx
  src/test/clubManager{LeagueRatingHistory,Position*,ReportsDecember25,PromotionReport,PlayoffCard,LoanMarket,FreeAgentInterest,SquadSearch,Potential,ShirtEditor,FindPlayer,Troyes2005,Cadiz2005,Nancy2005,Alaves2005,Treviso2005,Kaiserslautern2005,WestHam2005,Getafe2005,Racing2005,Ascoli2005,Empoli2005,Leverkusen2005,Messina2005,Siena2005,Italy2005,Bundesliga2005,France2005,BackLines2010,Brescia2010,Cesena2010,Blackpool2010,Sunderland2010,Spain2010,Udinese2010,Transfers2010,Bologna2010,Bari2010,Bundesliga2010,Mainz2010,Sochaux2010,Toulouse2010,Brest2010,BackLines2015,France2015,England2015,Darmstadt2015,LasPalmas2015,ReleasedPositions,FaCupClock,LivePenaltyCalls,LinkedCups}.test.*
  src/test/cm{ReportBoardWord,LeagueLeadersCard,DecidingLegCard}.test.tsx
  src/test/soccerReportsDecember25.test.ts
  src/lib/clubManagerVerifiedPositions.test.ts
  src/test/clubManagerGerman*.test.*
  src/test/clubManagerHandoverDesk.test.ts
  src/test/clubManagerEra*.test.*
  src/lib/clubManager{Sandbox,WorldRatings,SeasonRatings,WorldMoves,WorldMovesNamesakes,WorldRoster,WorldView}.test.ts
  src/test/clubManagerSandboxRatings.test.ts
  src/test/clubManagerWorldEditor*.test.tsx
  src/test/clubManagerVeteran.test.tsx
  src/test/clubManagerLoanDevelopment.test.ts
  src/test/clubManagerLoanExtension.test.tsx
  src/test/academyFilters.test.tsx
  src/test/clubManagerYouthObjective.test.ts
  src/test/clubManagerAcademyVisits.test.ts
  src/test/clubManager{AcademyPath,YouthTeam}.test.tsx
  src/test/clubManager{AcademyValueLifecycle,AcademyEconomics}.test.ts
  src/test/clubManagerSummerOffer.test.tsx
  src/test/clubManagerSummerContact.test.tsx
  src/test/clubManagerPermit.test.tsx
  src/test/clubManagerDealMoment.test.tsx
  src/test/clubManagerSummerForecast.test.ts
  src/test/clubManagerContractCalendar.test.tsx
  src/test/clubManagerRecruitment.test.ts
  src/test/clubManagerFreshXI.test.tsx
  src/test/clubManager{Founding*,Custom*,Slots,DifficultyPick,NoSack,KeeperCover,KeeperFence,RecruitmentBoard,ContractWatch,TransferBank,TransferInstalments,Checkpoint,StartWait,PhaseShapes*,UclRegistration*}.test.*
  src/hooks/useClubManager.test.ts
  src/test/clubManagerMarketDemand.test.tsx
  src/lib/clubManagerOpeningContracts.test.ts
  src/test/{contractPreview,clubManagerDeskCues,cmTablesTruth,cmFreeAgentDiscovery,ClubManagerSeasonSummary.expiring}.test.tsx
)
if [[ ${1:-} == --list ]]; then
  printf '%s\n' "${tests[@]}"
  exit 0
fi

NODE_OPTIONS="--require=$PWD/scripts/lib/offlineTransport.cjs" \
  node node_modules/vitest/vitest.mjs run --no-cache --minWorkers=1 --maxWorkers=2 "${tests[@]}"
node scripts/qa/frenchSeasons.mjs
node scripts/qa/clubManagerEraCoverage.mjs --all-clubs --lineups
node scripts/qa/clubManagerCareerContinuity.mjs --cadiz-2005
node scripts/qa/clubManagerCareerContinuity.mjs --nancy-2005
node scripts/qa/clubManagerCareerContinuity.mjs --alaves-2005
node scripts/qa/clubManagerCareerContinuity.mjs --survival-decisions
