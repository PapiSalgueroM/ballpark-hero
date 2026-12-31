import { useMemo, useState } from 'react';
import { Swords } from 'lucide-react';
import { sharpened, simBout, TACTICS, tacticEdge, type FightCareerState, type Offer, type Tactic } from '@/lib/fightCareer';
import { cloneForLife, lifeFightMods } from '@/lib/fightCareerLife';
import { keyedRng } from '@/lib/keyedRng';

const sessions = 40;
const name = (id: Tactic) => TACTICS.find(t => t.id === id)!.label;
function spar(st: FightCareerState, offer: Offer, tactics: Tactic[], all = false) {
  const mods = lifeFightMods(cloneForLife(st));
  const player = mods.sharp ? sharpened(st.fighter, mods.sharp) : st.fighter;
  const edge = TACTICS.find(t => tacticEdge(t.id, offer.opponent.style) > 0)!.id;
  const plans: { label: string; calls: Tactic[] }[] = [
    { label: 'Your plan', calls: tactics },
    { label: 'Exploit the matchup', calls: [edge, edge === 'box' ? 'press' : 'box', edge] },
    { label: 'Win on points', calls: ['box', 'counter', 'box'] },
    { label: 'Chase a stoppage', calls: ['press', 'brawl', 'counter'] },
  ];
  const sequences = all ? TACTICS.flatMap(a => TACTICS.flatMap(b => TACTICS.map(c =>
    ({ label: [a.id,b.id,c.id].map(name).join(' → '), calls: [a.id,b.id,c.id] })))) : plans;
  return sequences.map(plan => {
    let wins = 0, draws = 0, finishes = 0, stopped = 0, damage = 0;
    for (let i = 0; i < sessions; i++) {
      // Give each plan the same independent set of sparring partners.
      const rng = keyedRng(['sparring', st.fightNo, offer.opponent.name, i].join('|'));
      const bout = simBout({ player, opponent: offer.opponent, weight: st.weight, rounds: offer.rounds,
        campQuality: st.campQuality, tactics: plan.calls }, rng);
      if (bout.winner === 'draw') draws++;
      if (bout.winner === 'opp' && (bout.method === 'KO' || bout.method === 'TKO')) stopped++;
      if (bout.winner === 'player') {
        wins++;
        if (bout.method === 'KO' || bout.method === 'TKO') finishes++;
      }
      damage += bout.damageTaken * (mods.damageMul ?? 1);
    }
    return { ...plan, wins, draws, finishes, stopped, damage: damage / sessions };
  });
}

export default function Sparring({ st, offer, tactics, apply }: {
  st: FightCareerState; offer: Offer; tactics: Tactic[]; apply: (calls: Tactic[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [priority, setPriority] = useState('wins');
  const [opener, setOpener] = useState('');
  const simulations = useMemo(() => open && search ? spar(st, offer, [], true) : [], [open, search, st, offer]);
  const candidates = simulations.filter(r => !opener || r.calls[0] === opener).sort((a,b) => {
    const first = priority === 'wear' ? a.damage - b.damage : priority === 'finish' ? b.finishes - a.finishes :
      priority === 'safety' ? a.stopped - b.stopped : 0;
    return first || b.wins - a.wins || a.stopped - b.stopped || a.damage - b.damage;
  });
  const rows = useMemo(() => open ? spar(st, offer, tactics) : [], [open, st, offer, tactics]);
  return <section className="rounded-xl border bg-card px-3 text-xs">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-12 w-full items-center gap-2 text-left text-sm font-bold">
      <Swords size={17} className="text-primary" />Virtual sparring<span className="ml-auto">{open ? '−' : '+'}</span>
    </button>
    {open && <div className="space-y-2 pb-3">
      <p className="leading-relaxed text-muted-foreground">Each plan faces the same {sessions} simulated bouts with your current camp and corner. Explore the risk without taking damage. Fight night uses its own draws.</p>
      <p className="font-semibold">{TACTICS.filter(t => tacticEdge(t.id, offer.opponent.style) > 0).map(t => t.label)} has the edge against this style. Repeated looks let your opponent adapt.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((r, i) => <div key={r.label} className={'space-y-1.5 rounded-xl border p-3 ' + (!i ? 'border-primary bg-primary/5' : 'bg-background')}>
          <h3 className="font-bold">{r.label}</h3>
          <p>{r.calls.map(name).join(' → ')}</p>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
            <span className="bg-primary" style={{ width: r.wins / sessions * 100 + '%' }} />
            <span className="bg-amber-500" style={{ width: r.draws / sessions * 100 + '%' }} />
          </div>
          <p>{r.wins} wins · {r.draws} draws · {sessions - r.wins - r.draws} losses</p>
          <p className="text-muted-foreground">{r.finishes} stoppage wins · {r.damage.toFixed(1)} avg damage taken</p>
          {i > 0 && <button type="button" className="min-h-11 w-full rounded-lg border font-semibold text-primary disabled:opacity-60"
            disabled={r.calls.join() === tactics.join()} onClick={() => apply(r.calls)}>
            {r.calls.join() === tactics.join() ? 'In use' : 'Use this plan'}</button>}
        </div>)}
      </div>
      <button className="min-h-11 w-full rounded-lg border font-bold text-primary" type="button"
        aria-expanded={search} onClick={() => setSearch(!search)}>{search ? 'Hide corner report' : 'Ask your corner · Compare all 64 plans'}</button>
      {search && <div className="space-y-2 rounded-xl border p-3">
        <div className="grid grid-cols-2 gap-2">
          <label>Priority<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-1" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="wins">Most wins</option><option value="finish">Most finishes</option>
            <option value="wear">Least damage</option><option value="safety">Fewest KO/TKO losses</option>
          </select></label>
          <label>First look<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-1" value={opener} onChange={e => setOpener(e.target.value)}>
            <option value="">Any opener</option>{TACTICS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select></label>
        </div>
        <p className="text-muted-foreground">Top three of {candidates.length} plans · {sessions} bouts each. The three calls repeat in order. A small sample can favour a plan by chance.</p>
        {candidates.slice(0, 3).map((r,i) => {
          const active = r.calls.join() === tactics.join();
          const extra = r.wins - rows[0].wins;
          const damage = r.damage - rows[0].damage;
          return <button type="button" key={r.label} className="block w-full space-y-1 rounded-lg border bg-background p-3 text-left hover:border-primary"
            disabled={active} onClick={() => apply([...r.calls])}>
            <b className="block">{i + 1}. {r.label}</b>
            <span className="block">{r.wins} wins · {r.finishes} finishes · {r.stopped} KO/TKO losses</span>
            <span className="block text-muted-foreground">vs your plan · {extra > 0 ? '+' : ''}{extra} wins · {damage > 0 ? '+' : ''}{damage.toFixed(1)} average damage</span>
            <b className="block text-primary">{active ? 'In use' : 'Apply sequence'}</b>
          </button>;
        })}
      </div>}
    </div>}
  </section>;
}
