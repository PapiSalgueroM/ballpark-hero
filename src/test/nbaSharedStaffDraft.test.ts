import { describe, expect, it } from 'vitest';
import { nbaDraftNeed } from '@/lib/nbaFrontOffice';
import { chooseNbaSharedDraftProspect, delegateNbaSharedDraft, previewNbaSharedDraft } from '@/lib/nbaSharedDraft';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS } from '@/lib/nbaSharedSeason';

const opening = () => createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });

describe('linked NBA staff draft', () => {
  it('fills a real need and uses the same earned night as making the staff first choice manually', () => {
    const start = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'WAS', seed: 20 });
    const world = advanceNbaSharedSeason(advanceNbaSharedSeason(start, NBA_SHARED_ROUNDS));
    const original = JSON.stringify(world);
    const staff = delegateNbaSharedDraft(world)!;
    expect(staff.receipt).toMatchObject({ year: 2027, source: 'staff' });
    expect(staff.receipt.picks).toHaveLength(60);
    expect(staff.receipt.picks.filter(pick => pick.team === 'WAS').map(({ selectedBy }) => selectedBy)).toEqual(['staff', 'staff']);
    expect(staff.receipt.picks.filter(pick => pick.selectedBy === 'cpu')).toHaveLength(58);
    const first = staff.receipt.picks.find(pick => pick.team === 'WAS' && pick.round === 1)!;
    const preview = previewNbaSharedDraft(world)!;
    expect(preview.overall).toBe(first.overall);
    const highestGrade = preview.prospects.reduce((best, prospect) => prospect.grade > best.grade ? prospect : best);
    const selected = preview.prospects.find(prospect => prospect.id === first.playerId)!;
    expect(selected).toMatchObject({ position: 'C', grade: 80 });
    expect(highestGrade).toMatchObject({ position: 'F', grade: 81 });
    expect(nbaDraftNeed(world.league.teams.WAS)).toEqual({ G: 0, F: 0, C: 0.5 });
    const gradeOnly = chooseNbaSharedDraftProspect(world, highestGrade.id)!;
    expect(gradeOnly.league).not.toEqual(staff.league);
    const manual = chooseNbaSharedDraftProspect(world, first.playerId)!;
    expect(manual.receipt).not.toHaveProperty('source');
    expect(manual.receipt.picks).toEqual(staff.receipt.picks.map(pick => pick === first ? { ...pick, selectedBy: 'manager' } : pick));
    expect(manual.league).toEqual(staff.league);
    expect(delegateNbaSharedDraft(world)).toEqual(staff);
    expect(JSON.stringify(world)).toBe(original);
  });

  it('declines to draft before a completed edition or with ambiguous pick ownership', () => {
    const world = opening();
    expect(delegateNbaSharedDraft(world)).toBeNull();
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
    complete.league.teams.NYK.picks = [1, 1];
    expect(previewNbaSharedDraft(complete)).toBeNull();
    expect(delegateNbaSharedDraft(complete)).toBeNull();
  });
});
