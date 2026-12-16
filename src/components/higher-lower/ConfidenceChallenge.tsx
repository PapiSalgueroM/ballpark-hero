import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { HomePracticeResume } from '@/components/game/HomePracticeResume';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { HigherLowerThrough } from '@/components/game/HigherLowerThrough';
import { withBingoLock } from '@/lib/playerBingoRecall';
import { holdPendingSave, safeSetItem } from '@/lib/safeStorage';
import { CONFIDENCE_ROUNDS, confidenceLedger, confidenceSaveKey, dealConfidence, unfinishedConfidence, parseConfidence, pickConfidence, type ConfidenceCard, type ConfidenceRun } from '@/lib/higherLowerConfidence';

interface Props {
  sport: string;
  resumedFromHome?: MutableRefObject<boolean>;
  metric: string;
  cards: () => ConfidenceCard[];
}

const button = 'min-h-11 rounded-lg border border-border bg-secondary px-3 py-2 text-sm font-semibold hover:border-primary focus-visible:ring-2 focus-visible:ring-primary';
const action = 'min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground';
function Rules() {
  return <div className="space-y-1 text-sm">
    <p>Pick the higher total in eight matchups. Before you pick, decide whether to use one of your two confidence boosts.</p>
    <p><strong>Regular pick:</strong> +10 right, 0 wrong. <strong>Boost:</strong> +20 right, -10 wrong.</p>
    <p>On 30 points, a boosted pick takes you to 50 if right or 20 if wrong. Equal totals earn 10 for either pick and return your boost.</p>
    <p className="text-muted-foreground">Eight right with two winning boosts scores 100. This unranked challenge saves in your browser.</p>
  </div>;
}

function readSaved(key: string) {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* Play can continue in memory. */ }
  return { raw, run: parseConfidence(raw) };
}

export function ConfidenceChallenge({ sport, metric, cards, resumedFromHome }: Props) {
  const key = confidenceSaveKey(sport);
  const [saved, setSaved] = useState(() => readSaved(key));
  const latest = useRef(saved);
  const unsaved = useRef<{ base: string | null } | null>(null);
  const retrying = useRef(false);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const { run } = saved;
  const [saveRefused, setSaveRefused] = useState(false);
  const adopt = useCallback((value: ReturnType<typeof readSaved>) => {
    latest.current = value;
    setSaved(value);
  }, []);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (!unsaved.current && (event.key === key || event.key === null)) adopt(readSaved(key));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key, adopt]);

  const write = useCallback((expected: string | null, prepare: () => { raw: string; run: ConfidenceRun } | null) => {
    let raw: string | null | undefined;
    try { raw = localStorage.getItem(key); } catch { /* Keep playing in this tab until storage returns. */ }
    if (raw !== undefined && raw !== expected) {
      unsaved.current = null;
      setSaveRefused(false);
      adopt({ raw, run: parseConfidence(raw) });
      setNotice('Another tab played on. Your latest round is here.');
      return;
    }
    const next = prepare();
    if (!next) return;
    unsaved.current = raw !== undefined && safeSetItem(key, next.raw) ? null : { base: expected };
    setSaveRefused(unsaved.current !== null);
    setNotice('');
    adopt(next);
  }, [adopt, key]);

  const retrySave = useCallback(() => {
    const pending = unsaved.current;
    const current = latest.current;
    const { raw, run } = current;
    if (!pending || raw === null || !run) return true;
    if (retrying.current) return false;
    retrying.current = true;
    withBingoLock(key, () => {
      retrying.current = false;
      if (unsaved.current === pending && latest.current === current) write(pending.base, () => ({ raw, run }));
    });
    return unsaved.current === null;
  }, [key, write]);

  useEffect(() => {
    if (saveRefused) return holdPendingSave(retrySave);
  }, [saveRefused, retrySave]);

  function commit(change: () => ConfidenceRun | null) {
    // A queued tap belongs to the screen that offered it, including across tabs.
    withBingoLock(key, () => {
      if (latest.current !== saved) return;
      write(unsaved.current ? unsaved.current.base : saved.raw, () => {
        const next = change();
        if (!next) { setNotice('There are too few checked totals for a full challenge.'); return null; }
        return next === run ? null : { raw: JSON.stringify(next), run: next };
      });
    });
  }
  const ledger = run && confidenceLedger(run);
  const done = run?.answers.length === CONFIDENCE_ROUNDS && !run.reveal;
  const index = run ? run.answers.length - Number(run.reveal) : 0;
  const pair = run?.cards.slice(index * 2, index * 2 + 2) ?? [];
  const result = run?.reveal ? ledger?.rounds[index] : null;
  return <Dialog open={open} onOpenChange={value => {
    if (value && !unsaved.current) adopt(readSaved(key));
    setOpen(value);
  }}>
    <HomePracticeResume mode="confidence" eligible={unfinishedConfidence(run)} resumedFromHome={resumedFromHome} setOpen={setOpen} />
    <DialogTrigger asChild><button type="button" className={`${button} mt-2`}>{run && !done ? 'Resume confidence challenge' : 'Confidence challenge'}</button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-md gap-3 overflow-y-auto rounded-xl p-4 sm:p-5">
      <DialogHeader className="pr-7 text-left">
        <DialogTitle>Confidence challenge</DialogTitle>
        <DialogDescription>{metric}</DialogDescription>
      </DialogHeader>
      {!run ? <><Rules /><button className={action} onClick={() => commit(() => dealConfidence(cards()))}>Play eight matchups</button></>
        : done && ledger ? <>
          <h3 className="text-lg font-bold">Final score: {ledger.score}</h3>
          <p className="text-sm">{ledger.rounds.filter(r => r.correct).length} of 8 right · {ledger.rounds.filter(r => r.spent && r.correct).length} winning boosts</p>
          <details className="text-sm"><summary className="cursor-pointer py-2 font-semibold">Round by round</summary>
            <ol className="space-y-2">{ledger.rounds.map((r, i) => <li key={i}>
              {run.cards.slice(2 * i, 2 * i + 2).map(card => <div key={card.name}>{card.name} {card.value.toLocaleString()} <HigherLowerThrough through={card.through} /></div>)}
              {' '}{r.tie ? 'Tie' : r.correct ? 'Correct' : 'Miss'}{r.spent ? ' with boost' : ''}, {r.points > 0 ? '+' : ''}{r.points}.
            </li>)}</ol>
          </details>
          <button className={action} onClick={() => commit(() => dealConfidence(cards(), run.cards))}>Deal a new challenge</button>
        </> : ledger && <>
          <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold"><span>Matchup {index + 1} of 8</span><span>{ledger.score} points</span></div>
          <div className="grid grid-cols-2 gap-2">{pair.map((card, side) => <button type="button" key={card.name}
            className={`${button} flex min-w-0 flex-col items-start gap-1 break-words p-3 text-left disabled:opacity-100`}
            disabled={run.reveal} onClick={() => commit(() => pickConfidence(run, side === 0 ? 0 : 1))}>
            <strong>{card.name}</strong><span className="text-xs font-normal text-muted-foreground">{card.clue}</span>
            {run.reveal && <><strong className="text-lg text-primary">{card.value.toLocaleString()}</strong><HigherLowerThrough through={card.through} /></>}
          </button>)}</div>
          {result ? <>
            <p role="status" className="text-sm font-semibold">{result.tie ? 'Tie. Both picks count.' : result.correct ? 'Correct.' : 'Miss.'} {result.points > 0 ? '+' : ''}{result.points} points.{result.tie && run.answers[index].boosted ? ' Boost returned.' : ''}</p>
            <button className={action} onClick={() => commit(() => ({ ...run, reveal: false }))}>{index + 1 === CONFIDENCE_ROUNDS ? 'See final score' : 'Next matchup'}</button>
          </> : <button type="button" aria-pressed={run.armed} disabled={!ledger.boosts} className={`${button} aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-60`}
            onClick={() => commit(() => ({ ...run, armed: !run.armed }))}>{run.armed ? 'Boost on (+20 / -10)' : 'Use a boost'} · {ledger.boosts} left</button>}
          <details className="text-sm"><summary className="cursor-pointer py-1 text-muted-foreground">Rules and scoring</summary><Rules /></details>
        </>}
      {notice && <p role="status" className="text-xs text-muted-foreground">{notice}</p>}
      {saveRefused && <p role="status" className="text-sm text-muted-foreground">This browser could not save. You can keep playing in this tab.</p>}
      {saveRefused && <button type="button" className={button} onClick={retrySave}>Retry save</button>}
    </DialogContent>
  </Dialog>;
}
