import { useLayoutEffect, useRef, useState } from 'react';
import { isLateEqualizerReceipt, LATE_EQUALIZER_FIRST, LATE_EQUALIZER_LAST } from '@/lib/clubManagerLateEqualizer';
import type { LateEqualizerChoice, LateEqualizerPlan, LateEqualizerTrigger } from '@/lib/clubManagerLateEqualizer';

const choiceLabels: Record<LateEqualizerChoice, string> = {
  hold: 'Protect the point',
  chase: 'Chase a winner',
  keep: 'Keep current setup',
};

const buttonStyle = 'min-h-11 rounded-md border border-border px-3 py-2 text-sm font-medium hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

export function LateEqualizerPicker({ plan, onChange }: {
  plan: LateEqualizerPlan | null;
  onChange: (plan: LateEqualizerPlan | null) => void;
}) {
  const [decision, setDecision] = useState<LateEqualizerPlan['decision']>('ask');
  const [fallback, setFallback] = useState<LateEqualizerPlan['fallback']>('hold');
  return (
    <details className="rounded-lg border border-border bg-card" data-cm-late-equalizer-plan>
      <summary className="flex min-h-11 cursor-pointer list-item content-center px-3 py-2 text-sm font-semibold">
        Late equalizer response{plan ? ' · Set' : ''}
      </summary>
      <div className="space-y-3 px-3 pb-3 text-sm">
        <p className="text-muted-foreground">
          If they level a match you were leading between {LATE_EQUALIZER_FIRST} and {LATE_EQUALIZER_LAST} minutes, change mentality for the rest of this match.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="min-w-0">
            In Play Live
            <select className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-2"
              value={decision} onChange={event => setDecision(event.target.value === 'auto' ? 'auto' : 'ask')}>
              <option value="ask">Ask me if they equalize</option>
              <option value="auto">Apply my response automatically</option>
            </select>
          </label>
          <label className="min-w-0">
            Automatic response
            <select className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-2"
              value={fallback} onChange={event => setFallback(event.target.value === 'chase' ? 'chase' : 'hold')}>
              <option value="hold">{choiceLabels.hold}</option>
              <option value="chase">{choiceLabels.chase}</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          For example, at 1-1 after 72 minutes, protect the point to defend deeper, or chase a winner and leave more room for a counter.
          Quick Sim always uses the automatic response.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonStyle} onClick={() => onChange({ version: 1, decision, fallback })}>
            {plan ? 'Update response' : 'Set response'}
          </button>
          {plan && <button type="button" className={buttonStyle} onClick={() => onChange(null)}>Clear response</button>}
        </div>
      </div>
    </details>
  );
}

export function LateEqualizerPrompt({ trigger, onChoose }: {
  trigger: LateEqualizerTrigger;
  onChoose: (choice: LateEqualizerChoice) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return (
    <section className="space-y-2 rounded-lg border border-border bg-card p-3" data-cm-late-equalizer-decision>
      <h3 className="text-sm font-semibold" tabIndex={-1} ref={heading}>They equalized</h3>
      <p className="text-xs text-muted-foreground">{trigger.minute}′ · {trigger.goals}-{trigger.goals}. Choose how to finish this match.</p>
      <div className="grid gap-2">
        {(['hold', 'chase', 'keep'] as const).map(choice =>
          <button key={choice} type="button" className={buttonStyle} onClick={() => onChoose(choice)}>{choiceLabels[choice]}</button>
        )}
      </div>
    </section>
  );
}

export function LateEqualizerReport({ receipt }: { receipt: unknown }) {
  if (!isLateEqualizerReceipt(receipt)) return null;
  let copy = 'The opposition never drew level while you were leading between 60 and 85 minutes.';
  if (receipt.status !== 'not-triggered') {
    const moment = `${receipt.minute}′ · ${receipt.goals}-${receipt.goals}.`;
    if (receipt.status === 'used') copy = `${moment} ${choiceLabels[receipt.choice]}. Mentality changed from ${receipt.before} to ${receipt.after} for this match.`;
    else if (receipt.status === 'already-set') copy = `${moment} ${choiceLabels[receipt.choice]}. You were already playing ${receipt.after}.`;
    else copy = `${moment} You kept your ${receipt.before} setup.`;
  }
  return (
    <div className="mt-3 rounded-lg border border-border p-2 text-xs" data-cm-late-equalizer-report>
      <p className="font-semibold">Late equalizer response</p>
      <p className="mt-1 text-muted-foreground">{copy}</p>
    </div>
  );
}
