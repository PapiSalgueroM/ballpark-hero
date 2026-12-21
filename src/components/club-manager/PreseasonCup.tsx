import { useMemo, useState } from 'react';
import { money, oppStrengthVsMe, strengthOf, xiAverageRating, type CareerState, type Mentality } from '@/lib/clubManager';
import { summerCupOffers, type FriendlyAction } from '@/lib/clubManagerFriendlies';
import {
  firstWon, SUMMER_CUPS, summerCupDraw, summerCupResult, type CupTie, type SummerCup, type SummerCupId,
} from '@/lib/clubManagerSummerCup';

function Tie({ clubs, score, label }: { clubs: readonly string[]; score?: CupTie; label: string }) {
  const won = score && firstWon(score);
  return <div className="rounded-lg border border-border bg-background/60 p-2">
    <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{label}</div>
    {clubs.map((club, i) => <div key={club} className="flex items-baseline justify-between gap-2 py-0.5 tabular-nums">
      <span className={'min-w-0 [overflow-wrap:anywhere] ' + (won === (i === 0) ? 'font-bold text-primary' : '')}>{club}</span>
      {score && <strong>{score.goals[i]}</strong>}
    </div>)}
    {score?.penalties && <p className="mt-1 text-[11px] font-medium">Penalties · {score.penalties.join('–')}</p>}
  </div>;
}

function Bracket({ career, cup, archived }: { career: CareerState; cup: SummerCup; archived: boolean }) {
  const [first, left, right] = cup.opponents;
  const draw = summerCupDraw(cup);
  const result = summerCupResult(career.clubName, cup);
  const name = SUMMER_CUPS[cup.id].name;
  return <div className="space-y-2" aria-live="polite">
    <p className="font-bold text-sm">{name} · {result ? 'Full time' : archived ? 'Withdrew after semifinal' : 'Semifinals complete'}</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <Tie label={`Semifinal · ${cup.semi.mentality}`} clubs={[career.clubName, first]} score={cup.semi.mine} />
      <Tie label="Semifinal" clubs={[left, right]} score={cup.semi.other} />
      {cup.decider && <>
        <Tie label={`${draw.final ? 'Final' : 'Third place'} · ${cup.decider.mentality}`} clubs={[career.clubName, draw.opponent]} score={cup.decider.mine} />
        <Tie label={draw.final ? 'Third place' : 'Final'} clubs={draw.other} score={cup.decider.other} />
      </>}
    </div>
    {result && <div className="space-y-1 rounded-lg bg-primary/10 p-3 [overflow-wrap:anywhere]">
      <p className="font-bold text-primary">{result.winner} win the {name}</p>
      <p>{career.clubName} finished {['1st', '2nd', '3rd', '4th'][result.place - 1]}.</p>
      <p>{result.prize ? `${money(result.prize, career)} ${archived ? 'paid into the summer budget' : 'due in the summer budget if you stay'}.` : 'No prize for this finish.'}</p>
    </div>}
  </div>;
}

type Props = {
  career: CareerState;
  cup?: SummerCup;
  onAction?: (career: CareerState, action: FriendlyAction) => boolean;
};

function Tournament({ career, cup, onAction }: Props) {
  const [id, setId] = useState<SummerCupId>('harbour');
  const [mentality, setMentality] = useState<Mentality>(career.mentality);
  const [refused, setRefused] = useState(false);
  const offers = useMemo(() => cup ? [] : summerCupOffers(career), [cup, career]);
  const field = cup ?? offers.find(offer => offer.id === id);
  if (!field) return <p>No four-club field is available this summer.</p>;
  const event = SUMMER_CUPS[field.id];
  const draw = cup && summerCupDraw(cup);
  const opponent = draw?.opponent ?? field.opponents[0];
  const round = !draw ? 'semifinal' : draw.final ? 'final' : 'third-place match';
  const other = draw?.other ?? field.opponents.slice(1);
  const price = (n: number) => n ? money(n, career) : 'None';
  return <>
    {cup && <Bracket career={career} cup={cup} archived={!onAction} />}
    {onAction && !cup?.decider && <>
      {!cup && <>
        <p>Choose one invitation. Play twice on neutral ground, with penalties after a draw. Friendly invitations stay separate.</p>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">Choose a tournament</legend>
          {offers.map(offer => <label key={offer.id} className={'cursor-pointer rounded-lg border p-2 ' +
            (id === offer.id ? 'border-primary bg-primary/10' : 'border-border')}>
            <input type="radio" name="preseason-cup" className="mr-1 accent-primary" checked={id === offer.id}
              onChange={() => { setId(offer.id); setRefused(false); }} />
            <strong>{SUMMER_CUPS[offer.id].name}</strong>
            <span className="mt-1 block">{offer.id === 'harbour' ? 'Matched field' : 'Top seeds'} · {price(SUMMER_CUPS[offer.id].prizes[0])} to win</span>
          </label>)}
        </fieldset>
      </>}
      <div className="rounded-lg border border-border p-2">
        <p className="font-semibold">{draw ? draw.final ? 'Final' : 'Third place' : 'Semifinal'} · Neutral ground</p>
        <div className="my-2 space-y-1">
          {[[career.clubName, xiAverageRating(career)], [opponent, oppStrengthVsMe(career, opponent)]].map(([team, rating]) =>
            <p key={team} className="flex justify-between gap-2 font-bold"><span className="[overflow-wrap:anywhere]">{team}</span>
              <span className="shrink-0 tabular-nums text-primary">{Math.round(Number(rating))} OVR</span></p>)}
        </div>
        <p className="text-muted-foreground [overflow-wrap:anywhere]">{draw ? draw.final ? 'Third place' : 'Final' : 'Other semifinal'} · {other.map(team =>
          `${team} (${Math.round(strengthOf(career, team))})`).join(' v ')}</p>
      </div>
      <dl className="grid grid-cols-4 gap-1 text-center">
        {event.prizes.map((prize, i) => <div key={i} className={draw && (i < 2) !== draw.final ? 'text-muted-foreground' : 'font-semibold'}>
          <dt>{['1st', '2nd', '3rd', '4th'][i]}</dt><dd className="tabular-nums">{price(prize)}</dd>
        </div>)}
      </dl>
      <p>{cup ? 'Continue to next season now to withdraw without a prize.' : 'Finish both matches for the sponsor payout. Only this club can collect it next summer.'}</p>
      <label className="block font-semibold">Tournament tactics
        <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2" value={mentality}
          onChange={e => setMentality(e.target.value as Mentality)}>
          <option value="defensive">Defensive</option>
          <option value="balanced">Balanced</option>
          <option value="attacking">Attacking</option>
        </select>
      </label>
      <p className="text-muted-foreground">{mentality === 'attacking' ? 'Push forward. Both sides get more chances.' :
        mentality === 'defensive' ? 'Sit deep. Both sides get fewer chances.' : 'Hold your shape. Both sides attack at their usual rate.'}</p>
      {refused && <p role="alert">Could not save this round. Try again.</p>}
      <button key={round} type="button" className="min-h-11 w-full rounded-lg bg-primary px-2 font-bold text-primary-foreground"
        onClick={() => setRefused(!onAction(career, { type: 'cup', id: field.id, round: cup ? 'decider' : 'semi', mentality }))}>
        Play {round} against {opponent}
      </button>
    </>}
  </>;
}

export function PreseasonCup(props: Props) {
  const [opened, setOpened] = useState(false);
  const { cup, onAction } = props;
  if (!cup && !onAction) return null;
  return <details className="mt-3 rounded-xl border border-border bg-card px-3 text-left text-xs"
    onToggle={e => { if (e.currentTarget.open) setOpened(true); }} data-cm-preseason-cup>
    <summary className="min-h-11 cursor-pointer py-3 font-bold">
      {onAction ? 'Preseason tournament' : 'Preseason tournament results'}
      {cup && !cup.decider && onAction && <span className="text-primary"> · One match left</span>}
    </summary>
    {opened && <div className="space-y-3 pb-3"><Tournament {...props} /></div>}
  </details>;
}
