import { PlayerNation } from './PlayerNation';
import { useMemo, useState } from 'react';
import { ALL_POSITIONS } from '@/lib/positionFit';
import { sandboxClubs, sandboxRoster, type SandboxEdit } from '@/lib/clubManagerSandbox';
import { money, type CareerState } from '@/lib/clubManager';
import type { Position } from '@/types/game';

export interface SandboxDeskProps {
  career: CareerState;
  onEdit: (expected: CareerState, edit: SandboxEdit) => boolean;
  onBack: () => void;
}

const field = 'block mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm';
const button = 'min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:border-primary';
const primary = button + ' bg-primary text-primary-foreground';
type Tool = 'funds' | 'roster' | 'create';

export function SandboxDesk({ career, onEdit, onBack }: SandboxDeskProps) {
  const [tool, setTool] = useState<Tool>('roster');
  const [club, setClub] = useState(career.clubName);
  const [chosen, setChosen] = useState('');
  const [destination, setDestination] = useState('');
  const [name, setName] = useState('');
  const [nation, setNation] = useState('');
  const [revision, setRevision] = useState('');
  const [position, setPosition] = useState<Position>('ST');
  const [notice, setNotice] = useState('');
  const clubs = useMemo(() => sandboxClubs(career), [career]);
  const roster = useMemo(() => career.sandbox ? sandboxRoster(career, club) : [], [career, club]);
  const selected = roster.find(row => row.id === chosen) ?? roster[0];
  const apply = (edit: SandboxEdit, message: string) => {
    const saved = onEdit(career, edit);
    setNotice(saved ? message : 'Could not save that edit. Check the squad limit, player availability and save status.');
    return saved;
  };
  const panel = 'rounded-xl border border-border bg-card p-4 space-y-3';
  return <section data-cm-sandbox className="mx-auto max-w-xl space-y-3">
    <button type="button" className={button} onClick={onBack}>← Options</button>
    <div className={panel}>
      <h2 className="text-xl font-bold">Sandbox</h2>
      {!career.sandbox ? <>
        <p className="text-sm">Edit the transfer budget, create players, change their overall or move them between clubs. Your changes carry into matches and future seasons.</p>
        <p className="text-sm">Turning this on makes this career permanently unranked. Earlier scores you earned stay on record. Your other careers keep their own standings.</p>
        <p className="text-sm text-muted-foreground">Example. Create a 19-year-old striker at a rival, move them to your club, then pick them for your next match.</p>
        <button type="button" className={primary} disabled={!!career.live || !!career.sacked || !!career.wilderness || !!career.retired}
          onClick={() => apply({ kind: 'enable' }, 'Sandbox enabled. This career is unranked.')}>Enable sandbox for this career</button>
      </> : <>
        <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-primary">Unranked career · {career.clubName}</p>
          <details className="text-sm"><summary className="min-h-11 cursor-pointer py-3" aria-label="Sandbox help">? Help</summary>
            <p>Pick a club, choose a player and set their overall or destination. For example, send a new striker to your club and pick them in the lineup. Committed edits save immediately. Loaned players must finish their loan first.</p>
          </details></div>
        <div className="grid grid-cols-3 gap-2">{([['roster', 'Players'], ['create', 'Create player'], ['funds', 'Budget']] as const).map(([key, label]) =>
          <button key={key} type="button" aria-pressed={tool === key} className={tool === key ? primary : button}
            onClick={() => { setTool(key); setNotice(''); }}>{label}</button>)}</div>
        {tool === 'funds' ? <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          const amount = Number(new FormData(e.currentTarget).get('amount'));
          apply({ kind: 'budget', millions: amount }, 'Transfer budget updated.');
        }}>
          <p className="text-sm">Available transfer budget <strong>{money(career.budget, career)}</strong></p>
          <label className="block text-sm">Add funds (£ millions)<input className={field} type="number" name="amount" min="1" max="1000" step="1" defaultValue="10" required /></label>
          <button className={primary}>Add to transfer budget</button>
        </form> : <>
          <label className="block text-sm">Club<select className={field} value={club} onChange={e => {
            setClub(e.target.value); setChosen(''); setRevision(''); setDestination(''); setNotice('');
          }}>{clubs.map(c => <option key={c}>{c}</option>)}</select></label>
          {tool === 'create' ? <form className="space-y-3" onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            if (apply({ kind: 'create', club, name, position, nation: nation || undefined, age: Number(data.get('age')), overall: Number(data.get('overall')) },
              name.trim() + ' added to ' + club + '.')) setName('');
          }}>
            <label className="block text-sm">New fictional player name<input className={field} value={name} minLength={2} maxLength={32} required aria-describedby="sandbox-player-name-help" onChange={e => setName(e.target.value)} /></label>
            <p id="sandbox-player-name-help" className="text-xs text-muted-foreground">Pick a name nobody in this career already uses.</p>
            <PlayerNation value={nation} onChange={setNation} />
            <div className="grid grid-cols-3 gap-2">
              <label className="text-sm">Position<select className={field} value={position} onChange={e => setPosition(e.target.value as Position)}>{ALL_POSITIONS.map(p => <option key={p}>{p}</option>)}</select></label>
              <label className="text-sm">Age<input className={field} name="age" type="number" min="16" max="42" defaultValue="19" required /></label>
              <label className="text-sm">Overall<input className={field} name="overall" type="number" min="1" max="99" defaultValue="72" required /></label>
            </div>
            <button className={primary}>Add player to {club}</button>
          </form> : selected ? <div className="space-y-3">
            <label className="block text-sm">Player<select className={field} value={selected.id} onChange={e => { setChosen(e.target.value); setRevision(''); setNotice(''); }}>
              {roster.map(({ id, player }) => <option key={id} value={id}>{player.name} · {player.position} · {player.rating}</option>)}</select></label>
            {selected.player.generated && !selected.player.onLoan && <form className="space-y-2" onSubmit={e => {
              e.preventDefault();
              if (apply({ kind: 'nation', club, id: selected.id, nation: revision }, selected.player.name + ' now represents ' + revision + '.')) setRevision('');
            }}>
              <PlayerNation value={revision || selected.player.nation} onChange={setRevision} generated={false} />
              <button className={button} disabled={!revision || revision === selected.player.nation}>Set nationality</button>
            </form>}
            <form className="flex items-end gap-2" onSubmit={e => {
              e.preventDefault();
              const rating = Number(new FormData(e.currentTarget).get('rating'));
              apply({ kind: 'rate', club, id: selected.id, overall: rating }, selected.player.name + ' now has ' + rating + ' overall.');
            }}><label className="min-w-0 flex-1 text-sm">Overall<input key={selected.id + '-' + selected.player.rating} className={field} type="number" name="rating" min="1" max="99" required defaultValue={selected.player.rating} /></label>
              <button className={button}>Set overall</button></form>
            <label className="block text-sm">Move to<select value={destination} className={field} onChange={e => setDestination(e.target.value)}>
              <option value="">Choose destination</option>{clubs.filter(c => c !== club).map(c => <option key={c}>{c}</option>)}</select></label>
            <button type="button" disabled={!destination} className={primary} onClick={() => {
              if (apply({ kind: 'move', club, id: selected.id, destination }, selected.player.name + ' moved to ' + destination + '.')) { setChosen(''); setRevision(''); }
            }}>Move player</button>
          </div> : <p className="text-sm">This club has no recorded players. You can add one in Create player.</p>}
        </>}
      </>}
      <p className="text-sm" role="status" aria-live="polite">{notice}</p>
    </div>
  </section>;
}
