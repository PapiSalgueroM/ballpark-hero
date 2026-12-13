import type { ClubWorldCupCampaign } from '@/lib/soccerClubWorldCup';
import { ClubWorldCupScheduleLine } from './ClubWorldCupScheduleLine';

export function ClubWorldCupOtherKnockoutGames({ matches }: { matches: ClubWorldCupCampaign['otherKnockoutMatches'] }) {
  if (!matches) return null;
  return (
    <details className="space-y-1 rounded-lg border border-border p-2 text-xs" data-cwc-other-knockouts>
      <summary className="cursor-pointer font-semibold">Other knockout games</summary>
      <ul className="grid gap-1 sm:grid-cols-2" aria-label="Other knockout games">
        {matches.map(match => (
          <li key={match.schedule?.matchNumber} data-cwc-knockout-slot={match.schedule?.matchNumber}
            className="min-w-0 break-words rounded-md bg-secondary/40 px-2 py-1.5">
            <span className="block text-muted-foreground">{match.stage}</span>
            <span className="block">{match.home} {match.homeGoals + (match.extraTime?.homeGoals ?? 0)}-{match.awayGoals + (match.extraTime?.awayGoals ?? 0)} {match.away}</span>
            <ClubWorldCupScheduleLine schedule={match.schedule} />
            {match.penalties ? <span className="block">{match.winner} won on penalties.</span>
              : match.extraTime && <span className="block">{match.winner} won after extra time.</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
