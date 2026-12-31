import { coppaRules } from '@/lib/soccerCareerCoppaRules';
import { coppaFormat, coppaRounds } from '@/lib/soccerCareerCoppa';
import type { PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';

export function CoppaBoard({ view }: { view: Pick<PlayedLeagueView, 'coppa' | 'league' | 'club' | 'year' | 'coppaMatch' | 'coppaWaiting'> }) {
  const rounds = view.coppa;
  if (!rounds) return null;
  const mine = rounds.flat().filter(tie => tie.teams.includes(view.club));
  const next = mine.flatMap(tie => tie.games).find(game => !game.score);
  const opponent = next && (next.home === view.club ? next.away : next.home);
  return (
    <details className="rounded-xl border border-border bg-card px-3" data-coppa-board="">
      <summary className="min-h-12 cursor-pointer py-3 text-sm font-bold">
        {view.league === 'Ligue 1' ? 'Coupe de France' : 'Coppa Italia'}
        <span className="block pt-1 text-xs font-medium text-muted-foreground">
          {view.coppaWaiting ? view.coppaWaiting + ' · Waiting for the other result'
            : next ? next.date + ' · vs ' + opponent : !mine.length ? 'Out before the round of 16' : mine[mine.length - 1].result}
        </span>
      </summary>
      <p className="pb-2 text-xs text-muted-foreground">
        Real round of 16 draw. {view.coppaMatch || view.coppaWaiting ? 'Your results decide who goes through. ' : ''}
        {coppaFormat(view.year, view.league)}
      </p>
      {rounds.map((ties, i) => ties.length > 0 && <section key={i} aria-label={coppaRounds[i]} className="pb-3">
        <h3 className="mb-1 text-sm font-bold">{coppaRounds[i]}</h3>
        <ul className="space-y-2">
          {ties.map(tie => <li key={tie.teams[0]} className={'rounded-lg p-2 text-xs ' +
            (tie.teams.includes(view.club) ? 'border border-primary/50 bg-primary/10' : 'bg-muted/50')}>
            {tie.games.map(game => <div key={game.home} className="py-1">
              <p className="text-muted-foreground">{game.date}{game.venue && ' · ' + game.venue}{i === 3 && tie.games.length === 1 ? ' · ' + coppaRules(view.year, undefined, view.league).finalCity : ''}</p>
              <p className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
                <span className="text-right">{game.home}</span>
                <strong className="tabular-nums">{game.score ?? 'vs'}</strong>
                <span>{game.away}</span>
              </p>
            </div>)}
            {tie.result && <p className="pt-1 text-center font-semibold">{tie.result}</p>}
          </li>)}
        </ul>
      </section>)}
    </details>
  );
}
