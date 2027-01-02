import { describe, expect, it, vi } from 'vitest';
import { bingoSeasonFeedback, buildCriteria, type BingoData, type BingoPlayer, type SeasonStat } from '@/lib/playerBingo';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
const p: BingoPlayer = { name: 'Cole Palmer', nationality: 'England', position: 'Attacking Midfield', club: 'Chelsea FC', value: 119_000_000, age: 23, year: 2026 };
const fixture = (): BingoData => ({
  pool: [p], clubHistory: new Map(), clubYears: new Map(), seasonStats: new Map(), seasonEvidence: new Map(),
  worldCupAll: new Set(), worldCup2022: new Set(), wcWinners: new Set(), ballonDor: new Set(),
});

describe('Season evidence and expanded first-team clues', () => {
  it('requires eight senior players per rotating club and never accepts reserve or substring matches', () => {
    const data = fixture();
    data.pool = Array.from({ length: 10 }, (_, i) => ({ ...p, name: 'Member ' + i }));
    data.pool.forEach(({ name }, i) => data.clubHistory.set(name, new Set([
      i < 7 ? 'ajax amsterdam' : i === 7 ? 'ajax amsterdam u21' : 'ajax amsterdam uefa u19',
      i < 8 ? 'bayer 04 leverkusen' : 'bayer 04 leverkusen ii',
      i < 9 ? 'sociedade esportiva palmeiras' : 'palmeiras',
    ])));
    const clubs = buildCriteria(data).filter(c => c.kind === 'club' && c.id.startsWith('club-'));
    expect(clubs).toHaveLength(17);
    expect(clubs.find(c => c.label === 'Played for Ajax')).toBeUndefined();
    expect(clubs.find(c => c.label === 'Played for Leverkusen')?.support).toEqual(data.pool.slice(0, 8).map(v => v.name));
    expect(clubs.find(c => c.label === 'Played for Palmeiras')?.support).toHaveLength(9);
    data.clubHistory.get(data.pool[7].name)!.add('ajax amsterdam');
    expect(buildCriteria(data).find(c => c.label === 'Played for Ajax')?.support).toHaveLength(8);
  });

  it('shows only the newest exact qualifying season, without treating an unknown value as zero', () => {
    const d = fixture();
    const rows: SeasonStat[] = [ [11, 14], [20, 0], [1, 30], [11, 10], [20, 20] ].map(([goals, assists]) =>
      ({ goals, assists, matches: 48, yellowCards: null, redCards: null }));
    d.seasonStats.set(p.name, rows);
    [2024, 2026, 2025, 2023].forEach((year, i) => d.seasonEvidence!.set(rows[i], year));
    const tiles = buildCriteria(d);
    const proof = (id: string) => bingoSeasonFeedback(p, tiles.find(t => t.id === id)!, d);
    expect(proof('season-goals-assists-10')).toBe('Cole Palmer · Season ending 2024 · 48 matches · 11 goals · 14 assists');
    expect(proof('season-contributions-30')).toContain('2025 · 48 matches · 1 goal · 30 assists');
    expect(proof('season-matches-40-no-red')).toBe('');
    expect(proof('season-red-card')).toContain('Verified senior dismissal');
    rows[0].redCards = 1;
    rows[1].redCards = 0;
    expect(proof('season-red-card')).toContain('2024 · 48 matches · 11 goals · 14 assists · 1 red');
    expect(proof('season-matches-40-no-red')).toContain('2026 · 48 matches · 20 goals · 0 assists · 0 reds');
    d.seasonEvidence!.clear();
    expect(proof('season-contributions-30')).toBe('');
  });
});
