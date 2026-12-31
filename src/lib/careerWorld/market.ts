import type { World } from './engine';
import type { Entrant } from './format';

export interface MoveOffer {
  index: number;
  team: string;
  description: string;
  /** A positive fee is paid out of resources. A negative fee is a signing bonus. */
  fee: number;
  trustChange: number;
  moraleChange: number;
}

const teamSports = new Set(['cfb', 'cbb', 'afl', 'nrl']);
const racing = (sport: World['sport']) => sport === 'f1' || sport === 'nascar';
const meter = (value: number) => Math.min(100, Math.max(0, value));
const limit = (w: World) => w.job === 'athlete' && (w.sport === 'cfb' || w.sport === 'cbb') ? 4 : 12;
const moveNote = (w: World) => `S${w.season} · Move agreed with `;
const signed = (amount: number) => amount > 0 ? `+${amount}` : String(amount);
const dollars = (amount: number) => `$${amount.toLocaleString('en-US')}`;

function rosterDestination(w: World, target: Entrant): string {
  if (racing(w.sport)) {
    const mate = w.field[target.id + 1];
    return w.job === 'athlete'
      ? `Drive for ${target.team} alongside ${mate.name}.`
      : `Lead ${target.team} with ${target.name} and ${mate.name} driving.`;
  }
  if (teamSports.has(w.sport)) return w.job === 'athlete' ? `Join ${target.team}.` : `Take charge of ${target.team}.`;
  return w.job === 'athlete' ? `Compete for ${target.team} and face ${target.name} as a rival.` :
    `Manage ${target.name} at ${target.team}.`;
}

export function offers(w: World): MoveOffer[] {
  const archive = w.history[w.history.length - 1];
  const current = w.field[0];
  if (w.retired || w.season >= limit(w) || !w.events.length || w.history.length !== w.season
    || archive?.season !== w.season || archive.events.length !== w.events.length || current?.id !== 0
    || w.ledger.some(line => line.startsWith(moveNote(w)))) return [];

  const paired = racing(w.sport);
  if (paired && w.field[1]?.team !== current.team) return [];
  const ranks = new Map(archive.standings.map((row, index) => [JSON.stringify([row.name, row.team]), index + 1]));
  const candidates = w.field.flatMap((row, index) => {
    const rank = ranks.get(JSON.stringify([row.name, row.team]));
    return index > 0 && row.id === index && row.team !== current.team && rank
      && (!paired || (index % 2 === 0 && w.field[index + 1]?.team === row.team))
      ? [{ row, rank }] : [];
  }).sort((a, b) => a.rank - b.rank);
  if (!candidates.length) return [];

  const results: MoveOffer[] = [];
  const approached = new Set<string>();
  const append = (candidate: (typeof candidates)[number] | undefined, fee: number, trust: number, morale: number) => {
    if (!candidate || approached.has(candidate.row.team)) return;
    const { row, rank } = candidate;
    approached.add(row.team);
    if (fee > w.resources) return;
    const trustChange = meter(w.trust + trust) - w.trust;
    const moraleChange = meter(w.morale + morale) - w.morale;
    const terms = fee > 0 ? `Pay a ${dollars(fee)} relocation fee.`
      : fee < 0 ? `Receive a ${dollars(-fee)} signing bonus.` : 'There is no transfer fee.';
    results.push({
      index: row.id, team: row.team, fee, trustChange, moraleChange,
      description: `${rosterDestination(w, row)} Their entry finished #${rank} this season. ${terms} Trust ${signed(trustChange)}, morale ${signed(moraleChange)}.`,
    });
  };

  if (w.trust >= 65 && archive.finish <= Math.ceil(w.field.length / 2)) {
    append(candidates.find(candidate => candidate.rank < archive.finish), 2600, 4, 8);
  }
  if (w.trust >= 35) {
    const near = [...candidates].sort((a, b) => Math.abs(a.rank - archive.finish) - Math.abs(b.rank - archive.finish)
      || a.rank - b.rank).find(candidate => !approached.has(candidate.row.team));
    append(near, 0, -3, 3);
  }
  const backed = [...candidates].reverse().find(candidate => !approached.has(candidate.row.team));
  const bonus = Math.min(1800, Math.max(0, 1e9 - w.resources));
  append(backed, bonus > 0 ? -bonus : 0, -8, -5);
  return results;
}

export function move(w: World, index: number): World {
  const offer = offers(w).find(candidate => candidate.index === index);
  if (!offer) return w;
  const current = w.field[0];
  const target = w.field[offer.index];
  const paired = racing(w.sport);
  // The schedule and user training follow id 0. Affiliations and managed names move between slots.
  const swapName = teamSports.has(w.sport) || w.job === 'manager';
  const field = [...w.field];
  field[0] = { ...current, team: target.team, name: swapName ? target.name : current.name };
  field[offer.index] = { ...target, team: current.team, name: swapName ? current.name : target.name };
  if (paired) {
    field[1] = { ...w.field[offer.index + 1], id: 1 };
    field[offer.index + 1] = { ...w.field[1], id: offer.index + 1 };
  }
  const label = offer.fee > 0 ? ` Paid ${dollars(offer.fee)}.` : offer.fee < 0 ? ` Received ${dollars(-offer.fee)}.` : '';
  return {
    ...w, field, resources: w.resources - offer.fee, trust: w.trust + offer.trustChange, morale: w.morale + offer.moraleChange,
    ledger: [`${moveNote(w)}${offer.team}.${label}`, ...w.ledger].slice(0, 60),
  };
}
