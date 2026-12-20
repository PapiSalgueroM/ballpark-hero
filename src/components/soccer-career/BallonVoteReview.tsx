import { useState } from 'react';
import type { BallonDorResult } from '@/lib/soccerCareerEngine';
import { BALLOT_HONOURS, calcBdorPoints, honourPoints } from '@/lib/soccerBallonVote';

function honours(trophies: string[]) {
  return Object.entries(BALLOT_HONOURS).filter(([name]) => trophies.includes(name))
    .map(([name, score]) => `${name} +${score}`).join(', ') || 'None';
}

/** Only mounted once the ceremony has announced its winner. Old ballots lack
 * these details and keep their original presentation. */
export function BallonVoteReview({ night }: { night: BallonDorResult }) {
  const [opponent, setOpponent] = useState(0);
  const { vote, nominees } = night;
  const rivals = nominees.filter(n => !n.isPlayer);
  const rival = rivals[opponent] ?? rivals[0];
  const player = nominees.find(n => n.isPlayer);
  if (!vote || !rival || !Array.isArray(vote.trophies) || ![vote.goals, vote.assists, vote.rolePoints].every(Number.isFinite)
    || typeof vote.eligible !== 'boolean' || typeof rival.rolePoints !== 'number' || !Number.isFinite(rival.rolePoints) || rival.assists === undefined) return null;

  const total = player?.points ?? night.playerPoints;
  const yours = calcBdorPoints(vote.goals, vote.assists, vote.trophies, vote.rolePoints);
  const cutoff = nominees.at(-1)!.points;
  const comparison = player ? rivals[0].points : cutoff;
  const margin = Math.abs(total - comparison);
  const context = !vote.eligible ? 'Outside voting criteria'
    : margin === 0 ? 'Level on points'
    : player?.points === nominees[0].points ? `Won by ${margin}`
    : `${margin} behind ${player ? 'first' : 'the shortlist'}`;
  const rows = [
    ['Goals', vote.goals, rival.goals],
    ['Assist points', vote.assists / 2, rival.assists / 2],
    ['Position score', vote.rolePoints, rival.rolePoints],
    ['Performance', Math.max(vote.goals + vote.assists / 2, vote.rolePoints), Math.max(rival.goals + rival.assists / 2, rival.rolePoints)],
    ['Honours', honourPoints(vote.trophies), honourPoints(rival.trophies)],
    ...(player?.protection ? [['Standard bonus', total - yours, 0]] : []),
    ['Total', vote.eligible ? total : 'N/A', rival.points],
  ] as const;

  return (
    <details className="rounded-lg border border-border bg-card/60 px-3 text-xs">
      <summary className="cursor-pointer py-3 font-bold">
        Compare scores {vote.eligible && <span className="text-primary">· {total} pts</span>}
        <span className="mt-1 block font-normal text-muted-foreground">{context}</span>
      </summary>
      <div className="space-y-3 pb-3">
        {!vote.eligible && <p>{vote.noAppearances
          ? 'You needed a first-team appearance this season to enter the vote.'
          : 'This saved vote used an earlier rule. Players at clubs rated tier 3 or lower needed a major title and an exceptional individual season. The recorded result is unchanged.'}</p>}
        <label className="block font-semibold">
          Compare your season with
          <select className="mt-1 block min-h-11 w-full min-w-0 max-w-full truncate rounded-md border bg-background px-2 text-foreground"
            value={opponent} onChange={event => setOpponent(Number(event.target.value))}>
            {rivals.map((n, i) => <option value={i} key={n.name}>#{nominees.indexOf(n) + 1} {n.name} ({n.position})</option>)}
          </select>
        </label>
        <table className="w-full table-fixed text-right tabular-nums">
          <thead><tr>
            <th className="w-1/2 text-left">Points</th><th className="text-primary">You</th><th>#{nominees.indexOf(rival) + 1}</th>
          </tr></thead>
          <tbody>
            {rows.map(([label, home, away]) => (
              <tr key={label} className={label === 'Performance' || label === 'Total' ? 'border-t font-bold' : 'text-muted-foreground'}>
                <th className="py-1 text-left" scope="row">{label}</th>
                <td>{home}</td><td>{away}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-1 break-words">
          <p><strong>You</strong> · {honours(vote.trophies)}</p>
          <p><strong>{rival.name}</strong> · {honours(rival.trophies)}</p>
        </div>
        <p>Each club goal earns 1 point and each assist earns 0.5. Midfielders, defenders and keepers can use a higher position score after 20 games. It weighs appearances, rating at your club level and assists or clean sheets, up to 58 points. Honours add to the better score.</p>
        {player?.protection === 'dominant' && <p>Standard voting put your standout season half a point above the leading rival.</p>}
        {player?.protection === 'podium' && <p>Standard voting guaranteed your scoring season a podium place, half a point above the third rival.</p>}
        {vote.eligible && margin === 0 && <p>On equal scores, the rival already on the list keeps the higher place.</p>}
      </div>
    </details>
  );
}
