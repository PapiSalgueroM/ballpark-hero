import { Fragment } from 'react';
import { EuropeanPointsCard } from '@/components/soccer/EuropeanPointsCard';
import { isLisbonRound } from '@/lib/uclTieRule';
import { playerClubPoints } from '@/lib/soccerEuropeanPoints';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { matchesFrenchEntry, savedClubCampaign } from '@/lib/soccerSeasonCompetitions';
import { leaguePathView, validLeaguePath } from '@/lib/soccerEuropeanQualifying';
import type { CareerState, UCLResult } from '@/lib/soccerCareerEngine';
import { isFirstStageResult, type FirstStageStage } from '@/lib/soccerCareerContinental';
import { clubCupEntry, entryReason } from '@/lib/soccerCareerCupEntry';
import { seasonLabel } from '@/lib/soccerWorldTruth';
import { CupScoringReport } from './CupScoringReport';

/* ─── Round 972: the first stage on the cup card ───
   The group stage (or the league phase) that now comes before the knockouts:
   where my club finished, the table of four, and the nights behind a fold so
   the card stays a small tile. Highlighting reads the stage's own row, not the
   current club, because the card can outlive a summer move. */
const stageOrdinal = (n: number): string => {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${suffix}`;
};

function FirstStageBlock({ stage }: { stage: FirstStageStage }) {
  const mine = stage.myRow.club;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{stage.label}</span>
        <span className="font-bold text-foreground">{stageOrdinal(stage.position)} of {stage.of}</span>
      </div>
      {stage.table ? (
        <div className="rounded-lg bg-muted/20 px-2 py-1">
          {stage.table.map((r, i) => (
            <div key={r.club} className={`flex items-center text-[11px] py-0.5 ${r.club === mine ? "font-bold text-foreground" : "text-muted-foreground"}`}>
              <span className="w-4 shrink-0">{i + 1}</span>
              <span className="flex-1 truncate">{r.club}</span>
              <span className="w-12 text-right shrink-0">{r.w}-{r.d}-{r.l}</span>
              <span className="w-8 text-right shrink-0">{r.gf - r.ga > 0 ? "+" : ""}{r.gf - r.ga}</span>
              <span className="w-8 text-right shrink-0">{r.pts}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span className="font-bold text-foreground">{stage.myRow.w}-{stage.myRow.d}-{stage.myRow.l}, {stage.myRow.pts} pts</span>
          {stage.cutoffs && <> · 8th had {stage.cutoffs.direct} pts, 24th had {stage.cutoffs.playoff}</>}
        </div>
      )}
      <details className="text-[11px]">
        <summary className="cursor-pointer text-muted-foreground">All {stage.games.length} games</summary>
        <div className="space-y-0.5 pt-1">
          {stage.games.map(g => (
            <div key={g.matchday} className="flex items-center justify-between bg-muted/10 rounded px-2 py-0.5">
              <span className="text-[10px] text-muted-foreground w-9 shrink-0">MD{g.matchday}</span>
              <span className="truncate flex-1">{g.home ? "vs" : "at"} {g.opponent}</span>
              <span className="font-black shrink-0 mx-2">{g.goalsFor}-{g.goalsAgainst}</span>
              <span className={`text-[10px] w-3 shrink-0 ${g.goalsFor > g.goalsAgainst ? "text-emerald-400" : g.goalsFor < g.goalsAgainst ? "text-red-400" : "text-muted-foreground"}`}>
                {g.goalsFor > g.goalsAgainst ? "W" : g.goalsFor < g.goalsAgainst ? "L" : "D"}
              </span>
            </div>
          ))}
        </div>
      </details>
      {stage.runnerUpOut && (
        <div className="text-[10px] text-center text-muted-foreground">Second, but not one of the two best runners-up, so out.</div>
      )}
      <div className="text-[10px] text-muted-foreground">{stage.footnote}</div>
    </div>
  );
}

/** What the card says when the run ended before the knockouts. */
const cupResultLabel = (result: string): string =>
  result === "Group Stage" ? "Out in the group stage" :
  result === "League Phase" ? "Out in the league phase" :
  result === "Play-off" ? "Out in the knockout play-off" : result;

function readable(run: UCLResult) {
  const count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;
  return typeof run.result === 'string' && (run.competition === undefined || typeof run.competition === 'string')
    && (run.simplified === undefined || typeof run.simplified === 'string')
    && (run.firstStage === undefined || (isFirstStageResult(run.firstStage) && run.firstStage.stages.every(stage =>
      !stage.cutoffs || (count(stage.cutoffs.direct) && count(stage.cutoffs.playoff)))))
    && Array.isArray(run.matches) && run.matches.every(m => m && typeof m.round === 'string' && typeof m.opponent === 'string'
      && count(m.goalsFor) && count(m.goalsAgainst)
      && [m.aggFor, m.aggAgainst, m.pensFor, m.pensAgainst].every(n => n === undefined || count(n)));
}

export function ClubCupReport({ career }: { career: CareerState }) {
  const latest = career.lastUCLResult;
  const lastSeason = career.seasons.at(-1);
  const row = career.seasons.find(s => s.year === latest?.seasonYear && s.club === latest?.club);
  const run = row?.clubCupRun ?? latest;
  if (!run) return null;
  const path = run.qualifying;
  if (path?.frenchThird !== undefined || path?.frenchDirect !== undefined || (path && run.seasonYear && run.seasonYear >= 2024)) {
    if (!row || !matchesFrenchEntry(career, row, path) || run.cup !== 'ucl'
      || leaguePathView(path, true).through !== run.qualified || (run.qualified && !savedClubCampaign(career, row))) return null;
  }
  const qualifying = validLeaguePath(path) && path.club === run.club && path.year === run.seasonYear
    ? <LeaguePathCard path={path} completed /> : null;
  if (run.qualified === false && qualifying) return qualifying;
  if (run.qualified === false && row && row === lastSeason && row.type === 'playing' && row.clubCountry) {
    const club = { name: row.club, tier: row.clubTier, country: row.clubCountry, league: row.leagueWorld?.league ?? '' };
    const entry = clubCupEntry({
      seasons: career.seasons.slice(0, -1), lastUCLResult: null, europeanAccess: career.europeanAccess,
      germanOpeningEntry: career.germanOpeningEntry, germanOpeningFrom: career.germanOpeningFrom,
      historicalBundesliga: career.historicalBundesliga, playerName: career.playerName,
      ...(career.frenchOpeningEntry === 1 && { historicalLigue1: career.historicalLigue1,
        frenchAcademyYear: career.frenchAcademyYear, frenchOpeningEntry: career.frenchOpeningEntry,
        frenchGroupPots: career.frenchGroupPots, frenchFourthEntry: career.frenchFourthEntry }),
      historicalSerieA: career.historicalSerieA, italianAcademyYear: career.italianAcademyYear,
    }, row.year, club);
    return <section aria-label="Continental cup result" className="space-y-1 rounded-xl border border-border bg-card p-4 text-xs">
      <h3 className="font-bold">{entry.competition ?? 'Continental cup'} · {seasonLabel(row.year)}</h3>
      <p>{row.club} did not enter.</p>
      {entry.status !== 'in' && <p className="leading-relaxed text-muted-foreground">
        {entry.status === 'draw' ? 'The club missed out in simulated qualification.' : entryReason(entry, row.clubTier)}
      </p>}
    </section>;
  }
  if (run.qualified !== true) return null;
  if (!readable(run) || (row && (run.club !== row.club || run.seasonYear !== row.year))) {
    return <p className="text-xs text-muted-foreground">The saved continental cup report is incomplete.</p>;
  }
  // The first stage carries the original team even on some undated saves.
  const club = (typeof run.club === 'string' && run.club.trim()) || run.firstStage?.stages[0]?.myRow.club || 'Your club';
  const points = career.europeanAccess ? playerClubPoints(run) : null;
  const date = Number.isSafeInteger(run.seasonYear) ? seasonLabel(run.seasonYear!) : 'Season unrecorded';
  return (
    <div role="region" aria-label="Continental cup result" className="bg-card border border-border rounded-xl p-4 space-y-2 [overflow-wrap:anywhere]">
      {qualifying}
      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">⭐ {run.competition ?? "Champions League"}</span>
      <p className="text-xs font-semibold">{club} · {date}</p>
      {row && row !== lastSeason && <p className="text-xs text-muted-foreground">Previous campaign{lastSeason?.injurySevere ? ' · Injury cut short your latest season.' : ''}</p>}
      <div className="text-xs text-center font-semibold">
        {run.result === "Winner" ? "🏆 WINNER!" : cupResultLabel(run.result)}
        {run.isTopScorer === true && " · 👟 Top Scorer"}
      </div>
      {points && <EuropeanPointsCard rows={[points]} club={club} />}
      {run.firstStage?.stages.map((stage, i) => <FirstStageBlock key={i} stage={stage} />)}
      {career.europeanKnockoutRules === 1 && run.cup === 'ucl' && run.seasonYear === 2019
        && run.matches.some(m => m.round === 'QF') && <p className="text-xs text-muted-foreground">
          From the quarters on, it’s one match in Lisbon. No home advantage and no return leg.
        </p>}
      {run.firstStage && run.matches.length > 0 && (
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground pt-1">Knockouts</div>
      )}
      <div className="space-y-1">
        {run.matches.map((m, i) => {
          const twoLegged = m.leg === 2 && m.aggFor !== undefined && m.aggAgainst !== undefined;
          const detail = m.returnCancelled ? 'through after the suspension on 28 Feb. No return leg.'
            : m.decidedBy === 'awayGoals' ? (m.afterExtraTime ? 'settled on away goals after extra time' : 'settled on away goals')
            : m.decidedBy === 'extraTime' ? 'settled in extra time'
              : m.decidedBy === 'penalties' && m.pensFor !== undefined && m.pensAgainst !== undefined
                ? m.pensFor + '-' + m.pensAgainst + ' on penalties' : '';
          const neutral = m.leg === 1 && m.decidedBy !== undefined && (m.round === 'Final'
            || (run.cup === 'ucl' && isLisbonRound(career.europeanKnockoutRules, run.seasonYear!, m.round)));
          return (
            <Fragment key={i}>
              <div className="flex items-center justify-between gap-1 text-xs bg-muted/20 rounded-lg px-2 py-1.5">
                <span className="text-[10px] text-muted-foreground w-14 shrink-0">
                  {m.round === "PO" ? "Play-off" : m.round}{twoLegged ? " L2" : m.leg === 1 && m.aggFor === undefined ? " L1" : ""}
                </span>
                <span className="min-w-0 flex-1 text-right">{m.home || neutral ? club : m.opponent}</span>
                <span className="font-black mx-1 shrink-0">{m.home || neutral ? m.goalsFor : m.goalsAgainst} - {m.home || neutral ? m.goalsAgainst : m.goalsFor}</span>
                <span className="min-w-0 flex-1">{m.home || neutral ? m.opponent : club}</span>
                <span className={m.decidedBy === undefined ? "w-3" : m.won ? "w-3 text-emerald-600 dark:text-emerald-400" : "w-3 text-red-500"}>
                  {m.decidedBy === undefined ? "" : m.won ? "W" : "L"}
                </span>
              </div>
              {(twoLegged || detail) && <p className="text-[11px] text-center text-muted-foreground">
                {club} · {twoLegged && <>{m.aggFor}-{m.aggAgainst} on aggregate{detail && ', '}</>}{detail}
              </p>}
            </Fragment>
          );
        })}
      </div>
      {Number.isSafeInteger(run.playerGoals) && run.playerGoals > 0 && (
        <div className="text-[11px] text-center text-muted-foreground">
          ⚽ {run.playerGoals} goal{run.playerGoals > 1 ? "s" : ""} in tournament
        </div>
      )}
      {Number.isSafeInteger(run.leadingRivalGoals) && (
        <div className="text-[11px] text-center text-muted-foreground">
          Simulated leading rival · {run.leadingRivalGoals} goal{run.leadingRivalGoals === 1 ? "" : "s"}
        </div>
      )}
      {row && <CupScoringReport career={career} row={row} />}
      {run.simplified && <div className="text-[10px] text-muted-foreground">{run.simplified}</div>}
    </div>
  );
}
