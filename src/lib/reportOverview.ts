import { reportReason } from './reportReasons';
import { isClosed, statusOf, type TriageRow } from './reportTriage';

export type OverviewRow = TriageRow & { description: string; game_context: unknown };

/** A bare number can occur in a timestamp. Keep quoted words together in
 * one field and match a numbered reference or finish as a whole number. */
export function reportSearch(query: string) {
  const words = query.toLowerCase().replace(/[“”]/g, '"').match(/"[^"]+"(?=\s|$)|\S+/g) ?? [];
  const terms = words.map(word => word.startsWith('"') && word.endsWith('"') && word.length > 2
    ? word.slice(1, -1).trim().replace(/\s+/g, ' ') : word).filter(Boolean);
  if (!terms.length) return null;
  return (fields: (string | undefined | null)[]) => {
    const text = fields.filter(Boolean).map(field => String(field).toLowerCase()
      .replace(/[“”]/g, '"').replace(/\s+/g, ' ')).join('\n');
    return terms.every(term => {
      if (!/#\d+$/.test(term)) return text.includes(term);
      for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
        if (!/\d/.test(text.charAt(i + term.length))) return true;
      }
      return false;
    });
  };
}

// Footer submissions use game_type "site". Only group those with a single
// route slug. Never include query strings, fragments, people or nested paths.
export function reportRoute(row: OverviewRow) {
  const context = row.game_context;
  if (!context || typeof context !== 'object' || !('path' in context) || typeof context.path !== 'string') return '';
  return /^\/([a-z0-9][a-z0-9-]{0,49})\/?$/.exec(context.path)?.[1] ?? '';
}

export function groupFooterReports<T extends OverviewRow>(rows: T[]): T[] {
  const games = new Set(rows.map(row => row.game_type));
  return rows.map(row => {
    const route = row.game_type === 'site' ? reportRoute(row) : '';
    return route && games.has(route) ? { ...row, game_type: route } : row;
  });
}

export function reportOverview(rows: OverviewRow[], now: number) {
  const reasons = new Map<string, number>();
  let recent = 0, overdue = 0, missingFix = 0;
  const week = 7 * 86400000;
  for (const row of rows) {
    const reason = reportReason(row.description);
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    const age = now - Date.parse(row.created_at);
    if (age >= 0 && age < week) recent++;
    if (age >= week && !isClosed(statusOf(row))) overdue++;
    if (statusOf(row) === 'fixed' && !row.fix_ref?.trim()) missingFix++;
  }
  return {
    recent, overdue, missingFix,
    reasons: [...reasons.entries()].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)),
  };
}
