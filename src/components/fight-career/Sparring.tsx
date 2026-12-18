import { useMemo, useState } from 'react';
import { Swords } from 'lucide-react';
import { sharpened, simBout, TACTICS, tacticEdge, type FightCareerState, type Offer, type Tactic } from '@/lib/fightCareer';
import { cloneForLife, lifeFightMods } from '@/lib/fightCareerLife';
import { keyedRng } from '@/lib/keyedRng';

const sessions = 40;
const name = (id: Tactic) => TACTICS.find(t => t.id === id)!.label;
function spar(st: FightCareerState, offer: Offer, tactics: Tactic[]) {
  const mods = lifeFightMods(cloneForLife(st));
  const player = mods.sharp ? sharpened(st.fighter, mods.sharp) : st.fighter;
  const edge = TACTICS.find(t => tacticEdge(t.id, offer.opponent.style) > 0)!.id;
  const plans: { label: string; calls: Tactic[] }[] = [
    { label: 'Your plan', calls: tactics },
    { label: 'Exploit the matchup', calls: [edge, edge === 'box' ? 'press' : 'box', edge] },
    { label: 'Win on points', calls: ['box', 'counter', 'box'] },
    { label: 'Chase a stoppage', calls: ['press', 'brawl', 'counter'] },
  ];
  return plans.map(plan => {
    let wins = 0, draws = 0, finishes = 0, damage = 0;
    for (let i = 0; i < sessions; i++) {
      // Give each plan the same independent set of sparring partners.
      const rng = keyedRng(['sparring', st.fightNo, offer.opponent.name, i].join('|'));
      const bout = simBout({ player, opponent: offer.opponent, weight: st.weight, rounds: offer.rounds,
        campQuality: st.campQuality, tactics: plan.calls }, rng);
      if (bout.winner === 'draw') draws++;
      if (bout.winner === 'player') {
        wins++;
        if (bout.method === 'KO' || bout.method === 'TKO') finishes++;
      }
      damage += bout.damageTaken * (mods.damageMul ?? 1);
    }
    return { ...plan, wins, draws, finishes, damage: damage / sessions };
  });
}

export default function Sparring({ st, offer, tactics, apply }: {
  st: FightCareerState; offer: Offer; tactics: Tactic[]; apply: (calls: Tactic[]) => void;
}) {
  const [open, setOpen] = useState(false);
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
    </div>}
  </section>;
}
