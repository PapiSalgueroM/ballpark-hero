import { useLayoutEffect, useRef, useState } from 'react';
import { clubPlayerSearch } from '@/lib/clubPlayerSearch';
import { usePlayerSearchReport } from './usePlayerSearchReport';
import { cn } from '@/lib/utils';
import { freeAgentBlock, freeAgentTerms, freeAgentsAtCurrentRatings, moneyIn, negotiableLengths } from '@/lib/clubManager';
import { CommitmentEstimate, ContractLengthPicker } from '@/components/club-manager/ContractLengthPicker';
import type { CareerState, FreeAgent, FreeAgentBlock } from '@/lib/clubManager';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';

const FREE_AGENT_BLOCK_COPY: Record<FreeAgentBlock, { face: string; title: string }> = {
  notInPool: { face: 'Gone', title: 'He is not on the free agent list any more.' },
  inSquad: { face: 'In your squad', title: 'He is already in your squad.' },
  releasedByYou: { face: 'You let him go', title: 'You released him, so he will not sign for you again.' },
  justLeft: { face: 'No old deal', title: 'This older free-agent record has no verified past contract, so the same-season return is unavailable.' },
  notInterested: { face: 'Not interested', title: 'Too good to sign for your club as a free agent.' },
  squadFull: { face: 'Squad full', title: 'Make room below 30 players before signing.' },
  foreignLimit: { face: 'Foreign slots full', title: 'Make room in your foreign player slots before signing.' },
  overCap: { face: 'Over the cap', title: 'His wage would take you over the wage cap.' },
  cantAfford: { face: 'Too dear', title: 'You cannot cover his signing on fee.' },
  invalidTerm: { face: 'Invalid length', title: 'Choose one of the available contract lengths.' },
};

const FREE_AGENT_REASON: Record<FreeAgent['reason'], string> = {
  released: 'you let him go',
  expired: 'deal ran out',
  unattached: 'no club',
};

interface FreeAgentPoolProps {
  initialQuery?: string;
  career: CareerState;
  onSignFreeAgent?: (name: string, years?: number) => void;
}

/** The existing pool and engine quote, shared by the contracts and transfer desks. */
export function FreeAgentPool({ career, onSignFreeAgent, initialQuery = '' }: FreeAgentPoolProps) {
  const [query, setQuery] = useState(initialQuery);
  const lookup = clubPlayerSearch(query);
  const pool = onSignFreeAgent ? freeAgentsAtCurrentRatings(career) : [];
  const found = pool.map((agent, index) => ({ agent, index })).filter(({ agent }) => lookup.matches(agent.name));
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (!initialQuery) return;
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView?.({ block: 'center' });
  }, [initialQuery]);
  usePlayerSearchReport({
    eraId: career.eraId, phase: 'free', active: !!onSignFreeAgent && lookup.active,
    matches: found.length, closed: career.transferWindow === null,
  });
  const [lengths, setLengths] = useState<Record<string, number>>({});
  if (!onSignFreeAgent) return null;
  const money = moneyIn(career);
  return (
    <section aria-label="Free agents" className="mt-3 pt-2 border-t border-border/40">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
        Free agents{career.transferWindow === null ? ', and the window being shut does not stop these' : ''}
      </div>
      {(pool.length > 0 || query) && <input ref={field} type="search" aria-label="Find a free agent" value={query}
        placeholder="Find a free agent" onChange={event => setQuery(event.target.value)}
        className="mb-2 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />}
      {lookup.active && <p role="status" className="text-xs text-muted-foreground">{found.length} of {pool.length} free agents</p>}
      {pool.length === 0 && <p className="text-xs text-muted-foreground">No free agents available right now.</p>}
      <div className="max-h-80 overflow-y-auto">
        {found.map(({ agent: f, index: i }) => {
          const options = negotiableLengths(f.age);
          const years = options.includes(lengths[f.name]) ? lengths[f.name] : undefined;
          const block = freeAgentBlock(career, f, years);
          const t = freeAgentTerms(f, career, years);
          return (
            <div key={f.name} className="flex items-center gap-2 py-1 border-b border-border/30 last:border-0">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="min-w-0 text-xs text-foreground truncate" title={f.name}>{f.name}</span>
                  {f.generated && <MadeUpTag title="Not a real player. This game made him up." />}
                </div>
                <div className="text-[9px] text-muted-foreground">
                  {f.position}, {f.rating} rated, {f.age}, {FREE_AGENT_REASON[f.reason]}
                </div>
                <div className="text-[9px] text-muted-foreground">
                  {t.wage}k a week for {t.years} years, {money(t.fee)} to sign, no transfer fee
                </div>
                {(!block || block === 'cantAfford') && <>
                  <ContractLengthPicker name={f.name} years={t.years} lengths={options}
                    onChange={value => setLengths(current => ({ ...current, [f.name]: value }))} />
                  <CommitmentEstimate career={career} age={f.age} years={t.years} wage={t.wage} bonus={t.fee} />
                </>}
              </div>
              <button
                data-sign-index={i}
                onClick={() => years === undefined ? onSignFreeAgent(f.name) : onSignFreeAgent(f.name, years)}
                disabled={!!block}
                title={block ? FREE_AGENT_BLOCK_COPY[block].title : `${t.years} years at ${t.wage}k a week and ${money(t.fee)} to sign. No transfer fee, and the window being shut does not matter.`}
                className={cn('shrink-0 max-w-[55%] min-h-11 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all',
                  block ? 'bg-secondary text-muted-foreground cursor-not-allowed' : 'bg-primary text-primary-foreground hover:opacity-90')}
              >
                {block ? FREE_AGENT_BLOCK_COPY[block].face : `Sign · ${t.wage}k/w · ${t.years}y · ${money(t.fee)}`}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
