import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { bottomInset, GAP, topInset } from '@/hooks/useRevealScroll';
import { ChevronLeft, Briefcase } from 'lucide-react';
import { CLUB_IDENTITIES, MANAGER_BACKGROUNDS, validateManagerName, defaultManagerLook, managerHomelandFor } from '@/lib/clubManager';
import type { ManagerSpec, ManagerBackground, ClubIdentity, ManagerLook } from '@/lib/clubManager';
import { BACKGROUND_TREE, TREE_INFO } from '@/lib/clubManagerXp';
import ManagerLookEditor from '@/components/club-manager/ManagerLookEditor';
import HomelandSelect from '@/components/club-manager/HomelandSelect';
import { MIDSEASON_ENTRY } from '@/lib/clubManagerCalendar';
import type { MidSeasonEntry } from '@/lib/clubManagerCalendar';
import type { CareerSetup } from '@/lib/clubManagerStart';
import { DIFFICULTY_INFO, DIFFICULTY_LEVELS, isEasyLevel } from '@/lib/managerDifficulty';
import type { DifficultyLevel } from '@/lib/managerDifficulty';

/**
 * Round 303, off the owner's tweaks list: "customizable created manager".
 * The last step of the picker: who is in the dugout. A name, a homeland (since
 * Round 965 any nation the international engine runs, grouped by
 * confederation), a face, a background that starts him with one skill point,
 * and a preferred football that sets the day one tactics the way a founding
 * club identity does. All of it optional: the skip button starts the same second
 * person career the game has always run, so nobody is forced through a form
 * to play a football game.
 *
 * Legal line: the name is validated against every real footballer the game
 * knows (validateManagerName), because a real person's name on an invented
 * career is the exposure simNoInventedQuotes exists to prevent.
 */

interface ManagerFormProps {
  foundingMarket?: boolean;
  clubName: string;
  /** The nation the picker came through, preselected as the homeland. */
  defaultNation: string;
  onBack: () => void;
  /** null means skip: no manager spec, the classic career. Round 1342: the
   *  career options ride third, absent when nothing is switched on. */
  onConfirm: (spec: ManagerSpec | null, entry?: MidSeasonEntry, setup?: CareerSetup) => void;
}

export function ManagerForm({ clubName, defaultNation, onBack, onConfirm, foundingMarket }: ManagerFormProps) {
  /* Round 549: null is the summer window, which is how this game has always
     started and stays the default. */
  const [entry, setEntry] = useState<MidSeasonEntry | null>(null);
  const [name, setName] = useState('');
  const [nationality, setNationality] = useState(() => managerHomelandFor(defaultNation));
  const [background, setBackground] = useState<ManagerBackground>('exPlayer');
  const [style, setStyle] = useState<ClubIdentity>('balanced');
  /* Round 965: his face, on a fixed starting look (no roll in an initialiser,
     the house rule); the Roll one button is the random path. */
  const [look, setLook] = useState<ManagerLook>(defaultManagerLook);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const nameField = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  /* Round 1342: No sacking, off unless he switches it on. */
  const [noSack, setNoSack] = useState(false);
  /* Round 1501: how hard, Medium ('normal') unless he picks another. Round 1512: changeable later in Options. */
  const [level, setLevel] = useState<DifficultyLevel>('normal');

  const nameError = useMemo(() => validateManagerName(name), [name]);
  const showNameError = failedAttempts > 0 && !!nameError;
  // The team list can leave a deep scroll position. Only the mounted
  // form knows the space needed for both the name and the start button.
  // Keep as much of the picker heading as fits above them, without
  // focusing the input or bringing up the on-screen keyboard.
  useLayoutEffect(() => {
    const field = nameField.current;
    if (!field) return;
    const rect = field.getBoundingClientRect();
    if (!rect.height) return;
    const top = topInset() + GAP;
    const bottom = window.innerHeight - bottomInset() - GAP;
    if (rect.top >= top && rect.bottom <= bottom) return;
    const picker = field.closest('[data-cm-picker]');
    const heading = picker ? Math.max(0, rect.top - picker.getBoundingClientRect().top) : 0;
    const room = Math.max(0, bottom - top - rect.height);
    const prior = field.style.scrollMarginTop;
    field.style.scrollMarginTop = `${top + Math.min(heading, room)}px`;
    field.scrollIntoView?.({ block: 'start', inline: 'nearest', behavior: 'instant' });
    field.style.scrollMarginTop = prior;
  }, []);

  // The error is over a screen away from the submit button. Wait for the
  // message to be in the layout before moving focus. Repeat on a second
  // failed submission, never on every keystroke.
  useLayoutEffect(() => {
    if (!failedAttempts) return;
    nameField.current?.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'instant' });
    nameInput.current?.focus({ preventScroll: true });
  }, [failedAttempts]);
  const setup: CareerSetup | undefined = noSack || level !== 'normal'
    ? { ...(noSack ? { noSack: true } : {}), ...(level !== 'normal' ? { level } : {}) }
    : undefined;

  const skip = () => onConfirm(null, entry ?? undefined, setup);
  const create = () => {
    if (nameError) {
      setFailedAttempts(n => n + 1);
      return;
    }
    onConfirm({ name: name.trim(), nationality, background, style, appearance: look }, entry ?? undefined, setup);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-3"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> {clubName}
      </button>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-lg font-bold font-display text-foreground">Who is in the dugout?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {foundingMarket ? 'Pick a manager or skip straight to the market. Your budget stays the same on every difficulty.'
              : 'Jump in now or scroll down to set your look, tactics and difficulty. You can add a name later.'}
          </p>
        </div>

        <div ref={nameField}>
          <label htmlFor="manager-name" className="text-xs font-bold text-foreground">Manager name</label>
          <input
            id="manager-name"
            ref={nameInput}
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={event => {
              if (!failedAttempts || event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229 || event.repeat) return;
              event.preventDefault();
              create();
            }}
            aria-invalid={showNameError || undefined}
            aria-describedby={showNameError ? 'manager-name-error' : undefined}
            placeholder="e.g. Sam Calloway"
            maxLength={24}
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary aria-[invalid=true]:border-red-400"
          />
          {showNameError && <p id="manager-name-error" role="alert" className="mt-1 text-sm font-medium text-red-400">{nameError}</p>}
          <button
            type="button"
            onClick={name.trim() ? create : skip}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Briefcase aria-hidden="true" className="h-4 w-4" />
            {foundingMarket ? 'Build your squad' : name.trim() ? 'Start career' : 'Play without a name'}
          </button>
        </div>

        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Look</span>
          <div className="mt-1.5">
            <ManagerLookEditor look={look} onChange={setLook} />
          </div>
        </div>

        <div>
          <span id="manager-homeland-label" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Homeland</span>
          <p className="text-[10px] text-muted-foreground mb-1.5">Any nation in the game's international football, all six confederations. Your federation for the national team call, and the leagues that know your name.</p>
          <HomelandSelect value={nationality} onChange={setNationality} labelledBy="manager-homeland-label" />
        </div>

        <div>
          <span id="manager-background-label" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Background</span>
          <p className="text-xs text-muted-foreground">Your background gives you a skill point. Your style sets your first tactics.</p>
          <div role="group" aria-labelledby="manager-background-label" className="grid grid-cols-2 gap-1.5 mt-1.5">
            {(Object.keys(MANAGER_BACKGROUNDS) as ManagerBackground[]).map(k => {
              const b = MANAGER_BACKGROUNDS[k];
              return (
                <button
                  key={k}
                  onClick={() => setBackground(k)}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-left transition-all',
                    background === k ? 'bg-primary/10 border-primary' : 'bg-background border-border hover:border-primary',
                  )}
                >
                  <div className={cn('text-[11px] font-bold', background === k ? 'text-primary' : 'text-foreground')}>{b.emoji} {b.label}</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{b.blurb}</div>
                  <div className="text-[9px] font-bold text-gold mt-0.5">+1 {TREE_INFO[BACKGROUND_TREE[k]].label}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span id="manager-style-label" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Preferred football</span>
          <p className="text-[10px] text-muted-foreground mb-1.5">Sets your opening formation and mentality. Change both any week from the tactics screen.</p>
          <div role="group" aria-labelledby="manager-style-label" className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(Object.keys(CLUB_IDENTITIES) as ClubIdentity[]).map(k => {
              const s = CLUB_IDENTITIES[k];
              return (
                <button
                  key={k}
                  onClick={() => setStyle(k)}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-left transition-all',
                    style === k ? 'bg-primary/10 border-primary' : 'bg-background border-border hover:border-primary',
                  )}
                >
                  <div className={cn('text-[11px] font-bold', style === k ? 'text-primary' : 'text-foreground')}>{s.emoji} {s.label}</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{s.blurb}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Round 549, from a player on 2026-09-11: "add live start points to
            manager career: take over a club mid season for example leicester in
            15/16 midway thru". The season is played forward by the engine first
            and handed over where it stands, so the table, the injuries, the
            money and the cup run are real consequences of matches that were
            really played. It is NOT the real season's run of results: every
            result is the engine's own, and the note below says that rather
            than letting anybody assume otherwise.
            Round 1225 review: the note used to give the reason as "this game
            draws its own fixture list every save". That stopped being true for
            a 2026/27 takeover in a league with a real fixture list: the save
            keeps the list's key through startMidSeason, the manager before you
            plays the real matchdays in their real order and the Calendar says
            so. So the note now rests on what is true in every league and every
            era (the results are simulated) and says nothing about the order.
            scripts/simCmRealFixtures.mjs group takeover holds the code side. */}
        {!foundingMarket && <div className="bg-card border border-border rounded-2xl p-3 md:p-4 space-y-2">
          <div className="text-xs font-bold text-foreground">🗓️ When do you take over</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {([null, 'autumn', 'newYear', 'runIn'] as const).map(key => {
              const on = entry === key;
              const info = key === null ? null : MIDSEASON_ENTRY[key];
              return (
                <button
                  key={key ?? 'summer'}
                  type="button"
                  onClick={() => setEntry(key)}
                  className={cn(
                    'rounded-xl border px-2.5 py-2 text-left transition-colors',
                    on ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/60',
                  )}
                >
                  <div className="text-[11px] font-bold text-foreground">{info ? info.label : 'Summer'}</div>
                  <div className="text-[9px] text-muted-foreground leading-tight">
                    {info ? info.blurb : 'Pre-season, a clean slate and the whole window to spend.'}
                  </div>
                </button>
              );
            })}
          </div>
          {entry && (
            <p className="text-[10px] text-muted-foreground">
              The season up to here is played out by the manager before you, so you inherit his table, his
              injuries and whatever he left in the bank. It is a simulated run-in, not the real one: every
              result up to here is played out by the game, so nobody's real results can be replayed here.
            </p>
          )}
        </div>}

        {/* Round 1342: career options. One switch for now, No sacking, off by
            default. The line under it never changes with the switch, so the
            page does not move when it is pressed. */}
        <div className="bg-card border border-border rounded-2xl p-3 md:p-4 space-y-2" data-cm-career-options>
          <div className="text-xs font-bold text-foreground">⚙️ Career options</div>
          {/* Round 1501: how hard. Round 1512: five tiles, three to a row on a phone, Medium pressed; the line under them says what the
              pressed one does. All five lines sit in the same grid cell and only the pressed one is visible,
              so the box is always as tall as the longest of them at any width and pressing a tile never moves
              the page (a fixed two line box let Hard's line wrap to three at 320 and push the page 16 px). */}
          <div className="text-xs text-muted-foreground">How hard do you want it?</div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" role="radiogroup" aria-label="How hard" data-cm-level-tiles={level}>
            {DIFFICULTY_LEVELS.map(lv => (
              <button
                key={lv}
                type="button"
                role="radio"
                aria-checked={level === lv}
                onClick={() => setLevel(lv)}
                data-cm-level-tile={lv}
                className={cn(
                  'min-h-[44px] rounded-xl border px-1.5 py-2 text-xs sm:text-sm font-bold transition-colors',
                  level === lv ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-background text-muted-foreground hover:border-primary/60',
                )}
              >
                {DIFFICULTY_INFO[lv].label}
              </button>
            ))}
          </div>
          <div className="grid text-xs text-muted-foreground" data-cm-level-blurb={level}>
            {DIFFICULTY_LEVELS.map(lv => (
              <p key={lv} className={cn('col-start-1 row-start-1', lv !== level && 'invisible')} aria-hidden={lv !== level}>
                {DIFFICULTY_INFO[lv].blurb} {isEasyLevel(lv) ? 'This career posts no leaderboard scores, even if you move it up later in Options.' : 'You can change it any time in Options.'}
              </p>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={noSack}
            onClick={() => setNoSack(v => !v)}
            data-cm-nosack-switch
            className={cn(
              'w-full min-h-[44px] rounded-xl border px-3 py-2 flex items-center justify-between gap-3 text-left transition-colors',
              noSack ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/60',
            )}
          >
            <span className="text-sm font-bold text-foreground">🛡️ No sacking</span>
            <span className={cn('text-xs font-bold rounded-full px-2.5 py-1', noSack ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')}>
              {noSack ? 'On' : 'Off'}
            </span>
          </button>
          <p className="text-xs text-muted-foreground">
            The board can moan but it can never fire you. Once it is on it stays on for this career, and the career stops posting scores to the leaderboards.
          </p>
        </div>

        <p id="manager-job-hint" className="text-center text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {nameError
            ? name.trim() ? nameError : 'Add a manager name to take the job, or skip to play without one.'
            : <>Ready to manage {clubName} as <strong className="text-foreground">{name.trim()}</strong>?</>}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            aria-describedby="manager-job-hint"
            onClick={create}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
          >
            <Briefcase className="w-4 h-4" /> {foundingMarket ? 'Open market' : 'Take the job'}
          </button>
          <button
            type="button"
            onClick={skip}
            className="flex-1 min-h-11 inline-flex items-center justify-center px-6 py-2.5 rounded-full font-bold border border-border text-muted-foreground hover:text-foreground hover:border-primary transition-colors text-sm"
          >
            {foundingMarket ? 'Skip to market' : 'Skip: just manage'}
          </button>
        </div>
      </div>
    </div>
  );
}
