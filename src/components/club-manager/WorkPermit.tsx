import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { historicalWorkPermit, type CareerState } from '@/lib/clubManager';
import { birthGroups, escMatchTypes, escPlaces, permitExceptions, faPermitWindow, finishes, permitEstimate, permitPercent, permitSource, rankingGroups, stages,
  weightedMinutes, type MinutesRow, type Band, type PermitScenario } from '@/lib/clubManagerPermit';

const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function LoanPermit({ career }: { career: CareerState }) {
  const record = historicalWorkPermit(career);
  if (!record) return null;
  const { borrower, parent, player, clearance, end, pending, held } = record;
  return <section aria-label="Loan permit" className="rounded-xl border border-border bg-card p-3 text-xs leading-relaxed">
    <strong>{player} · {pending ? 'Waiting for a work permit' : 'Work permit cleared'}</strong>
    <p>{pending ? `Neither club can pick him yet. ${borrower} can register him from ${day(clearance)}.`
      : `Cleared for ${borrower} from ${day(clearance)}.`} {held && 'One squad place is on hold.'}</p>
    <p className="text-muted-foreground">{parent} own his contract. His loan ends on {day(end)}.</p>
  </section>;
}

type Target = { name: string; club?: string; position: string; worldRosterKey?: string };
const keyOf = (t: Target) => JSON.stringify([t.worldRosterKey, t.name, t.club, t.position]);
const bandLabels = ['Unknown', 'Band 1', 'Band 2', 'Band 3', 'Band 4', 'Band 5', 'Band 6'];
const cups = ['Unknown', 'Band 1 cups', 'Band 2 cups', 'Band 3 cups'];
const control = 'min-h-11 min-w-0 w-full appearance-none rounded-lg border border-border bg-card px-2 text-sm text-foreground';

function Pick({ label, options, value, onChange }: {
  label: string; options: readonly string[]; value: number; onChange: (i: number) => void;
}) {
  return <label className="block min-w-0">{label}
    <span className="relative mt-1 flex items-center">
      <select className={control + ' pr-7'} value={value} onChange={e => onChange(Number(e.target.value))}>
        {options.map((option, index) => <option key={index} value={index}>{option}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 h-4 w-4" aria-hidden="true" />
    </span>
  </label>;
}

type Breakdown = { rows: MinutesRow[]; gap: string };
const blankClub = (band: number): MinutesRow => ({ days: '', played: '', available: '', band });

function Split({ value, set, continental, firstBand }: {
  value?: Breakdown; set: (next?: Breakdown) => void; continental: boolean; firstBand?: number;
}) {
  const label = continental ? 'continental' : 'league';
  const fields = continental ? ['No cup', ...bandLabels.slice(1, 4)] : bandLabels;
  const score = value && weightedMinutes(value.rows, value.gap, continental);
  function numberField(name: string, input: string, change: (v: string) => void) {
    return <label className="block min-w-0">{name}
      <input className={control + ' mt-1'} inputMode="numeric" type="text" value={input}
        onChange={e => change(e.target.value)} />
    </label>;
  }
  return <div className="space-y-2">
    <button type="button" className="min-h-11 text-left font-semibold text-primary"
      aria-expanded={!!value} onClick={() => set(value ? undefined : {
        rows: [blankClub(firstBand ?? (continental ? 1 : 0)), blankClub(0)], gap: '0',
      })}>{value ? 'Use one ' + label + ' percentage' : 'Split ' + label + ' minutes by club'}</button>
    {value && <div className="space-y-2 rounded-lg border border-border p-2">
      <p>Cover the last 365 days. Combine any spells at the same club. Leave out minutes he was unavailable for.</p>
      {value.rows.map((row, i) => {
        const updateRow = (patch: Partial<MinutesRow>) => set({ ...value, rows: value.rows.map((r, j) =>
          j === i ? { ...r, ...patch } : r) });
        const name = 'Club ' + (i + 1);
        return <fieldset className="min-w-0 space-y-2" key={i}>
          <legend className="font-semibold">{name}</legend>
          <div className="grid grid-cols-2 gap-2">
            <Pick label={continental ? 'Cup' : 'League'} options={fields} value={row.band} onChange={band => updateRow({ band })} />
            {numberField('Days', row.days, days => updateRow({ days }))}
            {(!continental || row.band > 0) && <>
              {numberField('Played', row.played, played => updateRow({ played }))}
              {numberField('Available', row.available, available => updateRow({ available }))}
            </>}
          </div>
          {value.rows.length > 1 && <button type="button" className="min-h-11 text-muted-foreground"
            onClick={() => set({ ...value, rows: value.rows.filter((_, j) => j !== i) })}>Remove {name}</button>}
        </fieldset>;
      })}
      <button type="button" className="min-h-11 font-semibold text-primary"
        onClick={() => set({ ...value, rows: [...value.rows, blankClub(0)] })}>Add another club</button>
      {numberField('Days without a club', value.gap, gap => set({ ...value, gap }))}
      {score && ('error' in score ? <p className="text-amber-400">{score.error}</p>
        : <p className="font-semibold">{score.percent}% of available {label} minutes
          {score.band && ' · Best level was Band ' + score.band}
          {score.singleCup && '. Only one club played in a continental cup, so its percentage counts in full.'}</p>)}
    </div>}
  </div>;
}

function OtherRoutes({ result, facts, domesticLoan }: {
  result: ReturnType<typeof permitEstimate>; facts: PermitScenario; domesticLoan: boolean;
}) {
  const [loan, setLoan] = useState(false);
  const [age, setAge] = useState(0);
  const [match, setMatch] = useState(0);
  const [count, setCount] = useState(0);
  const [percent, setPercent] = useState('');
  const [held, setHeld] = useState(0);
  const [senior, setSenior] = useState(false);
  const [youth, setYouth] = useState(false);
  const birth = facts.youthDebut ? 3 : age;
  const route = permitExceptions(result, birth, match, count ? count - 1 : undefined, facts.rank);
  const valid = /^\d{1,3}$/.test(percent) && Number(percent) <= 100;
  const slots = valid && held ? escPlaces(Number(percent), held - 1, senior, youth) : undefined;
  const onLoan = domesticLoan && loan;
  if (route.ordinary && !domesticLoan) return null;
  return <details className="rounded-lg border border-border bg-card p-3" data-permit-routes>
    <summary className="min-h-11 cursor-pointer content-center font-semibold">
      {route.ordinary ? 'Check a domestic ESC loan' : 'Check other routes'}
    </summary>
    <div className="space-y-3">
      <p>Elite Significant Contribution (ESC) places let clubs make a case for eligible players who miss the usual points target.</p>
      {domesticLoan && <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={loan} onChange={e => setLoan(e.target.checked)} />
        Borrowing a player who already uses an ESC place
      </label>}
      {onLoan ? <p>The parent keeps its place during the loan. You need one free too. Yours opens up when he goes back.
        If he gets cleared to leave the ESC route during the loan, both places open up.</p>
        : route.ordinary ? <p>The permanent move already meets a regular threshold. You still need clearance.</p>
          : <>
            {route.panel && <p><strong>Exceptions panel</strong> · With 10 to 14 points, show what held him back and how he’d have reached 15 without it.
              The panel can recommend him. The FA decides.</p>}
            {facts.youthDebut ? <p>Born from 2005, based on the debut box above.</p> :
              <Pick label="Birth year" options={birthGroups}
                value={age} onChange={setAge} />}
            {route.ageEligible === undefined ? <p>Check his birth year first. A rating or age estimate won’t do.</p>
              : !route.ageEligible ? <p>He misses the 1 January 2003 cutoff for a new ESC application.</p>
                : <>
                  <p>Use one type of qualifying appearance in the last 24 months. Leave out friendlies.
                    Domestic games need to be in eligible senior or youth competitions from bands 1 to 5.</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Pick label="Qualifying match type" options={escMatchTypes} value={match}
                      onChange={i => { setMatch(i); setCount(0); }} />
                    <Pick label="Appearances in that group" options={['Unknown', '0', '1', '2', '3', '4', '5 or more']}
                      value={count} onChange={setCount} />
                  </div>
                  <p aria-live="polite">{!match ? 'Choose his strongest group of matches.'
                    : !route.minimum ? 'Choose the FA average world ranking above to check international appearances.'
                      : route.canShowEvidence ? 'He meets this match minimum. You still need evidence he can make a major impact.'
                        : route.minimum === 1 ? 'He needs one appearance in this group.' : 'He needs five appearances in this group.'}</p>
                  {route.youth && <p><strong>Youth panel</strong> · Born from 1 January 2005, he can also be considered if other routes fail.
                    Show his potential and how he’d improve the English game. He’d still use an ESC place.</p>}
                </>}
          </>}
      {(onLoan || !route.ordinary && route.ageEligible === true) && <div className="space-y-2 border-t border-border pt-3">
        <p className="font-bold">Your club’s places</p>
        <p>Use the club’s weighted minutes for England-qualified players (EQP), rounded to a whole percent. Include loans in the places already used.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label>Weighted EQP minutes (%)
            <input className={control + ' mt-1'} inputMode="numeric" value={percent}
              aria-invalid={!!percent && !valid} onChange={e => setPercent(e.target.value)} />
          </label>
          <Pick label="ESC places in use" options={['Unknown', '0', '1', '2', '3', '4']} value={held} onChange={setHeld} />
        </div>
        {percent && !valid && <p className="text-destructive">Enter a whole number from 0 to 100.</p>}
        <p>Tick each bonus your club qualifies for. Each needs an average of at least three qualifying players per season over the reference period.</p>
        <label className="flex min-h-11 items-start gap-2">
          <input className="mt-1" type="checkbox" checked={senior} onChange={e => setSenior(e.target.checked)} />
          Senior bonus · Each played 45+ minutes in three competitive England games and at least 30% of available club minutes
        </label>
        <label className="flex min-h-11 items-start gap-2">
          <input className="mt-1" type="checkbox" checked={youth} onChange={e => setYouth(e.target.checked)} />
          Youth bonus · Each qualifying youth played 45+ minutes in three England U20 or U21 games
        </label>
        <div className="rounded-lg bg-secondary p-3" aria-live="polite" data-permit-places>
          {!slots ? 'Enter your percentage and places in use to check capacity.' : <>
            <p className="font-semibold">{slots.open} free out of {slots.limit} · {slots.used} in use</p>
            <p>{slots.open
              ? `If approved, this ${onLoan ? 'loan' : 'move'} would leave ${slots.open - 1} free.`
              : slots.used > slots.limit ? 'Existing players keep their places. You can’t add anyone until usage drops below the limit.'
                : 'No room for another ESC player. You need a free place first.'}</p>
            {!onLoan && <p>A permanent transfer frees the seller’s place if he used one there.</p>}
          </>}
        </div>
      </div>}
      {!onLoan && !route.ordinary && <p>After a final refusal, you need a change in circumstances to try again in the same window.</p>}
    </div>
  </details>;
}

function Score({ band, domesticLoan }: { band?: Band; domesticLoan: boolean }) {
  const [facts, setFacts] = useState<PermitScenario>({ league: band });
  const [values, edit] = useState({ international: '', minutes: '', continent: '' });
  const [leagueSplit, setLeagueSplit] = useState<Breakdown>();
  const [cupSplit, setCupSplit] = useState<Breakdown>();
  const league = leagueSplit && weightedMinutes(leagueSplit.rows, leagueSplit.gap, false);
  const cup = cupSplit && weightedMinutes(cupSplit.rows, cupSplit.gap, true);
  const result = permitEstimate({
    ...facts,
    ...(league && 'percent' in league && { minutes: league.percent, minutesLeague: league.band }),
    ...(cup && 'percent' in cup && { continent: cup.percent, competition: cup.band as PermitScenario['competition'] }),
  });
  const update = (change: Partial<PermitScenario>) => setFacts(prev => ({ ...prev, ...change }));
  const splitError = (league && 'error' in league) || (cup && 'error' in cup);
  const invalid = Object.entries(values).some(([key, value]) =>
    !(key === 'minutes' && leagueSplit || key === 'continent' && cupSplit) && value && permitPercent(value) == null);
  function percent(key: keyof typeof values, label: string) {
    const value = values[key];
    const bad = !!value && permitPercent(value) == null;
    return <label className="block min-w-0">{label}
      <input className={control + ' mt-1'} type="text" inputMode="decimal" placeholder="Unknown" value={value}
        aria-invalid={bad} onChange={e => {
          const next = e.target.value.replace(',', '.');
          edit(old => ({ ...old, [key]: next }));
          update({ [key]: permitPercent(next) ?? undefined });
        }} />
      {bad && <span className="text-destructive">Enter 0 to 100 with up to two decimal places.</span>}
    </label>;
  }
  const minimum = facts.league && [30, 40, 50, 60, 70, 80, 90].find(minutes =>
    permitEstimate({ league: facts.league, eligibleClub: true, minutes }).total >= 15);
  const line = result.automatic ? 'Meets the international appearance threshold.'
    : !result.short ? 'Meets the 15-point threshold.' : `${result.short} more ${result.short === 1 ? 'point' : 'points'} needed.`;
  return <div className="space-y-3">
    {facts.league && <p className="rounded-lg bg-card p-2 font-semibold">
      {minimum ? `One route in Band ${facts.league} is a league squad place and ${minimum}% of available league minutes.`
        : `Even 100% of league minutes and a squad place in Band ${facts.league} need help from another category.`}
    </p>}
    <p>Try a scouting scenario. Blank stats score zero. Use available minutes over the last 12 months.
      If he changed clubs or spent time without a team, split his minutes below.</p>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Pick label="Current club’s league" value={facts.league ?? 0} options={bandLabels}
        onChange={i => update({ league: (i || undefined) as Band | undefined })} />
      {!leagueSplit && percent('minutes', 'League minutes played (%)')}
    </div>
    <Split value={leagueSplit} set={setLeagueSplit} continental={false} firstBand={facts.league} />
    <p className="text-muted-foreground">{band ? `The selling club plays in Band ${band}. ` : ''}
      Use the last club if he hasn’t made a squad in the first window. A free agent needs a club in the preceding half-season for club points.</p>
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" checked={!!facts.eligibleClub} onChange={e => update({ eligibleClub: e.target.checked })} />
      Made a league or continental squad, or played at least 1% of cup minutes for this club
    </label>
    <Pick label="On loan and played for the parent first team in the last 12 months?"
      options={['No or unknown', ...bandLabels.slice(1).map(label => 'Yes, parent in ' + label)]}
      value={facts.parentAppearance ?? 0} onChange={i => update({ parentAppearance: (i || undefined) as Band | undefined })} />
    {!!facts.parentAppearance && <p>{!facts.league ? 'Choose the loan club’s league first.'
      : facts.parentAppearance < facts.league ? 'The higher parent band counts for club points only.'
        : 'The parent is in the same or a lower band. Use the loan club for club points.'}</p>}
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" checked={!!facts.youthDebut} onChange={e => update({ youthDebut: e.target.checked })} />
      Born from 1 Jan 2005 and made his senior debut here in the last 12 months
    </label>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Pick label="FA average world ranking" options={['Unknown', ...rankingGroups]} value={(facts.rank ?? -1) + 1}
        onChange={i => update({ rank: i ? i - 1 : undefined })} />
      {percent('international', 'Senior international games played (%)')}
    </div>
    <p className="text-muted-foreground">Use available competitive games over 24 months, or 12 if born from 1 Jan 2005.
      Include friendlies if under 30% of games were competitive.
      {result.target != null && ` This ranking needs ${result.target}% for an automatic pass.`}</p>
    <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Add cup minutes and last season’s results</summary>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <p className="sm:col-span-2">Band 1 covers the Champions League and Libertadores. Band 2 covers Europa, Conference,
          Sudamericana and the Club World Cup. Other continental cups are Band 3.</p>
        {!cupSplit && <><Pick label="Continental competition" options={cups} value={facts.competition ?? 0}
          onChange={i => update({ competition: (i || undefined) as PermitScenario['competition'] })} />
        {percent('continent', 'Continental minutes played (%)')}</>}
        <div className="sm:col-span-2">
          <Split value={cupSplit} set={setCupSplit} continental firstBand={facts.competition} />
        </div>
        <p className="sm:col-span-2">Only include a finish if he made a league squad or played at least 1% of domestic cup minutes.
          A continental squad place also counts for cup progress. Use the best eligible result once per category.</p>
        <Pick label="Last club’s league" options={bandLabels} value={facts.lastLeague ?? 0}
          onChange={i => update({ lastLeague: (i || undefined) as Band | undefined })} />
        <Pick label="Eligible league finish" options={finishes} value={facts.finish ?? 0} onChange={finish => update({ finish })} />
        <Pick label="Last club’s competition" options={cups} value={facts.lastCompetition ?? 0}
          onChange={i => update({ lastCompetition: (i || undefined) as PermitScenario['lastCompetition'] })} />
        <Pick label="Eligible cup progress" options={stages} value={facts.progression ?? 0} onChange={progression => update({ progression })} />
      </div>
    </details>
    <div role="status" className="space-y-1 rounded-lg border border-border bg-card p-3">
      {splitError ? <p>Finish the {league && 'error' in league ? 'league' : 'continental'} minutes split before using this estimate.</p>
        : invalid ? <p>Check the highlighted percentages before using this estimate.</p> : <>
        <strong>{result.automatic ? 'Auto pass' : `${result.total} points`} · {line}</strong>
        <p>League minutes or debut {result.domestic} · Club {result.quality} · Internationals {result.automatic ? 'auto' : result.international}
          {' '}· Cup minutes {result.continental} · Finish {result.position} · Cup progress {result.progress}</p>
        {!result.automatic && result.short > 0 && <p>{result.total >= 10
          ? 'An exceptions panel needs evidence of exceptional circumstances.'
          : 'Check the youth and special contribution routes separately.'}</p>}
      </>}
    </div>
    {!splitError && !invalid && <OtherRoutes facts={facts} result={result} domesticLoan={domesticLoan} />}
    <p>For a sponsored move, get the FA endorsement, sponsorship certificate and work permission before training or playing.</p>
  </div>;
}

function Check({ career, target }: { career: CareerState; target: Target }) {
  const [route, setRoute] = useState(0);
  const { band, domesticLoan } = permitSource(career, target.club);
  return <div className="space-y-2">
    <Pick label="Work status to check" value={route} onChange={setRoute}
      options={['Unknown', 'Free to work here', 'Needs sponsorship']} />
    {route === 0 && <p>Check his right to work for your club. A national team or flag won’t tell you his passport or visa.</p>}
    {route === 1 && <p>With an independent right to work here, he doesn’t need the sponsored player route. Check registration separately.</p>}
    {route === 2 && <>
      {target.club && <p className="font-semibold">{domesticLoan
        ? 'No fresh endorsement for this loan. The parent club keeps sponsorship. A permanent move needs a new application.'
        : 'An overseas loan and a permanent signing both need an endorsement.'}</p>}
      {domesticLoan && <p>Use the points for a permanent move. For a loan, check the parent’s endorsement is valid.
        An existing ESC player also needs a free place here.</p>}
      <Score band={band} domesticLoan={domesticLoan} />
    </>}
  </div>;
}

export function WorkPermit({ career, players }: { career: CareerState; players: Target[] }) {
  const [open, setOpen] = useState(false);
  const [choice, choose] = useState('');
  if (!players.length || !faPermitWindow(career)) return null;
  const index = Math.max(0, players.findIndex(p => keyOf(p) === choice));
  const player = players[index];
  return <div className="min-w-0 rounded-xl border border-border bg-secondary/30 text-xs leading-relaxed" data-cm-permit>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-11 w-full items-center justify-between gap-2 px-3 font-semibold">
      Check work permit <ChevronDown aria-hidden="true" className={open ? 'h-4 w-4 rotate-180' : 'h-4 w-4'} />
    </button>
    {open && <div className="space-y-2 px-3 pb-3">
      <p>England · 2026/27 · New applications this season. This estimate won’t change your save or approve a move.</p>
      <Pick label="Player on this page" options={players.map(p => p.name + ' · ' + (p.club ?? p.position))} value={index}
        onChange={i => choose(keyOf(players[i]))} />
      <Check key={keyOf(player)} career={career} target={player} />
    </div>}
  </div>;
}
