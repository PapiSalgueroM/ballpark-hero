import { useRef, useState } from 'react';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { ambitionForNextSeason, ambitionOptions, ballotAmbition, pickCareerAmbition } from '@/lib/soccerCareerAmbitions';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const labels = { shooting: 'Shooting', passing: 'Passing', reflexes: 'Reflexes', defending: 'Defending', physical: 'Physical' };

export function SeasonAmbitionTile({ career, onCareer }: { career: CareerState; onCareer: (fn: (prev: CareerState) => CareerState) => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const held = ambitionForNextSeason(career);
  const options = ambitionOptions(career);
  const award = open ? ballotAmbition(career) : null;
  const choose = (id: string | null) => { onCareer(prev => prev === career ? pickCareerAmbition(prev, id) : prev); setOpen(false); };
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" data-season-ambition onClick={() => setOpen(true)} className="w-full min-h-[64px] rounded-xl border border-border bg-card p-3 text-left">
      <span className="block text-sm font-semibold">🎯 Season target</span>
      <span className="block text-xs text-muted-foreground">{held?.label ?? 'Choose a personal challenge for next season'}</span>
      {held && <span className="block text-xs font-bold mt-1">{held.year}/{String((held.year + 1) % 100).padStart(2, '0')} · {held.club}</span>}
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto [&>button]:min-h-11 [&>button]:min-w-11" onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}>
        <DialogHeader><DialogTitle>Your season target</DialogTitle><DialogDescription>Choose one challenge for your next season at {career.currentClub}.</DialogDescription></DialogHeader>
        <p className="text-sm">Meet your target to bank +1 training with next season’s growth. Changing targets replaces your previous choice.</p>
        {award && <button type="button" data-ambition-option="ballot" aria-pressed={held?.stat === 'ballot'}
          className="w-full rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-left text-sm aria-pressed:ring-2 aria-pressed:ring-primary"
          onClick={() => choose('ballot')}>
          <span className="flex items-center justify-between gap-2 font-bold">
            <span>Ballon d’Or · {award.place === 1 ? 'Winner' : 'Podium'}</span>
            <span className="shrink-0 tabular-nums">{award.option.target} pts</span>
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
            In {award.year}, {award.place === 1 ? 'first' : 'third'} place scored {award.points}.
            {award.previous !== null && <> You earned {award.previous} before bonuses.</>} Beat that {award.place === 1 ? 'winning' : 'podium'} score on performance and honours alone.
            Next season’s vote has its own standings.
          </span>
          <span className="mt-2 flex flex-wrap justify-between gap-1 text-xs font-semibold">
            <span>+1 {labels[award.option.rewardStat]} with next season’s growth</span>
            <span className="text-primary">{held?.stat === 'ballot' ? 'Pinned' : 'Pin award target'}</span>
          </span>
        </button>}
        <p className="text-xs text-muted-foreground">Example: your best is 12 {career.position === 'GK' ? 'clean sheets' : 'goals'}, so the next target is 13. A serious injury or a year without appearances interrupts it. Moving clubs cancels it.</p>
        <div className="space-y-2">
          {options.map(option => <button key={option.id} type="button" data-ambition-option={option.id} aria-pressed={held?.id === option.id} className="min-h-11 w-full rounded-xl border border-border p-3 text-left text-sm" onClick={() => choose(option.id)}>
            <span className="block font-semibold">{option.label}</span>
            <span className="block text-xs text-muted-foreground">Reward: +1 {labels[option.rewardStat]} with next season's growth</span>
          </button>)}
        </div>
        <button type="button" className="min-h-11 rounded-xl border border-border px-3 text-sm" onClick={() => choose(null)}>{held ? 'Clear this target' : 'Play without a target'}</button>
        {/* Release AT: a way out that changes nothing. With a target held the only big button cleared it, and the X was 32 by 32. */}
        <button type="button" data-ambition-back className="min-h-11 rounded-xl border border-border px-3 text-sm" onClick={() => setOpen(false)}>Back to your career</button>
      </DialogContent>
    </Dialog>
  </>;
}

function interruptionReason(season: SeasonRecord) {
  if (season.injurySevere) return 'A serious injury interrupted the challenge.';
  if (season.club === 'BANNED' || season.club === 'BANNED (PED)') return 'A suspension ruled you out for the season.';
  if (season.club === 'PRISON' || season.club === 'CONVICTED') return 'You missed the season after a conviction.';
  if (season.apps === 0) return 'You needed at least one club appearance.';
  if (season.ambition?.noScore) return 'An award target requires a valid vote for the same season.';
  if (season.apps < 10 && season.ambition?.label.includes('10+ appearances')) {
    return `You made ${season.apps} club ${season.apps === 1 ? 'appearance' : 'appearances'}. A rating target requires 10.`;
  }
  return 'This season has no qualifying result.';
}

export function SeasonAmbitionResult({ season, archived = false }: { season: SeasonRecord; archived?: boolean }) {
  const result = season.ambition;
  if (!result) return null;
  return <div data-season-ambition-result={result.outcome} className="rounded-xl border border-border bg-muted/20 p-3 text-sm">
    <p className="font-semibold">🎯 {result.outcome === 'achieved' ? 'Target met' : result.outcome === 'interrupted' ? 'Target interrupted' : 'Target missed'}</p>
    <p className="text-xs text-muted-foreground">{result.label}. {result.noScore ? 'No eligible score.' : <>Finished on {result.actual}.</>}</p>
    {result.outcome === 'interrupted' && <p className="mt-1 text-xs">
      {interruptionReason(season)} No training point was awarded.
    </p>}
    {result.outcome === 'missed' && result.actual < result.target && <p className="mt-1 text-xs">
      {Number((result.target - result.actual).toFixed(1))} short of the target.
    </p>}
    {result.rewardStat && <p className="text-xs mt-1">{archived ? `Earned +1 ${labels[result.rewardStat]} for the following season's growth.` : `+1 ${labels[result.rewardStat]} queued for next season's growth.`}</p>}
  </div>;
}
