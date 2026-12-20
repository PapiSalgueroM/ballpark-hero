import { expect, it } from 'vitest';
import { groupFooterReports, reportOverview, reportRoute, reportSearch } from '@/lib/reportOverview';
import { NO_REASON, reportGroup, reportReason, reportSubtypes } from '@/lib/reportReasons';
import { REPORT_KINDS_QUESTION } from '@/components/game/reportKinds';

const today = Date.parse('2026-12-20T16:00:00Z');
it('keeps a score phrase in one field and distinguishes numbers in saved ranks and references', () => {
  const champion = ['Compared with #1 · 34 performance + 27 honours', 'Soccer Career', '#972'];
  const tenth = ['Compared with #10 · 27 performance + 6 honours', '2027-05-01T12:34:00Z', '#9720'];
  expect(reportSearch('    ')).toBeNull();
  expect(reportSearch('34 honours 27 performance')!(tenth)).toBe(true);
  for (const query of ['#1', ' "compared with #1" ', '“34  PERFORMANCE” "27 honours"', '#972']) {
    expect(reportSearch(query)!(champion)).toBe(true);
    expect(reportSearch(query)!(tenth)).toBe(false);
  }
  expect(reportSearch('#1')!(['#10, then #1.'])).toBe(true);
  expect(reportSearch('“save failed”')!(['save', 'failed'])).toBe(false);
  expect(reportSearch('"save failed" reset')!(['Save\n failed.', null, 'Reset'])).toBe(true);
  expect(reportSearch('".*"')!(['Some text'])).toBe(false);
});

const row = {
  id: 'first', description: 'Wrong answer: test', game_type: 'club-manager',
  game_context: {}, created_at: '2026-12-13T16:00:00Z', resolved: false, resolved_at: null,
};

it('counts exact categories, open age and missing references without inferring why an older submission was made', () => {
  const other = { ...row, id: 'second', created_at: new Date(today - 10).toISOString(), description: 'Bug: Idea: test' };
  const closed = { ...row, status: 'fixed', resolved: true, id: 'third', description: 'No offer' };
  const issue = { ...other, id: 'fourth', description: 'Wrong answer: rejected' };
  const data = reportOverview([row, other, closed, issue, { ...closed, id: 'fifth', fix_ref: '#1' }], today);
  expect(data).toMatchObject({ recent: 2, overdue: 1, missingFix: 1 });
  expect(Object.fromEntries(data.reasons)).toEqual({ 'Wrong answer': 2, Bug: 1, Uncategorized: 2 });
  expect(reportReason('Idea about a game: Yes')).toBe(NO_REASON);
  expect(reportReason('__proto__: input')).toBe(NO_REASON);
  expect(reportOverview([], today)).toEqual({ recent: 0, overdue: 0, missingFix: 0, reasons: [] });
});

it('recognizes every form reason with its original parent and never uses arbitrary text as a category', () => {
  for (const group of REPORT_KINDS_QUESTION) {
    for (const kind of [group, ...reportSubtypes(group)]) {
      expect(reportGroup(reportReason(kind + ': Test'))).toBe(group);
    }
  }
  expect(reportSubtypes('Wrong info')).toHaveLength(6);
  expect(reportSubtypes('Bug')).toHaveLength(7);
});

it('only attributes safe, matching route slugs from the footer, once and without rewriting the source', () => {
  const footer = { ...row, id: 'foot', game_type: 'site', game_context: { path: '/club-manager/' } };
  const rows = [row, footer, { ...footer, id: 'other', game_context: { path: '/profile' } }];
  expect(groupFooterReports(rows).map(r => r.game_type)).toEqual(['club-manager', 'club-manager', 'site']);
  expect(footer.game_type).toBe('site');
  for (const path of ['//club-manager', '/club-manager?private', '/club-manager#name', '/user/profile', null, 1]) {
    expect(reportRoute({ ...footer, game_context: { path } })).toBe('');
  }
});
