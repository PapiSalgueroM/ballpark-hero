import { describe, expect, it } from 'vitest';
import { answerPress, ensurePress, pressHeadline, startCareer } from './clubManager';
import { matchPressQuestion, type MatchPressStory } from './clubManagerMatchPress';

const tie: MatchPressStory = {
  competition: 'Champions League · Quarter-final · second leg', opponent: 'Inter', score: '0-2',
};

function interview(story: MatchPressStory) {
  const olderSave = startCareer('Everton');
  delete olderSave.press;
  const career = { ...olderSave };
  ensurePress(career);
  career.press!.pending = { ...matchPressQuestion(story)!, id: 'pq-1-1-1' };
  career.squad[0].morale = 60;
  career.boardConfidence = 50;
  return career;
}

describe('Club Manager match interviews', () => {
  it('uses the aggregate decision even after a loss on the night and never settles a first leg', () => {
    const through = matchPressQuestion({ ...tie, cup: 'through', penalties: true });
    expect(through?.text).toContain('0-2 against Inter. You are through on penalties');
    expect(matchPressQuestion({ ...tie, score: '2-0', cup: 'out' })?.kind).toBe('cupExit');
    expect(matchPressQuestion({ ...tie, competition: 'Champions League · first leg', cup: 'first' })?.text)
      .toContain('return leg is still to come');
  });

  it('keeps the real trophy on the desk after a reload and charges each answer once', () => {
    const career = interview({ ...tie, competition: 'FA Cup · Final', opponent: 'Liverpool', score: '1-1',
      cup: 'through', trophy: 'FA Cup', penalties: true });
    const saved = JSON.parse(JSON.stringify(career));
    ensurePress(saved);
    expect(pressHeadline(saved)).toBe('Trophy interview');
    expect(saved.press.pending.text).toContain('FA Cup on penalties against Liverpool');
    const squad = answerPress(saved, 0);
    const board = answerPress(saved, 1);
    expect(squad.squad[0].morale).toBeGreaterThan(board.squad[0].morale);
    expect(board.boardConfidence).toBeGreaterThan(squad.boardConfidence);
    expect(board.press!.mood).toBeGreaterThan(squad.press!.mood);
    expect(answerPress(board, 1)).toBe(board);
    expect(saved.press.answered).toBe(0);
  });

  it('trades next-match focus for morale and leaves ordinary results alone', () => {
    const career = interview({ ...tie, cup: 'through' });
    const bold = answerPress(career, 0);
    const critical = answerPress(career, 1);
    expect(bold.press!.nextFire).toBeGreaterThan(0);
    expect(critical.press!.nextSharpen).toBeGreaterThan(0);
    expect(critical.squad[0].morale).toBeLessThan(bold.squad[0].morale);
    const league = { ...tie, competition: 'Serie A · Round 21' };
    expect(matchPressQuestion(league)).toBeNull();
    expect(matchPressQuestion({ ...league, comeback: 'lost' })?.text).toContain('led at half-time');
    expect(matchPressQuestion({ ...league, leagueTitle: true, trophy: 'Serie A' })?.text).toContain('Serie A champions');
  });
});
