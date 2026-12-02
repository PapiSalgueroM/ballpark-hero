import type { BallonDorCandidate, BallonDorEvidence, ClubSeasonAward } from './clubManager';
import type { CupScorerRace } from './clubManagerCupScorers';

type Competition = 'ucl' | 'uel' | 'cup';
type LeagueLine = { name: string; club: string; goals: number; assists: number; sheets: number; gen?: boolean };
const cupNames = { ucl: 'Champions League', uel: 'Europa League', cup: 'domestic cup' };
const cupWeight = { ucl: 3, uel: 2.5, cup: 1 };

const count = (value: number, label: string) => `${value} ${label}${value === 1 ? '' : 's'}`;

export function ballonDorReason(item: BallonDorEvidence): string {
  switch (item.kind) {
    case 'league-performance': {
      const counts = [
        item.goals && count(item.goals, 'league goal'),
        item.assists && count(item.assists, 'league assist'),
        item.sheets && count(item.sheets, 'league clean sheet'),
      ].filter(Boolean).join(', ');
      return item.from === undefined ? counts : counts + ' since league tracking began';
    }
    case 'cup-goals': return count(item.goals, `${cupNames[item.competition]} goal`);
    case 'league-goals': return count(item.goals, `${item.estimated ? 'estimated' : 'recorded'} league goal`);
    case 'league-winner': return `${item.league} champion`;
    default: return `Champions League ${item.stage} (${item.kind === 'played-ucl' ? 'played campaign' : 'watched campaign'})`;
  }
}

/** Each ballot uses only performances attributed to a named player at the same club. */
export function performanceBallonDor(
  league: LeagueLine[], cups: { competition: Competition; race: CupScorerRace }[],
  clubs: ClubSeasonAward | undefined, from: number | null,
): BallonDorCandidate[] {
  type Performance = { score: number; evidence: BallonDorEvidence };
  const players = new Map<string, { name: string; club: string; generated?: true; results: Map<string, Performance> }>();
  function record(name: string, club: string, generated: boolean | undefined, competition: string, result: Performance) {
    if (!(result.score > 0)) return;
    const key = JSON.stringify([club, name]);
    const player = players.get(key) ?? { name, club, ...(generated ? { generated: true as const } : {}), results: new Map<string, Performance>() };
    // Namesakes can have separate rows in a book. Never add their numbers together.
    if (result.score > (player.results.get(competition)?.score ?? 0)) player.results.set(competition, result);
    players.set(key, player);
  }
  for (const { name, club, goals, assists, sheets, gen } of league) {
    const strongest = Math.max(goals, assists * 1.25, sheets * 1.5);
    record(name, club, gen, 'league', {
      score: strongest + (goals + assists * 1.25 + sheets * 1.5 - strongest) / 2,
      evidence: { kind: 'league-performance', goals, assists, sheets, ...(from !== null ? { from } : {}) },
    });
  }
  for (const { competition, race } of cups) {
    if (race.status === 'unavailable') continue;
    for (const row of race.rows) {
      record(row.name, row.club, row.generated, competition, {
        score: row.goals * cupWeight[competition], evidence: { kind: 'cup-goals', competition, goals: row.goals },
      });
    }
  }
  const honours = new Map((clubs ? [clubs.winner, ...(clubs.runnersUp ?? [])] : []).map(row => [row.club, row.evidence]));
  const ballot = [...players.values()].map(({ results, ...player }) => {
    const performances = [...results.values()].sort((a, b) => b.score - a.score);
    // A player with no domestic book can compete on the strength of their European campaign.
    const otherScores = performances.slice(1).reduce((sum, entry) => sum + entry.score, 0);
    let score = performances[0].score + Math.min(4, otherScores / 2);
    const evidence = performances.map(entry => entry.evidence);
    for (const honour of honours.get(player.club) ?? []) {
      if (honour.kind === 'league-winner') {
        score += 1.5;
        evidence.push({ kind: honour.kind, league: honour.league });
      } else {
        score += honour.stage === 'winner' ? 2 : honour.stage === 'finalist' ? 1 : 0.5;
        evidence.push({ kind: honour.kind, stage: honour.stage });
      }
    }
    return { ...player, score: Math.round(score * 10) / 10, evidence };
  });
  const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
  return ballot.sort((a, b) => b.score - a.score || compare(a.name, b.name) || compare(a.club, b.club)).slice(0, 10);
}
