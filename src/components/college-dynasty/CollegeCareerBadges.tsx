import { BadgeGrid } from '@/components/us-career/SocialPanel';
import { earnedBadges } from '@/lib/careerBadges';
import { COLLEGE_BADGES, type CollegeBadgeFacts } from '@/lib/collegeCareerBadges';

export default function CollegeCareerBadges({ facts }: { facts: CollegeBadgeFacts }) {
  const earned = earnedBadges(COLLEGE_BADGES, facts);
  return (
    <details className="rounded-xl border border-border bg-card px-3 py-1">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-foreground">
        Career badges <span className="ml-2 font-normal text-muted-foreground">{earned.length} of {COLLEGE_BADGES.length}</span>
      </summary>
      <div className="pb-2"><BadgeGrid defs={COLLEGE_BADGES} earned={earned} /></div>
    </details>
  );
}
