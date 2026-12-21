import { REPORT_KINDS_QUESTION } from '@/components/game/reportKinds';

// Keep the original category in the description for existing relays, email and
// historical rows. An optional subtype replaces it with a more precise prefix.
const choices: Record<string, string[]> = {
  'Wrong info': ['Wrong player', 'Wrong team', 'Wrong stat', 'Wrong position', 'Wrong league', 'Historical data'],
  Bug: ['Display or controls', 'Gameplay', 'Save or load', 'Scoring', 'Typo', 'Too easy', 'Too difficult'],
};

const prompts = new Map([
  ['Wrong answer', 'Which clue did you see, what did you enter and what answer did the game accept?'],
  ['Duplicate question', 'Which question appeared twice, and in which round?'],
  ['Idea', 'What would you like to do and how would it change the game?'],
  ['Wrong info', 'Name the player or team, season and correction. Include a source if you know one.'],
  ['Bug', 'Which screen were you on, what did you try and what happened instead?'],
  ['Display or controls', 'Which button or screen was hard to use? What happened when you tried it?'],
  ['Save or load', 'What changed after loading or refreshing? Include the season or save slot if you have one.'],
  ['Gameplay', 'Which mode and round or season? What happened after your last move?'],
  ['Scoring', 'Which round, score and action? What score did you expect?'],
  ['Typo', 'Where did you see the text and what should it say?'],
  ['Too easy', 'Which mode or level felt too easy and what made it predictable?'],
  ['Too difficult', 'Which mode or level felt too difficult and where did you get stuck?'],
]);

export const NO_REASON = 'Uncategorized';
export const reportSubtypes = (kind: string) => choices[kind] ?? [];
export const reportGroup = (reason: string) =>
  Object.keys(choices).find(key => choices[key].includes(reason)) ?? reason;
export const reportPrompt = (reason: string) =>
  prompts.get(reason) ?? prompts.get(reportGroup(reason)) ?? 'What did you try, what happened and what did you expect?';

const known = new Set([...REPORT_KINDS_QUESTION, ...Object.values(choices).flat()]);
export function reportReason(description: string): string {
  const split = description.indexOf(':');
  const prefix = split > 0 ? description.slice(0, split) : '';
  return known.has(prefix) ? prefix : NO_REASON;
}

export const emptyReportSteps = { include: false, steps: '', expected: '', frequency: '' };
export type ReportStepsDraft = typeof emptyReportSteps;
export const reportFrequencies = ['Once', 'Sometimes', 'Every time'] as const;
export const supportsReportSteps = (reason: string) => reportGroup(reason) === 'Bug' || reason === 'Wrong answer';

// These are the player's own words, kept in the plain text report on both
// delivery paths. The 500 + 800 + 400 character fields leave room for labels
// under the relay and database limit of 2,000. Never attach a hidden draft.
const stepsHeader = '\n\nSteps to reproduce\n';
export function reportDescription(reason: string, text: string, draft: ReportStepsDraft): string {
  let message = [reason, text.trim()].filter(Boolean).join(': ');
  if (!draft.include || !supportsReportSteps(reason)) return message;
  if (draft.steps.trim()) message += stepsHeader + draft.steps.trim();
  if (draft.expected.trim()) message += '\n\nExpected result\n' + draft.expected.trim();
  if (draft.frequency) message += '\n\nHow often\n' + draft.frequency;
  return message;
}

/** Plain-text hint for finding reports, never treated as verified evidence. */
export function hasReportSteps(description: string): boolean {
  return supportsReportSteps(reportReason(description)) && description.includes(stepsHeader)
    && !!description.split(stepsHeader)[1].split('\n')[0].trim();
}
