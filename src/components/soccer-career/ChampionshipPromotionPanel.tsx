import { clubKeyOf } from '@/data/clubRivalries';
import { promotionWinner, type PromotionTie } from '@/lib/clubManagerChampionshipPlayoffs';
import type { ChampionshipPlayoffMatch, ChampionshipPromotion } from '@/lib/soccerCareerChampionshipPromotion';
import { ordinal } from '@/lib/soccerCareerLeague';
import { scoreLayout } from './leagueScoreLayout';

function MatchResult({ match }: { match: ChampionshipPlayoffMatch }) {
  const { extraTime, regulation } = match;
  const layout = scoreLayout(match.home, match.away, true);
  const score = extraTime ? [regulation[0] + extraTime[0], regulation[1] + extraTime[1]] : regulation;
  return <li className="space-y-1 rounded-md bg-muted/30 p-2" data-championship-match={match.stage}
    data-championship-leg={match.leg}>
    {match.leg && <p className="text-xs font-semibold text-muted-foreground">{match.leg === 1 ? 'First leg' : 'Second leg'}</p>}
    <p className={'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm ' + layout.grid}>
      <span className="break-words">{match.home}</span>
      <strong className={'tabular-nums ' + layout.goals} data-championship-score="">
        {layout.grid ? <><span>{score[0]}</span><span className={layout.separator}>-</span><span>{score[1]}</span></> : score.join('-')}
      </strong>
      <span className={'break-words text-right' + (layout.grid ? ' max-[410px]:text-left' : '')}>{match.away}</span>
    </p>
    {match.extraTime && <p className="text-xs text-muted-foreground" data-championship-extra-time="">After extra time · {match.regulation.join('-')} after 90 minutes</p>}
    {match.penalties && <p className="text-xs text-muted-foreground" data-championship-penalties="">Penalties {match.penalties.join('-')}</p>}
  </li>;
}

function matchup(tie: PromotionTie, game: ChampionshipPlayoffMatch): boolean {
  return (game.home === tie.home && game.away === tie.away) || (game.away === tie.home && game.home === tie.away);
}

export function ChampionshipPromotionPanel({ promotion, club, league }: {
  promotion: ChampionshipPromotion;
  club: string;
  league: string | undefined;
}) {
  const winner = promotionWinner(promotion.playoffs);
  if (!winner) return null;
  const own = (name: string) => clubKeyOf(name) === clubKeyOf(club);
  const premierLeague = league === 'Premier League';
  const rank = promotion.playoffs.seeds.findIndex(own) + 3;
  const exit = promotion.playoffs.ties.find(tie => (own(tie.home) || own(tie.away)) && tie.winner && !own(tie.winner));
  const exits = { eliminator: 'an eliminator', semi: 'the semi-finals', final: 'the final' };
  const outcome = own(winner) ? 'Your club won promotion through the play-offs.'
    : promotion.automatic.some(own) ? 'Your club earned automatic promotion.'
      : rank >= 3 ? `Your club qualified in ${ordinal(rank)}${exit ? ` and lost in ${exits[exit.stage]}` : ''}.` : null;
  const semis = promotion.playoffs.ties.filter(tie => tie.stage === 'semi');
  const eliminators = promotion.fixtures.filter(match => match.stage === 'eliminator');
  const final = promotion.fixtures.filter(match => match.stage === 'final');

  return <section className="min-w-0 space-y-2 rounded-lg border border-border p-3 text-sm" data-championship-promotion={premierLeague ? 'premier-league' : 'championship'}>
    {premierLeague ? <div className="space-y-1" data-championship-entrants="">
      <h4 className="font-bold">Joining the Premier League next season</h4>
      <p className="break-words text-xs text-muted-foreground">{[...promotion.automatic, winner].join(' · ')}</p>
    </div> : outcome && <p className="font-semibold" data-championship-promotion-outcome="">{outcome}</p>}
    <details className="min-w-0 rounded-lg border border-border px-2" data-championship-bracket="">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Championship play-offs</summary>
      <div className="min-w-0 space-y-3 pb-2">
        <p className="break-words text-xs text-muted-foreground">Automatic promotion · {promotion.automatic.join(' · ')}</p>
        <section className="space-y-1" aria-label="Eliminators">
          <h5 className="font-bold">Eliminators</h5>
          <ol className="space-y-1">{eliminators.map(match => <MatchResult key={match.home} match={match} />)}</ol>
        </section>
        <section className="space-y-2" aria-label="Semi-finals">
          <h5 className="font-bold">Semi-finals</h5>
          {semis.map(tie => <div key={tie.home} className="space-y-1">
            <ol className="space-y-1">{promotion.fixtures.filter(match => match.stage === 'semi' && matchup(tie, match))
              .map(match => <MatchResult key={match.leg} match={match} />)}</ol>
            <p className="break-words text-xs text-muted-foreground" data-championship-aggregate="">
              Aggregate · {tie.home} {tie.homeGoals}-{tie.awayGoals} {tie.away}{tie.winner && ` · ${tie.winner} advances`}
            </p>
          </div>)}
        </section>
        <section className="space-y-1" aria-label="Final">
          <h5 className="font-bold">Final · Wembley</h5>
          <ol>{final.map(match => <MatchResult key={match.home} match={match} />)}</ol>
          <p className="break-words font-semibold" data-championship-winner="">{winner} promoted</p>
        </section>
      </div>
    </details>
  </section>;
}
