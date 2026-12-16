import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { HomePracticeResume } from '@/components/game/HomePracticeResume';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { withBingoLock } from '@/lib/playerBingoRecall';
import { holdPendingSave, safeSetItem } from '@/lib/safeStorage';
import { advanceShortlist, canBuyClue, dealShortlist, playShortlist, readShortlist, scoutBudget, scoutCosts, scoutCredits, scoutField, shortlistSaveKey, unfinishedShortlist, type ScoutFacts, type ScoutPlayer, type ScoutRun } from '@/lib/careerShortlist';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50';
const action = 'min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground';
const rules = <div className="space-y-2 text-sm text-muted-foreground">
  <p>Identify three mystery players. Each shortlist has six names and one free clue. Spend up to six credits across all three cases. You get one pick per case.</p>
  <p>Clues cost one, two or three credits. Spend three on a detailed clue in case one and you have three for the last two cases. A clue shared by every remaining candidate stays closed.</p>
  <p>Try to get all three right, then beat your total of unspent credits. This is unranked practice.</p>
</div>;

interface Props { sport: string; resumedFromHome?: MutableRefObject<boolean>; labels: ScoutFacts; players: () => ScoutPlayer[] }
const readRaw = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

export function CareerShortlist({ sport, labels, players, resumedFromHome }: Props) {
  const key = shortlistSaveKey(sport);
  const [raw, setRaw] = useState(() => readRaw(key));
  const latest = useRef(raw);
  const unsaved = useRef<{ base: string | null } | null>(null);
  const retrying = useRef(false);
  const run = readShortlist(raw);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const index = run?.stage ?? 0;
  const card = run?.cases[index];
  const target = card?.names[card.answer];
  const guessed = card?.pick === undefined ? null : card.names[card.pick];
  const difference = target && guessed ? target.facts.findIndex((fact, i) => fact !== guessed.facts[i]) : -1;
  const credits = run ? scoutCredits(run) : scoutBudget;
  const complete = run?.stage === 3;
  const started = Boolean(run);
  const picked = card?.pick !== undefined;
  const [saveRefused, setSaveRefused] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (body.current) body.current.scrollTop = 0;
    (result.current ?? heading.current)?.focus({ preventScroll: true });
  }, [open, started, index, picked]);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (unsaved.current || (event.key !== key && event.key !== null)) return;
      latest.current = readRaw(key);
      setRaw(latest.current);
      setSelected(null);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);

  const commit = useCallback((written: string, expected: string | null, clearSelected: boolean) => {
    let stored: string | null | undefined;
    try { stored = localStorage.getItem(key); } catch { /* Keep the in-tab choices until storage can be read. */ }
    if (stored !== undefined && stored !== expected) {
      unsaved.current = null;
      setSaveRefused(false);
      latest.current = stored;
      setRaw(stored);
      setSelected(null);
      setNotice('Your shortlist changed in another tab. The latest case is open.');
      return;
    }
    unsaved.current = stored !== undefined && safeSetItem(key, written) ? null : { base: expected };
    latest.current = written;
    setRaw(written);
    if (clearSelected) setSelected(null);
    setSaveRefused(unsaved.current !== null);
    setNotice('');
  }, [key]);

  const retrySave = useCallback(() => {
    const pending = unsaved.current;
    const written = latest.current;
    if (!pending || written === null) return true;
    if (retrying.current) return false;
    retrying.current = true;
    withBingoLock(key, () => {
      retrying.current = false;
      if (unsaved.current === pending && latest.current === written) commit(written, pending.base, false);
    });
    return unsaved.current === null;
  }, [commit, key]);

  useEffect(() => {
    if (saveRefused) return holdPendingSave(retrySave);
  }, [saveRefused, retrySave]);

  function save(next: ScoutRun) {
    if (next === run) return;
    withBingoLock(key, () => {
      if (latest.current === raw) commit(JSON.stringify(next), unsaved.current ? unsaved.current.base : raw, true);
    });
  }
  const newRun = () => save(dealShortlist(players(), Math.floor(Math.random() * 0x100000000), run));
  return <Dialog open={open} onOpenChange={value => {
    if (value && !unsaved.current) { latest.current = readRaw(key); setRaw(latest.current); setSelected(null); setNotice(''); }
    setOpen(value);
  }}>
    <HomePracticeResume mode="shortlist" eligible={unfinishedShortlist(run)} resumedFromHome={resumedFromHome} setOpen={setOpen} />
    <DialogTrigger asChild><button type="button" className={button}>{run && !complete ? 'Resume Scout’s Shortlist' : 'Scout’s Shortlist'}</button></DialogTrigger>
    <DialogContent className="flex max-h-[90dvh] w-[calc(100%_-_1rem)] max-w-md flex-col gap-3 rounded-xl p-4 sm:p-5 [&>button:last-child]:right-1 [&>button:last-child]:top-1 [&>button:last-child]:flex [&>button:last-child]:min-h-11 [&>button:last-child]:min-w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center"
      onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus({ preventScroll: true }); }}>
      <DialogTitle ref={heading} tabIndex={-1} className="pr-12">Scout’s Shortlist</DialogTitle>
      <DialogDescription>{card ? `Case ${index + 1} of 3 · ${credits} scout credits left` : complete ? 'Scouting report' : 'Three mystery players. One scouting budget.'}</DialogDescription>
      <div ref={body} className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain px-1 pb-1">
      {!run && <>{rules}<button type="button" className={action} onClick={newRun}>Open the first case</button></>}
      {run && card && target && <>
        <dl className="space-y-1 rounded-lg bg-muted/40 p-3 text-sm">
          {[0, ...card.bought].map(clue => scoutField(card, clue)).map(field => <div key={field}><dt className="text-xs text-muted-foreground">{labels[field]}</dt><dd className="font-semibold">{target.facts[field]}</dd></div>)}
        </dl>
        {card.pick === undefined ? <>
          <div role="group" aria-label="Buy a clue" className="grid grid-cols-3 gap-1">
            {[1, 2, 3].map(clue => <button key={clue} type="button" className={button}
              disabled={credits < scoutCosts[clue] || !canBuyClue(card, clue)} onClick={() => save(playShortlist(run, index, { buy: clue }))}>
              {labels[scoutField(card, clue)]}<span className="block text-xs font-normal">{card.bought.includes(clue) ? 'Opened' : !canBuyClue(card, clue) ? 'Shared clue' : `${scoutCosts[clue]} ${scoutCosts[clue] === 1 ? 'credit' : 'credits'}`}</span>
            </button>)}
          </div>
          <div role="group" aria-label="Choose your player" className="grid grid-cols-2 gap-2">{card.names.map((player, pick) =>
            <button type="button" key={player.name} aria-pressed={selected === pick} className={button + ' aria-pressed:border-primary aria-pressed:bg-primary/10'} onClick={() => setSelected(pick)}>{player.name}</button>)}</div>
          <button type="button" className={action + ' disabled:opacity-50'} disabled={selected === null} onClick={() => {
            if (selected !== null) save(playShortlist(run, index, { pick: selected }));
          }}>{selected === null ? 'Lock your pick' : `Lock in ${card.names[selected].name}`}</button>
        </> : <>
          <p ref={result} tabIndex={-1} role="status" className="text-sm"><strong>{card.pick === card.answer ? 'Correct.' : `You picked ${card.names[card.pick].name}.`}</strong> The player was {target.name}.</p>
          {guessed && difference >= 0 && <div className="rounded-lg bg-muted/40 p-3 text-sm">
            <h3 className="mb-1 font-semibold">{labels[difference]}</h3>
            <p>{target.name} · {target.facts[difference]}</p><p>{guessed.name} · {guessed.facts[difference]}</p>
          </div>}
          <button type="button" className={action} onClick={() => save(advanceShortlist(run))}>{index === 2 ? 'See the scouting report' : 'Open the next case'}</button>
        </>}
      </>}
      {run && complete && !card && <>
        <p className="font-semibold">{run.cases.filter(c => c.pick === c.answer).length} of 3 identified · {credits} credits left</p>
        {run.best && <p className="text-xs text-muted-foreground">Personal best · {run.best.correct} of 3 with {run.best.credits} credits left</p>}
        <ol className="space-y-2 text-sm">{run.cases.map((c, i) => <li key={i}>
          <strong>{c.names[c.answer].name}</strong> · {c.pick === c.answer ? 'Correct pick' : `You picked ${c.names[c.pick!].name}`}
          <span className="block text-xs text-muted-foreground">{[0, ...c.bought].map(clue => labels[scoutField(c, clue)]).join(' · ')}</span>
        </li>)}</ol>
        <button type="button" className={action} onClick={newRun}>Deal three new cases</button>
      </>}
      {run && <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">? Rules and example</summary>{rules}</details>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {saveRefused && <p role="status" className="text-sm text-muted-foreground">Playing in this tab. Your browser could not save these choices for your next visit.</p>}
      {saveRefused && <button type="button" className={button} onClick={retrySave}>Retry save</button>}
      </div>
    </DialogContent>
  </Dialog>;
}
