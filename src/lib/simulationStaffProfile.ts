import type { GmStaffPerson } from './gmStaff';

type StaffMember = Pick<GmStaffPerson, 'name' | 'level' | 'potential'> & Partial<Pick<GmStaffPerson, 'since'>>;

export interface SimulationStaffProfile extends Pick<GmStaffPerson, 'name' | 'level' | 'potential'> {
  role: string;
  levelCap: number;
  appointedSeason?: number;
}

export function simulationStaffProfile(
  person: StaffMember | null,
  role: string,
  levelCap: number,
  currentSeason: number,
): SimulationStaffProfile | null {
  if (!person) return null;
  const { name, level, potential, since } = person;
  return {
    name, role, level, levelCap, potential,
    ...(typeof since === 'number' && Number.isInteger(since) && since > 0 && since < currentSeason
      ? { appointedSeason: since } : {}),
  };
}
