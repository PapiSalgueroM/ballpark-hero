// A missing record and a confirmed mismatch have different scoring rules.
export const gridFeedback = {
  unavailable: 'The checker didn’t return an answer. Try again when you’re connected.',
  unverified: 'The checker couldn’t verify both clues. Try again or pick another player.',
  exhausted: 'The backup checker has reached its daily limit. Players in the records can still count.',
  missing: 'We couldn’t find this player in the NHL records for this grid.',
  duplicate: 'That player is already on your board.',
  row: 'The records don’t match the row clue.',
  column: 'The records don’t match the column clue.',
  neither: 'The records don’t match either clue.',
  namesakes: 'Different players share this name. No single record matches both clues.',
  wrong: 'The checker ruled this player out for this pair of clues.',
};

export type GridOutcome = keyof typeof gridFeedback;
export function costsGuess(outcome: GridOutcome) {
  return ['wrong', 'row', 'column', 'neither', 'namesakes'].includes(outcome);
}

export function soccerVerdict(data: unknown, row: string, column: string): GridOutcome | 'correct' {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'unavailable';
  const reply = data as Record<string, unknown>;
  if (typeof reply.valid !== 'boolean' || reply.error != null ||
      (reply.unverified !== undefined && typeof reply.unverified !== 'boolean') ||
      (reply.exhausted !== undefined && typeof reply.exhausted !== 'boolean') ||
      (reply.fullName != null && (typeof reply.fullName !== 'string' || !reply.fullName.trim())) ||
      (reply.reason != null && typeof reply.reason !== 'string')) return 'unavailable';
  if (reply.exhausted) return 'exhausted';
  if (reply.unverified) return 'unverified';
  if (reply.valid) return 'correct';
  // Identify the records checker's fixed suffix. Never echo a model response.
  if (typeof reply.reason === 'string') {
    if (reply.reason.endsWith(' does not satisfy "' + row + '".')) return 'row';
    if (reply.reason.endsWith(' does not satisfy "' + column + '".')) return 'column';
  }
  return 'wrong';
}
