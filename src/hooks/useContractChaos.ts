/**
 * Round 720: Contract Chaos, the state. The rules live in
 * src/lib/contractChaos.ts; this holds the phase, the save and the daily lock.
 *
 * The daily locks the moment you sign, not when the last season is shown:
 * the career is already decided by then, and locking late would let a
 * reload replay the day with the answer in hand.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { getTodayET } from '@/lib/dateUtils';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { holdPendingSave, safeSetItem } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
import {
  SAVE_KEY, HORIZON, RECENT_CLIENT_LIMIT, ROLE_WORD, buildDeal, dailySeed, freeSeed, pushOffer, roleCounterOffer, allOutcomes, readRecentClients,
  type CcClientRecord, type CcDeal, type CcOutcome,
} from '@/lib/contractChaos';

export type Mode = 'daily' | 'free';
export type Phase = 'menu' | 'deal' | 'offer' | 'career' | 'done';

export interface CcDailyRecord {
  date: string;
  score: number;
  club: string;
  verdict: string;
}

export interface CcSave {
  played: number;
  best: number;
  total: number;
  daily?: CcDailyRecord;
  recent: CcClientRecord[];
}

const EMPTY: CcSave = { played: 0, best: 0, total: 0, recent: [] };
const SAVE_LOCK = localCareerSaveLockName(SAVE_KEY);

type Signing = { index: number; outcomes: CcOutcome[]; record: CcClientRecord; attemptedPlay?: number };

function readSave(raw: string | null): CcSave {
  try {
    if (!raw) return EMPTY;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return EMPTY;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    const d = s.daily;
    const daily = d && typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && typeof d.club === 'string' && typeof d.verdict === 'string'
      ? { date: d.date, score: num(d.score), club: d.club, verdict: d.verdict }
      : undefined;
    return { played: num(s.played), best: Math.min(100, num(s.best)), total: num(s.total), daily, recent: readRecentClients(s.recent) };
  } catch {
    return EMPTY;
  }
}

function loadSave(): CcSave {
  try { return readSave(localStorage.getItem(SAVE_KEY)); } catch { return EMPTY; }
}

export function useContractChaos() {
  const [save, setSave] = useState<CcSave>(loadSave);
  const [mode, setMode] = useState<Mode>('daily');
  const [phase, setPhase] = useState<Phase>('menu');
  const [{ deal, talk }, setNegotiation] = useState<{ deal: CcDeal | null; talk: Record<number, string> }>({ deal: null, talk: {} });
  const [dealDate, setDealDate] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const [signed, setSigned] = useState<number | null>(null);
  const [outcomes, setOutcomes] = useState<CcOutcome[]>([]);
  const [revealed, setRevealed] = useState(0);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'pending' | 'failed'>('idle');
  const [signingNotice, setSigningNotice] = useState<string | null>(null);
  const pendingSigning = useRef<Signing | null>(null);
  const hasSigned = useRef(false);
  const writing = useRef(false);
  const hold = useRef<(() => void) | null>(null);
  const today = getTodayET();
  const dailyPlayed = save.daily?.date === today ? save.daily : null;

  useLayoutEffect(() => () => {
    pendingSigning.current = null;
    hold.current?.();
    hold.current = null;
  }, []);

  const start = useCallback((m: Mode) => {
    if (pendingSigning.current) return;
    const date = m === 'daily' ? getTodayET() : null;
    hasSigned.current = false;
    setSigningNotice(null);
    setMode(m);
    setDealDate(date);
    setNegotiation({ deal: buildDeal(date ? dailySeed(date) : freeSeed(Math.random())), talk: {} });
    setSigned(null);
    setOutcomes([]);
    setRevealed(0);
    setPhase('deal');
  }, []);

  const open = useCallback((i: number) => {
    if (pendingSigning.current) return;
    setFocus(i);
    setPhase('offer');
  }, []);
  const back = useCallback(() => {
    if (!pendingSigning.current) setPhase('deal');
  }, []);

  const push = useCallback((i: number) => {
    if (pendingSigning.current) return;
    setNegotiation(current => {
      if (!current.deal || current.deal.offers[i]?.fa.pushed) return current;
      const pushed = pushOffer(current.deal, i);
      return { deal: pushed.deal, talk: { ...current.talk, [i]: pushed.line } };
    });
  }, []);

  const counterRole = useCallback((i: number) => {
    if (pendingSigning.current || mode !== 'free' || phase !== 'offer' || focus !== i) return;
    setNegotiation(current => {
      const deal = current.deal;
      const offer = deal?.offers[i];
      if (!deal || !offer) return current;
      const counter = roleCounterOffer(offer);
      if (!counter) return current;
      return {
        deal: { ...deal, offers: deal.offers.map((o, index) => index === i ? counter : o) },
        talk: { ...current.talk, [i]: `${ROLE_WORD[counter.role]} promised at the lower wage.` },
      };
    });
  }, [focus, mode, phase]);

  const retrySigning = useCallback(function retrySigning(): boolean {
    const signing = pendingSigning.current;
    if (!signing) return true;
    if (writing.current) return false;

    const commit = () => {
      if (pendingSigning.current !== signing) return false;
      const record = signing.record;
      try {
        const stored = readSave(localStorage.getItem(SAVE_KEY));
        const receipt = stored.recent.find(client => client.id === record.id);
        let next = stored;
        if (receipt) {
          if (JSON.stringify(receipt) !== JSON.stringify(record)) return false;
        } else {
          if (record.mode === 'daily' && stored.daily && stored.daily.date >= record.date) {
            setSave(stored);
            setSigningNotice(stored.daily.date === record.date ? 'This Daily was already signed in another tab.' : 'A newer Daily was already signed in another tab.');
            setPhase('menu');
            return true;
          }
          // A write can land without readback. Beyond the visible receipts, its absence proves nothing.
          if (signing.attemptedPlay !== undefined && signing.attemptedPlay <= stored.played - stored.recent.length) {
            setSave(stored);
            setSigningNotice('This signing is older than the recent client record. Your latest scores are shown.');
            setPhase('menu');
            return true;
          }
          next = {
            ...stored,
            played: stored.played + 1,
            best: Math.max(stored.best, record.score),
            total: stored.total + record.score,
            daily: record.mode === 'daily'
              ? { date: record.date, score: record.score, club: record.club, verdict: record.verdict }
              : stored.daily,
            recent: [record, ...stored.recent].slice(0, RECENT_CLIENT_LIMIT),
          };
          const bytes = JSON.stringify(next);
          if (!safeSetItem(SAVE_KEY, bytes)) return false;
          signing.attemptedPlay = next.played;
          if (localStorage.getItem(SAVE_KEY) !== bytes) return false;
        }
        setSave(next);
        setSigned(signing.index);
        setOutcomes(signing.outcomes);
        setRevealed(1);
        setPhase('career');
        return true;
      } catch {
        return false;
      }
    };
    const settled = (saved: boolean) => {
      if (pendingSigning.current !== signing) return saved;
      writing.current = false;
      if (saved) {
        pendingSigning.current = null;
        hold.current?.();
        hold.current = null;
      }
      setSaveStatus(saved ? 'idle' : 'failed');
      return saved;
    };
    hold.current ??= holdPendingSave(retrySigning);
    if (!hasCareerSaveLock()) return settled(commit());
    writing.current = true;
    setSaveStatus('pending');
    void withCareerSaveLock(SAVE_LOCK, commit).then(settled, () => settled(false));
    return false;
  }, []);

  const sign = useCallback((i: number) => {
    const offer = deal?.offers[i];
    if (!deal || !offer || offer.fa.gone || hasSigned.current || (phase !== 'deal' && phase !== 'offer')) return;
    const outcomes = allOutcomes(deal);
    const mine = outcomes[i];
    const record: CcClientRecord = {
      id: newSimulationWorldId(), player: deal.player.name, club: offer.fa.label,
      mode, date: dealDate ?? getTodayET(), score: mine.score, verdict: mine.verdict, finalOvr: mine.finalOvr,
    };
    hasSigned.current = true;
    pendingSigning.current = { index: i, outcomes, record };
    setFocus(i);
    setPhase('offer');
    retrySigning();
  }, [deal, dealDate, mode, phase, retrySigning]);

  const nextSeason = useCallback(() => {
    if (pendingSigning.current) return;
    if (revealed >= HORIZON) setPhase('done');
    else setRevealed(revealed + 1);
  }, [revealed]);

  const finish = useCallback(() => {
    if (pendingSigning.current) return;
    setRevealed(HORIZON);
    setPhase('done');
  }, []);
  const toMenu = useCallback(() => {
    if (!pendingSigning.current) setPhase('menu');
  }, []);

  /* A play with no score while the points economy is rebuilt: undefined is
     the recorder's unscored row (Round 644), the same one Crowd Says writes. */
  useGameCompletion('contract-chaos', phase === 'career' || phase === 'done', undefined);

  return {
    save, mode, phase, deal, dealDate, focus, talk, signed, outcomes, revealed, today, dailyPlayed,
    saveStatus, signingNotice, start, open, back, push, counterRole, sign, retrySigning, nextSeason, finish, toMenu,
  };
}
