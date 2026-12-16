import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { GameNavbar } from '@/components/game/GameNavbar';
import { GameHelp } from '@/components/game/GameHelp';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';

import { Button } from '@/components/ui/button';
import { Sparkles, Shield, Trophy, Target, Loader2, User, Bot, CheckCircle2, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { fantasyRivalPick, rivalPicksBeforeNextTurn } from '@/lib/fantasyDraftPlan';
import { FantasyPickPlanner } from '@/components/fantasy-draft/FantasyPickPlanner';
import { PlayerPool, type DraftPlayer } from '@/components/fantasy-draft/PlayerPool';
import { DraftRoster } from '@/components/fantasy-draft/DraftRoster';
import { SeasonStory } from '@/components/fantasy-draft/SeasonStory';
import { TeamAnalysis } from '@/components/fantasy-draft/TeamAnalysis';
import { VoteWinner } from '@/components/fantasy-draft/VoteWinner';
import ShareButtons from '@/components/game/ShareButtons';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { FANTASY_FORMATION, fantasyDraftCandidates, fantasySlotOpen, fantasyXiComplete, ruleForCriteria } from '@/lib/fantasyCriteria';
import { recordCompletion, getCurrentPlayerName } from '@/lib/completions';
import { settleSeason, type SdSeason } from '@/lib/searchDiscard';
import type { Player } from '@/types/game';
import { getTodayET } from '@/lib/dateUtils';
import { holdPendingSave } from '@/lib/safeStorage';
import { FANTASY_TOTAL_PICKS as TOTAL_PICKS, getPickOwner,
  parseFantasyDraft, readFantasyDraft, restoreFantasyDraft, withFantasyDraftLock, type FantasyDraftSave } from '@/lib/fantasyDraftSave';

/** The settle engine reads marketValue, age and name; this table's rows map
 *  straight onto that. */
const toSettlePlayer = (p: DraftPlayer): Player =>
  ({ name: p.name, marketValue: Math.max(1, p.market_value_millions), age: p.age ?? 27, position: p.position } as Player);

/* Round 644: the season score, your points as a share of the 114 a perfect
   38 game season earns, out of 100. The completion records it, and since this
   round the verdict card and the share line say it too, because before it the
   card showed season points and the board counted this number, which nobody
   was ever shown. */
const seasonScore = (points: number) => Math.min(100, Math.round((points / 114) * 100));

/* Round 644: the share says how the season really went and carries the same
   season score. It used to claim "I outdrafted the AI" whatever the table said. */
function fantasyShareText(verdict: SdSeason | null): string {
  const tail = 'Can you build a better squad? douknowball.com/fantasy-draft';
  if (!verdict) return `I drafted my XI on Fantasy Draft at DoUKnowBall. ${tail}`;
  const line = `Season score ${seasonScore(verdict.points[0])}/100, ${verdict.points[0]} pts to the AI's ${verdict.points[1]}.`;
  const result = verdict.winner === 0
    ? 'I outdrafted the AI on Fantasy Draft at DoUKnowBall!'
    : verdict.winner === -1
      ? 'I drew level with the AI on Fantasy Draft at DoUKnowBall.'
      : 'The AI outdrafted me on Fantasy Draft at DoUKnowBall.';
  return `${result} ${line} ${tail}`;
}

interface RefusedDraftPick {
  player: DraftPlayer;
  side: 'user' | 'ai';
  bytes: string | null;
}

interface AnalysisData {
  strengths: string[];
  weaknesses: string[];
}

const FantasyDraft = () => {
  const { toast } = useToast();
  const { user, profile } = useAuth();
  const [started, setStarted] = useState(false);
  const [criteria, setCriteria] = useState<string | null>(null);
  const [loadingCriteria, setLoadingCriteria] = useState(true);
  const [players, setPlayers] = useState<DraftPlayer[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState(false);
  const [draftDate] = useState(getTodayET);
  const saveKey = `fantasy-draft-in-progress-${draftDate}`;
  const [resumeAvailable, setResumeAvailable] = useState(() => !!parseFantasyDraft(readFantasyDraft(saveKey), draftDate));
  const [draftNotice, setDraftNotice] = useState('');
  const [draftCriteria, setDraftCriteria] = useState<string | null>(null);
  const [pickRetry, setPickRetry] = useState<RefusedDraftPick | null>(null);
  const heldPick = useRef<RefusedDraftPick | null>(null);
  const pendingResume = useRef<FantasyDraftSave | null>(null);
  const expectedSave = useRef<string | null>(null);
  const committedPicks = useRef<string[]>([]);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Draft state
  const [userFirst, setUserFirst] = useState(true);
  const [scoutRival, setScoutRival] = useState(false);
  const [pickIndex, setPickIndex] = useState(0);
  const [userTeam, setUserTeam] = useState<DraftPlayer[]>([]);
  const [aiTeam, setAiTeam] = useState<DraftPlayer[]>([]);
  const [draftedIds, setDraftedIds] = useState<Set<string>>(new Set());
  const [lastPickId, setLastPickId] = useState<string | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  // Round 326, "unclear goal": the deterministic verdict, computed the
  // moment the draft completes, the same settle engine Search and Discard
  // uses. The narrated stories and the vote stay as flavor underneath.
  const [verdict, setVerdict] = useState<SdSeason | null>(null);

  // Season simulation state
  const [simulating, setSimulating] = useState(false);
  const [teamAStory, setTeamAStory] = useState<string | null>(null);
  const [teamBStory, setTeamBStory] = useState<string | null>(null);

  // Analysis state
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisA, setAnalysisA] = useState<AnalysisData | null>(null);
  const [analysisB, setAnalysisB] = useState<AnalysisData | null>(null);

  // Vote state
  const [voted, setVoted] = useState<'user' | 'ai' | null>(null);
  const [voteCounts, setVoteCounts] = useState({ user: 0, ai: 0 });

  const draftComplete = pickIndex >= TOTAL_PICKS;
  const validXis = fantasyXiComplete(userTeam) && fantasyXiComplete(aiTeam);
  const currentTurn = draftComplete ? 'user' : getPickOwner(pickIndex, userFirst);
  const seasonSimulated = teamAStory !== null && teamBStory !== null;

  // Owner 2026-08-05: the daily criteria is a real rule, not decoration.
  // Both sides keep the 4-3-3. Daily criteria relax only when no eligible
  // player fits an open position, never to overfill one.
  const rule = ruleForCriteria(draftCriteria);
  const userOptions = fantasyDraftCandidates(rule, userTeam, players, draftedIds);
  const userPickIds = new Set(userOptions.players.map(p => p.id));
  const activeOptions = currentTurn === 'user' ? userOptions : fantasyDraftCandidates(rule, aiTeam, players, draftedIds);
  const rivalPicks = rivalPicksBeforeNextTurn(pickIndex, userFirst);
  const scoutNote = useMemo(() => {
    const last = aiTeam[aiTeam.length - 1];
    if (!scoutRival || !last || last.id !== lastPickId) return '';
    const before = new Set(draftedIds);
    before.delete(last.id);
    const review = fantasyRivalPick(rule, aiTeam.slice(0, -1), players, before, {team: userTeam, userFirst});
    return review.players[0]?.id === last.id ? `${last.name}. ${review.reason}` : '';
  }, [scoutRival, lastPickId, aiTeam, userTeam, players, draftedIds, rule, userFirst]);

  // Fetch daily criteria
  useEffect(() => {
    const fetchCriteria = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('fantasy-draft-daily', { timeout: 10_000 });
        if (!error && data?.criteria) setCriteria(data.criteria);
      } catch { /* silent */ }
      finally { setLoadingCriteria(false); }
    };
    fetchCriteria();
  }, []);

  // The initial load and a retry use the same player read.
  const fetchPlayers = useCallback(async () => {
    setLoadingPlayers(true);
    setPlayersError(false);
    try {
      const { data, error } = await supabase
        .from('fantasy_draft_players')
        .select('id, name, position, nationality, market_value_millions, dominant_foot, age' as any)
        .order('name');
      if (error || !data?.length) { setPlayersError(true); return; }
      const pool = data as unknown as DraftPlayer[];
      const saved = pendingResume.current;
      if (saved) {
        const restored = restoreFantasyDraft(saved, pool);
        if (!restored) {
          pendingResume.current = null;
          setStarted(false);
          setDraftNotice('That saved draft no longer matches the player pool.');
          const invalidSave = expectedSave.current;
          withFantasyDraftLock(saveKey, () => {
            if (!mounted.current) return;
            try {
              if (readFantasyDraft(saveKey) === invalidSave) localStorage.removeItem(saveKey);
            } catch { /* Optional save. */ }
          });
          setResumeAvailable(false);
          return;
        }
        committedPicks.current = saved.picks;
        setPickIndex(saved.picks.length);
        setLastPickId(saved.picks[saved.picks.length - 1]);
        setUserTeam(restored.userTeam);
        setAiTeam(restored.aiTeam);
        setDraftedIds(restored.draftedIds);
        pendingResume.current = null;
      }
      setPlayers(pool);
    } catch {
      setPlayersError(true);
    } finally {
      setLoadingPlayers(false);
    }
  }, [saveKey]);

  const startDraft = (resume: boolean) => {
    const raw = readFantasyDraft(saveKey);
    const save = resume ? parseFantasyDraft(raw, draftDate) : null;
    if (resume && !save) {
      setResumeAvailable(false);
      setDraftNotice('That saved draft was changed in another tab.');
      return;
    }
    expectedSave.current = raw;
    pendingResume.current = save;
    committedPicks.current = [];
    if (save) setScoutRival(save.rival === 'scout');
    setUserFirst(save?.userFirst ?? Math.random() < 0.5);
    setDraftCriteria(save ? save.criteria : criteria);
    setDraftNotice('');
    setStarted(true);
    void fetchPlayers();
  };

  const draftPlayer = useCallback((player: DraftPlayer, side: 'user' | 'ai') => {
    withFantasyDraftLock(saveKey, () => {
      if (!mounted.current || committedPicks.current.length !== pickIndex || getPickOwner(pickIndex, userFirst) !== side) return;
      const pending = heldPick.current;
      if (pending && (pending.player.id !== player.id || pending.side !== side)) return;
      const currentBytes = readFantasyDraft(saveKey);
      const alreadyAccepted = pending !== null && pending.bytes !== null && currentBytes === pending.bytes;
      if (currentBytes !== expectedSave.current && !alreadyAccepted) {
        heldPick.current = null;
        setPickRetry(null);
        setDraftNotice('Your saved draft changed in another tab. Reload to resume its latest picks.');
        return;
      }
      const picks = [...committedPicks.current, player.id];
      const finishing = picks.length === TOTAL_PICKS;
      const save: FantasyDraftSave = { v: 1, date: draftDate, userFirst, criteria: draftCriteria, picks, ...(scoutRival ? { rival: 'scout' } : {}) };
      const bytes = finishing ? null : pending?.bytes ?? JSON.stringify(save);
      try {
        if (bytes === null) {
          if (expectedSave.current !== null) localStorage.removeItem(saveKey);
        } else if (!alreadyAccepted) {
          localStorage.setItem(saveKey, bytes);
        }
        if (localStorage.getItem(saveKey) !== bytes) throw new Error('Draft write refused');
      } catch {
        const refused = pending ?? { player, side, bytes };
        heldPick.current = refused;
        setPickRetry(refused);
        setDraftNotice(finishing ? 'Could not clear the saved draft.' : 'Could not save that pick.');
        return;
      }
      expectedSave.current = bytes;
      heldPick.current = null;
      setPickRetry(null);
      setDraftNotice('');
      committedPicks.current = picks;
      if (side === 'user') setUserTeam((prev) => [...prev, player]);
      else setAiTeam((prev) => [...prev, player]);
      setDraftedIds((prev) => new Set(prev).add(player.id));
      setLastPickId(player.id);
      setPickIndex((prev) => prev + 1);
      if (finishing) {
        const home = side === 'user' ? [...userTeam, player] : userTeam;
        const away = side === 'ai' ? [...aiTeam, player] : aiTeam;
        if (!fantasyXiComplete(home) || !fantasyXiComplete(away)) return;
        const season = settleSeason(home.map(toSettlePlayer), away.map(toSettlePlayer));
        setVerdict(season);
        recordCompletion('/fantasy-draft', seasonScore(season.points[0]), getCurrentPlayerName(profile), season.winner === 0 ? 1 : 0);
      }
    });
  }, [aiTeam, draftCriteria, draftDate, pickIndex, profile, saveKey, scoutRival, userFirst, userTeam]);

  const retryPick = useCallback(() => {
    const pending = heldPick.current;
    if (pending) draftPlayer(pending.player, pending.side);
    return heldPick.current === null;
  }, [draftPlayer]);

  useEffect(() => {
    if (pickRetry) return holdPendingSave(retryPick);
  }, [pickRetry, retryPick]);

  const handleUserPick = useCallback((player: DraftPlayer) => {
    if (currentTurn !== 'user' || draftComplete || draftedIds.has(player.id)) return;
    if (!fantasySlotOpen(userTeam, player)) {
      toast({ title: 'That position is full', description: 'Your XI needs 1 GK, 4 DEF, 3 MID and 3 FWD.', variant: 'destructive' });
      return;
    }
    if (!userPickIds.has(player.id)) {
      toast({
        title: 'Blocked by today\'s rule',
        description: rule?.blockedReason ?? 'That pick breaks today\'s criteria.',
        variant: 'destructive',
      });
      return;
    }
    draftPlayer(player, 'user');
  }, [currentTurn, draftComplete, draftPlayer, rule, userTeam, userPickIds, draftedIds, toast]);

  // AI auto-pick: obeys the criteria like the player does, and drafts with
  // intent (leans toward the priciest legal options with a little chaos)
  // instead of picking blind out of a hat.
  useEffect(() => {
    if (draftComplete || currentTurn !== 'ai' || players.length === 0) return;
    aiTimerRef.current = window.setTimeout(() => {
      const topN = fantasyRivalPick(rule, aiTeam, players, draftedIds, scoutRival ? {team: userTeam, userFirst} : undefined).players;
      if (!topN.length) return;
      const pick = topN[Math.floor(Math.random() * topN.length)];
      draftPlayer(pick, 'ai');
    }, 2000);
    return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
  }, [currentTurn, draftComplete, players, draftedIds, draftPlayer, rule, aiTeam, userTeam, userFirst, scoutRival]);

  // Simulate season
  const handleSimulate = async () => {
    if (!validXis) return;
    setSimulating(true);
    try {
      const { data, error } = await supabase.functions.invoke('simulate-season', {
        body: { userTeam, aiTeam },
      });
      if (error) throw error;
      if (data?.error) {
        toast({ title: 'Simulation failed', description: data.error, variant: 'destructive' });
      } else {
        setTeamAStory(data.teamAStory);
        setTeamBStory(data.teamBStory);
        // Auto-trigger analysis after season story
        fetchAnalysis();
      }
    } catch {
      toast({ title: 'Error', description: 'Could not simulate the season. Please try again.', variant: 'destructive' });
    } finally {
      setSimulating(false);
    }
  };

  // Fetch analysis
  const fetchAnalysis = async () => {
    setAnalysisLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-squads', {
        body: { userTeam, aiTeam },
      });
      if (!error && data?.teamA && data?.teamB) {
        setAnalysisA(data.teamA);
        setAnalysisB(data.teamB);
      }
    } catch {
      // silent, analysis is supplementary
    } finally {
      setAnalysisLoading(false);
    }
  };

  // Vote handler
  const handleVote = async (team: 'user' | 'ai') => {
    if (!user) {
      toast({ title: 'Sign in required', description: 'Please sign in to vote.', variant: 'destructive' });
      return;
    }
    setVoted(team);
    // Save to Supabase with user_id for per-user deduplication
    await supabase.from('fantasy_draft_votes').insert({ voted_team: team, user_id: user.id } as any);
    // Fetch counts
    const { count: userVotes } = await supabase
      .from('fantasy_draft_votes')
      .select('*', { count: 'exact', head: true })
      .eq('voted_team', 'user');
    const { count: aiVotes } = await supabase
      .from('fantasy_draft_votes')
      .select('*', { count: 'exact', head: true })
      .eq('voted_team', 'ai');
    setVoteCounts({ user: userVotes || 0, ai: aiVotes || 0 });
  };

  return (
    <>
      <PageSeo
        title="Fantasy Draft Showdown - Soccer Draft Game | DoUKnowBall"
        description="Draft a balanced soccer XI against the AI under a daily squad rule. The simulated season table decides the winner. Free soccer draft."
        path="/fantasy-draft"
      />
      <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(180deg, hsl(145 40% 8%) 0%, hsl(152 35% 6%) 50%, hsl(225 25% 6%) 100%)' }}>
        <GameNavbar />
        <div className="relative z-10 mx-auto w-full max-w-4xl"><GameHelp /></div>

        <main id="dukb-main" className="flex-1 flex flex-col items-center px-4 py-6 sm:py-10 relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-[0.04]">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] sm:w-[400px] sm:h-[400px] rounded-full border-2 border-foreground" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-full bg-foreground" />
          </div>

          <div className="relative z-10 w-full max-w-4xl mx-auto space-y-6 text-center">
            {/* Pre-draft */}
            {!started && (
              <>
                <div className="flex items-center justify-center gap-3 text-primary">
                  <Shield className="w-8 h-8 sm:w-10 sm:h-10 opacity-60" />
                  <Trophy className="w-10 h-10 sm:w-14 sm:h-14" />
                  <Shield className="w-8 h-8 sm:w-10 sm:h-10 opacity-60" />
                </div>
                <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-foreground leading-tight">
                  Fantasy Draft{' '}<span className="block text-primary">Showdown</span>
                </h1>
                <p className="text-base sm:text-xl text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Build a 4-3-3: 1 goalkeeper, 4 defenders, 3 midfielders and 3 forwards. After three forwards, fill another position. You and the AI play the same simulated season. The final table decides who drafted better.
                </p>
                <div className="w-full max-w-md mx-auto rounded-2xl border border-primary/30 bg-card/60 backdrop-blur-md p-5 sm:p-6 shadow-lg shadow-primary/10">
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <Target className="w-5 h-5 text-primary" />
                    <h2 className="text-sm font-bold uppercase tracking-widest text-primary">Today's Criteria</h2>
                  </div>
                  {loadingCriteria ? (
                    <p role="status" data-no-prerender className="text-sm text-muted-foreground">Loading today's criteria…</p>
                  ) : criteria ? (
                    <p className="text-base sm:text-lg font-semibold text-foreground leading-snug">{criteria}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Could not load today's criteria.</p>
                  )}
                </div>
                {draftNotice && <p role="status" className="text-sm text-muted-foreground">{draftNotice}</p>}
                <div className="mx-auto max-w-md space-y-2 text-left">
                  <label className="block text-sm font-semibold" htmlFor="draft-rival">Opponent for a new draft</label>
                  <select id="draft-rival" value={scoutRival ? 'scout' : 'classic'} onChange={event => setScoutRival(event.target.value === 'scout')} className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm">
                    <option value="classic">Classic rival</option>
                    <option value="scout">Scout rival</option>
                  </select>
                  <p className="text-xs text-muted-foreground">{scoutRival
                    ? 'The scout looks at the players you can take next. If one strong defender is left and forwards are plentiful, it may secure the defender first. Both sides use the same player pool and season scoring.'
                    : 'Classic picks from up to six of the highest-value eligible players and protects its goalkeeper spot.'}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {resumeAvailable && <Button type="button" onClick={() => startDraft(true)} className="min-h-11 px-6">Resume Draft</Button>}
                  <Button
                    size="lg"
                    variant={resumeAvailable ? 'outline' : 'default'}
                    disabled={loadingCriteria}
                    onClick={() => startDraft(false)}
                    className="text-lg px-10 py-6 rounded-xl shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all duration-300 hover:scale-105"
                  >
                    <Sparkles className="w-5 h-5 mr-2" />
                    {resumeAvailable ? 'Start New Draft' : 'Start Draft'}
                  </Button>
                </div>
                {resumeAvailable && <p className="text-sm text-muted-foreground">The first pick in a new draft replaces your saved progress.</p>}
              </>
            )}

            {/* Draft phase */}
            {started && (
              <>
                {draftNotice && <p role="status" className="text-sm text-muted-foreground">{draftNotice}</p>}
                {pickRetry && <Button variant="outline" onClick={retryPick}>{pickRetry.bytes === null ? 'Retry final pick' : 'Retry pick'}</Button>}
                {!draftComplete ? (
                  <div className={cn(
                    'inline-flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm font-bold uppercase tracking-wider animate-pulse',
                    currentTurn === 'user'
                      ? 'bg-primary/15 border-primary/40 text-primary'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                  )}>
                    {currentTurn === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                    {currentTurn === 'user' ? 'Your Pick' : 'AI is picking...'}
                    <span className="text-xs font-mono opacity-60 ml-1">
                      Round {Math.floor(pickIndex / 2) + 1} • Pick {pickIndex + 1}/{TOTAL_PICKS}
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary/15 border border-primary/40 text-primary text-sm font-bold uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4" />
                    Draft Complete!
                  </div>
                )}

                {scoutRival && <p className="text-sm text-muted-foreground" aria-label="Scout rival report"><strong>Scout rival</strong>{scoutNote && ` · ${scoutNote}`}</p>}
                {draftCriteria && (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-card/60 border border-border">
                    <Target className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground">{draftCriteria}</span>
                    {rule && (
                      <span className="text-[10px] font-bold uppercase tracking-wide text-primary">{activeOptions.relaxed ? 'Relaxed for this pick' : 'Enforced'}</span>
                    )}
                  </div>
                )}

                {rule && !draftComplete && activeOptions.relaxed && (
                  <p role="status" aria-label="Daily rule" className="text-xs text-muted-foreground">
                    {currentTurn === 'user' ? 'Your' : "The AI's"} daily rule is relaxed for this pick. Position limits still apply.
                  </p>
                )}
                <div className="grid max-w-[380px] grid-cols-2 gap-3 text-[10px] font-semibold text-muted-foreground">
                  {([['Your formation', userTeam], ['AI formation', aiTeam]] as const).map(([label, team]) => (
                    <p key={label} role="status" aria-label={label}>
                      <span className="block">{label === 'Your formation' ? 'You' : 'AI'}</span>
                      <span className="mt-0.5 grid grid-cols-2 gap-x-1">
                        {Object.entries(FANTASY_FORMATION).map(([position, count]) => (
                          <span key={position} className="whitespace-nowrap">
                            {position} {team.filter(p => p.position === position).length}/{count}{' '}
                          </span>
                        ))}
                      </span>
                    </p>
                  ))}
                </div>

                {loadingPlayers ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  </div>
                ) : playersError ? (
                  <div role="alert" className="space-y-3 py-6 text-center">
                    <p className="text-sm text-muted-foreground">Couldn't load the players.</p>
                    <Button onClick={() => void fetchPlayers()} className="min-h-[44px]">
                      Retry players
                    </Button>
                  </div>
                ) : (
                  <>
                    <div data-rail-play-board="" className="flex flex-col lg:flex-row gap-4 w-full">
                      <div className="w-full lg:w-[380px] shrink-0 order-2 lg:order-1">
                        <DraftRoster
                          userTeam={userTeam}
                          aiTeam={aiTeam}
                          currentTurn={currentTurn}
                          lastPickId={lastPickId}
                        />
                      </div>
                      {!draftComplete && (
                        <div className="min-w-0 flex-1 order-1 lg:order-2">
                          {currentTurn === 'user' && rivalPicks !== null && userOptions.players.length > 0 && <FantasyPickPlanner key={pickIndex} userTeam={userTeam} aiTeam={aiTeam} pool={players} claimed={draftedIds} eligible={userOptions.players} rule={rule} rivalPicks={rivalPicks} scoutUserFirst={scoutRival ? userFirst : undefined} onPick={handleUserPick} />}
                          <PlayerPool
                            players={players}
                            draftedIds={draftedIds}
                            onSelect={handleUserPick}
                            disabled={currentTurn !== 'user' || draftComplete}
                            isEligible={(p) => userPickIds.has(p.id)}
                            ineligibleReason="That position is full or today's rule blocks this pick."
                          />
                        </div>
                      )}
                    </div>

                    {/* Round 326: the verdict, the point of the whole draft,
                        shown the moment pick 22 lands. */}
                    {draftComplete && verdict && (
                      <div className={cn(
                        'w-full max-w-md mx-auto rounded-2xl border p-5 text-center',
                        verdict.winner === 0 ? 'border-correct bg-correct/10' : verdict.winner === -1 ? 'border-border bg-card/60' : 'border-destructive/50 bg-destructive/10',
                      )}>
                        <p className="text-2xl font-extrabold text-foreground mb-1">
                          {verdict.winner === 0 ? 'Your draft wins the season!' : verdict.winner === -1 ? 'Dead level after 38 games' : 'The AI drafted better'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          You {verdict.points[0]} pts ({verdict.ratings[0]} OVR) · AI {verdict.points[1]} pts ({verdict.ratings[1]} OVR)
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">{verdict.headToHead}.</p>
                        <p className="text-sm font-bold text-primary mt-2">
                          Season score: {seasonScore(verdict.points[0])}/100
                        </p>
                      </div>
                    )}

                    {/* Simulate button */}
                    {draftComplete && validXis && !seasonSimulated && (
                      <Button
                        size="lg"
                        onClick={handleSimulate}
                        disabled={simulating}
                        className="text-lg px-10 py-6 rounded-xl shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all duration-300 hover:scale-105"
                      >
                        {simulating ? (
                          <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Writing the story...</>
                        ) : (
                          <><Zap className="w-5 h-5 mr-2" />Tell the season's story</>
                        )}
                      </Button>
                    )}

                    {/* Season stories */}
                    {seasonSimulated && teamAStory && teamBStory && (
                      <SeasonStory teamAStory={teamAStory} teamBStory={teamBStory} />
                    )}

                    {/* Team analysis */}
                    {seasonSimulated && (
                      <TeamAnalysis teamA={analysisA} teamB={analysisB} loading={analysisLoading} />
                    )}

                    {/* Vote section */}
                    {seasonSimulated && !analysisLoading && (analysisA || !analysisLoading) && (
                      <VoteWinner
                        userTeam={userTeam}
                        aiTeam={aiTeam}
                        onVote={handleVote}
                        voted={voted}
                        voteCounts={voteCounts}
                      />
                    )}

                    {seasonSimulated && (
                      <ShareButtons
                        gameName="Fantasy Draft"
                        gamePath="/fantasy-draft"
                        score={verdict ? `Season score ${seasonScore(verdict.points[0])}/100 (${verdict.points[0]} pts vs the AI's ${verdict.points[1]})` : 'Drafted my XI and simulated a full season'}
                        customText={fantasyShareText(verdict)}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </main>

        <GameSeoContent
          pageHasOwnH1
          title="Fantasy Draft: Soccer Team Builder | DoUKnowBall"
          description="Draft your ultimate soccer squad against an AI opponent. Pick 11 players in a snake draft, then simulate a full season to see who built the better team."
          howToPlay={[
            "Plan two picks to see the chance your second target survives the rival's turns. Reverse them to compare the order before you draft.",
            "Take turns drafting soccer players with the AI in a snake draft format (you pick, AI picks, repeat).",
            "Both sides build a 4-3-3: 1 goalkeeper, 4 defenders, 3 midfielders and 3 forwards. Daily criteria can relax for a needed position, never for an extra player in a full position.",
            "The moment the draft completes, both XIs play the same simulated 38 game season and the table names the winner. The narrated season stories and the community vote follow underneath."
          ]}
          examples={[
            "Draft Mbappé as your striker: 95 pace, 91 shooting",
            "Pick Rodri for midfield stability: 89 passing, 87 defending",
            "Grab Virgil van Dijk for defense: 90 defending, 86 physical",
            "Select Alisson for goalkeeper: 89 reflexes, 88 diving",
            "Criteria: Best Under-25 Squad, Highest Market Value XI",
            "Snake draft: You pick 1st, AI picks 2nd & 3rd, you pick 4th & 5th..."
          ]}
        />
      </div>
    </>
  );
};

export { Toaster } from "@/components/ui/toaster";
export default FantasyDraft;
