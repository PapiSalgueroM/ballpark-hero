import type { CareerState, CMPlayer, PlayEvent, SetPieceKey, SetPieces } from './clubManager';

export const KICK_ROLES = ['longFreeKicks', 'freeKicks', 'penalties', 'cornersLeft', 'cornersRight'] as const;
export type KickRole = typeof KICK_ROLES[number];
// The four existing jobs still own their first choice. Long kicks can name a separate first choice.
export type KickOrders = Partial<Record<KickRole, string[]>>;
export const kickLimit = (role: KickRole) => role === 'longFreeKicks' ? 3 : 2;

export function cleanKickOrders(sp: SetPieces, squad?: CMPlayer[], removed?: string) {
  if (sp.kickOrders === undefined) return;
  const orders: KickOrders = {};
  for (const role of KICK_ROLES) {
    const names = sp.kickOrders?.[role];
    if (!Array.isArray(names)) continue;
    const ids: string[] = [];
    for (const id of names) {
      if (!id || typeof id !== 'string' || id === removed || ids.includes(id)
        || (role !== 'longFreeKicks' && id === sp[role])
        || (squad && !squad.some(p => p.id === id && p.position !== 'GK'))) continue;
      ids.push(id);
      if (ids.length === kickLimit(role)) break;
    }
    if (ids.length) orders[role] = ids;
  }
  if (Object.keys(orders).length) sp.kickOrders = orders;
  else delete sp.kickOrders;
}

export function setKickOrder(career: CareerState, role: KickRole, ids: string[]): CareerState {
  if (!career.setPieces || career.live || !KICK_ROLES.includes(role) || !Array.isArray(ids)
    || ids.length > kickLimit(role) || new Set(ids).size !== ids.length
    || ids.some(id => !id || (role !== 'longFreeKicks' && career.setPieces?.[role] === id)
      || !career.squad.some(p => p.id === id && p.position !== 'GK'))) return career;
  const setPieces = { ...career.setPieces, kickOrders: { ...career.setPieces.kickOrders, [role]: [...ids] } };
  cleanKickOrders(setPieces, career.squad);
  return { ...career, setPieces };
}

// The caller supplies the XI still playing at this instant, after exits and substitutions.
export function kickTaker(sp: SetPieces | undefined | null, key: SetPieceKey | 'longFreeKicks', on: CMPlayer[]): CMPlayer | null {
  if (!sp) return null;
  if (key !== 'longFreeKicks' && sp[key]) {
    const first = on.find(p => p.id === sp[key] && (key === 'captain' || p.position !== 'GK'));
    if (first) return first;
  }
  if (key === 'captain') return null;
  const order = sp.kickOrders?.[key];
  if (Array.isArray(order)) {
    for (const id of order.slice(0, kickLimit(key))) {
      const p = on.find(player => player.id === id && player.position !== 'GK');
      if (p) return p;
    }
  }
  return key === 'longFreeKicks' ? kickTaker(sp, 'freeKicks', on) : null;
}

// A foul can lead to one existing non-scoring shot at that minute or the next.
// Keep the shot, xG and random stream unchanged. Never reuse a scripted chance.
export function markLongAttempts(sp: SetPieces | null | undefined, play: PlayEvent[], on: (m: number) => CMPlayer[]) {
  if (!sp?.kickOrders?.longFreeKicks?.length) return;
  let foul: number | undefined;
  for (const e of play) {
    if (e.kind === 'foul' && e.side === 'opp') { foul = e.minute; continue; }
    if (foul === undefined || e.kind === 'buildup') continue;
    const follows = e.minute >= foul && e.minute - foul <= 1;
    foul = undefined;
    if (!follows || e.side !== 'me' || e.kind !== 'shot' || e.goal || e.penalty || e.review || e.freeKick
      || e.markingChance || e.flankChance || e.cornerChance || e.phaseChance || e.pressChance || e.defensiveCornerChance) continue;
    const taker = kickTaker(sp, 'longFreeKicks', on(e.minute));
    if (!taker) continue;
    e.who = taker.name;
    e.freeKick = true;
    e.longFreeKick = true;
  }
}
