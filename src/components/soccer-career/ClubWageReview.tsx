import { Button } from '@/components/ui/button';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { clubWageReview, requestClubRaise, wageReviewReply } from '@/lib/soccerClubWageReview';
import { localizeMoneyGrouped } from '@/lib/soccerCurrency';

const wage = (amount: number) => localizeMoneyGrouped(`€${amount}/wk`);

export function ClubWageReview({ career, onCareer }: {
  career: CareerState;
  onCareer: (update: (prior: CareerState) => CareerState) => void;
}) {
  const terms = clubWageReview(career);
  if (!terms) return null;
  if (terms.kind === 'reply') {
    const { previous, asked, response } = terms.review;
    return (
      <div role="status" className="rounded-xl border border-border bg-card p-4 text-sm">
        <p className="font-bold">{response === 'accepted' ? 'Raise agreed' : 'Request declined'}</p>
        <p className="mt-1">{response === 'accepted'
          ? `Your pay went from ${wage(previous)} to ${wage(asked)}.`
          : `You asked for ${wage(asked)}. You stay on ${wage(previous)}.`}</p>
        <p className="mt-1 text-xs text-muted-foreground">{wageReviewReply[response]}</p>
      </div>
    );
  }
  return (
    <details className="rounded-xl border border-border bg-card px-4 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-bold">Ask {career.currentClub} for a raise</summary>
      <div className="space-y-3 pb-4">
        <p>Last season you averaged {terms.rating.toFixed(1)} across {terms.apps} appearances. Your current pay is {wage(career.weeklyWage)}.</p>
        <p className="text-xs text-muted-foreground">You get one request per season. The club weighs your appearances, form and salary range. Your contract length stays the same.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['standard', 'ambitious'] as const).map(option => (
            <Button key={option} variant={option === 'standard' ? 'default' : 'outline'}
              className="h-auto min-h-11 whitespace-normal" type="button"
              onClick={() => onCareer(prior => prior === career ? requestClubRaise(prior, option) : prior)}>
              Ask for {wage(terms[option])}
            </Button>
          ))}
        </div>
      </div>
    </details>
  );
}
