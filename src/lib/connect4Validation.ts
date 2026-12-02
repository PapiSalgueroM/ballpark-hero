import { normalizeValidationReason } from './validationReason';

type Connect4Decision =
  | { kind: 'match'; playerName: string }
  | { kind: 'mismatch' | 'retry'; message: string };

const retry = { kind: 'retry', message: 'Could not verify this answer. This guess was not used. Try again.' } as const;

export async function readConnect4Decision(response: Response, player: string, column: string, row: string): Promise<Connect4Decision> {
  if (!response.ok) {
    return response.status === 429
      ? { kind: 'retry', message: 'Answer checker is busy right now. This guess was not used. Try again in a minute.' }
      : retry;
  }

  const result = await response.json();
  if (typeof result?.valid !== 'boolean' || (result.unverified !== undefined && result.unverified !== false)) return retry;
  if (!result.valid) {
    return { kind: 'mismatch', message: normalizeValidationReason(result.reason, `${player} doesn't match both "${column}" and "${row}"`) };
  }
  if (result.fullName != null && typeof result.fullName !== 'string') return retry;
  return { kind: 'match', playerName: result.fullName?.trim() || player };
}
