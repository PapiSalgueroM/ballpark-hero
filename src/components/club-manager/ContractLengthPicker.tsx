import { ChevronDown } from 'lucide-react';
import { moneyIn, worldYear, type CareerState } from '@/lib/clubManager';

/** Same 52-week projection as the transfer window planner, before any later wage changes. */
export function CommitmentEstimate({ career, age, years, wage, bonus }: {
  career: CareerState; age: number; years: number; wage: number; bonus: number;
}) {
  if (years <= 6) return null;
  return (
    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground" data-cm-commitment>
      <strong className="text-foreground">Through summer {worldYear(career) + years} · Age {age + years} at expiry.</strong>{' '}
      {moneyIn(career)(bonus + wage * years * 52 / 1000)} for the bonus and 52 weeks of pay per year at this wage.
      {age + years >= 32 && ' Retirement can end the deal early.'}
    </p>
  );
}

export function ContractLengthPicker({ name, years, lengths, onChange }: {
  name: string;
  years: number;
  lengths: readonly number[];
  onChange: (years: number) => void;
}) {
  return (
    <label className="flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
      Contract length
      <span className="relative inline-flex max-w-full items-center">
        <select aria-label={`Contract length for ${name}`} value={years}
          onChange={event => onChange(Number(event.target.value))}
          className="min-h-11 max-w-full appearance-none rounded-md border border-border bg-card pl-2 pr-7 text-xs font-bold text-foreground">
          {lengths.map(length => <option key={length} value={length}>{length} years</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4 text-foreground" />
      </span>
    </label>
  );
}
