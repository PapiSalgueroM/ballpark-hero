import { useState } from 'react';
import { moneyIn, type CareerState } from '@/lib/clubManager';
import {
  buySeniorClub, chooseSeniorPlan, returnedSeniorPlayer, seniorCircuit, seniorClubOf, seniorLoanRating, seniorMatchdays, seniorPreseason,
  CIRCUIT_DATES, CIRCUIT_FINANCES, SECOND_CLUB_FACILITIES, SECOND_CLUB_PRICE, SECOND_CLUB_RESERVE, SECOND_CLUB_SQUAD_COST, SENIOR_CIRCUIT,
  fundSeniorProject, PROJECT_MINUTES, PROJECT_OVR_LIMIT, PROJECT_STARTS, PROJECT_YEARS,
  SENIOR_PROJECTS, seniorProjectOf, type SeniorProject,
} from '@/lib/clubManagerSecondClub';
import { assignSeniorPlayer, seniorLoanCandidates } from '@/lib/clubManagerSeniorAssignment';
import type { StandingRow } from '@/lib/season/core';

function ProjectTerms({ kind, money }: { kind: SeniorProject; money: (n: number) => string }) {
  return kind === 'stand' ? <p>Lease 8,000 extra seats. Home gates add {money(0.3)} on opening day or after a draw, {money(0.4)} after a win and {money(0.2)} after a loss. The board keeps the income.</p>
    : <p>Give your loanee at least {PROJECT_STARTS} starts of 70 minutes or more. Reach {PROJECT_MINUTES} minutes to earn +1 OVR on return, up to {PROJECT_OVR_LIMIT} or his potential. Without a loan the place goes unused.</p>;
}

function CircuitTable({ rows }: { rows: StandingRow[] }) {
  return <table className="w-full text-left text-xs tabular-nums">
    <caption className="sr-only">Senior circuit standings</caption>
    <thead><tr>{['Club', 'W', 'D', 'L', 'Pts'].map(h => <th key={h} scope="col" className="py-1">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={row.slot} className={row.slot === 0 ? 'font-bold text-primary' : ''}>
      <th scope="row" className="py-1 font-medium">{i + 1}. {SENIOR_CIRCUIT[row.slot]}</th>
      <td>{row.w}</td><td>{row.d}</td><td>{row.l}</td><td>{row.pts}</td>
    </tr>)}</tbody>
  </table>;
}

export default function SecondClubPanel({ career, onCommit }: {
  career: CareerState; onCommit?: (make: (current: CareerState) => CareerState | null) => boolean;
}) {
  const [notice, setNotice] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [quote, setQuote] = useState<{ kind: SeniorProject; shown: CareerState }>();
  const club = seniorClubOf(career), money = moneyIn(career), name = SENIOR_CIRCUIT[0];
  const preseason = seniorPreseason(career);
  const facility = career.academy?.facilities ?? 0;
  const actionable = !!onCommit && preseason;
  const button = 'min-h-11 rounded-lg border px-3 py-2 text-sm font-bold disabled:opacity-50';
  const commit = (make: (c: CareerState) => CareerState | null) => {
    if (onCommit) setNotice(onCommit(make) ? '' : 'The club could not save this decision. Reopen the active career and check the terms.');
  };
  const closed = club?.history.find(r => r.season === career.season);
  const project = club && seniorProjectOf(club, career.season);
  const canFund = club && !project && !closed && actionable && club.parent === career.clubName;
  const review = quote && quote.shown === career ? quote.kind : undefined;
  const plan = club?.order?.season === career.season ? club.order.plan : undefined;
  const dates = closed ? CIRCUIT_DATES : seniorMatchdays(career);
  const circuit = club && !closed ? seniorCircuit(club, career.season, dates) : null;
  const assignment = club?.assignment?.season === career.season ? club.assignment : undefined;
  const playingTime = closed?.player ?? circuit?.playingTime;
  const observed = closed?.player?.lastRating ?? (club && seniorLoanRating(career, club));
  const candidates = actionable && club ? seniorLoanCandidates(career) : [];
  const coaching = project?.kind === 'coaching';
  const player = candidates.find(p => p.id === playerId) ??
    (coaching ? candidates.find(p => p.rating < PROJECT_OVR_LIMIT) : undefined) ?? candidates[0];
  const receipts = closed?.project ?? circuit?.project;
  const { operatingIncome, runningCosts, placeBonus } = CIRCUIT_FINANCES;
  if (!onCommit && !club) return null;
  return <details className="mt-3 rounded-xl border border-border bg-card px-3 text-left text-sm">
    <summary className="min-h-11 cursor-pointer py-3 font-bold">{club ? name + ' boardroom' : 'Buy a second club'}</summary>
    <div className="space-y-3 pb-3">
      {!club && career.seniorClub !== undefined ? <p>Unable to read the saved ownership record.</p> : !club ? <>
        <p>Buy {name}, a fictional senior club, for {money(SECOND_CLUB_PRICE)}. The price includes {money(SECOND_CLUB_RESERVE)} for its own board to run the team.</p>
        <p>Academy facilities level {facility} · Level {SECOND_CLUB_FACILITIES} required · Transfer budget {money(career.budget)}</p>
        <p>Sales open before the first fixture. Your club keeps ownership if you take another job.</p>
        <button type="button" className={button} disabled={!actionable || facility < SECOND_CLUB_FACILITIES || career.budget < SECOND_CLUB_PRICE}
          onClick={() => commit(c => buySeniorClub(c, career.clubName, career.season))}>Buy {name} for {money(SECOND_CLUB_PRICE)}</button>
      </> : <>
        <p>Owned by <strong>{club.parent}</strong> since season {club.bought} · Club cash <strong>{money(club.balance)}</strong></p>
        {actionable && club.parent === career.clubName && !plan && !closed ? <>
          <p>Spend {money(SECOND_CLUB_SQUAD_COST)} on the squad for this season to improve its chances at both ends, or keep the cash. Unspent funds carry forward.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={club.balance < SECOND_CLUB_SQUAD_COST}
              onClick={() => commit(c => chooseSeniorPlan(c, career.clubName, career.season, 'squad'))}>Strengthen squad · {money(SECOND_CLUB_SQUAD_COST)}</button>
            <button type="button" className={button} onClick={() => commit(c => chooseSeniorPlan(c, career.clubName, career.season, 'reserve'))}>Keep cash in reserve</button>
          </div>
        </> : <p>{plan === 'squad' ? 'Squad investment' : 'Cash in reserve'} · Season {career.season}{club.parent !== career.clubName && ' · Decisions belong to the parent club'}</p>}
        <details className="rounded-xl border border-border px-3" aria-label="Second club projects">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">
            {project ? SENIOR_PROJECTS[project.kind].name + ' · Year ' + (career.season - project.season + 1) + ' of ' + PROJECT_YEARS : 'Four-season projects'}
          </summary>
          <div className="space-y-3 pb-3 text-xs leading-relaxed">
            {project ? <>
              <ProjectTerms kind={project.kind} money={money} />
              {project.kind === 'stand' ? <p className="font-semibold text-primary">
                {receipts?.extraFans ? <>{receipts.extraFans.toLocaleString('en-GB')} additional admissions · {money(receipts.extraGates)} {closed ? 'banked' : 'due at season end'}</> :
                  'Gate receipts start at the first home match.'}
              </p> : assignment && playingTime ? <p className="font-semibold text-primary">
                {assignment.name} · {playingTime.starts} starts · {playingTime.minutes} minutes
                {playingTime.minutes >= PROJECT_MINUTES ? ' · Minutes target met' : ` · ${PROJECT_MINUTES - playingTime.minutes} short of target`}
              </p> : <p>No player assigned this season.</p>}
              {coaching && observed != null && observed >= PROJECT_OVR_LIMIT && <p>At {observed} OVR he is already at or above the {PROJECT_OVR_LIMIT} OVR limit. The starts still count, but this rating leaves no room for the extra point.</p>}
              <p>Paid in season {project.season} · {club.parent} {money(project.fee)} · {name} {money(project.contribution)}. Next choice in season {project.season + PROJECT_YEARS}.</p>
            </> : <>
              <p>Pick one project for {PROJECT_YEARS} seasons. Both clubs pay once, before the first fixture. The decision is final.</p>
              {!canFund && <p>Only {club.parent} can approve a project in preseason.</p>}
              {(['stand', 'coaching'] as const).map(kind => {
                const terms = SENIOR_PROJECTS[kind];
                const short = career.budget < terms.fee || club.balance < terms.contribution;
                const selected = review === kind;
                return <div key={kind} className="space-y-2 border-t border-border pt-3">
                  <p className="text-sm font-bold">{terms.name}</p>
                  <ProjectTerms kind={kind} money={money} />
                  {kind === 'coaching' && (assignment ? (observed != null && observed >= PROJECT_OVR_LIMIT) :
                    candidates.length > 0 && candidates.every(p => p.rating >= PROJECT_OVR_LIMIT)) &&
                    <p className="font-semibold">{assignment ? assignment.name + ' is' : 'All current candidates are'} already at or above the {PROJECT_OVR_LIMIT} OVR limit.</p>}
                  {kind === 'coaching' && canFund && !assignment && !candidates.length && <p>No eligible player is available to send on loan today.</p>}
                  <p>{club.parent} {money(terms.fee)} · {name} {money(terms.contribution)}</p>
                  {canFund && (short ? <p>Short by {career.budget < terms.fee ? money(terms.fee - career.budget) + ' at ' + club.parent
                    : money(terms.contribution - club.balance) + ' at ' + name}.</p> : selected && quote ? <>
                    <p>Remaining transfer budget <strong>{money(career.budget - terms.fee)}</strong> · Club cash <strong>{money(club.balance - terms.contribution)}</strong></p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={button + ' bg-primary text-primary-foreground'} onClick={() => {
                        commit(c => fundSeniorProject(c, quote.shown, kind));
                        setQuote(undefined);
                      }}>Confirm {terms.name}</button>
                      <button type="button" className={button} onClick={() => setQuote(undefined)}>Cancel</button>
                    </div>
                  </> : <button type="button" className={button + ' w-full text-primary'} onClick={() => setQuote({ kind, shown: career })}>
                    Review {terms.name}
                  </button>)}
                </div>;
              })}
            </>}
          </div>
        </details>
        <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Player development loan</summary>
          {assignment && playingTime ? <>
            <p><strong>{assignment.name}</strong> · {playingTime.starts} starts · {playingTime.subApps} sub appearances · {playingTime.minutes} minutes</p>
            <p>Opening OVR {assignment.openingRating}{observed != null && ` · Last observed OVR ${observed}`}</p>
            <p>He returns to {club.parent} when the new season starts.</p>
          </> : <>
            <p>Loan one fit outfield player aged 23 or younger with at least two seasons on his deal. Higher-rated players earn more starts and can improve results. A player below 68 OVR can cost the team points.</p>
            <p>He plays the full season on a free loan and returns in summer. Early recall is unavailable.</p>
            {player ? <div className="mt-2 space-y-2">
              <label className="block font-semibold" htmlFor="second-club-player">Choose a player</label>
              <select id="second-club-player" className="min-h-11 w-full rounded-md border border-border bg-card px-2" value={player.id} onChange={e => setPlayerId(e.target.value)}>
                {candidates.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · {p.age} · {p.rating} OVR</option>)}
              </select>
              {coaching && <p>{player.rating >= PROJECT_OVR_LIMIT
                ? `${player.name} is already at or above the ${PROJECT_OVR_LIMIT} OVR limit. He gets the starts, but at this rating he cannot earn the extra point.`
                : `The extra point needs ${PROJECT_MINUTES} minutes and room below both ${PROJECT_OVR_LIMIT} OVR and his potential when he returns.`}</p>}
              <button type="button" className={button} onClick={() => commit(c => assignSeniorPlayer(c, career.clubName, career.season, player))}>Loan {player.name} to {name}</button>
            </div> : <p className="mt-2">{actionable && club.parent === career.clubName ? 'No eligible player in your squad.' : `Loans open in preseason at ${club.parent}.`}</p>}
          </>}
        </details>
        <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Senior circuit · {dates}/{CIRCUIT_DATES} matchdays</summary>
          <p className="mb-2">Eight fictional clubs play home and away. See new results as the league calendar advances. The board closes its accounts at season end.</p>
          <CircuitTable rows={closed?.table ?? circuit!.table} />
          {dates > 0 && <ol className="mt-2 text-xs tabular-nums" aria-label="Foundry Vale results">
            {(circuit ?? seniorCircuit(club, career.season, dates)).fixtures.map((f, i) => <li key={i} className="border-t border-border py-2">
              <div className="flex justify-between gap-1"><span>{i + 1}. {SENIOR_CIRCUIT[f.opponent]} ({f.home ? 'H' : 'A'})</span>
                <strong>{f.scored}–{f.conceded}</strong></div>
              {f.minutes > 0 && <div>{assignment?.name} · {f.started ? 'Started' : 'Sub'} · {f.minutes} min</div>}
              {f.extraFans > 0 && <div>East stand · {f.extraFans.toLocaleString('en-GB')} admissions</div>}
            </li>)}
          </ol>}
        </details>
        {club.history.length > 0 && <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Season accounts ({club.history.length})</summary>
          {[...club.history].reverse().map(r => {
            const position = r.table.findIndex(t => t.slot === 0) + 1;
            const returned = returnedSeniorPlayer(career, club, r.player);
            return <details className="border-t border-border" key={r.season}>
              <summary className="min-h-11 cursor-pointer py-3">Season {r.season} · #{position} · {r.table[position - 1].pts} pts</summary>
              <p>Opening cash {money(r.opening)} · Squad spend {money(r.spend)}</p>
              {r.project && <p>{SENIOR_PROJECTS[r.project.kind].name} · {r.season === r.project.season
                ? `Board contribution ${money(r.project.contribution)}` : 'Paid upfront'}
                {r.project.kind === 'stand' && ` · Extra gate receipts ${money(r.project.extraGates)}`}</p>}
              <p>Operating income and prize money {money(r.income)} · Running costs {money(r.runningCosts)}</p>
              {r.player && <p>{r.player.name} · {r.player.starts} starts · {r.player.subApps} sub appearances · {r.player.minutes} minutes · Opening OVR {r.player.openingRating}
                {r.player.lastRating !== undefined && ` · Last observed OVR ${r.player.lastRating}`}
                {returned && ` · Back in your squad at ${returned.rating} OVR`}</p>}
              <p className="mb-2">Closing cash {money(r.closing)}</p><CircuitTable rows={r.table} />
            </details>;
          })}
        </details>}
      </>}
      {(club || career.seniorClub === undefined) && <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">How the second club earns money</summary>
        <p>Its gates and sponsors bring in {money(operatingIncome)} per season. Running costs are {money(runningCosts)}. Each place above eighth adds {money(placeBonus)} in prize money.</p>
        <p>Finish fourth and the board banks {money(operatingIncome - runningCosts + (SENIOR_CIRCUIT.length - 4) * placeBonus)} after running costs, before any squad investment. All earnings stay with the second club.</p>
      </details>}
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>;
}
