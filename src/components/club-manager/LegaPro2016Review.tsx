import type { SerieBGame } from '@/lib/clubManagerItalianPlayoffs';
import type { LegaReport } from '@/lib/clubManagerLegaPro';
import type { Lega2016Edge, Lega2016Promotion, Lega2016Tie } from '@/lib/clubManagerLegaPro2016';
import type { Lega2017Promotion, Lega2017Tie } from '@/lib/clubManagerLegaPro2017';
import type { Lega2018Promotion, Lega2018Tie } from '@/lib/clubManagerLegaPro2018';
import { juventusReserve, lega2017Arrivals, lega2018Arrivals } from '@/lib/clubManagerLegaClubs';
import { cupGroupAwayGoals } from '@/lib/clubManagerLegaCup2017';
import type { LegaCupGroup2018 } from '@/lib/clubManagerLegaCup2018';
import { GroupDecider, GroupScores, GroupTable, QualifyingTable } from './PrimaDivisioneReview';

type ScoreTie = { games: readonly SerieBGame[]; winner: string; awayGoals?: true };
type Cup = NonNullable<LegaReport['cup']>;
type Group = LegaReport['groups'][number];
type Promotion = Lega2016Promotion | Lega2017Promotion | Lega2018Promotion;

function total(game: SerieBGame, side: 0 | 1) {
  return game.goals[side] + (game.extra?.[side] ?? 0);
}

// Each line keeps the venue order. Aggregate and shootout scores always
// show the winner first, even when they played the return leg away.
function TieResult({ tie, outcome, reason, heading }: { tie: ScoreTie; outcome: string; reason?: string; heading?: string }) {
  const { games, winner } = tie;
  const [first, back] = games;
  const last = back ?? first;
  const score = (home: number, away: number) => last.home === winner ? home + '-' + away : away + '-' + home;
  const aggregate = back && score(total(first, 1) + total(back, 0), total(first, 0) + total(back, 1));
  return <li className="space-y-1 rounded-lg border border-border bg-surface-2 p-2">
    {heading && <p className="font-semibold">{heading}</p>}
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

function CupReview({ cup, national, dual }: { cup: Cup; national: boolean; dual: boolean }) {
  const name = national ? 'Serie C' : 'Lega Pro';
  const clubs = cup.groups.reduce((n, group) => n + group.table.length, cup.direct.length);
  return <details aria-label={name + ' Cup'} className="space-y-2 rounded-xl bg-muted/40 px-3">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Coppa Italia {name} · {cup.winner} win it</summary>
    <p>All {clubs} clubs play in this simulated cup. It’s separate from the main Coppa Italia. Home team first.</p>
    <details aria-label="Cup groups" className="border-y border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Group stage · {dual ? '7 groups of three and 4 pairs' : cup.groups.length + ' groups of three'}</summary>
      {dual && <p>In a pair, play home and away. Check points, goals scored and away goals. Still level? Go straight to penalties.</p>}
      <p>{dual ? 'In a group of three, each team plays twice.' : 'Each team plays twice.'} Only the group winner goes through. Level on points? Check goal difference, then goals scored, {national && 'then away goals, '}then draw lots.</p>
      {national && <p>The opening winner sits out the next game. If it’s a draw, the away team sits out.</p>}
      {cup.groups.map((group: LegaCupGroup2018, i) => {
        const name = 'Cup group ' + 'ABCDEFGHILM'[i];
        const [first, second] = group.table;
        const club = first.club;
        const isPair = group.table.length === 2;
        const kicks = group.penalties;
        const away = national && first.pts === second.pts && first.gf === second.gf && first.ga === second.ga
          ? [cupGroupAwayGoals(group.results, club), cupGroupAwayGoals(group.results, second.club)] : null;
        return <details key={club} className="border-t border-border pb-1">
          <summary className="min-h-11 cursor-pointer py-3">{name} · <strong>{club}</strong></summary>
          <GroupTable group={group} label={name} promoted={[club]} lines={[1]} />
          {isPair ? <p className="my-2">{club} advance · {first.gf}-{second.gf} on aggregate
            {kicks ? ' · ' + Math.max(...kicks) + '-' + Math.min(...kicks) + ' on penalties'
              : group.awayGoals && away && ' · Away goals (' + away.join(' to ') + ')'}</p>
          : first.pts === second.pts && <p className="my-2">{club} won the group
            {first.gf - first.ga !== second.gf - second.ga ? ' on goal difference.'
              : first.gf !== second.gf ? ' on goals scored.'
              : away && away[0] !== away[1] ? ' on away goals (' + away[0] + ' to ' + away[1] + ').'
                : ' by drawing lots.'}</p>}
          <ol className="my-2 space-y-1">
            {Object.entries(group.results).map(([pair, score]) => {
              const [home, away] = pair.split('|');
              return <li key={pair} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <span>{home}</span><strong className="tabular-nums">{score.join('-')}{group.awarded === pair && ' awarded'}</strong>
                <span className="text-right">{away}</span>
              </li>;
            })}
          </ol>
        </details>;
      })}
    </details>
    <details aria-label="Cup entries">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Who skipped a round?</summary>
      <p>{cup.direct.length} clubs go straight to the knockouts. They join the {cup.groups.length} group winners. {dual ? 'Eighteen clubs play for the last nine' : national ? 'Ten clubs play for the last five' : 'Twelve clubs play for the last six'} places in the round of 32.</p>
      <p className="mt-2"><strong>Skipped the groups</strong> · {cup.direct.join(', ')}</p>
      <p className="mt-2"><strong>Skipped the preliminary round</strong> · {cup.byes.join(', ')}</p>
    </details>
    {dual && <p>Under Lega Pro notice 50/L, it’s one game through the quarterfinals. Level after 90 minutes? Extra time, then penalties.</p>}
    <p className="text-muted-foreground">The semifinals and final have two legs. {national && !dual && 'This simulation keeps last season’s cup rule. '}Away goals break a tie on aggregate, even after extra time.</p>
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
  const scores = values.map(n => Number.isInteger(n) ? String(n) : n.toFixed(2));
  return a + ' had more league ' + (reason === 'goals scored' ? 'goals' : reason) + ' than ' + b + ' (' + scores.join(' to ') + ').';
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
  const offset = table.length === 18 ? 1 : 0;
  return <section aria-label={name + ' survival'} className="space-y-2 pb-3">
    <h6 className="font-bold">Who stayed up?</h6>
    <p>{table.length === 20 && table[19].club + ' finished last and go down. '}A gap of more than eight points sends the lower club down without a playoff.</p>
    {survival.ties.length > 0 && <p>The higher finisher hosts the second leg. Match points come first, then aggregate score, then league position.</p>}
    {survival.gaps.map((gap, index) => {
      const i = index + offset;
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

function Survival2018({ group, name, safe, decider }: { group: Group; name: string; safe: number; decider: boolean }) {
  const { survival, table } = group;
  if (!('direct' in survival)) return null;
  const [gap] = survival.gaps, [tie] = survival.ties;
  const [high, low, last] = table.slice(safe);
  const outcome = decider ? 'reach the survival decider' : 'stay up';
  return <section aria-label={name + ' survival'} className="space-y-2 pb-3">
    <h6 className="font-bold">Who stayed up?</h6>
    <p>{last.club} finished last and go down. A gap of more than eight points sends the lower club down without a playoff.</p>
    <p className="font-semibold">{safe + 1}th vs {safe + 2}th · {gap === 0 ? 'Level on points' : gap + (gap === 1 ? ' point apart' : ' points apart')}</p>
    {tie ? <>
      <p>{high.club} host the second leg as the higher finisher. Check match points, then aggregate score, then league position.</p>
      <ol><TieResult tie={tie} outcome={outcome} reason={tie.decision === 'seed' ? 'Level on points and aggregate. The higher league finish wins.' : undefined} /></ol>
    </> : <p>{high.club} {outcome}. {low.club} go down without a playoff.</p>}
    <p><strong>Relegated{decider && ' after both rounds'}</strong> · {survival.out.join(', ')}</p>
  </section>;
}

function SurvivalDecider({ tie, blocked }: { tie: NonNullable<LegaReport['cross']>; blocked: boolean }) {
  const [first] = tie.games;
  return <section aria-label="Survival decider" className="space-y-2 rounded-xl border border-border p-3">
    <h6 className="font-bold">Survival decider · Group A vs Group B</h6>
    <p>The two survivors play for one place, even if they skipped the first round. The draw gave {first.home} the first home game.</p>
    <p>Match points first, then aggregate score. Still level? Extra time, then penalties. Away goals don’t count extra.</p>
    <ol><TieResult tie={tie} outcome={blocked ? 'win the decider' : 'stay up'} /></ol>
    <p>{first.home === tie.winner ? first.away : first.home} go down.</p>
  </section>;
}

function GroupReview({ group, index, promotion, promoted }: {
  group: Group; index: number; promotion: Promotion; promoted: string[];
}) {
  const { table } = group;
  const name = 'Group ' + 'ABC'[index];
  const byes = table.filter(row => promotion.byes.includes(row.club));
  const field = promotion.firstFields[index];
  const last = table.findIndex(row => row.club === field[field.length - 1]) + 1;
  const national = 'nationalSeeds' in promotion;
  const dual = 'winners' in promotion;
  const safe = dual ? table.length - 3 : table.length === 18 ? 16 : 15;
  const lines = dual ? [1, 2, 3, last, safe, safe + 2] : national ? [1, 2, 3, last, safe] : [1, 2, last, 15, 19];
  return <details className="space-y-2 rounded-xl bg-muted/40 px-3">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">{name} · {table[0].club} {!dual || promoted.includes(table[0].club) ? 'go up' : 'win the group'}</summary>
    {national ? <>
      <p><strong>Quarterfinals</strong> · {table[1].club}</p>
      <p><strong>National first round</strong> · {byes.slice(1).map(row => row.club).join(', ')}</p>
      <p><strong>Group round two</strong> · {field[0]}</p>
    </> : <p><strong>Straight to round two</strong> · {byes.map(row => row.club).join(', ')}</p>}
    <p><strong>First round</strong> · {(national ? field.slice(1) : field).join(', ')}</p>
    {last === 11 && <p>{promotion.cupBerth} took the cup spot, so {table[10].club} got in from 11th.</p>}
    <GroupTable group={group} label={name + ' final table'} promoted={promoted} lines={lines} />
    <GroupDecider group={group} place={1} rules2016 />
    <GroupDecider group={group} place={2} title="Second place" rules2016 />
    <GroupDecider group={group} place={3} title="Third place" rules2016 />
    <GroupDecider group={group} place={last} title="Last first-round spot" rules2016 />
    <GroupDecider group={group} place={safe} title="Last safe spot" rules2016 />
    {dual && <GroupDecider group={group} place={safe + 2} title="Last survival playoff spot" rules2016 />}
    {!national && <GroupDecider group={group} place={19} title="19th place" rules2016 />}
    <GroupScores group={group} label={name} />
    {dual ? <Survival2018 group={group} name={name} safe={safe} decider={index < 2} />
      : <Survival group={group} name={name} />}
  </details>;
}

const stages = [
  ['First round', 'First round', 'One game in each matchup. The higher finisher hosts and advances on a draw.'],
  ['Second round', 'Second round', 'Two legs. Points from the two games come first, then aggregate score. Still tied? The team hosting the return goes through. League position decides who hosts, then points, wins, goals scored and the younger average age.'],
  ['Quarterfinal', 'Quarterfinals', 'One draw sets the rest of the bracket. The quarterfinals have two legs. A tie on aggregate goes to extra time, then penalties.'],
  ['Semifinal', 'Semifinals', 'One game at a neutral ground. Extra time and penalties if needed.'],
  ['Final', 'Final', 'One game at a neutral ground. Extra time and penalties if needed.'],
] as const;

const nationalStages = [
  stages[0],
  ['Second round', 'Second round', 'The best finisher left in each group joins the three winners. One game each. A draw takes the higher finisher through.'],
  ['National first round', 'National first round', 'Third place in each group and the cup spot join the six survivors. Seeds play at home in the second leg.'],
  ['National second round', 'Quarterfinals', 'The group runners-up join the five winners. Seeds host the second leg. The draw also sets the semifinal paths.'],
  ['Semifinal', 'Semifinals', 'Two legs. Level on aggregate? Extra time, then penalties.'],
  stages[4],
] as const;

const dualStages = [
  nationalStages[0], nationalStages[1], nationalStages[2],
  ['National second round', 'Quarterfinals', 'The group runners-up join the five winners. Seeds host the second leg. The draw also sets the two final matchups.'],
  ['Final', 'Promotion finals', 'Two legs in each final. Match points first, then aggregate score. Still tied? Extra time, then penalties. Both winners earn promotion on the pitch.'],
] as const;

function playoffReason(tie: Lega2016Tie | Lega2017Tie | Lega2018Tie, dual: boolean) {
  if (tie.decision !== 'seed') return;
  if (dual && tie.stage.startsWith('National')) return 'Level on points and aggregate. The seeded club goes through.';
  if ('edge' in tie && tie.edge) return edgeReason(tie.edge);
  return 'The higher league finish broke the tie.';
}

function Playoffs({ promotion, promoted }: { promotion: Promotion; promoted: string[] }) {
  const national = 'nationalSeeds' in promotion;
  const dual = 'winners' in promotion;
  const rounds = dual ? dualStages : national ? nationalStages : stages;
  return <section aria-label="Promotion playoffs" className="space-y-2 border-t border-border pt-3">
    <h6 className="text-sm font-bold">Promotion playoffs · {dual ? promotion.winners.join(' and ') + ' win the finals' : promotion.winner + ' go up'}</h6>
    {national ? <>
      <p><strong>Join in round two</strong> · {promotion.firstFields.map(f => f[0]).join(', ')}</p>
      <p><strong>Straight to the national rounds</strong> · {promotion.byes.join(', ')}</p>
      {dual ? <>
        <p>Level on match points and aggregate in either national round? The seeded club advances.</p>
        <p>The last seed goes to the best team left from the previous round. Compare league position, points, wins and goals scored, then draw lots. Group C played 36 games, so we scale its totals to 38 games for this comparison.</p>
      </> : <p>Level on aggregate in either national round? The better league record wins. Check league position, then points, wins and goals scored. Still tied? Draw lots.</p>}
    </> : <p><strong>First-round byes</strong> · {promotion.byes.join(', ')}</p>}
    <p className="text-muted-foreground">Home team first{!dual && (national ? ' until the final' : ' until the semifinals')}. Away goals never break a playoff tie.</p>
    {rounds.map(([stage, heading, rules]) => <details key={stage} aria-label={heading} open={stage === 'Final'}
      className="rounded-xl bg-muted/40 px-3">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{heading}</summary>
      <p className="mb-2">{rules}</p>
      {national && (stage === 'National first round' || stage === 'National second round') &&
        <div className="mb-2 rounded-lg bg-surface-2 p-2">
          <p><strong>Seeds</strong> · {promotion.nationalSeeds[stage === 'National first round' ? 0 : 1].join(', ')}</p>
          <p>Last seed · {edgeReason(promotion.nationalEdges[stage === 'National first round' ? 0 : 1])}</p>
        </div>}
      <ol className="space-y-2 pb-2">
        {promotion.ties.filter(tie => tie.stage === stage).map((tie, i) => {
          const final = stage === 'Final';
          const path = dual && final && promotion.finals.slice(i * 2, i * 2 + 2).map(n => n + 1);
          const heading = path ? 'Final ' + (i + 1) + ' · Winners of quarterfinals ' + path.join(' and ')
            : dual && stage === 'National second round' ? 'Quarterfinal ' + (i + 1) : undefined;
          return <TieResult key={tie.winner} tie={tie}
            outcome={!final ? 'advance' : !dual || promoted.includes(tie.winner) ? 'go up' : 'win the final'}
            heading={heading} reason={playoffReason(tie, dual)} />;
        })}
      </ol>
    </details>)}
  </section>;
}

function NationalCupSpot({ cup, groups, promotion }: { cup: Cup; groups: Group[]; promotion: Lega2017Promotion | Lega2018Promotion }) {
  const { cupSource, cupBerth } = promotion;
  const finish = (club: string) => {
    const i = groups.findIndex(g => g.table.some(r => r.club === club));
    const rank = groups[i].table.findIndex(r => r.club === club) + 1;
    return club + ' finished #' + rank + ' in Group ' + 'ABC'[i] + '.';
  };
  return <section aria-label="Cup playoff spot" className="space-y-1 rounded-xl border border-border p-3">
    <h6 className="font-bold">Who took the cup spot?</h6>
    <p>{finish(cup.winner)} {cupSource !== 'winner' && finish(cup.runnerUp)}</p>
    <p><strong className="text-primary">{cupBerth}</strong> join the national first round
      {cupSource === 'winner' ? ' as cup winners.' : cupSource === 'runnerUp' ? ' as cup runners-up.' : ' for finishing fourth in the cup winners’ group.'}</p>
    <p className="text-muted-foreground">Cup finalists need to finish {'winners' in promotion
      ? '4th to 17th in Groups A and B or 4th to 16th in Group C. The runners-up get the next chance if the winners miss out.'
      : '4th to 15th.'} If neither makes it, the spot goes to fourth in the winners’ group.</p>
  </section>;
}

export function SerieCIntake({ report }: { report: LegaReport }) {
  const { intake, admission } = report;
  return <>
    <p>Up to four teams come down from Serie B. The top {intake.places} of {intake.table.length} qualify from below.</p>
    {admission && <p><strong>From Serie B ({admission.drops.length})</strong> · {admission.drops.join(', ')}</p>}
  </>;
}

export function LegaPro2016Review({ report }: { report: LegaReport }) {
  const { groups, promotion, cup, ages, entries, intake, admission } = report;
  if (!cup || !('cupSource' in promotion)) return null;
  const national = 'nationalSeeds' in promotion;
  const dual = 'winners' in promotion;
  const promoted = admission?.promoted ?? report.promoted;
  return <section aria-label={national ? 'Serie C' : 'Lega Pro'} className="min-w-0 space-y-3 border-t border-border pt-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
    <h5 className="text-sm font-semibold">{dual ? 'Serie C · 2018/19' : national ? 'Serie C · 2017/18' : 'Lega Pro · 2016/17'}</h5>
    {dual ? <p>Groups A and B have 20 clubs playing 38 games each. Group C has 19 playing 36. The group winners earn promotion and 28 clubs play for two more spots in Serie B.</p>
      : <p>{national ? 'Three groups of 19 play 36 games each.' : 'Three groups of 20 play 38 games each.'} The winners go straight up. Another 28 clubs play for one more spot in Serie B.</p>}
    {national ? <>
      <p>Second place takes you to the quarterfinals. Third and the cup qualifier join a round earlier. Fourth to tenth usually start in the group playoffs. If one takes the cup spot, 11th gets in too.</p>
      {dual ? <p className="text-muted-foreground">Your save keeps all 59 clubs in play under FIGC notice 50/A. In real life, Pro Piacenza and Matera were excluded and the survival draw changed.</p>
        : <p className="text-muted-foreground">In real life, Modena dropped out and Group B played two fewer games. Your save keeps all 57 clubs in play.</p>}
    </> : <p>The runners-up and the cup qualifier skip round one. Third to tenth usually get in. If the cup spot goes to one of them, 11th joins in too.</p>}
    {groups.map((group, i) => <GroupReview key={i} group={group} index={i} promotion={promotion} promoted={promoted} />)}
    {dual && report.cross && <SurvivalDecider tie={report.cross}
      blocked={admission?.status === 'parent' && report.cross.winner === juventusReserve} />}
    <details className="border-y border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">How do group ties work?</summary>
      <p className="pb-2">Level on points? Check head-to-head points and goal difference first. Then compare overall goal difference, goals scored, fewer goals conceded, wins, fewer losses, away wins and fewer home losses. Still level? Draw lots.</p>
    </details>
    {national ? <NationalCupSpot cup={cup} groups={groups} promotion={promotion} />
      : <CupSpot cup={cup} groups={groups} ages={ages} promotion={promotion} />}
    <CupReview cup={cup} national={national} dual={dual} />
    <Playoffs promotion={promotion} promoted={promoted} />
    <section aria-label="Next Lega Pro draw" className="space-y-2 border-t border-border pt-3">
      <h6 className="font-semibold">Next season</h6>
      {dual ? <SerieCIntake report={report} />
        : <p>Four teams come down from Serie B. The top {intake.places} of {intake.table.length} qualify from below.</p>}
      <p><strong>Joining from below</strong> · {entries.join(', ')}</p>
      {report.series2018 && report.year === 2017 && <>
        <p>Next season, Serie C has 59 clubs. Nine new clubs entered qualifying this summer.</p>
        <p>{lega2018Arrivals.join(', ')}</p>
        {admission?.status === 'joined' && <p>{juventusReserve} join separately as a reserve team.</p>}
      </>}
      <QualifyingTable intake={intake} />
      {report.serieC && !national && <>
        <p>Next season, Serie C has three groups of 19. Eight new clubs entered qualifying this summer.</p>
        <p>{lega2017Arrivals.join(', ')}</p>
      </>}
      <p className="text-muted-foreground">Clubs on the Serie B waiting list sit out this draw.
        {dual ? ' From 2019/20, this save uses the 2014/15 format.'
          : national && !report.series2018 ? ' From 2018/19, this save uses the 2014/15 format.'
          : !report.serieC && ' From 2017/18, this save uses the 2014/15 format.'}</p>
    </section>
  </section>;
}
