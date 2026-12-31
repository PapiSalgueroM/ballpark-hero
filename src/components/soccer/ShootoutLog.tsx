import type { DomesticView } from '@/lib/soccerCareerDomesticFinal';

type Result = NonNullable<NonNullable<DomesticView['duel']>['result']>;

export function ShootoutLog({ result, keeper, club, opponent }: {
  result: Result; keeper: boolean; club: string; opponent: string;
}) {
  return (
    <ol aria-label="Shootout kicks" tabIndex={0} className="max-h-44 space-y-1 overflow-y-auto text-xs">
      {[...result.kicks].map((kick, i) => <li key={i} className={'flex justify-between gap-1 ' + (i === result.mine ? 'font-bold text-primary' : '')}>
        <span>{i + 1} · {(i + result.first) % 2 === 0 ? club : opponent}{i === result.mine && (keeper ? ' · Your dive' : ' · Your kick')}</span>
        <span>{kick === '1' ? 'Scored' : 'Missed'}</span>
      </li>)}
    </ol>
  );
}
