import { RaceRadio } from './RaceRadio';
import { ManagerLink, PlayingRecord } from './AppointmentDesk';
import { Specialties } from './Specialties';
import { StoryDesk } from './StoryDesk';
import { OpponentReport } from './FixtureDesk';
import { HalftimeDesk } from './HalftimeDesk';
import { careerTraits } from '@/lib/careerWorld/traits';
import { PracticeRoom } from './PracticeRoom';
import { Rivals, RivalStatus } from './Rivals';
import { Paths, PlanBenefits, Specialist } from './DevelopmentPaths';
import { DestinationReport } from './DestinationReport';
import { RecordBook } from './RecordBook';
import { CurrentDeal, Finances } from './Finances';
import { pending } from '@/lib/careerWorld/life';
import { PromisePlan, Relationships } from './Relationships';
import { isTour, stageName } from '@/lib/careerWorld/tourRounds';
import { TourDesk, TourPreview } from './TourDesk';
import { useState } from 'react';
import { Target, Wallet, MessagesSquare, Wrench, Flag, ListOrdered, ArrowRight, CalendarDays, ChartNoAxesColumn, CirclePlay, GitBranch, Trophy, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { offers, move } from '@/lib/careerWorld/market';
import { teamManagerRole } from '@/lib/careerWorld/teamSports';
import { FilmRoom } from './FilmRoom';
import { seasonScore } from '@/lib/careerWorld/score';
import { contracts, dilemma, endOfSeason, eventContext, previewPlan, seasonLimit, skillCost, PEAK_COST, training, type Plan, type World } from '@/lib/careerWorld/engine';
import { leadStrategies, isRace } from '@/lib/careerWorld/garage';
import { GarageDesk, StrategySummary, Teammates } from './RaceDesk';
import { TeamStats } from './TeamStats';
import { PositionBattle, Squad } from './TeamDesk';
import { EventReport, SeasonLog, Standings } from './Results';
import { clubSport, label, Metric, money, panel, Pick, type Screen, showsRole, signed, subtle, title } from './shared';

function option(o: ReturnType<typeof training>[number]) {
  const effects = [
    o.energy && signed(o.energy) + ' energy', o.morale && signed(o.morale) + ' morale',
    o.trust && signed(o.trust) + ' trust', o.xp && signed(o.xp) + ' XP',
    o.cash && (o.cash > 0 ? '+' : '') + money(o.cash), o.boost && signed(o.boost) + ' to each skill',
  ].filter(Boolean).join(' · ');
  return { name: o.title, description: o.reason, effects };
}

function Deal({ w, index }: { w: World; index: number }) {
  const deal = contracts(w)[index];
  return <div className="space-y-1 text-sm">
    <strong className="font-display text-base">{deal.name}</strong>
    <p>{money(deal.base)} per event + {money(deal.bonus)} when performance reaches {deal.target}/100.</p>
  </div>;
}

function Planner({ f, w, send, plan, setPlan, open, finances }: Screen & { finances: () => void; open: () => void; plan: Plan; setPlan: (p: Plan) => void }) {
  const unit = w.job === 'manager' && clubSport(f) ? teamManagerRole(f.id, plan.unit ?? w.role) : undefined;
  const incident = dilemma(w);
  const quote = previewPlan(w, plan)!;
  const round = w.events.length;
  const manual = w.garage?.secondCall != null;
  const valid = quote.cost + w.resources >= 0;
  return <div className="grid items-start gap-4 lg:grid-cols-[1fr_18rem]">
    <section className={panel + ' space-y-5'}>
      <header className="space-y-1.5 border-b pb-4">
        <p className={label}>Up next · {round + 1} / {f.calendar.length}</p>
        <h2 className="font-display text-2xl font-bold text-primary">{f.calendar[round]}</h2>
        <p className="text-sm leading-relaxed">{f.preview({ ...eventContext(w), role: plan.unit ?? w.role })}</p>
        {f.fixtures && <OpponentReport f={f} w={w} />}
        {isTour(f.id) && <TourPreview w={w} f={f} />}
      </header>
      <Pick group="choice" legend={incident.prompt} options={incident.options.map(option)} selected={plan.choice} onPick={choice => setPlan({ ...plan, choice })} />
      <PromisePlan w={w} f={f} plan={plan} setPlan={setPlan} open={open} />
      <Pick group="prep" legend="Preparation" options={training(w).map(option)} selected={plan.prep} onPick={prep => setPlan({ ...plan, prep })} />
      {unit && <div>
        <label className="font-display text-base font-bold">Starting unit
          <select className="my-1.5 min-h-11 w-full rounded-md border bg-background px-2 text-base font-normal" value={plan.unit ?? w.role}
            onChange={e => setPlan({ ...plan, unit: e.target.value })}>
            {f.roles.map(r => <option key={r} value={r}>{teamManagerRole(f.id, r)?.name}</option>)}
          </select>
        </label>
        <p className={subtle}>{unit.description}</p>
      </div>}
      <Pick group="tactic" legend={manual ? 'Lead car strategy' : w.job === 'manager' ? 'Management plan' : 'Competition strategy'}
        options={manual ? leadStrategies(f.id) : f.plans[w.job]}
        selected={plan.tactic} onPick={tactic => setPlan({ ...plan, tactic })} />
      {isRace(f.id) && <StrategySummary f={f} w={w} plan={plan} />}
      {valid && <PracticeRoom f={f} w={w} plan={plan} pick={tactic => setPlan({ ...plan, tactic })} />}
    </section>
    <aside className={panel + ' space-y-4 lg:sticky lg:top-20'}>
      <h3 className={title}>Before the event</h3>
      {(quote.squad || quote.battle) && <div aria-live="polite" className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
        <p className={label}>{quote.squad ? 'Starting unit' : 'Projected role'}</p>
        <p className="mt-1 font-semibold">{quote.squad?.note ?? quote.battle?.note}</p>
        <p className="mt-1 text-xs">{quote.squad ? 'Edit starters in Squad.' : 'See the score breakdown in My role.'}</p>
      </div>}
      <dl aria-live="polite" className="grid grid-cols-2 gap-2">
        <Metric name="Effective OVR" value={quote.effective.rating} />
        <Metric name="Setback risk" value={quote.risk + '%'} />
        <Metric name="Energy" value={quote.energy} /><Metric name="Morale" value={quote.morale} />
        <Metric name="Trust" value={quote.trust} /><Metric name="Extra XP" value={'+' + quote.xp} />
      </dl>
      <div className="space-y-1.5 text-sm">
        {f.skills.map((s, i) => <p className="flex justify-between gap-1" key={s}>{s}
          <strong className="tabular-nums">{w.field[0].skills[i]} → {quote.effective.skills[i]}</strong></p>)}
        <p className="flex justify-between gap-1">Available funds <strong>{money(w.resources + quote.cost)}</strong></p>
      </div>
      {quote.specialty && <p className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
        <strong>{quote.specialty.name} · Rank {quote.specialty.rank}</strong><br />
        +{quote.specialtyGain} {f.skills[quote.specialty.skill]} · {quote.specialtyCost ? '−' + quote.specialtyCost + ' energy' : 'No energy cost'}
        {quote.specialtyGain < quote.specialty.bonus && ' · Skill capped'}
      </p>}
      {quote.filmGain > 0 && <p className="text-sm font-semibold text-primary">Film room · +{quote.filmGain} {f.skills[plan.tactic]}</p>}
      {quote.legacy > 0 && <p className="text-sm font-semibold text-primary">Legacy · +{quote.legacy} {f.skills[plan.tactic]} with this opening tactic</p>}
      {w.levels.includes(3) && <label className="block text-sm font-semibold">Peak for one event · {PEAK_COST} XP
        <select className="mt-1 min-h-11 w-full rounded-md border bg-background px-2 font-normal"
          value={quote.peak ?? ''} onChange={e => setPlan({ ...plan, peak: e.target.value === '' ? undefined : Number(e.target.value) })}>
          <option value="">Save XP</option>
          {f.skills.map((name, i) => w.levels[i] === 3 && <option key={i} value={i} disabled={!quote.gains[i]}>
            {name} · {w.xp < PEAK_COST ? 'Need XP' : quote.gains[i] ? '+' + quote.gains[i] : 'At cap'}
          </option>)}
        </select>
      </label>}
      {quote.trait && <p className="rounded-lg bg-secondary/70 p-3 text-sm">
        <strong>{quote.trait.name}</strong> · {quote.trait.benefit || 'No additional bonus with this plan. ' + quote.trait.effect}
      </p>}
      <PlanBenefits f={f} w={w} quote={quote} />
      {quote.booking && <div className="rounded-xl bg-secondary/60 p-3 text-sm" aria-live="polite">
        <p className={label}>Prepaid · {quote.booking.left} left</p>
        <p className="my-1 font-semibold">{quote.booking.name}</p>
        <p>{quote.booking.summary}</p>
        {quote.booking.left === 1 && <p className={subtle}>Ends after this event.</p>}
      </div>}
      {!!(quote.life.home || quote.life.coach || quote.life.sponsor) && <div className="space-y-1 border-t pt-3 text-sm">
        <p className={label}>Relationship benefits</p>
        {!!quote.life.home && <p>Friend · +{quote.life.home} morale included</p>}
        {!!quote.life.coach && <p>Staff support · +{quote.life.coach} XP included</p>}
        {!!quote.life.sponsor && <p>Sponsor · {money(quote.life.sponsor)} extra if you hit the performance target</p>}
      </div>}
      {w.recovery > 0 && <p role="status" className="text-sm font-medium">Recovery penalty · -6 to skills for {w.recovery} more {w.recovery === 1 ? 'event' : 'events'}.</p>}
      <p className={subtle}>Each event costs 6 energy. Below 70, skills drop. Below 60, you risk a two-event setback.</p>
      {!valid && <p role="alert" className="text-sm font-medium">Choose a lower-cost plan to stay within budget.</p>}
      {clubSport(f) && <div className="space-y-2 border-t pt-3">
        <Button className="min-h-12 w-full" variant="secondary" disabled={!valid}
          onClick={() => send({ type: 'playHalf', season: w.season, round, plan })}>
          Play first half <ArrowRight />
        </Button>
        <p className={subtle}>Pause at halftime to review stats and adjust tactics. Play event keeps your plan through the final whistle.</p>
      </div>}
      {isRace(f.id) && <div className="space-y-2 border-t pt-3">
        <Button className="min-h-12 w-full" variant="secondary" disabled={!valid}
          onClick={() => send({ type: 'qualify', season: w.season, round, plan })}>Run qualifying <ArrowRight /></Button>
        <p className={subtle}>Lock in preparation and setup. See the grid, then make calls {f.id === 'f1' ? 'at the start and before the first stops' : 'before each stage'}.</p>
      </div>}
      {isTour(f.id) && <div className="space-y-2 border-t pt-3">
        <Button className="min-h-12 w-full" variant="secondary" disabled={!valid}
          onClick={() => send({ type: 'beginTour', season: w.season, round, plan })}>
          Play {stageName(f.id, 0, w.role).toLowerCase()} <ArrowRight />
        </Button>
        <p className={subtle}>Play one round at a time and adjust tactics as you advance. Play event uses the same plan throughout.</p>
      </div>}
      <Button className="min-h-12 w-full" disabled={!valid} onClick={() => send({ type: 'compete', plan })}>Play event <ArrowRight /></Button>
      {f.calendar.length - round > 1 && <details className="text-sm">
        <summary className="cursor-pointer py-1 font-semibold text-primary">Quick sim options</summary>
        <p className={subtle + ' my-2'}>Play this plan first, then keep the same tactic. Later events choose free options, rest below 80 energy and leave XP unspent.{w.depth && ' After the first match, the higher match grade starts at each position.'} Stop when a promise needs a reply, at a setback or at the end of the season.</p>
        {f.calendar.length - round > 3 && <Button variant="outline" className="mb-2 w-full" disabled={!valid} onClick={() => send({ type: 'simulate', plan, until: 'three' })}>
          Sim next 3 events</Button>}
        <Button variant="outline" className="w-full" disabled={!valid} onClick={() => send({ type: 'simulate', plan, until: 'season' })}>
          Sim remaining {f.calendar.length - round} events</Button>
      </details>}
      <div className="space-y-2 border-t pt-3">
        <CurrentDeal f={f} w={w} />
        <Button variant="outline" className="w-full" onClick={finances}>{!round && !w.agreement ? 'Negotiate terms' : 'View statement'}</Button>
      </div>
    </aside>
  </div>;
}

function Development({ f, w, send }: Screen) {
  const closed = endOfSeason(f, w);
  return <section className="space-y-4">
    <div>
      <h2 className={title}>Development · {w.xp} XP</h2>
      <p className={subtle}>Each rank adds 3 to the base skill. At rank 2, pick one focus across all skills for the rest of the season. Rank 3 increases the focus bonus by 2 and unlocks a permanent trait worth 4 more in competition. All skills cap at 99.</p>
      {closed && !w.retired && w.season < seasonLimit(w) && <p className={subtle}>Sign a new deal to resume training.</p>}
    </div>
    <FilmRoom f={f} w={w} send={send} />
    <div className="grid gap-3 md:grid-cols-3">
      {f.skills.map((skill, i) => {
        const level = w.levels[i];
        const cost = skillCost(level);
        return <section key={skill} className={panel + ' flex flex-col gap-4'}>
          <div className="flex items-center justify-between gap-1">
            <h3 className={title}>{skill}</h3>
            <strong className="font-display text-3xl text-primary">{w.field[0].skills[i]}</strong>
          </div>
          <ol className="flex-1 space-y-3 border-l pl-3">
            {[1, 2, 3].map(rank => <li key={rank} className={cn('text-sm', level >= rank && 'font-bold text-primary')}>
              {level >= rank ? 'Earned' : skillCost(rank - 1) + ' XP'} · Rank {rank}
              <p className={subtle}>{rank === 3 ? f.traits[i] + ' · +3 base and +4 in play' : '+3 base'}</p>
            </li>)}
          </ol>
          {level < 3 && !closed && <Button variant="secondary" disabled={w.xp < cost} onClick={() => send({ type: 'improve', index: i })}>
            Upgrade · {cost} XP</Button>}
          {!closed && <Paths f={f} w={w} send={send} index={i} />}
          {!closed && <Specialist f={f} w={w} send={send} index={i} />}
        </section>;
      })}
    </div>
    <Specialties f={f} w={w} send={send} />
    <section className={panel + ' space-y-3'} aria-label="Earned traits">
      <h3 className={title}>Earned traits</h3>
      <p className={subtle}>Results across seasons unlock traits. Choose one for free between events. It stays active until you switch or remove it.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {careerTraits(w).map(trait => {
          const active = w.trait === trait.id;
          return <div key={trait.id} className={cn('flex flex-col gap-2 rounded-xl border p-3', active && 'border-primary bg-primary/5')}>
            <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold">
              <h4>{trait.name}</h4><span className={active ? 'text-primary' : 'text-muted-foreground'}>
                {active ? 'Active' : trait.unlocked ? 'Unlocked' : 'Locked'}
              </span>
            </div>
            <progress className="h-1.5 w-full accent-primary" aria-label={trait.name} max={trait.target} value={Math.min(trait.target, trait.progress)} />
            <p className={subtle}>{trait.goal} · {Math.min(trait.target, trait.progress)}/{trait.target}</p>
            <p className="flex-1 text-sm">{trait.effect}</p>
            {trait.unlocked && !closed && !w.live && <Button variant={active ? 'outline' : 'secondary'} className="min-h-11"
              onClick={() => send({ type: 'trait', season: w.season, round: w.events.length, id: active ? null : trait.id })}>
              {active ? 'Remove ' : 'Activate '}{trait.name}
            </Button>}
          </div>;
        })}
      </div>
    </section>
    <p className={subtle}>One specialist per season adds 4 to the selected skill during competition. The bonus ends after the final event. At rank 3, spend extra XP in the event planner to peak for a single event. Only one skill can peak at a time.</p>
    {w.ledger.length > 0 && <div className={panel} aria-live="polite"><h3 className={title}>Career decisions</h3>
      <ul className="mt-2 divide-y text-sm">{w.ledger.map((text, i) => <li key={i} className="py-2">{text}</li>)}</ul></div>}
  </section>;
}

function Offseason({ f, w, send }: Screen) {
  const last = w.history[w.history.length - 1];
  const [confirm, setConfirm] = useState(false);
  const [position, setPosition] = useState(w.role);
  const [destination, setDestination] = useState(0);
  const options = offers(w);
  const selected = destination ? move(w, destination) : w;
  const done = w.retired || w.season === seasonLimit(w);
  return <div className={panel + ' space-y-4'}>
    <div className="flex items-center gap-3"><Trophy size={30} className="shrink-0 text-primary" />
      <div><p className={label}>Season {w.season} · {last.review}</p>
        <h2 className={title}>Finished #{last.finish} of {w.field.length} · {last.points} {f.pointsLabel.toLowerCase()}</h2>
        <p className={subtle}>Champion · {last.winner}</p>
        <p className={subtle}>Season score · {seasonScore(w)}/100 from your final position</p>
      </div></div>
    <p className="text-sm">{w.history.filter(h => h.finish === 1).length} titles · {w.history.reduce((total, h) => total + h.wins, 0)} wins · Best finish #{Math.min(...w.history.map(h => h.finish))}</p>
    {w.job === 'athlete' && <ManagerLink f={f} />}
    {done ? <div className="rounded-xl bg-primary/10 p-4"><h3 className={title}>Career complete</h3>
      <p className={subtle}>Revisit every season in the Season log. Your records stay here until you clear this career.</p>
    </div> : <>
      <h3 className={title}>Offseason offers</h3>
      <p className={subtle}>Your finish and trust determine who approaches you. Choose a destination, then sign a funding deal to confirm both decisions.</p>
      {isRace(f.id) && <p className={subtle}>Setups reset. Stay to carry one rank of each fully developed project into next season. A new team starts with its own base car.</p>}
      {w.events.some(e => e.memory) && <p className={subtle}>A move changes your professional contact. Your friend and sponsor carry over.</p>}
      {w.depth && <p className={subtle}>Stay to keep returning players and refill vacant spots. Moving gives you a new depth chart.</p>}
      <Pick group="destination" legend="Next season" selected={destination ? options.findIndex(o => o.index === destination) + 1 : 0}
        onPick={i => setDestination(i === 0 ? 0 : options[i - 1].index)}
        options={[{ name: 'Stay at ' + w.field[0].team, description: 'Keep your current team, trust and funds.' },
          ...options.map(o => ({ name: o.team, description: o.description }))]} />
      <p aria-live="polite" className="text-sm font-semibold">After the decision · {money(selected.resources)} · {selected.trust} trust · {selected.morale} morale</p>
      <DestinationReport f={f} w={w} destination={destination} position={position} onPosition={setPosition} />
      <h3 className={title}>Choose your funding for season {w.season + 1}</h3>
      <p className={subtle}>Energy resets to 95, morale settles at {55 + Math.round(selected.morale / 3)} and the specialist contract expires. Rivals develop between seasons.
        {w.season >= 7 && ' Each of your base skills will decline by 2.'}</p>
      <div className="grid gap-3 md:grid-cols-3">
        {contracts(w).map((deal, i) => <section key={deal.name} className="flex flex-col gap-3 rounded-xl border p-4">
          <Deal w={w} index={i} />
          <p className={subtle}>After signing · {money(selected.resources + deal.upfront)} available</p>
          <p className={subtle + ' mt-auto'}>{deal.trust ? deal.trust + ' trust required' : 'Open to everyone'}</p>
          <Button disabled={selected.trust < deal.trust} onClick={() => send({ type: 'renew', index: i, destination: destination || undefined, position: position === w.role ? undefined : position })}>Sign · +{money(deal.upfront)}</Button>
        </section>)}
      </div>
      {confirm ? <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm">End this career permanently?</p>
        <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
        <Button variant="destructive" onClick={() => send({ type: 'retire' })}>Confirm retirement</Button>
      </div> : <Button variant="ghost" onClick={() => setConfirm(true)}>Retire now</Button>}
    </>}
  </div>;
}

export function CareerDesk(props: Screen) {
  if (props.w.live?.race) return <RaceRadio key={props.w.live.race.length} {...props} />;
  if (props.w.live?.halftime) return <HalftimeDesk {...props} />;
  if (props.w.live) return <TourDesk key={props.w.live.stages.length} {...props} />;
  return <EventDesk key={props.w.season + '-' + props.w.events.length} {...props} />;
}

function EventDesk({ f, w, send }: Screen) {
  const [plan, setPlan] = useState<Plan>({ prep: w.energy < 66 ? 2 : 0, choice: 0, tactic: 0, reply: pending(w) ? 0 : undefined });
  const [tab, setTab] = useState(0);
  const last = w.events[w.events.length - 1];
  const ended = endOfSeason(f, w);
  let first = w.events.length - 1;
  while (first > 0 && w.events[first].automatic) first--;
  const batch = w.events.slice(first);
  const entry = w.field[0];
  const tabs = [
    { name: ended ? 'Season review' : 'Next event', Icon: CirclePlay },
    { name: 'Development', Icon: GitBranch }, { name: 'Standings', Icon: ChartNoAxesColumn }, { name: 'Season log', Icon: CalendarDays },
    ...(isRace(f.id) ? [{ name: 'Garage', Icon: Wrench }, { name: 'Teammates', Icon: Flag }] : []),
    ...(clubSport(f) ? [{ name: w.depth ? 'Squad' : 'My role', Icon: Users }, { name: 'Stats', Icon: ListOrdered }] : []),
  ];
  return <>
    <div className={panel + ' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={label}>{f.competition} · Season {w.season} / {seasonLimit(w)}</p>
          <h2 className="mt-1 font-display text-2xl font-bold">{w.name}</h2>
          <p className={subtle}>{[showsRole(f, w.job === 'manager') && (w.job === 'manager' ? teamManagerRole(f.id, w.role)?.name ?? w.role : w.role), w.job === 'manager' && !clubSport(f) && entry.name, entry.team].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="text-sm font-semibold">
          <p>{money(w.resources)} available · {w.xp} XP</p>
          <details className="mt-1 max-w-md"><summary className="cursor-pointer py-1 text-primary">Competition format</summary>
            <p className={subtle}>Fictional circuit. {f.rules}</p>
          </details>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Metric name="Rank" value={last ? '#' + last.rank : 'TBD'} /><Metric name={f.pointsLabel} value={entry.points} />
        <Metric name="Base OVR" value={entry.rating} /><Metric name="Energy" value={w.energy} /><Metric name="Morale" value={w.morale} /><Metric name="Trust" value={w.trust} />
      </dl>
    </div>
    <nav aria-label="Career sections" className={cn('grid grid-cols-2 gap-1.5 rounded-xl bg-secondary/50 p-1.5', tabs.length === 6 ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-4')}>
      {tabs.map(({ name, Icon }, i) => <Button key={i} className="min-h-11 gap-1 px-1 text-xs sm:gap-2 sm:text-sm" variant={tab === i ? 'default' : 'ghost'}
        aria-pressed={tab === i} onClick={() => setTab(i)}><Icon />{name}</Button>)}
    </nav>
    <nav aria-label="Career history and contacts" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[{ name: 'Finances', Icon: Wallet, id: 7 }, { name: 'Relationships', Icon: MessagesSquare, id: 6 }, { name: 'Records', Icon: Trophy, id: 8 }, { name: 'Rivals', Icon: Target, id: 9 }].map(({ name, Icon, id }) =>
        <Button key={id} variant={tab === id ? 'default' : 'outline'} className="min-h-11 flex-1 gap-1 px-1.5 text-xs sm:gap-2 sm:text-sm"
          aria-pressed={tab === id} onClick={() => setTab(tab === id ? 0 : id)}><Icon className="hidden min-[375px]:block" />{name}</Button>)}
    </nav>
    <div hidden={tab !== 0} className="space-y-4">
      <PlayingRecord f={f} w={w} />
      <StoryDesk f={f} w={w} send={send} />
      <RivalStatus f={f} w={w} open={() => setTab(9)} />
      {batch.length > 1 && <details className={panel}>
        <summary className="cursor-pointer font-display font-bold">Quick sim · {batch.length} events · {signed(batch.reduce((sum, e) => sum + e.earned, 0))} XP · {money(batch.reduce((sum, e) => sum + e.cash, 0))} net</summary>
        <ul className="mt-2 divide-y text-sm">{batch.map((event, i) => <li key={i} className="py-2">
          <strong>{f.calendar[first + i]}</strong> · {event.headline} · Rank #{event.rank}</li>)}</ul>
        <p className={subtle}>Every decision and result is in the season log.</p>
      </details>}
      {last && <EventReport f={f} w={w} event={last} round={w.events.length - 1} key={w.events.length} />}
      {ended ? <Offseason f={f} w={w} send={send} /> : <Planner finances={() => { setTab(7); window.scrollTo(0, 0); }} open={() => setTab(6)} plan={plan} setPlan={setPlan} f={f} w={w} send={send} />}
    </div>
    {tab === 9 && <Rivals f={f} w={w} send={send} back={() => setTab(0)} />}
    {tab === 8 && <RecordBook f={f} w={w} report={m => <EventReport w={w} f={f} round={m.round} event={m.event}
      entries={w.history[m.season - 1]?.entries ?? w.field} />} />}
    {tab === 7 && <Finances f={f} w={w} send={send} back={() => setTab(0)} />}
    {tab === 6 && <Relationships w={w} f={f} plan={plan} setPlan={setPlan} back={() => setTab(0)} />}
    {tab === 1 && <Development f={f} w={w} send={send} />}
    {tab === 2 && <Standings f={f} w={w} />}
    {tab === 3 && <SeasonLog f={f} w={w} />}
    {tab === 5 && (isRace(f.id) ? <Teammates f={f} w={w} /> : <TeamStats f={f} w={w} />)}
    {tab === 4 && (isRace(f.id) ? <GarageDesk f={f} w={w} send={send} plan={plan} /> : w.depth ? <Squad f={f} w={w} send={send} plan={plan} /> : <PositionBattle f={f} w={w} plan={plan} />)}
  </>;
}
