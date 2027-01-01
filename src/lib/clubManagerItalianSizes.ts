import type { CareerState } from './clubManager';

// Actual sizes, including the odd field in 2018/19. Career results diverge
// after 2010. Never apply a historical club's financial sanctions to a save.
// https://www.rsssf.org/tablesi/ital2019.html#serieb
// https://www.rsssf.org/tablesi/ital2020.html#serieb
export function serieBSize(season: number) {
  return season <= 8 ? 22 : season === 9 ? 19 : 20;
}

export function italianReserveField(state: CareerState) {
  const reserve = state.italianReserveClubs;
  if (state.italianLeagueSizes === undefined) return reserve === undefined ? [] : null;
  if (state.italianLeagueSizes !== 1 || state.expandedItalianPlayoffs !== 1 || state.historicalItalianPyramid !== 1) return null;
  const count = 22 - serieBSize(state.season);
  if (!count) return reserve === undefined ? [] : null;
  if (!Array.isArray(reserve) || reserve.length !== count || reserve.some(c =>
    typeof c !== 'string' || c === state.clubName || c === state.jobHunt?.summerMove?.club)) return null;
  return reserve;
}

// This is a change in the number of places, separate from promotion.
// The best finish among the three waiting clubs takes the returning spot.
// A job already signed or offered after a sacking must remain playable.
export function resizeSerieB(state: CareerState, second: string[], order: readonly { club: string }[]) {
  const reserve = italianReserveField(state);
  if (!reserve) return null;
  if (!state.italianLeagueSizes) return { second };
  if (state.season === 8) {
    const secured = new Set([state.clubName, state.jobHunt?.summerMove?.club,
      ...(state.wilderness?.offers ?? []).map(o => o.club)]);
    const waiting = order.slice(8).map(r => r.club).filter(c => second.includes(c) && !secured.has(c)).slice(-3);
    if (waiting.length !== 3) return null;
    return { second: second.filter(c => !waiting.includes(c)), waiting };
  }
  if (state.season === 9) {
    const [returning, ...waiting] = reserve;
    // Five clubs rise from C and four go down. The twentieth place
    // is already filled, so the waiting side joins the qualifying pool.
    if (state.italianLega2018) return second.length === 20 ? { second, waiting } : null;
    return { second: [...second, returning], waiting, returning };
  }
  return { second, waiting: reserve.length ? reserve : undefined };
}
