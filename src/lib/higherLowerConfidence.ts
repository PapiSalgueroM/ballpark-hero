export interface ConfidenceCard { name: string; value: number; through: string; clue: string }
type Answer = { side: 0 | 1; boosted: boolean };
export interface ConfidenceRun {
  cards: ConfidenceCard[];
  answers: Answer[];
  armed: boolean;
  reveal: boolean;
}

export const CONFIDENCE_ROUNDS = 8;
export const CONFIDENCE_BOOSTS = 2;
export const confidenceSaveKey = (sport: string) => `dukb-higher-lower-confidence-v1:${sport}`;

export function unfinishedConfidence(run: ConfidenceRun | null): boolean {
  return !!run && (run.armed || run.answers.length > 0) && (run.answers.length < CONFIDENCE_ROUNDS || run.reveal);
}

function validCard(card: ConfidenceCard): boolean {
  return !!card && typeof card.name === 'string' && !!card.name.trim() && typeof card.clue === 'string'
    && typeof card.through === 'string' && !!card.through.trim() && card.through !== 'unverified'
    && Number.isSafeInteger(card.value) && card.value >= 0;
}

export function dealConfidence(pool: ConfidenceCard[], previous: readonly ConfidenceCard[] = [], random = Math.random): ConfidenceRun | null {
  const seen = new Set<string>();
  const cards = pool.filter(card => {
    if (!validCard(card) || seen.has(card.name)) return false;
    seen.add(card.name);
    return true;
  });
  if (cards.length < 2 * CONFIDENCE_ROUNDS) return null;
  for (let i = 0; i < 2 * CONFIDENCE_ROUNDS; i++) {
    const j = i + Math.floor(random() * (cards.length - i));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  const deal = cards.slice(0, 2 * CONFIDENCE_ROUNDS).map(card => ({ ...card }));
  for (let i = 0; i < deal.length; i += 2) {
    const last = previous.findIndex(card => card.name === deal[i].name);
    if (last < 0) continue;
    const oldOpponent = last % 2 === 0 ? last + 1 : last - 1;
    if (previous[oldOpponent]?.name !== deal[i + 1].name) continue;
    // Each player had one prior opponent. Swapping partners breaks the repeated pair for both.
    const swap = (i + 3) % deal.length;
    [deal[i + 1], deal[swap]] = [deal[swap], deal[i + 1]];
  }
  return { cards: deal, answers: [], armed: false, reveal: false };
}

export function confidenceLedger(run: ConfidenceRun) {
  let score = 0, boosts = CONFIDENCE_BOOSTS;
  const rounds = run.answers.map((answer, i) => {
    const a = run.cards[i * 2], b = run.cards[i * 2 + 1];
    const tie = a.value === b.value;
    const correct = tie || (answer.side === 0 ? a.value > b.value : b.value > a.value);
    const spent = answer.boosted && !tie;
    const points = spent ? (correct ? 20 : -10) : (correct ? 10 : 0);
    if (spent) boosts--;
    score += points;
    return { tie, correct, spent, points };
  });
  return { rounds, score, boosts };
}

export function pickConfidence(run: ConfidenceRun, side: 0 | 1): ConfidenceRun {
  if (run.reveal || run.answers.length === CONFIDENCE_ROUNDS) return run;
  return { ...run, answers: [...run.answers, { side, boosted: run.armed }], armed: false, reveal: true };
}

export function parseConfidence(raw: string | null): ConfidenceRun | null {
  try {
    if (!raw || raw.length > 24000) return null;
    const run = JSON.parse(raw) as ConfidenceRun | null;
    if (!run || typeof run.armed !== 'boolean' || typeof run.reveal !== 'boolean'
      || !Array.isArray(run.cards) || run.cards.length !== CONFIDENCE_ROUNDS * 2 || !run.cards.every(validCard)
      || new Set(run.cards.map(card => card.name)).size !== run.cards.length
      || !Array.isArray(run.answers) || run.answers.length > CONFIDENCE_ROUNDS
      || !run.answers.every(a => a && (a.side === 0 || a.side === 1) && typeof a.boosted === 'boolean')
      || (run.reveal && !run.answers.length)) return null;
    const ledger = confidenceLedger(run);
    let available = CONFIDENCE_BOOSTS;
    for (const [i, round] of ledger.rounds.entries()) {
      if (run.answers[i].boosted && !available) return null;
      if (round.spent) available--;
    }
    if (run.armed && (available === 0 || run.reveal || run.answers.length === CONFIDENCE_ROUNDS)) return null;
    return run;
  } catch { return null; }
}
