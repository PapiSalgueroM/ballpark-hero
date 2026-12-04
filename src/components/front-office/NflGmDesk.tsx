/* Round 1019: the GM desk on the NFL Front Office hub, the shape Round 987
   gave the NHL (components/nhl-front-office/NhlGmDesk.tsx). The panel list
   and the facts adapter; every rule and every word a box says lives in
   src/lib/nflGmDesk.ts and the shared modules it binds (gmContracts, gmPicks,
   gmTradePackage, gmDeadline, gmStaff), never in here.

   The list is built once, at module level, as GmDeskMount asks: a panel made
   inside the board's render would be a new component every save and would
   lose a talk half way through. Each panel gets the board's facts, which
   carry the league and the few board actions a panel needs (a deal changes
   the league, so the board has to save both at once). */

import { useMemo, useState } from 'react';
import { GmStaffPanel } from '@/components/front-office-shared/GmStaffPanel';
import { GmResignDesk } from '@/components/front-office-shared/GmResignDesk';
import { GmPicksCard } from '@/components/front-office-shared/GmPicksCard';
import { GmTradeBuilder, type BuilderTile } from '@/components/front-office-shared/GmTradeBuilder';
import { type GmDesk, type GmPanelDef, type GmPanelProps, withGmBlock } from '@/lib/gmDesk';
import type { GmCareerFacts } from '@/lib/gmDeskHost';
import { GM_CAREER_PANELS } from '@/components/front-office-shared/gmCareerDesk';
import {
  acceptFinal, deskCases, decisionFor, keepAtAsk, letGo, matchSheet, pushFor, qualify, takePicks, tenderHim, useOption,
  type DeskCase, type GmTerms, type Made, type PushResult,
} from '@/lib/gmContracts';
import { nflContractHost } from '@/lib/gmContractsHostNfl';
import { isNflLinkedOpeningPick, nflOpeningPickNote } from '@/lib/nflOpeningDraftRights';
import { pickKey, pickRefusal, picksHeldBy } from '@/lib/gmPicks';
import { assetKey, evaluatePackage, type TradeAsset, type TradePackage } from '@/lib/gmTradePackage';
import { NFL_STAFF_PACK } from '@/data/gmStaff/packs';
import { nflActiveRoster, type LeagueState, tradeValue } from '@/lib/frontOffice';
import {
  NFL_DEFENSE_WEIGHT, NFL_DESK_KEYS, NFL_OFFENSE_WEIGHT, NFL_TRADE_BONUS_SHARE, deskCopy, nflContractsOf,
  nflContractsTile, nflDecideFifthYearOption, nflDealsTile, nflFifthYearCases,
  nflGamePickRules, nflPackageContext, nflPicksOf, nflPicksTile, nflProposePackage,
  nflStaffCtx, nflStaffOf, nflStaffTile, nflStances, nflTradeDeadMoney, nflTradeWindow,
} from '@/lib/nflGmDesk';

/** The board's state, flattened for the desk, plus the actions a panel may take. Round 1533: and his career (GmCareerFacts). */
export interface NflDeskFacts extends GmCareerFacts {
  league: LeagueState;
  /** The regular season is over (the recap). Deals are shut, the re-sign desk is the business of the day. */
  seasonOver: boolean;
  /** The save carries the desk. Until it does (an old save), the deadline does not apply yet and the deal box says so. */
  deskOn: boolean;
  /** How the board prints a club. */
  clubName: (abbr: string) => string;
  /** A line for the board's feed. */
  say: (line: string) => void;
  /** A deal changed the league: the board saves the league and the desk together. */
  commit: (league: LeagueState, desk: GmDesk, line: string) => void;
}

type Props = GmPanelProps<NflDeskFacts>;

const money = (n: number) => `$${(Math.round(n * 100) / 100).toFixed(2)}M`;
const pct = (n: number) => `${Math.round(n * 100)} percent`;

/* ------------------------------------------------------------------ staff */

function StaffPanel({ desk, facts, onDesk }: Props) {
  const { league, teamId } = facts;
  const state = nflStaffOf(desk, league, teamId);
  return (
    <div className="space-y-2" data-nfl-desk-staff>
      <p className="text-center text-[11px] text-muted-foreground">
        Ownership gives the staff desk {money(NFL_STAFF_PACK.money.seasonPurse)} each summer for fees and pay offs. Wages are paid outside the cap.
        The coordinators' points land on their side of the ball, so offense counts {pct(NFL_OFFENSE_WEIGHT)} and defense {pct(NFL_DEFENSE_WEIGHT)}, the weights this game already rates a team by.
      </p>
      <GmStaffPanel
        pack={NFL_STAFF_PACK}
        block={state.block}
        ctx={nflStaffCtx(league, teamId)}
        purse={state.purse}
        purseText={money}
        onChange={(next, purse, line) => {
          onDesk(withGmBlock(desk, NFL_DESK_KEYS.staff, { block: next, purse }));
          facts.say(line);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ contracts */

function ContractsPanel({ desk, facts, onDesk }: Props) {
  const { league, teamId } = facts;
  const [pushes, setPushes] = useState<Record<string, PushResult | undefined>>({});
  const ledger = nflContractsOf(desk, league, teamId);
  const cases = deskCases(nflContractHost, league, ledger);
  const options = nflFifthYearCases(league, ledger, facts.seasonOver);
  const decisions = Object.fromEntries(cases.map(c => [c.man.id, decisionFor(ledger, league.season, c.man.id)]));
  /* Every handler works on a copy of the ledger and hands the copy back: the
     stored block is never changed in place (gmDesk's rule). */
  const act = (fn: (l: typeof ledger) => Made) => {
    const copy = deskCopy(ledger);
    const made = fn(copy);
    if (made.ok === false) facts.say(`✍️ ${made.reason}`);
    else onDesk(withGmBlock(desk, NFL_DESK_KEYS.contracts, copy));
  };
  const push = (c: DeskCase, offer: GmTerms) => {
    const copy = deskCopy(ledger);
    const res = pushFor(copy, league, c, offer);
    if (!res) { facts.say('✍️ There is no push left to make on him this spring.'); return; }
    setPushes(p => ({ ...p, [c.man.id]: res }));
    onDesk(withGmBlock(desk, NFL_DESK_KEYS.contracts, copy));
  };
  const decideOption = (playerId: string, name: string, exercise: boolean) => {
    const next = deskCopy(league);
    if (nflDecideFifthYearOption(next, ledger, playerId, exercise, facts.seasonOver)) {
      facts.commit(next, desk, `✍️ ${exercise ? 'Exercised' : 'Declined'} ${name}'s fifth-year option.`);
    }
  };
  return (
    <>
    {options.length > 0 && (
      <section className="mb-3 space-y-2 text-xs" aria-label="Fifth-year options">
        <h3 className="font-bold">Fifth-year options</h3>
        <p className="text-muted-foreground">Decide at the end of season three. Exercising guarantees both remaining salaries.</p>
        {options.map(({ player, salary }) => (
          <div key={player.id} className="space-y-2 rounded-lg border border-border/60 bg-background p-3">
            <p className="font-bold">{player.name}</p>
            <p>Year four {money(player.salary)} · Year five {money(salary)}</p>
            {player.fifthYearOption ? (
              <p>{player.fifthYearOption.salary == null ? 'Option declined. Year four stays on his deal.' : 'Option exercised. Both seasons are guaranteed.'}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="min-h-11 rounded-full bg-primary px-3 font-bold text-primary-foreground" onClick={() => decideOption(player.id, player.name, true)}>
                  Exercise option
                </button>
                <button type="button" className="min-h-11 rounded-full border border-border px-3 font-bold" onClick={() => decideOption(player.id, player.name, false)}>
                  Decline option
                </button>
              </div>
            )}
          </div>
        ))}
      </section>
    )}
    <GmResignDesk
      sport="nfl"
      cases={cases}
      decisions={decisions}
      pushes={pushes}
      onKeep={c => act(l => keepAtAsk(l, league, c))}
      onPush={push}
      onAcceptFinal={c => act(l => acceptFinal(l, league, c))}
      onLetGo={c => act(l => letGo(l, league, c))}
      onOption={c => act(l => useOption(l, league, c))}
      onTender={c => act(l => tenderHim(l, league, c))}
      onQualify={c => act(l => qualify(l, league, c))}
      onMatch={c => act(l => matchSheet(l, league, c))}
      onTakePicks={c => act(l => takePicks(l, league, c))}
      footnote="Decide on expiring deals any time this season. Your staff settles open options when you go to the draft and open expiring deals at the offseason. The franchise tag is on the draft screen and a tagged player leaves this desk."
    />
    </>
  );
}

/* ------------------------------------------------------------------ picks */

function PicksPanel({ desk, facts }: Props) {
  const { league, teamId } = facts;
  const [club, setClub] = useState(teamId);
  return (
    <div className="space-y-2">
    {league.fullDraft === 1 && <label className="flex items-center gap-3 text-xs font-bold">
      Draft capital team
      <select className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-2 text-sm" value={club} onChange={event => setClub(event.target.value)}>
        {Object.keys(league.teams).map(team => <option key={team} value={team}>{facts.clubName(team)}</option>)}
      </select>
    </label>}
    <GmPicksCard
      ledger={nflPicksOf(desk, league)}
      club={league.fullDraft === 1 ? club : teamId}
      season={league.season}
      rules={nflGamePickRules(league)}
      calendarYearOffset={league.fullDraft === 1 ? 1 : 0}
      clubName={facts.clubName}
      pickNote={league.openingDraftRights ? pick => nflOpeningPickNote(pick, true) : undefined}
      window={{ ...nflTradeWindow(league), periodWord: 'week' }}
    />
    </div>
  );
}

/* ------------------------------------------------------------------ deals */

const STANCE_WORD = { buyer: 'buying', seller: 'selling', holding: 'holding' } as const;

function DealsPanel({ desk, facts }: Props) {
  const { league, teamId } = facts;
  const others = useMemo(() => Object.keys(league.teams).filter(k => k !== teamId).sort(), [league, teamId]);
  const [partner, setPartner] = useState(others[0] ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const stances = nflStances(league);
  const ledger = nflPicksOf(desk, league);
  const rules = nflGamePickRules(league);
  const win = nflTradeWindow(league);
  const them = league.teams[partner];
  const me = league.teams[teamId];

  const playerTiles = (abbr: string): BuilderTile[] => nflActiveRoster(league.teams[abbr])
    .slice().sort((a, b) => tradeValue(b) - tradeValue(a))
    .map(p => ({ asset: { kind: 'player', id: p.id }, label: p.name, sub: `${p.pos} ${p.ovr}, age ${p.age}, $${p.salary}M x ${p.years}` }));
  const pickTiles = (abbr: string): BuilderTile[] => picksHeldBy(ledger, abbr).map(p => {
    const linked = league.openingDraftRights && isNflLinkedOpeningPick(p);
    const blocked = linked ? nflOpeningPickNote(p, true) : pickRefusal(ledger, rules, league.season, abbr, pickKey(p));
    return {
      asset: { kind: 'pick', key: pickKey(p) },
      label: `${p.year + (league.fullDraft === 1 ? 1 : 0)} round ${p.round}`,
      sub: [p.orig === abbr ? 'their own' : `from ${p.orig}`, league.openingDraftRights && nflOpeningPickNote(p, true) ? 'Provisional' : ''].filter(Boolean).join(' · '),
      ...(blocked ? { blocked } : {}),
    };
  });
  const mine = me ? [...playerTiles(teamId), ...pickTiles(teamId)] : [];
  const theirs = them ? [...playerTiles(partner), ...pickTiles(partner)] : [];
  const inDeal = (tiles: BuilderTile[]): TradeAsset[] => tiles.filter(t => selected.has(assetKey(t.asset))).map(t => t.asset);
  const pkg: TradePackage = { from: teamId, to: partner, give: inDeal(mine), get: inDeal(theirs) };
  const verdict = pkg.give.length || pkg.get.length ? evaluatePackage(pkg, nflPackageContext(league, desk, teamId, partner)) : null;
  /* What you would be left carrying for the men you send. Read off the same
     function the deal applies, so the line is the number that lands. */
  const myDead = pkg.give.reduce((s, a) => {
    if (a.kind !== 'player') return s;
    const p = me?.players.find(x => x.id === a.id);
    return s + (p ? nflTradeDeadMoney(p) : 0);
  }, 0);

  const toggle = (a: TradeAsset) => setSelected(s => {
    const n = new Set(s);
    const k = assetKey(a);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });
  const propose = () => {
    const lg = deskCopy(league);
    const res = nflProposePackage(lg, desk, teamId, pkg);
    if (res.verdict.verdict !== 'accepted') { facts.say(`❌ ${res.verdict.reason ?? 'No deal.'}`); return; }
    const names = res.arrived.map(p => p.name).join(' and ');
    const left = res.dead.filter(d => d.club === teamId).reduce((s, d) => s + d.amount, 0);
    setSelected(new Set());
    facts.commit(lg, res.desk, `🤝 Package deal with ${facts.clubName(partner)}${names ? `: ${names} arrive${res.arrived.length === 1 ? 's' : ''}` : ''}${left > 0 ? `, and $${Math.round(left * 10) / 10}M stays on your cap as dead money` : ''}.`);
  };

  return (
    <div className="space-y-2" data-nfl-desk-deals>
      <label className="flex items-center justify-center gap-2 text-xs">
        <span className="text-muted-foreground">Deal with</span>
        <select
          value={partner}
          onChange={e => { setPartner(e.target.value); setSelected(new Set()); }}
          className="min-h-11 rounded-lg border border-border bg-background px-2 text-xs"
        >
          {others.map(k => <option key={k} value={k}>{facts.clubName(k)} ({STANCE_WORD[stances[k] ?? 'holding']})</option>)}
        </select>
      </label>
      <p className="text-center text-[11px] text-muted-foreground">
        Clubs holding a playoff seed, or close to one, buy: they rate every veteran higher and every pick and young player lower, theirs and yours alike, so a vet fetches more from them and a pick less. Clubs well out of it sell, the other way round.
      </p>
      <p className="text-center text-[11px] text-muted-foreground" data-nfl-dead-money-rule>
        In the NFL a traded contract moves whole and the old club keeps the bonus it has not counted yet. Here that is {pct(NFL_TRADE_BONUS_SHARE)} of his salary for every season he had left, on this season's cap, never more than a cut would leave. A tagged man moves clean.
      </p>
      {myDead > 0 && (
        <p className="text-center text-[11px] font-semibold" data-nfl-dead-money>
          This deal leaves ${Math.round(myDead * 10) / 10}M of dead money on your cap this season.
        </p>
      )}
      <GmTradeBuilder
        partnerName={facts.clubName(partner)}
        mine={mine}
        theirs={theirs}
        selected={selected}
        onToggle={toggle}
        maxPerSide={5}
        verdict={verdict}
        window={win}
        onPropose={propose}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ the list */

const STAFF: GmPanelDef<NflDeskFacts> = {
  key: 'staff', title: 'Staff',
  tile: ({ desk, facts }) => nflStaffTile(desk, facts.league, facts.teamId, facts.deskOn),
  Panel: StaffPanel,
};
const CONTRACTS: GmPanelDef<NflDeskFacts> = {
  key: 'contracts', title: 'Re-sign desk',
  tile: ({ desk, facts }) => nflContractsTile(desk, facts.league, facts.teamId, facts.seasonOver, facts.deskOn),
  Panel: ContractsPanel,
};
const PICKS: GmPanelDef<NflDeskFacts> = {
  key: 'picks', title: 'Draft picks',
  tile: ({ desk, facts }) => nflPicksTile(desk, facts.league, facts.teamId),
  Panel: PicksPanel,
};
const DEALS: GmPanelDef<NflDeskFacts> = {
  key: 'deals', title: 'Trade desk',
  tile: ({ facts }) => nflDealsTile(facts.league, facts.deskOn),
  Panel: DealsPanel,
};

/** The hub during the season. */
export const NFL_DESK_PANELS: readonly GmPanelDef<NflDeskFacts>[] = [STAFF, CONTRACTS, PICKS, DEALS];
/** The recap, once the season is over: the re-sign desk before the draft. */
export const NFL_RECAP_PANELS: readonly GmPanelDef<NflDeskFacts>[] = [CONTRACTS];
/** Round 1533: the hub, the desk's four boxes and then his career's three (gmCareerDesk.tsx; the Job market box only while he is out of work). */
export const NFL_HUB_PANELS: readonly GmPanelDef<NflDeskFacts>[] = [...NFL_DESK_PANELS, ...GM_CAREER_PANELS];
