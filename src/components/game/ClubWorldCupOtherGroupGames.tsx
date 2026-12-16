import type { ClubWorldCupCampaign } from '@/lib/soccerClubWorldCup';
import { ClubWorldCupScheduleLine } from './ClubWorldCupScheduleLine';

export function ClubWorldCupOtherGroupGames({ matches }: { matches: ClubWorldCupCampaign['otherGroupMatches'] }) {
  if (!matches) return null;
  return (
    <div className="space-y-1 text-xs">
      <p className="font-semibold">Other group games</p>
      <ul className="grid gap-1 sm:grid-cols-2" aria-label="Other group games">
        {matches.map(match => (
          <li key={match.home + match.away} className="min-w-0 break-words rounded-md bg-secondary/40 px-2 py-1.5">
            <span className="block">{match.home} {match.homeGoals}-{match.awayGoals} {match.away}</span>
            <ClubWorldCupScheduleLine schedule={match.schedule} />
          </li>
        ))}
      </ul>
    </div>
  );
}
