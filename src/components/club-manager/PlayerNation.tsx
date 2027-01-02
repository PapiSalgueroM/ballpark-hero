import { useMemo } from 'react';
import { managerHomelands } from '@/lib/clubManager';

export function PlayerNation({ value, onChange, generated = true }: {
  value?: string;
  onChange: (country: string) => void;
  generated?: boolean;
}) {
  const countries = useMemo(managerHomelands, []);
  return <label className="grid min-w-0 gap-1 text-sm">Player nationality
    <select className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm"
      value={value ?? ''} onChange={e => onChange(e.target.value)} required={!generated}>
      {generated ? <option value="">Generate automatically</option> : <option disabled value="">Choose nationality</option>}
      {countries.map(country => <option key={country}>{country}</option>)}
    </select>
  </label>;
}
