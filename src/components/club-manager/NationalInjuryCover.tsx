import { ClubSelect } from './ClubSelect';
import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import {
  nationalInjuryCover, resolveNationalSquad, type nationalAvailability, type NationalPlayer,
  type NationalSquadRequest, type NationalXI,
} from '@/lib/clubManagerNationalXI';

type Availability = ReturnType<typeof nationalAvailability>;

function fit(p: NationalPlayer, role: NationalPlayer['position']) {
  return p.position === role ? 0 : p.secondaryPositions?.includes(role) ? 1 : 2;
}

export function NationalInjuryCover({ career, year, availability, commit }: {
  career: CareerState;
  year: number;
  availability: Availability;
  commit: (request: NationalSquadRequest, players: NationalPlayer[], xi: NationalXI | null) => boolean;
}) {
  const [choices, setChoices] = useState(new Map<string, string>());
  const [failed, setFailed] = useState(false);
  const job = career.nationJob;
  const held = job?.squad;
  const { eligible, injured } = availability;
  if (!held || held.year !== year || !resolveNationalSquad(held, [...eligible, ...injured])) return null;
  const missing = injured.filter(p => held.keys.includes(p.key));
  if (!missing.length) return null;
  const request = { year, keys: held.keys.map(key => choices.get(key) ?? key), replacingFrom: held.keys };
  const preview = nationalInjuryCover(career, request, availability);
  const selected = new Set(request.keys);
  const xi = job.xi?.year === year && Array.isArray(job.xi.keys) ? job.xi.keys : [];
  const count = missing.length;
  return <fieldset className="min-w-0 space-y-3 rounded-xl border border-amber-500/40 p-3">
    <legend className="px-1 text-sm font-bold">Injury replacements</legend>
    <p>Keep the other {held.keys.length - count} call-ups. If a starter is out, their replacement takes the same spot in your saved XI.</p>
    {missing.map(p => {
      const candidates = eligible.filter(m => (p.position === 'GK') === (m.position === 'GK') && !held.keys.includes(m.key))
        .sort((a, b) => fit(a, p.position) - fit(b, p.position));
      const chosen = candidates.find(m => choices.get(p.key) === m.key);
      const role = xi.includes(p.key) ? 'Starting XI' : xi.length ? 'Bench' : 'Squad';
      return <div key={p.key} className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
        <div className="font-semibold">{p.name} · {p.position} · {role}{p.generated && ' · Generated'}</div>
        <div>Out for {p.weeks} {p.weeks === 1 ? 'week' : 'weeks'}</div>
        <ClubSelect
          aria-label={'Replace ' + p.name} value={chosen?.key ?? ''} onChange={e => {
            const value = e.target.value;
            const next = new Map(choices);
            if (value) next.set(p.key, value);
            else next.delete(p.key);
            setChoices(next);
            setFailed(false);
          }}>
          <option value="">{p.position === 'GK' ? 'Choose a goalkeeper' : 'Choose a replacement'}</option>
          {candidates.map(m => <option key={m.key} value={m.key} disabled={selected.has(m.key) && chosen !== m}>
            {m.name} · {m.position} · {m.rating}{m.club ? ' · ' + m.club : ''}{m.generated && ' · Generated'}
          </option>)}
        </ClubSelect>
        {chosen && <p>{chosen.name} · {chosen.position} · {chosen.rating} OVR{chosen.club ? ' · ' + chosen.club : ''}{chosen.generated && ' · Generated'}
          {fit(chosen, p.position) === 2 && ' · Different position'}</p>}
        {!candidates.length && <p>No eligible replacement right now. You can edit the full squad below.</p>}
      </div>;
    })}
    <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50"
      disabled={!preview} onClick={() => {
        if (preview) setFailed(!commit(request, preview.players, preview.xi));
      }}>{count === 1 ? 'Confirm replacement' : 'Confirm replacements'}</button>
    {failed && <p role="alert">Couldn’t save your changes. Check your squad and try again.</p>}
    {!preview && missing.every(p => choices.has(p.key)) && <p role="status">Check your saved XI or edit the full squad below.</p>}
  </fieldset>;
}
