export interface DraftProspectPositionFilterProps {
  positions: readonly string[];
  value: string;
  onChange: (position: string) => void;
  matches: number;
  labels?: Readonly<Record<string, string>>;
}

export function DraftProspectPositionFilter({ positions, value, onChange, matches, labels }: DraftProspectPositionFilterProps) {
  const options = [...new Set(value ? [...positions, value] : positions)].sort();
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold">
        Filter prospects by position
        <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
          value={value} onChange={event => onChange(event.target.value)}>
          <option value="">All positions</option>
          {options.map(position => <option key={position} value={position}>{labels?.[position] ?? position}</option>)}
        </select>
      </label>
      {value && <p role="status" className="text-xs text-muted-foreground">
        {matches === 0 ? 'No available prospects at this position.' : `${matches} ${matches === 1 ? 'prospect' : 'prospects'} available.`}
      </p>}
    </div>
  );
}
