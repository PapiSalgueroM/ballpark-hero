import { useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { REPORT_STATUSES, type ReportStatus } from '@/lib/reportTriage';

type Report = Tables<'question_reports'>;
type Result = Pick<Report, 'status' | 'resolved' | 'resolved_at' | 'verified_at' | 'verified_by' | 'reopened_at' | 'reopen_count'>;

export function ReopenReport({ report, busy, onSaved }: {
  report: Pick<Report, 'id' | 'status' | 'reopen_count' | 'fix_ref'>;
  busy: boolean;
  onSaved: (result: Result) => void;
}) {
  const [target, setTarget] = useState<ReportStatus>('investigating');
  const [evidence, setEvidence] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const sending = useRef(false);
  const disabled = busy || saving;

  async function reopen() {
    if (disabled || sending.current || !evidence.trim()) return;
    sending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const { data, error } = await supabase.rpc('reopen_report', {
        report_key: report.id, previous_status: report.status, previous_count: report.reopen_count,
        previous_fix: report.fix_ref, next_status: target, evidence: evidence.trim(),
      }).single();
      if (error || !data?.reopened_at || data.reopen_count !== report.reopen_count + 1) throw new Error();
      onSaved({ reopened_at: data.reopened_at, reopen_count: data.reopen_count,
        status: target, resolved: false, resolved_at: null, verified_at: null, verified_by: null });
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  return <details className="mt-3 rounded-lg border border-border bg-background p-3 text-sm">
    <summary className="cursor-pointer font-medium">Reopen with evidence</summary>
    <p className="my-2 text-xs text-muted-foreground">
      Reopening clears verification and adds your evidence to the private review. The original fix reference stays on file.
    </p>
    <label className="block text-xs">Reopen as
      <select disabled={disabled} value={target} onChange={e => setTarget(e.target.value as ReportStatus)}
        className="my-1 block min-h-11 w-full rounded-lg border border-border bg-card px-2 text-sm">
        {REPORT_STATUSES.filter(s => !s.closed).map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
    </label>
    <label className="block text-xs">What happened when you retested?
      <textarea rows={3} maxLength={1500} disabled={disabled} value={evidence}
        onChange={e => setEvidence(e.target.value)}
        className="my-1 block w-full rounded-lg border border-border bg-card p-2 text-sm" />
    </label>
    <button type="button" disabled={disabled || !evidence.trim()} onClick={() => void reopen()}
      className="min-h-11 rounded-lg bg-primary px-3 text-primary-foreground disabled:opacity-50">
      {saving ? 'Reopening…' : 'Reopen report'}
    </button>
    {failed && <p role="alert" className="mt-2 text-xs">Could not confirm reopening. Copy your evidence and reload to check this report.</p>}
  </details>;
}
