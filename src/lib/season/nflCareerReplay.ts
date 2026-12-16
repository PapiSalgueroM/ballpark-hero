import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { SeasonLine } from '../nflMyCareer';
import { deriveSeason, disagreements, type DerivedSeason } from './core';
import { buildUsSeason, usSeasonKey, usSeasonRules, type UsSeasonBind, type UsRow, type UsSeasonCtx } from './us';
import type { UsCareerCore } from '../usCareerSport';
import { indexCompletedMatches } from '../simulationMatchArchive';

interface NflCareerReplay {
  ctx: UsSeasonCtx;
  season: DerivedSeason;
}

/** Results for the athlete's own club in the saved model. */
export function nflCareerCompletedMatches({ ctx, season }: NflCareerReplay, worldId?: string) {
  const keys = season.labels.map(label => label.key);
  if (keys[0] !== ctx.team || (ctx.shape && keys.some((key, slot) => key !== ctx.order[slot]))) {
    throw new Error('Invalid NFL replay team references.');
  }
  return indexCompletedMatches({
    competition: 'nfl-my-career', sport: 'american-football', startYear: ctx.year,
    ...(typeof worldId === 'string' && worldId.trim() ? { worldId } : {}),
  }, season.rounds.map(([fixture], index) => {
    const [home, away, homeScore, awayScore] = fixture;
    const round = index + 1;
    return { id: `game-${round}`, stage: 'regular', round, home: keys[home], away: keys[away], homeScore, awayScore };
  }));
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

export function captureNflCareerReplay(
  bind: UsSeasonBind, career: UsCareerCore, line: SeasonLine, teamLabel: (id: string, era?: string) => string,
): SeasonLine['nflReplay'] {
  const row = line as unknown as UsRow;
  const model = buildUsSeason(bind, career, row, teamLabel);
  if (!model.ok) return undefined;
  const season = deriveSeason(model.sport, row, model.ctx);
  if (!season) return undefined;
  return { version: 1, data: compressToUTF16(JSON.stringify({ ctx: model.ctx, season } satisfies NflCareerReplay)) };
}

function validReplay(value: unknown, row: UsRow): value is NflCareerReplay {
  if (!record(value) || !record(value.ctx) || !record(value.season)) return false;
  const { ctx, season } = value;
  if (ctx.year !== row.year || ctx.team !== row.team || !text(ctx.teamLabel) || !text(ctx.pos) || !text(ctx.name)
    || (ctx.eraId !== undefined && !text(ctx.eraId)) || ctx.length !== 17
    || !Array.isArray(ctx.order) || !ctx.order.every(text) || !Array.isArray(ctx.names) || !ctx.names.every(text)
    || !whole(ctx.divSlots) || !whole(ctx.confSlots) || ctx.divSlots > ctx.confSlots || ctx.confSlots >= ctx.names.length
    || !text(season.key) || season.mode !== 'record' || season.rule !== null || season.clinch !== null
    || !Array.isArray(season.labels) || season.labels.length !== ctx.names.length || season.teams !== season.labels.length
    || !Array.isArray(season.games) || season.games.length !== 17 || !Array.isArray(season.rounds) || season.rounds.length !== 17
    || !record(season.bucket) || season.bucket.apps !== 0 || !record(season.bucket.line)) return false;

  const names = ctx.names;
  if (ctx.shape === null ? ctx.order.length !== 0
    : !record(ctx.shape) || ctx.order.length !== season.teams || ctx.order[0] !== row.team) return false;
  if (!Array.from(season.labels).every((label, i) => record(label) && label.name === names[i]
    && text(label.key) && typeof label.named === 'boolean')) return false;

  const labels = season.labels;
  const rounds = season.rounds;
  let appearances = 0;
  for (const [i, game] of season.games.entries()) {
    if (!record(game) || game.md !== i + 1 || !whole(game.opp) || game.opp < 1 || game.opp >= labels.length
      || !whole(game.us) || !whole(game.them) || typeof game.home !== 'boolean' || typeof game.played !== 'boolean'
      || typeof game.started !== 'boolean' || !record(game.line) || !Object.values(game.line).every(Number.isFinite)
      || !Array.isArray(game.events)) return false;
    const round = rounds[i];
    if (!Array.isArray(round) || round.length !== 1 || !Array.isArray(round[0]) || round[0].length !== 4) return false;
    const [home, away, homeScore, awayScore] = round[0];
    if (game.home ? home !== 0 || away !== game.opp || homeScore !== game.us || awayScore !== game.them
      : home !== game.opp || away !== 0 || homeScore !== game.them || awayScore !== game.us) return false;
    let us = 0;
    let them = 0;
    let minute = 0;
    for (const event of game.events) {
      if (!record(event)) return false;
      const points = event.pts === undefined ? 0 : event.pts;
      if (!whole(event.min) || event.min < minute || event.min > 60 || !text(event.kind)
        || (event.side !== 'us' && event.side !== 'them') || !whole(points)) return false;
      minute = event.min;
      if (event.side === 'us') us += points;
      else them += points;
    }
    if (us !== game.us || them !== game.them) return false;
    if (game.played) appearances++;
  }
  return appearances === row.games;
}

/** Distinguish an old row from an unreadable versioned receipt. */
export function readNflCareerReplay(row: UsRow, bind: UsSeasonBind, worldId?: string): NflCareerReplay | null | undefined {
  const receipt = row.nflReplay;
  if (receipt === undefined) return undefined;
  if (!record(receipt) || receipt.version !== 1 || !text(receipt.data) || receipt.data.length > 16_384) return null;
  try {
    const json = decompressFromUTF16(receipt.data);
    const value: unknown = json ? JSON.parse(json) : null;
    if (!validReplay(value, row)) return null;
    const { ctx, season } = value;
    const key = usSeasonKey(bind, ctx, row);
    const rules = usSeasonRules(bind, row, ctx, key);
    if (season.key !== key || disagreements(rules, row, ctx, season).length > 0) return null;
    return nflCareerCompletedMatches(value, worldId).size === ctx.length ? value : null;
  } catch {
    return null;
  }
}
