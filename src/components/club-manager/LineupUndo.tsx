import { useLayoutEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import type { CareerState } from '@/lib/clubManager';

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

export function LineupUndo({ career, restore }: { career: CareerState; restore: RestoreLineup }) {
  const last = useRef(career);
  const restoring = useRef(false);
  const [edit, setEdit] = useState<{ slots: CareerState['xiIds']; count: number } | null>(null);
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => {
    const before = last.current;
    if (before === career) return;
    last.current = career;
    const changed = changedPlaces(before, career);
    const undone = restoring.current && changed && edit?.slots.every((id, i) => id === career.xiIds[i]);
    restoring.current = false;
    setNotice(undone ? 'Previous lineup restored.' : '');
    setEdit(!undone && changed ? { slots: before.xiIds, count: changed } : null);
  }, [career, edit]);

  function undo() {
    if (!edit || restoring.current) return;
    restoring.current = true;
    if (!restore(career, [...edit.slots])) {
      restoring.current = false;
      setNotice('Could not restore the lineup. Check your save and try again.');
    }
  }
  return (
    <div aria-live="polite" aria-atomic="true" className="text-xs">
      {edit && <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 rounded-lg bg-secondary/50 px-2">
        <span>{edit.count} {edit.count === 1 ? 'spot' : 'spots'} changed</span>
        <button type="button" onClick={undo} className="inline-flex min-h-11 items-center gap-1 px-1 font-semibold text-primary">
          <Undo2 aria-hidden="true" className="h-4 w-4" /> Undo lineup edit
        </button>
      </div>}
      {notice && <p className="mb-1.5 text-muted-foreground">{notice}</p>}
    </div>
  );
}
