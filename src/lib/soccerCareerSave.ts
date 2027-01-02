import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { CareerState, ContractOffer } from './soccerCareerEngine';

/** Version 0 is the earlier untagged save. Version 1 records the existing
 * load repair as a checked migration while keeping the same career fields. */
export const SOCCER_CAREER_SAVE_VERSION = 1;
type SaveVersion = 0 | typeof SOCCER_CAREER_SAVE_VERSION;

export class UnsupportedSoccerCareerSaveVersion extends Error {
  constructor() { super('Unsupported Soccer Career save version'); }
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => typeof v === 'string';
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const list = (v: unknown, check: (item: unknown) => boolean): v is unknown[] => Array.isArray(v) && v.every(check);
const fields = (v: Record<string, unknown>, names: string[], check: (item: unknown) => boolean) => names.every(name => check(v[name]));
const phases = ['youth', 'contract_offer', 'playing', 'shield_kick', 'continental_final', 'played_league', 'newspaper', 'season_summary', 'transfer_window', 'random_events', 'international_debut', 'world_cup', 'rivalry_event', 'ballon_dor', 'retirement_ceremony', 'retirement_suggestion', 'post_retirement', 'manager_season', 'agent_season', 'pundit_season', 'owner_season', 'social_media_action', 'moral_dilemma', 'red_card_appeal_result', 'rehab_choice', 'retired'];

const season = (v: unknown) => record(v)
  && fields(v, ['club', 'clubCountry', 'type'], text)
  && fields(v, ['year', 'age', 'clubTier', 'apps', 'goals', 'assists', 'cleanSheets', 'yellowCards', 'redCards', 'rating'], number);
const offer = (v: unknown) => record(v) && record(v.club)
  && fields(v.club, ['name', 'country', 'color', 'league'], text) && number(v.club.tier)
  && fields(v, ['contractYears', 'wage'], number);

/** A club listing can contain both readable terms and a damaged offer. */
export function isSavedClubVerdictOffer(value: unknown, mode: 'released' | 'transfer_listed' | 'loan_listed'): boolean {
  if (!record(value) || !offer(value) || typeof value.wage !== 'number' || value.wage <= 0
    || typeof value.contractYears !== 'number' || !Number.isInteger(value.contractYears) || value.contractYears < 1) return false;
  if (mode === 'loan_listed') return value.isLoan === true && (value.transferFee === undefined || value.transferFee === 0);
  return (value.isLoan === false || value.isLoan === undefined) && typeof value.transferFee === 'number'
    && Number.isFinite(value.transferFee) && value.transferFee >= 0 && (mode !== 'released' || value.transferFee === 0);
}

/** A complete window uses its normal screen. For an incomplete window, keep
 * any readable contracts available until the player signs or chooses to stay. */
export function offersInIncompleteWindow(value: unknown): ContractOffer[] | null {
  if (!record(value)) return [];
  let saved: unknown[];
  switch (value.type) {
    case 'request_result':
      if (value.offer == null) return null;
      saved = [value.offer];
      break;
    case 'one_offer':
    case 'dream_club': saved = [value.offer]; break;
    case 'bidding_war': saved = [value.offerA, value.offerB]; break;
    case 'contract_expiry':
      if (!Array.isArray(value.offers)) return [];
      saved = value.offers;
      break;
    case 'no_interest':
    case 'frozen_out':
    case 'club_move': return null;
    default: return [];
  }
  const readable = saved.filter((v): v is ContractOffer => offer(v) && record(v)
    && (v.transferFee === undefined || number(v.transferFee)));
  return readable.length === saved.length ? null : readable;
}

const event = (v: unknown) => record(v) && number(v.id) && fields(v, ['title', 'description'], text)
  && list(v.choices, choice => record(choice) && fields(choice, ['label', 'consequence'], text)) && v.choices.length > 0;

/* Keep small saves literal. Pack complete histories, including unknown fields. */
export function serializeSoccerCareerSave(value: CareerState, saveVersion: SaveVersion = 0): string {
  const header = saveVersion === 0 ? {} : { saveVersion };
  const raw = JSON.stringify(saveVersion === 0 ? value : { ...value, ...header });
  if (raw.length <= 60000) return raw;
  const stored: Record<string, unknown> = { ...value, ...header };
  for (const key of ['seasons', 'story'] as const) {
    if (Array.isArray(value[key])) stored[key] = { format: 'lz-string-utf16', data: compressToUTF16(JSON.stringify(value[key])) };
  }
  let packed = JSON.stringify(stored);
  if (packed.length > 60000) {
    const complete = JSON.stringify({ ...header, currentClub: value.currentClub, age: value.age, retired: value.retired,
      seasons: { format: 'lz-string-utf16-career', data: compressToUTF16(raw) } });
    if (complete.length < packed.length) packed = complete;
  }
  return packed.length < raw.length ? packed : raw;
}

const hasSaveVersion = (value: Record<string, unknown>) => Object.prototype.hasOwnProperty.call(value, 'saveVersion');

function readSaveVersion(value: Record<string, unknown>): SaveVersion {
  if (!hasSaveVersion(value) || value.saveVersion === 0) return 0;
  if (value.saveVersion === SOCCER_CAREER_SAVE_VERSION) return SOCCER_CAREER_SAVE_VERSION;
  throw new UnsupportedSoccerCareerSaveVersion();
}

export function decodeSoccerCareerSave(raw: string): { version: SaveVersion; value: unknown } {
  const parsed: unknown = JSON.parse(raw);
  if (!record(parsed)) return { version: 0, value: parsed };
  let value = parsed;
  let version = readSaveVersion(value);
  const imported = value.importedFromFile === true;
  const restored = value.restoredFromCheckpoint === true;
  const fromAccount = value.restoredFromAccount === true;
  const complete = value.seasons;
  if (record(complete) && complete.format === 'lz-string-utf16-career') {
    if (!text(complete.data)) throw new Error('Invalid saved career');
    const decoded = decompressFromUTF16(complete.data as string);
    const career: unknown = decoded === null ? null : JSON.parse(decoded);
    if (!record(career)) throw new Error('Invalid saved career');
    const innerVersion = readSaveVersion(career);
    if (hasSaveVersion(career)) {
      if (hasSaveVersion(value) && innerVersion !== version) throw new UnsupportedSoccerCareerSaveVersion();
      version = innerVersion;
    }
    value = career;
  }
  delete value.saveVersion;
  if (imported) value.importedFromFile = true;
  if (restored) value.restoredFromCheckpoint = true;
  if (fromAccount) value.restoredFromAccount = true;
  for (const key of ['seasons', 'story']) {
    const history = value[key];
    if (!record(history) || (!('format' in history) && !('data' in history))) continue;
    if (history.format !== 'lz-string-utf16' || !text(history.data)) throw new Error('Unsupported saved history');
    const decoded = decompressFromUTF16(history.data as string);
    const rows: unknown = decoded === null ? null : JSON.parse(decoded);
    if (!Array.isArray(rows)) throw new Error('Invalid saved history');
    value[key] = rows;
  }
  return { version, value };
}

export function parseSoccerCareerSave(raw: string): unknown {
  return decodeSoccerCareerSave(raw).value;
}

/* Check the core data the page reads before its optional-field migration.
   Do not fill lost history or require newer phone, money or injury fields.
   Serialized event choices intentionally have no executable apply function. */
export function isSoccerCareerSave(value: unknown): boolean {
  if (!record(value)) return false;
  if (!fields(value, ['playerName', 'nationality', 'position', 'era', 'currentClub', 'currentClubCountry', 'currentClubColor', 'currentLeague', 'lifestyleLevel'], text)
    || !fields(value, ['age', 'currentClubTier', 'contractYearsLeft', 'weeklyWage', 'marketValue', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes', 'overall', 'netWorth', 'socialMediaFollowers', 'popularity', 'morale'], number)
    || typeof value.retired !== 'boolean' || !phases.includes(value.phase as string)) return false;
  if (!list(value.seasons, season) || value.seasons.length === 0
    || !list(value.events, text) || !list(value.pendingEvents, event)
    || !list(value.pendingOffers, offer)
    || !list(value.pendingNews, row => record(row) && fields(row, ['newspaper', 'headline', 'body'], text))
    || !list(value.awards, row => record(row) && number(row.year) && fields(row, ['name', 'emoji'], text))
    || !list(value.properties, text) || !list(value.investments, text)) return false;
  if (!record(value.family) || !number(value.family.children)
    || typeof value.family.isMarried !== 'boolean' || typeof value.family.isDivorced !== 'boolean'
    || !record(value.intStats) || !fields(value.intStats, ['caps', 'goals', 'assists'], number)) return false;
  if (value.pendingSummary != null && !season(value.pendingSummary)) return false;
  if (value.legacy != null && (!record(value.legacy) || !number(value.legacy.score) || !text(value.legacy.tier)
    || !list(value.legacy.breakdown, row => record(row) && text(row.label) && number(row.points)))) return false;
  for (const name of ['managerState', 'ownerState']) {
    const tail = value[name];
    if (tail != null && (!record(tail) || !text(tail.club) || !fields(tail, ['clubTier', 'season', 'trophies', 'promotions'], number)
      || !list(tail.seasonResults, row => record(row) && fields(row, ['club', 'result'], text) && number(row.year)))) return false;
  }
  if (value.ownerState != null && (!record(value.ownerState) || !number(value.ownerState.budget))) return false;
  if (value.punditState != null && (!record(value.punditState) || !fields(value.punditState, ['season', 'controversies'], number)
    || !list(value.punditState.predictions, row => record(row) && text(row.prediction) && typeof row.cameTrue === 'boolean'))) return false;
  return true;
}
