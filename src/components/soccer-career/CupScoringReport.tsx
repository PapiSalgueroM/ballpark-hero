import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { savedClubCampaign, savedClubCampaignAssists, savedClubCampaignScoring } from '@/lib/soccerSeasonCompetitions';

type History = Pick<CareerState, 'seasons' | 'lastUCLResult'>;

function totals(career: History, row: SeasonRecord) {
  const cup = savedClubCampaign(career, row);
  const scoring = cup && savedClubCampaignScoring(cup);
  if (!cup || !scoring) return null;
  const first = cup.firstStage?.stages.flatMap(stage => stage.games) ?? [];
  const games = [...first, ...cup.matches];
  const team = scoring.goals + scoring.maxAssists;
  return {
    id: cup.cup ?? (cup.competition && !['Champions League', 'European Cup'].includes(cup.competition) ? cup.competition : 'ucl'), year: row.year, club: row.club, goals: scoring.goals, team,
    share: team ? Math.round(100 * scoring.goals / team) + '%' : '—',
    assists: savedClubCampaignAssists(cup, row, scoring),
    matches: games.length, scoringGames: games.filter(game => game.playerGoals > 0).length,
    first: first.length, knockouts: cup.matches.length,
    knockoutGoals: cup.matches.reduce((sum, match) => sum + match.playerGoals, 0),
  };
}

export function CupScoringReport({ career, row }: { career: History; row?: SeasonRecord }) {
  const history = career.seasons ?? [];
  const latest = career.lastUCLResult;
  const season = row ?? history.find(s => s.year === latest?.seasonYear && s.club === latest?.club);
  const current = season && totals(career, season);
  if (!current) return null;
  const earlier = history.filter(s => s.type === 'playing' && s.year < current.year && s.clubCupRun)
    .sort((a, b) => b.year - a.year).map(s => totals(career, s))
    .filter((run): run is typeof current => run?.id === current.id);
  const runs = [current, ...earlier];
  const recorded = runs.filter(run => run.assists !== null);
  const goals = runs.reduce((n, run) => n + run.goals, 0);
  const assists = recorded.reduce((n, run) => n + (run.assists ?? 0), 0);
  return <section aria-label="Cup scoring breakdown" className="space-y-3 rounded-xl border border-border bg-background/60 p-3 text-xs">
    <h4 className="font-bold">Your share of club goals</h4>
    {runs.length > 1 && <div className="rounded-lg bg-muted/40 p-2 leading-relaxed">
      <p className="font-semibold">{runs.length} recorded campaigns through {current.year}/{String(current.year + 1).slice(-2)}</p>
      <p>{goals} {goals === 1 ? 'goal' : 'goals'} · {recorded.length === 0 ? 'Assists not recorded'
        : <>{assists} {assists === 1 ? 'assist' : 'assists'}{recorded.length < runs.length && ` in ${recorded.length} of ${runs.length} campaigns with assist data`}</>}</p>
    </div>}
    {runs.slice(0, 2).map(run => <div key={run.year} className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="min-w-0 break-words font-medium">{run.year}/{String(run.year + 1).slice(-2)} · {run.club}</span>
        <strong className="tabular-nums">{run.goals} of {run.team} · {run.share}</strong>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={run === current ? 'h-full bg-primary' : 'h-full bg-muted-foreground'} style={{ width: run.team ? run.share : '0%' }} />
      </div>
      <p className="text-muted-foreground">Scored in {run.scoringGames} of {run.matches} club {run.matches === 1 ? 'game' : 'games'}
        {' · '}{run.assists === null ? 'Assists not recorded' : `${run.assists} ${run.assists === 1 ? 'assist' : 'assists'}`}</p>
    </div>)}
    {current.first > 0 && current.knockouts > 0 && <p>Your goals · First stage {current.goals - current.knockoutGoals} · Knockouts {current.knockoutGoals}</p>}
    <p className="leading-relaxed text-muted-foreground">Only goals your club scored in this cup count here. Your position and rating affect your share. {current.id === 'ucl' && 'Strong scoring form can raise it after 20 league appearances.'}</p>
  </section>;
}
