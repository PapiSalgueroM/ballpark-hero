import type { CareerState, CustomClubSpec } from './clubManager';
import type { Membership } from './clubManagerMembership';
import { bookSalt } from './clubManagerLeagueBook';

// Return the real club to the division earned by the manager. During the
// season the created club is the actual participant in every competition.
export function returnEnglishSlot(fields: Membership, club: CustomClubSpec): Membership {
  return Object.fromEntries(Object.entries(fields).map(([id, names]) => [
    id, names.map(name => name === club.name ? club.replacedClub : name),
  ]));
}

// The inheriting manager needs a consistent snapshot for the active draw.
// Keep completed seasons, personal history, assessments and player IDs intact.
export function restoreAppointmentSlot(state: CareerState): CareerState {
  const club = state.customClub;
  if (!club || (!club.foundingEnglishLeague && !club.foundingItalianLeague && state.historicalSpanishCalendar !== 1 && state.historicalSpanishWorld !== 1
    && state.historicalItalianCalendar !== 1 && state.historicalItalianWorld !== 1)) return state;
  if (club.foundingEnglishLeague && !state.leagueOverrides) return state;
  const replace = (name: string) => name === club.name ? club.replacedClub : name;
  const { leagueId } = club;
  const leagueClubs = state.leagueClubs.map(replace);
  const results = state.pairResults?.[leagueId];
  const cup = state.domesticCupScorers;
  const book = state.leagueBook;
  const savedBook = book?.s === leagueId + '|' + bookSalt(state.leagueClubs);
  return {
    ...state, clubName: club.replacedClub, customClub: undefined,
    leagueOverrides: state.leagueOverrides && returnEnglishSlot(state.leagueOverrides, club),
    leagueClubs, table: state.table.map(row => ({ ...row, club: replace(row.club) })),
    leagueBook: savedBook ? { ...book, s: leagueId + '|' + bookSalt(leagueClubs) } : undefined,
    departedLeagueLines: state.departedLeagueLines?.map(p => ({ ...p, club: replace(p.club) })),
    pairResults: results ? {
      ...state.pairResults,
      [leagueId]: Object.fromEntries(Object.entries(results).map(([k, score]) => [k.split('|').map(replace).join('|'), score])),
    } : state.pairResults,
    clubForm: state.clubForm && Object.fromEntries(Object.entries(state.clubForm).map(([key, form]) => [replace(key), form])),
    cupBracket: state.cupBracket?.map(t => ({ ...t, home: replace(t.home), away: replace(t.away),
      winner: t.winner && replace(t.winner) })),
    domesticCupScorers: cup && { ...cup, players: cup.players.map(p => {
      const row: typeof p = [...p];
      row[2] = replace(p[2]);
      return row;
    }) },
  };
}
