import { primaClubs } from '@/lib/clubManagerPrimaClubs';
import { lega2015Arrivals, lega2016Names, lega2017Names, lega2018Names, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { PlayerNation } from './PlayerNation';
import { useMemo, useState } from 'react';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { cn } from '@/lib/utils';
import { ChevronLeft, Sparkles } from 'lucide-react';
import {
  CREST_SHAPES, CREST_PATTERNS, CUSTOM_TIERS, CLUB_IDENTITIES, CUSTOM_STADIUMS, crestSvg,
  validateCustomClubName, sanitizeCrestInitials, customBoardPreview, customQualityCap, money,
  buildCustomSquad, customFounderNameTaken, validCustomFounderName,
} from '@/lib/clubManager';
import type { CrestSpec, CustomClubSpec, CustomBudgetTier, ClubIdentity, CustomFounderEdit } from '@/lib/clubManager';
import { DEFAULT_STARTING_FUNDS, MAX_STARTING_FUNDS, validFoundingFunds } from '@/lib/clubManagerFoundingMarket';
import { MIN_FOUNDING_BUDGET } from '@/lib/clubManagerFoundingBudget';
import { ALL_POSITIONS } from '@/lib/positionFit';

/**
 * Round 154, his ask verbatim: "create a create my team for the manger game
 * and its full customizatable with crests and stadium and starting money and
 * everything if everything." This is that form: name, crest (shape, pattern,
 * two colors, your initials), stadium, budget tier, and an honest live line
 * quoting what the board will actually demand of the club you are building.
 *
 * Legal line: the crest is abstract geometry plus the user's own initials.
 * Nothing in here traces, echoes or names a real badge, and crestSvg
 * sanitizes every input before it goes near markup.
 */

const PALETTE = [
  '#dc2626', '#1d4ed8', '#0ea5e9', '#059669', '#eab308',
  '#f97316', '#7c3aed', '#db2777', '#0f172a', '#f8fafc',
];

/** The one place a crest is turned into pixels. crestSvg is a pure, fully
 *  sanitized string builder, so this render path is injection-safe. */
export function CrestBadge({ crest, size = 40, className }: { crest: CrestSpec; size?: number; className?: string }) {
  const html = useMemo(() => crestSvg(crest, size), [crest, size]);
  return <span className={cn('inline-block leading-none', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

interface CustomClubFormProps {
  leagueName: string;
  leagueId: string;
  /** Era id when the picker is inside a historic era. */
  eraId?: string;
  initialClub?: CustomClubSpec;
  initialFunds?: number;
  onBack: () => void;
  onCreate: (spec: CustomClubSpec) => void;
  onBuild?: (spec: CustomClubSpec, funds: number) => void;
}

export function CustomClubForm({ leagueName, leagueId, eraId, initialClub, initialFunds, onBack, onCreate, onBuild }: CustomClubFormProps) {
  const [empty, setEmpty] = useState(!!onBuild && initialFunds !== undefined);
  const [funds, setFunds] = useState(String(initialFunds ?? DEFAULT_STARTING_FUNDS));
  // The funding panel comes before the name. Show both above the fixed action bar.
  const nameRef = useRevealScroll<HTMLInputElement>(empty, { skipFirst: false, context: '[data-cm-custom]' });
  const invalidFunds = empty && (!/^\d+$/.test(funds) || !validFoundingFunds(Number(funds)) || Number(funds) < MIN_FOUNDING_BUDGET);
  const [name, setName] = useState(initialClub?.name ?? '');
  const [stadium, setStadium] = useState(initialClub?.stadium ?? '');
  const [shape, setShape] = useState(initialClub?.crest.shape ?? 0);
  const [pattern, setPattern] = useState(initialClub?.crest.pattern ?? 2);
  const [color1, setColor1] = useState(initialClub?.crest.color1 ?? PALETTE[1]);
  const [color2, setColor2] = useState(initialClub?.crest.color2 ?? PALETTE[9]);
  const [initialsTouched, setInitialsTouched] = useState(!!initialClub);
  const [initialsRaw, setInitialsRaw] = useState(initialClub?.crest.initials ?? '');
  const [tier, setTier] = useState<CustomBudgetTier>(initialClub?.budgetTier ?? 'mid');
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [founderSlot, setFounderSlot] = useState<number | null>(null);
  const [founders, setFounders] = useState<Record<number, CustomFounderEdit>>(initialClub?.founders ?? {});
  /* Round 160: how good the squad starts (decoupled from the money), the
     club's football identity, and the size of the ground. */
  const [quality, setQuality] = useState(initialClub?.quality ?? 66);
  const [identity, setIdentity] = useState<ClubIdentity>(initialClub?.identity ?? 'balanced');
  const [capacity, setCapacity] = useState(initialClub?.capacity ?? CUSTOM_STADIUMS[1].capacity);
  /* Round 640: the squad quality the chosen money buys. Above it the squad is
     just as good, but its made up players sell on at this level's prices (a
     sale ratio fixed at the founding, so later growth still counts in step). */
  const ceiling = useMemo(() => customQualityCap(tier, eraId), [tier, eraId]);

  // Initials follow the name until the user takes them over.
  const autoInitials = useMemo(() => {
    const words = name.trim().split(/\s+/).filter(Boolean);
    return sanitizeCrestInitials(words.length >= 2 ? words.map(w => w[0]).join('') : name);
  }, [name]);
  const initials = initialsTouched ? sanitizeCrestInitials(initialsRaw) : autoInitials;

  const crest: CrestSpec = useMemo(
    () => ({ shape, pattern, color1, color2, initials: initials || 'FC' }),
    [shape, pattern, color1, color2, initials],
  );

  const nameError = useMemo(() => validateCustomClubName(name) ?? (eraId === 'era2010' && leagueId === 'seriea2010'
    && [...primaClubs, ...legaArrivals, ...lega2015Arrivals, ...lega2016Names, ...lega2017Names, ...lega2018Names].some(c => c.toLowerCase() === name.trim().toLowerCase())
    ? 'That club is already in the Italian leagues.' : null), [name, eraId, leagueId]);
  const editingFounders = !empty && founderSlot !== null;
  /* The quality slider feeds the SAME preview the live board reads, so
     dragging it visibly moves the demand: a division-topping squad gets told
     to win the thing, honestly, before you commit. */
  const spec = useMemo(() => ({ name: name.trim() || 'Your Club', stadium, crest, budgetTier: tier, leagueId, quality, identity, capacity }),
    [name, stadium, crest, tier, leagueId, quality, identity, capacity]);
  const preview = useMemo(() => customBoardPreview(spec, eraId), [spec, eraId]);
  const startingSquad = useMemo(() => !editingFounders ? [] : buildCustomSquad({
    ...spec, replacedClub: preview.replaced ?? '', founders,
  }, eraId), [editingFounders, spec, preview.replaced, founders, eraId]);
  const founder = founderSlot === null ? undefined : startingSquad[founderSlot];
  const edit = founderSlot === null ? undefined : founders[founderSlot];
  function changeFounder(change: CustomFounderEdit) {
    if (founderSlot === null) return;
    setFounders(current => {
      const next = { ...current };
      const edited = { ...current[founderSlot], ...change };
      if (edited.name || edited.age || edited.secondary || edited.nation) next[founderSlot] = edited;
      else delete next[founderSlot];
      return next;
    });
  }

  const submit = () => {
    setTriedSubmit(true);
    if (nameError || invalidFunds) return;
    const club: CustomClubSpec = {
      name: name.trim(),
      stadium: stadium.trim() || `${name.trim()} Park`,
      crest,
      budgetTier: tier,
      leagueId,
      replacedClub: preview.replaced ?? '',
      quality,
      identity,
      capacity,
      ...(!empty && Object.keys(founders).length ? { founders } : {}),
    };
    if (empty && onBuild) onBuild(club, Number(funds));
    else onCreate(club);
  };

  const swatchRow = (value: string, set: (c: string) => void, label: string) => (
    <div>
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {PALETTE.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => set(c)}
            aria-label={`${label} ${c}`}
            className={cn(
              'w-7 h-7 rounded-full border-2 transition-transform',
              value === c ? 'border-primary scale-110' : 'border-border hover:scale-105',
            )}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div data-cm-custom="" className="pb-24">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-3"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> {leagueName}
      </button>

      {/* Live identity preview */}
      <div className="bg-card border border-border rounded-2xl p-4 mb-3 flex items-center gap-3">
        <CrestBadge crest={crest} size={52} />
        <div className="min-w-0">
          <div className="text-lg font-bold font-display text-foreground truncate">{name.trim() || 'Your club'}</div>
          <div className="text-[10px] text-muted-foreground truncate">
            {stadium.trim() || (name.trim() ? `${name.trim()} Park` : 'Your stadium')} · {leagueName}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            {empty ? 'Fill your XI to see the board’s target. It changes with your squad.' : <>Board will want: <span className="text-foreground font-semibold">{preview.label}</span></>}
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        {onBuild && <fieldset className="space-y-2">
          <legend className="mb-1 text-xs font-bold">Starting squad</legend>
          <div className="grid grid-cols-2 gap-2">
            {[false, true].map(build => (
              <button key={String(build)} type="button" aria-pressed={empty === build} onClick={() => setEmpty(build)}
                className="min-h-12 rounded-xl border border-border bg-card px-2 text-sm font-bold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary">
                {build ? 'Start empty' : '24 players'}
              </button>
            ))}
          </div>
          {empty && <div className="rounded-xl border border-border bg-card p-3">
            <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
              Budget (£m)
              <input type="text" inputMode="numeric" value={funds} onChange={e => setFunds(e.target.value)}
                aria-invalid={invalidFunds} aria-describedby="founding-funds-hint"
                className="min-h-11 w-24 rounded-lg border border-border bg-background px-2 text-base tabular-nums" />
            </label>
            <p id="founding-funds-hint" className={cn('mt-1 text-xs', invalidFunds ? 'text-red-400' : 'text-muted-foreground')}>
              Pick a whole number from {MIN_FOUNDING_BUDGET} to {MAX_STARTING_FUNDS}. You need 15 real players. Some formations cost more. This is an unranked sandbox career.
            </p>
          </div>}
        </fieldset>}
        {/* Name + stadium */}
        <div className="bg-card border border-border rounded-2xl p-3 grid gap-2">
          <div>
            <label htmlFor="custom-club-name" className="block text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Club name</label>
            <input
              ref={nameRef} id="custom-club-name"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={24}
              placeholder="Real Brookfield"
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:border-primary"
            />
            {(triedSubmit || name.length >= 3) && nameError && (
              <div className="text-[10px] text-red-400 mt-1">{nameError}</div>
            )}
          </div>
          <div>
            <label htmlFor="custom-club-stadium" className="block text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Stadium</label>
            <input
              id="custom-club-stadium"
              value={stadium}
              onChange={e => setStadium(e.target.value)}
              maxLength={30}
              placeholder={name.trim() ? `${name.trim()} Park` : 'Name your ground'}
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:border-primary"
            />
          </div>
        </div>

        {/* Crest builder */}
        <div className="bg-card border border-border rounded-2xl p-3 grid gap-2.5">
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Crest shape</div>
            <div className="flex flex-wrap gap-1.5">
              {CREST_SHAPES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShape(i)}
                  title={s.label}
                  className={cn(
                    'rounded-lg border p-1 transition-all',
                    shape === i ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/60',
                  )}
                >
                  <CrestBadge crest={{ ...crest, shape: i }} size={26} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Pattern</div>
            <div className="flex flex-wrap gap-1.5">
              {CREST_PATTERNS.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPattern(i)}
                  title={p.label}
                  className={cn(
                    'rounded-lg border p-1 transition-all',
                    pattern === i ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/60',
                  )}
                >
                  <CrestBadge crest={{ ...crest, pattern: i }} size={26} />
                </button>
              ))}
            </div>
          </div>
          {swatchRow(color1, setColor1, 'Main color')}
          {swatchRow(color2, setColor2, 'Second color')}
          <div>
            <label htmlFor="custom-club-initials" className="block text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Initials on the crest</label>
            <input
              id="custom-club-initials"
              value={initials}
              onChange={e => { setInitialsTouched(true); setInitialsRaw(e.target.value); }}
              maxLength={3}
              placeholder="RA"
              className="w-24 bg-secondary border border-border rounded-lg px-3 py-2 text-sm font-bold tracking-widest text-foreground focus:border-primary uppercase"
            />
          </div>
        </div>

        {!empty && <>
        {/* Round 160: squad quality, decoupled from the wallet. */}
        <div className="bg-card border border-border rounded-2xl p-3">
          <div className="flex items-center justify-between mb-1">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">How good do you start</div>
            <div className="text-sm font-bold font-display text-foreground tabular-nums">~{quality}</div>
          </div>
          <input
            type="range"
            min={55}
            max={88}
            step={1}
            value={quality}
            onChange={e => setQuality(Number(e.target.value))}
            aria-label="Starting squad quality"
            className="w-full accent-[var(--primary,#22c55e)]"
          />
          <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
            <span>Minnows (55s)</span>
            <span>Mid table</span>
            <span>Team of 90s</span>
          </div>
          <p className="text-[9px] text-muted-foreground mt-1">
            The squad average. Your best players land a couple of points above it, so 88 hands you starters in the low 90s. The board reads the squad you build here, and the demand above moves as you drag.
          </p>
          {quality > ceiling && (
            <p className="text-[9px] text-gold mt-1">
              {money(CUSTOM_TIERS[tier].budget)} buys a squad of about {ceiling}. Everything above that is on the house, so these made up players sell on at ~{ceiling} squad prices, and still go up in step as they improve.
            </p>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl p-3">
          <button type="button" aria-expanded={editingFounders} onClick={() => setFounderSlot(editingFounders ? null : 0)}
            className="font-semibold text-sm text-foreground">Edit starting squad</button>
          {founderSlot !== null && founder && (
            <div className="grid gap-3 mt-2 text-sm">
              <label className="grid gap-1">Founding player
                <select className="bg-secondary border border-border rounded-lg p-2" value={founderSlot} onChange={e => setFounderSlot(Number(e.target.value))}>
                  {startingSquad.map((p, i) => <option key={p.id} value={i}>{p.position} · {p.name} · {p.rating} OVR</option>)}
                </select>
              </label>
              <label className="grid gap-1">Player name
                <input className="bg-secondary border border-border rounded-lg p-2" maxLength={32} placeholder={founder.name}
                  value={edit?.name ?? ''} onChange={e => changeFounder({ name: e.target.value || undefined })} />
              </label>
              <PlayerNation value={edit?.nation} onChange={nation => changeFounder({ nation: nation || undefined })} />
              {edit?.name && founder.name !== edit.name.trim().replace(/ +/g, ' ') && (
                <p role="status" className="text-xs text-muted-foreground">{!validCustomFounderName(edit.name)
                  ? 'Enter 2 to 32 letters with normal name punctuation.' : customFounderNameTaken(edit.name, eraId)
                    ? 'That name belongs to a player in the game. Choose a fictional name.' : 'That name is already used in your squad.'} The generated name is used until then.</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1">Starting age
                  <select className="bg-secondary border border-border rounded-lg p-2" value={edit?.age ?? ''} onChange={e => changeFounder({ age: e.target.value ? Number(e.target.value) : undefined })}>
                    <option value="">Generated{edit?.age === undefined ? ` (${founder.age})` : ''}</option>
                    {Array.from({ length: 18 }, (_, i) => <option key={i + 18}>{i + 18}</option>)}
                  </select>
                </label>
                {founder.position !== 'GK' && <label className="grid gap-1">Secondary position
                  <select className="bg-secondary border border-border rounded-lg p-2" value={edit?.secondary ?? ''}
                    onChange={e => changeFounder({ secondary: ALL_POSITIONS.find(p => p === e.target.value) })}>
                    <option value="">None</option>
                    {ALL_POSITIONS.filter(p => p !== 'GK' && p !== founder.position).map(p => <option key={p}>{p}</option>)}
                  </select>
                </label>}
              </div>
              <button type="button" className="w-fit text-xs text-primary" onClick={() => {
                const edited = { ...founders };
                delete edited[founderSlot];
                setFounders(edited);
              }}>Reset this player</button>
            </div>
          )}
        </div>

        </>}
        {/* Round 160: the football identity. */}
        <div className="bg-card border border-border rounded-2xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">How you play</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(Object.keys(CLUB_IDENTITIES) as ClubIdentity[]).map(k => {
              const it = CLUB_IDENTITIES[k];
              const sel = identity === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setIdentity(k)}
                  className={cn(
                    'rounded-xl border p-2 text-left transition-all',
                    sel ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary',
                  )}
                >
                  <div className={cn('text-xs font-bold', sel ? 'text-primary' : 'text-foreground')}>{it.emoji} {it.label}</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5 leading-tight">{it.blurb}</div>
                </button>
              );
            })}
          </div>
          <p className="text-[9px] text-muted-foreground mt-1.5">Sets your day-one formation and mentality. Change both any week on the tactics screen.</p>
        </div>

        {/* Round 160: the ground. */}
        <div className="bg-card border border-border rounded-2xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">How big is the ground</div>
          <div className="grid grid-cols-3 gap-2">
            {CUSTOM_STADIUMS.map(s => {
              const sel = capacity === s.capacity;
              return (
                <button
                  key={s.capacity}
                  type="button"
                  onClick={() => setCapacity(s.capacity)}
                  className={cn(
                    'rounded-xl border p-2.5 text-left transition-all',
                    sel ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary',
                  )}
                >
                  <div className={cn('text-xs font-bold', sel ? 'text-primary' : 'text-foreground')}>🏟 {s.label}</div>
                  <div className="text-sm font-bold font-display text-foreground mt-0.5">{(s.capacity / 1000).toFixed(0)}k</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{s.blurb}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Money */}
        {!empty && <div className="bg-card border border-border rounded-2xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Starting money</div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(CUSTOM_TIERS) as CustomBudgetTier[]).map(k => {
              const t = CUSTOM_TIERS[k];
              const sel = tier === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTier(k)}
                  className={cn(
                    'rounded-xl border p-2.5 text-left transition-all',
                    sel ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary',
                  )}
                >
                  <div className={cn('text-xs font-bold', sel ? 'text-primary' : 'text-foreground')}>{t.label}</div>
                  <div className="text-sm font-bold font-display text-gold mt-0.5">{money(t.budget)}</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{t.blurb}</div>
                </button>
              );
            })}
          </div>
        </div>}
      </div>

      <p className="text-xs text-muted-foreground text-center mt-3">
        {empty ? 'Choose your manager next, then build your team in the summer market.'
          : 'You start with 24 generated players. You can buy real players on the transfer market.'}
        {preview.replaced && (empty && eraId && leagueId === 'premier' + eraId.slice(3) ? (
          <span data-founding-division className="block mt-2">
            You take {preview.replaced}’s spot. Finish in the bottom three and you’ll drop to the Championship.
            If you leave, {preview.replaced} take over in the division you earned.
          </span>
        ) : (
          <> For this save your club takes the league place of {preview.replaced}, the division's weakest side.</>
        ))}
      </p>

      {/* Pinned confirm, same shape as the take-the-job bar. */}
      <div data-game-rail-dock="full" className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm [body[data-consent-pending]_&]:bottom-[var(--dukb-consent-height,230px)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2">
            <CrestBadge crest={crest} size={24} />
            <div className="min-w-0">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Your club</div>
              <div className="text-sm font-bold text-foreground truncate">{name.trim() || 'Name it first'}</div>
            </div>
          </div>
          <button
            onClick={submit}
            disabled={!!nameError || invalidFunds}
            className={cn(
              'shrink-0 inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-bold transition-opacity',
              nameError || invalidFunds ? 'bg-secondary text-muted-foreground cursor-not-allowed' : 'bg-primary text-primary-foreground hover:opacity-90',
            )}
          >
            <Sparkles className="w-4 h-4" /> {empty ? 'Next' : 'Found the club'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CustomClubForm;
