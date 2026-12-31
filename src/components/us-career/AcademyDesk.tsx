import { GraduationCap } from 'lucide-react';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { clinicBenefits, type AcademyAction } from '@/lib/usCareerAcademy';
import type { usCareerDevelopmentView } from '@/lib/usCareerDevelopment';
import { payout, sponsorDesk } from '@/lib/usCareerSponsors';
import type { UsCareerCore, UsCareerSport } from '@/lib/usCareerSport';
import { cn } from '@/lib/utils';

type View = NonNullable<ReturnType<typeof usCareerDevelopmentView>>;

export default function AcademyDesk({ career, sport, view, disabled, onAction }: {
  career: UsCareerCore; sport: UsCareerSport['slug']; view: View; disabled: boolean; onAction: (a: AcademyAction) => boolean;
}) {
  const { academy: a, branches } = view;
  const { plan } = a;
  const active = sponsorDesk(career, sport)?.active;
  const year = career.year;
  const options = ['coach', 'grant'] as const;
  return <AccordionItem value="academy" className="border-0 border-t">
    <AccordionTrigger className="min-h-12 gap-2 text-left text-sm font-black">
      <span className="flex flex-1 items-center gap-2"><GraduationCap aria-hidden className="size-4 text-primary" />Hometown academy</span>
      <span className="text-xs text-muted-foreground">{plan ? 'Planned' : a.count + ' clinics'}</span>
    </AccordionTrigger>
    <AccordionContent className="space-y-3 text-xs">
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
        <h3 className="text-base font-bold">{a.title}</h3>
        <p className="my-1">{a.places} places funded · {a.count} completed clinics</p>
        <div className="flex gap-1">{[1,2,3,4,5,6].map(n => <span key={n} className={cn('h-1.5 grow rounded-full', a.count >= n ? 'bg-primary' : 'bg-muted-foreground/20')} />)}</div>
        <p className="mt-2 text-muted-foreground">{a.next ? a.next + ' opens after ' + (a.level ? 6 : 3) + ' clinics.' : 'Full campus unlocked.'}</p>
      </div>
      <p>Choose one clinic for {year}. Every two clinics on the same skill add 1% to that skill’s effect from next season, up to 3% before stat caps. A year with no appearances uses no resources.</p>
      {branches.map(branch => <section key={branch.id} className="space-y-2">
        <h4 className="font-bold">{branch.title} · {a.sessions(branch.id)} clinics · +{a.bonus(branch.id)}%</h4>
        <div className="grid grid-cols-2 gap-2">
          {options.map(funding => {
            const chosen = plan?.funding === funding && plan.branch === branch.id;
            const coach = funding === 'coach';
            const reason = coach ? view.life === 'recovery' ? 'Time at home selected' : null : !active ? 'Select an endorsement first' : null;
            const camp = clinicBenefits(a.level, funding);
            return <button key={funding} type="button" aria-pressed={chosen} disabled={disabled || (!!reason && !chosen)}
              className={cn('space-y-1 rounded-lg border p-2 text-left disabled:opacity-60', chosen ? 'border-primary bg-primary/10' : 'bg-background')}
              onClick={() => onAction({ type: 'academy', year, plan: chosen ? null : { year, branch: branch.id, funding } })}>
              <b className="block">{coach ? 'Coach in person' : 'Fund a grant'}</b>
              <span className="block">{coach ? '1 new development point' : '$0.1M from a successful deal'}</span>
              <span className="block text-muted-foreground">{camp.seats} places · Up to +{camp.fans} fans and +{camp.morale} morale</span>
              <span className="block font-semibold text-primary">{chosen ? 'Selected · Cancel' : reason ?? 'Choose'}</span>
            </button>;
          })}
        </div>
      </section>)}
      <p role="status" className="rounded-lg bg-secondary/60 p-3">{!plan ? 'No clinic planned. Your development points and sponsorship income stay with you.' :
        plan.funding === 'coach' ? view.life === 'recovery' ? 'On hold while you protect time at home.' : 'Teaching uses one point earned this season before the bank limit. Saved points stay available.' :
          active ? 'Hit ' + active.target + ' ' + active.label + ' to fund the clinic and keep ' + payout(active.pay - 0.1) + '. A miss postpones the clinic.' : 'On hold until you select an endorsement.'}</p>
      {!!a.count && <details>
        <summary className="cursor-pointer py-3 font-bold">Academy history</summary>
        {a.seasons.slice().reverse().map(s => <div key={s.year} className="border-t py-2">
          <p className="font-bold">{s.year} · {s.team} · {branches.find(b => b.id === s.branch)?.title}</p>
          <p>{s.funding === 'grant' ? '$0.1M grant' : 'Coached in person'} · {s.seats} places · +{s.fans} fans · +{s.morale} morale</p>
        </div>)}
      </details>}
    </AccordionContent>
  </AccordionItem>;
}
