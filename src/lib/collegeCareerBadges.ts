import type { BadgeDef } from './careerBadges';
import type { GmCareer } from './gmSeatRecord';

export interface CollegeRecruitingRecord {
  highSchool: number;
  portal: number;
  fiveStar: number;
}

export interface CollegeBadgeFacts {
  seasonsPlayed: number;
  myTitles: number;
  recruitingRecord?: CollegeRecruitingRecord;
  seat?: { career: GmCareer };
}

const count = (value: number | undefined) => value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : 0;

export function recordCollegeSignings(facts: CollegeBadgeFacts, source: 'highSchool' | 'portal', signees: readonly { stars: number }[]) {
  if (signees.length === 0) return;
  const events = facts.recruitingRecord;
  const next = { highSchool: count(events?.highSchool), portal: count(events?.portal), fiveStar: count(events?.fiveStar) };
  next[source] += signees.length;
  next.fiveStar += signees.filter(player => player.stars === 5).length;
  facts.recruitingRecord = next;
}

export const COLLEGE_BADGES: BadgeDef<CollegeBadgeFacts>[] = [
  { id: 'college_first_season', emoji: '📅', label: 'First Season', blurb: 'Finish a season as head coach.', test: facts => facts.seasonsPlayed >= 1 },
  { id: 'college_first_class', emoji: '📝', label: 'First Commitment', blurb: 'Sign a high school recruit.', test: facts => count(facts.recruitingRecord?.highSchool) >= 1 },
  { id: 'college_first_portal', emoji: '🔁', label: 'Portal Pickup', blurb: 'Sign a player from the transfer portal.', test: facts => count(facts.recruitingRecord?.portal) >= 1 },
  { id: 'college_first_five_star', emoji: '⭐', label: 'Five-Star Signing', blurb: 'Sign a five-star recruit.', test: facts => count(facts.recruitingRecord?.fiveStar) >= 1 },
  { id: 'college_ten_signings', emoji: '📋', label: 'Roster Builder', blurb: 'Sign ten players across the high school board and transfer portal.', test: facts => count(facts.recruitingRecord?.highSchool) + count(facts.recruitingRecord?.portal) >= 10 },
  { id: 'college_first_title', emoji: '🏆', label: 'National Champion', blurb: 'Win a national title.', test: facts => facts.myTitles >= 1 },
  {
    id: 'college_repeat_title', emoji: '👑', label: 'Back to Back', blurb: 'Win two national titles in consecutive seasons at the same program.',
    test: facts => facts.seat?.career.stints.some(stint => stint.grades.some((grade, index) => grade === 'title' && stint.grades[index - 1] === 'title')) ?? false,
  },
];
