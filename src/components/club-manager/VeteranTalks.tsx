import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { askVeteranToStay, veteranCandidate, veteranOffer, type StayBonus } from '@/lib/clubManagerVeteran';

type Props = {
  career: CareerState;
  onCommit: (make: (current: CareerState) => CareerState | null) => boolean;
};

export function VeteranTalks({ career, onCommit }: Props) {
  const [selected, setSelected] = useState('');
  const [preview, setPreview] = useState<{ source: CareerState; id: string; weeks: StayBonus }>();
  const [failed, setFailed] = useState(false);
  const candidates = career.squad.filter(p => veteranCandidate(p, career)
    || (p.veteranTalk?.accepted && p.veteranTalk.club === career.clubName && p.age === 41));
  const player = candidates.find(p => p.id === selected) ?? candidates[0];
  if (!player) return null;
  const { veteranTalk: talk } = player;
  const amount = (n: number) => currencySymbol(career) + Math.round(n * 1_000_000).toLocaleString('en-GB');
  const offers = ([4, 12] as const).map(weeks => veteranOffer(career, player, weeks)).filter(o => o !== null);
  const pending = preview?.source === career && preview.id === player.id ? offers.find(o => o.weeks === preview.weeks) : null;
  const answered = talk && (talk.accepted || talk.season === career.season);
  const currentClub = talk?.club === career.clubName && talk.season === career.season;
  const reset = () => { setFailed(false); setPreview(undefined); };

  return (
    <details className="rounded-xl border border-border bg-secondary/20 px-3 text-xs" data-veteran-talks>
      <summary className="cursor-pointer py-3.5 font-bold">Veteran talks ({candidates.length})</summary>
      <div className="space-y-3 pb-3 leading-relaxed">
        <label className="block font-semibold">
          Ask for one more season
          <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-2" value={player.id}
            onChange={event => { setSelected(event.target.value); reset(); }}>
            {candidates.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · Age {p.age}</option>)}
          </select>
        </label>
        <div aria-live="polite">
          {answered && <p role="status" className="font-bold">
            {talk.accepted ? currentClub
              ? `${player.name} agreed to postpone retirement this summer. Paid ${amount(talk.bonus)}. Keep him under contract here.`
              : `${player.name} has already agreed to an extra season at ${talk.club}. No further extensions to retirement.`
              : `${player.name} declined. No bonus paid. He may still play on. You can ask again next season if eligible.`}
          </p>}
          {!answered && !offers.length && <p>{(player.contractYears ?? 0) < 2
            ? 'Renew his contract first so it covers next season.' : 'Talks are unavailable right now.'}</p>}
          {failed && <p role="alert" className="text-destructive">The offer could not be saved. No bonus paid. Check the active slot and try again.</p>}
        </div>
        {offers.length > 0 && <>
          <p className="text-muted-foreground">
            One offer each season. An agreement delays retirement once, while he stays at your club.
            The bonus comes out of your transfer budget immediately if he accepts.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <span className={offers[0].trusted ? 'text-emerald-400' : ''}>{player.apps ?? 0} appearances</span>
            <span>·</span><span>Morale {player.morale}</span>
            {player.wantsOut && <span className="text-amber-400">· Wants a move</span>}
          </div>
          <p className="text-muted-foreground">Your chances improve at 10 appearances and 70 morale. Older players and those seeking a move are harder to convince.</p>
          <p className="font-bold tabular-nums">Budget {amount(career.budget)}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {offers.map(offer => (
              <button key={offer.weeks} type="button" disabled={!offer.affordable} aria-pressed={pending?.weeks === offer.weeks}
                onClick={() => { setFailed(false); setPreview({ source: career, id: player.id, weeks: offer.weeks }); }}
                className="min-h-11 rounded-lg border border-border bg-card px-3 py-2 text-left aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-60">
                <span className="block font-bold">{offer.weeks} weeks’ pay · {amount(offer.bonus)}</span>
                <span>{offer.chance}% chance{!offer.affordable && ' · Over budget'}</span>
              </button>
            ))}
          </div>
          {pending && <div className="space-y-2">
            <p role="status">Offer {player.name} {amount(pending.bonus)}? You’ll have {amount(pending.remaining)} left if he agrees.</p>
            <div className="flex gap-2">
              <button type="button" className="min-h-11 flex-1 rounded-lg bg-primary px-3 font-bold text-primary-foreground"
                onClick={() => {
                  if (onCommit(current => current === career ? askVeteranToStay(current, player.id, pending.weeks) : null)) reset();
                  else setFailed(true);
                }}>Send offer</button>
              <button type="button" className="min-h-11 rounded-lg border border-border px-4 font-bold" onClick={reset}>Cancel</button>
            </div>
          </div>}
        </>}
      </div>
    </details>
  );
}

/** Last summer's rows retain age and OVR. Earlier saves only kept names.
 * Players who left the leagues without retiring belong to neither list. */
export function RetirementRegister({ career }: Pick<Props, 'career'>) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const recent = [
    ...(career.retiredLastSummer ?? []).map(p => ({ ...p, source: 'Squad' })),
    ...(career.freeAgentsRetired ?? []).map(p => ({ ...p, source: 'Free agent' })),
  ].filter(p => typeof p.name === 'string');
  const names = new Set(recent.map(p => p.name));
  const earlier = [...new Set((career.retiredNames ?? []).filter(n => typeof n === 'string' && !names.has(n)))].reverse();
  if (!recent.length && !earlier.length) return null;
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = fold(query.trim());
  const last = recent.filter(p => fold(p.name).includes(term));
  const past = earlier.filter(n => fold(n).includes(term));
  return (
    <details className="rounded-xl border border-border px-3 text-xs" data-retirement-register>
      <summary className="cursor-pointer py-3.5 font-bold">Retirements ({recent.length + earlier.length})</summary>
      <div className="space-y-2 pb-3">
        <input type="search" aria-label="Search retired players" placeholder="Search retired players"
          value={query} onChange={e => { setQuery(e.target.value); setShowAll(false); }}
          className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
        {!last.length && !past.length && <p role="status">No recorded retirements match.</p>}
        {last.length > 0 && <>
          <p className="font-bold text-muted-foreground">Last summer</p>
          <ul className="divide-y divide-border">
            {last.map((p, index) => <li key={index} className="flex flex-wrap justify-between gap-x-3 py-2">
              <span className="break-words font-semibold">{p.name}</span>
              <span className="text-muted-foreground">{p.source} · Age {p.age} · {p.rating} OVR</span>
            </li>)}
          </ul>
        </>}
        {past.length > 0 && <>
          <p className="font-bold text-muted-foreground">Other recorded names</p>
          <p className="break-words leading-relaxed">{(showAll ? past : past.slice(0, 8)).join(' · ')}</p>
          {past.length > 8 && <button type="button" aria-expanded={showAll} className="min-h-11 w-full rounded-lg border border-border font-bold"
            onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${past.length} names`}</button>}
        </>}
      </div>
    </details>
  );
}
