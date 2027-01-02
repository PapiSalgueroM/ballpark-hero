// Same generated fourth-place career for local and published report checks.
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const { value: { engine, saves } } = await bundleTransferBrief();
const clubs = engine.FALLBACK_CLUBS;
function fourthPlace() {
  const random = Math.random;
  try {
    let seed = 361;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const skills = { pace: 93, shooting: 93, passing: 93, dribbling: 93, defending: 93, physical: 93, reflexes: 93 };
    const start = engine.initCareer('Alex Bailey', 'England', 'ST', '2020s', skills, 93, 2026, clubs, null, 99);
    const club = clubs.find(team => team.name === 'Liverpool');
    const signed = engine.acceptOffer(start, { club, contractYears: 5, wage: 300000, transferFee: 0 });
    const end = engine.advanceProSeason({ ...signed, phase: 'playing', age: 26, rival: null, competitiveAwards: true }, clubs);
    const summary = end.phase === 'newspaper' ? engine.dismissNewspaper(end) : end;
    return engine.dismissSummary(summary, clubs);
  } finally {
    Math.random = random;
  }
}

export { engine, fourthPlace, saves };
