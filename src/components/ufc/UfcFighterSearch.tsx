import { useState, useMemo, useRef, useEffect, useCallback, useId } from 'react';
import type { UfcFighter, WeightClass } from '@/types/ufc';
import { Search } from 'lucide-react';
import { smartMatch, smartScore, highlightMatches } from '@/lib/smartSearch';
import { FlagImg } from '@/components/FlagImg';

interface UfcFighterSearchProps {
  fighters: UfcFighter[];
  guessedNames: string[];
  onSelect: (fighter: UfcFighter) => void;
  division?: WeightClass;
}

export function UfcFighterSearch({ fighters, guessedNames, onSelect, division }: UfcFighterSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const name = query.trim();
  const browsing = !!division && !name;
  const showResults = isOpen && (browsing || name.length >= 2);

  const filtered = useMemo(() => {
    if (!browsing && name.length < 2) return [];
    const available = fighters.filter(fighter => !guessedNames.includes(fighter.name));
    if (browsing) return available.sort((a, b) => a.name.localeCompare(b.name));
    return available
      .filter(f => smartMatch(f.name, name))
      .sort((a, b) => smartScore(a.name, name) - smartScore(b.name, name))
      .slice(0, 10);
  }, [browsing, name, fighters, guessedNames]);

  useEffect(() => setHighlightIndex(0), [filtered]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = useCallback((fighter: UfcFighter) => {
    onSelect(fighter);
    inputRef.current?.focus();
    setQuery('');
    setIsOpen(false);
  }, [onSelect]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;
    if (e.key === 'Escape') setIsOpen(false);
    else if (e.key === 'ArrowDown' && filtered.length) { e.preventDefault(); setHighlightIndex(i => Math.min(i + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlightIndex(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && filtered[highlightIndex]) { e.preventDefault(); handleSelect(filtered[highlightIndex]); }
  };

  const renderName = (name: string) => {
    const segments = highlightMatches(name, query);
    return segments.map((seg, i) =>
      seg.highlight ? <mark key={i} className="bg-primary/30 text-foreground rounded-sm px-0.5">{seg.text}</mark> : <span key={i}>{seg.text}</span>
    );
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-lg mx-auto">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setIsOpen(true); }}
          onFocus={() => query.trim() && setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search for a fighter..."
          aria-label="Search for a fighter"
          className="w-full bg-card border border-border text-foreground rounded-xl pl-12 pr-5 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary placeholder:text-muted-foreground transition-all"
          autoComplete="off"
        />
      </div>

      {division && <button type="button" aria-controls={showResults ? resultsId : undefined} aria-expanded={showResults && browsing}
        className="min-h-11 px-2 text-sm font-semibold text-primary hover:underline"
        onClick={() => {
          if (showResults && browsing) { setIsOpen(false); return; }
          setQuery('');
          inputRef.current?.focus();
          setIsOpen(true);
        }}>
        Browse fighters
      </button>}

      {showResults && filtered.length > 0 && (
        <div id={resultsId} role="group" aria-label={browsing ? `${division} fighters` : 'Matching fighters'}
          className="absolute top-full mt-2 w-full bg-card border border-border rounded-xl shadow-2xl z-50 max-h-64 overflow-y-auto">
          {filtered.map((fighter, idx) => (
            <button
              type="button"
              key={fighter.name}
              onClick={() => handleSelect(fighter)}
              className={`w-full text-left px-5 py-3 transition-colors flex items-center justify-between first:rounded-t-xl last:rounded-b-xl ${idx === highlightIndex ? 'bg-secondary' : 'hover:bg-secondary'}`}
            >
              <span className="font-medium text-foreground">{renderName(fighter.name)}</span>
              <span className="text-xs text-muted-foreground ml-2">{fighter.weightClass} · <FlagImg name={fighter.nationality} size={12} showLabel /></span>
            </button>
          ))}
        </div>
      )}

      {showResults && filtered.length === 0 && (
        <div id={resultsId} role="status" className="absolute top-full mt-2 w-full bg-card border border-border rounded-xl shadow-2xl z-50 p-4 text-center text-muted-foreground text-sm">
          {browsing ? `You’ve tried every available ${division} fighter this round.` : division
            ? `No available ${division} fighters match. Clear your search to browse.` : 'No fighters found'}
        </div>
      )}
    </div>
  );
}
