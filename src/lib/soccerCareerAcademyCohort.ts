import { clubKeyOf } from '@/data/clubRivalries';
import { kLeagueMember } from '@/data/kLeague2026';
import { adjustClubsForYear } from './careerEras';
import { intlName } from './intlNames';
import { frenchAcademyPool } from './soccerCareerHistoricalLigue1';
import { italianAcademyPool } from './soccerCareerHistoricalSerieA';
import { academyHash } from './soccerCareerAcademy';
import { readSeasonDerbies } from './soccerCareerDerby';
import type { CareerState, ClubData, SeasonRecord } from './soccerCareerEngine';
import { playedLeagueOwnResults } from './soccerCareerPlayedLeague';
import { savedSeasonCompetitions } from './soccerSeasonCompetitions';

export type AcademyCohortChoice = 'trial' | 'showcase';
interface Peer { id: string; name: string; position: string }
interface Placement extends Peer { club: string | null; throughYear: number | null }
export interface AcademyCohortPreview { academy: string; trialClub: string; peers: [Peer, Peer] }
export interface AcademyCohortCancellation { year: number; trialClub: string; choice: AcademyCohortChoice }
export interface AcademyCohortReceipt {
  year: number;
  academy: string;
  trialClub: string;
  choice: AcademyCohortChoice;
  trainingGain: number;
  peers: [Placement, Placement];
}

const word = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
function validPeers(peers: unknown): peers is [Peer, Peer] {
  return Array.isArray(peers) && peers.length === 2 &&
    peers.every(p => p && word(p.id) && word(p.name) && word(p.position)) &&
    peers[0].id !== peers[1].id && peers[0].name !== peers[1].name;
}

export function bookedAcademyCohort(career: CareerState): AcademyCohortPreview | null {
  const held = career.academyCohortBooking;
  return (career.academyCohortChoice === 'trial' || career.academyCohortChoice === 'showcase') && held &&
    word(held.academy) && word(held.trialClub) && held.academy !== held.trialClub && validPeers(held.peers) ? held : null;
}

export function academyCohortPreview(career: CareerState, clubs: ClubData[]): AcademyCohortPreview | null {
  if (career.phase !== 'youth' || career.age !== 16 || career.retired) return null;
  const opening = career.seasons[0];
  const academy = career.academyClubName ?? career.currentClub.replace(/ Youth$/, '');
  if (!opening || opening.type !== 'youth' || !academy || !Number.isSafeInteger(opening.year)) return null;
  const year = career.seasons[career.seasons.length - 1].year + 1;
  const market = adjustClubsForYear(clubs, year);
  const pool = (career.frenchAcademyYear ? frenchAcademyPool(career, market) : italianAcademyPool(career, market)).filter(c => {
    const member = kLeagueMember(c.name);
    return !member?.accessHeld && (member?.gameSince === undefined || member.gameSince <= year);
  });
  const parent = pool.find(c => c.name === academy);
  if (!parent) return null;
  const hosts = pool.filter(c => c.country === parent.country && c.name !== parent.name && c.tier >= 2)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (!hosts.length) return null;
  const booked = bookedAcademyCohort(career);
  if (career.academyCohortChoice) return booked && booked.academy === academy && hosts.some(c => c.name === booked.trialClub) ? booked : null;
  const seed = academyHash(JSON.stringify([career.playerName, career.nationality, career.position, academy, opening.year]));
  const peer = (index: number, position: string, taken: string[]): Peer => {
    let offset = seed % 10000 + index;
    while (taken.includes(intlName(parent.country, offset))) offset++;
    return { id: 'academy-' + seed.toString(36) + '-' + index, name: intlName(parent.country, offset), position };
  };
  const first = peer(0, career.position, [career.playerName]);
  const second = peer(1, career.position === 'CM' ? 'CB' : 'CM', [career.playerName, first.name]);
  return { academy, trialClub: hosts[seed % hosts.length].name, peers: [first, second] };
}

export function withAcademyCohortChoice(career: CareerState, clubs: ClubData[], choice: AcademyCohortChoice | null): CareerState {
  if (career.phase !== 'youth' || career.retired || career.age !== 16) return career;
  if (choice === null) {
    if (!career.academyCohortChoice) return career;
    const next = { ...career };
    delete next.academyCohortChoice;
    delete next.academyCohortBooking;
    return next;
  }
  if ((choice !== 'trial' && choice !== 'showcase') || career.academyCohortChoice === choice) return career;
  const booking = bookedAcademyCohort(career) ?? academyCohortPreview(career, clubs);
  return booking ? { ...career, academyCohortChoice: choice, academyCohortBooking: booking } : career;
}

export function settleAcademyCohort(preview: AcademyCohortPreview, choice: AcademyCohortChoice, year: number, trainingGain: number): AcademyCohortReceipt {
  const [partner, captain] = preview.peers;
  return {
    year, academy: preview.academy, trialClub: preview.trialClub, choice, trainingGain,
    peers: [
      { ...partner, club: choice === 'showcase' ? preview.trialClub : null, throughYear: choice === 'showcase' ? year + 2 : null },
      { ...captain, club: preview.academy, throughYear: year + 2 },
    ],
  };
}

export function readAcademyCohort(career: Pick<CareerState, 'seasons'>): AcademyCohortReceipt | null {
  const row = career.seasons.find(s => s.type === 'youth' && s.academyCohort);
  const r = row?.academyCohort;
  if (!r || !row || !Number.isSafeInteger(r.year) || r.year !== row.year ||
    (r.choice !== 'trial' && r.choice !== 'showcase') || typeof r.academy !== 'string' || !r.academy ||
    typeof r.trialClub !== 'string' || !r.trialClub || r.trialClub === r.academy ||
    (r.trainingGain !== 0 && (r.trainingGain !== 1 || r.choice !== 'showcase')) ||
    !validPeers(r.peers) || !r.peers.every(p => p.club === null ? p.throughYear === null : p.throughYear === r.year + 2) ||
    r.peers[0].club !== (r.choice === 'showcase' ? r.trialClub : null) || r.peers[1].club !== r.academy) return null;
  return r;
}

export function readAcademyCohortCancellation(career: Pick<CareerState, 'seasons'>): AcademyCohortCancellation | null {
  const row = career.seasons.find(s => s.type === 'youth' && s.academyCohortCancellation);
  const r = row?.academyCohortCancellation;
  return r && r.year === row?.year && Number.isSafeInteger(r.year) && word(r.trialClub) &&
    (r.choice === 'showcase' || r.choice === 'trial') ? r : null;
}

interface Reunion { peerId: string; name: string; club: string; year: number; kind: 'teammate' | 'opponent'; competition?: string }

function recordedOpponent(career: CareerState, row: SeasonRecord, club: string): string | undefined {
  const sameClub = (name: string | null) => name !== null && clubKeyOf(name) === clubKeyOf(club);
  const cup = savedSeasonCompetitions(career, row).find(c => c.matches.some(m => sameClub(m.opponent) && m.goalsFor !== null && m.goalsAgainst !== null));
  if (cup) return cup.name;
  const derby = readSeasonDerbies(row).find(d => sameClub(d.rival) && d.meetings.length);
  if (derby) return derby.name;
  const held = row.playedLeague;
  if (!held || held.club !== row.club || held.year !== row.year) return undefined;
  return playedLeagueOwnResults(held).some(m => sameClub(m.home === row.club ? m.away : m.home)) ? held.league : undefined;
}

export function academyCohortReunions(career: CareerState): Reunion[] {
  const receipt = readAcademyCohort(career);
  if (!receipt) return [];
  const results: Reunion[] = [];
  for (const season of career.seasons) {
    if (season.type !== 'playing' || season.year <= receipt.year || season.year > receipt.year + 2) continue;
    for (const peer of receipt.peers) {
      if (!peer.club || results.some(r => r.year === season.year && r.peerId === peer.id)) continue;
      const base = { peerId: peer.id, name: peer.name, club: peer.club, year: season.year };
      if (clubKeyOf(season.club) === clubKeyOf(peer.club)) results.push({ ...base, kind: 'teammate' });
      else {
        const competition = recordedOpponent(career, season, peer.club);
        if (competition) results.push({ ...base, kind: 'opponent', competition });
      }
    }
  }
  return results;
}
