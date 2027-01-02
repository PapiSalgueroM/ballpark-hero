import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

type Report = Tables<'question_reports'>;
type Candidate = Pick<Report, 'id' | 'status' | 'duplicate_of' | 'game_type' | 'description' | 'created_at'>;
type Current = Candidate & Pick<Report, 'reopen_count' | 'fix_ref' | 'resolved_at'>;
type Receipt = Pick<Report, 'status' | 'resolved' | 'resolved_at' | 'duplicate_of' | 'verified_at' | 'verified_by' | 'verified_build'>;

function reportLink(row: Candidate) {
  return <Link to={{ pathname: '/admin/reports', hash: '#report=' + row.id }}
    className="block break-words py-1 text-primary underline underline-offset-2">
    {row.game_type} · {new Date(row.created_at).toLocaleDateString()} · {row.description.slice(0, 120)}
  </Link>;
}

// Only rendered within one private report. Keep both records, their notes and
// each comment thread. The database rejects chains even if this list is stale.
export function ReportDuplicates({ report, reports, busy, onSaved }: {
  report: Current;
  reports: Candidate[];
  busy: boolean;
  onSaved: (patch: Receipt) => void;
}) {
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  const original = reports.find(row => row.id === report.duplicate_of);
  const linked = reports.filter(row => row.duplicate_of === report.id);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = reports.filter(row => row.id !== report.id && row.status !== 'duplicate'
    && !row.duplicate_of && row.id !== report.duplicate_of && (query.trim()
      ? terms.every(term => [row.game_type, row.description, row.id].join(' ').toLowerCase().includes(term))
      : row.game_type === report.game_type));
  const candidates = matches.slice(0, 8);
  const selected = candidates.find(row => row.id === choice);
  const locked = pending || busy;

  async function link() {
    if (!selected || inFlight.current || locked || linked.length) return;
    inFlight.current = true;
    setPending(true);
    setMessage('');
    try {
      const update = supabase.from('question_reports')
        .update({ duplicate_of: selected.id, status: 'duplicate', resolved: true,
          resolved_at: report.resolved_at ?? new Date().toISOString() })
        .eq('id', report.id).eq('status', report.status).eq('reopen_count', report.reopen_count);
      if (report.duplicate_of) update.eq('duplicate_of', report.duplicate_of);
      else update.is('duplicate_of', null);
      if (report.fix_ref !== null) update.eq('fix_ref', report.fix_ref);
      else update.is('fix_ref', null);
      const { data, error } = await update
        .select('status, resolved, resolved_at, duplicate_of, verified_at, verified_by, verified_build').maybeSingle();
      if (error || !data || data.duplicate_of !== selected.id || data.status !== 'duplicate' || !data.resolved) throw new Error();
      onSaved(data);
      setChoice('');
      setQuery('');
      setMessage('Linked. Both submissions and their private notes are preserved.');
    } catch {
      setMessage('Link unconfirmed. Reload both reports to check for changes before retrying.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return <section aria-label="Duplicate reports" className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
    {original && <div>Original report{reportLink(original)}</div>}
    {report.duplicate_of && !original && <p>Original report unavailable. Reload the queue to check its status.</p>}
    {linked.length ? <div>
      <h3 className="font-medium">Linked duplicates ({linked.length})</h3>
      <ul>{linked.map(row => <li key={row.id}>{reportLink(row)}</li>)}</ul>
      <p className="text-xs text-muted-foreground">Move these links first to mark this report as a duplicate.</p>
    </div> : <details>
      <summary className="cursor-pointer py-2 font-medium">{original ? 'Change original report' : 'Link to an original report'}</summary>
      <p className="mb-2 text-xs text-muted-foreground">Start with the same game or search all games. Both submissions stay on file.</p>
      <label className="block text-xs">Find original by game, description or ID
        <input type="search" disabled={locked} value={query}
          onChange={e => { setQuery(e.target.value); setChoice(''); setMessage(''); }}
          className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" />
      </label>
      {matches.length > candidates.length && <p className="mt-1 text-xs">Showing {candidates.length} of {matches.length}. Narrow your search for more results.</p>}
      {!matches.length && <p className="my-2 text-xs">No matching originals. Try another game or a report ID.</p>}
      <fieldset disabled={locked} className="my-2 min-w-0 divide-y divide-border">
        <legend className="sr-only">Choose an original report</legend>
        {candidates.map(row => <label className="flex min-h-11 gap-2 py-2" key={row.id}>
          <input type="radio" name="original-report" checked={row.id === choice}
            onChange={() => { setChoice(row.id); setMessage(''); }} />
          <span className="min-w-0 break-words"><span className="block text-xs text-muted-foreground">
            {row.game_type} · {new Date(row.created_at).toLocaleDateString()} · {row.id.slice(0, 8)}
          </span>{row.id === choice || row.description.length <= 100 ? row.description : row.description.slice(0, 100) + '…'}</span>
        </label>)}
      </fieldset>
      {selected && <p className="mb-2 text-xs">This closes the current report as a duplicate and clears its verification. The original stays unchanged.</p>}
      <button type="button" disabled={!selected || locked} onClick={() => void link()}
        className="min-h-11 rounded-lg bg-primary px-3 text-primary-foreground disabled:opacity-50">
        {pending ? 'Linking…' : 'Confirm duplicate'}
      </button>
    </details>}
    {message && <p role="status">{message}</p>}
  </section>;
}
