/* Round 1320: CFB Dynasty's binding for the athletic director
   (src/lib/collegeSeat.ts through src/lib/collegeSeatBind.ts). Football only:
   it imports the football engine and nothing of basketball's.

   The view reads each program's roster strength off the engine (cfbStrength,
   what the ask ranks), its editorial prestige (what the market tiers), its
   record, the national champions on record (natties) and his place in the
   engine's own rankings. The field size follows the season, and
   the bracket the seat grades is the Playoff alone: the conference title games
   are never in it. */

import {
  CFB_ROUNDS, CFB_SCHOOLS, cfbRankings, cfbStrength, cfbPlayoffSize,
  type CfbPlayoffGame, type CfbState,
} from '@/lib/cfbDynasty';
import type { CollegeSeatBinding } from '@/lib/collegeSeatBind';

/** The opening season's Playoff field. The current season uses the view below. */
export const CFB_SEAT_FIELD = 12;

export const cfbSeatBinding: CollegeSeatBinding<CfbState, { bracket: CfbPlayoffGame[] }> = {
  sport: 'cfb',
  fieldSize: CFB_SEAT_FIELD,
  view: st => ({
    sport: 'cfb',
    season: st.season,
    round: st.round,
    rounds: CFB_ROUNDS,
    myTeam: st.myTeam,
    programs: CFB_SCHOOLS.map(s => {
      const t = st.teams[s.id];
      const row = { id: s.id, name: s.name, strength: t ? cfbStrength(t) : 0, prestige: s.prestige, wins: t?.wins ?? 0, losses: t?.losses ?? 0 };
      /* Round 1554: on the slate the Group of Five plays mostly power schools (COLLEGE_SLATE_EASE). */
      return s.conf === 'G5' ? { ...row, hardSlate: true } : row;
    }),
    champions: st.natties,
    place: cfbRankings(st).findIndex(t => t.id === st.myTeam) + 1,
    fieldSize: cfbPlayoffSize(st),
    /* Round 1554: the season under way plays the slate once it has one (or is about to build it at
       kickoff); otherwise the next season is the first, since every dynasty has the slate from then. */
    slateFrom: st.format || (st.depth && st.round === 1) ? st.season : st.season + 1,
  }),
  bracketOf: recap => recap.bracket,
};
