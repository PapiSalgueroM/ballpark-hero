import type { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';

type Props = { club: string; record: ReturnType<typeof germanOfferRecord> };

export function GermanJobPreview({ club, record }: Props) {
  if (record === undefined) return null;
  if (record === null) return (
    <p role="status" className="my-2 text-xs leading-relaxed text-gold">
      We can’t confirm the results for this move. You can still join in the summer.
    </p>
  );
  return (
    <section aria-label="Season you’ll inherit" className="my-2 rounded-lg border border-border p-3 text-xs leading-relaxed">
      <div className="font-semibold break-words">{club} · {record.league}</div>
      <p>{record.games ? '#' + record.place + ' · ' : ''}{record.points} {record.points === 1 ? 'pt' : 'pts'} from {record.games} {record.games === 1 ? 'game' : 'games'}</p>
      <p className="break-words">{record.cupName ?? 'DFB-Pokal'} · {record.cup}</p>
      {record.restoredClub && <p className="mt-2 break-words">{record.restoredClub} takes your old club’s place and keeps its results.</p>}
      {record.reconstructed && <p className="text-gold">This save didn’t track that cup. Earlier ties are simulated without player stats.</p>}
      {record.player && (
        <p className="mt-2 break-words border-t border-border pt-2">
          <span className="font-semibold">{record.player.name}</span>{record.player.generated && ' (generated)'}
          <br />
          {record.player.goals} league {record.player.goals === 1 ? 'goal' : 'goals'} · {record.player.assists} {record.player.assists === 1 ? 'assist' : 'assists'}
        </p>
      )}
      <p className="mt-2 text-muted-foreground">
        Join now to keep these results. Only your games count toward your record.{' '}
        {record.player ? 'Earlier appearances and ratings are estimates.' : 'Earlier player stats are estimates.'}
      </p>
    </section>
  );
}
