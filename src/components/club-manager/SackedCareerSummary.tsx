import { readCupReply } from '@/lib/clubManagerCupReply';
import { ResultScreen } from '@/components/game/ResultScreen';
import { revealDelay } from '@/components/club-manager/Celebration';
import { SavePointsDoor } from './SavePointsDoor';
import { cabinetTrophyLabel, closedNationalJobs, managerJobAvailable, trophyLabel, type CareerState } from '@/lib/clubManager';
import type { SeasonFate } from '@/lib/clubManagerBoardVerdict';
import type { useClubManager } from '@/hooks/useClubManager';

const FATE_WORD: Record<SeasonFate, string> = { up: 'promoted', down: 'relegated', escape: 'stayed up' };

export function SackedCareerSummary({ c, g }: {
  c: CareerState;
  g: Pick<ReturnType<typeof useClubManager>, 'startNew' | 'takeJob' | 'waitAWeek'> & Partial<Pick<ReturnType<typeof useClubManager>, 'pointsSlot'>>;
}) {
  const response = readCupReply(c);
  const calls = c.wilderness?.offers ?? [];
  const closed = (c.historicalEfl || c.italianSurvival) && calls.length ? closedNationalJobs(c) : [];
  // A saved call can predate the fix for offers from another career's leagues.
  const open = calls.filter(o => !closed.includes(o.club));
  const offers = open.filter(o => managerJobAvailable(c, o.club));
  return (
    <ResultScreen
      won={false}
      outcomeEmoji="🚪"
      headline="You've been sacked"
      statLine={`The ${c.clubName} board ran out of patience in Season ${c.season}.`}
      statRow={[
        { label: 'Seasons', value: c.season },
        { label: 'Win %', value: `${c.careerStats.played ? Math.round((c.careerStats.wins / c.careerStats.played) * 100) : 0}%` },
        { label: 'Trophies', value: c.trophies.length },
      ]}
      emojiGrid={`🚪 Sacked in S${c.season} · ${c.careerStats.wins}W ${c.careerStats.draws}D ${c.careerStats.losses}L · 🏆×${c.trophies.length}`}
      share={{
        score: `Sacked after ${c.season} season${c.season > 1 ? 's' : ''} (${c.trophies.length} trophies)`,
        gameName: 'Club Manager',
        gamePath: '/club-manager',
      }}
      onPlayAgain={g.startNew}
      playAgainLabel="Start New Career"
    >
      {/* Round 201: the wilderness. A sacking used to end the save here,
          which is the one moment in a manager's life that should not end
          anything. Your record follows you and decides who calls. */}
      <div data-wilderness className="cm-rise text-left rounded-xl border border-border bg-card p-3 mb-3" style={{ animationDelay: '0.35s' }}>
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">🧳 Out of work</div>
        <p className="text-xs text-foreground">
          {(c.wilderness?.weeksOut ?? 0) === 0
            ? 'You are between jobs. Clubs will call, but the longer you sit out the quieter the phone gets.'
            : `${c.wilderness?.weeksOut} week${c.wilderness?.weeksOut === 1 ? '' : 's'} without a club. ${calls.length > 0 ? 'The phone has rung.' : 'Nobody has called yet.'}`}
        </p>
        <div className="mt-2 space-y-1.5">
          {/* Round 530: the offers rise in one after another. Round 530
              review: keyed on the CLUB, not on the week. Keyed on the week,
              every "wait a week" remounted the lot and re-ran the rise on
              offers that had been on the table for weeks (wildernessWeek
              carries them forward and adds at most one new call, and only
              in about half of the weeks), so a phone that had not rung read
              as though it had. On the club, a new call rises and the rest
              hold their final frame. Clubs cannot repeat: wildernessWeek
              adds every offered club to seen and excludes seen. */}
          {calls.filter(o => closed.includes(o.club)).map(o => (
            <p key={o.club} className="text-xs text-muted-foreground">
              {o.club} dropped out of the National League. That job is off the table.
            </p>
          ))}
          {open.filter(o => !offers.includes(o)).map(o => (
            <p key={o.club} className="text-xs text-muted-foreground">
              {o.club} isn’t in your leagues. Wait a week for another offer.
            </p>
          ))}
          {offers.map((o, i) => (
            <div
              key={o.club}
              data-wilderness-offer={o.club}
              className="cm-rise rounded-lg border border-border bg-background/40 p-2"
              style={{ animationDelay: revealDelay(i) }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-foreground truncate">{o.club}</span>
                <span className="text-[9px] text-muted-foreground shrink-0">{o.league}</span>
              </div>
              <p className="text-[9px] text-muted-foreground mt-0.5 leading-snug">{o.reason}</p>
              <p className="text-[9px] text-foreground mt-0.5 leading-snug"><span className="text-muted-foreground">The brief:</span> {o.brief}</p>
              <button
                onClick={() => g.takeJob(o.club)}
                className="mt-1.5 min-h-11 w-full px-2 py-2 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Take the {o.club} job
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={g.waitAWeek}
          data-wait-week
          className="mt-2 min-h-11 w-full px-2 py-2 rounded-lg text-sm font-bold bg-secondary text-foreground hover:opacity-90 transition-opacity"
        >
          ⏭️ Wait a week for the phone to ring
        </button>
        <p className="text-[9px] text-muted-foreground mt-1.5">
          Trophies and promotions help your chances. Relegation hurts them. Offers can change while you wait.
        </p>
      </div>
      {response && <p className="mb-3 text-left text-xs text-muted-foreground">
        Board promise after the loss to {response.reply.opponent} · {response.points} pts in {response.reply.results.length} of 3 games.
        {' '}Target {response.plan.target} pts · {response.swing ? response.swing > 0 ? 'Kept' : 'Missed' : 'Unfinished'}.
      </p>}
      {/* Round 1513 review: the moment a save point is for, so the way back is right here. */}
      {g.pointsSlot && <div className="mb-3"><SavePointsDoor career={c} pointsSlot={g.pointsSlot} /></div>}
      <div className="text-left space-y-1.5 mb-2">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Career record</div>
        {c.history.length === 0 && <p className="text-xs text-muted-foreground">Sacked before finishing a single season. Brutal.</p>}
        {c.history.map(h => (
          <p key={h.season} className="text-xs text-foreground">
            S{h.season} · {h.club} · #{h.position} ({h.points} pts){h.fate ? ` · ${FATE_WORD[h.fate]}` : ''}{h.trophies.length ? ` · 🏆 ${h.trophies.map(t => trophyLabel(t, h.leagueId)).join(', ')}` : ''}
          </p>
        ))}
        {c.trophies.length > 0 && (
          <p className="text-xs text-foreground pt-1">
            Cabinet: {c.trophies.map(t => `${t.emoji} ${cabinetTrophyLabel(c.history, t)} (S${t.season})`).join(' · ')}
          </p>
        )}
      </div>
    </ResultScreen>
  );
}
