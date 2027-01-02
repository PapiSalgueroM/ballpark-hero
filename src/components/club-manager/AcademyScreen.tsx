import { useState } from 'react';
import type { Position } from '@/types/game';
import { ALL_POSITIONS } from '@/lib/positionFit';
import { AcademyRisk, GraduateHistory, ProspectDevelopment, ScoutReports } from './AcademyProgress';
import { currencySymbol } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';
import { cn } from '@/lib/utils';
import { GraduationCap, Search, ArrowUpCircle } from 'lucide-react';
import {
  squadPlacesUsed, januarySpotNotice, SCOUT_REGIONS, SCOUT_TRIPS, MAX_SCOUTS, MAX_PROSPECTS,
  academyContract, academyUpgradeCost, tripCost, money, moneyIn, prospectRegistrationRefusal, academyFamilyOffer, answerFamilyTrial,
} from '@/lib/clubManager';
import { FACILITY_INFO } from '@/lib/clubManagerUiInfo';
import type { CareerState, FacilityKind, Prospect, Scout } from '@/lib/clubManager';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { CelebrationStyles } from '@/components/club-manager/Celebration';
import { DeskCueLine, useDeskCue } from '@/components/club-manager/deskCue';
import type { DeskCueRead } from '@/components/club-manager/deskCue';
import { CommitmentEstimate, ContractLengthPicker } from '@/components/club-manager/ContractLengthPicker';

interface AcademyScreenProps {
  career: CareerState;
  onCommit?: (make: (current: CareerState) => CareerState | null) => boolean;
  onUpgrade: (kind: FacilityKind) => void;
  onHire: (candidateId: string, regionId: string, weeks: number, role?: Position) => void;
  onRecall: (scoutId: string) => void;
  onPromote: (prospectId: string, years?: number) => void;
  onRelease: (prospectId: string) => void;
}

function levelTone(level: number): string {
  if (level >= 16) return 'text-primary';
  if (level >= 11) return 'text-emerald-400';
  if (level >= 6) return 'text-yellow-400';
  return 'text-muted-foreground';
}

function stars(n: number): string {
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/** How the report reads, in words, so the number is never the whole story. */
function bandLabel(p: Prospect): string {
  if (p.highGuess >= 84) return 'Could be special';
  if (p.highGuess >= 76) return 'First team ceiling';
  if (p.highGuess >= 68) return 'Squad player at best';
  return 'One for the reserves';
}

/* Round 514: fmt is handed in for the same reason as FinancesScreen's Row:
   this helper is outside the component and would otherwise keep printing
   pounds while the rest of the screen followed the setting. */
function ProspectRow({
  p, career, squadFull, registration, onPromote, onRelease, fmt, commit,
}: {
  commit: AcademyScreenProps['onCommit'];
  p: Prospect; career: CareerState; squadFull: boolean; registration: string | null;
  onPromote: (id: string, years?: number) => void; onRelease: (id: string) => void;
  fmt: (n: number) => string;
}) {
  const [length, setLength] = useState<number>();
  const standard = academyContract(career, p);
  const contract = length !== undefined && standard.lengths.includes(length) ? academyContract(career, p, length) : standard;
  const affordable = contract.fee <= career.budget;
  return (
    <div className="border-b border-border/60 py-2 last:border-0">
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{p.position}</span>
      <div className="min-w-[9rem] flex-1">
        <div className="break-words text-xs text-foreground">
          {p.flag} {p.name} <span className="text-muted-foreground">({p.age})</span>
        </div>
        {p.retiredParent && <p className="text-[10px] text-primary">Son of {p.retiredParent} in this save</p>}
        <div className="text-[11px] text-muted-foreground">
          Now {p.rating} · scout says he tops out {p.lowGuess} to {p.highGuess} · {bandLabel(p)}
        </div>
        <ContractLengthPicker name={p.name} years={contract.years} lengths={contract.lengths} onChange={setLength} />
        <CommitmentEstimate career={career} age={p.age} years={contract.years} wage={contract.wage} bonus={contract.fee} />
      </div>
      <div className="shrink-0 text-right">
        <div className="text-[11px] text-muted-foreground mb-1">{contract.wage}k a week · {contract.fee > 0 ? fmt(contract.fee) : 'Free'}</div>
        <div className="flex gap-1">
          <button
            aria-label={`Sign him: ${p.name}`}
            onClick={() => contract.years === standard.years ? onPromote(p.id) : onPromote(p.id, contract.years)}
            disabled={!affordable || squadFull || !!registration}
            title={registration ?? undefined}
            className="min-h-11 text-xs font-bold rounded-lg px-3 border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            Sign him
          </button>
          <button
            aria-label={`Let go: ${p.name}`}
            onClick={() => onRelease(p.id)}
            className="min-h-11 text-xs rounded-lg px-3 border border-border text-muted-foreground hover:text-foreground transition-colors"
          >
            Let go
          </button>
        </div>
      </div>
    </div>
    {commit && <ProspectDevelopment career={career} kid={p} commit={commit} />}
    </div>
  );
}

function ScoutOnTheRoad({ s, onRecall }: { s: Scout; onRecall: (id: string) => void }) {
  return (
    <div className="flex items-center gap-2 py-1.5 border-b border-border/30 last:border-0">
      <span className="text-base shrink-0">{s.regionFlag}</span>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-foreground truncate">{s.name}</div>
        <div className="text-[11px] text-muted-foreground">
          {s.regionName} · {s.targetRole ?? 'Any position'} · {s.weeksLeft} report{s.weeksLeft === 1 ? '' : 's'} left · {s.found} found so far
        </div>
      </div>
      <button
        onClick={() => onRecall(s.id)}
        className="shrink-0 min-h-11 text-xs rounded-lg px-3 border border-border text-muted-foreground hover:text-foreground transition-colors"
      >
        Call him home
      </button>
    </div>
  );
}

/**
 * Round 116: the youth setup. Three things you can pour money into, three
 * scouts you can have on the road, and everyone they turn up sitting on the
 * books waiting for you to decide.
 */
export function AcademyScreen({ career, onUpgrade, onHire, onRecall, onPromote, onRelease, onCommit }: AcademyScreenProps) {
  /* Round 514: the money symbol follows the start option. Shadowing the
     import here is one line instead of a career argument on every call. */
  const money = moneyIn(career);
  const a = career.academy;
  const [picking, setPicking] = useState<string | null>(null);
  const [region, setRegion] = useState<string>(SCOUT_REGIONS[0].id);
  const [role, setRole] = useState<Position | ''>('');
  const [weeks, setWeeks] = useState<number>(SCOUT_TRIPS[1].weeks);
  const [positionFilter, setPositionFilter] = useState('');
  const [ageFilter, setAgeFilter] = useState('');
  const [reply, setReply] = useState('');
  const balance = currencySymbol(career) + formatNumber(Math.round(career.budget * 1_000_000));
  const offer = onCommit ? academyFamilyOffer(career) : null;
  const answer = (accept: boolean) => {
    if (!offer || !onCommit) return;
    if (!onCommit(current => current === career ? answerFamilyTrial(current, offer.kid.id, accept) : null)) {
      setReply('Could not save your decision. Try again.');
      return;
    }
    if (accept) { setPositionFilter(''); setAgeFilter(''); }
    setReply(accept ? `${offer.kid.name} joined the academy for ${money(offer.cost)}. Find him under On the books.`
      : `You declined ${offer.kid.name}'s request. No fee was charged.`);
  };
  const assignRef = useRevealScroll<HTMLDivElement>(`scout:${picking ?? ''}`, { skipFirst: true });
  /* Round 982: signing a kid used to make his row vanish and nothing else.
     The line names him and the deal he signed, read off the save, and only
     once the save really holds him in the first team squad. */
  const { cue, press } = useDeskCue<string, CareerState>(career);
  /* The promotion's whole footprint, checked on the save itself rather than
     on a second run of the engine (which deep copies the career): he is off
     the books, an academy graduate of his name is new in the squad, and the
     kitty is down by exactly his fee. */
  const promoteRead = (prospectId: string, years?: number): DeskCueRead<CareerState> | null => {
    const kid = a?.prospects.find(x => x.id === prospectId);
    if (!kid) return null;
    const had = new Set(career.squad.map(x => x.id));
    const contract = academyContract(career, kid, years);
    const budgetAfter = contract.fee === 0 ? career.budget : Math.round((career.budget - contract.fee) * 100) / 100;
    return after => {
      const got = after.squad.find(x => !had.has(x.id) && x.name === kid.name && x.academyGrad);
      if (!got || got.contractYears !== contract.years || got.wage !== contract.wage
        || (after.academy?.prospects ?? []).some(x => x.id === prospectId) || after.budget !== budgetAfter) return null;
      /* What he cost, off the two saves, worded the way his row prices him. */
      const fee = Math.round((career.budget - after.budget) * 100) / 100;
      return `${got.name} has joined the first team. ${got.contractYears ?? 0} years at ${got.wage ?? 0}k a week, ${fee > 0 ? `${money(fee)} to sign` : 'free to sign'}.`;
    };
  };
  const promote = (prospectId: string, years?: number) => press(prospectId, promoteRead(prospectId, years), () => {
    if (years === undefined) onPromote(prospectId);
    else onPromote(prospectId, years);
  });

  if (!a) {
    return <p className="text-xs text-muted-foreground text-center py-6">Your academy opens the first time you play a match.</p>;
  }

  const cand = a.candidates.find(c => c.id === picking) ?? null;
  const squadFull = squadPlacesUsed(career) >= 30;
  const positions = [...new Set(a.prospects.map(p => p.position))].sort();
  const ages = [...new Set(a.prospects.map(p => p.age))].sort((x, y) => x - y);
  const prospects = a.prospects
    .filter(p => (!positionFilter || p.position === positionFilter) && (!ageFilter || p.age === Number(ageFilter)))
    .sort((x, y) => y.highGuess - x.highGuess);

  return (
    <div className="space-y-2">
      {offer && <section aria-label="Academy request" className="rounded-xl border border-primary/40 bg-card p-3 space-y-2 text-xs">
        <h3 className="flex items-center gap-1 text-primary font-semibold"><GraduationCap className="size-4" /> A place in the academy</h3>
        <p>{offer.kid.retiredParent} retired this summer. His son <strong>{offer.kid.name}</strong> has asked to join the academy.</p>
        <p className="text-muted-foreground">Fictional family story in this save · Decide before the summer window closes.</p>
        <p>{offer.kid.position} · Age {offer.kid.age} · Rated {offer.kid.rating} · Scout estimate {offer.kid.lowGuess} to {offer.kid.highGuess}</p>
        <p className="text-muted-foreground">One academy place · {a.prospects.length}/{MAX_PROSPECTS} filled · {balance} available. A senior contract is a separate decision.</p>
        {offer.blocked && <p className="text-amber-400">{offer.blocked}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-lg bg-primary text-primary-foreground px-3 py-2 font-semibold disabled:opacity-40"
            disabled={!!offer.blocked} onClick={() => answer(true)}>Admit for {money(offer.cost)}</button>
          <button type="button" className="rounded-lg border border-border px-3 py-2" onClick={() => answer(false)}>Decline</button>
        </div>
      </section>}
      {reply && <p role="status" className="text-xs text-muted-foreground">{reply}</p>}
      {/* ---- the three levels ---- */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <GraduationCap className="w-3 h-3" /> The setup · {balance} to spend
        </div>
        <div className="space-y-2">
          {(['recruitment', 'coaching', 'facilities'] as FacilityKind[]).map(kind => {
            const level = a[kind];
            const cost = academyUpgradeCost(level);
            const maxed = level >= 20;
            return (
              <div key={kind}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-foreground">
                    {FACILITY_INFO[kind].emoji} {FACILITY_INFO[kind].label}
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className={cn('text-xs font-bold', levelTone(level))}>{level}/20</span>
                    <button
                      onClick={() => onUpgrade(kind)}
                      disabled={maxed || cost > career.budget}
                      className="text-[9px] font-bold rounded-full px-2 py-0.5 border border-gold/50 text-gold hover:bg-gold/10 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                    >
                      {maxed ? 'Maxed' : `Upgrade ${money(cost)}`}
                    </button>
                  </span>
                </div>
                <div className="h-1 rounded-full bg-secondary overflow-hidden mt-1">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: `${(level / 20) * 100}%` }} />
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{FACILITY_INFO[kind].blurb}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---- scouts ---- */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <Search className="w-3 h-3" /> Scouting network · {a.scouts.length}/{MAX_SCOUTS} on the road
        </div>
        {a.scouts.length === 0 && (
          <p className="text-[10px] text-muted-foreground mb-1.5">Nobody is out looking for you. Send someone and reports start landing while the season runs.</p>
        )}
        {a.scouts.map(s => <ScoutOnTheRoad key={s.id} s={s} onRecall={onRecall} />)}

        <ScoutReports academy={a} />
        {a.scouts.length < MAX_SCOUTS && (
          <div className="mt-2 pt-2 border-t border-border/50">
            <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Available</div>
            <div className="grid grid-cols-1 gap-1">
              {a.candidates.map(c => (
                <button
                  key={c.id}
                  onClick={() => setPicking(picking === c.id ? null : c.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors',
                    picking === c.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-xs text-foreground truncate">{c.name}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      Contacts {stars(c.network)} · Judgement {stars(c.judgement)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] font-bold text-gold">{money(c.fee)} base</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {cand && (
          <div ref={assignRef} className="mt-2 pt-2 border-t border-border/50 space-y-1.5">
            <div className="text-sm text-foreground font-bold">Send {cand.name} where?</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium">Country</span>
                <select value={region} onChange={e => setRegion(e.target.value)}
                  className="block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">
                  {SCOUT_REGIONS.map(r => <option key={r.id} value={r.id}>{r.flag} {r.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Target position</span>
                <select value={role} onChange={e => setRole(e.target.value as Position | '')}
                  className="block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">
                  <option value="">Any position</option>
                  {ALL_POSITIONS.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium">Trip length</span>
                <select value={weeks} onChange={e => setWeeks(Number(e.target.value))}
                  className="block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">
                  {SCOUT_TRIPS.map(t => <option key={t.weeks} value={t.weeks}>{t.label}</option>)}
                </select>
              </label>
            </div>
            <p className="text-xs text-muted-foreground">You get a report each training round. Busy months have more rounds.</p>
            {role && <p className="text-xs text-muted-foreground">Only send {role} prospects. A focused search can bring back fewer names.</p>}
            <button
              onClick={() => {
                if (role) onHire(cand.id, region, weeks, role);
                else onHire(cand.id, region, weeks);
                setRole('');
                setPicking(null);
              }}
              disabled={tripCost(cand, weeks) > career.budget}
              className="min-h-11 w-full rounded-lg bg-primary text-primary-foreground text-sm font-bold py-1.5 disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              Send him for {money(tripCost(cand, weeks))}
            </button>
          </div>
        )}
      </div>

      {/* ---- the kids ---- */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <ArrowUpCircle className="w-3 h-3" /> On the books · {a.prospects.length}/{MAX_PROSPECTS}
        </div>
        {(a.prospects.length > 0 || positionFilter || ageFilter) && (
          <>
            <div className="flex flex-wrap items-end gap-2 mb-2">
              <label className="flex flex-1 min-w-[100px] max-w-full flex-col gap-1 text-[10px] text-muted-foreground">
                Position
                <select value={positionFilter} onChange={e => setPositionFilter(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-border bg-secondary px-2 text-xs text-foreground">
                  <option value="">All positions</option>
                  {positionFilter && !positions.some(p => p === positionFilter) && <option value={positionFilter}>{positionFilter}</option>}
                  {positions.map(position => <option key={position} value={position}>{position}</option>)}
                </select>
              </label>
              <label className="flex flex-1 min-w-[100px] max-w-full flex-col gap-1 text-[10px] text-muted-foreground">
                Age
                <select value={ageFilter} onChange={e => setAgeFilter(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-border bg-secondary px-2 text-xs text-foreground">
                  <option value="">All ages</option>
                  {ageFilter && !ages.includes(Number(ageFilter)) && <option value={ageFilter}>{ageFilter}</option>}
                  {ages.map(age => <option key={age} value={age}>{age}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => { setPositionFilter(''); setAgeFilter(''); }} disabled={!positionFilter && !ageFilter} className="min-h-[44px] rounded-lg border border-border px-3 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40">
                Reset filters
              </button>
            </div>
            <p role="status" className="text-[10px] text-muted-foreground mb-2">Showing {prospects.length} of {a.prospects.length} prospects</p>
          </>
        )}
        {a.prospects.length === 0 && (
          <p className="text-[10px] text-muted-foreground">
            Nobody yet. Intake day comes round every summer and the better your recruitment, the better the group.
          </p>
        )}
        {a.prospects.length > 0 && prospects.length === 0 && (
          <p className="text-[10px] text-muted-foreground">No prospects match those filters. Try another position or age, or reset filters.</p>
        )}
        {squadFull && prospects.length > 0 && (
          <p className="text-[10px] text-yellow-400 mb-1">{januarySpotNotice(career) ?? 'Your squad is full. Sell or release someone before you sign another kid.'}</p>
        )}
        {prospects.some(p => p.age < 18) && (
          <p className="text-[10px] text-muted-foreground mb-1">Players under 18 can sign for up to three years.</p>
        )}
        <AcademyRisk academy={a} />
        {prospects.map(p => (
          <ProspectRow
            fmt={money}
            key={p.id} p={p} career={career} commit={onCommit} squadFull={squadFull} registration={prospectRegistrationRefusal(career, p)}
            onPromote={promote} onRelease={onRelease}
          />
        ))}
        {a.preview && <p className="text-[11px] text-muted-foreground mt-1.5 italic">{a.preview}</p>}
        {/* Round 982: the card is not a spaced stack, so the zero height
            anchor adds nothing to it and the line is drawn over its foot. */}
        <DeskCueLine cue={cue} testId="cm-academy-cue" />
      </div>
      <GraduateHistory career={career} />
      <CelebrationStyles />
    </div>
  );
}
