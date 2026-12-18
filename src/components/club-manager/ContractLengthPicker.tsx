export function ContractLengthPicker({ name, years, lengths, onChange }: {
  name: string;
  years: number;
  lengths: readonly number[];
  onChange: (years: number) => void;
}) {
  return (
    <label className="flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
      Contract length
      <select aria-label={`Contract length for ${name}`} value={years}
        onChange={event => onChange(Number(event.target.value))}
        className="min-h-11 rounded-md border border-border bg-card px-2 text-xs font-bold text-foreground">
        {lengths.map(length => <option key={length} value={length}>{length} years</option>)}
      </select>
    </label>
  );
}
