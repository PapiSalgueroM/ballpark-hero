import type { GameContent } from '@/data/gameContent/types';

export const refereeGuide: GameContent = {
  intro: [
    'A defender trips a winger outside the box. The winger lands inside it. Where do you point? In Referee Career, a single decision can change the score and your next appointment.',
    'Start on the District panel. Work through Regional and National to reach International. Each season gives you six matches with twelve different teams.',
  ],
  howToPlay: [
    'Choose your preparation before kickoff. Brief the crew for two extra hints, study film for two extra checks or meet the captains for 20 extra control points.',
    'Read the evidence for each of five incidents. The pitch shows the direction of attack. Use the distances in the text for close calls.',
    'Make a decision and read the assessor’s explanation. You can revisit all five calls in your notebook after full time.',
    'After six matches, pick a skill to develop. Each skill has two levels. Once all three are complete, you can keep playing new seasons.',
  ],
  rules: [
    'The scenarios use selected provisions from the 2025–26 Laws of the Game. All clubs in this mode are fictional.',
    'Your call stands. A penalty can be saved, and a dismissal reduces the team’s chances of scoring in open play.',
    'Each correct decision earns 18 points and restores up to six control points. At full time you also get one tenth of your remaining control, rounded to the nearest point.',
    'Promotion takes an average of 76 at District, 82 at Regional and 88 at National. The International standard is 92. An average below 60 drops you one level if possible.',
  ],
  example: [
    'For the trip outside the box, award a direct free kick. Now imagine a defender starts holding a winger outside the box and continues to hold inside it. That changes the decision to a penalty.',
    'Four correct calls with 60 control give you a grade of 78. That clears the District target for one match. Your average across all six determines promotion.',
  ],
  tips: [
    'Before using film, eliminate a response yourself. Film crosses out one incorrect option and leaves the final choice to you.',
    'Check your notebook for recurring mistakes. Teamwork adds a hint per match, positioning adds a film check and composure cushions the cost of a missed call.',
  ],
  faqs: [
    { q: 'Does this use a player career slot?', a: 'No. This browser stores one separate referee career. Starting a new referee career replaces only that record after confirmation.' },
    { q: 'Can I change a ruling after I reload?', a: 'A saved ruling reopens with the same outcome and explanation. The next incident waits for you to continue.' },
    { q: 'Why did the score change between decisions?', a: 'The teams can score during open play between your calls. The score panel and notebook record those goals.' },
  ],
};
