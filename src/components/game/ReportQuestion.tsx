import { ReportDetail, ReportAttachments, ReportSteps } from '@/components/game/ReportDetail';
import { emptyReportSteps, reportDescription, reportGroup } from '@/lib/reportReasons';
import { useRef, useState } from 'react';
import { Flag, Loader2, CheckCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { loadSupabase } from '@/integrations/supabase/loadClient';
import { cn } from '@/lib/utils';
import { buildReportContext } from '@/lib/reportContext';
import { REPORT_KINDS_QUESTION } from '@/components/game/reportKinds';
import { useReportDraftLifecycle } from '@/hooks/useReportDraftLifecycle';

interface ReportQuestionProps {
  gameType: string;
  gameContext?: Record<string, unknown>;
  /** Release BA: a page that asks no questions passes REPORT_KINDS_SITEWIDE, so it
   *  offers no Duplicate question chip. Defaults to the per question list. */
  kinds?: readonly string[];
}

/* Round 446: one shared list, see reportKinds.ts for why. */
const REPORT_REASONS = REPORT_KINDS_QUESTION;

const ReportQuestion = ({ gameType, gameContext = {}, kinds = REPORT_REASONS }: ReportQuestionProps) => {
  // Release BA: the form opens from a plain button, not a DialogTrigger, so
  // Radix has no trigger to give focus back to on close. Hand it back here.
  const trigger = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState('');
  const [includeDetails, setIncludeDetails] = useState(true);
  const [details, setDetails] = useState('');
  const [steps, setSteps] = useState(emptyReportSteps);
  const { open, status, changeOpen, markDraftChanged, beginSubmission, completeSubmission, failSubmission } = useReportDraftLifecycle();

  const handleSubmit = async () => {
    const text = details.trim();
    if (!text || status === 'loading') return;
    const submission = beginSubmission();
    if (!submission) return;
    try {
      const supabase = await loadSupabase();
      const description = reportDescription(reason, text, steps);
      const context = buildReportContext(gameContext, 'game-report-button', includeDetails);
      // Preferred path: the report-relay edge function stores the report AND
      // emails it to the owner's inbox. If the function is unreachable, fall
      // back to the direct table insert so no report is ever lost.
      let delivered = false;
      try {
        const { data, error: fnError } = await supabase.functions.invoke('report-relay', {
          body: { game_type: gameType, game_context: context, description },
        });
        delivered = !fnError && (data as { ok?: boolean } | null)?.ok !== false;
      } catch {
        delivered = false;
      }
      if (!delivered) {
        const { error } = await supabase.from('question_reports' as any).insert({
          game_type: gameType,
          game_context: context,
          description,
        } as any);
        if (error) throw error;
      }
      completeSubmission(submission, () => {
        setReason('');
        setDetails('');
        setSteps(emptyReportSteps);
      });
    } catch {
      failSubmission(submission);
    }
  };

  return (
    <>
      <button
        ref={trigger}
        onClick={() => changeOpen(true)}
        /* Round 209: py-2, not py-1.5. The sweep measured 28px, two short of
           the 30 a thumb needs, on 63 pages. */
        className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
        title="Report a problem"
      >
        <Flag className="w-3 h-3" />
        Report a problem
      </button>

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent
          className="max-h-[90dvh] max-w-sm overflow-y-auto"
          onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-destructive" />
              Report a problem
            </DialogTitle>
            <DialogDescription>
              Choose what to include. Leave out passwords and personal information.
            </DialogDescription>
          </DialogHeader>

          {status === 'success' ? (
            <div className="flex flex-col items-center gap-2 py-6 text-correct">
              <CheckCircle className="w-10 h-10" />
              <p className="font-semibold">Thanks for reporting!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Reason chips */}
              <div className="flex flex-wrap gap-2">
                {kinds.map((r) => (
                  <button
                    key={r}
                    aria-pressed={reportGroup(reason) === r}
                    onClick={() => {
                      if (reason !== r) markDraftChanged();
                      setReason(r);
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium transition-all border',
                      reportGroup(reason) === r
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-secondary text-secondary-foreground border-border hover:border-primary/50'
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>

              {/* Details */}
              <ReportDetail value={reason} onChange={next => { markDraftChanged(); setReason(next); }} />
              <textarea
                aria-describedby="report-prompt"
                value={details}
                onChange={(e) => {
                  if (details !== e.target.value) markDraftChanged();
                  setDetails(e.target.value);
                }}
                placeholder="Describe it here…"
                aria-label="Describe the problem"
                required
                rows={3}
                maxLength={500}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />

              <ReportSteps reason={reason} value={steps} onChange={value => { markDraftChanged(); setSteps(value); }} />
              <ReportAttachments checked={includeDetails} pending={status === 'loading'} onChange={value => { markDraftChanged(); setIncludeDetails(value); }} />
              {status === 'error' && (
                <p role="alert" className="text-xs text-destructive">Something went wrong. Try again.</p>
              )}

              <button
                onClick={handleSubmit}
                disabled={!details.trim() || status === 'loading'}
                className={cn(
                  'w-full py-2.5 rounded-xl font-semibold text-sm transition-all inline-flex items-center justify-center gap-2',
                  details.trim()
                    ? 'bg-primary text-primary-foreground hover:opacity-90'
                    : 'bg-secondary text-muted-foreground cursor-not-allowed opacity-50'
                )}
              >
                {status === 'loading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Submit Report'
                )}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ReportQuestion;
