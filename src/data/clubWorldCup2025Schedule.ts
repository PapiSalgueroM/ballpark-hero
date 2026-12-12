export interface ClubWorldCup2025Schedule {
  matchNumber: number;
  date: string;
  venue: string;
}

const VENUES = {
  hardRock: 'Hard Rock Stadium',
  tql: 'TQL Stadium',
  roseBowl: 'Rose Bowl Stadium',
  metLife: 'MetLife Stadium',
  lumen: 'Lumen Field',
  mercedesBenz: 'Mercedes-Benz Stadium',
  lincolnFinancial: 'Lincoln Financial Field',
  interAndCo: 'Inter&Co Stadium',
  audi: 'Audi Field',
  geodis: 'GEODIS Park',
  bankOfAmerica: 'Bank of America Stadium',
  campingWorld: 'Camping World Stadium',
} as const;

// Published local dates and neutral venues in match-number order.
// https://fdp.fifa.org/assetspublic/ce233/pdf/CompetitionSummary-English.pdf
// https://fifaclubworldcup25.hospitality.fifa.com/media/gsrozcud/fcwc25-match-schedule_02072025_v11_b_en.pdf
export const CLUB_WORLD_CUP_2025_SCHEDULE = [
  // Matches 1 to 16.
  ['2025-06-14', VENUES.hardRock],
  ['2025-06-15', VENUES.tql],
  ['2025-06-15', VENUES.roseBowl],
  ['2025-06-15', VENUES.metLife],
  ['2025-06-15', VENUES.lumen],
  ['2025-06-16', VENUES.mercedesBenz],
  ['2025-06-16', VENUES.hardRock],
  ['2025-06-16', VENUES.lincolnFinancial],
  ['2025-06-17', VENUES.metLife],
  ['2025-06-17', VENUES.lumen],
  ['2025-06-17', VENUES.interAndCo],
  ['2025-06-17', VENUES.roseBowl],
  ['2025-06-18', VENUES.lincolnFinancial],
  ['2025-06-18', VENUES.hardRock],
  ['2025-06-18', VENUES.tql],
  ['2025-06-18', VENUES.audi],
  // Matches 17 to 32.
  ['2025-06-19', VENUES.metLife],
  ['2025-06-19', VENUES.mercedesBenz],
  ['2025-06-19', VENUES.lumen],
  ['2025-06-19', VENUES.roseBowl],
  ['2025-06-20', VENUES.interAndCo],
  ['2025-06-20', VENUES.lincolnFinancial],
  ['2025-06-20', VENUES.geodis],
  ['2025-06-20', VENUES.hardRock],
  ['2025-06-21', VENUES.tql],
  ['2025-06-21', VENUES.lumen],
  ['2025-06-21', VENUES.metLife],
  ['2025-06-21', VENUES.roseBowl],
  ['2025-06-22', VENUES.lincolnFinancial],
  ['2025-06-22', VENUES.bankOfAmerica],
  ['2025-06-22', VENUES.audi],
  ['2025-06-22', VENUES.mercedesBenz],
  // Matches 33 to 48.
  ['2025-06-23', VENUES.lumen],
  ['2025-06-23', VENUES.roseBowl],
  ['2025-06-23', VENUES.hardRock],
  ['2025-06-23', VENUES.metLife],
  ['2025-06-24', VENUES.geodis],
  ['2025-06-24', VENUES.bankOfAmerica],
  ['2025-06-24', VENUES.campingWorld],
  ['2025-06-24', VENUES.lincolnFinancial],
  ['2025-06-25', VENUES.tql],
  ['2025-06-25', VENUES.hardRock],
  ['2025-06-25', VENUES.lumen],
  ['2025-06-25', VENUES.roseBowl],
  ['2025-06-26', VENUES.campingWorld],
  ['2025-06-26', VENUES.audi],
  ['2025-06-26', VENUES.geodis],
  ['2025-06-26', VENUES.lincolnFinancial],
  // Matches 49 to 56.
  ['2025-06-28', VENUES.lincolnFinancial],
  ['2025-06-28', VENUES.bankOfAmerica],
  ['2025-06-29', VENUES.mercedesBenz],
  ['2025-06-29', VENUES.hardRock],
  ['2025-06-30', VENUES.bankOfAmerica],
  ['2025-06-30', VENUES.campingWorld],
  ['2025-07-01', VENUES.hardRock],
  ['2025-07-01', VENUES.mercedesBenz],
  // Matches 57 to 60.
  ['2025-07-04', VENUES.campingWorld],
  ['2025-07-04', VENUES.lincolnFinancial],
  ['2025-07-05', VENUES.mercedesBenz],
  ['2025-07-05', VENUES.metLife],
  // Matches 61 to 62.
  ['2025-07-08', VENUES.metLife],
  ['2025-07-09', VENUES.metLife],
  // Matches 63.
  ['2025-07-13', VENUES.metLife],
] as const;

export function readClubWorldCup2025Schedule(schedule?: ClubWorldCup2025Schedule): ClubWorldCup2025Schedule | undefined {
  if (!schedule || !Number.isInteger(schedule.matchNumber)) return undefined;
  const slot = CLUB_WORLD_CUP_2025_SCHEDULE[schedule.matchNumber - 1];
  return slot && schedule.date === slot[0] && schedule.venue === slot[1] ? schedule : undefined;
}
