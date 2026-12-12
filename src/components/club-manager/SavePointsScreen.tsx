/**
 * Round 1513: the save points screen, opened from the hub's Save points tile.
 * Make a point of the career as it stands, go back to it after a mistake,
 * copy it, rename it, delete it. At most three a career slot, and a point is
 * never dropped to make room: Create says to delete one first.
 *
 * It loads with the tile (lazy), and so does lz-string with it. Every storage
 * call goes through src/lib/cmSavePoints.ts, which never throws and says no
 * plainly; this screen only says what that answer means.
 */
import { useEffect, useRef, useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { POINTS_CAP, POINT_NAME_MAX, readPointsIndex, type PointMeta } from '@/lib/cmSavePointsStore';
import {
  copyPoint, createPoint, defaultPointName, deletePoint, dropStrayCopy, renamePoint, restorePoint, stageCopy, type PointRefusal,
} from '@/lib/cmSavePoints';
import { reopenGame } from '@/lib/saveKeeper';
import { markLandOnHub } from '@/lib/clubManagerLanding';
import { browserStorage } from '@/lib/brokenSaveRecovery';
import { getStorageTrouble, holdPendingSave, settlePendingSaves } from '@/lib/safeStorage';
import { CLUB_MANAGER_SAVE_LOCK, hasCareerSaveLock, withCareerSaveLock } from '@/lib/careerSaveLock';
import { readClubManagerResumeSlot, SAVE_KEY, SLOTS_INDEX_KEY } from '@/lib/clubManagerSaveKeys';
import { fenceKeyOf } from '@/lib/saveFence';
import {
  captureClubManagerCheckpointRestore, readClubManagerCheckpoint, restoreClubManagerCheckpoint, type ClubManagerCheckpointTarget,
} from '@/lib/clubManagerCheckpoint';

interface Props {
  career: CareerState;
  /** The manager slot this career is in. */
  slot: number;
  allowCheckpointRestore?: boolean;
}

const WHY: Record<PointRefusal, string> = {
  full: `You have ${POINTS_CAP} save points. Delete one first to make another.`,
  'no-room': 'Your browser is out of room, so nothing was saved. Your career and your other save points are untouched.',
  blocked: 'This browser will not let the site use its storage, so nothing changed.',
  gone: 'That save point is not in this browser any more.',
  damaged: 'That save point is damaged and will not open, so nothing changed. You can delete it.',
  moved: 'Your manager slot changed. Check the latest save before trying again.',
};

/**
 * A refusal in words for one point (review of 2026-10-19): a damaged point is
 * named, so the player knows which row to delete, and a restore with no room
 * says nothing changed rather than the create line's "nothing was saved".
 */
function whyFor(why: PointRefusal, p: PointMeta, restoring = false): string {
  if (why === 'damaged') return `The save point "${p.name}" is damaged and will not open, so nothing changed. You can delete it.`;
  if (why === 'no-room' && restoring) return 'Your browser is out of room to go back, so nothing changed. Your career and your save points are untouched.';
  return WHY[why];
}

const madeOn = (at: number): string => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

type Ask = { id: string; kind: 'restore'; slot: number; raw: string | null; generation: string | null }
  | { id: string; kind: 'delete' | 'rename' }
  | null;

export function SavePointsScreen({ career, slot, allowCheckpointRestore = true }: Props) {
  const [points, setPoints] = useState<PointMeta[]>(() => readPointsIndex(slot)?.points ?? []);
  const [automatic, setAutomatic] = useState(() => readClubManagerCheckpoint(browserStorage(), slot));
  const [checkpointTarget, setCheckpointTarget] = useState<ClubManagerCheckpointTarget | null>(null);
  const [restoring, setRestoring] = useState(false);
  const pendingRestore = useRef<AbortController | null>(null);
  useEffect(() => () => pendingRestore.current?.abort(), []);
  const [name, setName] = useState('');
  const [ask, setAsk] = useState<Ask>(null);
  const [newName, setNewName] = useState('');
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  /* Review of 2026-10-19: a staged copy no journal points at goes as the screen opens (dropStrayCopy). */
  useEffect(() => { dropStrayCopy(); }, []);
  const full = points.length >= POINTS_CAP;
  const reread = () => setPoints(readPointsIndex(slot)?.points ?? []);
  const say = (text: string, bad = false) => setNote({ text, bad });

  const make = () => {
    const r = createPoint(slot, career, name);
    reread();
    if (r.ok) { setName(''); say(`Saved "${r.meta.name}".`); } else if ('why' in r) say(WHY[r.why], true);
  };
  const copy = (p: PointMeta) => {
    const r = copyPoint(slot, p.id);
    reread();
    if (r.ok) say(`Copied as "${r.meta.name}".`); else if ('why' in r) say(whyFor(r.why, p), true);
  };
  /* Review of 2026-10-19: a point another tab removed is said to be gone, not out of room or still there. */
  const listed = (id: string): boolean => (readPointsIndex(slot)?.points ?? []).some(q => q.id === id);
  const rename = (p: PointMeta) => {
    const ok = renamePoint(slot, p.id, newName);
    const gone = !ok && !listed(p.id);
    reread();
    setAsk(null);
    say(ok ? 'Renamed.' : gone ? WHY.gone : WHY['no-room'], !ok);
  };
  const remove = (p: PointMeta) => {
    const ok = deletePoint(slot, p.id);
    const gone = !ok && !listed(p.id);
    reread();
    setAsk(null);
    say(ok ? `Deleted "${p.name}".` : gone ? WHY.gone : 'Your browser would not let us delete it, so it is still there.', !ok);
  };
  const runRestore = <Result,>(write: () => Result, finish: (result: Result) => void, failed: Result) => {
    if (pendingRestore.current) return;
    if (!hasCareerSaveLock()) { finish(write()); return; }

    const operation = new AbortController();
    pendingRestore.current = operation;
    setRestoring(true);
    const release = holdPendingSave(() => false);
    operation.signal.addEventListener('abort', release, { once: true });
    void withCareerSaveLock(CLUB_MANAGER_SAVE_LOCK, () => operation.signal.aborted ? failed : write())
      .catch(() => failed)
      .then(result => {
        release();
        if (operation.signal.aborted) return;
        pendingRestore.current = null;
        setRestoring(false);
        finish(result);
      });
  };

  const askForPoint = (p: PointMeta) => {
    const storage = browserStorage();
    if (!storage) { say(WHY.blocked, true); return; }
    try {
      if (readClubManagerResumeSlot(storage.getItem(SLOTS_INDEX_KEY)) !== slot) { say(WHY.moved, true); return; }
      const raw = storage.getItem(SAVE_KEY);
      const generation = storage.getItem(fenceKeyOf(SAVE_KEY));
      setNote(null);
      setAsk({ id: p.id, kind: 'restore', slot, raw, generation });
    } catch { say(WHY.blocked, true); }
  };

  const goBack = (p: PointMeta) => {
    if (ask?.kind !== 'restore' || ask.id !== p.id || pendingRestore.current) return;
    const write = (): ReturnType<typeof restorePoint> => {
      const storage = browserStorage();
      if (!storage || getStorageTrouble() === 'blocked') return { ok: false, why: 'blocked' };
      try {
        if (ask.slot !== slot || readClubManagerResumeSlot(storage.getItem(SLOTS_INDEX_KEY)) !== ask.slot
            || storage.getItem(SAVE_KEY) !== ask.raw || storage.getItem(fenceKeyOf(SAVE_KEY)) !== ask.generation) {
          return { ok: false, why: 'moved' };
        }
      } catch { return { ok: false, why: 'blocked' }; }
      return restorePoint(ask.slot, p.id, career, storage,
        (entry, text, confirmedSlot) => stageCopy(entry, text, storage, undefined, confirmedSlot));
    };
    const finish = (result: ReturnType<typeof write>) => {
      if (result.ok) { markLandOnHub(); reopenGame('/club-manager'); return; }
      setAsk(null);
      reread();
      if ('why' in result) say(whyFor(result.why, p, true), true);
    };
    const failed = { ok: false, why: 'no-room' } as const;
    if (!settlePendingSaves()) { finish(failed); return; }
    runRestore(write, finish, failed);
  };

  const askForCheckpoint = () => {
    if (!allowCheckpointRestore || !automatic) return;
    setNote(null);
    setAsk(null);
    const storage = browserStorage();
    const target = captureClubManagerCheckpointRestore(storage, slot, automatic);
    if (target) { setCheckpointTarget(target); return; }
    setAutomatic(readClubManagerCheckpoint(storage, slot));
    say('This checkpoint or manager slot changed. Check the latest save before trying again.', true);
  };

  const restoreCheckpoint = () => {
    if (!checkpointTarget || pendingRestore.current) return;
    const write = () => restoreClubManagerCheckpoint(browserStorage(), checkpointTarget);
    const finish = (result: ReturnType<typeof write>) => {
      if (result === 'restored') { markLandOnHub(); reopenGame('/club-manager'); return; }
      setCheckpointTarget(null);
      setAutomatic(readClubManagerCheckpoint(browserStorage(), slot));
      say(result === 'moved'
        ? 'This checkpoint or manager slot changed. Check the latest save before trying again.'
        : 'Could not restore this checkpoint. Check your saved career before trying again.', true);
    };
    if (!allowCheckpointRestore || !settlePendingSaves()) { finish('failed'); return; }
    runRestore(write, finish, 'failed');
  };

  const small = 'min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors';
  const plain = `${small} bg-secondary text-foreground hover:bg-muted`;
  const main = `${small} bg-primary text-primary-foreground hover:opacity-90`;

  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-3" data-testid="cm-points">
      <div>
        <h3 className="font-semibold text-foreground">💾 Save points</h3>
        <p className="text-xs text-muted-foreground">
          Up to {POINTS_CAP} for this career. Go back to one after a bad result and play it again. Your autosave carries on as normal.
        </p>
      </div>
      {note && (
        <p role={note.bad ? 'alert' : 'status'} data-testid="cm-point-note" className={`text-xs ${note.bad ? 'text-destructive' : 'text-foreground'}`}>
          {note.text}
        </p>
      )}
      {automatic && (
        <div className="my-3 rounded-lg border border-border p-2.5 space-y-2">
          <h4 className="font-semibold text-sm">Last season checkpoint</h4>
          <p className="text-xs text-muted-foreground">{automatic.club} · Season {automatic.season} review</p>
          {checkpointTarget ? (
            <>
              <p className="text-xs text-muted-foreground">Your current career will be kept aside. The restored career will play without leaderboard scores.</p>
              <p className="text-xs text-muted-foreground">Club Manager keeps the three most recent kept-aside saves.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!allowCheckpointRestore || restoring} onClick={restoreCheckpoint} className={main}>
                  {restoring ? 'Restoring...' : 'Restore season review'}
                </button>
                <button type="button" disabled={restoring} onClick={() => setCheckpointTarget(null)} className={plain}>Cancel</button>
              </div>
            </>
          ) : (
            <button type="button" disabled={!allowCheckpointRestore} onClick={askForCheckpoint} className={main}>Restore checkpoint</button>
          )}
        </div>
      )}
      {full ? (
        <p className="text-xs text-muted-foreground" data-testid="cm-points-full">{WHY.full}</p>
      ) : (
        <div className="flex gap-2">
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={POINT_NAME_MAX}
            placeholder={defaultPointName(career)}
            aria-label="Save point name"
            data-testid="cm-point-name"
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <button type="button" onClick={make} data-testid="cm-point-create" className={main}>Save point</button>
        </div>
      )}
      {points.length === 0 && <p className="text-xs text-muted-foreground">No save points yet.</p>}
      <ul className="space-y-2">
        {points.map(p => (
          <li key={p.id} data-testid="cm-point-row" data-point-id={p.id} className="rounded-lg border border-border p-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-sm text-foreground break-words min-w-0" data-testid="cm-point-title">{p.name}</span>
              <span className="text-[11px] text-muted-foreground shrink-0">{madeOn(p.at)}</span>
            </div>
            <div className="text-xs text-muted-foreground" data-testid="cm-point-where">Season {p.season}, week {p.week} · {p.club}</div>
            {ask?.id === p.id && ask.kind === 'restore' && (
              <div className="mt-2 text-xs text-foreground space-y-2">
                <p>Go back to this point? The career you have now is kept aside in this browser, and Season {p.season} won't post a leaderboard score after this.
                  {/* Review of 2026-10-19: the kept aside cap is named before the press, as the broken save card names it. */}
                  <span data-testid="cm-point-cap"> This game keeps its three newest kept aside saves, so a fourth drops the oldest.</span>
                </p>
                <div className="flex gap-2">
                  <button type="button" disabled={restoring} onClick={() => goBack(p)} data-testid="cm-point-confirm" className={main}>
                    {restoring ? 'Restoring...' : 'Go back'}
                  </button>
                  <button type="button" disabled={restoring} onClick={() => setAsk(null)} className={plain}>Cancel</button>
                </div>
              </div>
            )}
            {ask?.id === p.id && ask.kind === 'delete' && (
              <div className="mt-2 text-xs text-foreground space-y-2">
                <p>Delete this save point for good? Your career is not touched.</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => remove(p)} data-testid="cm-point-confirm" className={`${small} bg-destructive text-destructive-foreground`}>Delete</button>
                  <button type="button" onClick={() => setAsk(null)} className={plain}>Keep</button>
                </div>
              </div>
            )}
            {ask?.id === p.id && ask.kind === 'rename' && (
              <div className="mt-2 flex gap-2">
                <input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  maxLength={POINT_NAME_MAX}
                  aria-label="New name"
                  data-testid="cm-point-new-name"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
                />
                <button type="button" onClick={() => rename(p)} data-testid="cm-point-confirm" className={main}>Save</button>
                <button type="button" onClick={() => setAsk(null)} className={plain}>Cancel</button>
              </div>
            )}
            {ask?.id !== p.id && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={restoring} onClick={() => askForPoint(p)} data-testid="cm-point-restore" className={main}>Restore</button>
                <button type="button" onClick={() => copy(p)} disabled={full} data-testid="cm-point-copy" className={`${plain} disabled:opacity-50`}>Copy</button>
                <button type="button" onClick={() => { setNote(null); setNewName(p.name); setAsk({ id: p.id, kind: 'rename' }); }} data-testid="cm-point-rename" className={plain}>Rename</button>
                <button type="button" onClick={() => { setNote(null); setAsk({ id: p.id, kind: 'delete' }); }} data-testid="cm-point-delete" className={plain}>Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SavePointsScreen;
