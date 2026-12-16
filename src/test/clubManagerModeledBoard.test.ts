import { expect, it } from 'vitest';
import { loadCareer, startCareer } from '@/lib/clubManager';

const leagueObjective = (career: NonNullable<ReturnType<typeof loadCareer>>) =>
  career.boardObjectives?.find(objective => objective.id === 'league');

it.each([
  ['Incheon United', 6],
  ['Pohang Steelers', 6],
  ['Kashima Antlers', 10],
  ['Avispa Fukuoka', 10],
  ['Shanghai Port', 8],
] as const)('sets a playable top-half objective for the generated %s squad', (club, target) => {
  expect(leagueObjective(startCareer(club))).toMatchObject({ label: 'Finish in the top half', target });
});

it('keeps the earned names and numbers of a saved board objective', () => {
  const career = startCareer('Incheon United');
  const existing = { id: 'league' as const, label: 'Win the K League 1', target: 1 };
  const older = { ...career, boardObjectives: [existing, ...career.boardObjectives!.filter(objective => objective.id !== 'league')] };
  expect(leagueObjective(loadCareer(JSON.stringify(older))!)).toEqual(existing);
  expect(leagueObjective(startCareer('Arsenal'))).toMatchObject({ label: 'Win the Premier League', target: 1 });
});
