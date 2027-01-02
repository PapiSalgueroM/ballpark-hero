import { useMemo, useState } from 'react';
import { ballonVotesFor } from '@/lib/soccerBallonHistory';
import type { BallonDorResult, CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { BALLOT_HONOURS, calcBdorPoints, honourPoints } from '@/lib/soccerBallonVote';
import { BallotBreakdown } from './BallotBreakdown';
import { fourthPlaceReview } from '@/lib/soccerBallotSeason';
import { BallotField } from './BallotField';

function honours(trophies: string[]) {
  return Object.entries(BALLOT_HONOURS).filter(([name]) => trophies.includes(name))
    .map(([name, score]) => `${name} +${score}`).join(', ') || 'None';
}

function gapLabel(gap: number) {
  if (!gap) return 'Level on points';
  const unit = Math.abs(gap) === 1 ? 'point' : 'points';
  return `${Math.abs(gap)} ${unit} ${gap > 0 ? 'ahead' : 'behind'}`;
}

function difference(points: number) {
  return points > 0 ? `+${points}` : String(points);
}

/** Only mounted once the ceremony has announced its winner. Old ballots lack
 * these details and keep their original presentation. */
export function BallonVoteReview({ night, season, expanded }: {
  night: BallonDorResult;
  season?: SeasonRecord;
  expanded?: boolean;
}) {
  const [opponent, setOpponent] = useState(0);
  const { vote, nominees } = night;
  const rivals = nominees.filter(n => !n.isPlayer);
  const rival = rivals[opponent] ?? rivals[0];
  const player = nominees.find(n => n.isPlayer);
  if (!vote || !rival || !Array.isArray(vote.trophies) || ![vote.goals, vote.assists, vote.rolePoints].every(Number.isFinite)
    || typeof vote.eligible !== 'boolean' || typeof rival.rolePoints !== 'number' || !Number.isFinite(rival.rolePoints) || rival.assists === undefined) return null;

  const fourth = fourthPlaceReview(night);
  const total = player?.points ?? night.playerPoints;
  const yours = calcBdorPoints(vote.goals, vote.assists, vote.trophies, vote.rolePoints);
  const cutoff = nominees.at(-1)!.points;
  const comparison = player ? rivals[0].points : cutoff;
  const margin = Math.abs(total - comparison);
  const context = !vote.eligible ? 'Outside voting criteria'
    : margin === 0 ? 'Level on points'
    : player?.points === nominees[0].points ? `Won by ${margin}`
    : `${margin} behind ${player ? 'first' : 'the shortlist'}`;
  const ownForm = Math.max(vote.goals + vote.assists / 2, vote.rolePoints);
  const rivalForm = Math.max(rival.goals + rival.assists / 2, rival.rolePoints);
  const titles = honourPoints(vote.trophies) - honourPoints(rival.trophies);
  const bonus = player?.protection ? total - yours : 0;
  const rank = nominees.indexOf(rival) + 1;
  const tied = vote.eligible && total === rival.points;
  const ownStats = player?.performance ?? (season && {
    apps: season.apps, rating: season.rating,
    cleanSheets: season.cleanSheets > 0 ? season.cleanSheets : undefined,
  });
  const rows = [
    ['Goals', vote.goals, rival.goals],
    ['Assist points', vote.assists / 2, rival.assists / 2],
    ['Position score', vote.rolePoints, rival.rolePoints],
    ['Performance', ownForm, rivalForm],
    ['Honours', honourPoints(vote.trophies), honourPoints(rival.trophies)],
    ...(player?.protection ? [['Standard bonus', bonus, 0]] : []),
    ['Total', vote.eligible ? total : 'N/A', rival.points],
  ] as const;

  const comparisonTitle = (
      <>
        Compare scores {vote.eligible && <span className="text-primary">· {total} pts</span>}
        <span className="mt-1 block font-normal text-muted-foreground">{context}</span>
      </>
  );
  const body = (
      <div className="min-w-0 space-y-3 pb-3">
        {!vote.eligible && <p>{vote.noAppearances
          ? 'You needed a first-team appearance this season to enter the vote.'
          : 'This saved vote used an earlier rule. Players at clubs rated tier 3 or lower needed a major title and an exceptional individual season. The recorded result is unchanged.'}</p>}
        {fourth && <div className="space-y-1 break-words rounded-lg bg-muted/40 p-2">
          <h4 className="font-bold">Why you finished fourth</h4>
          <p>{[fourth.lead, fourth.totals, fourth.role].filter(Boolean).join(' ')}</p>
          <p>{fourth.podium}</p>
          <button type="button" className="min-h-11 rounded-lg border border-border px-3 font-semibold"
            onClick={() => setOpponent(rivals.indexOf(nominees[2]))}>Compare with third place</button>
        </div>}
        <BallotField key={night.year} night={night} season={season} against={rivals.indexOf(rival)} compare={setOpponent} />
        <label className="block font-semibold">
          Compare your season with
          <select className="mt-1 block min-h-11 w-full min-w-0 max-w-full truncate rounded-md border bg-background px-2 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            value={opponent} onChange={event => setOpponent(Number(event.target.value))}>
            {rivals.map((n, i) => <option value={i} key={n.name}>#{nominees.indexOf(n) + 1} {n.name} ({n.position}) · {n.points}</option>)}
          </select>
        </label>
        <div aria-live="polite" aria-atomic="true" className="space-y-1 break-words rounded-lg bg-muted/40 p-2">
          <p className="font-bold">#{rank} {rival.name} · {rival.club}</p>
          {vote.eligible && <>
            <p className={`text-sm font-bold ${tied ? 'text-foreground' : total > rival.points ? 'text-primary' : 'text-amber-600 dark:text-amber-400'}`}>{gapLabel(total - rival.points)}</p>
            <p className="tabular-nums">Performance {difference(ownForm - rivalForm)} · Honours {difference(titles)}
              {bonus !== 0 && <> · Standard bonus {difference(bonus)}</>}</p>
            {tied && <p>On equal scores, the rival already on the list keeps the higher place.</p>}
          </>}
        </div>
        <table aria-label="Voting points" className="w-full table-fixed text-right tabular-nums">
          <thead><tr>
            <th className="w-1/2 text-left">Points</th><th className="text-primary">You</th><th>#{rank}</th>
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
        {(ownStats || rival.performance) && <div className="space-y-1 break-words text-muted-foreground">
          {([{ name: 'You', stats: ownStats }, { name: rival.name, stats: rival.performance }]).map(({ name, stats }, i) =>
            stats && <p key={i}><strong>{name}</strong> · {stats.apps} apps · {stats.rating} rating
              {stats.cleanSheets !== undefined && <> · {stats.cleanSheets} clean sheets</>}</p>)}
        </div>}
        <div className="space-y-1 break-words">
          <h4 className="font-semibold">Honours counted</h4>
          <p><strong>You</strong> · {honours(vote.trophies)}</p>
          <p><strong>{rival.name}</strong> · {honours(rival.trophies)}</p>
        </div>
        <p>Each club goal earns 1 point and each assist earns 0.5. Midfielders, defenders and keepers can use a higher position score after 20 games. It weighs appearances, rating at your club level and assists or clean sheets, up to 58 points. Honours add to the better score.</p>
        {player?.protection === 'dominant' && <p>Standard voting put your standout season half a point above the leading rival.</p>}
        {player?.protection === 'podium' && <p>Standard voting guaranteed your scoring season a podium place, half a point above the third rival.</p>}
        <BallotBreakdown key={night.year + '-' + rank} night={night} against={rank} />
      </div>
  );

  if (expanded) return <div className="space-y-3 text-xs"><p className="font-bold">{comparisonTitle}</p>{body}</div>;
  return (
    <details className="rounded-lg border border-border bg-card/60 px-3 text-xs">
      <summary className="cursor-pointer py-3 font-bold">{comparisonTitle}</summary>
      {body}
    </details>
  );
}

function resultLabel(row: SeasonRecord, ballot?: BallonDorResult) {
  if (row.ballonDor) return 'Winner';
  if (row.ballonDorRank) return `#${row.ballonDorRank}`;
  return ballot?.vote?.eligible ? 'Outside top 30' : 'Ineligible';
}

export function BallonVoteHistory({ career }: { career: Pick<CareerState, 'seasons' | 'pendingBallonDor' | 'ballonArchive'> }) {
  const [year, setYear] = useState<number>();
  const [open, setOpen] = useState(false);
  const votes = useMemo(() => ballonVotesFor(career), [career]);
  const rows = career.seasons.filter(row => row.type === 'playing' && row.year !== career.pendingBallonDor?.year
    && (row.ballonDor || row.ballonDorRank || votes.has(row.year))).reverse();
  if (!rows.length) return null;
  const row = rows.find(r => r.year === year) ?? rows[0];
  const night = open ? votes.get(row.year) : null;
  const first = night?.nominees[0];
  return (
    <div className="mt-3 min-w-0 rounded-lg border border-amber-500/30 bg-card/60 px-3 text-xs">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded text-left font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        Ballon d’Or history
        <span className="text-muted-foreground" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="space-y-3">
        <label className="block font-semibold">
          Award season
          <select className="mt-1 block min-h-11 w-full min-w-0 max-w-full truncate rounded-md border bg-background px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            value={row.year} onChange={event => setYear(Number(event.target.value))}>
            {rows.map(r => <option key={r.year} value={r.year}>{r.year} · {resultLabel(r, votes.get(r.year))} · {r.club}</option>)}
          </select>
        </label>
        {night && first ? <>
          <div className="break-words rounded-md bg-amber-500/10 p-2" aria-live="polite">
            <p className="font-bold">{row.year} winner · {first.isPlayer ? 'You' : first.name}</p>
            <p>{first.club} · {first.points} pts</p>
            <p className="mt-1">Your finish · {resultLabel(row, night)} · {night.vote.competitive ? 'Competitive' : 'Standard'}</p>
          </div>
          <BallonVoteReview key={row.year} night={night} season={row} expanded />
        </> : <p className="pb-3">{row.year} · {resultLabel(row, night)}. This save has no detailed ballot for that season.</p>}
      </div>}
    </div>
  );
}
