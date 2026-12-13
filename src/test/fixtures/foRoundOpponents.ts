import { MLB_TEAM_MAP } from '@/data/conquestDataMlb';
import { NHL_TEAM_MAP } from '@/data/conquestDataNhl';
import { keyedRng } from '@/lib/keyedRng';
import { initMlbLeague, simMlbRound } from '@/lib/mlbFrontOffice';
import { initNhlLeague, simNhlRound } from '@/lib/nhlFrontOffice';

export type OpponentFixtureSport = 'MLB' | 'NHL';

const team = 'BOS';

function mlbLeague(healthyBullpen: boolean) {
  const rng = keyedRng('shared round proof MLB');
  const league = initMlbLeague(rng);
  simMlbRound(league, team, rng);
  league.round++;
  for (const player of league.teams[team].players) {
    if (player.pos === 'RP' || player.pos === 'CL') player.out = healthyBullpen ? 0 : 4;
  }
  return league;
}

function nhlLeague() {
  const rng = keyedRng('shared round proof NHL');
  const league = initNhlLeague(rng);
  for (let i = 0; i < 2; i++) {
    simNhlRound(league, team, rng);
    league.round++;
  }
  return league;
}

export function foRoundOpponentFixture(sport: OpponentFixtureSport, healthyBullpen = false) {
  const league = sport === 'MLB' ? mlbLeague(healthyBullpen) : nhlLeague();
  return { league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0,
    worldId: 'edc6dafb0527c125c4c9b1ee2593b55f' as string | undefined };
}

type OpponentFixture = ReturnType<typeof foRoundOpponentFixture>;

export function expectedFoOpponentRows(sport: OpponentFixtureSport, { league, myTeam }: OpponentFixture) {
  const teams = sport === 'MLB' ? MLB_TEAM_MAP : NHL_TEAM_MAP;
  const count = (value: number, word: string, plural = word + 's') => `${value} ${value === 1 ? word : plural}`;
  return (league.schedule?.[league.round - 1] ?? []).flatMap(match => {
    const [home, away] = match.split('-');
    if (home !== myTeam && away !== myTeam) return [];
    const opponent = home === myTeam ? away : home;
    const name = teams.get(opponent)!;
    const record = league.teams[opponent];
    const losses = sport === 'NHL' ? 'regulation loss' : 'loss';
    const words = [count(record.wins, 'win'), count(record.losses, losses, losses + 'es')];
    if ('otLosses' in record) words.push(count(record.otLosses, 'OT loss', 'OT losses'));
    return [
      { label: `${home === myTeam ? 'vs' : 'at'} ${name.city} ${name.name}`, record: words.join(', '), opponent },
    ];
  });
}
