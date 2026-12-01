import { useState } from 'react';
import { minuteLabel, type PlayEvent } from '@/lib/clubManager';
import { MadeUpTag } from './SquadScreen';

export function DefensiveCornerReview({ play, live = false }: { play: PlayEvent[]; live?: boolean }) {
  const [step, setStep] = useState(0);
  const corners = play.filter(e => e.kind === 'corner' && e.side === 'opp' && e.defensiveCorner)
    .sort((a, b) => a.minute - b.minute || (a.plus ?? 0) - (b.plus ?? 0));
  const title = live ? 'Latest defensive corner' : 'Defensive corners';
  const index = live ? corners.length - 1 : Math.min(step, corners.length - 1);
  const event = corners[index], decision = event?.defensiveCorner;
  if (!decision) return live ? null : <section aria-label={title} className="mt-3 rounded-lg border border-border p-3 text-xs">
    <h3 className="text-sm font-bold">{title}</h3>
    <p>No matching corner led to a recorded decision while the assignment was active.</p>
  </section>;

  const shot = play.find(e => e.kind === 'shot' && e.defensiveCornerChance === decision.id);
  const review = play.find(e => e.kind === 'var' && e.defensiveCornerChance === decision.id && e.review?.incident === 'goal')?.review;
  const ruledOut = review ? review.decision === 'disallowed' : !live && decision.disallowed === true;
  const finisher = shot?.who ?? (review || !live ? decision.finisher : undefined);
  const generated = shot ? shot.whoGenerated : decision.finisherGenerated;
  const action = 'min-h-11 min-w-11 rounded-md border border-border px-2.5 font-semibold disabled:opacity-50';
  return <section aria-label={title} className="space-y-2 rounded-lg border border-border bg-card p-3 text-left text-xs">
    <h3 className="text-sm font-bold">{title}</h3>
    <div aria-live="polite" aria-atomic="true" className="space-y-1 border-l-2 border-primary pl-2.5">
      <p className="font-bold">{minuteLabel(event)} · {decision.taker}{decision.takerGenerated && <MadeUpTag className="ml-1" />} took their corner from the {decision.flag}.</p>
      <p>{decision.player}{decision.playerGenerated && <MadeUpTag className="ml-1" />} {decision.mode === 'contest' ? 'came back to contest the second ball.' : 'stayed high for a clearance.'}</p>
      {decision.outcome === 'held' ? <p>Held position. No second-ball intervention.</p> :
        decision.outcome === 'cleared' ? <p>Your team cleared the ball.</p> : (!live || shot || review) && <>
        <p>{decision.outcome === 'counter-shot' ? 'Your team broke away for a shot.' : 'The opposition got a shot from the second ball.'}</p>
        {finisher && <p>{finisher}{generated && <MadeUpTag className="ml-1" />} {ruledOut ? 'had a goal ruled out by VAR.'
          : review?.decision === 'confirmed' ? 'scored. VAR confirmed the goal.'
          : live || !shot ? 'took the shot.' : shot.goal ? 'scored.' : shot.on ? 'shot on target.' : 'shot off target.'}</p>}
      </>}
    </div>
    {!live && corners.length > 1 && <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label="Previous defensive corner" className={action} disabled={index === 0} onClick={() => setStep(index - 1)}>Previous</button>
      <span className="tabular-nums">{index + 1} of {corners.length}</span>
      <button type="button" aria-label="Next defensive corner" className={action} disabled={index === corners.length - 1} onClick={() => setStep(index + 1)}>Next</button>
    </div>}
  </section>;
}
