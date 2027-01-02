import type { PressQuestion } from './clubManager';

export interface MatchPressStory {
  competition: string;
  opponent: string;
  score: string;
  trophy?: string;
  cup?: 'first' | 'through' | 'out';
  penalties?: boolean;
  leagueTitle?: boolean;
  comeback?: 'won' | 'lost';
}

/** The match engine supplies the verdict. A second-leg score alone cannot tell us who went through. */
export function matchPressQuestion(story: MatchPressStory): Omit<PressQuestion, 'id'> | null {
  const { opponent, score, trophy, cup } = story;
  const result = `${story.competition} · ${score} against ${opponent}.`;
  const shootout = story.penalties ? ' on penalties' : '';
  if (trophy) return {
    kind: 'trophy',
    text: story.leagueTitle
      ? `${trophy} champions. Who deserves the credit for the title?`
      : `You lifted the ${trophy}${shootout} against ${opponent}. Who made the difference?`,
    options: [
      { label: 'Every player, especially the ones who barely got a game', squad: 2, subject: 0, board: 0, mood: -1,
        line: 'The whole squad felt part of it. The papers wanted one name.' },
      { label: 'The board gave us the players we needed', squad: -0.6, subject: 0, board: 1.5, mood: 1,
        line: 'The directors loved the tribute. A few players wondered who actually won it.' },
      { label: 'I took the risks and they paid off', squad: -1.3, subject: 0, board: 0.4, mood: 4,
        line: 'Your face took the front page. The dressing room noticed.' },
    ],
  };
  if (cup === 'out') return {
    kind: 'cupExit',
    text: `${result} You are out${shootout}. Where did the tie slip away?`,
    options: [
      { label: 'I got the selection wrong', squad: 1.5, subject: 0, board: -1, mood: 2,
        line: 'You kept the players out of the firing line. The board want answers about the team sheet.' },
      { label: 'We have to be braver in the big moments', squad: -1.2, subject: 0, board: 1, mood: 2,
        line: 'The board welcomed the challenge. It stung in the dressing room.' },
      { label: 'We will review the footage in private', squad: 0.5, subject: 0, board: 0.4, mood: -2.5,
        line: 'A quiet review suited the club. The papers accused you of dodging the question.' },
    ],
  };
  if (cup === 'first' || cup === 'through') return {
    kind: 'cupTie',
    text: cup === 'first'
      ? `${result} The return leg is still to come. What did you learn tonight?`
      : `${result} You are through${shootout}. What will you take into the next round?`,
    options: [
      { label: 'We can hurt anyone with that much belief', squad: 1.4, subject: 0, board: 0.4, mood: 3, fire: 1.8,
        line: 'The players loved the vote of confidence. Your next opponents have a little extra motivation.' },
      { label: 'We gave them too much space. We will work on that', squad: -0.8, subject: 0, board: 0.8, mood: 1.2, sharpen: 1,
        line: 'It was a hard message to hear, but the next training session was sharper.' },
      { label: 'The players know the plan. I will leave it there', squad: 0.7, subject: 0, board: 0.6, mood: -2,
        line: 'The plan stayed in the dressing room. The reporters went away empty-handed.' },
    ],
  };
  if (story.comeback) {
    const won = story.comeback === 'won';
    return {
      kind: 'turnaround',
      text: `${result} You ${won ? 'trailed' : 'led'} at half-time. What changed after the break?`,
      options: [
        { label: won ? 'The players found a way' : 'My changes hurt us', squad: 1.4, subject: 0, board: -0.7, mood: 1.5,
          line: 'The players appreciated your backing. The board wanted more from the dugout.' },
        { label: won ? 'My half-time plan won that game' : 'We stopped following the plan', squad: -1.2, subject: 0, board: 1, mood: 2.5,
          line: 'Your tactics made the headlines. The players felt short of credit.' },
        { label: 'We need that intensity for both halves', squad: -0.5, subject: 0, board: 0.5, mood: -1, sharpen: 1,
          line: 'The room went quiet. The players took the message straight into training.' },
      ],
    };
  }
  return null;
}
