import { useId, useState } from 'react';
import type { CMPlayer } from '@/lib/clubManager';
import { isDefensiveCorner, type DefensiveCornerOrder } from '@/lib/clubManagerDefensiveCorners';
import { MadeUpTag } from './SquadScreen';

type Props = {
  players: CMPlayer[];
  order?: DefensiveCornerOrder | null;
  onChange: (order: DefensiveCornerOrder | null) => void;
};

export function DefensiveCornerPicker({ players, order, onChange }: Props) {
  const group = useId();
  const [draft, setDraft] = useState<DefensiveCornerOrder | null>(null);
  const choice = draft ?? order ?? { flag: 'left', mode: 'contest', playerId: '' };
  const active = players.find(p => p.id === order?.playerId);
  const chosen = players.find(p => p.id === choice.playerId);
  const positions = choice.mode === 'contest' ? ['CB', 'CDM'] : ['ST', 'CF', 'LW', 'RW'];
  const suggested = positions.map(pos => players.find(p => p.position === pos)).find(Boolean);
  const sameOrder = (id: string) => order?.playerId === id && order.flag === choice.flag && order.mode === choice.mode;
  const apply = (next: DefensiveCornerOrder | null) => { onChange(next); setDraft(null); };
  const field = 'mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-xs';
  const action = 'min-h-11 min-w-11 rounded-md border border-border px-3 text-xs font-semibold disabled:opacity-50';
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Defend their corners</summary>
    {order != null && !isDefensiveCorner(order) ? <p className="pb-3 text-xs">This save uses a newer corner assignment.</p> :
    <section aria-label="Defensive corner instructions" className="space-y-2 pb-3 text-left text-xs">
      <p aria-live="polite" className="font-semibold">
        {!order ? 'No corner assignment.' : active ? <>
          {active.name}{active.generated && <MadeUpTag className="ml-1" />} {order.mode === 'contest' ? 'comes back for the second ball' : 'stays high as an outlet'} on their {order.flag} corners.
        </> : 'Assignment inactive. Your player is off the pitch. Choose another outfielder or clear the assignment.'}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="min-w-0 font-semibold">Opponent's corner flag
          <select className={field} value={choice.flag} onChange={e => setDraft({ ...choice, flag: e.target.value === 'right' ? 'right' : 'left' })}>
            <option value="left">Left flag</option><option value="right">Right flag</option>
          </select>
        </label>
        <label className="min-w-0 font-semibold">Assigned outfielder
          <select className={field} value={chosen?.id ?? ''} onChange={e => setDraft({ ...choice, playerId: e.target.value })}>
            <option value="">Choose a player</option>
            {players.map(p => <option key={p.id} value={p.id}>{p.name}{p.generated ? ' (generated)' : ''} · {p.position}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="min-w-0">
        <legend className="font-semibold">Role at the corner</legend>
        {(['contest', 'outlet'] as const).map(mode => <label key={mode}
          className="flex min-h-11 cursor-pointer items-center gap-2 border-b border-border/50">
          <input type="radio" name={group} checked={choice.mode === mode} onChange={() => setDraft({ ...choice, mode })} />
          {mode === 'contest' ? 'Contest the second ball' : 'Stay high'}
        </label>)}
      </fieldset>
      {suggested && <button type="button" className={action + ' w-full text-left'} disabled={sameOrder(suggested.id)}
        onClick={() => apply({ ...choice, playerId: suggested.id })}>
        Assign {suggested.name}{suggested.generated && <MadeUpTag className="ml-1" />} · {suggested.position}
        <span className="block text-xs font-normal text-muted-foreground">Suggestion by position</span>
      </button>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action + ' bg-primary text-primary-foreground'} disabled={!chosen || sameOrder(chosen.id)}
          onClick={() => { if (chosen) apply({ ...choice, playerId: chosen.id }); }}>Set corner assignment</button>
        {order && <button type="button" className={action} onClick={() => apply(null)}>Clear corner assignment</button>}
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Defensive corner rules and example</summary>
        <p>For example, ask a centre-back to contest a loose ball from their left corners. Leaving a forward high gives you a counter if the clearance reaches them, but leaves fewer players to defend a second shot. The other flag keeps your usual setup. You can change or clear the assignment during the match.</p>
      </details>
    </section>}
  </details>;
}
