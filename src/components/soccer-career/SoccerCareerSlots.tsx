import { lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SoccerTransferNoticeTarget } from '@/components/BrokenSaveRestore';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { backupDate, backupKeysOf, BROKEN_SAVE_MARK } from '@/lib/brokenSaveRecovery';
import type { ContinueSave } from '@/data/continueSaves';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { readSoccerCareerCheckpoint, restoreSoccerCareerCheckpoint, soccerCareerCheckpointKey } from '@/lib/soccerCareerCheckpoint';
import { importSoccerCareerSave, readSoccerCareerFile, soccerCareerDownload } from '@/lib/soccerCareerPortable';
import { isSoccerCareerSave, parseSoccerCareerSave } from '@/lib/soccerCareerSave';
import { readSoccerCareerReceipt, setCareerFavorite, soccerCareerReceiptKey } from '@/lib/soccerCareerSaveReceipt';
import { careerCopyDetails, previewCareerCopy, type CopySource } from '@/lib/soccerCareerCopies';
import { SoccerCareerCopyDialog, RenameCareerDialog, type CopyRequest, type RenameRequest } from './SoccerCareerCopyDialog';
import SoccerSlotDetails from './SoccerSlotDetails';
import { getStorageTrouble } from '@/lib/safeStorage';

type Checkpoint = NonNullable<ReturnType<typeof readSoccerCareerCheckpoint>>;
type AvailableSlot = (
  { kind: 'saved'; raw: string; playerName: string; club: string; age: number; details: ReturnType<typeof careerCopyDetails>; savedAt: string | null; receipt: ReturnType<typeof readSoccerCareerReceipt> }
  | { kind: 'unreadable'; raw: string }
  | { kind: 'empty'; raw: null }
) & { checkpoint: Checkpoint | null };
type SlotSummary = AvailableSlot | { kind: 'unavailable' };
type CheckpointRestore = { saveKey: string; number: number; raw: string | null; checkpoint: Checkpoint };

function readSlot(saveKey: string): SlotSummary {
  if (getStorageTrouble() === 'blocked') return { kind: 'unavailable' };
  let storage: Storage;
  let raw: string | null;
  try {
    storage = localStorage;
    raw = storage.getItem(saveKey);
  } catch {
    return { kind: 'unavailable' };
  }
  const checkpoint = readSoccerCareerCheckpoint(storage, saveKey);
  if (raw === null) return { kind: 'empty', raw: null, checkpoint };
  try {
    const parsed = parseSoccerCareerSave(raw);
    if (isSoccerCareerSave(parsed)) {
      const { playerName, currentClub, age } = parsed as CareerState;
      const receipt = readSoccerCareerReceipt(storage, saveKey, raw);
      return {
        kind: 'saved', raw, playerName, club: currentClub, age, checkpoint, details: careerCopyDetails(parsed as CareerState),
        savedAt: receipt.at, receipt,
      };
    }
  } catch {
    // Keep the slot visible so its recovery screen can inspect the saved bytes.
  }
  return { kind: 'unreadable', raw, checkpoint };
}

// The recovery archive also holds unreadable crash snapshots. Offer only
// copies which pass the same checks as a playable save.
function findCopies(slots: readonly ContinueSave[]) {
  try {
    return slots.flatMap((slot, index) => backupKeysOf(slot, localStorage).flatMap(key => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw || raw === localStorage.getItem(slot.saveKey)) return [];
        const player = parseSoccerCareerSave(raw);
        if (!isSoccerCareerSave(player)) return [];
        const { playerName, currentClub, age } = player as CareerState;
        return [{ key, raw, slotKey: slot.saveKey, label: [playerName, careerCopyDetails(player as CareerState).name, currentClub, 'Age ' + age, 'Slot ' + (index + 1),
          backupDate(key)?.toLocaleString()].filter(Boolean).join(' · ') }];
      } catch { return []; }
    }));
  } catch { return []; }
}

const SLOT_LABELS = {
  empty: 'Empty slot',
  unreadable: 'Unreadable career',
  unavailable: 'Storage unavailable',
} as const;

const FILE_MESSAGES = {
  invalid: 'Choose a readable Soccer Career save file.',
  unsupported: 'This save file needs a newer version of Soccer Career.',
  'too-large': 'This save file is too large.',
  unreadable: 'Could not read this file. Try selecting it again.',
};

const IMPORT_MESSAGES = {
  occupied: 'This slot already holds a save. Choose an empty slot.',
  failed: 'Could not save this career in this browser. Keep the file and try again.',
};

const RESTORE_MESSAGES = {
  moved: 'This slot changed. Review the saves and try again.',
  failed: 'Could not restore the checkpoint. Your saves are still in this browser.',
  current: 'This checkpoint is already open in this slot.',
};

const slotLinkId = (number: number) => `soccer-career-slot-${number}-link`;
const checkpointLabel = ({ playerName, year }: Checkpoint) => `${playerName.trim() || 'Unnamed player'} · ${year}`;
const SoccerCareerAccountSaves = lazy(() => import('./SoccerCareerAccountSaves'));

export default function SoccerCareerSlots({ slots, backPath }: { slots: readonly ContinueSave[]; backPath: string }) {
  const setNoticeTarget = useContext(SoccerTransferNoticeTarget);
  const [summaries, setSummaries] = useState(() => slots.map(slot => readSlot(slot.saveKey)));
  const [sort, setSort] = useState('favorite');
  const [favoriteError, setFavoriteError] = useState('');
  const ordered = slots.map((entry, index) => {
    const slot = summaries[index];
    const receipt = slot.kind === 'saved' ? slot.receipt : null;
    return { ...entry, index, slot, favorite: !!receipt?.favorite, recent: receipt?.at, played: receipt?.playedAt };
  });
  const canSort = summaries.filter(slot => slot.kind === 'saved').length > 1;
  const hasFavorite = ordered.some(row => row.favorite);
  const hasPlayed = ordered.some(row => row.played);
  const hasSaved = ordered.some(row => row.recent);
  const mode = (sort === 'favorite' && hasFavorite) || (sort === 'played' && hasPlayed)
    || (sort === 'recent' && hasSaved) ? sort : 'slot';
  if (mode === 'favorite') ordered.sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.index - b.index);
  if (mode === 'played' || mode === 'recent') {
    // Verified ISO timestamps sort newest first. Keep unknown dates in slot order at the end.
    ordered.sort((a, b) => (b[mode] ?? '').localeCompare(a[mode] ?? '') || a.index - b.index);
  }
  const [importing, setImporting] = useState(false);
  const [copies, setCopies] = useState(() => findCopies(slots));
  const [copyRequest, setCopyRequest] = useState<CopyRequest | null>(null);
  const [rename, setRename] = useState<RenameRequest | null>(null);
  const previewFile = useRef<HTMLInputElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [restoreRequest, setRestoreRequest] = useState<CheckpointRestore | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const restoreOpener = useRef<HTMLButtonElement | null>(null);
  const focusRestoredSlot = useRef<number | null>(null);
  const fileInputs = useRef(new Map<string, HTMLInputElement>());
  const importJob = useRef<AbortController | null>(null);
  const focusImportedSlot = useRef('');
  const refresh = useCallback(() => {
    setSummaries(slots.map(slot => readSlot(slot.saveKey)));
    setCopies(findCopies(slots));
  }, [slots]);

  useEffect(() => () => importJob.current?.abort(), []);
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === null || slots.some(({ saveKey }) => key.startsWith(saveKey + BROKEN_SAVE_MARK) || [saveKey, soccerCareerReceiptKey(saveKey), soccerCareerCheckpointKey(saveKey)].includes(key))) refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, slots]);

  const downloadSave = (saveKey: string, number: number, expected?: string) => {
    try {
      const raw = localStorage.getItem(saveKey);
      if (expected !== undefined && raw !== expected) {
        setMessage('This copy changed in another tab. Check the refreshed list.');
        refresh();
        return;
      }
      const file = raw === null ? null : soccerCareerDownload(raw);
      if (file) {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = expected ? `soccer-career-recovery-${number}.json` : `soccer-career-slot-${number}.json`;
        document.body.appendChild(link);
        try { link.click(); } finally {
          link.remove();
          setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
        }
        setMessage('Save download started.');
        return;
      }
    } catch { /* The browser may have refused the download. */ }
    setMessage('Could not download this save. Try again.');
    refresh();
  };

  const finishFocus = () => {
    const number = focusRestoredSlot.current;
    const resume = number === null ? null : document.getElementById(slotLinkId(number));
    const opener = restoreOpener.current;
    (resume ?? (opener?.isConnected ? opener : heading.current))?.focus();
    focusRestoredSlot.current = null;
    restoreOpener.current = null;
  };

  const openCopy = (source: CopySource, origin: string, opener: HTMLButtonElement | null) => {
    const preview = previewCareerCopy(source);
    try {
      if (!preview || (source.kind !== 'file' && localStorage.getItem(source.key) !== source.raw)) {
        refresh();
        setMessage('This save changed. Review the updated list before copying.');
        return;
      }
      const destinations = slots.flatMap(({ saveKey }, i) => {
        const current = readSlot(saveKey);
        return current.kind === 'empty' && !current.checkpoint && localStorage.getItem(soccerCareerCheckpointKey(saveKey)) === null
          ? [{ key: saveKey, number: i + 1 }] : [];
      });
      restoreOpener.current = opener;
      setMessage('');
      setCopyRequest({ source, origin, preview, destinations });
    } catch { setMessage('Browser storage is unavailable. Keep your original and try again.'); }
  };

  const importSave = async (saveKey: string | null, number: number, file: File) => {
    if (importJob.current) return;
    const job = new AbortController();
    importJob.current = job;
    setImporting(true);
    setMessage('Reading save file...');
    const save = await readSoccerCareerFile(file);
    if (job.signal.aborted) return;
    importJob.current = null;
    setImporting(false);
    if (save.kind !== 'ready') {
      setMessage(FILE_MESSAGES[save.kind]);
      return;
    }
    if (saveKey === null) {
      openCopy({ kind: 'file', raw: save.raw }, 'Downloaded file', previewButton.current);
      return;
    }
    let result: ReturnType<typeof importSoccerCareerSave> = 'failed';
    try {
      if (getStorageTrouble() !== 'blocked') result = importSoccerCareerSave(localStorage, saveKey, save);
    } catch { /* Access to storage itself may be blocked. */ }
    if (result === 'imported') {
      focusImportedSlot.current = saveKey;
      setMessage(`Career imported into slot ${number}.`);
    } else setMessage(IMPORT_MESSAGES[result]);
    refresh();
  };

  const askToRestore = (saveKey: string, number: number, shown: AvailableSlot, opener: HTMLButtonElement) => {
    const current = readSlot(saveKey);
    if (!('raw' in current) || current.raw !== shown.raw || !current.checkpoint || current.checkpoint.raw !== shown.checkpoint?.raw) {
      setMessage(RESTORE_MESSAGES.moved);
      refresh();
      return;
    }
    restoreOpener.current = opener;
    setMessage('');
    setRestoreRequest({ saveKey, number, raw: current.raw, checkpoint: current.checkpoint });
  };

  const confirmRestore = () => {
    if (!restoreRequest) return;
    const { saveKey, number, raw, checkpoint } = restoreRequest;
    let result: ReturnType<typeof restoreSoccerCareerCheckpoint> = 'failed';
    try { result = restoreSoccerCareerCheckpoint(localStorage, saveKey, raw, checkpoint.raw); } catch { /* Storage may be blocked. */ }
    if (result === 'restored') {
      focusRestoredSlot.current = number;
      setMessage(`Checkpoint restored in slot ${number}.`);
    } else setMessage(RESTORE_MESSAGES[result]);
    refresh();
  };

  return (
    <section aria-labelledby="soccer-career-slots" className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 ref={heading} id="soccer-career-slots" tabIndex={-1} className="text-xl font-bold">Career saves</h1>
          <p className="text-sm text-muted-foreground">Keep up to {slots.length} careers in this browser.</p>
        </div>
        <Button asChild variant="ghost" size="lg" className="shrink-0 px-3">
          <Link to={backPath} data-google-vignette="false">Back</Link>
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
      {!accountOpen && <>
        <input ref={previewFile} hidden type="file" accept=".json,application/json" aria-label="Choose a file to preview"
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void importSave(null, 0, file);
          }} />
        <Button ref={previewButton} type="button" variant="outline" size="lg" className="w-full sm:w-auto"
          disabled={importing} onClick={() => previewFile.current?.click()}>Preview a save file</Button>
      </>}
      <Button id="soccer-career-account-toggle" type="button" variant="outline" size="lg" className="w-full sm:w-auto"
        aria-expanded={accountOpen} aria-controls="soccer-career-account-saves" disabled={importing}
        onClick={() => setAccountOpen(open => !open)}>
        {accountOpen ? 'Back to browser saves' : 'Account saves'}
      </Button>
      </div>
      <div id="soccer-career-account-saves" hidden={!accountOpen}>
        {accountOpen && (
          <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Opening account saves...</p>}>
            <SoccerCareerAccountSaves slots={slots} locals={summaries.map(slot => !('raw' in slot) ? null : {
              raw: slot.raw,
              summary: slot.kind === 'saved' ? slot : null,
              savedAt: slot.kind === 'saved' ? slot.savedAt : null,
            })} onLocalChange={refresh} />
          </Suspense>
        )}
      </div>
      {!accountOpen && canSort && (hasFavorite || hasSaved || hasPlayed) && (
        <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
          Sort careers
          <select className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
            disabled={importing} value={mode} onChange={event => setSort(event.target.value)}>
            <option value="slot">Slot number</option>
            {hasFavorite && <option value="favorite">Favorites first</option>}
            {hasPlayed && <option value="played">Last played</option>}
            {hasSaved && <option value="recent">Recently saved</option>}
          </select>
        </label>
      )}
      {!accountOpen && <ul className="grid gap-3 sm:grid-cols-3">
        {ordered.map(({ path, saveKey, index, slot, favorite, played }) => {
          const number = index + 1;
          const action = slot.kind === 'saved' ? `Resume slot ${number}`
            : slot.kind === 'empty' ? `New career in slot ${number}` : `Review slot ${number}`;
          return (
            <li key={saveKey} className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <div className="flex min-h-11 items-center justify-between gap-1">
                <h2 className="mr-auto text-xs font-semibold text-muted-foreground">Slot {number}</h2>
                {slot.kind === 'saved' && <button type="button" disabled={importing} aria-pressed={favorite}
                  aria-label={`Favorite slot ${number}`} title={favorite ? 'Remove from favorites' : 'Favorite in this browser'}
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:text-primary"
                  onClick={() => {
                    let result: ReturnType<typeof setCareerFavorite> = 'failed';
                    try { result = setCareerFavorite(localStorage, saveKey, slot.raw, !favorite); } catch { /* Blocked storage. */ }
                    setFavoriteError(result === 'saved' ? '' : saveKey);
                    refresh();
                  }}>
                  <Star aria-hidden className="size-5" fill={favorite ? 'currentColor' : 'none'} />
                </button>}
                {slot.kind === 'saved' && (
                  <Button type="button" variant="ghost" className="h-11 px-2 text-sm" disabled={importing}
                    aria-label={`Rename save in slot ${number}`} onClick={event => {
                      restoreOpener.current = event.currentTarget;
                      setMessage('');
                      setRename({ saveKey, raw: slot.raw, name: slot.details.name, number });
                    }}>Rename</Button>
                )}
              </div>
              {favoriteError === saveKey && <p className="text-xs text-destructive" role="alert">
                Could not update favorites. Check the current slot and browser storage.
              </p>}
              <div>
                {slot.kind === 'empty' && slot.checkpoint && <p className="mb-1 text-sm font-semibold text-primary">Season checkpoint available below</p>}
                <p className="break-words font-bold">{slot.kind === 'saved' ? slot.playerName.trim() || 'Unnamed player' : SLOT_LABELS[slot.kind]}</p>
                {slot.kind === 'saved' && <p className="break-words text-sm text-muted-foreground">{slot.club} · Age {slot.age}</p>}
                {slot.kind === 'saved' && <>
                  {slot.details.name && <p className="mt-1 break-words text-sm font-medium text-primary">{slot.details.name}</p>}
                  <p className="text-xs text-muted-foreground">{slot.details.phase} · Last player season {slot.details.year}</p>
                </>}
                {played && <p className="mt-1 text-xs text-muted-foreground">
                  {slot.kind === 'saved' && slot.savedAt === played ? 'Played and saved' : 'Last played'} <time dateTime={played}>{new Date(played).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                </p>}
                {slot.kind === 'saved' && slot.savedAt && slot.savedAt !== played && (
                  <p className="text-xs text-muted-foreground">
                    Saved <time dateTime={slot.savedAt}>{new Date(slot.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </p>
                )}
              </div>
              {slot.kind === 'saved' && <SoccerSlotDetails raw={slot.raw} number={number} visit={slot.receipt.visit} />}
              {slot.kind !== 'unavailable' && (
                <Button asChild variant={slot.kind === 'saved' ? 'default' : 'outline'} className="mt-auto h-auto min-h-11 w-full whitespace-normal px-3 text-center">
                <Link id={slotLinkId(number)} to={path} data-google-vignette="false" ref={node => {
                  if (node && focusImportedSlot.current === saveKey) {
                    focusImportedSlot.current = '';
                    node.focus({ preventScroll: true });
                  }
                }}>{action}</Link>
                </Button>
              )}
            {slot.kind === 'saved' && (
              <>
                <Button type="button" variant="outline" size="lg" disabled={importing} aria-label={`Make a copy of slot ${number}`}
                  onClick={event => openCopy({ kind: 'slot', slotKey: saveKey, key: saveKey, raw: slot.raw }, `Slot ${number}`, event.currentTarget)}>
                  Make a copy
                </Button>
                <Button type="button" variant="outline" size="lg" disabled={importing} aria-label={`Download save for slot ${number}`} onClick={() => downloadSave(saveKey, number)}>
                  Download save
                </Button>
              </>
            )}
            {slot.kind === 'empty' && (
              <>
                <input
                  hidden type="file" accept=".json,application/json" aria-label={`Choose a save file for slot ${number}`}
                  ref={node => {
                    if (node) fileInputs.current.set(saveKey, node);
                    else fileInputs.current.delete(saveKey);
                  }}
                  onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void importSave(saveKey, number, file);
                  }}
                />
                <Button type="button" variant="outline" size="lg" disabled={importing} aria-label={`Import save to slot ${number}`} onClick={() => fileInputs.current.get(saveKey)?.click()}>
                  Import save
                </Button>
              </>
            )}
            {'raw' in slot && slot.checkpoint && (
              <details className="border-t border-border">
                <summary className="min-h-11 cursor-pointer rounded-md px-1 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Last season checkpoint
                </summary>
                <p className="break-words px-1 pb-2 text-sm text-muted-foreground">{checkpointLabel(slot.checkpoint)}</p>
                <Button type="button" variant="outline" size="lg" className="w-full whitespace-normal" disabled={importing}
                  onClick={event => askToRestore(saveKey, number, slot, event.currentTarget)}>
                  Restore checkpoint
                </Button>
                <Button type="button" variant="outline" size="lg" disabled={importing} className="mt-2 w-full whitespace-normal"
                  aria-label={`Copy checkpoint from slot ${number}`}
                  onClick={event => openCopy({ kind: 'checkpoint', key: soccerCareerCheckpointKey(saveKey), slotKey: saveKey,
                    raw: slot.checkpoint!.raw }, `Slot ${number} checkpoint`, event.currentTarget)}>
                  Copy checkpoint
                </Button>
              </details>
            )}
            </li>
          );
        })}
      </ul>}
      {!accountOpen && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      {!accountOpen && (
        <details className="rounded-xl border border-border bg-card px-3 text-sm" open={copies.length > 0 || summaries.every(s => s.kind === 'empty')}>
          <summary className="cursor-pointer py-3 font-semibold">Missing a career?{copies.length > 0 && ' Recovery files available'}</summary>
          <div className="space-y-2 pb-3 text-muted-foreground">
            <p>Open this site on the original device, in the same browser and profile. Links opened inside apps can have separate saves from Safari or Chrome.</p>
            <p>Check Account saves if you saved a copy there. Look for a season checkpoint under each slot, or import a downloaded file into an empty slot.</p>
            {copies.length > 0 && <p>Preview an earlier copy and save it to an empty slot, or download it for later.</p>}
            {copies.map(({ key, raw, slotKey, label }, index) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <span className="min-w-0 flex-1 basis-44 break-words text-foreground">{label}</span>
                <Button type="button" variant="outline" size="lg" disabled={importing} aria-label={'Preview recovery copy ' + (index + 1)}
                  onClick={event => openCopy({ kind: 'archive', slotKey, key, raw }, 'Recovery archive', event.currentTarget)}>Preview copy</Button>
                <Button type="button" variant="outline" size="lg" aria-label={'Download recovery copy ' + (index + 1)}
                  onClick={() => downloadSave(key, index + 1, raw)}>Download copy</Button>
              </div>
            ))}
          </div>
        </details>
      )}
      <div ref={setNoticeTarget} data-career-save-notice="" className="empty:hidden" />
      {rename && <RenameCareerDialog request={rename} finishFocus={finishFocus}
        close={notice => {
          setRename(null);
          if (notice) { setMessage(notice); refresh(); }
        }} />}
      {copyRequest && <SoccerCareerCopyDialog request={copyRequest} finishFocus={finishFocus}
        close={(notice, number) => {
          if (number) focusRestoredSlot.current = number;
          setCopyRequest(null);
          if (notice) { setMessage(notice); refresh(); }
        }} />}
      <AlertDialog open={restoreRequest !== null} onOpenChange={open => { if (!open) setRestoreRequest(null); }}>
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl" onCloseAutoFocus={event => {
          event.preventDefault();
          finishFocus();
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore checkpoint?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {restoreRequest && <>
                  <p className="break-words font-medium text-foreground">{checkpointLabel(restoreRequest.checkpoint)}</p>
                  <p>{restoreRequest.raw === null
                    ? `This puts the checkpoint in slot ${restoreRequest.number}.`
                    : `This replaces slot ${restoreRequest.number}. Your current save will be kept as a recovery copy.`}</p>
                </>}
                <p>The restored career's retirement score stays off the public leaderboard.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" onClick={confirmRestore}>Restore checkpoint</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
