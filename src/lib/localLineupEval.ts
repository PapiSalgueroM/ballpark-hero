import { buildXiNamesake } from '@/lib/buildXiPlayers';
import type { FilledSlot } from '@/types/lineupBuilder';

export interface LocalVerdict {
  rating: string;
  headline: string;
  analysis: string;
}

/* ---------------- soccer: Build Your XI ---------------- */

function soccerRating(mvUsd: number): number {
  const mvM = Math.max(1, mvUsd / 1_000_000);
  const r = 35 + 64 * (Math.log10(mvM + 1) / Math.log10(1001));
  return Math.max(35, Math.min(99, Math.round(r)));
}

// The selected row is the same one the season uses. A fresh search by name
// can hang on the same connection or return another person or season.
export async function localEvaluateSoccerXI(slots: FilledSlot[]): Promise<LocalVerdict> {
  const rated = slots.flatMap(slot => {
    const scope = buildXiNamesake(slot.playerName, slot.pick);
    const value = slot.pick?.value;
    if ((scope && !scope.person) || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return [];
    return [{ name: scope?.person ?? slot.playerName, rating: soccerRating(value) }];
  });
  if (!rated.length || rated.length !== slots.length) {
    return {
      rating: 'Unrated XI',
      headline: 'Missing player values',
      analysis: 'We could not match a selected player to a verified value for this lineup.',
    };
  }
  const avg = Math.round(rated.reduce((s, r) => s + r.rating, 0) / Math.max(1, rated.length));
  const sorted = [...rated].sort((a, b) => b.rating - a.rating);
  const star = sorted[0];
  const weakest = sorted[sorted.length - 1];

  const band =
    avg >= 78 ? { rating: 'World Class 🏆', headline: 'A genuinely elite XI' } :
    avg >= 71 ? { rating: 'Contenders 🔥', headline: 'Built to challenge for the title' } :
    avg >= 63 ? { rating: 'Solid 💪', headline: 'European nights are realistic' } :
    avg >= 55 ? { rating: 'Mid-Table 😐', headline: 'Respectable, not feared' } :
                { rating: 'Relegation Scrap 😬', headline: 'This squad needs January signings' };

  const lines = [
    slots.every(slot => slot.pick?.year === 2026) ? `Squad average ${avg} on current 2026 market values.`
      : `Squad average ${avg} using available market values for your picks.`,
    star ? `Star man: ${star.name} (${star.rating}).` : '',
    weakest && weakest !== star ? `Weak link: ${weakest.name} (${weakest.rating}).` : '',
    'Scored offline from your selected records.',
  ].filter(Boolean);

  return { rating: band.rating, headline: band.headline, analysis: lines.join(' ') };
}
