import { keyedRng } from './keyedRng';

export type ScoutFacts = [string, string, string, string];
export interface ScoutPlayer { name: string; facts: ScoutFacts }
export interface ScoutCase { names: ScoutPlayer[]; answer: number; opener: number; bought: number[]; pick?: number }
export interface ScoutRun { cases: ScoutCase[]; stage: number; best?: { correct: number; credits: number } }
export type ScoutAction = { buy: number } | { pick: number };
export const scoutCosts = [0, 1, 2, 3];
export const scoutBudget = 6;
export const shortlistSaveKey = (sport: string) => 'dukb-career-shortlist-v1:' + sport;

export function unfinishedShortlist(run: ScoutRun | null): boolean {
  return !!run && run.stage < run.cases.length && run.cases.some(card => card.bought.length > 0 || card.pick !== undefined);
}

function shuffle<T>(items: T[], rng: () => number) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function dealShortlist(players: ScoutPlayer[], seed: number, previous?: ScoutRun | null): ScoutRun {
  const rng = keyedRng('scouts-shortlist/' + seed);
  const lastAnswers = new Set(previous?.cases.map(card => card.names[card.answer].name));
  let available = shuffle(players, rng);
  const cases: ScoutCase[] = [];
  for (let i = 0; i < 3; i++) {
    // The free fact must leave more than one possible answer.
    let opener = -1;
    const target = available.find(player => {
      if (lastAnswers.has(player.name)) return false;
      opener = [0, 1, 2].find(field => available.some(peer => peer !== player && peer.facts[field] === player.facts[field] && peer.facts.some((fact, j) => fact !== player.facts[j]))) ?? -1;
      return opener >= 0;
    });
    if (!target) throw new Error('This shortlist has too few players with a shared opening clue.');
    const others = available.filter(player => player !== target && player.facts.some((fact, j) => fact !== target.facts[j]));
    const peers = others.filter(player => player.facts[opener] === target.facts[opener])
      .sort((a, b) => Number(b.facts[2] === target.facts[2]) - Number(a.facts[2] === target.facts[2])).slice(0, 3);
    const candidates = [target, ...peers, ...others.filter(player => !peers.includes(player))].slice(0, 6);
    if (candidates.length !== 6 || !peers.length) throw new Error('This shortlist needs six distinct candidates.');
    const names = shuffle(candidates, rng);
    cases.push({ names, answer: names.indexOf(target), opener, bought: [] });
    available = available.filter(player => !names.includes(player));
  }
  return { cases, stage: 0, ...(previous?.best && { best: previous.best }) };
}

export function scoutCredits(run: ScoutRun) {
  return scoutBudget - run.cases.reduce((total, card) => total + card.bought.reduce((spent, key) => spent + scoutCosts[key], 0), 0);
}

export function scoutField(card: ScoutCase, slot: number) {
  return slot === 0 ? card.opener : slot === card.opener ? 0 : slot;
}

export function canBuyClue(card: ScoutCase, key: number) {
  if (!Number.isInteger(key) || key < 1 || key > 3 || card.pick !== undefined || card.bought.includes(key)) return false;
  const target = card.names[card.answer];
  const shownFields = [0, ...card.bought].map(slot => scoutField(card, slot));
  const possible = card.names.filter(player => shownFields.every(field => player.facts[field] === target.facts[field]));
  return new Set(possible.map(player => player.facts[scoutField(card, key)])).size > 1;
}

export function playShortlist(run: ScoutRun, index: number, action: ScoutAction): ScoutRun {
  if (index !== run.stage || !run.cases[index] || run.cases[index].pick !== undefined) return run;
  const card = run.cases[index];
  let updated: ScoutCase;
  if ('buy' in action) {
    if (!canBuyClue(card, action.buy) || scoutCredits(run) < scoutCosts[action.buy]) return run;
    updated = { ...card, bought: [...card.bought, action.buy] };
  } else {
    if (!Number.isInteger(action.pick) || action.pick < 0 || action.pick >= card.names.length) return run;
    updated = { ...card, pick: action.pick };
  }
  return { ...run, cases: run.cases.map((value, i) => i === index ? updated : value) };
}

export function advanceShortlist(run: ScoutRun) {
  if (run.cases[run.stage]?.pick === undefined) return run;
  const next = { ...run, stage: run.stage + 1 };
  if (next.stage === 3) {
    const correct = run.cases.filter(card => card.pick === card.answer).length;
    const credits = scoutCredits(run);
    if (!run.best || correct > run.best.correct || (correct === run.best.correct && credits > run.best.credits)) next.best = { correct, credits };
  }
  return next;
}

/** Preserve the dealt facts through archive updates. Replay only actions a player could have taken. */
export function readShortlist(raw: string | null): ScoutRun | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as ScoutRun;
    if (!Array.isArray(saved.cases) || saved.cases.length !== 3 || !Number.isInteger(saved.stage) || saved.stage < 0 || saved.stage > 3) return null;
    const seen = new Set<string>();
    for (const card of saved.cases) {
      if (!Array.isArray(card.names) || card.names.length !== 6 || !Number.isInteger(card.answer) || card.answer < 0 || card.answer >= 6 || !Array.isArray(card.bought)) return null;
      if (!Number.isInteger(card.opener) || card.opener < 0 || card.opener > 2) return null;
      for (const row of card.names) {
        if (typeof row.name !== 'string' || !row.name || seen.has(row.name) || !Array.isArray(row.facts) || row.facts.length !== 4 || !row.facts.every(value => typeof value === 'string' && value.length > 0)) return null;
        seen.add(row.name);
      }
    }
    const best = saved.best;
    if (best && (!Number.isInteger(best.correct) || best.correct < 0 || best.correct > 3 || !Number.isInteger(best.credits) || best.credits < 0 || best.credits > scoutBudget)) return null;
    let run: ScoutRun = { stage: 0, cases: saved.cases.map(({ names, answer, opener }) => ({ names, answer, opener, bought: [] })), ...(best && { best }) };
    for (const [index, card] of saved.cases.entries()) {
      const actions: ScoutAction[] = card.bought.map(buy => ({ buy }));
      if (card.pick !== undefined) actions.push({ pick: card.pick });
      for (const action of actions) {
        const next = playShortlist(run, index, action);
        if (next === run) return null;
        run = next;
      }
      if (index < saved.stage) {
        const next = advanceShortlist(run);
        if (next === run) return null;
        run = next;
      }
    }
    return run;
  } catch { return null; }
}
