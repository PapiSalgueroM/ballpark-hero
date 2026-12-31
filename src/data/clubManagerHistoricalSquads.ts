import { FRANCE_2005, franceEstimates05, franceLoans05, withFrance05 } from './clubManagerFrance2005';
import { BUNDESLIGA_2005, bundesligaEstimates05, bundesligaLoans05, lamprecht05, pantelic05, withBundesliga05 } from './clubManagerBundesliga2005';
import { ITALY_2005, italyEstimates05, italyLoans05, rodolpho05, withItaly05 } from './clubManagerItaly2005';
import { SIENA_2005, bachini05, cozza05, siena05, sienaLoans05, withSiena05 } from './clubManagerSiena2005';
import { MESSINA_2005, messina05, messinaLoans05, withMessina05 } from './clubManagerMessina2005';
import { BAYER_2005, bayer05, bayerLoans05, withBayer05 } from './clubManagerLeverkusen2005';
import { EMPOLI_2005, empoli05, empoliLoans05, withEmpoli05 } from './clubManagerEmpoli2005';
import { ASCOLI_2005, aguilar05, ascoli05, ascoliSummerLoans05, withAscoli05 } from './clubManagerAscoli2005';
import { RACING_2005, antonito05, racing05, withRacing05 } from './clubManagerRacing2005';
import { GETAFE_2005, gavilan05, getafe05, getafeMoves05, withGetafe05 } from './clubManagerGetafe2005';
import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';
import { DEFENCES_2005, backLineClub05, estimatedBackLine05, loans05, withBackLines05 } from './clubManagerBackLines2005';
import { WEST_HAM_2005, westHam05, westHamLoans05, withWestHam05 } from './clubManagerWestHam2005';
import { KAISERSLAUTERN_2005, kaiserslautern05, withKaiserslautern05 } from './clubManagerKaiserslautern2005';
import { TREVISO_2005, treviso05, trevisoLoans05, withTreviso05 } from './clubManagerTreviso2005';
import { ALAVES_2005, alaves05, linkedLoans05, withAlaves05 } from './clubManagerAlaves2005';
import { NANCY_2005, nancy05, withNancy05 } from './clubManagerNancy2005';
import { CADIZ_2005, cadiz05, cadizLoans05, withCadiz05 } from './clubManagerCadiz2005';
import { TROYES_2005, troyesEstimates05, troyesLoans05, withTroyes05 } from './clubManagerTroyes2005';
import { FRANCE_2010, promotedEstimates10, withPromotedFrance10 } from './clubManagerFrance2010';
import { TOULOUSE_2010, estimatesToulouse10, withToulouse10 } from './clubManagerToulouse2010';
import { SOCHAUX_2010, estimatesSochaux10, withSochaux10 } from './clubManagerSochaux2010';
import { MAINZ_2010 } from './clubManagerMainz2010';
import { BUNDESLIGA_2010, estimatesGerman10, german10, withGerman10 } from './clubManagerBundesliga2010';
import { BARI_2010, estimatesBari10, withBari10 } from './clubManagerBari2010';
import { BOLOGNA_2010, withBologna10, estimatesBologna10 } from './clubManagerBologna2010';
import { TRANSFERS_2010, transferClubs10, withTransfers10 } from './clubManagerTransfers2010';
import { UDINESE_2010, withUdinese10, italianChanges10, estimatesItaly10 } from './clubManagerUdinese2010';
import { SPAIN_2010, withSpain10, spanishChanges10, estimatesSpain10 } from './clubManagerSpain2010';
import { SUNDERLAND_2010, withSunderland10, estimatesSun10 } from './clubManagerSunderland2010';
import { BLACKPOOL_2010, withBlackpool10, estimatesPool10 } from './clubManagerBlackpool2010';
import { CESENA_2010, withCesena10, estimatesCesena10 } from './clubManagerCesena2010';
import { BRESCIA_2010, withBrescia10, estimatesBrescia10 } from './clubManagerBrescia2010';
import { DEFENCES_2010, backLineClub10, estimatedPlayers10, withBackLines10 } from './clubManagerBackLines2010';
import { LAS_PALMAS_2015, withLasPalmas15 } from './clubManagerLasPalmas2015';
import { DARMSTADT_2015, withDarmstadt15 } from './clubManagerDarmstadt2015';
import { ENGLAND_2015, englishClub15, withEngland15 } from './clubManagerEngland2015';
import { FRANCE_2015, frenchClub15, frenchLoans15, withFrance15 } from './clubManagerFrance2015';
import { DEFENCES_2015, backLineClub15, withBackLines15 } from './clubManagerBackLines2015';
import { DEFENCES_2020 } from './clubManagerLoans2020';
import { isSquads20, revisedClub20, squads20, type Squads20 } from './clubManagerDefenders2020';

// The original edition has no marker. Keep all prior 2020 formats on disk.
export const SEPT_2005 = 200509;
export const SEPT_2010 = 201009;
export const SEPT_2015 = 201509;
type BundesligaEdition05 = typeof BUNDESLIGA_2005 | typeof FRANCE_2005;
type ItalyEdition05 = typeof ITALY_2005 | BundesligaEdition05;
type SienaEdition05 = typeof SIENA_2005 | ItalyEdition05;
type MessinaEdition05 = typeof MESSINA_2005 | SienaEdition05;
type BayerEdition05 = typeof BAYER_2005 | MessinaEdition05;
type BackLineEdition10 = typeof DEFENCES_2010 | typeof BRESCIA_2010 | typeof CESENA_2010 | typeof BLACKPOOL_2010 | typeof SUNDERLAND_2010 | typeof SPAIN_2010 | typeof UDINESE_2010 | typeof TRANSFERS_2010 | typeof BOLOGNA_2010 | typeof BARI_2010 | typeof BUNDESLIGA_2010 | typeof MAINZ_2010 | typeof SOCHAUX_2010 | typeof TOULOUSE_2010 | typeof FRANCE_2010;
export function hasFrance10(revision?: Revision) {
  return revision === FRANCE_2010;
}
export function hasToulouse10(revision?: Revision) {
  return revision === TOULOUSE_2010 || hasFrance10(revision);
}
export function hasSochaux10(revision?: Revision) {
  return revision === SOCHAUX_2010 || hasToulouse10(revision);
}
export function hasMainz10(revision?: Revision) {
  return revision === MAINZ_2010 || hasSochaux10(revision);
}
export function hasGerman10(revision?: Revision) {
  return revision === BUNDESLIGA_2010 || hasMainz10(revision);
}
export function hasBari10(revision?: Revision) {
  return revision === BARI_2010 || hasGerman10(revision);
}
export function hasBologna10(revision?: Revision) {
  return revision === BOLOGNA_2010 || hasBari10(revision);
}
export function hasTransfers10(revision?: Revision) {
  return revision === TRANSFERS_2010 || hasBologna10(revision);
}
export function hasUdinese10(revision?: Revision) {
  return revision === UDINESE_2010 || hasTransfers10(revision);
}
export function hasSpain10(revision?: Revision) {
  return revision === SPAIN_2010 || hasUdinese10(revision);
}
export function hasSunderland10(revision?: Revision) {
  return revision === SUNDERLAND_2010 || hasSpain10(revision);
}
export function hasBlackpool10(revision?: Revision) {
  return revision === BLACKPOOL_2010 || hasSunderland10(revision);
}
export function hasCesena10(revision?: Revision) {
  return revision === CESENA_2010 || hasBlackpool10(revision);
}
export function hasBrescia10(revision?: Revision) {
  return revision === BRESCIA_2010 || hasCesena10(revision);
}
export function hasBackLines10(revision?: Revision): revision is BackLineEdition10 {
  return revision === DEFENCES_2010 || hasBrescia10(revision);
}

export type Archive = typeof SEPT_2005 | typeof DEFENCES_2005 | typeof TROYES_2005 | typeof CADIZ_2005 | typeof NANCY_2005 | typeof ALAVES_2005 | typeof TREVISO_2005 | typeof KAISERSLAUTERN_2005 | typeof WEST_HAM_2005 | typeof GETAFE_2005 | typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 | typeof SEPT_2010 | BackLineEdition10 | typeof SEPT_2015 | typeof DEFENCES_2015 | typeof FRANCE_2015 | typeof ENGLAND_2015 | typeof DARMSTADT_2015 | typeof LAS_PALMAS_2015;
export type Revision = Squads20 | Archive;

export function latestSquads(era: string): Revision | undefined {
  if (era === 'era2005') return FRANCE_2005;
  if (era === 'era2010') return FRANCE_2010;
  if (era === 'era2015') return LAS_PALMAS_2015;
  if (era === 'era2020') return DEFENCES_2020;
}

export function squadRevision(s?: { roster2020?: Squads20; historicalRoster?: Archive }) {
  return s?.historicalRoster ?? s?.roster2020;
}

export function hasBundesliga05(revision?: Revision): revision is BundesligaEdition05 {
  return revision === BUNDESLIGA_2005 || revision === FRANCE_2005;
}

export function hasItaly05(revision?: Revision): revision is ItalyEdition05 {
  return revision === ITALY_2005 || hasBundesliga05(revision);
}

export function hasSiena05(revision?: Revision): revision is SienaEdition05 {
  return revision === SIENA_2005 || hasItaly05(revision);
}

export function hasMessina05(revision?: Revision): revision is MessinaEdition05 {
  return revision === MESSINA_2005 || hasSiena05(revision);
}

export function hasBayer05(revision?: Revision): revision is BayerEdition05 {
  return revision === BAYER_2005 || hasMessina05(revision);
}

export function hasEmpoli05(revision?: Revision): revision is typeof EMPOLI_2005 | BayerEdition05 {
  return revision === EMPOLI_2005 || hasBayer05(revision);
}

export function hasAscoli05(revision?: Revision): revision is typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === ASCOLI_2005 || hasEmpoli05(revision);
}

export function hasRacing05(revision?: Revision): revision is typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === RACING_2005 || hasAscoli05(revision);
}

export function hasGetafe05(revision?: Revision): revision is typeof GETAFE_2005 | typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === GETAFE_2005 || hasRacing05(revision);
}

export function hasWestHam05(revision?: Revision): revision is typeof WEST_HAM_2005 | typeof GETAFE_2005 | typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === WEST_HAM_2005 || hasGetafe05(revision);
}

export function hasKaiserslautern05(revision?: Revision): revision is typeof KAISERSLAUTERN_2005 | typeof WEST_HAM_2005 | typeof GETAFE_2005 | typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === KAISERSLAUTERN_2005 || hasWestHam05(revision);
}

export function hasTreviso05(revision?: Revision): revision is typeof TREVISO_2005 | typeof KAISERSLAUTERN_2005 | typeof WEST_HAM_2005 | typeof GETAFE_2005 | typeof RACING_2005 | typeof ASCOLI_2005 | typeof EMPOLI_2005 | BayerEdition05 {
  return revision === TREVISO_2005 || hasKaiserslautern05(revision);
}

export function hasDarmstadt15(revision?: Revision): revision is typeof DARMSTADT_2015 | typeof LAS_PALMAS_2015 {
  return revision === DARMSTADT_2015 || revision === LAS_PALMAS_2015;
}

export function hasEngland15(revision?: Revision): revision is typeof ENGLAND_2015 | typeof DARMSTADT_2015 | typeof LAS_PALMAS_2015 {
  return revision === ENGLAND_2015 || hasDarmstadt15(revision);
}

export function hasFrance15(revision?: Revision): revision is typeof FRANCE_2015 | typeof ENGLAND_2015 | typeof DARMSTADT_2015 | typeof LAS_PALMAS_2015 {
  return revision === FRANCE_2015 || hasEngland15(revision);
}

export function hasBackLines15(revision?: Revision): revision is typeof DEFENCES_2015 | typeof FRANCE_2015 | typeof ENGLAND_2015 | typeof DARMSTADT_2015 | typeof LAS_PALMAS_2015 {
  return revision === DEFENCES_2015 || hasFrance15(revision);
}

/** These clubs replaced their original thin squads in different 2015 editions.
 * Keep the opening card and loan host coverage on the same saved revision. */
export function completedOpening15(club: string, revision?: Revision) {
  return (revision === LAS_PALMAS_2015 && club === 'Las Palmas')
    || (hasDarmstadt15(revision) && club === 'Darmstadt')
    || (hasFrance15(revision) && frenchClub15(club));
}

export function revisionFor(era: string | undefined, revision?: Revision): Revision | undefined {
  if (era === 'era2020' && isSquads20(revision)) return revision;
  if (era === 'era2005' && (revision === SEPT_2005 || revision === DEFENCES_2005 || revision === TROYES_2005 || revision === CADIZ_2005 || revision === NANCY_2005 || revision === ALAVES_2005 || hasTreviso05(revision))) return revision;
  if (era === 'era2010' && (revision === SEPT_2010 || hasBackLines10(revision))) return revision;
  if (era === 'era2015' && (revision === SEPT_2015 || hasBackLines15(revision))) return revision;
}

// https://www.kaggle.com/datasets/davidcariboo/player-scores/versions/679
// Match appearances and starting lineups by player and match club ID.
// The valuation's current_club_id can point to a later employer.
// ID, name, country, birth year, first-team value in thousands of euros.
// Values on 1 July (Italy) and 6 June (France). All birthdays after 1 January.
type Defender = readonly [number, string, string, number, number | null];
// ESPN team 6833 and 113 starters, 2010-11. Player IDs below are ESPN.
// Check permanent spells against ewenme/transfers, 2009 to 2012.
// Rodri = valuation ID 8163, 20 Aug 2010. Null means no quoted price.
const defenders2010: Readonly<Record<string, readonly Defender[]>> = {
  'Hércules': [
    [21934, 'Noé Pamarot', 'France', 1979, null],
    [68383, 'Abraham Paz', 'Spain', 1979, null],
    [36911, 'Sergio Rodri', 'Spain', 1984, 2000],
  ],
  Lecce: [
    [118518, 'Stefano Ferrario', 'Italy', 1985, null],
    [14130, 'Fabiano Medina', 'Brazil', 1982, null],
  ],
};

export const defenders2015: Readonly<Record<string, readonly Defender[]>> = {
  Atalanta: [
    [22093, 'Guglielmo Stendardo', 'Italy', 1981, 500],
    [34198, 'Andrea Masiello', 'Italy', 1986, 800],
  ],
  'Hellas Verona': [
    [2904, 'Rafa Márquez', 'Mexico', 1979, 500],
    [9850, 'Vangelis Moras', 'Greece', 1981, 600],
  ],
  Montpellier: [
    [22386, 'Daniel Congré', 'France', 1985, 2000],
    [4811, 'Hilton', 'Brazil', 1977, 250],
  ],
};

// ESPN event rosters, 2005-06. IDs refer to the individuals, positions and
// moves checked against the summer transfer lists (see SOCCER-ACCEPTANCE).
// Reuse existing records for transfers within the 98 clubs. Henchoz has a
// 2005 Celtic valuation in USD. Canini has a July quote in EUR (ID 19438).
// For the others use the same peer estimate as 2010, widening the age band
// for small samples. Never substitute a later season's valuation.
type Value = { estimatedGbpM: number } | { usd: number };
type Addition = readonly [number, string, string, number, Value];
const additions05: Readonly<Record<string, readonly Addition[]>> = {
  'Wigan Athletic': [[7938, 'Stéphane Henchoz', 'Switzerland', 1974, { usd: 4_000_000 }]],
  Osasuna: [
    [28541, 'Carlos Cuéllar', 'Spain', 1981, { estimatedGbpM: 1 }],
    [44677, 'Miguel Flaño', 'Spain', 1984, { estimatedGbpM: 1 }],
  ],
  Livorno: [
    [28447, 'Alessandro Grandoni', 'Italy', 1977, { estimatedGbpM: 2.3 }],
    [24381, 'Jorge Vargas', 'Chile', 1976, { estimatedGbpM: 2.3 }],
  ],
  Cagliari: [
    [44703, 'Michele Canini', 'Italy', 1985, { usd: usdOfEur(350_000) }],
    [24406, 'Francesco Bega', 'Italy', 1974, { estimatedGbpM: 0.8 }],
  ],
  Duisburg: [
    [22709, 'Uwe Möhrle', 'Germany', 1979, { estimatedGbpM: 0.8 }],
    [10672, 'Marino Biliškov', 'Croatia', 1976, { estimatedGbpM: 1 }],
  ],
};
const moves05 = [
  ['Portsmouth', 'Wigan Athletic', 'Arjan de Zeeuw'],
  ['Newcastle', 'Portsmouth', "Andrew O'Brien"],
  ['Newcastle', 'Aston Villa', 'Aaron Hughes'],
] as const;

function squads05(base: Record<string, BakedPlayer[]>) {
  const out = { ...base };
  const byValue = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  for (const [from, to, name] of moves05) {
    const player = out[from].find(p => p.n === name);
    if (!player || out[to].some(p => p.n === name)) throw new Error('Check the 2005 transfer for ' + name);
    out[from] = out[from].filter(p => p !== player);
    out[to] = [...out[to], player].sort(byValue);
  }
  for (const [club, rows] of Object.entries(additions05)) {
    const extra = rows.map(([, n, nation, year, price]) => {
      const usd = 'usd' in price ? price.usd : price.estimatedGbpM * 1e6 / .75;
      return { n, nation, p: 'CB' as const, a: 2004 - year, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...out[club], ...extra].sort(byValue);
  }
  return out;
}

function otherEstimates05(club: string) {
  if (club === 'West Ham') return westHam05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Kaiserslautern') return kaiserslautern05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Treviso') return treviso05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Mallorca') return ['Víctor Casadesús'];
  if (club === 'Alavés') return alaves05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Nancy') return nancy05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Cádiz') return cadiz05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  if (club === 'Troyes') return troyesEstimates05();
  if (!Object.prototype.hasOwnProperty.call(additions05, club)) return [];
  return additions05[club].filter(row => 'estimatedGbpM' in row[4]).map(row => row[1]);
}

// Only the current edition has this combination of prices and playing
// registrations. Don't infer a previous save's terms from these rows.
export const septemberLoans05 = [...loans05, ...troyesLoans05, ...cadizLoans05, ...linkedLoans05];
function latestEstimates05(club: string, extra: string[], revision: Revision = FRANCE_2005) {
  if (revision === FRANCE_2005 && (club === 'AC Ajaccio' || club === 'Le Mans')) return franceEstimates05(club);
  if (hasBundesliga05(revision) && (club === 'Wolfsburg' || club === 'Hertha BSC')) return bundesligaEstimates05(club);
  if (hasItaly05(revision) && (club === 'Cagliari' || club === 'Livorno')) return italyEstimates05(club);
  if (hasSiena05(revision) && club === 'Siena') {
    return siena05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (hasMessina05(revision) && club === 'Messina') {
    return messina05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (hasBayer05(revision) && club === 'Bayer Leverkusen') {
    return bayer05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (hasEmpoli05(revision) && club === 'Empoli') {
    return empoli05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (hasAscoli05(revision) && club === 'Ascoli') {
    return ascoli05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (hasRacing05(revision) && club === antonito05.club) {
    return racing05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  }
  if (club === 'Getafe') return getafe05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
  return [...estimatedBackLine05(club), ...extra, ...getafeMoves05.filter(p => p.club === club).map(p => p.name)];
}

export function openingNotes05(club: string, revision?: Revision) {
  if (revision !== ALAVES_2005 && !hasTreviso05(revision)) return;
  const treviso = club === 'Treviso';
  const beforeUpdate = (treviso && revision === ALAVES_2005)
    || (club === 'Kaiserslautern' && !hasKaiserslautern05(revision))
    || (club === 'West Ham' && !hasWestHam05(revision));
  const extra = beforeUpdate ? [] : otherEstimates05(club);
  const estimates = new Set(hasGetafe05(revision) ? latestEstimates05(club, extra, revision)
    : [...estimatedBackLine05(club), ...extra]);
  const existing = treviso && hasTreviso05(revision) ? trevisoLoans05
    : hasSiena05(revision) && club === 'Siena' ? sienaLoans05
    : hasSiena05(revision) && club === cozza05.club ? [...septemberLoans05.filter(l => l.club === club), cozza05]
    : hasMessina05(revision) && club === 'Messina' ? messinaLoans05
    : hasBayer05(revision) && club === 'Bayer Leverkusen' ? bayerLoans05
    : hasEmpoli05(revision) && club === 'Empoli' ? empoliLoans05
    : hasAscoli05(revision) && club === 'Ascoli' ? [...ascoliSummerLoans05, aguilar05]
    : hasRacing05(revision) && club === antonito05.club ? [antonito05]
    : hasGetafe05(revision) && club === 'Getafe' ? [...loans05.filter(l => l.club === club), gavilan05]
    : hasWestHam05(revision) && club === 'West Ham' ? westHamLoans05.filter(loan => loan.club === club)
    : septemberLoans05.filter(loan => loan.club === club);
  const loans = revision === FRANCE_2005 && (club === 'AC Ajaccio' || club === 'Le Mans')
    ? franceLoans05.filter(l => l.club === club)
    : hasBundesliga05(revision) && (club === 'Wolfsburg' || club === 'Hertha BSC')
    ? bundesligaLoans05.filter(l => l.club === club)
    : hasItaly05(revision) ? [...existing, ...italyLoans05.filter(l => l.club === club)] : existing;
  return (p: BakedPlayer) => ({
    ...(revision === FRANCE_2005 && club === 'AC Ajaccio' && p.n === 'Martial Robin' && {
      note: 'Started 11 games in midfield. The left side is an estimate.',
    }),
    ...(hasBundesliga05(revision) && club === 'Wolfsburg' && p.n === lamprecht05.name && {
      note: 'Joins the first team on 1 Oct.',
    }),
    ...(hasBundesliga05(revision) && club === pantelic05.club && p.n === pantelic05.name && {
      note: 'Buy option based on the €2.6m summer deal. Loan ends 1 Jun.',
    }),
    ...(hasItaly05(revision) && club === rodolpho05.club && p.n === rodolpho05.name && {
      note: 'Back at Juventude on 31 Dec.',
    }),
    value: p.v,
    estimated: estimates.has(p.n),
    ...(hasSiena05(revision) && club === 'Siena' && p.n === bachini05.name && {
      note: 'Available from 15 Oct in this save.',
    }),
    ...(hasAscoli05(revision) && club === 'Ascoli' && (p.n === aguilar05.name || p.n === 'Pasquale Foggia') && {
      note: p.n === aguilar05.name ? 'Cleared in October. Back at Udinese on 4 Jan.'
        : 'Loan records differ. This save uses Empoli.',
    }),
    parent: loans.find(loan => loan.name === p.n && loan.age === p.a && loan.position === p.p)?.parent,
  });
}

export function estimatedDefenders(era: string, club: string) {
  if (era === 'era2010') {
    const promoted = promotedEstimates10(club);
    if (promoted) return promoted.join(', ');
    if (club === 'Toulouse') return estimatesToulouse10.join(', ');
    if (club === 'Sochaux') return estimatesSochaux10.join(', ');
    const german = estimatesGerman10(club);
    if (german) return german.join(', ');
    if (club === 'Bari') return estimatesBari10.join(', ');
    if (club === 'Bologna') return estimatesBologna10.join(', ');
    const italian = estimatesItaly10(club);
    if (italian) return italian.join(', ');
    const spanish = estimatesSpain10(club);
    if (spanish) return spanish.join(', ');
    if (club === 'Sunderland') return [...estimatesSun10].join(', ');
    if (club === 'Blackpool') return [...estimatesPool10].join(', ');
    if (club === 'Cesena') return [...estimatesCesena10].join(', ');
    if (club === 'Brescia') return [...estimatesBrescia10].join(', ');
    if (club === 'Hércules') return 'Pamarot and Paz';
    if (club === 'Lecce') return 'Ferrario and Fabiano Medina';
    return estimatedPlayers10(club);
  }
  if (era === 'era2005') {
    const names = latestEstimates05(club, otherEstimates05(club));
    return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  return '';
}

// Keep large estimate lists readable on the narrow club tiles. All
// three retained Cádiz players also have estimated prices.
export function estimateSummary(era: string, club: string) {
  if (era === 'era2010' && club === 'Chievo Verona') return '5 players, including Marcolini and Mandelli,';
  if (era === 'era2010' && club === 'Udinese') return 'Belardi, Corradi, Beleck and Morosini';
  if (era === 'era2010' && club === 'Racing Santander') return '8 players, including Ponce and Pinillos,';
  if (era === 'era2010' && club === 'Sporting Gijón') return '10 players, including Sangoy and Novo,';
  if (era === 'era2010' && club === 'Sunderland') return 'Adams, Cook and Reed';
  if (era === 'era2010' && club === 'Blackpool') return '17 players, including Gilks and Varney,';
  if (era === 'era2010' && club === 'Cesena') return '12 players, including Antonioli and Pellegrino,';
  if (era === 'era2010' && club === 'Brescia') return '11 players, including Sereni and Zoboli,';
  if (era === 'era2005' && club === 'AC Ajaccio') return '14 players, including Diawara and Ziani,';
  if (era === 'era2005' && club === 'Le Mans') return '14 players, including Bonnart and Bangoura,';
  if (era === 'era2005' && club === 'Wolfsburg') return '7 players, including Schnoor and Lamprecht,';
  if (era === 'era2005' && club === 'Hertha BSC') return '4 players, including Schmidt and Bieler,';
  if (era === 'era2005' && club === 'Cagliari') return '12 players, including Carini and Pisano,';
  if (era === 'era2005' && club === 'Livorno') return '16 players, including Lazetić and Galante,';
  if (era === 'era2005' && club === 'Siena') return '10 players, including Bachini and Paro,';
  if (era === 'era2005' && club === 'Messina') return '12 players, including Giampà and Muslimović,';
  if (era === 'era2005' && club === 'Bayer Leverkusen') return 'Four players, including Nowotny and Madouni,';
  if (era === 'era2005' && club === 'Empoli') return '15 players, including Buscè and Vannucchi,';
  if (era === 'era2005' && club === 'Ascoli') return '24 players, including Foggia and Fini,';
  if (era === 'era2005' && club === antonito05.club) return '13 players, including Vitolo and Felipe Melo,';
  if (era === 'era2005' && club === 'Getafe') return '12 players, including Cosmin Contra and Dani Güiza,';
  if (era === 'era2005' && club === 'West Ham') return '9 players, including Teddy Sheringham and Hayden Mullins,';
  if (era === 'era2005' && club === 'Kaiserslautern') return '12 players, including Carsten Jancker and Boubacar Sanogo,';
  if (era === 'era2005' && club === 'Treviso') return '20 players, including Dino Fava and Marco Mallus,';
  if (era === 'era2005' && club === 'Alavés') return '15 players, including Nenê and Edu Alonso,';
  if (era === 'era2005' && club === 'Nancy') {
    return 'everyone except Michaël Chrétien, Adrián Sarkisian, Benjamin Gavanon and Pascal Berenguer';
  }
  if (era === 'era2005' && club === 'Cádiz') {
    const originals = cadiz05.filter(row => 'from' in row).map(row => row.name);
    return 'everyone except ' + originals.join(' and ');
  }
  return estimatedDefenders(era, club);
}

export function revisedSellerFor(revision: Revision | undefined, club: string): boolean {
  if (!revision) return false;
  if (revision === FRANCE_2005) return franceLoans05.some(l => l.club === club || l.parent === club)
    || revisedSellerFor(BUNDESLIGA_2005, club);
  if (revision === BUNDESLIGA_2005) return club === 'Wolfsburg' || club === 'Hertha BSC'
    || revisedSellerFor(ITALY_2005, club);
  if (revision === ITALY_2005) return italyLoans05.some(l => l.club === club || l.parent === club)
    || revisedSellerFor(SIENA_2005, club);
  if (revision === SIENA_2005) return club === 'Siena' || club === cozza05.club || sienaLoans05.some(l => l.parent === club)
    || revisedSellerFor(MESSINA_2005, club);
  if (revision === MESSINA_2005) return club === 'Messina' || messinaLoans05.some(l => l.parent === club)
    || revisedSellerFor(BAYER_2005, club);
  if (revision === BAYER_2005) return club === 'Bayer Leverkusen' || bayerLoans05.some(l => l.parent === club)
    || revisedSellerFor(EMPOLI_2005, club);
  if (revision === EMPOLI_2005) return club === 'Empoli' || empoliLoans05.some(l => l.parent === club)
    || revisedSellerFor(ASCOLI_2005, club);
  if (revision === ASCOLI_2005) return club === 'Ascoli' || ascoliSummerLoans05.some(l => l.parent === club)
    || revisedSellerFor(RACING_2005, club);
  if (revision === RACING_2005) return ['Racing Santander', 'Espanyol', 'Birmingham City', 'Celta Vigo', 'Valencia', 'Atlético Madrid', 'Sevilla'].includes(club)
    || revisedSellerFor(GETAFE_2005, club);
  if (revision === GETAFE_2005) return ['Getafe', 'Valencia', 'Málaga', 'Atlético Madrid', 'Real Betis', 'Mallorca'].includes(club)
    || revisedSellerFor(WEST_HAM_2005, club);
  if (revision === WEST_HAM_2005) return ['West Ham', 'Coventry City', 'Manchester United', 'Charlton Athletic', 'Arsenal', 'Portsmouth', 'Racing Santander'].includes(club)
    || revisedSellerFor(KAISERSLAUTERN_2005, club);
  if (revision === KAISERSLAUTERN_2005) return club === 'Kaiserslautern' || club === 'Schalke 04' || revisedSellerFor(TREVISO_2005, club);
  if (revision === TREVISO_2005) return club === 'Treviso' || revisedSellerFor(ALAVES_2005, club);
  if (revision === ALAVES_2005) return ['Alavés', 'Mallorca', 'Celta Vigo', 'Osasuna', 'Barcelona'].includes(club)
    || revisedSellerFor(NANCY_2005, club);
  if (revision === NANCY_2005) return club === 'Nancy' || revisedSellerFor(CADIZ_2005, club);
  if (revision === CADIZ_2005) return ['Cádiz', 'Racing Santander', 'Real Betis', 'Valencia'].includes(club)
    || revisedSellerFor(TROYES_2005, club);
  if (revision === TROYES_2005) return revisedSellerFor(DEFENCES_2005, club);
  if (revision === DEFENCES_2005) return backLineClub05(club) || revisedSellerFor(SEPT_2005, club);
  if (revision === SEPT_2005) return Object.prototype.hasOwnProperty.call(additions05, club)
    || moves05.some(([from, to]) => club === from || club === to);
  if (isSquads20(revision)) return revisedClub20(revision, club);
  if (hasFrance10(revision)) return club === 'Brest' || club === 'Arles-Avignon' || revisedSellerFor(TOULOUSE_2010, club);
  if (hasToulouse10(revision)) return club === 'Toulouse' || revisedSellerFor(SOCHAUX_2010, club);
  if (hasSochaux10(revision)) return club === 'Sochaux' || revisedSellerFor(MAINZ_2010, club);
  if (hasGerman10(revision)) return !!german10[club] || revisedSellerFor(BARI_2010, club);
  if (revision === BARI_2010) return club === 'Bari' || revisedSellerFor(BOLOGNA_2010, club);
  if (revision === BOLOGNA_2010) return club === 'Bologna' || revisedSellerFor(TRANSFERS_2010, club);
  if (revision === TRANSFERS_2010) return transferClubs10.has(club) || revisedSellerFor(UDINESE_2010, club);
  if (revision === UDINESE_2010) return italianChanges10.includes(club) || revisedSellerFor(SPAIN_2010, club);
  if (revision === SPAIN_2010) return spanishChanges10.includes(club) || revisedSellerFor(SUNDERLAND_2010, club);
  if (revision === SUNDERLAND_2010) return ['Sunderland', 'Stoke City', 'Wigan Athletic', 'Manchester City'].includes(club)
    || revisedSellerFor(BLACKPOOL_2010, club);
  if (revision === BLACKPOOL_2010) return club === 'Blackpool' || revisedSellerFor(CESENA_2010, club);
  if (revision === CESENA_2010) return club === 'Cesena' || revisedSellerFor(BRESCIA_2010, club);
  if (revision === BRESCIA_2010) return club === 'Brescia' || revisedSellerFor(DEFENCES_2010, club);
  if (revision === DEFENCES_2010) return backLineClub10(club) || revisedSellerFor(SEPT_2010, club);
  if (revision === LAS_PALMAS_2015) return ['Las Palmas', 'Levante', 'Norwich City'].includes(club)
    || revisedSellerFor(DARMSTADT_2015, club);
  if (revision === DARMSTADT_2015) return club === 'Darmstadt' || club === 'Schalke 04' || revisedSellerFor(ENGLAND_2015, club);
  if (revision === ENGLAND_2015) return englishClub15(club) || revisedSellerFor(FRANCE_2015, club);
  if (revision === FRANCE_2015) return frenchClub15(club) || frenchLoans15.some(l => l.parent === club)
    || revisedSellerFor(DEFENCES_2015, club);
  if (revision === DEFENCES_2015 && backLineClub15(club)) return true;
  return Object.prototype.hasOwnProperty.call(revision === SEPT_2010 ? defenders2010 : defenders2015, club);
}

export function revisedSquads(base: Record<string, BakedPlayer[]>, revision: Revision): Record<string, BakedPlayer[]> {
  if (revision === FRANCE_2005) return withFrance05(revisedSquads(base, BUNDESLIGA_2005));
  if (revision === BUNDESLIGA_2005) return withBundesliga05(revisedSquads(base, ITALY_2005));
  if (revision === ITALY_2005) return withItaly05(revisedSquads(base, SIENA_2005));
  if (revision === SIENA_2005) return withSiena05(revisedSquads(base, MESSINA_2005));
  if (revision === MESSINA_2005) return withMessina05(revisedSquads(base, BAYER_2005));
  if (revision === BAYER_2005) return withBayer05(revisedSquads(base, EMPOLI_2005));
  if (revision === EMPOLI_2005) return withEmpoli05(revisedSquads(base, ASCOLI_2005));
  if (revision === ASCOLI_2005) return withAscoli05(revisedSquads(base, RACING_2005));
  if (revision === RACING_2005) return withRacing05(revisedSquads(base, GETAFE_2005));
  if (revision === GETAFE_2005) return withGetafe05(revisedSquads(base, WEST_HAM_2005));
  if (revision === WEST_HAM_2005) return withWestHam05(revisedSquads(base, KAISERSLAUTERN_2005));
  if (revision === KAISERSLAUTERN_2005) return withKaiserslautern05(revisedSquads(base, TREVISO_2005));
  if (revision === TREVISO_2005) return withTreviso05(revisedSquads(base, ALAVES_2005));
  if (revision === ALAVES_2005) return withAlaves05(revisedSquads(base, NANCY_2005));
  if (revision === NANCY_2005) return withNancy05(revisedSquads(base, CADIZ_2005));
  if (revision === CADIZ_2005) return withCadiz05(revisedSquads(base, TROYES_2005));
  if (revision === TROYES_2005) return withTroyes05(revisedSquads(base, DEFENCES_2005));
  if (revision === DEFENCES_2005) return withBackLines05(squads05(base));
  if (revision === SEPT_2005) return squads05(base);
  if (isSquads20(revision)) return squads20(base, revision);
  if (hasFrance10(revision)) return withPromotedFrance10(revisedSquads(base, TOULOUSE_2010));
  if (hasToulouse10(revision)) return withToulouse10(revisedSquads(base, SOCHAUX_2010));
  if (hasSochaux10(revision)) return withSochaux10(revisedSquads(base, MAINZ_2010));
  if (hasGerman10(revision)) return withGerman10(revisedSquads(base, BARI_2010));
  if (revision === BARI_2010) return withBari10(revisedSquads(base, BOLOGNA_2010));
  if (revision === BOLOGNA_2010) return withBologna10(revisedSquads(base, TRANSFERS_2010));
  if (revision === TRANSFERS_2010) return withTransfers10(revisedSquads(base, UDINESE_2010));
  if (revision === UDINESE_2010) return withUdinese10(revisedSquads(base, SPAIN_2010));
  if (revision === SPAIN_2010) return withSpain10(revisedSquads(base, SUNDERLAND_2010));
  if (revision === SUNDERLAND_2010) return withSunderland10(revisedSquads(base, BLACKPOOL_2010));
  if (revision === BLACKPOOL_2010) return withBlackpool10(revisedSquads(base, CESENA_2010));
  if (revision === CESENA_2010) return withCesena10(revisedSquads(base, BRESCIA_2010));
  if (revision === BRESCIA_2010) return withBrescia10(revisedSquads(base, DEFENCES_2010));
  if (revision === DEFENCES_2010) return withBackLines10(revisedSquads(base, SEPT_2010));
  if (revision === LAS_PALMAS_2015) return withLasPalmas15(revisedSquads(base, DARMSTADT_2015));
  if (revision === DARMSTADT_2015) return withDarmstadt15(revisedSquads(base, ENGLAND_2015));
  if (revision === ENGLAND_2015) return withEngland15(revisedSquads(base, FRANCE_2015));
  if (revision === FRANCE_2015) return withFrance15(revisedSquads(base, DEFENCES_2015));
  if (revision === DEFENCES_2015) return withBackLines15(revisedSquads(base, SEPT_2015));
  const out = { ...base };
  const early = revision === SEPT_2010;
  for (const [club, rows] of Object.entries(early ? defenders2010 : defenders2015)) {
    const extra = rows.map(([, n, nation, year, euros]) => {
      // 2010 only. Scale club median by peers' median CB to squad price
      // ratio, rounded to £0.1m. See clubManagerEraNationalities.test.ts.
      const usd = euros === null ? (club === 'Lecce' ? 1.5 : 2) * 1e6 / .75 : usdOfEur(euros * 1000);
      return { n, nation, p: 'CB' as const, a: (early ? 2009 : 2014) - year, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...base[club], ...extra].sort((a, b) => b.v - a.v);
  }
  return out;
}
