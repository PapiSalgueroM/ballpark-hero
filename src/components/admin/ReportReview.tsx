import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { fetchAllRows } from '@/lib/fetchAllRows';

type Comment = Tables<'question_report_comments'>;
type Review = Pick<Tables<'question_reports'>, 'id' | 'assigned_to' | 'verified_at' | 'verified_by' | 'status' | 'fix_ref'> & { reopen_count?: number; verified_build?: string | null; duplicate_of?: string | null };
type Props = {
  report: Review;
  onSaved: (update: Pick<Review, 'assigned_to' | 'verified_at' | 'verified_by' | 'verified_build'>) => void;
  busy: boolean;
};
const classes = 'min-h-11 rounded-lg border border-border bg-background px-3 text-sm disabled:opacity-50';

// Mounted for a single linked report, only after the admin check and schema detection.
export function ReportReview({ report, onSaved, busy }: Props) {
  const [assignee, setAssignee] = useState(report.assigned_to ?? '');
  const [body, setBody] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [retry, setRetry] = useState(0);
  const [reading, setReading] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const draft = useRef<{ id: string; body: string } | null>(null);
  const canVerify = report.status === 'fixed' && Boolean(report.fix_ref?.trim());
  const disabled = busy || pending;
  const [build, setBuild] = useState('');
  const tracksBuild = 'verified_build' in report;
  const needsBuild = tracksBuild && !report.verified_at;
  const buildReady = !needsBuild || /[a-z0-9]/i.test(build.trim());

  useEffect(() => {
    let active = true;
    setReading('loading');
    void fetchAllRows<Comment>((from, to) => supabase.from('question_report_comments')
      .select('*').eq('report_id', report.id).order('created_at').order('id').range(from, to))
      .then(({ data, error }) => {
        if (!active) return;
        setComments(data);
        setReading(error ? 'failed' : 'ready');
      }).catch(() => { if (active) setReading('failed'); });
    return () => { active = false; };
  }, [report.id, report.reopen_count, report.duplicate_of, report.verified_at, retry]);

  useEffect(() => {
    setBuild('');
    setMessage('');
  }, [report.status, report.fix_ref, report.reopen_count]);

  const save = async (action: 'assign' | 'verify' | 'comment') => {
    if (inFlight.current || disabled || (action === 'verify' && !buildReady)) return;
    inFlight.current = true;
    setPending(true);
    setMessage('Saving…');
    try {
      if (action === 'comment') {
        const text = body.trim();
        // A lost response and a retry must still produce one comment.
        if (!draft.current || draft.current.body !== text) draft.current = { id: crypto.randomUUID(), body: text };
        const record = { ...draft.current, report_id: report.id };
        const { error } = await supabase.from('question_report_comments').insert(record);
        if (error && error.code !== '23505') throw error;
        if (error) {
          const { data } = await supabase.from('question_report_comments').select('body')
            .eq('id', record.id).eq('report_id', report.id).maybeSingle();
          if (data?.body !== text) throw error;
        }
        draft.current = null;
        setBody('');
        setRetry(n => n + 1);
      } else {
        const assignment = action === 'assign';
        const patch = assignment ? { assigned_to: assignee.trim() || null }
          : { verified_at: report.verified_at ? null : new Date().toISOString(),
            ...(tracksBuild ? { verified_build: report.verified_at ? null : build.trim() } : {}) };
        const write = supabase.from('question_reports').update(patch).eq('id', report.id);
        if (assignment) {
          if (report.assigned_to) write.eq('assigned_to', report.assigned_to);
          else write.is('assigned_to', null);
        } else {
          if (!canVerify) throw new Error();
          write.eq('status', 'fixed').eq('fix_ref', report.fix_ref!);
          if (report.reopen_count !== undefined) write.eq('reopen_count', report.reopen_count);
          if (report.verified_at) write.eq('verified_at', report.verified_at);
          else write.is('verified_at', null);
        }
        // A wildcard keeps older deployments working before the build column lands.
        const { data, error } = await write.select('*').maybeSingle();
        if (error || !data) throw new Error();
        if (assignment) setAssignee(data.assigned_to ?? '');
        else {
          if (Boolean(data.verified_at) === Boolean(report.verified_at)) throw new Error();
          if (needsBuild && data.verified_build !== build.trim()) throw new Error();
          setBuild('');
        }
        onSaved({ assigned_to: data.assigned_to, verified_at: data.verified_at, verified_by: data.verified_by,
          ...(tracksBuild ? { verified_build: data.verified_build } : {}) });
      }
      setMessage('Saved');
    } catch {
      setMessage('Not saved. Check your connection or reload to see if another admin changed this report.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <section aria-label="Private review" className="mt-5 space-y-4 border-t border-border pt-4">
      <h2 className="font-semibold">Private review</h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex-1 text-xs">Assigned to
          <input className={classes + ' mt-1 block w-full'} placeholder="Team or reviewer" maxLength={60} value={assignee}
            disabled={pending} onChange={e => { setAssignee(e.target.value); setMessage(''); }} />
        </label>
        <button className={classes} type="button" onClick={() => void save('assign')}
          disabled={disabled || assignee.trim() === (report.assigned_to ?? '')}>
          {assignee.trim() ? 'Save assignment' : 'Unassign'}
        </button>
      </div>
      {canVerify ? (
        <div className="space-y-2 text-sm">
          <p>{report.verified_at ? 'Verified on ' + new Date(report.verified_at).toLocaleString()
            : 'Check the fix on the released game before verifying it.'}</p>
          {report.verified_at && tracksBuild && <p className="break-words">
            {report.verified_build ? 'Tested build · ' + report.verified_build : 'Build unavailable for this earlier review.'}
          </p>}
          {needsBuild && <label className="block text-xs">Tested release or commit
            <input className={classes + ' mt-1 block w-full'} placeholder="Release tag or commit SHA" maxLength={96}
              value={build} disabled={disabled} onChange={e => { setBuild(e.target.value); setMessage(''); }} />
          </label>}
          <button className={classes} type="button" disabled={disabled || !buildReady} onClick={() => void save('verify')}>
            {report.verified_at ? 'Remove verification' : 'Mark fix verified'}
          </button>
        </div>
      ) : <p className="text-sm text-muted-foreground">To verify a fix, set the report to Fixed and save its reference first.</p>}
      <h3 className="text-sm font-medium">Admin comments</h3>
      {reading === 'loading' && <p role="status" className="text-xs">Loading comments…</p>}
      {reading === 'failed' && <button className={classes} type="button" onClick={() => setRetry(n => n + 1)}>Retry loading comments</button>}
      <ol className="space-y-2">
        {comments.map(c => <li key={c.id} className="rounded-lg bg-secondary p-3">
          <p className="text-xs text-muted-foreground">Reviewer {c.author_id.slice(0, 8)} · {new Date(c.created_at).toLocaleString()}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p>
        </li>)}
      </ol>
      <label className="block text-xs">Private comment
        <textarea rows={3} className={classes + ' mt-1 block w-full py-2'} value={body} maxLength={2000}
          disabled={pending} onChange={e => { draft.current = null; setBody(e.target.value); setMessage(''); }} />
      </label>
      <button className={classes} type="button" onClick={() => void save('comment')}
        disabled={disabled || !body.trim() || reading !== 'ready'}>Add comment</button>
      <p role="status" className="text-sm">{message}</p>
    </section>
  );
}
