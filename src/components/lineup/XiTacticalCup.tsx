import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { loadBuildXiDraft } from '@/lib/buildXiResult';
import { safeLocalStorage } from '@/lib/safeStorage';
import { adjustments, callRoute, coachHalf, CUP_KEY, cupMatchReport, cupOpponents, cupSquadId, defensivePair, preparations, readCup, routes, routeSupport, startCup, wideDuty, type Adjustment, type CupRoute, type Preparation, type TacticalCup } from '@/lib/xiTacticalCup';
import type { FilledSlot, Formation } from '@/types/lineupBuilder';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-left text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary';
const routeKeys = Object.keys(routes) as CupRoute[];
const adjustmentNotes: Record<Adjustment, string> = {
  runner: 'Add two attacks for each side before the defence closes down passes.',
  steady: 'Keep the same level of risk.',
  cover: 'Remove two attacks for each side, down to one before your defensive assignment.',
};

const count = (n: number, noun: string) => n + ' ' + noun + (n === 1 ? '' : 's');

function DefenceReport({ report, fullTime = false }: { report: ReturnType<typeof cupMatchReport>; fullTime?: boolean }) {
  const halves = fullTime && report.second ? [report.first, report.second] : [report.first];
  const sum = (read: (half: typeof report.first) => number) => halves.reduce((total, half) => total + read(half), 0);
  const cutbacks = sum(h => h.shots.cutback);
  const through = sum(h => h.shots.through);
  const flank = report.preparation === 'flank';
  return <p className="text-sm text-muted-foreground" data-cup-defence-report>
    Shots conceded: {count(cutbacks, 'cutback')}, {count(through, 'through ball')}.
    {report.pair && <> {report.pair.partner.playerName} and {report.pair.back.playerName} cut out {count(sum(h => h.stopped), flank ? 'cutback' : 'through ball')}.
      {' '}{flank ? 'Leaving the central runner free' : 'Giving the wide player room for a cutback'} led to {count(halves.length, 'shot')} and {count(sum(h => Number(h.exposedGoal)), 'goal')}.</>}
  </p>;
}

function CupRules() {
  return <div className="space-y-2 text-sm text-muted-foreground">
    <p>Face three fictional opponents with this XI. A win earns 3 points, a draw earns 1. Take 6 points to win the cup.</p>
    <p>Pick where to attack. Having enough players in those slots adds a chance. Two players recorded in their exact roles add another. You can move a wide player into midfield for one match. An open route adds two chances and a crowded route costs one. At halftime, choose how much space to leave the other side.</p>
    <p>Example: Overlapping Backs look for cutbacks. Double up with your left-sided player and a centre-back to cut out one per half, or two if both occupy exact recorded roles. The central runner gets one free shot per half. Screening through balls leaves a cutback instead. Keeping the starting assignments leaves every chance as drawn.</p>
    <p>Each shot has a 28% chance of a goal. A defensive assignment stays in place after halftime and resets for the next opponent.</p>
    <p>Your cup saves on this device. Replay the draw to try another call with the same match rolls. These matches leave your draft and league report intact.</p>
  </div>;
}

export function XiTacticalCup({ formation, slots }: { formation: Formation; slots: FilledSlot[] }) {
  const squad = cupSquadId(formation, slots);
  const [raw, setRaw] = useState(() => safeLocalStorage.getItem(CUP_KEY));
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const stage = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const cup = readCup(raw, squad);
  const reports = cup?.matches.map((_, i) => cupMatchReport(cup, i, slots)) ?? [];
  const finished = reports.filter(report => report.second);
  const last = finished[finished.length - 1];
  const current = reports[finished.length];
  const complete = finished.length === 3;
  const opponent = cup && !complete ? cupOpponents(cup.seed)[finished.length] : null;
  const duty = wideDuty(slots, !!cup?.tuckIn);
  const pair = cup?.preparation && defensivePair(duty.slots, cup.preparation);
  const points = finished.reduce((sum, report) => sum + report.points, 0);
  const label = !cup ? 'Play Tactical Cup' : complete ? 'Review Tactical Cup' : 'Resume Tactical Cup';

  useEffect(() => {
    const restore = (event: StorageEvent) => {
      if (event.key === CUP_KEY || event.key === null) setRaw(safeLocalStorage.getItem(CUP_KEY));
    };
    window.addEventListener('storage', restore);
    return () => window.removeEventListener('storage', restore);
  }, []);

  useEffect(() => {
    if (focusNext.current) stage.current?.focus();
    focusNext.current = false;
  }, [raw]);

  function commit(next: TacticalCup) {
    const stored = loadBuildXiDraft().draft;
    if (!stored || cupSquadId(stored.formation, [...stored.slots].sort(([a], [b]) => a - b).map(([, slot]) => slot)) !== squad) {
      setNotice('Your XI changed in another tab. Reopen the draft to use its current squad.');
      return;
    }
    const latest = safeLocalStorage.getItem(CUP_KEY);
    if (latest !== raw) {
      setRaw(latest);
      setNotice('The cup changed in another tab. Your latest position is shown.');
      return;
    }
    const written = JSON.stringify(next);
    safeLocalStorage.setItem(CUP_KEY, written);
    focusNext.current = next.matches !== cup?.matches;
    setNotice('');
    setRaw(written);
  }

  async function save(next: TacticalCup) {
    if (!navigator.locks) { commit(next); return; }
    let entered = false;
    try {
      await navigator.locks.request(CUP_KEY, () => { entered = true; commit(next); });
    } catch (error) {
      if (entered) throw error;
      commit(next);
    }
  }

  return <div className="mx-auto mb-4 max-w-xl rounded-xl border border-border bg-card px-4 py-3">
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (value) { setRaw(safeLocalStorage.getItem(CUP_KEY)); setNotice(''); } }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-semibold">Tactical Cup</p><p className="text-sm text-muted-foreground">Coach your XI through three matches.</p></div>
        <DialogTrigger asChild><button type="button" className={button}>{label}</button></DialogTrigger>
      </div>
      <DialogContent className="flex max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:grid [&>button:last-child]:place-items-center">
        <DialogTitle className="shrink-0 border-b border-border py-4 pl-4 pr-16">Tactical Cup</DialogTitle>
        <div className="grid min-h-0 gap-3 overflow-y-auto p-4">
        <DialogDescription>{formation} · {finished.length} of 3 played · {points} points</DialogDescription>
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {!cup ? <><CupRules/><button type="button" className={button} onClick={() => save(startCup(squad, Math.floor(Math.random() * 0x100000000)))}>Start cup</button></> : <>
          <h3 ref={stage} tabIndex={-1} className="font-display text-lg font-bold">
            {complete ? (points >= 6 ? 'Cup won' : 'Cup finished') : current ? 'Half-time against ' + opponent?.name : 'Match ' + (finished.length + 1) + ': ' + opponent?.name}
          </h3>
          {last && <p data-cup-last-result className="text-sm font-semibold">Full time vs {last.opponent.name}: {last.gf} to {last.ga}. {last.points} {last.points === 1 ? 'point' : 'points'}.</p>}
          {last && !current && !complete && <details><summary className="min-h-11 cursor-pointer py-2 text-sm">Last match chances</summary><DefenceReport report={last} fullTime/></details>}
          {opponent && !current && <>
            <p className="text-sm">{opponent.scout} Choose your attacking route for both halves.</p>
            {duty.left && <label className="flex min-h-11 items-start gap-2 rounded-lg border border-border p-2 text-sm">
              <input type="checkbox" className="mt-1 shrink-0" checked={!!cup.tuckIn} onChange={event => {
                const tucked = event.target.checked;
                const nextSlots = wideDuty(slots, tucked).slots;
                const preparation = cup.preparation && defensivePair(nextSlots, cup.preparation) ? cup.preparation : undefined;
                save({ ...cup, tuckIn: tucked || undefined, preparation });
              }}/>
              <span>Tuck {duty.left.playerName} inside <span className="block text-xs text-muted-foreground">{duty.left.role} to CM for this match. Gain a central slot and give up a wide slot. Overlapping Backs get one extra chance per half on the exposed flank.</span></span>
            </label>}
            <div className="grid gap-1 text-sm">
              <label htmlFor="xi-cup-defence" className="font-semibold">Defensive assignment</label>
              <p id="xi-cup-threat">{opponent.threat}</p>
              <select id="xi-cup-defence" aria-describedby="xi-cup-threat xi-cup-assignment" className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2" value={cup.preparation ?? ''} onChange={event => save({ ...cup, preparation: event.target.value as Preparation || undefined })}>
                <option value="">Keep starting assignments</option>
                <option value="flank" disabled={!defensivePair(duty.slots, 'flank')}>{preparations.flank}{!defensivePair(duty.slots, 'flank') && ' (needs a left back or wide mid)'}</option>
                <option value="screen" disabled={!defensivePair(duty.slots, 'screen')}>{preparations.screen}</option>
              </select>
              <p id="xi-cup-assignment" className="text-sm text-muted-foreground">{pair
                ? <>{pair.partner.playerName} ({pair.partner.role}) and {pair.back.playerName} ({pair.back.role}) can cut out {pair.limit === 2 ? 'two passes per half. Both have those exact roles on record.' : 'one pass per half on their starting positions.'} {cup.preparation === 'flank' ? 'They close the cutback. The unmarked central runner gets a shot each half.' : 'They block the through pass. The free wide player sets up a cutback each half.'}</>
                : 'Both players stay in position. Every opposition attack can reach a shot.'}</p>
            </div>
            <div className="grid gap-2">{routeKeys.map(route => {
              const support = routeSupport(duty.slots, route);
              return <button key={route} type="button" className={button} onClick={() => save(callRoute(cup, route))}>
                {routes[route].label}<span className="block text-xs font-normal text-muted-foreground">
                  {support.assigned.map(slot => slot.role).join(' + ') || 'No dedicated slots'}. Shape {support.shapeBonus ? '+1' : '+0'} ({routes[route].minimum} slots needed). Recorded fit +{support.fitBonus}.
                </span>
              </button>;
            })}</div>
          </>}
          {current && <>
            <p className="text-sm"><strong>Your XI {current.gf} : {current.ga} {current.opponent.name}</strong>. Chances {current.first.own} to {current.first.against}.</p>
            <DefenceReport report={current}/>
            <p className="text-sm">{routes[cup.matches[finished.length].route].label}. {current.tucked && current.tucked + ' tucked inside. '}{current.matchup > 0 ? 'You found their open route.' : current.matchup < 0 ? 'You ran into their strongest cover.' : 'Neither side had the route advantage.'} {current.support.natural.length > 0 && 'Recorded fits: ' + current.support.natural.map(slot => slot.playerName).join(', ') + '.'}</p>
            <p className="text-sm">{current.gf > current.ga ? 'They are chasing. Expect one extra attack each.' : current.gf < current.ga ? 'They are protecting a lead. Expect one fewer attack each.' : 'Scores level. Their shape holds.'} Choose your second-half risk.</p>
            {(Object.keys(adjustments) as Adjustment[]).map(choice => <button type="button" key={choice} className={button} onClick={() => save(coachHalf(cup, choice))}>
              {adjustments[choice]}<span className="block text-xs font-normal text-muted-foreground">{adjustmentNotes[choice]}</span>
            </button>)}
          </>}
          {complete && <>
            <p className="text-sm">You earned {points} of 9 points. The cup takes 6.</p>
            <ol className="grid gap-1 text-sm">{finished.map((match, i) => <li key={match.opponent.name}>
              {match.opponent.name}: {match.gf} to {match.ga}. {routes[cup.matches[i].route].label}, {adjustments[cup.matches[i].adjustment!]}. {match.tucked && match.tucked + ' tucked inside. '}Chances {match.first.own + match.second!.own} to {match.first.against + match.second!.against}.
              <DefenceReport report={match} fullTime/>
            </li>)}</ol>
            <button type="button" className={button} onClick={() => save(startCup(squad, cup.seed))}>Replay this draw</button>
            <button type="button" className={button} onClick={() => save(startCup(squad, (cup.seed + 1 + Math.floor(Math.random() * 0xffffffff)) >>> 0))}>Play a new draw</button>
          </>}
          <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">? Cup rules and example</summary><CupRules/></details>
        </>}
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
