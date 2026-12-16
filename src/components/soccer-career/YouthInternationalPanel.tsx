import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { readYouthInternationalRuns, youthInternationalOptions, youthInternationalStandings, youthKnockoutProgress, youthRoundAvailable, type YouthTactic } from '@/lib/soccerCareerYouthInternational';
import { readYouthWorldCupEntry } from '@/lib/soccerYouthWorldCup';
import type { YouthWorldCupId, YouthWorldCupStage } from '@/data/soccerYouthWorldCup2025';

const labels: Record<YouthTactic, string> = { balanced: 'Balanced', attack: 'Attack', defend: 'Defend' };
const stageLabels: Record<Exclude<YouthWorldCupStage, 'group'>, string> = {
  'round-of-32': 'round of 32', 'round-of-16': 'round of 16', quarterfinal: 'quarterfinals',
  semifinal: 'semifinals', 'third-place': 'third-place match', final: 'final',
};

export function YouthInternationalPanel({ career, disabled, onPlay, onPlayKnockout }: {
  career: CareerState;
  disabled: boolean;
  onPlay: (id: YouthWorldCupId, round: number, tactic: YouthTactic) => void;
  onPlayKnockout?: (id: YouthWorldCupId, stage: Exclude<YouthWorldCupStage, 'group'>, tactic: YouthTactic) => void;
}) {
  const [tactic, setTactic] = useState<YouthTactic>('balanced');
  const options = youthInternationalOptions(career);
  const runs = readYouthInternationalRuns(career, career.youthInternationals);
  if (!runs) return <p className="text-xs text-muted-foreground">Youth tournament results are unavailable for this save.</p>;
  const editions = new Map(options.map(entry => [entry.edition.id, entry]));
  for (const run of runs) {
    const entry = readYouthWorldCupEntry(run);
    if (entry) editions.set(run.editionId, entry);
  }
  if (!editions.size) return null;

  return (
    <section aria-label="Youth internationals" className="space-y-2">
      {[...editions.values()].map(entry => {
        const { edition, fixtures, nationality } = entry;
        const recorded = runs.find(run => run.editionId === edition.id);
        const round = (recorded?.rounds.length ?? 0) + 1;
        const current = options.some(option => option.edition.id === edition.id);
        const active = current && youthRoundAvailable(entry, runs);
        const upcoming = active ? fixtures.find(fixture => fixture.round === round) : undefined;
        const knockout = recorded && youthKnockoutProgress(recorded);
        const standings = recorded && youthInternationalStandings(recorded);
        const group = standings?.tables.find(table => table.group === entry.group)?.rows;
        const groupPlace = group ? group.findIndex(row => row.nation === nationality) + 1 : 0;
        const qualified = groupPlace > 0 && (groupPlace <= 2 || (groupPlace === 3 && standings?.bestThirdGroups.includes(entry.group)));
        const nextKnockout = active && onPlayKnockout ? knockout?.next[0] : undefined;
        const ownNextKnockout = nextKnockout && knockout?.next.find(fixture => fixture.home === nationality || fixture.away === nationality);
        const ownKnockout = knockout?.played.filter(game => game.result.playerGoals !== undefined) ?? [];
        const final = knockout?.played.find(game => game.fixture.stage === 'final');
        const skipsEarlierCup = !recorded && upcoming && options.some(other => other.edition.calendar[0].from < edition.calendar[0].from
          && !runs.some(run => run.editionId === other.edition.id));
        const ownResults = recorded?.rounds.flatMap(day => day.results)
          .filter(result => result.playerGoals !== undefined) ?? [];
        const caps = ownResults.length + ownKnockout.length;
        const goals = [...ownResults, ...ownKnockout.map(game => game.result)].reduce((total, result) => total + (result.playerGoals ?? 0), 0);
        return (
          <details key={edition.id} className="rounded-xl border border-border bg-card p-3">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold">{edition.year} {edition.name}</summary>
            <p className="text-xs text-muted-foreground">{nationality} in Group {entry.group}, hosted by {edition.host}. The original draw sets the fixtures. Your career simulates the results.</p>
            {edition.requiresFirstYouthFinals && current && !active && (
              <p className="mt-1 text-xs">An earlier youth finals entry makes you ineligible for this cup.</p>
            )}
            {caps > 0 && <p className="mt-2 text-sm font-semibold">Youth appearances {caps} · Goals {goals}</p>}
            {groupPlace > 0 && <p className="mt-1 text-xs">Group finish {groupPlace} · {qualified ? 'Qualified' : 'Eliminated'}</p>}
            {ownResults.length > 0 && <ul aria-label={edition.name + ' group results'} className="mt-1 space-y-1 text-xs">
              {fixtures.map(fixture => {
                const result = ownResults.find(row => row.id === fixture.id);
                return result ? <li key={fixture.id} className="flex flex-wrap justify-between gap-2">
                  <span><time dateTime={fixture.date}>{fixture.date}</time> · {fixture.home} {result.homeGoals}-{result.awayGoals} {fixture.away}</span>
                </li> : null;
              })}
            </ul>}
            {ownKnockout.length > 0 && <ul aria-label={edition.name + ' knockout results'} className="mt-1 space-y-1 text-xs">
              {ownKnockout.map(({ fixture, result }) => <li key={fixture.id}>
                <time dateTime={fixture.date}>{fixture.date}</time> · {fixture.home} {result.homeGoals}-{result.awayGoals} {fixture.away}
                {result.homePenalties !== undefined && ` (${result.homePenalties}-${result.awayPenalties} on penalties)`}
                {result.homePenalties === undefined && result.extraTime && ' (after extra time)'}
              </li>)}
            </ul>}
            {knockout?.winner && <p className="mt-2 text-sm font-semibold">{knockout.winner} won the cup.</p>}
            {final && final.result.playerGoals === undefined && <p className="text-xs">
              <time dateTime={final.fixture.date}>{final.fixture.date}</time> · {final.fixture.home} {final.result.homeGoals}-{final.result.awayGoals} {final.fixture.away}
              {final.result.homePenalties !== undefined && ` (${final.result.homePenalties}-${final.result.awayPenalties} on penalties)`}
              {final.result.homePenalties === undefined && final.result.extraTime && ' (after extra time)'}
            </p>}
            {(upcoming || nextKnockout) && <div className="mt-2 space-y-2">
              {skipsEarlierCup && <p className="text-xs text-muted-foreground">
                {edition.requiresFirstYouthFinals
                  ? `Choose one ${edition.year} youth cup. Playing the U-20 World Cup makes you ineligible for the U-17 World Cup.`
                  : 'Start the earlier cup first if you want to play both.'}
              </p>}
              {(upcoming || ownNextKnockout) && <label className="flex items-center gap-2 text-sm">Match approach
                <select className="min-h-11 rounded-lg border border-border bg-background px-2" value={tactic}
                  onChange={event => setTactic(event.target.value as YouthTactic)}>
                  {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>}
              {upcoming && <>
                <p className="text-xs"><time dateTime={upcoming.date}>{upcoming.date}</time> · {upcoming.home} vs {upcoming.away}</p>
                <Button disabled={disabled} onClick={() => onPlay(edition.id, round, tactic)}>Play group match {round}</Button>
              </>}
              {ownNextKnockout && <p className="text-xs"><time dateTime={ownNextKnockout.date}>{ownNextKnockout.date}</time> · {ownNextKnockout.home} vs {ownNextKnockout.away}</p>}
              {nextKnockout && <Button disabled={disabled} onClick={() => onPlayKnockout?.(edition.id, nextKnockout.stage, ownNextKnockout ? tactic : 'balanced')}>
                {ownNextKnockout ? 'Play' : 'Simulate'} {stageLabels[nextKnockout.stage]}
              </Button>}
            </div>}
          </details>
        );
      })}
    </section>
  );
}
