import type { Position } from '@/types/game';

export type SquadGroup = 'GK' | 'DEF' | 'MID' | 'ATT';

/** Stable source row carried into a simulated season. Kept off the serialized squad view. */
export const SQUAD_SOURCE_RECORD = Symbol('squad-source-record');

export interface SquadMan {
  name: string;
  pos: string;
  ovr: number;
  group: SquadGroup;
  me?: boolean;
  /** Generator slot and run, stable while that player stays at the club. */
  id?: string;
  /** Age on August 1 of the displayed season, when available. */
  age?: number;
  nation?: string;
  /** Season start year of the summer he arrived. */
  since?: number;
  /** A squad row shown by role without a personal name. */
  role?: string;
  /** An explicitly identified academy call-up candidate in the depth edition. */
  academy?: true;
  [SQUAD_SOURCE_RECORD]?: string;
}

export interface OpeningPlayer {
  readonly name: string;
  readonly pos: Position;
  readonly birthDate: string;
  readonly rating?: number;
}
