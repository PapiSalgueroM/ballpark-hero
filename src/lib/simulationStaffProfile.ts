import type { GmStaffPerson } from './gmStaff';

type StaffMember = Pick<GmStaffPerson, 'name' | 'level' | 'potential'> & {
  since?: number;
  appointmentFee?: number;
};

export interface SimulationStaffProfile extends Pick<GmStaffPerson, 'name' | 'level' | 'potential'> {
  role: string;
  levelCap: number;
  appointedSeason?: number;
  appointmentFee?: number;
}

export function simulationStaffProfile(
  person: StaffMember | null,
  role: string,
  levelCap: number,
  currentSeason: number,
): SimulationStaffProfile | null {
  if (!person) return null;
  const { name, level, potential, since, appointmentFee } = person;
  const validSeason = typeof since === 'number' && Number.isInteger(since) && since > 0 && since <= currentSeason;
  const knownFee = validSeason && typeof appointmentFee === 'number' && Number.isFinite(appointmentFee) && appointmentFee >= 0;
  return {
    name, role, level, levelCap, potential,
    ...(validSeason && (since < currentSeason || knownFee) ? { appointedSeason: since } : {}),
    ...(knownFee ? { appointmentFee } : {}),
  };
}
