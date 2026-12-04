import { conferenceOf, prospectToPlayer, type GmPlayer, type LeagueState, type PlayoffRound, type Prospect } from './frontOffice';
import { NFL_OPTION_ROUND } from './gmContractRules';
import { NFL_DRAFT_TEAM_COUNT, nflDraftOriginalRounds, takeNflDraftSlot, type NflDraftResult, type NflDraftRoom, type NflDraftSlot, type NflDraftStanding } from './nflSevenRoundDraft';

const CONFERENCES = ['AFC', 'NFC'] as const;
const PLAYOFF_STAGES = [
  { name: 'Wild Card', games: 3, exit: 'wildcard' },
  { name: 'Divisional', games: 2, exit: 'divisional' },
  { name: 'Championship', games: 1, exit: 'conference' },
] as const;

/** The season that just finished sets the draft order, including the postseason exit. */
export function nflDraftOrdersForSeason(league: LeagueState, rounds: readonly PlayoffRound[]): string[][] | null {
  const teams = Object.keys(league.teams);
  const bracket = new Map(rounds.map(round => [round.name, round.games]));
  if (teams.length !== NFL_DRAFT_TEAM_COUNT || rounds.length !== 7 || bracket.size !== 7) return null;

  const finishes = new Map<string, NflDraftStanding['finish']>();
  const finalists = new Set<string>();
  for (const conference of CONFERENCES) {
    let advancing: string[] = [];
    for (const { name, games, exit } of PLAYOFF_STAGES) {
      const gamesPlayed = bracket.get(`${conference} ${name}`);
      if (gamesPlayed?.length !== games) return null;
      const participants = new Set<string>();
      for (const { home, away, winner } of gamesPlayed) {
        if (home === away || (winner !== home && winner !== away)) return null;
        for (const team of [home, away]) {
          if (!league.teams[team] || conferenceOf(team) !== conference || finishes.has(team) || participants.has(team)) return null;
          participants.add(team);
        }
        finishes.set(winner === home ? away : home, exit);
      }
      if (advancing.some(team => !participants.has(team))) return null;
      advancing = gamesPlayed.map(game => game.winner);
    }
    finalists.add(advancing[0]);
  }
  const final = bracket.get('Super Bowl');
  if (final?.length !== 1) return null;
  const { home, away, winner } = final[0];
  if (home === away || !finalists.has(home) || !finalists.has(away) || (winner !== home && winner !== away)) return null;
  finishes.set(winner, 'champion');
  finishes.set(winner === home ? away : home, 'runnerUp');

  const opposition = new Map(teams.map(team => [team, { wins: 0, games: 0 }]));
  for (const week of league.schedule) {
    for (const game of week) {
      if (!game.winner) continue;
      for (const [club, opponent] of [[game.home, game.away], [game.away, game.home]]) {
        const totals = opposition.get(club);
        const record = league.teams[opponent];
        if (!totals || !record) continue;
        totals.wins += record.wins;
        totals.games += record.wins + record.losses;
      }
    }
  }
  return nflDraftOriginalRounds(teams.map(team => {
    const { wins, losses } = league.teams[team];
    const totals = opposition.get(team)!;
    return { team, wins, losses, scheduleStrength: totals.games ? totals.wins / totals.games : 0.5, finish: finishes.get(team) ?? 'missed' };
  }));
}

export interface NflDraftSelection {
  slot: NflDraftSlot;
  result: NflDraftResult;
  player: GmPlayer;
}

export interface NflDraftTurn {
  room: NflDraftRoom;
  remaining: Prospect[];
  choices: NflDraftSelection[];
}

/** Applies the current selection, if supplied, then runs each CPU holder up to the next human pick. */
export function runNflDraftToHuman(
  league: LeagueState,
  room: NflDraftRoom,
  prospects: Prospect[],
  humanTeam: string | null,
  rng: () => number,
  prospectId?: string,
): NflDraftTurn | null {
  const next = room.queue[room.results.length];
  const remainingSlots = room.queue.slice(room.results.length);
  const available = new Set(prospects.map(prospect => prospect.id));
  if (room.season !== league.season || room.results.length > room.queue.length || (humanTeam !== null && !league.teams[humanTeam]) ||
      prospects.length < remainingSlots.length || available.size !== prospects.length ||
      room.results.some(result => available.has(result.prospectId)) ||
      remainingSlots.some(slot => !league.teams[slot.pick.holder])) return null;
  if (prospectId !== undefined && (!next || next.pick.holder !== humanTeam || !available.has(prospectId))) return null;

  let current = room;
  const remaining = [...prospects];
  const choices: NflDraftSelection[] = [];
  for (const slot of remainingSlots) {
    if (slot.pick.holder === humanTeam && (prospectId === undefined || choices.length > 0)) break;
    const index = slot.pick.holder === humanTeam ? remaining.findIndex(prospect => prospect.id === prospectId) : 0;
    const prospect = remaining[index];
    const player = prospectToPlayer(prospect, rng);
    if (!player) return null;
    player.rookieSeason = room.season + 1;
    if (slot.round === NFL_OPTION_ROUND) player.rookieOptionEligible = true;
    const updated = takeNflDraftSlot(current, slot.pick.holder, prospect.id, {
      playerId: player.id, playerName: player.name, pos: player.pos, grade: player.ovr,
    });
    if (!updated) return null;
    current = updated;
    choices.push({ slot, result: current.results[current.results.length - 1], player });
    remaining.splice(index, 1);
  }

  for (const { slot, player } of choices) league.teams[slot.pick.holder].players.push(player);
  for (const team of Object.values(league.teams)) team.picks = [];
  for (const slot of current.queue.slice(current.results.length)) league.teams[slot.pick.holder].picks.push(slot.round);
  return { room: current, remaining, choices };
}
