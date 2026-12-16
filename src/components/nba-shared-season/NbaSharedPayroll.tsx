import { nbaTaxView } from '@/lib/nbaFrontOffice';
import { nbaSharedPayroll, type NbaSharedPayrollReceipt } from '@/lib/nbaSharedPayroll';
import type { NbaSharedSeason, NbaSharedSeasonArchive } from '@/lib/nbaSharedSeason';

function money(amount: number) {
  return (amount < 0 ? '-$' : '$') + Math.abs(amount).toFixed(1) + 'M';
}

function PayrollAmounts({ payroll }: { payroll: NbaSharedPayrollReceipt }) {
  return <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-3">
    {([
      ['Roster salaries', payroll.payroll - payroll.deadMoney],
      ['Dead money', payroll.deadMoney],
      ['Total payroll', payroll.payroll],
      ['Salary cap', payroll.cap],
      ['Prior tax held', payroll.taxHeld],
      ['Cap room after tax', payroll.capRoom],
    ] as const).map(([label, amount]) => (
      <div key={label} className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-semibold tabular-nums">{money(amount)}</dd>
      </div>
    ))}
  </dl>;
}

export function NbaSharedOpeningPayroll({ closed }: { closed: NbaSharedSeasonArchive }) {
  const advance = closed.seasonAdvance?.payload;
  const opening = advance?.openingPayroll;
  if (!opening) return null;
  const club = closed.league.teams[closed.team];
  const tax = club.taxHistory?.find(entry => entry.season === closed.league.season);
  return <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Accepted opening payroll">
    <h3 className="text-sm font-semibold">{advance.nextSeason} opening payroll</h3>
    {tax && <p className="text-xs text-muted-foreground">
      {closed.league.season} closing payroll {money(tax.payroll)} · Assessed luxury tax {money(tax.bill)}
    </p>}
    <PayrollAmounts payroll={opening} />
  </section>;
}

export function NbaSharedPayroll({ world }: { world: NbaSharedSeason }) {
  const payroll = nbaSharedPayroll(world.league, world.team);
  const tax = nbaTaxView(world.league.teams[world.team], world.league);
  const closed = world.seasonArchive?.at(-1);
  return <div className="space-y-3">
    {payroll && <section className="space-y-2" aria-label="Current payroll">
      <h3 className="text-sm font-semibold">{world.league.season} current payroll</h3>
      <PayrollAmounts payroll={payroll} />
      {world.phase !== 'complete' && !tax.pending && <p className="text-sm">
        Projected luxury tax <strong>{money(tax.bill)}</strong>
      </p>}
    </section>}
    {closed && <NbaSharedOpeningPayroll closed={closed} />}
  </div>;
}
