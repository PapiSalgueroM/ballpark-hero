import { useLayoutEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { isAvailable, matchFacts, parentLoanAbsences, withUpcomingMatchAvailability, type CareerState } from '@/lib/clubManager';

export type RestoreLineup = (expected: CareerState, previous: CareerState['xiIds']) => boolean;

// Picking, swapping, Auto Pick and Fresh XI replace just xiIds. Ignore plans,
// formations, match progress and slot switches, even if they change the XI.
function changedPlaces(before: CareerState, after: CareerState) {
  if (before === after || before.xiIds === after.xiIds || after.live ||
      after.retired || after.wilderness || after.sacked ||
      before.xiIds.length !== 11 || after.xiIds.length !== 11) return 0;
  const fields = new Set([...Object.keys(before), ...Object.keys(after)] as (keyof CareerState)[]);
  for (const key of fields) {
    if (key !== 'xiIds' && !Object.is(before[key], after[key])) return 0;
  }
  const players = new Set(after.squad.map(player => player.id));
  for (const lineup of [before.xiIds, after.xiIds]) {
    const seen = new Set<string>();
    for (const id of lineup) {
      if (id === null) continue;
      if (seen.has(id) || !players.has(id)) return 0;
      seen.add(id);
    }
  }
  return after.xiIds.filter((id, i) => id !== before.xiIds[i]).length;
}

// Keep the last full XI only while the manager edits this lineup. The active
// save still owns the team, formation and fixture. Never change registrations.
type Slots = CareerState['xiIds'];
type History = { previous: Slots | null; full: Slots | null; count: number };
const sameXI = (a: Slots, b: Slots) => a.length === b.length && a.every((id, i) => id === b[i]);

function selectable(career: CareerState, slots: Slots) {
  if (career.live || career.sacked || career.wilderness || career.retired || slots.length !== 11) return false;
  const selected = slots.filter((id): id is string => id !== null);
  if (new Set(selected).size !== selected.length) return false;
  const registered = career.uclRegistration ? matchFacts(career)?.uclSquad : undefined;
  const { squad } = withUpcomingMatchAvailability(career);
  const absent = parentLoanAbsences(career);
  return selected.every(id => {
    const matches = squad.filter(player => player.id === id);
    return matches.length === 1 && !absent.has(id) && isAvailable(matches[0]) && (!registered || registered.includes(id));
  });
}

export function LineupUndo({ career, restore }: { career: CareerState; restore: RestoreLineup }) {
  const last = useRef(career);
  const restoring = useRef<Slots | null>(null);
  const [edit, setEdit] = useState<History | null>(null);
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => {
    const before = last.current;
    if (before === career) return;
    last.current = career;
    const changed = changedPlaces(before, career);
    const undone = changed && restoring.current && sameXI(restoring.current, career.xiIds);
    restoring.current = null;
    setNotice(undone ? 'Previous lineup restored.' : '');
    if (!changed || (undone && !career.xiIds.includes(null))) {
      setEdit(null);
      return;
    }
    const prior = selectable(career, before.xiIds) ? [...before.xiIds] : null;
    const previous = undone ? null : prior;
    const candidate = prior && !prior.includes(null) ? prior : edit?.full;
    const full = candidate && !sameXI(candidate, career.xiIds) && selectable(career, candidate) ? candidate : null;
    setEdit(previous || full ? { previous, full, count: changed } : null);
  }, [career, edit]);

  function undo(target: Slots) {
    if (restoring.current) return;
    if (!selectable(career, target)) {
      setEdit(null);
      setNotice('That lineup is no longer available. Check who can play.');
      return;
    }
    restoring.current = target;
    if (!restore(career, [...target])) {
      restoring.current = null;
      setNotice('Could not restore the lineup. Check your save and try again.');
    }
  }
  const previous = edit?.previous;
  const full = edit?.full;
  return (
    <div aria-live="polite" aria-atomic="true" className="text-xs">
      {edit && <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 rounded-lg bg-secondary/50 px-2">
        {previous && <>
          <span>{edit.count} {edit.count === 1 ? 'spot' : 'spots'} changed</span>
          <button type="button" onClick={() => undo(previous)} className="inline-flex min-h-11 items-center gap-1 px-1 font-semibold text-primary">
            <Undo2 aria-hidden="true" className="h-4 w-4" /> Undo lineup edit
          </button>
        </>}
        {full && (!previous || !sameXI(full, previous)) && (
          <button type="button" onClick={() => undo(full)} className="min-h-11 px-1 font-semibold text-primary">
            Restore full XI
          </button>
        )}
      </div>}
      {notice && <p className="mb-1.5 text-muted-foreground">{notice}</p>}
    </div>
  );
}
