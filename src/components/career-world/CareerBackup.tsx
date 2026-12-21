import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { World } from '@/lib/careerWorld/engine';
import type { Job, SportFormat } from '@/lib/careerWorld/format';
import { backupFile, readBackup } from '@/lib/careerWorld/portable';
import { label, panel, subtle } from './shared';

export function CareerBackup({ f, job, world, restore }: {
  f: SportFormat; job: Job; world: World | null; restore: (w: World) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<World | null>(null);
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  function download() {
    if (!world) return;
    try {
      const url = URL.createObjectURL(backupFile(world));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'douknowball-' + f.id + '-' + job + '-season-' + world.season + '.json';
      document.body.appendChild(link);
      try { link.click(); } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setMessage('Download started. Keep this file to resume in another browser.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Download failed. Your save is unchanged.');
    }
  }
  async function inspect(file: File) {
    setPreview(null);
    setReading(true);
    setMessage('Checking backup…');
    try {
      setPreview(await readBackup(file, f, job));
      setMessage('');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'This file could not be opened.');
    } finally { setReading(false); }
  }
  return <section aria-label="Career backup" className={panel + ' space-y-3'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56">
        <h2 className={label}>Career backup</h2>
        <p className={subtle}>{world
          ? 'Saved in this browser. Download a copy before changing devices or clearing browser data.'
          : 'Bring a saved career from another device. Only an empty slot can receive a backup.'}</p>
      </div>
      {world ? <Button variant="outline" className="min-h-11" onClick={download}><Download /> Download backup</Button>
        : <>
          <input ref={input} hidden aria-label="Choose Career Hub backup" type="file" accept="application/json,.json"
            onChange={e => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void inspect(file);
            }} />
          <Button variant="outline" className="min-h-11" disabled={reading} onClick={() => input.current?.click()}>
            <Upload /> Choose backup
          </Button>
        </>}
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {preview && !world && <div role="group" aria-label="Review backup" className="space-y-2 rounded-xl bg-secondary/60 p-3">
      <p className="font-semibold">{preview.name} · {preview.field[0].team}</p>
      <p className={subtle}>{f[job]} · Season {preview.season} · {preview.events.length}/{f.calendar.length} events</p>
      <p className="text-sm">{preview.retired ? 'Retired' : f.calendar[preview.events.length] ?? 'Season review'}
        {preview.live?.halftime ? ' · Halftime ' + preview.live.halftime.us + '–' + preview.live.halftime.them : preview.live?.race ? ' · Race in progress' : preview.live && ' · In progress after ' + preview.live.stages.at(-1)?.title}</p>
      <div className="flex flex-wrap gap-2">
        <p className={subtle}>Restored careers keep their progress and play without leaderboard credit.</p>
        <Button className="min-h-11" onClick={() => restore(preview)}>Restore career</Button>
        <Button className="min-h-11" variant="outline" onClick={() => setPreview(null)}>Cancel</Button>
      </div>
    </div>}
  </section>;
}
