import type { SerieBGame } from '@/lib/clubManagerItalianPlayoffs';
import type { LegaReport } from '@/lib/clubManagerLegaPro';
import type { Lega2016Edge, Lega2016Promotion, Lega2016Tie } from '@/lib/clubManagerLegaPro2016';
import { GroupDecider, GroupScores, GroupTable, QualifyingTable } from './PrimaDivisioneReview';

type ScoreTie = { games: readonly SerieBGame[]; winner: string; awayGoals?: true };
type Cup = NonNullable<LegaReport['cup']>;
type Group = LegaReport['groups'][number];

function total(game: SerieBGame, side: 0 | 1) {
  return game.goals[side] + (game.extra?.[side] ?? 0);
}

// Each line keeps the venue order. Aggregate and shootout scores always
// show the winner first, even when they played the return leg away.
function TieResult({ tie, outcome, reason }: { tie: ScoreTie; outcome: string; reason?: string }) {
  const { games, winner } = tie;
  const [first, back] = games;
  const last = back ?? first;
  const score = (home: number, away: number) => last.home === winner ? home + '-' + away : away + '-' + home;
  const aggregate = back && score(total(first, 1) + total(back, 0), total(first, 0) + total(back, 1));
  return <li className="space-y-1 rounded-lg border border-border bg-surface-2 p-2">
    {games.map(g => <div key={g.home} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 py-1">
      <span className="min-w-0">{g.home}</span>
      <strong className="tabular-nums">{total(g, 0)}-{total(g, 1)}</strong>
      <span className="min-w-0 text-right">{g.away}</span>
    </div>)}
    {last.extra && <p className="text-center text-[11px] text-muted-foreground">
      {back && 'Second leg · '}{last.goals.join('-')} after 90 minutes
    </p>}
    <p className="border-t border-border pt-1 font-semibold">
      <span className="text-primary">{winner}</span> {outcome}
      {aggregate && ' · ' + aggregate + ' on aggregate'}
      {last.penalties ? ' · ' + score(...last.penalties) + ' on penalties'
        : tie.awayGoals ? ' · Away goals' + (last.extra ? ' after extra time' : '')
        : last.extra && ' · After extra time'}
    </p>
    {reason && <p className="text-muted-foreground">{reason}</p>}
  </li>;
}

function CupReview({ cup }: { cup: Cup }) {
  return <details aria-label="Lega Pro Cup" className="space-y-2 rounded-xl bg-muted/40 px-3">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Coppa Italia Lega Pro · {cup.winner} win it</summary>
    <p>All 60 clubs play in this simulated cup. It’s separate from the main Coppa Italia. Home team first.</p>
    <details aria-label="Cup groups" className="border-y border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Group stage · 11 groups of three</summary>
      <p>Each team plays twice. Only the group winner goes through. Level on points? Check goal difference, then goals scored, then draw lots.</p>
      {cup.groups.map((group, i) => {
        const name = 'Cup group ' + 'ABCDEFGHILM'[i];
        const [first, second] = group.table;
        const club = first.club;
        return <details key={club} className="border-t border-border pb-1">
          <summary className="min-h-11 cursor-pointer py-3">{name} · <strong>{club}</strong></summary>
          <GroupTable group={group} label={name} promoted={[club]} lines={[1]} />
          {first.pts === second.pts && <p className="my-2">{club} won the group
            {first.gf - first.ga !== second.gf - second.ga ? ' on goal difference.'
              : first.gf !== second.gf ? ' on goals scored.' : ' by drawing lots.'}</p>}
          <ol className="my-2 space-y-1">
            {Object.entries(group.results).map(([pair, score]) => {
              const [home, away] = pair.split('|');
              return <li key={pair} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <span>{home}</span><strong className="tabular-nums">{score.join('-')}</strong>
                <span className="text-right">{away}</span>
              </li>;
            })}
          </ol>
        </details>;
      })}
    </details>
    <details aria-label="Cup entries">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Who skipped a round?</summary>
      <p>27 clubs go straight to the knockouts. They join the 11 group winners. Twelve clubs play for the last six places in the round of 32.</p>
      <p className="mt-2"><strong>Skipped the groups</strong> · {cup.direct.join(', ')}</p>
      <p className="mt-2"><strong>Skipped the preliminary round</strong> · {cup.byes.join(', ')}</p>
    </details>
    <p className="text-muted-foreground">The semifinals and final have two legs. Away goals break a tie on aggregate, even after extra time.</p>
    <div className="divide-y divide-border pb-2">
      {cup.rounds.map(({ label, ties }, i) => {
        const final = i === cup.rounds.length - 1;
        return <details key={label} open={final} aria-label={label}>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{label}</summary>
          <ol className="space-y-2 pb-2">
            {ties.map(tie => <TieResult key={tie.winner} tie={tie} outcome={final ? 'win the cup' : 'advance'} />)}
          </ol>
        </details>;
      })}
    </div>
  </details>;
}

function edgeReason({ clubs: [a, b], reason, values }: Lega2016Edge) {
  if (!values) return a + ' won the draw against ' + b + '.';
  if (reason === 'rank') return a + ' finished higher in the league than ' + b + ' (#' + values.join(' vs #') + ').';
  if (reason === 'younger mean age') {
    const [younger, older] = values.map(n => n.toFixed(1));
    return a + ' had the younger starting XI' + (younger === older
      ? ' before rounding.' : ' (estimated ages ' + younger + ' vs ' + older + ').');
  }
  return a + ' had more league ' + (reason === 'goals scored' ? 'goals' : reason) + ' than ' + b + ' (' + values.join(' to ') + ').';
}

function skipped(club: string, groups: Group[]) {
  const group = groups.find(g => g.table.some(row => row.club === club))!;
  const rank = group.table.findIndex(row => row.club === club) + 1;
  if (rank === 1) return club + ' won their group and went straight up.';
  if (rank === 2) return club + ' already had a bye for finishing second.';
  return club + ' finished in the bottom five, outside the playoff race.';
}

function CupSpot({ cup, groups, ages, promotion }: {
  cup: Cup; groups: Group[]; ages: LegaReport['ages']; promotion: Lega2016Promotion;
}) {
  const { cupSource, cupBerth, cupEdge } = promotion;
  return <section aria-label="Cup playoff spot" className="space-y-1 rounded-xl border border-border p-3">
    <h6 className="font-bold">Who took the cup spot?</h6>
    {cupSource !== 'winner' && <p>{skipped(cup.winner, groups)}</p>}
    {cupSource === 'best third' && <p>{skipped(cup.runnerUp, groups)}</p>}
    <p><strong className="text-primary">{cupBerth}</strong> skip the first round
      {cupSource === 'winner' ? ' as cup winners.' : cupSource === 'runnerUp' ? ' as cup runners-up.' : ' as the best third-place team.'}</p>
    <p className="text-muted-foreground">Cup finalists need to finish 3rd to 15th. If the winners miss out, the spot passes to the runners-up. If neither qualifies, the best third-place team gets in.</p>
    {cupSource === 'best third' && <>
      {cupEdge && <p>{edgeReason(cupEdge)}</p>}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Compare third-place teams</summary>
        <p>Points first, then wins, goals scored and the younger average age. This save estimates ages from the starting XIs.</p>
        <table className="mt-2 w-full text-right tabular-nums" aria-label="Third-place teams">
          <thead><tr><th scope="col" className="text-left">Club</th><th scope="col">Pts</th>
            <th scope="col">W</th><th scope="col">GF</th><th scope="col">Age</th></tr></thead>
          <tbody>{groups.map(({ table }) => {
            const row = table[2];
            return <tr key={row.club} className={row.club === cupBerth ? 'font-bold text-primary' : ''}>
              <th scope="row" className="py-1 text-left">{row.club}</th>
              <td className="pl-1">{row.pts}</td><td className="pl-1">{row.w}</td><td className="pl-1">{row.gf}</td>
              <td className="pl-1">{ages?.[row.club]?.toFixed(1) ?? '?'}</td>
            </tr>;
          })}</tbody>
        </table>
      </details>
    </>}
  </section>;
}

function Survival({ group, name }: { group: Group; name: string }) {
  const { survival, table } = group;
  if (!('direct' in survival)) return null;
  return <section aria-label={name + ' survival'} className="space-y-2 pb-3">
    <h6 className="font-bold">Who stayed up?</h6>
    <p>{table[19].club} finished last and go down. A gap of more than eight points sends the lower club down without a playoff.</p>
    {survival.ties.length > 0 && <p>The higher finisher hosts the second leg. Match points come first, then aggregate score, then league position.</p>}
    {survival.gaps.map((gap, i) => {
      const high = table[15 + i].club, low = table[18 - i].club;
      const tie = survival.ties.find(t => t.games[0].home === low);
      return <div key={high} className="space-y-1">
        <p className="font-semibold">{16 + i}th vs {19 - i}th · {gap === 0 ? 'Level on points' : gap + (gap === 1 ? ' point apart' : ' points apart')}</p>
        {tie ? <ol><TieResult tie={tie} outcome="stay up" reason={tie.decision === 'seed' ? 'Level on points and aggregate. The higher league finish wins.' : undefined} /></ol>
          : <p>{high} stay up. {low} go down without a playoff.</p>}
      </div>;
    })}
    <p><strong>Relegated</strong> · {survival.out.join(', ')}</p>
  </section>;
}

function GroupReview({ group, index, promotion, promoted }: {
  group: Group; index: number; promotion: Lega2016Promotion; promoted: string[];
}) {
  const { table } = group;
  const name = 'Group ' + 'ABC'[index];
  const byes = table.filter(row => promotion.byes.includes(row.club));
  const field = promotion.firstFields[index];
  const last = table.findIndex(row => row.club === field[field.length - 1]) + 1;
  return <details className="space-y-2 rounded-xl bg-muted/40 px-3">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">{name} · {table[0].club} go up</summary>
    <p><strong>Straight to round two</strong> · {byes.map(row => row.club).join(', ')}</p>
    <p><strong>First round</strong> · {field.join(', ')}</p>
    {last === 11 && <p>{promotion.cupBerth} took the cup spot, so {table[10].club} got in from 11th.</p>}
    <GroupTable group={group} label={name + ' final table'} promoted={promoted} lines={[1, 2, last, 15, 19]} />
    <GroupDecider group={group} place={1} rules2016 />
    <GroupDecider group={group} place={2} title="Second place" rules2016 />
    <GroupDecider group={group} place={3} title="Third place" rules2016 />
    <GroupDecider group={group} place={last} title="Last first-round spot" rules2016 />
    <GroupDecider group={group} place={15} rules2016 />
    <GroupDecider group={group} place={19} title="19th place" rules2016 />
    <GroupScores group={group} label={name} />
    <Survival group={group} name={name} />
  </details>;
}

const stages = [
  ['First round', 'First round', 'One game in each matchup. The higher finisher hosts and advances on a draw.'],
  ['Second round', 'Second round', 'Two legs. Points from the two games come first, then aggregate score. Still tied? The team hosting the return goes through. League position decides who hosts, then points, wins, goals scored and the younger average age.'],
  ['Quarterfinal', 'Quarterfinals', 'One draw sets the rest of the bracket. The quarterfinals have two legs. A tie on aggregate goes to extra time, then penalties.'],
  ['Semifinal', 'Semifinals', 'One game at a neutral ground. Extra time and penalties if needed.'],
  ['Final', 'Final', 'One game at a neutral ground. Extra time and penalties if needed.'],
] as const;

function playoffReason(tie: Lega2016Tie) {
  if (tie.decision !== 'seed') return;
  if (tie.edge) return edgeReason(tie.edge);
  return 'The higher league finish broke the tie.';
}

function Playoffs({ promotion }: { promotion: Lega2016Promotion }) {
  return <section aria-label="Promotion playoffs" className="space-y-2 border-t border-border pt-3">
    <h6 className="text-sm font-bold">Promotion playoffs · {promotion.winner} go up</h6>
    <p><strong>First-round byes</strong> · {promotion.byes.join(', ')}</p>
    <p className="text-muted-foreground">Home team first until the semifinals. Away goals never break a playoff tie.</p>
    {stages.map(([stage, heading, rules]) => <details key={stage} aria-label={heading} open={stage === 'Final'}
      className="rounded-xl bg-muted/40 px-3">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{heading}</summary>
      <p className="mb-2">{rules}</p>
      <ol className="space-y-2 pb-2">
        {promotion.ties.filter(tie => tie.stage === stage).map(tie =>
          <TieResult key={tie.winner} tie={tie} outcome={stage === 'Final' ? 'go up' : 'advance'} reason={playoffReason(tie)} />)}
      </ol>
    </details>)}
  </section>;
}

export function LegaPro2016Review({ report }: { report: LegaReport }) {
  const { groups, promotion, promoted, cup, ages, entries, intake } = report;
  if (!cup || !('cupSource' in promotion)) return null;
  return <section aria-label="Lega Pro" className="min-w-0 space-y-3 border-t border-border pt-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
    <h5 className="text-sm font-semibold">Lega Pro · 2016/17</h5>
    <p>Three groups of 20 play 38 games each. The winners go straight up. Another 28 clubs play for one more spot in Serie B.</p>
    <p>The runners-up and the cup qualifier skip round one. Third to tenth usually get in. If the cup spot goes to one of them, 11th joins in too.</p>
    {groups.map((group, i) => <GroupReview key={i} group={group} index={i} promotion={promotion} promoted={promoted} />)}
    <details className="border-y border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">How do group ties work?</summary>
      <p className="pb-2">Level on points? Check head-to-head points and goal difference first. Then compare overall goal difference, goals scored, fewer goals conceded, wins, fewer losses, away wins and fewer home losses. Still level? Draw lots.</p>
    </details>
    <CupSpot cup={cup} groups={groups} ages={ages} promotion={promotion} />
    <CupReview cup={cup} />
    <Playoffs promotion={promotion} />
    <section aria-label="Next Lega Pro draw" className="space-y-2 border-t border-border pt-3">
      <h6 className="font-semibold">Next season</h6>
      <p>Four teams come down from Serie B. The top {intake.places} of {intake.table.length} qualify from below.</p>
      <p><strong>Joining from below</strong> · {entries.join(', ')}</p>
      <QualifyingTable intake={intake} />
      <p className="text-muted-foreground">Clubs on the Serie B waiting list sit out this draw. From 2017/18, this save uses the 2014/15 format.</p>
    </section>
  </section>;
}
