import { ERA_LEAGUES, historicalUclPlace } from '@/lib/clubManager';
import { germanChallengers } from '@/lib/clubManagerGermanMembership';
import { CM_ERA_CARDS } from '@/lib/clubManagerEraCards';
import { polanski10 } from '@/data/clubManagerMainz2010';
import { estimatesGerman10, germanLoans10 } from '@/data/clubManagerBundesliga2010';
import { bariLoans10, estimatesBari10, dAlessandro10, pulzetti10 } from '@/data/clubManagerBari2010';
import { bolognaLoans10, estimatesBologna10 } from '@/data/clubManagerBologna2010';
import { estimatesItaly10, italianLoans10 } from '@/data/clubManagerUdinese2010';
import { estimatesSpain10, racingLoans10, ponce10 } from '@/data/clubManagerSpain2010';
import { estimatesSun10, wearsideLoans10 } from '@/data/clubManagerSunderland2010';
import { estimatesPool10, varney10 } from '@/data/clubManagerBlackpool2010';
import { cesenaLoans10, estimatesCesena10, nagatomo10 } from '@/data/clubManagerCesena2010';
import { estimatesBrescia10 } from '@/data/clubManagerBrescia2010';
import { LAS_PALMAS_2015, lasPalmasLoans15 } from '@/data/clubManagerLasPalmas2015';
import { caldirola15, rajkovic15, platte15 } from '@/data/clubManagerDarmstadt2015';
import { gnabry15 } from '@/data/clubManagerEngland2015';
import { frenchClub15, frenchDetails15 } from '@/data/clubManagerFrance2015';
import { promotedEstimates10, promotedLoans10, promotedNote10 } from '@/data/clubManagerFrance2010';
import { estimatesToulouse10, toulouseLoans10, toulouseNote10 } from '@/data/clubManagerToulouse2010';
import { estimatesSochaux10 } from '@/data/clubManagerSochaux2010';
import { completedOpening15, hasDarmstadt15, hasEngland15, hasFrance15, hasFrance10, hasToulouse10, hasSochaux10, hasMainz10, hasGerman10, hasBari10, hasBologna10, hasUdinese10, hasSpain10, hasSunderland10, hasBlackpool10, hasCesena10, hasBrescia10, openingNotes05, type Revision } from '@/data/clubManagerHistoricalSquads';
import { eraRosters, eraRostersLoaded, HISTORIC_PARTIAL, historicGermanData, isHistoricEra } from '@/lib/clubManagerEras';
import { subsLeagueBase, subsRuleFor } from '@/lib/clubManagerSubsRule';

// scripts/bakeEra2020 uses the short name. Chievo Verona is a separate club.
function identity(club: string) {
  return club === 'Verona' ? 'Hellas Verona' : club;
}

/** Recorded league membership only. An edited world or another save can never change this list. */
export function clubEditions(club: string, includeSecondDivision = false) {
  const expected = identity(club);
  return CM_ERA_CARDS.flatMap(({ id, label, startYear }) => {
    if (!isHistoricEra(id)) return [];
    for (const league of ERA_LEAGUES[id] ?? []) {
      const name = league.clubs.find(c => identity(c) === expected);
      if (name) return [{ id, label, startYear, name, leagueId: league.id, league: league.name }];
    }
    if (includeSecondDivision && germanChallengers(startYear)?.includes(club)) {
      return [{ id, label, startYear, name: club, leagueId: 'zweite' + startYear, league: '2. Bundesliga' }];
    }
    return [];
  });
}

type Edition = ReturnType<typeof clubEditions>[number];

export function openingSnapshot(edition: Edition, revision?: Revision) {
  const { id, name, startYear, leagueId } = edition;
  if (!eraRostersLoaded(id) || !isHistoricEra(id)) return null;
  const second = leagueId === 'zweite' + startYear;
  const records = second ? historicGermanData?.germanSide(startYear, 0, name, 0) : eraRosters(id, revision)[name];
  if (!records?.length) return null;
  const notes = id === 'era2005' && !second ? openingNotes05(name, revision) : undefined;
  const complete15 = id === 'era2015' && completedOpening15(name, revision);
  const french = id === 'era2015' && hasFrance15(revision) && frenchClub15(name);
  const cesena = id === 'era2010' && hasCesena10(revision) && name === 'Cesena';
  const italian = id === 'era2010' && hasUdinese10(revision);
  const german = id === 'era2010' && hasGerman10(revision) && estimatesGerman10(name);
  const bari = italian && hasBari10(revision) && name === 'Bari';
  const bologna = italian && hasBologna10(revision) && name === 'Bologna';
  const promoted = id === 'era2010' && hasFrance10(revision) && promotedEstimates10(name);
  const toulouse = id === 'era2010' && hasToulouse10(revision) && name === 'Toulouse';
  const sochaux = id === 'era2010' && hasSochaux10(revision) && name === 'Sochaux';
  const estimates = promoted || (toulouse ? estimatesToulouse10 : sochaux ? estimatesSochaux10 : german || (bari ? estimatesBari10 : bologna ? estimatesBologna10 : italian && estimatesItaly10(name)));
  const germanLoans = hasMainz10(revision) ? [...germanLoans10, polanski10] : germanLoans10;
  const loans = promoted ? promotedLoans10.filter(l => l.club === name) : toulouse ? toulouseLoans10 : german ? germanLoans.filter(l => l.club === name) : bari ? [...bariLoans10, ...italianLoans10.filter(l => l.club === name)] : bologna ? bolognaLoans10 : italian ? italianLoans10.filter(l => l.club === name) : [];
  const spanish = id === 'era2010' && hasSpain10(revision) && estimatesSpain10(name);
  const sunderland = id === 'era2010' && hasSunderland10(revision) && name === 'Sunderland';
  const blackpool = id === 'era2010' && hasBlackpool10(revision) && name === 'Blackpool';
  const september = id === 'era2015' && hasDarmstadt15(revision);
  const lasPalmasParents = id === 'era2015' && revision === LAS_PALMAS_2015 && name === 'Las Palmas'
    ? new Map(lasPalmasLoans15.map(loan => [loan.name, loan.parent])) : undefined;
  const opening = september && name === 'Darmstadt' ? records.filter(p => p.n !== rajkovic15.name) : records;
  const players = opening.map(p => ({
    name: p.n, position: p.p, age: p.a, rating: p.r, ...(notes && { details: notes(p) }),
    ...(lasPalmasParents?.has(p.n) && {
      details: { parent: lasPalmasParents.get(p.n),
        estimated: false, value: p.v, note: 'Loan ends on 30 June 2016.' },
    }),
    ...(french && { details: frenchDetails15(name, p) }),
    ...(september && name === caldirola15.club && p.n === caldirola15.name && {
      details: { parent: caldirola15.parent, estimated: false, value: p.v, note: 'Back to Werder Bremen on 30 June 2016.' },
    }),
    ...(september && name === platte15.parent && p.n === platte15.name && {
      details: { estimated: false, value: p.v, note: 'Joins Darmstadt on loan from 1 February 2016 to 30 June 2017.' },
    }),
    ...(id === 'era2015' && hasEngland15(revision) && name === gnabry15.club && p.n === gnabry15.name && {
      details: { parent: gnabry15.parent, estimated: false, value: p.v, note: 'Back to Arsenal on 1 February 2016.' },
    }),
    ...((estimates || loans.some(l => l.name === p.n)) && {
      details: { estimated: !!estimates && estimates.includes(p.n), value: p.v,
        parent: toulouse && p.n === 'Adrián Gunino' ? undefined : loans.find(l => l.name === p.n)?.parent,
        note: promoted ? promotedNote10(p.n) : toulouse ? toulouseNote10(p.n) : german && hasMainz10(revision) && p.n === polanski10.name
          ? 'A permanent deal is planned for 5 November. You can call it off in Contracts.'
          : german && loans.some(l => l.name === p.n && l.endDate === '2012-06-30') ? 'Here on loan until 30 June 2012.'
          : bari && p.n === dAlessandro10.name ? 'Loan ends on 30 January.'
          : bari && p.n === pulzetti10.name ? 'A January swap is planned. You can call it off in Contracts.'
          : p.n === 'Jaime Romero' ? 'Back after this season.'
          : loans.some(l => l.name === p.n) ? 'Loan ends on 30 June.' : undefined },
    }),
    ...(spanish && {
      details: { estimated: spanish.includes(p.n), value: p.v,
        parent: racingLoans10.find(l => l.name === p.n)?.parent,
        note: p.n === ponce10.name ? 'Loan ends on 31 Dec.'
          : racingLoans10.some(l => l.name === p.n) ? 'Loan ends on 30 June.' : undefined },
    }),
    ...(sunderland && {
      details: { estimated: estimatesSun10.has(p.n), value: p.v,
        parent: wearsideLoans10.find(l => l.name === p.n)?.parent,
        note: wearsideLoans10.some(l => l.name === p.n) ? 'Loan ends on 31 May.' : undefined },
    }),
    ...(blackpool && {
      details: { estimated: estimatesPool10.has(p.n), value: p.v,
        parent: p.n === varney10.name ? varney10.parent : undefined,
        note: p.n === varney10.name ? 'Back to Derby on 31 May.' : undefined },
    }),
    ...(cesena && {
      details: { estimated: estimatesCesena10.has(p.n), value: p.v,
        parent: cesenaLoans10.find(l => l.name === p.n)?.parent,
        note: p.n === nagatomo10.name ? 'Buy before 27 Jan. The option price is based on the €1.6m deal.' : undefined },
    }),
    ...(id === 'era2010' && hasBrescia10(revision) && name === 'Brescia' && {
      details: { estimated: estimatesBrescia10.has(p.n), value: p.v, parent: undefined, note: undefined },
    }),
  }))
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name, 'en'));
  return {
    ...edition,
    players,
    partial: second || (!complete15 && !cesena && !blackpool && !sunderland && !spanish && !estimates && (HISTORIC_PARTIAL[id] ?? []).includes(name)),
    age: players.reduce((sum, player) => sum + player.age, 0) / players.length,
    europeanPlace: historicalUclPlace(id, name),
    rule: subsRuleFor(subsLeagueBase(leagueId), startYear),
  };
}

export type OpeningSnapshot = NonNullable<ReturnType<typeof openingSnapshot>>;
