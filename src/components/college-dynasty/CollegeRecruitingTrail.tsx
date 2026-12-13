import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import {
  BAND_MIN, HOURS, OFF_BOARD, PRIORITY_LABEL, RECRUIT_PRIORITIES, hoursOf, signeesOf,
  type RecruitPriority, type RecruitingTrail, type TrailAction, type TrailActionKind, type TrailRecruit, type TrailWeekResult,
} from '@/lib/collegeRecruiting';

export interface CollegeRecruitingTrailProps {
  trail: RecruitingTrail;
  schoolName: (id: string) => string;
  result?: TrailWeekResult | null;
  trait?: (recruit: TrailRecruit) => ReactNode;
  onAdvance: (actions: TrailAction[]) => boolean | Promise<boolean>;
  disabled?: boolean;
}

const ACTION_NAME: Record<TrailActionKind, string> = {
  evaluate: 'Evaluation', contact: 'Contact', pitch: 'Pitch', visit: 'Visit', nil: 'NIL offer',
};
const INPUT = 'mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-xs text-foreground';
const points = (n: number) => Number(n.toFixed(1));

function prospectStatus(recruit: TrailRecruit, mine: string, schoolName: (id: string) => string) {
  if (recruit.signedWith === OFF_BOARD) return 'Signed elsewhere';
  if (recruit.signedWith) return `Signed with ${recruit.signedWith === mine ? 'you' : schoolName(recruit.signedWith)}`;
  if (recruit.committedTo) return `Committed to ${recruit.committedTo === mine ? 'you' : schoolName(recruit.committedTo)}`;
  return 'Undecided';
}

function WeekResults({ result, week }: { result: TrailWeekResult; week: number }) {
  return (
    <div role="status" aria-label="Last recruiting week" className="space-y-1 rounded-xl border border-border bg-secondary/40 p-3 text-xs">
      <p className="font-semibold">Week {week} results · {result.spent} {result.spent === 1 ? 'hour' : 'hours'} used</p>
      {result.refused > 0 && <p>{result.refused} {result.refused === 1 ? 'action was' : 'actions were'} refused.</p>}
      {result.notes.length > 0 ? (
        <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
          {result.notes.map((note, index) => <li key={`${index}:${note}`}>{note}</li>)}
        </ul>
      ) : <p className="text-muted-foreground">No commitments changed for your program this week.</p>}
    </div>
  );
}

function SigningReceipt({ trail, trait }: Pick<CollegeRecruitingTrailProps, 'trail' | 'trait'>) {
  const signees = signeesOf(trail, trail.mySchool);
  return (
    <section aria-label="Signing day results" className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3">
      <h3 className="font-display text-base font-bold">Signing day results</h3>
      <p className="text-xs text-muted-foreground">
        {signees.length} of {trail.classCap} signed · {trail.nilPaid} NIL points paid · {trail.nilLeft} NIL points left
      </p>
      {signees.length > 0 ? (
        <ul aria-label="Your signees" className="grid gap-1.5 sm:grid-cols-2">
          {signees.map(recruit => (
            <li key={recruit.id} className="rounded-lg bg-card px-3 py-2 text-xs">
              <p className="font-semibold">{recruit.name}</p>
              <p className="text-muted-foreground">{recruit.pos} · {recruit.stars} stars · {recruit.trueOvr} OVR · {recruit.nilOffer} NIL</p>
              {trait?.(recruit)}
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-muted-foreground">Your program signed no players in this window.</p>}
    </section>
  );
}

interface ProspectProps {
  recruit: TrailRecruit;
  trail: RecruitingTrail;
  schoolName: CollegeRecruitingTrailProps['schoolName'];
  trait?: CollegeRecruitingTrailProps['trait'];
  actions: TrailAction[];
  hoursLeft: number;
  visitsLeft: number;
  nilLeft: number;
  disabled: boolean;
  onQueue: (action: TrailAction) => void;
}

function Prospect({ recruit, trail, schoolName, trait, actions, hoursLeft, visitsLeft, nilLeft, disabled, onQueue }: ProspectProps) {
  const [priority, setPriority] = useState<RecruitPriority>('playing-time');
  const [enteredAmount, setEnteredAmount] = useState<string | null>(null);
  const queued = (kind: TrailActionKind) => actions.find(action => action.kind === kind && action.recruitId === recruit.id);
  const pitch = queued('pitch');
  const offer = queued('nil');
  const amountText = enteredAmount ?? String(Math.max(0, Math.min(recruit.nilAsk, nilLeft)));
  const amount = Number(amountText);
  const status = prospectStatus(recruit, trail.mySchool, schoolName);
  const priorities = recruit.priorities.slice(0, recruit.known);
  const interest = Object.entries(recruit.interest).sort(([a, av], [b, bv]) => bv - av || (a < b ? -1 : 1));
  function actionButton(kind: TrailActionKind, blocked = false, extra?: Pick<TrailAction, 'priority' | 'amount'>) {
    const queuedAction = queued(kind);
    const actionName = ACTION_NAME[kind];
    const label = kind === 'nil' ? actionName : actionName.toLowerCase();
    return (
      <Button type="button" variant="outline" className="min-h-11 w-full px-2 text-xs" aria-label={`Queue ${label}`}
        disabled={disabled || !!queuedAction || blocked || hoursLeft < HOURS[kind]}
        onClick={() => onQueue({ kind, recruitId: recruit.id, ...extra })}>
        {queuedAction ? `${actionName} queued` : `${actionName} · ${HOURS[kind]}h`}
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold">{recruit.name}</h3>
          <p className="text-xs text-muted-foreground">{recruit.pos} · {recruit.stars} stars{recruit.home ? ` · ${recruit.home}` : ''}</p>
          {trait && (recruit.hi - recruit.lo <= 4 ? trait(recruit) : <p className="text-xs text-muted-foreground">Evaluate this prospect to learn their trait.</p>)}
        </div>
        <div className="space-y-0.5 text-right text-xs">
          <p className="font-semibold">{recruit.lo === recruit.hi ? recruit.lo : `${recruit.lo} to ${recruit.hi}`} OVR</p>
          <p className="text-muted-foreground">{status}</p>
        </div>
      </div>
      <div className="grid gap-2 rounded-lg bg-card p-2 text-xs sm:grid-cols-2">
        <div>
          <p className="font-semibold">Prospect priorities</p>
          {priorities.length === 0 ? <p className="text-muted-foreground">Contact this prospect to learn what matters to them.</p> : (
            <ol aria-label="Discovered priorities" className="list-decimal pl-4 text-muted-foreground">
              {priorities.map(item => <li key={item}>{PRIORITY_LABEL[item]}</li>)}
            </ol>
          )}
        </div>
        <details>
          <summary className="flex min-h-8 cursor-pointer flex-wrap items-center gap-x-1 font-semibold">
            Interest in your program · {points(recruit.interest[trail.mySchool] ?? 0)} pts
          </summary>
          <ul aria-label="Interest by school" className="space-y-1 text-muted-foreground">
            {interest.map(([id, value]) => <li key={id}>{schoolName(id)} · {points(value)} pts</li>)}
          </ul>
        </details>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {actionButton('evaluate', recruit.hi - recruit.lo <= 2 * BAND_MIN)}
        {actionButton('contact')}
        {actionButton('visit', recruit.visited || visitsLeft <= 0)}
      </div>
      {recruit.visited && <p className="text-xs text-muted-foreground">Official visit completed.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <label className="min-w-0 text-xs font-semibold">
          Pitch topic
          <select className={INPUT} value={pitch?.priority ?? priority} disabled={disabled || !!pitch}
            onChange={event => setPriority(event.target.value as RecruitPriority)}>
            {RECRUIT_PRIORITIES.map(item => <option key={item} value={item}>{PRIORITY_LABEL[item]}</option>)}
          </select>
        </label>
        {actionButton('pitch', false, { priority })}
        <label className="min-w-0 text-xs font-semibold">
          NIL offer amount
          <input type="number" inputMode="numeric" className={INPUT} min={1} max={Math.max(0, nilLeft)} step={1}
            value={offer?.amount ?? (recruit.nilOffer || amountText)} disabled={disabled || !!offer || recruit.nilOffer > 0}
            onChange={event => setEnteredAmount(event.target.value)} />
        </label>
        {actionButton('nil', recruit.nilOffer > 0 || !Number.isInteger(amount) || amount <= 0 || amount > nilLeft, { amount })}
      </div>
      <p className="text-xs text-muted-foreground">Asks {recruit.nilAsk} NIL{recruit.nilOffer > 0 ? ` · Your standing offer is ${recruit.nilOffer}` : ''}.</p>
    </div>
  );
}

export function CollegeRecruitingTrail(props: CollegeRecruitingTrailProps) {
  const { trail } = props;
  return <RecruitingWindow key={`${trail.sport}:${trail.phase}:${trail.mySchool}:${trail.season}`} {...props} />;
}

function RecruitingWindow({ trail, schoolName, result, trait, onAdvance, disabled = false }: CollegeRecruitingTrailProps) {
  const heading = useId();
  const [position, setPosition] = useState('');
  const [minimumStars, setMinimumStars] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ week: number; actions: TrailAction[] } | null>(null);
  const plan = draft?.week === trail.week ? draft.actions : [];
  const setPlan = (update: (actions: TrailAction[]) => TrailAction[]) => setDraft(current => ({
    week: trail.week,
    actions: update(current?.week === trail.week ? current.actions : []),
  }));
  const [busy, setBusy] = useState(false);
  const [failedWeek, setFailedWeek] = useState<number | null>(null);
  const advancing = useRef(false);
  const resultRef = useRevealScroll<HTMLDivElement>(trail.week);
  const positions = [...new Set(trail.recruits.map(recruit => recruit.pos))];
  const matches = trail.recruits.filter(recruit => (!position || recruit.pos === position) && recruit.stars >= Number(minimumStars));
  const selected = matches.find(recruit => recruit.id === selectedId) ?? matches[0];
  const byId = new Map(trail.recruits.map(recruit => [recruit.id, recruit]));
  const recruitLabel = (recruit: TrailRecruit) => {
    const namesakes = trail.recruits.filter(other => other.name === recruit.name);
    if (namesakes.length < 2) return recruit.name;
    const number = namesakes.findIndex(other => other.id === recruit.id) + 1;
    return `${recruit.name}, ${recruit.pos}, ${recruit.stars} stars, prospect ${number} of ${namesakes.length}`;
  };
  const hoursLeft = trail.hoursPerWeek - hoursOf(plan);
  const visitsLeft = trail.visitsLeft - plan.filter(action => action.kind === 'visit').length;
  const nilLeft = trail.nilLeft - plan.reduce((total, action) => total + (action.kind === 'nil' ? action.amount ?? 0 : 0), 0);
  const planFits = hoursLeft >= 0 && visitsLeft >= 0 && nilLeft >= 0;
  const locked = disabled || busy;

  async function runWeek() {
    if (disabled || advancing.current || !planFits) return;
    advancing.current = true;
    setBusy(true);
    setFailedWeek(null);
    try {
      if (await onAdvance(plan)) setDraft(current => current?.week === trail.week ? null : current);
      else setFailedWeek(trail.week);
    } catch {
      setFailedWeek(trail.week);
    } finally {
      advancing.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={heading} className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
      <header className="space-y-1">
        <h2 id={heading} className="font-display text-lg font-bold">{trail.phase === 'portal' ? 'Transfer portal' : 'Recruiting trail'}</h2>
        {!trail.done && <p className="text-xs text-muted-foreground">
          {trail.season} class · Week {trail.week + 1} of {trail.weeks} · {trail.commits[trail.mySchool] ?? 0} of {trail.classCap} spots committed
        </p>}
      </header>
      {trail.done ? <div ref={resultRef} className="space-y-2">
        <SigningReceipt trail={trail} trait={trait} />
        {result && <WeekResults result={result} week={trail.week} />}
      </div> : <>
        <div className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-secondary/60 p-2 text-xs font-semibold" role="status" aria-label="Recruiting resources">
          <span>{Math.max(0, hoursLeft)} of {trail.hoursPerWeek} hours left</span>
          <span>{Math.max(0, visitsLeft)} {visitsLeft === 1 ? 'visit' : 'visits'} left</span>
          <span>{Math.max(0, nilLeft)} NIL points left</span>
        </div>
        <details className="text-xs text-muted-foreground">
          <summary className="min-h-8 cursor-pointer py-2 font-semibold">Recruiting rules</summary>
          <p>Contact reveals one priority, evaluation narrows the rating range, and a pitch works best when the topic fits the prospect. You get one official visit and one standing NIL offer per prospect. Offers reserve NIL until signing day. Unused hours reset each week.</p>
        </details>
        <div className="grid gap-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(0,2fr)]">
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0 text-xs font-semibold">Position
                <select className={INPUT} value={position} onChange={event => setPosition(event.target.value)}>
                  <option value="">All positions</option>
                  {positions.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-xs font-semibold">Minimum stars
                <select className={INPUT} value={minimumStars} onChange={event => setMinimumStars(event.target.value)}>
                  <option value="">Any stars</option>
                  {[3, 4, 5].map(value => <option key={value} value={value}>{value}+ stars</option>)}
                </select>
              </label>
            </div>
            {matches.length > 0 ? (
              <ul aria-label="Prospects" className="max-h-44 space-y-1 overflow-y-auto pr-1 sm:max-h-80">
                {matches.map(recruit => (
                  <li key={recruit.id}>
                    <button type="button" aria-label={`Open ${recruitLabel(recruit)}`} aria-pressed={selected?.id === recruit.id}
                      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border px-2 py-1 text-left text-xs hover:bg-secondary aria-pressed:border-primary aria-pressed:bg-secondary"
                      onClick={() => setSelectedId(recruit.id)}>
                      <span className="min-w-0">
                        <span className="block break-words font-semibold">{recruit.name}</span>
                        <span className="text-muted-foreground">{prospectStatus(recruit, trail.mySchool, schoolName)}</span>
                      </span>
                      <span className="shrink-0 text-muted-foreground">{recruit.pos} · {recruit.stars}★</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-muted-foreground">{trail.recruits.length ? 'No prospects match those filters.' : 'No prospects are available this week.'}</p>}
          </div>
          {selected && <Prospect key={selected.id} recruit={selected} trail={trail} schoolName={schoolName} trait={trait} actions={plan}
            hoursLeft={hoursLeft} visitsLeft={visitsLeft} nilLeft={nilLeft} disabled={locked}
            onQueue={action => setPlan(current => [...current, action])} />}
        </div>
        {plan.length > 0 && (
          <ul aria-label="Queued actions" className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-border px-2 py-1 text-xs">
            {plan.map((action, index) => {
              const recruit = byId.get(action.recruitId);
              const name = recruit ? recruitLabel(recruit) : action.recruitId;
              const type = ACTION_NAME[action.kind];
              return (
                <li key={`${action.recruitId}:${action.kind}`} className="flex items-center justify-between gap-2">
                  <span>{name} · {type}{action.priority ? `: ${PRIORITY_LABEL[action.priority]}` : ''}{action.amount ? `: ${action.amount}` : ''} · {HOURS[action.kind]}h</span>
                  <Button type="button" size="sm" variant="ghost" className="min-h-11" disabled={locked}
                    aria-label={`Remove ${type} for ${name}`} onClick={() => setPlan(current => current.filter((_, i) => i !== index))}>Remove</Button>
                </li>
              );
            })}
          </ul>
        )}
        {!planFits && <p className="text-xs text-muted-foreground">Remove queued actions until your plan fits your hours, visits and NIL budget.</p>}
        {failedWeek === trail.week && <p role="alert" className="text-xs text-destructive">The recruiting week could not be saved. Your plan is still queued.</p>}
        <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={locked || !planFits} onClick={() => void runWeek()}>
          {busy ? 'Saving week…' : trail.week + 1 === trail.weeks ? 'Run signing week' : 'Run recruiting week'}
        </Button>
        <div ref={resultRef}>{result && <WeekResults result={result} week={trail.week} />}</div>
      </>}
    </section>
  );
}
