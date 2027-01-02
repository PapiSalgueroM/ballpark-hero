import { positionGroup, SQUAD_PLACES, tournamentForYear, type IntlTournament, type SquadCall } from './soccerInternational';

const text = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 100 && !!s.trim();
const position = (value: string) => text(value) && /^(GK|LB|CB|RB|CDM|CM|CAM|LW|RW|ST|CF|LM|RM|RWB|LWB)$/.test(value);
const score = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 120;
const groups = { ATT: 'forwards', MID: 'midfielders', DEF: 'defenders', GK: 'goalkeepers' };

function validCall(call: SquadCall, places: number) {
  return call.places === places && call.poolSize === places * 2 + 2
    && Number.isSafeInteger(call.myRank) && call.myRank >= 1 && call.myRank <= call.poolSize
    && call.called === (call.myRank <= places) && score(call.myScore) && score(call.cutScore)
    && (call.called ? call.myScore >= call.cutScore : call.myScore <= call.cutScore);
}

// This is an optional display record. Never repair, replace or reroll a
// damaged selection when opening the summer or a saved season summary.
export function readProvisional(t: IntlTournament | null | undefined) {
  const p = t?.provisional;
  if (!t || !p || p.v !== 1 || !Number.isSafeInteger(p.year) || p.year !== t.year || !text(p.nation)
    || p.nation !== t.nation || t.qualified !== true || !t.squad || !p.selection
    || !position(p.position)
    || tournamentForYear(t.nation, t.year)?.name !== t.name) return null;
  const group = positionGroup(p.position);
  const places = SQUAD_PLACES[group];
  const call = p.selection;
  const xi = call.xi;
  if (!validCall(call, places) || !validCall(t.squad, places) || !xi || xi.formation !== '4-3-3'
    || !Array.isArray(xi.gk) || xi.gk.length !== 1 || !Array.isArray(xi.def) || xi.def.length !== 4
    || !Array.isArray(xi.mid) || xi.mid.length !== 3 || !Array.isArray(xi.att) || xi.att.length !== 3) return null;
  const players = [...xi.gk, ...xi.def, ...xi.mid, ...xi.att];
  if (!players.every(m => m && text(m.name) && position(m.slot)
    && score(m.ovr) && m.ovr <= 99 && typeof m.me === 'boolean')) return null;
  if (xi.gk[0].slot !== 'GK' || xi.def.some(m => !m.me && !['LB', 'CB', 'RB'].includes(m.slot))
    || xi.mid.some(m => !m.me && !['CM', 'CDM'].includes(m.slot))
    || xi.att.some(m => !m.me && !['LW', 'RW', 'ST'].includes(m.slot))) return null;
  const starters = players.filter(m => m.me);
  if (xi.mySlot === null ? starters.length !== 0 : !call.called || starters.length !== 1 || starters[0].slot !== xi.mySlot || xi.mySlot !== p.position) return null;
  return { group: groups[group], players, call, places, position: p.position, starting: !!starters.length };
}
