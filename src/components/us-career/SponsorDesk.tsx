import { BriefcaseBusiness, Check, LockKeyhole } from 'lucide-react';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { payout, sponsorDesk, type SponsorAction } from '@/lib/usCareerSponsors';
import type { UsCareerCore, UsCareerSport } from '@/lib/usCareerSport';

export default function SponsorDesk({ career, sport, disabled, onAction }: {
  career: UsCareerCore; sport: UsCareerSport['slug']; disabled: boolean; onAction: (action: SponsorAction) => boolean;
}) {
  const desk = sponsorDesk(career, sport);
  if (!desk) return null;
  const { active, history, names, offers } = desk;
  return <AccordionItem value="sponsors" className="border-0 border-t">
    <AccordionTrigger className="min-h-12 gap-2 text-left text-sm font-black">
      <span className="flex flex-1 items-center gap-2"><BriefcaseBusiness aria-hidden className="size-4 text-primary" />Endorsements</span>
      <span className="text-xs text-muted-foreground">{active ? payout(active.pay) : 'Offers'}</span>
    </AccordionTrigger>
    <AccordionContent className="space-y-3 text-xs">
      <p className="leading-relaxed text-muted-foreground">Choose one campaign before playing. Hit the regular-season target to earn cash and fans. Each successful campaign adds $0.1M to that brand’s next offer, up to $0.3M.</p>
      {offers.map(({ name, terms: t, locked, level, previous }) => {
        const chosen = active?.sponsor === t.sponsor;
        return <button key={t.sponsor} type="button" disabled={disabled || locked} aria-pressed={chosen}
          onClick={() => onAction({ type: 'sponsor', year: career.year, sponsor: chosen ? null : t.sponsor })}
          className={cn('block w-full space-y-2 rounded-xl border p-3 text-left hover:border-primary disabled:cursor-default',
            chosen ? 'border-primary bg-primary/10' : 'bg-background', locked && 'border-dashed')}>
          <span className="flex flex-wrap items-center justify-between gap-1 text-sm font-bold">
            <span className="flex items-center gap-1">{locked ? <LockKeyhole size={14} /> : chosen ? <Check size={14} /> : null}{name}</span>
            <span className="text-primary">{payout(t.pay)}</span>
          </span>
          <span className="block font-semibold">{t.target} {t.label} · +{t.fans} fans</span>
          {previous !== undefined && <span className="block text-muted-foreground">Last season played · {previous} {t.label}</span>}
          <span className="block">{t.morale ? 'Miss the target · −' + t.morale + ' morale' : 'No morale penalty'}</span>
          <span className="block text-muted-foreground">{locked ? 'Unlock with 75 fan points or two successful campaigns.' :
            'Loyalty ' + level + '/3 · ' + (chosen ? 'Selected · Tap to cancel' : 'Select campaign')}</span>
        </button>;
      })}
      <p role="status">{active ? names[active.sponsor] + ' selected for ' + active.year + '.' : 'No campaign selected.'} A season with no appearances pays nothing and carries no penalty.</p>
      {history.length > 0 && <details className="rounded-lg border px-3">
        <summary className="cursor-pointer py-3 font-bold">Campaign history · {payout(history.reduce((n, r) => n + (r.met ? r.pay : 0), 0))} earned</summary>
        {history.slice().reverse().map(r => <div key={r.year} className="space-y-1 border-t py-2">
          <p className="font-bold">{r.year} · {names[r.sponsor]}</p>
          <p>{r.actual} / {r.target} {r.label} · {r.met ? payout(r.pay) : 'Missed'}{r.grant ? ' · ' + payout(r.grant) + ' to academy' : ''}</p>
        </div>)}
      </details>}
    </AccordionContent>
  </AccordionItem>;
}
