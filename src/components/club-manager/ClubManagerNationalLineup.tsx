import { ClubSelect } from './ClubSelect';
import { useMemo, useState } from 'react';
import { FIT_PENALTY, gradeFit } from '@/lib/positionFit';
import { NationalProspectCalls } from './NationalProspectCalls';
import { NationalInjuryCover } from './NationalInjuryCover';
import { FORMATIONS, type CareerState } from '@/lib/clubManager';
import { defaultNationalSquad, defaultNationalXI, nationalAvailability, nationalCallUpPool, NATIONAL_KEEPER_PLACES, NATIONAL_OUTFIELD_PLACES, NATIONAL_SQUAD_SIZE, resolveNationalSquad, resolveNationalXI, type NationalSquad, type NationalSquadRequest, type NationalXI } from '@/lib/clubManagerNationalXI';

function NationalDepth({ available, invitees = 0, added = 0 }: {
  available: ReturnType<typeof nationalAvailability>['eligible'];
  invitees?: number;
  added?: number;
}) {
  const keepers = available.filter(p => p.position === 'GK').length;
  const outfield = available.length - keepers;
  const missing = (gk: number, field: number) => [
    gk > 0 && `${gk} more goalkeeper${gk === 1 ? '' : 's'}`,
    field > 0 && `${field} more outfield player${field === 1 ? '' : 's'}`,
  ].filter(Boolean).join(' and ');
  const shortage = missing(NATIONAL_KEEPER_PLACES - keepers, NATIONAL_OUTFIELD_PLACES - outfield - invitees);
  const xi = missing(1 - keepers, 10 - outfield);
  const calls = NATIONAL_OUTFIELD_PLACES - outfield - added;
  if (!shortage && calls <= 0) return null;
  return <aside aria-label="National squad depth" className="space-y-1 rounded-lg border border-border bg-secondary/50 p-3">
    {shortage ? <>
      <p className="font-semibold">For a squad of {NATIONAL_SQUAD_SIZE}, the pool needs {shortage}.</p>
      {xi
        ? <p>To pick an XI you need {xi}. Automatic selection can still run the matches.</p>
        : <p>You can still pick a starting XI or leave selection on automatic.</p>}
    </> : <p className="font-semibold">To reach {NATIONAL_SQUAD_SIZE}, call up at least {calls} dual-national {calls === 1 ? 'prospect' : 'prospects'}.</p>}
    <p className="text-muted-foreground">{keepers} {keepers === 1 ? 'keeper' : 'keepers'} · {outfield} outfield{invitees > 0 ? ` · ${invitees} more via call-ups` : ''}</p>
  </aside>;
}

export function ClubManagerNationalLineup({ career, year, name, onSave, onSaveSquad, onBack }: {
  career: CareerState;
  year: number;
  name: string;
  onSave: (plan: NationalXI | null) => boolean;
  onSaveSquad?: (plan: NationalSquadRequest | null) => boolean;
  onBack: () => void;
}) {
  const availability = useMemo(() => nationalAvailability(career), [career]);
  const { eligible } = availability;
  const all = useMemo(() => nationalCallUpPool(availability), [availability]);
  const prospects = availability.prospects.filter(p => !p.origin.choice);
  const heldSquad = career.nationJob?.squad?.year === year ? career.nationJob.squad : undefined;
  const squad = resolveNationalSquad(heldSquad, eligible);
  const pool = squad ?? eligible;
  const [plan, setPlan] = useState<NationalXI>(() => {
    const held = career.nationJob?.xi;
    return held?.year === year && Number.isInteger(held.formation) && FORMATIONS[held.formation] && Array.isArray(held.keys) && held.keys.length === 11
      ? held : { year, formation: 0, keys: defaultNationalXI(0, pool) };
  });
  const [notice, setNotice] = useState('');
  const [editingSquad, setEditingSquad] = useState(false);
  const [squadKeys, setSquadKeys] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const formation = FORMATIONS[plan.formation];
  const depth = <NationalDepth available={eligible} invitees={onSaveSquad ? all.length - eligible.length : 0}
    added={editingSquad ? prospects.filter(p => squadKeys.includes(p.key) && !eligible.some(e => e.key === p.key)).length : 0} />;
  const resolved = resolveNationalXI(plan, pool);
  const save = (next: NationalXI | null) => {
    setNotice(onSave(next) ? (next ? `Lineup saved for ${year}.` : 'Automatic selection restored.') : 'The lineup could not be saved.');
  };
  const openSquad = () => {
    setSquadKeys(Array.isArray(heldSquad?.keys)
      ? [...new Set(heldSquad.keys.filter(key => eligible.some(player => player.key === key)))]
      : defaultNationalSquad(eligible, plan.keys));
    setQuery('');
    setNotice('');
    setEditingSquad(true);
  };
  const saveSquad = (next: NationalSquad | null) => {
    if (!onSaveSquad?.(next)) { setNotice('The squad could not be saved.'); return; }
    const newPool = resolveNationalSquad(next ?? undefined, all) ?? eligible.filter(p => !p.origin || p.origin.choice);
    const pinned = career.nationJob?.xi;
    setPlan(pinned?.year === year && Array.isArray(pinned.keys) && resolveNationalXI(pinned, newPool)
      ? pinned : { year, formation: plan.formation, keys: defaultNationalXI(plan.formation, newPool) });
    setEditingSquad(false);
    setNotice(next ? `Squad saved for ${year}.` : 'Full eligible pool restored.');
  };
  if (editingSquad) {
    const selected = new Set(squadKeys);
    const search = query.trim().toLowerCase();
    const players = all.filter(p => (!p.origin || p.origin.choice || selected.has(p.key) || search) && p.name.toLowerCase().includes(search));
    const valid = resolveNationalSquad({ year, keys: squadKeys }, all);
    const keepers = eligible.filter(player => player.position === 'GK' && selected.has(player.key)).length;
    const outfieldFull = selected.size - keepers >= NATIONAL_OUTFIELD_PLACES;
    return (
      <section data-cm-national-squad className="[&_select]:truncate space-y-3 rounded-xl border border-border bg-card p-3 text-xs">
        <button type="button" className="min-h-11 text-muted-foreground" onClick={() => { setEditingSquad(false); setNotice(''); }}>← Starting XI</button>
        <h3 className="text-sm font-bold">{career.nationJob?.nation} call-ups</h3>
        <p>Choose {NATIONAL_SQUAD_SIZE} players, including three goalkeepers. Your starting XI comes from these call-ups.</p>
        {depth}
        <NationalProspectCalls prospects={prospects} pool={all} keys={squadKeys} starters={plan.keys} outfieldFull={outfieldFull}
          update={keys => { setSquadKeys(keys); setNotice(''); setQuery(''); }} />
        <label className="block">Search eligible players
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            className="mt-1 block min-h-11 w-full rounded-md border border-border bg-background px-2" />
        </label>
        <p role="status">{selected.size}/{NATIONAL_SQUAD_SIZE} called up · {keepers}/{NATIONAL_KEEPER_PLACES} goalkeepers</p>
        <div className="max-h-64 overflow-y-auto rounded-md border border-border px-2">
          {players.map(player => {
            const included = selected.has(player.key);
            return (
              <label key={player.key} className="flex min-h-11 cursor-pointer items-center gap-2 border-b border-border last:border-0">
                <input type="checkbox" checked={included}
                  disabled={!included && (player.position === 'GK' ? keepers >= NATIONAL_KEEPER_PLACES : outfieldFull)}
                  onChange={() => setSquadKeys(included ? squadKeys.filter(key => key !== player.key) : [...squadKeys, player.key])} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{player.name} · {player.position} · {player.rating}{player.club ? ` · ${player.club}` : ''}
                  {player.generated && !player.origin && ' · Generated'}
                  {player.origin && <span className="block text-muted-foreground">Generated · {player.origin.birth} / {player.origin.parent}
                    {player.origin.choice ? ` · Chose ${player.origin.choice.nation} in ${player.origin.choice.year}` : ' · Undecided'}</span>}
                </span>
              </label>
            );
          })}
          {players.length === 0 && <p className="py-2 text-muted-foreground">No players match that search.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50"
            disabled={!valid} onClick={() => saveSquad({ year, keys: squadKeys })}>Save national squad</button>
          <button type="button" className="min-h-11 rounded-lg border border-border px-3 font-bold"
            onClick={() => setSquadKeys(defaultNationalSquad(eligible, plan.keys))}>Suggest squad</button>
          {heldSquad && <button type="button" className="min-h-11 rounded-lg border border-border px-3 font-bold"
            onClick={() => saveSquad(null)}>Use full eligible pool</button>}
        </div>
        {notice && <p role="status">{notice}</p>}
      </section>
    );
  }
  return (
    <section data-cm-national-xi className="[&_select]:truncate space-y-3 rounded-xl border border-border bg-card p-3 text-xs">
      <button type="button" className="min-h-11 text-muted-foreground" onClick={onBack}>← Manager</button>
      <h3 className="text-sm font-bold">{career.nationJob?.nation} starting XI</h3>
      <p>{year} {name}. Your selected side’s ratings and positional fit affect qualifying and the tournament. Injured players are unavailable.</p>
      {depth}
      {onSaveSquad && heldSquad && !squad && <NationalInjuryCover career={career} year={year} availability={availability}
        commit={(request, players, xi) => {
          if (!onSaveSquad(request)) return false;
          setPlan(xi ?? { year, formation: plan.formation, keys: defaultNationalXI(plan.formation, players) });
          setNotice('Replacements saved for ' + year + '.');
          return true;
        }} />}
      {onSaveSquad && <button type="button" className="min-h-11 rounded-lg border border-border px-3 font-bold" onClick={openSquad}>
        {heldSquad ? 'Edit national call-ups' : 'Pick national call-ups'}
      </button>}
      {onSaveSquad && prospects.length > 0 && <p className="text-muted-foreground">Open call-ups to scout {prospects.length} dual-national {prospects.length === 1 ? 'prospect' : 'prospects'}.</p>}
      {heldSquad && !squad && <p role="status">A call-up is unavailable. Edit your squad or choose from the full eligible pool.</p>}
      <label className="block">Formation
        <ClubSelect value={plan.formation}
          onChange={event => {
            const next = Number(event.target.value);
            setPlan({ year, formation: next, keys: defaultNationalXI(next, pool) });
            setNotice('');
          }}>
          {FORMATIONS.map((option, i) => <option key={option.name} value={i}>{option.name}</option>)}
        </ClubSelect>
      </label>
      <p className="text-muted-foreground">{pool.length} {squad ? 'players called up' : 'eligible players'}{resolved ? ` · XI strength ${resolved.strength.toFixed(1)}` : ''}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {formation.slots.map((slot, index) => {
          const key = plan.keys[index];
          const chosen = pool.find(p => p.key === key);
          const fit = chosen && gradeFit([chosen.position, ...(chosen.secondaryPositions ?? [])], slot.allowed);
          const candidates = pool.filter(p => (p.position === 'GK') === slot.allowed.includes('GK'));
          return (
            <label key={index} className="block min-w-0">{index + 1}. {slot.label}
              <ClubSelect aria-label={`National shirt ${index + 1} ${slot.label}`}
                value={candidates.some(player => player.key === key) ? key : ''}
                onChange={event => {
                  const next = event.target.value;
                  const keys = [...plan.keys];
                  const from = keys.indexOf(next);
                  if (next && from >= 0) keys[from] = keys[index];
                  keys[index] = next;
                  setPlan({ ...plan, keys });
                  setNotice('');
                }}>
                <option value="">Choose a player</option>
                {candidates.map(player => <option key={player.key} value={player.key}>
                  {player.name} · {player.position} · {player.rating}{player.club ? ` · ${player.club}` : ''}{player.generated ? ' · Generated' : ''}
                </option>)}
              </ClubSelect>
              {chosen && candidates.some(p => p.key === chosen.key) && <span data-cm-national-player-detail className="mt-1 block text-muted-foreground [overflow-wrap:anywhere]">
                {chosen.origin
                  ? `Generated · ${chosen.origin.birth} / ${chosen.origin.parent}`
                  : (chosen.generated ? 'Generated · ' : '') + (chosen.club ?? 'No club listed')}
              </span>}
              {fit === 'wrong' && <span className="mt-1 block text-amber-600 dark:text-amber-400">Out of position · loses {FIT_PENALTY.wrong} rating points here</span>}
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50" disabled={!resolved} onClick={() => save(plan)}>Save starting XI</button>
        {career.nationJob?.xi && <button type="button" className="min-h-11 rounded-lg border border-border px-3 font-bold" onClick={() => save(null)}>Use automatic selection</button>}
      </div>
      {!resolved && <p className="text-muted-foreground">Choose eleven different eligible players, including a goalkeeper.</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
