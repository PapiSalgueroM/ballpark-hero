import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { CalendarDays } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import {
  calendarActions, calendarDays, calendarKey, calendarStep, numberOfDraws, pitchLimits, pitchNames,
  readCalendar, relocationCost, repairCost, reserveTarget, type CalendarMove, type CalendarRun, type CalendarState,
} from '@/lib/groundshareCalendar';

const read = () => safeLocalStorage.getItem(calendarKey);
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(calendarKey, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(calendarKey, notify);
  };
}

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 font-semibold hover:border-primary focus-visible:outline-primary';
const primary = button + ' bg-primary text-primary-foreground';
const money = (n: number) => n < 0 ? '-$' + Math.abs(n) : '$' + n;
const rules = <div className="space-y-2 text-sm">
  <p>Hire out the two pitches for eight days. Keep all four home fixtures here and earn {money(reserveTarget)} after costs. Take one job each day. A booking stays open today and tomorrow, so you can let it wait while you do another job.</p>
  <p>The main pitch fits eight squads, the practice pitch fits four. Hires need a condition of 4 out of 10 to start. Each pair of squads uses one condition point, rounding up. Wet grass costs one extra point. An unused pitch recovers one point overnight.</p>
  <p>The main pitch belongs to your club on fixture days. It must reach 6 before kickoff, or the match moves to a groundshare costing {money(relocationCost)}. A home match uses three points, or four when wet. A {money(repairCost)} repair restores up to four points before kickoff.</p>
  <p>For example, six squads playing on a wet main pitch wear it down by four. Starting at 9 leaves 5, too low for tomorrow’s kickoff. Sending four squads to the practice pitch brings in a smaller fee and gives the main pitch a night to recover.</p>
</div>;

type Row = NonNullable<ReturnType<typeof calendarStep>>;
function receipt(row: Row) {
  const hire = row.hired;
  const booking = hire ? hire.name + ' used the ' + pitchNames[hire.pitch].toLowerCase() + ' for ' + hire.squads + ' of ' + hire.requested + ' squads, earning ' + money(hire.income) + '. ' : '';
  const match = row.fixture === 'home' ? 'Kickoff at home on ' + row.kickoff + '/10 grass. ' : row.fixture === 'moved' ? 'Fixture moved at ' + row.kickoff + '/10. ' : '';
  const fees = row.fee ? money(row.fee) + ' in costs. ' : '';
  const grounds = row.repaired ? pitchNames[row.repaired.pitch] + ' repair restored ' + row.repaired.restored + ' points. ' : '';
  return booking + grounds + match + fees + (row.expired.length ? 'Offer expired for ' + row.expired.join(', ') + '.' : '');
}

function Pitches({ state }: { state: CalendarState }) {
  return <div className="grid grid-cols-2 gap-2">
    {(['main', 'practice'] as const).map(pitch => <div key={pitch} className="rounded-lg border bg-muted/30 p-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <strong>{pitchNames[pitch]}</strong><span className="tabular-nums">{state[pitch]}/10</span>
      </div>
      <progress aria-label={pitchNames[pitch] + ' condition'} className="mt-1 block h-2 w-full accent-primary" value={state[pitch]} max={10} />
      <span className="text-xs text-muted-foreground">{pitchLimits[pitch]} squads fit</span>
    </div>)}
  </div>;
}

function jobLabel(move: CalendarMove, calendar: NonNullable<ReturnType<typeof readCalendar>>['calendar'], day: number) {
  if (move.job === 'rest') return 'Rest both pitches';
  if (move.job === 'repair') return 'Repair ' + pitchNames[move.pitch].toLowerCase() + ' · ' + money(repairCost);
  const offer = calendar[move.request].request!;
  const price = Math.min(offer.squads, pitchLimits[move.pitch]) * offer.fee;
  return [offer.name, pitchNames[move.pitch], money(price), ...(offer.expires === day ? ['last day'] : [])].join(' · ');
}

export default function GroundshareCalendar() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const saved = useMemo(() => readCalendar(raw), [raw]);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<{ raw: string | null; index: number } | null>(null);
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    if (pane.current) pane.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [open, raw]);
  const save = (next: CalendarRun) => {
    const commit = () => {
      if (read() !== raw) setNotice('Another tab changed the calendar. Review its latest day.');
      else if (!safeSetItem(calendarKey, JSON.stringify(next))) setNotice('Could not save this turn. You can retry the same job.');
      else setNotice('');
      window.dispatchEvent(new Event(calendarKey));
    };
    if (navigator.locks) void navigator.locks.request(calendarKey, commit).catch(() => setNotice('Could not reserve this turn. Try again.'));
    else commit();
  };
  const s = saved?.state;
  const today = saved && saved.calendar[saved.state.day];
  const actions = saved ? calendarActions(saved.calendar, saved.state) : [];
  const selected = choice && choice.raw === raw ? choice.index : -1;
  const picked = actions[selected];
  const quote = saved && picked && calendarStep(saved.calendar, saved.state, picked);
  const nextHome = saved?.calendar.find(d => d.home && d.day > saved.state.day);
  const projected = quote && nextHome ? Math.min(10, quote.next.main + nextHome.day - quote.next.day) : null;
  const last = saved && saved.history[saved.history.length - 1];
  const finished = s?.day === calendarDays;
  const start = (same = false) => {
    const draw = saved ? same ? saved.run.draw : (saved.run.draw + 1 + Math.floor(Math.random() * (numberOfDraws - 1))) % numberOfDraws : Math.floor(Math.random() * numberOfDraws);
    save({ draw, moves: [] });
  };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" ref={trigger} className={button + ' mb-3 flex w-full items-center gap-3 bg-muted/40 text-left'}>
      <CalendarDays aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
      <span><strong className="block">{finished ? 'Review Groundshare Calendar' : saved ? 'Resume Groundshare Calendar' : 'Play Groundshare Calendar'}</strong>
        <span className="block text-xs font-normal text-muted-foreground">Hire out the pitches and keep them fit for kickoff.</span></span>
    </button></DialogTrigger>
    <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-lg flex-col gap-2 overflow-hidden rounded-xl p-3 sm:p-5 [&>button:last-child]:h-11 [&>button:last-child]:w-11"
      onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}>
      <DialogTitle className="pr-12">Groundshare Calendar</DialogTitle>
      <DialogDescription className="sr-only">Book pitches around your home fixtures.</DialogDescription>
      <div ref={pane} className="min-h-0 space-y-3 overflow-y-auto px-1 pb-1 text-sm">
        <h3 tabIndex={-1} ref={heading} className="font-display text-lg font-bold">{today ? 'Day ' + (today.day + 1) + ' of 8' : finished ? 'Final ground report' : 'The groundshare contract'}</h3>
        {!saved && <>{rules}<button type="button" className={primary} onClick={() => start()}>Open an eight-day calendar</button></>}
        {s && saved && <>
          <Pitches state={s} />
          <p className="font-semibold tabular-nums">Net {money(s.net)} of {money(reserveTarget)} · Home fixtures {s.hosted}/4</p>
          {last && <p className="rounded-md border-l-2 border-primary bg-muted/40 px-2 py-1.5"><strong>Day {s.day}.</strong> {receipt(last) || 'Both pitches rested.'}</p>}
          {today && <>
            <p>{today.wet ? 'Wet grass today.' : 'Dry grass today.'} {today.home ? 'Home fixture. The main pitch needs 6/10 before kickoff.' : 'Both pitches are free of home fixtures.'}</p>
            {(s.main < 4 || s.practice < 4) && <p className="text-muted-foreground">A pitch below 4/10 needs to recover before it can take a hire.</p>}
            <label className="block font-semibold">Today's ground work
              <select className="mt-1 block min-h-11 w-full min-w-0 rounded-md border bg-background px-2 text-sm" value={picked ? selected : ''} onChange={e => setChoice({ raw, index: Number(e.target.value) })}>
                <option disabled value="">Choose a job</option>
                {actions.map((a, i) => <option key={i} value={i}>{jobLabel(a, saved.calendar, s.day)}</option>)}
              </select>
            </label>
            {quote && <section aria-label="Ground work forecast" aria-live="polite" className="space-y-1 rounded-md bg-muted p-2">
              <strong>If you confirm</strong><p>{receipt(quote) || 'Both pitches rest.'}</p>
              <p>By morning the main pitch is {quote.next.main}/10 and practice is {quote.next.practice}/10. Net {money(quote.next.net)}.</p>
              {nextHome && projected !== null && <p>If the main pitch rests until day {nextHome.day + 1}, kickoff is at {projected}/10. {projected >= 6 ? 'The fixture can stay here.' : 'It needs a repair to stay here.'}</p>}
            </section>}
          </>}
          {finished && <>
            <p className="font-bold">{s.hosted === 4 && s.net >= reserveTarget ? 'Contract won.' : 'Contract missed.'} You kept {s.hosted} of 4 fixtures at home. Final net income was {money(s.net)} against a {money(reserveTarget)} target.</p>
            <div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={() => start(true)}>Replay this calendar</button><button type="button" className={button} onClick={() => start()}>Draw another calendar</button></div>
          </>}
          <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Eight-day fixture and hire diary</summary>
            <ol className="space-y-2">{saved.calendar.map(d => <li key={d.day}><strong>Day {d.day + 1} · {d.wet ? 'Wet' : 'Dry'} · {d.home ? 'Home fixture' : 'Open pitch'}</strong>
              {d.request && <div>{d.request.name} · {d.request.squads} squads at {money(d.request.fee)} each · books through day {d.request.expires + 1}</div>}
              {saved.history[d.day] && <div>{receipt(saved.history[d.day]) || 'Both pitches rested.'}</div>}</li>)}</ol>
          </details>
          <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">? Rules and example</summary>{rules}</details>
        </>}
        {notice && <p role="alert">{notice}</p>}
        {open && <div data-dukb-help-cookie-choices="" className="empty:hidden" />}
      </div>
      {saved && today && <button type="button" className={primary + ' w-full shrink-0 disabled:opacity-50'}
        disabled={!picked} onClick={() => picked && save({ ...saved.run, moves: [...saved.run.moves, picked] })}>
        Confirm day {today.day + 1}
      </button>}
    </DialogContent>
  </Dialog>;
}
