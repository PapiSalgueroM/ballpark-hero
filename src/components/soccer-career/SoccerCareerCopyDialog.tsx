import { useRef, useState } from 'react';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { browserStorage } from '@/lib/brokenSaveRecovery';
import { careerCopyName, createCareerCopy, renameCareerSave, MAX_COPY_NAME, type CopySource, type previewCareerCopy } from '@/lib/soccerCareerCopies';
import { SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';

type Destination = { key: string; number: number };
export type CopyRequest = {
  source: CopySource;
  preview: NonNullable<ReturnType<typeof previewCareerCopy>>;
  origin: string;
  destinations: Destination[];
};

export function SoccerCareerCopyDialog({ request, close, finishFocus }: {
  request: CopyRequest;
  close: (message?: string, number?: number) => void;
  finishFocus: () => void;
}) {
  const { preview, source, destinations, origin } = request;
  const [name, setName] = useState('');
  const [target, setTarget] = useState(destinations[0]?.key ?? '');
  const [trouble, setTrouble] = useState(false);
  const writing = useRef(false);
  const chosen = destinations.find(item => item.key === target);
  function save() {
    if (!chosen || !careerCopyName(name) || writing.current) return;
    writing.current = true;
    const result = createCareerCopy(browserStorage(), source, chosen.key, name);
    if (result === 'copied') {
      close(`Copy saved in slot ${chosen.number}. Your original is unchanged.`, chosen.number);
    } else if (result === 'changed') {
      close('The original or destination changed. Review the refreshed slots before copying.');
    } else {
      writing.current = false;
      setTrouble(true);
    }
  }
  return (
    <AlertDialog open onOpenChange={open => { if (!open) close(); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl"
        onCloseAutoFocus={event => { event.preventDefault(); finishFocus(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle>Preview career copy</AlertDialogTitle>
          <AlertDialogDescription>{origin}. Your original stays in place. Copies play independently and their retirement scores stay off the public leaderboard.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="min-w-0 space-y-1 rounded-xl border border-border bg-card p-3 text-sm">
          <p className="break-words font-semibold">{preview.player} · {preview.position}</p>
          {preview.name && <p className="break-words text-xs text-primary">{preview.name}</p>}
          <p className="break-words">{preview.club} · Age {preview.age}</p>
          <p>{preview.phase} · {preview.awards} {preview.awards === 1 ? 'award' : 'awards'}</p>
          <p className="text-xs text-muted-foreground">Last player season · {preview.year}</p>
          <p className="border-t border-border pt-2 text-xs text-muted-foreground">
            {preview.version === SOCCER_CAREER_SAVE_VERSION
              ? 'Readable in the current save format.'
              : 'Earlier save format. On first use the game will keep a backup before updating this copy.'}
          </p>
        </div>
        {destinations.length > 0 ? <>
          <label className="block min-w-0 text-sm">Copy name
            <input className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 text-base"
              placeholder="Before the transfer" value={name} maxLength={MAX_COPY_NAME}
              onChange={event => setName(event.target.value)} />
          </label>
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm">Empty destination</legend>
            <div className="flex flex-wrap gap-2">
              {destinations.map(item => (
                <label key={item.key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-[:checked]:border-primary">
                  <input type="radio" name="copy-slot" checked={target === item.key} onChange={() => setTarget(item.key)} />
                  Slot {item.number}
                </label>
              ))}
            </div>
          </fieldset>
        </> : <p className="text-sm">You need an empty slot without a season checkpoint. Keep your file or download a copy for later.</p>}
        {trouble && <p role="alert" className="text-sm text-destructive">Could not confirm this copy. Check your browser storage and try again. Your original is safe.</p>}
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
          {chosen && <Button type="button" className="min-h-11" disabled={!careerCopyName(name)} onClick={save}>
            Save copy in slot {chosen.number}
          </Button>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export type RenameRequest = { saveKey: string; raw: string; name: string; number: number };

export function RenameCareerDialog({ request, close, finishFocus }: {
  request: RenameRequest;
  close: (message?: string) => void;
  finishFocus: () => void;
}) {
  const [name, setName] = useState(request.name);
  const [failed, setFailed] = useState(false);
  const label = careerCopyName(name);
  const enabled = !!label && label !== request.name;
  return (
    <AlertDialog open onOpenChange={open => { if (!open) close(); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl"
        onCloseAutoFocus={event => { event.preventDefault(); finishFocus(); }}>
        <AlertDialogHeader>
          <AlertDialogTitle>Rename save in slot {request.number}</AlertDialogTitle>
          <AlertDialogDescription>Only this browser save gets the new name. Your player and career progress stay the same. We’ll keep a backup of the previous save.</AlertDialogDescription>
        </AlertDialogHeader>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          if (!enabled) return;
          const result = renameCareerSave(browserStorage(), request.saveKey, request.raw, label);
          if (result === 'failed') setFailed(true);
          else close(result === 'changed' ? 'This slot changed. Review your save before renaming it.' : `Slot ${request.number} renamed.`);
        }}>
          <label className="block min-w-0 text-sm">Save name
            <input className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 text-base"
              value={name} maxLength={MAX_COPY_NAME} onChange={event => setName(event.target.value)} />
          </label>
          {failed && <p role="alert" className="text-sm text-destructive">Could not confirm the rename. Check your browser storage and try again.</p>}
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel type="button" className="min-h-11">Cancel</AlertDialogCancel>
            <Button type="submit" className="min-h-11" disabled={!enabled}>Save name</Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
