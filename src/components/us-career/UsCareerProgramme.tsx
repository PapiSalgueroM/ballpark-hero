import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { currentUsCareerProgramme, formatUsProgrammeValue, saveUsCareerProgramme, usProgrammeDefaults, usProgrammeMenus, usProgrammeResults, usProgrammeStateValid, type ProgrammeCareer, type ProgrammeChoice, type ProgrammeChoices, type ProgrammeSection } from '@/lib/usCareerProgramme';
import type { UsSport } from '@/lib/usCoachCareer';
import { KILL_LABEL, type KillBooking } from '@/lib/nhlPenaltyKill';
import NhlPenaltyKillAudition from './NhlPenaltyKillAudition';

/** A gross bonus the way a player reads money: thousands under a tenth of a million, millions above. */
const grossMoney = (millions: number) => millions < 0.095 ? '$' + Math.round(millions * 1000) + 'K' : '$' + millions.toFixed(2) + 'M';

export default function UsCareerProgramme({ career, sport, saveMoved = false, onChange }: {
  career: ProgrammeCareer; sport: UsSport; saveMoved?: boolean; onChange: (next: ProgrammeCareer) => void | false;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ career: ProgrammeCareer; sport: UsSport; choices: ProgrammeChoices } | null>(null);
  const [mode, setMode] = useState<ProgrammeSection | 'menu' | 'help'>('help');
  const returnMode = useRef<ProgrammeSection | 'menu'>('menu');
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const tiles = useRef<Partial<Record<ProgrammeSection, HTMLButtonElement | null>>>({});
  const listTop = useRef(0);
  const helpTop = useRef(0);
  const selected = useRef<ProgrammeSection | null>(null);
  const pending = useRef<{ top: number; target: ProgrammeSection | 'help' } | null>(null);
  const held = currentUsCareerProgramme(career, sport);
  const preview = draft && draft.career === career && draft.sport === sport ? draft : null;
  const previewing = preview !== null;
  const choices = preview?.choices ?? held;
  /* Each card reads the current plan or preview, including the caps its earlier choices meet. */
  const menus = usProgrammeMenus(career, sport, choices);
  const currentMenus = preview ? usProgrammeMenus(career, sport, held) : menus;
  const results = usProgrammeResults(career);
  const last = results[results.length - 1];
  const unavailable = !usProgrammeStateValid(career) || career.retired || (career.suspendedSeasons ?? 0) > 0;
  const disabled = saveMoved || unavailable;
  useEffect(() => { setDraft(null); }, [career, sport]);
  useEffect(() => {
    if (!open) return;
    const restore = pending.current;
    pending.current = null;
    if (restore) {
      if (body.current) body.current.scrollTop = restore.top;
      (restore.target === 'help' ? helpButton.current : tiles.current[restore.target])?.focus({ preventScroll: true });
    } else { if (body.current) body.current.scrollTop = 0; heading.current?.focus({ preventScroll: true }); }
  }, [open, mode, previewing]);
  const choose = (section: ProgrammeSection, choice: ProgrammeChoice, booking?: KillBooking) => {
    const next = { ...(choices ?? usProgrammeDefaults()), [section]: choice };
    if (section === 'tactics') {
      if (booking) next.penaltyKill = booking;
      else delete next.penaltyKill;
    }
    if (preview) setDraft({ ...preview, choices: next });
    else onChange(saveUsCareerProgramme(career, sport, next));
  };
  const button = 'min-h-11 min-w-11 rounded-lg border border-border px-3 py-2 text-sm font-bold hover:border-primary';
  const selectedMenu = menus.find(m => m.id === mode);
  const currentOption = selectedMenu && currentMenus.find(m => m.id === selectedMenu.id)?.options.find(o => o.id === (held?.[selectedMenu.id] ?? 'normal'));
  const previewOption = selectedMenu?.options.find(o => o.id === (choices?.[selectedMenu.id] ?? 'normal'));
  return <section data-us-programme-panel className="mt-4 rounded-xl border border-primary/30 p-3 text-left">
    <h3 className="text-sm font-black">Your season programme</h3>
    <p className="mt-1 text-xs text-muted-foreground">{held ? 'Programme saved for ' + career.year + ' at ' + career.team + '.' : 'Choose how to approach the season. Your usual routine stays available.'}</p>
    {last && <div data-us-programme-result className="mt-2 text-xs">
      <p className="font-bold">{last.year}: {last.outcome === 'interrupted' ? 'Programme interrupted' : 'Programme completed'}</p>
      {last.decisions.map(d => <p key={d.section}>{d.label}: {d.outcome === 'unused' ? 'not used, it had nothing to add and cost nothing' : d.outcome}{d.target !== undefined ? ' (' + (d.actual === undefined ? 'not recorded' : formatUsProgrammeValue(d.actual, d.unit)) + '/' + formatUsProgrammeValue(d.target, d.unit) + ' ' + d.unit + ')' : d.actual !== undefined && d.unit ? ' (' + (d.label === KILL_LABEL ? String(d.actual) : d.actual.toFixed(1)) + ' ' + d.unit + ')' : ''}.
        {d.games && <span className="block">{d.games.played} {d.games.played === 1 ? 'game' : 'games'} played, {d.games.minimum} required.</span>}
      </p>)}
      {last.bonusGross > 0 && <p data-us-programme-bonus>Bonus: {grossMoney(last.bonusGross)} gross, {last.bonusNet >= 0.05 ? '$' + last.bonusNet.toFixed(1) + 'M banked.' : 'none of it banked (the 45% share was under the $0.1M the bank counts in).'}</p>}
      {last.partnershipProgress > 0 && <p>Partnership progress: {last.partnershipProgress}/3.</p>}
    </div>}
    <Dialog open={open} onOpenChange={next => { setOpen(next); setDraft(null); if (next) { returnMode.current = 'menu'; setMode('help'); } }}>
      <DialogTrigger asChild><button data-us-programme-open className={button + ' mt-3 w-full'}>Plan your season</button></DialogTrigger>
      <DialogContent data-us-programme="dialog" className="flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl p-0 [&>button:last-child]:hidden">
        <header className="shrink-0 border-b border-border p-3">
          <DialogTitle>{sport.toUpperCase()} season programme</DialogTitle>
          <DialogDescription>Season {career.year}, {career.team}. Choices apply once when this team plays the year.</DialogDescription>
          {saveMoved && <p role="status" className="mt-2 text-xs text-muted-foreground">Your career changed in another tab. Reload this page to make changes.</p>}
          <div className="mt-2 flex items-center gap-2">
            <button data-us-programme-back className={button} onClick={() => {
              if (mode === 'help') { pending.current = { top: helpTop.current, target: 'help' }; setMode(returnMode.current); }
              else if (mode !== 'menu') { if (selected.current) pending.current = { top: listTop.current, target: selected.current }; setMode('menu'); }
              else { setDraft(null); setOpen(false); }
            }}>Back</button>
            <button ref={helpButton} data-us-programme-help aria-label="Season programme help" className={button} onClick={() => { if (mode !== 'help') { returnMode.current = mode; helpTop.current = body.current?.scrollTop ?? 0; } setMode('help'); }}>?</button>
            <button data-us-programme-close className={button + ' ml-auto'} onClick={() => { setDraft(null); setOpen(false); }}>Close</button>
          </div>
          {preview && <div className="mt-2">
            {!saveMoved && <p role="status" className="text-xs text-muted-foreground">Preview only. Try choices, then apply the whole plan or discard.</p>}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button className={button + ' border-primary disabled:opacity-50'} disabled={disabled} onClick={() => {
                const next = saveUsCareerProgramme(career, sport, preview.choices);
                if (next !== career && onChange(next) === false) return;
                setDraft(null); setMode('menu');
              }}>Apply plan</button>
              <button className={button} onClick={() => { setDraft(null); setMode('menu'); }}>Discard preview</button>
            </div>
          </div>}
        </header>
        <div ref={body} data-us-programme-scroll className="min-h-0 overflow-y-auto p-3">
          <h3 ref={heading} tabIndex={-1} className="mb-2 text-sm font-black">{mode === 'help' ? 'How your programme works' : mode === 'menu' ? 'Choose a season decision' : selectedMenu?.label}</h3>
          {mode === 'help' ? <div className="space-y-2 text-sm">
            <p>These are choices for your generated career. Nothing changes until you play the season. Moving teams cancels the pending programme.</p>
            <p>Workload trades form against injury risk. Tactical preparation changes existing simulation inputs. Your real season decides stats, awards and injuries together.</p>
            {sport === 'nhl' && (career.pos === 'LW' || career.pos === 'RW') && <p>Wingers can audition for the penalty kill under Tactical approach. When the puck carrier pulls you wide and a teammate opens up across the slot, protect the seam. Two good reads earn a season assignment. A second-unit winger who plays 60 games gets 20 shifts. Fifteen clears earn first-unit priority and a raise on a same-club offer the following year.</p>}
            {sport === 'nfl' && (career.pos === 'LB' || career.pos === 'EDGE') && <p>Third-down rush sends you after the quarterback on snaps where you would usually make a run stop. With eight calls and three sacks, the sacks still count as tackles, so teammates finish the other five tackles. Your regular-season line gains three sacks and gives up five tackles.</p>}
            {sport === 'nba' && <p>Pressure the ball gives PG, SG and SF more steals. Protect the rim gives PF and C more blocks. The trade only applies in the regular season. A guard averaging 20.0 points and 1.5 steals per game on their usual plan would get 18.4 points and 1.8 steals. If the defensive stat is already capped, scoring stays the same.</p>}
            {sport === 'nba' && <p>Late in the shot clock, practice taking the shot against one defender or passing to the cutter against two. The scouting report forecasts which look you will see more often. Your games and minutes determine how many sets you get. For example, passing on 30 of your own two-point finishes over 60 games trades 1.0 point per game for 0.5 assists. The team scores the same number of baskets.</p>}
            <p>Coach targets use games played. Partnership progress needs enough games at this team in consecutive seasons. A missed year resets its progress. Teammates are described by role, with no invented real player.</p>
            <p>Bonus targets use your saved position stats and enough games played. A successful challenge adds 2% or 5% of that season's salary to gross earnings. 45% of it reaches the bank, counted in tenths of a million like the rest of your bank, so each card shows what your salary would bank. Targets and rewards never alter the recorded stats.</p>
            <p>Chase a different stat is a 2% bonus you can choose instead. A basketball guard can aim for steals, a receiver can aim for catches, and a hockey goalie can aim for save percentage.</p>
            <p>Veteran adaptation is available from age 30. It trades form for durability this season and earns health +3 for next year after games played. It cannot promise another contract or prevent retirement.</p>
            <p>Each card shows what its choice adds as things stand. Health and morale top out at 100 and durability has a ceiling too: a choice with nothing left to add says so and costs nothing, and the training camp can still move your morale before the season starts.</p>
            <p>Try a plan to compare the current choices with a preview. Preview choices do not change your programme until you apply the whole plan. Discard or close to keep your current plan.</p>
            <p>Example: Prioritize recovery adds 8 to season health, capped at 100, and subtracts 6 from season morale. Injury losses still count. After the sim, temporary preparation is removed before normal career growth.</p>
            <p>A suspension or a season with no games interrupts the programme and pays no reward. Your usual routine preserves the original simulation.</p>
            <button data-us-programme-start className={button + ' w-full'} onClick={() => setMode(returnMode.current)}>Continue to programme</button>
          </div> : mode === 'menu' ? <div className="grid grid-cols-2 gap-2">
            {menus.map(menu => <button key={menu.id} ref={node => { tiles.current[menu.id] = node; }} data-us-programme-tile={menu.id} className={button + ' text-left'} onClick={() => { listTop.current = body.current?.scrollTop ?? 0; selected.current = menu.id; setMode(menu.id); }}><span className="block">{menu.label}</span><span className="mt-1 block text-xs text-muted-foreground">{preview && <>Preview: </>}{menu.options.find(o => o.id === (choices?.[menu.id] ?? 'normal'))?.label}</span>{preview && <span className="mt-1 block text-xs text-muted-foreground">Current: {currentMenus.find(m => m.id === menu.id)?.options.find(o => o.id === (held?.[menu.id] ?? 'normal'))?.label}</span>}</button>)}
            {!preview && <button disabled={disabled} className={button + ' col-span-2 disabled:opacity-50'} onClick={() => setDraft({ career, sport, choices: { ...(held ?? usProgrammeDefaults()) } })}>Try a plan</button>}
            <button data-us-programme-clear disabled={disabled || !(preview || held)} className={button + ' col-span-2 disabled:opacity-50'} onClick={() => {
              if (preview) setDraft({ ...preview, choices: usProgrammeDefaults() });
              else onChange(saveUsCareerProgramme(career, sport, null));
            }}>Use your usual routine</button>
          </div> : <div className="space-y-2">
            {preview && <div className="rounded-lg border border-border bg-secondary/40 p-2 text-xs">
              <p data-us-programme-current>Current plan: <b>{currentOption?.label}</b>. {currentOption?.effect}</p>
              <p data-us-programme-preview-selection className="mt-2">Preview: <b>{previewOption?.label}</b>. {previewOption?.effect}</p>
            </div>}
            {selectedMenu?.options.map(option => option.id === 'penalty-kill'
              ? <NhlPenaltyKillAudition key={option.id} career={career} saved={choices?.penaltyKill} disabled={disabled} onBook={booking => choose('tactics', option.id, booking)} />
              : <button key={option.id} disabled={disabled} aria-pressed={(choices?.[selectedMenu.id] ?? 'normal') === option.id} data-us-programme-choice={selectedMenu.id + ':' + option.id} className={button + ' w-full text-left disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary/10'} onClick={() => choose(selectedMenu.id, option.id)}><span className="block">{option.label}</span><span className="mt-1 block text-xs font-normal">{option.effect}</span></button>)}
            {unavailable && <p className="text-xs text-muted-foreground">Choices are unavailable while retired, suspended or when the saved programme record is incomplete.</p>}
            {!saveMoved && <p className="text-xs text-muted-foreground">{preview ? 'These choices only change your preview. Apply the whole plan when ready.' : 'Each choice saves immediately. You can change it before playing.'}</p>}
          </div>}
        </div>
      </DialogContent>
    </Dialog>
  </section>;
}
