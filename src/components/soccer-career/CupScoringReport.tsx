import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { savedClubCampaign, savedClubCampaignScoring } from '@/lib/soccerSeasonCompetitions';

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
  const prior = history.filter(s => s.year < current.year && s.clubCupRun)
    .sort((a, b) => b.year - a.year).map(s => totals(career, s)).find(s => s?.id === current.id);
  return <section aria-label="Cup scoring breakdown" className="space-y-3 rounded-xl border border-border bg-background/60 p-3 text-xs">
    <h4 className="font-bold">Your share of club goals</h4>
    {[current, prior].map(run => run && <div key={run.year} className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="min-w-0 break-words font-medium">{run.year}/{String(run.year + 1).slice(-2)} · {run.club}</span>
        <strong className="tabular-nums">{run.goals} of {run.team} · {run.share}</strong>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={run === current ? 'h-full bg-primary' : 'h-full bg-muted-foreground'} style={{ width: run.team ? run.share : '0%' }} />
      </div>
      <p className="text-muted-foreground">Scored in {run.scoringGames} of {run.matches} club {run.matches === 1 ? 'game' : 'games'}</p>
    </div>)}
    {current.first > 0 && current.knockouts > 0 && <p>Your goals · First stage {current.goals - current.knockoutGoals} · Knockouts {current.knockoutGoals}</p>}
    <p className="leading-relaxed text-muted-foreground">Only goals your club scored in this cup count here. Your position and rating affect your share. {current.id === 'ucl' && 'Strong scoring form can raise it after 20 league appearances.'}</p>
  </section>;
}
